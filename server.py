#!/usr/bin/env python3
"""Meowffice — a pixel-art cat office for your tmux agents (Claude Code, Antigravity CLI, shells).

    python3 server.py                 # http://127.0.0.1:8765
    python3 server.py --demo          # fake office, no tmux needed
    python3 server.py --host 0.0.0.0 --port 9000 --config ~/office.json

ARCHITECTURE
  browser (web/*.js)  ──GET /api/office every 3 s──▶  server.py ──▶ judge.Collector.snapshot (refreshed every 3 s
                                                                    in a thread: tmux_io + transcripts + menus)
                      ──GET /api/chat, /api/screen─▶  transcripts.chat_view / tmux_io.screen   (only while a chat is open)
                      ──POST /api/input, /scroll───▶  tmux_io.send / scroll  ──▶ tmux send-keys / paste-buffer
                      ──GET /api/sys, /api/procs───▶  sysmon (CPU/RAM/GPU sampled every 3 s)
                      ──GET /api/remote────────────▶  remote.status (Tailscale Serve, read only — for phone access)
                      ──POST /api/upload───────────▶  save_upload ──▶ ~/.meowffice/uploads/<file> (pasted chat images)
                      ──POST /api/office/edit──────▶  office_edit.web_apply ──▶ office.json (drag and drop, context menus)
  Files: config.py (office.json, ~/.meowffice), menus.py (screen parsing), demo.py (--demo data), remote.py (Tailscale).

EN: Stdlib only, no build step. The page can type into your tmux sessions, so the server listens on 127.0.0.1 by
    default, rejects unexpected Host headers (DNS rebinding) and cross-origin POSTs, accepts only JSON POSTs
    (forcing a CORS preflight that it never answers), only targets sessions that exist, and requires
    MEOWFFICE_TOKEN when that env var is set (open /?token=… once; it is kept in an HttpOnly cookie).
    Start reading at H.do_GET / H.do_POST below, then judge.py.
KO: 표준 라이브러리만 쓰고 빌드 단계가 없다. 화면이 tmux 세션에 글을 칠 수 있으므로 기본은 127.0.0.1 에서만 열고,
    낯선 Host 헤더(DNS 리바인딩)와 다른 출처의 POST 를 거절하고, JSON POST 만 받으며(CORS 사전 요청을 강제), 지금 있는
    세션에만 입력하고, MEOWFFICE_TOKEN 이 있으면 그것을 요구한다(/?token=… 으로 한 번 열면 HttpOnly 쿠키로 기억).
    아래 H.do_GET·H.do_POST 부터 읽고 judge.py 로 넘어가면 된다.
JA: 標準ライブラリだけで、ビルド手順はない。画面から tmux セッションに文字を打てるので、既定では 127.0.0.1 だけで待ち受け、
    見知らぬ Host ヘッダー（DNS リバインディング）と別オリジンの POST を拒み、JSON の POST だけを受け（CORS のプリフライトを
    強制）、存在するセッションにだけ入力し、MEOWFFICE_TOKEN があればそれを求める（/?token=… で一度開くと HttpOnly クッキーで記憶）。
    下の H.do_GET・H.do_POST から読み、judge.py へ進む。
"""
from __future__ import annotations

import argparse
import base64
import hmac
import ipaddress
import collections
import json
import os
import re
import sys
import threading
import time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import socketserver
import subprocess


# Client layout diagnostics (MEOWFFICE_DIAG=1): phones post viewport measurements while the chat keyboard is up.
DIAG_ON = os.environ.get("MEOWFFICE_DIAG") == "1"
DIAG_LOG = collections.deque(maxlen=300)


class QuietHTTPServer(ThreadingHTTPServer):
    """EN: Same as ThreadingHTTPServer, minus the reverse-DNS lookup in server_bind (socket.getfqdn).
        On macOS that lookup goes out over mDNS and pops up the "allow Python to find devices on
        local networks?" prompt, even though we only listen on 127.0.0.1.
    KO: ThreadingHTTPServer 와 같지만 server_bind 의 역방향 DNS 조회(socket.getfqdn)를 뺐다.
        macOS 에서 이 조회가 mDNS 로 나가 '로컬 네트워크 기기 찾기 허용?' 창을 띄운다(127.0.0.1 만 여는데도).
    JA: ThreadingHTTPServer と同じだが server_bind の逆引き DNS（socket.getfqdn）を省く。
        macOS ではこれが mDNS で外に出て「ローカルネットワーク上のデバイスの検出を許可？」が出てしまう。
    """

    # A page load fires ~10 requests at once; behind Tailscale Serve they arrive as a burst of new connections and the
    # default listen backlog (5) dropped some (the proxy answered 502, the office stayed black). Allow a longer queue.
    request_queue_size = 128

    def server_bind(self):
        socketserver.TCPServer.server_bind(self)
        host, port = self.server_address[:2]
        self.server_name = host
        self.server_port = port
from urllib.parse import parse_qs, urlparse

VERSION = "2.0.0"
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "web")
sys.path.insert(0, HERE)

import demo  # noqa: E402
import office_edit  # noqa: E402
import winsys  # noqa: E402
import remote  # noqa: E402
import tmux_io  # noqa: E402
from config import gadget_file, DATA, Config, Ledger, behaviour_of, new_path, sleep_of, wake_of  # noqa: E402
from judge import Collector  # noqa: E402
from sysmon import SysMon  # noqa: E402
from transcripts import IMG_EXT, allow_image, allow_video, chat_view, image_file, video_file  # noqa: E402

TICK = 3.0
TS_HOST = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net(:\d{1,5})?$")   # <machine>.<tailnet>.ts.net[:port]
MAX_BODY = 256 * 1024
UPLOAD_BODY = 136 * 1024 * 1024       # /api/upload only: a 100 MB image is ~133.4 MB as base64 JSON
UPLOAD_MAX = 100 * 1024 * 1024
UPLOAD_KEEP = 7 * 86400
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml",
         ".json": "application/json", ".webmanifest": "application/manifest+json"}


