/* arrange.js — rearrange the office by hand: drag and drop, context menus, small in-page dialogs.
 *
 * EN: Everything here ends in one request, POST api/office/edit {op, …} (server.py → office_edit.py), then an
 *     immediate poll() so the office redraws from the server's answer (no optimistic copy to get out of sync).
 *       Drag (mouse): a cat or bot onto another room · a room's name plate onto another floor (a line shows where) ·
 *                     a floor sign up or down. Starts only after the pointer moves 6 px, so a click still opens the
 *                     chat; Esc cancels; the page scrolls when you hold near the top or bottom edge.
 *       Menus: right-click, long-press (~500 ms) on touch, or Shift+F10 / the ContextMenu key on the focused item.
 *              Submenus ("Outfit ▸") open in place with a Back row, so they fit on phones and work with arrows.
 *       Phones don't drag; their menus have "Move to room / floor" instead.
 *     Dialogs (rename, confirm) are drawn in the page; window.prompt would block automation and look out of place.
 * KO: 여기의 모든 동작은 요청 하나로 끝난다: POST api/office/edit {op, …}(server.py → office_edit.py), 그리고 바로 poll() 해서
 *     서버의 답으로 사무실을 다시 그린다(화면에 미리 바꾼 사본을 두지 않아 어긋날 일이 없다).
 *       끌기(마우스): 고양이·봇을 다른 방으로 · 방 이름표를 다른 층으로(놓일 자리에 선이 보임) · 층 간판을 위아래로.
 *                     6px 넘게 움직여야 시작하므로 그냥 누르면 대화가 열린다. Esc 는 취소, 위·아래 끝에 대고 있으면 화면이 흐른다.
 *       메뉴: 오른쪽 클릭, 터치는 길게 누르기(약 500ms), 키보드는 초점 둔 항목에서 Shift+F10·메뉴 키.
 *             하위 메뉴("옷 ▸")는 같은 자리에서 '뒤로' 줄과 함께 열려 폰에도 맞고 화살표 키로도 된다.
 *       폰은 끌지 않고 메뉴의 "다른 방으로·다른 층으로" 를 쓴다.
 *     이름 바꾸기·확인 창은 페이지 안에 그린다(window.prompt 는 자동화를 막고 모양도 어울리지 않는다).
 * JA: ここの操作はすべて 1 つの要求で終わる: POST api/office/edit {op, …}（server.py → office_edit.py）、そしてすぐ poll() して
 *     サーバーの答えでオフィスを描き直す（画面に先回りの写しを置かないのでずれない）。
 *       ドラッグ（マウス）: 猫・ボットを別の部屋へ · 部屋の名札を別のフロアへ（置く位置に線が出る）· フロアの看板を上下へ。
 *                     6px 以上動いてから始まるのでクリックは会話を開く。Esc で取り消し、上下の端に置くと画面が流れる。
 *       メニュー: 右クリック、タッチは長押し（約 500ms）、キーボードはフォーカスした項目で Shift+F10・メニューキー。
 *                 サブメニュー（「服 ▸」）はその場で「戻る」行と一緒に開くので、スマホにも収まり矢印キーでも使える。
 *       スマホはドラッグせず、メニューの「部屋を移る・フロアを移る」を使う。
 *     名前変更・確認の窓はページ内に描く（window.prompt は自動操作を止め、見た目も合わない）。
 */
'use strict';

const ROOM_THEMES = ['control', 'news', 'lab', 'server', 'dev', 'game', 'mail', 'meeting', 'lounge'];
window.mwDragging = false;

