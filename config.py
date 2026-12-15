"""Configuration (office.json) and the small runtime data dir (~/.meowffice).

EN: office.json is optional; without it every tmux session is drawn in default rooms. Lookup order:
    $MEOWFFICE_CONFIG, ./office.json (next to server.py), ~/.config/meowffice/office.json. It is re-read when it
    changes, so edits apply without a restart. See office.example.json for the schema. ~/.meowffice holds the
    event history and the dismissed-items ledger ($MEOWFFICE_HOME overrides the location).
KO: office.json 은 없어도 된다(없으면 모든 tmux 세션을 기본 방에 그린다). 찾는 순서: $MEOWFFICE_CONFIG → ./office.json →
    ~/.config/meowffice/office.json. 바뀌면 다시 읽으므로 재시작이 필요 없다. 형식은 office.example.json. ~/.meowffice 에는
    사건 기록과 지운 항목 장부가 있다($MEOWFFICE_HOME 으로 위치 변경).
JA: office.json はなくてもよい（なければ全 tmux セッションを既定の部屋に描く）。探す順: $MEOWFFICE_CONFIG → ./office.json →
    ~/.config/meowffice/office.json。変わると読み直すので再起動は不要。形式は office.example.json。~/.meowffice には
    出来事の記録と消した項目の台帳がある（$MEOWFFICE_HOME で場所を変更）。
"""
from __future__ import annotations

import json
import os
import re
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("MEOWFFICE_HOME") or (Path.home() / ".meowffice"))

# Themes drawn by the page (web/office.js THEME). A room picks one; the id is used if it matches.
SPECIES = ("cat", "dog", "zoo", "dino", "ocean", "toy")   # office animals (web/sprites.js)
# Weather locations for the shared theme: auto, off, or a city in web/city.js PLACES.
UI_MODES = ("light", "dark", "auto")   # ui_theme "mode": light / dark, or follow the OS
WEATHER = ("auto", "off", "seoul", "tokyo", "paris", "nyc", "london", "rome", "la", "chicago")
THEMES = ("control", "news", "lab", "server", "dev", "game", "mail", "meeting", "lounge")
CITY_THEMES = ("manhattan", "tokyo", "seoul", "paris", "london", "rome", "la", "chicago", "ocean", "christmas", "cairo", "amazon", "savanna", "toytown")   # web/city.js THEMES

DEFAULT_ROOMS = [
    {"id": "control", "theme": "control", "name": {"en": "Control room", "ko": "관리실", "ja": "管理室"}},
    {"id": "lab", "theme": "lab", "name": {"en": "Lab", "ko": "연구실", "ja": "研究室"}},
    {"id": "dev", "theme": "dev", "name": {"en": "Dev room", "ko": "개발실", "ja": "開発室"}},
    {"id": "game", "theme": "game", "name": {"en": "Game room", "ko": "게임방", "ja": "ゲーム部屋"}},
    {"id": "mail", "theme": "mail", "name": {"en": "Mail room", "ko": "우편실", "ja": "郵便室"}},
    {"id": "lounge", "theme": "lounge", "name": {"en": "Lounge", "ko": "라운지", "ja": "ラウンジ"}},
]
LOUNGE_FLOOR_NAME = {"en": "Lounge", "ko": "라운지", "ja": "ラウンジ"}
LOBBY_NAME = {"en": "Lobby", "ko": "로비", "ja": "ロビー"}
ROOMS_PER_FLOOR = 1   # auto-grouping: one room per floor when office.json has no "floors" (each room gets its own floor number)


