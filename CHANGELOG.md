# Changelog

## v2.0.1 — 2026-12-31

- Meoworld as an iPhone home-screen app: cars, cats and street furniture were drawn lower than the street they stand on. They now line up with the picture behind them.

## v2.0.0 — 2026-12-31

- **Meoworld**, a second mode next to the office: a globe with 21 cities, a map for each, and landmarks you can step into, with local time and real weather. Your agents live there as cats and move between cities every few hours. Switch in Settings → Mode; each device remembers the mode it used last.
- **Messenger** in Meoworld: a list of your agents and their chats, several windows on a computer (move, resize, tile, cascade), full screen on a phone. Rename a session from its info window; the battery button shows what is left of Claude Code, Codex and agy limits.
- **Gather 'round / Scatter**: call every agent to one city, on all your devices.
- **Meowffice Tower**: an office building inside Meoworld with its own floors and seats, saved apart from the office's.
- One server, one address: `/` opens the mode used last, `/meowffice/` is the office, `/meoworld/` the world. Old addresses keep working.
- Chat: Codex conversations show as bubbles (macOS and Linux; on Windows Codex keeps the terminal view), and Codex can join a meeting.
- Chat: videos and sound files that agents send, or that you attach, play in the bubble. Pictures up to 100 MB can be attached (was 10 MB).
- Chat: the picture viewer has zoom buttons; four windows tile as 2 × 2; the battery button shows remaining limits as bars.
- Fixed: "type your own answer" did not open with newer Claude Code versions, and a `claude -p` run started from a session replaced that session's chat.
- Windows: while Claude Code works, the live card no longer mixes earlier lines into a command's output.
- iPhone home-screen app: the page starts below the status bar. Remove the icon and add it again to get this.

## v0.4.1 — 2026-12-19

- **Travellers**: if you run Meowffice on more than one computer in your tailnet, the agents awake on the others can sit in a **travellers' room** in this office, named "<agent> · <computer>". Click one to chat with it as with your own agents; the chat goes through this server, to the addresses you list under `annexes` in `office.json` only. Two choices in **Settings → Travellers**: *show the agents of my other computers' offices in the travellers' office* (on) and *show this computer's agents in my other offices* (off until you turn it on). With the second off, other offices are refused. The room is made the first time it is needed, just above the lowest floor; travellers are never passed on, so two offices showing each other do not multiply.
- Chat: a `/command` and what it printed now show as bubbles, kept or dropped the way Claude Code's own transcript keeps them (so `/compact` stays, `/usage` does not).
- Chat: the live bubble no longer flickers while the dot of a collapsed "Calling … (ctrl+o to expand)" line blinks.
- Chat with agy: one-character messages are read, and `/compact` draws a "Conversation compacted" line.
- Chat: on a phone with a real keyboard attached, Enter sends; ↑ / ↓ keep walking the agent's history while the box shows a recalled message.
- Desktop chat windows stop above the agent bar when maximised, tiled or dragged down; the tile button moved.
- Windows: PowerShell (`PS C:\dir> `) and cmd (`C:\dir>`) prompts cut a shell's screen into one bubble per command, and an idle shell shows "Waiting".
- Small hardening: the MCP server only talks to an `http(s)` office address; change-detection hashes are marked as not for security.

## v0.4.0 — 2026-12-14

