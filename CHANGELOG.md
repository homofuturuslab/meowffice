# Changelog

## Unreleased

## v0.2.0 — 2026-12-04

- **Windows:** Meowffice now runs on Windows 10/11 directly, through [psmux](https://github.com/psmux/psmux) (a tmux-compatible multiplexer; `winget install marlocarlo.psmux`). Processes, CPU/RAM, the Recycle Bin, `--install` (Startup folder), `--app` (desktop shortcut) and the MCP setup use Windows' own ways; macOS and Linux are unchanged. `python tools\wincheck.py` checks psmux; see [docs/WINDOWS.md](docs/WINDOWS.md). WSL2 still works too.
- Typing in the terminal view shows up sooner: keys typed while an earlier one is on its way go together, and the screen is read as soon as they arrive.
- The greyed suggestion in Claude Code's empty input box is recognised in every colour-code form, so the page no longer mistakes it for typed text.
- `mcp_server.py --install` registers the full path of the Python that ran it on Windows, where `python3` is often only a Store shortcut.
- Fixed: renaming a room saved the new name, but the name plate kept the old one until something else in the office changed.

## v0.1.1 — 2026-12-03

- The **!** over a finished agent is now a speech bubble with the closing sentence of its reply, and a waiting agent shows its question and choices. Closing a bubble (or opening the chat) closes it on every device.
- Meeting room speech bubbles stay within their desk.
- Meeting records read like a group chat: each agent's face and a bubble, your notes on the right.
- When a meeting closes, one agent (the agent moderator, or the first to answer) writes the minutes as a Markdown document. It shows above the record and can be saved; pick the writer or turn it off when starting a meeting.
- Fixed: when tmux was briefly too busy to list its sessions, every agent was shown asleep and then awake again. The last good list is now kept for up to two minutes.
- Fixed: the tape recorder now lists past meetings while a meeting is running, opens even when the meeting engine is busy, and says so when the records cannot be loaded.
- Fixed: minutes that were still being written are no longer lost when the server restarts.
- Fixed: when another message reached an attendee during a meeting, its reply to that message was added to its meeting answer (and to the minutes). Only the first answer is read now, and the record says when that happened.
- Fixed: past meetings started in the same minute are listed in time order.
- Fixed: changing a room's theme from its menu now redraws the room at once (it used to wait for the next change in the office).

## v0.1.0 — first public release

Meowffice turns the AI coding agents in your tmux sessions into a pixel-art cat office you can watch and answer from a browser or a phone.

**The office**
- Finds Claude Code, Antigravity (agy), Codex, opencode and shell sessions in tmux and seats each one at a desk.
- Shows who is working, waiting, asleep, needs a decision (**?**), has a report (**!**) or hit an error (✕).
- Rooms stack into floors of a tower; a minimap scrollbar and floor buttons move between them.
- Idle cats leave their desks and wander; off-duty ones nap on the lounge sofas.
- Bots (any script that writes a small JSON status file) appear as machines; wall monitors show CPU, GPU and memory.
- Five casts: cats, dogs, a mixed zoo, dinosaurs and sea creatures, each with its own city.

**Talking to agents**
- Chat bubbles or the real terminal for every session; switch with one button.
- Permission prompts and multiple-choice questions become buttons.
- Paste or drop up to 4 images; save images from the chat on a phone.
- Scroll up for older messages; scroll the terminal with the wheel or a finger.
- On-screen keys (esc, tab, arrows, ^C …) and direct Korean / Japanese typing on phones.

**Nyan City**
- A title screen with a street, taxis, walking cats, real weather and a day–night sky; tap the tower to enter.

**Arranging**
- Drag cats, rooms and floors; right-click (long-press on phones) for names, outfits, fur, room themes and more.
- A built-in MCP server lets agents decorate the office themselves.
- Wake a sleeping agent from its menu, or by dragging it to a room, with a command you set in office.json.
- Agents can set the office up themselves: a guide for agents (AGENT_GUIDE.md, the `office_guide` tool, an installable skill), `mcp_server.py --install claude|agy|codex|opencode`, new tools `theme_set` and `concierge_set`.
- Basement floors (B1, B2 …) below the lobby, added by hand.
- A fixed lobby on 1F with a concierge NPC that can be linked to a resident agent.
- Put a running agent to sleep from its menu, or by dragging it to the lounge (closes its tmux session, or runs your own sleep command).

**Setup**
- Python 3.9+ standard library only, plus tmux. `python3 server.py --demo` needs neither tmux nor agents.
- `--install` starts it at login (launchd on macOS, systemd on Linux). Homebrew formula included.
- Meeting room: ask several agents the same question once, with a moderator's summary; attendees gather with speech bubbles, and a tape recorder keeps the records.
- "Delete completely" in an agent's menu closes its session, forgets its settings and moves its conversation record to the Trash.
- `--app` makes a launcher icon (Meowffice.app, or a .desktop entry); it starts Meowffice if needed and opens it in a window of its own.
- Listens on 127.0.0.1 only; Tailscale Serve or a token for other devices.
- English, 한국어, 日本語; light and dark; look-and-feel settings shared across your devices.
