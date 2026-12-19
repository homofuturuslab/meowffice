"""tmux access: list sessions, read screens, type keys, scroll, resize.

EN: Every call uses an argv list (never a shell string) and the exact-match target "=NAME:", so a session
    called "dev" can never hit "dev-2". The tmux binary is found via PATH, then Homebrew paths, because
    non-login shells often lack Homebrew on PATH. Keys are sent as tmux key names (Up, Enter, C-c…) so tmux
    encodes them the way the pane expects; text goes through a paste buffer (no length limit, bracketed paste).
KO: 모든 호출은 셸 문자열이 아닌 인자 목록이고, 대상은 정확히 일치하는 "=이름:" 이다("dev" 가 "dev-2" 를 집지 않게).
    tmux 는 PATH → Homebrew 경로 순으로 찾는다(로그인 셸이 아니면 PATH 에 Homebrew 가 없는 일이 많다). 키는 tmux 키 이름으로
    보내 그 칸에 맞게 바뀌게 하고, 글은 붙여넣기 버퍼로 넣는다(길이 제한 없음, bracketed paste).
JA: すべての呼び出しはシェル文字列ではなく引数リストで、対象は完全一致の "=名前:"（"dev" が "dev-2" を拾わない）。
    tmux は PATH → Homebrew のパスの順に探す（ログインシェルでないと PATH に Homebrew がないことが多い）。キーは tmux のキー名で送り、
    ペインに合わせて変換させる。文字は貼り付けバッファ経由で入れる（長さ制限なし、bracketed paste）。
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import threading
import time


# Windows (draft, see docs/WINDOWS.md): there is no tmux, so a tmux-compatible multiplexer is used instead: psmux
# (native, ConPTY; it speaks the tmux command language and also installs itself as `tmux`). Everything below still
# talks "tmux"; only finding the program, text encoding, process lookups and a few fallbacks differ.
WIN = os.name == "nt"


def _find_tmux() -> str:
    if os.environ.get("MEOWFFICE_TMUX"):               # an explicit choice wins (any platform)
        return os.environ["MEOWFFICE_TMUX"]
    if WIN:
        for n in ("psmux", "tmux", "pmux"):
            p = shutil.which(n)
            if p:
                return p
        # A portable copy: psmux unpacked next to the Meowffice folder (..\psmux\psmux.exe), nothing on PATH.
        here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for n in ("psmux.exe", "tmux.exe"):
            p = os.path.join(here, "psmux", n)
            if os.path.isfile(p):
                return p
        return "psmux"
    # Non-login shells (launch agents, IDEs) often lack Homebrew's bin dir on PATH.
    for p in (shutil.which("tmux"), "/opt/homebrew/bin/tmux", "/usr/local/bin/tmux", "/usr/bin/tmux"):
        if p and os.path.exists(p):
            return p
    return "tmux"


TMUX = _find_tmux()
# Windows: the console code page is not UTF-8 (cp949, cp932 …) and a console child would flash a window.
_KW = {"encoding": "utf-8", "errors": "replace", "creationflags": 0x08000000} if WIN else {}


def run(*args, timeout: float = 3, stdin: str | None = None) -> subprocess.CompletedProcess:
    try:
        return subprocess.run([TMUX, *args], capture_output=True, text=True, timeout=timeout, input=stdin, **_KW)
    except (OSError, subprocess.TimeoutExpired):
        return subprocess.CompletedProcess([TMUX, *args], 1, "", "")


def cmd(*args, timeout: float = 3) -> subprocess.CompletedProcess:
    """Run a non-tmux command (ps, vm_stat …) without raising."""
    try:
        return subprocess.run(list(args), capture_output=True, text=True, timeout=timeout, **_KW)
    except (OSError, subprocess.TimeoutExpired):
        return subprocess.CompletedProcess(list(args), 1, "", "")


# The exact-match target "=NAME:" is tmux syntax. Whether psmux takes it is not confirmed, so on Windows the first
# listing probes it once (has-session on a session that is known to exist) and falls back to "NAME:" or "NAME".
_TARGET = ["={}:"]
_PROBED: list = []


def _probe_target(name: str):
    if not WIN or _PROBED or not name:
        return
    _PROBED.append(1)
    for fmt in ("={}:", "{}:", "{}"):
        if run("has-session", "-t", fmt.format(name)).returncode == 0:
            _TARGET[0] = fmt
            return


def target(name: str) -> str:
    return _TARGET[0].format(name)


def kill_session(name: str) -> bool:
    """End a session. psmux 3.4 accepts "=NAME:" for has-session/send-keys but not for kill-session (it reports the
    session "still present after 5s"), so on Windows the plain name is used here."""
    if not name:
        return False
    return run("kill-session", "-t", name if WIN else target(name), timeout=8).returncode == 0


def available() -> bool:
    return run("-V").returncode == 0


# ───────────────────────────────────────── tmux discovery and program detection
# EN: tmux reports the pane's current command; for node/python launchers (or Claude's versioned native binary)
#     we look at the foreground processes on the pane's tty to find the real CLI.
# KO: tmux 가 알려 주는 현재 명령이 node·python 같은 실행기(또는 버전 이름의 Claude 실행 파일)면, 그 tty 의 전경 프로세스로 진짜 CLI 를 찾는다.
# JA: tmux が返す現在のコマンドが node・python などのランチャー（またはバージョン名の Claude 実行ファイル）なら、その tty の前面プロセスから本当の CLI を探す。
# First match wins. Names are compared with the executable's basename; package paths catch
# CLIs launched through node/python ("node …/@anthropic-ai/claude-code/cli.js").
PROGRAMS = [
    ("claude", ("claude",), ("@anthropic-ai/claude-code",)),
    ("agy", ("agy", "antigravity"), ()),
    ("codex", ("codex",), ("@openai/codex",)),
    ("opencode", ("opencode",), ("opencode-ai",)),
]
_LAUNCHERS = {"node", "bun", "deno", "npx", "npm", "python", "python3", "uv", "uvx", "pipx"}


def _program_of(argv: list[str]) -> str:
    names = [os.path.basename(a.replace("\\", "/")).lower() for a in argv[:3] if not a.startswith("-")]
    names = [n[:-4] if n.endswith((".exe", ".cmd", ".bat", ".ps1")) else n for n in names]   # Windows: claude.exe, claude.cmd
    joined = " ".join(argv).replace("\\", "/")
    for key, bins, pkgs in PROGRAMS:
        if any(n in bins for n in names) or any(pk in joined for pk in pkgs):
            return key
    return ""


def _foreground_by_tty() -> dict:
    out = cmd("ps", "-A", "-o", "tty=,stat=,args=", timeout=5).stdout
    found: dict = {}
    for line in out.splitlines():
        parts = line.split(None, 2)
        if len(parts) == 3 and "+" in parts[1]:
            found.setdefault(parts[0], []).append(parts[2].split())
    return found


def _program_by_pid(pane_pid: str) -> str:
    """Windows: there is no tty to ask. Look below the pane's shell in the process tree instead: exe names first
    (fast), then command lines (slow, cached) for CLIs started through node or python."""
    import winsys
    for _pid, _pp, exe in winsys.descendants(pane_pid):
        prog = _program_of([exe])
        if prog:
            return prog
    for _pid, _pp, _exe, line in winsys.descendants(pane_pid, winsys.cmdlines()):
        prog = _program_of(line.replace('"', " ").split())
        if prog:
            return prog
    return ""


_SELF: list = []


def own_session() -> str:
    """The tmux session this server itself runs in (if started inside tmux) — it is not an agent, so it is hidden."""
    if not _SELF:
        name = ""
        if os.environ.get("TMUX") and os.environ.get("TMUX_PANE"):
            r = run("display-message", "-p", "-t", os.environ["TMUX_PANE"], "#{session_name}")
            name = r.stdout.strip() if r.returncode == 0 else ""
        _SELF.append(name)
    return _SELF[0]


# EN: A failed listing is not an empty office. When tmux is busy, "list-sessions" can time out or fail for a few
#     seconds; answering "no sessions" then made every agent look asleep and wake up again a moment later. So a
#     failure reuses the last good listing for up to LIST_HOLD seconds. Only tmux saying there is no server (nothing
#     is running at all) counts as a real empty list right away.
# KO: 목록을 못 읽은 것과 빈 사무실은 다르다. tmux 가 바쁘면 "list-sessions" 가 몇 초 동안 시간 초과·실패할 수 있는데,
#     그때 "세션 없음" 으로 답하면 에이전트 전부가 잠든 것처럼 보였다가 곧 다시 깨어난 것으로 찍혔다. 그래서 실패하면
#     마지막으로 잘 읽은 목록을 LIST_HOLD 초까지 그대로 쓴다. tmux 가 "서버 없음"(아무것도 안 떠 있음)이라고 답할 때만
#     바로 진짜 빈 목록으로 본다.
# JA: 一覧の読み取り失敗と空のオフィスは別物。tmux が忙しいと "list-sessions" が数秒タイムアウト・失敗することがあり、
#     そこで「セッションなし」と答えると全エージェントが眠ったように見え、すぐまた起きたと記録された。そのため失敗時は
#     最後に読めた一覧を LIST_HOLD 秒まで使い続ける。tmux が「サーバーなし」（何も動いていない）と答えたときだけ、
#     すぐに本当の空の一覧として扱う。
LIST_HOLD = 120
_LISTED = {"t": 0.0, "out": ""}
_NO_SERVER = ("no server running", "no such file or directory", "no sessions")


def _listing(out: subprocess.CompletedProcess) -> str:
    now = time.time()
    if out.returncode == 0 or any(k in (out.stderr or "").lower() for k in _NO_SERVER):
        _LISTED.update(t=now, out=out.stdout if out.returncode == 0 else "")
        return _LISTED["out"]
    return _LISTED["out"] if now - _LISTED["t"] <= LIST_HOLD else ""


def sessions(ignore=()) -> list[dict]:
    """Live sessions with the program running in their active pane ("claude", "agy" or "")."""
    me = own_session()
    if me:
        ignore = set(ignore) | {me}
    out = run("list-sessions", "-F",
              "#{session_name}\t#{pane_current_command}\t#{pane_current_path}\t#{pane_tty}\t#{session_attached}\t#{pane_pid}")
    listing = _listing(out)
    fg = None
    items = []
    for line in listing.splitlines():
        p = line.split("\t")
        if len(p) < 5 or p[0] in ignore:
            continue
        name, command, path, tty, attached = p[:5]
        _probe_target(name)
        prog = _program_of([command])
        base = os.path.basename(command).lower()
        if WIN:
            base = base[:-4] if base.endswith(".exe") else base
            if not prog:       # the pane's command is usually the shell (pwsh, cmd): look at what runs under it
                prog = _program_by_pid(p[5] if len(p) > 5 else "")
        elif not prog and (base in _LAUNCHERS or base.startswith("python") or re.match(r"^\d+\.\d+", base)):
            if fg is None:
                fg = _foreground_by_tty()
            for argv in fg.get(tty.replace("/dev/", ""), []):
                prog = _program_of(argv)
                if prog:
                    break
        items.append({"name": name, "command": command, "path": path, "tty": tty,
                      "attached": attached not in ("", "0"), "program": prog})
    return items


def start(name: str, cmdline: str, cwd: str = "") -> bool:
    """Wake an agent: a new detached session named `name` in `cwd`, with `cmdline` typed into its shell
    (typed, not run as the session's command, so the session survives when the program quits)."""
    args = ["new-session", "-d", "-s", name, "-x", "200", "-y", "50"]
    if cwd:
        args += ["-c", cwd]
    if run(*args, timeout=10).returncode != 0:
        return False
    if cmdline:
        run("send-keys", "-t", target(name), "-l", cmdline)
        run("send-keys", "-t", target(name), "Enter")
    return True


def exists(name: str) -> bool:
    return bool(name) and run("has-session", "-t", target(name)).returncode == 0


def capture_raw(name: str, history: int = 150) -> list[str]:
    """Bottom of the pane with colours (-e) and wrapped lines joined (-J), for parsing."""
    r = run("capture-pane", "-p", "-e", "-J", "-S", f"-{history}", "-t", target(name))
    raw = r.stdout.rstrip("\n").splitlines() if r.returncode == 0 else []
    tail = "\n".join(raw[-40:])
    if raw and "❯" in tail and not _COLOURED.search(tail):    # colourless screen with a Claude-style input box
        return _dim_suggestion(name, raw)
    return raw


_SGR = re.compile(r"\x1b\[[0-9;:?]*[A-Za-z]")
_COLOURED = re.compile(r"\x1b\[(?!0?m)[0-9;:]*m")      # any SGR other than a plain reset


def _dim_suggestion(name: str, raw: list[str]) -> list[str]:
    """When the program prints no colours or attributes at all (NO_COLOR set, e.g. a session started from a shell
    that had it), Claude Code's greyed suggestion in an empty input box ("❯ Try …") is not dim and looks typed, and
    the page would hold every message back. An empty box keeps the cursor right after "❯ ": when it is there, the
    rest of that row is the suggestion, and it is marked dim here. Only used on screens without any colour code."""
    r = run("display-message", "-p", "-t", target(name), "#{cursor_x}\t#{cursor_y}")
    p = r.stdout.strip().split("\t")
    if r.returncode != 0 or len(p) < 2 or not (p[0].isdigit() and p[1].isdigit()) or int(p[0]) > 2:
        return raw
    row = run("capture-pane", "-p", "-t", target(name), "-S", p[1], "-E", p[1]).stdout.rstrip("\n")
    m = re.match(r"^(❯[\s\xa0]?)(\S.*)$", row.rstrip())
    if not m:
        return raw
    for i in range(len(raw) - 1, max(-1, len(raw) - 40), -1):
        if _SGR.sub("", raw[i]).rstrip() == row.rstrip():
            out = list(raw)
            out[i] = m.group(1) + "\x1b[2m" + m.group(2) + "\x1b[0m"
            return out
    return raw


def pane_state(name: str) -> dict:
    """Does the program want mouse events (wheel goes to it) / is it full-screen (alt screen)?"""
    r = run("display-message", "-p", "-t", target(name), "#{alternate_on}\t#{mouse_any_flag}")
    p = r.stdout.strip().split("\t")
    if r.returncode != 0 or len(p) < 2:
        return {"alt": False, "mouse": False}
    return {"alt": p[0] == "1", "mouse": p[1] == "1"}


def visible_raw(name: str) -> list[str]:
    """The screen as it is now (no history), with colours, lines as shown: for the chat's screen card."""
    r = run("capture-pane", "-p", "-e", "-t", target(name))
    out = r.stdout.rstrip("\n").splitlines() if r.returncode == 0 else []
    while out and not _SGR.sub("", out[-1]).strip():
        out.pop()
    return [l.rstrip()[:600] for l in out[:150]]   # from the top row: line i is screen row i + 1 (see click)


def click(name: str, x: int, y: int) -> bool:
    """A left click at column x, row y (1-based) of the session's screen, as the terminal would report it (SGR
    mouse: ESC [ < 0 ; x ; y M, then m for the release). Only when the program asked for mouse events; programs
    like Claude Code then move their cursor to the clicked row or open the clicked tab."""
    if not (1 <= x <= 1000 and 1 <= y <= 1000) or not pane_state(name)["mouse"]:
        return False
    ok = True
    for end in ("M", "m"):
        seq = f"\x1b[<0;{x};{y}{end}".encode()
        ok = run("send-keys", "-t", target(name), "-H", *[f"{b:02x}" for b in seq]).returncode == 0 and ok
        time.sleep(0.05)
    return ok


def pane_pid(name: str) -> str:
    r = run("list-panes", "-t", target(name), "-F", "#{pane_pid}")
    lines = r.stdout.strip().splitlines()
    return lines[0] if lines else ""


# ───────────────────────────────────────── screen for the terminal view
def screen(name: str) -> dict | None:
    """The visible screen as rows of text with SGR colour codes, plus cursor and size.
    While the pane is in copy-mode (scrolled back) it returns the scrolled view instead."""
    fmt = "#{pane_width}\t#{pane_height}\t#{cursor_x}\t#{cursor_y}\t#{pane_in_mode}\t#{scroll_position}\t#{cursor_flag}\t#{session_attached}"
    args = ["capture-pane", "-p", "-e", "-t", target(name)]
    body = None
    if WIN:
        # One psmux call instead of two (each call costs ~30 ms on Windows): the format line, then the screen.
        r = run("display-message", "-p", "-t", target(name), fmt, ";", *args)
        head, _, body = r.stdout.partition("\n")
    else:
        r = run("display-message", "-p", "-t", target(name), fmt)
        head = r.stdout
    p = head.strip().split("\t")
    if r.returncode != 0 or len(p) < 8 or not p[0].isdigit():
        return None
    cols, rows, cx, cy = int(p[0]), int(p[1]), int(p[2] or 0), int(p[3] or 0)
    in_mode = p[4] == "1"
    pos = int(p[5]) if p[5].isdigit() else 0
    if in_mode:
        _plain_at.pop(name, None)
    else:
        _plain_at[name] = time.time()
    if body is None or (in_mode and pos):   # scrolled back: capture that part of the history instead
        if in_mode and pos:
            args += ["-S", str(-pos), "-E", str(rows - 1 - pos)]
        c = run(*args)
        if c.returncode != 0:
            return None
        body = c.stdout
    lines = body.split("\n")[:rows]
    # psmux 3.4 always reports cursor_flag 0, so on Windows the cursor is shown unless the view is scrolled back
    # (otherwise the terminal view never shows a cursor and looks frozen).
    return {"cols": cols, "rows": rows, "cx": cx, "cy": cy, "cursor": (p[6] == "1" or WIN) and not in_mode,
            "inMode": in_mode, "attached": p[7] not in ("", "0"), "lines": lines}


# ───────────────────────────────────────── input channel
# EN: A pane in copy-mode (scrolled back) would eat keys as copy-mode commands, so normal input leaves it first.
#     Mouse-wheel reports (keepMode) are the exception. A per-session lock keeps concurrent requests in order.
# KO: 이력 보기(copy-mode) 중인 칸은 키를 copy-mode 명령으로 먹으므로 보통 입력은 먼저 그 모드를 끝낸다(휠 신호는 예외).
#     세션마다 잠금을 두어 동시에 온 요청도 순서대로 들어가게 한다.
# JA: 履歴表示（copy-mode）中のペインはキーを copy-mode のコマンドとして食べるので、普通の入力は先にそのモードを抜ける（ホイールは例外）。
#     セッションごとのロックで、同時に来たリクエストも順番どおりに入れる。
# Escape sequences the page sends, mapped to tmux key names. Key names let tmux encode the
# key the way the pane expects (e.g. application cursor mode).
_SEQ_KEYS = {
    "\x1b[A": "Up", "\x1b[B": "Down", "\x1b[C": "Right", "\x1b[D": "Left",
    "\x1bOA": "Up", "\x1bOB": "Down", "\x1bOC": "Right", "\x1bOD": "Left",
    "\x1b[H": "Home", "\x1b[F": "End", "\x1b[1~": "Home", "\x1b[4~": "End",
    "\x1b[5~": "PageUp", "\x1b[6~": "PageDown", "\x1b[2~": "IC", "\x1b[3~": "DC", "\x1b[Z": "BTab",
    "\x1bOP": "F1", "\x1bOQ": "F2", "\x1bOR": "F3", "\x1bOS": "F4", "\x1b[15~": "F5",
    "\x1b[17~": "F6", "\x1b[18~": "F7", "\x1b[19~": "F8", "\x1b[20~": "F9", "\x1b[21~": "F10",
}
_TOKEN = re.compile(r"\x1b\[<[\d;]*[Mm]"          # SGR mouse report (wheel): passed through literally
                    r"|\x1b\[[\d;]*[A-Za-z~]|\x1bO[A-Z]"
                    r"|[\x00-\x1f\x7f]"
                    r"|[^\x00-\x1f\x7f]+")
_CTRL = {"\r": "Enter", "\n": "C-j", "\t": "Tab", "\x7f": "BSpace", "\x1b": "Escape", "\x08": "BSpace", "\x00": "C-Space"}


def _keys(data: str) -> list[tuple[str, list[str]]]:
    """Split input into [("lit", [text]) | ("key", [names…])] runs, in order."""
    out: list[tuple[str, list[str]]] = []

    def add(kind, item):
        if out and out[-1][0] == kind and kind == "key":
            out[-1][1].append(item)
        elif out and out[-1][0] == kind == "lit":
            out[-1][1][0] += item
        else:
            out.append((kind, [item]))

    for m in _TOKEN.finditer(data):
        t = m.group(0)
        if t in _SEQ_KEYS:
            add("key", _SEQ_KEYS[t])
        elif t in _CTRL:
            add("key", _CTRL[t])
        elif len(t) == 1 and ord(t) < 0x20:
            add("key", "C-" + chr(ord(t) + 96))
        else:
            add("lit", t)
    return out


_locks: dict = {}
_locks_guard = threading.Lock()


def _lock(name: str) -> threading.Lock:
    with _locks_guard:
        return _locks.setdefault(name, threading.Lock())


def exit_copy_mode(name: str):
    r = run("display-message", "-p", "-t", target(name), "#{pane_in_mode}")
    if r.stdout.strip() == "1":
        run("send-keys", "-t", target(name), "-X", "cancel")


def send(name: str, data: str, paste: bool = False, keep_mode: bool = False) -> bool:
    """Type `data` into the session. `paste` goes through a tmux buffer (no size limit, and
    bracketed paste when the app asked for it); otherwise keys are sent in order."""
    if not data:
        return True
    with _lock(name):
        if WIN and not keep_mode and not paste:
            return _type(name, data, leave_mode=True)
        if not keep_mode:
            # In copy-mode, keys would drive copy-mode instead of reaching the program.
            exit_copy_mode(name)
        if paste:
            buf = "meowffice-" + re.sub(r"[^A-Za-z0-9_-]", "_", name)[:40]
            if run("load-buffer", "-b", buf, "-", stdin=data).returncode != 0:
                if not WIN or not _load_from_file(buf, data):
                    return _type(name, data) if WIN else False
            if run("paste-buffer", "-b", buf, "-d", "-p", "-t", target(name)).returncode == 0:
                return True
            return _type(name, data) if WIN else False
        return _type(name, data)


# Windows: when the last screen read (the terminal view reads it every 0.5 s) found the pane out of copy-mode, input
# skips the copy-mode check, which costs ~50 ms in psmux. Scrolling from the page forgets it.
_plain_at: dict = {}
PLAIN_HOLD = 2.0


def _type(name: str, data: str, leave_mode: bool = False) -> bool:
    runs = _keys(data)
    if leave_mode and time.time() - _plain_at.get(name, 0) < PLAIN_HOLD:
        leave_mode = False
    # Windows: one psmux call for the whole input (leave copy-mode first, then each run), as each call costs
    # ~30-45 ms there. A ";" argument is a command separator, so text ending in ";" goes the slow way.
    if WIN and not any(kind == "lit" and items[0].endswith(";") for kind, items in runs):
        argv = ["if-shell", "-F", "-t", target(name), "#{pane_in_mode}", "send-keys -X cancel"] if leave_mode else []
        for kind, items in runs:
            argv += ([";"] if argv else []) + ["send-keys", "-t", target(name)] + (["-l", "--", items[0]] if kind == "lit" else items)
        return run(*argv).returncode == 0 if argv else True
    if leave_mode:
        exit_copy_mode(name)
    ok = True
    for kind, items in runs:
        if kind == "lit":
            ok = run("send-keys", "-t", target(name), "-l", "--", items[0]).returncode == 0 and ok
        else:
            ok = run("send-keys", "-t", target(name), *items).returncode == 0 and ok
    return ok


def _load_from_file(buf: str, data: str) -> bool:
    """Windows fallback when load-buffer cannot read standard input: go through a temporary UTF-8 file."""
    import tempfile
    path = ""
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", newline="", suffix=".txt", delete=False) as f:
            f.write(data)
            path = f.name
        return run("load-buffer", "-b", buf, path).returncode == 0
    except OSError:
        return False
    finally:
        if path:
            try:
                os.unlink(path)
            except OSError:
                pass


def scroll(name: str, pages: int = 0, lines: int = 0, exit_: bool = False) -> bool:
    """Scroll tmux history (positive = back in time). copy-mode -e leaves by itself at the bottom."""
    if exit_:
        exit_copy_mode(name)
        return True
    if lines:
        what, n = ("scroll-up" if lines > 0 else "scroll-down"), abs(lines)
    elif pages:
        what, n = ("page-up" if pages > 0 else "page-down"), abs(pages)
    else:
        return False
    t = target(name)
    _plain_at.pop(name, None)
    return run("copy-mode", "-e", "-t", t, ";", "send-keys", "-t", t, "-X", "-N", str(min(n, 500)), what).returncode == 0


# ───────────────────────────────────────── size
# The terminal view may resize a session's window to fit the browser, but only when nobody is
# attached to it (resizing would break someone's real terminal). resize-window pins the window
# to a manual size, so we undo that when the view closes or stops polling.
_resized: dict = {}


def resize(name: str, cols: int, rows: int, claim: bool = True) -> bool:
    """Size the session's window for a page. claim=False (a page fitting on its own, not because the user did
    something in it) is refused while another page's size is still held: two pages showing the same session
    would otherwise flip the pane between their widths. The held size is let go by reset_size / reset_stale."""
    cols, rows = max(20, min(int(cols), 400)), max(5, min(int(rows), 200))
    if not claim and name in _resized:
        return False
    r = run("display-message", "-p", "-t", target(name), "#{session_attached}")
    if r.returncode != 0 or r.stdout.strip() not in ("", "0"):
        return False
    ok = run("resize-window", "-t", target(name), "-x", str(cols), "-y", str(rows)).returncode == 0
    if ok:
        _resized[name] = time.time()
    return ok


def touch(name: str):
    if name in _resized:
        _resized[name] = time.time()


def reset_size(name: str):
    if _resized.pop(name, None) is not None:
        run("set-option", "-w", "-u", "-t", target(name), "window-size")


def reset_stale(idle: float = 30.0):
    for name, t in list(_resized.items()):
        if time.time() - t > idle:
            reset_size(name)
