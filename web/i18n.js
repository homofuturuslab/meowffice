/* i18n.js — every user-visible string, in English, Korean and Japanese.
 *
 * EN: t('key', {n: 3}) looks up the current language and falls back ja → en → ko, so a missing translation
 *     never shows up blank. tx(v) does the same for values that come from the server or office.json, which
 *     may be a plain string or {en, ko, ja}. The cat-pun tone is on purpose ("nya" / "냥" / "にゃ"); other office
 *     animals swap it (see "Species modes" below).
 * KO: t('키', {n: 3}) 는 지금 언어로 찾고 없으면 ja → en → ko 순으로 대신 쓴다(빈칸이 안 생기게). tx(v) 는 서버나
 *     office.json 에서 온 값(그냥 글자이거나 {en, ko, ja})에 같은 규칙을 쓴다. 말끝의 "냥"은 일부러다.
 * JA: t('キー', {n: 3}) は今の言語で引き、なければ ja → en → ko の順に代わりを使う（空欄にならない）。tx(v) はサーバーや
 *     office.json の値（ただの文字列か {en, ko, ja}）に同じ規則を使う。語尾の「にゃ」はわざと。
 */
'use strict';

// ── Strings (en / ko / ja). Missing keys fall back ja → en → ko so nothing is ever blank.
const I18N = {
  en: {
    set_appIcon: 'App icon', ai_auto: 'Same as the office animals', ai_cat: 'Cat', ai_dog: 'Dog', ai_zoo: 'Panda', ai_dino: 'Dinosaur', ai_ocean: 'Octopus', set_appIconNote: 'The tab icon changes right away. A home-screen icon keeps the picture it was added with: remove it and add it to the home screen again (iPhone: Share → Add to Home Screen).', set_species: 'Office animals', sp_cat: 'Meowffice (cats)', sp_dog: 'Bowffice (dogs)', sp_zoo: 'Zooffice (all kinds)', sp_dino: 'Dinoffice (dinosaurs)', sp_ocean: 'Aquaffice (sea creatures)', sp_toy: 'Toyffice (toys)', an_teddy: 'Teddy bear', an_robot: 'Wind-up robot', an_duck: 'Rubber duck', an_piggybank: 'Piggy bank', an_bunny: 'Patchwork bunny', an_sockmonkey: 'Sock monkey', an_blocky: 'Block buddy', an_figure: 'Toy figure', set_speciesNote: 'In Zooffice, Dinoffice and Aquaffice each agent gets its own animal; office.json can pick one per agent with "animal". Aquaffice moves the city under the sea.',
    dog_shiba: 'Shiba', dog_jindo: 'Jindo', dog_corgi: 'Corgi', dog_beagle: 'Beagle', dog_golden: 'Golden retriever', dog_blacklab: 'Black retriever', dog_dalmatian: 'Dalmatian',
    an_rabbit: 'Rabbit', an_bear: 'Bear', an_panda: 'Panda', an_fox: 'Fox', an_penguin: 'Penguin', an_raccoon: 'Raccoon',
    an_trex: 'T-rex', an_triceratops: 'Triceratops', an_stegosaurus: 'Stegosaurus', an_brachiosaurus: 'Brachiosaurus', an_pterodactyl: 'Pterodactyl', an_raptor: 'Raptor',
    an_octopus: 'Octopus', an_fish: 'Clownfish', an_shark: 'Shark', an_crab: 'Crab', an_jellyfish: 'Jellyfish', an_seal: 'Seal', an_turtle: 'Sea turtle', an_whale: 'Whale', an_pufferfish: 'Pufferfish',
    cityTitle: 'Meowffice', citySub: "Let's have a purr-fect day at work, nya!", cityHint: 'Tap the building to enter the office', cityEnter: 'Enter Meowffice', cityName: 'Nyan City', cityBlade: 'MEOW', cityBtn: 'City', cityBack: 'Back to the city (Esc)',
    cw_tile: 'Tile', cw_cascade: 'Cascade', cw_closeAll: 'Close all chat windows', set_cbg: 'City behind the office', set_cbgStill: 'Blurred, still', set_cbgLive: 'Dimmed, moving', set_cbgNote: 'Moving uses a little more battery (about 5 frames a second). Phones start with still.', set_city: 'Start screen', set_cityShow: 'Show the city first', set_citySkip: 'Skip city (open the office)', set_theme: 'City theme', set_wx: 'Weather location',
    wxo_auto: 'Auto (my location)', wxo_off: 'Off', wxp_seoul: 'Seoul', wxp_tokyo: 'Tokyo', wxp_paris: 'Paris', wxp_nyc: 'New York', wxp_london: 'London', wxp_rome: 'Rome', wxp_la: 'Los Angeles', wxp_chicago: 'Chicago',
    set_wxNote: 'Auto asks the browser for your location (it asks you first), rounds it to about 10 km and sends only that to Open-Meteo for the weather. A city sends its fixed coordinates. Nothing else leaves this device.',
    wx_clear: 'Clear', wx_partly: 'Partly cloudy', wx_overcast: 'Overcast', wx_fog: 'Fog', wx_rain: 'Rain', wx_snow: 'Snow', wx_thunder: 'Thunderstorm',
    product: 'Meowffice',
    st_working: 'Working', st_idle: 'Waiting', st_permission: 'Needs approval', st_error: 'Error', st_sleep: 'Asleep', st_away: 'Away',
    bot_running: 'Running', bot_rest: 'Idle', bot_fail: 'Failed',
    thinking: 'Thinking', tool: 'tool', bg: 'Waiting · {n} in background',
    now: 'just now', m: '{n}m ago', h: '{n}h ago', d: '{n}d ago', people: '{n}', empty: 'Empty room',
    c_perm: '❓ Needs you {n}', c_report: '❗ Reports {n}', n_ask: 'Waiting for your answer', n_report: 'Has a report', c_err: '✕ Error {n}', c_work: '⌨ Working {n}', c_idle: '… Waiting {n}', c_sleep: 'Zz Asleep {n}', c_bot: '🕹 Bots {n}',
    ok: 'Mark read', okAria: 'Mark all as read and close', close: 'Close', nothing: 'Nothing new', offTitle: 'OFF-DUTY LIST', offThanks: 'Thank you for your hard work today!', awayTitle: 'WHILE YOU WERE AWAY',
    s_perm: '{n} need approval', s_done: '{n} tasks done', s_err: '{n} errors', s_botEnd: '{n} bot runs done', s_botFail: '{n} bot failures',
    e_permission: '{name} needs approval', e_error: '{name} hit an error', e_sleep: '{name} went to sleep', e_wake: '{name} woke up', e_done: '{name} finished',
    'e_bot-end': '{name} done', 'e_bot-fail': '{name} failed',
    why: 'Why', lastAsk: 'Last request', owner: 'Run by', see: 'See {name}', cat: '{fur} cat', botAria: 'Bot {name}, {st}', model: 'Model', guess: '(estimated)',
    office: 'Office', staff: 'Staff', langBtn: 'Language: English (tap for 한국어)',
    phImg: 'Text or an image, nya 🐾', attPick: 'Add an image', attCam: 'Take a photo', attLib: 'Choose pictures', attDel: 'Remove this image', attType: 'Only PNG, JPEG, GIF or WebP images, or MP4, MOV or WebM videos, nya', attVidBig: 'That video is over 200 MB, nya', attBig: 'That image is over 100 MB, nya', attMax: 'Up to {n} images at a time, nya', attFail: 'Could not upload the image, nya · your message is still here', attUp: 'Uploading, nya…',
    send: 'Send', ph: 'Type here, nya~ 🐾',
    lost: 'Lost the terminal, nya (is the server running?)', retry: 'Reconnect', demoNote: 'Demo mode, nya — nothing reaches a real terminal',
    noteBoard: 'Notice board — {n} new while you were away', sysOpen: 'tap for processes', info: 'Details', openApp: 'Open in the Claude app ↗', appNone: "Didn't open? The Claude app may not be installed.", appGet: 'Get the Claude app', imgSave: 'Save', imgPrev: 'Previous image', imgNext: 'Next image', toolsN: '{n} steps',
    usageTitle: 'Tokens left', usageLeft: '{n}% left', usageWait: 'Reading it, nya…', usageFail: 'Could not read it here, nya', usageTerm: 'Show it in the terminal',
    peekMsg: 'Terminal view, nya', blocked: 'Another screen is open in the terminal, so messages will not go in, nya', peekShow: 'Show it', peekEsc: 'Close it (esc)',
    mMany: 'pick as many as you like, nya', mPick: 'Send {n} picked', mNone: 'Pick something first, nya', mType: 'Write my own', mChat: 'Answer in words instead', mTypePh: 'Write here, nya', mChatSend: 'Answer with this', spSend: 'Send my pick', mBack: 'Previous', mNext: 'Next', mBusy: 'Entering it in the terminal, nya…', mMiss: 'The terminal screen was not what I expected, so I stopped, nya. Try again or finish in the terminal view',
    qWait: 'waiting in line, nya…', qRun: 'running, nya…', qHold: 'will send when the terminal screen closes, nya', qLost: 'may not have gone in, nya', qBox: 'the terminal input has text in it, nya · will send when it clears', qGo: 'Send anyway',
    modeTerm: 'Terminal', modeTalk: 'Chat', noChat: 'No messages yet, nya', cmdNone: '(done, nothing printed, nya)', approve: 'Your choice is needed', cancel: 'Cancel (Esc)',
    failN: '{n} recent failures', recent: 'Failures in the last 24 hours', failed: 'failed', c_fail: '⚠ Bot failures {n}', dismiss: 'Dismiss', later: 'Later (remove from the list)', reqs: 'Waiting on you', k_prompt: 'Choice on screen', k_chat: 'Looks like a question',
    sys_cpu: 'Processes using CPU', sys_gpu: 'GPU', sys_memory: 'Processes using memory', sys_count: '{n} processes', sys_none: 'No process is using much, nya.', sys_measuring: 'Measuring…', sys_fail: "Couldn't load the list.", sys_nogpu: 'Per-process GPU use is not available. The wall monitor shows the total.',
    sys_note: 'Memory is resident size (RSS) per process name; shared memory is counted more than once, so rows may not add up. The RAM monitor shows memory in use (active + wired + compressed on macOS).',
    noTmux: 'tmux was not found, nya. Install tmux, or start with --demo.', tokenNeed: 'This office is locked, nya. Open it once as /?token=YOUR_TOKEN.', cfgErr: 'office.json has a problem: {e}',
    floors: 'Floors', floorsBtn: 'Floors (jump; keys 1–9)', fl_lounge: 'Lounge', fl_go: 'Go to {f}', fl_cats: '{n} cats',
    set_width: 'Office width', set_wN: 'Narrow (3 desks a row)', set_wM: 'Medium (4 desks a row)', set_wW: 'Wide (5 desks a row)', set_widthNote: 'Narrow windows and phones shrink the whole office to fit, nya.',
    set_trip: 'Travellers (your other computers)', trip_see: "Show the agents of my other computers' offices in the travellers' office", trip_share: "Show this computer's agents in my other offices", trip_list: 'Linked offices: {list}', trip_none: 'No office linked yet: add its address to "annexes" in office.json (Tailscale https://….ts.net).', trip_note: 'Agents shown there can be chatted with from that office. Only inside your own Tailscale network.', set_mm: 'Minimap', set_mmAlways: 'Always show the minimap', mm: 'Minimap — drag or tap to scroll',
    theme: 'Light / dark', settings: 'Settings', set_art: 'Pixel art', set_art1: '1× (original)', set_art2: '2× smooth edges', set_art4: 'HD (smooth, shaded)', set_font: 'Text', set_fpx: 'Pixel', set_fsm: 'Smooth', set_note: 'Saved on this device.',
    as_title: 'Let your agents decorate', as_intro: 'Your agents can arrange this office for you: rooms, seats, names, outfits, bots.', as_s1: 'Run the line for your agent program once, in a terminal on this computer:', as_s2: 'Restart that program (or open a new session).', as_s3: 'Then just ask it. For example:', as_p1: 'Set up my Meowffice: look at my sessions and put each one in a fitting room with a role and an outfit.', as_p2: 'Add a Cafe room on a new floor and move the writing agents there.', as_p3: 'Show what you are working on under your cat while you work.', as_note: 'Agents can only arrange and decorate. They cannot type into each other, start or stop sessions, or set the wake and sleep commands.', set_phone: 'Phone access', ph_check: 'Checking Tailscale, nya…', ph_fail: "Couldn't check Tailscale, nya.",
    ph_none: "Tailscale isn't on this computer, nya. Install it here and on your phone, signed in with the same account.", ph_dl: 'Download Tailscale ↗',
    ph_off: 'Tailscale is installed but not connected, nya. Open the Tailscale app and sign in.',
    ph_s1: 'Install Tailscale on this computer and on your phone, signed in with the same account.', ph_s2: 'Run this once on this computer:', ph_s3: 'Open this screen again and scan the QR code with your phone, nya.',
    ph_on: 'Scan with your phone camera, nya:', ph_tail: 'Only your own devices in your tailnet can open it. Do not use Funnel — that puts it on the public internet.',
    ph_funnel: 'Funnel is on for this address, nya! Meowffice refuses those requests, but please turn Funnel off.',
    ph_local: 'On this computer', ph_copy: 'Copy', ph_copied: 'Copied, nya!', ph_demo: 'Demo example — not a real address.', ph_qr: 'QR code for {url}',
    fur_cheese: 'Ginger', fur_mackerel: 'Grey tabby', fur_calico: 'Calico', fur_tuxedo: 'Tuxedo', fur_black: 'Black', fur_white: 'White',
    wear_postman: 'postal uniform', wear_boss: 'suit', wear_trader: 'suit and green tie', wear_guard: 'guard cap and vest', wear_builder: 'hard hat', wear_editor: 'editor visor', wear_reporter: 'reporter hat', wear_keeper: 'clean-room coat', wear_labcoat: 'lab coat', wear_artist: 'beret', wear_student: 'mortarboard', wear_coder: 'hoodie and headphones', wear_gamer: 'gaming headset', wear_soldier: 'helmet', wear_explorer: 'explorer hat', wear_captain: 'captain cap and coat', wear_pirate: 'pirate bandana', wear_crown: 'crown', wear_scarf: 'scarf', wear_pearls: 'pearl necklace', wear_snorkel: 'snorkel mask',
    // Arrange: context menus, dialogs, drag and drop (arrange.js)
    cm_chat: 'Open chat', cm_term: 'Open terminal view', cm_info: 'Info', cm_rename: 'Rename…', cm_role: 'Role…', cm_outfit: 'Outfit', cm_acc: 'Accessories', cm_gadget: 'Open with a gadget', gd_pick: 'Who takes the {name}?', gd_hint: 'drag it onto a desk, or click to choose who takes it', gd_reset: 'Reset view', gd_reload: 'Reload the viewer', gd_scene: 'Scene', gd_off: 'Put the gadget away', gd_loading: 'Loading', gd_fail: 'Could not open it', gd_asleep: '{name} is asleep, nya', gd_none: 'Nobody is awake to take it, nya', gd_kind_viewer3d: '3D viewer', acc_glasses: 'glasses', acc_round: 'round glasses', acc_shades: 'sunglasses', acc_monocle: 'monocle', acc_headband: 'headband', acc_ribbon: 'ribbon bow', acc_flower: 'flower', acc_hairpin: 'hairpins', acc_beanie: 'beanie', acc_cap: 'baseball cap', acc_tophat: 'top hat', acc_party: 'party hat', acc_straw: 'straw hat', acc_headphones: 'headphones', acc_bowtie: 'bow tie', acc_bandana: 'bandana', acc_bell: 'bell collar', cm_none: 'None',
    cm_default: 'Default (from the name)', cm_fur: 'Fur', cm_breed: 'Breed', cm_animal: 'Animal', cm_moveRoom: 'Move to room', cm_copyName: 'Copy session name',
    cm_copyAttach: 'Copy “tmux attach -t …”', cm_hide: 'Hide from office…', cm_esc: 'Send Esc (interrupt)…', cm_statusPath: 'Copy status file path',
    th_meeting: 'Meeting room', mt_title: 'Meeting room', mt_rec: 'Tape recorder: meetings', mt_idle: 'No meeting right now', mt_demo: 'Not available in the demo, nya', mt_past: 'Past meetings', mt_noPast: 'No meetings yet, nya', mt_loading: 'Loading the records, nya…', mt_cut: 'Another message came in during the meeting; what was written after it is left out.', mt_loadFail: 'Could not load the records. Trying again, nya…', mt_openFail: 'Could not open that record, nya', mt_topic: 'Topic', mt_topicHint: 'What should they give an opinion on?', mt_who: 'Who attends', mt_m_awake: 'Everyone awake and idle', mt_m_random: 'Random', mt_m_pick: 'Pick', mt_busy: '(busy: skipped)', mt_nobody: 'Nobody is awake, nya', mt_mod: 'Moderator', mt_me: 'Me', mt_limits: 'Limits', mt_chars: 'Characters per answer', mt_wait: 'Minutes to wait', mt_max: 'Most attendees', mt_tell: 'Send this closing note to the attendees (they act on anything it asks of them)', mt_sum: 'Closing note', mt_noteTag: 'Note', mt_min: 'Minutes', mt_minBy: 'written by {name}', mt_minBusy: '{name} is writing the minutes, nya…', mt_minNone: 'No minutes came back from {name}, nya.', mt_dl: 'Save as Markdown', mt_scribe: 'Minutes', mt_scribeAuto: 'Auto', mt_scribeNone: 'No minutes', mt_scribeHint: 'When the meeting closes, this agent is asked once to write the minutes as a document (one more request). Auto: the agent moderator, or the first to answer when you moderate.', mt_pass: '(nothing to add)', mt_rounds: 'Rounds', mt_roundsHint: 'From the second round on, each attendee reads what the others said and answers again. Every round costs one more answer from everyone; when most have nothing to add, the rest are skipped.', mt_cost: 'Each attendee gets one request typed into its session and answers once. Sleeping agents are not woken, working ones are skipped.', mt_start: 'Start the meeting', mt_round: 'Ask again with this note', mt_end: 'Save as summary and close', mt_stop: 'Stop', mt_cfStop: 'Stop this meeting now? Answers that have not arrived are dropped, nya.', mt_sayHint: 'Your summary (conclusion, objections, to-dos), or a note for one more round', mt_needNote: 'Write the note to send first, nya', mt_pickOne: 'Pick at least one, nya', mt_waiting: 'Waiting for answers, nya…', mt_notApproval: 'A meeting’s conclusion is not your approval.', mt_fail: 'Meeting: {e}', mt_s_pending: 'invited', mt_s_asked: 'thinking', mt_s_done: 'answered', mt_s_skipped: 'skipped', mt_s_timeout: 'no answer', mt_st_asking: 'Collecting answers', mt_st_summing: 'The moderator is summing up', mt_st_review: 'Your turn: sum up or ask again', mt_st_done: 'Closed', mt_st_stopped: 'Stopped', mf_above: 'Above {f}', mf_below: 'Below {f}', mf_between: 'Between {a} and {b}', termLoading: 'Reading the screen, nya…', cm_purge: 'Delete completely…', dlg_purge: 'Delete', cf_purge: 'Delete {name} completely? This also removes its conversation, nya.', pg_session: '· The tmux session is closed.', pg_config: '· Its name, room and settings are forgotten.', pg_folder: '· Every conversation in its record folder is its own, so the whole folder (memory included) goes to the Trash:', pg_files: '· Only the conversations it used go to the Trash:', pg_nofiles: '· No conversation record was found, so none is removed.', pg_keep: '· The work folder and its files are not touched.', pg_ok: '{name} was deleted, nya.', pg_part: '{name} was deleted, but some records could not be moved, nya.', pg_fail: 'Could not delete {name}: {e}',
    cm_botRemove: 'Remove from office…', cm_theme: 'Theme', cm_moveFloor: 'Move to floor', cm_addRoomHere: 'Add room here…', cm_delRoom: 'Delete room…',
    cm_renameFloor: 'Rename floor…', cm_up: 'Move up', cm_down: 'Move down', cm_addAbove: 'Add floor above…', cm_addBelow: 'Add floor below…',
    cm_pin: '★ Pin as favourite', cm_unpin: '☆ Unpin favourite', cm_delFloor: 'Delete floor…', cm_addFloor: 'Add floor…', cm_addRoom: 'Add room…',
    cm_arrange: 'Arrange chat windows', cm_back: 'Back', cm_menu: 'Menu: {name}', th_control: 'Control room', th_news: 'Newsroom', th_lab: 'Lab',
    th_server: 'Server room', th_dev: 'Dev room', th_game: 'Game room', th_mail: 'Mail room', th_lounge: 'Lounge', an_cat: 'Cat', an_dog: 'Dog', dlg_ok: 'OK',
    dlg_cancel: 'Cancel', dlg_rename: 'New name for {name}', dlg_renameHint: 'Leave it empty to use the tmux name, nya.', dlg_role: 'What does {name} do?',
    dlg_roomName: 'Name of the new room', dlg_floorName: 'Name of the new floor', dlg_floorHint: 'Leave it empty to call the floor after its rooms, nya.',
    dlg_hide: 'Hide', cm_mgrRemove: 'Remove from office…', dlg_mgrRemove: 'Remove', cf_mgrRemove: 'Remove {name} for good? It will not be opened again at start. A tmux session that is open now stays open, nya.', dlg_send: 'Send Esc', dlg_remove: 'Remove', dlg_delete: 'Delete',
    cf_hide: 'Hide {name} from the office? You can bring it back in Settings, nya.', cf_esc: 'Send Esc to {name}? That stops what it is doing right now, nya.',
    cf_botRemove: 'Remove {name} from the office? Its script keeps running; only the machine goes away, nya.',
    cf_delRoom: 'Delete {name}? Everyone in it (and its bots) moves to the default room, nya.',
    cf_delFloor: 'Delete {name}? Its rooms each get a floor of their own again, nya.', newRoom: 'New room', newFloor: 'New floor',
    ed_fail: "Couldn't save, nya: {e}", ed_net: 'the server did not answer', ed_copied: 'Copied, nya!', ed_copyFail: "Couldn't copy, nya",
    mv_home: '{name} is asleep: it will sit there when it wakes up, nya', cm_toBasement: 'Move to the basement', cm_toGround: 'Move above ground', cm_addBasement: 'Add a basement floor…', newBasement: 'Basement', as_title: 'Agent settings', as_name: 'Name', as_role: 'Role', as_room: 'Room', as_auto: 'Put to sleep after doing nothing for (minutes)', as_off: 'off', as_autoHint: 'Only while it is waiting with nothing running. It needs a wake or sleep command, so it can come back.', as_keep: 'Always keep awake (never put to sleep)', as_onStart: 'Wake when Meowffice starts', as_wake: 'Wake command', as_wakeCwd: 'Folder to wake in', as_sleep: 'Sleep command (optional)', as_cmdHint: 'Wake opens a tmux session with this name in the folder and types the command. Without a sleep command, sleeping closes the session.', as_save: 'Save', as_saved: 'Saved, nya!', as_same: 'Nothing changed, nya', rateAsk: 'Optional rating', mgr_name: 'Office manager', npc_name: 'Concierge', npc_hi: 'How can I help?', npc_talk: 'Talk to {name}', npc_link: 'Resident agent', cm_wake: 'Wake up', cm_sleep: 'Put to sleep', cf_sleep: 'Put {name} to sleep? Its session is closed until you wake it.', sl_ing: 'Putting {name} to sleep, nya…', sl_ok: '{name} went to sleep, nya', sl_fail: 'Could not put {name} to sleep: {e}', wk_ok: 'Waking {name}, nya…', wk_fail: 'Could not wake {name}: {e}', wk_none: '{name} has no wake command in office.json, nya', set_hidden: 'Hidden from the office', set_unhide: 'Show',
    set_tsize: 'Text size', ts_s: 'Small', ts_m: 'Medium', ts_l: 'Large', ts_xl: 'Extra large', set_tsizeNote: 'Each size is the same in both text styles. Desk name tags stop at Large to fit the desks, nya.',
    set_pos: 'Office position', pos_l: 'Left', pos_c: 'Center', pos_r: 'Right', set_posNote: 'Where the office sits on a wide window — handy with chat windows beside it, nya.',
    set_tilt: 'Tilt the phone', set_tiltOn: 'Move the city view', set_tiltOff: 'Off', set_tiltNote: 'On an iPhone this is off each time the app opens: turn it on here and iPhone asks for motion access once, for this session.', sg_shared: 'All devices', sg_sharedNote: 'The office animals, city theme, weather place and light / dark (header button) are the same everywhere: change them on any device and the others follow within a few seconds. Agents\' names, outfits, fur and animals are shared too (right-click a cat).', sg_device: 'This device', sg_office: 'Office layout (all devices)', sg_officeHint: 'Floors, rooms and seats are arranged in the office itself: drag them, or right-click (long-press on a phone), nya. Changes go to office.json for every device.', set_applyFail: "Couldn't save the shared look for the other devices, nya: {e}",
    scr_title: 'Terminal screen', scr_back: 'Back', lv_tasks: 'Tasks {done} / {all}', cw_min: 'Minimise', cw_max: 'Full view', cw_restore: 'Back to window size', cm_closeWin: 'Close window',
  },
  ko: {
    set_appIcon: '앱 아이콘', ai_auto: '사무실 동물 따라가기', ai_cat: '고양이', ai_dog: '강아지', ai_zoo: '판다', ai_dino: '공룡', ai_ocean: '문어', set_appIconNote: '탭 아이콘은 바로 바뀐다. 홈 화면 아이콘은 추가할 때 그림을 그대로 쓰므로, 지우고 다시 홈 화면에 추가해야 바뀐다(아이폰: 공유 → 홈 화면에 추가).', set_species: '사무실 동물', sp_cat: '냥피스 (고양이)', sp_dog: '멍피스 (강아지)', sp_zoo: '쥬피스 (여러 동물)', sp_dino: '디노피스 (공룡)', sp_ocean: '아쿠아피스 (바다 생물)', sp_toy: '토이피스 (장난감)', an_teddy: '곰 인형', an_robot: '태엽 로봇', an_duck: '고무 오리', an_piggybank: '돼지 저금통', an_bunny: '토끼 인형', an_sockmonkey: '양말 원숭이', an_blocky: '블록 친구', an_figure: '피규어', set_speciesNote: '쥬피스·디노피스·아쿠아피스에서는 직원마다 다른 동물이 된다. office.json 의 "animal" 로 직원별로 고를 수 있다. 아쿠아피스는 도시를 바닷속으로 옮긴다.',
    dog_shiba: '시바', dog_jindo: '진돗개', dog_corgi: '코기', dog_beagle: '비글', dog_golden: '골든 리트리버', dog_blacklab: '블랙 리트리버', dog_dalmatian: '달마시안',
    an_rabbit: '토끼', an_bear: '곰', an_panda: '판다', an_fox: '여우', an_penguin: '펭귄', an_raccoon: '라쿤',
    an_trex: '티라노사우루스', an_triceratops: '트리케라톱스', an_stegosaurus: '스테고사우루스', an_brachiosaurus: '브라키오사우루스', an_pterodactyl: '프테라노돈', an_raptor: '랩터',
    an_octopus: '문어', an_fish: '흰동가리', an_shark: '상어', an_crab: '게', an_jellyfish: '해파리', an_seal: '물범', an_turtle: '바다거북', an_whale: '고래', an_pufferfish: '복어',
    cityTitle: '냥피스', citySub: '오늘도 즐겁게 일해 보자냥!', cityHint: '건물을 눌러 오피스로 들어가기', cityEnter: '냥피스 들어가기', cityName: '냥시티', cityBlade: '냥피스', cityBtn: '도시', cityBack: '도시로 돌아가기 (Esc)',
    cw_tile: '바둑판식', cw_cascade: '계단식', cw_closeAll: '대화창 모두 닫기', set_cbg: '사무실 뒤 도시', set_cbgStill: '흐리게 정지', set_cbgLive: '어둡게 움직이기', set_cbgNote: '움직이면 배터리를 조금 더 쓴다 냥(1초에 5번 정도). 폰은 처음에 정지로 시작한다.', set_city: '첫 화면', set_cityShow: '도시 먼저 보기', set_citySkip: '도시 건너뛰기 (바로 사무실)', set_theme: '도시 테마', set_wx: '날씨 위치',
    wxo_auto: '자동 (내 위치)', wxo_off: '끄기', wxp_seoul: '서울', wxp_tokyo: '도쿄', wxp_paris: '파리', wxp_nyc: '뉴욕', wxp_london: '런던', wxp_rome: '로마', wxp_la: '로스앤젤레스', wxp_chicago: '시카고',
    set_wxNote: '자동은 브라우저에 위치를 물어(먼저 허락을 구한다) 약 10km 단위로 반올림한 뒤 그것만 Open-Meteo 에 보내 날씨를 받는다. 도시를 고르면 그 도시 좌표만 보낸다. 그 밖에는 이 기기를 떠나는 것이 없다.',
    wx_clear: '맑음', wx_partly: '구름 조금', wx_overcast: '흐림', wx_fog: '안개', wx_rain: '비', wx_snow: '눈', wx_thunder: '뇌우',
    product: '냥피스',
    st_working: '작업 중', st_idle: '대기', st_permission: '승인 대기', st_error: '오류', st_sleep: '잠', st_away: '자리 비움',
    bot_running: '도는 중', bot_rest: '쉼', bot_fail: '실패',
    thinking: '생각 중', tool: '도구', bg: '대기 · 백그라운드 {n}',
    now: '방금', m: '{n}분 전', h: '{n}시간 전', d: '{n}일 전', people: '{n}명', empty: '빈 방',
    c_perm: '❓ 결정 필요 {n}', c_report: '❗ 보고 {n}', n_ask: '답을 기다림', n_report: '보고 있음', c_err: '✕ 오류 {n}', c_work: '⌨ 작업 {n}', c_idle: '… 대기 {n}', c_sleep: 'Zz 잠 {n}', c_bot: '🕹 봇 {n}',
    ok: '다 봤음', okAria: '다 본 것으로 적고 닫기', close: '닫기', nothing: '새 소식 없음', offTitle: '퇴근자 명단', offThanks: '오늘 하루 수고하셨습니다!', awayTitle: '자리 비운 사이',
    s_perm: '승인 대기 {n}', s_done: '끝난 작업 {n}', s_err: '오류 {n}', s_botEnd: '봇 끝 {n}', s_botFail: '봇 실패 {n}',
    e_permission: '{name} 승인 대기', e_error: '{name} 오류', e_sleep: '{name} 잠듦', e_wake: '{name} 깨어남', e_done: '{name} 작업 끝남',
    'e_bot-end': '{name} 끝', 'e_bot-fail': '{name} 실패',
    why: '판정', lastAsk: '마지막 요청', owner: '맡은 직원', see: '{name} 보기', cat: '{fur} 고양이', botAria: '봇 {name}, {st}', model: '모델', guess: '(추정)',
    office: '사무실', staff: '직원 목록', langBtn: '언어: 한국어 (누르면 日本語)',
    phImg: '글도 그림도 붙여라 냥 🐾', attPick: '그림 넣기', attCam: '사진 찍기', attLib: '사진 고르기', attDel: '이 그림 빼기', attType: 'PNG·JPEG·GIF·WebP 그림이나 MP4·MOV·WebM 동영상만 된다 냥', attVidBig: '200MB 넘는 동영상이다 냥', attBig: '100MB 넘는 그림이다 냥', attMax: '그림은 한 번에 {n}장까지다 냥', attFail: '그림을 못 올렸다 냥 · 쓴 글은 그대로 있다', attUp: '올리는 중 냥…',
    send: '보내기', ph: '대화를 입력해라 냥 🐾',
    lost: '터미널 연결이 끊겼다 냥 (서버가 켜져 있나?)', retry: '다시 연결', demoNote: '데모 모드다 냥 — 진짜 터미널로는 안 간다',
    noteBoard: '게시판 — 자리 비운 사이 새 소식 {n}건', sysOpen: '눌러서 프로세스 보기', info: '정보 보기', openApp: 'Claude 앱에서 열기 ↗', appNone: '안 열렸나요? Claude 앱이 없는 것 같다냥.', appGet: 'Claude 앱 받기', imgSave: '저장', imgPrev: '이전 그림', imgNext: '다음 그림', toolsN: '작업 {n}개',
    usageTitle: '남은 토큰', usageLeft: '{n}% 남음', usageWait: '읽는 중이다 냥…', usageFail: '여기서는 못 읽었다 냥', usageTerm: '터미널로 보기',
    peekMsg: '터미널 화면 냥', blocked: '터미널에 다른 화면이 떠 있어서 말이 안 들어간다 냥', peekShow: '화면 보기', peekEsc: 'esc 로 닫기',
    mMany: '여러 개 골라도 된다 냥', mPick: '{n}개 골라 보내기', mNone: '먼저 골라라 냥', mType: '직접 쓰기', mChat: '고르지 않고 말로 답하기', mTypePh: '여기에 써라 냥', mChatSend: '이 말로 답하기', spSend: '고른 것 보내기', mBack: '앞 질문', mNext: '다음 질문', mBusy: '터미널에 넣는 중 냥…', mMiss: '터미널 화면이 예상과 달라서 멈췄다 냥. 다시 눌러 보거나 터미널 보기에서 마저 골라라 냥',
    qWait: '줄 서서 기다리는 중 냥…', qRun: '실행 중 냥…', qHold: '터미널 화면이 닫히면 보낸다 냥', qLost: '안 들어간 것 같다 냥', qBox: '터미널 입력창에 글이 남아 있다 냥 · 비면 보낸다', qGo: '그냥 보내기',
    modeTerm: '터미널', modeTalk: '대화', noChat: '아직 대화가 없다 냥', cmdNone: '(실행됨 · 출력 없음 냥)', approve: '골라 주세요', cancel: '취소 (Esc)',
    failN: '최근 실패 {n}건', recent: '최근 24시간 실패', failed: '실패', c_fail: '⚠ 봇 실패 {n}', dismiss: '확인하고 지우기', later: '나중에(목록에서 빼기)', reqs: '기다리는 요청', k_prompt: '선택 화면', k_chat: '질문으로 보임',
    sys_cpu: 'CPU를 쓰는 프로세스', sys_gpu: 'GPU', sys_memory: '메모리를 쓰는 프로세스', sys_count: '프로세스 {n}개', sys_none: '눈에 띄게 쓰는 프로세스가 없다 냥.', sys_measuring: '재는 중…', sys_fail: '목록을 못 가져왔다.', sys_nogpu: '프로세스별 GPU 사용량은 알 수 없다. 벽 모니터는 전체 값이다.',
    sys_note: '메모리는 프로세스 이름별 상주 크기(RSS)다. 공유 메모리는 겹쳐 세어져 합이 꼭 맞지는 않는다. 벽의 RAM 은 사용 중인 메모리(macOS 는 활성+고정+압축).',
    noTmux: 'tmux 를 못 찾았다 냥. tmux 를 설치하거나 --demo 로 켜 봐라.', tokenNeed: '잠긴 사무실이다 냥. 한 번 /?token=토큰 으로 열어라.', cfgErr: 'office.json 에 문제가 있다: {e}',
    floors: '층', floorsBtn: '층 바로가기 (숫자 키 1–9)', fl_lounge: '라운지', fl_go: '{f}로 가기', fl_cats: '{n}마리',
    set_width: '사무실 폭', set_wN: '좁게 (한 줄에 책상 3개)', set_wM: '보통 (한 줄에 책상 4개)', set_wW: '넓게 (한 줄에 책상 5개)', set_widthNote: '창이 좁거나 폰이면 사무실 전체를 줄여서 맞춘다냥.',
    set_trip: '출장자 (내 다른 컴퓨터)', trip_see: '내 다른 컴퓨터 사무실의 에이전트를 출장자 사무실에 보기', trip_share: '이 컴퓨터의 에이전트를 내 다른 사무실에 보이기', trip_list: '연결된 사무실: {list}', trip_none: '연결된 사무실이 아직 없어요. office.json 의 "annexes" 에 주소를 적어 주세요(Tailscale https://….ts.net).', trip_note: '보이게 하면 그 사무실에서 이 컴퓨터 에이전트와 대화할 수 있어요. 내 Tailscale 안에서만.', set_mm: '미니맵', set_mmAlways: '미니맵 늘 보이기', mm: '미니맵 — 끌거나 눌러서 이동',
    theme: '밝게 / 어둡게', settings: '설정', set_art: '도트 그림', set_art1: '1× (원본)', set_art2: '2× 매끈한 가장자리', set_art4: 'HD (매끈하게 + 명암)', set_font: '글자', set_fpx: '도트', set_fsm: '매끈하게', set_note: '이 기기에 저장된다.',
    as_title: '에이전트에게 꾸미기 맡기기', as_intro: '에이전트가 이 사무실을 대신 꾸며 줄 수 있다: 방, 자리, 이름, 옷, 봇.', as_s1: '쓰는 에이전트 프로그램의 줄을 이 컴퓨터 터미널에서 한 번 실행한다:', as_s2: '그 프로그램을 다시 켠다(또는 새 세션을 연다).', as_s3: '그다음 그냥 시키면 된다. 예:', as_p1: '내 냥피스를 꾸며 줘. 내 세션들을 보고 하는 일에 맞는 방에 앉히고 역할과 옷을 정해 줘.', as_p2: '새 층에 카페 방을 만들고 글 쓰는 에이전트들을 거기로 옮겨 줘.', as_p3: '일하는 동안 네 고양이 밑에 지금 하는 일을 보여 줘.', as_note: '에이전트는 배치와 꾸미기만 할 수 있다. 서로의 터미널에 입력하거나, 세션을 켜고 끄거나, 깨우기·재우기 명령을 바꿀 수는 없다.', set_phone: '폰에서 보기', ph_check: 'Tailscale 확인하는 중이다 냥…', ph_fail: 'Tailscale 을 확인하지 못했다 냥.',
    ph_none: '이 컴퓨터에 Tailscale 이 없다 냥. 여기와 폰에 깔고 같은 계정으로 로그인해라 냥.', ph_dl: 'Tailscale 받기 ↗',
    ph_off: 'Tailscale 은 깔려 있지만 연결이 안 됐다 냥. Tailscale 앱을 열고 로그인해라 냥.',
    ph_s1: '이 컴퓨터와 폰에 Tailscale 을 깔고 같은 계정으로 로그인한다.', ph_s2: '이 컴퓨터에서 한 번만 실행한다:', ph_s3: '이 화면을 다시 열고 폰으로 QR 코드를 찍는다 냥.',
    ph_on: '폰 카메라로 찍어라 냥:', ph_tail: '내 tailnet 에 있는 내 기기에서만 열린다. Funnel 은 쓰지 마라 — 인터넷 전체에 열린다.',
    ph_funnel: '이 주소에 Funnel 이 켜져 있다 냥! 냥피스는 그 요청을 거절하지만 Funnel 은 꺼 두어라.',
    ph_local: '이 컴퓨터에서', ph_copy: '복사', ph_copied: '복사했다 냥!', ph_demo: '데모 예시다 — 진짜 주소가 아니다.', ph_qr: '{url} 의 QR 코드',
    fur_cheese: '치즈', fur_mackerel: '고등어', fur_calico: '삼색', fur_tuxedo: '턱시도', fur_black: '까망', fur_white: '하양',
    wear_postman: '우체부 제복', wear_boss: '정장', wear_trader: '정장·초록 넥타이', wear_guard: '경비 모자·조끼', wear_builder: '안전모', wear_editor: '편집자 챙', wear_reporter: '기자 모자', wear_keeper: '방진 가운', wear_labcoat: '실험 가운', wear_artist: '베레모', wear_student: '학사모', wear_coder: '후드·헤드폰', wear_gamer: '게임 헤드셋', wear_soldier: '철모', wear_explorer: '탐험 모자', wear_captain: '선장 모자·코트', wear_pirate: '해적 두건', wear_crown: '왕관', wear_scarf: '목도리', wear_pearls: '진주 목걸이', wear_snorkel: '스노클 물안경',
    // Arrange: context menus, dialogs, drag and drop (arrange.js)
    cm_chat: '대화 열기', cm_term: '터미널 보기로 열기', cm_info: '정보', cm_rename: '이름 바꾸기…', cm_role: '역할…', cm_outfit: '옷', cm_acc: '액세서리', cm_gadget: '가젯 들고 열기', gd_pick: '{name}, 누구에게 줄까?', gd_hint: '책상에 끌어다 놓거나, 눌러서 받을 에이전트를 고른다', gd_reset: '시점 처음으로', gd_reload: '뷰어 새로고침', gd_scene: '장면', gd_off: '가젯 치우기', gd_loading: '불러오는 중', gd_fail: '열지 못했다', gd_asleep: '{name}은(는) 자는 중이다 냥', gd_none: '받을 에이전트가 모두 자는 중이다 냥', gd_kind_viewer3d: '3D 뷰어', acc_glasses: '안경', acc_round: '동그란 안경', acc_shades: '선글라스', acc_monocle: '외알 안경', acc_headband: '머리띠', acc_ribbon: '리본', acc_flower: '꽃', acc_hairpin: '머리핀', acc_beanie: '비니', acc_cap: '야구 모자', acc_tophat: '실크햇', acc_party: '고깔모자', acc_straw: '밀짚모자', acc_headphones: '헤드폰', acc_bowtie: '나비넥타이', acc_bandana: '반다나', acc_bell: '방울 목걸이', cm_none: '없음', cm_default: '기본 (이름으로 정해짐)',
    cm_fur: '털', cm_breed: '견종', cm_animal: '동물', cm_moveRoom: '다른 방으로', cm_copyName: '세션 이름 복사', cm_copyAttach: '“tmux attach -t …” 복사', cm_hide: '사무실에서 숨기기…',
    cm_esc: 'Esc 보내기 (중단)…', cm_statusPath: '상태 파일 경로 복사', cm_botRemove: '사무실에서 빼기…', cm_theme: '테마', cm_moveFloor: '다른 층으로', cm_addRoomHere: '여기에 방 추가…',
    cm_delRoom: '방 지우기…', cm_renameFloor: '층 이름 바꾸기…', cm_up: '위로', cm_down: '아래로', cm_addAbove: '위에 층 추가…', cm_addBelow: '아래에 층 추가…', cm_pin: '★ 즐겨찾기 고정',
    cm_unpin: '☆ 즐겨찾기 해제', cm_delFloor: '층 지우기…', cm_addFloor: '층 추가…', cm_addRoom: '방 추가…', cm_arrange: '대화창 정렬', cm_back: '뒤로', cm_menu: '메뉴: {name}',
    th_control: '관리실', th_news: '편집실', th_lab: '연구실', th_server: '서버실', th_dev: '개발실', th_game: '게임방', th_mail: '우편실', th_lounge: '라운지', an_cat: '고양이',
    an_dog: '강아지', dlg_ok: '확인', dlg_cancel: '취소', dlg_rename: '{name} 의 새 이름', dlg_renameHint: '비워 두면 tmux 이름을 쓴다냥.', dlg_role: '{name} 이(가) 하는 일',
    dlg_roomName: '새 방 이름', dlg_floorName: '새 층 이름', dlg_floorHint: '비워 두면 방 이름으로 부른다냥.', dlg_hide: '숨기기', cm_mgrRemove: '사무실에서 내보내기…', dlg_mgrRemove: '내보내기', cf_mgrRemove: '{name} 을(를) 아주 내보낼까? 서버를 켤 때 다시 열지 않는다냥. 지금 열려 있는 tmux 세션은 닫지 않는다냥.', dlg_send: 'Esc 보내기', dlg_remove: '빼기', dlg_delete: '지우기',
    cf_hide: '{name} 을(를) 사무실에서 숨길까? 설정에서 다시 보이게 할 수 있다냥.', cf_esc: '{name} 에게 Esc 를 보낼까? 지금 하던 일을 멈춘다냥.',
    th_meeting: '회의실', mt_title: '회의실', mt_rec: '녹음기: 회의 기록', mt_idle: '지금은 회의가 없다', mt_demo: '데모에서는 쓸 수 없다냥', mt_past: '지난 회의', mt_noPast: '아직 회의가 없다냥', mt_loading: '기록을 불러오는 중이다냥…', mt_cut: '회의 중에 다른 메시지가 들어왔다. 그 뒤에 쓴 글은 뺐다.', mt_loadFail: '기록을 불러오지 못했다. 다시 시도하는 중이다냥…', mt_openFail: '그 기록을 열지 못했다냥', mt_topic: '주제', mt_topicHint: '무엇에 대한 의견을 물을까?', mt_who: '참석자', mt_m_awake: '깨어 있고 한가한 에이전트 전부', mt_m_random: '랜덤', mt_m_pick: '직접 고르기', mt_busy: '(바쁨: 건너뜀)', mt_nobody: '깨어 있는 에이전트가 없다냥', mt_mod: '진행자', mt_me: '나', mt_limits: '상한', mt_chars: '답변 글자 수', mt_wait: '기다리는 시간(분)', mt_max: '최대 참석자', mt_tell: '이 맺음 글을 참석자에게 전하기(맡긴 일이 있으면 참석자가 처리한다)', mt_sum: '맺음 글', mt_noteTag: '메모', mt_min: '회의록', mt_minBy: '작성 {name}', mt_minBusy: '{name} 이(가) 회의록을 쓰는 중이다냥…', mt_minNone: '{name} 에게서 회의록을 받지 못했다냥.', mt_dl: '마크다운으로 저장', mt_scribe: '회의록 작성', mt_scribeAuto: '자동', mt_scribeNone: '회의록 없음', mt_scribeHint: '회의가 닫히면 이 에이전트에게 회의록을 문서로 정리해 달라고 한 번 요청한다(요청 한 번만큼 토큰이 든다). 자동은 진행자 에이전트, 내가 진행하면 먼저 답한 에이전트다.', mt_pass: '(더 보탤 말 없음)', mt_rounds: '라운드 수', mt_roundsHint: '2라운드부터는 각자 다른 참석자의 의견을 읽고 다시 답한다. 라운드마다 모두가 한 번씩 더 답하는 만큼 토큰이 든다. 대부분이 더 보탤 말이 없다고 하면 남은 라운드는 건너뛴다.', mt_cost: '참석자마다 세션에 요청이 한 번 입력되고 한 번 답한다. 자는 에이전트는 깨우지 않고 일하는 에이전트는 건너뛴다.', mt_start: '회의 시작', mt_round: '이 메모로 한 번 더 묻기', mt_end: '정리로 저장하고 닫기', mt_stop: '중단', mt_cfStop: '지금 회의를 중단할까? 아직 안 온 답은 버린다냥.', mt_sayHint: '정리(결론, 반대 의견, 할 일) 또는 한 번 더 물을 메모', mt_needNote: '보낼 메모를 먼저 써 달라냥', mt_pickOne: '한 명 이상 골라 달라냥', mt_waiting: '답을 기다리는 중이다냥…', mt_notApproval: '회의 결론은 사용자의 승인이 아니다.', mt_fail: '회의: {e}', mt_s_pending: '초대됨', mt_s_asked: '생각 중', mt_s_done: '답함', mt_s_skipped: '건너뜀', mt_s_timeout: '답 없음', mt_st_asking: '의견을 모으는 중', mt_st_summing: '진행자가 정리하는 중', mt_st_review: '내 차례: 정리하거나 한 번 더 묻기', mt_st_done: '끝남', mt_st_stopped: '중단됨', mf_above: '{f} 위로', mf_below: '{f} 밑으로', mf_between: '{a} 와 {b} 사이', termLoading: '화면을 읽는 중이다냥…', cm_purge: '완전히 삭제…', dlg_purge: '삭제', cf_purge: '{name} 을(를) 완전히 삭제할까? 대화 기록도 함께 지운다냥.', pg_session: '· tmux 세션을 닫는다.', pg_config: '· 이름, 방, 설정을 지운다.', pg_folder: '· 기록 폴더의 대화가 전부 이 에이전트 것이라 폴더 전체(메모리 포함)를 휴지통으로 옮긴다:', pg_files: '· 이 에이전트가 쓴 대화만 휴지통으로 옮긴다:', pg_nofiles: '· 대화 기록을 찾지 못해서 기록은 지우지 않는다.', pg_keep: '· 작업 폴더와 그 안의 파일은 건드리지 않는다.', pg_ok: '{name} 을(를) 삭제했다냥.', pg_part: '{name} 을(를) 삭제했지만 일부 기록은 옮기지 못했다냥.', pg_fail: '{name} 삭제 실패: {e}',
    cf_botRemove: '{name} 을(를) 사무실에서 뺄까? 스크립트는 계속 돌고 기계만 사라진다냥.', cf_delRoom: '{name} 을(를) 지울까? 그 방의 직원과 봇은 기본 방으로 간다냥.',
    cf_delFloor: '{name} 을(를) 지울까? 그 층의 방들은 다시 저마다 한 층씩 차지한다냥.', newRoom: '새 방', newFloor: '새 층', ed_fail: '저장하지 못했다냥: {e}', ed_net: '서버가 답하지 않음',
    ed_copied: '복사했다냥!', ed_copyFail: '복사하지 못했다냥', mv_home: '{name} 은(는) 자는 중: 깨어나면 그 방에 앉는다냥', cm_toBasement: '지하로 보내기', cm_toGround: '지상으로 올리기', cm_addBasement: '지하층 추가…', newBasement: '지하', as_title: '에이전트 설정', as_name: '이름', as_role: '역할', as_room: '방', as_auto: '아무 일 없이 이만큼 지나면 재우기(분)', as_off: '끔', as_autoHint: '실행 중인 것 없이 대기할 때만 잰다냥. 다시 깨울 수 있게 깨우기나 재우기 명령이 있어야 한다냥.', as_keep: '항상 켜 두기(재우지 않기)', as_onStart: '냥피스가 켜질 때 깨우기', as_wake: '깨우기 명령', as_wakeCwd: '깨울 폴더', as_sleep: '재우기 명령(없어도 됨)', as_cmdHint: '깨우면 이 이름의 tmux 세션을 그 폴더에서 열고 명령을 입력한다냥. 재우기 명령이 없으면 세션을 닫아서 재운다냥.', as_save: '저장', as_saved: '저장했다냥!', as_same: '바뀐 것이 없다냥', rateAsk: '평가(선택 사항)', mgr_name: '오피스 관리자', npc_name: '안내', npc_hi: '무엇을 도와드릴까요?', npc_talk: '{name} 와(과) 대화', npc_link: '상주 에이전트 연결', cm_wake: '깨우기', cm_sleep: '재우기', cf_sleep: '{name} 을(를) 재울까요? 깨울 때까지 세션이 닫힙니다.', sl_ing: '{name} 재우는 중이다냥…', sl_ok: '{name} 잠들었다냥', sl_fail: '{name} 을(를) 못 재웠다냥: {e}', wk_ok: '{name} 깨우는 중이다냥…', wk_fail: '{name} 을(를) 못 깨웠다냥: {e}', wk_none: '{name} 은(는) office.json 에 깨우는 명령이 없다냥', set_hidden: '사무실에서 숨긴 직원', set_unhide: '보이기',
    set_tsize: '글자 크기', ts_s: '작게', ts_m: '보통', ts_l: '크게', ts_xl: '아주 크게', set_tsizeNote: '같은 크기면 도트든 매끈하게든 글자 크기가 같다. 책상 이름표는 책상에 맞게 크게까지만 커진다냥.',
    set_pos: '사무실 위치', pos_l: '왼쪽', pos_c: '가운데', pos_r: '오른쪽', set_posNote: '넓은 창에서 사무실을 어디에 둘지 — 옆에 대화창을 띄울 때 좋다냥.',
    set_tilt: '폰 기울이기', set_tiltOn: '도시 시점 움직이기', set_tiltOff: '끄기', set_tiltNote: '아이폰에서는 앱을 열 때마다 꺼진 상태로 시작한다. 여기서 켜면 아이폰이 동작 접근을 한 번 묻고, 앱을 닫을 때까지 켜진다.', sg_shared: '모든 기기 공통', sg_sharedNote: '사무실 동물, 도시 테마, 날씨 위치, 밝게·어둡게(위쪽 막대 버튼)는 모든 기기에서 같다. 어느 기기에서 바꾸든 다른 기기도 몇 초 안에 따라온다. 에이전트의 이름·옷·털색·동물도 공통이다(고양이 오른쪽 클릭).', sg_device: '이 기기', sg_office: '사무실 배치 (모든 기기)', sg_officeHint: '층·방·자리는 사무실에서 바로 끌어 놓거나 오른쪽 클릭(폰은 길게 누르기)으로 바꾼다냥. 바꾼 것은 office.json 에 저장되어 모든 기기에 보인다.', set_applyFail: '다른 기기와 같이 쓰는 설정을 저장하지 못했다냥: {e}',
    scr_title: '터미널 화면', scr_back: '뒤로', lv_tasks: '작업 {done} / {all}', cw_min: '최소화', cw_max: '전체 화면으로 보기', cw_restore: '원래 크기로', cm_closeWin: '창 닫기',
  },
  ja: {
    set_appIcon: 'アプリのアイコン', ai_auto: 'オフィスの動物に合わせる', ai_cat: '猫', ai_dog: '犬', ai_zoo: 'パンダ', ai_dino: '恐竜', ai_ocean: 'タコ', set_appIconNote: 'タブのアイコンはすぐ変わる。ホーム画面のアイコンは追加した時の絵のままなので、消してからもう一度ホーム画面に追加する（iPhone: 共有 → ホーム画面に追加）。', set_species: 'オフィスの動物', sp_cat: 'ニャフィス（猫）', sp_dog: 'ワンフィス（犬）', sp_zoo: 'ズーフィス（いろんな動物）', sp_dino: 'ダイノフィス（恐竜）', sp_ocean: 'アクアフィス（海の生き物）', sp_toy: 'トイフィス（おもちゃ）', an_teddy: 'くまのぬいぐるみ', an_robot: 'ぜんまいロボット', an_duck: 'ゴムのアヒル', an_piggybank: 'ぶたの貯金箱', an_bunny: 'うさぎのぬいぐるみ', an_sockmonkey: 'ソックモンキー', an_blocky: 'ブロックくん', an_figure: 'フィギュア', set_speciesNote: 'ズーフィス・ダイノフィス・アクアフィスではスタッフごとに違う動物になる。office.json の "animal" でスタッフごとに選べる。アクアフィスは街を海の底へ移す。',
    dog_shiba: '柴犬', dog_jindo: '珍島犬', dog_corgi: 'コーギー', dog_beagle: 'ビーグル', dog_golden: 'ゴールデン・レトリバー', dog_blacklab: '黒のレトリバー', dog_dalmatian: 'ダルメシアン',
    an_rabbit: 'ウサギ', an_bear: 'クマ', an_panda: 'パンダ', an_fox: 'キツネ', an_penguin: 'ペンギン', an_raccoon: 'アライグマ',
    an_trex: 'ティラノサウルス', an_triceratops: 'トリケラトプス', an_stegosaurus: 'ステゴサウルス', an_brachiosaurus: 'ブラキオサウルス', an_pterodactyl: 'プテラノドン', an_raptor: 'ラプトル',
    an_octopus: 'タコ', an_fish: 'クマノミ', an_shark: 'サメ', an_crab: 'カニ', an_jellyfish: 'クラゲ', an_seal: 'アザラシ', an_turtle: 'ウミガメ', an_whale: 'クジラ', an_pufferfish: 'フグ',
    cityTitle: 'ニャフィス', citySub: '今日も楽しく働こうにゃ！', cityHint: 'ビルをタップしてオフィスへ', cityEnter: 'ニャフィスに入る', cityName: 'ニャンシティ', cityBlade: 'ニャフィス', cityBtn: '街', cityBack: '街に戻る (Esc)',
    cw_tile: '並べて表示', cw_cascade: '重ねて表示', cw_closeAll: 'チャット窓をすべて閉じる', set_cbg: 'オフィスの後ろの街', set_cbgStill: 'ぼかして静止', set_cbgLive: '暗くして動かす', set_cbgNote: '動かすと少しバッテリーを使うにゃ（1秒に5回ほど）。スマホは静止から始まる。', set_city: '最初の画面', set_cityShow: '街を先に表示', set_citySkip: '街をスキップ（すぐオフィス）', set_theme: '街のテーマ', set_wx: '天気の場所',
    wxo_auto: '自動（現在地）', wxo_off: 'オフ', wxp_seoul: 'ソウル', wxp_tokyo: '東京', wxp_paris: 'パリ', wxp_nyc: 'ニューヨーク', wxp_london: 'ロンドン', wxp_rome: 'ローマ', wxp_la: 'ロサンゼルス', wxp_chicago: 'シカゴ',
    set_wxNote: '自動はブラウザに現在地を尋ね（先に許可を求める）、約 10km 単位に丸めてそれだけを Open-Meteo に送り天気を受け取る。都市を選ぶとその都市の座標だけを送る。それ以外はこの端末から何も出ていかない。',
    wx_clear: '晴れ', wx_partly: '晴れ時々曇り', wx_overcast: '曇り', wx_fog: '霧', wx_rain: '雨', wx_snow: '雪', wx_thunder: '雷雨',
    product: 'ニャフィス',
    st_working: '作業中', st_idle: '待機', st_permission: '承認待ち', st_error: 'エラー', st_sleep: '睡眠', st_away: '離席',
    bot_running: '稼働中', bot_rest: '休み', bot_fail: '失敗',
    thinking: '考え中', tool: 'ツール', bg: '待機・バックグラウンド {n}',
    now: 'たった今', m: '{n}分前', h: '{n}時間前', d: '{n}日前', people: '{n}匹', empty: '空き部屋',
    c_perm: '❓ 判断が必要 {n}', c_report: '❗ 報告 {n}', n_ask: '返事を待っている', n_report: '報告あり', c_err: '✕ エラー {n}', c_work: '⌨ 作業 {n}', c_idle: '… 待機 {n}', c_sleep: 'Zz 睡眠 {n}', c_bot: '🕹 ボット {n}',
    ok: '全部見た', okAria: '既読にして閉じる', close: '閉じる', nothing: '新しいお知らせなし', offTitle: '退勤者リスト', offThanks: '今日も一日お疲れさまでした！', awayTitle: '留守の間に',
    s_perm: '承認待ち {n}', s_done: '終わった作業 {n}', s_err: 'エラー {n}', s_botEnd: 'ボット完了 {n}', s_botFail: 'ボット失敗 {n}',
    e_permission: '{name} 承認待ち', e_error: '{name} エラー', e_sleep: '{name} 眠った', e_wake: '{name} 起きた', e_done: '{name} 作業完了',
    'e_bot-end': '{name} 完了', 'e_bot-fail': '{name} 失敗',
    why: '判定', lastAsk: '最後の依頼', owner: '担当', see: '{name} を見る', cat: '{fur}猫', botAria: 'ボット {name}、{st}', model: 'モデル', guess: '（推定）',
    office: 'オフィス', staff: 'スタッフ一覧', langBtn: '言語: 日本語（押すと English）',
    phImg: '文字も画像も貼れるにゃ 🐾', attPick: '画像を追加', attCam: '写真を撮る', attLib: '写真を選ぶ', attDel: 'この画像を外す', attType: 'PNG・JPEG・GIF・WebP の画像か MP4・MOV・WebM の動画だけにゃ', attVidBig: '200MB を超える動画にゃ', attBig: '100MB を超える画像にゃ', attMax: '画像は一度に {n} 枚までにゃ', attFail: '画像を上げられなかったにゃ・書いた文はそのまま', attUp: 'アップロード中にゃ…',
    send: '送信', ph: 'ここに入力してにゃ 🐾',
    lost: '端末との接続が切れたにゃ（サーバーは動いてる？）', retry: '再接続', demoNote: 'デモモードだにゃ — 本物の端末には届かない',
    noteBoard: '掲示板 — 留守の間の新着 {n}件', sysOpen: '押してプロセスを見る', info: '詳細', openApp: 'Claude アプリで開く ↗', appNone: '開かなかった？ Claude アプリが入っていないかもにゃ。', appGet: 'Claude アプリを入手', imgSave: '保存', imgPrev: '前の画像', imgNext: '次の画像', toolsN: '作業 {n}件',
    usageTitle: '残りトークン', usageLeft: '残り {n}%', usageWait: '読んでいるにゃ…', usageFail: 'ここでは読めなかったにゃ', usageTerm: '端末で見る',
    peekMsg: '端末画面だにゃ', blocked: '端末に別の画面が出ていて、メッセージが入らないにゃ', peekShow: '画面を見る', peekEsc: 'esc で閉じる',
    mMany: 'いくつ選んでもいいにゃ', mPick: '{n}件選んで送る', mNone: '先に選ぶにゃ', mType: '自分で書く', mChat: '選ばずに言葉で答える', mTypePh: 'ここに書くにゃ', mChatSend: 'この言葉で答える', spSend: '選んだものを送る', mBack: '前の質問', mNext: '次の質問', mBusy: '端末に入力中にゃ…', mMiss: '端末の画面が思っていたのと違ったので止めたにゃ。もう一度押すか、端末表示で選んでにゃ',
    qWait: '順番待ち中にゃ…', qRun: '実行中にゃ…', qHold: '端末の画面が閉じたら送るにゃ', qLost: '届いていないかもにゃ', qBox: '端末の入力欄に文字が残っているにゃ・空いたら送る', qGo: 'そのまま送る',
    modeTerm: '端末', modeTalk: '会話', noChat: 'まだ会話がないにゃ', cmdNone: '（実行済み・出力なしにゃ）', approve: '選んでください', cancel: 'キャンセル (Esc)',
    failN: '最近の失敗 {n}件', recent: '直近24時間の失敗', failed: '失敗', c_fail: '⚠ ボット失敗 {n}', dismiss: '確認して消す', later: 'あとで（一覧から外す）', reqs: '待っている依頼', k_prompt: '選択画面', k_chat: '質問らしい',
    sys_cpu: 'CPU を使うプロセス', sys_gpu: 'GPU', sys_memory: 'メモリを使うプロセス', sys_count: 'プロセス {n}個', sys_none: '目立って使っているプロセスはないにゃ。', sys_measuring: '計測中…', sys_fail: '一覧を取得できなかった。', sys_nogpu: 'プロセスごとの GPU 使用量は分からない。壁のモニターは全体の値。',
    sys_note: 'メモリはプロセス名ごとの常駐サイズ（RSS）。共有メモリは重複して数えるので合計は一致しないことがある。壁の RAM は使用中メモリ（macOS ではアクティブ+固定+圧縮）。',
    noTmux: 'tmux が見つからないにゃ。tmux を入れるか --demo で起動してにゃ。', tokenNeed: '鍵のかかったオフィスだにゃ。一度 /?token=トークン で開いてにゃ。', cfgErr: 'office.json に問題あり: {e}',
    floors: 'フロア', floorsBtn: 'フロアへ移動（数字キー 1–9）', fl_lounge: 'ラウンジ', fl_go: '{f} へ移動', fl_cats: '{n} 匹',
    set_width: 'オフィスの幅', set_wN: '狭い（1 列に机 3 つ）', set_wM: '普通（1 列に机 4 つ）', set_wW: '広い（1 列に机 5 つ）', set_widthNote: '窓が狭い時やスマホではオフィス全体を縮めて合わせるにゃ。',
    set_trip: '出張者（自分の別のコンピューター）', trip_see: '別のコンピューターのオフィスのエージェントを出張者オフィスに表示', trip_share: 'このコンピューターのエージェントを別のオフィスに表示', trip_list: 'つながっているオフィス: {list}', trip_none: 'まだつながっているオフィスがありません。office.json の "annexes" にアドレスを書いてください（Tailscale https://….ts.net）。', trip_note: '表示すると、そのオフィスからこのコンピューターのエージェントと会話できます。自分の Tailscale の中だけ。', set_mm: 'ミニマップ', set_mmAlways: 'ミニマップを常に表示', mm: 'ミニマップ — ドラッグかタップで移動',
    theme: 'ライト / ダーク', settings: '設定', set_art: 'ドット絵', set_art1: '1×（元のまま）', set_art2: '2× なめらかな縁', set_art4: 'HD（なめらか＋陰影）', set_font: '文字', set_fpx: 'ドット', set_fsm: 'なめらか', set_note: 'この端末に保存されます。',
    as_title: 'エージェントに飾りつけを任せる', as_intro: 'エージェントがこのオフィスを代わりに整えられる：部屋、席、名前、服、ボット。', as_s1: '使っているエージェントプログラムの行を、このコンピューターのターミナルで一度実行する：', as_s2: 'そのプログラムを再起動する（または新しいセッションを開く）。', as_s3: 'あとは頼むだけ。例：', as_p1: '私のニャフィスを整えて。セッションを見て、仕事に合う部屋に座らせて役割と服を決めて。', as_p2: '新しいフロアにカフェの部屋を作って、文章を書くエージェントをそこへ移して。', as_p3: '作業中は自分の猫の下に今していることを表示して。', as_note: 'エージェントにできるのは配置と飾りつけだけ。互いのターミナルへの入力、セッションの起動・終了、起こす・寝かせるコマンドの変更はできない。', set_phone: 'スマホで見る', ph_check: 'Tailscale を確認中にゃ…', ph_fail: 'Tailscale を確認できなかったにゃ。',
    ph_none: 'このコンピューターに Tailscale がないにゃ。こことスマホに入れて、同じアカウントでログインしてにゃ。', ph_dl: 'Tailscale をダウンロード ↗',
    ph_off: 'Tailscale は入っているけど接続していないにゃ。Tailscale アプリを開いてログインしてにゃ。',
    ph_s1: 'このコンピューターとスマホに Tailscale を入れ、同じアカウントでログインする。', ph_s2: 'このコンピューターで一度だけ実行する：', ph_s3: 'この画面を開き直して、スマホで QR コードを読み取るにゃ。',
    ph_on: 'スマホのカメラで読み取ってにゃ：', ph_tail: '自分の tailnet にある自分の端末からだけ開ける。Funnel は使わないで — インターネット全体に公開される。',
    ph_funnel: 'このアドレスで Funnel がオンだにゃ！ニャフィスはその要求を拒むけど、Funnel はオフにしてにゃ。',
    ph_local: 'このコンピューターで', ph_copy: 'コピー', ph_copied: 'コピーしたにゃ！', ph_demo: 'デモの例 — 本物のアドレスではない。', ph_qr: '{url} の QR コード',
    fur_cheese: '茶トラ', fur_mackerel: 'サバトラ', fur_calico: '三毛', fur_tuxedo: 'ハチワレ', fur_black: '黒', fur_white: '白',
    wear_postman: '郵便屋さんの制服', wear_boss: 'スーツ', wear_trader: 'スーツと緑のネクタイ', wear_guard: '警備帽とベスト', wear_builder: 'ヘルメット', wear_editor: '編集者のサンバイザー', wear_reporter: '記者の帽子', wear_keeper: '防塵ガウン', wear_labcoat: '白衣', wear_artist: 'ベレー帽', wear_student: '角帽', wear_coder: 'パーカーとヘッドホン', wear_gamer: 'ゲーミングヘッドセット', wear_soldier: '鉄帽', wear_explorer: '探検帽', wear_captain: '船長帽とコート', wear_pirate: '海賊バンダナ', wear_crown: '王冠', wear_scarf: 'マフラー', wear_pearls: '真珠のネックレス', wear_snorkel: 'シュノーケル',
    // Arrange: context menus, dialogs, drag and drop (arrange.js)
    cm_chat: '会話を開く', cm_term: '端末表示で開く', cm_info: '情報', cm_rename: '名前を変える…', cm_role: '役割…', cm_outfit: '服', cm_acc: 'アクセサリー', cm_gadget: 'ガジェットを持って開く', gd_pick: '{name}を誰に渡す？', gd_hint: '机へドラッグするか、押して渡す相手を選ぶ', gd_reset: '視点を戻す', gd_reload: 'ビューアを再読み込み', gd_scene: 'シーン', gd_off: 'ガジェットをしまう', gd_loading: '読み込み中', gd_fail: '開けなかった', gd_asleep: '{name}は寝ているにゃ', gd_none: '起きているエージェントがいないにゃ', gd_kind_viewer3d: '3D ビューア', acc_glasses: 'めがね', acc_round: '丸めがね', acc_shades: 'サングラス', acc_monocle: 'モノクル', acc_headband: 'ヘアバンド', acc_ribbon: 'リボン', acc_flower: '花', acc_hairpin: 'ヘアピン', acc_beanie: 'ニット帽', acc_cap: 'キャップ', acc_tophat: 'シルクハット', acc_party: 'パーティー帽', acc_straw: '麦わら帽子', acc_headphones: 'ヘッドホン', acc_bowtie: 'ちょうネクタイ', acc_bandana: 'バンダナ', acc_bell: '鈴の首輪', cm_none: 'なし', cm_default: '既定（名前で決まる）', cm_fur: '毛色',
    cm_breed: '犬種', cm_animal: '動物', cm_moveRoom: '部屋を移る', cm_copyName: 'セッション名をコピー', cm_copyAttach: '「tmux attach -t …」をコピー', cm_hide: 'オフィスから隠す…',
    cm_esc: 'Esc を送る（中断）…', cm_statusPath: '状態ファイルのパスをコピー', cm_botRemove: 'オフィスから外す…', cm_theme: 'テーマ', cm_moveFloor: 'フロアを移る', cm_addRoomHere: 'ここに部屋を追加…',
    cm_delRoom: '部屋を削除…', cm_renameFloor: 'フロア名を変える…', cm_up: '上へ', cm_down: '下へ', cm_addAbove: '上にフロアを追加…', cm_addBelow: '下にフロアを追加…', cm_pin: '★ お気に入りに固定',
    cm_unpin: '☆ お気に入りを外す', cm_delFloor: 'フロアを削除…', cm_addFloor: 'フロアを追加…', cm_addRoom: '部屋を追加…', cm_arrange: 'チャット窓を整列', cm_back: '戻る', cm_menu: 'メニュー: {name}',
    th_control: '管理室', th_news: '編集室', th_lab: '研究室', th_server: 'サーバー室', th_dev: '開発室', th_game: 'ゲーム部屋', th_mail: '郵便室', th_lounge: 'ラウンジ', an_cat: '猫',
    an_dog: '犬', dlg_ok: 'OK', dlg_cancel: 'キャンセル', dlg_rename: '{name} の新しい名前', dlg_renameHint: '空にすると tmux の名前を使うにゃ。', dlg_role: '{name} の役割',
    dlg_roomName: '新しい部屋の名前', dlg_floorName: '新しいフロアの名前', dlg_floorHint: '空にすると部屋の名前で呼ぶにゃ。', dlg_hide: '隠す', cm_mgrRemove: 'オフィスから外す…', dlg_mgrRemove: '外す', cf_mgrRemove: '{name} を完全に外す？サーバーの起動時にも開かなくなるにゃ。今開いている tmux セッションは閉じないにゃ。', dlg_send: 'Esc を送る', dlg_remove: '外す', dlg_delete: '削除',
    th_meeting: '会議室', mt_title: '会議室', mt_rec: '録音機: 会議の記録', mt_idle: '今は会議がない', mt_demo: 'デモでは使えないにゃ', mt_past: '過去の会議', mt_noPast: 'まだ会議がないにゃ', mt_loading: '記録を読み込み中にゃ…', mt_cut: '会議中に別のメッセージが届いた。その後に書いた文は除いた。', mt_loadFail: '記録を読み込めなかった。もう一度試しているにゃ…', mt_openFail: 'その記録を開けなかったにゃ', mt_topic: '議題', mt_topicHint: '何について意見を聞く？', mt_who: '出席者', mt_m_awake: '起きていて手が空いている全員', mt_m_random: 'ランダム', mt_m_pick: '選ぶ', mt_busy: '（作業中: 飛ばす）', mt_nobody: '起きているエージェントがいないにゃ', mt_mod: '進行役', mt_me: '自分', mt_limits: '上限', mt_chars: '回答の文字数', mt_wait: '待つ時間（分）', mt_max: '最大出席者', mt_tell: 'この結びの文を出席者に伝える（任せたことがあれば出席者が対応する）', mt_sum: '結びの文', mt_noteTag: 'メモ', mt_min: '議事録', mt_minBy: '作成 {name}', mt_minBusy: '{name} が議事録を書いているにゃ…', mt_minNone: '{name} から議事録が届かなかったにゃ。', mt_dl: 'Markdown で保存', mt_scribe: '議事録の作成', mt_scribeAuto: '自動', mt_scribeNone: '議事録なし', mt_scribeHint: '会議が閉じると、このエージェントに議事録を文書としてまとめるよう 1 回依頼する（依頼 1 回分のトークンがかかる）。自動は進行役のエージェント、自分が進行する場合は最初に答えたエージェント。', mt_pass: '（付け加えることなし）', mt_rounds: 'ラウンド数', mt_roundsHint: '2 ラウンド目からは、各自がほかの出席者の意見を読んでもう一度答える。ラウンドごとに全員が 1 回ずつ多く答える分、トークンがかかる。多くの出席者に付け加えることがなければ、残りは飛ばす。', mt_cost: '出席者ごとにセッションへ依頼が 1 回入力され、1 回答える。寝ているエージェントは起こさず、作業中のエージェントは飛ばす。', mt_start: '会議を始める', mt_round: 'このメモでもう一度聞く', mt_end: 'まとめとして保存して閉じる', mt_stop: '中止', mt_cfStop: '今この会議を中止する？まだ届いていない回答は捨てるにゃ。', mt_sayHint: 'まとめ（結論・反対意見・やること）、またはもう一度聞くためのメモ', mt_needNote: '送るメモを先に書いてにゃ', mt_pickOne: '1 人以上選んでにゃ', mt_waiting: '回答を待っているにゃ…', mt_notApproval: '会議の結論はユーザーの承認ではない。', mt_fail: '会議: {e}', mt_s_pending: '招待済み', mt_s_asked: '考え中', mt_s_done: '回答済み', mt_s_skipped: '飛ばした', mt_s_timeout: '回答なし', mt_st_asking: '意見を集めている', mt_st_summing: '進行役がまとめている', mt_st_review: '自分の番: まとめるか、もう一度聞く', mt_st_done: '終了', mt_st_stopped: '中止', mf_above: '{f} の上へ', mf_below: '{f} の下へ', mf_between: '{a} と {b} の間', termLoading: '画面を読み込み中にゃ…', cm_purge: '完全に削除…', dlg_purge: '削除', cf_purge: '{name} を完全に削除する？会話の記録も消すにゃ。', pg_session: '· tmux セッションを閉じる。', pg_config: '· 名前、部屋、設定を消す。', pg_folder: '· 記録フォルダの会話はすべてこのエージェントのものなので、フォルダごと（メモリも含む）ゴミ箱へ移す:', pg_files: '· このエージェントが使った会話だけをゴミ箱へ移す:', pg_nofiles: '· 会話の記録が見つからないため、記録は消さない。', pg_keep: '· 作業フォルダとその中のファイルには触れない。', pg_ok: '{name} を削除したにゃ。', pg_part: '{name} を削除したが、一部の記録は移せなかったにゃ。', pg_fail: '{name} を削除できない: {e}',
    cf_hide: '{name} をオフィスから隠す？設定でまた表示できるにゃ。', cf_esc: '{name} に Esc を送る？今している作業が止まるにゃ。', cf_botRemove: '{name} をオフィスから外す？スクリプトは動き続け、機械だけが消えるにゃ。',
    cf_delRoom: '{name} を削除する？その部屋の社員とボットは既定の部屋へ移るにゃ。', cf_delFloor: '{name} を削除する？そのフロアの部屋はまたそれぞれ 1 フロアずつになるにゃ。', newRoom: '新しい部屋', newFloor: '新しいフロア',
    ed_fail: '保存できなかったにゃ: {e}', ed_net: 'サーバーが応答しない', ed_copied: 'コピーしたにゃ！', ed_copyFail: 'コピーできなかったにゃ', mv_home: '{name} は寝ている: 起きたらその部屋に座るにゃ', cm_toBasement: '地下へ移す', cm_toGround: '地上へ移す', cm_addBasement: '地下フロアを追加…', newBasement: '地下', as_title: 'エージェント設定', as_name: '名前', as_role: '役割', as_room: '部屋', as_auto: '何もせずこの時間が過ぎたら寝かせる（分）', as_off: 'オフ', as_autoHint: '何も動かさず待機している間だけ計るにゃ。また起こせるよう、起こすか寝かせるコマンドが必要にゃ。', as_keep: '常に起こしておく（寝かせない）', as_onStart: 'ニャフィスの起動時に起こす', as_wake: '起こすコマンド', as_wakeCwd: '起こすフォルダ', as_sleep: '寝かせるコマンド（任意）', as_cmdHint: '起こすと、この名前の tmux セッションをそのフォルダで開いてコマンドを入力するにゃ。寝かせるコマンドがなければ、セッションを閉じて寝かせるにゃ。', as_save: '保存', as_saved: '保存したにゃ！', as_same: '変更はないにゃ', rateAsk: '評価（任意）', mgr_name: 'オフィス管理人', npc_name: '案内', npc_hi: 'ご用件をどうぞ', npc_talk: '{name} と話す', npc_link: '常駐エージェント', cm_wake: '起こす', cm_sleep: '寝かせる', cf_sleep: '{name} を寝かせますか？起こすまでセッションは閉じます。', sl_ing: '{name} を寝かせているにゃ…', sl_ok: '{name} は眠ったにゃ', sl_fail: '{name} を寝かせられなかったにゃ: {e}', wk_ok: '{name} を起こしているにゃ…', wk_fail: '{name} を起こせなかったにゃ: {e}', wk_none: '{name} は office.json に起こすコマンドがないにゃ',
    set_hidden: 'オフィスから隠した社員', set_unhide: '表示',
    set_tsize: '文字の大きさ', ts_s: '小', ts_m: '中', ts_l: '大', ts_xl: '特大', set_tsizeNote: '同じ大きさなら、ドットでもなめらかでも文字の大きさは同じ。机の名札は机に収まるよう「大」までにゃ。',
    set_pos: 'オフィスの位置', pos_l: '左', pos_c: '中央', pos_r: '右', set_posNote: '広い窓でオフィスをどこに置くか — 横にチャット窓を出す時に便利にゃ。',
    set_tilt: 'スマホを傾ける', set_tiltOn: '街の視点を動かす', set_tiltOff: 'オフ', set_tiltNote: 'iPhone ではアプリを開くたびにオフで始まる。ここでオンにすると iPhone が動作へのアクセスを一度たずね、アプリを閉じるまで有効。', sg_shared: 'すべての端末で共通', sg_sharedNote: 'オフィスの動物、街のテーマ、天気の場所、ライト・ダーク（ヘッダーのボタン）はすべての端末で同じ。どの端末で変えてもほかの端末も数秒で合わせる。エージェントの名前・服・毛色・動物も共通（猫を右クリック）。', sg_device: 'この端末', sg_office: 'オフィスの配置（すべての端末）', sg_officeHint: 'フロア・部屋・席はオフィスでそのままドラッグするか右クリック（スマホは長押し）で変えるにゃ。変更は office.json に保存され、すべての端末に表示される。', set_applyFail: 'ほかの端末と共有する設定を保存できなかったにゃ: {e}',
    scr_title: '端末の画面', scr_back: '戻る', lv_tasks: 'タスク {done} / {all}', cw_min: '最小化', cw_max: '全画面で表示', cw_restore: '元のサイズに戻す', cm_closeWin: '窓を閉じる',
  },
};
const LANGS = ['en', 'ko', 'ja'];
const norm = (v) => (LANGS.includes(v) ? v : null);
let lang = norm(new URLSearchParams(location.search).get('lang')) || norm(ls('mw.lang')) || 'en';
function t(k, vars) {
  const from = [lang, 'en', 'ko'].find((l) => I18N[l][k] != null);
  let s = from ? I18N[from][k] : k;
  if (from && species !== 'cat' && !k.startsWith('sp_') && k !== 'set_speciesNote') s = SPX[species][from]?.[k] ?? speciesSwap(s, from);
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll('{' + a + '}', b);
  return s;
}

