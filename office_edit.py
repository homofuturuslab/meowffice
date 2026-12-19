"""Edit office.json: shared by the MCP server (mcp_server.py) and the page (POST /api/office/edit in server.py).

EN: One set of validated edits on the office.json dict: rooms, floors, agents (cats), bots and the wall board. The MCP
    tools call the plain functions (room_set, floor_set, …) exactly as before; the page calls web_apply(), which adds
    the drag-and-drop / context-menu operations (floor_move, room_move, create a floor with its first room) and keeps
    the building steady: before any floor or room change, floors that are still automatic are written out with their
    ids and numbers ("materialised"), so nothing jumps, and when the order of floors changes the numbers are rewritten
    to match (level = position from the bottom). Files are written atomically (temp file + rename).
KO: office.json 딕셔너리를 검사하며 고치는 함수 모음: 방, 층, 에이전트(고양이), 봇, 벽 게시판. MCP 도구는 예전처럼 보통 함수
    (room_set, floor_set …)를 부르고, 화면은 web_apply() 를 부른다. web_apply 는 끌어 놓기·오른쪽 메뉴용 동작(floor_move,
    room_move, 첫 방과 함께 층 만들기)을 더하고 건물이 흔들리지 않게 한다: 층이나 방을 바꾸기 전에 아직 자동인 층을 id·번호와
    함께 파일에 적어 두고(실체화) 아무것도 튀지 않게 하며, 층 순서가 바뀌면 번호를 새 순서대로 다시 적는다(번호 = 아래에서 센 자리).
    파일은 임시 파일에 쓰고 바꿔치기한다.
JA: office.json の辞書を検証しながら編集する関数群: 部屋、フロア、エージェント（猫）、ボット、壁の掲示板。MCP のツールは従来どおり
    普通の関数（room_set、floor_set …）を呼び、画面は web_apply() を呼ぶ。web_apply はドラッグ＆ドロップ・右クリックメニュー用の
    操作（floor_move、room_move、最初の部屋ごとフロアを作る）を加え、建物がずれないようにする: フロアや部屋を変える前に、まだ自動の
    フロアを id と番号ごとファイルに書き出し（実体化）何も動かないようにし、フロアの順番が変わったら番号を新しい順に書き直す
    （番号 = 下から数えた位置）。ファイルは一時ファイルに書いて置き換える。
"""
from __future__ import annotations

import copy
import json
import os
import re
import tempfile
import threading
import time
from pathlib import Path

import config as cfg

FURS = ["cheese", "mackerel", "calico", "tuxedo", "black", "white"]
DOG_FURS = ["shiba", "jindo", "corgi", "beagle", "golden", "blacklab", "dalmatian"]   # fur for dogs (Bowffice / zoo dogs)
ZOO_ANIMALS = ["cat", "dog", "rabbit", "bear", "panda", "fox", "penguin", "raccoon"]   # Zooffice mix
DINOS = ["trex", "triceratops", "stegosaurus", "brachiosaurus", "pterodactyl", "raptor"]  # Dinoffice
SEA = ["octopus", "fish", "shark", "crab", "jellyfish", "seal", "penguin", "turtle", "whale", "pufferfish"]   # Aquaffice
TOYS = ["teddy", "robot", "duck", "piggybank", "bunny", "sockmonkey", "blocky", "figure"]   # Toyffice (not part of the Zooffice mix)
# per-agent "animal": used by the mode it belongs to (Zooffice accepts any of them)
ANIMALS = list(dict.fromkeys(ZOO_ANIMALS + DINOS + SEA + TOYS))
OUTFITS = ["postman", "boss", "trader", "guard", "builder", "editor", "reporter", "keeper", "labcoat", "artist",
           "student", "coder", "gamer", "soldier", "explorer", "captain", "pirate", "crown", "scarf", "pearls", "snorkel"]
