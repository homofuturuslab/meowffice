"""State judge: decides what every agent is doing and builds the /api/office snapshot.

EN: Reads tmux screens, Claude Code session files and bot status files (read-only); writes only ~/.meowffice
    (event history for "While you were away"). Rules, first match wins:
      permission  a choice / approval menu is on screen
      error       2+ tool errors in a row (Claude) or error text on a shell screen
      working     Claude busy / spinner / transcript changed < 30 s; agy footer "esc to cancel"; others: screen changed < 30 s
      idle        everything else (agy footer "? for shortcuts")
      away        configured as claude/agy but only a shell is running
      sleep       configured agent with no tmux session (drawn on the lounge sofa)
    Start at Collector.collect(), then _judge().
KO: tmux 화면·Claude Code 세션 파일·봇 상태 파일을 읽기만 하고, ~/.meowffice(자리 비운 사이 기록)에만 쓴다. 위 규칙을 위에서부터
    먼저 맞는 것으로 판정한다. agy 는 맨 아랫줄("? for shortcuts" = 대기, "esc to cancel" = 작업)로 본다 — 화면 변화만 보면
    창 크기가 바뀔 때마다 일하는 것처럼 보였다. Collector.collect() → _judge() 순으로 읽는다.
JA: tmux 画面・Claude Code のセッションファイル・ボットの状態ファイルを読むだけで、書くのは ~/.meowffice（留守の間の記録）だけ。
    上の規則を上から順に、最初に当てはまったもので判定する。agy は最下行（"? for shortcuts" = 待機、"esc to cancel" = 作業中）で見る —
    画面の変化だけだと、ウィンドウの大きさが変わるたびに作業中に見えた。Collector.collect() → _judge() の順に読む。
"""
from __future__ import annotations

import datetime
import hashlib
import json
import re
import time
from pathlib import Path

import menus
import tmux_io
from config import AGENT_KINDS, BOT_ROOM, DATA, Config, Ledger, behaviour_of, can_sleep, dig, read_json, sleep_of, wake_of, with_lobby
from transcripts import _short, agy_conversation, agy_items, analyze_transcript, claude_sessions, last_sentence, note_live, transcript_path

EVENTS = DATA / "events.jsonl"
WORK_SEC = 30          # transcript / screen changed within this → working

# Approval prompts (Claude Code, agy). Only searched in the bottom 15 lines.
PERM_RE = re.compile(r"Do you want to (proceed|make|create|run|allow|fetch|use)|❯\s*1\.\s*Yes\b|\(y/n\)|Allow this|Approve\?|Paste the authorization code", re.I)
ERR_RE = re.compile(r"Traceback \(most recent call last\)|^\w*Error: |API Error|command not found", re.M)
CLAUDE_BUSY_RE = re.compile(r"esc to interrupt|\(\d+s · ", re.I)
OPENCODE_BUSY_RE = re.compile(r"\besc\s+(again\s+to\s+)?interrupt\b", re.I)
OPENCODE_PERM_RE = re.compile(r"Permission required|Allow once|Allow always", re.I)
BG_WAIT_RE = re.compile(r"Waiting for (\d+) background (?:agent|task)", re.I)


def W(en: str, ko: str, ja: str) -> dict:
    """A string in the three page languages."""
    return {"en": en, "ko": ko, "ja": ja}


def _epoch(v) -> float:
    if isinstance(v, (int, float)):
        return float(v) / 1000 if v > 1e12 else float(v)
    if isinstance(v, str) and v:
        try:
            return datetime.datetime.fromisoformat(v.replace("Z", "+00:00")).timestamp()
        except ValueError:
            return 0.0
    return 0.0



# ───────────────────────────────────────── collector
# EN: collect() runs every 3 s in a background thread (even with no browser open) so state changes are recorded
#     for "While you were away". One tmux capture per session per round; transcripts are cached by mtime.
# KO: collect() 는 브라우저가 없어도 3초마다 돈다 — 자리 비운 사이의 변화를 남기려고. 세션마다 한 바퀴에 화면을 한 번 읽고,
#     대화 기록은 mtime 으로 캐시한다.
# JA: collect() はブラウザがなくても 3 秒ごとに動く — 留守の間の変化を残すため。1 周につきセッションごとに画面を 1 回読み、
#     会話記録は mtime でキャッシュする。
def _note(notes: dict, name: str) -> str:
    """A note posted with the MCP tool agent_note, shown for 30 minutes."""
    n = notes.get(name) if isinstance(notes, dict) else None
    if isinstance(n, dict) and time.time() - float(n.get("at") or 0) < 1800:
        return str(n.get("text") or "")[:80]
    return ""