# ── Floors: rooms grouped into storeys of a building ──
# EN: office.json "floors" = [{id, name, rooms: [room ids]}], top to bottom. Without it (or for rooms it leaves out),
#     work rooms are packed ROOMS_PER_FLOOR to a floor in config order, and the lounge is always its own bottom floor.
#     Left-over rooms sit just above a configured lounge floor. Unknown room ids are skipped, a room listed twice stays on its first floor, and empty floors are dropped.
# KO: office.json "floors" = [{id, name, rooms: [방 id]}], 위층부터. 없으면(또는 빠진 방은) 일하는 방을 설정 순서대로
#     한 층에 ROOMS_PER_FLOOR 개씩 넣고, 라운지는 늘 따로 맨 아래층이 된다. 빠진 방은 설정된 라운지 층 바로 위에 둔다. 없는 방 id 는 건너뛰고, 두 번 적힌 방은
#     처음 층에 남고, 빈 층은 뺀다.
# JA: office.json の "floors" = [{id, name, rooms: [部屋 id]}]、上の階から。なければ（または漏れた部屋は）仕事部屋を
#     設定順に 1 フロア ROOMS_PER_FLOOR 室ずつ詰め、ラウンジは常に単独で一番下の階になる。漏れた部屋は設定済みのラウンジ階のすぐ上に置く。存在しない部屋 id は飛ばし、
#     二度書かれた部屋は最初の階に残り、空の階は除く。
def build_floors(rooms: list, spec=None) -> list[dict]:
    ids = [r["id"] for r in rooms]
    lounges = [r["id"] for r in rooms if r.get("theme") == "lounge"]
    placed, out, base = set(), [], []
    for i, f in enumerate(spec if isinstance(spec, list) else []):
        if not isinstance(f, dict):
            continue
        mine = []
        for rid in f.get("rooms") or []:
            rid = str(rid)
            if rid in ids and rid not in placed:
                placed.add(rid)
                mine.append(rid)
        if mine:
            name = f.get("name")
            lv = f.get("level")
            o = {"id": str(f.get("id") or f"floor{i + 1}"), "name": name if isinstance(name, (str, dict)) else None,
                 "rooms": mine, "auto": False,
                 "level": lv if isinstance(lv, int) and not isinstance(lv, bool) else None}
            if f.get("basement") is True:      # a basement floor: only made by hand, drawn below the lobby (B1, B2 …)
                o["basement"] = True
                base.append(o)
            else:
                out.append(o)
    rest = [i for i in ids if i not in placed and i not in lounges]
    used = {f["id"] for f in out}
    # Left-over rooms go just above a configured floor that holds the lounge (else at the bottom).
    at = next((j for j in range(len(out) - 1, -1, -1) if set(out[j]["rooms"]) & set(lounges)), len(out))
    extra = []
    for k in range(0, len(rest), ROOMS_PER_FLOOR):
        fid = "auto-" + rest[k]
        extra.append({"id": fid if fid not in used else fid + "-2", "name": None,
                      "rooms": rest[k:k + ROOMS_PER_FLOOR], "auto": True})
    out[at:at] = extra
    left = [i for i in lounges if i not in placed]
    if left:
        out.append({"id": "lounge" if "lounge" not in {f["id"] for f in out} else "auto-lounge",
                    "name": dict(LOUNGE_FLOOR_NAME), "rooms": left, "auto": True})
    # Floor number (1 = bottom) = position from the bottom, unless office.json gives the floor an integer "level".
    # 층 번호(1 = 맨 아래)는 아래에서 센 자리, office.json 의 층에 정수 "level" 이 있으면 그 값.
    # 階の番号（1 = 一番下）は下から数えた位置、office.json のフロアに整数の "level" があればその値。
    for j, f in enumerate(out):
        if f.get("level") is None:
            f["level"] = len(out) - j
    for k, f in enumerate(base):               # basements: B1 = -1, B2 = -2 … by position, whatever "level" says
        f["level"] = -(k + 1)
    return out + base


