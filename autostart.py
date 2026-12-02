"""Start Meowffice automatically when you log in (`python3 server.py --install`, undo with `--uninstall`).

EN: macOS: writes ~/Library/LaunchAgents/io.meowffice.server.plist (RunAtLoad + KeepAlive) and loads it with launchctl.
    Linux: writes ~/.config/systemd/user/meowffice.service and runs `systemctl --user enable --now`.
    The service runs this same server.py with the same Python and the options you passed (--host/--port/--config),
    logs to ~/.meowffice/server.log, and gets a PATH that includes Homebrew so tmux is found.
KO: 로그인하면 냥피스가 저절로 켜지게 한다. macOS 는 ~/Library/LaunchAgents/io.meowffice.server.plist 를 만들어 launchctl 로
    올리고, 리눅스는 ~/.config/systemd/user/meowffice.service 를 만들어 systemctl --user 로 켠다. 지금 쓴 파이썬·server.py·
    옵션(--host/--port/--config) 그대로 돌고, 기록은 ~/.meowffice/server.log, PATH 에 Homebrew 를 넣어 tmux 를 찾는다.
    `python3 server.py --app [FOLDER]` makes a launcher icon instead: Meowffice.app on macOS (default ~/Applications; pass
    ~/Desktop for the desktop, or drag the app to the Dock) or a .desktop entry on Linux. Clicking it runs
    `server.py --open`, which starts the server if it is not running and opens the office in a window of its own
    (Chrome, Edge, Brave or Chromium in --app mode; a normal browser tab if none is installed or with --tab).
    KO: `--app [폴더]` 는 실행 아이콘을 만든다. 누르면 서버가 꺼져 있을 때 켜고 사무실을 독립 창으로 연다(크롬 계열이 없으면 탭).
    JA: `--app [フォルダ]` は起動アイコンを作る。押すとサーバーを（止まっていれば）起動して専用ウィンドウで開く（Chromium 系がなければタブ）。
JA: ログインすると自動で起動する。macOS は ~/Library/LaunchAgents/io.meowffice.server.plist を作って launchctl で読み込み、
    Linux は ~/.config/systemd/user/meowffice.service を作って systemctl --user で有効化する。今の Python・server.py・
    オプション（--host/--port/--config）のまま動き、ログは ~/.meowffice/server.log、PATH に Homebrew を含めて tmux を見つける。
"""
from __future__ import annotations

import os
import platform
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import webbrowser
from pathlib import Path
from xml.sax.saxutils import escape

LABEL = "io.meowffice.server"
HERE = Path(__file__).resolve().parent
PATHS = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"


def _cmd(args) -> list:
    c = [sys.executable, str(HERE / "server.py"), "--host", args.host, "--port", str(args.port)]
    if args.config:
        c += ["--config", str(Path(args.config).expanduser().resolve())]
    return c


def _log() -> Path:
    d = Path(os.environ.get("MEOWFFICE_HOME") or (Path.home() / ".meowffice"))
    d.mkdir(parents=True, exist_ok=True)
    return d / "server.log"


def _env() -> dict:
    env = {"PATH": PATHS, "PYTHONUNBUFFERED": "1"}
    for k in ("MEOWFFICE_HOME", "MEOWFFICE_CONFIG", "MEOWFFICE_TOKEN", "MEOWFFICE_ALLOWED_HOSTS"):
        if os.environ.get(k):
            env[k] = os.environ[k]
    return env


def install(args) -> int:
    system = platform.system()
    url = f"http://{'127.0.0.1' if args.host in ('0.0.0.0', '::') else args.host}:{args.port}/"
    if system == "Darwin":
        plist = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"
        plist.parent.mkdir(parents=True, exist_ok=True)
        arr = "".join(f"<string>{escape(a)}</string>" for a in _cmd(args))
        env = "".join(f"<key>{escape(k)}</key><string>{escape(v)}</string>" for k, v in _env().items())
        log = escape(str(_log()))
        plist.write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>{LABEL}</string>
  <key>ProgramArguments</key><array>{arr}</array>
  <key>EnvironmentVariables</key><dict>{env}</dict>
  <key>WorkingDirectory</key><string>{escape(str(HERE))}</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>{log}</string>
  <key>StandardErrorPath</key><string>{log}</string>
