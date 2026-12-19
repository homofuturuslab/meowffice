#!/usr/bin/env python3
"""Meowffice MCP server — let your AI agents arrange the office for you.

EN: A tiny Model Context Protocol server (stdio, JSON-RPC 2.0, standard library only). Any MCP client — Claude Code,
    Antigravity (agy), Codex, or other open-source harnesses — can call its tools to edit office.json (rooms, floors, where each
    cat sits, its role / fur / outfit, bots, the wall board) and to post bot status and short "what I'm doing" notes.
    Changes show up in the open office within a few seconds; no restart. It never types into terminals — on purpose,
    so one agent cannot drive another through Meowffice.
    Add it:  claude mcp add meowffice -- python3 /path/to/meowffice/mcp_server.py
             (agy / Codex: add the same command as a stdio MCP server in their config)
KO: 작은 MCP 서버(stdio, JSON-RPC 2.0, 표준 라이브러리만). Claude Code·agy·Codex·그 밖의 오픈소스 하네스가 이 도구들로
    office.json(방, 층, 고양이 자리·역할·털·옷, 봇, 벽 게시판)을 고치고, 봇 상태와 "지금 하는 일" 한 줄을 올릴 수 있다.
    열린 사무실에 몇 초 안에 반영되고 재시작은 필요 없다. 터미널에 키를 넣는 기능은 일부러 없다 — 한 에이전트가
    냥피스를 통해 다른 에이전트를 조종하지 못하게.
JA: 小さな MCP サーバー（stdio、JSON-RPC 2.0、標準ライブラリのみ）。Claude Code・agy・Codex などのハーネスが、
    office.json（部屋、フロア、猫の席・役割・毛色・服、ボット、壁の掲示板）を編集し、ボットの状態や「今していること」を一行で
    出せる。開いているオフィスに数秒で反映され、再起動は不要。ターミナルへのキー入力は意図的に持たない —
    エージェントがニャフィス経由で別のエージェントを操作できないように。
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config as cfg  # noqa: E402
import office_edit as E  # noqa: E402

PROTOCOL = "2025-06-18"
OFFICE_URL = os.environ.get("MEOWFFICE_URL", "http://127.0.0.1:8765")
if not OFFICE_URL.lower().startswith(("http://", "https://")):  # only a web address, never file: or others
    OFFICE_URL = "http://127.0.0.1:8765"
FURS, DOG_FURS, ANIMALS, OUTFITS, ACCS = E.FURS, E.DOG_FURS, E.ANIMALS, E.OUTFITS, E.ACCS
BOT_STATES = ["running", "idle", "failed", "rest"]
CATEGORIES = E.CATEGORIES
NOTES = cfg.DATA / "notes.json"


# ── office.json read / write ──────────────────────────────────────────────────────────────────
# EN: Edit the file the server reads (same lookup order as config.py). If none exists yet, create office.json next to
#     server.py (git checkout) or in ~/.config/meowffice/ (packaged install). Writes are atomic (temp file + rename) so the running server never sees half a file. The edits
#     themselves live in office_edit.py, shared with the page (POST /api/office/edit).
# KO: 서버가 읽는 바로 그 파일을 고친다(config.py 와 같은 순서로 찾음). 없으면 server.py 옆(깃 사본)이나 ~/.config/meowffice/(패키지 설치)에 office.json 을 만든다.
#     임시 파일에 쓰고 바꿔치기해서, 돌던 서버가 반쯤 쓴 파일을 읽는 일이 없다. 편집 자체는 화면과 함께 쓰는 office_edit.py 에 있다.
# JA: サーバーが読むファイルそのものを編集する（config.py と同じ順で探す）。なければ server.py の隣（git チェックアウト）か ~/.config/meowffice/（パッケージ導入）に office.json を作る。
#     一時ファイルに書いて置き換えるので、動作中のサーバーが書きかけを読むことはない。編集そのものは画面と共有する office_edit.py にある。
ToolError = E.EditError


def _path() -> Path:
    return cfg._find() or cfg.new_path()


def _load() -> dict:
    return E.load(_path())


def _save(d: dict):
    E.save(_path(), d)


def _write_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, path)


def _edit(fn):
    """An MCP tool that loads office.json, applies one office_edit function and saves."""
    def tool(a):
        d = _load()
        out = fn(d, a)
        _save(d)
        return out
    return tool


# ── tools ─────────────────────────────────────────────────────────────────────────────────────
def office_get(_a):
    d = _load()
    live = None
    try:
        with urllib.request.urlopen(OFFICE_URL + "/api/office", timeout=2) as r:
            o = json.load(r)
        live = [{"session": a["id"], "room": a.get("room"), "kind": a.get("kind"), "state": a.get("state")}
                for a in o.get("agents", [])]
    except Exception:
        pass
    rooms = d.get("rooms") or cfg.DEFAULT_ROOMS
    return {"config_file": str(_path()), "rooms": rooms, "floors": cfg.build_floors(
                [{"id": r.get("id"), "theme": r.get("theme") or r.get("id")} for r in rooms if r.get("id")], d.get("floors")),
            "agents": d.get("agents") or {},
            "bots": d.get("bots") or [], "board": d.get("board"),
            "live_sessions": live if live is not None else f"office server not reachable at {OFFICE_URL}"}


def office_options(_a):
    return {"room_themes": list(cfg.THEMES), "furs": FURS, "dog_furs": DOG_FURS, "animals": ANIMALS,
            "species": list(cfg.SPECIES), "outfits": OUTFITS, "accessories": ACCS, "bot_states": BOT_STATES,
            "bot_categories": CATEGORIES, "agent_kinds": [*cfg.AGENT_KINDS, "shell"],
            "city_themes": list(cfg.CITY_THEMES), "weather": list(cfg.WEATHER), "modes": list(cfg.UI_MODES)}


# Edits (office_edit.py): load office.json, change it, save atomically.
room_set = _edit(E.room_set)
room_remove = _edit(E.room_remove)


def floor_set(a):
    """E.floor_set plus `basement` (true = a floor below the lobby: B1, B2 …; false = back above ground)."""
    d = _load()
    out = E.floor_set(d, a)
    if isinstance(a.get("basement"), bool):
        f = next(x for x in d["floors"] if isinstance(x, dict) and x.get("id") == str(a["id"]).strip())
        if a["basement"]:
            f["basement"] = True
        else:
            f.pop("basement", None)
        out["floor"] = f
    _save(d)
    return out


floor_remove = _edit(E.floor_remove)


def _live_names():
    """tmux sessions the running office sees, or None when the office server cannot be reached."""
    try:
        with urllib.request.urlopen(OFFICE_URL + "/api/office", timeout=2) as r:
            return {a["id"] for a in json.load(r).get("agents", [])}
    except Exception:
        return None


def agent_set(a):
    """E.agent_set, with a warning when the session name matches nothing (a typo would otherwise sit in office.json unseen)."""
    d = _load()
    known = set(d.get("agents") or {})
    out = E.agent_set(d, a)
    _save(d)
    s = str(a.get("session") or "")
    if s not in known:
        live = _live_names()
        if live is not None and s not in live:
            out["warning"] = (f"no tmux session named {s!r} is running and it was not in office.json before; it was saved "
                              f"anyway (it shows asleep in the lounge). Live sessions: {sorted(live)}")
    return out


agent_remove = _edit(E.agent_remove)
bot_set = _edit(E.bot_set)
bot_remove = _edit(E.bot_remove)


def bot_status(a):
    d = _load()
    b = next((x for x in d.get("bots") or [] if x.get("id") == a["id"]), None)
    if b is None:
        raise ToolError(f"no bot {a['id']!r}; add it with bot_set first")
    if a["state"] not in BOT_STATES:
        raise ToolError(f"state must be one of {BOT_STATES}")
    path = Path(str(b.get("status_file") or cfg.DATA / "bots" / f"{b['id']}.json")).expanduser()
    if not path.is_absolute():
        path = _path().parent / path
    st = {"state": a["state"], "title": str(a.get("title") or "")[:200], "at": time.time()}
    if a.get("note"):
        st["note"] = str(a["note"])[:300]
    _write_json(path, st)
    return {"ok": True, "status_file": str(path), "status": st}


board_set = _edit(E.board_set)


def theme_set(a):
    """The look shared by every device: office animals, the city outside, the weather place, light / dark."""
    d = _load()
    cur = cfg.ui_theme_of(d) or {}
    v = {"species": a.get("species") or cur.get("species") or d.get("species") or "cat"}
    for k in ("city", "weather", "mode"):
        if a.get(k) is not None:
            v[k] = a[k]
        elif cur.get(k) is not None:
            v[k] = cur[k]
    if v.get("city") is not None and v["city"] not in cfg.CITY_THEMES:
        raise ToolError(f"city must be one of {list(cfg.CITY_THEMES)}")
    d["ui_theme"] = E.ui_theme_value(v)
    _save(d)
    return {"ok": True, "ui_theme": d["ui_theme"], "note": "open offices follow within a few seconds"}


def concierge_set(a):
    d = _load()
    s = str(a.get("agent") or "")
    live = _live_names()
    known = set(d.get("agents") or {}) | (live or set())
    out = E.web_apply(d, {"op": "concierge_set", "agent": s}, known if live is not None else None)
    _save(d)
    return out


GUIDE = HERE / "AGENT_GUIDE.md"


def office_guide(_a):
    try:
        return {"guide": GUIDE.read_text(encoding="utf-8")}
    except OSError:
        return {"guide": INSTRUCTIONS}


INSTRUCTIONS = ("Meowffice is a pixel-art office where each tmux session running an AI agent is an animal at a desk. "
                "With these tools you arrange and decorate it (rooms, floors, seats, names, roles, outfits, bots, the wall "
                "board, office animals, the city outside) and report what you are doing. Work in this order: "
                "1) office_get — see rooms, agents and the live tmux sessions; use session names exactly as listed. "
                "2) office_options — allowed themes, furs, animals, outfits. 3) rooms and floors, then seats (agent_set), "
                "then looks. 4) office_get again and tell the user what changed. Group rooms by kind of work (3-7 rooms, "
                "3-5 agents each), pick outfits by job, write names and roles in the user's language, change only what was "
                "asked, never remove or hide things unasked. Call office_guide for the full guide with examples. "
                "agent_set also sets how an agent is looked after (wake and sleep commands, auto_sleep minutes, keep_awake, "
                "wake_on_start); those commands run on the user's computer, so set them only when asked and say exactly "
                "what you saved. You cannot type into terminals or start or stop sessions yourself.")


def agent_note(a):
    """A short 'what I'm doing' line shown under the cat (kept 30 minutes)."""
    notes = cfg.read_json(NOTES, {}) or {}
    s = str(a["session"])
    text = str(a.get("text") or "").strip()[:80]
    if text:
        notes[s] = {"text": text, "at": time.time()}
    else:
        notes.pop(s, None)
    _write_json(NOTES, notes)
    return {"ok": True, "session": s, "note": text or None}


