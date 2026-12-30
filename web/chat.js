/* chat.js — the chat popup: transcript bubbles, the live terminal, choice prompts and the message queue.
 *
 * EN: Input goes to POST /api/input (the server types it into tmux); the terminal view polls GET /api/screen
 *     (~500 ms, only while visible) and redraws xterm.js from tmux's screen capture. The bubble view polls
 *     /api/chat every 1.5 s. Every key press is re-checked against the screen before multi-step actions
 *     (pickOption, applyMulti), because the agent may change the screen at any moment.
 *     Start at openChat(), then loadChat(), then renderPrompt().
 * KO: 입력은 POST /api/input(서버가 tmux 에 친다), 터미널 보기는 보일 때만 GET /api/screen 을 0.5초마다 읽어 xterm.js 를
 *     다시 그린다. 말풍선 보기는 /api/chat 을 1.5초마다. 여러 단계 동작(pickOption·applyMulti)은 누를 때마다 화면을 다시 읽어
 *     확인한다 — 에이전트가 언제든 화면을 바꿀 수 있어서. openChat() → loadChat() → renderPrompt() 순으로 읽는다.
 * JA: 入力は POST /api/input（サーバーが tmux に打ち込む）。端末表示は見えている間だけ GET /api/screen を約 0.5 秒ごとに読み、
 *     xterm.js を描き直す。会話表示は /api/chat を 1.5 秒ごと。複数ステップの操作（pickOption・applyMulti）は毎回画面を
 *     読み直して確かめる — エージェントがいつでも画面を変えうるため。openChat() → loadChat() → renderPrompt() の順に読む。
 */
'use strict';

// ── Input channel and terminal view ──
// EN: chatSend() posts keys/paste to /api/input through one promise chain, so keys arrive in the order pressed.
//     The terminal view is a redraw of tmux's screen, not a byte stream: simple and robust, ~0.5 s latency.
// KO: chatSend() 는 키·붙여넣기를 하나의 약속 사슬로 /api/input 에 보낸다 — 누른 순서대로 도착하게.
//     터미널 보기는 바이트 흐름이 아니라 tmux 화면을 다시 그린 것이다: 단순하고 튼튼하며 지연은 0.5초쯤.
// JA: chatSend() はキーや貼り付けを 1 本の Promise の鎖で /api/input に送る — 押した順に届くように。
//     端末表示はバイト列ではなく tmux 画面の描き直し: 単純で丈夫、遅れは約 0.5 秒。
// Input goes to POST /api/input (keys via tmux send-keys, text via a tmux paste buffer). The terminal view
// polls GET /api/screen while it is visible and redraws xterm.js from tmux's screen capture.
let chat = null;
// Shortcut bar. A string is sent as-is; '@…' is a special action.
const E = '\x1b';
const USAGE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="2" y="7" width="16" height="10" rx="2.5"/><path d="M20.5 10.5v3"/><rect x="4.5" y="9.5" width="6.5" height="5" rx="1" fill="currentColor" stroke="none"/></svg>';
const KEYS = [[USAGE_ICON, '@usage', '/usage'], ['esc', E], ['tab', '\t'], ['⇧tab', `${E}[Z`], ['⌫', '\x7f'], ['↵LF', '\n'], ['⏎', '\r'],
  ['Home', `${E}[H`], ['End', `${E}[F`], ['PgUp', '@pageup'], ['PgDn', '@pagedown'], ['⤓', '@copy-exit'],
  ['↑', `${E}[A`], ['↓', `${E}[B`], ['←', `${E}[D`], ['→', `${E}[C`], ['^C', '\x03'], ['^D', '\x04'],
  ['F1', `${E}OP`], ['F2', `${E}OQ`], ['F3', `${E}OR`], ['F4', `${E}OS`], ['F5', `${E}[15~`],
  ['F6', `${E}[17~`], ['F7', `${E}[18~`], ['F8', `${E}[19~`], ['F9', `${E}[20~`], ['F10', `${E}[21~`]];