class Collector:
    def __init__(self, cfg: Config, ledger: Ledger):
        self.idle_at: dict = {}   # session → when it was first seen doing nothing (auto sleep)
        self.due: list = []       # sessions whose auto-sleep time has come (taken by the server loop)
        self.cfg = cfg
        self.ledger = ledger
        # Speech bubbles (the last sentence of a new reply) are only made for replies written after this feature first
        # ran here, so the first start does not put a bubble over every idle agent at once.
        self.said_base = self._said_base()
        self._agy_said: dict = {}   # agy session → (idle since, text, stamp)
        self.pane_hash: dict = {}
        self.prev_state: dict = {}
        self.prev_bot: dict = {}
        self.last_kind: dict = {}
        self.last_live: dict = {}
        self._detail: dict = {}
        self.snapshot: dict = {"agents": [], "rooms": [], "bots": [], "t": 0, "decisions": {"bySession": {}}, "fails": {}}
        self.events: list = self._load_events()
        self.seen_bot_keys = {e.get("key") for e in self.events if e.get("key")}
        for e in self.events:
            if e.get("kind") == "sleep":
                self.last_live[e.get("agent")] = e.get("t", 0)

    # history ─────────────────────────────
    def _load_events(self) -> list:
        out = []
        try:
            for line in EVENTS.read_text(encoding="utf-8").splitlines()[-1000:]:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    pass
        except OSError:
            pass
        return out

    def _emit(self, ev: dict):
        self.events.append(ev)
        self.events = self.events[-1000:]
        try:
            DATA.mkdir(parents=True, exist_ok=True)
            if EVENTS.exists() and EVENTS.stat().st_size > 1_000_000:
                EVENTS.replace(EVENTS.with_suffix(".old.jsonl"))
            with open(EVENTS, "a", encoding="utf-8") as f:
                f.write(json.dumps(ev, ensure_ascii=False) + "\n")
        except OSError:
            pass

    def _pane_changed_at(self, name: str, text: str) -> float:
        h = hashlib.md5(text.encode(), usedforsecurity=False).hexdigest()
        old = self.pane_hash.get(name)
        now = time.time()
        if not old or old[0] != h:
            # A screen seen for the first time doesn't count as "just changed" (otherwise
            # everyone looks busy right after a restart).
            self.pane_hash[name] = (h, now if old else 0.0)
            return now if old else 0.0
        return old[1]

    # judging ─────────────────────────────
    def _judge(self, s: dict, cs: dict | None, meta: dict) -> dict:
        name = s["name"]
        prog = s.get("program") or ("claude" if cs else "")
        raw = tmux_io.capture_raw(name)
        lines = menus.plain(raw)
        pane = "\n".join(lines[-40:])
        tail15 = "\n".join(pane.rstrip().splitlines()[-15:])
        changed = self._pane_changed_at(name, pane)
        now = time.time()
        kind = prog if prog in AGENT_KINDS else "shell"
        info: dict = {"kind": kind}
        menu = menus.parse_menu(lines) if kind != "shell" else None

        if kind == "shell" and meta.get("kind") in AGENT_KINDS:
            info.update(state="away", why=W("Configured for {} but only a shell is running".format(meta["kind"]),
                                              "{} 로 설정됐지만 셸만 있음".format(meta["kind"]),
                                              "{} の設定だがシェルだけ".format(meta["kind"])))
            return info

        if kind == "claude" and cs:
            tr = analyze_transcript(transcript_path(cs.get("cwd", ""), cs.get("sessionId", "")))
            info["transcript"] = tr
            status = cs.get("status", "")
            pend = tr.get("pending", "")
            if (PERM_RE.search(tail15) and (pend or status != "idle")) or menu:
                x = pend or "tool"
                info.update(state="permission", tool=pend,
                            why=W(f"Approval prompt on screen ({x})", f"승인 프롬프트가 화면에 있음 ({pend or '도구'})",
                                  f"承認プロンプトが画面に出ている（{pend or 'ツール'}）"))
            elif tr.get("errRun", 0) >= 2:
                n = tr["errRun"]
                info.update(state="error", why=W(f"{n} tool errors in a row", f"도구 오류 {n}번 연속", f"ツールのエラーが{n}回連続"))
            # Working = the screen shows Claude's spinner line ("esc to interrupt"), or status=busy while the screen is still
            # changing. status=busy and a fresh transcript alone lag behind: they kept a finished, idle cat "thinking" for ~30 s.
            elif BG_WAIT_RE.search(tail15) and not CLAUDE_BUSY_RE.search(tail15):
                # "Waiting for N background agent(s) to finish": the cat replied and is only waiting on helpers it started.
                # Show it as idle with a background count instead of "working" (owner 11/28).
                m = BG_WAIT_RE.search(tail15)
                info.update(state="idle", bg=int(m.group(1)), asks=bool(tr.get("asks")),
                            why=W(f"waiting for {m.group(1)} background agent(s)", f"백그라운드 에이전트 {m.group(1)}개 기다리는 중",
                                  f"バックグラウンドのエージェント {m.group(1)} 件を待機中"))
            elif CLAUDE_BUSY_RE.search(tail15) or (status == "busy" and changed and now - changed < 15):
                # "@thinking" is turned into "Thinking" in the page's language.
                doing = pend or ("@thinking" if tr.get("lastRole") in ("thinking", "user", "tool_result") else "")
                st = f"status={status or '-'}"
                info.update(state="working", tool=doing, why=W(st, st, st))
            else:
                # status=shell means "idle, but a background shell is running".
                m = re.search(r"(\d+) shells?", tail15)
                bg = int(m.group(1)) if m else (1 if status == "shell" else 0)
                st = f"status={status or '-'}"
                info.update(state="idle", bg=bg, asks=bool(tr.get("asks")),
                            why=W(f"{st} · last turn was a reply", f"{st} · 마지막은 답변", f"{st}・最後は返答"))
            info["since"] = (cs.get("statusUpdatedAt") or 0) / 1000
        else:
            # agy, shells, and Claude without a session file: judge by the screen only.
            foot = "\n".join(l.strip() for l in tail15.splitlines()[-4:])
            if PERM_RE.search(tail15) or (kind in AGENT_KINDS and menu):   # Claude before its first turn (e.g. "trust this folder?") has no session file yet
                info.update(state="permission", why=W("A choice menu is on screen", "선택 화면이 떠 있음", "選択メニューが画面に出ている"))
            elif kind == "shell" and ERR_RE.search(tail15):
                info.update(state="error", why=W("Error text on screen", "화면에 오류 문구", "画面にエラーの文字"))
            elif kind == "codex" and re.search(r"esc to interrupt", tail15, re.I):
                # Codex CLI shows "Working (12s • esc to interrupt)" while it runs.
                info.update(state="working", why=W("Footer shows esc to interrupt (working)", "아랫줄에 esc to interrupt (일하는 중)", "下の行に esc to interrupt（作業中）"))
            elif kind == "codex":
                # Codex always shows "esc to interrupt" while it runs, so without it it is waiting. Judging by screen
                # changes made it look busy for 30 s whenever its window was opened or resized (user video 12/21).
                info.update(state="idle", why=W("No esc to interrupt on screen (waiting for input)",
                                                "화면에 esc to interrupt 없음 (입력 대기)", "画面に esc to interrupt なし（入力待ち）"))
            elif kind == "opencode" and OPENCODE_PERM_RE.search(tail15):
                info.update(state="permission", why=W("Permission prompt on screen", "승인 화면이 떠 있음", "承認の画面が出ている"))
            elif kind == "opencode" and OPENCODE_BUSY_RE.search(tail15):
                # opencode shows "esc interrupt" next to its spinner while it runs.
                info.update(state="working", why=W("Screen shows esc interrupt (working)", "화면에 esc interrupt (일하는 중)", "画面に esc interrupt（作業中）"))
            elif kind == "agy" and re.search(r"^\? for shortcuts\b", foot, re.M):
                # agy's footer says "? for shortcuts" when idle and "esc to cancel" when working.
                # Judging by screen changes alone made it look busy whenever its window was resized.
                info.update(state="idle", why=W("Footer shows ? for shortcuts (waiting for input)",
                                                "맨 아랫줄이 ? for shortcuts (입력 대기)", "最下行が ? for shortcuts（入力待ち）"))
            elif kind == "agy" and re.search(r"^esc to cancel\b", foot, re.M | re.I):
                info.update(state="working", why=W("Footer shows esc to cancel (working)",
                                                   "맨 아랫줄이 esc to cancel (일하는 중)", "最下行が esc to cancel（作業中）"))
            elif changed and now - changed < WORK_SEC:
                n = int(now - changed)
                info.update(state="working", why=W(f"Screen changed {n}s ago", f"화면이 {n}초 전에 바뀜", f"{n}秒前に画面が変わった"))
            else:
                info.update(state="idle", why=W("No screen change", "화면 변화 없음", "画面の変化なし"))
            info["since"] = changed

        # What the user is asked to decide: a menu on screen, or an idle reply that asks something.
        dec = None
        if menu and info["state"] == "permission":
            dec = {"key": "p-" + menus.sig(name, menu["question"], *[o["label"] for o in menu["options"]]),
                   "kind": "prompt", "question": menu["question"][-400:],
                   "options": [str(o.get("label") or "")[:60] for o in menu["options"]][:6]}   # shown in the bubble over the desk
        elif kind != "shell" and info["state"] == "idle":
            pc = menus.parse_chat(lines, kind == "agy", raw)
            if pc:
                # The bubble says the reply's closing sentence, as the chat shows it; the screen's own lines are cut at the pane width.
                line = last_sentence(self._reply(name, kind, info.get("transcript"), info.get("since") or 0)[0])
                dec = {"key": "c-" + menus.sig(name, pc["question"]), "kind": "chat", "question": pc["question"][-400:], "line": line}
        if dec and dec["key"] not in self.ledger:
            info["decision"] = dec
        elif not dec and info["state"] == "idle" and kind in ("claude", "agy"):
            said = self._said(name, kind, info.get("transcript") if kind == "claude" else None, info.get("since") or 0)
            if said:
                info["said"] = said
        return info

    # EN: The speech bubble over an idle agent: the closing sentence of its newest reply, with a key the page sends to
    #     /api/dismiss when you close the bubble or open the chat. The ledger is on the server, so a bubble closed on
    #     the phone is gone on the desktop too. Claude Code: from its transcript. agy: from its conversation database,
    #     looked up once each time it becomes idle (the lookup is slow).
    # KO: 한가한 에이전트 위의 대사 말풍선: 가장 새 답변의 맺음 문장과, 말풍선을 닫거나 대화를 열 때 화면이 /api/dismiss 로
    #     보내는 키. 닫은 기록이 서버에 있어서 폰에서 닫으면 데스크탑에서도 사라진다. Claude Code 는 대화 기록에서,
    #     agy 는 대화 DB 에서 읽는다(느려서 한가해질 때마다 한 번만).
    # JA: 手が空いたエージェントの上のセリフ吹き出し: 最新の返答の結びの一文と、吹き出しを閉じるかチャットを開いたときに画面が
    #     /api/dismiss に送るキー。閉じた記録はサーバーにあるので、スマホで閉じればデスクトップでも消える。Claude Code は会話記録、
    #     agy は会話 DB から読む（遅いので手が空くたびに 1 回だけ）。
    def _reply(self, name: str, kind: str, tr: dict | None, since: float) -> tuple:
        """The newest reply of an idle agent: (text, stamp, time written)."""
        text = stamp = ""
        when = since
        if kind == "claude":
            if not tr or tr.get("lastRole") != "assistant":
                return "", "", when
            text, stamp = tr.get("fullText") or "", tr.get("lastTs") or ""
            try:
                when = datetime.datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp() if stamp else (tr.get("mtime") or since)
            except ValueError:
                when = tr.get("mtime") or since
        else:
            hit = self._agy_said.get(name)
            if not hit or hit[0] != since:
                text = stamp = ""
                try:
                    conv = agy_conversation(name)
                    last = next((it for it in reversed(agy_items(conv, 30) if conv else []) if it.get("role") == "a" and it.get("kind") == "text"), None)
                    if last:
                        text, stamp = last.get("text") or "", str(last.get("ts") or last.get("id") or "")
                except Exception:      # a locked or half-written database: try again next time it becomes idle
                    text = ""
                hit = self._agy_said[name] = (since, text, stamp)
            _, text, stamp = hit
        return text, stamp, when

    def _said(self, name: str, kind: str, tr: dict | None, since: float) -> dict | None:
        text, stamp, when = self._reply(name, kind, tr, since)
        if not text or when <= self.said_base:
            return None
        line = last_sentence(text)
        key = "s-" + menus.sig(name, stamp or text[-200:])
        return {"key": key, "text": line} if line and key not in self.ledger else None

    @staticmethod
    def _said_base() -> float:
        f = DATA / "said_base"
        try:
            return float(f.read_text().strip())
        except (OSError, ValueError):
            pass
        try:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(str(time.time()))
        except OSError:
            pass
        return time.time()

    def _room_ids(self, rooms: list) -> tuple:
        ids = [r["id"] for r in rooms]
        lounge = next((r["id"] for r in rooms if r["theme"] == "lounge"), "lounge")
        work = [i for i in ids if i != lounge] or ids
        dflt = self.cfg.default_room()
        return ids, lounge, (dflt if dflt in ids else work[0])

    def collect(self) -> dict:
        notes = read_json(DATA / "notes.json", {}) or {}   # "what I'm doing" lines posted via mcp_server.py
        self.cfg.reload()
        rooms = self.cfg.rooms()
        ids, lounge, dflt = self._room_ids(rooms)
        roster = self.cfg.agents()
        floors = self.cfg.floors(rooms)
        top = next((f["rooms"][0] for f in floors if not f.get("basement") and f["rooms"][0] != lounge), dflt)   # the office manager's seat
        live = tmux_io.sessions(self.cfg.ignore())
        cl = claude_sessions()
        live_names = {s["name"] for s in live}
        note_live(cl, live_names)        # history.json: which conversations each session has used
        agents, by_session = [], {}
        hidden = []
        for s in live:
            name = s["name"]
            meta = roster.get(name, {})
            if meta.get("hidden"):          # "Hide from office" (context menu / office.json): not drawn, listed in Settings
                hidden.append({"id": name, "name": meta.get("name") or name})
                continue
            cs = cl.get(name)
            j = self._judge(s, cs, meta)
            self.last_kind[name] = j["kind"]
            self.last_live[name] = time.time()
            room = meta.get("room") if meta.get("room") in ids else top if meta.get("manager") else dflt
            agents.append({
                "manager": bool(meta.get("manager")),
                "id": name,
                "name": meta.get("name") or ((cs or {}).get("name") if (cs or {}).get("nameSource") not in (None, "derived") else None) or name,   # Claude's auto-derived names ("meowffice-ed") are noise; prefer the tmux name
                "role": meta.get("role") or "",
                "room": room,
                "kind": j["kind"],
                "state": j["state"],
                "why": j.get("why", ""),
                "tool": j.get("tool", ""),
                "since": j.get("since") or 0,
                "last": (j.get("transcript") or {}).get("movedAt") or _moved_at(name, j),   # when its conversation last moved
                "bg": j.get("bg", 0),
                "asks": bool(j.get("asks")),
                "lastUser": (j.get("transcript") or {}).get("lastUser", ""),
                "said": j.get("said"),     # {key, text}: the closing sentence of a new reply, until dismissed
                # Claude Code Remote Control link, when the session has one.
                "remote": f"https://claude.ai/code/{cs['bridgeSessionId']}" if cs and cs.get("bridgeSessionId") else "",
                "guest": name not in roster,
                "canSleep": can_sleep(meta),
                "settings": _settings(meta),
                "model": _agent_model(j, name),
                "look": {k: meta[k] for k in ("fur", "outfit", "animal", "acc") if meta.get(k)},
                "fav": meta.get("fav") is True,
                "note": _note(notes, name),
            })
            if j.get("decision"):
                by_session[name] = [j["decision"]]
            self._detail[name] = j
        if self.cfg.sleepers():
            for key, meta in roster.items():
                if meta.get("hidden") and key not in live_names:
                    hidden.append({"id": key, "name": meta.get("name") or key})
                if key in live_names or meta.get("hidden"):
                    continue
                home = meta.get("room") if meta.get("room") in ids else top if meta.get("manager") else dflt
                agents.append({
                    "manager": bool(meta.get("manager")),
                    "id": key, "name": meta.get("name") or key, "role": meta.get("role") or "",
                    "room": lounge, "homeRoom": home,
                    "kind": meta.get("kind") or self.last_kind.get(key) or "claude",
                    "state": "sleep", "why": W("Configured, but no tmux session", "설정에 있고 tmux 세션 없음", "設定にあるが tmux セッションなし"),
                    "tool": "", "since": self.last_live.get(key, 0), "lastUser": "", "remote": "", "guest": False,
                    "look": {k: meta[k] for k in ("fur", "outfit", "animal", "acc") if meta.get(k)},
                    "fav": meta.get("fav") is True,
                    "canWake": bool(wake_of(meta)),
                    "settings": _settings(meta),
                })
        self._auto_sleep(agents, roster)
        agents.sort(key=lambda x: not x["manager"])   # the office manager first (stable: the rest keep their order)
        self._record_transitions(agents)
        bots = self._bots(rooms, ids)
        # EN: Every room is shown, even an empty one ("Empty room"), so floors keep their order and numbers no matter
        #     who is online (empty default rooms used to be hidden, which shifted the floors as agents came and went).
        # KO: 빈 방도 늘 보여 준다("빈 방"). 누가 접속해 있든 층 순서와 번호가 그대로다(예전엔 빈 기본 방을 숨겨서
        #     에이전트가 들어오고 나갈 때마다 층이 밀렸다).
        # JA: 空き部屋も常に表示する（「空き部屋」）。誰が接続していてもフロアの順番と番号が変わらない（以前は空の既定の部屋を
        #     隠していたので、エージェントの出入りでフロアがずれた）。
        rooms_out, floors_out = with_lobby(rooms, floors)
        snap = {"t": time.time(), "rooms": rooms_out, "floors": floors_out, "concierge": self.cfg.concierge(), "agents": agents, "bots": bots, "gadgets": self.cfg.gadgets(),
                "board": self._board(rooms), "decisions": {"bySession": by_session}, "fails": self.fails(),
                "tmux": tmux_io.available(), "configError": self.cfg.error, "species": self.cfg.species(),
                "uiTheme": self.cfg.ui_theme(),
                "hidden": hidden}
        self.snapshot = snap
        return snap

    # EN: Auto sleep (agents.<session>.auto_sleep = minutes): an agent that has done nothing for that long is put to
    #     sleep by the server loop (server.py App.loop reads self.due). "Nothing" = idle with no background task and no
    #     question waiting; working, a permission prompt or an error never counts. Only agents that can be put to sleep
    #     (a wake or sleep command, and not keep_awake) are timed.
    # KO: 자동으로 재우기(agents.<세션>.auto_sleep = 분): 그 시간 동안 아무것도 안 한 에이전트를 서버 루프가 재운다
    #     (server.py App.loop 가 self.due 를 읽는다). "아무것도 안 함" = 대기 상태이고 백그라운드 작업·기다리는 질문이 없음.
    #     작업 중·승인 대기·오류는 세지 않는다. 재울 수 있는 에이전트(wake 나 sleep 명령이 있고 keep_awake 가 아님)만 잰다.
    # JA: 自動で寝かせる（agents.<セッション>.auto_sleep = 分）: その間何もしなかったエージェントをサーバーのループが寝かせる
    #     （server.py の App.loop が self.due を読む）。「何もしない」= 待機中でバックグラウンド作業も待ちの質問もない状態。
    #     作業中・承認待ち・エラーは数えない。寝かせられるエージェント（wake か sleep があり keep_awake でない）だけを計る。
    def _auto_sleep(self, agents: list, roster: dict):
        now, due, seen = time.time(), [], set()
        for a in agents:
            meta = roster.get(a["id"], {})
            n = behaviour_of(meta)["auto_sleep"]
            if a["state"] != "idle" or a.get("bg") or a.get("asks") or not n or not can_sleep(meta):
                continue
            seen.add(a["id"])
            t0 = self.idle_at.setdefault(a["id"], now)
            a["sleepAt"] = t0 + n * 60
            if now >= a["sleepAt"]:
                due.append(a["id"])
        for k in [k for k in self.idle_at if k not in seen]:
            del self.idle_at[k]
        for k in due:
            del self.idle_at[k]     # tried once; if it refuses, the clock starts again
        self.due = due

    def _record_transitions(self, agents: list):
        now = time.time()
        seen = set()
        for a in agents:
            seen.add(a["id"])
            old, new = self.prev_state.get(a["id"]), a["state"]
            self.prev_state[a["id"]] = new
            if old is None or old == new:
                continue
            kind, detail = None, ""
            if new == "permission":
                kind, detail = "permission", a["tool"]
            elif new == "error":
                kind = "error"
            elif new == "sleep":
                kind = "sleep"
            elif old == "sleep":
                kind = "wake"
            elif old == "working" and new == "idle":
                kind = "done"
                detail = (self._detail.get(a["id"], {}).get("transcript") or {}).get("lastText", "")
            if kind:
                ev = {"t": now, "agent": a["id"], "name": a["name"], "kind": kind, "detail": _short(detail, 140)}
                if kind == "error":
                    ev["why"] = a["why"]
                self._emit(ev)
        for gone in set(self.prev_state) - seen:
            self.prev_state.pop(gone, None)

    # bots ────────────────────────────────
    def _bots(self, rooms: list, ids: list) -> list:
        """Bots come from office.json; their state from a small JSON file their scripts write:
        {"state": "running|idle|failed|rest", "title": "what it is doing", "at": <epoch or ISO>}."""
        out = []
        by_theme = {}
        for r in rooms:
            by_theme.setdefault(r["theme"], r["id"])
        work = [i for i in ids if i != by_theme.get("lounge")] or ids
        now = time.time()
        for b in self.cfg.bots():
            bid = str(b["id"])
            st = read_json(self.cfg.resolve(b["status_file"]), {}) if b.get("status_file") else {}
            st = st if isinstance(st, dict) else {}
            raw = str(st.get("state") or "idle").lower()
            at = _epoch(st.get("at"))
            title = str(st.get("title") or "")[:200]
            state = {"running": "running", "failed": "fail", "fail": "fail", "error": "fail"}.get(raw, "rest")
            if state == "running" and at and now - at > 12 * 3600:
                state = "rest"               # a "running" file nobody touched for 12 h is stale
            prev = self.prev_bot.get(bid)
            self.prev_bot[bid] = state
            if state == "fail":
                key = f"fail:{bid}|{round(at or 0)}"
                if key not in self.seen_bot_keys:
                    self.seen_bot_keys.add(key)
                    self._emit({"t": at or now, "agent": "", "bot": bid, "name": _plain_name(b.get("name"), bid),
                                "kind": "bot-fail", "detail": title, "note": str(st.get("note") or "")[:200], "key": key})
            elif prev == "running" and state == "rest":
                self._emit({"t": now, "agent": "", "bot": bid, "name": _plain_name(b.get("name"), bid),
                            "kind": "bot-end", "detail": title})
            cat = str(b.get("category") or "other")
            room = b.get("room") if b.get("room") in ids else by_theme.get(_bot_theme(cat)) or work[0]
            out.append({"id": bid, "name": b.get("name") or bid, "summary": b.get("summary") or "",
                        "category": cat, "owner": b.get("owner") or "", "room": room,
                        "state": state, "lastTitle": title, "lastT": at,
                        "statusFile": str(self.cfg.resolve(b["status_file"])) if b.get("status_file") else ""})
        return out

    def fails(self) -> dict:
        """Bot failures in the last 24 h, by bot id, minus the ones the user dismissed."""
        out: dict = {}
        cut = time.time() - 86400
        for e in self.events:
            if e.get("kind") == "bot-fail" and e.get("t", 0) >= cut and e.get("key") not in self.ledger:
                out.setdefault(e.get("bot"), []).append({"key": e.get("key"), "t": e.get("t"), "state": "failed",
                                                         "title": e.get("detail", ""), "note": e.get("note", "")})
        for v in out.values():
            v.sort(key=lambda x: -(x["t"] or 0))
        return out

    def _board(self, rooms: list) -> dict | None:
        """One wall board of numbers from office.json: static values or values read from JSON files."""
        b = self.cfg.board()
        if not b or not rooms:
            return None
        ids = [r["id"] for r in rooms]
        room = b.get("room") if b.get("room") in ids else next((r["id"] for r in rooms if r["theme"] == "news"), None)
        if not room:
            return None
        items = []
        for it in (b.get("items") or [])[:3]:
            if not isinstance(it, dict):
                continue
            val, series = it.get("value"), None
            if it.get("file"):
                obj = read_json(self.cfg.resolve(it["file"]))
                val = dig(obj, it["key"]) if it.get("key") else obj
                if it.get("series_key"):
                    s = dig(obj, it["series_key"])
                    if isinstance(s, list):
                        series = [x for x in s if isinstance(x, (int, float))][-30:]
            if isinstance(val, (dict, list)):
                val = None
            items.append({"label": str(it.get("label") or "")[:12], "value": val, "sub": it.get("sub") or "",
                          "color": str(it.get("color") or "#4fe08a")[:20], "series": series})
        if not items:
            return None
        out = {"room": room, "items": items}
        link = b.get("link")           # a page of your own behind the board: a path under web/ or an http(s) address
        if isinstance(link, str) and 0 < len(link) <= 300 and re.match(r"^(https?://|[A-Za-z0-9_][A-Za-z0-9_./?=&%-]*$)", link):
            out["link"] = link
            out["title"] = b.get("title") if isinstance(b.get("title"), (str, dict)) else ""
        return out

    # on tap ──────────────────────────────
    def detail(self, tmux: str) -> dict | None:
        a = next((x for x in self.snapshot["agents"] if x["id"] == tmux), None)
        if not a:
            return None
        tr = self._detail.get(tmux, {}).get("transcript") or {}
        return {**a, "lastText": tr.get("lastText", ""), "bots": [b for b in self.snapshot["bots"] if b["owner"] == tmux]}

    def away(self, since: float) -> dict:
        items = sorted((e for e in self.events if e.get("t", 0) > since), key=lambda e: e["t"], reverse=True)
        now_perm = sum(1 for a in self.snapshot["agents"] if a["state"] == "permission")
        n = lambda k: sum(1 for e in items if e.get("kind") == k)  # noqa: E731
        return {"since": since, "items": items[:200], "total": len(items),
                "summary": {"permission": now_perm, "done": n("done"), "error": n("error"),
                            "botEnd": n("bot-end"), "botFail": n("bot-fail")}}