S = {"type": "string"}
NAME = {"description": "string, or {\"en\":..,\"ko\":..,\"ja\":..}", "anyOf": [S, {"type": "object"}]}
TOOLS = [
    ("office_guide", office_guide, "How to arrange and decorate the office well: the order to work in, what makes a good "
                                   "office, what not to do, and an example. Read it once before your first change.", {}, []),
    ("office_get", office_get, "Show the office: rooms, configured agents and bots, the wall board, and (if the office "
                               "server is running) live tmux sessions with their state.", {}, []),
    ("office_options", office_options, "List valid values: room themes, cat and dog furs, animals, office species, outfits, "
                                       "city themes, weather places, bot states and categories.", {}, []),
    ("room_set", room_set, "Create or update a room.", {"id": S, "name": NAME, "theme": S}, ["id"]),
    ("room_remove", room_remove, "Remove a room (its agents move to the default room).", {"id": S}, ["id"]),
    ("floor_set", floor_set, "Create or update a floor of the building: its rooms (room ids, left to right) and name. "
                             "index = position from the top (0 = top floor); omitted keeps it or puts a new one at the "
                             "bottom. level = the floor number shown (7 → 7F); omitted = counted from the bottom. A room moves off any other floor. "
                             "basement = true puts the floor below the lobby (B1, B2 …); the lobby itself (1F) is fixed.",
     {"id": S, "name": NAME, "rooms": {"type": "array", "items": S}, "index": {"type": "integer"},
      "level": {"type": "integer"}, "basement": {"type": "boolean"}}, ["id"]),
    ("floor_remove", floor_remove, "Remove a floor (its rooms go back to automatic floors).", {"id": S}, ["id"]),
    ("agent_set", agent_set, "Seat a tmux session's cat and dress it: room, display name, role, fur, outfit, animal (used when the "
                             "office shows all kinds of animals: cat|dog|rabbit|bear|panda|fox|penguin|raccoon; Dinoffice: "
                             "trex|triceratops|stegosaurus|brachiosaurus|pterodactyl|raptor; Aquaffice: octopus|fish|shark|crab|"
                             "jellyfish|seal|penguin|turtle|whale|pufferfish; Toyffice: teddy|robot|duck|piggybank|bunny|sockmonkey|blocky|figure), "
                             "kind (claude|agy|codex|opencode|shell), hidden. Also how it is looked after: wake (a command, or {cmd, cwd, "
                             "tmux}: how to start it again in a new tmux session of that name), sleep (optional command that puts "
                             "it to sleep), auto_sleep (minutes of doing nothing before it is put to sleep, 0 = off; needs wake or "
                             "sleep), keep_awake (never put to sleep), wake_on_start (woken when the office server starts). "
                             "\"\" clears wake or sleep. Set commands only when the user asked.",
     {"session": S, "room": S, "name": NAME, "role": NAME, "fur": S, "outfit": S, "acc": {"type": "array", "items": S}, "animal": S, "kind": S, "hidden": {"type": "boolean"},
      "wake": {"anyOf": [S, {"type": "object", "properties": {"cmd": S, "cwd": S, "tmux": {"type": "boolean"}}}]},
      "sleep": S, "auto_sleep": {"type": "integer", "minimum": 0}, "keep_awake": {"type": "boolean"},
      "wake_on_start": {"type": "boolean"}},
     ["session"]),
    ("agent_remove", agent_remove, "Forget a session's settings in office.json.", {"session": S}, ["session"]),
    ("agent_note", agent_note, "Show a short 'what I'm doing' line under a cat for 30 minutes (empty text clears it).",
     {"session": S, "text": S}, ["session"]),
    ("theme_set", theme_set, "Set the look every device shares: species = the office animals (cat|dog|zoo|dino|ocean|toy), "
                             "city = the city outside (see office_options city_themes), weather = whose weather to show "
                             "(auto|off|a city), mode = light|dark|auto. Give only what should change.",
     {"species": S, "city": S, "weather": S, "mode": S}, []),
    ("concierge_set", concierge_set, "Link the lobby concierge (an NPC on 1F) to a resident agent: a click on it then opens "
                                     "that agent. agent = a session name, or \"\" for none.", {"agent": S}, []),
    ("bot_set", bot_set, "Add or update a bot (a machine in the office for one of your scripts).",
     {"id": S, "name": NAME, "category": S, "room": S, "summary": S, "owner": S, "status_file": S}, ["id"]),
    ("bot_remove", bot_remove, "Remove a bot.", {"id": S}, ["id"]),
    ("bot_status", bot_status, "Post a bot's status: running|idle|failed|rest, plus a one-line title.",
     {"id": S, "state": S, "title": S, "note": S}, ["id", "state"]),
    ("board_set", board_set, "Set the wall number board (up to 3 items: label, value or file+key, sub, color).",
     {"room": S, "items": {"type": "array", "items": {"type": "object"}}}, ["items"]),
]
BY_NAME = {t[0]: t for t in TOOLS}