ACCS = {"glasses": "eyes", "round": "eyes", "shades": "eyes", "monocle": "eyes",
        "headband": "head", "ribbon": "head", "flower": "head", "hairpin": "head", "beanie": "head", "cap": "head",
        "tophat": "head", "party": "head", "straw": "head", "headphones": "head",
        "bowtie": "neck", "bandana": "neck", "bell": "neck"}   # accessory -> slot (one per slot; web/sprites.js ACC)
CATEGORIES = sorted(cfg.BOT_ROOM)
LOCK = threading.Lock()          # one load-modify-save at a time (page requests run in threads)
NAME_MAX = 80


class EditError(Exception):
    pass


# ── File read / write / 파일 읽기·쓰기 / ファイルの読み書き ──
def load(p: Path) -> dict:
    if not p.is_file():
        return {}
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except ValueError as e:
        raise EditError(f"{p} is not valid JSON ({e}); fix it by hand first")


def save(p: Path, d: dict):
    p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(p.parent), prefix=".office.", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, p)


def name_value(v):
    """A display name may be a string or {en, ko, ja}."""
    if v is None or isinstance(v, str):
        return v
    if isinstance(v, dict):
        return {k: str(v[k]) for k in ("en", "ko", "ja") if v.get(k)}
    raise EditError("name must be a string or an object with en/ko/ja")


def rooms_of(d: dict) -> list:
    if not d.get("rooms"):
        d["rooms"] = [dict(r) for r in cfg.DEFAULT_ROOMS]   # start from the defaults the office already shows
    return d["rooms"]


# ── Edits used by the MCP tools (behaviour unchanged) / MCP 도구가 쓰는 편집 / MCP ツールが使う編集 ──
def room_set(d: dict, a: dict) -> dict:
    rid = str(a["id"]).strip()
    if not rid:
        raise EditError("id is required")
    rooms = rooms_of(d)
    r = next((x for x in rooms if x.get("id") == rid), None)
    if r is None:
        r = {"id": rid, "theme": a.get("theme") or (rid if rid in cfg.THEMES else "dev")}
        rooms.insert(len(rooms) - 1 if rooms and rooms[-1].get("theme") == "lounge" else len(rooms), r)
    if a.get("theme"):
        if a["theme"] not in cfg.THEMES:
            raise EditError(f"theme must be one of {list(cfg.THEMES)}")
        r["theme"] = a["theme"]
    if a.get("name") is not None:
        r["name"] = name_value(a["name"])
    return {"ok": True, "room": r}


def room_remove(d: dict, a: dict) -> dict:
    rooms = rooms_of(d)
    before = len(rooms)
    d["rooms"] = [x for x in rooms if x.get("id") != a["id"]]
    if len(d["rooms"]) == before:
        raise EditError(f"no room {a['id']!r}")
    return {"ok": True, "note": "agents seated there move to the default room"}


def floor_set(d: dict, a: dict) -> dict:
    """Create or update a floor (a storey of rooms). office.json "floors" is ordered top to bottom."""
    fid = str(a["id"]).strip()
    if not fid:
        raise EditError("id is required")
    room_ids = [r.get("id") for r in (d.get("rooms") or cfg.DEFAULT_ROOMS)]
    floors = d.get("floors") if isinstance(d.get("floors"), list) else []
    f = next((x for x in floors if isinstance(x, dict) and x.get("id") == fid), None)
    if a.get("rooms") is None and f is None:
        raise EditError("rooms is required for a new floor")
    if a.get("rooms") is not None:
        rooms = a["rooms"]
        if not isinstance(rooms, list) or not all(isinstance(x, str) for x in rooms):
            raise EditError("rooms must be a list of room ids")
        bad = [x for x in rooms if x not in room_ids]
        if bad:
            raise EditError(f"no room {bad[0]!r}; rooms are {room_ids}")
        # A room lives on one floor only: take it off any other floor.
        for x in floors:
            if isinstance(x, dict) and x is not f:
                x["rooms"] = [r for r in x.get("rooms") or [] if r not in rooms]
    if f is None:
        f = {"id": fid}
    else:
        floors.remove(f)
    if a.get("rooms") is not None:
        f["rooms"] = list(dict.fromkeys(a["rooms"]))
    if a.get("name") is not None:
        f["name"] = name_value(a["name"])
    if a.get("level") is not None:
        lv = a["level"]
        if not isinstance(lv, int) or isinstance(lv, bool):
            raise EditError("level must be an integer (the floor number shown, 1 = 1F)")
        f["level"] = lv
    idx = a.get("index")
    if idx is None:
        idx = len(floors)
    if not isinstance(idx, int) or isinstance(idx, bool):
        raise EditError("index must be an integer (0 = top floor)")
    floors.insert(max(0, min(idx, len(floors))), f)
    d["floors"] = [x for x in floors if not isinstance(x, dict) or x.get("rooms") or x is f]
    return {"ok": True, "floor": f, "floors": [x.get("id") for x in d["floors"] if isinstance(x, dict)],
            "note": "rooms on no floor are packed two per floor; the lounge is the bottom floor unless you place it"}


