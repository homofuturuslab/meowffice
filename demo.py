"""Built-in demo office for `python3 server.py --demo`: fake agents, bots, chats, screens and stats.

EN: Nothing here touches tmux. Typing into a demo cat only updates this in-memory story: a pasted message gets a
    cat reply, Enter answers a prompt, arrows move the demo cursor. Useful for screenshots and for trying the UI.
KO: tmux 를 건드리지 않는다. 데모 고양이에게 치면 메모리 속 이야기만 바뀐다: 붙여 넣은 말에 고양이가 답하고, Enter 는 선택지에
    답하고, 화살표는 데모 커서를 옮긴다. 화면 캡처나 UI 체험용.
JA: tmux には触れない。デモの猫に打つとメモリ上の話だけが変わる: 貼り付けた言葉に猫が返事し、Enter は選択肢に答え、
    矢印はデモのカーソルを動かす。スクリーンショットや UI のお試し用。
"""
from __future__ import annotations

import copy
import math
import os
import random
import threading
import time

from config import gadget_public, gadgets_of, DEFAULT_ROOMS, build_floors, concierge_of, normalize_rooms, ui_theme_of, with_lobby
import office_edit
from menus import sig
import transcripts
from transcripts import _img_allow


def W(en, ko, ja):
    return {"en": en, "ko": ko, "ja": ja}


ROOMS = [
    DEFAULT_ROOMS[0],
    {"id": "news", "theme": "news", "name": W("Newsroom", "편집실", "編集室")},
    DEFAULT_ROOMS[1], DEFAULT_ROOMS[2], DEFAULT_ROOMS[3], DEFAULT_ROOMS[4], DEFAULT_ROOMS[5],
]

# Four storeys for the demo building (office.json "floors" format); the lounge becomes 1F on its own.
FLOOR_SPEC = [
    {"id": "hq", "name": W("Head office", "본부", "本部"), "rooms": ["control", "news"]},
    {"id": "rnd", "name": W("R&D", "연구개발", "研究開発"), "rooms": ["lab", "dev"]},
    {"id": "fun", "name": W("Arcade & post", "오락·우편", "遊び・郵便"), "rooms": ["game", "mail"]},
]
FLOORS = build_floors(ROOMS, FLOOR_SPEC)

_T0 = time.time()


def _ago(s):
    return _T0 - s


def _iso(t):
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t))


AGENTS = [
    dict(id="planner", room="control", kind="claude", state="idle", since=_ago(300), look={"outfit": "boss"},
         role=W("Plans the week and hands out tasks", "주간 계획을 세우고 일을 나눔", "週の計画を立てて仕事を配る"),
         lastUser="Draft next week's plan from the open issues", model={"name": "claude-opus-4-1", "sure": True}),
    dict(id="watchcat", room="control", kind="opencode", state="working", since=_ago(5), look={"outfit": "guard"},
         role=W("Tails the server logs", "서버 로그를 지켜봄", "サーバーログを見張る")),
    dict(id="writer", room="news", kind="claude", state="permission", since=_ago(40), look={"outfit": "editor"},
         tool="AskUserQuestion", role=W("Writes the release notes", "릴리스 노트를 씀", "リリースノートを書く"),
         lastUser="Write release notes for v2.3", model={"name": "claude-sonnet-4-5", "sure": True}),
    dict(id="reporter", room="news", kind="agy", state="idle", asks=True, since=_ago(900), look={"outfit": "reporter"},
         role=W("Collects news about our tools", "우리 도구 소식을 모음", "ツールのニュースを集める"),
         model={"name": "gemini-3-pro", "sure": False}),
    dict(id="researcher", room="lab", kind="claude", state="working", tool="@thinking", since=_ago(20), look={"outfit": "labcoat"},
         role=W("Benchmarks models", "모델 성능을 잼", "モデルを比較する"), lastUser="Compare the three caching strategies"),
    dict(id="tester", room="lab", kind="codex", state="error", since=_ago(120), look={"outfit": "student"},
         role=W("Runs the test suite", "테스트를 돌림", "テストを回す"), lastUser="Run the integration tests"),
    dict(id="coder", room="dev", kind="claude", state="working", tool="Edit: server.py", since=_ago(8), look={"outfit": "coder"},
         role=W("Builds features", "기능을 만듦", "機能を作る"), lastUser="Add pagination to the list endpoint",
         model={"name": "claude-opus-4-1", "sure": True}),
    dict(id="reviewer", room="dev", kind="claude", state="permission", tool="Bash: npm test", since=_ago(30), look={"outfit": "trader"},
         role=W("Reviews pull requests", "PR 을 검토함", "プルリクをレビューする"), lastUser="Review the open pull request"),
    dict(id="builder", room="dev", kind="shell", state="idle", since=_ago(4000), look={"outfit": "builder"},
         role=W("A plain shell", "그냥 셸", "ただのシェル")),
    dict(id="player", room="game", kind="claude", state="working", tool="Bash: node bot.mjs", since=_ago(12), look={"outfit": "gamer"},
         role=W("Tunes the game bots", "게임 봇을 다듬음", "ゲームボットを調整する")),
    dict(id="mailcat", room="mail", kind="agy", state="working", since=_ago(3), look={"outfit": "postman", "fur": "cheese"},
         role=W("Sorts the inbox", "메일함을 정리함", "受信箱を整理する")),
    dict(id="archivist", room="lounge", homeRoom="lab", kind="claude", state="sleep", since=_ago(7200), look={"outfit": "explorer"},
         role=W("Archives old work", "끝난 일을 보관함", "終わった仕事を保管する")),
    dict(id="night-owl", room="lounge", homeRoom="dev", kind="agy", state="sleep", since=_ago(20000),
         role=W("Runs the overnight jobs", "밤샘 작업 담당", "夜間ジョブ担当")),
]