function loadScript(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
}
async function loadXterm() {
  if (window.Terminal && window.FitAddon) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/xterm.css'; document.head.append(l);
  await loadScript('vendor/xterm.js');
  await loadScript('vendor/xterm-addon-fit.js');
}
// xterm measures the cell size when it opens; load the font first or the grid is off.
const termFont = () => document.fonts.load('12px GalmuriMono11').catch(() => {});
// Inputs are chained so keys arrive in the order they were pressed.
let sendChain = Promise.resolve();
// Keys typed while an earlier request is still on its way join one waiting request (same order), so fast typing does
// not queue one round trip per key (each costs ~0.1 s with psmux on Windows). The screen is read again as soon as
// the input has arrived, and once more 120 ms later (tmux on macOS answers in a few ms, before the program redraws).
// Only the last request in the chain can take more keys: anything else queued after it (a paste, a wheel report,
// a post()) ends the merging, so keys never overtake it.
let inputWaiting = null;
function chatSend(msg) {
  const c = chat; if (!c) return;
  if (termVisible() && c.gaveWay) chatFit();
  const plain = msg.type !== 'paste' && !msg.keepMode;
  if (plain && inputWaiting && inputWaiting.c === c) { inputWaiting.data += msg.data; return inputWaiting.done; }
  const job = { c, data: msg.data };
  inputWaiting = plain ? job : null;
  job.done = sendChain = sendChain.then(() => {
    if (inputWaiting === job) inputWaiting = null;   // from here on, new keys start the next request
    return api('api/input', { tmux: c.id, data: job.data, paste: msg.type === 'paste', keepMode: !!msg.keepMode });
  }).then((r) => { if (chat === c) { connState(r.ok); if (termVisible()) { pollScreen(true); setTimeout(() => pollScreen(true), 120); } } })
    .catch(() => { if (chat === c) connState(false); });
  return sendChain;
}
const post = (path, body) => { inputWaiting = null; sendChain = sendChain.then(() => api(path, body)).catch(() => {}); return sendChain; };
function connState(ok) {
  const c = chat; if (!c) return;
  // "Lost" needs failures for 8 s on end, not three quick ones: a phone network drops for a second or two all the
  // time, and the polls keep trying by themselves — the first success clears it.
  if (ok) { c.fails = 0; c.failSince = 0; } else { c.fails = (c.fails || 0) + 1; c.failSince = c.failSince || Date.now(); }
  const lost = !ok && c.fails >= 3 && Date.now() - c.failSince >= 8000;
  $('#chat-conn').className = 'chat-conn ' + (ok ? 'on' : lost ? 'off' : '');
  $('#chat-lost').hidden = !lost;
}
const termVisible = () => !!chat && (chat.mode === 'term' || chat.peek);
// Redraw xterm from a screen capture: home, then each row cleared and rewritten, then the cursor.
function drawScreen(c, s) {
  $('#chat-term').classList.remove('loading');
  if (s.cols && (c.term.cols !== s.cols || c.term.rows !== s.rows)) c.term.resize(s.cols, s.rows);
  let out = '\x1b[?25l\x1b[H';
  s.lines.forEach((l, i) => { out += '\x1b[0m\x1b[2K' + l + (i < s.lines.length - 1 ? '\r\n' : ''); });
  out += '\x1b[0m\x1b[J' + `\x1b[${s.cy + 1};${s.cx + 1}H` + (s.cursor ? '\x1b[?25h' : '');
  c.term.write(out);
}
async function pollScreen(now) {
  const c = chat;
  if (!c || !termVisible() || document.hidden || (c.polling && !now)) return;
  c.polling = true;
  try {
    // A request can hang for good when the phone comes back from another app (the connection died while the page
    // slept). Without a limit, c.polling stayed true and the terminal stayed blank until the popup was reopened.
    const r = await Promise.race([api('api/screen?tmux=' + encodeURIComponent(c.id) + '&h=' + encodeURIComponent(c.h || '')),
      new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 6000))]);
    if (chat !== c) return;
    connState(r.ok);
    if (!r.ok) return;
    const s = await r.json();
    if (s.same) return;
    c.h = s.h; c.attached = s.attached;
    drawScreen(c, s);
    if (s.attached === false) chatFit(false);
  } catch { if (chat === c) connState(false); } finally { c.polling = false; }
}
// Fit the session to the popup, but only if nobody is attached to it (the server checks too).
// EN: Two pages can show the same session (a phone and a desktop window). If both kept fitting it to their own size,
//     the pane would flip between the two widths twice a second. So the last one you touched wins: a page that sees
//     the size it asked for replaced by another gives way (c.gaveWay) and stops fitting from the poll, until you do
//     something in it (type, press a key, switch view, rotate or resize) — chatFit() with no argument claims it back.
// KO: 같은 세션을 두 화면(폰과 데스크탑 창)이 볼 수 있다. 둘 다 자기 크기로 계속 맞추면 창 폭이 1초에 두 번씩 오간다.
//     그래서 마지막으로 만진 쪽이 이긴다: 자기가 청한 크기가 다른 크기로 바뀐 것을 본 화면은 물러나고(c.gaveWay) 폴링에서
//     더는 맞추지 않는다. 그 화면에서 무언가 하면(입력·키·보기 전환·회전·크기 변경) 인자 없는 chatFit() 이 다시 가져온다.
// JA: 同じセッションを 2 つの画面（スマホとデスクトップのウィンドウ）で見られる。両方が自分の大きさに合わせ続けると、ペインの幅が
//     1 秒に 2 回入れ替わる。そこで最後に触った側が勝つ: 頼んだ大きさが別の大きさに変わったのを見た画面は譲り（c.gaveWay）、
//     ポーリングからは合わせなくなる。その画面で何かすれば（入力・キー・表示切替・回転・サイズ変更）引数なしの chatFit() が取り戻す。
function chatFit(claim = true) {
  const c = chat;
  if (!c || !termVisible() || data?.demo) return;
  if (claim) { c.gaveWay = false; c.claim = true; }   // kept until the first screen says whether anyone is attached
  if (c.attached !== false) return;
  if (!c.claim) {
    if (c.gaveWay) return;
    if (c.asked && Date.now() - c.askedAt > 2000 && `${c.term.cols}x${c.term.rows}` !== c.asked) { c.gaveWay = true; c.holds = false; return; }   // another page sized it after us
  }
  let dim;
  try { dim = c.fit.proposeDimensions(); } catch { return; }
  if (!dim || !dim.cols || !dim.rows) return;
  // Already the right size: nothing to change, but a claim is still sent once so the server knows this page holds it.
  if (dim.cols === c.term.cols && dim.rows === c.term.rows && !(c.claim && !c.holds)) { c.claim = false; return; }
  clearTimeout(c.fitT);
  c.fitT = setTimeout(() => {
    if (chat !== c) return;
    c.holds = !!c.claim || c.holds;
    post('api/resize', { tmux: c.id, cols: dim.cols, rows: dim.rows, claim: !!c.claim });   // the server refuses a fit that is not a claim while another page holds the size
    c.claim = false; c.resized = true; c.asked = `${dim.cols}x${dim.rows}`; c.askedAt = Date.now(); c.h = '';
    setTimeout(() => pollScreen(true), 200);
  }, 250);
}
// Small pixel-style icons that follow the text colour.
const svg = (d) => `<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" shape-rendering="crispEdges" aria-hidden="true">${d}</svg>`;
const ICO = {
  x: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
  min: svg('<path d="M3 12.5h10"/>'),   // "_": minimise a desktop chat window
  max: svg('<path d="M3 3h10v10H3z"/>'),   // full view of a desktop chat window
  restore: svg('<path d="M3 6h7v7H3z"/><path d="M6 6V3h7v7h-3"/>'),   // back from full view
  term: svg('<path d="M1.5 2.5h13v11h-13z"/><path d="M4 6l2.5 2L4 10M8.5 10.5H12"/>'),
  talk: svg('<path d="M1.5 2.5h13v8H7.5l-3 3v-3h-3z"/><path d="M5 6.5h6" stroke-width="1.5"/>'),
  info: svg('<path d="M8 2.5v1.5"/><path d="M6 7h2v6M5.5 13h5"/>'),
};
// ── Input hint with a pixel icon instead of a system emoji ──
// EN: The hint text ends with an emoji (🐾 / 🦖 / 🫧 per office animals), which every system draws in its own glossy style.
//     It is cut off and a one-colour 12×12 pixel icon is drawn in its place (a background image right after the text,
//     in the hint's own colour): a paw, a little running T-rex, or a fish. Hidden when the hint wraps or text is typed.
// KO: 안내 글 끝의 이모지(동물에 따라 🐾 / 🦖 / 🫧)는 기기마다 번들거리는 제 모양으로 그려진다. 그 글자를 떼고 그 자리에
//     한 가지 색 12×12 도트 그림을 그린다(글 바로 뒤 배경 그림, 안내 글과 같은 색): 발바닥, 달리는 작은 티라노, 물고기.
//     안내 글이 줄바꿈되거나 글을 치면 숨는다.
// JA: ヒント文末の絵文字（動物ごとに 🐾 / 🦖 / 🫧）は端末ごとに光沢のある別の絵になる。その文字を外し、同じ位置に単色 12×12 の
//     ドット絵を描く（文の直後の背景画像、ヒントと同じ色）：肉球、走る小さなティラノ、魚。ヒントが折り返すか入力すると隠れる。
const PH_ICONS = {
  paw: ['............', '..##....##..', '..##....##..', '.....##.....', '##...##...##', '##........##', '....####....', '...######...', '..########..', '..########..', '...##..##...', '............'],
  dino: ['......#####.', '.....##.####', '.....#######', '.....####...', '#...######..', '#..#####.#..', '##.#####....', '#######.....', '.######.....', '..####......', '..#..#......', '..##.##.....'],
  fish: ['............', '............', '....####...#', '..#######.##', '.#.#########', '.###########', '..#######.##', '....####...#', '............', '.#..........', '...#........', '............'],
};
function phIcon(kind, color) {
  const rows = PH_ICONS[kind] || PH_ICONS.paw;
  let d = '';
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') { let w = 1; while (r[x + w] === '#') w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w - 1; } });
  return 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="${color}" d="${d}"/></svg>`) + '")';
}
let phCtx = null;
function setPh(key) {
  const ta = $('#chat-text');
  const text = t(key).replace(/\s*(?:\p{Extended_Pictographic}\uFE0F?)+\s*$/u, '');
  ta.placeholder = text;
  const cs = getComputedStyle(ta), fs = parseFloat(cs.fontSize) || 15, size = Math.round(fs * 1.2);
  phCtx = phCtx || document.createElement('canvas').getContext('2d');
  phCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const x = (parseFloat(cs.paddingLeft) || 0) + phCtx.measureText(text).width + Math.round(fs * 0.35);
  const fits = x + size <= ta.clientWidth - (parseFloat(cs.paddingRight) || 0);
  let color = '#8a8a8a';
  try { color = getComputedStyle(ta, '::placeholder').color || color; } catch { /* keep the grey */ }
  ta.style.setProperty('--ph-ico', fits ? phIcon(species === 'dino' ? 'dino' : species === 'ocean' ? 'fish' : 'paw', color) : 'none');
  ta.style.setProperty('--ph-x', Math.round(x) + 'px');
  ta.style.setProperty('--ph-s', size + 'px');
}
let cwMaxOn = false;   // this desktop chat window is in full view (chatwin.js cwMax)
function chatLabels() {
  { const b = $('#chat-max'), k = cwMaxOn ? 'cw_restore' : 'cw_max'; b.hidden = !CHAT_ONLY; b.innerHTML = cwMaxOn ? ICO.restore : ICO.max; b.title = t(k); b.setAttribute('aria-label', t(k)); }
  // In a desktop chat window the header button minimises into the staff bar (chatwin.js); the phone popup closes.
  { const b = $('#chat-close'), k = CHAT_ONLY ? 'cw_min' : 'close'; b.innerHTML = ICO.x;   // 12/25 user: ✕ instead of _ (it still minimises a desktop window)
    b.title = t(k); b.setAttribute('aria-label', t(k)); }
  $('#chat-info').innerHTML = ICO.info; $('#chat-info').title = t('info'); $('#chat-info').setAttribute('aria-label', t('info'));
  setPh(document.activeElement?.id === 'chat-text' ? 'phImg' : 'ph');
  $('#chat-pic').title = t('attPick'); $('#chat-pic').setAttribute('aria-label', t('attPick'));
  $('#chat-send').setAttribute('aria-label', t('send'));
  $('#peek-msg').textContent = t('peekMsg'); $('#peek-x').innerHTML = ICO.x; $('#peek-x').setAttribute('aria-label', t('close'));
  $('#chat-lost-msg').textContent = t('lost');
  $('#chat-retry').textContent = t('retry');
  // A window opened on a plain shell keeps up when an agent starts in it later (or quits): the chat button follows.
  const now = chat && data?.agents?.find((x) => x.id === chat.id);
  if (now && now.kind !== chat.kind) { chat.kind = now.kind; $('#chat-mode').hidden = false; }
  if (chat) { const b = $('#chat-mode'), toTerm = chat.mode === 'talk', lab = toTerm ? t('modeTerm') : t('modeTalk');
    b.innerHTML = toTerm ? ICO.term : ICO.talk; b.title = lab; b.setAttribute('aria-label', lab); }
  if (chat) {
    const a = data?.agents.find((x) => x.id === chat.id);
    if (a) $('#chat-state').textContent = `${stateLine(a)}${roleOf(a) ? ' · ' + roleOf(a) : ''}`;
  }
}
let chatLockY = 0;   // page scroll position saved while a phone chat locks the page
// Repaint the header face and colour (after the office animals change).
function chatFace() {
  if (!chat) return;
  const lk = lookOf(data?.agents.find((x) => x.id === chat.id) || { id: chat.id, kind: chat.kind });
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 110; };
  $('#chat').style.setProperty('--fur', !lk.dark ? lk.fur.f : light(lk.shirt) ? lk.shirt : '#c9c2b4');
  paint($('#chat-face'), (g) => S.drawHead(g, lk));
}
async function openChat(a) {
  closeSheet();
  try { await loadXterm(); await termFont(); } catch { return; }
  if (chat) closeChat();
  const lk = lookOf(a);
  const box = $('#chat');
  // Header colour = fur colour (shirt colour for dark fur, so the text stays readable).
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 110; };
  box.style.setProperty('--fur', !lk.dark ? lk.fur.f : light(lk.shirt) ? lk.shirt : '#c9c2b4');
  paint($('#chat-face'), (g) => S.drawHead(g, lk));
  $('#chat-name').textContent = typeof a.name === 'object' ? (tx(a.name) || a.id) : a.name;
  $('#chat-conn').className = 'chat-conn';
  $('#chat-lost').hidden = true;
  box.hidden = back.hidden = false;
chatWinPlace();   // desktop: resizable/movable window at its remembered place
  const term = new window.Terminal({
    // GalmuriMono11 is crisp at 12px, and a Hangul / kana glyph is exactly two cells wide.
    fontSize: 12, cursorBlink: true, scrollback: 0,
    fontFamily: 'GalmuriMono11, ui-monospace, "SF Mono", Menlo, monospace',
    theme: { background: '#121019', foreground: '#f4efe6', cursor: '#f2a65a', selectionBackground: '#f2a65a55' },
  });
  const fit = new window.FitAddon.FitAddon();
  term.loadAddon(fit);
  $('#chat-term').textContent = '';
  term.open($('#chat-term'));
  if (!CHAT_ONLY) { markSeen(a.id); if (data) render(data); }   // its report (!) counts as seen (a chat window: the main page did it)
  // Claude and agy open in the bubble view, with a header button to switch to the terminal. Shells: terminal only.
  const talks = true;   // every session has a chat view: agents from their transcript, a shell cut at its prompts, anything else as a screen card
  chat = { id: a.id, term, fit, kind: a.kind, mode: talks ? 'talk' : 'term', attached: null,
    avatar: $('#chat-face').toDataURL(), sig: '', queue: [], h: '', fails: 0, limit: 150 };
  // Typing straight into the terminal. On phones xterm breaks up Korean jamo while composing, so phones type
  // into a transparent textarea (#chat-ime, the IME bridge below) instead; desktops type into xterm.
  term.options.disableStdin = IS_TOUCH;
  if (IS_TOUCH && term.textarea) { term.textarea.readOnly = true; term.textarea.tabIndex = -1; }
  if (!IS_TOUCH) term.onData((d) => chatSend({ type: 'input', data: d }));
  // Claim the size only when the box itself changed (keyboard, rotation, window resize), not on every observer call.
  let roW = 0, roH = 0;
  chat.ro = new ResizeObserver(() => { const el = $('#chat-term'), w = el.clientWidth, h = el.clientHeight, changed = w !== roW || h !== roH; roW = w; roH = h; chatFit(changed); });
  chat.ro.observe($('#chat-term'));
  $('#chat-mode').hidden = !talks;
  $('#chat-log').textContent = '';
  $('#chat-prompt').hidden = true;
  chatMode(chat.mode);
  if (!deskChat() && !CHAT_ONLY) {
    // iPhone home-screen apps shrink the whole web view by the status-bar height (956 → 894, a black strip at the bottom)
    // the moment body becomes position:fixed (MEOWFFICE_DIAG, 2026-11-29). There, lock with overflow only ('soft').
    // 'soft' also makes html and body one screen tall (style.css), so the document cannot scroll under the keyboard.
    const soft = IS_IOS && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);
    chatLockY = scrollY; document.documentElement.classList.add('chat-lock'); document.documentElement.classList.toggle('soft', soft);
    if (!soft) document.body.style.top = -chatLockY + 'px';
  }
  logPinned = true;
  $('#chat-term').classList.add('loading'); $('#chat-term').dataset.loading = t('termLoading');   // until the first screen arrives
  chatViewportWatch(true);
  chat.screenTimer = setInterval(() => pollScreen(false), 500);
  if (talks) chat.timer = setInterval(loadChat, 1500);
  if (innerWidth >= 768 || CHAT_ONLY) $('#chat-text').focus();
}
// ── Gadgets ──
// EN: A gadget on the desk (office.js "Gadgets") shows in #chat-gadget, above the conversation; the chat below keeps
//     working as before. The viewer code is imported only now (gadget3d.js + three.js). gadgetAsked() reads a short
//     line such as "bring the 3D viewer" / "put it away" typed in the chat: that line changes the window and is not
//     sent to the agent.
// KO: 책상에 놓인 가젯(office.js "Gadgets")은 대화 위 #chat-gadget 에 뜨고, 아래 대화는 그대로 쓴다. 뷰어 코드는 이때 처음
//     불러온다(gadget3d.js + three.js). gadgetAsked() 는 대화창에 친 "3D 뷰어 들고 와" / "치워" 같은 짧은 말을 읽는다:
//     그 말은 창만 바꾸고 에이전트에게는 보내지 않는다.
// JA: 机に置いたガジェット（office.js "Gadgets"）は会話の上の #chat-gadget に出て、下の会話はそのまま使える。ビューアのコードは
//     この時に初めて読み込む（gadget3d.js + three.js）。gadgetAsked() は会話に打った「3D ビューア持ってきて」/「しまって」の
//     ような短い一言を読む: その一言は窓を変えるだけで、エージェントには送らない。
let gadgetView = null;   // {id, view} of the gadget now on screen
let gadgetBust = 0;      // set by the reload button: the files are fetched again even if their time did not change
function gadgetAttach(id) {
  const g = (data?.gadgets || []).find((x) => x.id === id), c = chat, box = $('#chat-gadget');
  if (!g || !c || !box) return false;
  if (c.gadget === id) return true;
  gadgetDetach();
  c.gadget = id;
  const name = typeof g.name === 'object' ? (tx(g.name) || g.id) : (g.name || g.id);
  box.innerHTML = `<div class="gd-bar"><b>${esc(name)}</b>${(g.scenes || []).length > 1 ? `<select id="gd-scene" aria-label="${esc(t('gd_scene'))}">${g.scenes.map((s, i) => `<option value="${i}">${esc(typeof s.name === 'object' ? (tx(s.name) || s.file) : s.name)}</option>`).join('')}</select>` : ''}<span class="gd-file">${esc(g.file || '')}</span><span class="gd-st" id="gd-st"></span><button type="button" class="gd-ic" id="gd-reset" title="${esc(t('gd_reset'))}" aria-label="${esc(t('gd_reset'))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.2 8 3l6 5.2M4 7.4V13h3v-3h2v3h3V7.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="gd-ic" id="gd-reload" title="${esc(t('gd_reload'))}" aria-label="${esc(t('gd_reload'))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.6v2.6h-2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="gd-ic" id="gd-x" title="${esc(t('gd_off'))}" aria-label="${esc(t('gd_off'))}">✕</button></div><div class="gd-view" id="gd-view"></div>`;
  box.hidden = false;
  $('#gd-x').onclick = () => gadgetDetach();
  // Reload: ask the server for the gadget again (new scenes, a replaced file) and open it afresh, without closing the chat.
  $('#gd-reload').onclick = async () => {
    try { const r = await fetch('api/office', { cache: 'no-store' }); if (r.ok) { const d = await r.json(); if (data && Array.isArray(d.gadgets)) data.gadgets = d.gadgets; } } catch { /* keep what we have */ }
    if (chat !== c) return;
    gadgetDetach(); gadgetBust = Date.now(); gadgetAttach(id);
  };
  const st = (s) => { const el = $('#gd-st'); if (el && chat === c && c.gadget === id) el.textContent = !s ? '' : s.startsWith('fail') ? t('gd_fail') + s.slice(4) : t('gd_loading') + s.slice(7); };
  // Scenes: the gadget's own model, or one of several picked in the bar (the last pick is remembered on this device).
  const scenes = (g.scenes || []).length > 1 ? g.scenes : [g], sel = $('#gd-scene');
  const show = (i) => {
    const s = scenes[i] || scenes[0], n = scenes.indexOf(s);
    if (gadgetView) { try { gadgetView.view.dispose(); } catch { /* already gone */ } gadgetView = null; }
    if (sel) sel.value = String(n);
    box.querySelector('.gd-file').textContent = s.file || '';
    st('loading');
    const q = `api/gadget?id=${encodeURIComponent(id)}`;
    import('./gadget3d.js').then((m) => {
      if (chat !== c || c.gadget !== id || (sel && +sel.value !== n)) return;
      const view = m.mount($('#gd-view'), { model: `${q}&f=model&s=${n}&v=${s.v || g.v || 0}.${gadgetBust}`, sky: g.sky ? `${q}&f=sky&v=${g.v || 0}.${gadgetBust}` : null, baked: s.baked, orbit: s.orbit, target: s.target, onState: st });
      gadgetView = { id, view };
      $('#gd-reset').onclick = () => view.reset();
    }).catch(() => st('fail'));
  };
  if (sel) sel.onchange = () => { ls('mw.gadgetScene.' + id, sel.value); show(+sel.value); };
  show(+(ls('mw.gadgetScene.' + id) || 0));
  return true;
}
function gadgetDetach() {
  if (gadgetView) { try { gadgetView.view.dispose(); } catch { /* already gone */ } gadgetView = null; }
  const box = $('#chat-gadget');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  if (chat) chat.gadget = null;
}
function gadgetAsked(text) {
  const s = text.trim().toLowerCase(), list = data?.gadgets || [];
  if (!list.length || s.length > 60 || s.includes('\n')) return null;
  if (chat?.gadget && /(내려\s*놔|치워|갖다\s*놔|도로\s*넣어|put (it|that|the \S+( \S+)?) away|しまって|片付けて)/.test(s)) return 'off';
  if (!/(들고\s*와|가져\s*와|갖고\s*와|가지고\s*와|꺼내\s*와|bring|fetch|grab|持ってきて|もってきて)/.test(s)) return null;
  const flat = (x) => String(x).toLowerCase().replace(/\s/g, ''), sf = flat(s);
  const names = (g) => [g.id, ...(typeof g.name === 'object' ? Object.values(g.name) : [g.name])].filter(Boolean).map(flat);
  const hit = list.find((g) => names(g).some((n) => sf.includes(n)));
  return hit ? hit.id : (list.length === 1 && /(툴|가젯|gadget|tool|ガジェット|ツール)/.test(s) ? list[0].id : null);
}
function closeChat() {
  if (!chat) return;
  const c = chat; chat = null;
  c.ro?.disconnect();
  clearInterval(c.timer); clearInterval(c.screenTimer); clearTimeout(c.fitT);
  if (c.resized) api('api/resize', { tmux: c.id, reset: true }).catch(() => {});
  gadgetDetach();
  c.term.dispose();
  attClear();
  chatViewportWatch(false);
  if (document.documentElement.classList.contains('chat-lock')) {
    document.documentElement.classList.remove('chat-lock', 'soft'); document.body.style.top = '';
    scrollTo(0, chatLockY);   // soft lock too: iOS scrolls the page behind while the keyboard is up
  }
  if (document.activeElement?.closest?.('#chat')) document.activeElement.blur();   // a hidden focused box keeps the keyboard state
  $('#chat').hidden = true;
  backSync();
  iosSettle();
}
// EN: iOS home-screen apps can keep the keyboard-shrunk window (innerHeight ~568 of ~956) after the keyboard and the chat
//     are gone; the staff bar (#bar, fixed to bottom:0) then floats in the middle of the screen (user screenshot
//     2026-12-21). A one-pixel scroll and back makes Safari measure the window again.
// KO: iOS 홈 화면 앱은 키보드·대화창이 닫힌 뒤에도 키보드 때 줄어든 창 높이(약 568/956)를 그대로 둘 때가 있다. 그러면 아래
//     직원 막대(#bar, bottom:0 고정)가 화면 가운데에 떠 있다(사용자 스크린샷 12/21). 1px 스크롤했다 돌아오면 다시 잰다.
// JA: iOS のホーム画面アプリは、キーボードとチャットを閉じた後もキーボード時の縮んだ高さ(約 568/956)のままのことがある。
//     すると下のスタッフバー(#bar、bottom:0 固定)が画面の真ん中に浮く(ユーザーのスクショ 12/21)。1px スクロールして戻すと測り直す。
function iosSettle() {
  if (!IS_IOS) return;
  for (const ms of [60, 400, 1000]) setTimeout(() => {
    if (chat || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return;
    const vv = window.visualViewport;
    if (!(innerHeight < fullH - 100 || (vv && (vv.offsetTop > 1 || vv.height < fullH - 100)))) return;
    const y = scrollY; scrollTo(0, y + 1); scrollTo(0, y);
  }, ms);
}
window.visualViewport?.addEventListener('resize', () => { if (!chat) iosSettle(); });
// ── iOS Korean / Japanese IME bridge ──
// EN: iOS composes without composition events, by deleting and re-inserting ("ㄱ" → "기" → "길"). Typing straight into
//     xterm breaks the syllables apart, so phones type into a transparent textarea and we send only the difference:
//     backspaces for what shrank, characters for what grew, batched over 16 ms.
// KO: iOS 는 조합 이벤트 없이 "지웠다 다시 넣기"로 한글을 조합한다(ㄱ → 기 → 길). xterm 에 바로 치면 자모가 풀리므로
//     폰은 투명 입력칸에 치고, 바뀐 만큼만 보낸다: 줄어든 만큼 백스페이스, 늘어난 만큼 글자(16ms 모아서).
// JA: iOS は変換イベントなしに「消して入れ直す」で文字を組み立てる。xterm に直接打つと字がばらけるので、スマホは透明な
//     テキスト欄に打ち、差分だけを送る: 減った分は BackSpace、増えた分は文字（16ms まとめて）。
const isIPadOS = navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1;
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || isIPadOS;
const IS_TOUCH = ('ontouchstart' in window || navigator.maxTouchPoints > 0) && (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || isIPadOS);
const ime = $('#chat-ime');
let imeMirror = '', imeTimer = null, imeEnter = false;
const imeReset = () => { imeMirror = ''; ime.value = ''; };
function imeFlush() {
  const now = ime.value.normalize('NFC');
  let common = 0;
  while (common < imeMirror.length && common < now.length && imeMirror[common] === now[common]) common++;
  const removed = imeMirror.length - common, added = now.slice(common);
  imeMirror = now;
  // iOS Return often arrives as a newline character rather than a keydown → send it as Enter (\r).
  const nl = added.includes('\n'), submitted = nl || imeEnter;
  const payload = '\x7f'.repeat(Math.max(0, removed)) + added.replace(/\n/g, '\r') + (imeEnter && !nl ? '\r' : '');
  imeEnter = false;
  if (payload) chatSend({ type: 'input', data: payload });
  if (submitted) imeReset();
}
function imeCommit() { clearTimeout(imeTimer); if (chat && !ime.hidden) imeFlush(); imeReset(); }
ime.addEventListener('input', () => { clearTimeout(imeTimer); imeTimer = setTimeout(imeFlush, 16); });
const IME_CTRL = { Tab: '\t', Escape: '\x1b', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D',
  Home: '\x1b[H', End: '\x1b[F', PageUp: '\x1b[5~', PageDown: '\x1b[6~' };
ime.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) {          // composing: leave it to the IME, just remember a Return
    if (e.key === 'Enter' || e.keyCode === 13) imeEnter = true;
    return;
  }
  if (e.ctrlKey || e.metaKey) {
    const ch = e.key.length === 1 ? e.key.toLowerCase() : '';
    if (ch >= 'a' && ch <= 'z') { e.preventDefault(); imeCommit(); chatSend({ type: 'input', data: String.fromCharCode(ch.charCodeAt(0) - 96) }); }
    return;
  }
  if (e.key === 'Enter') { e.preventDefault(); imeEnter = false; imeCommit(); chatSend({ type: 'input', data: e.shiftKey ? '\n' : '\r' }); return; }
  if (e.key === 'Backspace') { if (ime.value.length === 0) { e.preventDefault(); chatSend({ type: 'input', data: '\x7f' }); } return; }
  const seq = IME_CTRL[e.key];
  if (seq) { e.preventDefault(); imeCommit(); chatSend({ type: 'input', data: seq }); }
});
ime.addEventListener('blur', imeCommit);

// When the chat log changes height (keyboard up/down), keep the view anchored to the bottom.
// Browsers anchor to the top, which would hide what you were reading under the keyboard.
// logPinned: the view follows the newest message until the reader scrolls away by hand (finger, wheel, scrollbar,
// keys). A drift caused by layout alone (the popup resized on return from another app, a prompt opening, the input
// growing) is not a reader's choice, so it must not stop the view from following (reported 2026-12-01, iPhone).
let logPinned = true;
let logWatch = () => {};   // watch the bubbles of a fresh redraw for late height changes
const imgDim = new Map();   // picture src → [width, height, log width] as last drawn
const imgKey = (src) => (src.length > 300 ? src.length + ':' + src.slice(-80) : src);   // pasted thumbnails are long data: URLs
{
  const log = $('#chat-log');
  let fromBottom = 0, handAt = 0;
  const hand = () => { handAt = Date.now(); };
  for (const ev of ['touchstart', 'touchmove', 'wheel', 'pointerdown']) log.addEventListener(ev, hand, { passive: true });
  addEventListener('keydown', (e) => { if (/^(Page|Arrow(Up|Down)|Home|End)/.test(e.key) && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName || '')) hand(); }, true);
  const remember = () => { fromBottom = Math.max(0, log.scrollHeight - log.scrollTop - log.clientHeight); };
  log.addEventListener('scroll', () => {
    remember();
    if (fromBottom < 80) logPinned = true;
    else if (Date.now() - handAt < 2500) logPinned = false;     // 2.5 s covers a flick's momentum
  }, { passive: true });
  new ResizeObserver(() => {
    if (log.hidden) return;
    log.scrollTop = logPinned ? log.scrollHeight : log.scrollHeight - log.clientHeight - fromBottom;
  }).observe(log);
  new MutationObserver(remember).observe(log, { childList: true });
  // Pictures: a redraw rebuilds every <img>, and until each one is decoded again it has no height, so the log
  // shrank and grew and the view jumped (worst on phones, in chats with many pictures; reported 2026-12-07).
  // The size a picture was drawn at is remembered (imgDim) and written into the next redraw, so nothing moves.
  // A picture seen for the first time still grows once: follow the bottom, or hold the reader's place.
  log.addEventListener('load', (e) => {
    const im = e.target; if (!im.classList || !im.classList.contains('cimg')) return;
    const src = imgKey(im.getAttribute('src') || '');
    const cs = getComputedStyle(im);
    if (imgDim.size > 3000) imgDim.clear();
    imgDim.set(src, [cs.width, cs.height, log.clientWidth]);
  }, true);
  // Anything that changes a bubble's height after it was drawn (a picture or video arriving, a group opening):
  // follow the bottom while pinned, or hold the reader's place when the change is above the view. On an iPhone a
  // video's height arrives late and pushed the newest messages out of sight (screen recording 2026-12-07).
  let kidH = new WeakMap();
  const kidRO = new ResizeObserver((ents) => {
    if (log.hidden) return;
    const top = log.getBoundingClientRect().top; let up = 0;
    for (const e of ents) {
      const h = e.contentRect.height, was = kidH.get(e.target); kidH.set(e.target, h);
      if (was !== undefined && was !== h && e.target.getBoundingClientRect().top < top) up += h - was;
    }
    if (logPinned) log.scrollTop = log.scrollHeight;
    else if (up) log.scrollTop += up;
  });
  logWatch = () => { kidRO.disconnect(); kidH = new WeakMap(); for (const el of log.children) kidRO.observe(el); };
}

// ── Bubble view ──
// Terminal peek: slide the terminal up over the bubbles for screens that never reach the transcript (/usage …).
// With an empty input box the key bar (esc, arrows, ⏎) still goes to the terminal, so those screens stay usable.
function peek(on) {
  const c = chat; if (!c || (on && c.mode !== 'talk')) return;
  c.peek = on; c.sig = '';
  $('.chat-screen').classList.toggle('peek', on);
  $('#chat-peek').hidden = !on;
  $('#chat-term').style.visibility = c.mode === 'talk' && !on ? 'hidden' : '';
  if (on) { $('#chat-prompt').hidden = true; c.h = ''; pollScreen(true); chatFit(); }
}
// One ✕ closes it. If that screen is still up (blocked), also send esc to close it in the terminal.
// If it is already gone, no esc: for a working cat esc means "stop". (No esc for a question prompt either — it would cancel it.)
$('#peek-x').addEventListener('click', () => { if (!chat) return; if (chat.blocked) chatSend({ type: 'input', data: E }); peek(false); loadChat(); });
function chatMode(m) {
  if (chat.usage) usageClose(m === 'term');
  chat.mode = m;
  if (m === 'talk' && !chat.timer) chat.timer = setInterval(loadChat, 1500);   // polling stops when a chat had no transcript; restart it
  peek(false);
  $('#chat-log').hidden = m !== 'talk';
  $('#chat-term').style.visibility = m === 'talk' ? 'hidden' : '';   // keeps its place for size measurement
  if (m !== 'talk') $('#chat-prompt').hidden = true;
  // The terminal view types straight into the terminal (no input box); the bubble view uses the box.
  imeCommit();
  $('#chat-form').hidden = m !== 'talk';
  $('#chat-ime').hidden = !(m === 'term' && IS_TOUCH);
  if (m === 'term') { chat.h = ''; pollScreen(true); chatFit(); if (!IS_TOUCH) chat.term.focus(); }
  chatLabels();
  if (m === 'talk') { chat.sig = ''; loadChat(); }
}
$('#chat-mode').addEventListener('click', () => chat && chatMode(chat.mode === 'talk' ? 'term' : 'talk'));
function mdInline(p) {
  return esc(p).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/^#{1,4} (.+)$/gm, '<b>$1</b>').replace(/\n/g, '<br>');
}
// Markdown tables (| a | b | + |---|---| line) become real tables; other text keeps the simple inline rules.
function mdBlocks(p) {
  const lines = p.split('\n'), out = [];
  let buf = [];
  const flush = () => { if (buf.length) { out.push(mdInline(buf.join('\n'))); buf = []; } };
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const isSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|.*\|\s*$/.test(lines[i]) && i + 1 < lines.length && isSep(lines[i + 1])) {
      flush();
      const head = cells(lines[i]); i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      i--;
      out.push(`<div class="mdtbl"><table><thead><tr>${head.map((h) => `<th>${mdInline(h)}</th>`).join('')}</tr></thead><tbody>` +
        rows.map((r) => `<tr>${head.map((_, k) => `<td>${mdInline(r[k] || '')}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>');
    } else buf.push(lines[i]);
  }
  flush();
  return out.join('<br>');
}
// Terminal colours → HTML (for a shell's output and the screen card): SGR colours, bold, dim, underline, reverse.
const ANSI16 = ['#2b2a36', '#ff6a55', '#5fbf7a', '#e8c35a', '#6f9bd8', '#c58fd8', '#5fc8c8', '#d9d6e6', '#6f6b85', '#ff8f7d', '#8ee0a2', '#ffe08a', '#9bbcf0', '#e0b0f0', '#8fe6e6', '#ffffff'];
function ansi256(n) {
  if (n < 16) return ANSI16[n];
  if (n >= 232) { const v = 8 + (n - 232) * 10; return `rgb(${v},${v},${v})`; }
  const k = n - 16, f = (v) => (v ? 55 + v * 40 : 0);
  return `rgb(${f(Math.floor(k / 36))},${f(Math.floor(k / 6) % 6)},${f(k % 6)})`;
}
function ansi(s) {
  let out = '', st = {}, open = false;
  const span = () => {
    const css = [], fg = st.rev ? st.bg || '#121019' : st.fg, bg = st.rev ? st.fg || '#d9d6e6' : st.bg;
    if (fg) css.push('color:' + fg); if (bg) css.push('background:' + bg);
    if (st.b) css.push('font-weight:700'); if (st.d) css.push('opacity:.6'); if (st.u) css.push('text-decoration:underline'); if (st.i) css.push('font-style:italic');
    if (open) out += '</span>';
    open = css.length > 0;
    if (open) out += `<span style="${css.join(';')}">`;
  };
  const parts = String(s).split(/\x1b\[([0-9;:]*)m/);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) { out += esc(parts[i].replace(/\x1b\[[0-9;:?]*[A-Za-z]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)?/g, '')); continue; }
    const c = parts[i].split(/[;:]/).map((x) => +x || 0);
    for (let k = 0; k < c.length; k++) {
      const n = c[k];
      if (n === 0) st = {}; else if (n === 1) st.b = 1; else if (n === 2) st.d = 1; else if (n === 3) st.i = 1; else if (n === 4) st.u = 1; else if (n === 7) st.rev = 1;
      else if (n === 22) { st.b = 0; st.d = 0; } else if (n === 23) st.i = 0; else if (n === 24) st.u = 0; else if (n === 27) st.rev = 0;
      else if (n >= 30 && n <= 37) st.fg = ANSI16[n - 30]; else if (n >= 90 && n <= 97) st.fg = ANSI16[n - 82]; else if (n === 39) st.fg = '';
      else if (n >= 40 && n <= 47) st.bg = ANSI16[n - 40]; else if (n >= 100 && n <= 107) st.bg = ANSI16[n - 92]; else if (n === 49) st.bg = '';
      else if (n === 38 || n === 48) {
        const key = n === 38 ? 'fg' : 'bg';
        if (c[k + 1] === 5) { st[key] = ansi256(c[k + 2] || 0); k += 2; } else if (c[k + 1] === 2) { st[key] = `rgb(${c[k + 2] || 0},${c[k + 3] || 0},${c[k + 4] || 0})`; k += 4; }
      }
    }
    span();
  }
  return out + (open ? '</span>' : '');
}
// ── Screen popup: a terminal menu, lightly dressed ──
// EN: scrParts(lines) reads a /command's screen (as captured, with colours) and finds only what can be pressed: the
//     tab row ("Settings  [Status]  Config …": the tab with a background is the open one) and the list the "❯" cursor
//     is in. Everything else stays the terminal's own text. Tabs and rows become buttons that send the arrow keys the
//     terminal would need (and Enter for a row); nothing is decided here.
// KO: scrParts(lines) 는 /명령 화면(색 포함)을 읽어 누를 수 있는 것만 찾는다: 탭 줄(배경색이 있는 탭이 열린 탭)과 "❯" 커서가
//     있는 목록. 나머지는 터미널 글 그대로다. 탭과 줄은 터미널에 필요한 화살표 키(줄은 Enter 까지)를 보내는 단추가 된다.
// JA: scrParts(lines) は /コマンドの画面（色つき）を読み、押せるものだけを探す: タブ行（背景色のあるタブが開いているタブ）と
//     「❯」カーソルのあるリスト。ほかは端末の文字のまま。タブと行は、端末に必要な矢印キー（行は Enter まで）を送るボタンになる。
const scrPlain = (s) => s.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?/g, '').replace(/\x1b\[[0-9;:?]*[A-Za-z]/g, '');
function scrParts(lines) {
  const plain = lines.map(scrPlain);
  let title = '', tabs = null, from = 0;
  // (A dialog is drawn under a ▔ rule; what is above it is the conversation. Its tab row is in the first lines there.)
  const top = plain.reduce((a, l, i) => (/^\s*▔{8,}\s*$/.test(l) ? i + 1 : a), 0);
  for (let i = top; i < Math.min(lines.length, top + 8) && !tabs; i++) {
    const sel = lines[i].match(/\x1b\[(?:[0-9;]*;)?(?:48;[0-9;]*|7)m([^\x1b]+)/);
    const toks = plain[i].trim().split(/\s{2,}/).filter(Boolean);
    if (!sel || toks.length < 3 || toks.some((x) => x.length > 18)) continue;
    // The dialog's name comes first, styled (bold, perhaps coloured) and not the open tab; the other tabs are plain.
    const ti = lines[i].match(/^\s*(?:\x1b\[[0-9;]*m)+([^\x1b]+)\x1b\[/);
    if (ti && ti[1].trim() === toks[0] && toks[0] !== sel[1].trim()) { title = toks.shift(); }
    const cur = toks.indexOf(sel[1].trim());
    if (cur < 0) continue;
    tabs = { names: toks, cur, at: toks.map((n) => [plain[i].indexOf(n) + 2, i + 1]) }; from = i + 1;
    // A tab row too long for the screen goes on in the next line, set in.
    while (from < lines.length && /^\s{6,}\S/.test(plain[from]) && !/\x1b\[/.test(lines[from])) {
      const more = plain[from].trim().split(/\s{2,}/);
      if (more.some((x) => x.length > 18)) break;
      tabs.names.push(...more); tabs.at.push(...more.map((n) => [plain[from].indexOf(n) + 2, from + 1])); from++;
    }
  }
  // No tabs: a dialog starts under the last rule above its cursor (what is left of the conversation above is dropped),
  // and a bold line on its own right there is its title.
  const isRule = (l) => /^\s*[─━▔▁═]{8,}\s*$/.test(l);
  if (!tabs) {
    from = top;
    const c0 = plain.findIndex((l, i) => i >= top && /^\s*❯\s/.test(l)), end = c0 >= 0 ? c0 : plain.length;
    for (let i = top; i < end; i++) if (isRule(plain[i])) from = i + 1;
    let j = from; while (j < plain.length && !plain[j].trim()) j++;
    const h = j < plain.length && lines[j].match(/^\s*\x1b\[1m([^\x1b]+)\x1b\[0m\s*$/);
    if (h) { title = h[1].trim(); from = j + 1; }
  }
  // The list: rows at the cursor's indent; deeper rows continue the one above; "↓ 23 more" scrolls.
  const ci = plain.findIndex((l, i) => i >= from && /^\s*❯\s/.test(l));
  const rows = plain.map(() => null);   // per line: {k: item number} | undefined
  let curK = -1;
  if (ci >= 0) {
    // (A list of choices marks the chosen one with ✔ and sets the others two columns in: both are rows there.)
    const ind = plain[ci].indexOf('❯') + 2, curCol = plain[ci].search(/[^\s❯]/);
    const marked = /❯\s+[✔✓]/.test(plain[ci]) || curCol === ind + 2, col = (l) => l.search(/[^\s❯]/);
    const isItem = (l) => (marked ? (col(l) === ind + 2 || col(l) === ind) : col(l) === ind);
    const isMore = (l) => /^\s*[↓↑] \d+ more/.test(l), inList = (l) => l.trim() && (isItem(l) || /^\s*$/.test(l.slice(0, ind + 1)));
    let a = ci, z = ci;
    // (Groups of rows may be set apart by one empty line; a row that cannot be chosen, like a group's heading, is
    // still drawn as a row: pressing it does nothing, see scrGo.)
    const up = (i) => (i - 1 >= from && inList(plain[i - 1]) ? 1 : i - 2 >= from && !plain[i - 1].trim() && isItem(plain[i - 2]) ? 2 : 0);
    const dn = (i) => (i + 1 < plain.length && inList(plain[i + 1]) ? 1 : i + 2 < plain.length && !plain[i + 1].trim() && isItem(plain[i + 2]) ? 2 : 0);
    for (let s; (s = up(a));) a -= s;
    for (let s; (s = dn(z));) z += s;
    let k = -1;
    for (let i = a; i <= z; i++) {
      if (!plain[i].trim()) continue;
      if (isMore(plain[i])) { rows[i] = { more: plain[i].trim()[0] === '↓' ? 1 : -1 }; continue; }
      if (isItem(plain[i])) k++;
      if (k >= 0) rows[i] = { k };
      if (i === ci) curK = k;
    }
    const last = k;
    rows.forEach((x) => { if (x && x.more) x.k = x.more > 0 ? last + 1 : -1; });
  }
  // focus: the cursor is live (not greyed out: then the keys are with the tab row or a search box above the list).
  // canTab: the screen says the left / right keys switch tabs now (in a list they may change a value instead).
  const focus = ci >= 0 && !/\x1b\[(?:2|38;5;24\d)m❯/.test(lines[ci]);
  // (Also when the cursor is not live in a list: with no list, or the keys above it, left / right cannot change a
  // value. The hint line itself may be cut off on a short screen.)
  const canTab = plain.some((l) => /←\/→ to switch/.test(l)) || !focus;
  const text = (k) => plain.filter((_, i) => rows[i] && !rows[i].more && rows[i].k === k).join(' ').replace(/❯/, '').replace(/\s+/g, ' ').trim();
  // wide: the screen draws with block characters (bars, a heat map): its lines must keep their columns.
  const wide = plain.some((l, i) => i >= from && /[█▓▒░┃▌▐]|·{6,}/.test(l));
  // back: a screen opened from another one ("esc to go back"): its button is Back, not ✕.
  const back = plain.some((l) => /esc to go back/i.test(l));
  const lineOf = (k) => rows.findIndex((x) => x && !x.more && x.k === k);
  // Where a click lands (column, row; 1-based, line i of the capture is screen row i + 1): each row's own text, and
  // two more things that can be clicked in the terminal: a second row of tabs inside a tab ("Overview  Models": the
  // one with a background is open) and a search box ("⌕ …").
  rows.forEach((x, i) => { if (x && !x.more) x.at = [plain[i].search(/[^\s❯]/) + 2, i + 1]; });
  const subs = {}, finds = {};
  plain.forEach((l, i) => {
    if (i < from || rows[i]) return;
    if (/^\s*⌕/.test(l)) { finds[i] = [l.indexOf('⌕') + 3, i + 1]; return; }
    const sel = lines[i].match(/\x1b\[(?:[0-9;]*;)?(?:48;[0-9;]*|7)m([^\x1b]+)/), toks = l.trim().split(/\s{2,}/).filter(Boolean);
    if (!sel || toks.length < 2 || toks.some((x) => x.length > 18) || /[█▓▒░]/.test(l)) return;
    const cur = toks.indexOf(sel[1].trim());
    if (cur >= 0) subs[i] = { names: toks, cur, at: toks.map((n) => [l.indexOf(n) + 2, i + 1]) };
  });
  return { title, tabs, from, rows, curK, focus, canTab, text, wide, isRule, back, ci, lineOf, subs, finds };
}
// One screen line → "label   value" as two columns when it has that shape (so a narrow phone wraps each side on its
// own instead of breaking the terminal's alignment); a deeply indented line continues the value column.
function scrCols(raw) {
  const m = raw.match(/^(\s{0,6})(.*?\S)(\s{2,})(\S.*)$/);
  if (m && scrPlain(m[2]).length <= 40) return `<span class="sc-a${scrPlain(m[2]).length <= 4 ? ' n' : ''}">${ansi(m[2])}</span><span class="sc-b">${ansi(m[4])}</span>`;   // "1." + the rest: a narrow first column
  const d = raw.match(/^(\s{12,})(\S.*)$/);
  if (d) return `<span class="sc-a"></span><span class="sc-b">${ansi(d[2])}</span>`;
  const t = raw.match(/^(\s{0,8})(.*)$/);
  return `<span class="sc-w${t[1].length >= 5 ? ' in' : ''}">${ansi(t[2])}</span>`;
}
function scrHtml(lines) {
  const p = scrParts(lines);
  let h = '';
  if (p.tabs) h += `<div class="scr-tabs">${p.tabs.names.map((n, i) => `<button type="button" class="${i === p.tabs.cur ? 'on' : ''}" data-tab="${i - p.tabs.cur}" data-x="${p.tabs.at[i][0]}" data-y="${p.tabs.at[i][1]}">${esc(n)}</button>`).join('')}</div>`;
  let open = -2;
  const body = [];
  for (let i = p.from; i < lines.length; i++) {
    const x = p.rows[i];
    if (x) {
      const text = `<span class="sc">${scrCols(lines[i].replace(/^(\s*)(?:\x1b\[[0-9;]*m)*❯(?:\x1b\[[0-9;]*m)*/, '$1 '))}</span>`;
      if (x.k === open && !x.more) { body[body.length - 1] = body[body.length - 1].replace(/<\/button>$/, text + '</button>'); continue; }
      open = x.more ? -2 : x.k;
      body.push(`<button type="button" class="scr-row${x.k === p.curK ? (p.focus ? ' on' : ' at') : ''}${x.more ? ' more' : ''}" data-row="${x.k - p.curK}"${x.more ? ' data-more="1"' : ` data-x="${x.at[0]}" data-y="${x.at[1]}"`}>${text}</button>`);
    } else {
      open = -2;
      const sb = p.subs[i], fd = p.finds[i];
      if (sb) { body.push(`<div class="scr-tabs sub">${sb.names.map((n, j) => `<button type="button" class="${j === sb.cur ? 'on' : ''}" data-sub="${j - sb.cur}" data-x="${sb.at[j][0]}" data-y="${sb.at[j][1]}">${esc(n)}</button>`).join('')}</div>`); continue; }
      if (fd) { body.push(`<button type="button" class="scr-find" data-find="1" data-x="${fd[0]}" data-y="${fd[1]}">${ansi(lines[i].trim())}</button>`); continue; }
      if (p.isRule(scrPlain(lines[i]))) body.push('<hr class="scr-hr">');
      else if (p.wide) body.push(`<div class="scr-l sc-pre">${ansi(lines[i]) || ' '}</div>`);
      else body.push(`<div class="scr-l sc">${scrCols(lines[i])}</div>`);
    }
  }
  return { title: p.title, back: p.back, html: h + `<div class="scr-body${p.wide ? ' wide' : ''}">${body.join('')}</div>` };
}
// A press in the popup → keys, checked against the screen at each step (the same key means different things
// depending on where the terminal's focus is: in a settings list, left / right change a value).
//   tab:  only when the screen says left / right switch tabs; otherwise the cursor is first walked back up to the top.
//   row:  the cursor is walked to that row; pressing the row the cursor is already on sends Enter.
let scrBusy = false;
async function scrGo(c, b) {
  if (scrBusy) return;
  scrBusy = true;
  const UP = '\x1b[A', DN = '\x1b[B', LT = '\x1b[D', RT = '\x1b[C';
  const key = async (seq) => { chatSend({ type: 'input', data: seq }); await nap(260); };
  const look = async () => { try { const r = await readChat(c); return r.screen && r.screen.length ? scrParts(r.screen) : null; } catch { return null; } };
  // A real click on that cell of the terminal, when the program takes mouse events (Claude Code does: a click opens
  // a tab, puts the cursor on a row, or moves the keys to a search box). ok false: no mouse there → arrow keys below.
  const click = async () => {
    if (!b.dataset.x) return false;
    try { const j = await (await api('api/click', { tmux: c.id, x: +b.dataset.x, y: +b.dataset.y })).json(); await nap(350); return !!j.ok; } catch { return false; }
  };
  try {
    let p = await look(); if (!p) return;
    if (b.dataset.find) { await click(); return; }
    if (b.dataset.sub !== undefined) {
      // A tab inside a tab: the click takes the keys to that row; left / right then move along it. (Never with a
      // live list cursor on screen: there the same keys could change a value.)
      const want = b.textContent, at = (q) => Object.values(q.subs).find((s) => s.names.includes(want));
      if (!(await click())) return;
      p = await look(); const s = p && at(p);
      if (!s || p.focus) return;
      const n = s.names.indexOf(want) - s.cur;
      if (n) await key((n < 0 ? LT : RT).repeat(Math.abs(n)));
      return;
    }
    if (b.dataset.tab !== undefined) {
      const want = b.textContent;
      if (!p.tabs || !p.tabs.names.includes(want)) return;
      if (await click()) { p = await look(); if (!p || !p.tabs || p.tabs.names[p.tabs.cur] === want) return; }
      if (!p.canTab && p.focus && p.curK > 0) await key(UP.repeat(p.curK));
      for (let i = 0; i < 5; i++) { p = await look(); if (!p || !p.tabs || p.canTab) break; await key(UP); }
      if (!p || !p.tabs || !p.canTab) return;
      const n = p.tabs.names.indexOf(want) - p.tabs.cur;
      if (n) await key((n < 0 ? LT : RT).repeat(Math.abs(n)));
    } else if (b.dataset.more) {
      for (let i = 0; i < 4 && p && !p.focus; i++) { await key(DN); p = await look(); }
      if (p) await key((+b.dataset.row < 0 ? UP : DN).repeat(Math.max(1, Math.abs(+b.dataset.row))));
    } else {
      const sq = (x) => x.replace(/\s+/g, ''), want = sq(b.textContent), find = (q) => { for (let k = 0; k < 80; k++) { const x = q.text(k); if (!x) return -1; if (sq(x) === want) return k; } return -1; };
      // First a click on the row itself: the cursor goes straight there. Enter only once the screen shows it there.
      if (await click()) { p = await look(); if (!p) return; if (p.focus && find(p) >= 0 && find(p) === p.curK) { await key('\r'); return; } }
      for (let i = 0; i < 4 && p && !p.focus; i++) { await key(DN); p = await look(); }
      if (!p || !p.focus) return;
      // Walk the cursor to the row: one jump by the number of rows between, then single steps (rows that cannot be
      // chosen are skipped by the terminal, so the jump may overshoot). One press selects: Enter goes only once the
      // screen shows the cursor on that very row; a row the cursor never reaches (a heading) gets no key at all.
      let stuck = 0, was = -1;
      for (let i = 0; i < 30 && p && p.focus; i++) {
        const k = find(p); if (k < 0) return;
        if (k === p.curK) { await key('\r'); return; }
        if (p.ci === was && ++stuck >= 2) return;
        if (p.ci !== was) stuck = 0;
        was = p.ci;
        const n = k - p.curK;
        await key((n < 0 ? UP : DN).repeat(i ? 1 : Math.abs(n)));
        p = await look();
      }
    }
  } finally { scrBusy = false; if (chat === c) { c.sig = ''; loadChat(); } }
}
function md(s) {
  return s.split('```').map((p, i) => (i % 2 ? `<pre>${esc(p.replace(/^[\w+-]*\n/, ''))}</pre>` : mdBlocks(p.trim()))).join('');
}
// scr=1 (for a while after a /command): also send the screen itself, for a card in the chat.
// scr=1 (after a /command was sent from here): a menu that /command opened (/model …) also comes as a screen, for the popup.
const readChat = (c) => getJSON('api/chat?tmux=' + encodeURIComponent(c.id) + (c.limit > 150 ? '&limit=' + c.limit : '') + (c.slashAt ? '&scr=1' : ''));
// Older bubbles: scrolling to the top of the chat asks for 300 more (up to 2000; the server reads further back in the
// transcript), keeping the view where it was.
$('#chat-log').addEventListener('scroll', () => {
  const c = chat, log = $('#chat-log');
  if (!c || c.mode !== 'talk' || c.older || c.loading || log.scrollTop > 60 || !c.full || c.limit >= 2000) return;
  c.older = true; c.limit = Math.min(2000, c.limit + 300); c.sig = '';
  const fromBottom = log.scrollHeight - log.scrollTop;
  loadChat().finally(() => { if (chat === c) { log.scrollTop = log.scrollHeight - fromBottom; c.older = false; } });
}, { passive: true });
const imgKeep = (src, lw) => { const d = imgDim.get(imgKey(src)); return d && d[2] === lw ? ` style="width:${d[0]};height:${d[1]}"` : ''; };
async function loadChat() {
  const c = chat;
  if (!c || c.mode !== 'talk' || document.hidden) return;
  if (c.loading && Date.now() - c.loading < 9000) return;   // one request at a time: a slow server must not get a pile of them
  c.loading = Date.now();
  let r;
  try { r = await Promise.race([readChat(c), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]); } catch { c.loading = 0; return; }
  c.loading = 0;
  if (chat !== c) return;
  if (!r.items) {   // no transcript (shell, or agy started without a conversation id) → terminal only
    // One empty answer is not proof: on a busy machine the lookup can time out. A chat that already showed bubbles
    // stays as it is; a new one waits for three empty answers in a row.
    c.noItems = (c.noItems || 0) + 1;
    if ((c.kind === 'claude' || c.kind === 'agy') && (c.hadItems || c.noItems < 3)) return;
    // No transcript yet (e.g. Claude before its first turn): show the terminal, keep the chat button for later.
    clearInterval(c.timer); c.timer = 0; if (c.kind !== 'claude' && c.kind !== 'agy') $('#chat-mode').hidden = true; chatMode('term'); return;
  }
  c.noItems = 0; c.hadItems = true;
  // "blocked" (another screen holds the input box) flickers briefly, e.g. while agy types a report.
  // So the terminal never pops up or down by itself — only the battery key, a /command or "Show it" raise it,
  // and ✕ lowers it — and the warning strip needs 3 s of blocked to appear and 3 s of clear to go.
  {
    const now = Date.now();
    if (r.blocked) { c.okSince = 0; c.blkSince = c.blkSince || now; if (now - c.blkSince >= 3000) c.stuck = true; }
    else { c.blkSince = 0; c.okSince = c.okSince || now; if (now - c.okSince >= 3000) c.stuck = false; }
  }
  const a = data?.agents.find((x) => x.id === c.id);
  const working = a && a.state === 'working';
  const last = r.items[r.items.length - 1];
  // Queue: a sent message stays as a faded bubble until it shows up in the transcript. A working cat may take
  // minutes to read it (Claude Code queues it), so it is never dropped on a timer. Messages written while the
  // terminal is blocked are held and sent, in order, once that screen closes.
  c.blocked = !!r.blocked; c.overlay = !!(r.blocked || r.prompt);
  c.box = r.box || '';   // leftover text in the terminal input box — our message would be appended, so hold
  // Mirror: what the terminal's own input box holds (↑ for an earlier message, a completion) shows in the chat box
  // while that is empty or still shows what was mirrored before. Not right after sending: our own text passes
  // through that box on its way in.
  {
    const ta = $('#chat-text'), mine = c.queue.some((q) => !q.cmd) || Date.now() - (c.sentAt || 0) < 2500;
    if (!mine && !att.length && (ta.value === '' || ta.value === c.mirror) && ta.value !== c.box) {
      ta.value = c.box; c.mirror = c.box;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (ta.value !== c.mirror && !c.box) c.mirror = '';
  }
  const now = Date.now();
  // Claude Code's own queue (r.waiting) is the real one: drop our copies once they appear there or in the transcript.
  const wait = r.waiting || [];
  // A /command is written to the transcript only once it is over (/compact: a minute later), and some never are (/usage).
  // Its bubble stays until the record is there, or until nothing has been running or open for a few seconds.
  const cmdOn = working || !!r.live?.status || !!r.screen || !!r.blocked;
  c.queue = c.queue.filter((q) => {
    if (!q.cmd) return true;
    if (cmdOn) q.on = now;
    return now - (q.on || q.at) < 8000 && !r.items.some((x) => x.role === 'u' && x.text?.startsWith('/') && x.ts && Date.parse(x.ts) >= q.at - 2000);
  });
  c.queue = c.queue.filter((q) => q.hold || q.cmd || !(r.items.some((x) => x.role === 'u' && x.ts && Date.parse(x.ts) >= q.at - 2000)
    || wait.some((w) => w.ts && Date.parse(w.ts) >= q.at - 2000)));
  if (!working && !data?.demo) for (const q of c.queue) if (!q.hold && !q.cmd && now - q.at > 20000) q.lost = true;   // idle, yet 20 s and not there
  if (!r.blocked && !r.prompt && !c.box && now - c.okSince >= 1500 && !c.flushing && c.queue.some((q) => q.hold)) flushQueue(c);   // not in a brief gap
  const sig = [r.items.length, last?.id, last?.ok, last?.kind === 'out' ? last.text.length + (last.run ? 'r' : '') : '', !!r.screen, !!(c.slashAt), working, a?.tool, wait.length, wait[wait.length - 1]?.ts, c.queue.map((q) => q.at + (q.hold ? 'h' : q.lost ? 'l' : '')).join(), !!c.box, lang, JSON.stringify(r.prompt), c.stuck, c.peek].join('|');
  c.full = r.more ?? r.items.length >= c.limit;   // there may be older ones to load
  // The turn in progress, read from the screen (r.live: the words being written, the tool call now running, the
  // spinner line): filled into the last bubble in place on every poll, so writing shows without a redraw.
  // The screen card (r.screen: a /command's screen, a settings or usage screen, a full-screen program): filled in place.
  // (A popup over the chat, as the terminal draws it: nothing is rebuilt as bubbles. Esc or the popup's ✕ closes the screen.)
  const scrSet = () => {
    const box = $('#chat-scr'), on = !!(r.screen && r.screen.length) && !c.usage;
    // The /command's screens are over once the input box is back (or ten minutes on): later menus are questions again.
    if (c.slashAt && ((!on && Date.now() - c.slashAt > 4000) || Date.now() - c.slashAt > 600000)) c.slashAt = 0;
    if (box.hidden === on) { box.hidden = !on; if (on) box.querySelector('.scr-h button').title = t('close'); }
    c.scrOn = on;
    if (!on) return;
    const el = box.querySelector('.scr-main'), key = r.screen.join('\n');
    if (el._h === key) return;
    const top = el.querySelector('.scr-body')?.scrollTop || 0, v = scrHtml(r.screen);
    el._h = key; el.innerHTML = v.html; box.querySelector('.scr-h span').textContent = v.title || t('scr_title');
    const xb = box.querySelector('.scr-h button'); box.classList.toggle('back', !!v.back); xb.textContent = v.back ? '‹ ' + t('scr_back') : '✕'; xb.title = v.back ? t('scr_back') : t('close');
    const nb = el.querySelector('.scr-body'); if (nb) nb.scrollTop = top;
  };
  scrSet();
  const liveSet = () => {
    const b = $('#chat-log .msg.typing'); if (!b) return;
    const lv = r.live || {}, tx = b.querySelector('.live-text');
    const set = (sel, h) => { const el = b.querySelector(sel); if (el._h !== h) { el._h = h; el.innerHTML = h; } el.hidden = !h; };
    if (tx.textContent !== (lv.text || '')) tx.textContent = lv.text || '';
    tx.hidden = !lv.text;
    // The tool call now running: what it is, the command, and the last lines it has printed.
    const ru = lv.run;
    set('.live-run', ru ? `<div class="lr-t">${esc(ru.title)}</div>${ru.cmd ? `<pre class="lr-c">${esc(ru.cmd)}</pre>` : ''}${ru.out ? `<pre class="lr-o">${esc(ru.out)}</pre>` : ''}` : '');
    // Its to-do list (shown under the spinner on screen): done / all, then one line each.
    const tk = lv.tasks || [], all = tk.filter((x) => x.d >= 0).length, done = tk.filter((x) => x.d === 1).length;
    set('.live-tasks', tk.length ? (all ? `<li class="lt-n">${esc(t('lv_tasks', { done, all }))}</li>` : '') +
      tk.map((x) => `<li class="${['lt-note', 'lt-open', 'lt-done', 'lt-now'][x.d + 1]}">${x.d < 0 ? '' : '<i></i>'}${esc(x.t)}</li>`).join('') : '');
    const lab = lv.status || toolText(a?.tool) || t('st_working'), el = b.querySelector('.live-lab');
    if (el.textContent !== lab) el.textContent = lab;
    b.classList.toggle('live', !!(lv.text || ru || tk.length));
    // The card above already shows the call that is running: its one-line row would say it twice.
    const pv = b.previousElementSibling; if (pv && pv.classList.contains('tl') && pv.classList.contains('run')) pv.hidden = !!ru;
  };
  // While it works, look twice as often: 1.5 s is too coarse for text that is being written.
  if (working && !c.fastT) c.fastT = setTimeout(() => { c.fastT = 0; if (chat === c) loadChat(); }, 700);
  if (sig === c.sig) { liveSet(); return; }
  c.sig = sig;
  const log = $('#chat-log');
  const stick = logPinned || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  const lw = log.clientWidth, wasTop = log.scrollTop;
  const av = `<img class="av" src="${c.avatar}" alt="">`;
  // A tool call: the tool's name as a small tag, then what it did ("Bash: run the tests" → [Bash] run the tests).
  const toolRow = (x) => { const m = /^([A-Za-z][\w.-]{0,30}):\s+(.*)$/s.exec(x.text || '');
    return `<div class="tl ${x.ok === true ? 'ok' : x.ok === false ? 'err' : 'run'}">${m ? `<b>${esc(m[1])}</b><span>${esc(m[2])}</span>` : `<span>${esc(x.text)}</span>`}</div>`; };
  const open = new Set([...log.querySelectorAll('details.tg[open]')].map((el) => el.dataset.id));   // keep expanded groups open
  if (data?.demo && r.items.length) c.queue = c.queue.filter((q) => !r.items.some((x) => x.role === 'u' && x.text === q.text));
  // A shell or a full-screen program has no transcript to confirm a message: it is done once the screen shows it, or after a moment.
  if (r.source === 'shell' || r.source === 'screen') c.queue = c.queue.filter((q) => q.hold || (Date.now() - q.at < 6000 && !r.items.some((x) => x.role === 'u' && x.text === q.text.trim())));
  let html = r.items.map((x, i) => {
    if (x.kind === 'tool') {
      // A run of tool calls folds into one group (up to 3 stay as they are).
      if (r.items[i - 1]?.kind === 'tool') return '';
      let j = i; while (r.items[j + 1]?.kind === 'tool') j++;
      const run = r.items.slice(i, j + 1);
      if (run.length <= 3) return run.map(toolRow).join('');
      const bad = run.filter((y) => y.ok === false).length;
      return `<details class="tg" data-id="${esc(x.id)}"${open.has(x.id) ? ' open' : ''}><summary>⚙ ${esc(t('toolsN', { n: run.length }))}${bad ? ` · ✕ ${bad}` : ''} · ${esc(run[run.length - 1].text)}</summary>${run.map(toolRow).join('')}</details>`;
    }
    // A shell: the command you ran, and what it printed (colours kept).
    if (x.kind === 'cmd') return `<div class="msg u"><div class="bub2 cmd">${x.ps ? `<div class="ps">${esc(x.ps)}</div>` : ''}<pre>${esc(x.text)}</pre></div></div>`;
    if (x.kind === 'out') return `<div class="msg a">${av}<div class="bub2 out"><pre${x.wrap ? ' style="white-space:pre-wrap;overflow-wrap:anywhere"' : ''}>${x.none ? esc(t('cmdNone')) : ansi(x.text)}</pre>${x.run ? '<span class="dots"><i></i><i></i><i></i></span>' : ''}</div></div>`;
    const tm = `<span class="tm">${hhmm(x.ts)}</span>`;
    if (x.role === 's') return `<div class="note${x.err ? ' err' : ''}">${mdInline(x.text)}${tm}</div>`;   // reminders, notices, errors
    // Images (sent by Claude or pasted by you): small in the bubble, tap to enlarge
    const imgs = (x.paths || []).map((p) => (/\.(wav|mp3|m4a|ogg)$/i.test(p)
      ? `<div class="caud"><span>♪ ${esc(p.split('/').pop())}</span><audio class="cvid" src="api/img?p=${encodeURIComponent(p)}" controls preload="metadata"></audio></div>`
      : /\.(mp4|m4v|mov|webm)$/i.test(p)
      ? `<video class="cvid" src="api/img?p=${encodeURIComponent(p)}#t=0.001" controls playsinline preload="metadata"></video>`
      : `<img class="cimg" src="api/img?p=${encodeURIComponent(p)}" alt="" loading="lazy"${imgKeep('api/img?p=' + encodeURIComponent(p), lw)}>`)).join('');
    const imgRow = imgs ? `<div class="cimgs">${imgs}</div>` : '';
    if (x.role === 'u') return `<div class="msg u"><div class="bub2">${imgRow}${x.text ? md(x.text) : ''}${tm}</div></div>`;
    if (x.kind === 'image') return `<div class="msg a">${av}<div class="bub2">${imgRow}${x.text ? md(x.text) : ''}${tm}</div></div>`;
    const next = r.items[i + 1];
    const showAv = !next || next.role !== 'a' || next.kind !== 'text';
    return `<div class="msg a">${showAv ? av : '<span style="width:32px;flex:none"></span>'}<div class="bub2">${md(x.text)}${imgRow}${tm}</div></div>`;
  }).join('');
  html += wait.map((w) => `<div class="msg u pending"><div class="bub2">${md(w.text)}<span class="qs">${esc(t('qWait'))}</span></div></div>`).join('');
  // A message with pasted images shows the local thumbnails until the real transcript bubble takes over.
  const qImgs = (q) => (q.imgs?.length || q.vids?.length ? `<div class="cimgs">${(q.imgs || []).map((u) => `<img class="cimg" src="${esc(u)}" alt=""${imgKeep(u, lw)}>`).join('')}${(q.vids || []).map((u) => `<video class="cvid" src="${esc(u)}#t=0.001" controls playsinline preload="metadata"></video>`).join('')}</div>` : '');
  html += c.queue.map((q, i) => q.cmd && wait.some((w) => w.text.trim() === q.text.trim()) ? '' : `<div class="msg u pending${q.lost ? ' lost' : ''}"><div class="bub2">${qImgs(q)}${q.show !== undefined ? (q.show ? md(q.show) : '') : md(q.text)}<span class="qs">${esc(t(q.hold ? (c.box && !c.blocked ? 'qBox' : 'qHold') : q.lost ? 'qLost' : q.cmd ? 'qRun' : 'qWait'))}` +
    `${q.hold ? `<button type="button" data-q="re" data-i="${i}" title="${esc(t('qGo'))}" aria-label="${esc(t('qGo'))}">↑</button>` : ''}` +
    `${q.lost ? `<button type="button" data-q="re" data-i="${i}">↻</button>` : ''}${q.hold || q.lost ? `<button type="button" data-q="x" data-i="${i}">✕</button>` : ''}</span></div></div>`).join('');
  if (working) html += `<div class="msg a typing">${av}<div class="bub2"><div class="live-text" hidden></div><div class="live-run" hidden></div><ul class="live-tasks" hidden></ul><div class="live-st"><span class="dots"><i></i><i></i><i></i></span><span class="live-lab"></span></div></div></div>`;
  // Videos survive the redraw: the old player is put back so a playing clip keeps its place.
  const vids = new Map([...log.querySelectorAll('video.cvid, audio.cvid')].map((v) => [v.getAttribute('src'), [v, !v.paused && !v.ended]]));
  log.innerHTML = html || `<div class="chat-empty">${esc(t('noChat'))}</div>`;
  for (const nv of log.querySelectorAll('video.cvid, audio.cvid')) {
    const old = vids.get(nv.getAttribute('src')); if (!old) continue;
    vids.delete(nv.getAttribute('src')); nv.replaceWith(old[0]);
    if (old[1]) old[0].play().catch(() => {});
  }
  liveSet();
  logWatch();
  if (stick) log.scrollTop = log.scrollHeight;
  else if (!c.older && log.scrollTop !== wasTop) log.scrollTop = wasTop;   // new bubbles go below: the reader stays put
  renderPrompt(c.scrOn ? null : r.prompt);   // a menu shown in the screen popup is not asked a second time in yellow
  const pb = $('#chat-prompt');
  // The red "another screen is open" banner is no longer shown: the screen popup shows that screen itself.
  const banner = false;
  pb.classList.toggle('stuck', banner);
  if (banner) {
    pb.innerHTML = `<b>${esc(t('blocked'))}</b><div class="opts"><button type="button" data-peek="show">${esc(t('peekShow'))}</button><button type="button" data-peek="esc">${esc(t('peekEsc'))}</button></div>`;
    pb.hidden = false;
  }
}
// ── Choice prompts ──
// EN: Permission questions, AskUserQuestion options and agy approvals become buttons. Nothing is typed until you press
//     "Send"; then the cursor is moved with ↑/↓ and the screen is re-read to confirm before Enter (the server's sig check).
// KO: 권한 묻기·선택지·agy 승인을 단추로 보여 준다. '보내기'를 누르기 전엔 아무것도 치지 않고, 누르면 ↑/↓ 로 커서를 옮긴 뒤
//     화면을 다시 읽어(sig) 맞을 때만 Enter 를 누른다.
// JA: 許可の質問・選択肢・agy の承認をボタンで出す。「送る」まで何も打たず、押したら ↑/↓ でカーソルを動かし、
//     画面を読み直して（sig）合っている時だけ Enter を押す。
function renderPrompt(pr) {
  const pb = $('#chat-prompt');
  if (chat && chat.mode === 'talk' && !chat.peek && pr?.multi) { chat.prompt = pr; drawMulti(false); return; }
  if (chat) chat.pick = null;
  if (!chat || chat.mode !== 'talk' || chat.peek || !pr || !pr.options?.length) { pb.hidden = true; if (chat) chat.prompt = null; return; }
  chat.prompt = pr;
  // "Type something" / "Chat about this" open a text box; while you type, don't redraw (it would wipe the text).
  const sp = chat.sp && chat.sp.sig === pr.sig ? chat.sp : (chat.sp = null);
  // Tapping an option only selects it; nothing reaches the terminal until "Send my pick".
  const sel = chat.sel && chat.sel.sig === pr.sig ? chat.sel : (chat.sel = null);
  if (sp && !pb.hidden && pb.dataset.sig === 'sp' + pr.sig) return;
  const fresh = !pb.dataset.sig?.endsWith(pr.sig) || pb.hidden;   // a new question scrolls back to the top
  pb.dataset.sig = (sp ? 'sp' : '') + pr.sig;
  pb.classList.remove('multi');
  pb.innerHTML = `<b>${pr.keys ? '⭐ ' + esc(t('rateAsk')) : '❗ ' + esc(t('approve'))}</b>${pr.tabs ? `<div class="pq tabs">${esc(pr.tabs)}</div>` : ''}${pr.question ? `<div class="pq">${esc(pr.question)}</div>` : ''}<div class="opts">` +
    pr.options.map((o, i) => {
      const kind = SP_KIND(o.label);
      return `<button type="button" ${kind ? `data-sp="${kind}" data-i="${i}"` : `data-sel="${i}"`} class="${sp?.idx === i || (!sp && sel?.idx === i) ? 'on' : ''}"><span class="n">${esc(o.n)}</span>${esc(kind ? t(kind === 'type' ? 'mType' : 'mChat') : o.label)}</button>` +
        (sp?.idx === i ? `<textarea id="mk-text" rows="2" placeholder="${esc(t('mTypePh'))}"></textarea><button type="button" data-sp="send" class="submit">▶ ${esc(t(kind === 'chat' ? 'mChatSend' : 'spSend'))}</button>` : '');
    }).join('') +
    (sp ? '' : `<button type="button" data-opt="go" class="submit"${sel ? '' : ' disabled'}>${sel ? '▶ ' + esc(t('spSend')) : esc(t('mNone'))}</button>`) +
    `<div class="mk-foot">${navHTML(pr)}${pr.keys ? '' : `<button type="button" data-opt="esc" class="esc">${esc(t('cancel'))}</button>`}</div></div>${chat.multiMsg ? `<div class="pq">${esc(chat.multiMsg)}</div>` : ''}`;
  pb.hidden = false;
  if (fresh) pb.scrollTop = 0;
  if (sp) { const ta = $('#mk-text'); ta.value = sp.text || ''; ta.focus({ preventScroll: true }); }
}
// Several questions (a tab strip on top): previous / next, like ←/→ in the terminal.
const navHTML = (pr) => (pr.tabs ? `<button type="button" data-nav="L" class="esc">◀ ${esc(t('mBack'))}</button><button type="button" data-nav="R" class="esc">${esc(t('mNext'))} ▶</button>` : '');
const SP_KIND = (label) => (/^type something( else)?\.?$/i.test(label.trim()) ? 'type' : /^chat about this\.?$/i.test(label.trim()) ? 'chat' : '');
const readPrompt = async (c) => { try { return (await readChat(c)).prompt; } catch { return null; } };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const arrows = async (diff) => { const key = diff > 0 ? `${E}[B` : `${E}[A`; for (let i = 0; i < Math.abs(diff); i++) { chatSend({ type: 'input', data: key }); await nap(130); } };
const oneLine = (x) => x.replace(/\s*\n\s*/g, ' ').trim();
// Single choice + "Type something" / "Chat about this": move the cursor to that row, re-read the screen,
// and only go on if it really is there.  Type = type on that row and Enter.  Chat = Enter to close the
// question, then the queue sends the words once the input box is back.
async function sendSpecial() {
  const c = chat, pr = c?.prompt, sp = c?.sp;
  if (!c || !pr || !sp || sp.busy) return;
  const text = ($('#mk-text')?.value || '').trim();
  if (!text) return;
  sp.busy = true; c.multiMsg = '';
  $('#chat-prompt').querySelectorAll('button, textarea').forEach((b) => (b.disabled = true));
  let now = await readPrompt(c), ok = false;
  if (chat === c && now && !now.multi && now.sig === pr.sig) {
    await arrows(sp.idx - now.cursor); await sendChain; await nap(350);
    now = await readPrompt(c);
    ok = chat === c && !!now && !now.multi && now.options?.length === pr.options.length && now.cursor === sp.idx;
  }
  if (chat !== c) return;
  if (ok && sp.kind === 'type') { chatSend({ type: 'paste', data: oneLine(text) }); await nap(700); chatSend({ type: 'input', data: '\r' }); }
  if (ok && sp.kind === 'chat') { chatSend({ type: 'input', data: '\r' }); c.queue.push({ text, at: Date.now(), hold: true }); }
  if (!ok) c.multiMsg = t('mMiss');
  c.sp = null; c.sig = ''; $('#chat-prompt').dataset.sig = '';
  await nap(500); loadChat();
}
// ── Multi-select (Claude asked with multiSelect): pick everything on the phone first, then one "Send" applies it
// in the terminal row by row, re-reading the screen after every step.
function drawMulti(force) {
  const c = chat, pr = c.prompt, pb = $('#chat-prompt');
  if (!c.pick || c.pick.sig !== pr.sig) { c.pick = { sig: pr.sig, on: pr.rows.map((r) => !!r.on), open: '', text: '', busy: false, msg: '' }; force = true; setTimeout(() => ($('#chat-prompt').scrollTop = 0), 0); }
  const pk = c.pick;
  if (!force && !pb.hidden && pb.dataset.sig === 'm' + pr.sig) return;   // don't wipe a text box being typed in
  pb.dataset.sig = 'm' + pr.sig;
  pb.classList.remove('stuck'); pb.classList.add('multi');
  const dis = pk.busy ? ' disabled' : '';
  const rowHTML = (r, i) => {
    if (r.kind === 'submit') return '';
    if (r.role === 'chat') return '';
    if (r.role === 'type') return `<button type="button" data-mk="type" class="ck${pk.open === 'type' ? ' on' : ''}"${dis}><span class="n">✎</span><span class="lb">${esc(t('mType'))}</span></button>` +
      (pk.open === 'type' ? `<textarea id="mk-text" rows="2" placeholder="${esc(t('mTypePh'))}"${dis}></textarea>` : '');
    const d = pr.ask?.options[i]?.description || r.desc;
    return `<button type="button" data-mk="t${i}" class="ck${pk.on[i] ? ' on' : ''}"${dis}><span class="n">${r.check ? (pk.on[i] ? '☑' : '☐') : esc(r.n)}</span><span class="lb">${esc(r.label)}${d ? `<small>${esc(d)}</small>` : ''}</span></button>`;
  };
  const hasChat = pr.rows.some((r) => r.role === 'chat');
  pb.innerHTML = `<b>❗ ${esc(t('approve'))} <small>${esc(t('mMany'))}</small></b>${pr.tabs ? `<div class="pq tabs">${esc(pr.tabs)}</div>` : ''}<div class="pq">${esc(pr.ask?.question || pr.question)}</div><div class="opts">` +
    pr.rows.map(rowHTML).join('') +
    `<button type="button" data-mk="send" class="submit"${dis}></button>` +
    (pk.open === 'chat' ? `<textarea id="mk-text" rows="2" placeholder="${esc(t('mTypePh'))}"${dis}></textarea><button type="button" data-mk="chatsend" class="submit"${dis}>▶ ${esc(t('mChatSend'))}</button>` : '') +
    `<div class="mk-foot">${navHTML(pr)}${hasChat ? `<button type="button" data-mk="chat" class="esc${pk.open === 'chat' ? ' on' : ''}"${dis}>${esc(t('mChat'))}</button>` : ''}<button type="button" data-opt="esc" class="esc"${dis}>${esc(t('cancel'))}</button></div></div>` +
    (pk.busy ? `<div class="pq">${esc(t('mBusy'))}</div>` : pk.msg ? `<div class="pq">${esc(pk.msg)}</div>` : '');
  pb.hidden = false;
  const ta = $('#mk-text');
  if (ta) { ta.value = pk.text; if (!pk.busy) ta.focus({ preventScroll: true }); }
  multiCount();
}
function multiCount() {
  const c = chat, pr = c?.prompt, pk = c?.pick, b = $('#chat-prompt [data-mk="send"]');
  if (!pr?.multi || !pk || !b) return;
  const n = pr.rows.filter((r, i) => r.check && r.role !== 'type' && pk.on[i]).length + (pk.open === 'type' && pk.text.trim() ? 1 : 0);
  b.textContent = n ? '▶ ' + t('mPick', { n }) : t('mNone');
  b.disabled = pk.busy || !n;
}
$('#chat-prompt').addEventListener('input', (e) => {
  if (e.target.id !== 'mk-text' || !chat) return;
  if (chat.pick) { chat.pick.text = e.target.value; multiCount(); } else if (chat.sp) chat.sp.text = e.target.value;
});
async function applyMulti(kind) {
  const c = chat, pr = c?.prompt, pk = c?.pick;
  if (!c || !pr?.multi || !pk || pk.busy) return;
  const text = pk.text.trim();
  if (kind === 'chat' && !text) return;
  pk.busy = true; pk.msg = ''; drawMulti(true);
  const same = (p) => !!p?.multi && p.sig === pr.sig;
  // Move the cursor to a row and confirm by re-reading (one retry). If it can't be confirmed, press nothing.
  const go = async (row) => {
    for (let k = 0; k < 2; k++) {
      const now = await readPrompt(c);
      if (chat !== c || !same(now)) return false;
      if (now.cur === row) return true;
      await arrows(row - now.cur); await sendChain; await nap(350);
    }
    const now = await readPrompt(c);
    return chat === c && same(now) && now.cur === row;
  };
  const idx = (role) => pr.rows.findIndex((r) => (role === 'submit' ? r.kind === 'submit' : r.role === role));
  let ok = true;
  if (kind === 'chat') {
    ok = idx('chat') >= 0 && await go(idx('chat'));
    if (ok) { chatSend({ type: 'input', data: '\r' }); c.queue.push({ text, at: Date.now(), hold: true }); }   // sent by the queue once the input box is back
  } else {
    for (let i = 0; ok && i < pr.rows.length; i++) {
      const r = pr.rows[i];
      if (!r.check || r.role === 'type') continue;
      let now = await readPrompt(c);
      if (chat !== c || !same(now)) { ok = false; break; }
      if (!!now.rows[i].on === pk.on[i]) continue;
      ok = await go(i);
      if (!ok) break;
      chatSend({ type: 'input', data: '\r' }); await sendChain; await nap(450);
      now = await readPrompt(c);
      ok = chat === c && same(now) && !!now.rows[i].on === pk.on[i];
    }
    if (ok && pk.open === 'type' && text) { ok = idx('type') >= 0 && await go(idx('type')); if (ok) { chatSend({ type: 'paste', data: oneLine(text) }); await nap(700); } }
    if (ok) { ok = await go(idx('submit')); if (ok) chatSend({ type: 'input', data: '\r' }); }
  }
  if (chat !== c) return;
  pk.busy = false;
  if (ok) c.pick = null; else pk.msg = t('mMiss');
  c.sig = ''; $('#chat-prompt').dataset.sig = '';
  await nap(500); loadChat();
}
// Single choice: move the cursor to the option (↑/↓) and press Enter — works for unnumbered agy menus too.
// Right before pressing, re-read the screen and check it is the same question (sig); if it changed, show the new one.
async function pickOption(idx) {
  const c = chat, pr = c?.prompt;
  if (!c || !pr) return;
  if (pr.multi) {   // only Cancel (Esc) comes here
    const now = await readPrompt(c);
    if (chat === c && idx === 'esc' && now?.multi && now.sig === pr.sig) { chatSend({ type: 'input', data: E }); $('#chat-prompt').hidden = true; c.prompt = null; }
    return;
  }
  const pb = $('#chat-prompt');
  pb.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const now = await readPrompt(c);
  if (chat !== c) return;
  if (!now || now.sig !== pr.sig) { c.sig = ''; renderPrompt(now); return; }
  if (pr.keys) {   // one key per answer (Claude Code's session rating); Cancel presses its "Dismiss" key, never Esc
    const o = idx === 'esc' ? now.options.find((x) => x.n === 0) : now.options[idx];
    if (o) chatSend({ type: 'input', data: o.key });
    pb.hidden = true; pb.dataset.sig = ''; c.prompt = null; c.sel = null; c.sig = '';
    return;
  }
  if (idx === 'esc') { chatSend({ type: 'input', data: E }); pb.hidden = true; c.prompt = null; return; }
  await arrows(idx - now.cursor);
  await nap(200);
  if (chat !== c) return;
  chatSend({ type: 'input', data: '\r' });
  pb.hidden = true; pb.dataset.sig = ''; c.prompt = null; c.sel = null; c.sig = '';
}
$('#chat-prompt').addEventListener('click', (e) => {
  const p = e.target.closest('button[data-peek]');
  if (p && chat) { if (p.dataset.peek === 'show') chatMode('term') /* full terminal view, not the peek popup */; else { chatSend({ type: 'input', data: E }); $('#chat-prompt').hidden = true; } return; }
  const mk = e.target.closest('button[data-mk]');
  if (mk && chat?.pick && !chat.pick.busy) {
    const pk = chat.pick, k = mk.dataset.mk;
    if (k === 'send') { applyMulti('send'); return; }
    if (k === 'chatsend') { applyMulti('chat'); return; }
    if (k === 'type' || k === 'chat') pk.open = pk.open === k ? '' : k;
    else pk.on[+k.slice(1)] = !pk.on[+k.slice(1)];
    drawMulti(true); return;
  }
  const nv = e.target.closest('button[data-nav]');
  if (nv && chat?.prompt) {   // previous / next question: only while that prompt is still on screen
    const c = chat, pr = c.prompt;
    readPrompt(c).then((now) => {
      if (chat !== c || !now || now.sig !== pr.sig) { c.sig = ''; loadChat(); return; }
      chatSend({ type: 'input', data: nv.dataset.nav === 'L' ? `${E}[D` : `${E}[C` });
      c.sel = c.sp = c.pick = null; c.sig = ''; $('#chat-prompt').dataset.sig = '';
      setTimeout(loadChat, 500);
    });
    return;
  }
  const sl = e.target.closest('button[data-sel]');
  if (sl && chat?.prompt) { chat.sp = null; chat.sel = { sig: chat.prompt.sig, idx: +sl.dataset.sel }; $('#chat-prompt').dataset.sig = ''; renderPrompt(chat.prompt); return; }
  const spb = e.target.closest('button[data-sp]');
  if (spb && chat?.prompt) {
    if (spb.dataset.sp === 'send') { sendSpecial(); return; }
    const i = +spb.dataset.i;
    chat.sp = chat.sp?.idx === i ? null : { idx: i, kind: spb.dataset.sp, sig: chat.prompt.sig, text: '' };
    $('#chat-prompt').dataset.sig = ''; renderPrompt(chat.prompt); return;
  }
  const b = e.target.closest('button[data-opt]'); if (!b) return;
  if (b.dataset.opt === 'go') { if (chat?.sel) pickOption(chat.sel.idx); return; }
  pickOption(b.dataset.opt === 'esc' ? 'esc' : +b.dataset.opt);
});

// ── Phone keyboard handling ──
// EN: Keep the popup inside the part of the screen the keyboard leaves visible. Details and measured cases below.
// KO: 키보드가 가리지 않는 부분에 팝업이 들어가게 줄인다. 실측한 경우는 아래에.
// JA: キーボードに隠れない部分にポップアップを収める。実測したケースは下に。
// iOS doesn't shrink the layout viewport for the keyboard, so we measure with visualViewport. Measured on an
// iPhone home-screen app, the keyboard shows up in one of two ways:
//   (a) nothing shrinks: innerHeight and visualViewport.height stay at full height (or report nonsense)
//   (b) the whole window shrinks and scrolls up (innerHeight 506, scrollY 391, pageTop 391, but offsetTop 388 —
//       the shift is counted twice, so using offsetTop puts the popup 388 px too low)
// So: visible top = pageTop − scrollY (0 in case (b) too), visible height = innerHeight, except when typing and
// innerHeight never shrank (case a): then subtract an estimated keyboard (43% portrait, 55% landscape).
// Elsewhere, visualViewport.height is used when it is sane.
let kbState = 'none';       // during one typing session: none → shown (saw it shrink) → hidden (came back)
let fullH = 0, fullW = 0;   // full window height without a keyboard (largest seen) and the width it was seen at
function chatViewport() {
  const box = $('#chat');
  if (CHAT_ONLY) return;   // a desktop chat window: CSS sizes it
  if (!chat || innerWidth >= 768) { if (!box.classList.contains('deskwin')) box.style.top = box.style.height = box.style.bottom = ''; return; }
  const vv = window.visualViewport;
  if (!vv) return;
  const typing = ['chat-text', 'chat-ime'].includes(document.activeElement?.id) && matchMedia('(pointer: coarse)').matches;
  if (fullW !== innerWidth) { fullW = innerWidth; fullH = 0; }            // rotated: measure again
  fullH = Math.max(fullH, innerHeight);
  // No text field of the popup has focus → there is no keyboard, whatever the numbers say: fill the screen.
  // iOS home-screen apps often keep reporting the shrunken window (innerHeight ~568, the page still shifted up) after
  // the keyboard has gone, and the popup stayed half height with the office showing below it (recording 2026-12-02).
  // A scroll back to where the page was makes Safari measure the window again.
  const ae = document.activeElement;
  const editing = !!ae?.closest?.('#chat') && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && matchMedia('(pointer: coarse)').matches;
  if (!editing && !vkOn()) {
    kbState = 'none';
    const home = 0;      // the page is locked one screen tall while the popup is open (html.chat-lock); closeChat restores the scroll
    const stale = innerHeight < fullH - 100 || Math.abs(scrollY - home) > 1 || (vv.offsetTop || 0) > 1;
    if (IS_IOS && stale) scrollTo(0, home);
    box.style.top = '0px'; box.style.bottom = '0px'; box.style.height = 'auto';
    if (typeof data !== 'undefined' && data?.diag) diagViewport({ path: 'idle', stale, typing, kbState, hwKb, fullH });
    return;
  }
  // With an external keyboard only a thin bar appears at the bottom → shrink by ~70 px.
  const kbGuess = !typing ? 0 : hwKb ? 70 : Math.round(fullH * (fullH > innerWidth ? 0.43 : 0.55));
  // The page itself is locked while a phone chat is open (html.chat-lock), so iOS can't scroll the document to show the
  // input; only the visual viewport moves. Then visualViewport offsetTop/height describe the visible area directly.
  // (The old pageTop−scrollY path, from when the office lived in an iframe, fought the document scroll and made the
  // popup flip between "full size behind the keyboard" and "squashed to the input row".)
  const sane = vv.height > 150 && vv.height <= innerHeight + 1;
  const vvShrunk = sane && vv.height < fullH - 100;
  // Measured on an iPhone home-screen app (2026-11-28, MEOWFFICE_DIAG): with the keyboard up, innerHeight itself drops
  // (956 → 568) and iOS still reports offsetTop/scrollY 326. The layout viewport already IS the visible area then, so
  // top must be 0 — using offsetTop pushed the popup up under the status bar and squashed it to 242 px.
  const layoutShrunk = innerHeight < fullH - 100;
  const pt = layoutShrunk ? 0 : vvShrunk ? vv.offsetTop : vv.pageTop - scrollY;
  let seeTop = Number.isFinite(pt) && pt > 0 && pt < innerHeight ? pt : 0;
  let seeH = layoutShrunk ? innerHeight : vvShrunk || (!IS_IOS && sane) ? vv.height : innerHeight;
  // The keyboard can go away while focus stays in the box (screenshot, the keyboard's ✓); innerHeight returns to
  // full then. If it shrank earlier in this session and came back, treat the keyboard as gone. If it never
  // shrank (case a), subtract the estimate — a box hidden behind the keyboard is worse than empty space.
  if (!typing) kbState = 'none';
  else if (innerHeight < fullH - 100) { kbState = 'shown'; if (hwKb) { hwKb = false; hwAt = 0; } }   // really shrank: on-screen keyboard
  else if (kbState === 'shown') kbState = 'hidden';
  if (typing && !vvShrunk && seeH > fullH - 100) seeH = fullH - (kbState === 'hidden' ? 0 : kbGuess);
  // Android Chrome/Edge (VirtualKeyboard API): with overlaysContent on, nothing resizes and the browser tells us the
  // keyboard's real rectangle — use it directly instead of any of the guesses above.
  const vk = vkOn() ? navigator.virtualKeyboard.boundingRect : null;
  if (vk) { seeTop = 0; seeH = vk.height > 0 ? Math.max(160, Math.min(innerHeight, vk.top || innerHeight) ) : innerHeight; }
  const top = Math.max(0, seeTop);
  const bottom = Math.min(innerHeight, seeTop + seeH);
  box.style.bottom = 'auto';
  if (layoutShrunk && !vk) {
    // iOS home-screen app with the keyboard up (measured 2026-11-28, iPhone, Chrome and Safari web apps alike):
    // innerHeight is 568 and bottom:0 sits right above the keyboard, but top:0 still points 326 px above the screen
    // (offsetTop/scrollY = 326). Rather than trusting either number, place the box, measure where it landed and
    // shift it so it fills exactly [innerHeight - H, innerHeight] in the same coordinates the bottom bar uses.
    const H = Math.max(160, innerHeight);
    box.style.top = '0px'; box.style.height = H + 'px';
    const landed = box.getBoundingClientRect().top, want = innerHeight - H;
    box.style.top = Math.round(want - landed) + 'px';
  } else if (top === 0 && bottom >= innerHeight - 1) {
    // No keyboard: pin both edges. iOS home-screen apps report innerHeight 62 px short of the screen (894 of 956),
    // so a height of innerHeight left a black strip under the input; bottom:0 reaches the real bottom (like the city).
    box.style.top = '0px'; box.style.bottom = '0px'; box.style.height = 'auto';
  } else {
    box.style.top = top + 'px';
    box.style.height = Math.max(160, bottom - top) + 'px';
  }
  if (typeof data !== 'undefined' && data?.diag) diagViewport({ path: layoutShrunk && !vk ? 'shrunk' : (top === 0 && bottom >= innerHeight - 1) ? 'full' : 'sized', vkH: vk ? Math.round(vk.height) : -1, layoutShrunk, typing, kbState, hwKb, fullH, kbGuess, sane, vvShrunk, pt, seeTop, seeH, top, bottom });
}
// Layout diagnostics (server started with MEOWFFICE_DIAG=1): post the numbers behind each popup placement, deduped.
let diagSig = '', diagN = 0;
function diagViewport(m) {
  const vv = window.visualViewport || {};
  const r = (el) => { const b = el?.getBoundingClientRect(); return b ? Math.round(b.top) + '/' + Math.round(b.bottom) : ''; };
  const rec = { ...m, ae: document.activeElement?.id || document.activeElement?.tagName || '', iw: innerWidth, ih: innerHeight, vvH: Math.round(vv.height), vvT: Math.round(vv.offsetTop), vvPT: Math.round(vv.pageTop),
    sy: Math.round(scrollY), docST: Math.round(document.scrollingElement?.scrollTop || 0), bodyTop: document.body.style.top,
    box: r($('#chat')), dch: document.documentElement.clientHeight, html: r(document.documentElement), body: r(document.body),
    scrH: screen.height, lock: document.documentElement.classList.contains('chat-lock') ? (document.documentElement.classList.contains('soft') ? 'soft' : 'fixed') : '', lvh: (() => { const t = document.createElement('div'); t.style.cssText = 'position:fixed;top:0;height:100lvh;width:1px;visibility:hidden'; document.body.append(t); const h = Math.round(t.getBoundingClientRect().height); t.remove(); return h; })(), head: r($('#chat .chat-head') || $('#chat header')), bar: r($('#bar')), act: document.activeElement?.id || '', standalone: !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches),
    ua: /CriOS/.test(navigator.userAgent) ? 'ios-chrome' : /FxiOS/.test(navigator.userAgent) ? 'ios-firefox' : /iPhone|iPad/.test(navigator.userAgent) ? 'ios-safari' : /Android/.test(navigator.userAgent) ? 'android' : 'other' };
  const sig = JSON.stringify(rec); if (sig === diagSig || diagN > 400) return; diagSig = sig; diagN++;
  fetch('api/diag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) }).catch(() => {});
}
// External keyboard detection: a real keyboard's keydown carries a key code (KeyA, Space…); the on-screen one
// sends nothing or "Unidentified". We trust "external" for 3 minutes after the last such key, and drop it on any
// sign of the on-screen keyboard: a keydown without code, text arriving without a key, or the window shrinking.
// When in doubt, shrink more: a covered input box is worse than empty space.
const HW_TRUST = 180000;
let hwAt = 0, hwKb = false;
hwAt = +ls('mw.hwkbAt') || 0;
hwKb = Date.now() - hwAt < HW_TRUST;
function setHw(on) {
  hwAt = on ? Date.now() : 0;
  ls('mw.hwkbAt', String(hwAt));
  if (on === hwKb) return;
  hwKb = on;
  chatViewport();
}
for (const id of ['#chat-text', '#chat-ime']) {
  $(id).addEventListener('keydown', (e) => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    setHw(!!e.code && e.code !== 'Unidentified');
  }, true);
  $(id).addEventListener('input', () => { if (hwKb && Date.now() - hwAt > 400) setHw(false); }, true);
  $(id).addEventListener('focus', () => { if (hwKb && Date.now() - hwAt >= HW_TRUST) setHw(false); }, true);
}
// VirtualKeyboard API (Chromium on Android; Safari has none). Turned on only while the phone chat popup is open, so the
// rest of the page keeps the browser's normal keyboard behaviour.
const vkApi = () => (navigator.virtualKeyboard && 'overlaysContent' in navigator.virtualKeyboard) ? navigator.virtualKeyboard : null;
const vkOn = () => !!(vkApi()?.overlaysContent);
function chatViewportWatch(on) {
  const f = on ? 'addEventListener' : 'removeEventListener';
  const vkb = vkApi();
  if (vkb && !CHAT_ONLY && matchMedia('(pointer: coarse)').matches) {
    try { vkb.overlaysContent = on; } catch { /* not allowed here: fall back to the viewport numbers */ }
    vkb[f]('geometrychange', chatViewport);
  }
  window.visualViewport?.[f]('resize', chatViewport);
  window.visualViewport?.[f]('scroll', chatViewport);
  window[f]('scroll', chatViewport, { passive: true });
  window[f]('resize', chatViewport);
  // Coming back from another app, iOS can bring the keyboard back (or drop it) without any focus, resize or scroll
  // event, and the popup then keeps the size it was given for the old numbers: the input row ends up cut off with the
  // office showing under it (reported 2026-12-01, iPhone). So measure again on return, and keep checking while open.
  document[f]('visibilitychange', chatViewportBack);
  window[f]('pageshow', chatViewportBack);
  window[f]('focus', chatViewportBack);
  clearInterval(vpTick); vpTick = 0;
  if (on && matchMedia('(pointer: coarse)').matches) vpTick = setInterval(() => { if (!document.hidden) chatViewport(); }, 700);
  chatViewport();
}
let vpTick = 0;
function chatViewportBack() {
  if (document.hidden) return;
  kbState = 'none';                                  // what we saw before leaving says nothing about the keyboard now
  [0, 150, 400, 900, 1600].forEach((ms) => setTimeout(chatViewport, ms));
}
// Re-measure when the keyboard comes and goes (focus) — some devices send no resize event.
for (const ev of ['focus', 'blur']) for (const id of ['#chat-text', '#chat-ime']) {
  $(id).addEventListener(ev, () => [0, 120, 350, 800, 1500].forEach((ms) => setTimeout(chatViewport, ms)));
}
// Any other field in the popup (a prompt's text box) losing or gaining focus moves the keyboard too.
for (const ev of ['focusin', 'focusout']) $('#chat').addEventListener(ev, () => [0, 350, 800].forEach((ms) => setTimeout(chatViewport, ms)));

// The sheet opens on top of the chat; in a desktop chat window the main page opens it.
$('#chat-info').addEventListener('click', () => { if (!chat) return; if (CHAT_ONLY) cwUp({ chatWin: 'info' }); else openAgent(chat.id); });
$('#chat-close').addEventListener('click', () => { if (!CHAT_ONLY) closeChat(); });   // chat window: minimise (chatwin.js)
document.addEventListener('visibilitychange', () => {   // back from another app: old failures do not count, ask again at once
  const c = chat; if (!c || document.hidden) return;
  c.fails = 0; c.failSince = 0; c.loading = 0; c.polling = false; $('#chat-lost').hidden = true;
  pollScreen(true); loadChat();
});
addEventListener('online', () => { const c = chat; if (c) { c.fails = 0; c.failSince = 0; pollScreen(true); loadChat(); } });
$('#chat-retry').addEventListener('click', () => { if (chat) { chat.fails = 0; chat.failSince = 0; chat.loading = 0; $('#chat-lost').hidden = true; chat.h = ''; pollScreen(true); loadChat(); } });
$('#chat-keys').innerHTML = KEYS.map(([k, , title], i) =>
  `<button type="button" data-k="${i}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${k.startsWith('<svg') ? k : esc(k)}</button>`).join('');
// Mouse wheel for programs that take the mouse (Claude Code scrolls its own screen): SGR wheel reports.
function chatWheel(lines) {
  const c = chat; if (!c) return;
  const one = `${E}[<${lines > 0 ? 64 : 65};${Math.max(1, c.term.cols >> 1)};${Math.max(1, c.term.rows >> 1)}M`;
  let left = Math.min(Math.abs(lines), 120);
  const pump = () => {
    if (left <= 0 || chat !== c) return;
    const n = Math.min(left, 10); left -= n;
    chatSend({ type: 'input', data: one.repeat(n), keepMode: true });
    if (left > 0) setTimeout(pump, 60);
  };
  pump();
}
// Scrolling the terminal view itself: mouse wheel (desktop) or a finger drag (phone) scroll the pane's history — tmux
// copy-mode, or wheel reports when the program takes the mouse (Claude Code scrolls its own screen). xterm never sees
// these events (it would turn them into ↑/↓ keys). Lines are gathered and sent every 80 ms.
let tScroll = { acc: 0, t: 0, y: null, mouse: null, at: 0 };
function termScroll(px) {
  const c = chat; if (!c) return;
  const ch = ($('#chat-term').clientHeight / Math.max(1, c.term.rows)) || 16;
  tScroll.acc += px / ch;
  if (tScroll.t) return;
  tScroll.t = setTimeout(async () => {
    tScroll.t = 0;
    const n = Math.trunc(tScroll.acc); if (!n || chat !== c) return;
    tScroll.acc -= n;
    if (tScroll.mouse === null || Date.now() - tScroll.at > 3000) { tScroll.mouse = await paneMouse(); tScroll.at = Date.now(); }
    if (chat !== c) return;
    if (tScroll.mouse) chatWheel(n); else post('api/scroll', { tmux: c.id, lines: n });
    setTimeout(() => pollScreen(true), 120);
  }, 80);
}
{
  const el = $('#chat-term').parentElement;   // .chat-screen: on phones the IME textarea lies over the terminal
  // Only over the terminal itself: the chat bubbles live in the same box and scroll normally.
  const onTerm = (e) => chat && termVisible() && !e.target.closest('#chat-log, .chat-peek, .chat-lost');
  el.addEventListener('wheel', (e) => {
    if (!onTerm(e)) return;
    e.preventDefault(); e.stopPropagation();
    termScroll(-(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY));   // up = back in time
  }, { capture: true, passive: false });
  el.addEventListener('touchstart', (e) => { tScroll.y = e.touches.length === 1 && onTerm(e) ? e.touches[0].clientY : null; }, { capture: true, passive: true });
  el.addEventListener('touchmove', (e) => {
    if (tScroll.y == null || e.touches.length !== 1) return;
    const y = e.touches[0].clientY, dy = y - tScroll.y; tScroll.y = y;
    e.preventDefault(); e.stopPropagation();
    termScroll(dy);   // drag down = back in time
  }, { capture: true, passive: false });
  el.addEventListener('touchend', () => { tScroll.y = null; }, { capture: true, passive: true });
}
// ── Usage sheet ──
// EN: The battery key used to switch to the terminal to show /usage. Now it stays in the bubble view: /usage is still
//     typed into the agent's own terminal (there is no other way to ask), the screen is read back through /api/screen,
//     the limits are drawn as bars and the terminal screen is closed again with one esc — only if we really saw it.
//     If it cannot be read in 15 s, the sheet offers the terminal view instead.
// KO: 배터리 키는 /usage 를 보여 주려고 터미널로 바꿨었다. 이제 말풍선 화면에 머문다: /usage 는 그대로 그 에이전트의
//     터미널에 넣고(달리 물을 길이 없다), 화면을 /api/screen 으로 읽어 한도를 막대로 그린 뒤, 그 화면이 정말 떠 있었을
//     때만 esc 한 번으로 닫는다. 15초 안에 못 읽으면 터미널로 보기를 권한다.
// JA: 電池キーは /usage を見せるために端末表示へ切り替えていた。今は吹き出し表示のまま: /usage はそのエージェントの端末に
//     入力し、画面を /api/screen で読んで上限をバーで描き、その画面が本当に出ていた時だけ esc 1 回で閉じる。
const SGR_RE = /\x1b\[[0-9;?]*[A-Za-z]/g;
function usageParse(kind, lines) {
  const L = lines.map((l) => String(l).replace(SGR_RE, '').replace(/^[\s│|]+|[\s│|]+$/g, ''));
  const out = [];
  let g = '';
  L.forEach((l, i) => {
    if (kind === 'agy') {
      if (/^[A-Z][A-Z &/]+MODELS$/.test(l)) g = l.toLowerCase().replace(/\b[a-z]/g, (ch) => ch.toUpperCase()).replace('And', 'and').replace('Gpt', 'GPT');
      const m = /^(Weekly|Five Hour) Limit Remaining$/.exec(l);
      if (!m) return;
      let left = null, reset = '';
      for (const k of L.slice(i + 1, i + 3)) {
        const a = /\]\s*(\d+(?:\.\d+)?)%/.exec(k); if (a) left = +a[1];
        const b = /(Refreshes in .+|Quota available)/.exec(k); if (b) reset = b[1].trim();
      }
      if (left != null) out.push({ group: g, name: m[1] === 'Weekly' ? 'Weekly' : '5-hour', left, reset });
    } else if (kind === 'codex') {
      // /status: "5h limit:   [██████░░░░] 70% left (resets 11:56 PM)" — every "… limit:" line with a bar, whatever its name.
      const m = /^(.+?):\s*\[[^\]]*\]\s*(\d+(?:\.\d+)?)% left(?:\s*\(resets (.+)\))?/.exec(l);
      const w = !m || m[3] ? null : /^\(?resets ([^)]+)\)?$/i.exec(L[i + 1] || '');   // a narrow phone window wraps "(resets …)" to the next line
      if (m) out.push({ group: '', name: m[1].trim(), left: +m[2], reset: m[3] || w ? 'Resets ' + (m[3] || w[1]) : '' });
    } else {
      if (!/^Current (session|week)/.test(l)) return;
      let used = null, reset = '';
      for (const k of L.slice(i + 1, i + 4)) {
        const a = /(\d+(?:\.\d+)?)% used/.exec(k); if (a) used = +a[1];
        const b = /^Resets (.+)$/.exec(k); if (b) reset = b[1];
      }
      if (used != null) out.push({ group: '', name: l, left: Math.round((100 - used) * 10) / 10, reset });
    }
  });
  return out;
}
function usageDraw(c, rows, state) {
  const box = $('#chat-usage');
  let g = null, html = '';
  for (const r of rows) {
    if (r.group && r.group !== g) { g = r.group; html += `<div class="ug">${esc(g)}</div>`; }
    const lv = r.left < 20 ? 'low' : r.left < 50 ? 'mid' : 'ok';
    html += `<div class="ur"><div class="un"><span>${esc(r.name)}</span><b>${r.left}%</b></div>`
      + `<div class="ub ${lv}"><i style="width:${Math.max(0, Math.min(100, r.left))}%"></i></div>${r.reset ? `<div class="ux">${esc(r.reset)}</div>` : ''}</div>`;
  }
  const note = state === 'wait' ? `<div class="uw">${t('usageWait')}</div>`
    : state === 'fail' ? `<div class="uw">${t('usageFail')}</div><button type="button" class="ut" id="usage-term">${t('usageTerm')}</button>` : '';
  box.innerHTML = `<div class="uh"><span>${t('usageTitle')}</span><button type="button" id="usage-x" aria-label="close">✕</button></div>${html}${note}`;
  $('#usage-x').onclick = () => usageClose();
  if ($('#usage-term')) $('#usage-term').onclick = () => { usageClose(true); chatMode('term'); };
}
function usageClose(keepScreen) {
  const c = chat, u = c?.usage;
  $('#chat-usage').hidden = true;
  if (!u) return;
  clearTimeout(u.timer); c.usage = null;
  if (u.seen && !u.esc && !keepScreen) chatSend({ type: 'input', data: E });   // the /usage screen is still up: close it
  loadChat();
}
function usageOpen() {
  const c = chat; if (!c) return;
  if (c.usage) return;
  const u = c.usage = { t0: Date.now(), rows: [], same: 0, seen: false, esc: false, timer: 0 };
  $('#chat-usage').hidden = false;
  usageDraw(c, [], 'wait');
  chatSend({ type: 'input', data: c.kind === 'codex' ? '/status' : '/usage' }); setTimeout(() => chatSend({ type: 'input', data: '\r' }), 120);   // Codex: /usage is a menu, /status has the limit bars
  const tick = async () => {
    if (chat !== c || c.usage !== u) return;
    let rows = [];
    try {
      const r = await Promise.race([api('api/screen?tmux=' + encodeURIComponent(c.id)), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
      if (r.ok) rows = usageParse(c.kind, (await r.json()).lines || []);
    } catch { /* try again */ }
    if (chat !== c || c.usage !== u) return;
    if (rows.length) {
      u.seen = true;
      u.same = JSON.stringify(rows) === JSON.stringify(u.rows) ? u.same + 1 : 0;
      u.rows = rows;
      if (u.same >= 1) {                       // two equal reads: the screen has finished drawing
        usageDraw(c, rows, 'done');
        chatSend({ type: 'input', data: E }); u.esc = true;
        return;
      }
      usageDraw(c, rows, 'wait');
    } else if (Date.now() - u.t0 > 15000) { usageDraw(c, [], 'fail'); return; }
    u.timer = setTimeout(tick, 700);
  };
  u.timer = setTimeout(tick, 900);
}
async function paneMouse() {
  try { return (await getJSON('api/panestate?tmux=' + encodeURIComponent(chat.id))).mouse; } catch { return false; }
}
async function chatSpecial(what) {
  if (!chat) return;
  if (what === '@usage') {
    // Claude, agy and Codex: every limit bar their screen lists, in the chat view (usage sheet).
    if (chat.mode === 'talk' && ['claude', 'agy', 'codex'].includes(chat.kind)) { usageOpen(); return; }
    chatSend({ type: 'input', data: '/usage' }); setTimeout(() => chatSend({ type: 'input', data: '\r' }), 120); chatMode('term'); return;
  }
  const mouse = await paneMouse();
  const c = chat; if (!c) return;
  if (what === '@copy-exit') {          // leave history and jump to the live screen
    if (mouse) chatWheel(-120); else post('api/scroll', { tmux: c.id, exit: true });
  } else {
    const pages = what === '@pageup' ? 1 : -1;   // one screen at a time
    if (mouse) chatWheel(pages * Math.max(5, Math.round(c.term.rows / 3)));
    else post('api/scroll', { tmux: c.id, pages });
  }
  setTimeout(() => pollScreen(true), 150);
}
// Keep focus (and the phone keyboard) in the input box while tapping the key bar.
$('#chat-keys').addEventListener('mousedown', (e) => e.preventDefault());
$('#chat-keys').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  imeCommit();   // finish any composition first
  b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 160);
  const [label, seq] = KEYS[+b.dataset.k];
  // In the bubble view, text keys (newline, send, delete, cursor) act on the input box while it has text.
  // (Not while the box only mirrors the terminal's input: then ↑ / ↓ keep walking the agent's own history.)
  const mirrored = !!chat?.mirror && $('#chat-text').value === chat.mirror;
  if (chat?.mode === 'talk' && !mirrored && boxKey(label)) return;
  if (seq.startsWith('@')) chatSpecial(seq); else chatSend({ type: 'input', data: seq });
  if (chat?.mode === 'talk') setTimeout(loadChat, 350);   // see what the key did to the terminal's input box
});
// Key bar → input box. Returns true when handled (not sent to the terminal).
function boxKey(label) {
  const ta = $('#chat-text'), v = ta.value, a = ta.selectionStart ?? v.length, z = ta.selectionEnd ?? v.length;
  const put = (text, pos) => { ta.value = text; ta.setSelectionRange(pos, pos); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus({ preventScroll: true }); };
  if (label === '↵LF') { put(v.slice(0, a) + '\n' + v.slice(z), a + 1); return true; }            // newline always goes in the box
  if (label === '⏎') { if (!v && !att.length) return false; chatSubmit(); return true; }                          // text → send it; empty → Enter in the terminal
  if (!v) return false;
  if (label === '⌫') { if (a !== z) put(v.slice(0, a) + v.slice(z), a); else if (a > 0) put(v.slice(0, a - 1) + v.slice(a), a - 1); return true; }
  if (label === '←') { put(v, Math.max(0, a - 1)); return true; }
  if (label === '→') { put(v, Math.min(v.length, z + 1)); return true; }
  if (label === 'Home') { put(v, v.lastIndexOf('\n', a - 1) + 1); return true; }
  if (label === 'End') { const e = v.indexOf('\n', z); put(v, e < 0 ? v.length : e); return true; }
  return false;
}
function sendText(text) {
  chatSend({ type: 'paste', data: text });
  setTimeout(() => chatSend({ type: 'input', data: '\r' }), 120);
}
async function flushQueue(c) {
  c.flushing = true;
  for (const q of c.queue.filter((x) => x.hold)) {
    if (chat !== c || c.blocked || c.box || c.prompt) break;
    q.hold = false; q.at = Date.now(); sendText(q.text);
    await nap(700);
  }
  c.flushing = false; c.sig = '';
}
$('#chat-log').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-q]'); if (!b || !chat) return;
  const q = chat.queue[+b.dataset.i]; if (!q) return;
  if (b.dataset.q === 're') { q.lost = q.hold = false; q.at = Date.now(); sendText(q.text); }   // ↻ resend · ↑ send a held one now
  else chat.queue.splice(+b.dataset.i, 1);
  chat.sig = ''; loadChat();
});
// ── Image viewer
// EN: Tapping a chat image opens it full screen. Tap the image for 1:1 zoom, tap outside / ✕ / Esc to close.
//     Esc is caught in the capture phase so it closes the viewer instead of reaching the terminal.
// KO: 대화 속 그림을 누르면 화면 가득 띄운다. 그림을 누르면 원래 크기, 바깥·✕·Esc 로 닫는다.
//     Esc 는 캡처 단계에서 잡아 터미널로 가지 않고 보기 창만 닫는다.
// JA: 会話の画像をタップすると全画面で開く。画像をタップで等倍、外側・✕・Esc で閉じる。
//     Esc はキャプチャ段階で受け、ターミナルには送らずビューアだけを閉じる。
// The viewer is built in the top page when this chat is a floating window (an iframe), so it fills the browser, not the window.
// ‹ › (and ← →) step through every image of this conversation; small images are enlarged up to 2× to fit.
const lbHost = () => { try { if (window.parent !== window && window.parent.document) return window.parent; } catch { /* other origin */ } return window; };
let lbState = null;   // { lb, list, i }
function lbClose() { if (lbState) { lbState.lb.remove(); lbState = null; } }
function lbFit() {
  if (!lbState) return;
  const { lb } = lbState, big = lb.querySelector('img');
  big.style.width = big.style.height = '';
  const zl = lb.querySelector('.lb-z'), pct = () => { if (zl && big.naturalWidth) zl.textContent = Math.round(big.getBoundingClientRect().width / big.naturalWidth * 100) + '%'; };
  if (!big.naturalWidth) return;
  if (big.classList.contains('zoom')) { if (lbState.z) { big.style.width = Math.max(16, Math.round(big.naturalWidth * lbState.z)) + 'px'; big.style.height = 'auto'; } pct(); return; }
  const cs = lb.ownerDocument.defaultView.getComputedStyle(lb);
  const aw = lb.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = lb.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const k = Math.min(aw / big.naturalWidth, ah / big.naturalHeight, 2);
  if (k > 1) { big.style.width = Math.floor(big.naturalWidth * k) + 'px'; big.style.height = 'auto'; }
  pct();
}
// − / + under the image: each press is 25% smaller or larger than what is shown now (10% … 800% of the real size)
function lbZoom(dir) {
  if (!lbState) return;
  const big = lbState.lb.querySelector('img'); if (!big.naturalWidth) return;
  const now = big.getBoundingClientRect().width / big.naturalWidth;
  lbState.z = Math.min(8, Math.max(0.1, dir > 0 ? now * 1.25 : now / 1.25));
  big.classList.add('zoom'); lbFit();
}
function lbShow(i) {
  const s = lbState; if (!s) return;
  s.i = (i + s.list.length) % s.list.length;
  const big = s.lb.querySelector('img'); big.classList.remove('zoom'); big.style.width = big.style.height = ''; s.z = 0;
  big.src = s.list[s.i];
  s.lb.classList.toggle('one', s.list.length < 2);
  s.lb.querySelector('.lb-n').textContent = s.list.length > 1 ? `${s.i + 1} / ${s.list.length}` : '';
}
function lbKey(e) {
  if (!lbState) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); lbClose(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); lbShow(lbState.i + (e.key === 'ArrowLeft' ? -1 : 1)); }
}
$('#chat-log').addEventListener('click', (e) => {
  const im = e.target.closest('img.cimg'); if (!im) return;
  lbClose();
  const host = lbHost(), doc = host.document;
  doc.getElementById('lightbox')?.remove();   // one left by another chat window
  const lb = doc.createElement('div'); lb.id = 'lightbox';
  lb.innerHTML = `<button type="button" class="lb-x" aria-label="${esc(t('close'))}"><svg viewBox="0 0 22 22" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" class="px-bg" d="M8 0h6v1h-6zM5 1h12v1h-12zM4 2h14v1h-14zM3 3h16v1h-16zM2 4h18v1h-18zM1 5h20v1h-20zM1 6h20v1h-20zM1 7h20v1h-20zM0 8h22v1h-22zM0 9h22v1h-22zM0 10h22v1h-22zM0 11h22v1h-22zM0 12h22v1h-22zM0 13h22v1h-22zM1 14h20v1h-20zM1 15h20v1h-20zM1 16h20v1h-20zM2 17h18v1h-18zM3 18h16v1h-16zM4 19h14v1h-14zM5 20h12v1h-12zM8 21h6v1h-6z"/><path fill="#fff" d="M7 7h1v1h-1zM7 14h1v1h-1zM8 8h1v1h-1zM8 13h1v1h-1zM9 9h1v1h-1zM9 12h1v1h-1zM10 10h1v1h-1zM10 11h1v1h-1zM11 10h1v1h-1zM11 11h1v1h-1zM12 9h1v1h-1zM12 12h1v1h-1zM13 8h1v1h-1zM13 13h1v1h-1zM14 7h1v1h-1zM14 14h1v1h-1z"/></svg></button><button type="button" class="lb-save" aria-label="${esc(t('imgSave'))}"><svg viewBox="0 0 22 22" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" class="px-bg" d="M8 0h6v1h-6zM5 1h12v1h-12zM4 2h14v1h-14zM3 3h16v1h-16zM2 4h18v1h-18zM1 5h20v1h-20zM1 6h20v1h-20zM1 7h20v1h-20zM0 8h22v1h-22zM0 9h22v1h-22zM0 10h22v1h-22zM0 11h22v1h-22zM0 12h22v1h-22zM0 13h22v1h-22zM1 14h20v1h-20zM1 15h20v1h-20zM1 16h20v1h-20zM2 17h18v1h-18zM3 18h16v1h-16zM4 19h14v1h-14zM5 20h12v1h-12zM8 21h6v1h-6z"/><path fill="#fff" d="M6 10h1v1h-1zM6 11h1v1h-1zM6 12h1v1h-1zM6 13h1v1h-1zM6 14h1v1h-1zM7 9h1v1h-1zM7 15h1v1h-1zM8 9h1v1h-1zM8 15h1v1h-1zM9 10h1v1h-1zM9 15h1v1h-1zM10 6h1v1h-1zM10 7h1v1h-1zM10 8h1v1h-1zM10 9h1v1h-1zM10 10h1v1h-1zM10 11h1v1h-1zM10 12h1v1h-1zM10 15h1v1h-1zM11 6h1v1h-1zM11 7h1v1h-1zM11 8h1v1h-1zM11 9h1v1h-1zM11 10h1v1h-1zM11 11h1v1h-1zM11 12h1v1h-1zM11 15h1v1h-1zM12 10h1v1h-1zM12 15h1v1h-1zM13 9h1v1h-1zM13 15h1v1h-1zM14 9h1v1h-1zM14 15h1v1h-1zM15 10h1v1h-1zM15 11h1v1h-1zM15 12h1v1h-1zM15 13h1v1h-1zM15 14h1v1h-1z"/></svg></button><button type="button" class="lb-prev" aria-label="${esc(t('imgPrev'))}"><svg viewBox="0 0 22 22" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" class="px-bg" d="M8 0h6v1h-6zM5 1h12v1h-12zM4 2h14v1h-14zM3 3h16v1h-16zM2 4h18v1h-18zM1 5h20v1h-20zM1 6h20v1h-20zM1 7h20v1h-20zM0 8h22v1h-22zM0 9h22v1h-22zM0 10h22v1h-22zM0 11h22v1h-22zM0 12h22v1h-22zM0 13h22v1h-22zM1 14h20v1h-20zM1 15h20v1h-20zM1 16h20v1h-20zM2 17h18v1h-18zM3 18h16v1h-16zM4 19h14v1h-14zM5 20h12v1h-12zM8 21h6v1h-6z"/><path fill="#fff" d="M12 6h2v1h-2zM12 15h2v1h-2zM11 7h2v1h-2zM11 14h2v1h-2zM10 8h2v1h-2zM10 13h2v1h-2zM9 9h2v1h-2zM9 12h2v1h-2zM8 10h2v1h-2zM8 11h2v1h-2z"/></svg></button><button type="button" class="lb-next" aria-label="${esc(t('imgNext'))}"><svg viewBox="0 0 22 22" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" class="px-bg" d="M8 0h6v1h-6zM5 1h12v1h-12zM4 2h14v1h-14zM3 3h16v1h-16zM2 4h18v1h-18zM1 5h20v1h-20zM1 6h20v1h-20zM1 7h20v1h-20zM0 8h22v1h-22zM0 9h22v1h-22zM0 10h22v1h-22zM0 11h22v1h-22zM0 12h22v1h-22zM0 13h22v1h-22zM1 14h20v1h-20zM1 15h20v1h-20zM1 16h20v1h-20zM2 17h18v1h-18zM3 18h16v1h-16zM4 19h14v1h-14zM5 20h12v1h-12zM8 21h6v1h-6z"/><path fill="#fff" d="M9 6h2v1h-2zM9 15h2v1h-2zM10 7h2v1h-2zM10 14h2v1h-2zM11 8h2v1h-2zM11 13h2v1h-2zM12 9h2v1h-2zM12 12h2v1h-2zM13 10h2v1h-2zM13 11h2v1h-2z"/></svg></button><span class="lb-n"></span><img alt=""><div class="lb-zoom"><button type="button" class="lb-zo" aria-label="−">−</button><span class="lb-z"></span><button type="button" class="lb-zi" aria-label="+">+</button></div>`;
  const all = [...$('#chat-log').querySelectorAll('img.cimg')];
  lbState = { lb, list: all.map((x) => x.src), i: 0 };
  lb.addEventListener('click', (ev) => {
    if (ev.target.closest('.lb-save')) { imgSave(lb.querySelector('img').src); return; }
    if (ev.target.closest('.lb-zo')) { lbZoom(-1); return; }
    if (ev.target.closest('.lb-zi')) { lbZoom(1); return; }
    if (ev.target.closest('.lb-zoom')) return;
    if (ev.target.closest('.lb-prev')) { lbShow(lbState.i - 1); return; }
    if (ev.target.closest('.lb-next')) { lbShow(lbState.i + 1); return; }
    if (ev.target.tagName !== 'IMG') { lbClose(); return; }
    lbState.z = 0; ev.target.classList.toggle('zoom'); lbFit();
  });
  lb.querySelector('img').addEventListener('load', lbFit);
  lb.addEventListener('keydown', lbKey);
  lb.tabIndex = -1;
  doc.body.append(lb);
  lbShow(Math.max(0, all.indexOf(im)));
  if (host !== window) lb.focus({ preventScroll: true });   // keys go to the viewer, not to the terminal behind it
});
window.addEventListener('resize', lbFit);
window.addEventListener('pagehide', lbClose);
// Save the shown image. Phones: the share sheet with the file (iPhone: "Save Image" puts it in Photos); elsewhere, or if
// sharing is refused, an ordinary download.
async function imgSave(src) {
  let blob;
  try { blob = await (await fetch(src)).blob(); } catch { return; }
  const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
  const name = 'meowffice-' + new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '') + '.' + ext;
  const file = new File([blob], name, { type: blob.type });
  if (IS_TOUCH && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}