def floor_remove(d: dict, a: dict) -> dict:
    floors = d.get("floors") if isinstance(d.get("floors"), list) else []
    keep = [x for x in floors if not (isinstance(x, dict) and x.get("id") == a["id"])]
    if len(keep) == len(floors):
        raise EditError(f"no floor {a['id']!r}")
    if keep:
        d["floors"] = keep
    else:
        d.pop("floors", None)
    return {"ok": True, "note": "its rooms go back to automatic floors"}


def agent_set(d: dict, a: dict, clear: tuple = ()) -> dict:
    """Seat / dress a session's cat. `clear` (page only) = fields to delete, e.g. outfit back to none."""
    s = str(a["session"]).strip()
    ag = d.setdefault("agents", {}).setdefault(s, {})
    for k in ("room", "role", "kind", "fur", "outfit", "animal", "hidden", "fav"):
        if k in clear:
            ag.pop(k, None)
            continue
        if k in a and a[k] is not None:
            v = a[k]
            if k == "fur" and v not in FURS + DOG_FURS:
                raise EditError(f"fur must be one of {FURS} (cats) or {DOG_FURS} (dogs)")
            if k == "animal" and v not in ANIMALS:
                raise EditError(f"animal must be one of {ANIMALS}")
            if k == "outfit" and v not in OUTFITS:
                raise EditError(f"outfit must be one of {OUTFITS}")
            if k == "room" and not any(r.get("id") == v for r in (d.get("rooms") or cfg.DEFAULT_ROOMS)):
                raise EditError(f"no room {v!r}; create it with room_set first")
            ag[k] = name_value(v) if k == "role" else v
    if "acc" in clear:
        ag.pop("acc", None)
    elif a.get("acc") is not None:
        v = a["acc"]
        if not isinstance(v, list) or any(k not in ACCS for k in v):
            raise EditError(f"acc must be a list of {list(ACCS)}")
        by = {ACCS[k]: k for k in v}              # one per slot: the last one named wins
        if by:
            ag["acc"] = list(by.values())
        else:
            ag.pop("acc", None)
    if "name" in clear:
        ag.pop("name", None)
    elif a.get("name") is not None:
        ag["name"] = name_value(a["name"])
    _behaviour_set(ag, a)
    if not ag and s == cfg.manager_of(d):
        d["agents"].pop(s)             # the office manager needs no entry of its own
        if not d["agents"]:
            d.pop("agents")
    return {"ok": True, "session": s, "agent": ag}


