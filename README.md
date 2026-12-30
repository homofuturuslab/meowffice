# Meowffice 🐾

**A pixel-art office for the AI coding agents running in your tmux sessions.**
Every tmux session running Claude Code, Antigravity (agy), Codex, opencode or a plain shell becomes an animal at a
desk. Tap an animal to read its chat, answer its questions with buttons, or type straight into its terminal, from
your computer or your phone.

[한국어](README.ko.md) · [日本語](README.ja.md)

![The main office screen](docs/screenshots/office-main.png)

Every tmux session shows up as an animal. Open one to see its terminal. Once an agent is running in it, you can
switch between the terminal view and the chat view.

| A plain tmux session | Claude Code started in it | The agent at work, in the terminal view | The same agent in the chat view |
|---|---|---|---|
| ![A plain tmux session](docs/screenshots/flow-1-shell.png) | ![Claude Code started in the session](docs/screenshots/flow-2-claude.png) | ![The agent at work in the terminal view](docs/screenshots/flow-3-working.png) | ![The same agent in the chat view](docs/screenshots/flow-4-chat.png) |

| Nyan City | Aquaffice, under the sea | Dinoffice in Aqua City | The office on a phone |
|---|---|---|---|
| ![Nyan City](docs/screenshots/city-cat.png) | ![Aquaffice, under the sea](docs/screenshots/city-aqua.png) | ![Dinoffice in Aqua City](docs/screenshots/city-dino.png) | ![The office on a phone](docs/screenshots/office-phone.png) |

## Contents