class App:
    def __init__(self, args):
        self.demo = None
        self.lock = threading.Lock()
        self.ledger = Ledger(DATA / "dismissed.json")
        self.token = os.environ.get("MEOWFFICE_TOKEN", "")
        if args.demo:
            self.demo = demo.Demo()
            self.sys = SysMon(fake=demo.fake_sys)
            self.col = None
        else:
            self.cfg = Config(args.config)
            self.col = Collector(self.cfg, self.ledger)
            self.sys = SysMon()
        from meeting import Meetings          # meeting room (meeting.py); not in demo mode
        self.meet = None if self.demo else Meetings(lambda: self.col.snapshot.get("agents", []), self.meeting_room)
        port = self.port = args.port
        shown = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
        self.local_url = f"http://{'[' + shown + ']' if ':' in shown else shown}:{port}/"
        hosts = {f"127.0.0.1:{port}", f"localhost:{port}", f"[::1]:{port}", f"{args.host}:{port}"}
        extra = os.environ.get("MEOWFFICE_ALLOWED_HOSTS", "")
        self.allowed_hosts = hosts | {h.strip().lower() for h in extra.split(",") if h.strip()}
        self.any_host = args.host in ("0.0.0.0", "::") and not extra
        self._live: tuple = (0.0, set())
        self._woke: dict = {}   # session → last wake time (no double starts)

    def loop(self):
        """Collect all the time, so state changes are recorded even when nobody is looking."""
        while True:
            try:
                if self.col:
                    with self.lock:
                        self.col.collect()
                        due, self.col.due = self.col.due, []
                    for name in due:          # auto sleep (judge.py _auto_sleep); outside the lock: a sleep script may take a while
                        code, out = self.sleep(name)
                        print(f"auto sleep: {name} → {'asleep' if code == 200 else out.get('error', code)}", flush=True)
                if self.meet:
                    self.meet.tick()
                tmux_io.reset_stale()
            except Exception as e:          # one failed round must not kill the server
                print("collect failed:", repr(e), flush=True)
            time.sleep(TICK)

    def meeting_room(self) -> str:
        return next((r["id"] for r in self.cfg.rooms() if r.get("theme") == "meeting"), "")

    def meeting(self, b: dict) -> tuple[int, dict]:
        """POST /api/meeting {op: start|round|end|stop, …} (meeting.py). Starting the first one adds a meeting room."""
        if not self.meet:
            return 200, {"ok": False, "demo": True}
        if b.get("op") != "start":
            return self.meet.act(b)
        if not self.meeting_room() and b.get("room") is not False:
            from meeting import ROOM
            lang = b.get("lang") if b.get("lang") in ROOM["name"] else "en"
            code, res = self.edit({"op": "room_set", "id": ROOM["id"], "theme": ROOM["theme"], "name": ROOM["name"][lang]})
            if code != 200:
                print("meeting: could not add the meeting room:", res, flush=True)
        return self.meet.start(b)

    # ── Arranging the office from the page / 화면에서 사무실 배치 바꾸기 / 画面からオフィスの配置を変える
    # EN: POST /api/office/edit → office_edit.web_apply on the office.json the server reads (atomic write), then one
    #     collect round so the next /api/office already shows it. Demo mode edits an in-memory copy instead.
    # KO: POST /api/office/edit → 서버가 읽는 office.json 에 office_edit.web_apply 를 적용(원자적 쓰기)하고, 바로 한 번 모아서
    #     다음 /api/office 에 반영되게 한다. 데모 모드는 메모리 속 사본만 고친다.
    # JA: POST /api/office/edit → サーバーが読む office.json に office_edit.web_apply を適用（原子的な書き込み）し、すぐ 1 回
    #     集めて次の /api/office に反映させる。デモモードはメモリ上の写しだけを変える。
    def edit(self, body: dict, mw: bool = False) -> tuple[int, dict]:
        try:
            if self.demo:
                return 200, self.demo.edit(body)
            if mw:
                return self.edit_tower(body)
            path = self.cfg.path or new_path()
            known = set(self.cfg.agents()) | {a["id"] for a in self.col.snapshot.get("agents", [])} \
                | {s["name"] for s in tmux_io.sessions(self.cfg.ignore())}
            with office_edit.LOCK:
                d, res = office_edit.web_apply_copy(office_edit.load(path), body, known)
                office_edit.save(path, d)
        except office_edit.EditError as e:
            return 400, {"error": str(e)}
        except (KeyError, TypeError, ValueError) as e:
            return 400, {"error": f"bad request ({e})"}
        except OSError as e:
            return 500, {"error": f"could not write office.json ({e})"}
        if self.cfg.path is None:
            self.cfg.path = path
        with self.lock:
            try:
                self.col.collect()
            except Exception as e:      # the loop will try again
                print("collect after edit failed:", repr(e), flush=True)
        return 200, res

    # EN: POST /api/purge {id, dry}: delete an agent completely. Closes its tmux session, forgets it in office.json and
    #     moves its conversation record to the Trash (transcripts.records: Claude Code's whole record folder when this
    #     is the only conversation in it, otherwise this conversation only; agy's conversation database). The work
    #     folder and its files are never touched. With dry=true it only reports what would happen.
    # KO: POST /api/purge {id, dry}: 에이전트를 완전히 지운다. tmux 세션을 닫고, office.json 에서 지우고, 대화 기록을
    #     휴지통으로 옮긴다(그 폴더에 대화가 이것 하나면 Claude Code 기록 폴더째, 아니면 이 대화만. agy 는 대화 DB).
    #     작업 폴더와 그 안의 파일은 건드리지 않는다. dry=true 면 무엇을 할지만 알려 준다.
    # JA: POST /api/purge {id, dry}: エージェントを完全に削除する。tmux セッションを閉じ、office.json から消し、会話記録を
    #     ゴミ箱へ移す（そのフォルダの会話がこれ 1 つなら Claude Code の記録フォルダごと、そうでなければこの会話だけ。
    #     agy は会話 DB）。作業フォルダとその中のファイルには触れない。dry=true なら何をするかだけ返す。
    # An edit from Meoworld's tower (?mw=tower) changes only the tower's floors and seats (mwtower.py).
    def edit_tower(self, body: dict) -> tuple[int, dict]:
        import mwtower
        if body.get("op") in mwtower.NO_OPS:
            return 400, {"error": "not in the Meoworld tower"}
        path = self.cfg.path or new_path()
        known = set(self.cfg.agents()) | {a["id"] for a in self.col.snapshot.get("agents", [])} \
            | {s["name"] for s in tmux_io.sessions(self.cfg.ignore())}
        with office_edit.LOCK:
            d = office_edit.load(path)
            v = mwtower.view(d, known)
            after, res = office_edit.web_apply_copy(v, body, known)
            office_edit.save(path, mwtower.write_back(d, v, after))
        with self.lock:
            try:
                self.col.collect()
            except Exception as e:
                print("collect after tower edit failed:", repr(e), flush=True)
        return 200, res

    # EN: POST /api/purge {id, dry}: delete an agent completely. Closes its tmux session, forgets it in office.json and
    #     moves its conversation record to the Trash (transcripts.records: Claude Code's whole record folder when this
    #     is the only conversation in it, otherwise this conversation only; agy's conversation database). The work
    #     folder and its files are never touched. With dry=true it only reports what would happen.
    # KO: POST /api/purge {id, dry}: 에이전트를 완전히 지운다. tmux 세션을 닫고, office.json 에서 지우고, 대화 기록을
    #     휴지통으로 옮긴다(그 폴더에 대화가 이것 하나면 Claude Code 기록 폴더째, 아니면 이 대화만. agy 는 대화 DB).
    #     작업 폴더와 그 안의 파일은 건드리지 않는다. dry=true 면 무엇을 할지만 알려 준다.
    # JA: POST /api/purge {id, dry}: エージェントを完全に削除する。tmux セッションを閉じ、office.json から消し、会話記録を
    #     ゴミ箱へ移す（そのフォルダの会話がこれ 1 つなら Claude Code の記録フォルダごと、そうでなければこの会話だけ。
    #     agy は会話 DB）。作業フォルダとその中のファイルには触れない。dry=true なら何をするかだけ返す。
    def purge(self, name: str, dry: bool) -> tuple[int, dict]:
        if self.demo:
            return 200, {"ok": False, "demo": True}
        if not name or name == tmux_io.own_session():
            return 400, {"error": "cannot delete this session"}
        from transcripts import forget, records
        meta = self.cfg.agents().get(name) or {}
        live = tmux_io.exists(name)
        if not live and not meta:
            return 404, {"error": "no such agent"}
        rec = records(name, meta)
        plan = {"ok": True, "session": live, "files": [str(f) for f in rec["files"]], "folder": bool(rec["folder"])}
        if dry:
            return 200, plan
        if live:
            tmux_io.kill_session(name)
            if tmux_io.exists(name):
                return 409, {"error": "the session is still open", "code": "refused"}
            time.sleep(1.0)                    # let the program write its last lines before the files move
        if self.cfg.path:
            try:
                with office_edit.LOCK:
                    d = office_edit.load(self.cfg.path)
                    if office_edit.agent_purge(d, name):
                        office_edit.save(self.cfg.path, d)
            except (OSError, office_edit.EditError) as e:
                return 500, {"error": f"could not write office.json ({e})"}
        moved, failed = [], []
        for f in rec["files"]:
            to = _trash(f)
            (moved if to else failed).append(to or str(f))
        forget(name)
        self._live = (0, set())
        with self.lock:
            try:
                self.col.collect()
            except Exception as e:      # the loop will try again
                print("collect after purge failed:", repr(e), flush=True)
        print(f"purge: {name} → trashed {moved}" + (f", could not move {failed}" if failed else ""), flush=True)
        return 200, {**plan, "trashed": moved, "failed": failed}

    # EN: POST /api/wake {id}: start a sleeping agent with the command written in office.json (agents.<id>.wake).
    #     The page never sends a command, only the session name; nothing runs for agents without a wake entry.
    # KO: POST /api/wake {id}: 자는 에이전트를 office.json 에 적힌 명령(agents.<id>.wake)으로 깨운다.
    #     화면은 명령을 보내지 않고 세션 이름만 보낸다. wake 가 없는 에이전트는 아무것도 실행되지 않는다.
    # JA: POST /api/wake {id}: 眠っているエージェントを office.json のコマンド（agents.<id>.wake）で起こす。
    #     画面はコマンドを送らずセッション名だけを送る。wake のないエージェントでは何も実行しない。
    def wake(self, name: str) -> tuple[int, dict]:
        if self.demo:
            return 200, {"ok": False, "demo": True}
        w = wake_of(self.cfg.agents().get(name) or {})
        if not w:
            return 400, {"error": "no wake command for this agent in office.json", "code": "nowake"}
        if tmux_io.exists(name):
            return 409, {"error": "already running", "code": "running"}
        now = time.time()
        with self.lock:
            if now - self._woke.get(name, 0) < 15:
                return 429, {"error": "just woken, wait a moment", "code": "soon"}
            self._woke[name] = now
        cwd = os.path.expanduser(w["cwd"]) if w["cwd"] else os.path.expanduser("~")
        if not os.path.isdir(cwd):
            return 400, {"error": f"wake cwd not found: {w['cwd']}", "code": "cwd"}
        try:
            if w["tmux"]:
                ok = tmux_io.start(name, w["cmd"], cwd)
            else:
                subprocess.Popen(winsys.shell(w["cmd"]), cwd=cwd, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **winsys.popen_kw(detach=True))
                ok = True
        except OSError as e:
            return 500, {"error": f"could not start ({e})"}
        self._live = (0, set())   # look again right away
        return (200, {"ok": True}) if ok else (500, {"error": "tmux could not start the session"})

    # EN: POST /api/sleep {id}: put a running agent to sleep. Runs agents.<id>.sleep from office.json (your own script)
    #     and waits for it; without one, an agent that has a wake command just gets its tmux session closed.
    # KO: POST /api/sleep {id}: 켜진 에이전트를 재운다. office.json 의 agents.<id>.sleep(직접 만든 스크립트)을 실행하고
    #     끝나길 기다린다. 없으면, wake 가 있는 에이전트에 한해 tmux 세션을 닫는다.
    # JA: POST /api/sleep {id}: 動いているエージェントを寝かせる。office.json の agents.<id>.sleep（自作スクリプト）を実行して
    #     終わるのを待つ。なければ、wake があるエージェントに限り tmux セッションを閉じる。
    def sleep(self, name: str) -> tuple[int, dict]:
        if self.demo:
            return 200, {"ok": False, "demo": True}
        meta = self.cfg.agents().get(name) or {}
        if meta.get("keep_awake") is True:
            return 400, {"error": "this agent is set to stay awake (keep_awake)", "code": "nosleep"}
        s = sleep_of(meta)
        if not s:
            return 400, {"error": "no sleep or wake command for this agent in office.json", "code": "nosleep"}
        if not tmux_io.exists(name):
            return 409, {"error": "not running", "code": "asleep"}
        out = ""
        if s["cmd"]:
            cwd = os.path.expanduser(s["cwd"]) if s["cwd"] else os.path.expanduser("~")
            try:
                r = subprocess.run(winsys.shell(s["cmd"]), cwd=cwd if os.path.isdir(cwd) else None,
                                   stdin=subprocess.DEVNULL, capture_output=True, timeout=60, **winsys.popen_kw())
                out = (winsys.text(r.stdout).strip() or winsys.text(r.stderr).strip())[-300:]
            except subprocess.TimeoutExpired:
                out = "sleep command timed out"
            except OSError as e:
                return 500, {"error": f"could not run ({e})"}
        else:
            tmux_io.kill_session(name)
        self._live = (0, set())
        if tmux_io.exists(name):
            return 409, {"error": out or "the session is still open", "code": "refused"}
        return 200, {"ok": True}

    def live(self, name: str) -> bool:
        """Only sessions that exist right now can be read or typed into."""
        if self.demo:
            return any(a["id"] == name and a["state"] != "sleep" for a in demo.AGENTS)
        t, names = self._live
        if time.time() - t > 1.0:
            names = {s["name"] for s in tmux_io.sessions()}
            self._live = (time.time(), names)
        return name in names


