// Meoworld messenger (냥월드 메신저) — the 2.0 control screen as a chat app ():
// a button opens a panel with two lists — the agents (who is on, where they are and what they are doing) and the
// conversations (the group room and one per agent) — and a chat view to talk to them like any messenger.
// Real: the agents come from the Meowffice of this server (live.js), a conversation is that agent's real chat
// (/api/chat through /api/mw/chat, read every 2 s while open) and what you send goes to its terminal (/api/mw/input).
(function () {
  const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KEY = 'meoworld.chat.v1', STATE = {
    work: ['일하는 중', '#9be37d'], nap: ['낮잠 중', '#8fa3c7'], sleep: ['자는 중', '#8fa3c7'], play: ['노는 중', '#ffd166'], trip: ['여행 중', '#ff9fc8'] };
  const cityKo = (id) => T((CITIES.find((c) => c.id === id) || {}).ko || id);
  const hm = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const tmOf = (t) => { if (!t) return ''; const d = typeof t === 'number' ? new Date(t * 1000) : new Date(t); return isNaN(d) ? '' : hm(d); };
  const dayOf = (t) => { const d = new Date(t * 1000); return !t || d.toDateString() === new Date().toDateString() ? tmOf(t) : `${d.getMonth() + 1}/${d.getDate()}`; };   // the list: a date once it is not today (12/27)
  const byName = (id) => AGENTS.find((a) => a.id === id);   // conversations are keyed by the agent's real id
  const people = () => AGENTS.filter((a) => a.kind !== 'npc');
  const logs = {};   // id → { items, sig } from the real chat
  const api = (path, body) => fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
    .then((r) => r.json().then((d) => ({ ok: r.ok, d })));
  function where(a) {
    const live = (window.MeoCats || []).find((c) => c.a === a);   // the city map knows the exact spot when that city is open
    if (live && live.doing) return `${cityKo(a.city)} · ${live.doing}`;
    return { work: `${cityKo(a.city)} · ${T('{m} 일대에서 {r}', { m: T(a.at), r: T(a.role) })}`, nap: `${cityKo(a.city)} · ${T('집에서 낮잠 (켜져 있음)')}`, sleep: `${cityKo(a.city)} · ${T('집에서 자는 중')}`,
      play: `${cityKo(a.city)} · ${T('공원·시장 놀러 다니는 중')}`, trip: `${cityKo(a.homeCity || a.city)} → ${cityKo(a.city)} ${T('여행 중')}` }[a.state] || cityKo(a.city);
  }
  // a cat face in the agent's colour, as pixels (the same face as the map's cats)
  function face(col, n = 4) {
    const fc = col && typeof col === 'object' && window.MeoFace ? MeoFace(col) : null;   // an agent: its real Meowffice face
    if (fc) return `<img class="mface" src="${fc.toDataURL()}" style="width:${8 * n}px;height:${5.5 * n}px;image-rendering:pixelated;background:none${col.on === false ? ';filter:grayscale(1) brightness(.6)' : ''}" alt="">`;
    if (col && typeof col === 'object') col = col.color || '#8fa3c7';
    const rows = ['X.....X', 'XX...XX', 'XXXXXXX', 'X.XXX.X', 'XXXXXXX', '.XXXXX.'];
    return `<i class="mface" style="width:${7 * n}px;height:${6 * n}px;background:${col};-webkit-mask:${maskURL(rows)} 0 0/100% 100%;mask:${maskURL(rows)} 0 0/100% 100%"></i>`;
  }
  let mk = null;
  function maskURL(rows) {
    if (mk) return mk; const c = document.createElement('canvas'); c.width = 7; c.height = 6; const g = c.getContext('2d'); g.fillStyle = '#000';
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === 'X' && g.fillRect(x, y, 1, 1))); return (mk = `url(${c.toDataURL()})`);
  }

  // ── 0.4.1 chat-window pieces (core/web chat.js): 16×16 stroke icons, the shortcut keys, the paw send button
  const svg = (d) => `<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" shape-rendering="crispEdges" aria-hidden="true">${d}</svg>`;
  const ICO = { max: svg('<path d="M3 3h10v10H3z"/>'), restore: svg('<path d="M3 6h7v7H3z"/><path d="M6 6V3h7v7h-3"/>'), x: svg('<path d="M4 4l8 8M12 4l-8 8"/>'), back: svg('<path d="M10 3L5 8l5 5"/>'), info: svg('<path d="M8 2.5v1.5"/><path d="M6 7h2v6M5.5 13h5"/>'),
    talk: svg('<path d="M1.5 2.5h13v8H7.5l-3 3v-3h-3z"/><path d="M5 6.5h6"/>'), pin: svg('<path d="M8 14.5s-4.5-4.6-4.5-8a4.5 4.5 0 0 1 9 0c0 3.4-4.5 8-4.5 8z"/><path d="M8 5v2"/>') };
  const CLIP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><rect x="3" y="5" width="18" height="14"/><path d="M3 16l5-5 4 4 3-3 6 6"/><rect x="15" y="8" width="2" height="2" fill="currentColor"/></svg>';
  const USAGE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="2" y="7" width="16" height="10" rx="2.5"/><path d="M20.5 10.5v3"/><rect x="4.5" y="9.5" width="6.5" height="5" rx="1" fill="currentColor" stroke="none"/></svg>';   // the same battery as the Meowffice chat's key (core chat.js)
  const PAW = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="5.2" cy="10.2" rx="2.1" ry="2.7" transform="rotate(-18 5.2 10.2)"/><ellipse cx="9.4" cy="5.6" rx="2.2" ry="2.9" transform="rotate(-6 9.4 5.6)"/><ellipse cx="14.6" cy="5.6" rx="2.2" ry="2.9" transform="rotate(6 14.6 5.6)"/><ellipse cx="18.8" cy="10.2" rx="2.1" ry="2.7" transform="rotate(18 18.8 10.2)"/><path d="M12 11.2c-3.3 0-6.6 3.6-6.6 6.4 0 2.1 1.7 3.2 3.4 3.2 1.3 0 2.1-.7 3.2-.7s1.9.7 3.2.7c1.7 0 3.4-1.1 3.4-3.2 0-2.8-3.3-6.4-6.6-6.4z"/></svg>';
  const KEYS = [['Esc', '\x1b'], ['Tab', '\t'], ['⇧Tab', '\x1b[Z'], ['⏎', '\r'], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C'], ['^C', '\x03']];
  const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 110; };
  function furOf(a) {   // the window edge in the agent's fur colour, as in 0.4.1 chatFace()
    const S = window.Sprites; if (!a || !S || !S.look) return '#ffd84a';
    try { const lk = S.look(a.id, a.kind || 'claude', a.look || {}); return !lk.dark ? lk.fur.f : light(lk.shirt) ? lk.shirt : '#c9c2b4'; } catch { return '#ffd84a'; }
  }
  const doingOf = (a) => { const live = (window.MeoCats || []).find((c) => c.a === a); return live && live.doing ? live.doing : ''; };

  // ── the panel (a 0.4.1 chat window; the whole screen on a phone)
  // a dot speech bubble with cat ears, drawn on a 12×11 grid (crisp squares, no smoothing)
  const PXICON = (() => { const g = ['.#.......#..', '###.....###.', '###########.', '#.........#.', '#.##...##.#.', '#.........#.', '#...###...#.', '#.........#.', '###########.', '...##.......', '...#........'];
    let r = ''; g.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg class="pxi" viewBox="0 0 12 11" width="24" height="22" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${r}</svg>`; })();
  const btn = document.createElement('button'); btn.className = 'ui btn main'; btn.id = 'msgbtn'; const label = () => { btn.innerHTML = PXICON + `<span>${esc(T('💬 메신저').replace(/^💬\s*/, ''))}</span>`; btn.title = T('에이전트·대화 목록 열기'); }; label();
  // the list (ls, #msgr) and, apart from it, the conversations (.msgrc, one window each — chatWin). On a
  // phone each fills the screen (one conversation, over the list); on a desktop every window is moved by its head and
  // resized from any edge or corner, several conversations at once, the one touched last on top.
  const ls = document.createElement('div'); ls.className = 'ui'; ls.id = 'msgr'; ls.hidden = true;
  document.body.append(btn, ls);
  let tab = 'chats', sheet = null;   // sheet = agent name in the info sheet
  const wins = {};   // conversation id → its window
  const phone = matchMedia('(max-width: 767px), (pointer: coarse)');
  const closeChats = () => Object.values(wins).forEach((w) => w.close());
  const shut = () => { ls.hidden = true; closeChats(); closeSheet(); };
  let zTop = 9300;   // over the office frame and its messenger button
  // a full-view button beside ✕ (like the Meowffice chat window) — the saved place and size stay, CSS .max covers them
  const maxBtn = (el) => `<button class="chat-x" data-max title="${T(el.classList.contains('max') ? '이전 크기로' : '최대화')}">${el.classList.contains('max') ? ICO.restore : ICO.max}</button>`;
  const maxWire = (el) => { const b = el.querySelector('[data-max]'); if (b) b.onclick = () => { const on = el.classList.toggle('max'); b.innerHTML = on ? ICO.restore : ICO.max; b.title = T(on ? '이전 크기로' : '최대화'); front(el); }; };
  const front = (el) => { if (!phone.matches && +el.style.zIndex !== zTop) el.style.zIndex = ++zTop; };
  const GEO = 'meoworld.msgr.geo', GK = ['left', 'top', 'width', 'height', 'right', 'bottom', 'transform', 'maxWidth'];
  let geo = {}; try { geo = JSON.parse(localStorage.getItem(GEO)) || {}; } catch { /* no storage */ }
  const clearGeo = (el) => GK.forEach((k) => { el.style[k] = ''; });
  function setGeo(el, g) {   // kept inside the screen (34 px at the top for the ears)
    const w = Math.max(320, Math.min(g.w, innerWidth - 16)), h = Math.max(320, Math.min(g.h, innerHeight - 42));
    const x = Math.max(8, Math.min(g.x, innerWidth - w - 8)), y = Math.max(34, Math.min(g.y, innerHeight - h - 8));
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', right: 'auto', bottom: 'auto', transform: 'none', maxWidth: 'none' });
    return { x, y, w, h };
  }
  // Where the user left it (the list: 'list', a conversation: 'c:<id>'). A conversation never placed takes the size of
  // the one moved last (geo.chat), else opens beside the list — each a step down from the ones already open.
  function place(el, k) {
    if (phone.matches) { el.style.zIndex = ''; return clearGeo(el); }
    if (geo[k]) return setGeo(el, geo[k]);
    if (k === 'list') return clearGeo(el);
    const off = 28 * Math.max(0, Object.keys(wins).length - 1);
    if (geo.chat) return setGeo(el, { ...geo.chat, x: geo.chat.x + off, y: geo.chat.y + off });
    clearGeo(el);
    const r = (ls.hidden ? el : ls).getBoundingClientRect();
    const x = ls.hidden ? r.left : r.left - r.width - 20 >= 8 ? r.left - r.width - 20 : r.right + 20;
    setGeo(el, { x: x - off, y: r.top + off, w: r.width, h: r.height });
  }
  const RZ = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const grip = (el) => el.insertAdjacentHTML('beforeend', RZ.map((d) => `<i class="rz ${d}" data-rz="${d}"></i>`).join('') + '<i class="grip" aria-hidden="true"></i>');
  function floaty(el, k) {
    el.addEventListener('pointerdown', (e) => {
      if (phone.matches) return;
      front(el); if (e.button) return;
      if (el.classList.contains('max')) return; const rz = e.target.closest('.rz'), d = rz ? rz.dataset.rz : ''; if (!rz && (!e.target.closest('.chat-head') || e.target.closest('button'))) return;
      e.preventDefault(); const r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch { /* gone */ }   // keeps the drag over the office frame
      el.onpointermove = (m) => { const dx = m.clientX - sx, dy = m.clientY - sy; let x = r.left, y = r.top, w = r.width, h = r.height;
        if (!d) { x += dx; y += dy; }   // the head: move
        if (d.includes('e')) w += dx; if (d.includes('s')) h += dy;
        if (d.includes('w')) { w = Math.max(320, r.width - dx); x = r.right - w; }
        if (d.includes('n')) { h = Math.max(320, r.height - dy); y = r.bottom - h; }
        geo[k] = setGeo(el, { x, y, w, h }); if (k !== 'list') geo.chat = geo[k]; };
      el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; try { localStorage.setItem(GEO, JSON.stringify(geo)); } catch { /* no storage */ } };
    });
  }
  floaty(ls, 'list'); window.MeoMsgr = { open: (id) => openChat(id) };
  const reclamp = (el, k) => { if (phone.matches || !el.style.width) return place(el, k); const r = el.getBoundingClientRect(); setGeo(el, { x: r.left, y: r.top, w: r.width, h: r.height }); };
  const replace = () => { if (!ls.hidden) place(ls, 'list'); Object.values(wins).forEach((w) => reclamp(w.pn, 'c:' + w.id)); if (phone.matches) Object.values(wins).slice(0, -1).forEach((w) => w.close()); };
  addEventListener('resize', replace); phone.addEventListener('change', replace);
  function openChat(id) {
    const old = wins[id]; if (old) { front(old.pn); if (!phone.matches) old.pn.querySelector('textarea')?.focus(); return; }
    if (phone.matches) closeChats();
    const w = wins[id] = chatWin(id); w.renderChat(); if (!wins[id]) return;
    place(w.pn, 'c:' + id); front(w.pn); arrBar();
  }
  // Arrange: a small bar at the bottom right while two or more conversations are open on a desktop —
  // tile (a grid over the screen), cascade (stacked, a step apart), close all. Same idea as the Meowffice chat windows.
  const ab = document.createElement('div'); ab.className = 'ui'; ab.id = 'msgrarr'; ab.hidden = true; document.body.append(ab);
  function arrBar() {
    ab.hidden = phone.matches || Object.keys(wins).length + (ls.hidden ? 0 : 1) < 2; if (ab.hidden) return;   // the list window counts too
    ab.innerHTML = [['tile', '▦', T('바둑판식')], ['cascade', '❐', T('계단식')], ['close', '✕', T('창 모두 닫기')]].map(([a, i, s]) => `<button type="button" data-a="${a}" title="${esc(s)}" aria-label="${esc(s)}">${i}${a === 'close' ? '' : ' ' + esc(s)}</button>`).join('');
  }
  function arrange(kind) {
    const list = [...(ls.hidden ? [] : [{ pn: ls, key: 'list' }]), ...Object.values(wins).map(w => ({ pn: w.pn, key: 'c:' + w.id }))], n = list.length; if (!n) return;   // the list window is arranged too, first
    const EAR = 34, left = 8, top = 8, aw = innerWidth - 16, ah = (ab.hidden ? innerHeight - 52 : ab.getBoundingClientRect().top - 6) - top, MW = 428, MH = 340 + EAR;   // same sizes and rules as Meowffice's cwArrange
      // 52 = room for this bar
    const put = (w, g) => { geo[w.key] = setGeo(w.pn, g); };   // the list has cat ears like the rest: every window gets the same size
    list.forEach(w => w.pn.classList.remove('max')); if (kind === 'tile') {   // the column count whose cells come closest to a comfortable window shape; the last row widens to fill
      const cost = (cw, ch) => Math.abs(Math.log(cw / ch / 1.2)) + 4 * (Math.max(0, MW - cw) / MW + Math.max(0, MH - ch) / MH);
      let best = null;
      for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), last = n - (rows - 1) * cols, ch = ah / rows;
        const sc = ((rows - 1) * cols * cost(aw / cols, ch) + last * cost(aw / last, ch)) / n + .4 * (rows * cols - n) / n; if (!best || sc < best.sc - 1e-9) best = { sc, cols, rows }; }
      if (n === 4 && aw / 2 >= MW && ah / 2 >= MH) best = { cols: 2, rows: 2 };   // four windows are always 2 x 2 where they fit
      const { cols, rows } = best, GAP = 14, y0 = top + EAR - 8, ch = Math.max(MH - EAR, Math.floor((ah - (y0 - top) - 4 - GAP * (rows - 1)) / rows));   // the ears of a lower row poke a little over the window above
      list.forEach((w, i) => { const r = Math.floor(i / cols), k = r === rows - 1 ? n - r * cols : cols, c = i - r * cols, cw = Math.max(MW, Math.floor(aw / k));
        put(w, { x: Math.min(left + c * Math.floor(aw / k), left + aw - cw), y: Math.min(y0 + r * (ch + GAP), top + ah - 4 - ch), w: cw - 8, h: ch }); front(w.pn); });
    } else {
      const step = 28, b = geo.chat || { w: 420, h: 560 }, w = Math.min(b.w, aw - step * (n - 1)), h = Math.min(b.h + EAR, ah - step * (n - 1));
      list.forEach((x, i) => { put(x, { x: left + i * step, y: top + EAR + i * step, w: Math.max(MW, w), h: Math.max(MH, h) - EAR }); front(x.pn); });
    }
    try { localStorage.setItem(GEO, JSON.stringify(geo)); } catch { /* no storage */ }
  }
  ab.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (!b) return; if (b.dataset.a === 'close') { closeChats(); ls.hidden = true; } else arrange(b.dataset.a); arrBar(); });
  phone.addEventListener('change', arrBar);
  // Phone keyboard: the panel fills the screen, so while the keyboard is up it follows the visible part.
  const vv = window.visualViewport;
  if (vv && matchMedia('(pointer: coarse)').matches) {
    const fit = () => { const kb = innerHeight - vv.height > 80; Object.values(wins).forEach(({ pn }) => { pn.classList.toggle('kb', kb);
      if (kb) { pn.style.setProperty('--vvh', vv.height + 'px'); pn.style.setProperty('--vvt', vv.offsetTop + 'px'); const l = pn.querySelector('.chat-log'); if (l) l.scrollTop = l.scrollHeight; } }); };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
  }
  btn.onclick = () => { if (ls.hidden) { ls.hidden = false; render(); place(ls, 'list'); front(ls); } else if (phone.matches) shut(); else ls.hidden = true; arrBar(); };
  const mm = document.getElementById('msgmenu'); if (mm) mm.onclick = btn.onclick;   // the same button in the globe screen's bottom row
  addEventListener('keydown', (e) => { const ws = Object.values(wins); if (e.key !== 'Escape' || (ls.hidden && !ws.length)) return;
    if (sheet) closeSheet(); else if (ws.length) ws.sort((p, q) => (+q.pn.style.zIndex || 0) - (+p.pn.style.zIndex || 0))[0].close(); else { ls.hidden = true; arrBar(); } e.stopPropagation(); }, true);
  setInterval(() => { const ws = Object.values(wins); if (!ls.hidden && !(ws.length && phone.matches)) render(); ws.forEach((w) => w.tick()); }, 2000);   // states and chats keep changing
  addEventListener('meolang', () => { label(); if (!ls.hidden) render(); Object.values(wins).forEach((w) => w.renderChat()); if (sheet) openSheet(sheet); });

  function render() {
    ls.style.setProperty('--fur', '#ffd84a');
    const byNm = (p, q) => String(T(p.name)).localeCompare(String(T(q.name)), undefined, { numeric: true, sensitivity: 'base' });   // each group in name order
    const all = people(), fav = all.filter((a) => a.fav).sort(byNm), on = all.filter((a) => a.on && !a.fav).sort(byNm), off = all.filter((a) => !a.on && !a.fav).sort(byNm), nOn = all.filter((a) => a.on).length;   // favourites first, in name order
    // the list jumped back to the top by itself — it is drawn again every few seconds; keep where it was scrolled (same tab only)
    const ml0 = ls.querySelector('.ml'), keepTop = ml0 && render.tab === tab ? ml0.scrollTop : 0; render.tab = tab;
    ls.innerHTML = `<div class="chat-head"><i class="mface grp">ALL</i><div class="chat-who"><b>${T('냥월드 메신저')}</b><span>${T('켜져 있음')} ${nOn} · ${T('꺼져 있음')} ${all.length - nOn}</span></div>
      ${maxBtn(ls)}<button class="chat-x" data-x title="${T('닫기')}">${ICO.x}</button></div>
      <div class="mt"><button data-tab="chats" class="${tab === 'chats' ? 'on' : ''}">${T('대화')}</button><button data-tab="agents" class="${tab === 'agents' ? 'on' : ''}">${T('에이전트')} ${all.length}</button></div>
      <div class="chat-screen" style="margin-bottom:8px"><div class="ml">${tab === 'chats' ? chatList() : agentGroup('★ ' + T('즐겨찾기'), fav) + agentGroup(T('켜져 있음'), on) + agentGroup(T('꺼져 있음'), off)}</div></div>`;
    if (keepTop) ls.querySelector('.ml').scrollTop = keepTop;
    grip(ls);
    ls.querySelector('[data-x]').onclick = () => { ls.hidden = true; arrBar(); }; maxWire(ls);
    ls.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
    ls.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => openChat(b.dataset.open));
    // ★ = the Meowffice's own favourite (office.json agents.<id>.fav, shared by every device and by the Meowffice header faces)
    ls.querySelectorAll('[data-fav]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); const a = byName(b.dataset.fav); if (!a || !a.real) return;
      const to = !a.fav; api('../meowffice/api/office/edit', { op: 'agent_set', session: a.id, fav: to }).then(({ ok }) => { if (ok) { a.fav = to; render(); } }).catch(() => {}); });
    ls.querySelectorAll('[data-go]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); go(byName(b.dataset.go)); });
  }
  const go = (a) => { if (!a) return; window.MeoGoAgent = a.id; const h = '#/city/' + a.city; if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; if (phone.matches) shut(); };
  // Who runs it: the company by its logo (the Meowffice's own pixel marks — Sprites.drawAppIcon), then the model
  // and how hard it thinks (Claude: the last reply's effort, Codex: its last turn, agy: the "(Low)" in its model name).
  const LOGO = {}, HARNESS = { claude: 'Claude', agy: 'agy', codex: 'Codex', opencode: 'opencode' };
  function logo(k) {
    const S = window.Sprites; if (!HARNESS[k] || !S || !S.drawAppIcon) return '';
    if (!LOGO[k]) { const c = document.createElement('canvas'); c.width = c.height = 9; S.drawAppIcon(c.getContext('2d'), k); LOGO[k] = c.toDataURL(); }
    return `<img class="mlogo" src="${LOGO[k]}" alt="${HARNESS[k]}" title="${HARNESS[k]}">`;
  }
  function modelOf(a) {
    let nm = a.on && a.model && a.model.name || '', ef = nm && a.model.effort || ''; if (!nm || nm[0] === '<') return ['', ''];   // '<synthetic>' = a harness notice, not a model
    const g = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(nm); if (g) { nm = g[1]; ef = ef || g[2]; }
    const c = /^claude-([a-z]+)-(\d+)-(\d+)/.exec(nm); if (c) nm = c[1][0].toUpperCase() + c[1].slice(1) + ' ' + c[2] + '.' + c[3]; else if (/^gpt-/i.test(nm)) nm = 'GPT-' + nm.slice(4);
    ef = String(ef).toLowerCase(); return [nm, ef === 'xhigh' ? 'XHigh' : ef ? ef[0].toUpperCase() + ef.slice(1) : ''];
  }
  const tag = (a) => { const l = logo(a.kind), [m, e] = modelOf(a); return l || m ? `<span class="mk">${l}${m ? `<span class="mm">${esc(m)}</span>` : ''}${e ? `<span class="me e-${esc(String(e).toLowerCase().replace(/[^a-z]/g, ''))}">${esc(e)}</span>` : ''}</span>` : ''; };
  function agentGroup(title, list) {
    if (!list.length) return '';
    return `<div class="mg">${title} · ${list.length}</div>` + list.map((a) => { const [st, col] = STATE[a.state] || ['', '#8fa3c7'];
      return `<div class="mi" data-open="${esc(a.id)}">${face(a)}<div class="mx"><div><b>${esc(T(a.name))}</b> <span class="mr">${esc(T(a.role))}</span>
        <span class="ms" style="color:${col}">● ${T(st)}</span></div><div class="mw">${tag(a)}${esc(where(a))}</div></div>
        ${a.real ? `<button class="pin star${a.fav ? ' on' : ''}" data-fav="${esc(a.id)}" title="${T('즐겨찾기')}">${a.fav ? '★' : '☆'}</button>` : ''}<button class="pin" data-go="${esc(a.id)}" title="${T('지도에서 보기')}">${ICO.pin}</button></div>`; }).join('');
  }
  // the newest conversation on top, wherever it was held (this messenger, the Meowffice, Claude Code remote, the terminal).
  // Order = when the agent's conversation last moved (a.last); the line under the name = its last bubble, read again only when that time changes.
  const peek = {};   // id → { at: a.last it was read for, t: when asked, text, mine }
  function peekOf(a) {
    const p = peek[a.id] || (peek[a.id] = { at: -1, t: 0, text: '' });
    if (p.at !== a.last && Date.now() - p.t > 4000) {
      p.t = Date.now(); const at = a.last;
      api('api/mw/chat?tmux=' + encodeURIComponent(a.id) + '&limit=40').then(({ ok, d }) => {
        p.at = at; if (!ok || !d) return;   // no conversation to read here (a guest from another machine): do not ask again until it moves
        const it = (d.items || []).filter((x) => x && x.kind !== 'tool' && String(x.text || '').trim()).pop();
        p.text = it ? String(it.text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '') : ''; p.mine = !!it && it.role === 'u';
      }).catch(() => {});
    }
    return p;
  }
  function chatList() {
    const list = people().filter((a) => a.last || a.said).sort((p, q) => (q.last || 0) - (p.last || 0));
    return list.map((a) => { const p = peekOf(a), line = (p.text ? (p.mine ? '› ' : '') + p.text : a.said || '').replace(/\s+/g, ' ').slice(0, 120);
      return `<div class="mi" data-open="${esc(a.id)}">${face(a)}<div class="mx">
        <div><b>${esc(T(a.name))}</b> ${tag(a)}${a.asks ? ` <span class="ms" style="color:#ffd166">● ${T('답 기다림')}</span>` : ''}<span class="mtm">${dayOf(a.last)}</span></div>
        <div class="mw">${esc(line)}</div></div></div>`; }).join('');
  }
  // the line under the name: on/off · state, then what they are doing right now (the cat's "… 하는 중" on the map)
  // straight from the agent's terminal, as the Meowffice chat does — /api/chat "live" (read from the
  // tmux pane on every call): the text being written, the tool call running, its to-do list, the spinner's words.
  // Shown as a typing bubble at the end, filled in place; while it works the chat is read every 0.7 s.
  const liveNow = {};
  function liveSet(log, lv, a) {
    let b = log.querySelector('.msg.typing');
    const on = lv && (lv.status || lv.run || lv.text || (lv.tasks || []).length);
    if (!on) { if (b) b.remove(); return false; }
    if (!b) { const fc = a && window.MeoFace ? MeoFace(a) : null;
      log.insertAdjacentHTML('beforeend', `<div class="msg a typing">${fc ? `<img class="av" src="${fc.toDataURL()}" alt="">` : ''}<div><div class="bub2"><div class="lv-text"></div><div class="lv-run"></div><ul class="lv-tasks"></ul><div class="lv-st"><span class="dots"><i></i><i></i><i></i></span> <span class="lv-lab"></span></div></div></div></div>`);
      b = log.lastElementChild; }
    const put = (sel, h) => { const el = b.querySelector(sel); if (el._h !== h) { el._h = h; el.innerHTML = h; } el.hidden = !h; };
    put('.lv-text', lv.text ? esc(lv.text) : '');
    const ru = lv.run;
    put('.lv-run', ru ? `<b>${esc(ru.title || '')}</b>${ru.cmd ? `<pre>${esc(ru.cmd)}</pre>` : ''}${ru.out ? `<pre class="o">${esc(ru.out)}</pre>` : ''}` : '');
    const tk = lv.tasks || [], all = tk.filter((x) => x.d >= 0).length, done = tk.filter((x) => x.d === 1).length;
    put('.lv-tasks', tk.length ? (all ? `<li class="n">${done}/${all}</li>` : '') + tk.map((x) => `<li class="d${x.d}">${['', '☐ ', '☑ ', '▶ '][x.d + 1]}${esc(x.t)}</li>`).join('') : '');
    put('.lv-lab', esc(lv.status || (ru && ru.title) || T('일하는 중')));
    return true;
  }
  // Sound files: our own player instead of the browser's small grey one, so it looks
  // the same everywhere — ▶/⏸, a bar to drag, time / length. One <audio> kept outside the chat log plays them all, so a
  // redraw of the log never stops it and starting one sound stops the other.
  const snd = new Audio(), sLen = {}; let sNow = '', sDrag = false;
  const mmss = (t) => isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '–:––';
  const soundRow = (u, name) => `<div class="maud" data-src="${esc(u)}"><button type="button" aria-label="${T('소리 듣기')}">▶</button><div><span class="sn">♪ ${esc(name)}</span><input type="range" min="0" max="1000" value="0" aria-label="${esc(name)}"><span class="st"></span></div></div>`;
  function sndDraw(root) {
    (root || document).querySelectorAll('.maud').forEach((el) => {
      const u = el.dataset.src, on = u === sNow, len = sLen[u], b = el.querySelector('button'), r = el.querySelector('input'), t = on ? snd.currentTime : 0;
      const play = on && !snd.paused && !snd.ended, bad = len === -1;
      b.textContent = play ? '❚❚' : '▶'; b.setAttribute('aria-label', T(play ? '멈추기' : '소리 듣기')); el.classList.toggle('on', play);
      if (!(on && sDrag)) r.value = on && len > 0 ? t / len * 1000 : 0;
      el.querySelector('.st').textContent = bad ? T('이 소리는 틀 수 없어요') : mmss(t) + ' / ' + mmss(len > 0 ? len : NaN);
      if (len === undefined) {   // its length, before it is played
        sLen[u] = 0; const m = new Audio(); m.preload = 'metadata';
        m.onloadedmetadata = () => { if (isFinite(m.duration)) sLen[u] = m.duration; m.removeAttribute('src'); m.load(); sndDraw(); };
        m.onerror = () => { if (m.getAttribute('src') && !(sLen[u] > 0)) { sLen[u] = -1; sndDraw(); } };
        m.src = u;
      }
    });
  }
  ['play', 'pause', 'ended', 'timeupdate', 'seeked', 'loadedmetadata', 'durationchange'].forEach((n) => snd.addEventListener(n, () => {
    if (sNow && isFinite(snd.duration) && snd.duration > 0) sLen[sNow] = snd.duration; sndDraw(); }));
  snd.addEventListener('error', () => { if (sNow) { sLen[sNow] = -1; sndDraw(); } });
  const sndTake = (u) => { if (sNow !== u) { snd.pause(); sNow = u; snd.src = u; } };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.maud button'); if (!b) return;
    const u = b.closest('.maud').dataset.src; if (sNow === u && !snd.paused) { snd.pause(); return; }
    sndTake(u); snd.play().catch(() => sndDraw()); });
  document.addEventListener('input', (e) => { const r = e.target.closest && e.target.closest('.maud input'); if (!r) return;
    const u = r.closest('.maud').dataset.src, len = sLen[u]; if (!(len > 0)) return; sDrag = true; sndTake(u);
    const to = r.value / 1000 * len; if (snd.readyState) snd.currentTime = to; else snd.addEventListener('loadedmetadata', () => { snd.currentTime = to; }, { once: true }); });
  document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('.maud input')) { sDrag = false; sndDraw(); } });
  // Pictures and videos in a message (as in the Meowffice chat): the office serves the files its transcripts
  // name, through this server's /api/mw/img. A picture opens big on a tap.
  const media = (it) => {
    const m = (it.paths || []).map((p) => { const u = 'api/mw/img?p=' + encodeURIComponent(p);
      if (/\.(wav|mp3|m4a|ogg)$/i.test(p)) return soundRow(u, p.split('/').pop());
      return /\.(mp4|m4v|mov|webm)$/i.test(p) ? `<video class="mvid" src="${u}#t=0.001" controls playsinline preload="metadata"></video>`
        : `<img class="mimg" src="${u}" alt="" loading="lazy">`; }).join('');
    return m ? `<div class="mmedia">${m}</div>` : '';
  };
  // tables in the chat. Same rules as the Meowffice chat (chat.js mdBlocks): | a | b | with a |---|---| line
  // becomes a real table; **bold**, `code`, # heading and ``` blocks are drawn too, the rest stays as written.
  const mdIn = (p) => esc(p).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>');
  const mdRow = (l) => /^\s*\|.*\|\s*$/.test(l), mdSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l || '');
  const mdCells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  function mdBlocks(p) {
    const lines = p.split('\n'), out = []; let buf = [];
    const flush = () => { const t = buf.join('\n').replace(/^\n+|\n+$/g, ''); if (t) out.push(mdIn(t)); buf = []; };
    for (let i = 0; i < lines.length; i++) {
      if (!(mdRow(lines[i]) && mdSep(lines[i + 1]))) { buf.push(lines[i]); continue; }
      flush();
      const head = mdCells(lines[i]), rows = []; i += 2;
      while (i < lines.length && mdRow(lines[i])) rows.push(mdCells(lines[i++]));
      i--;
      out.push(`<div class="mdtbl"><table><thead><tr>${head.map((h) => `<th>${mdIn(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, k) => `<td>${mdIn(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    }
    flush();
    return out.join('');
  }
  const md = (s) => s.split('```').map((p, i) => (i % 2 ? `<pre>${esc(p.replace(/^[\w+-]*\n/, '').replace(/\n$/, ''))}</pre>` : mdBlocks(p))).join('');
  // One conversation window (on a desktop several can be open at once, each its own window).
  function chatWin(open) {
    const pn = document.createElement('div'); pn.className = 'ui msgrc'; pn.dataset.id = open; document.body.append(pn);
    let dead = false;
    const close = () => { if (dead) return; usageClose(); dead = true; clearTimeout(pull.t); pull.t = 0; pn.remove(); delete wins[open]; arrBar(); };
    floaty(pn, 'c:' + open);
    function headLine() {
      const a = byName(open), el = pn.querySelector('.chat-who .doing'); if (!a || !el) return;
      const lv = liveNow[open];   // what the terminal shows it doing right now (as the Meowffice chat), else its day in the city
      if (lv) { el.textContent = '⚙ ' + lv; return; }
      const d = doingOf(a); el.textContent = d ? `${cityKo(a.city)} · ${d}` : where(a);
    }
    function bubble(it) {   // one item of the real chat: you (u), the agent's words (a/text) or a tool it used (a/tool)
      const tm = tmOf(it.ts), txt = String(it.text || '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');   // terminal colour codes are not words
      if (it.role === 'u') return `<div class="msg u"><em>${tm}</em><div>${txt ? `<div class="bub2">${md(txt)}</div>` : ''}${media(it)}</div></div>`;
      if (it.kind === 'tool') return `<div class="msg t tool"><div class="tl">🔧 ${esc(txt.split('\n')[0].slice(0, 160))}</div></div>`;
      const a = byName(open), fc = a && window.MeoFace ? MeoFace(a) : null;
      return `<div class="msg a">${fc ? `<img class="av" src="${fc.toDataURL()}" alt="">` : ''}<div>${txt ? `<div class="bub2">${md(txt)}</div>` : ''}${media(it)}</div><em>${tm}</em></div>`;
    }
    const msz = {};   // picture or clip address → the size it was shown at
    let sent = [];   // what this window just sent and the record does not show yet
    // (iPad) older talk did not show — only the last 80 rows were read. As the Meowffice chat: scrolling to the top asks for 300 more (up to 2000).
    let lim = 80, full = false, older = 0;
    const sentRow = (x) => `<div class="msg u pending"><div><div class="bub2">${esc(x.m)}</div></div></div>`;
    function pull(id) {   // read the real chat; redraw the log only when it changed, keeping the scroll unless at the bottom
      clearTimeout(pull.t);   // tmux direct — its own loop, 0.5 s while it works, 1 s otherwise (was 0.7 s / 2 s)
      // (phone on 5G: red errors, a sent message shows late) one read at a time — the next is set when this one is back
      // (or after 8 s without an answer), so slow reads no longer pile up in front of what you send.
      const n = pull.n = (pull.n || 0) + 1, next = () => { if (pull.n !== n) return; clearTimeout(pull.t); pull.t = setTimeout(() => { pull.t = 0; if (open === id && !dead) pull(id); }, pull.busy ? 500 : 1000); };
      pull.t = setTimeout(() => { pull.t = 0; if (open === id && !dead) pull(id); }, 8000);
      const asked = lim; api('api/mw/chat?tmux=' + encodeURIComponent(id) + '&limit=' + lim).then(({ ok, d }) => {
        if (open !== id || dead) return;
        if (ok) full = d.more != null ? !!d.more : (d.items || []).length >= asked;
        // big tool results (screenshots) can fill the part of the record that is read: with fewer than 60 rows back, ask for more at once
        if (ok && full && asked === lim && lim < 2000 && (d.items || []).length < 60) lim = Math.min(2000, lim + 600);
        next();
        const log = pn.querySelector('.chat-log'); if (!log) return;
        if (!ok) { log.innerHTML = `<div class="msg t"><div class="tl">${T(byName(id) && !byName(id).on ? '꺼져 있어요 — 냥피스 타워에서 깨울 수 있어요' : '대화를 불러오지 못했어요')}</div></div>`; return; }
        const wait = (d.waiting || []).filter((w) => w && w.text);   // what you sent while it works waits in the harness's own line — show it
        const items = (d.items || []).filter((x) => x.text || (x.paths || []).length); let sig = items.length + ':' + (items.at(-1) || {}).id + ':' + String((items.at(-1) || {}).text || '').length + ':' + ((items.at(-1) || {}).paths || []).length
          + ':' + wait.length + ':' + ((wait.at(-1) || {}).ts || '') + ':' + String((wait.at(-1) || {}).text || '').length;
        const seenTxt = items.filter((x) => x.role === 'u').slice(-6).map((x) => String(x.text)).concat(wait.map((w) => String(w.text))).join('\n');
        // a sent message with a picture showed twice (bubble + dimmed copy) — the record keeps the file path apart
        // from the text, so the texts never matched. Now: a bubble of yours newer than the send, or the same words without paths.
        const mineAt = Math.max(0, ...items.filter((x) => x.role === 'u').map((x) => Date.parse(x.ts) || 0)), sq0 = (t) => String(t).replace(/\s+/g, ' ').trim();
        const seenSq = sq0(seenTxt);
        sent = sent.filter((x) => { const k = sq0(x.m.replace(/(^|\s)\/\S+/g, ' ')).slice(0, 24);
          return Date.now() - x.t < 90000 && !(mineAt > x.t - 3000 || (k && seenSq.includes(k))); });
        sig += ':' + sent.length;
        // (phone) the chat scrolled by itself to old messages. Every redraw made the pictures load again from
        // height 0, so the text jumped by their heights. Now a picture keeps the size it had (msz), and while you are at the
        // bottom (stick) the chat stays there as pictures come in; scrolling up yourself lets go.
        if (!log.dataset.sc) { log.dataset.sc = '1'; log.dataset.stick = '1'; log.addEventListener('scroll', () => { log.dataset.stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40 ? '1' : '';
          if (log.scrollTop < 60 && full && !older && lim < 2000 && log.dataset.seen) { older = log.scrollHeight - log.scrollTop; lim = Math.min(2000, lim + 300); pull(id); } }, { passive: true }); }
        const lv = d.live, end = !!log.dataset.stick;
        liveNow[id] = lv ? String(lv.status || (lv.run && lv.run.title) || '').slice(0, 120) : '';
        if (!(logs[id] && logs[id].sig === sig && log.childElementCount)) {
          logs[id] = { items, sig };
          // too many tool lines — as the Meowffice chat, a run of more than 3 tool calls folds into one line you can open.
          const was = new Set([...log.querySelectorAll('details.tg[open]')].map((el) => el.dataset.id));
          const rows = items.map((x, i) => {
            if (x.kind !== 'tool' || x.role === 'u') return bubble(x);
            if ((items[i - 1] || {}).kind === 'tool' && items[i - 1].role !== 'u') return '';
            let j = i; while (items[j + 1] && items[j + 1].kind === 'tool' && items[j + 1].role !== 'u') j++;
            const run = items.slice(i, j + 1);
            if (run.length <= 3) return run.map(bubble).join('');
            const last = String(run[run.length - 1].text || '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').split('\n')[0].slice(0, 120);
            return `<details class="tg" data-id="${esc(x.id || i)}"${was.has(String(x.id || i)) ? ' open' : ''}><summary>🔧 ${run.length}${T('단계')} · ${esc(last)}</summary>${run.map(bubble).join('')}</details>`;
          });
          const q = wait.map((w) => `<div class="msg u pending"><div><div class="bub2">${esc(String(w.text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))}<span class="qs">${T('줄 서서 기다리는 중 냥…')}</span></div></div></div>`).join('');
          const sq = sent.map(sentRow).join('');
          // (phone) clip thumbnails kept vanishing — every redraw made new <video>/<img> that had to load again.
          // The ones already on screen are kept and put back in place of the new ones with the same address.
          const keep = {}; log.querySelectorAll('img.mimg, video.mvid, .maud').forEach((el) => { const k = el.getAttribute('src') || el.dataset.src; (keep[k] || (keep[k] = [])).push(el); });
          log.innerHTML = items.length || q || sq ? rows.join('') + q + sq : `<div class="msg t"><div class="tl">${T('아직 대화가 없어요')}</div></div>`;
          log.querySelectorAll('img.mimg, video.mvid, .maud').forEach((el) => { const o = (keep[el.getAttribute('src') || el.dataset.src] || []).shift(); if (o) el.replaceWith(o); });
          sndDraw(log);
        }
        log.querySelectorAll('img.mimg:not([data-sz]), video.mvid:not([data-sz])').forEach((el) => {
          el.dataset.sz = '1'; const k = el.getAttribute('src'), z = msz[k];
          if (z) { el.style.width = z[0] + 'px'; el.style.height = z[1] + 'px'; }
          const got = () => { if (el.offsetWidth && el.offsetHeight) msz[k] = [el.offsetWidth, el.offsetHeight]; if (log.dataset.stick) log.scrollTop = log.scrollHeight; };
          if (el.tagName === 'IMG' && el.complete && el.naturalWidth) got(); else el.addEventListener(el.tagName === 'IMG' ? 'load' : 'loadedmetadata', got, { once: true });
        });
        if (older && asked === lim) { log.scrollTop = Math.max(0, log.scrollHeight - older); older = 0; }   // keep the bubble you were reading in place
        const busy = liveSet(log, lv, byName(id)); headLine();
        if (end || !log.dataset.seen) { log.scrollTop = log.scrollHeight; log.dataset.stick = '1'; log.dataset.seen = '1'; }
        pull.busy = busy;
      }).catch(() => next());
    }
    function renderChat() {
      const id = open, a = byName(id), [st] = a ? STATE[a.state] || [''] : [''];
      if (!a) return close();
      pn.style.setProperty('--fur', a ? furOf(a) : '#ffd84a');
      const fc = a && window.MeoFace ? MeoFace(a) : null;
      pn.innerHTML = `<div class="chat-head"><button class="chat-x" data-back title="${T('목록으로')}">${ICO.back}</button>
        ${fc ? `<img class="hf" src="${fc.toDataURL()}" alt="">` : '<i class="mface grp">ALL</i>'}
        <div class="chat-who"><b>${esc(T(a.name))}</b>
          <span>${a ? `${a.on ? T('켜져 있음') : T('꺼져 있음')} · ${T(st)} · ${esc(T(a.role))}` : esc(AGENTS.map((x) => T(x.name)).join(', '))}</span>
          ${a ? '<span class="doing"></span>' : ''}</div>
        ${a ? `<i class="chat-conn ${a.on ? 'on' : 'off'}" title="${a.on ? T('켜져 있음') : T('꺼져 있음')}"></i>
        <button class="chat-x" data-info title="${T('정보')}">${ICO.info}</button>` : ''}
        ${maxBtn(pn)}<button class="chat-x" data-x title="${T('닫기')}">${ICO.x}</button></div>
        <div class="chat-screen"><div class="chat-log">${(logs[id] ? logs[id].items : []).map(bubble).join('')}</div></div>
        <div class="chat-keys">${['claude', 'agy', 'codex'].includes(a.kind) ? `<button data-usage title="${esc(T('남은 토큰'))}" aria-label="${esc(T('남은 토큰'))}">${USAGE_ICON}</button>` : ''}${KEYS.map(([k], i) => `<button data-key="${i}" title="${esc(k)}">${esc(k)}</button>`).join('')}</div>
        <div class="chat-att" hidden></div>
        <form class="chat-in">
          <button type="button" class="pic" title="${T('사진·영상 붙이기')}"${a.on ? '' : ' disabled'}>${CLIP}</button>
          <input type="file" class="pick" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/quicktime,video/webm" multiple hidden>
          <textarea rows="1" placeholder="${!a.on ? T('꺼져 있어요 — 냥피스 타워에서 깨울 수 있어요') : T('메시지 보내기')}" maxlength="8000"${a.on ? '' : ' disabled'}></textarea>
          <button class="send" title="${T('보내기')}">${PAW}</button></form>`;
      grip(pn); headLine();
      const log = pn.querySelector('.chat-log'); log.scrollTop = log.scrollHeight; pull(id);
      pn.querySelector('[data-back]').onclick = () => { close(); if (ls.hidden) { ls.hidden = false; place(ls, 'list'); } render(); };
      pn.querySelector('[data-x]').onclick = () => { if (phone.matches) shut(); else close(); };
      maxWire(pn); const ib = pn.querySelector('[data-info]'); if (ib) ib.onclick = () => openSheet(id);
      const f = pn.querySelector('form'), inp = f.querySelector('textarea');
      if (!matchMedia('(pointer: coarse)').matches) inp.focus();
      inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } };
      const fail = () => log.insertAdjacentHTML('beforeend', `<div class="msg t"><div class="tl">⚠ ${T('보내지 못했어요')}</div></div>`);
      // the same as the Meowffice chat: the text is pasted, then Enter a moment later
      const send = (m) => api('api/mw/input', { tmux: id, data: m, paste: true }).then(({ ok }) => {
        if (!ok) return fail(); inp.value = '';
        // shown at once as a dimmed bubble, until the agent's own record has it (it showed up long after pressing Send)
        const one = { m, t: Date.now(), n: ((logs[id] || {}).items || []).length }; sent.push(one);
        const log = pn.querySelector('.chat-log'); if (log) { log.insertAdjacentHTML('beforeend', sentRow(one)); log.scrollTop = log.scrollHeight; }
        setTimeout(() => api('api/mw/input', { tmux: id, data: '\r' }).then(() => setTimeout(() => pull(id), 600)), 120);
      }).catch(fail);
      // pictures and videos, as the Meowffice chat sends them — chips above the box (✕ removes, 4 at most);
      // on Send each is uploaded to Meowffice on this same server (api/upload: png·jpeg·gif·webp ≤ 10 MB as base64 JSON,
      // api/upload-video: mp4·mov·webm ≤ 200 MB as the raw body) and the saved paths are pasted after the text.
      let att = [], upBusy = false;
      const row = pn.querySelector('.chat-att'), pick = pn.querySelector('.pick'), isVid = (fl) => /^video\//.test(fl.type);
      const note = (m) => { row.dataset.note = m || ''; attDraw(); };
      function attDraw() {
        att.forEach((x) => { if (!x.url && !x.rd && !isVid(x.file)) { x.rd = new FileReader(); x.rd.onload = () => { x.url = String(x.rd.result); attDraw(); }; x.rd.readAsDataURL(x.file); } });   // data: — this page's CSP has no blob: pictures
        row.hidden = !att.length && !row.dataset.note;
        row.innerHTML = att.map((x, i) => `<span class="chip">${x.url ? `<img src="${x.url}" alt="">` : '<i>▶</i>'}<button type="button" data-rm="${i}" aria-label="${T('빼기')}">✕</button></span>`).join('') + (row.dataset.note ? `<em>${esc(row.dataset.note)}</em>` : '');
        row.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { if (upBusy) return; att.splice(+b.dataset.rm, 1); note(''); });
      }
      pn.querySelector('.pic').onclick = () => { if (a.on && !upBusy) pick.click(); };
      const OKTYPE = /^(image\/(png|jpeg|gif|webp)|video\/(mp4|quicktime|webm))$/;
      const addFiles = (files) => {
        let msg = '';
        for (const fl of files) {
          if (att.length >= 4) { msg = T('4개까지 붙일 수 있어요'); break; }
          if (fl.size > (isVid(fl) ? 200 : 100) * 1024 * 1024) { msg = T(isVid(fl) ? '영상은 200MB 까지예요' : '사진은 100MB 까지예요'); continue; }
          att.push({ file: fl });
        }
        note(msg);
      };
      pick.onchange = () => { addFiles([...pick.files]); pick.value = ''; };
      // a screen capture pasted from the clipboard becomes a chip too (text pastes as usual)
      inp.onpaste = (e) => {
        const fs = [...((e.clipboardData || {}).items || [])].filter((x) => x.kind === 'file' && OKTYPE.test(x.type)).map((x) => x.getAsFile()).filter(Boolean);
        if (!fs.length || !a.on || upBusy) return;
        e.preventDefault(); addFiles(fs);
      };
      const b64 = (fl) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(fl); });
      const upVid = (fl, pct) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', '../meowffice/api/upload-video'); x.setRequestHeader('Content-Type', fl.type);
        x.upload.onprogress = (e) => { if (e.lengthComputable) pct(Math.round(100 * e.loaded / e.total)); };
        x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not JSON */ } if (x.status === 200 && j.path) ok(j.path); else no(new Error('up')); };
        x.onerror = x.onabort = () => no(new Error('up')); x.send(fl); });
      async function sendAll(m) {
        if (upBusy) return; upBusy = true; note(T('올리는 중…'));
        const paths = [];
        try {
          for (const x of att) {
            if (isVid(x.file)) { paths.push(await upVid(x.file, (p) => note(T('올리는 중…') + ' ' + p + '%'))); continue; }
            const { ok, d } = await api('../meowffice/api/upload', { name: x.file.name || 'image', type: x.file.type, data: await b64(x.file) });
            if (!ok || !d || !d.path) throw new Error('up');
            paths.push(d.path);
          }
        } catch { upBusy = false; return note(T('올리지 못했어요')); }   // the chips and the draft stay
        upBusy = false; att = []; note('');
        send([m, ...paths].filter(Boolean).join(' '));
      }
      f.onsubmit = (e) => { e.preventDefault(); const m = inp.value.trim(); if (!a.on) return; if (att.length) sendAll(m); else if (m) send(m); };
      const ub = pn.querySelector('[data-usage]'); if (ub) ub.onclick = () => { if (a.on) usageOpen(id, a.kind); };
      pn.querySelectorAll('[data-key]').forEach((b) => b.onclick = () => { if (a.on) api('api/mw/input', { tmux: id, data: KEYS[+b.dataset.key][1] }).then(() => setTimeout(() => pull(id), 600)); });
    }
    let usage = null;
    function usageDraw(rows, state) {
      let box = pn.querySelector('.musage');
      if (!box) { box = document.createElement('div'); box.className = 'musage'; (pn.querySelector('.chat-screen') || pn).append(box); }
      let g = null, h = `<div class="uh"><span>${esc(T('남은 토큰'))}</span><button type="button" data-ux>✕</button></div>`;
      for (const r of rows) {
        if (r.group && r.group !== g) { g = r.group; h += `<div class="ug">${esc(g)}</div>`; }
        const lv = r.left < 20 ? 'low' : r.left < 50 ? 'mid' : 'ok';
        h += `<div class="ur"><div class="un"><span>${esc(r.name)}</span><b>${r.left}%</b></div><div class="ub ${lv}"><i style="width:${Math.max(0, Math.min(100, r.left))}%"></i></div>${r.reset ? `<div class="ux">${esc(r.reset)}</div>` : ''}</div>`;
      }
      if (state === 'wait') h += `<div class="uw">${esc(T('읽는 중…'))}</div>`;
      if (state === 'fail') h += `<div class="uw">${esc(T('사용량 화면을 읽지 못했어요'))}</div>`;
      box.innerHTML = h; box.querySelector('[data-ux]').onclick = () => usageClose();
    }
    function usageClose() {
      const u = usage; usage = null; pn.querySelector('.musage')?.remove();
      if (u) { clearTimeout(u.timer); if (u.seen && !u.esc) api('api/mw/input', { tmux: u.id, data: '\x1b' }); }
    }
    function usageOpen(id, kind) {
      if (usage) return;
      const u = usage = { id, t0: Date.now(), rows: '', same: 0, seen: false, esc: false, timer: 0 };
      usageDraw([], 'wait');
      api('api/mw/input', { tmux: id, data: kind === 'codex' ? '/status' : '/usage' }).then(() => setTimeout(() => api('api/mw/input', { tmux: id, data: '\r' }), 120));
      const tick = () => {
        if (usage !== u) return;
        api('api/mw/screen?tmux=' + encodeURIComponent(id)).then(({ ok, d }) => {
          if (usage !== u || open !== id) return;
          const rows = ok ? usageParse(kind, d.lines || []) : [], key = JSON.stringify(rows);
          if (rows.length) {
            u.seen = true; u.same = key === u.rows ? u.same + 1 : 0; u.rows = key;
            if (u.same >= 1) { usageDraw(rows, 'done'); api('api/mw/input', { tmux: id, data: '\x1b' }); u.esc = true; return; }
            usageDraw(rows, 'wait');
          } else if (Date.now() - u.t0 > 15000) { usageDraw([], 'fail'); return; }
          u.timer = setTimeout(tick, 700);
        }).catch(() => { u.timer = setTimeout(tick, 700); });
      };
      u.timer = setTimeout(tick, 900);
    }
    return { id: open, pn, close, renderChat, tick: () => { headLine(); if (!pull.t) pull(open); } };
  }
  // ── info sheet (0.4.1 openAgent): big face, name, role, state pill, what they are doing, the last thing said
  function closeSheet() { sheet = null; document.getElementById('msheet')?.remove(); document.getElementById('msheet-back')?.remove(); }
  function openSheet(name) {
    closeSheet(); const a = byName(name); if (!a) return; sheet = name;
    const fc = window.MeoFace ? MeoFace(a) : null, [st] = STATE[a.state] || [''], last = a.said;
    const kind = { claude: 'Claude', agy: 'agy', codex: 'Codex', npc: T('안내 고양이') }[a.kind] || a.kind || '';
    const bk = document.createElement('div'); bk.id = 'msheet-back'; bk.onclick = closeSheet;
    const sh = document.createElement('div'); sh.id = 'msheet'; sh.className = 'ui';
    sh.innerHTML = `<div class="sh-head">${fc ? `<img class="big" src="${fc.toDataURL()}" alt="">` : ''}<div><h2><span data-nm>${esc(T(a.name))}</span>${a.real ? ` <button class="rn" data-rn title="${T('이름 바꾸기')}"${a.live ? '' : ' disabled'}>✎</button>` : ''}</h2>
        ${a.real && !a.live ? `<div class="sub rnno">${T('하네스가 꺼져 있어 이름을 바꿀 수 없다냥')}</div>` : ''}<div class="rnbox" data-rnbox hidden><input data-rnin maxlength="60" value="${esc(a.name)}"><button data-rnok>${T('바꾸기')}</button><div class="rnmsg" data-rnmsg></div></div>
        <div class="sub">${esc(T(a.role))}</div>
        <div class="sub"><span class="pill${a.on && a.state === 'work' ? ' working' : ''}">${a.on ? T('켜져 있음') : T('꺼져 있음')} · ${T(st)}</span>${kind} · ${esc(cityKo(a.city))}</div></div>
      <div class="sh-acts"><button class="chat-x" data-close title="${T('닫기')}" style="width:32px;height:30px;display:grid;place-items:center;border:2px solid #2a1a12;background:#f4efe6;color:#2a1a12;border-radius:8px;cursor:pointer">${ICO.x}</button></div></div>
      <div class="why">${esc(doingOf(a) ? `${cityKo(a.city)} · ${doingOf(a)}` : where(a))}</div>
      ${last ? `<h3>${T('마지막 대화')}</h3><div class="quote">${esc(last.slice(0, 400))}</div>` : ''}
      <div class="row"><button data-go>${T('지도에서 보기')}</button><button class="main" data-talk>${T('대화하기')}</button></div>`;
    document.body.append(bk, sh);
    sh.querySelector('[data-close]').onclick = closeSheet;
    sh.querySelector('[data-go]').onclick = () => { closeSheet(); go(a); };
    const rn = sh.querySelector('[data-rn]'), box = sh.querySelector('[data-rnbox]');
    if (rn) {   // a new name here = that harness's own /rename; only while the harness is up
      const inp = box.querySelector('[data-rnin]'), ok = box.querySelector('[data-rnok]'), msg = box.querySelector('[data-rnmsg]');
      const ERR = { off: '하네스가 꺼져 있어 이름을 바꿀 수 없다냥', busy: '지금 일하는 중이라 쉴 때 다시 해 달라냥', name: '이름은 1~60자, / 로 시작하면 안 된다냥' };
      rn.onclick = () => { box.hidden = !box.hidden; if (!box.hidden) { inp.focus(); inp.select(); } };
      const run = () => {
        const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v || v === a.name) { box.hidden = true; return; }
        ok.disabled = true; msg.textContent = T('바꾸는 중…');
        fetch('api/mw/rename', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tmux: a.id, name: v }) })
          .then((r) => r.json().catch(() => ({}))).then((d) => {
            ok.disabled = false;
            if (!d.ok) { msg.textContent = T(ERR[d.error] || '이름을 바꾸지 못했다냥'); return; }
            a.name = d.name; if (window.MeoNamed) MeoNamed(a.id, d.name);
            if (!ls.hidden) render(); const hb = wins[a.id] && wins[a.id].pn.querySelector('.chat-who b'); if (hb) hb.textContent = d.name; openSheet(name);
          }).catch(() => { ok.disabled = false; msg.textContent = T('이름을 바꾸지 못했다냥'); });
      };
      ok.onclick = run; inp.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); run(); } e.stopPropagation(); };
    }
    sh.querySelector('[data-talk]').onclick = () => { closeSheet(); openChat(name); };
  }

  // ── battery key (, as the Meowffice chat's): type /usage (Codex: /status) into its terminal, read the screen
  // until the bars stop changing, draw every limit as a bar here, then Esc once to close that screen (only if it showed).
  const SGR = /\x1b\[[0-9;?]*[A-Za-z]/g;
  function usageParse(kind, lines) {
    const L = lines.map((l) => String(l).replace(SGR, '').replace(/^[\s│|]+|[\s│|]+$/g, '')), out = []; let g = '';
    L.forEach((l, i) => {
      if (kind === 'agy') {
        if (/^[A-Z][A-Z &/]+MODELS$/.test(l)) g = l.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace('And', 'and').replace('Gpt', 'GPT');
        const m = /^(Weekly|Five Hour) Limit Remaining$/.exec(l); if (!m) return;
        let left = null, reset = '';
        for (const k of L.slice(i + 1, i + 3)) { const x = /\]\s*(\d+(?:\.\d+)?)%/.exec(k); if (x) left = +x[1]; const y = /(Refreshes in .+|Quota available)/.exec(k); if (y) reset = y[1].trim(); }
        if (left != null) out.push({ group: g, name: m[1] === 'Weekly' ? 'Weekly' : '5-hour', left, reset });
      } else if (kind === 'codex') {
        const m = /^(.+?):\s*\[[^\]]*\]\s*(\d+(?:\.\d+)?)% left(?:\s*\(resets (.+)\))?/.exec(l);
        const w = !m || m[3] ? null : /^\(?resets ([^)]+)\)?$/i.exec(L[i + 1] || '');
        if (m) out.push({ group: '', name: m[1].trim(), left: +m[2], reset: m[3] || w ? 'Resets ' + (m[3] || w[1]) : '' });
      } else {
        if (!/^Current (session|week)/.test(l)) return;
        let used = null, reset = '';
        for (const k of L.slice(i + 1, i + 4)) { const x = /(\d+(?:\.\d+)?)% used/.exec(k); if (x) used = +x[1]; const y = /^Resets (.+)$/.exec(k); if (y) reset = y[1]; }
        if (used != null) out.push({ group: '', name: l, left: Math.round((100 - used) * 10) / 10, reset });
      }
    });
    return out;
  }
  // a picture opens big over everything; a tap or Esc closes it
  document.addEventListener('click', (e) => {
    const im = e.target.closest && e.target.closest('.mimg'); if (!im) return;
    const bx = document.createElement('div'); bx.className = 'mbig'; bx.innerHTML = `<img src="${im.getAttribute('src')}" alt=""><div class="mzoom"><button type="button" data-n="-1" title="◀">‹</button><button type="button" data-z="-1">−</button><span></span><button type="button" data-z="1">+</button><button type="button" data-n="1" title="▶">›</button><button type="button" data-dl="1" title="↓">⤓</button></div>`;
    // ‹ › : the other pictures of the same chat window (also ← →), ⤓ : save the one shown
    const all = [...(im.closest('.msgrc, #msgr') || document).querySelectorAll('.mimg')]; let at = all.indexOf(im);
    const go = (d) => { const j = at + d; if (j < 0 || j >= all.length) return; at = j; big.classList.remove('zoom'); big.style.width = ''; big.src = all[j].getAttribute('src'); nav(); };
    const nav = () => bx.querySelectorAll('[data-n]').forEach((b) => { const j = at + +b.dataset.n; b.disabled = j < 0 || j >= all.length; });
    const save = () => { const u = big.getAttribute('src'), a = document.createElement('a'); let nm = 'image.png'; try { const q = new URL(u, location.href); nm = (q.searchParams.get('path') || q.searchParams.get('p') || q.pathname).split('/').pop() || nm; } catch (e) {} a.href = u; a.download = nm; document.body.append(a); a.click(); a.remove(); };
    // − / + : 25% smaller or larger than what is shown now (10% … 800% of the real size), same as the Meowffice chat viewer
    const big = bx.querySelector('img'), zl = bx.querySelector('.mzoom span'), pct = () => { if (big.naturalWidth) zl.textContent = Math.round(big.getBoundingClientRect().width / big.naturalWidth * 100) + '%'; };
    big.addEventListener('load', pct);
    const zoom = (d) => { if (!big.naturalWidth) return; const now = big.getBoundingClientRect().width / big.naturalWidth, z = Math.min(8, Math.max(0.1, d > 0 ? now * 1.25 : now / 1.25)); big.classList.add('zoom'); big.style.width = Math.max(16, Math.round(big.naturalWidth * z)) + 'px'; pct(); };
    const shut = () => { bx.remove(); removeEventListener('keydown', key, true); };
    const key = (k) => { if (k.key === 'Escape') { k.stopPropagation(); shut(); } else if (k.key === 'ArrowLeft') go(-1); else if (k.key === 'ArrowRight') go(1); };
    bx.onclick = (ev) => { const b = ev.target.closest('[data-z]'); if (b) { zoom(+b.dataset.z); return; } const n = ev.target.closest('[data-n]'); if (n) { go(+n.dataset.n); return; } if (ev.target.closest('[data-dl]')) { save(); return; } if (ev.target.closest('.mzoom')) return; shut(); };
    addEventListener('keydown', key, true); document.body.appendChild(bx); pct(); nav();
  });
})();