def _behaviour_set(ag: dict, a: dict):
    """Wake / sleep commands and the timers (see config.wake_of, sleep_of, behaviour_of). "" / 0 / false clears."""
    if a.get("wake") is not None:
        w = a["wake"]
        w = {"cmd": w} if isinstance(w, str) else w
        if not isinstance(w, dict) or not isinstance(w.get("cmd", ""), str) or not isinstance(w.get("cwd", ""), str):
            raise EditError('wake must be a command, or {"cmd": "...", "cwd": "...", "tmux": true}')
        cmd, cwd = w.get("cmd", "").strip(), w.get("cwd", "").strip()
        if len(cmd) > 2000 or len(cwd) > 500 or "\n" in cmd or "\n" in cwd:
            raise EditError("wake command or folder is too long (or has a line break)")
        if not cmd:
            ag.pop("wake", None)
        else:
            ag["wake"] = {**({"cwd": cwd} if cwd else {}), "cmd": cmd, **({"tmux": False} if w.get("tmux") is False else {})}
    if a.get("sleep") is not None:
        v = a["sleep"]
        v = v.get("cmd", "") if isinstance(v, dict) else v
        if not isinstance(v, str) or len(v) > 2000 or "\n" in v:
            raise EditError("sleep must be one command line")
        if v.strip():
            ag["sleep"] = v.strip()
        else:
            ag.pop("sleep", None)
    if a.get("auto_sleep") is not None:
        n = a["auto_sleep"]
        if isinstance(n, bool) or not isinstance(n, int) or not 0 <= n <= cfg.AUTO_SLEEP_MAX:
            raise EditError(f"auto_sleep must be minutes from 0 (off) to {cfg.AUTO_SLEEP_MAX}")
        if n:
            ag["auto_sleep"] = n
        else:
            ag.pop("auto_sleep", None)
    for k in ("keep_awake", "wake_on_start"):
        if a.get(k) is not None:
            if not isinstance(a[k], bool):
                raise EditError(f"{k} must be true or false")
            if a[k]:
                ag[k] = True
            else:
                ag.pop(k, None)


def agent_remove(d: dict, a: dict) -> dict:
    if (d.get("agents") or {}).pop(str(a["session"]), None) is None:
        raise EditError(f"no agent {a['session']!r} in office.json")
    return {"ok": True}


def agent_purge(d: dict, name: str) -> bool:
    """Forget an agent: its agents entry, a concierge link to it and, for the office manager, the manager itself.
    Used by "Delete completely" (server.py App.purge). True if anything changed."""
    from config import manager_of
    changed = False
    if isinstance(d.get("agents"), dict) and d["agents"].pop(name, None) is not None:
        changed = True
        if not d["agents"]:
            d.pop("agents")
    if isinstance(d.get("concierge"), dict) and d["concierge"].get("agent") == name:
        d["concierge"].pop("agent")
        if not d["concierge"]:
            d.pop("concierge")
        changed = True
    if manager_of(d) == name:
        d["manager"] = False
        changed = True
    return changed


def bot_set(d: dict, a: dict, status_dir: Path | None = None) -> dict:
    bid = str(a["id"]).strip()
    bots = d.setdefault("bots", [])
    b = next((x for x in bots if x.get("id") == bid), None)
    if b is None:
        b = {"id": bid, "status_file": str((status_dir or (cfg.DATA / "bots")) / f"{bid}.json")}
        bots.append(b)
    for k in ("category", "room", "summary", "owner", "status_file"):
        if a.get(k) is not None:
            if k == "category" and a[k] not in CATEGORIES:
                raise EditError(f"category must be one of {CATEGORIES}")
            b[k] = a[k]
    if a.get("name") is not None:
        b["name"] = name_value(a["name"])
    return {"ok": True, "bot": b}


def bot_remove(d: dict, a: dict) -> dict:
    bots = d.get("bots") or []
    d["bots"] = [x for x in bots if x.get("id") != a["id"]]
    if len(d["bots"]) == len(bots):
        raise EditError(f"no bot {a['id']!r}")
    return {"ok": True}


def board_set(d: dict, a: dict) -> dict:
    items = a.get("items")
    if not isinstance(items, list) or not items:
        raise EditError("items must be a non-empty list")
    clean = []
    for it in items[:3]:
        if not isinstance(it, dict) or not it.get("label"):
            raise EditError("each item needs a label")
        clean.append({k: it[k] for k in ("label", "value", "file", "key", "series_key", "sub", "color") if k in it})
    d["board"] = {"room": a.get("room") or (d.get("board") or {}).get("room") or "news", "items": clean}
    return {"ok": True, "board": d["board"]}