def web_ver() -> int:
    try:
        return int(max(os.path.getmtime(os.path.join(WEB, f)) for f in os.listdir(WEB) if f.endswith((".js", ".css", ".html"))))
    except (OSError, ValueError):
        return 0


# ── Pasted images / 붙여넣은 그림 / 貼り付けた画像
# EN: The chat box can paste images. The page sends each as base64 JSON (still a JSON POST, so the CORS-preflight
#     guard holds); we check the real bytes, save it under ~/.meowffice/uploads/ (0700) and return its absolute path.
#     The page then pastes "<text> <path>" into tmux — Claude Code attaches an image file path pasted into its prompt,
#     other agents can open the file. The clipboard is never touched. Files older than 7 days go on each upload.
# KO: 대화 입력칸에 그림을 붙일 수 있다. 화면이 그림을 base64 JSON 으로 보내면(여전히 JSON POST 라 CORS 사전 요청 방어는
#     그대로) 실제 바이트를 확인해 ~/.meowffice/uploads/(0700)에 저장하고 절대 경로를 돌려준다. 화면은 "<글> <경로>" 를
#     tmux 에 붙여 넣는다 — Claude Code 는 붙여 넣은 그림 경로를 첨부하고, 다른 에이전트는 파일을 열어 본다.
#     클립보드는 건드리지 않는다. 올릴 때마다 7일 지난 파일을 지운다.
# JA: チャット欄に画像を貼れる。画面は画像を base64 の JSON で送り（JSON の POST のままなので CORS プリフライトの守りは
#     そのまま）、実際のバイトを確かめて ~/.meowffice/uploads/（0700）に保存し、絶対パスを返す。画面は "<文> <パス>" を
#     tmux に貼り付ける — Claude Code は貼られた画像パスを添付し、他のエージェントはファイルを開ける。
#     クリップボードには触れない。アップロードのたびに 7 日より古いファイルを消す。
MAGIC = {".png": (b"\x89PNG\r\n\x1a\n",), ".jpg": (b"\xff\xd8\xff",), ".gif": (b"GIF87a", b"GIF89a"), ".webp": (b"RIFF",)}
EXT_OF = {"image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp"}
_up_lock = threading.Lock()