# ── JSON-RPC over stdio ───────────────────────────────────────────────────────────────────────
def _reply(id_, result=None, error=None):
    msg = {"jsonrpc": "2.0", "id": id_}
    msg["error" if error else "result"] = error or result
    sys.stdout.write(json.dumps(msg, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def handle(m: dict):
    method, id_ = m.get("method"), m.get("id")
    if id_ is None:
        return   # notifications (initialized, cancelled …) need no answer
    if method == "initialize":
        return _reply(id_, {"protocolVersion": (m.get("params") or {}).get("protocolVersion") or PROTOCOL,
                            "capabilities": {"tools": {}},
                            "serverInfo": {"name": "meowffice", "version": "0.4.1"},
                            "instructions": INSTRUCTIONS})
    if method == "ping":
        return _reply(id_, {})
    if method == "tools/list":
        return _reply(id_, {"tools": [{"name": n, "description": d,
                                       "inputSchema": {"type": "object", "properties": props, "required": req}}
                                      for n, _f, d, props, req in TOOLS]})
    if method == "tools/call":
        p = m.get("params") or {}
        t = BY_NAME.get(p.get("name"))
        if not t:
            return _reply(id_, error={"code": -32602, "message": f"unknown tool {p.get('name')!r}"})
        args = p.get("arguments") or {}
        missing = [k for k in t[4] if args.get(k) in (None, "")]
        try:
            if missing:
                raise ToolError("missing: " + ", ".join(missing))
            out = t[1](args)
            return _reply(id_, {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False, indent=1)}]})
        except (ToolError, KeyError, OSError) as e:
            return _reply(id_, {"content": [{"type": "text", "text": f"error: {e}"}], "isError": True})
    return _reply(id_, error={"code": -32601, "message": f"method not found: {method}"})


