"""Travellers (출장자): agents awake on your other Meowffice machines sit in this office's travellers' room.

Two choices, in Settings → Travellers (office.json "trip": {"see": bool, "share": bool}):
  see   — show the agents of the offices listed in office.json "annexes" here, in the travellers' room (default on)
  share — let those other offices show (and chat with) this office's agents (default off)
A request from another office is marked by its User-Agent (from_peer); with "share" off it gets 403. That is a
choice, not a lock: the address is reachable only inside your own tailnet anyway.

office.json  "annexes": [{"id": "win", "name": "Windows", "url": "https://<machine>.<tailnet>.ts.net", "chat": true}]
  /annex/<id>/            this server's OWN page files (the chat window of a traveller) — never the other machine's code
  /annex/<id>/api/office  the other machine's /api/office, fetched by this server (data only)
  With "chat": true the chat is relayed too: GET chat / screen / panestate / agent / img and POST input / scroll /
  resize — the same requests this office's own chat makes, nothing else (no upload, no office edit, no sleep / wake /
  purge, no meeting). Every relayed input is noted in ~/.meowffice/annex.log (when, where, how many characters — never the text).

Safety rules
  - Only addresses written in office.json are ever fetched; nothing from a request chooses the address.
  - https only, the host must end with .ts.net (your own tailnet), no user:password, no port, no redirects.
  - 4 s timeout, size caps, 2 s cache. The answer must be a JSON object with a list of agents.
  - Shared-theme fields are removed, so the other office cannot change this device's theme.
"""
from __future__ import annotations

import json
import re
import threading
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse, urlencode

ID_RE = re.compile(r"^[a-z0-9_-]{1,24}$")
MAX_JSON = 2 * 1024 * 1024
MAX_PIC = 8 * 1024 * 1024
TIMEOUT = 4.0
CACHE_S = 2.0
DROP = ("uiTheme", "species", "ver", "diag", "press", "quotes", "configError", "annexes")

_lock = threading.Lock()
_cache: dict = {}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


_opener = urllib.request.build_opener(_NoRedirect)


def clean(raw) -> list[dict]:
    """office.json "annexes" → the entries that pass the address rules."""
    out = []
    for e in raw if isinstance(raw, list) else []:
        if not isinstance(e, dict):
            continue
        i, url = str(e.get("id") or ""), str(e.get("url") or "").rstrip("/")
        u = urlparse(url)
        try:
            port = u.port
        except ValueError:
            continue
        if not ID_RE.match(i) or u.scheme != "https" or not (u.hostname or "").endswith(".ts.net") or u.username or u.password \
                or port or u.path or u.query or u.fragment or any(x["id"] == i for x in out):
            continue
        out.append({"id": i, "name": e.get("name") if isinstance(e.get("name"), (str, dict)) else i, "url": f"https://{u.hostname}",
                    "chat": e.get("chat") is True})
    return out[:4]


UA = "meowffice-annex"
PEER_GET = ("/api/office", "/api/chat", "/api/screen", "/api/panestate", "/api/agent", "/api/img", "/api/sys", "/api/pic")
PEER_POST = ("/api/input", "/api/scroll", "/api/resize")


def from_peer(headers) -> bool:
    """A request made by another Meowffice (this module's fetches), not by a browser."""
    return str(headers.get("User-Agent") or "").startswith(UA)


def trip_cfg(data: dict) -> dict:
    t = data.get("trip") if isinstance(data.get("trip"), dict) else {}
    return {"see": t.get("see") is not False, "share": t.get("share") is True,
            "room": str(t.get("room") or data.get("trip_room") or "trip")}


def peer_refusal(data: dict, method: str, path: str):
    """None when another office may make this request, else (code, answer)."""
    if not trip_cfg(data)["share"]:
        return 403, {"error": "this office does not show its agents to other offices", "code": "noshare"}
    if path not in (PEER_GET if method == "GET" else PEER_POST):
        return 403, {"error": "not for other offices", "code": "peer"}
    return None


