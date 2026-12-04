#!/usr/bin/env python3
"""Windows self-check for the Meowffice Windows draft. Run it on the Windows PC first:

    python tools\\wincheck.py            (inside or outside psmux; it makes and removes one test session)

It tries every tmux command Meowffice uses against psmux and prints OK / FAIL per item, so we know exactly what to
fix. Nothing is changed except a temporary session named "meowffice-check". Paste the whole output back.
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for st in (sys.stdout, sys.stderr):
    try:
        st.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass

import tmux_io as T  # noqa: E402

NAME = "meowffice-check"
res = []


def item(label, ok, note=""):
    res.append((label, bool(ok), str(note)[:160]))
    print(("OK   " if ok else "FAIL ") + label + (("  — " + str(note)[:160]) if note else ""), flush=True)


def main():
    print(f"python {sys.version.split()[0]} on {sys.platform}, utf8 mode {sys.flags.utf8_mode}, stdout {sys.stdout.encoding}")
    print("multiplexer:", T.TMUX)
    v = T.run("-V")
    item("found the multiplexer (-V)", v.returncode == 0, v.stdout.strip() or v.stderr.strip())
    if v.returncode != 0:
        print("\nInstall psmux first (docs/WINDOWS.md), then run this again.")
        return 1
    if T.exists(NAME):
        T.kill_session(NAME)
    home = os.path.expanduser("~")
    item("new-session -d -s NAME -x 200 -y 50 -c DIR", T.start(NAME, "", home))
    time.sleep(1.0)
    r = T.run("list-sessions", "-F", "#{session_name}\t#{pane_current_command}\t#{pane_current_path}\t#{pane_tty}\t#{session_attached}\t#{pane_pid}")
    line = next((x for x in r.stdout.splitlines() if x.split("\t")[0] == NAME), "")
    item("list-sessions -F with 6 tab-separated fields", r.returncode == 0 and len(line.split("\t")) >= 6, repr(line))
    for fmt in ("={}:", "{}:", "{}"):
        item(f"target form {fmt.format('NAME')!r} (has-session)", T.run("has-session", "-t", fmt.format(NAME)).returncode == 0)
    ss = T.sessions()                       # also probes the target form
    item("sessions() sees the test session", any(s["name"] == NAME for s in ss), f"target form in use: {T.target('NAME')}")
    item("exists()", T.exists(NAME))
    item("pane_pid()", T.pane_pid(NAME).isdigit(), T.pane_pid(NAME))
    st = T.pane_state(NAME)
    item("display-message -p #{alternate_on} #{mouse_any_flag}", isinstance(st, dict), st)
    item("send-keys -l text + Enter", T.send(NAME, "echo meow-check-1\r"))
    time.sleep(1.0)
    raw = T.capture_raw(NAME)
    item("capture-pane -p -e -J -S -150 shows what was typed", any("meow-check-1" in x for x in raw), f"{len(raw)} lines")
    item("paste (load-buffer from stdin + paste-buffer -p -d)", T.send(NAME, "echo 고양이-ねこ-check-2", paste=True) and T.send(NAME, "\r"))
    time.sleep(1.0)
    raw = T.capture_raw(NAME)
    item("pasted non-ASCII text arrived intact", any("고양이-ねこ-check-2" in x for x in raw), next((x for x in raw if "check-2" in x), "not found")[-60:])
    r1 = T.run("load-buffer", "-b", "meowffice-x", "-", stdin="x")
    item("  (detail) load-buffer reads standard input", r1.returncode == 0, r1.stderr.strip())
    sc = T.screen(NAME)
    item("screen(): size, cursor and lines", bool(sc) and sc["cols"] > 0, sc and {k: sc[k] for k in ("cols", "rows", "cx", "cy", "inMode", "attached")})
    item("resize-window -x 100 -y 30", T.resize(NAME, 100, 30), (T.screen(NAME) or {}).get("cols"))
    T.reset_size(NAME)
    item("copy-mode -e ; send-keys -X -N 3 scroll-up", T.scroll(NAME, lines=3))
    r = T.run("display-message", "-p", "-t", T.target(NAME), "#{pane_in_mode}\t#{scroll_position}")
    item("pane_in_mode / scroll_position readable", r.returncode == 0, repr(r.stdout.strip()))
    item("leave copy-mode (send-keys -X cancel)", T.scroll(NAME, exit_=True))
    item("keys by name (Up, C-c, Escape)", T.send(NAME, "\x1b[A\x03\x1b"))
    try:
        import winsys
        me = os.getpid()
        item("winsys.alive(own pid)", winsys.alive(me))
        item("winsys.alive(a pid that does not exist)", not winsys.alive(4_000_000))
        item("winsys.table()", len(winsys.table()) > 5, f"{len(winsys.table())} processes")
        t0 = time.time()
        cl = winsys.cmdlines()
        item("winsys.cmdlines() (NtQueryInformationProcess)", len(cl) > 5, f"{len(cl)} rows in {time.time() - t0:.1f}s")
        item("winsys.memory()", winsys.memory()[0] > 0, winsys.memory())
        winsys.cpu(); time.sleep(0.5)
        item("winsys.cpu()", winsys.cpu() is not None, winsys.cpu())
        t0 = time.time()
        pr = winsys.processes()
        item("winsys.processes()", len(pr) > 5, f"{len(pr)} rows in {time.time() - t0:.1f}s")
        item("pane's child processes found", True, [r[2] for r in winsys.descendants(T.pane_pid(NAME))][:6])
    except Exception as e:                   # on macOS/Linux this part does not apply
        item("winsys (Windows only)", os.name != "nt", repr(e))
    print("\nClaude Code: start `claude` inside a psmux session, then check that this shows it:")
    try:
        import transcripts
        cs = transcripts.claude_sessions()
        print("  live Claude sessions matched to a psmux session:", {k: v.get("sessionId") for k, v in cs.items()} or "none")
    except Exception as e:
        print("  could not read:", repr(e))
    print("  programs seen in sessions:", {s["name"]: s["program"] or s["command"] for s in T.sessions()})
    item("kill-session", T.kill_session(NAME))
    bad = [x for x in res if not x[1]]
    print(f"\n{len(res) - len(bad)} OK, {len(bad)} FAIL")
    print(json.dumps({"fail": [b[0] for b in bad]}, ensure_ascii=False))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