# ── Connecting a harness: commands, the skill, --install ──────────────────────────────────────
# EN: Every harness has its own way to register an MCP server. setup(harness, url) returns the exact command for this
#     copy of Meowffice plus where its skill goes; `--install <harness>` runs that command with the harness's own CLI
#     (never by editing its config file by hand) and writes the skill; `--setup` prints all of them without changing
#     anything. The skill is AGENT_GUIDE.md with a short header, so an agent knows how to decorate the office even
#     before it calls a tool. The office page shows the same commands (Settings → Let your agents decorate).
# KO: 하네스마다 MCP 서버를 등록하는 방법이 다르다. setup(harness, url) 은 이 냥피스 사본에 맞는 정확한 명령과 스킬 자리를
#     돌려준다. `--install <harness>` 는 그 하네스의 자체 CLI 로 그 명령을 실행하고(설정 파일을 직접 고치지 않는다) 스킬을 쓴다.
#     `--setup` 은 아무것도 바꾸지 않고 전부 보여 준다. 스킬은 AGENT_GUIDE.md 에 짧은 머리말을 붙인 것이다.
# JA: ハーネスごとに MCP サーバーの登録方法が違う。setup(harness, url) はこのニャフィスに合った正確なコマンドとスキルの
#     置き場所を返す。`--install <harness>` はそのハーネス自身の CLI でコマンドを実行し（設定ファイルは直接編集しない）、
#     スキルを書く。`--setup` は何も変えずに全部を表示する。スキルは AGENT_GUIDE.md に短い見出しを付けたもの。
HARNESSES = ("claude", "agy", "codex", "opencode")
SKILL_HEAD = """---
name: meowffice
description: Set up, arrange and decorate the user's Meowffice (a pixel-art office in the browser where each tmux session running an AI agent is an animal at a desk) with the meowffice MCP tools - rooms, floors, seats, names, roles, outfits, bots, the wall board, office animals and the city outside - and report what you are doing there. Use when the user mentions Meowffice (or Bowffice, Zooffice, Dinoffice, Aquaffice, 냥피스, ニャフィス), their office, rooms, cats or desks in it, or asks to tidy, arrange or decorate the office.
---

The `meowffice` MCP server must be connected (tools `office_get`, `agent_set`, …). If its tools are missing, tell the
user to run `python3 {mcp} --install <their harness>` and restart the harness.

"""