window.addEventListener('keydown', lbKey, true);
function chatSubmit() {
  if (chat?.mode === 'talk' && att.length) { attSend(chat); return; }   // images first go up as files
  const ta = $('#chat-text'), text = ta.value, c = chat;
  ta.value = ''; ta.style.height = '';
  if (!c) return;
  // The box showed the terminal's own input (loadChat "Mirror"). Unchanged: it is already typed there, Enter sends
  // it. Changed or wiped: the terminal's copy is cleared first (Ctrl+U, once a line), then the new text goes in.
  if (c.mode === 'talk' && c.mirror && c.box) {
    const was = c.mirror; c.mirror = ''; c.box = ''; c.sentAt = Date.now();
    if (text === was) { c.queue.push({ text, at: Date.now(), hold: false }); chatSend({ type: 'input', data: '\r' }); c.sig = ''; logPinned = true; loadChat(); return; }
    chatSend({ type: 'input', data: '\x15'.repeat(was.split('\n').length + 1) });
    if (!text) return;
    setTimeout(() => { if (chat !== c) return; c.sentAt = Date.now(); c.queue.push({ text, at: Date.now(), hold: false }); sendText(text); c.sig = ''; logPinned = true; loadChat(); }, 400);
    return;
  }
  c.sentAt = Date.now();
  if (!text) { chatSend({ type: 'input', data: '\r' }); return; }
  { const gq = gadgetAsked(text); if (gq) { if (gq === 'off') gadgetDetach(); else gadgetAttach(gq); return; } }   // "bring the 3D viewer": for the page, not for the agent          // empty box: just Enter
  if (c.mode !== 'talk') { sendText(text); return; }
  // A /command: while its screen is up (/usage, /help, a settings screen) the chat shows that screen in place of the
  // input box's usual surroundings, and it goes when the screen closes; what it prints comes back as a bubble.
  // "/usage" typed in the chat opens the same usage sheet as the battery key (nothing is sent to the terminal).
  if (/^\/usage\s*$/.test(text) && c.kind === 'agy') { usageOpen(); return; }
  if (/^\/\S/.test(text) && c.kind !== 'shell') { c.slashAt = Date.now(); c.queue.push({ text, at: Date.now(), cmd: true }); sendText(text); c.sig = ''; logPinned = true; loadChat(); setTimeout(loadChat, 400); setTimeout(loadChat, 1100); return; }
  c.slashAt = 0;
  // Text goes in through a tmux buffer (never truncated), Enter separately. Held while another screen owns the input.
  const hold = c.blocked || !!c.box || c.queue.some((q) => q.hold);
  c.queue.push({ text, at: Date.now(), hold });
  if (!hold) sendText(text);
  c.sig = ''; logPinned = true; loadChat(); $('#chat-log').scrollTop = 1e9;
}
// ── Pasted images / 붙여넣은 그림 / 貼り付けた画像
// EN: Paste (Cmd/Ctrl+V, or long-press → Paste on a phone), drop, or pick an image in the bubble view → it waits as a chip
//     above the box (✕ removes it, up to 4). On Send each goes to POST /api/upload, which saves it and returns its path;
//     then "<text> <path> <path>" is pasted into tmux like any message (Claude Code attaches an image path pasted into
//     its prompt). The system clipboard is only read by the browser's own paste event — never written, no Ctrl+V sent.
//     If an upload fails, the text and chips stay and a short error shows.
// KO: 대화 보기에서 그림을 붙여넣기(Cmd/Ctrl+V, 폰은 길게 눌러 붙여넣기)·끌어놓기·고르기 하면 입력칸 위에 칩으로 기다린다
//     (✕ 로 빼기, 4장까지). 보내면 하나씩 POST /api/upload 로 올려 저장된 경로를 받고, "<글> <경로> <경로>" 를 여느 메시지처럼
//     tmux 에 붙여 넣는다(Claude Code 는 붙여 넣은 그림 경로를 첨부한다). 시스템 클립보드는 브라우저의 붙여넣기 이벤트로만
//     읽고 절대 쓰지 않으며 Ctrl+V 도 보내지 않는다. 올리기에 실패하면 글과 칩은 그대로 두고 짧은 오류를 보인다.
// JA: 会話表示で画像を貼り付け（Cmd/Ctrl+V、スマホは長押し→ペースト）・ドロップ・選択すると、入力欄の上にチップで待つ
//     （✕ で外す、4 枚まで）。送信すると 1 枚ずつ POST /api/upload に上げて保存先のパスを受け取り、"<文> <パス> <パス>" を
//     普通のメッセージと同じく tmux に貼り付ける（Claude Code は貼られた画像パスを添付する）。システムのクリップボードは
//     ブラウザの貼り付けイベントで読むだけで、書き込まず Ctrl+V も送らない。アップロードに失敗したら文とチップは残し、短いエラーを出す。
const ATT_MAX = 4, ATT_BYTES = 10 * 1024 * 1024, ATT_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
// Videos (mp4, mov, webm; 200 MB at most) go up as they are, in one streamed request with a progress count
// (POST /api/upload-video); their path is pasted like an image's, and the agent cuts frames from the file itself.
const VID_BYTES = 200 * 1024 * 1024, VID_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const isVid = (f) => VID_TYPES.includes(f.type);
function vidUp(file, onPct) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', 'api/upload-video');
    x.setRequestHeader('Content-Type', file.type);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onPct(Math.round(100 * e.loaded / e.total)); };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not JSON */ } if (x.status === 200 && j.path) ok(j.path); else no(new Error(j.code || 'fail')); };
    x.onerror = x.onabort = x.ontimeout = () => no(new Error('fail'));
    x.send(file);
  });
}
let att = [];   // [{file, url}] waiting chips
function attDraw(note) {
  const row = $('#chat-att'), err = row.dataset.err || '';
  row.hidden = !att.length && !err && !note;
  row.classList.toggle('err-only', !att.length);
  row.innerHTML = att.map((a, i) => `<span class="att${a.vid ? ' vid' : ''}">${a.vid ? `<video src="${esc(a.url)}#t=0.1" muted playsinline preload="metadata"></video>` : `<img src="${esc(a.url)}" alt="">`}<button type="button" data-att="${i}" aria-label="${esc(t('attDel'))}" title="${esc(t('attDel'))}">✕</button></span>`).join('') +
    (note ? `<span class="att-up">${esc(note)}</span>` : err ? `<span class="att-err" role="alert">${esc(err)}</span>` : '');
}
function attErr(msg) {
  $('#chat-att').dataset.err = msg || ''; attDraw();
  clearTimeout(attErr.t); if (msg) attErr.t = setTimeout(() => attErr(''), 6000);
}
function attAdd(files) {
  if (!chat || chat.mode !== 'talk' || attSend.busy) return;
  let err = '';
  for (const f of files) {
    if (!ATT_TYPES.includes(f.type) && !isVid(f)) { err = t('attType'); continue; }
    if (f.size > (isVid(f) ? VID_BYTES : ATT_BYTES)) { err = t(isVid(f) ? 'attVidBig' : 'attBig'); continue; }
    if (att.length >= ATT_MAX) { err = t('attMax', { n: ATT_MAX }); break; }
    att.push({ file: f, url: URL.createObjectURL(f), vid: isVid(f) });
  }
  attErr(err);
}
function attClear() { for (const a of att) URL.revokeObjectURL(a.url); att = []; attErr(''); }
const fileB64 = (f) => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('read')); r.readAsDataURL(f);
});
async function attSend(c) {
  if (attSend.busy) return;
  attSend.busy = true;
  const ta = $('#chat-text'), text = ta.value, items = att.slice(), row = $('#chat-att');
  row.dataset.err = ''; row.classList.add('busy'); attDraw(t('attUp'));
  const paths = [];
  try {
    for (const a of items) {
      if (a.vid) { paths.push(await vidUp(a.file, (p) => { if (attSend.busy) attDraw(t('attUp') + ' ' + p + '%'); })); continue; }
      const r = await api('api/upload', { name: a.file.name || 'image', type: a.file.type, data: await fileB64(a.file) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.path) throw new Error(j.code || 'fail');
      paths.push(j.path);
    }
  } catch (e) {
    attSend.busy = false; row.classList.remove('busy');
    if (chat === c) attErr(t(e.message === 'big' ? (items.some((a) => a.vid) ? 'attVidBig' : 'attBig') : e.message === 'type' ? 'attType' : 'attFail'));   // draft stays
    return;
  }
  attSend.busy = false; row.classList.remove('busy');
  if (chat !== c) return;
  // Keep whatever was typed while uploading; only the part we send leaves the box.
  ta.value = ta.value.startsWith(text) ? ta.value.slice(text.length) : ta.value; ta.style.height = '';
  att = []; attErr('');
  const msg = [text.replace(/\s+$/, ''), ...paths.map((p) => p.replace(/ /g, '\\ '))].filter(Boolean).join(' ');
  const hold = c.blocked || !!c.box || c.queue.some((q) => q.hold);
  c.queue.push({ text: msg, show: text.trim(), imgs: items.filter((a) => !a.vid).map((a) => a.url), vids: items.filter((a) => a.vid).map((a) => a.url), at: Date.now(), hold });
  if (!hold) sendText(msg);
  c.sig = ''; logPinned = true; loadChat(); $('#chat-log').scrollTop = 1e9;
}
$('#chat-text').addEventListener('paste', (e) => {
  const dt = e.clipboardData;
  if (!dt || !chat || chat.mode !== 'talk') return;
  let files = [...(dt.items || [])].filter((it) => it.kind === 'file').map((it) => it.getAsFile()).filter(Boolean);
  if (!files.length) files = [...(dt.files || [])];
  if (!files.length) return;                                                   // plain text: the browser pastes it as usual
  if (dt.types.includes('text/html') && dt.getData('text/plain').trim()) return;   // spreadsheet / document cells carry a picture too: keep the text
  e.preventDefault();
  attAdd(files);
});
$('#chat-att').addEventListener('mousedown', (e) => e.preventDefault());       // keep the box focused (phone keyboard stays up)
$('#chat-att').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-att]'); if (!b || attSend.busy) return;
  const [a] = att.splice(+b.dataset.att, 1); if (a) URL.revokeObjectURL(a.url);
  attDraw();
});
$('#chat-pic').addEventListener('mousedown', (e) => e.preventDefault());
// Android's picture picker has no camera in it (the iPhone's does), so there the button first asks: take a photo or choose.
const ATT_ANDROID = /Android/i.test(navigator.userAgent);
$('#chat-pic').addEventListener('click', (e) => {
  if (!ATT_ANDROID || typeof openMenu !== 'function') { $('#chat-file').click(); return; }   // openMenu: arrange.js
  const r = e.currentTarget.getBoundingClientRect();
  openMenu(t('attPick'), [{ label: t('attCam'), act: () => $('#chat-cam').click() }, { label: t('attLib'), act: () => $('#chat-file').click() }], r.left, r.top - 8);
});
for (const id of ['#chat-file', '#chat-cam']) $(id).addEventListener('change', (e) => { attAdd([...e.target.files]); e.target.value = ''; });
for (const ev of ['focus', 'blur']) $('#chat-text').addEventListener(ev, () => setPh(ev === 'focus' ? 'phImg' : 'ph'));
// Desktop bonus: drop image files on the chat window.
{
  const box = $('#chat'), files = (e) => [...(e.dataTransfer?.types || [])].includes('Files') && chat?.mode === 'talk';
  box.addEventListener('dragover', (e) => { if (!files(e)) return; e.preventDefault(); box.classList.add('drop'); });
  box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) box.classList.remove('drop'); });
  box.addEventListener('drop', (e) => { box.classList.remove('drop'); if (!files(e)) return; e.preventDefault(); attAdd([...e.dataTransfer.files]); });
}
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); chatSubmit(); });
// With an empty box, special keys go straight to the terminal (arrows to pick, Esc to interrupt…).
// A real keyboard on a touch device shows itself by letter/digit keydowns that carry a code (KeyA, Digit1, Space);
// the on-screen keyboard never sends those. (Return alone does not tell: some on-screen keyboards give it a code.)
let hwTypedAt = 0;
$('#chat-text').addEventListener('keydown', (e) => { if (/^(Key|Digit|Space|Shift|Control|Alt|Meta|Arrow)/.test(e.code || '')) hwTypedAt = Date.now(); }, true);
// Key codes alone were not enough: on an iPhone the on-screen keyboard gives a code to some keys (space, Latin
// letters, digits), so Return sent the message after those and made a new line after Korean text (reported
// 2026-12-09). Now: on a phone-width touch screen Return is always a new line; on a wider one it is a new line
// whenever the on-screen keyboard is visibly up (the window shrank), and only otherwise do key codes decide.
// Ctrl/⌘+Enter always sends.
const softUp = () => {
  const vv = window.visualViewport;
  return kbState === 'shown' || (!!vv && fullH > 0 && Math.min(innerHeight, vv.height) < fullH - 100)
    || (vkOn() && navigator.virtualKeyboard.boundingRect.height > 0);
};
// A real keyboard joined to a phone (reported 2026-12-15): the on-screen keyboard then stays down, so the window
// is not shrunk, and the keys carry codes. Both together mean Enter sends and Shift+Enter makes a new line, as on a
// desktop. A phone whose window height cannot be measured keeps Return = new line.
const softReturn = () => matchMedia('(pointer: coarse)').matches && (softUp() || Date.now() - hwTypedAt > HW_TRUST
  || (IS_TOUCH && innerWidth < 768 && !(window.visualViewport && fullH > 0)));