WHY = {
    "idle": W("status=idle · last turn was a reply", "status=idle · 마지막은 답변", "status=idle・最後は返答"),
    "working": W("status=busy", "status=busy", "status=busy"),
    "permission": W("Approval prompt on screen", "승인 프롬프트가 화면에 있음", "承認プロンプトが画面に出ている"),
    "error": W("2 tool errors in a row", "도구 오류 2번 연속", "ツールのエラーが2回連続"),
    "sleep": W("Configured, but no tmux session", "설정에 있고 tmux 세션 없음", "設定にあるが tmux セッションなし"),
}

BOTS = [
    dict(id="scraper", name=W("Scraper bot", "수집 봇", "収集ボット"), category="web", room="lab", owner="researcher",
         state="running", lastTitle="Fetching page 42 of 120", lastT=_ago(60),
         summary=W("Collects public pages for the lab", "연구실용 공개 자료를 모음", "研究室向けに公開ページを集める")),
    dict(id="arcade", name=W("Arcade bot", "오락 봇", "ゲームボット"), category="game", room="game", owner="player",
         state="running", lastTitle="Level 7, score 18,400", lastT=_ago(30), summary=W("Plays the test game", "시험용 게임을 함", "テスト用ゲームを遊ぶ")),
    dict(id="digest", name=W("Daily digest", "일일 요약", "日刊まとめ"), category="news", room="news", owner="writer",
         state="rest", lastTitle="Sent the morning digest", lastT=_ago(5 * 3600), summary=W("Mails a morning summary", "아침 요약을 보냄", "朝のまとめを送る")),
    dict(id="sorter", name=W("Mail sorter", "메일 분류기", "メール仕分け"), category="mail", room="mail", owner="mailcat",
         state="fail", lastTitle="IMAP login timed out", lastT=_ago(1800), summary=W("Files incoming mail", "들어온 메일을 분류함", "届いたメールを仕分ける")),
    dict(id="backup", name=W("Backup", "백업", "バックアップ"), category="system", room="control", owner="",
         state="rest", lastTitle="Nightly backup done", lastT=_ago(9 * 3600), summary=W("Backs up the work folders", "작업 폴더를 백업함", "作業フォルダをバックアップ")),
]

BOARD = {"room": "news", "items": [
    {"label": "STARS", "value": 1234, "sub": "+18 today", "color": "#ffe14a", "series": [3, 5, 4, 9, 7, 12, 18]},
    {"label": "VISITS", "value": 871, "sub": "this week", "color": "#4fe08a", "series": [80, 120, 95, 140, 160, 130, 146]},
    {"label": "ISSUES", "value": 7, "sub": "open", "color": "#7fd1ff", "series": None},
]}