def _q(v: str) -> str:
    if os.name == "nt":            # cmd.exe / PowerShell: double quotes, no POSIX single quotes
        import subprocess
        return subprocess.list2cmdline([v])
    import shlex
    return shlex.quote(v)


def _python() -> str:
    """The interpreter to register. On Windows `python3` is often only the Microsoft Store stub (WindowsApps), which
    starts nothing, so the full path of this Python is used there (python.exe, never pythonw.exe: MCP talks over stdio)."""
    if os.name != "nt":
        return "python3"
    exe = Path(sys.executable)
    if exe.name.lower() == "pythonw.exe" and (exe.parent / "python.exe").exists():
        exe = exe.parent / "python.exe"
    return str(exe)


def setup(harness: str, url: str = "") -> dict:
    """The command that registers this MCP server with a harness, and where its skill lives."""
    me, py = str(HERE / "mcp_server.py"), _python()
    env = f"MEOWFFICE_URL={url}" if url and url.rstrip("/") != "http://127.0.0.1:8765" else ""
    home = Path.home()
    if harness == "claude":
        argv = ["claude", "mcp", "add", "--scope", "user", "meowffice"] + (["-e", env] if env else []) + ["--", py, me]
        skill, note = home / ".claude" / "skills" / "meowffice", "restart Claude Code, or run /mcp, to load it"
    elif harness == "agy":
        argv = ["agy", "mcp", "add"] + (["--env", env] if env else []) + ["meowffice", py, me]
        skill, note = home / ".gemini" / "skills" / "meowffice", "start a new agy session to load it"
    elif harness == "codex":
        argv = ["codex", "mcp", "add", "meowffice"] + (["--env", env] if env else []) + ["--", py, me]
        skill, note = home / ".agents" / "skills" / "meowffice", "writes ~/.codex/config.toml; restart Codex to load it"
    elif harness == "opencode":
        argv = ["opencode", "mcp", "add", "meowffice", "--global"] + (["--env", env] if env else []) + ["--", py, me]
        skill, note = home / ".agents" / "skills" / "meowffice", "writes ~/.config/opencode/opencode.json; restart opencode to load it"
    else:
        raise ToolError(f"harness must be one of {list(HARNESSES)}")
    return {"harness": harness, "argv": argv, "command": " ".join(_q(a) for a in argv), "skill_dir": str(skill), "note": note,
            "install": f"{_q(py)} {_q(me)} --install {harness}" + (f" --url {_q(url)}" if env else "")}