const RAW = { ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowLeft: '\x1b[D', ArrowRight: '\x1b[C', Escape: '\x1b', Backspace: '\x7f' };
$('#chat-text').addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;          // never interfere while an IME is composing
  // On-screen keyboard: Return makes a new line (the paw button sends), as in the Claude apps. A real keyboard keeps
  // Enter = send, Shift+Enter = new line.
  if (e.key === 'Enter' && !e.shiftKey) { if (!(e.ctrlKey || e.metaKey) && softReturn()) return; e.preventDefault(); chatSubmit(); return; }
  // While the box only mirrors the terminal's input (an earlier message called up with ↑), ↑ / ↓ keep walking the
  // agent's history there: ↓ past the newest one empties the box again. Once you edit the text, they move the caret.
  if (chat?.mirror && e.target.value === chat.mirror && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
    e.preventDefault(); chatSend({ type: 'input', data: RAW[e.key] }); setTimeout(loadChat, 350); return;
  }
  if (e.target.value !== '') return;
  if (e.key === 'Backspace' && att.length && !attSend.busy) { e.preventDefault(); URL.revokeObjectURL(att.pop().url); attDraw(); return; }   // empty box: ⌫ drops the last chip
  let seq = RAW[e.key];
  if (e.key === 'Tab') seq = e.shiftKey ? '\x1b[Z' : '\t';
  if (e.ctrlKey && e.key.length === 1 && /[a-z]/i.test(e.key)) seq = String.fromCharCode(e.key.toLowerCase().charCodeAt(0) - 96);
  if (seq) { e.preventDefault(); chatSend({ type: 'input', data: seq }); if (e.key === 'ArrowUp' || e.key === 'ArrowDown') setTimeout(loadChat, 350); }
});
// While the screen popup is up and the box is empty, the keyboard drives that screen: arrows, Tab, Esc, Space.
// (Enter on an empty box already goes to the terminal.) Capture phase, so the box's own key handling does not see them.
$('#chat-text').addEventListener('keydown', (e) => {
  if (!chat || $('#chat-scr').hidden || e.target.value || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
  const seq = { ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Escape: '\x1b', Tab: e.shiftKey ? '\x1b[Z' : '\t', ' ': ' ' }[e.key];
  if (!seq) return;
  e.preventDefault(); e.stopImmediatePropagation();
  chatSend({ type: 'input', data: seq }); setTimeout(loadChat, 250);
}, true);
$('#chat-scr .scr-h button').addEventListener('click', () => { if (!chat) return; chatSend({ type: 'input', data: '\x1b' }); setTimeout(loadChat, 350); });
// A tab or a row of the popup: the arrow keys that get there (a row: then Enter).
$('#chat-scr .scr-main').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !chat) return;
  scrGo(chat, b);
});
$('#chat-text').addEventListener('input', (e) => { e.target.style.height = ''; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; });

