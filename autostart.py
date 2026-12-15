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
    for k in ("MEOWFFICE_HOME", "MEOWFFICE_CONFIG", "MEOWFFICE_TOKEN", "MEOWFFICE_ALLOWED_HOSTS", "MEOWFFICE_TMUX"):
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
  <key>ProcessType</key><string>Interactive</string>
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
KillMode=process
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
    if system == "Windows":
        # Draft: no admin rights needed. A small script in the user's Startup folder starts the server hidden at
        # login (pythonw has no console window). It is not restarted if it stops.
        vbs = _win_startup()
        vbs.parent.mkdir(parents=True, exist_ok=True)
        vbs.write_text(_win_vbs(_cmd(args)), encoding="utf-16")
        subprocess.Popen(["wscript.exe", str(vbs)], cwd=str(HERE))
        print(f"Installed: Meowffice now starts when you log in ({vbs}).\nOpen {url}  ·  log: {_log()}")
        return 0
    print(f"--install supports macOS, Linux and Windows (this is {system}).")
    return 1


def _win_startup() -> Path:
    base = Path(os.environ.get("APPDATA") or (Path.home() / "AppData" / "Roaming"))
    return base / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup" / "Meowffice.vbs"


def _win_pythonw() -> str:
    w = Path(sys.executable).with_name("pythonw.exe")
    return str(w) if w.exists() else sys.executable


def _win_vbs(argv: list) -> str:
    """A .vbs that runs argv hidden (window style 0) with the environment Meowffice needs, logging to server.log.
    VBScript doubles a quote to escape it."""
    q = lambda a: '""' + str(a) + '""'
    line = " ".join(q(a) for a in [_win_pythonw(), "-X", "utf8", *argv[1:]])
    envs = "".join(f'sh.Environment("Process")("{k}") = "{str(v).replace(chr(34), "")}"\r\n'
                   for k, v in _env().items() if k != "PATH")
    return ("' Made by `python server.py --install` (Meowffice). Delete this file, or run --uninstall, to undo.\r\n"
            'Set sh = CreateObject("WScript.Shell")\r\n' + envs +
            f'sh.CurrentDirectory = "{HERE}"\r\n'
            f'sh.Run "cmd /s /c ""{line} >> {q(_log())} 2>&1""", 0, False\r\n')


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
    if system == "Windows":
        vbs = _win_startup()
        existed = vbs.exists()
        vbs.unlink(missing_ok=True)
        print("Removed: Meowffice no longer starts at login (a server that is running now keeps running until you log out "
              "or end it in Task Manager)." if existed else "Nothing to remove.")
        return 0
    print(f"--uninstall supports macOS, Linux and Windows (this is {system}).")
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
            # The server started here runs on its own, outside any tmux session: if `--open` was typed inside one,
            # it must not take that session for its own (own_session() hides it, so that agent would vanish).
            env.pop("TMUX", None)
            env.pop("TMUX_PANE", None)
            if os.name != "nt":
                env["PATH"] = PATHS + ":" + env.get("PATH", "")
            env["PYTHONUNBUFFERED"] = "1"
            cmd = [_win_pythonw(), "-X", "utf8", *_cmd(args)[1:]] if os.name == "nt" else _cmd(args)
            with open(_log(), "ab") as log:
                subprocess.Popen(cmd, cwd=str(HERE), env=env, stdin=subprocess.DEVNULL, stdout=log,
                                 stderr=log, **_detach())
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


def _detach() -> dict:
    return {"creationflags": 0x08000000 | 0x00000200} if os.name == "nt" else {"start_new_session": True}