def _demo_image(i, ts) -> list:
    """An image bubble (like a SendUserFile item) using a screenshot from this repo; empty if it's missing."""
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs", "screenshots", "office-en.png")
    if not _img_allow(p):    # registers the path so /api/img will serve it
        return []
    return [{"id": f"d{i}", "role": "a", "kind": "image", "paths": [p], "text": "Here's the office board this week.",
             "ts": _iso(ts)}]


def _chat_seed() -> dict:
    t = _ago(600)

    def it(i, role, text, kind="text", ok=None, dt=0):
        d = {"id": f"d{i}", "role": role, "kind": kind, "text": text, "ts": _iso(t + dt)}
        if kind == "tool":
            d["ok"] = ok
        return d
    common = [
        it(1, "u", "Add pagination to the list endpoint, nya.", dt=0),
        it(2, "a", "On it! I'll read the handler first.", dt=5),
        it(3, "a", "Read: server.py", "tool", True, 7),
        it(4, "a", "Grep: def list_items", "tool", True, 8),
        it(5, "a", "Read: tests/test_list.py", "tool", True, 9),
        it(6, "a", "Edit: server.py", "tool", True, 12),
        it(7, "a", "Bash: python3 -m pytest -q", "tool", True, 30),
        it(8, "a", "Done. `GET /items` now takes `?page=` and `?size=` (default 50).\n\n"
                   "```\nGET /items?page=2&size=20\n```\nAll 41 tests pass.", dt=40),
    ]
    return {
        "planner": [it(1, "u", "Draft next week's plan from the open issues."),
                    it(2, "a", "Read: ISSUES.md", "tool", True, 4),
                    it(3, "a", "Here is the plan:\n\n1. **Mon** pagination and tests\n2. **Tue** release notes\n3. **Wed** mail sorter fix\n\nThe full list is in `PLAN.md`.", dt=60)]
                   + _demo_image(4, t + 70),
        "coder": common,
        "reviewer": [it(1, "u", "Review the open pull request."),
                     it(2, "a", "Read: diff.patch", "tool", True, 6),
                     it(3, "a", "The change looks good. I'd like to run the tests before approving.", dt=20),
                     it(4, "a", "Bash: npm test", "tool", None, 22)],
        "writer": [it(1, "u", "Write release notes for v2.3."),
                   it(2, "a", "Before I start, a quick question about what to include.", dt=8),
                   it(3, "a", "AskUserQuestion", "tool", None, 9)],
        "reporter": [it(1, "u", "Any news about our tools this week?"),
                     it(2, "a", "Three things came up. One of them affects us: the API now limits uploads to 10 MB.\n\nShould I open an issue for it?", dt=90)],
        "researcher": [it(1, "u", "Compare the three caching strategies."),
                       it(2, "a", "Bash: python3 bench.py --all", "tool", True, 40)],
        "tester": [it(1, "u", "Run the integration tests."),
                   it(2, "a", "Bash: make itest", "tool", False, 10),
                   it(3, "a", "Bash: make itest VERBOSE=1", "tool", False, 40)],
        "player": [it(1, "u", "Make the bot jump earlier on level 7."),
                   it(2, "a", "Edit: bot.mjs", "tool", True, 20)],
        "mailcat": [it(1, "u", "Sort today's mail."),
                    it(2, "a", "Sorting 23 messages into 4 folders.", dt=10)],
    }


PROMPTS = {
    "reviewer": {"question": "Bash command\n\n  npm test\n  Run the test suite\n\nDo you want to proceed?", "cursor": 0, "tabs": "",
                 "options": [{"n": 1, "label": "Yes"}, {"n": 2, "label": "Yes, and don't ask again for npm test commands"},
                             {"n": 3, "label": "No, and tell Claude what to do differently (esc)"}]},
    "writer": {"multi": True, "question": "Which sections should the release notes include?", "cur": 0, "tabs": "", "options": [],
               "rows": [{"kind": "opt", "n": 1, "label": "New features", "check": True, "on": True, "desc": "Pagination, dark mode"},
                        {"kind": "opt", "n": 2, "label": "Bug fixes", "check": True, "on": False, "desc": "12 fixes"},
                        {"kind": "opt", "n": 3, "label": "Breaking changes", "check": True, "on": False, "desc": ""},
                        {"kind": "opt", "n": 4, "label": "Type something", "check": True, "on": False, "desc": "", "role": "type"},
                        {"kind": "submit", "label": "Submit"},
                        {"kind": "opt", "n": 5, "label": "Chat about this", "check": False, "on": False, "desc": "", "role": "chat"}]},
}
for _k, _p in PROMPTS.items():
    _p["sig"] = sig(_k, _p["question"])