def upload_dir(demo: bool) -> str:
    import tempfile
    d = os.path.join(tempfile.gettempdir(), "meowffice-demo-uploads") if demo else str(DATA / "uploads")
    os.makedirs(d, mode=0o700, exist_ok=True)
    os.chmod(d, 0o700)
    return d


def save_upload(d: dict, demo: bool) -> tuple[int, dict]:
    """{name, type, data: base64} → (status, {path} | {error, code})."""
    ext = EXT_OF.get(str(d.get("type") or "").lower())
    if not ext:
        return 415, {"error": "png, jpeg, gif or webp only", "code": "type"}
    try:
        raw = base64.b64decode(str(d.get("data") or ""), validate=True)
    except (ValueError, TypeError):
        return 400, {"error": "data must be base64", "code": "bad"}
    if not raw:
        return 400, {"error": "empty image", "code": "bad"}
    if len(raw) > UPLOAD_MAX:
        return 413, {"error": "100 MB at most", "code": "big"}
    if not raw.startswith(MAGIC[ext]) or (ext == ".webp" and raw[8:12] != b"WEBP"):
        return 415, {"error": "not a png, jpeg, gif or webp image", "code": "type"}
    base = upload_dir(demo)
    now = time.time()
    with _up_lock:
        for f in os.listdir(base):            # tidy: drop files older than 7 days
            fp = os.path.join(base, f)
            try:
                if f.startswith("meow-") and os.path.isfile(fp) and now - os.path.getmtime(fp) > UPLOAD_KEEP:
                    os.remove(fp)
            except OSError:
                pass
        stamp = time.strftime("%Y%m%d-%H%M%S", time.localtime(now))
        n = 1
        while os.path.exists(os.path.join(base, f"meow-{stamp}-{n}{ext}")):
            n += 1
        path = os.path.join(base, f"meow-{stamp}-{n}{ext}")
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "wb") as fh:
            fh.write(raw)
    allow_image(path)                         # /api/img may show it right away
    return 200, {"path": path}