WIN_BROWSERS = (r"Google\Chrome\Application\chrome.exe", r"Microsoft\Edge\Application\msedge.exe",
                r"BraveSoftware\Brave-Browser\Application\brave.exe")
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
    elif platform.system() == "Windows":
        roots = [os.environ.get(k) for k in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
        exe = next((str(Path(r) / b) for b in WIN_BROWSERS for r in roots if r and (Path(r) / b).exists()), None)
    else:
        exe = next((w for w in map(shutil.which, LINUX_BROWSERS) if w), None)
    if not exe:
        return False
    try:
        subprocess.Popen([exe, f"--app={url}"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL, **_detach())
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


def _win_desktop() -> Path:
    """The user's real Desktop folder (it may have been moved, e.g. into OneDrive)."""
    try:
        import ctypes
        import uuid
        from ctypes import wintypes
        guid = (ctypes.c_byte * 16).from_buffer_copy(uuid.UUID("{B4BFCC3A-DB2C-424C-B029-7FE99A87C641}").bytes_le)
        p = ctypes.c_wchar_p()
        if ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(guid), 0, None, ctypes.byref(p)) == 0:
            try:
                return Path(p.value)
            finally:
                ctypes.windll.ole32.CoTaskMemFree(p)
    except (OSError, AttributeError, ValueError):
        pass
    return Path.home() / "Desktop"


def _win_ico() -> Path | None:
    """~/.meowffice/Meowffice.ico built from the PNG icons (an .ico may hold PNG images as they are)."""
    srcs = [HERE / "web" / "icons" / n for n in ("favicon-32.png", "icon-192.png")]
    srcs = [s for s in srcs if s.exists()]
    if not srcs:
        return None
    import struct
    imgs = []
    for s in srcs:
        b = s.read_bytes()
        w, h = struct.unpack(">II", b[16:24])                   # PNG IHDR width/height
        imgs.append((w, h, b))
    head = struct.pack("<HHH", 0, 1, len(imgs))
    off, dirs, body = 6 + 16 * len(imgs), b"", b""
    for w, h, b in imgs:
        dirs += struct.pack("<BBBBHHII", w if w < 256 else 0, h if h < 256 else 0, 0, 0, 1, 32, len(b), off + len(body))
        body += b
    dest = _log().parent / "Meowffice.ico"
    try:
        dest.write_bytes(head + dirs + body)
        return dest
    except OSError:
        return None


def _win_shortcut(lnk: Path, target: str, argv: list, cwd: Path, icon: Path | None) -> str:
    """Make a .lnk with Windows' own WScript.Shell (through a throwaway VBScript run by cscript; no PowerShell).
    Returns "" on success, else the error text."""
    def vb(s) -> str:                                             # a VBScript string literal
        return '"' + str(s).replace('"', '""') + '"'
    args = subprocess.list2cmdline([str(a) for a in argv])
    script = ("Set s = CreateObject(\"WScript.Shell\").CreateShortcut(" + vb(lnk) + ")\r\n"
              "s.TargetPath = " + vb(target) + "\r\n"
              "s.Arguments = " + vb(args) + "\r\n"
              "s.WorkingDirectory = " + vb(cwd) + "\r\n"
              "s.Description = \"Meowffice\"\r\n"
              + ("s.IconLocation = " + vb(f"{icon},0") + "\r\n" if icon else "") +
              "s.Save\r\n")
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "mkshortcut.vbs"
        f.write_text(script, encoding="utf-16")
        r = subprocess.run(["cscript.exe", "//nologo", str(f)], capture_output=True, text=True,
                           creationflags=0x08000000)
    return "" if r.returncode == 0 and lnk.exists() else (r.stderr.strip() or r.stdout.strip() or "cscript failed")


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
    if system == "Windows":
        # A real shortcut (Meowffice.lnk) with the cat icon on the Desktop (or FOLDER). It runs `server.py --open`
        # with pythonw (no console window), which opens the office in a browser --app window of its own.
        folder = Path(args.app).expanduser() if args.app else _win_desktop()
        folder.mkdir(parents=True, exist_ok=True)
        lnk = folder / "Meowffice.lnk"
        ico = _win_ico()
        err = _win_shortcut(lnk, _win_pythonw(), ["-X", "utf8", *run[1:]], HERE, ico)
        if err:
            print(f"Could not make {lnk}: {err}")
            return 1
        old = folder / "Meowffice.vbs"                            # the earlier draft made a .vbs here
        try:
            if old.exists() and "Meowffice" in old.read_text(encoding="utf-16"):
                old.unlink()
        except (OSError, UnicodeError):
            pass
        print(f"Made {lnk}\nDouble-click it to start Meowffice and open {_url(args)} in its own window.")
        return 0
    print(f"--app supports macOS, Linux and Windows (this is {system}).")
    return 1