# ── Page edits: drag and drop, context menus / 화면 편집: 끌어 놓기·오른쪽 메뉴 / 画面の編集: ドラッグ・右クリック ──
# EN: web_apply(d, {op, …}) changes d in place (the caller saves it, or keeps it in memory in demo mode).
#     Every op that touches floors first calls _materialise(): office.json then lists every floor the page shows, in
#     the same order, with the same ids and numbers. Ops that change the order or the count of floors call _renumber().
# KO: web_apply(d, {op, …}) 는 d 를 그 자리에서 고친다(저장은 부르는 쪽, 데모는 메모리에만). 층을 건드리는 동작은 먼저
#     _materialise() 로 화면에 보이는 모든 층을 같은 순서·id·번호로 office.json 에 적고, 층 순서나 개수가 바뀌면 _renumber() 한다.
# JA: web_apply(d, {op, …}) は d をその場で変える（保存は呼び出し側、デモはメモリ上だけ）。フロアに触れる操作はまず
#     _materialise() で画面に見える全フロアを同じ順・id・番号で office.json に書き、順番や数が変わったら _renumber() する。
def _ensure_rooms(d: dict) -> list:
    """Rooms written out, including the lounge the office adds when office.json has none."""
    rooms = rooms_of(d)
    if not any(isinstance(r, dict) and (r.get("theme") or r.get("id")) == "lounge" for r in rooms):
        rooms.append(dict(cfg.DEFAULT_ROOMS[-1]))
    return rooms


def _floors(d: dict) -> list:
    f = d.get("floors")
    return f if isinstance(f, list) else []


def _materialise(d: dict):
    rooms = cfg.normalize_rooms(_ensure_rooms(d))
    spec = [f for f in _floors(d) if isinstance(f, dict)]
    for i, f in enumerate(spec):                 # the ids build_floors gives floors that have none
        if not f.get("id"):
            f["id"] = f"floor{i + 1}"
    by_id = {}
    for f in spec:
        by_id.setdefault(str(f["id"]), f)
    out = []
    for f in cfg.build_floors(rooms, spec):
        o = None if f["auto"] else by_id.get(f["id"])
        if o is None:
            o = {"id": f["id"]}
            if f.get("name"):
                o["name"] = f["name"]
        o["rooms"] = list(f["rooms"])
        if f.get("basement") or not isinstance(o.get("level"), int) or isinstance(o.get("level"), bool):
            o["level"] = f["level"]
        out.append(o)
    d["floors"] = out


def _renumber(d: dict):
    """Floors above ground count up from the bottom (the page shows them one higher: the lobby is 1F); basements
    stay below them in the list and count down (-1 = B1). A floor never changes kind by being moved."""
    fl = _floors(d)
    up = [f for f in fl if f.get("basement") is not True]
    base = [f for f in fl if f.get("basement") is True]
    for i, f in enumerate(up):
        f["level"] = len(up) - i
    for k, f in enumerate(base):
        f["level"] = -(k + 1)
    fl[:] = up + base


def _drop_empty(d: dict) -> bool:
    fl = _floors(d)
    keep = [f for f in fl if f.get("rooms")]
    d["floors"] = keep
    return len(keep) != len(fl)


def _floor_index(d: dict, fid) -> int:
    for i, f in enumerate(_floors(d)):
        if f.get("id") == fid:
            return i
    raise EditError(f"no floor {fid!r}")


def _int(a: dict, k: str, default=None):
    v = a.get(k, default)
    if v is None:
        return default
    if not isinstance(v, int) or isinstance(v, bool):
        raise EditError(f"{k} must be an integer")
    return v


def _text(a: dict, k: str):
    v = a.get(k)
    if v is None:
        return None
    if not isinstance(v, str):
        raise EditError(f"{k} must be a string")
    v = " ".join(v.split())
    if len(v) > NAME_MAX:
        raise EditError(f"{k} is longer than {NAME_MAX} characters")
    return v


def _new_id(prefix: str, taken) -> str:
    n = 1
    while f"{prefix}{n}" in taken:
        n += 1
    return f"{prefix}{n}"


def _room_ids(d: dict) -> list:
    return [r["id"] for r in cfg.normalize_rooms(d.get("rooms"))]