# ── Lobby: the fixed ground floor ──
# EN: Every office has a lobby on 1F with the concierge (an NPC, not an agent). It is not part of office.json's rooms
#     or floors, so nothing can rename, move or delete it and no agent or bot can sit there: it is added to what the
#     page gets, and the floors above it (level 1 and up) are shown one number higher.
# KO: 모든 사무실 1층에는 안내 직원(에이전트가 아닌 NPC)이 있는 로비가 있다. office.json 의 방·층에 들어 있지 않아서
#     이름을 바꾸거나 옮기거나 지울 수 없고 에이전트·봇도 앉을 수 없다. 화면에 보내는 값에만 덧붙이고, 그 위 층(1층 이상)은
#     번호를 하나씩 올려 보여 준다.
# JA: どのオフィスにも 1 階に案内係（エージェントではない NPC）のいるロビーがある。office.json の部屋・フロアには含まれないので、
#     名前の変更・移動・削除はできず、エージェントやボットも座れない。画面に送る値にだけ足し、その上の階（1 階以上）は番号を
#     1 つ上げて表示する。
def with_lobby(rooms: list, floors: list) -> tuple[list, list]:
    rid = "lobby" if all(r["id"] != "lobby" for r in rooms) else "_lobby"
    up = [{**f, "level": f["level"] + 1} if isinstance(f.get("level"), int) and f["level"] >= 1 else dict(f) for f in floors]
    at = next((i for i, f in enumerate(up) if f.get("basement")), len(up))   # above the basements
    up.insert(at, {"id": "_lobby", "name": dict(LOBBY_NAME), "rooms": [rid], "auto": True, "level": 1, "fixed": True})
    return rooms + [{"id": rid, "theme": "lobby", "name": dict(LOBBY_NAME), "fixed": True}], up


def concierge_of(d: dict) -> dict:
    """office.json "concierge": {"agent": "<tmux session>", "name": "..."} — the lobby NPC, optionally backed by a
    resident agent (a click on the concierge then opens that agent's chat)."""
    c = d.get("concierge") if isinstance(d, dict) else None
    c = c if isinstance(c, dict) else {}
    name = c.get("name")
    return {"agent": c["agent"] if isinstance(c.get("agent"), str) else "",
            "name": name if isinstance(name, (str, dict)) else ""}


PIC_EXT = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp"}
PIC_MAX_N, PIC_MAX_BYTES = 6, 20_000_000


def room_pictures(r) -> list[str]:
    """office.json rooms[].pictures: image files hung on that room's wall (absolute paths or ~; at most 6)."""
    p = r.get("pictures") if isinstance(r, dict) else None
    if not isinstance(p, list):
        return []
    return [x for x in p if isinstance(x, str) and Path(x).suffix.lower() in PIC_EXT][:PIC_MAX_N]


GADGET_KINDS = ("viewer3d",)
GADGET_FILES = {"model": {".glb": "model/gltf-binary"},
                "sky": {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}}
GADGET_MAX_BYTES = 400_000_000


def gadgets_of(d) -> list[dict]:
    """office.json "gadgets": things kept in a room that open above an agent's chat (web/chat.js "Gadgets").
    [{id, kind: "viewer3d", name, room, model: "~/x.glb", sky?: "~/sky.jpg", baked?: true,
      orbit?: [azimuth, polar, distance], target?: [x, y, z]}]. Entries that do not look right are skipped."""
    out = []
    for g in (d.get("gadgets") if isinstance(d, dict) else None) or []:
        if not isinstance(g, dict) or not re.match(r"^[a-z0-9_-]{1,32}$", str(g.get("id") or "")) or g.get("kind") not in GADGET_KINDS:
            continue
        if not isinstance(g.get("model"), str) or Path(g["model"]).suffix.lower() not in GADGET_FILES["model"]:
            continue
        if any(x["id"] == g["id"] for x in out):
            continue
        out.append(g)
    return out[:24]


def _gadget_path(g, key: str):
    p = g.get(key)
    if not isinstance(p, str) or key not in GADGET_FILES or Path(p).suffix.lower() not in GADGET_FILES[key]:
        return None
    return Path(p).expanduser()


