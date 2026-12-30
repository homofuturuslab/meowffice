"""Meoworld: the globe and cities, served by the same server as the office.

The tree: /  = the door (opens the mode this device used last) · /meowffice/… = the office · /meoworld/… = the world.
Every other address (/api/…, /annex/…) goes to the office as before, so tools and bookmarks from 0.4 keep working.

handler(H) wraps the office's request handler (server.H). Host, Origin and token checks are the office's own.
"""
from __future__ import annotations

import json
import mimetypes
import os
import re
import sqlite3
import sys
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path

from config import DATA

WEB = (Path(__file__).resolve().parent / "meoworld").resolve()
SPRITES = Path(__file__).resolve().parent / "web" / "sprites.js"
WORLD = DATA / "meoworld.json"   # {"mode": "scatter"} or {"mode": "gather", "city": id, "since": ms}, the same for every device
CSP = ("default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; "
       "connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
DOOR = (b'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        b'<title>Meowffice</title><style>html{background:#14121c}</style><script src="meoworld/door.js"></script></head>'
        b'<body><noscript><a href="meowffice/">Meowffice</a> &middot; <a href="meoworld/">Meoworld</a></noscript></body></html>')
TYPES = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8",
         ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8",
         ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2"}   # fixed: Windows' registry can say otherwise

_wx = {"t": 0.0, "d": {}, "lock": threading.Lock()}


def weather() -> dict:
    """Current weather of the cities (Open-Meteo, no key; only the cities' coordinates are sent). Kept 15 minutes."""
    with _wx["lock"]:
        if time.time() - _wx["t"] < 900:
            return _wx["d"]
        _wx["t"] = time.time() - 840       # if this fails: keep the last answer, try again in a minute
        try:
            cs = re.findall(r"\{\s*id:'(\w+)',[^\n]*?lat:(-?[\d.]+),\s*lon:(-?[\d.]+)", (WEB / "data.js").read_text(encoding="utf-8"))
            url = ("https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s&current=weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m"
                   % (",".join(c[1] for c in cs), ",".join(c[2] for c in cs)))
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "meowffice"}), timeout=8) as r:
                arr = json.loads(r.read())
            arr = arr if isinstance(arr, list) else [arr]
            d = {}
            for c, a in zip(cs, arr):
                cur = a.get("current") or {}
                d[c[0]] = {"code": cur.get("weather_code"), "cloud": cur.get("cloud_cover"), "rain": cur.get("precipitation"),
                           "snow": cur.get("snowfall"), "wind": cur.get("wind_speed_10m")}
            _wx.update(t=time.time(), d=d)
        except Exception:
            pass
        return _wx["d"]


def world_read() -> dict:
    try:
        d = json.loads(WORLD.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) and d.get("mode") in ("gather", "scatter") else {"mode": "scatter"}
    except (OSError, ValueError):
        return {"mode": "scatter"}


def world_write(d) -> dict | None:
    now = int(time.time() * 1000)
    if isinstance(d, dict) and d.get("mode") == "scatter":
        w = {"mode": "scatter", "since": now}
    elif isinstance(d, dict) and d.get("mode") == "gather" and re.fullmatch(r"[a-z]{1,16}", str(d.get("city"))):
        w = {"mode": "gather", "city": d["city"], "since": now}
    else:
        return None
    WORLD.parent.mkdir(parents=True, exist_ok=True)
    tmp = WORLD.with_suffix(".tmp")
    tmp.write_text(json.dumps(w), encoding="utf-8")
    os.replace(tmp, WORLD)
    return w


# ── session names ── the messenger shows each agent under the name its own program gives the session (Claude Code: session
# name, Codex: thread name, agy: conversation title) and renames it with that program's own /rename.
_names = {"at": 0.0, "v": {}}
_renamed = {}   # tmux → (new name, the name read just before): shown until the program's own record catches up