- **Gadgets**, a third kind of thing next to agents and bots: something an agent works with while you talk. The first one is a **3D viewer**. List a `.glb` model under `gadgets` in `office.json` and a small monitor stands in that room; drag it onto an agent's desk (or click it, or use **Open with a gadget** in the agent's menu) and the model opens above that agent's chat. Drag to turn, wheel or pinch to zoom, right-drag or two fingers to move; a 360° picture can be the sky and the light, and one viewer can hold up to 12 models ("scenes"). View only. Only the listed files are served, and three.js (MIT, in `web/vendor`) is loaded only when a viewer is opened.
- **Bots** stay as they are and now sit beside gadgets in the README: any script that writes a small status file (`{"state": "running|idle|failed|rest", "title": "…", "at": <unix time>}`) shows up as a machine in its room (arcade cabinet, mail sorter, server …), with a mark when it fails. List it under `bots` in `office.json`.
- Desktop chat windows have a **full view** button left of minimise (a double click on the window's header does the same); once more and the window is back at its place and size.
- On a phone-sized touch screen the Return key in the chat box always makes a new line (the paw button sends); before, it depended on whether the on-screen keyboard was detected. Ctrl/⌘+Enter still sends.
- Fixed: the chat jumped while pictures or videos in it were loading; it now keeps the bottom (or the place you are reading) as they take their size, and a picture keeps its size through redraws.
- Windows: a portable psmux in a `psmux` folder next to the Meowffice folder is found without `PATH` (for PCs with no installer access).
- Fixed: `--install` forgot `MEOWFFICE_TMUX`, so a server started at login could not find a tmux / psmux chosen that way.
- Fixed: agents could end up drawn behind their chair backs after an idle agent started a walk on a floor that was not shown.

## v0.3.1 — 2026-12-06

- macOS: the service that `--install` (and `brew services`) registers now runs as an interactive process (`ProcessType` `Interactive`), so the office keeps answering while something heavy uses every core. Run `python3 server.py --install` again (or `brew services restart meowffice`) to pick it up.

## v0.3.0 — 2026-12-06

- New office, **Toyffice**: toy figures, wind-up robots, teddy bears, rubber ducks, piggy banks, sock monkeys, patchwork bunnies and block buddies (Settings → Office animals).
- Four more places outside: **Cairo**, the **Amazon rainforest**, the **Savanna** and **Toy Town** (Settings → City theme).
- The 4× pixel-art setting is now **HD**: the same sprites with smooth edges, rounded corners, a thinner tinted outline and light shading, rounder eyes, and small details drawn at full resolution: a collar, a striped tie and a chest pocket on the shirt, a square mug on the desk. Cats also get a softer head outline, rounder ear tips, whiskers and finer tabby stripes on the forehead and cheeks. Pick it in Settings → Pixel art; 1× and 2× keep their look.
- Tabby cats now come with one of four forehead patterns (or none), and tabbies have stripes on their back when they sleep.
- When it rains in Nyan City, the pedestrians carry umbrellas or wear hooded raincoats with rain boots.
- New **Christmas town** theme, "Merry Meowffice" (Settings → City theme): a snowy Christmas town where the office itself is a giant decorated fir with rows of little windows under its boughs and a door in the trunk, Santa's sleigh crossing the sky behind a red-nosed reindeer, and strings of lights in every room. While it is on, the animals dress up (Santa hats and suits, antlers with a red nose, elf outfits, scarves) and the concierge is Santa.
- The HD setting also redraws the Christmas tree office and the town tree at full resolution.
- **Favourite agents**: pin an agent from its menu (★) and its face stays in a strip at the top of the office, with a dot for its state; click it to open the chat. Favourites are saved in `office.json`, so every device shows the same ones. They replace the pinned floors; the floor list and the 1–9 keys stay.
- **Accessories**: each agent can wear glasses, hats, bows, headphones and more (agent menu → Accessories).
- **Pictures on the wall**: list image files under a room in `office.json` (`"pictures": ["~/a.png", …]`, up to 6) and they hang on that room's wall. Only the listed files are served.
- **Tokens left**: the battery key in the chat now shows the agent's usage limits as bars without leaving the bubble view (it still types `/usage` into the agent's terminal and closes that screen again).
- On a desktop the meeting room is a window like the chat windows: move, resize, minimise, tile and cascade it with the others.
- Images in an agy reply (a `file://` link or a path to an existing image) show as pictures in the chat; the picture viewer has previous / next.
- On Android the chat's picture button asks "Take a photo / Choose pictures".
- The exercise poses (jumping jacks, stretch, yoga, push-up) have arms that grow from the shoulders.
- Fixed: chat pictures were downloaded again on every redraw and could fail to show; they may now be cached for 10 minutes.
- Fixed: on a busy machine an agy chat could flip to "no conversation" when `ps` or `lsof` timed out; the last known conversation is kept. On Linux the conversation is found through `/proc` (no `lsof` needed).
- Fixed: a short network drop on a phone showed "connection lost"; it now takes 8 seconds of failures.
- Fixed (Linux): restarting the systemd user service no longer kills the tmux server it started (`KillMode=process`).
- Windows: an agy started without `--conversation` is now matched to its conversation (the lock it holds in `presence\` and the folder it runs in), so its chat view works; image paths such as `C:\....png` in its replies show as pictures.
- Fixed: a chat window opened on a plain shell kept the chat button hidden after Claude Code or agy was started in that session; the button now appears (and hides again when the agent quits) without reopening the window.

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