def gadget_public(g) -> dict:
    """What the page gets: no paths, only the file name and the newest change time (a replaced file is loaded again)."""
    def nums(v, n):
        ok = isinstance(v, list) and len(v) == n and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v)
        return [float(x) for x in v] if ok else None
    v = 0
    for k in GADGET_FILES:
        p = _gadget_path(g, k)
        try:
            v = max(v, int(p.stat().st_mtime)) if p else v
        except OSError:
            pass
    name = g.get("name")
    o = {"id": g["id"], "kind": g["kind"], "name": name if isinstance(name, dict) else str(name or g["id"])[:40],
         "room": str(g.get("room") or ""), "file": Path(g["model"]).name, "sky": _gadget_path(g, "sky") is not None,
         "baked": g.get("baked") is True, "v": v}
    for k, n in (("orbit", 3), ("target", 3)):
        if nums(g.get(k), n):
            o[k] = nums(g.get(k), n)
    sc = gadget_scenes(g)
    if len(sc) > 1:          # several models to choose from in the viewer's bar; scene 0 is the gadget's own "model"
        o["scenes"] = []
        for s in sc:
            nm = s.get("scene") if s is g else s.get("name")
            e = {"name": nm if isinstance(nm, dict) else str(nm or Path(s["model"]).stem)[:40], "file": Path(s["model"]).name,
                 "baked": s.get("baked") is True}
            for k, n in (("orbit", 3), ("target", 3)):
                if nums(s.get(k), n):
                    e[k] = nums(s.get(k), n)
            try:
                e["v"] = int(_gadget_path(s, "model").stat().st_mtime)
            except OSError:
                e["v"] = 0
            o["scenes"].append(e)
    return o


def gadget_scenes(g) -> list[dict]:
    """The gadget itself (its "model") followed by its extra "scenes": [{name, model, baked?, orbit?, target?}] (up to 12)."""
    more = [s for s in (g.get("scenes") if isinstance(g.get("scenes"), list) else [])
            if isinstance(s, dict) and _gadget_path(s, "model") is not None]
    return [g] + more[:11]


def gadget_file(d, gid: str, key: str, scene: int = 0) -> tuple | None:
    """(bytes, content type) of a gadget's model (of one of its scenes) or sky, or None. Only files listed in
    office.json are ever read."""
    for g in gadgets_of(d):
        if g["id"] == gid:
            sc = gadget_scenes(g)
            p = _gadget_path(sc[scene] if key == "model" and 0 <= scene < len(sc) else g, key)
            try:
                if p and p.is_file() and p.stat().st_size <= GADGET_MAX_BYTES:
                    return p.read_bytes(), GADGET_FILES[key][p.suffix.lower()]
            except OSError:
                pass
            return None
    return None


def picture_file(raw_rooms, rid: str, i: int) -> tuple | None:
    """(bytes, content type) of picture i of room rid, or None. Only files listed in office.json are ever read."""
    for r in raw_rooms or []:
        if isinstance(r, dict) and str(r.get("id")) == rid:
            pics = room_pictures(r)
            if 0 <= i < len(pics):
                p = Path(pics[i]).expanduser()
                try:
                    if p.is_file() and p.stat().st_size <= PIC_MAX_BYTES:
                        return p.read_bytes(), PIC_EXT[p.suffix.lower()]
                except OSError:
                    pass
            return None
    return None


def normalize_rooms(raw) -> list[dict]:
    """office.json "rooms" (or the defaults) as the page sees them: valid ids and themes, plus a lounge if none."""
    out = []
    for r in raw or DEFAULT_ROOMS:
        if not isinstance(r, dict) or not r.get("id"):
            continue
        rid = str(r["id"])
        theme = r.get("theme") or (rid if rid in THEMES else "dev")
        name = r.get("name") or rid
        out.append({"id": rid, "theme": theme if theme in THEMES else "dev",
                    "name": name if isinstance(name, (dict, str)) else rid})
        pics = room_pictures(r)
        if pics:
            out[-1]["pictures"] = len(pics)   # the page gets only the count; files are served by /api/pic
            v = 0                             # newest change time: the page reloads the pictures when a file is replaced
            for x in pics:
                try:
                    v = max(v, int(Path(x).expanduser().stat().st_mtime))
                except OSError:
                    pass
            out[-1]["picv"] = v
    if not any(r["theme"] == "lounge" for r in out):
        out.append(dict(DEFAULT_ROOMS[-1]))
    return out