def session_names(app, fresh: bool = False) -> dict:
    """tmux name → {"name": session name or "", "live": the program is up}. Read-only; kept 4 s."""
    if not fresh and time.time() - _names["at"] < 4:
        return _names["v"]
    out, home = {}, Path.home()
    agents = (getattr(getattr(app, "col", None), "snapshot", None) or {}).get("agents") or []
    if app.demo or not agents:
        return out
    import transcripts as tr
    try:
        cs = tr.claude_sessions()
    except Exception:
        cs = {}
    threads, titles = {}, {}
    try:
        for ln in (home / ".codex" / "session_index.jsonl").read_text(encoding="utf-8").splitlines():
            try:
                j = json.loads(ln)
                threads[j["id"]] = j.get("thread_name") or ""
            except (ValueError, KeyError, TypeError):
                pass
    except OSError:
        pass
    db_file = home / ".gemini" / "antigravity-cli" / "conversation_summaries.db"
    if db_file.is_file():
        try:
            db = sqlite3.connect(db_file.as_uri() + "?mode=ro", uri=True, timeout=1)
            try:
                titles = dict(db.execute("select conversation_id, title from conversation_summaries"))
            finally:
                db.close()
        except sqlite3.Error:
            pass
    for a in agents:
        t, kind, name = a.get("id"), a.get("kind"), ""
        live = kind in ("claude", "codex", "agy") and a.get("state") not in ("sleep", "away") and not a.get("ax")
        try:
            if live and kind == "claude":
                name = (cs.get(t) or {}).get("name") or ""
            elif live and kind == "codex":
                r = tr.codex_rollout(t)
                name = threads.get(r.stem[-36:], "") if r else ""
            elif live and kind == "agy":
                name = titles.get(tr.agy_conversation(t)) or ""
        except Exception:
            name = ""
        if t in _renamed:
            if live and name == _renamed[t][1]:
                name = _renamed[t][0]
            else:
                del _renamed[t]
        out[t] = {"name": name, "live": bool(live), "kind": kind, "state": a.get("state")}
    _names.update(at=time.time(), v=out)
    return out


def rename(app, t: str, new: str) -> tuple[int, dict]:
    """Type "/rename <new>" into the program in tmux `t`. Refused unless it is up and idle."""
    import tmux_io
    new = re.sub(r"\s+", " ", new or "").strip()
    if not new or len(new) > 60 or new.startswith("/") or any(ord(c) < 32 for c in new):
        return 400, {"error": "name"}
    h = session_names(app, True).get(t)
    if not h:
        return 404, {"error": "no such agent"}
    if not h["live"]:
        return 409, {"error": "off"}
    if h["state"] != "idle":
        return 409, {"error": "busy"}      # mid-work or a question open: the keys would land in the wrong place
    _renamed.pop(t, None)
    old = session_names(app, True).get(t, {}).get("name", "")
    if not tmux_io.send(t, "/rename " + new):
        return 500, {"error": "send"}
    time.sleep(0.5)
    tmux_io.send(t, "\r")
    for _ in range(12):                    # the program writes its record a moment later
        time.sleep(0.5)
        if session_names(app, True).get(t, {}).get("name") == new:
            return 200, {"ok": True, "name": new}
    _renamed[t] = (new, old)
    _names["at"] = 0
    return 200, {"ok": True, "name": new, "unconfirmed": True}