def write_skill(folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    try:
        guide = GUIDE.read_text(encoding="utf-8")
    except OSError:
        guide = INSTRUCTIONS
    (folder / "SKILL.md").write_text(SKILL_HEAD.replace("python3 {mcp}", f"{_q(_python())} {_q(str(HERE / 'mcp_server.py'))}") + guide, encoding="utf-8")
    return folder / "SKILL.md"


def cli(argv: list) -> int:
    import shutil
    import subprocess
    url = argv[argv.index("--url") + 1] if "--url" in argv and argv.index("--url") + 1 < len(argv) else os.environ.get("MEOWFFICE_URL", "")
    if argv[0] == "--guide":
        print(office_guide({})["guide"])
        return 0
    if argv[0] == "--setup":      # show everything, change nothing
        for h in HARNESSES:
            s = setup(h, url)
            print(f"{h}:\n  {s['command']}\n  skill -> {Path(s['skill_dir']) / 'SKILL.md'}   ({s['note']})\n  or simply: {s['install']}\n")
        return 0
    if argv[0] == "--install" and len(argv) > 1:
        try:
            s = setup(argv[1], url)
        except ToolError as e:
            print(e, file=sys.stderr)
            return 2
        if not shutil.which(s["argv"][0]):
            print(f"{s['argv'][0]} is not on PATH. Install it first, or run this yourself later:\n  {s['command']}", file=sys.stderr)
            return 1
        print("+ " + s["command"])
        r = subprocess.run(s["argv"])
        if r.returncode:
            print(f"{s['argv'][0]} refused (exit {r.returncode}); nothing else was changed.", file=sys.stderr)
            return r.returncode
        print(f"skill: {write_skill(Path(s['skill_dir']))}")
        print(f"Done - {s['note']}. Then ask your agent: \"Set up my Meowffice\".")
        return 0
    print("usage: mcp_server.py                     run as an MCP server (stdio)\n"
          "       mcp_server.py --setup [--url U]   show how to connect each harness (changes nothing)\n"
          f"       mcp_server.py --install {'|'.join(HARNESSES)} [--url U]\n"
          "       mcp_server.py --guide             print the guide for agents", file=sys.stderr)
    return 2


def main():
    if os.name == "nt":          # Windows consoles are not UTF-8 (cp949, cp932 …): printing "→" or Korean would raise
        for st in (sys.stdin, sys.stdout, sys.stderr):
            try:
                st.reconfigure(encoding="utf-8", errors="replace")
            except (AttributeError, ValueError):
                pass
    if len(sys.argv) > 1:
        sys.exit(cli(sys.argv[1:]))
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            m = json.loads(line)
        except ValueError:
            _reply(None, error={"code": -32700, "message": "parse error"})
            continue
        for one in (m if isinstance(m, list) else [m]):
            handle(one)


if __name__ == "__main__":
    main()