class Demo:
    def __init__(self):
        self.lock = threading.Lock()
        self.chats = _chat_seed()
        self.prompts = {k: dict(v) for k, v in PROMPTS.items()}
        self.state = {a["id"]: a["state"] for a in AGENTS}
        # The demo's own office.json, in memory: the page can rearrange it (POST /api/office/edit) without files.
        self.office = {"rooms": copy.deepcopy(ROOMS), "floors": copy.deepcopy(FLOOR_SPEC), "default_room": "dev",
                       "agents": {a["id"]: {"room": a.get("homeRoom") or a["room"], "role": a["role"], **a.get("look", {})}
                                  for a in AGENTS},
                       "bots": [{k: v for k, v in b.items() if k not in ("state", "lastTitle", "lastT")} for b in BOTS]}
        # Gadgets need real files, so the demo has none unless $MEOWFFICE_DEMO_GADGETS names a JSON list of them.
        try:
            import json
            with open(os.environ["MEOWFFICE_DEMO_GADGETS"], encoding="utf-8") as f:
                self.office["gadgets"] = json.load(f)
        except (KeyError, OSError, ValueError):
            pass
        self.n = 100
        self.events = [
            {"t": _ago(5400), "agent": "planner", "name": "planner", "kind": "done", "detail": "Here is the plan for next week."},
            {"t": _ago(3600), "agent": "night-owl", "name": "night-owl", "kind": "sleep", "detail": ""},
            {"t": _ago(1800), "agent": "", "bot": "sorter", "name": "Mail sorter", "kind": "bot-fail", "detail": "IMAP login timed out",
             "key": "fail:sorter|1"},
            {"t": _ago(900), "agent": "tester", "name": "tester", "kind": "error", "detail": "",
             "why": WHY["error"]},
            {"t": _ago(40), "agent": "writer", "name": "writer", "kind": "permission", "detail": "AskUserQuestion"},
        ]

    # snapshot ────────────────────────────
    def snapshot(self, dismissed) -> dict:
        with self.lock:
            rooms, floors, bots = self._layout()
            ids = [r["id"] for r in rooms]
            lounge = next(r["id"] for r in rooms if r["theme"] == "lounge")
            dflt = "dev" if "dev" in ids else next(i for i in ids if i != lounge)
            agents, hidden = [], []
            for a in AGENTS:
                st = self.state[a["id"]]
                meta = self.office["agents"].get(a["id"], {})
                if meta.get("hidden"):
                    hidden.append({"id": a["id"], "name": meta.get("name") or a["id"]})
                    continue
                d = {"name": a["id"], "tool": "", "bg": 0, "asks": False, "lastUser": "", "remote": "", "guest": False,
                     "model": {}, "look": {}, **a, "state": st, "why": WHY.get(st, WHY["idle"]), "fav": meta.get("fav") is True}
                room = meta.get("room") if meta.get("room") in ids else dflt
                if a["state"] == "sleep":
                    d.update(room=lounge, homeRoom=room)
                else:
                    d["room"] = room
                d.update(name=meta.get("name") or a["id"], role=meta.get("role") or "",
                         look={k: meta[k] for k in ("fur", "outfit", "animal", "acc") if meta.get(k)})
                if st != a["state"]:
                    d.update(tool="", asks=False)
                agents.append(d)
            by = {}
            for k, p in self.prompts.items():
                key = "p-" + p["sig"]
                if self.state.get(k) == "permission" and key not in dismissed:
                    by[k] = [{"key": key, "kind": "prompt", "question": p["question"],
                              "options": [o["label"] for o in p.get("options") or []][:6]
                              or [r["label"] for r in p.get("rows") or [] if r.get("kind") == "opt"][:6]}]
            if self.state.get("reporter") == "idle" and "c-reporter" not in dismissed:
                by["reporter"] = [{"key": "c-reporter", "kind": "chat", "question": "Should I open an issue for it?"}]
            # speech bubbles: the closing sentence of an idle agent's newest reply, until closed or its chat is opened
            from transcripts import last_sentence
            for d in agents:
                if d["state"] != "idle" or d["kind"] not in ("claude", "agy") or by.get(d["id"]):
                    continue
                said = [(i, it) for i, it in enumerate(self.chats.get(d["id"]) or []) if it.get("role") == "a" and it.get("kind") == "text"]
                if said:
                    key = f"s-demo-{d['id']}-{said[-1][0]}"
                    line = last_sentence(said[-1][1].get("text") or "")
                    if line and key not in dismissed:
                        d["said"] = {"key": key, "text": line}
            fails = {}
            if "fail:sorter|1" not in dismissed:
                fails["sorter"] = [{"key": "fail:sorter|1", "t": _ago(1800), "state": "failed", "title": "IMAP login timed out", "note": ""}]
            board = BOARD if BOARD["room"] in ids else None
            rooms, floors = with_lobby(rooms, floors)
            return {"t": time.time(), "rooms": rooms, "floors": floors, "concierge": concierge_of(self.office), "agents": agents, "bots": bots, "gadgets": [gadget_public(g) for g in gadgets_of(self.office)], "board": board,
                    "decisions": {"bySession": by}, "fails": fails, "tmux": True, "configError": "", "demo": True,
                    "hidden": hidden, "species": "cat", "uiTheme": ui_theme_of(self.office)}

    def _layout(self):
        """Rooms, floors and bots from the in-memory office (like judge.Collector does from office.json)."""
        rooms = normalize_rooms(self.office.get("rooms"))
        ids = [r["id"] for r in rooms]
        work = [r["id"] for r in rooms if r["theme"] != "lounge"] or ids
        live = {b["id"]: b for b in BOTS}
        bots = []
        for b in self.office.get("bots") or []:
            st = live.get(b["id"], {})
            bots.append({**st, **b, "room": b.get("room") if b.get("room") in ids else work[0],
                         "statusFile": f"~/.meowffice/bots/{b['id']}.json"})
        return rooms, build_floors(rooms, self.office.get("floors")), bots

    def edit(self, body: dict) -> dict:
        """Page edits (drag and drop, context menu) on the in-memory office; nothing is written to disk."""
        with self.lock:
            nd, res = office_edit.web_apply_copy(self.office, body, {a["id"] for a in AGENTS})
            self.office = nd
            return {**res, "demo": True}

    def detail(self, tmux, dismissed) -> dict | None:
        snap = self.snapshot(dismissed)
        a = next((x for x in snap["agents"] if x["id"] == tmux), None)
        if not a:
            return None
        return {**a, "lastText": "", "bots": [b for b in snap["bots"] if b["owner"] == tmux]}

    def away(self, since) -> dict:
        items = sorted((e for e in self.events if e["t"] > since), key=lambda e: -e["t"])
        n = lambda k: sum(1 for e in items if e["kind"] == k)  # noqa: E731
        return {"since": since, "items": items, "total": len(items),
                "summary": {"permission": sum(1 for v in self.state.values() if v == "permission"), "done": n("done"),
                            "error": n("error"), "botEnd": n("bot-end"), "botFail": n("bot-fail")}}

    # chat ────────────────────────────────
    def chat(self, tmux) -> dict | None:
        a = next((x for x in AGENTS if x["id"] == tmux), None)
        if not a or a["state"] == "sleep":
            return None
        with self.lock:
            if a["kind"] == "shell":
                return {"tmux": tmux, "source": "", "items": None, "prompt": None}
            pr = self.prompts.get(tmux) if self.state.get(tmux) == "permission" else None
            return {"tmux": tmux, "source": a["kind"], "items": list(self.chats.get(tmux, [])), "prompt": pr,
                    "waiting": [], "blocked": False, "box": ""}

    def input(self, tmux, data, paste) -> bool:
        """Pretend to type: a pasted message becomes a bubble and gets a cat reply; Enter on a
        prompt answers it. Arrow keys move the demo cursor."""
        with self.lock:
            pr = self.prompts.get(tmux) if self.state.get(tmux) == "permission" else None
            if data == "\x1b" and not pr and self.state.get(tmux) == "working":
                self.state[tmux] = "idle"          # Esc interrupts a working demo cat
                return True
            if pr and not paste:
                if pr.get("multi"):
                    if data == "\x1b[B":
                        pr["cur"] = min(len(pr["rows"]) - 1, pr["cur"] + 1)
                    elif data == "\x1b[A":
                        pr["cur"] = max(0, pr["cur"] - 1)
                    elif data == "\r":
                        row = pr["rows"][pr["cur"]]
                        if row["kind"] == "submit" or row.get("role") == "chat":
                            self._answered(tmux)
                        elif row.get("check"):
                            row["on"] = not row["on"]
                elif data in ("\x1b[B", "\x1b[A"):
                    pr["cursor"] = max(0, min(len(pr["options"]) - 1, pr["cursor"] + (1 if data == "\x1b[B" else -1)))
                elif data in ("\r", "\x1b"):
                    self._answered(tmux)
                return True
            if paste and data.strip():
                self.n += 2
                ts = _iso(time.time())
                # Pasted images arrive as file paths after the text: show them as thumbnails, like a real transcript.
                imgs = [w for w in data.split() if w in transcripts._img_ok]
                text = " ".join(w for w in data.split(" ") if w not in imgs).strip()
                self.chats.setdefault(tmux, []).append({"id": f"d{self.n}", "role": "u", "kind": "text", "text": text[:2000],
                                                        "ts": ts, **({"paths": imgs} if imgs else {})})
                self.chats[tmux].append({"id": f"d{self.n + 1}", "role": "a", "kind": "text", "ts": ts,
                                         "text": "Nya! This is demo mode, so nothing was really sent. 🐾"})
                if self.state.get(tmux) == "idle" and tmux == "reporter":
                    self.state[tmux] = "idle"
            return True

    def _answered(self, tmux):
        self.state[tmux] = "working"
        self.n += 1
        self.chats.setdefault(tmux, []).append({"id": f"d{self.n}", "role": "a", "kind": "text", "ts": _iso(time.time()),
                                                "text": "Thanks! Carrying on, nya. (demo)"})

    def screen(self, tmux) -> dict:
        """A fake Claude Code-ish screen for the terminal view."""
        cols, rows = 80, 24
        lines = []
        for it in (self.chats.get(tmux) or [])[-8:]:
            if it["kind"] == "tool":
                lines.append("\x1b[32m⏺\x1b[0m \x1b[1m" + it["text"][:70] + "\x1b[0m")
            elif it["role"] == "u":
                lines.append("\x1b[2m❯ " + it["text"].splitlines()[0][:74] + "\x1b[0m")
            else:
                for l in it["text"].splitlines()[:4]:
                    lines.append("⏺ " + l[:76])
            lines.append("")
        lines = lines[-(rows - 4):]
        lines += [""] * (rows - 4 - len(lines))
        rule = "\x1b[90m" + "─" * cols + "\x1b[0m"
        lines += [rule, "❯ ", rule, "\x1b[2m  demo mode · nothing here reaches a real terminal\x1b[0m"]
        return {"cols": cols, "rows": rows, "cx": 2, "cy": rows - 3, "cursor": True, "inMode": False,
                "attached": False, "lines": lines}