# Bot category → room theme, used when a bot doesn't name its room.
BOT_ROOM = {"game": "game", "mail": "mail", "news": "news", "web": "lab", "data": "dev",
            "system": "control", "other": "lab"}


def _find() -> Path | None:
    env = os.environ.get("MEOWFFICE_CONFIG")
    if env:   # an explicit path is the only candidate: never fall back to (and edit) some other office.json
        p = Path(env).expanduser()
        return p if p.is_file() else None
    for p in (HERE / "office.json", Path.home() / ".config" / "meowffice" / "office.json"):
        if p.is_file():
            return p
    return None


AGENT_KINDS = ("claude", "agy", "codex", "opencode")

# ── Office manager: a plain tmux session that is always there ──
# EN: A fresh install has no agents yet, so the server opens one empty tmux session (a shell in your home folder) and
#     seats it in the top room. Open it on the page and start claude, agy, codex or opencode in it yourself. It is
#     made once when the server starts; closed, it sleeps in the lounge and a click opens a new empty shell.
#     office.json "manager": false turns this off, "manager": "<session name>" uses another name (an existing
#     session of that name is used as it is). agents.<name> can still set its name, room and look.
# KO: 막 설치한 사무실에는 에이전트가 없으므로 서버가 빈 tmux 세션(홈 폴더의 셸) 하나를 열어 맨 위 방에 앉힌다. 화면에서
#     열어 claude·agy·codex·opencode 를 직접 실행하면 된다. 서버가 시작할 때 한 번 만들고, 닫으면 라운지에서 자다가
#     누르면 빈 셸을 다시 연다. office.json "manager": false 로 끄고, "manager": "<세션 이름>" 으로 이름을 바꾼다
#     (그 이름의 세션이 이미 있으면 그대로 쓴다). 이름·방·외모는 agents.<이름> 으로 정할 수 있다.
# JA: 入れたばかりのオフィスにはエージェントがいないので、サーバーが空の tmux セッション（ホームフォルダのシェル）を 1 つ開き、
#     一番上の部屋に座らせる。画面で開いて claude・agy・codex・opencode を自分で起動すればよい。サーバーの起動時に 1 度作り、
#     閉じるとラウンジで眠り、押すと空のシェルを開き直す。office.json の "manager": false で無効、"manager": "<セッション名>"
#     で名前を変える（その名前のセッションが既にあればそのまま使う）。名前・部屋・見た目は agents.<名前> で決められる。
MANAGER = "office-manager"


def manager_of(d: dict) -> str:
    """The office manager's tmux session name, or "" when office.json turns it off."""
    m = d.get("manager", True) if isinstance(d, dict) else True
    if m is False:
        return ""
    return m if isinstance(m, str) and re.match(r"^[A-Za-z0-9_][A-Za-z0-9_-]{0,39}$", m) else MANAGER


def wake_of(meta: dict) -> dict | None:
    """How to wake a sleeping agent, from agents.<session>.wake in office.json. A string is a command typed into a new
    tmux session; an object adds "cwd" and "tmux": false (run the command by itself, e.g. your own launcher script
    that creates the session). Only this file can set it: the page and the MCP tools cannot, so a click in the
    browser can only run commands you wrote here."""
    w = meta.get("wake")
    if isinstance(w, str):
        w = {"cmd": w}
    if not isinstance(w, dict) or not isinstance(w.get("cmd"), str) or not w["cmd"].strip():
        # The office manager wakes as an empty shell (nothing is typed into it).
        return {"cmd": "", "cwd": "", "tmux": True} if meta.get("manager") is True else None
    return {"cmd": w["cmd"].strip()[:2000], "cwd": str(w.get("cwd") or ""), "tmux": w.get("tmux") is not False}