// ── Requests and small helpers / 요청과 작은 도우미 / 要求と小さなヘルパー ──
async function officeEdit(op, args) {
  let r, j = {};
  try { r = await api('api/office/edit', { op, ...args }); j = await r.json().catch(() => ({})); } catch { toast(t('ed_fail', { e: t('ed_net') })); return false; }
  if (!r.ok) { toast(t('ed_fail', { e: j.error || r.status })); return false; }
  await poll();
  return true;
}
let toastT = 0;
function toast(msg) {
  let el = document.getElementById('mw-toast');
  if (!el) { el = document.createElement('div'); el.id = 'mw-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.append(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200);
}
async function copyToast(v) { toast(t(await copyText(v) ? 'ed_copied' : 'ed_copyFail')); }
const shq = (s) => (/^[\w.:@%+=,/-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
const agentOf = (id) => data?.agents.find((a) => a.id === id);
const botOf = (id) => data?.bots.find((b) => b.id === id);
const roomOf = (id) => data?.rooms.find((r) => r.id === id);
const floorOfRoom = (rid) => floors.find((f) => f.rooms.includes(rid));
const floorLabel = (f) => `${floorNo(f)} · ${floorName(f)}`;
const homeOf = (a) => (a.state === 'sleep' ? a.homeRoom || a.room : a.room);
const touchUI = () => matchMedia('(pointer: coarse)').matches;

// ── In-page dialog: text prompt or confirm / 페이지 안 대화 상자 / ページ内ダイアログ ──
// mwDialog({title, input?, value?, hint?, ok?, danger?}) → the text (input), true (confirm) or null (cancelled).
let dlgOpen = null;
function mwDialog(o) {
  if (dlgOpen) dlgOpen(null);
  const back = document.createElement('div');
  back.className = 'mw-dlg-back';
  const id = 'mw-dlg-t' + Date.now();
  back.innerHTML = `<form class="mw-dlg${o.danger ? ' danger' : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}">
    <p class="mw-dlg-t" id="${id}">${esc(o.title)}</p>
    ${o.input ? `<input type="text" maxlength="80" autocomplete="off" spellcheck="false" value="${esc(o.value || '')}">` : ''}
    ${o.hint ? `<p class="mw-dlg-h">${esc(o.hint)}</p>` : ''}
    <div class="mw-dlg-b"><button type="button" class="mw-no">${esc(t('dlg_cancel'))}</button><button type="submit" class="mw-yes">${esc(o.ok || t('dlg_ok'))}</button></div></form>`;
  document.body.append(back);
  const form = back.querySelector('form'), inp = back.querySelector('input'), prev = document.activeElement;
  return new Promise((done) => {
    const close = (v) => {
      if (dlgOpen !== close) return;
      dlgOpen = null; back.remove(); removeEventListener('keydown', key, true);
      try { prev?.focus({ preventScroll: true }); } catch { /* gone */ }
      done(v);
    };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(null); return; }
      if (e.key === 'Tab') {      // keep focus inside the dialog
        const f = [...form.querySelectorAll('input, button')], i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
      e.stopPropagation();
    };
    dlgOpen = close;
    addEventListener('keydown', key, true);
    form.addEventListener('submit', (e) => { e.preventDefault(); close(o.input ? inp.value : true); });
    back.querySelector('.mw-no').addEventListener('click', () => close(null));
    back.addEventListener('pointerdown', (e) => { if (e.target === back) close(null); });
    if (inp) { inp.focus(); inp.select(); } else back.querySelector(o.danger ? '.mw-no' : '.mw-yes').focus();
  });
}
const askText = (title, value, hint) => mwDialog({ title, input: true, value, hint });
const askSure = (title, ok, hint) => mwDialog({ title, ok, hint, danger: true });

// ── Context menu / 오른쪽 메뉴 / 右クリックメニュー ──
// EN: Items: {label, act} · {label, sub: () => items} · {sep: true} · {head: label} · flags check, danger, disabled.
// KO: 항목: {label, act} · {label, sub: () => 항목들} · {sep: true} · {head: 제목} · 표시 check·danger·disabled.
// JA: 項目: {label, act} · {label, sub: () => 項目} · {sep: true} · {head: 見出し} · 印 check・danger・disabled.
let menu = null;   // {el, stack: [{title, items}], x, y, back}
let menuAt = 0;
function openMenu(title, items, x, y, opts = {}) {
  closeMenu();
  const el = document.createElement('div');
  el.className = 'ctxmenu';
  el.id = 'ctxmenu';
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', t('cm_menu', { name: title }));
  document.body.append(el);
  menu = { el, stack: [{ title, items }], x, y, back: opts.back || document.activeElement };
  menuAt = Date.now();
  drawMenu();
  if (opts.focus !== false) menuFocus(0);
}
function drawMenu() {
  const m = menu, lvl = m.stack[m.stack.length - 1], el = m.el;
  const row = (it, i) => {
    if (it.sep) return '<div class="cm-sep" role="separator"></div>';
    if (it.head) return `<div class="cm-head">${esc(it.head)}</div>`;
    const cls = ['cm-i', it.danger ? 'danger' : '', it.check ? 'on' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" role="menuitem" data-i="${i}"${it.disabled ? ' disabled aria-disabled="true"' : ''}${it.sub ? ' aria-haspopup="true"' : ''}>` +
      `<span class="cm-c" aria-hidden="true">${it.check ? '✓' : ''}</span><span class="cm-l">${esc(it.label)}</span>${it.sub ? '<span class="cm-s" aria-hidden="true">▸</span>' : ''}</button>`;
  };
  el.innerHTML = (m.stack.length > 1 ? `<button type="button" class="cm-i cm-back" role="menuitem" data-back="1"><span class="cm-c" aria-hidden="true">◀</span><span class="cm-l">${esc(lvl.title)}</span></button><div class="cm-sep" role="separator"></div>` : '') +
    lvl.items.map(row).join('');
  // Keep it on screen: flip left / up when it would overflow, cap the height (long room lists scroll inside).
  el.style.maxHeight = (innerHeight - 16) + 'px';
  el.style.left = '0px'; el.style.top = '0px';
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = m.x, y = m.y;
  if (x + w > innerWidth - 8) x = Math.max(8, Math.min(m.x - w, innerWidth - w - 8));
  if (y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
  el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
}
const menuButtons = () => (menu ? [...menu.el.querySelectorAll('button.cm-i:not([disabled])')] : []);
function menuFocus(i) { const b = menuButtons(); if (b.length) b[(i + b.length) % b.length].focus({ preventScroll: false }); }
function closeMenu(restore) {
  if (!menu) return;
  const m = menu; menu = null;
  m.el.remove();
  if (restore) { try { m.back?.focus({ preventScroll: true }); } catch { /* gone */ } }
}
function menuPick(btn) {
  if (!menu || !btn) return;
  if (btn.dataset.back) { menu.stack.pop(); drawMenu(); menuFocus(0); return; }
  const it = menu.stack[menu.stack.length - 1].items[+btn.dataset.i];
  if (!it || it.disabled) return;
  if (it.sub) { menu.stack.push({ title: it.label, items: it.sub() }); drawMenu(); menuFocus(1); return; }
  closeMenu(true);
  it.act && it.act();
}
document.addEventListener('click', (e) => { if (menu && menu.el.contains(e.target)) menuPick(e.target.closest('button')); });
// A press outside closes the menu and does nothing else (the tap that dismisses it must not open a chat underneath).
let dismissAt = 0;
document.addEventListener('pointerdown', (e) => { if (menu && !menu.el.contains(e.target)) { closeMenu(); if (e.button === 0) dismissAt = Date.now(); } }, true);
document.addEventListener('click', (e) => { if (Date.now() - dismissAt < 800) { dismissAt = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('scroll', () => { if (menu && Date.now() - menuAt > 150) closeMenu(); }, { passive: true });
addEventListener('resize', () => closeMenu());
addEventListener('blur', () => closeMenu());
addEventListener('keydown', (e) => {
  if (!menu || dlgOpen) return;
  const b = menuButtons(), i = b.indexOf(document.activeElement);
  const k = e.key;
  if (k === 'Escape') { if (menu.stack.length > 1) menuPick(menu.el.querySelector('[data-back]')); else closeMenu(true); }
  else if (k === 'ArrowDown') menuFocus(i + 1);
  else if (k === 'ArrowUp') menuFocus(i < 0 ? -1 : i - 1);
  else if (k === 'Home') menuFocus(0);
  else if (k === 'End') menuFocus(-1);
  else if (k === 'ArrowRight') { const it = i >= 0 && b[i].dataset.i && menu.stack[menu.stack.length - 1].items[+b[i].dataset.i]; if (it && it.sub) menuPick(b[i]); }
  else if (k === 'ArrowLeft' || k === 'Backspace') { if (menu.stack.length > 1) menuPick(menu.el.querySelector('[data-back]')); }
  else if (k === 'Tab') closeMenu(true);
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);

// ── What was clicked / 누른 대상 / 押した対象 ──
function ctxTarget(el) {
  const office = $('#office');
  const fv = !CHAT_ONLY && el && el.closest ? el.closest('#fav-bar .favface[data-id]') : null;   // a pinned face in the header: the agent's own menu
  if (fv) return { kind: 'agent', id: fv.dataset.id, el: fv };
  if (CHAT_ONLY || !el || !office || !office.contains(el) || (window.NyanCity && NyanCity.isCity())) return null;
  const cell = el.closest('.cell[data-id]');
  if (cell) return { kind: 'agent', id: cell.dataset.id, el: cell };
  if (el.closest('.room[data-theme="lobby"], .storey[data-fixed]')) { const n = office.querySelector('.cell[data-npc]'); return { kind: 'npc', el: n || el }; }
  const bot = el.closest('.cab-cell[data-bot]');
  if (bot) return { kind: 'bot', id: bot.dataset.bot, el: bot };
  const sign = el.closest('.fsign');
  if (sign) return { kind: 'floor', id: sign.closest('.storey').dataset.floor, el: sign };
  const room = el.closest('.room');
  if (room) return { kind: 'room', id: room.dataset.room, el: room.querySelector('.plate') || room };
  const st = el.closest('.storey');
  if (st) return { kind: 'floor', id: st.dataset.floor, el: st.querySelector('.fsign') };
  return { kind: 'office', el: office };
}

// ── Menu contents / 메뉴 내용 / メニューの中身 ──
function roomChoices(cur, go) {
  const out = [];
  floors.forEach((f) => {
    if (f.fixed) return;   // the lobby: nobody sits there
    out.push({ head: floorLabel(f) });
    f.rooms.forEach((id) => { const r = roomOf(id); if (r) out.push({ label: roomName(r), check: id === cur, disabled: id === cur, act: () => go(id) }); });
  });
  return out;
}
async function openTerm(a) {
  if (deskChat()) { openChatWin(a, 'term'); return; }
  await openChat(a);
  if (chat && chat.id === a.id) chatMode('term');
}
function agentItems(a) {
  const live = a.state !== 'sleep', lk = lookOf(a), cfgLook = a.look || {};
  const set = (args) => officeEdit('agent_set', { session: a.id, ...args });
  // "Default" says what the default is right now (e.g. "Default (from the name): Shark"), so the list is not a guess.
  const choose = (key, keys, label, now) => [{ label: t('cm_default') + (now && !cfgLook[key] && keys.includes(now) ? ': ' + label(now) : ''), check: !cfgLook[key], act: () => set({ [key]: '' }) },
    ...keys.map((k) => ({ label: label(k), check: cfgLook[key] === k, act: () => set({ [key]: k }) }))];
  const items = [];
  if (live) items.push({ label: t('cm_chat'), act: () => pick(a.id) }, { label: t('cm_term'), act: () => openTerm(a) });
  if (!live && a.canWake) items.push({ label: t('cm_wake'), act: () => wakeAgent(a) });
  if (live && a.canSleep) items.push({ label: t('cm_sleep'), act: () => sleepAgent(a) });
  if (chatWins.has(a.id)) items.push({ label: t('cm_closeWin'), act: () => closeChatWin(a.id) });   // desktop chat window (also a minimised one)
  items.push({ label: t('cm_info'), act: () => openAgent(a.id) }, { label: t(a.fav ? 'cm_unpin' : 'cm_pin'), act: () => toggleFav(a.id) }, { sep: true },
    { label: t('cm_rename'), act: async () => { const v = await askText(t('dlg_rename', { name: a.name }), a.name === a.id ? '' : a.name, t('dlg_renameHint')); if (v !== null && v.trim() !== (a.name === a.id ? '' : a.name)) set({ name: v.trim() === a.id ? '' : v.trim() }); } },
    { label: t('cm_role'), act: async () => { const v = await askText(t('dlg_role', { name: a.name }), roleOf(a)); if (v !== null && v.trim() !== roleOf(a)) set({ role: v.trim() }); } },
    { label: t('cm_outfit'), sub: () => [{ label: t('cm_none'), check: !cfgLook.outfit, act: () => set({ outfit: '' }) },
      ...S.OUTFITS.map((o) => ({ label: t('wear_' + o), check: cfgLook.outfit === o, act: () => set({ outfit: o }) }))] });
  // Accessories: one per slot (eyes, head, neck); picking another in the same slot replaces it, picking it again takes it off.
  const accNow = Array.isArray(cfgLook.acc) ? cfgLook.acc.filter((k) => S.ACC[k]) : [];
  const accSet = (k) => set({ acc: accNow.includes(k) ? accNow.filter((x) => x !== k) : accNow.filter((x) => S.ACC[x] !== S.ACC[k]).concat(k) });
  if ((data?.gadgets || []).length && a.state !== 'sleep') items.push({ label: t('cm_gadget'), sub: () => data.gadgets.map((g) => ({ label: gadgetName(g), act: () => openWithGadget(a.id, g.id) })) });
  items.push({ label: t('cm_acc'), sub: () => [{ label: t('cm_none'), check: !accNow.length, act: () => set({ acc: [] }) },
    ...['eyes', 'head', 'neck'].flatMap((sl) => [{ sep: true }, ...S.ACC_KEYS.filter((k) => S.ACC[k] === sl).map((k) => ({ label: t('acc_' + k), check: accNow.includes(k), act: () => accSet(k) }))])] });
  if (lk.animal === 'cat') items.push({ label: t('cm_fur'), sub: () => choose('fur', S.FUR_KEYS, (k) => t('fur_' + k), lk.furKey) });
  else if (lk.animal === 'dog') items.push({ label: t('cm_breed'), sub: () => choose('fur', S.DOG_KEYS, (k) => t('dog_' + k), lk.furKey) });
  if (S.animalsFor(species).length) items.push({ label: t('cm_animal'), sub: () => choose('animal', S.animalsFor(species), (k) => t('an_' + k), lk.animal) });
  items.push({ label: t('cm_moveRoom'), sub: () => roomChoices(homeOf(a), (rid) => moveAgent(a, rid)) }, { sep: true },
    { label: t('cm_copyName'), act: () => copyToast(a.id) },
    { label: t('cm_copyAttach'), act: () => copyToast('tmux attach -t ' + shq(a.id)) },
    { label: t('cm_hide'), danger: true, act: async () => { if (await askSure(t('cf_hide', { name: a.name }), t('dlg_hide'))) set({ hidden: true }); } });
  // The office manager is a starter agent: it can be removed for good (a running tmux session is left open, as a guest).
  if (a.manager) items.push({ label: t('cm_mgrRemove'), danger: true, act: async () => { if (await askSure(t('cf_mgrRemove', { name: a.name }), t('dlg_mgrRemove'))) officeEdit('manager_remove', {}); } });
  if (!a.guest || live) items.push({ label: t('cm_purge'), danger: true, act: () => purgeAgent(a) });
  if (live) items.push({ label: t('cm_esc'), danger: true, act: async () => {
    if (!(await askSure(t('cf_esc', { name: a.name }), t('dlg_send')))) return;
    try { await api('api/input', { tmux: a.id, data: '\x1b' }); } catch { /* shown by the next poll */ }
    setTimeout(poll, 400);
  } });
  return items;
}
// Wake a sleeping agent: the server runs the command written for it in office.json (agents.<id>.wake); the page sends only the name.
async function wakeAgent(a) {
  try {
    const r = await api('api/wake', { id: a.id }), j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) toast(t('wk_ok', { name: a.name }));
    else if (j.code === 'nowake') toast(t('wk_none', { name: a.name }));
    else if (!j.demo) toast(t('wk_fail', { name: a.name, e: j.error || r.status }));
  } catch (e) { toast(t('wk_fail', { name: a.name, e: e.message || e })); }
  setTimeout(poll, 1500); setTimeout(poll, 5000);
}
// Delete an agent completely: asks the server what would go (session, settings, conversation record), shows that, then does it.
async function purgeAgent(a) {
  let plan;
  try { const r = await api('api/purge', { id: a.id, dry: true }); plan = await r.json().catch(() => ({})); if (!r.ok) { toast(t('pg_fail', { name: a.name, e: plan.error || r.status })); return; } } catch { toast(t('pg_fail', { name: a.name, e: t('ed_net') })); return; }
  if (plan.demo) return;
  const files = plan.files || [];
  const hint = [plan.session ? t('pg_session') : '', t('pg_config'),
    files.length ? t(plan.folder ? 'pg_folder' : 'pg_files') + '\n' + files.join('\n') : t('pg_nofiles'), t('pg_keep')].filter(Boolean).join('\n');
  if (!(await askSure(t('cf_purge', { name: a.name }), t('dlg_purge'), hint))) return;
  try {
    const r = await api('api/purge', { id: a.id, dry: false }), j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) toast(t((j.failed || []).length ? 'pg_part' : 'pg_ok', { name: a.name }));
    else toast(t('pg_fail', { name: a.name, e: j.error || r.status }));
  } catch (e) { toast(t('pg_fail', { name: a.name, e: e.message || e })); }
  poll();
}
// Put a running agent to sleep (asks first): the server runs its sleep command, or closes its tmux session.
async function sleepAgent(a) {
  if (!(await askSure(t('cf_sleep', { name: a.name }), t('cm_sleep')))) return;
  toast(t('sl_ing', { name: a.name }));
  try {
    const r = await api('api/sleep', { id: a.id }), j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) toast(t('sl_ok', { name: a.name }));
    else if (!j.demo) toast(t('sl_fail', { name: a.name, e: j.error || r.status }));
  } catch (e) { toast(t('sl_fail', { name: a.name, e: e.message || e })); }
  poll();
}
const isLounge = (rid) => roomOf(rid)?.theme === 'lounge';
// Moving a sleeping agent to a room also wakes it when it has a wake command; without one it just changes the seat.
function moveAgent(a, rid) {
  if (a.state !== 'sleep' && a.canSleep && isLounge(rid)) return sleepAgent(a);   // lounge = go to sleep; its room stays
  if (rid === homeOf(a)) { if (a.state === 'sleep' && a.canWake) wakeAgent(a); return; }   // already its room: just wake
  officeEdit('agent_set', { session: a.id, room: rid }).then((ok) => {
    if (!ok || a.state !== 'sleep') return;
    if (a.canWake) wakeAgent(a); else toast(t('mv_home', { name: a.name }));
  });
}
function moveBot(b, rid) { if (rid !== b.room) officeEdit('bot_set', { id: b.id, room: rid }); }
function botItems(b) {
  const items = [{ label: t('cm_info'), act: () => openBot(b.id) },
    { label: t('cm_moveRoom'), sub: () => roomChoices(b.room, (rid) => moveBot(b, rid)) },
    { label: t('cm_rename'), act: async () => { const v = await askText(t('dlg_rename', { name: botName(b) }), botName(b)); if (v && v.trim() && v.trim() !== botName(b)) officeEdit('bot_set', { id: b.id, name: v.trim() }); } }];
  if (b.statusFile) items.push({ label: t('cm_statusPath'), act: () => copyToast(b.statusFile) });
  items.push({ sep: true }, { label: t('cm_botRemove'), danger: true, act: async () => { if (await askSure(t('cf_botRemove', { name: botName(b) }), t('dlg_remove'))) officeEdit('bot_remove', { id: b.id }); } });
  return items;
}
function addFloorAt(index, basement) {
  return async () => {
    const v = await askText(t('dlg_floorName'), t(basement ? 'newBasement' : 'newFloor'));
    if (v !== null) officeEdit('floor_set', { name: v.trim(), index, room_name: t('newRoom'), ...(basement ? { basement: true } : {}) });
  };
}
function addRoom(floor, index) {
  return async () => {
    const v = await askText(t('dlg_roomName'), t('newRoom'));
    if (v === null) return;
    officeEdit('room_set', { id: 'room-' + Date.now().toString(36), name: v.trim() || t('newRoom'), theme: 'dev', ...(floor ? { floor, index } : {}) });
  };
}
async function renameRoom(r) {
  const v = await askText(t('dlg_rename', { name: roomName(r) }), roomName(r));
  if (v && v.trim() && v.trim() !== roomName(r)) officeEdit('room_set', { id: r.id, name: v.trim() });
}
// A click (or Enter) on a room's name plate edits the name; a drag still moves the room, and the lobby stays as it is.
if (!CHAT_ONLY) {
  const plateOf = (e) => { const p = e.target.closest?.('#office .room:not([data-theme="lobby"]) .plate'); return p && roomOf(p.closest('.room').dataset.room); };
  document.addEventListener('click', (e) => { const r = !menu && !dlgOpen && plateOf(e); if (r) renameRoom(r); });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || menu || dlgOpen || !e.target.matches?.('.plate')) return; const r = plateOf(e); if (r) { e.preventDefault(); renameRoom(r); } });
}
// "Move to floor": the room gets a floor of its own at the chosen place: above the top floor, between two floors, or
// below the bottom one (basements likewise). Putting two rooms side by side on one floor is done by dragging.
function floorSlots(r, f) {
  const mine = floors.filter((x) => !x.fixed), alone = f && f.rooms.length === 1, at = mine.indexOf(f);
  const go = (index, basement) => () => officeEdit('floor_set', { index, rooms: [r.id], ...(basement ? { basement: true } : {}) });
  const slots = (list, base, basement) => list.length ? Array.from({ length: list.length + 1 }, (_, i) => ({
    label: i === 0 ? t('mf_above', { f: floorNo(list[0]) }) : i === list.length ? t('mf_below', { f: floorNo(list[i - 1]) }) : t('mf_between', { a: floorNo(list[i - 1]), b: floorNo(list[i]) }),
    disabled: alone && (base + i === at || base + i === at + 1),      // it is already there
    act: go(base + i, basement) })) : [];
  const up = mine.filter((x) => !x.basement), down = mine.filter((x) => x.basement);
  const items = slots(up, 0, false);
  if (down.length) items.push({ sep: true }, ...slots(down, up.length, true));
  return items;
}
function roomItems(r) {
  const f = floorOfRoom(r.id), lounges = (data?.rooms || []).filter((x) => x.theme === 'lounge').length;
  const items = [
    { label: t('cm_rename'), act: () => renameRoom(r) },
    { label: t('cm_theme'), sub: () => ROOM_THEMES.map((th) => ({ label: t('th_' + th), check: r.theme === th, act: () => officeEdit('room_set', { id: r.id, theme: th }) })) },
    { label: t('cm_moveFloor'), sub: () => floorSlots(r, f) },
    { label: t('cm_addRoomHere'), act: addRoom(f?.id, f ? f.rooms.indexOf(r.id) + 1 : undefined) },
  ];
  if (!(r.theme === 'lounge' && lounges <= 1)) items.push({ sep: true }, { label: t('cm_delRoom'), danger: true, act: async () => { if (await askSure(t('cf_delRoom', { name: roomName(r) }), t('dlg_delete'))) officeEdit('room_remove', { id: r.id }); } });
  return items;
}
function floorItems(f) {
  // Indexes are among the floors in office.json (the lobby is not one); a floor moves only within its own kind.
  const mine = floors.filter((x) => !x.fixed), i = mine.indexOf(f), b = !!f.basement;
  const same = (x) => x && !!x.basement === b;
  return [
    { label: t('cm_renameFloor'), act: async () => { const cur = tx(f.name); const v = await askText(t('dlg_rename', { name: floorLabel(f) }), cur, t('dlg_floorHint')); if (v !== null && v.trim() !== cur) officeEdit('floor_set', { id: f.id, name: v.trim() }); } },
    { label: t('cm_up'), disabled: !same(mine[i - 1]), act: () => officeEdit('floor_move', { id: f.id, to_index: i - 1 }) },
    { label: t('cm_down'), disabled: !same(mine[i + 1]), act: () => officeEdit('floor_move', { id: f.id, to_index: i + 1 }) },
    { label: t('cm_addAbove'), act: addFloorAt(i, b) },
    { label: t('cm_addBelow'), act: addFloorAt(i + 1, b) },
    { label: t(b ? 'cm_toGround' : 'cm_toBasement'), act: () => officeEdit('floor_move', { id: f.id, to_index: mine.filter((x) => x !== f && !x.basement).length, basement: !b }) },
    { sep: true },
    { label: t('cm_delFloor'), danger: true, act: async () => { if (await askSure(t('cf_delFloor', { name: floorLabel(f) }), t('dlg_delete'))) officeEdit('floor_remove', { id: f.id }); } },
  ];
}
// The lobby and its concierge are fixed: this menu only links / unlinks a resident agent and opens the usual places.
function conciergeItems() {
  const cur = data?.concierge?.agent || '', a = conciergeAgent();
  const items = [];
  if (a) items.push({ label: t('npc_talk', { name: a.name }), act: () => pick(a.id) });
  items.push({ label: t('settings'), act: openSettings }, { label: t('floors'), act: () => setTimeout(openFpop) }, { label: t('mt_title'), act: () => setTimeout(openMeet) }, { sep: true },
    { label: t('cm_addBasement'), act: addFloorAt(floors.filter((x) => !x.fixed).length, true) },
    { label: t('npc_link'), sub: () => [{ label: t('cm_none'), check: !cur, act: () => officeEdit('concierge_set', { agent: '' }) },
      ...(data?.agents || []).map((x) => ({ label: x.name, check: x.id === cur, act: () => officeEdit('concierge_set', { agent: x.id }) }))] });
  return items;
}
function officeItems() {
  const items = [{ label: t('cm_addFloor'), act: addFloorAt(0) }, { label: t('cm_addBasement'), act: addFloorAt(floors.filter((x) => !x.fixed).length, true) }, { label: t('cm_addRoom'), act: addRoom() }];
  if (deskChat() && cwVisible().length >= 2) items.push({ label: t('cm_arrange'), sub: () => [{ label: t('cw_tile'), act: () => cwArrange('tile') }, { label: t('cw_cascade'), act: () => cwArrange('cascade') }] });
  items.push({ sep: true }, { label: t('settings'), act: openSettings });
  return items;
}
function openFor(tg, x, y, opts) {
  if (!data) return false;
  if (tg.kind === 'npc') openMenu(conciergeName(), conciergeItems(), x, y, opts);
  else if (tg.kind === 'agent') { const a = agentOf(tg.id); if (!a) return false; openMenu(a.name, agentItems(a), x, y, opts); }
  else if (tg.kind === 'bot') { const b = botOf(tg.id); if (!b) return false; openMenu(botName(b), botItems(b), x, y, opts); }
  else if (tg.kind === 'room') { const r = roomOf(tg.id); if (!r) return false; openMenu(roomName(r), roomItems(r), x, y, opts); }
  else if (tg.kind === 'floor') { const f = floors.find((z) => z.id === tg.id); if (!f) return false; openMenu(floorLabel(f), floorItems(f), x, y, opts); }
  else openMenu(t('office'), officeItems(), x, y, opts);
  return true;
}
const rectPoint = (el) => { const r = el.getBoundingClientRect(); return [r.left + Math.min(24, r.width / 2), r.top + Math.min(r.height / 2, 24)]; };

if (!CHAT_ONLY) {
  let lp = null, swallow = 0;
  const lpStop = () => { if (lp) { clearTimeout(lp.timer); lp = null; } };
  // Right-click (and the ContextMenu key, which fires this with no mouse position).
  document.addEventListener('contextmenu', (e) => {
    const tg = ctxTarget(e.target);
    if (!tg) return;
    e.preventDefault();
    if (lp) { lpStop(); swallow = Infinity; }           // Android: its own long-press menu event came first
    if (Date.now() - menuAt < 600 && menu) return;      // a long-press already opened it (Android fires both)
    const kb = !e.clientX && !e.clientY;
    const [x, y] = kb ? rectPoint(tg.el) : [e.clientX, e.clientY];
    openFor(tg, x, y, { focus: kb || !touchUI() });
  });
  // Keyboard: Shift+F10 / ContextMenu on the focused cat, bot, room plate or floor sign.
  addEventListener('keydown', (e) => {
    if (menu || dlgOpen || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
    const tg = ctxTarget(document.activeElement);
    if (!tg) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [x, y] = rectPoint(tg.el);
    openFor(tg, x, y, { focus: true });
  }, true);

  // ── Long-press on touch (~500 ms) / 터치 길게 누르기 / タッチ長押し ──
  $('#office').addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { dragDown(e); return; }
    if (!e.isPrimary) { lpStop(); return; }
    const tg = ctxTarget(e.target);
    if (!tg) return;
    const x = e.clientX, y = e.clientY;
    lpStop();
    lp = { x, y, timer: setTimeout(() => { lp = null; swallow = Infinity; try { navigator.vibrate?.(12); } catch { /* not allowed */ } openFor(tg, x, y, { focus: false }); }, 500) };
  });
  addEventListener('pointermove', (e) => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) lpStop(); }, { passive: true });
  const lpUp = () => { lpStop(); if (swallow === Infinity) swallow = Date.now() + 350; };
  addEventListener('pointerup', lpUp);
  addEventListener('pointercancel', lpUp);
  addEventListener('pointerdown', () => { if (swallow === Infinity) swallow = 0; }, true);
  // The finger lifting after a long-press (or the mouse after a drag) must not also click: no chat pops open.
  document.addEventListener('click', (e) => {
    if (Date.now() < swallow) { e.preventDefault(); e.stopImmediatePropagation(); swallow = 0; }
  }, true);
  const swallowClick = () => { swallow = Date.now() + 400; };

  // ── Drag and drop (mouse) / 끌어 놓기(마우스) / ドラッグ＆ドロップ（マウス） ──
  // EN: pointerdown arms a drag; it starts after 6 px. Targets are found with elementFromPoint under a ghost that ignores
  //     the pointer. Cats/bots → a room (highlighted); rooms → a slot on a storey (vertical line); floors → a slot between
  //     storeys (horizontal line). The drop sends one edit; nothing moves on screen until the server answers.
  // KO: pointerdown 으로 준비하고 6px 움직이면 시작한다. 대상은 포인터를 무시하는 유령 그림 밑에서 elementFromPoint 로 찾는다.
  //     고양이·봇 → 방(강조), 방 → 층 안의 자리(세로선), 층 → 층 사이 자리(가로선). 놓으면 편집 하나를 보내고, 서버가 답할 때까지
  //     화면의 것은 움직이지 않는다.
  // JA: pointerdown で準備し、6px 動くと始まる。対象はポインターを無視するゴーストの下で elementFromPoint で探す。
  //     猫・ボット → 部屋（強調）、部屋 → フロア内の位置（縦線）、フロア → フロア間の位置（横線）。離すと編集を 1 つ送り、
  //     サーバーが答えるまで画面のものは動かない。
  let drag = null;
  function dragDown(e) {
    if (e.button !== 0 || menu || dlgOpen || drag) return;
    const el = e.target;
    let d = null;
    const cell = el.closest('.cell[data-id]'), bot = el.closest('.cab-cell[data-bot]'), gad = el.closest('.gadget-cell[data-gadget]'), sign = el.closest('.fsign'), plate = el.closest('.room .plate');
    if (el.closest('.room[data-theme="lobby"], .storey[data-fixed]')) return;   // the lobby is fixed
    if (cell) d = { kind: 'agent', id: cell.dataset.id, src: cell };
    else if (bot) d = { kind: 'bot', id: bot.dataset.bot, src: bot };
    else if (gad) d = { kind: 'gadget', id: gad.dataset.gadget, src: gad };   // onto a desk: that agent's chat opens with it
    else if (sign) d = { kind: 'floor', id: sign.closest('.storey').dataset.floor, src: sign };
    else if (plate) d = { kind: 'room', id: plate.closest('.room').dataset.room, src: plate };
    if (!d) return;
    drag = { ...d, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, started: false, to: null };
    addEventListener('pointermove', dragMove);
    addEventListener('pointerup', dragUp);
    addEventListener('pointercancel', dragEnd);
  }
  function dragGhost() {
    const g = document.createElement('div');
    g.className = 'mw-ghost';
    const cv = drag.src.querySelector('canvas');
    if ((drag.kind === 'agent' || drag.kind === 'bot' || drag.kind === 'gadget') && cv) {
      const c = document.createElement('canvas'), r = cv.getBoundingClientRect();
      c.width = cv.width; c.height = cv.height; c.style.width = r.width + 'px'; c.style.height = r.height + 'px';
      c.getContext('2d').drawImage(cv, 0, 0);
      g.append(c); g.classList.add('sprite');
      drag.gx = r.width / 2; drag.gy = r.height / 2;
    } else {
      const f = drag.kind === 'floor' ? floors.find((z) => z.id === drag.id) : null;
      g.textContent = f ? floorLabel(f) : roomName(roomOf(drag.id) || { id: drag.id });
      g.classList.add(drag.kind === 'floor' ? 'sign' : 'plate');
      drag.gx = -12; drag.gy = 14;
    }
    document.body.append(g);
    return g;
  }
  function dragMove(e) {
    if (!drag || drag.cancelled) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.started) {
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 6) return;
      drag.started = true;
      window.mwDragging = true;
      getSelection()?.removeAllRanges();
      document.documentElement.classList.add('mw-dragging', 'mw-drag-' + drag.kind);
      drag.src.classList.add('mw-drag-src');
      drag.ghost = dragGhost();
      drag.line = document.createElement('div'); drag.line.className = 'mw-drop-line'; drag.line.hidden = true; document.body.append(drag.line);
      drag.raf = requestAnimationFrame(dragTick);
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${Math.round(drag.x - drag.gx)}px, ${Math.round(drag.y - drag.gy)}px)`;
    dragTarget();
  }
  // Auto-scroll near the top / bottom edge (under the header, above the staff bar).
  function dragTick() {
    if (!drag || !drag.started || drag.cancelled) return;
    const top = ($('.top')?.getBoundingClientRect().bottom || 0) + 48, bot = innerHeight - ($('#bar')?.offsetHeight || 0) - 48;
    const v = drag.y < top ? -Math.min(28, (top - drag.y) / 1.5 + 8) : drag.y > bot ? Math.min(28, (drag.y - bot) / 1.5 + 8) : 0;
    if (v) { scrollBy(0, v); dragTarget(); }
    drag.raf = requestAnimationFrame(dragTick);
  }
  const hot = (el) => { document.querySelectorAll('#office .mw-drop-hot').forEach((x) => x !== el && x.classList.remove('mw-drop-hot')); el?.classList.add('mw-drop-hot'); };
  function line(x, y, w, h) { Object.assign(drag.line.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); drag.line.hidden = false; }
  function dragTarget() {
    const d = drag, under = document.elementFromPoint(d.x, d.y);
    const storeys = [...document.querySelectorAll('#office .storey:not([data-fixed])')];
    if (d.kind === 'gadget') { const cell = under?.closest('#office .cell[data-id]'); hot(cell); d.to = cell ? cell.dataset.id : null; return; }
    if (d.kind === 'agent' || d.kind === 'bot') {
      const room = under?.closest('#office .room:not([data-theme="lobby"])');
      hot(room); d.to = room ? room.dataset.room : null;
      return;
    }
    if (d.kind === 'room') {
      // The storey under the pointer, else the nearest one by height.
      let st = under?.closest('#office .storey:not([data-fixed])');
      if (!st && storeys.length) st = storeys.reduce((b, s) => { const r = s.getBoundingClientRect(), dy = d.y < r.top ? r.top - d.y : d.y > r.bottom ? d.y - r.bottom : 0; return !b || dy < b.dy ? { s, dy } : b; }, null).s;
      if (!st) { hot(null); d.to = null; drag.line.hidden = true; return; }
      hot(st);
      const rooms = [...st.querySelectorAll('.frooms > .room')].filter((r) => r.dataset.room !== d.id);
      const rects = rooms.map((r) => r.getBoundingClientRect());
      const index = rects.filter((r) => d.y > r.bottom || (d.y >= r.top && d.x >= r.left + r.width / 2)).length;
      if (!rects.length) { const r = st.querySelector('.frooms').getBoundingClientRect(); line(r.left + r.width / 2 - 2, r.top, 4, r.height); }
      else if (index === 0) line(rects[0].left - 9, rects[0].top, 4, rects[0].height);
      else { const r = rects[index - 1]; line(r.right + 5, r.top, 4, r.height); }
      d.to = { floor: st.dataset.floor, index };
      return;
    }
    // floor: a slot between storeys
    const others = storeys.filter((s) => s.dataset.floor !== d.id);
    if (!others.length && !document.querySelector('#office .storey[data-fixed]')) { d.to = null; return; }
    const rects = others.map((s) => s.getBoundingClientRect());
    let index = rects.filter((r) => d.y > r.top + r.height / 2).length;
    // The lobby (1F) never moves: a slot above it is above ground, a slot below it is a basement (B1, B2 …).
    const lob = document.querySelector('#office .storey[data-fixed]')?.getBoundingClientRect();
    let basement, y = !rects.length ? 0 : index === 0 ? rects[0].top : rects[index - 1].bottom;
    if (lob) {
      const nUp = rects.filter((r) => r.top < lob.top).length;
      basement = d.y > lob.top + lob.height / 2;
      index = basement ? Math.max(index, nUp) : Math.min(index, nUp);
      y = index === nUp ? (basement ? lob.bottom : lob.top) : index === 0 ? rects[0].top : rects[index - 1].bottom;
    }
    line((lob || rects[0]).left - 6, y - 3, (lob || rects[0]).width + 12, 6);
    d.to = { index, basement };
  }
  function dragEnd() {
    removeEventListener('pointermove', dragMove);
    removeEventListener('pointerup', dragUp);
    removeEventListener('pointercancel', dragEnd);
    if (!drag) return;
    cancelAnimationFrame(drag.raf);
    drag.ghost?.remove(); drag.line?.remove();
    drag.src.classList.remove('mw-drag-src');
    document.documentElement.classList.remove('mw-dragging', 'mw-drag-agent', 'mw-drag-bot', 'mw-drag-gadget', 'mw-drag-room', 'mw-drag-floor');
    hot(null);
    drag = null;
    if (window.mwDragging) { window.mwDragging = false; if (data) render(data); }
  }
  function dragUp() {
    const d = drag;
    if (!d) return dragEnd();
    if (d.started || d.cancelled) swallowClick();
    if (!d.started || d.cancelled || d.to == null) return dragEnd();
    dragEnd();
    if (d.kind === 'agent') { const a = agentOf(d.id); if (a) moveAgent(a, d.to); }
    else if (d.kind === 'bot') { const b = botOf(d.id); if (b) moveBot(b, d.to); }
    else if (d.kind === 'gadget') openWithGadget(d.to, d.id);
    else if (d.kind === 'room') {
      const f = floorOfRoom(d.id);   // index counts the other rooms, so "same place" = its own index on its own floor
      if (!(f && f.id === d.to.floor && f.rooms.indexOf(d.id) === d.to.index)) officeEdit('room_move', { id: d.id, floor: d.to.floor, index: d.to.index });
    } else if (d.kind === 'floor') {
      const mine = floors.filter((f) => !f.fixed), cur = mine.find((f) => f.id === d.id), b = d.to.basement;
      if (mine.indexOf(cur) !== d.to.index || (b !== undefined && !!cur?.basement !== b)) officeEdit('floor_move', { id: d.id, to_index: d.to.index, ...(b !== undefined ? { basement: b } : {}) });
    }
  }
  // Esc cancels a drag (before office.js would close a window or go back to the city).
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !drag || !drag.started) return;
    e.preventDefault(); e.stopImmediatePropagation();
    drag.cancelled = true;
    drag.ghost?.remove(); drag.line?.remove(); drag.ghost = null; drag.line = null;
    hot(null);
    document.documentElement.classList.remove('mw-dragging');
  }, true);
}
