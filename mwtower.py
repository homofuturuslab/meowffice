"""Meoworld tower: Meoworld's office building is drawn by the same Meowffice page and code, with the same theme and scale
settings, but with its own floors. office.json "meoworld_tower" holds them, apart from the real office's rooms:

    {"rooms": [...], "floors": [...], "agents": {session: room}, "bots": {id: room}, "gadgets": {id: room},
     "bot_room": room, "gadget_room": room, "board": {...}}

Only the agents listed in "agents" are in the tower; the rest are shown as hidden (Settings lists them, and showing
one puts it in the tower). The page asks with ?mw=tower (web/mwtower.js): GET /api/office gets overlay(), and
POST /api/office/edit is applied to a view of office.json with the tower's layout (view / write_back), so dragging
and the room and floor menus change only the tower. Starting set: 4 floors — server room (bots),
meeting room, utility room (gadgets), lobby (concierge) — and only the office manager.
"""
import copy

from config import MANAGER, build_floors, normalize_rooms, with_lobby

KEY = "meoworld_tower"
DEFAULT = {
    "rooms": [
        {"id": "mw-server", "theme": "server", "name": {"en": "Server room", "ko": "서버실", "ja": "サーバー室"}},
        {"id": "meeting", "theme": "meeting", "name": {"en": "Meeting room", "ko": "회의실", "ja": "会議室"}},
        {"id": "mw-utility", "theme": "lab", "name": {"en": "Utility room", "ko": "다용도실", "ja": "多目的室"}},
    ],
    "floors": [{"id": "mw-f4", "rooms": ["mw-server"], "level": 3},
               {"id": "mw-f3", "rooms": ["meeting"], "level": 2},
               {"id": "mw-f2", "rooms": ["mw-utility"], "level": 1}],
    "agents": {MANAGER: "meeting"},
    "bots": {}, "gadgets": {},
    "bot_room": "mw-server", "gadget_room": "mw-utility",
}
NO_OPS = ("manager_remove",)   # changes the real office, not the tower


def conf(d: dict) -> dict:
    m = d.get(KEY)
    return copy.deepcopy(m) if isinstance(m, dict) and isinstance(m.get("rooms"), list) else copy.deepcopy(DEFAULT)


def _rooms(m: dict) -> list:
    raw = [r for r in m.get("rooms") or [] if isinstance(r, dict) and r.get("id")]
    have = {str(r["id"]) for r in raw}
    return [r for r in normalize_rooms(raw or [{"id": "mw-utility"}]) if r["id"] in have]   # no lounge added for us


def _pick(room, ids, fallback):
    return room if room in ids else fallback


def overlay(snap: dict, d: dict) -> dict:
    """The office snapshot with the tower's rooms and floors; only the tower's agents are seated."""
    m = conf(d)
    rooms = _rooms(m)
    ids = [r["id"] for r in rooms]
    first = ids[0]
    rooms_out, floors_out = with_lobby(rooms, build_floors(rooms, m.get("floors")))
    seat = m.get("agents") if isinstance(m.get("agents"), dict) else {}
    agents, hidden = [], list(snap.get("hidden") or [])
    for a in snap.get("agents") or []:
        if a.get("id") in seat:
            r = _pick(seat[a["id"]], ids, first)
            agents.append({**a, "room": r, **({"homeRoom": r} if "homeRoom" in a else {})})
        else:
            hidden.append({"id": a.get("id"), "name": a.get("name") or a.get("id")})
    bot_room = _pick(m.get("bot_room"), ids, first)
    gad_room = _pick(m.get("gadget_room"), ids, ids[-1])
    bm, gm = m.get("bots") or {}, m.get("gadgets") or {}
    bots = [{**b, "room": _pick(bm.get(b.get("id")), ids, bot_room)} for b in snap.get("bots") or []]
    gadgets = [{**g, "room": _pick(gm.get(g.get("id")), ids, gad_room)} for g in snap.get("gadgets") or []]
    b = m.get("board")
    board = b if isinstance(b, dict) and b.get("items") and b.get("room") in ids else None
    return {**snap, "rooms": rooms_out, "floors": floors_out, "agents": agents, "hidden": hidden,
            "bots": bots, "gadgets": gadgets, "board": board, "mw": "tower"}


