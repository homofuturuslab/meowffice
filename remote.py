"""Phone access: is Tailscale here, and does Tailscale Serve already forward to this office? (GET /api/remote)

EN: Read only. We run `tailscale status --json` and `tailscale serve status --json` (3 s timeout each, cached
    10 s) and never run `tailscale serve` or change anything — the user types that command themselves. The
    settings sheet shows the command, or the https URL plus a QR code when Serve already proxies to our port.
KO: 읽기만 한다. `tailscale status --json` 과 `tailscale serve status --json` 을 부르고(각 3초 제한, 10초 캐시),
    `tailscale serve` 를 직접 돌리거나 무엇을 바꾸지는 않는다 — 그 명령은 사용자가 친다. 설정 창은 그 명령을 보여 주거나,
    Serve 가 이미 우리 포트로 넘기고 있으면 https 주소와 QR 코드를 보여 준다.
JA: 読むだけ。`tailscale status --json` と `tailscale serve status --json` を呼び（各 3 秒で打ち切り、10 秒キャッシュ）、
    `tailscale serve` を実行したり何かを変えたりはしない — そのコマンドは利用者が打つ。設定シートはコマンドを、
    Serve がすでにこのポートへ転送していれば https の URL と QR コードを表示する。
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import threading
import time

CACHE_S = 10.0
TIMEOUT_S = 3.0
CANDIDATES = ("/Applications/Tailscale.app/Contents/MacOS/Tailscale", "/usr/local/bin/tailscale", "/opt/homebrew/bin/tailscale",
              # Windows: the installer does not always put tailscale.exe on PATH for already-running programs
              *(os.path.join(os.environ[k], "Tailscale", "tailscale.exe") for k in ("ProgramFiles", "ProgramFiles(x86)")
                if os.environ.get(k)))
LOOPBACK = ("127.0.0.1", "localhost", "[::1]", "::1")

_lock = threading.Lock()
_cache: dict = {}


def find_cli() -> str | None:
    p = shutil.which("tailscale")
    if p:
        return p
    for c in CANDIDATES:
        if os.path.isfile(c) and os.access(c, os.X_OK):
            return c
    return None


def _run_json(cli: str, *args) -> dict | None:
    try:
        # The macOS app's binary starts its GUI instead of the CLI when TERM is unset (as under launchd), and then
        # prints nothing useful; any TERM makes it behave as the command line tool.
        r = subprocess.run([cli, *args], capture_output=True, text=True, encoding="utf-8", errors="replace",
                           timeout=TIMEOUT_S, env={**os.environ, "TERM": os.environ.get("TERM") or "dumb"},
                           **({"creationflags": 0x08000000} if os.name == "nt" else {}))   # no console window
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0:
        return None
    try:
        d = json.loads(r.stdout or "{}")
    except ValueError:
        return None
    return d if isinstance(d, dict) else None


def _proxies_to(target: str, port: int) -> bool:
    """'8765', 'localhost:8765', 'http://127.0.0.1:8765', 'http://127.0.0.1:8765/' all count."""
    t = (target or "").strip().lower()
    for pre in ("http://", "https+insecure://", "https://"):
        if t.startswith(pre):
            t = t[len(pre):]
    t = t.rstrip("/")
    if t == str(port):
        return True
    host, _, p = t.rpartition(":")
    return p == str(port) and host in LOOPBACK


def _serving(serve: dict, port: int) -> tuple[str, bool]:
    """Return (url, funnel) for the first Serve entry whose root handler ("/") proxies to our port.
    Our pages use absolute paths (/api/…), so a sub-path mount would not work and is not counted."""
    tcp = serve.get("TCP") or {}
    funnel = serve.get("AllowFunnel") or {}
    for hostport, web in (serve.get("Web") or {}).items():
        h = ((web or {}).get("Handlers") or {}).get("/") or {}
        if not _proxies_to(h.get("Proxy") or "", port):
            continue
        host, _, sport = hostport.rpartition(":")
        https = bool((tcp.get(sport) or {}).get("HTTPS")) or sport == "443"
        scheme = "https" if https else "http"
        default = "443" if https else "80"
        url = f"{scheme}://{host}{'' if sport == default else ':' + sport}/"
        return url, bool(funnel.get(hostport))
    return "", False


def status(port: int, demo: bool = False) -> dict:
    cmd = f"tailscale serve --bg {port}"
    if demo:   # a realistic fake, so the settings sheet can be tried without Tailscale
        dns = "my-mac.tail1234.ts.net"
        return {"installed": True, "running": True, "dnsName": dns, "serving": True, "url": f"https://{dns}/",
                "funnel": False, "port": port, "command": cmd, "demo": True}
    with _lock:
        hit = _cache.get(port)
        if hit and time.time() - hit[0] < CACHE_S:
            return hit[1]
    out = {"installed": False, "running": False, "dnsName": "", "serving": False, "url": "", "funnel": False,
           "port": port, "command": cmd}
    cli = find_cli()
    if cli:
        out["installed"] = True
        st = _run_json(cli, "status", "--json") or {}
        out["running"] = st.get("BackendState") == "Running"
        out["dnsName"] = str(((st.get("Self") or {}).get("DNSName")) or "").rstrip(".")
        if out["running"]:
            url, funnel = _serving(_run_json(cli, "serve", "status", "--json") or {}, port)
            out.update(serving=bool(url), url=url, funnel=funnel)
    with _lock:
        _cache[port] = (time.time(), out)
    return out