def sleep_of(meta: dict) -> dict | None:
    """How to put a running agent to sleep (the page: move it to the lounge, or "Put to sleep"). agents.<session>.sleep
    is a command run by itself (your own script that saves what it needs and closes the session). Without it, an agent
    that has a wake command is put to sleep by closing its tmux session. No wake and no sleep: it cannot be put to
    sleep from the page. Like wake, only this file can set it."""
    s = meta.get("sleep")
    if isinstance(s, str):
        s = {"cmd": s}
    if isinstance(s, dict) and isinstance(s.get("cmd"), str) and s["cmd"].strip():
        return {"cmd": s["cmd"].strip()[:2000], "cwd": str(s.get("cwd") or "")}
    return {"cmd": "", "cwd": ""} if wake_of(meta) else None


def can_sleep(meta: dict) -> bool:
    return bool(sleep_of(meta)) and meta.get("keep_awake") is not True


def behaviour_of(meta: dict) -> dict:
    """How an agent is looked after, from agents.<session> in office.json:
    auto_sleep (minutes of doing nothing before it is put to sleep, 0 = never), keep_awake (never put to sleep, by
    the timer or from the page) and wake_on_start (woken when the server starts)."""
    n = meta.get("auto_sleep")
    n = n if isinstance(n, int) and not isinstance(n, bool) and 0 < n <= AUTO_SLEEP_MAX else 0
    return {"auto_sleep": n, "keep_awake": meta.get("keep_awake") is True, "wake_on_start": meta.get("wake_on_start") is True}


AUTO_SLEEP_MAX = 7 * 24 * 60   # minutes


def new_path() -> Path:
    """Where a first office.json is created: next to server.py in a git checkout, else ~/.config/meowffice/
    (a packaged install, e.g. Homebrew, is replaced on upgrade — settings must live outside it)."""
    env = os.environ.get("MEOWFFICE_CONFIG")
    if env:
        return Path(env).expanduser()
    if (HERE / ".git").exists() and os.access(HERE, os.W_OK):
        return HERE / "office.json"
    return Path.home() / ".config" / "meowffice" / "office.json"