// EN: Desktop chat window: resizable (corner handle) and movable (drag the header); size and position are remembered
//     per device. Phones keep the fixed full-width popup sized to the on-screen keyboard (chatViewport), untouched.
// KO: 데스크톱 대화창은 크기 조절(모서리)·이동(머리띠 끌기)이 되고 기기마다 기억한다. 폰은 키보드에 맞춰 크기가 정해지는
//     고정 팝업 그대로(chatViewport) — 건드리지 않는다.
// JA: デスクトップのチャット窓はサイズ変更（角）と移動（ヘッダーをドラッグ）ができ、端末ごとに記憶する。スマホは
//     キーボードに合わせた固定ポップアップのまま（chatViewport）で、触らない。
const deskChat = () => matchMedia('(min-width: 768px) and (pointer: fine)').matches;
function chatWinPlace() {
  const box = document.getElementById('chat');
  if (!deskChat() || CHAT_ONLY) { box.classList.remove('deskwin'); box.style.left = box.style.top = box.style.width = box.style.height = ''; return; }
  let r = null;
  try { r = JSON.parse(localStorage.getItem('chat.win') || 'null'); } catch { /* blocked storage */ }
  const W = innerWidth, H = innerHeight;
  const w = Math.min(Math.max(420, r?.w || Math.min(980, W * 0.96)), W - 8), h = Math.min(Math.max(340, r?.h || Math.min(H * 0.84, 780)), H - 8);
  const x = Math.min(Math.max(4, r?.x ?? (W - w) / 2), W - w - 4), y = Math.min(Math.max(4, r?.y ?? (H - h) / 2), H - h - 4);
  box.classList.add('deskwin');
  Object.assign(box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
}
function chatWinSave() {
  const box = document.getElementById('chat');
  if (!box.classList.contains('deskwin') || box.hidden) return;
  const b = box.getBoundingClientRect();
  try { localStorage.setItem('chat.win', JSON.stringify({ x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) })); } catch { /* blocked storage */ }
}
(() => {
  const box = document.getElementById('chat'), head = box.querySelector('.chat-head');
  new ResizeObserver(() => { clearTimeout(chatWinSave.t); chatWinSave.t = setTimeout(chatWinSave, 300); }).observe(box);
  head.addEventListener('mousedown', (e) => {
    if (!box.classList.contains('deskwin') || e.button !== 0 || e.target.closest('button, a, input, textarea')) return;
    e.preventDefault();
    const b = box.getBoundingClientRect(), dx = e.clientX - b.left, dy = e.clientY - b.top;
    const move = (ev) => {
      box.style.left = Math.min(Math.max(-b.width + 80, ev.clientX - dx), innerWidth - 80) + 'px';
      box.style.top = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40) + 'px';
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); chatWinSave(); };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });
})();