// ── Species modes: Meowffice / Bowffice / Zooffice / Dinoffice / Aquaffice / Toyffice ──
// EN: The office animals are a per-device choice (mw.species), else office.json `species`, else cats; ?species= wins for
//     screenshots. The strings above are written for cats; for dogs and the zoo, t() swaps the product name and the
//     "nya" endings (dog: woof / 멍 / ワン; zoo: dropped, or a friendly ending), and SPX overrides the strings where a
//     plain swap would read badly (Korean zoo strings become polite 해요체).
// KO: 사무실 동물은 기기마다 고른 값(mw.species), 없으면 office.json 의 species, 없으면 고양이. 캡처용 ?species= 가 가장 우선.
//     위 글은 고양이용이라, 강아지·여러 동물일 때 t() 가 제품 이름과 말끝 "냥"을 바꾸고(강아지: woof·멍·ワン, 여러 동물: 빼거나
//     부드러운 말끝), 그냥 바꾸면 어색한 글은 SPX 로 따로 적는다(한국어 쥬피스는 해요체).
// JA: オフィスの動物は端末ごとの選択（mw.species）、なければ office.json の species、なければ猫。撮影用の ?species= が最優先。
//     上の文は猫用なので、犬・いろんな動物の時は t() が製品名と語尾「にゃ」を置き換え（犬: woof・멍・ワン、動物: 省くか
//     やわらかい語尾）、そのままでは不自然な文は SPX で別に書く（韓国語のズーフィスは丁寧な해요体）。
const SPECIES = ['cat', 'dog', 'zoo', 'dino', 'ocean', 'toy'];
const normSp = (v) => (v === 'aqua' ? 'ocean' : SPECIES.includes(v) ? v : null);   // 'aqua' = Aquaffice's name, stored as 'ocean'
const spQuery = normSp(new URLSearchParams(location.search).get('species'));
let species = spQuery || normSp(ls('mw.species')) || 'cat';
S.setSpecies(species);
const SP_NAMES = {
  dog: { en: [['Meowffice', 'Bowffice'], ['Nyan City', 'Woof City'], ['MEOW', 'WOOF']], ko: [['냥피스', '멍피스'], ['냥시티', '멍시티']], ja: [['ニャフィス', 'ワンフィス'], ['ニャンシティ', 'ワンシティ']] },
  zoo: { en: [['Meowffice', 'Zooffice'], ['Nyan City', 'Zoo City'], ['MEOW', 'ZOO']], ko: [['냥피스', '쥬피스'], ['냥시티', '쥬시티']], ja: [['ニャフィス', 'ズーフィス'], ['ニャンシティ', 'ズーシティ']] },
  dino: { en: [['Meowffice', 'Dinoffice'], ['Nyan City', 'Dino City'], ['MEOW', 'RAWR'], ['🐾', '🦖']], ko: [['냥피스', '디노피스'], ['냥시티', '디노시티'], ['🐾', '🦖']], ja: [['ニャフィス', 'ダイノフィス'], ['ニャンシティ', 'ダイノシティ'], ['🐾', '🦖']] },
  ocean: { en: [['Meowffice', 'Aquaffice'], ['Nyan City', 'Aqua City'], ['MEOW', 'BLUB'], ['🐾', '🫧']], ko: [['냥피스', '아쿠아피스'], ['냥시티', '아쿠아시티'], ['🐾', '🫧']], ja: [['ニャフィス', 'アクアフィス'], ['ニャンシティ', 'アクアシティ'], ['🐾', '🫧']] },
  toy: { en: [['Meowffice', 'Toyffice'], ['Nyan City', 'Toy City'], ['MEOW', 'TOYS'], ['🐾', '🧸']], ko: [['냥피스', '토이피스'], ['냥시티', '토이시티'], ['🐾', '🧸']], ja: [['ニャフィス', 'トイフィス'], ['ニャンシティ', 'トイシティ'], ['🐾', '🧸']] },
};
// Pun endings that simply replace the cat's: dog woof / 멍 / ワン, dinosaur rawr / 크앙 / ガオ, sea creature blub / 뽀글 / ぷく.
const PUN = { dog: { en: 'woof', ko: '멍', ja: 'ワン' }, dino: { en: 'rawr', ko: '크앙', ja: 'ガオ' }, ocean: { en: 'blub', ko: '뽀글', ja: 'ぷく' } };
function speciesSwap(s, l) {
  for (const [a, b] of SP_NAMES[species][l] || []) s = s.replaceAll(a, b);
  const pun = PUN[species] && PUN[species][l];
  if (pun) {
    if (l === 'en') return s.replace(/\bnya\b/g, pun);
    // Korean: '…다냥' reads as one word; the longer 크앙 / 뽀글 get a space before them
    if (l === 'ko') return species === 'dog' ? s.replace(/(?<!그)냥/g, pun) : s.replace(/(?<!그) ?냥/g, ' ' + pun);   // 그냥 = 'just'
    if (l === 'ja') return s.replaceAll('にゃ', pun);
    return s;
  }
  // zoo: drop the pun, keep a friendly tone
  if (l === 'en') return s.replace(/,? nya\b~?/g, '');
  if (l === 'ko') return s.replace(/(?<!그) ?냥/g, '');
  if (l === 'ja') return s.replace(/(て|で)にゃ/g, '$1ね').replace(/だにゃ/g, 'だよ').replace(/(中|かも)にゃ/g, '$1').replace(/にゃ/g, 'よ');
  return s;
}
const SPX = {
  dog: {
    en: { citySub: "Let's have a pawsome day at work, woof!", fl_cats: '{n} dogs' },
    ko: {},
    ja: { attType: 'PNG・JPEG・GIF・WebP の画像だけだワン', attBig: '100MB を超える画像だワン', attMax: '画像は一度に {n} 枚までだワン', mNone: '先に選んでワン', mTypePh: 'ここに書いてワン' },
  },
  dino: {
    en: { citySub: "Let's have a roar-some day at work, rawr!", fl_cats: '{n} dinos' },
    ko: { citySub: '오늘도 힘차게 일해 보자 크앙!' },
    ja: { citySub: '今日も元気に働こうガオ！', attType: 'PNG・JPEG・GIF・WebP の画像だけだガオ', attBig: '100MB を超える画像だガオ', attMax: '画像は一度に {n} 枚までだガオ', mNone: '先に選んでガオ', mTypePh: 'ここに書いてガオ' },
  },
  ocean: {
    en: { citySub: "Let's have a fin-tastic day at work, blub!", fl_cats: '{n} sea friends' },
    ko: { citySub: '오늘도 즐겁게 헤엄쳐 일해 보자 뽀글!' },
    ja: { citySub: '今日も楽しく泳いで働こうぷく！', attType: 'PNG・JPEG・GIF・WebP の画像だけだぷく', attBig: '100MB を超える画像だぷく', attMax: '画像は一度に {n} 枚までだぷく', mNone: '先に選んでぷく', mTypePh: 'ここに書いてぷく' },
  },
  zoo: {
    en: { citySub: "Let's all have a wild-ly good day at work!", fl_cats: '{n} animals' },
    ko: {
      citySub: '오늘도 다 같이 즐겁게 일해 봐요!',
      phImg: '글도 그림도 붙여 주세요 🐾', attType: 'PNG·JPEG·GIF·WebP 그림만 돼요', attBig: '100MB 넘는 그림이에요', attMax: '그림은 한 번에 {n}장까지예요',
      attFail: '그림을 못 올렸어요 · 쓴 글은 그대로 있어요', attUp: '올리는 중…', ph: '대화를 입력해 주세요 🐾',
      lost: '터미널 연결이 끊겼어요 (서버가 켜져 있나요?)', demoNote: '데모 모드예요 — 진짜 터미널로는 안 가요',
      peekMsg: '터미널 화면', blocked: '터미널에 다른 화면이 떠 있어서 말이 안 들어가요',
      mMany: '여러 개 골라도 돼요', mNone: '먼저 골라 주세요', mTypePh: '여기에 써 주세요', mBusy: '터미널에 넣는 중…',
      mMiss: '터미널 화면이 예상과 달라서 멈췄어요. 다시 눌러 보거나 터미널 보기에서 마저 골라 주세요',
      qWait: '줄 서서 기다리는 중…', qRun: '실행 중…', qHold: '터미널 화면이 닫히면 보낼게요', qLost: '안 들어간 것 같아요', qBox: '터미널 입력창에 글이 남아 있어요 · 비면 보낼게요',
      noChat: '아직 대화가 없어요', cmdNone: '(실행됨 · 출력 없음)', sys_none: '눈에 띄게 쓰는 프로세스가 없어요.',
      noTmux: 'tmux 를 못 찾았어요. tmux 를 설치하거나 --demo 로 켜 보세요.', tokenNeed: '잠긴 사무실이에요. 한 번 /?token=토큰 으로 열어 주세요.',
      set_widthNote: '창이 좁거나 폰이면 사무실 전체를 줄여서 맞춰요.',
      ph_check: 'Tailscale 확인하는 중이에요…', ph_fail: 'Tailscale 을 확인하지 못했어요.',
      ph_none: '이 컴퓨터에 Tailscale 이 없어요. 여기와 폰에 깔고 같은 계정으로 로그인해 주세요.',
      ph_off: 'Tailscale 은 깔려 있지만 연결이 안 됐어요. Tailscale 앱을 열고 로그인해 주세요.',
      ph_s3: '이 화면을 다시 열고 폰으로 QR 코드를 찍어요.', ph_on: '폰 카메라로 찍어 주세요:',
      ph_funnel: '이 주소에 Funnel 이 켜져 있어요! 쥬피스는 그 요청을 거절하지만 Funnel 은 꺼 두세요.', ph_copied: '복사했어요!',
      set_cbgNote: '움직이면 배터리를 조금 더 써요(1초에 5번 정도). 폰은 처음에 정지로 시작해요.',
    },
    ja: { citySub: '今日もみんなで楽しく働こう！', attType: 'PNG・JPEG・GIF・WebP の画像だけだよ', attBig: '100MB を超える画像だよ', attMax: '画像は一度に {n} 枚までだよ', mNone: '先に選んでね', mTypePh: 'ここに書いてね' },
  },
};
// Toyffice speaks like the zoo (no pun ending, friendly tone), with its own greeting.
SPX.toy = {
  en: { citySub: "Let's have a play-ful day at work!", fl_cats: '{n} toys' },
  ko: Object.assign(Object.fromEntries(Object.entries(SPX.zoo.ko).map(([k, v]) => [k, v.replaceAll('쥬피스', '토이피스')])), { citySub: '오늘도 신나게 일해 봐요!' }),
  ja: Object.assign({}, SPX.zoo.ja, { citySub: '今日も楽しく働こう！' }),
};
// The server's office.json default applies only when this device has not picked (and no ?species=). Returns true if it changed.
function speciesFromServer(v) {
  if (spQuery || normSp(ls('mw.species'))) return false;
  v = normSp(v) || 'cat';
  if (v === species) return false;
  species = v; S.setSpecies(v);
  return true;
}
// "Ginger cat", "Shiba", "Panda" … for the info sheet.
const furText = (lk) => (lk.animal === 'cat' ? t('cat', { fur: t('fur_' + lk.furKey) }) : lk.animal === 'dog' ? t('dog_' + lk.furKey) : t('an_' + lk.animal));
// A config/server value that may be a plain string or {en, ko, ja}.
const tx = (v) => (v && typeof v === 'object' ? v[lang] ?? (lang === 'ja' ? v.en : null) ?? v.en ?? v.ko ?? Object.values(v)[0] : v) || '';
const stName = (s) => t('st_' + s);
const toolText = (x) => (x === '@thinking' ? t('thinking') : x);
const roleOf = (a) => tx(a.role);
const whyOf = (a) => tx(a.why);
const roomName = (r) => tx(r.name) || r.id;
const botName = (b) => tx(b.name) || b.id;
const lookOf = (a) => S.look(a.id, a.kind, a.look);