LAYOUT = ("rooms", "floors", "board", "default_room", KEY)


def view(d: dict, known=()) -> dict:
    """office.json as the tower sees it: the tower's rooms and floors, every agent seated there or hidden."""
    m = conf(d)
    v = copy.deepcopy(d)
    v.pop(KEY, None)
    v["rooms"], v["floors"] = copy.deepcopy(m["rooms"]), copy.deepcopy(m.get("floors") or [])
    v["board"] = copy.deepcopy(m.get("board")) if isinstance(m.get("board"), dict) else None
    if v["board"] is None:
        v.pop("board")
    ids = [str(r.get("id")) for r in m["rooms"] if isinstance(r, dict)]
    v["default_room"] = ids[0] if ids else "mw-utility"
    seat = m.get("agents") or {}
    ag = v.get("agents") if isinstance(v.get("agents"), dict) else {}
    for k in set(ag) | set(seat) | set(known):
        e = dict(ag.get(k) or {}) if isinstance(ag.get(k), dict) else {}
        e.pop("hidden", None)
        if k in seat:
            e["room"] = seat[k]
        else:
            e.pop("room", None)
            e["hidden"] = True
        ag[k] = e
    v["agents"] = ag
    bm, gm = m.get("bots") or {}, m.get("gadgets") or {}
    for b in v.get("bots") or []:
        if isinstance(b, dict) and b.get("id"):
            b["room"] = bm.get(b["id"]) or m.get("bot_room") or v["default_room"]
    for g in v.get("gadgets") or []:
        if isinstance(g, dict) and g.get("id"):
            g["room"] = gm.get(g["id"]) or m.get("gadget_room") or v["default_room"]
    return v


def _strip(e: dict) -> dict:
    return {k: v for k, v in e.items() if k not in ("room", "hidden")}


def write_back(d: dict, before: dict, after: dict) -> dict:
    """Put an edit made on view(d) back: layout and seats into "meoworld_tower", anything else into office.json."""
    out = copy.deepcopy(d)
    m = conf(d)
    had = {str(r.get("id")) for r in m["rooms"] if isinstance(r, dict)}
    rooms = [r for r in after.get("rooms") or [] if isinstance(r, dict) and (r.get("id") != "lounge" or "lounge" in had)]
    ids = {str(r.get("id")) for r in rooms}
    m["rooms"] = rooms
    m["floors"] = [f for f in (after.get("floors") or []) if isinstance(f, dict)
                   and [x for x in f.get("rooms") or [] if x in ids]]
    for f in m["floors"]:
        f["rooms"] = [x for x in f["rooms"] if x in ids]
    if isinstance(after.get("board"), dict):
        m["board"] = after["board"]
    else:
        m.pop("board", None)
    real = out.setdefault("agents", {})
    seat = {}
    for k, e in (after.get("agents") or {}).items():
        if not isinstance(e, dict):
            continue
        if not e.get("hidden"):
            seat[k] = e.get("room") if e.get("room") in ids else (next(iter(ids)) if ids else "")
        old = (before.get("agents") or {}).get(k) or {}
        if _strip(e) != _strip(old):                       # name, look, timers…: the same agent everywhere
            keep = {x: y for x, y in (real.get(k) or {}).items() if x in ("room", "hidden")}
            real[k] = {**_strip(e), **keep}
    m["agents"] = seat
    m["bots"] = {b["id"]: b.get("room") for b in after.get("bots") or [] if isinstance(b, dict) and b.get("id")}
    m["gadgets"] = {g["id"]: g.get("room") for g in after.get("gadgets") or [] if isinstance(g, dict) and g.get("id")}
    by = {g.get("id"): g for g in out.get("gadgets") or [] if isinstance(g, dict)}
    for g in after.get("gadgets") or []:                   # a gadget renamed in the tower is renamed everywhere
        if isinstance(g, dict) and g.get("id") in by:
            by[g["id"]].update({x: y for x, y in g.items() if x != "room"})
    for k in set(after) | set(before):
        if k in LAYOUT or k in ("agents", "bots", "gadgets"):
            continue
        if after.get(k) != before.get(k):
            if k in after:
                out[k] = after[k]
            else:
                out.pop(k, None)
    out[KEY] = m
    return out
