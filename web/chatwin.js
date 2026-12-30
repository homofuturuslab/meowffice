/* chatwin.js — desktop: several chat windows at once (one per cat).
 *
 * EN: On a desktop (wide screen + mouse) tapping a cat opens a floating window instead of the single modal popup.
 *     Each window is a frame (div.chatwin) holding an <iframe> that loads this same page in chat-only mode
 *     (?chatonly=<tmux id>): that page skips the office and opens the ordinary chat popup for that one cat, sized to
 *     fill the frame. So chat.js stays a single-chat module and simply runs once per window. The two sides talk with
 *     same-origin postMessage, { chatWin: <verb>, … }:
 *       child → parent: close, min (header "_"), focus (pointer down / focus in), drag (start · move · end, screen coordinates), info
 *       parent → child: close (please close yourself), focus, lang, theme, species, text (font + size), mode (term / talk)
 *     The header "_" minimises: the frame flies into that cat's chip in the staff bar and stays loaded but hidden, so
 *     tapping the chip (or the cat) brings it back instantly. Real close: Esc in the window, "Close window" in the cat's
 *     context menu, or the arrange bar's close-all.
 *     Windows are not modal: no backdrop, the office stays clickable. Up to 8; a 9th closes the oldest.
 *     Phones keep the old full-screen popup (pick() in office.js decides).
 * KO: 데스크톱(넓은 화면 + 마우스)에서 고양이를 누르면 모달 팝업 하나 대신 떠 있는 창이 열린다. 창마다 틀(div.chatwin) 안에
 *     <iframe> 이 같은 페이지를 '대화만' 모드(?chatonly=<tmux id>)로 읽는다. 그 페이지는 사무실을 그리지 않고 그 고양이의 보통
 *     대화 팝업을 틀 크기대로 연다. 그래서 chat.js 는 대화 하나짜리 그대로이고 창마다 한 번씩 돈다. 양쪽은 같은 출처
 *     postMessage { chatWin: 동사, … } 로 말한다:
 *       자식 → 부모: close, min(머리띠 "_"), focus(누름·포커스), drag(start·move·end, 화면 좌표), info
 *       부모 → 자식: close(스스로 닫아 달라), focus, lang, theme, species, text(글꼴 + 크기), mode
 *     머리띠의 "_" 는 최소화다: 창이 아래 직원 줄의 그 고양이 칩으로 날아 들어가고, 읽어 둔 채 숨어 있다가 칩(또는 고양이)을
 *     누르면 바로 돌아온다. 진짜 닫기: 창 안에서 Esc, 고양이 오른쪽 메뉴의 "창 닫기", 정렬 막대의 모두 닫기.
 *     창은 모달이 아니다: 어두운 바탕이 없고 사무실을 계속 누를 수 있다. 8개까지, 9번째를 열면 가장 오래된 것을 닫는다.
 *     폰은 예전 전체 화면 팝업 그대로(office.js 의 pick() 이 고른다).
 * JA: デスクトップ（広い画面 + マウス）では猫を押すと、モーダルのポップアップ 1 つではなく浮いた窓が開く。窓ごとの枠
 *     （div.chatwin）の中の <iframe> が同じページを「会話のみ」モード（?chatonly=<tmux id>）で読む。そのページはオフィスを
 *     描かず、その猫の普通の会話ポップアップを枠いっぱいに開く。だから chat.js は会話 1 つ用のまま、窓ごとに 1 回動く。
 *     両側は同一オリジンの postMessage { chatWin: 動詞, … } で話す:
 *       子 → 親: close, min（ヘッダーの「_」）, focus（押下・フォーカス）, drag（start・move・end、画面座標）, info
 *       親 → 子: close（自分で閉じて）, focus, lang, theme, species, text（書体 + 大きさ）, mode
 *     ヘッダーの「_」は最小化: 窓は下のスタッフ列のその猫のチップへ飛び込み、読み込んだまま隠れ、チップ（または猫）を押すと
 *     すぐ戻る。本当に閉じる: 窓の中で Esc、猫の右クリックメニューの「窓を閉じる」、整列バーのすべて閉じる。
 *     窓はモーダルではない: 暗い背景はなく、オフィスは押せるまま。8 個まで、9 個目で一番古い窓を閉じる。
 *     スマホは従来の全画面ポップアップのまま（office.js の pick() が選ぶ）。
 */