class Config:
    """Re-reads office.json when it changes, so edits apply without a restart."""

    def __init__(self, path: str | None = None):
        self.path = Path(path).expanduser() if path else _find()
        self._mtime = -1.0
        self.data: dict = {}
        self.error = ""
        self.reload()

    def reload(self):
        if not self.path:   # started without an office.json: pick one up when the user makes it later
            self.path = _find()
            if not self.path:
                return
        try:
            mt = self.path.stat().st_mtime
        except OSError:
            self.data, self.error = {}, f"cannot read {self.path}"
            return
        if mt == self._mtime:
            return
        self._mtime = mt
        try:
            d = json.loads(self.path.read_text(encoding="utf-8"))
            self.data, self.error = (d if isinstance(d, dict) else {}), ""
        except (OSError, ValueError) as e:
            self.error = f"{self.path}: {e}"
            print("config:", self.error, flush=True)

    @property
    def custom_rooms(self) -> bool:
        return bool(self.data.get("rooms"))

    def rooms(self) -> list[dict]:
        return normalize_rooms(self.data.get("rooms"))

    def picture(self, rid: str, i: int) -> tuple | None:
        return picture_file(self.data.get("rooms"), rid, i)

    def agents(self) -> dict:
        a = self.data.get("agents") or {}
        out = {str(k): (v if isinstance(v, dict) else {}) for k, v in a.items()} if isinstance(a, dict) else {}
        out = {k: {x: y for x, y in v.items() if x != "manager"} for k, v in out.items()}   # only "manager" above sets it
        m = self.manager()
        if m and m not in self.ignore():
            out[m] = {"outfit": "boss", **out.get(m, {}), "manager": True}
        return out

    def manager(self) -> str:
        return manager_of(self.data)

    def gadgets(self) -> list[dict]:
        return [gadget_public(g) for g in gadgets_of(self.data)]

    def bots(self) -> list[dict]:
        return [b for b in self.data.get("bots") or [] if isinstance(b, dict) and b.get("id")]

    def floors(self, rooms: list) -> list[dict]:
        """Floors for the rooms being shown (see build_floors)."""
        return build_floors(rooms, self.data.get("floors"))

    def concierge(self) -> dict:
        return concierge_of(self.data)

    def ignore(self) -> set:
        return set(self.data.get("ignore") or [])

    def default_room(self) -> str:
        return str(self.data.get("default_room") or "dev")

    def board(self) -> dict | None:
        b = self.data.get("board")
        return b if isinstance(b, dict) and b.get("items") else None

    def species(self) -> str:
        """Default office animals for every device: cat (Meowffice), dog (Bowffice), zoo (Zooffice), dino (Dinoffice), ocean (Aquaffice) or toy (Toyffice)."""
        v = self.data.get("species")
        v = "ocean" if v == "aqua" else v   # Aquaffice's name; the id stays "ocean"
        return v if v in SPECIES else "cat"

    def ui_theme(self) -> dict | None:
        """The shared theme saved by "Apply this theme to all devices" (office_edit.ui_theme_value), or None."""
        return ui_theme_of(self.data)

    def sleepers(self) -> bool:
        """Draw configured agents without a live session asleep in the lounge (default on)."""
        return self.data.get("show_sleeping", True) is not False

    def resolve(self, path: str) -> Path:
        """Relative paths in office.json are relative to the config file's folder."""
        p = Path(str(path)).expanduser()
        if not p.is_absolute():
            p = (self.path.parent if self.path else HERE) / p
        return p


def ui_theme_of(d: dict) -> dict | None:
    """office.json "ui_theme" if it looks right: {species, city?, weather?, mode?, at}. Anything else → None."""
    t = d.get("ui_theme") if isinstance(d, dict) else None
    if not isinstance(t, dict) or t.get("species") not in SPECIES or not isinstance(t.get("at"), int):
        return None
    out = {"species": t["species"], "at": t["at"]}
    if isinstance(t.get("city"), str) and re.match(r"^[a-z0-9_-]{1,32}$", t["city"]):
        out["city"] = t["city"]
    if t.get("weather") in WEATHER:
        out["weather"] = t["weather"]
    if t.get("mode") in UI_MODES:
        out["mode"] = t["mode"]
    return out


def read_json(path, default=None):
    try:
        return json.loads(Path(path).expanduser().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def dig(obj, key: str):
    """'a.b.0.c' path lookup into nested dicts/lists."""
    for part in str(key).split("."):
        if isinstance(obj, list) and part.lstrip("-").isdigit():
            try:
                obj = obj[int(part)]
            except IndexError:
                return None
        elif isinstance(obj, dict):
            obj = obj.get(part)
        else:
            return None
    return obj


class Ledger:
    """Keys the user dismissed (✕ on a decision or a failure). Kept 7 days."""

    KEEP = 7 * 86400

    def __init__(self, path: Path):
        self.path = path
        self.lock = threading.Lock()
        self.keys: dict = read_json(path, {}) or {}
        if not isinstance(self.keys, dict):
            self.keys = {}

    def __contains__(self, key) -> bool:
        return key in self.keys

    def add(self, key: str):
        with self.lock:
            now = time.time()
            self.keys = {k: t for k, t in self.keys.items() if now - t < self.KEEP}
            self.keys[str(key)[:200]] = now
            try:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                tmp = self.path.with_suffix(".tmp")
                tmp.write_text(json.dumps(self.keys), encoding="utf-8")
                tmp.replace(self.path)
            except OSError as e:
                print("ledger:", repr(e), flush=True)