def _place_room(d: dict, rid: str, fid: str, index):
    """Put a room on a floor (taking it off any other), then drop floors left empty."""
    target = _floors(d)[_floor_index(d, fid)]
    for f in _floors(d):
        f["rooms"] = [r for r in f.get("rooms") or [] if r != rid]
    rs = target["rooms"]
    i = len(rs) if index is None else max(0, min(int(index), len(rs)))
    rs.insert(i, rid)
    return _drop_empty(d)


# ── Shared theme ("Apply this theme to all devices") / 모든 기기에 테마 적용 / すべての端末にテーマを適用 ──
# EN: Settings are per device; this button stores just four of them in office.json as "ui_theme": the office animals,
#     the city theme, the weather place and light / dark ("mode": light | dark | auto = follow the OS), plus "at"
#     (server time in ms). Each device adopts a newer "at" once.
# KO: 설정은 기기마다 따로다. 이 단추는 그중 넷(사무실 동물, 도시 테마, 날씨 위치, 밝게·어둡게 "mode": light | dark |
#     auto = OS 따라감)만 office.json 의 "ui_theme" 에 적고 "at"(서버 시각, ms)을 붙인다. 기기마다 더 새로운 "at" 을 한 번 받아들인다.
# JA: 設定は端末ごと。このボタンはそのうち 4 つ（オフィスの動物、街のテーマ、天気の場所、ライト・ダーク "mode": light | dark |
#     auto = OS に従う）だけを office.json の "ui_theme" に書き、"at"（サーバー時刻、ms）を付ける。各端末はより新しい "at" を一度だけ取り込む。
_UI_ID = re.compile(r"^[a-z0-9_-]{1,32}$")


def ui_theme_value(a: dict) -> dict:
    sp = a.get("species")
    sp = "ocean" if sp == "aqua" else sp   # Aquaffice
    if sp not in cfg.SPECIES:
        raise EditError(f"species must be one of {list(cfg.SPECIES)}")
    out = {"species": sp}
    city, wx = a.get("city"), a.get("weather")
    if city is not None:
        if not isinstance(city, str) or not _UI_ID.match(city):
            raise EditError("city must be a theme id ([a-z0-9_-], up to 32)")
        out["city"] = city
    if wx is not None:
        if wx not in cfg.WEATHER:
            raise EditError(f"weather must be one of {list(cfg.WEATHER)}")
        out["weather"] = wx
    mode = a.get("mode")
    if mode is not None:
        if mode not in cfg.UI_MODES:
            raise EditError(f"mode must be one of {list(cfg.UI_MODES)}")
        out["mode"] = mode
    out["at"] = int(time.time() * 1000)
    return out


