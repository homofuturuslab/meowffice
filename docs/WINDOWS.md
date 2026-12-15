# Meowffice on Windows

Meowffice runs on Windows 10/11 directly, through **psmux**, a tmux-compatible multiplexer. It is used on one PC so far
(Windows 11 Pro, Python 3.10, psmux 3.4.0 from winget, Claude Code and agy in psmux sessions); `tools\wincheck.py`
reports 30 OK / 0 FAIL there. The macOS and Linux code paths are unchanged. WSL2 also works (see the README).
Bug reports and wishes are welcome as [issues](https://github.com/homofuturuslab/meowffice/issues).

## 한국어 요약

1. Python 3.9 이상, Git, 쓰는 에이전트(Claude Code 등)를 깐다.
2. **psmux** 를 깐다: `winget install marlocarlo.psmux`(관리자 권한 불필요). `psmux`·`tmux`·`pmux` 명령이 생기고,
   새 터미널을 열어야 잡힌다. `psmux -V` 가 버전을 찍으면 된다.
3. 받는다: `git clone https://github.com/homofuturuslab/meowffice.git` → `cd meowffice`
4. 점검: `python tools\wincheck.py` — 냥피스가 쓰는 tmux 명령을 psmux 에 하나씩 해 보고 OK / FAIL 을 찍는다.
5. 화면만 먼저 보기: `python server.py --demo` → 브라우저에서 http://127.0.0.1:8765/
6. 진짜로 쓰기: 에이전트를 psmux 세션 안에서 띄우고(`psmux new -s main` → 그 안에서 `claude`) `python server.py`.
7. 로그인 때 자동 시작: `python server.py --install`(시작프로그램 폴더에 `Meowffice.vbs`). 바탕화면 아이콘:
   `python server.py --app`(독립 창으로 여는 `Meowffice.lnk`). 에이전트 연결: `python mcp_server.py --install claude`.

## How it works

Meowffice only ever talks to tmux through `tmux_io.py` (argv lists, no shell strings). On Windows the same calls go to
**psmux**, a native multiplexer (ConPTY) that speaks the tmux command language. `tmux_io.py` looks for `psmux`, then
`tmux`, then `pmux` on `PATH`, then for a portable copy in a `psmux` folder next to the Meowffice folder
(`..\psmux\psmux.exe`); set `MEOWFFICE_TMUX=C:\path\to\psmux.exe` to choose one yourself.

| Area | macOS / Linux | Windows |
|---|---|---|
| Sessions, screen, typing | tmux | psmux through the same tmux commands |
| Which CLI runs in a session | foreground processes on the pane's tty (`ps`) | process tree below the pane's shell (`winsys.py`: Toolhelp snapshot, command lines from `NtQueryInformationProcess`, cached 5 s) |
| "Is that pid alive" | `os.kill(pid, 0)` | `OpenProcess` + `GetExitCodeProcess` (**`os.kill(pid, 0)` terminates a process on Windows**, so it is never called there) |
| CPU / RAM on the wall monitors | `ps`, `vm_stat`, `/proc` | `GetSystemTimes`, `GlobalMemoryStatusEx`; no GPU |
| Process popup | `ps` | `GetProcessTimes` + `K32GetProcessMemoryInfo` per process, CPU measured between two calls (0.3 s on the first) |
| Wake / sleep commands in office.json | `/bin/sh -c` | `cmd.exe /d /s /c` (write `powershell -NoProfile -Command "..."` for PowerShell) |
| "Delete completely" | Trash | Recycle Bin (`SHFileOperationW`), else `~/.meowffice/trash` |
| `--install` | launchd / systemd --user | `Meowffice.vbs` in the Startup folder (hidden, `pythonw`), not restarted if it stops |
| `--app` | `Meowffice.app` / `.desktop` | `Meowffice.lnk` on the Desktop: opens Meowffice in its own window (Chrome or Edge `--app`), starting it first if needed |
| Text encoding | UTF-8 | every child process is read as UTF-8; stdout/stderr are switched to UTF-8 at start |

Files live in the same places: `%USERPROFILE%\.meowffice` (data) and `office.json` next to `server.py` or in
`%USERPROFILE%\.config\meowffice\`.

## Checked on Windows (psmux 3.4.0)

- **Target `=NAME:`** works for has-session, send-keys, capture-pane, display-message, resize and copy-mode, but
  **not for `kill-session`** (psmux reports the session "still present after 5s"). `tmux_io.kill_session()` therefore
  uses the plain name on Windows.
- **`load-buffer -`** reads standard input; pasted Korean/Japanese text arrives intact.
- **Format variables, `capture-pane -e -J -S`, `copy-mode -e`, `send-keys -X -N n scroll-up`, `resize-window`**: OK.
- **Matching Claude Code to its session**: under psmux Claude Code writes `"tmux": "NAME:@1.%1"` in
  `~/.claude/sessions/<pid>.json`, and the transcript is where `transcripts.transcript_path()` expects it (a path with
  non-ASCII characters such as a Korean user name is folded to `-` the same way). Chat view and idle state work.

- **Colours and dim text**: psmux 3.4's `capture-pane -e` keeps 16/256/true colour, bold and dim, but writes
  combined codes (`ESC[0;2m`, `ESC[0;38;5;246m`) where tmux writes `ESC[2m`. `menus.split_dim()` now reads every SGR
  parameter, so Claude Code's greyed suggestion in an empty input box is recognised in both forms (before this, the
  page took it for typed text and held every message back).
- **`NO_COLOR`**: psmux copies the environment of whoever creates a session (and its global environment comes from
  whoever started the psmux server). If that shell had `NO_COLOR=1` (Claude Code's own shell tool sets it), the
  programs in those sessions print no colours at all: the terminal view is black and white. Fix:
  `psmux set-environment -g -u NO_COLOR` and restart the programs. Without any colour code on screen,
  `tmux_io.capture_raw()` still tells the suggestion apart by the cursor sitting right after `❯ ` (known limit:
  typed text with the cursor moved to the start by Home is then taken for a suggestion).
- **Checked in the page** (Playwright, app window): city → office, chat view and sending (Korean, two lines),
  approval prompt buttons (No → the tool call is refused), right-click agent menu (rename, copy
  `tmux attach -t …` — winget's psmux also installs a `tmux` alias, so the copied command works), CPU/RAM popup,
  settings shared across devices (animals, city theme, dark mode, language), meeting room with two Claude Code
  sessions (answers, closing note, minutes by an attendee, `.md`), "Delete completely" (session closed, record folder
  to the Recycle Bin, work folder kept). Office editing (`office.json`): add/rename/delete a room, room theme,
  "Move to floor", drag an agent into a room or the lounge, floor rename/move up/down/add above/basement/pin/delete,
  resident concierge; the layout is the same after a server restart.
- **MCP server** (`mcp_server.py --setup / --install claude|agy`): on Windows `python3` is often only the Microsoft
  Store stub in `WindowsApps`, which starts nothing, so the command registers the full path of the Python that ran it
  (`python.exe`) and quotes for cmd/PowerShell. Checked: `claude mcp get meowffice` → Connected, `agy mcp list`
  → enabled, the skill is written, 16 tools over stdio, an edit reaches the running server within its ~3 s check.
- **Typing speed in the terminal view**: each psmux call costs ~30-45 ms (tmux on macOS: a few ms), so a key went
  through several calls and a queue of one request per key; typing showed up close to a second late. Now the page
  merges keys typed while a request is on its way and reads the screen as soon as the input has arrived; on Windows
  `tmux_io` sends a whole input in one psmux call (`;`-chained, skipping the copy-mode check while the last screen
  read, at most 2 s old, saw none) and reads the screen in one call. Measured: key to screen ~0.2-0.3 s after the
  last key of a fast burst.
- **Cursor**: psmux 3.4 always reports `cursor_flag` 0, so on Windows the terminal view shows the cursor unless the
  view is scrolled back (a full-screen program that hides its cursor still gets one drawn).
- **`--install`** checked after a real login: the Startup script starts the server (hidden `cmd` + `pythonw`). While a
  server started by `--open` (the desktop icon) is running, `~\.meowffice\server.log` is held open, so a second copy
  started by the script cannot open its log and exits; the running one keeps serving.
- **`--open` from inside a psmux/tmux session** no longer makes the server hide that session: the detached server
  does not inherit `TMUX`/`TMUX_PANE`.
- **PATH after installing things**: programs started inside psmux keep the PATH the psmux server had when it
  started. After installing Node, Tailscale and so on, close all psmux sessions (or `psmux kill-server`) once.

## Antivirus note

Some antivirus products (seen: AhnLab Safe Transaction, "Execution/MDP.Powershell.M2514", fileless detection) flag
scripted `powershell.exe` calls. Meowffice itself no longer starts PowerShell: process command lines and the process
popup use Windows API calls through `ctypes` (`winsys.py`). PowerShell runs only if you write it into a wake/sleep
command in `office.json`. Tools around Meowffice (Claude Code's own shell tool, installers) may still trigger such
detections.

## Not confirmed yet

6. **Reading states from the screen** (`judge.py`) assumes the Claude Code screen looks the same as on macOS. Idle
   after a reply was right; working, permission prompts and errors were not checked yet.
7. **agy / Antigravity sessions**: without `lsof`, an agy started without `--conversation <id>` is matched by the
   byte-range lock it holds on `presence\<id>.lock` and the folder named for it in `cache\last_conversations.json`
   (or the only held lock when one agy runs). Checked with one agy; two agy sessions in the same folder are not.
8. **`--install` restart**: the Startup script is not restarted if the server stops.
9. The Homebrew formula is not adapted to Windows.

## Remove

`python server.py --uninstall` deletes the Startup script. Delete the folder and `%USERPROFILE%\.meowffice` to remove
everything else. Nothing is written to the registry.