'use strict';

const CW_EAR = 26;            // transparent strip above the box, for the two ears
const CW_MAX = 8, CW_STEP = 28;
const chatWins = new Map();   // tmux id → { id, el, frame, at }
let cwZ = 1, cwLast = null;

// ── Parent side: the window frames ──
// EN: Opening, z-order (front), cascade placement, drag and corner resize. Size is remembered per device (mw.chatwin).
// KO: 열기, 앞뒤 순서(front), 계단식 배치, 끌어 옮기기와 모서리 크기 조절. 크기는 기기마다 기억한다(mw.chatwin).
// JA: 開く、前後関係（front）、階段状の配置、ドラッグ移動と角のサイズ変更。サイズは端末ごとに記憶（mw.chatwin）。
function cwBox() {
  let box = document.getElementById('chatwins');
  if (!box) { box = document.createElement('div'); box.id = 'chatwins'; document.body.append(box); }
  return box;
}
// The bottom limit of every window: the top edge of the staff bar, which is never covered (style.css keeps it above the
// windows too). Its real height also goes to --bar-now, for the full view.
const cwFloor = () => innerHeight - ($('#bar')?.offsetHeight || 0);
if (!CHAT_ONLY && $('#bar')) new ResizeObserver(() => document.documentElement.style.setProperty('--bar-now', $('#bar').offsetHeight + 'px')).observe($('#bar'), { box: 'border-box' });
function cwSize() {
  let r = null;
  try { r = JSON.parse(ls('mw.chatwin') || 'null') || JSON.parse(ls('chat.win') || 'null'); } catch { r = null; }
  const W = innerWidth, H = cwFloor();
  const w = Math.min(Math.max(428, r?.w || Math.min(760, W * 0.6)), W - 8);
  const h = Math.min(Math.max(340 + CW_EAR, r?.h || Math.min(H * 0.82, 720)), H - 8);
  return { w, h, x: r?.x, y: r?.y };
}
const cwVisible = () => [...chatWins.values()].filter((w) => !w.min);
const cwTop = () => cwVisible().sort((a, b) => (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0))[0] || null;
const cwOf = (src) => [...chatWins.values()].find((w) => w.frame.contentWindow === src) || null;
const cwTell = (w, msg) => { try { w.frame.contentWindow.postMessage(msg, location.origin); } catch { /* frame gone */ } };
const cwTellAll = (msg) => chatWins.forEach((w) => cwTell(w, msg));
function cwFront(w, focusChild) {
  if (+w.el.style.zIndex !== cwZ) w.el.style.zIndex = ++cwZ;
  chatWins.forEach((x) => x.el.classList.toggle('front', x === w));
  if (focusChild) { try { w.frame.focus(); } catch { /* ignore */ } cwTell(w, { chatWin: 'focus' }); }
}
// A traveller (annex.js, a.ax = {id, label, tmux}): an agent of another office. Its window is the same kind of window,
// loaded from /annex/<id>/ (so every request goes through this server's relay) and keyed apart from this office's ids;
// a tag between the ears says which office it is in.
function openChatWin(a, mode, gadget) {
  let ax = null;
  if (a?.ax) {
    const L = typeof a.ax.label === 'object' ? tx(a.ax.label) : a.ax.label;
    ax = { id: a.ax.id, label: L || a.ax.id, color: typeof annexColor === 'function' ? annexColor(a.ax.id) : '#63c7ff' };
    a = { ...a, id: a.ax.tmux };
  }
  const key = ax ? `annex:${ax.id}:${a.id}` : a.id;
  const have = chatWins.get(key);
  if (have) { if (have.min) cwRestore(have); else cwFront(have, true); if (mode) cwTell(have, { chatWin: 'mode', mode }); if (gadget) cwTell(have, { chatWin: 'gadget', id: gadget }); return; }
  closeSheet();
  if (chatWins.size >= CW_MAX) {   // too many: the oldest goes
    const old = [...chatWins.values()].sort((x, y) => x.at - y.at)[0];
    closeChatWin(old.id);
  }
  if (!ax) { markSeen(a.id); if (data) render(data); }   // its report (!) counts as seen
  const W = innerWidth, H = cwFloor();
  let { w, h, x: sx, y: sy } = cwSize();
  if (gadget) { w = Math.min(W - 8, Math.max(w, 620)); h = Math.min(H - 8, Math.max(h, 780)); }   // room for the gadget's screen above the conversation
  let x, y;
  const last = cwLast && chatWins.get(cwLast);
  if (last) { x = last.el.offsetLeft + CW_STEP; y = last.el.offsetTop + CW_STEP; }
  else { x = sx ?? (W - w) / 2; y = sy ?? (H - h) / 2; }
  if (x + w > W - 4 || y + h > H - 4) { const n = chatWins.size; x = 16 + (n * CW_STEP) % 160; y = 8 + (n * CW_STEP) % 120; }
  x = Math.max(4, Math.min(x, W - w - 4)); y = Math.max(0, Math.min(y, H - h - 4));
  const el = document.createElement('div');
  el.className = 'chatwin';
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const q = new URLSearchParams({ chatonly: a.id, lang, ...(mode ? { mode } : {}), ...(gadget ? { gadget } : {}) });
  if (ax) { el.classList.add('cw-ax'); el.style.setProperty('--ax', ax.color); }
  el.innerHTML = `${ax ? `<span class="cw-annex">${esc(ax.label)}</span>` : ''}<iframe title="${esc(a.name)}" src="${ax ? 'annex/' + encodeURIComponent(ax.id) + '/' : location.pathname}?${q}"></iframe>${['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => `<span class="cw-grip cw-${d}" data-dir="${d}" aria-hidden="true"></span>`).join('')}`;
  const win = { id: key, el, frame: el.querySelector('iframe'), at: Date.now(), ax };
  chatWins.set(key, win); cwLast = key;
  setTimeout(cwBar, 0);
  cwBox().append(el);
  cwFront(win, false);
  el.querySelectorAll('.cw-grip').forEach((g) => g.addEventListener('mousedown', (e) => cwResize(win, e, g.dataset.dir)));
  // Clicks on the frame itself (outside the iframe) also bring it to the front.
  el.addEventListener('mousedown', () => cwFront(win, false));
}
// Full view: the window fills the page (style.css .cw-max) and goes back to the place and size it had. The header
// button left of "_" and a double click on the header ask for it; the window is told so its button can change.
function cwMax(w, on) {
  if (!w || w.close || chatWins.get(w.id) !== w) return;
  on = on === undefined ? !w.max : !!on;
  if (on === !!w.max) return;
  w.max = on;
  w.el.classList.toggle('cw-max', on);
  cwTell(w, { chatWin: 'max', on });
}
// Ask the window to close itself (so it can tidy up: resize reset, timers); remove it in any case shortly after.
function closeChatWin(id) {
  const w = chatWins.get(id); if (!w) return;
  if (w.close) { w.close(); return; }   // not an iframe window (the meeting room, meeting.js): it closes itself
  chatWins.delete(id);
  clearTimeout(w.animT);
  cwChips();
  setTimeout(cwBar, 350);
  cwTell(w, { chatWin: 'close' });          // a no-op if it closed itself already
  w.el.style.visibility = 'hidden';
  setTimeout(() => w.el.remove(), 300);    // gives its last request (terminal size reset) time to leave
  if (cwLast === id) cwLast = cwTop()?.id || null;
}
function cwSave(w) {
  if (w.max) return;   // full view is not a size to remember
  const b = w.el;
  ls(w.key || 'mw.chatwin', JSON.stringify({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }));
}
// While dragging or resizing, no iframe may swallow the mouse.
const cwBusy = (on) => cwBox().classList.toggle('busy', on);
let cwDrag = null;
function cwDragTo(sx, sy) {
  const d = cwDrag; if (!d) return;
  const el = d.w.el;
  el.style.left = Math.min(Math.max(-el.offsetWidth + 80, d.x + sx - d.sx), innerWidth - 80) + 'px';
  el.style.top = Math.min(Math.max(-CW_EAR + 4, d.y + sy - d.sy), cwFloor() - 60) + 'px';   // lower than that it slides behind the staff bar, header still in reach
}
function cwDragEnd() {
  if (!cwDrag) return;
  const w = cwDrag.w; cwDrag = null; cwBusy(false);
  removeEventListener('mousemove', cwDragMove); removeEventListener('mouseup', cwDragEnd);
  if (chatWins.get(w.id) === w) cwSave(w);
}
const cwDragMove = (e) => { if (e.buttons === 0) { cwDragEnd(); return; } cwDragTo(e.screenX, e.screenY); };
// Resize from any edge or corner: n/s change the height, e/w the width, corners both. Dragging the top or left edge
// keeps the opposite edge in place (the window grows/shrinks towards the pointer).
function cwResize(w, e, dir = 'se') {
  if (e.button !== 0) return;
  e.preventDefault();
  cwFront(w, false); cwBusy(true);
  const el = w.el, sx = e.screenX, sy = e.screenY, ow = el.offsetWidth, oh = el.offsetHeight, ox = el.offsetLeft, oy = el.offsetTop;
  const MW = 428, MH = 340 + CW_EAR;
  const move = (ev) => {
    const dx = ev.screenX - sx, dy = ev.screenY - sy;
    if (dir.includes('e')) el.style.width = Math.max(MW, Math.min(ow + dx, innerWidth - ox - 2)) + 'px';
    if (dir.includes('s')) el.style.height = Math.max(MH, Math.min(oh + dy, cwFloor() - oy - 2)) + 'px';
    if (dir.includes('w')) { const nx = Math.max(2, Math.min(ox + dx, ox + ow - MW)); el.style.left = nx + 'px'; el.style.width = (ox + ow - nx) + 'px'; }
    if (dir.includes('n')) { const ny = Math.max(2, Math.min(oy + dy, oy + oh - MH)); el.style.top = ny + 'px'; el.style.height = (oy + oh - ny) + 'px'; }
  };
  const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); cwBusy(false); cwSave(w); };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
}
// Messages from the windows.
addEventListener('message', (e) => {
  if (CHAT_ONLY || e.origin !== location.origin || !e.data || typeof e.data.chatWin !== 'string') return;
  const w = cwOf(e.source); if (!w) return;
  const m = e.data;
  if (m.chatWin === 'close') closeChatWin(w.id);
  else if (m.chatWin === 'min') { if (w.ax) closeChatWin(w.id); else cwMinimise(w); }   // a traveller has no chip in the staff bar to fly to
  else if (m.chatWin === 'max') cwMax(w);
  else if (m.chatWin === 'focus') cwFront(w, false);
  else if (m.chatWin === 'info') { if (!w.ax) openAgent(w.id); }
  else if (m.chatWin === 'drag') {
    if (m.phase === 'start') {
      cwFront(w, false);
      if (w.max) return;   // a full-view window stays put
      cwDrag = { w, sx: m.sx, sy: m.sy, x: w.el.offsetLeft, y: w.el.offsetTop };
      cwBusy(true);
      addEventListener('mousemove', cwDragMove); addEventListener('mouseup', cwDragEnd);
    } else if (m.phase === 'move' && cwDrag?.w === w) cwDragTo(m.sx, m.sy);
    else if (m.phase === 'end') cwDragEnd();
  }
});
// The theme follows the main page (the chat colours are fixed, but scrollbars and the lightbox follow it).
if (!CHAT_ONLY) new MutationObserver(() => cwTellAll({ chatWin: 'theme', theme: document.documentElement.dataset.theme || '' }))
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// ── Child side: the chat-only page inside a window ──
// EN: Opens the chat for ?chatonly=<id> as soon as the office data arrives, and reports back to the frame.
//     Esc closes the window only when focus is not in a typing place (there Esc still goes to the terminal).
// KO: 사무실 자료가 오면 ?chatonly=<id> 의 대화를 바로 열고, 틀에게 알린다. Esc 는 입력하는 곳에 포커스가 없을 때만
//     창을 닫는다(입력하는 곳에서는 예전처럼 터미널로 간다).
// JA: オフィスのデータが届いたら ?chatonly=<id> の会話をすぐ開き、枠に知らせる。Esc は入力する場所にフォーカスが
//     ない時だけ窓を閉じる（入力する場所では従来どおり端末へ送る）。
const cwUp = (msg) => { try { window.parent.postMessage(msg, location.origin); } catch { /* no parent */ } };
let cwBooted = false;
function chatOnlyBoot(d) {
  if (!CHAT_ONLY || cwBooted) return;
  cwBooted = true;
  const a = d.agents.find((x) => x.id === CHAT_ONLY) || { id: CHAT_ONLY, name: CHAT_ONLY, kind: 'shell', state: 'idle' };
  const mode = new URLSearchParams(location.search).get('mode');   // 'term': opened as "Open terminal view" (arrange.js)
  const gadget = new URLSearchParams(location.search).get('gadget');   // opened with a gadget on the desk (office.js "Gadgets")
  openChat(a).then(() => { if (mode === 'term' && chat) chatMode('term'); if (gadget && chat) gadgetAttach(gadget); });
}
function cwCloseSelf() { closeChat(); cwUp({ chatWin: 'close' }); }
if (CHAT_ONLY) {
  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || !e.data || typeof e.data.chatWin !== 'string') return;
    const m = e.data;
    if (m.chatWin === 'close') cwCloseSelf();
    else if (m.chatWin === 'lang') setLang(m.lang);
    else if (m.chatWin === 'species') setSpecies(m.species);
    else if (m.chatWin === 'text') {
      if (FONT_MODES.includes(m.font)) { fontMode = m.font; applyFont(); }
      if (TEXT_SIZES.includes(m.size)) { textSize = m.size; applyTextSize(); }
    }
    else if (m.chatWin === 'max') { cwMaxOn = !!m.on; chatLabels(); }
    else if (m.chatWin === 'theme') { if (m.theme) document.documentElement.dataset.theme = m.theme; else delete document.documentElement.dataset.theme; }
    else if (m.chatWin === 'gadget' && chat) gadgetAttach(m.id);
    else if (m.chatWin === 'mode' && chat && (m.mode === 'term' || m.mode === 'talk')) chatMode(m.mode);
    else if (m.chatWin === 'focus' && chat) {
      if (chat.mode === 'talk') $('#chat-text').focus({ preventScroll: true }); else chat.term.focus();
    }
  });
  $('#chat-close').addEventListener('click', () => cwUp({ chatWin: 'min' }));   // "_": minimise into the staff bar
  $('#chat-max').addEventListener('click', () => cwUp({ chatWin: 'max' }));     // full view / back to its size
  $('#chat > .chat-head').addEventListener('dblclick', (e) => { if (!e.target.closest('button, a, input')) cwUp({ chatWin: 'max' }); });
  addEventListener('pointerdown', () => cwUp({ chatWin: 'focus' }), true);
  addEventListener('focusin', () => cwUp({ chatWin: 'focus' }));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const ae = document.activeElement;
    if (ae && ae.matches('textarea, input, .xterm-helper-textarea')) return;   // Esc belongs to the terminal there
    e.preventDefault(); cwCloseSelf();
  });
  // Drag: the header, the ear strip above the box and the box border move the window (screen coordinates,
  // so the numbers stay right while the frame moves under the mouse).
  const box = $('#chat');
  document.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const tg = e.target;
    if (tg.closest('button, a, input, textarea, canvas.xterm, .chat-screen, .chat-prompt, .chat-keys, .chat-in, #lightbox')) return;
    if (!(tg.closest('.chat-head') || tg === box || !box.contains(tg))) return;
    e.preventDefault();
    cwUp({ chatWin: 'drag', phase: 'start', sx: e.screenX, sy: e.screenY });
    const move = (ev) => cwUp({ chatWin: 'drag', phase: 'move', sx: ev.screenX, sy: ev.screenY });
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); cwUp({ chatWin: 'drag', phase: 'end' }); };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });
}