def web_apply(d: dict, body: dict, known_sessions=None) -> dict:
    op = body.get("op")
    a = {k: v for k, v in body.items() if k != "op"}

    if op == "floor_move":
        fid = a.get("id")
        _materialise(d)
        fl = _floors(d)
        f = fl.pop(_floor_index(d, fid))
        if isinstance(a.get("basement"), bool):    # dragged across the lobby: above ground <-> basement
            if a["basement"]:
                f["basement"] = True
            else:
                f.pop("basement", None)
        to = _int(a, "to_index", 0)
        fl.insert(max(0, min(to, len(fl))), f)
        _renumber(d)
        return {"ok": True, "floors": [x["id"] for x in fl]}

    if op == "floor_set":
        name = _text(a, "name")
        _materialise(d)
        fl = _floors(d)
        fid = a.get("id")
        if fid:                                   # rename (keeps its place)
            if not isinstance(fid, str):
                raise EditError("id must be a string")
            i = _floor_index(d, fid)
            if name is None:
                raise EditError("name is required")
            if name:
                fl[i]["name"] = name
            else:
                fl[i].pop("name", None)            # empty name: called after its rooms again
            return {"ok": True, "floor": fl[i]}
        # New floor at `index` (0 = top), holding the given rooms or a new room of its own.
        idx = _int(a, "index", 0)
        rooms = a.get("rooms")
        if rooms is None:
            rid = _new_id("room", set(_room_ids(d)))
            theme = a.get("room_theme") or "dev"
            if theme not in cfg.THEMES or theme == "lounge":
                raise EditError("room_theme must be a work room theme")
            room_set(d, {"id": rid, "theme": theme, "name": _text(a, "room_name") or rid})
            rooms = [rid]
        fid = _new_id("floor-", {f.get("id") for f in fl})
        floor_set(d, {"id": fid, "rooms": rooms, "index": max(0, min(idx, len(fl))),
                      **({"name": name} if name else {})})
        if a.get("basement") is True:              # a basement (B1, B2 …): below the lobby, made only on request
            next(f for f in _floors(d) if f.get("id") == fid)["basement"] = True
        _drop_empty(d)
        _renumber(d)
        return {"ok": True, "floor": fid}

    if op == "floor_remove":
        _materialise(d)
        _floor_index(d, a.get("id"))
        floor_remove(d, {"id": a.get("id")})
        _materialise(d)                            # its rooms get automatic floors (written out, numbered)
        _renumber(d)
        return {"ok": True}

    if op == "room_set":
        rid = a.get("id")
        if not isinstance(rid, str) or not rid.strip() or len(rid) > 64:
            raise EditError("id is required")
        rid = rid.strip()
        name = _text(a, "name")
        theme = a.get("theme")
        if theme is not None and theme not in cfg.THEMES:
            raise EditError(f"theme must be one of {list(cfg.THEMES)}")
        if rid in _room_ids(d):                    # rename / re-theme
            _ensure_rooms(d)
            room_set(d, {"id": rid, "theme": theme, **({"name": name} if name else {})})
            return {"ok": True}
        _materialise(d)
        room_set(d, {"id": rid, "theme": theme or "dev", "name": name or rid})
        if a.get("floor"):
            _place_room(d, rid, a["floor"], _int(a, "index"))
        _materialise(d)                            # not placed: its own floor just above the lounge
        _renumber(d)
        return {"ok": True, "room": rid}

    if op == "room_remove":
        rid = a.get("id")
        rooms = cfg.normalize_rooms(d.get("rooms"))
        r = next((x for x in rooms if x["id"] == rid), None)
        if r is None:
            raise EditError(f"no room {rid!r}")
        if r["theme"] == "lounge" and sum(1 for x in rooms if x["theme"] == "lounge") == 1:
            raise EditError("the lounge stays (sleeping agents rest there)")
        _materialise(d)
        room_remove(d, {"id": rid})
        for f in _floors(d):
            f["rooms"] = [x for x in f.get("rooms") or [] if x != rid]
        if _drop_empty(d):
            _renumber(d)
        return {"ok": True}

    if op == "room_move":
        rid = a.get("id")
        if rid not in _room_ids(d):
            raise EditError(f"no room {rid!r}")
        _materialise(d)
        if _place_room(d, rid, a.get("floor"), _int(a, "index")):
            _renumber(d)
        return {"ok": True}

    if op == "agent_set":
        s = a.get("session")
        if not isinstance(s, str) or not s:
            raise EditError("session is required")
        if known_sessions is not None and s not in known_sessions:
            raise EditError(f"no agent {s!r}")
        args, clear = {"session": s}, []
        for k in ("name", "role"):
            v = _text(a, k)
            if v == "":
                clear.append(k)
            elif v is not None:
                args[k] = v
        for k in ("fur", "outfit", "animal"):
            v = a.get(k)
            if v == "":
                clear.append(k)
            elif v is not None:
                args[k] = v
        if a.get("acc") is not None:
            if a["acc"]:
                args["acc"] = a["acc"]
            else:
                clear.append("acc")
        if a.get("room") is not None:
            if a["room"] not in _room_ids(d):
                raise EditError(f"no room {a['room']!r}")
            _ensure_rooms(d)
            args["room"] = a["room"]
        if a.get("hidden") is not None:
            if not isinstance(a["hidden"], bool):
                raise EditError("hidden must be true or false")
            if a["hidden"]:
                args["hidden"] = True
            else:
                clear.append("hidden")
        if a.get("fav") is not None:           # favourite: its face is pinned at the top of the office on every device
            if not isinstance(a["fav"], bool):
                raise EditError("fav must be true or false")
            if a["fav"]:
                args["fav"] = True
            else:
                clear.append("fav")
        for k in ("wake", "sleep", "auto_sleep", "keep_awake", "wake_on_start"):
            if a.get(k) is not None:
                args[k] = a[k]
        agent_set(d, args, tuple(clear))
        return {"ok": True}

    if op == "bot_set":
        bid = a.get("id")
        if not any(isinstance(b, dict) and b.get("id") == bid for b in d.get("bots") or []):
            raise EditError(f"no bot {bid!r}")
        args = {"id": bid}
        if a.get("room") is not None:
            if a["room"] not in _room_ids(d):
                raise EditError(f"no room {a['room']!r}")
            args["room"] = a["room"]
        name = _text(a, "name")
        if name:
            args["name"] = name
        bot_set(d, args)
        return {"ok": True}

    if op == "concierge_set":                      # link the lobby concierge to a resident agent ("" = none)
        s = a.get("agent")
        if not isinstance(s, str) or len(s) > 128:
            raise EditError("agent must be a session name (or \"\" for none)")
        if s and known_sessions is not None and s not in known_sessions:
            raise EditError(f"no agent {s!r}")
        c = d.get("concierge") if isinstance(d.get("concierge"), dict) else {}
        if s:
            c["agent"] = s
        else:
            c.pop("agent", None)
        if c:
            d["concierge"] = c
        else:
            d.pop("concierge", None)
        return {"ok": True}

    if op == "manager_remove":                     # the office manager is a starter agent: it can be removed for good
        from config import manager_of
        m = manager_of(d)
        if not m:
            raise EditError("there is no office manager")
        d["manager"] = False                       # not opened again at start, no longer drawn asleep
        if isinstance(d.get("agents"), dict):
            d["agents"].pop(m, None)
            if not d["agents"]:
                d.pop("agents")
        if isinstance(d.get("concierge"), dict) and d["concierge"].get("agent") == m:
            d["concierge"].pop("agent")
            if not d["concierge"]:
                d.pop("concierge")
        return {"ok": True, "session": m}

    if op == "bot_remove":
        bot_remove(d, {"id": a.get("id")})
        return {"ok": True}

    if op == "trip_set":                           # Settings → Travellers: see other offices' agents / show mine to them
        t = d.get("trip") if isinstance(d.get("trip"), dict) else {}
        for k in ("see", "share"):
            if k in a:
                if not isinstance(a[k], bool):
                    raise EditError(f"{k} must be true or false")
                t[k] = a[k]
        d["trip"] = t
        made = None
        if t.get("see") is not False:              # the travellers' room: made once, then the user may move or rename it
            rid = str(t.get("room") or d.get("trip_room") or "trip")
            if rid not in _room_ids(d):
                _materialise(d)
                room_set(d, {"id": rid, "theme": "dev", "name": {"en": "Travellers' office", "ko": "출장자 사무실", "ja": "出張者オフィス"}})
                fl = _floors(d)
                up = [f for f in fl if f.get("basement") is not True]
                fid = _new_id("floor-", {f.get("id") for f in fl})
                floor_set(d, {"id": fid, "rooms": [rid], "index": max(0, len(up) - 1)})   # just above the lowest floor
                _drop_empty(d)
                _renumber(d)
                made = rid
        return {"ok": True, "trip": t, "room": made}

    if op == "ui_theme_set":
        t = ui_theme_value(a)
        d["ui_theme"] = t
        return {"ok": True, "ui_theme": t}

    raise EditError(f"unknown op {op!r}")


def web_apply_copy(d: dict, body: dict, known_sessions=None) -> tuple:
    """web_apply on a deep copy, so a failed op leaves the original untouched. Returns (new dict, result)."""
    nd = copy.deepcopy(d)
    return nd, web_apply(nd, body, known_sessions)