def _settings(meta: dict) -> dict:
    """What the agent's settings form shows (office.json agents.<session>)."""
    w, s = wake_of(meta) if isinstance(meta.get("wake"), (str, dict)) else None, meta.get("sleep")
    s = {"cmd": s} if isinstance(s, str) else s if isinstance(s, dict) else {}
    b = behaviour_of(meta)
    return {"wake": (w or {}).get("cmd", ""), "wakeCwd": (w or {}).get("cwd", ""), "wakeTmux": (w or {}).get("tmux", True),
            "sleep": str(s.get("cmd") or ""), "autoSleep": b["auto_sleep"], "keepAwake": b["keep_awake"],
            "wakeOnStart": b["wake_on_start"]}


def _plain_name(v, fallback: str) -> str:
    if isinstance(v, dict):
        return str(v.get("en") or next(iter(v.values()), fallback))
    return str(v or fallback)


def _bot_theme(cat: str) -> str:
    return BOT_ROOM.get(cat, "lab")


_agy_model = {"mtime": 0.0, "name": ""}


_moved: dict = {}   # agy / codex session → (state change it was read for, when read, time of the last message)


def _moved_at(name: str, j: dict) -> float:
    """When an agy or codex conversation last moved: the time of its last message in its own record ("since" is only
    the last state change this server saw, so it is empty after a restart). Read again on a state change or after a minute."""
    since, kind = j.get("since") or 0, j.get("kind")
    if kind not in ("agy", "codex") or j.get("state") == "working":
        return since
    hit = _moved.get(name)
    if hit and hit[0] == since and time.time() - hit[1] < 60:
        return hit[2] or since
    ts = 0.0
    try:
        import transcripts as tr
        if kind == "agy":
            conv = tr.agy_conversation(name)
            items = tr.agy_items(conv, 1) if conv else []
        else:
            ro = tr.codex_rollout(name)
            items = tr.codex_items(ro, 1) if ro else []
        ts = tr._epoch(str(items[-1].get("ts") or "")) if items else 0.0
    except Exception:      # a locked or half-written record: try again next minute
        ts = hit[2] if hit else 0.0
    _moved[name] = (since, time.time(), ts)
    return ts or since


def _agent_model(j: dict, tmux: str = "") -> dict:
    """Model in use. Claude: the model id on the last reply (certain). agy: the default model in
    its settings (each conversation can /model away from it, so marked as a guess)."""
    if j.get("kind") == "claude":
        m = (j.get("transcript") or {}).get("model") or ""
        return {"name": m, "sure": True, "effort": (j.get("transcript") or {}).get("effort") or ""} if m else {}
    if j.get("kind") == "codex" and tmux:
        try:
            from transcripts import codex_model
            cm = codex_model(tmux)
        except Exception:
            cm = {}
        return {"name": cm["name"], "sure": True, "effort": cm.get("effort") or ""} if cm.get("name") else {}
    if j.get("kind") == "agy":
        p = Path.home() / ".gemini" / "antigravity-cli" / "settings.json"
        try:
            mt = p.stat().st_mtime
            if mt != _agy_model["mtime"]:
                _agy_model.update(mtime=mt, name=str((read_json(p, {}) or {}).get("model") or ""))
        except OSError:
            pass
        return {"name": _agy_model["name"], "sure": False} if _agy_model["name"] else {}
    return {}