def handler(H):
    """The office's handler H with the door and Meoworld in front of it."""

    class World(H):
        def _page(self, code, body, ctype):
            self.send(code, body=body, ctype=ctype, headers=(
                ("Content-Security-Policy", CSP), ("Cross-Origin-Resource-Policy", "same-origin"),
                ("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)")))

        def _moved(self, to):
            self.send(301, body=b"", headers=(("Location", to),))

        def _tree(self) -> bool:
            """True: answered here. False: a Meoworld request (self.path is then inside Meoworld), checks passed."""
            p, _, q = self.path.partition("?")
            q = "?" + q if q else ""
            if p in ("/meoworld", "/meowffice"):
                self._moved(p + "/" + q)
                return True
            if p.startswith("/meoworld/"):
                if not self.host_ok():
                    self.send(421, {"error": "unexpected Host header"})
                    return True
                self.path = p[len("/meoworld"):] + q
                return False
            if p == "/" and self.command in ("GET", "HEAD") and "token" not in urllib.parse.parse_qs(q[1:]):
                if self.host_ok():
                    self._page(200, DOOR, "text/html; charset=utf-8")
                else:
                    self.send(421, {"error": "unexpected Host header"})
                return True
            if p.startswith("/meowffice/"):
                self.path = p[len("/meowffice"):] + q
            (H.do_POST if self.command == "POST" else H.do_GET)(self)
            return True

        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            if self._tree():
                return
            u = urllib.parse.urlsplit(self.path)
            path, q = urllib.parse.unquote(u.path), urllib.parse.parse_qs(u.query)
            arg = lambda k, d="": (q.get(k) or [d])[0]  # noqa: E731
            if path.startswith("/api/"):
                if not self.token_ok(q):
                    return self.send(401, {"error": "token required", "token": True})
                if path == "/api/mw/world":
                    return self.send(200, world_read())
                if path == "/api/mw/weather":
                    return self.send(200, weather())
                if path == "/api/mw/names":
                    import annex
                    return self.send(403, {"error": "this office only"}) if annex.from_peer(self.headers) else self.send(200, session_names(self.app))
                if path == "/api/clientlog":     # errors reported by the page (errlog.js), into the server log
                    print(time.strftime("%m-%d %H:%M:%S"), "page:", re.sub(r"[\x00-\x1f\x7f]+", " ", arg("m")[:600]), file=sys.stderr, flush=True)
                    return self.send(204, body=b"")
                to = {"/api/mw/office": ("/api/office", {}), "/api/mw/screen": ("/api/screen", {"tmux": arg("tmux")[:200]}),
                      "/api/mw/img": ("/api/img", {"p": arg("p")[:2000]}),
                      "/api/mw/chat": ("/api/chat", {"tmux": arg("tmux")[:200], "limit": min(int(arg("limit")) if re.fullmatch(r"[0-9]{1,6}", arg("limit")) else 80, 2000)})}.get(path)
                if not to:
                    return self.send(404, {"error": "not found"})
                self.path = to[0] + ("?" + urllib.parse.urlencode(to[1]) if to[1] else "")   # the office answers, with its own checks
                return H.do_GET(self)
            f = SPRITES if path == "/core/sprites.js" else (WEB / (path.lstrip("/") or "index.html")).resolve()
            if f != SPRITES and WEB not in f.parents or not f.is_file():
                return self.send(404, {"error": "not found"})
            self._page(200, f.read_bytes(), TYPES.get(f.suffix) or mimetypes.guess_type(f.name)[0] or "application/octet-stream")

        def do_POST(self):
            if self._tree():
                return
            path = urllib.parse.urlsplit(self.path).path
            if path == "/api/mw/input":
                self.path = "/api/input"             # the office reads and checks it
                return H.do_POST(self)
            if path not in ("/api/mw/world", "/api/mw/rename"):
                return self.send(404, {"error": "not found"})
            import annex
            if not self.origin_ok() or annex.from_peer(self.headers):
                return self.send(403, {"error": "cross-origin request refused"}, headers=(("Connection", "close"),))
            if not self.token_ok({}):
                return self.send(401, {"error": "token required", "token": True}, headers=(("Connection", "close"),))
            d = self.body(2000)
            if path == "/api/mw/world":
                w = world_write(d)
                return self.send(200, w) if w else self.send(400, {"error": "mode"})
            if self.app.demo or not isinstance(d, dict) or not isinstance(d.get("tmux"), str) or not isinstance(d.get("name"), str):
                return self.send(400, {"error": "tmux and name"})
            return self.send(*rename(self.app, d["tmux"], d["name"]))

    return World