_rnd = random.Random(7)
_walk = {"cpu": 22.0, "ram": 61.0, "gpu": 8.0}


def fake_sys():
    t = time.time()
    _walk["cpu"] = max(3, min(95, _walk["cpu"] + _rnd.uniform(-6, 6)))
    _walk["ram"] = max(40, min(90, _walk["ram"] + _rnd.uniform(-1.5, 1.5)))
    _walk["gpu"] = max(0, min(100, 20 + 18 * math.sin(t / 20) + _rnd.uniform(-5, 5)))
    return round(_walk["cpu"], 1), round(_walk["ram"], 1), round(_walk["gpu"], 1)


def demo_procs() -> dict:
    g = 2 ** 30
    cpu = [("node", 38.2, 1, 3), ("python3", 21.5, 4242, 1), ("claude", 12.0, 0, 4), ("tmux", 2.1, 311, 1), ("WindowServer", 6.3, 150, 1)]
    mem = [("claude", 9.8, 1.6 * g, 4), ("node", 7.1, 1.1 * g, 3), ("Browser", 6.0, 0.95 * g, 12), ("python3", 2.2, 0.35 * g, 1)]
    return {"ready": True,
            "cpu": [{"name": n, "pct": p, "count": c, "pid": pid if c == 1 else None} for n, p, pid, c in cpu],
            "memory": [{"name": n, "pct": p, "bytes": int(b), "count": c, "pid": None} for n, p, b, c in mem]}