// ── Minimise into the staff bar / restore ──
// EN: The frame shrinks and flies to its cat's chip in the bottom bar (#bar, office.js renderBar) with a CSS transform
//     (~250 ms; instant with reduced motion), then stays hidden with visibility (the iframe keeps its size, so the
//     terminal is not resized and nothing reloads). The chip gets a taskbar line; tapping it plays the reverse and
//     brings the window to the front at its old place and size.
// KO: 창이 줄어들며 아래 막대(#bar, office.js renderBar)의 그 고양이 칩으로 날아간다(CSS transform, 약 250ms, 동작 줄이기면
//     바로). 그 뒤 visibility 로만 숨긴다(iframe 크기가 그대로라 터미널 크기가 바뀌지 않고 다시 읽지도 않는다). 칩에는 작업
//     표시줄 같은 줄이 생기고, 누르면 거꾸로 날아 원래 자리·크기로 맨 앞에 돌아온다.
// JA: 窓は縮みながら下のバー（#bar、office.js renderBar）のその猫のチップへ飛ぶ（CSS transform、約 250ms、動きを減らす設定では
//     即時）。その後は visibility で隠すだけ（iframe の大きさはそのままなので端末のサイズは変わらず、読み直しもしない）。
//     チップにはタスクバーのような線が付き、押すと逆再生で元の位置・大きさのまま最前面に戻る。
const CW_ANIM = 250;
function cwChipRect(id) {
  const bar = $('#bar'), br = bar ? bar.getBoundingClientRect() : { left: 0, right: innerWidth, top: innerHeight - 48 };
  const chip = bar && [...bar.querySelectorAll('.chip')].find((c) => c.dataset.id === id);
  // Like a taskbar: scroll the bar so the chip is in view (only the bar scrolls, never the page).
  if (chip && bar) {
    const cl = chip.offsetLeft, cr = cl + chip.offsetWidth;
    if (cl < bar.scrollLeft) bar.scrollLeft = cl - 16; else if (cr > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = cr - bar.clientWidth + 16;
  }
  const r = chip ? chip.getBoundingClientRect() : null;
  if (!r || !r.width) return { left: innerWidth / 2 - 30, top: br.top + 10, width: 60, height: 26 };
  // A chip scrolled out of the bar: aim at the bar's nearest end.
  return { left: Math.max(br.left, Math.min(r.left, br.right - r.width)), top: r.top, width: r.width, height: r.height };
}
function cwFly(w) {
  const el = w.el, c = cwChipRect(w.id);
  return `translate(${c.left - el.offsetLeft}px, ${c.top - el.offsetTop}px) scale(${c.width / el.offsetWidth}, ${c.height / el.offsetHeight})`;
}
function cwChips() {
  document.querySelectorAll('#bar .chip').forEach((c) => c.classList.toggle('cwmin', !!chatWins.get(c.dataset.id)?.min));
}
function cwMinimise(w) {
  if (!w || w.min || chatWins.get(w.id) !== w) return;
  w.min = true;
  const el = w.el;
  clearTimeout(w.animT);
  el.style.transformOrigin = '0 0';
  el.classList.remove('front');
  if (reduced) el.classList.add('cw-min');
  else {
    el.classList.add('cw-anim');
    el.style.transform = cwFly(w); el.style.opacity = '0.25';
    w.animT = setTimeout(() => { el.classList.remove('cw-anim'); if (w.min) el.classList.add('cw-min'); }, CW_ANIM + 20);
  }
  // Keys must not keep going into the hidden terminal.
  try { if (document.activeElement === w.frame) w.frame.blur(); } catch { /* ignore */ }
  const chip = [...document.querySelectorAll('#bar .chip')].find((c) => c.dataset.id === w.id);
  if (chip) chip.focus({ preventScroll: true }); else document.body.focus?.();
  const next = cwTop(); if (next) cwFront(next, false);
  cwChips(); cwBar();
}
function cwRestore(w) {
  if (!w || !w.min) return;
  w.min = false;
  const el = w.el;
  clearTimeout(w.animT);
  el.classList.remove('cw-min', 'cw-anim');
  if (reduced) { el.style.transform = ''; el.style.opacity = ''; }
  else {
    el.style.transformOrigin = '0 0';
    el.style.transform = cwFly(w); el.style.opacity = '0.25';
    void el.offsetWidth;                 // start from the chip, then animate back
    el.classList.add('cw-anim');
    el.style.transform = ''; el.style.opacity = '';
    w.animT = setTimeout(() => el.classList.remove('cw-anim'), CW_ANIM + 20);
  }
  cwFront(w, true);
  cwChips(); cwBar();
}

// ── Arrange windows (desktop): tile / cascade / close all ──
// EN: A small bar appears at the right end of the staff bar when 2+ chat windows are open, like the old Windows
//     "Tile" and "Cascade" commands. Tile = a grid that fills the space under the header; cascade = stacked with an offset.
// KO: 대화창이 2개 이상이면 직원 줄 오른쪽 끝에 작은 막대가 뜬다. 옛 윈도우의 바둑판식·계단식 정렬처럼, 바둑판식은 머리띠 아래를
//     격자로 채우고, 계단식은 조금씩 비켜 겹친다. 모두 닫기도 있다.
// JA: チャット窓が 2 つ以上あるとスタッフ列の右端に小さなバーが出る。昔の Windows の「並べて表示」「重ねて表示」のように、並べては
//     ヘッダーの下を格子で埋め、重ねては少しずつずらして重ねる。すべて閉じるもある。
function cwArrange(kind) {
  const list = cwVisible().sort((a, b) => a.at - b.at);   // minimised windows stay in the bar
  if (!list.length) return;
  list.forEach((w) => cwMax(w, false));
  const top = ($('.top')?.getBoundingClientRect().bottom || 0) + 4, bottom = cwFloor() - 4, left = 8, right = innerWidth - 8;
  const MW = 428, MH = 340 + CW_EAR;
  if (kind === 'tile') {
    // Try every column count and keep the grid whose windows come closest to a comfortable chat window shape (a little wider than tall) without
    // going under the smallest usable size; the last row's windows widen to fill it, so no empty holes are left.
    // (A tall screen with 2 windows thus stacks them top and bottom; a wide one puts them side by side.)
    const n = list.length, aw = right - left, ah = bottom - top, r0 = 1.2;
    const cost = (cw, ch) => Math.abs(Math.log(cw / ch / r0)) + 4 * (Math.max(0, MW - cw) / MW + Math.max(0, MH - ch) / MH);
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols), last = n - (rows - 1) * cols, ch = ah / rows;
      const sc = ((rows - 1) * cols * cost(aw / cols, ch) + last * cost(aw / last, ch)) / n + .4 * (rows * cols - n) / n;   // + a short last row
      if (!best || sc < best.sc - 1e-9) best = { sc, cols, rows };
    }
    if (n === 4 && aw / 2 >= MW && ah / 2 >= MH) best = { cols: 2, rows: 2 };   // four windows are always 2 x 2 where they fit
    const { cols, rows } = best, ch = Math.max(MH, Math.floor(ah / rows));
    list.forEach((w, i) => {
      const r = Math.floor(i / cols), k = r === rows - 1 ? n - r * cols : cols, c = i - r * cols;
      const cw = Math.max(MW, Math.floor(aw / k));
      const e = w.ear || 0;   // a window whose ears stick out above its box (the meeting room) sits lower by that strip
      Object.assign(w.el.style, { left: Math.min(left + c * Math.floor(aw / k), right - cw) + 'px', top: Math.min(top + r * Math.floor(ah / rows), bottom - ch) + e + 'px', width: cw - 4 + 'px', height: ch - 4 - e + 'px' });
    });
  } else {
    const { w: sw, h: sh } = cwSize();
    const w = Math.min(sw, right - left - CW_STEP * (list.length - 1)), h = Math.min(sh, bottom - top - CW_STEP * (list.length - 1));
    list.forEach((win, i) => {
      const e = win.ear || 0;
      Object.assign(win.el.style, { left: left + i * CW_STEP + 'px', top: top + i * CW_STEP + e + 'px', width: Math.max(MW, w) + 'px', height: Math.max(MH, h) - e + 'px' });
      cwFront(win, false);
    });
  }
}
function cwBar() {
  let bar = document.getElementById('cw-bar');
  const show = !CHAT_ONLY && cwVisible().length >= 2;
  if (!bar && !show) return;
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'cw-bar';
    bar.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'close') [...chatWins.keys()].forEach(closeChatWin); else cwArrange(b.dataset.a); setTimeout(cwBar, 350); });
    document.body.append(bar);
  }
  bar.innerHTML = `<button type="button" data-a="tile" title="${esc(t('cw_tile'))}">▦ ${esc(t('cw_tile'))}</button><button type="button" data-a="cascade" title="${esc(t('cw_cascade'))}">❐ ${esc(t('cw_cascade'))}</button><button type="button" data-a="close" title="${esc(t('cw_closeAll'))}">✕</button>`;
  bar.hidden = !show;
  // It sits at the right end of the staff bar, which ends where it begins (style.css).
  document.documentElement.style.setProperty('--cwbar-w', (show ? bar.offsetWidth : 0) + 'px');
}