- [Why](#why) · [Meoworld](#meoworld) · [Highlights](#highlights) · [Quick start](#quick-start) · [What it recognises](#what-it-recognises)
- [Six offices](#six-offices) · [Thirteen cities](#thirteen-cities)
- [Let your agents set it up (MCP)](#let-your-agents-set-it-up-mcp)
- [Using the office](#using-the-office): [states](#reading-it-at-a-glance), [chat](#talking-to-an-agent), [the building](#the-building), [wake and sleep](#wake-and-sleep), [settings](#settings)
- [office.json](#officejson) · [Command line](#command-line)
- [From your phone](#use-it-from-your-phone-tailscale) · [Security](#use-it-from-other-devices--safely) · [Your data](#your-data)
- [Troubleshooting](#troubleshooting) · [What is tested, reporting bugs](#what-is-tested-and-telling-us-about-bugs) · [How it works](#how-it-works) · [Building it together](#building-it-together) · [What may come next](#what-may-come-next) · [Sponsoring](#sponsoring) · [Credits](#credits) · [License](#license)

## Why

Rows of black terminal windows felt bleak, so I turned my agents into cute animals sitting in an office, nya.
Seeing at a glance who is working, who is resting and who is waiting for me turned out far handier than I expected.

## Meoworld

New in 2.0: your agents can leave the office. **Meoworld** is a second way to see the same agents, as cats scattered
over a globe with 21 cities.

![Meoworld: a globe with 21 cities](docs/screenshots/meoworld-globe.png)

| Times Square, New York | Lotte World Tower, Seoul | Harbour Bridge, Sydney |
|---|---|---|
| ![Times Square, New York](docs/screenshots/meoworld-times-square.png) | ![Lotte World Tower, Seoul](docs/screenshots/meoworld-seoul.png) | ![Harbour Bridge, Sydney](docs/screenshots/meoworld-sydney.png) |

- **Switch** in **Settings → Mode** (the first item, in both modes). Each device remembers the mode it used last, and
  http://127.0.0.1:8765/ opens it. The addresses are `/meoworld/` and `/meowffice/`.
- **Globe → city → landmark.** Tap a city to open its map, drawn from OpenStreetMap, then a landmark to step into the
  street. Each city has its own local time and real weather.
- **Your agents travel.** Every few hours each one stays or moves to another city. What a cat does out there (working,
  playing, napping) is only for show. **Gather 'round** calls everyone to one city, and **Scatter** sends them off again.
- **Messenger.** Chat with any agent without leaving the globe: several windows on a computer, full screen on a phone.
  Pictures, videos and sound files play in the chat, and you can rename a session from its info window.
- **Meowffice Tower** is an office building of its own inside Meoworld. Its floors and seats are kept apart from your
  real office's.
- Meoworld speaks English, 한국어, 日本語 and Español. In Meoworld everyone is a cat.

## Highlights

- **Two ways to look.** The office, floor by floor, or [Meoworld](#meoworld), with your cats spread over 21 cities.
- **Answer from your phone instead of just watching.** Read the chat, press a button to answer a permission prompt,
  pick an answer to a multiple-choice question, or type into the terminal.
- **Built on tmux, for four agent programs.** Claude Code, Antigravity (agy), Codex and opencode sit side by side with
  plain shells, whatever editor you use. Nothing is installed into the agents.
- **Six offices.** Meowffice (cats), Bowffice (dogs), Zooffice (everything), Dinoffice (dinosaurs), Aquaffice (sea
  creatures) and Toyffice (toys): 23 kinds of animal and eight toys, each with its own body, walk and sleeping pose.
- **Thirteen cities outside.** Manhattan, Tokyo, Seoul, Paris, London, Rome, Los Angeles, Chicago, Cairo, the Amazon
  rainforest, the savanna, Aqua City under the sea, and a Toy Town built of bricks, with real local weather and a sky that follows the time of day. For the holidays there is the **Christmas town** ("Merry Meowffice"): a snowy
  town with a big Christmas tree, lights in every room and everyone in costume.
- **Your agents can set it up themselves.** Meowffice comes with an MCP server, a guide for agents and a one-line
  install for each agent program. Say "set up my Meowffice" and they seat, name and dress everyone.
- **Gadgets.** Put a 3D viewer on an agent's desk and a `.glb` model opens above its chat, so you can turn it and
  zoom in while you talk about it.
- **Travellers.** Run it on more than one computer and the agents of the others can sit in a travellers' room here,
  ready to chat. You choose, on each computer, whether to see the others and whether to be seen.
- **Wake and sleep.** Drag a sleeping agent into a room to start it again, or drag a running one to the lounge to put
  it to sleep.
- **English, 한국어, 日本語.** The interface comes in all three. The code is standard-library Python and plain
  JavaScript, so there is nothing to `pip install` and no build step.

## Quick start

You need macOS, Linux or Windows 10/11, **Python 3.9+** and **tmux** (on Windows, **psmux**: see
[Windows](#windows) below).

```bash
git clone https://github.com/homofuturuslab/meowffice.git
cd meowffice
python3 server.py --demo      # a made-up office, no tmux needed
```

Open http://127.0.0.1:8765/ to look around. To see your real agents, run the server without `--demo`:

```bash
python3 server.py             # reads your tmux sessions
```

Start your agents in tmux as usual (for example `tmux new -s coder`, then `claude` inside it), and they appear at
desks.

| To do this | Use |
|---|---|
| Start it at login | `python3 server.py --install` (macOS launchd · Linux systemd --user; undo with `--uninstall`) |
| A launcher icon | `python3 server.py --app` makes `Meowffice.app` in `~/Applications` (or `--app ~/Desktop`; drag it to the Dock). Clicking it starts Meowffice if needed and opens it in a window of its own. Linux gets a `.desktop` entry. |
| Let your agents arrange it | `python3 mcp_server.py --install claude` (or `agy`, `codex`, `opencode`) |
| Open it like an app | Chrome / Edge: the install button in the address bar · Safari: File → Add to Dock · iPhone: Share → Add to Home Screen |
| Use it from your phone | `tailscale serve --bg 8765`, then Settings → Phone access |

`--install` keeps the `--port`, `--host` and `--config` options you give it. The log is at `~/.meowffice/server.log`.

### Windows

Meowffice runs on Windows directly through [psmux](https://github.com/psmux/psmux), a tmux-compatible multiplexer
(it also installs `tmux` as a command). In PowerShell or Windows Terminal:

```powershell
winget install marlocarlo.psmux     # open a new terminal afterwards
git clone https://github.com/homofuturuslab/meowffice.git
cd meowffice
python tools\wincheck.py            # checks that psmux answers the way Meowffice needs
python server.py
```

Start your agents in psmux sessions (`psmux new -s coder`, then `claude` inside it). `python server.py --install` adds
a script to the Startup folder, `--app` puts a shortcut on the Desktop that opens Meowffice in a window of its own, and
`python mcp_server.py --install claude` connects your agents. Details and known limits:
[docs/WINDOWS.md](docs/WINDOWS.md). WSL2 also works: run everything inside WSL and open the page in your Windows browser.

## What it recognises

Meowffice checks your tmux sessions every few seconds. Nothing is installed into the agents.

| Program in the session | Found by | Chat bubbles | Terminal view | State |
|---|---|---|---|---|
| **Claude Code** | process name | yes, read from its transcript in `~/.claude` | yes | from the transcript and the screen: working, waiting, permission prompt, question, error |
| **Antigravity (agy)** | process name | yes, read from its conversation file | yes | from the screen |
| **Codex** | process name | yes (not on Windows), read from its session file in `~/.codex` | yes | from the screen |
| **opencode** | process name | no | yes | from the screen |
| anything else (a shell) | — | no | yes | working while the screen changes |

- Each session is one agent. The tmux session name is its ID, and you can give it a display name.
- To keep a session out of the office, add it to `"ignore"` in office.json or hide it from its menu.
- **The office manager is there from the start.** When the server starts, it opens one empty tmux session named `office-manager` (a shell in your home folder) and seats it in the top room. Open it, switch to the terminal view and start `claude`, `agy`, `codex` or `opencode` there. If you close the session it sleeps in the lounge, and waking it opens a new empty shell. It is an ordinary agent: rename it, move it, change its look, or choose **Remove from office…** in its menu to drop it for good.
- Agents listed in office.json that have no live session are drawn asleep in the lounge.

## Six offices

You choose both the office and the city in Settings:

<img src="docs/screenshots/settings-themes.png" alt="The office animals and city theme options in Settings" width="320">

To change the animals, go to **Settings → Office animals**. Every device follows within a few seconds, and the product
name on screen changes to match.

| Office | Who works there | Variety |
|---|---|---|
| **Meowffice** | Cats | six coats (cheese, mackerel, calico, tuxedo, black, white) combined with ear, forehead, eye and muzzle shapes, for about 290 different cats |
| **Bowffice** | Dogs | shiba, jindo, corgi, beagle, golden retriever, black lab, dalmatian |
| **Zooffice** | Everyone together | all 23 kinds below, a different one for each agent |
| **Dinoffice** | Dinosaurs | T-rex, triceratops, stegosaurus, brachiosaurus, pterodactyl, raptor, in two colours each |
| **Aquaffice** | Sea creatures | octopus, fish, shark, crab, jellyfish, seal, penguin, turtle, whale, pufferfish, in two colours each |
| **Toyffice** | Toys | teddy bear, tin robot with a wind-up key, rubber duck, piggy bank, plush bunny, sock monkey, building-block buddy, little plastic toy person, in three colours each |

Each agent's animal and colour are derived from its session name, so it looks the same on every device and after
every restart. To choose them yourself, right-click the agent (long-press on a phone) and pick an animal, coat or
outfit.

**Every animal has its own body.** None of them is just an animal head on a generic shirt-and-legs torso:

| Animal | Body | On land | In Aqua City |
|---|---|---|---|
| Cat, dog, rabbit, bear, panda, fox, raccoon | shirt, arms, legs, a tail from the hip | walks | walks in diving gear |
| T-rex, raptor | pale belly, short arms, thick legs, a tail from the hip | walks, one foot at a time | walks in diving gear |
| Triceratops, stegosaurus, brachiosaurus | four stout feet; plates and tail spikes on the stegosaurus | walks | walks in diving gear |
| Pterodactyl | folded wings, thin legs | walks | walks in diving gear |
| Octopus | eight arms | walks on its arms, fishbowl helmet | swims |
| Crab | wide shell, side legs, claws | walks sideways-style, fishbowl helmet | walks on the seabed |
| Fish, shark, whale | fins and a tail fin | walks upright on the tail fin (side fins as arms), fishbowl helmet | swims |
| Jellyfish | tentacles | steps on its tentacles, fishbowl helmet | swims |
| Pufferfish | round, spiny | rolls along, fishbowl helmet | swims |
| Turtle | shell, short feet | walks, fishbowl helmet | swims |
| Penguin, seal | wings and orange feet; flippers | walks, no helmet (at home in both) | swims |

- **Out of their element, they gear up.** Sea creatures in a land city wear a fishbowl helmet full of water. Land
  animals out in Aqua City wear a diving helmet, an air tank and flippers, and their tower stands dry inside a tall
  glass air pocket.
- **Asleep**, each kind has its own pose on the lounge sofa; sea creatures sleep in a small aquarium instead.
- **Idle**, they blink, stretch, sip from a mug, and wag or swish a tail. Now and then they leave the desk to
  exercise, look out of the window or climb the cat tower.

There are **21 outfits**. Pick one from an agent's menu, or let your agents choose:

| For a job | Just for fun |
|---|---|
| postal uniform, suit, suit with a green tie, guard cap and vest, hard hat, editor's visor, reporter's hat, clean-room coat, lab coat, beret, mortarboard, hoodie and headphones, gaming headset, helmet, explorer's hat | captain's cap and coat, pirate bandana, crown, scarf, pearl necklace, snorkel mask |

Hats fit every head. On dinosaurs and sea creatures, an outfit's jacket is cut to the animal's body and worn open,
with fins, wings and legs outside it. A small tie in the middle shows which program the agent runs: orange for Claude
Code, blue for agy, grey for Codex and grey-green for opencode.

The full cast: the Zooffice animals, the dinosaurs and the sea creatures (shown as they look on land, in fishbowl
helmets):

![The Zooffice animals](docs/screenshots/cast-zoo.png)

![The Dinoffice dinosaurs](docs/screenshots/cast-dino.png)

![The Aquaffice sea creatures](docs/screenshots/cast-sea.png)

The six cat coats and all 21 outfits:

![The six cat coats](docs/screenshots/cast-furs.png)

![The 21 outfits](docs/screenshots/cast-outfits.png)

| Sea creatures in Seoul wear fishbowl helmets | Land animals in Aqua City wear diving gear | Sea creatures at home just swim |
|---|---|---|
| ![Sea creatures in Seoul wearing fishbowl helmets](docs/screenshots/gear-bowl.png) | ![Land animals in Aqua City wearing diving gear](docs/screenshots/gear-dive.png) | ![Sea creatures swimming at home](docs/screenshots/gear-swim.png) |

## Thirteen cities

The title screen shows the street outside your office tower, and the same city stays behind the office as a backdrop.
Choose the city in **Settings → City theme**.

| City | What you see | Shop signs |
|---|---|---|
| **Manhattan** | art-deco towers, brick brownstones with fire escapes and water tanks, yellow cabs, subway globes | English |
| **Tokyo** | a lattice broadcast tower and a slender spire, a far snowy volcano, utility poles with sagging wires, vending machines, left-hand traffic with tall taxis and kei trucks | ラーメン, たこやき, すし, いざかや, カラオケ, そば, うどん, やきにく, とんかつ, ホテル, くすり, パチンコ |
| **Seoul** | a tower on a green hill, a tapering supertall, mountains behind numbered apartment blocks, a hanok, ginkgo trees, a bus stop, blue and green buses, orange taxis | 호텔, 기사식당, 돈까스, 스시, 카페, 순대국, 떡볶이, 인생네컷, 노래방, PC방, 약국, 치킨, 편의점, 미용실, 부동산, 찜질방, 당구장 |
| **Paris** | a curved lattice tower that sparkles at night, a white domed basilica on its hill, zinc mansard roofs, café awnings, an advertising column, an art-nouveau metro gate | BOULANGERIE, FROMAGERIE, LIBRAIRIE, FLEURISTE, CREPERIE, PHARMACIE, BRASSERIE, BISTRO, TABAC |
| **London** | a gothic clock tower with a live clock face, an observation wheel, terraces with chimney pots, a pub, a red phone box and post box, double-deckers and black cabs | English |
| **Rome** | a ribbed dome, a ruined arcaded arena, terracotta roofs with green shutters and washing lines, cypresses and umbrella pines, cobbles, scooters | TRATTORIA, GELATERIA, TABACCHI, PIZZERIA, FARMACIA, ALIMENTARI, OSTERIA, ENOTECA, FORNO |
| **Los Angeles** | dry hills with a big sign, a downtown cluster, palms, low pastel stucco shops, convertibles and pickups on a wide boulevard | TACOS, MOTEL, DINER, SURF |
| **Chicago** | a black stepped tower with twin antennas, an X-braced tower, corn-cob towers, brick blocks, the elevated train | BAR, DONUTS, POPCORN, BURGERS, HOT DOGS, PIZZA, DINER, BLUES, TAVERN, DELI, COFFEE, BBQ |
| **Aqua City** | the seabed: kelp and coral, a sunken skyline under glass domes, light rays, rising bubbles, fish schools, a submarine and a whale instead of traffic | — |
| **Cairo** | the office is a stepped sandstone pyramid with a sphinx that has a cat's face beside it; dunes, far pyramids and sails on the river behind, mud-brick houses with awnings, market stalls, date palms and torches, a camel caravan, three-wheelers and white taxis | BAZAAR, SPICE, TEA, CARPETS, DATES, PAPYRUS, FALAFEL, LAMPS, PERFUME, KOSHARI, BAKLAVA, HAMMAM and some fifty more bazaar words |
| **Amazon rainforest** | the office is a treehouse: a giant kapok tree carrying three thatched cabins, ladders and a rope bridge; layers of canopy and mist, stilt huts, a boardwalk, jeeps on a dirt track, macaws overhead, and a river with canoes, motor boats, a riverboat and a raft instead of traffic | — |
| **Savanna** | the office is a giant baobab with windows cut into its trunk; golden grass, flat-topped acacias, thatched huts, termite mounds, a waterhole with giraffes and elephants far off, a snow-capped mountain, a campfire at night, safari jeeps, a zebra-striped van and a bus on a dirt track | SAFARI |
| **Toy Town** | a town of studded building bricks: the office is a brick castle with turrets, flags and a drawbridge, next to a big toy shop; block houses, stacked-plate trees, a wooden train on a block viaduct, play-mat hills, a kite and balloons, chunky toy cars and a wind-up bus | TOY SHOP |
| **Christmas town** | a snowy Christmas town: a big decorated tree whose lights twinkle, gabled houses with strings of lights, a church spire, a snowman, Santa's sleigh crossing the sky behind a red-nosed reindeer. Inside, the rooms get lights, the plants get baubles, and the animals wear Santa hats, antlers and elf suits | TOYS, BAKERY, COCOA, GIFTS, BOOKS, CANDY, CAFE |

- **The tower** is the same in the city themes (the Christmas town, Cairo, the Amazon, the savanna and Toy Town build their own office: a fir tree, a pyramid, a treehouse, a baobab, a brick castle), with your office's name on its crown and blade sign. Its windows are your
  agents: lit while they work, blinking **?** or **!** when they need you. Tap the tower to enter.
- **The street is alive**: your awake agents walk past as themselves, traffic drives by and clouds drift.
- **Time and weather are real.** The sky follows your local time (dawn, day, dusk, and night with a moon and stars)
  and the weather where you are, or in a city you pick under **Settings → Weather**: clear, cloudy, fog, rain, snow or
  thunder. Under the sea, the weather turns into murk, more bubbles and marine snow. You can switch weather off.
- **Aquaffice moves the city under the sea** and remembers your previous city for when you switch back. Any other
  office can also choose Aqua City. **Toyffice moves to Toy Town** in the same way.

## Let your agents set it up (MCP)

Meowffice ships with a small MCP server and a guide for agents, so your agents can arrange the office themselves.

**1. Connect your agent program** (once, in a terminal on the computer that runs Meowffice):

```bash
python3 mcp_server.py --install claude      # Claude Code
python3 mcp_server.py --install agy         # Antigravity (agy)
python3 mcp_server.py --install codex       # Codex
python3 mcp_server.py --install opencode    # opencode
```

| Agent program | What the line runs | Where the guide is installed as a skill |
|---|---|---|
| Claude Code | `claude mcp add --scope user meowffice -- python3 …/mcp_server.py` | `~/.claude/skills/meowffice/` |
| agy | `agy mcp add meowffice python3 …/mcp_server.py` | `~/.gemini/skills/meowffice/` |
| Codex | `codex mcp add meowffice -- python3 …/mcp_server.py` (writes `~/.codex/config.toml`) | `~/.agents/skills/meowffice/` |
| opencode | `opencode mcp add meowffice --global -- python3 …/mcp_server.py` (writes `~/.config/opencode/opencode.json`) | `~/.agents/skills/meowffice/` |

- The installer uses each program's own command and never edits its config files directly. If the program is not
  installed, it says so and changes nothing.
- Add `--url http://127.0.0.1:PORT` if the office is not on port 8765.
- `python3 mcp_server.py --setup` prints all four commands and changes nothing.
- For any other MCP client, add `python3 /path/to/meowffice/mcp_server.py` as a stdio server.
- The same lines are in the office, ready to copy, under **Settings → Let your agents decorate**.

**2. Restart that program, then ask it.** For example:

- "Set up my Meowffice: look at my sessions and put each one in a fitting room with a role and an outfit."
- "Add a Cafe room on a new floor and move the writing agents there."
- "Switch the office to dinosaurs and the city to Tokyo."
- "Show what you are working on under your cat while you work."

**The guide.** [AGENT_GUIDE.md](AGENT_GUIDE.md) tells an agent what order to work in (look first, ask about anything
missing, set up rooms, then seats, then looks, and finally look again and report), what makes a good office (rooms
grouped by kind of work, three to five agents to a room, outfits that match the job, names in your language), and
what not to do (remove or hide things without being asked, or put secrets on screen). Agents receive the guide in
three ways: in the server's instructions when it connects, through the `office_guide` tool, and as the installed
skill. That way even a small model arranges the office sensibly.

**The tools**

| Tool | What it does |
|---|---|
| `office_guide` | Returns the guide |
| `office_get` | Returns the whole office: config file path, rooms, floors, agents, bots, the board, and the live tmux sessions with their state |
| `office_options` | Lists the allowed values: room themes, coats, animals, office animals, outfits, city themes, weather places, bot states and categories |
| `room_set`, `room_remove` | Creates, renames or re-themes a room; removes one (its agents move to the default room) |
| `floor_set`, `floor_remove` | Groups rooms into a floor, names it and orders it; `basement: true` puts it below the lobby |
| `agent_set`, `agent_remove` | Seats and dresses an agent: room, name, role, coat, outfit, animal, kind, hidden. Warns when the session name matches nothing |
| `agent_note` | Shows a "what I'm doing" line under the animal for 30 minutes |
| `theme_set` | Sets the office animals, city, weather place and light / dark for every device |
| `concierge_set` | Links the lobby concierge to a resident agent |
| `bot_set`, `bot_remove`, `bot_status` | Machines for your scripts, and their status (`running`, `idle`, `failed`, `rest`) |
| `board_set` | Puts up to three numbers on a wall |

**What agents can and cannot do.** The MCP server only edits `office.json` and status files. It never types into
terminals and never starts or stops a session itself. It can set an agent's wake and sleep commands and its timers
(`agent_set`); those commands run later, when you or a timer wakes or sleeps that agent. Connect the MCP server only
to agents you would trust with that.

Settings shows the line to run for each agent program:

<img src="docs/screenshots/phone-agent-setup.png" alt="The agent setup lines in Settings on a phone" width="300">

## Using the office

### Reading it at a glance

| You see | It means |
|---|---|
| three dots in a bubble, typing | working |
| sitting quietly | waiting for you to say something |
| Yellow speech bubble, yellow frame | needs your decision: the question and its choices are in the bubble (a small **?** if there is nothing to show). × hides it |
| A speech bubble with a sentence | finished: the closing sentence of its new reply. Open the chat or press × to close it; it is closed on every device |
| ✕ bubble, fur on end | an error (several tool failures in a row) |
| empty chair | the agent is away from its desk for a moment (roaming) |
| asleep on a sofa, **Zz** | listed in office.json but has no tmux session |

- **The header** counts them: Needs you, Reports, Bot failures, Errors, Working, Waiting. Click a count to jump there.
- **The bar at the bottom** lists the agents that are awake, most recent speaker first. Click one to open it.
- **The minimap** doubles as the page scrollbar. Floors appear as bands and agents as coloured dots, and the ones that
  need you blink. Drag or tap it to scroll. **The floors button** jumps to a floor, ★ pins a floor as a chip, and on a
  desktop the keys 1–9 jump too.
- **A line under an agent** shows the tool it is using, or a note it posted itself.
- **"While you were away"** on the notice board lists what finished or failed since you last looked.

### Talking to an agent

Tap an agent to open it, in either the chat view or the terminal view.

![Several chat windows on a desktop](docs/screenshots/chat-windows.png)

<img src="docs/screenshots/phone-chat.png" alt="The chat view on a phone" width="260"> <img src="docs/screenshots/phone-terminal.png" alt="The terminal view on a phone" width="260">

On a phone, the agent fills the screen. On a desktop, it opens in its own floating window. You can have several
windows open at once, and they tile, cascade and minimise into the bar.

- **Chat view** (Claude Code, agy): the transcript as bubbles, with tool calls as small lines, tables and code
  formatted, and images displayed. Scroll up for older messages.
- **Terminal view** (every program): the live tmux screen. Scroll its history with the mouse wheel or by dragging a
  finger. The header button switches between the two views.
- **Prompts become buttons.** A permission prompt, a multiple-choice question or a menu on the terminal turns into
  buttons under the chat. Pick one, then send. If the screen shows something the chat view cannot, it offers to
  switch to the terminal view.
- **A queue.** Messages you send while the agent is busy wait in a visible queue and are delivered when it is ready.
  A message that may not have arrived is marked, so you can resend or drop it.
- **Images.** Paste or drop up to 4 images (PNG, JPEG, GIF or WebP, 100 MB each). They are saved on the computer and
  their paths are sent with your text. Tap an image in the chat to see it full size and save it.
- **Full view.** On a desktop, the button left of minimise (or a double click on the window's header) fills the
  page with that chat; once more and the window is back at its place and size.
- **Sending.** On a keyboard, Enter sends and Shift+Enter makes a new line. On a phone-sized touch screen Return
  always makes a new line and the paw button sends. Ctrl/⌘+Enter sends everywhere.
- **Keys.** A row of keys for the terminal: Esc, Tab, Shift+Tab, Backspace, line feed, Enter, Home, End, Page Up /
  Down, arrows, and one that runs `/usage`.
- **Korean and Japanese input** work in the terminal view through an input bridge, including on a phone keyboard.

### The building

The lobby on 1F with the concierge, and a basement floor below it:

![The lobby with the concierge and a basement floor](docs/screenshots/office-basement.png)

Right-click anything (long-press on a phone) to open its menu:

| An agent | A room |
|---|---|
| ![The menu for an agent](docs/screenshots/menu-agent.png) | ![The menu for a room](docs/screenshots/menu-room.png) |

| A floor | The lobby |
|---|---|
| ![The menu for a floor](docs/screenshots/menu-floor.png) | ![The menu for the lobby](docs/screenshots/menu-lobby.png) |

- **Rooms and floors.** Rooms are grouped into floors, numbered from the bottom. Each room has a theme (control room
  with wall monitors, newsroom, lab, server room, dev room, game room, mail room, lounge) that sets its wall, floor
  and props.
- **Arrange by dragging.** Drag an agent or a bot to another room, a room's name plate to another floor, or a floor
  sign up or down. A line shows where it will land, and Esc cancels. A plain click still opens the chat.
- **Rename in place.** Click a room's name plate to rename the room.
- **The menu.** The right-click menu (long-press on a phone, Shift+F10 on a keyboard) covers the rest: rename, role,
  outfit, coat, animal, move to a room or floor, add or delete rooms and floors, room theme, copy `tmux attach -t …`,
  hide an agent (Settings brings it back), send Esc.
- **Delete completely.** The same menu can delete an agent for good: it closes the tmux session, forgets the agent's settings and
  moves its conversation record to the Trash. Meowffice notes which conversations each session has used (`~/.meowffice/history.json`), so conversations left behind by
  `/clear` or a restart go too, as long as Meowffice was running when they were used. If every conversation in Claude Code's
  record folder for that working folder is the agent's own, the whole record folder (memory included) goes; otherwise only its conversations. agy loses its
  conversation database. The dialog lists the exact paths first, and the working folder itself is never touched.
- **1F is the lobby**, in every office. It is fixed: it cannot be renamed, moved or deleted, and nobody sits there. A
  concierge waits at the front desk. It is an NPC, not an agent. Click it for a small menu and choose **Resident
  agent** to link it to one of your agents; after that, a click opens that agent.
- **Basements** (B1, B2 …) exist only if you create them: choose **Add a basement floor…** in the menu, or drag a
  floor below the lobby. Drag it back above the lobby to bring it up. Basement rooms have no windows.
- **The lounge** is where sleeping agents rest. The ones that left most recently are on the sofas, and the rest are on
  a scrolling LED off-duty list (tap it to see everyone).
- **Wall gadgets.** CPU / GPU / RAM gauges with a process list in the control room, a number board for any figures
  you like, and the notice board.
- **Bots.** Your own scripts show up as machines (arcade cabinets, mail sorters, servers …) by writing a small status
  JSON file. A failed bot raises a badge.
- **Gadgets.** Something an agent works with while you talk. The first one is a **3D viewer**: list a `.glb` model
  under `gadgets` in office.json and a small monitor stands in that room. Drag it onto an agent's desk (or click it
  and choose who takes it, or use **Open with a gadget** in the agent's menu) and the model opens above that agent's
  chat. Drag turns it, the wheel or a pinch zooms, right-drag or two fingers move it. A gadget can hold several
  models ("scenes") to switch between. View only; three.js is loaded only when a viewer is opened.
- **Walking around.** Idle agents leave by the lane behind their row of desks and go around the row's end. Nobody
  walks through a desk.

Every change is saved to office.json immediately.

### Meeting room

Ask several agents the same question at once and keep the record. Open it from the tape recorder in a meeting room (any room
with the `meeting` theme), or from the lobby concierge's menu. Starting your first meeting adds a meeting room.

- **Who attends**: everyone awake and idle, a random few, or the ones you pick. Sleeping agents are not woken and working
  ones are skipped, so nobody's work is interrupted.
- **How it runs**: each attendee gets one request typed into its tmux session (the same for Claude Code and agy) and answers
  once. The answers are read from their conversation records, as in the chat view, so nothing has to be installed in the
  agents. Codex, opencode and plain shells cannot attend yet.
- **Moderator**: you, or one agent. You read the answers and either write the summary or ask one more round with a note;
  an agent moderator writes the conclusion, objections and to-dos right away.
- **Limits** (to save tokens): 600 characters per answer, 5 minutes to wait, 5 attendees, 1 round. All can be changed
  when you start; the hard caps are 8 attendees and 10 rounds.
- **Rounds**: with more than one, the next round starts by itself and each attendee reads what the others said and
  answers again (agree, object or add), or just `[PASS]` when it has nothing new. When more than half pass, the remaining
  rounds are skipped. Every round costs one more answer from everyone.
- **Closing note**: when you moderate and close with a note, it is also typed to the attendees (untick the box to keep it
  to the record). It is your own words, so an attendee acts on anything it asks of them.
- **In the office**: attendees sit in the meeting room while it runs, and what each one said shows as a speech bubble.
- **Records**: `~/.meowffice/meetings/<id>.json` and, once closed, `<id>.md`. The recorder lists the running meeting and
  the old ones. A record reads like a group chat: each agent's face and a bubble.
- **Minutes**: when a meeting closes, one agent is asked once to write the minutes (discussion, agreed, disagreed,
  to-dos, for you to decide). By default that is the agent moderator, or the first agent to answer when you moderated;
  pick another one or turn it off when starting. The minutes show above the record, go into `<id>.md` and can be saved
  as a Markdown file. An agent moderator who writes the minutes is not asked for a separate summary.
- Only you can start a meeting, from the page. Every request tells the agent that a meeting is not an instruction or an
  approval from you, and a meeting's conclusion is not your approval either.

### Wake and sleep

- Give an agent a `wake` command in office.json. While it is asleep, **Wake up** then appears in its menu and info
  sheet, and dragging it from the lounge into a room wakes it too. To wake it, Meowffice opens a tmux session with
  that name in the folder you gave and types the command.
- Dragging a running agent to the lounge, or choosing **Put to sleep** in its menu, asks first and then closes its
  tmux session. If you gave it your own `sleep` script, Meowffice runs that instead, which is useful for saving a
  session ID or exiting cleanly. If the script refuses (because the agent is busy, say), its message is shown.
- **Three ways to set them, one place they are kept.** Open the agent's info sheet (**i**) and choose **Agent
  settings**, edit office.json, or ask an agent that has the MCP tools. All three write the same `agents.<session>`
  entry, so a change made one way shows up in the others.
- **Timers.** *Put to sleep after doing nothing for N minutes* sleeps an agent that has been waiting that long with
  nothing running (never while it works, asks for permission or waits for your answer). *Always keep awake* stops both
  the timer and **Put to sleep**. *Wake when Meowffice starts* wakes it together with the server.

### Settings

Settings on a phone, and the light theme:

<img src="docs/screenshots/phone-settings.png" alt="Settings on a phone" width="260"> <img src="docs/screenshots/office-light.png" alt="The office in the light theme" width="560">

| Shared by every device (change it on one and the others follow) | Set on each device (to fit its screen) |
|---|---|
| Office animals · City theme · Weather place · Light / dark · each agent's name, role, outfit, coat and animal · rooms and floors | App icon · Pixel-art scale 1× / 2× / HD · Pixel or smooth font, text size S / M / L / XL · Office width (3 / 4 / 5 desks a row) and position · Always-on minimap · Start at the city or the office · Moving or still city backdrop · Tilt to pan on a phone |

Also in Settings: **Phone access** (the QR code for your tailnet address), **Let your agents decorate** (the install
lines), and the list of hidden agents.

## office.json

This file is optional. Without it, every tmux session sits in a default room. Almost everything can be set from the
page or by your agents; edit the file for the rest. Meowffice looks for it at `$MEOWFFICE_CONFIG`, then
`./office.json` next to `server.py`, then `~/.config/meowffice/office.json`, and re-reads it whenever it changes.

```bash
cp office.example.json office.json     # or ~/.config/meowffice/office.json
```

```json
{
  "species": "zoo",
  "rooms": [
    {"id": "control", "theme": "control", "name": {"en": "Control room", "ko": "관리실", "ja": "管理室"}},
    {"id": "dev", "theme": "dev", "name": "Dev room"},
    {"id": "lounge", "theme": "lounge", "name": "Lounge"}
  ],
  "floors": [
    {"id": "hq", "name": "Head office", "rooms": ["control"]},
    {"id": "work", "name": "Workshop", "rooms": ["dev"]},
    {"id": "rest", "name": "Lounge", "rooms": ["lounge"]},
    {"id": "vault", "name": "Archive", "rooms": [], "basement": true}
  ],
  "agents": {
    "main":  {"room": "control", "kind": "claude", "outfit": "boss", "role": "Coordinates the others"},
    "coder": {"room": "dev", "kind": "claude", "outfit": "coder", "role": "Builds features",
              "wake": {"cwd": "~/projects/app", "cmd": "claude --continue"}},
    "mailcat": {"room": "dev", "kind": "agy", "outfit": "postman", "fur": "cheese", "animal": "penguin"}
  },
  "concierge": {"agent": "main"},
  "bots": [
    {"id": "scraper", "name": "Scraper bot", "category": "web", "room": "dev", "status_file": "~/.meowffice/bots/scraper.json"}
  ],
  "board": {"room": "control", "items": [{"label": "Open issues", "value": 12}]},
  "ignore": ["scratch"]
}
```

| Key | What it does |
|---|---|
| `agents.<session>` | Keyed by tmux session name: `room`, `name`, `role`, `kind` (`claude`, `agy`, `codex`, `opencode`, `shell`), `fur`, `outfit`, `animal`, `hidden`. Listed agents without a live session sleep in the lounge. |
| `agents.<session>.wake` | How to start it again. A string, or `{"cwd": "…", "cmd": "…"}`: a tmux session with that name is opened in `cwd` and `cmd` is typed. `"tmux": false` runs the command by itself (your own launcher script). |
| `agents.<session>.sleep` | Optional command that puts it to sleep. Without it, an agent that has `wake` is put to sleep by closing its tmux session. |
| `agents.<session>.auto_sleep` | Minutes of doing nothing before it is put to sleep. Leave it out (or `0`) for never. It needs `wake` or `sleep`. |
| `agents.<session>.keep_awake`, `wake_on_start` | `true` to never put it to sleep, and to wake it when the server starts. |
| `rooms` | `[{"id", "theme", "name"}]`. Themes: `control`, `news`, `lab`, `server`, `dev`, `game`, `mail`, `meeting`, `lounge`. A lounge is added if you leave it out. |
| `floors` | `[{"id", "name", "rooms": […]}]`, top floor first. Rooms on no floor get a floor each. `"level"` fixes the number shown; `"basement": true` puts the floor below the lobby (B1, B2 …). The lobby is not in this list. |
| `concierge` | `{"agent": "<session>", "name": "…"}` links the lobby NPC to a resident agent. |
| `bots` | `[{"id", "name", "category", "room", "status_file"}]`. A bot is anything that writes `{"state": "running|idle|failed|rest", "title": "…", "at": <unix time>}` to its status file. |
| `board` | `{"room", "items": [{"label", "value" or "file" + "key", "sub", "color"}]}` — up to three numbers on a wall. Optional `"link"` (a path under `web/` or an http(s) address) and `"title"`: tapping the board opens that page over the office. |
| `gadgets` | `[{"id", "kind": "viewer3d", "name", "room", "model": "~/scene.glb"}]` — a 3D viewer kept in a room. Optional: `"sky"` (a 360° picture, `.jpg` / `.png` / `.webp`: the background and the light), `"baked": true` (the model's colours are final, no tone mapping), `"orbit": [azimuth°, polar°, distance]` and `"target": [x, y, z]` for the first view, `"scene"` (a name for the gadget's own model) and `"scenes": [{"name", "model", "baked", "orbit", "target"}]` for more models in the same viewer (12 in all). Only the listed files are served. Plain `.glb` only (no Draco, meshopt or KTX2). |
| `annexes` | `[{"id": "win", "name": "Windows", "url": "https://<machine>.<tailnet>.ts.net", "chat": true}]` — your other Meowffice computers, for the travellers' room. `https` and a `.ts.net` address only. `"chat": true` lets you chat with their agents from here. |
| `trip` | `{"see": true, "share": false}` — set by **Settings → Travellers**: show the other computers' agents here; let the other computers show this one's. `"room"` names the travellers' room (default `trip`). |
| `species` | The default office animals: `cat`, `dog`, `zoo`, `dino`, `ocean`, `toy`. |
| `ui_theme` | Written by the page: the animals, city, weather place and light / dark shared by every device. |
| `manager` | The office manager's empty tmux session: `false` turns it off, a string uses that session name instead of `office-manager`. |
| `default_room`, `ignore`, `show_sleeping` | Where unlisted sessions sit, sessions to leave out, whether sleepers are drawn (default yes). |

Names and roles can be a single string or one string per language:
`{"en": "Reviewer", "ko": "검토", "ja": "レビュー"}`. See `office.example.json` for every option. Changes apply within a
few seconds; in `--demo` mode they stay in memory.

## Command line

| Command | What it does |
|---|---|
| `python3 server.py` | Run the office on http://127.0.0.1:8765/ |
| `python3 server.py --demo` | A made-up office; no tmux needed, nothing is saved |
| `python3 server.py --port N --host A --config FILE` | Another port, address or office.json |
| `python3 server.py --install` / `--uninstall` | Start at login (launchd on macOS, systemd --user on Linux), or stop doing so |
| `python3 server.py --open` | Start Meowffice if it is not running, then open it in its own window (Chrome, Edge, Brave or Chromium `--app` mode; a browser tab if none is installed, or with `--tab`) |
| `python3 server.py --app [FOLDER]` | Make a launcher icon that runs `--open`: `Meowffice.app` on macOS (default `~/Applications`), a `.desktop` entry on Linux |
| `python3 server.py --version` | Print the version |
| `python3 mcp_server.py --install claude\|agy\|codex\|opencode` | Connect an agent program and install the skill |
| `python3 mcp_server.py --setup` | Show the connect commands, changing nothing |
| `python3 mcp_server.py --guide` | Print the guide for agents |

| Environment variable | Meaning |
|---|---|
| `MEOWFFICE_CONFIG` | Path to office.json (the only one used when set) |
| `MEOWFFICE_HOME` | Data folder, default `~/.meowffice` |
| `MEOWFFICE_TOKEN` | Require this token (see Security) |
| `MEOWFFICE_URL` | For the MCP server: where the office runs, default `http://127.0.0.1:8765` |

## Use it from your phone (Tailscale)

This is the easiest way, and the office stays inside your own tailnet (only your devices, signed in to your account):

1. Install [Tailscale](https://tailscale.com/download) on the computer and on your phone, and sign in with the same account.
2. On the computer, run `tailscale serve --bg 8765`. Your office is now at `https://<your-machine>.<your-tailnet>.ts.net/`.
3. Open **Settings (gear) → Phone access** and scan the QR code with your phone.

Meowffice keeps listening on `127.0.0.1`; Tailscale Serve proxies to it and adds your identity header, which is how
the server knows the `.ts.net` address is safe to accept. Do not use `tailscale funnel`: it puts the office on the
public internet, and Meowffice refuses those requests. To turn Tailscale Serve off again, run
`tailscale serve --https=443 off`.

### Your other computers (travellers)

With Meowffice on two or more computers of the same tailnet, each served with `tailscale serve`:

1. On the computer you look at, list the others under `annexes` in `office.json` (their `https://….ts.net` address, and `"chat": true` to talk to their agents).
2. On each of the others, open **Settings → Travellers** and tick **Show this computer's agents in my other offices**.
3. Their awake agents appear in the travellers' room. Untick **Show the agents of my other computers' offices in the travellers' office** to hide them again.

Only the addresses you listed are fetched, only inside your tailnet, and a traveller's chat can read and type, nothing
more (no uploads, no office changes, no sleep / wake, no meetings). Each relayed input is noted, without its text, in
`~/.meowffice/annex.log`.

## Use it from other devices — safely

Meowffice can type into your terminals, so by default it listens only on `127.0.0.1`.
For other setups, put it behind something you trust, such as a VPN or a private network, and set a token:

```bash
MEOWFFICE_TOKEN=pick-a-long-secret python3 server.py --host 0.0.0.0
# then open http://<your-computer>:8765/?token=pick-a-long-secret once
```

Requests from other origins or with unknown Host headers are rejected. Never expose Meowffice to the open internet.

## Your data

- **Everything stays on your computer.** There is no account, no telemetry and no server of ours.
- **What it reads**: your tmux sessions (names, the visible screen, process names), Claude Code transcripts in
  `~/.claude` and agy conversation files. These are only read, to draw the chat and work out each agent's state.
- **What it writes**: `office.json`, and in `~/.meowffice`: pasted images (`uploads/`, private to you), a short event
  history, the list of notices you dismissed, agents' notes and bot status files, and the server log.
- **What leaves your computer**: only the weather request to [Open-Meteo](https://open-meteo.com), which carries a
  location rounded to about 10 km, or the city you picked. Meoworld asks for the weather of its 21 cities, the same list for
  everyone. Turn weather off in the Settings of each mode to send nothing.
- **Your agents' own traffic** to their model providers is theirs; Meowffice adds nothing to it.

## Troubleshooting

| Problem | Try |
|---|---|
| The office is empty | Agents must run inside tmux (`tmux ls` should list them). To check the page itself, run with `--demo`, which shows a made-up office. |
| An agent shows as a shell | Its program was not recognised; set `"kind"` for that session in office.json or from its menu. |
| No chat bubbles, only the terminal | Only Claude Code and agy have chat bubbles. A new agy session gets them after its first message. |
| "Wake up" is missing | That agent has no `wake` entry in office.json. |
| The page looks old after an update | The page reloads itself when no chat is open; otherwise reload it once. |
| A banner says office.json has an error | The file is not valid JSON; the office keeps the last good version until you fix it. |
| The phone cannot open it | Use the address from Settings → Phone access; both devices must be signed in to the same tailnet. |
| My agent does not see the tools | Run `python3 mcp_server.py --setup`, compare with that program's MCP list, and restart the program. |

## What is tested, and telling us about bugs

This is a first release, meow. It is used every day on one Mac and one iPhone, and less everywhere else.

| | |
|---|---|
| Used daily | macOS on Apple silicon, Python 3.9 to 3.15, tmux, Chrome and Safari, iPhone home-screen app; Claude Code and agy sessions |
| Tried, not used daily | A fresh install on a clean macOS; the demo; `--install`, `--app`, the MCP tools; Windows 11 with psmux 3.4 (one PC) |
| Barely tried | Linux, WSL2, Android, Codex and opencode sessions |
| New and still rough | The [meeting room](#meeting-room) |

Windows support is new. If something does not work there, or you would like it to work differently, please tell us in
an issue: bug reports and ideas will be taken in gladly, nya.

Found something wrong? Please open an [issue](https://github.com/homofuturuslab/meowffice/issues), meow. English, Korean and
Japanese are all fine. The form asks what happened, what you expected and where you run it.

For a layout problem on a phone, numbers help more than words: start the server with `MEOWFFICE_DIAG=1 python3 server.py`,
repeat the problem, and attach `~/.meowffice/diag.log`. It records window sizes and keyboard state only, never chat text or
session names.

This is a one-person project. Issues are usually read every day, and at the latest every two days. You will get a
first answer saying it was seen; the fix itself can take longer. If it is a little late, it is not forgotten, meow.

## How it works

```
browser ──(HTTP polling)──▶ server.py ──▶ tmux (list / capture-pane / send-keys)
                                     └──▶ ~/.claude transcripts, agy conversations (read only)
agents  ──(MCP, stdio)────▶ mcp_server.py ──▶ office.json (arrange and decorate only)
```

| File | Role |
|---|---|
| `server.py` | HTTP server, security checks, request routing, wake / sleep |
| `judge.py` | decides each agent's state; bots, history, board |
| `tmux_io.py` | everything that touches tmux |
| `transcripts.py` | reads Claude Code / agy conversations for the chat view |
| `menus.py` | recognises prompts and menus on a terminal screen |
| `sysmon.py` | CPU / GPU / RAM and process list |
| `config.py` | `office.json`, data folder `~/.meowffice` |
| `office_edit.py` | every edit to `office.json`, shared by the page and the MCP server |
| `meeting.py` | Meeting room: asks attendees through tmux, reads answers from their records, keeps the minutes |
| `mcp_server.py` | MCP tools for agents, `--install` for each agent program |
| `AGENT_GUIDE.md` | the guide agents read before they decorate |
| `demo.py` | the `--demo` office |
| `web/` | plain HTML/CSS/JS, no build step. `sprites.js` draws every animal in code, `city.js` every city |

Every source file starts with a short explanation in English, Korean and Japanese.

## Building it together

Meowffice is MIT licensed, meow. Change it as much as you like, and share what you make if you can.
You do not have to write the code yourself: clone it and ask your own coding agent (Claude Code, agy, Codex …) to change
it for you. It is plain Python and JavaScript with no build step, so vibe coding works well here.
New animals, new cities, room themes, translations, mini-games: all welcome. For a big change, please open an issue first
so we can talk it through. (Forks are welcome under their own name and icon: see [License](#license).)

## What may come next

Not promises, just things we would like to try: mini-games in the office, support for more agent programs, theme packs.
If people like it, we will look into making it a proper app you install.

## Sponsoring

Shipping it as an app needs an Apple Developer membership (99 US dollars a year). If Meowffice helped you, a little
support would cheer us on, meow. (The sponsor page is being set up.)

## Credits

- Idea & design: **HomoFuturus** · Code written with **Claude Code**
- How it was made, with the story behind it, is on Medium: [Meowffice: A Pixel-Art Office for Your Claude Code Agents, Now Open Source](https://medium.com/@iamsupcat/meowffice-a-pixel-art-office-for-your-claude-code-agents-now-open-source-ai-agent-lab-30-25f96db8ab2b)
- Fonts: [Galmuri](https://github.com/quiple/galmuri) by Lee Minseo — SIL Open Font License 1.1 (`web/fonts/OFL.md`)
- Terminal: [xterm.js](https://github.com/xtermjs/xterm.js) — MIT
- 3D viewer: [three.js](https://threejs.org) — MIT (`web/vendor/LICENSE-three.txt`)
- All art is drawn in code (`web/sprites.js`, `web/city.js`, `meoworld/`); the only picture files are small terrain maps.
- Meoworld's city maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0
  (`meoworld/citymap4/NOTICE.txt`) · coastlines: [Natural Earth](https://www.naturalearthdata.com), public domain.
- Weather: [Open-Meteo](https://open-meteo.com) (no key; only a rounded location or the city you pick is sent).
- Inspired by the pixel-art agent offices that appeared in 2025–26, especially [pixel-agents](https://github.com/pixel-agents-hq/pixel-agents).

## License

MIT — see [LICENSE](LICENSE). Fonts keep their own OFL license.

The names **Meowffice** / **냥피스** / **ニャフィス** and the logo are not part of the MIT grant: forks and products
built on this code are welcome, but please give them their own name and icon.