</dict></plist>
""", encoding="utf-8")
        uid = os.getuid()
        subprocess.run(["launchctl", "bootout", f"gui/{uid}/{LABEL}"], capture_output=True)
        r = subprocess.run(["launchctl", "bootstrap", f"gui/{uid}", str(plist)], capture_output=True, text=True)
        if r.returncode != 0:
            print("launchctl failed:", r.stderr.strip() or r.stdout.strip())
            return 1
        print(f"Installed: Meowffice now starts when you log in ({plist}).\nOpen {url}  ·  log: {_log()}")
        return 0
    if system == "Linux":
        unit = Path.home() / ".config" / "systemd" / "user" / "meowffice.service"
        unit.parent.mkdir(parents=True, exist_ok=True)
        envs = "\n".join(f"Environment={k}={v}" for k, v in _env().items())
        unit.write_text(f"""[Unit]
Description=Meowffice — pixel cat office for your tmux agents

[Service]
ExecStart={' '.join(shlex.quote(a) for a in _cmd(args))}
WorkingDirectory={HERE}
{envs}
Restart=on-failure
StandardOutput=append:{_log()}
StandardError=append:{_log()}

[Install]
WantedBy=default.target
""", encoding="utf-8")
        r = subprocess.run(["systemctl", "--user", "enable", "--now", "meowffice.service"], capture_output=True, text=True)
        if r.returncode != 0:
            print("systemctl failed:", r.stderr.strip() or r.stdout.strip())
            return 1
        print(f"Installed: Meowffice now starts when you log in ({unit}).\nOpen {url}  ·  log: {_log()}")
        return 0
    print(f"--install supports macOS and Linux (this is {system}).")
    return 1


def uninstall() -> int:
    system = platform.system()
    if system == "Darwin":
        plist = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"
        subprocess.run(["launchctl", "bootout", f"gui/{os.getuid()}/{LABEL}"], capture_output=True)
        existed = plist.exists()
        plist.unlink(missing_ok=True)
        print("Removed: Meowffice no longer starts at login." if existed else "Nothing to remove.")
        return 0
    if system == "Linux":
        subprocess.run(["systemctl", "--user", "disable", "--now", "meowffice.service"], capture_output=True)
        unit = Path.home() / ".config" / "systemd" / "user" / "meowffice.service"
        existed = unit.exists()
        unit.unlink(missing_ok=True)
        print("Removed: Meowffice no longer starts at login." if existed else "Nothing to remove.")
        return 0
    print(f"--uninstall supports macOS and Linux (this is {system}).")
    return 1


def _url(args) -> str:
    return f"http://{'127.0.0.1' if args.host in ('0.0.0.0', '::') else args.host}:{args.port}/"


def _up(args) -> bool:
    host = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
    try:
        with socket.create_connection((host, args.port), timeout=0.5):
            return True
    except OSError:
        return False


def open_office(args) -> int:
    """`--open`: start the server if nothing answers on the port, then open the office in the default browser."""
    if not _up(args):
        plist = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"
        unit = Path.home() / ".config" / "systemd" / "user" / "meowffice.service"

        def same(f: Path, needle: str) -> bool:                   # the login service is for this very port
            try:
                return needle in f.read_text(encoding="utf-8")
            except OSError:
                return False
        if platform.system() == "Darwin" and same(plist, f"<string>--port</string><string>{args.port}</string>"):
            # installed at login: let launchd own the process
            uid = os.getuid()
            subprocess.run(["launchctl", "bootstrap", f"gui/{uid}", str(plist)], capture_output=True)
            subprocess.run(["launchctl", "kickstart", f"gui/{uid}/{LABEL}"], capture_output=True)
        elif platform.system() == "Linux" and same(unit, f"--port {args.port}"):
            subprocess.run(["systemctl", "--user", "start", "meowffice.service"], capture_output=True)
        else:
            env = dict(os.environ)
            env["PATH"] = PATHS + ":" + env.get("PATH", "")
            env["PYTHONUNBUFFERED"] = "1"
            with open(_log(), "ab") as log:
                subprocess.Popen(_cmd(args), cwd=str(HERE), env=env, stdin=subprocess.DEVNULL, stdout=log,
                                 stderr=log, start_new_session=True)
        for _ in range(40):
            if _up(args):
                break
            time.sleep(0.25)
        else:
            print(f"Meowffice did not start. See {_log()}")
            return 1
    how = "a browser tab" if getattr(args, "tab", False) or not _window(_url(args)) else "its own window"
    if how == "a browser tab":
        webbrowser.open(_url(args))
    print(f"Opened {_url(args)} in {how}")
    return 0


MAC_BROWSERS = ("Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium")
LINUX_BROWSERS = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser")


def _window(url: str) -> bool:
    """Open the office in a window of its own (no tabs, no address bar) with a Chromium browser's --app mode.
    Uses your normal browser profile, so it is one more window of that browser. False if no such browser is found."""
    exe = None
    if platform.system() == "Darwin":
        for name in MAC_BROWSERS:
            for root in (Path("/Applications"), Path.home() / "Applications"):
                cand = root / f"{name}.app" / "Contents" / "MacOS" / name
                if cand.exists():
                    exe = str(cand)
                    break
            if exe:
                break
    else:
        exe = next((w for w in map(shutil.which, LINUX_BROWSERS) if w), None)
    if not exe:
        return False
    try:
        subprocess.Popen([exe, f"--app={url}"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL, start_new_session=True)
        return True
    except OSError:
        return False


def _icns(dest: Path) -> bool:
    """Build AppIcon.icns from web/icons/icon-512.png with the tools macOS ships (sips, iconutil)."""
    src = HERE / "web" / "icons" / "icon-512.png"
    if not (src.exists() and shutil.which("sips") and shutil.which("iconutil")):
        return False
    with tempfile.TemporaryDirectory() as tmp:
        iconset = Path(tmp) / "AppIcon.iconset"
        iconset.mkdir()
        for size in (16, 32, 128, 256, 512):
            for scale in (1, 2):
                px = size * scale
                if px > 512:
                    continue
                name = f"icon_{size}x{size}{'@2x' if scale == 2 else ''}.png"
                subprocess.run(["sips", "-z", str(px), str(px), str(src), "--out", str(iconset / name)],
                               capture_output=True)
        return subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(dest)],
                              capture_output=True).returncode == 0


def make_app(args) -> int:
    """`--app [FOLDER]`: a launcher icon that runs `server.py --open` with the options given now."""
    system = platform.system()
    run = [sys.executable, str(HERE / "server.py"), "--open", "--host", args.host, "--port", str(args.port)]
    if args.config:
        run += ["--config", str(Path(args.config).expanduser().resolve())]
    if getattr(args, "tab", False):
        run.append("--tab")
    line = " ".join(shlex.quote(a) for a in run)
    if system == "Darwin":
        folder = Path(args.app or "~/Applications").expanduser()
        app = folder / "Meowffice.app"
        if app.exists() and not (app / "Contents" / "MacOS" / "meowffice").exists():
            print(f"{app} exists and was not made by Meowffice; not touching it.")
            return 1
        macos, res = app / "Contents" / "MacOS", app / "Contents" / "Resources"
        macos.mkdir(parents=True, exist_ok=True)
        res.mkdir(parents=True, exist_ok=True)
        exe = macos / "meowffice"
        exe.write_text(f"#!/bin/sh\n# Made by `python3 server.py --app`. Starts Meowffice if needed and opens it.\n"
                       f"exec {line} >/dev/null 2>&1\n", encoding="utf-8")
        exe.chmod(0o755)
        icon = "<key>CFBundleIconFile</key><string>AppIcon</string>" if _icns(res / "AppIcon.icns") else ""
        (app / "Contents" / "Info.plist").write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Meowffice</string>
  <key>CFBundleDisplayName</key><string>Meowffice</string>
  <key>CFBundleIdentifier</key><string>io.meowffice.launcher</string>
  <key>CFBundleExecutable</key><string>meowffice</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>LSUIElement</key><true/>
  {icon}
</dict></plist>
""", encoding="utf-8")
        os.utime(app, None)                                       # Finder picks up a changed icon
        print(f"Made {app}\nDouble-click it to start Meowffice and open {_url(args)} in its own window. Drag it to the Dock to keep it there.")
        return 0
    if system == "Linux":
        folder = Path(args.app).expanduser() if args.app else Path.home() / ".local" / "share" / "applications"
        folder.mkdir(parents=True, exist_ok=True)
        entry = folder / "meowffice.desktop"
        entry.write_text(f"""[Desktop Entry]
Type=Application
Name=Meowffice
Comment=Pixel cat office for your tmux agents
Exec={line}
Icon={HERE / 'web' / 'icons' / 'icon-512.png'}
Terminal=false
Categories=Development;
""", encoding="utf-8")
        entry.chmod(0o755)
        print(f"Made {entry}\nIt starts Meowffice and opens {_url(args)}.")
        return 0
    print(f"--app supports macOS and Linux (this is {system}).")
    return 1