def _get(url: str, cap: int) -> tuple[bytes, str]:
    req = urllib.request.Request(url, headers={"Accept": "*/*", "User-Agent": UA})
    with _opener.open(req, timeout=TIMEOUT) as r:
        if r.status != 200:
            raise OSError(f"status {r.status}")
        body = r.read(cap + 1)
        if len(body) > cap:
            raise OSError("too big")
        return body, (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()


def office(a: dict) -> tuple[int, dict]:
    now = time.time()
    with _lock:
        c = _cache.get(a["id"])
        if c and now - c[0] < CACHE_S:
            return c[1], c[2]
    try:
        body, _ = _get(a["url"] + "/api/office", MAX_JSON)
        d = json.loads(body)
        if not isinstance(d, dict) or not isinstance(d.get("agents"), list) or not isinstance(d.get("rooms"), list):
            raise ValueError("not an office")
        for k in DROP:
            d.pop(k, None)
        d["annex"] = a["id"]
        res = (200, d)
    except (OSError, ValueError, urllib.error.URLError) as e:
        res = (502, {"error": "annex unreachable", "why": type(e).__name__})
    with _lock:
        _cache[a["id"]] = (time.time(), *res)
    return res


def pic(a: dict, room: str, i: str, v: str) -> tuple[bytes, str] | None:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", room) or not re.fullmatch(r"\d{1,2}", i) or not re.fullmatch(r"\d{0,12}", v):
        return None
    try:
        body, ctype = _get(a["url"] + "/api/pic?" + urlencode({"room": room, "i": i, "v": v or "0"}), MAX_PIC)
    except (OSError, urllib.error.URLError):
        return None
    return (body, ctype) if ctype in ("image/png", "image/jpeg", "image/gif", "image/webp") else None


# ── Stage 2: chat relay (only for an annex with "chat": true) ──
GET_JSON = ("/api/chat", "/api/screen", "/api/panestate", "/api/agent")
VIEW_JSON = ("/api/sys",)   # read-only numbers for the control-room gauges: relayed even for a view-only annex
POST_JSON = ("/api/input", "/api/scroll", "/api/resize")
MAX_RELAY = 6 * 1024 * 1024
MAX_POST = 200 * 1024
LOG = None


def _query(q: dict) -> str:
    """Only plain short parameters go through."""
    out = {}
    for k, v in q.items():
        if re.fullmatch(r"[A-Za-z]{1,16}", k) and v and len(v[0]) <= 4096:
            out[k] = v[0]
    return urlencode(out)


def get_json(a: dict, path: str, q: dict) -> tuple[int, dict]:
    if path not in VIEW_JSON and (not a.get("chat") or path not in GET_JSON):
        return 403, {"error": "the annex is view-only", "code": "annex"}
    try:
        body, _ = _get(a["url"] + path + "?" + _query(q), MAX_RELAY)
        d = json.loads(body)
        return (200, d) if isinstance(d, dict) else (502, {"error": "annex answered oddly"})
    except urllib.error.HTTPError as e:
        return (e.code if e.code in (400, 404) else 502), {"error": "annex refused", "status": e.code}
    except (OSError, ValueError, urllib.error.URLError) as e:
        return 502, {"error": "annex unreachable", "why": type(e).__name__}


def img(a: dict, q: dict) -> tuple[bytes, str] | None:
    if not a.get("chat"):
        return None
    try:
        body, ctype = _get(a["url"] + "/api/img?" + _query(q), MAX_PIC)
    except (OSError, urllib.error.URLError):
        return None
    return (body, ctype) if ctype in ("image/png", "image/jpeg", "image/gif", "image/webp") else None


def post_json(a: dict, path: str, d: dict, log_dir) -> tuple[int, dict]:
    if not a.get("chat") or path not in POST_JSON:
        return 403, {"error": "the annex is view-only", "code": "annex"}
    raw = json.dumps(d).encode()
    if len(raw) > MAX_POST:
        return 413, {"error": "too big"}
    if path == "/api/input":
        try:
            with open(str(log_dir) + "/annex.log", "a") as f:
                f.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')}\t{a['id']}\t{str(d.get('tmux'))[:64]}\t{len(str(d.get('data') or ''))} chars\n")
        except OSError:
            pass
    req = urllib.request.Request(a["url"] + path, data=raw, method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": UA})
    try:
        with _opener.open(req, timeout=TIMEOUT + 4) as r:
            out = json.loads(r.read(MAX_JSON + 1) or b"{}")
            return 200, out if isinstance(out, dict) else {"ok": True}
    except urllib.error.HTTPError as e:
        return (e.code if e.code in (400, 404, 500) else 502), {"error": "annex refused", "status": e.code}
    except (OSError, ValueError, urllib.error.URLError) as e:
        return 502, {"error": "annex unreachable", "why": type(e).__name__}


# ── Travellers' room (출장자 사무실): the other offices' awake agents sit at desks in this office ──
# EN: The awake agents of each chat annex are listed with this office's own, in the room office.json names as
#     "trip_room" (default "trip"). Their id is "<annex>~<session>" so it never meets a session of this machine; "ax"
#     says where the chat lives ({id, label, tmux}). Fetched in a background thread every few seconds, so /api/office
#     never waits on another machine; an annex that does not answer simply has no one at the desks.
# KO: 대화가 켜진 별관의 깨어 있는 에이전트를 출장자 사무실(office.json "trip_room", 기본 "trip")에 앉힌다.
#     id 는 "<별관>~<세션>"(이 컴퓨터 세션과 안 겹침), "ax" 에 대화가 있는 곳. 다른 기계를 기다리지 않게 뒤에서 몇 초마다 받는다.
TRIP_S = 4.0
TRIP_KEEP = ("name", "names", "role", "kind", "state", "why", "tool", "since", "last", "bg", "asks", "lastUser", "said",
             "model", "look", "animal")
_trip = {"t": 0.0, "busy": False, "agents": []}


def _trip_fetch(annexes: list, room: str):
    out = []
    try:
        for a in annexes:
            if not a.get("chat"):
                continue
            code, d = office(a)
            if code != 200:
                continue
            label = a["name"] if isinstance(a["name"], (str, dict)) else a["id"]
            for g in d.get("agents") or []:
                sid = str(g.get("id") or "") if isinstance(g, dict) else ""
                if not sid or g.get("state") == "sleep" or g.get("npc") or g.get("ax") or g.get("guest") or "~" in sid:
                    continue
                e = {k: g[k] for k in TRIP_KEEP if k in g}
                e.update({"id": f"{a['id']}~{sid}", "room": room, "guest": False, "canSleep": False, "manager": False,
                          "ax": {"id": a["id"], "label": label, "tmux": sid}})
                n = g.get("name") if isinstance(g.get("name"), str) and g.get("name") else sid
                lb = label if isinstance(label, dict) else {"en": label}
                e["name"] = {k: f"{n} · {lb.get(k) or lb.get('en') or a['id']}" for k in ("en", "ko", "ja")}   # which machine
                e.pop("names", None)
                out.append(e)
    finally:
        with _lock:
            _trip.update(t=time.time(), busy=False, agents=out)


def trip_agents(annexes: list, room: str) -> list:
    with _lock:
        stale = time.time() - _trip["t"] > TRIP_S and not _trip["busy"]
        if stale:
            _trip["busy"] = True
        cur = list(_trip["agents"])
    if stale:
        threading.Thread(target=_trip_fetch, args=(annexes, room), daemon=True).start()
    return cur