# ── Videos from the chat (POST /api/upload-video) ──
# EN: A video picked in the chat goes up as the raw request body (Content-Type video/mp4, video/quicktime or
#     video/webm), is written to the uploads folder in pieces as it arrives (never held in memory), and its path is
#     returned; the page then pastes that path into the message like an image's. 200 MB at most, checked from
#     Content-Length before anything is read and again while writing. The first bytes must look like that kind of
#     file. Same guards as every POST (Host, Origin, token); the video content types are not "simple" ones, so a
#     cross-site page cannot send this without a CORS preflight, which is never answered.
# KO: 대화창에서 고른 동영상은 요청 본문 그대로 올라와(Content-Type video/mp4·video/quicktime·video/webm), 오는 대로 조각조각
#     uploads 폴더에 쓰고(메모리에 쌓지 않는다) 경로를 돌려준다. 화면은 그 경로를 그림처럼 메시지에 붙인다. 최대 200MB:
#     읽기 전에 Content-Length 로, 쓰는 동안 다시 확인한다. 첫 바이트가 그 종류의 파일처럼 보여야 한다. 지킴이는 다른 POST 와
#     같다(Host, Origin, 토큰).
# JA: 会話で選んだ動画はリクエスト本文のまま届き（Content-Type video/mp4・video/quicktime・video/webm）、届いた順に少しずつ
#     uploads フォルダへ書き（メモリにためない）、パスを返す。画面はそのパスを画像と同じくメッセージに貼る。最大 200MB：
#     読む前に Content-Length で、書きながらもう一度確かめる。先頭のバイトがその種類のファイルらしくなければ断る。
VIDEO_MAX = 200 * 1024 * 1024
VIDEO_EXT = {"video/mp4": ".mp4", "video/quicktime": ".mov", "video/webm": ".webm"}
_MP4_ATOMS = (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip")


def save_video(rfile, ctype: str, length: int, demo: bool) -> tuple[int, dict]:
    ext = VIDEO_EXT.get(ctype.split(";")[0].strip().lower())
    if not ext:
        return 415, {"error": "mp4, mov or webm only", "code": "type"}
    if length <= 0:
        return 400, {"error": "empty video", "code": "bad"}
    if length > VIDEO_MAX:
        return 413, {"error": "200 MB at most", "code": "big"}
    base = upload_dir(demo)
    now = time.time()
    with _up_lock:
        for f in os.listdir(base):            # tidy: drop files older than 7 days (same rule as images)
            fp = os.path.join(base, f)
            try:
                if f.startswith("meow-") and os.path.isfile(fp) and now - os.path.getmtime(fp) > UPLOAD_KEEP:
                    os.remove(fp)
            except OSError:
                pass
        stamp = time.strftime("%Y%m%d-%H%M%S", time.localtime(now))
        n = 1
        while os.path.exists(os.path.join(base, f"meow-{stamp}-{n}{ext}")):
            n += 1
        path = os.path.join(base, f"meow-{stamp}-{n}{ext}")
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    got, ok = 0, True
    try:
        with os.fdopen(fd, "wb") as fh:
            while got < length:
                chunk = rfile.read(min(1024 * 1024, length - got))
                if not chunk:
                    ok = False               # the connection ended early
                    break
                if got == 0:
                    head = chunk[:12]
                    looks = head[:4] == b"\x1a\x45\xdf\xa3" if ext == ".webm" else head[4:8] in _MP4_ATOMS
                    if not looks:
                        ok = None
                        break
                fh.write(chunk)
                got += len(chunk)
    except OSError:
        ok = False
    if ok is not True:
        try:
            os.remove(path)
        except OSError:
            pass
        return (415, {"error": "not an mp4, mov or webm video", "code": "type"}) if ok is None else (400, {"error": "upload cut short", "code": "bad"})
    allow_video(path)                         # /api/img may play it right away
    return 200, {"path": path, "bytes": got}


class H(BaseHTTPRequestHandler):
    app: App = None
    server_version = "Meowffice"
    sys_version = ""

    def log_message(self, *a):
        pass

    # ── helpers
    def send(self, code, obj=None, body=None, ctype="application/json; charset=utf-8", headers=()):
        data = body if body is not None else json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        if not any(k.lower() == "cache-control" for k, _ in headers):   # a second Cache-Control would be joined with this one, and no-cache wins
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        for k, v in headers:
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def stream(self, path, ctype):
        """A chat video, sent in pieces. Safari plays an mp4 only when the server answers Range requests (206)."""
        try:
            size = os.path.getsize(path)
            fh = open(path, "rb")
        except OSError:
            return self.send(404, {"error": "no file"})
        with fh:
            start, end, code = 0, size - 1, 200
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", (self.headers.get("Range") or "").strip())
            if m and (m.group(1) or m.group(2)):
                if m.group(1):
                    start = int(m.group(1))
                    end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
                else:                                   # "bytes=-N": the last N bytes
                    start = max(0, size - int(m.group(2)))
                if start > end or start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                code = 206
            n = end - start + 1
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(n))
            self.send_header("Accept-Ranges", "bytes")
            if code == 206:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy", "default-src 'none'")
            self.end_headers()
            if self.command == "HEAD":
                return
            fh.seek(start)
            try:
                while n > 0:
                    buf = fh.read(min(262144, n))
                    if not buf:
                        break
                    self.wfile.write(buf)
                    n -= len(buf)
            except (BrokenPipeError, ConnectionResetError):
                pass                                    # the player stopped reading (seek, close)

    def file(self, base, rel):
        p = os.path.realpath(os.path.join(base, rel))
        if not p.startswith(os.path.realpath(base) + os.sep) or not os.path.isfile(p):
            return self.send(404, {"error": "not found"})
        with open(p, "rb") as f:
            self.send(200, body=f.read(), ctype=TYPES.get(os.path.splitext(p)[1], "application/octet-stream"),
                      headers=(("X-Frame-Options", "SAMEORIGIN"),))

    def annex(self, path: str, q: dict):
        """GET /annex/<id>/… : our own page files (a traveller's chat window), and the other office's data through annex.py."""
        import annex
        m = re.fullmatch(r"/annex/([a-z0-9_-]{1,24})(/.*)?", path)
        a = None if self.app.demo else next((x for x in annex.clean(self.app.cfg.data.get("annexes")) if m and x["id"] == m.group(1)), None)
        if not a or self.app.demo:
            return self.send(404, {"error": "no such annex"})
        rest = m.group(2) or ""
        if rest == "":
            return self.send(303, body=b"", headers=(("Location", f"/annex/{a['id']}/"),))
        if rest in ("/", "/index.html"):
            return self.file(WEB, "index.html")
        if not rest.startswith("/api/"):
            return self.file(WEB, rest.lstrip("/"))
        if not self.token_ok(q):
            return self.send(401, {"error": "token required", "token": True})
        arg = lambda k: (q.get(k) or [""])[0]  # noqa: E731
        if rest == "/api/office":
            code, d = annex.office(a)
            if code == 200:
                d = {**d, "ver": web_ver()}
            return self.send(code, d)
        if rest == "/api/pic":
            got = annex.pic(a, arg("room"), arg("i"), arg("v"))
            if not got:
                return self.send(404, {"error": "no picture"})
            return self.send(200, body=got[0], ctype=got[1], headers=(("Content-Security-Policy", "default-src 'none'"), ("Cache-Control", "private, max-age=300")))
        if rest == "/api/img":
            got = annex.img(a, q)
            if not got:
                return self.send(404, {"error": "no image"})
            return self.send(200, body=got[0], ctype=got[1], headers=(("Content-Security-Policy", "default-src 'none'"), ("Cache-Control", "private, max-age=300")))
        code, d = annex.get_json(a, rest, q)          # chat relay, only for an annex with "chat": true
        return self.send(code, d)

    def annex_post(self, path: str, d: dict):
        import annex
        m = re.fullmatch(r"/annex/([a-z0-9_-]{1,24})(/api/[a-z/]{1,32})", path)
        a = None if self.app.demo else next((x for x in annex.clean(self.app.cfg.data.get("annexes")) if m and x["id"] == m.group(1)), None)
        if not a or self.app.demo:
            return self.send(404, {"error": "no such annex"})
        from config import DATA
        code, out = annex.post_json(a, m.group(2), d, DATA)
        return self.send(code, out)

    def peer_loopback(self) -> bool:
        try:
            ip = ipaddress.ip_address(str(self.client_address[0]).split("%")[0])
        except ValueError:
            return False
        if ip.version == 6 and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        return ip.is_loopback

    def host_ok(self) -> bool:
        """Reject unexpected Host headers (DNS rebinding) unless serving on all interfaces."""
        host = (self.headers.get("Host") or "").lower()
        if host in self.app.allowed_hosts:
            return True
        if TS_HOST.match(host):
            # EN: Tailscale Serve (`tailscale serve --bg 8765`) answers https://<machine>.<tailnet>.ts.net/ for your own
            #     devices only and proxies to 127.0.0.1 here, keeping that Host and adding Tailscale-User-Login (it first
            #     deletes any copy the client sent, and Funnel traffic from the public internet never gets one). So we
            #     accept a .ts.net Host only when the TCP peer is loopback (the Serve proxy on this machine) AND that header
            #     is present. That still refuses DNS rebinding (a page cannot point a ts.net name at your 127.0.0.1, and
            #     a rebound page could not get the header from Serve) and Funnel. From any other peer (--host 0.0.0.0) a
            #     .ts.net Host is accepted only with MEOWFFICE_TOKEN set, which every request must then carry anyway.
            #     Origin stays strict: a POST's Origin must be the same https://<that host> (see origin_ok).
            # KO: Tailscale Serve(`tailscale serve --bg 8765`)는 https://<기기>.<tailnet>.ts.net/ 을 내 기기들에만 열고 여기
            #     127.0.0.1 로 넘기며, Host 는 그대로 두고 Tailscale-User-Login 을 붙인다(클라이언트가 보낸 같은 헤더는 먼저
            #     지우고, 인터넷에서 오는 Funnel 요청에는 붙이지 않는다). 그래서 .ts.net Host 는 TCP 상대가 루프백(이 기기의
            #     Serve 프록시)이고 그 헤더가 있을 때만 받는다. DNS 리바인딩(남의 페이지가 ts.net 이름을 내 127.0.0.1 로 돌릴 수
            #     없고, 돌린 페이지는 Serve 를 거치지 않아 헤더를 못 얻음)과 Funnel 은 여전히 막힌다. 그 밖의 상대(--host 0.0.0.0)
            #     에서 오는 .ts.net Host 는 MEOWFFICE_TOKEN 이 있을 때만 받는다(그때는 모든 요청이 토큰을 내야 한다).
            #     Origin 검사는 그대로다: POST 의 Origin 은 같은 https://<그 Host> 여야 한다(origin_ok).
            # JA: Tailscale Serve（`tailscale serve --bg 8765`）は https://<マシン>.<tailnet>.ts.net/ を自分の端末だけに公開し、
            #     ここ 127.0.0.1 へ転送する。Host はそのままで Tailscale-User-Login を付ける（クライアントが送った同名ヘッダーは
            #     先に消し、インターネットからの Funnel の要求には付けない）。そこで .ts.net の Host は、TCP の相手がループバック
            #     （この端末の Serve プロキシ）でそのヘッダーがあるときだけ受ける。DNS リバインディング（他人のページが ts.net の
            #     名前を自分の 127.0.0.1 に向けられず、向けたページは Serve を通らないのでヘッダーを得られない）と Funnel は引き続き
            #     拒む。それ以外の相手（--host 0.0.0.0）からの .ts.net Host は MEOWFFICE_TOKEN があるときだけ受ける（その場合
            #     すべての要求がトークンを要る）。Origin は厳しいまま：POST の Origin は同じ https://<その Host>（origin_ok）。
            if self.peer_loopback():
                return bool(self.headers.get("Tailscale-User-Login"))
            return bool(self.app.token)
        if self.app.any_host:
            return bool(host)
        try:   # any loopback literal on our port
            h, _, port = host.rpartition(":")
            return ipaddress.ip_address(h.strip("[]")).is_loopback and port == str(self.server.server_address[1])
        except ValueError:
            return False

    def origin_ok(self) -> bool:
        """POSTs must come from this page: Origin (if sent) must match Host.
        Behind Tailscale Serve the page is https://<host>.ts.net and Host is that same name, so it matches as is."""
        origin = self.headers.get("Origin")
        if origin is None:
            return True
        return urlparse(origin).netloc.lower() == (self.headers.get("Host") or "").lower()

    def token_ok(self, q) -> bool:
        tok = self.app.token
        if not tok:
            return True
        got = self.headers.get("X-Meowffice-Token") or ""
        if not got:
            for part in (self.headers.get("Cookie") or "").split(";"):
                k, _, v = part.strip().partition("=")
                if k == "mw_token":
                    got = v
        return hmac.compare_digest(got.encode(), tok.encode())

    def body(self, limit: int = MAX_BODY) -> dict | None:
        if "application/json" not in (self.headers.get("Content-Type") or ""):
            return None                    # forces a CORS preflight for cross-site requests
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if n <= 0 or n > limit:
            return None
        try:
            d = json.loads(self.rfile.read(n).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return None
        return d if isinstance(d, dict) else None

    # ── GET
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if not self.host_ok():
            return self.send(421, {"error": "unexpected Host header"})
        u = urlparse(self.path)
        path, q = u.path, parse_qs(u.query)
        arg = lambda k, d="": (q.get(k) or [d])[0]  # noqa: E731
        app = self.app
        if path in ("/", "/index.html"):
            tok = arg("token")
            if app.token and tok and hmac.compare_digest(tok.encode(), app.token.encode()):
                # Keep the token in a cookie and drop it from the address bar.
                return self.send(303, body=b"", headers=(("Location", "/"), (
                    "Set-Cookie", f"mw_token={tok}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000")))
            return self.file(WEB, "index.html")
        if path.startswith("/annex/"):                # a traveller's chat, relayed to the office it lives in (annex.py)
            return self.annex(path, q)
        if not path.startswith("/api/"):
            return self.file(WEB, path.lstrip("/"))
        if not self.token_ok(q):
            return self.send(401, {"error": "token required", "token": True})
        import annex
        peer = annex.from_peer(self.headers)          # another Meowffice asking (Settings → Travellers → share)
        if peer:
            no = annex.peer_refusal({} if app.demo else app.cfg.data, "GET", path)
            if no:
                return self.send(*no)
        if path == "/api/agentsetup":
            # Settings sheet "Let your agents decorate": the commands that connect each harness to the built-in MCP server.
            import mcp_server
            url = f"http://127.0.0.1:{app.port}"
            return self.send(200, {"harnesses": [{k: v for k, v in mcp_server.setup(h, url).items() if k != "argv"} for h in mcp_server.HARNESSES]})
        if path == "/api/remote":
            # Phone access (Settings sheet): Tailscale status only, never changes anything.
            return self.send(200, {**remote.status(app.port, demo=bool(app.demo)), "local": app.local_url})
        if path == "/api/meetings":
            return self.send(200, app.meet.listing() if app.meet else {"ok": True, "demo": True, "current": None, "past": []})
        if path == "/api/meeting":
            if arg("fmt") == "md":
                doc = app.meet.markdown(arg("id")) if app.meet else None
                if doc is None:
                    return self.send(404, {"error": "no such meeting"})
                return self.send(200, body=doc.encode(), ctype="text/markdown; charset=utf-8",
                                 headers=(("Content-Disposition", f'attachment; filename="meeting-{arg("id")}.md"'),))
            m = app.meet.get(arg("id")) if app.meet else None
            return self.send(200, {"ok": True, "meeting": m}) if m else self.send(404, {"error": "no such meeting"})
        name = arg("tmux")
        if path == "/api/office":
            if app.demo:
                snap = app.demo.snapshot(app.ledger.keys)
            else:
                snap = app.meet.overlay(app.col.snapshot)
            trip = None
            if not app.demo:
                tc, lst = annex.trip_cfg(app.cfg.data), annex.clean(app.cfg.data.get("annexes"))
                trip = {"see": tc["see"], "share": tc["share"], "room": tc["room"],
                        "offices": [{"id": x["id"], "name": x["name"], "chat": x["chat"]} for x in lst]}
                if tc["see"] and lst and not peer:   # travellers: never handed on to another office (no loops)
                    snap = {**snap, "agents": list(snap.get("agents") or []) + annex.trip_agents(lst, tc["room"])}
            if not app.demo and arg("mw") == "tower":   # Meoworld's tower: the same page with its own floors (mwtower.py)
                import mwtower
                snap = mwtower.overlay(snap, app.cfg.data)
            return self.send(200, {**snap, "ver": web_ver(), "sys": {"gpu": app.sys.has_gpu}, "diag": DIAG_ON, **({"trip": trip} if trip else {})})
        if path == "/api/diag" and DIAG_ON:
            return self.send(200, {"log": list(DIAG_LOG)})
        if path == "/api/agent":
            if app.demo:
                d = app.demo.detail(name, app.ledger.keys)
            else:
                with app.lock:
                    d = app.col.detail(name)
            return self.send(200, d) if d else self.send(404, {"error": "no such agent"})
        if path == "/api/away":
            try:
                since = float(arg("since", "0"))
            except ValueError:
                since = 0.0
            if app.demo:
                return self.send(200, app.demo.away(since))
            with app.lock:
                return self.send(200, app.col.away(since))
        if path == "/api/sys":
            return self.send(200, app.sys.snapshot())
        if path == "/api/procs":
            return self.send(200, app.sys.procs())
        if path == "/api/gadget":
            # A gadget's own files: only the model / sky listed for it in office.json ("gadgets")
            got = gadget_file(app.demo.office if app.demo else app.cfg.data, arg("id"), arg("f") or "model", int(arg("s")) if arg("s").isdigit() else 0)
            if not got:
                return self.send(404, {"error": "no such gadget file"})
            return self.send(200, body=got[0], ctype=got[1], headers=(("Content-Security-Policy", "default-src 'none'"), ("Cache-Control", "private, max-age=3600")))
        if path == "/api/pic":
            # Pictures on a room wall: only files listed under that room in office.json ("pictures")
            try:
                got = app.cfg.picture(arg("room") or "", int(arg("i") or 0))
            except ValueError:
                got = None
            if not got:
                return self.send(404, {"error": "no picture"})
            return self.send(200, body=got[0], ctype=got[1], headers=(("Content-Security-Policy", "default-src 'none'"), ("Cache-Control", "private, max-age=300")))
        if path == "/api/img":
            # Chat images: only paths seen in a transcript (allow-list in transcripts.image_file)
            vid = video_file(arg("p"))
            if vid:
                return self.stream(*vid)
            got = image_file(arg("p"))
            if not got:
                return self.send(404, {"error": "no image"})
            # The chat redraws its bubbles on every new line; without this each redraw downloaded every picture again.
            return self.send(200, body=got[0], ctype=got[1], headers=(("Content-Security-Policy", "default-src 'none'"), ("Cache-Control", "private, max-age=600")))
        # Everything below reads one live session.
        if not app.live(name):
            return self.send(404, {"error": "no such session"})
        if path == "/api/chat":
            if app.demo:
                d = app.demo.chat(name)
                return self.send(200, d) if d else self.send(404, {"error": "no chat"})
            try:
                lim = int(arg("limit") or 150)
            except ValueError:
                lim = 150
            return self.send(200, chat_view(name, lim, arg("scr") == "1"))
        if path == "/api/panestate":
            return self.send(200, {"alt": False, "mouse": False} if app.demo else tmux_io.pane_state(name))
        if path == "/api/screen":
            s = app.demo.screen(name) if app.demo else tmux_io.screen(name)
            if not s:
                return self.send(404, {"error": "no screen"})
            tmux_io.touch(name)
            h = str(hash((s["cols"], s["rows"], s["cx"], s["cy"], s["cursor"], tuple(s["lines"]))))
            if h == arg("h"):
                return self.send(200, {"same": True, "h": h})
            return self.send(200, {**s, "h": h})
        return self.send(404, {"error": "not found"})

    # ── POST
    def do_POST(self):
        if not self.host_ok():
            return self.send(421, {"error": "unexpected Host header"})
        if not self.origin_ok():
            return self.send(403, {"error": "cross-origin request refused"})
        u = urlparse(self.path)
        if not self.token_ok(parse_qs(u.query)):
            return self.send(401, {"error": "token required", "token": True})
        import annex
        if annex.from_peer(self.headers):             # another Meowffice: only the chat's own requests, and only if shared
            no = annex.peer_refusal({} if self.app.demo else self.app.cfg.data, "POST", u.path)
            if no:
                return self.send(*no)
        if u.path == "/api/upload-video":
            cl = self.headers.get("Content-Length") or ""
            code, res = save_video(self.rfile, self.headers.get("Content-Type") or "", int(cl) if cl.isdigit() else 0, bool(self.app.demo))
            return self.send(code, res, headers=(() if code == 200 else (("Connection", "close"),)))
        d = self.body(UPLOAD_BODY if u.path == "/api/upload" else MAX_BODY)
        if d is None:
            if u.path == "/api/upload" and (self.headers.get("Content-Length") or "0").isdigit() \
                    and int(self.headers.get("Content-Length")) > UPLOAD_BODY:
                return self.send(413, {"error": "100 MB at most", "code": "big"}, headers=(("Connection", "close"),))
            return self.send(400, {"error": "send a JSON object with Content-Type: application/json"})
        app = self.app
        if u.path.startswith("/annex/"):               # a traveller's chat: relayed to the office it lives in (annex.py)
            return self.annex_post(u.path, d)
        if u.path == "/api/upload":
            code, res = save_upload(d, bool(app.demo))
            return self.send(code, res)
        if u.path == "/api/dismiss":
            key = str(d.get("key") or "")
            if not key:
                return self.send(400, {"error": "key missing"})
            app.ledger.add(key)
            return self.send(200, {"ok": True})
        if u.path == "/api/office/edit":
            code, res = app.edit(d, parse_qs(u.query).get("mw", [""])[0] == "tower")
            return self.send(code, res)
        if u.path == "/api/wake":
            code, res = app.wake(str(d.get("id") or ""))
            return self.send(code, res)
        if u.path == "/api/meeting":
            code, res = app.meeting(d)
            return self.send(code, res)
        if u.path == "/api/purge":
            code, res = app.purge(str(d.get("id") or ""), d.get("dry") is not False)
            return self.send(code, res)
        if u.path == "/api/sleep":
            code, res = app.sleep(str(d.get("id") or ""))
            return self.send(code, res)
        if u.path == "/api/diag":
            # Layout diagnostics from a phone (viewport numbers only), kept in memory when MEOWFFICE_DIAG=1.
            if DIAG_ON:
                rec = {"t": time.time(), **{k: d[k] for k in list(d)[:48] if isinstance(d[k], (int, float, str, bool))}}
                DIAG_LOG.append(rec)
                try:                                   # also on disk (~/.meowffice/diag.log), so a restart keeps it
                    with open(DATA / "diag.log", "a", encoding="utf-8") as f:
                        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                except OSError:
                    pass
            return self.send(200, {"ok": DIAG_ON})
        name = str(d.get("tmux") or "")
        if not app.live(name):
            return self.send(404, {"error": "no such session"})
        if u.path == "/api/click":       # a press in the chat's screen popup → a mouse click on that cell
            x, y = d.get("x"), d.get("y")
            if not (isinstance(x, int) and isinstance(y, int)):
                return self.send(400, {"error": "x and y must be numbers"})
            if app.demo:
                return self.send(200, {"ok": False, "demo": True})
            return self.send(200, {"ok": tmux_io.click(name, x, y)})
        if u.path == "/api/input":
            data = d.get("data")
            if not isinstance(data, str) or len(data) > 100_000:
                return self.send(400, {"error": "data must be a string"})
            if app.demo:
                return self.send(200, {"ok": app.demo.input(name, data, bool(d.get("paste"))), "demo": True})
            ok = tmux_io.send(name, data, paste=bool(d.get("paste")), keep_mode=bool(d.get("keepMode")))
            return self.send(200 if ok else 500, {"ok": ok})
        if u.path == "/api/scroll":
            if app.demo:
                return self.send(200, {"ok": True, "demo": True})
            try:
                ok = tmux_io.scroll(name, pages=int(d.get("pages") or 0), lines=int(d.get("lines") or 0), exit_=bool(d.get("exit")))
            except (TypeError, ValueError):
                return self.send(400, {"error": "bad numbers"})
            return self.send(200, {"ok": ok})
        if u.path == "/api/resize":
            if app.demo:
                return self.send(200, {"ok": False, "demo": True})
            if d.get("reset"):
                tmux_io.reset_size(name)
                return self.send(200, {"ok": True})
            try:
                ok = tmux_io.resize(name, int(d.get("cols")), int(d.get("rows")), claim=d.get("claim") is True)
            except (TypeError, ValueError):
                return self.send(400, {"error": "bad size"})
            return self.send(200, {"ok": ok})
        return self.send(404, {"error": "not found"})


def _trash(path: Path) -> str:
    """Move a file or folder to the Trash (macOS ~/.Trash, Linux the XDG trash); if that is not allowed, to
    ~/.meowffice/trash. Never deletes. Returns where it went, or "" if it could not be moved."""
    import shutil
    if not path.exists():
        return ""
    stamp = time.strftime("%Y%m%d-%H%M%S")
    home = Path.home()
    if winsys.WIN and winsys.recycle(path):       # Windows: the Recycle Bin; if refused, ~/.meowffice/trash below
        return "Recycle Bin"
    xdg = Path(os.environ.get("XDG_DATA_HOME") or (home / ".local" / "share")) / "Trash"
    spots = [home / ".Trash"] if sys.platform == "darwin" else [] if winsys.WIN else [xdg / "files"]
    spots.append(Path(os.environ.get("MEOWFFICE_HOME") or (home / ".meowffice")) / "trash")
    for spot in spots:
        try:
            spot.mkdir(parents=True, exist_ok=True)
            to = spot / path.name
            if to.exists():
                to = spot / f"{path.name} {stamp}"
            shutil.move(str(path), str(to))
            if spot == xdg / "files":          # the trash spec's note, so file managers can restore it
                try:
                    (xdg / "info").mkdir(parents=True, exist_ok=True)
                    (xdg / "info" / f"{to.name}.trashinfo").write_text(
                        f"[Trash Info]\nPath={path}\nDeletionDate={time.strftime('%Y-%m-%dT%H:%M:%S')}\n", encoding="utf-8")
                except OSError:
                    pass
            return str(to)
        except OSError:
            continue
    return ""


def main():
    if os.name == "nt":          # Windows consoles are not UTF-8 (cp949, cp932 …): printing "→" or Korean would raise
        for st in (sys.stdin, sys.stdout, sys.stderr):
            try:
                st.reconfigure(encoding="utf-8", errors="replace")
            except (AttributeError, ValueError):
                pass
    ap = argparse.ArgumentParser(description="Meowffice: a pixel cat office for your tmux agents")
    ap.add_argument("--version", action="version", version=f"meowffice {VERSION}")
    ap.add_argument("--host", default="127.0.0.1", help="address to listen on (default 127.0.0.1)")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--config", help="path to office.json")
    ap.add_argument("--demo", action="store_true", help="show a built-in fake office; no tmux needed")
    ap.add_argument("--install", action="store_true", help="start Meowffice automatically at login (launchd/systemd)")
    ap.add_argument("--uninstall", action="store_true", help="undo --install")
    ap.add_argument("--open", action="store_true", help="start Meowffice if it is not running, then open it in a window of its own")
    ap.add_argument("--tab", action="store_true", help="with --open or --app: use a normal browser tab instead")
    ap.add_argument("--app", nargs="?", const="", metavar="FOLDER",
                    help="make a launcher icon (macOS: Meowffice.app in ~/Applications or FOLDER; Linux: .desktop entry)")
    args = ap.parse_args()
    if args.app is not None or args.open:
        import autostart
        sys.exit(autostart.make_app(args) if args.app is not None else autostart.open_office(args))
    if args.install or args.uninstall:
        import autostart
        sys.exit(autostart.install(args) if args.install else autostart.uninstall())

    app = App(args)
    H.app = app
    if not app.demo and not tmux_io.available():
        print("warning: psmux (tmux for Windows) not found — install it (docs/WINDOWS.md), or try --demo" if winsys.WIN
              else "warning: tmux not found — install it, or try --demo", flush=True)
    elif not app.demo:
        # The office manager: one empty tmux session to start agents in (config.py MANAGER). Made here once; if you
        # close it, it is not made again until you wake it on the page or restart the server.
        m = app.cfg.manager()
        if m and m not in app.cfg.ignore() and not tmux_io.exists(m):
            ok = tmux_io.start(m, "", os.path.expanduser("~"))
            print(f"office manager: {'opened' if ok else 'could not open'} tmux session {m}", flush=True)
        for name, meta in app.cfg.agents().items():   # agents.<session>.wake_on_start
            if behaviour_of(meta)["wake_on_start"] and not meta.get("hidden") and not tmux_io.exists(name):
                code, out = app.wake(name)
                print(f"wake on start: {name} → {'woken' if code == 200 else out.get('error', code)}", flush=True)
    threading.Thread(target=app.loop, daemon=True).start()
    threading.Thread(target=app.sys.loop, daemon=True).start()
    import meoworld                      # one server, one tree: / (the door), /meowffice/…, /meoworld/…
    srv = QuietHTTPServer((args.host, args.port), meoworld.handler(H))
    srv.daemon_threads = True
    shown = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
    print(f"Meowffice{' (demo)' if app.demo else ''}: http://{shown}:{args.port}/", flush=True)
    if args.host not in ("127.0.0.1", "localhost", "::1") and not app.token:
        print("warning: listening beyond localhost without MEOWFFICE_TOKEN — anyone who can reach this port "
              "can type into your tmux sessions", flush=True)
    if not app.demo and app.cfg.path:
        print(f"config: {app.cfg.path}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
