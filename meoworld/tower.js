// Meowffice tower, inside (냥피스 타워 안) — Meoworld's own tower, unlike the 0.4.x floors: four rooms,
// 컨트롤룸 on top, 회의실, 봇 오피스, and the concierge's lobby. The meeting room is a video call:
// a 3×3 wall of screens, and when the meeting starts each agent joins from wherever it is right now (its landmark in its
// city, its bed at home, the beach it is visiting…), drawn as that place behind it.
// #/tower = the building in cross-section, #/tower/meet = the meeting room.
(function () {
  const ROOMS = [   // top to bottom — Meoworld's tower is its own, not the 0.4.x floors
    { id: 'ctrl', ko: '컨트롤룸', sub: '서버·봇 상황판', note: '벽 가득 화면. 서버와 봇이 잘 도는지 한눈에 보는 곳이냥.' },
    { id: 'meet', ko: '회의실', sub: '화상 회의', note: '벽에 화면 9칸. 회의를 열면 고양이들이 지금 있는 곳에서 들어온다냥.' },
    { id: 'bots', ko: '봇 오피스', sub: '봇들의 책상', note: '에이전트가 만든 봇들이 책상에서 일하는 곳이냥.' },
    { id: 'lobby', ko: '컨시어지', sub: '안내 데스크', note: '컨시어지가 손님을 맞고, 고양이들을 세계 곳곳으로 보낸다냥.' },
  ];
  const CATP = ['X.....X', 'XX...XX', 'XXXXXXX', 'X.XXX.X', 'XXXXXXX', '.XXXXX.'];
  const FH = 64, BW = 300, TOPY = 40;   // floor height, building width, roof top (logical px)
  let cv, g, tagEl, bar, raf = 0, view = null, s = 1, ox = 0, oy = 0, meet = null, hover = -1;
  const $ = (id) => document.getElementById(id);
  const cityOf = (id) => CITIES.find((c) => c.id === id) || {};
  const pix = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  function cat(x, y, col, n = 1, face = true) {
    const fc = col && typeof col === 'object' && window.MeoFace ? MeoFace(col) : null;   // an agent: its real Meowffice face
    if (fc) { g.imageSmoothingEnabled = false; g.drawImage(fc, x - n / 2, y + n / 2, 8 * n, 5.5 * n); return; }
    if (col && typeof col === 'object') col = col.color || '#ccc';
    g.fillStyle = col; CATP.forEach((r, j) => [...r].forEach((ch, i) => ch === 'X' && g.fillRect(x + i * n, y + j * n, n, n)));
    if (face && n >= 2) { g.fillStyle = '#1c1430'; g.fillRect(x + 2 * n, y + 3 * n, n, n); g.fillRect(x + 4 * n, y + 3 * n, n, n); }
  }

  function el() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.id = 'towercv'; g = cv.getContext('2d');
    tagEl = document.createElement('div'); tagEl.id = 'towertags';
    bar = document.createElement('div'); bar.id = 'towerbar'; bar.className = 'ui';
    document.body.append(cv, tagEl, bar);
    cv.addEventListener('mousemove', (e) => { hover = floorAt(e); cv.style.cursor = hover >= 0 ? 'pointer' : ''; });
    cv.addEventListener('click', (e) => { const f = floorAt(e); if (f < 0) return; if (ROOMS[f].id === 'meet') location.hash = '#/tower/meet'; else note(f); });
    addEventListener('resize', () => view && fit());
  }
  function floorAt(e) {
    if (view !== 'bldg') return -1; const x = e.clientX / s - ox, y = e.clientY / s - oy;
    if (x < 0 || x > BW) return -1; const f = Math.floor((y - TOPY - 20) / FH); return f >= 0 && f < ROOMS.length ? f : -1;
  }
  function fit() {
    const W = innerWidth, H = innerHeight, dpr = devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const lw = view === 'meet' ? 480 : BW + 80, lh = view === 'meet' ? 300 : TOPY + 20 + FH * ROOMS.length + 40;
    s = Math.max(1, Math.floor(Math.min(W / lw, (H - 90) / lh) * 2) / 2);
    ox = (W / s - (view === 'meet' ? 480 : BW)) / 2; oy = Math.max(48 / s, (H / s - lh) / 2 + 10 / s);
    tagEl.style.fontSize = 12 * Math.max(1, Math.round(s / 2)) + 'px';
  }
  let tags = [];
  const tag = (x, y, html, cls = '') => tags.push({ x, y, html, cls });
  function syncTags() {
    const kids = tagEl.children;
    tags.forEach((q, i) => { let d = kids[i]; if (!d) { d = document.createElement('div'); tagEl.append(d); }
      d.className = 'ttag ' + q.cls; if (d._h !== q.html) { d.innerHTML = q.html; d._h = q.html; }
      d.style.left = (q.x + ox) * s + 'px'; d.style.top = (q.y + oy) * s + 'px'; d.hidden = false; });
    for (let i = tags.length; i < kids.length; i++) kids[i].hidden = true;
  }
  function note(f) {
    const r = ROOMS[f];
    bar.innerHTML = `<b>${T(r.ko)}</b> <span>${T(r.sub)}</span><div>${T(r.note)}</div>` + barBtns();
    wire();
  }
  const barBtns = () => view === 'meet'
    ? `<div class="tb"><button class="btn ${meet ? '' : 'main'}" id="tmeet">${meet ? T('회의 끝내기') : T('회의 시작')}</button><button class="btn" id="tup">${T('◀ 타워로')}</button></div>`
    : `<div class="tb"><button class="btn main" id="tgo">${T('회의실 들어가기')}</button><button class="btn" id="tout">${T('◀ 서울 지도로')}</button></div>`;
  function wire() {
    if ($('tgo')) $('tgo').onclick = () => { location.hash = '#/tower/meet'; };
    if ($('tout')) $('tout').onclick = () => { location.hash = '#/city/' + (window.MeoTower || 'seoul'); };
    if ($('tup')) $('tup').onclick = () => { location.hash = '#/tower'; };
    if ($('tmeet')) $('tmeet').onclick = () => { meet ? endMeet() : startMeet(); };
  }

  // ── the building in cross-section
  function drawBldg(t) {
    const W = cv.width / s, H = cv.height / s;
    const hr = (new Date().getUTCHours() + 9) % 24, night = hr < 6 || hr >= 19;   // Seoul time
    const sk = g.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, night ? '#0b1030' : '#7fb6ff'); sk.addColorStop(1, night ? '#27305e' : '#d8ecff');
    g.fillStyle = sk; g.fillRect(-ox, -oy, W, H);
    if (night) for (let i = 0; i < 60; i++) pix(-ox + ((i * 97) % W), -oy + ((i * 53) % (H * .5)), 1, 1, '#fff');
    // the city behind
    for (let i = -8; i < 16; i++) { const bx = i * 34 - 20, bh = 60 + ((i * 37) % 70 + 70) % 70; pix(bx, TOPY + 20 + FH * ROOMS.length - bh, 30, bh + 40, night ? '#1a2148' : '#a9bfd8');
      for (let y = TOPY + 26 + FH * ROOMS.length - bh; y < TOPY + 20 + FH * ROOMS.length; y += 7) for (let x = bx + 4; x < bx + 26; x += 6) if ((x * 7 + y * 3) % 5 < 2) pix(x, y, 2, 3, night ? '#ffd86a' : '#e8f2ff'); }
    const gy = TOPY + 20 + FH * ROOMS.length;
    pix(-ox, gy, W, H, '#5a5f6e'); pix(-ox, gy, W, 3, '#8a8f9e'); pix(-ox, gy + 14, W, 2, '#ffd84a');
    // roof: sign and antenna
    pix(-6, TOPY + 14, BW + 12, 6, '#2a1a12'); pix(BW / 2 - 1, TOPY - 26, 2, 40, '#8890a8'); pix(BW / 2 - 2, TOPY - 30, 4, 4, Math.sin(t * 3) > 0 ? '#ff5a5a' : '#7a2a2a');
    pix(BW / 2 - 60, TOPY - 4, 120, 18, '#ffd84a'); pix(BW / 2 - 60, TOPY + 12, 120, 2, '#c9971c');
    tag(BW / 2, TOPY + 5, 'MEOWFFICE', 'logo');
    ROOMS.forEach((r, i) => drawFloor(r, i, TOPY + 20 + i * FH, t, night));
    // frame
    pix(-6, TOPY + 20, 6, FH * ROOMS.length, '#3b4a7a'); pix(BW, TOPY + 20, 6, FH * ROOMS.length, '#3b4a7a');
  }
  function drawFloor(r, i, y, t, night) {
    const lit = hover === i;
    pix(0, y, BW, FH, lit ? '#3a4880' : '#2a3566'); pix(0, y + FH - 5, BW, 5, '#151c3c'); pix(0, y, BW, 2, '#151c3c');
    pix(0, y + FH - 7, BW, 2, '#7a5a3a');   // floor boards
    const fy = y + FH - 7;
    if (r.id === 'ctrl') {   // a wall of status screens, a long console, two chairs
      for (let k = 0; k < 12; k++) { const sx = 14 + (k % 6) * 46, sy = y + 6 + Math.floor(k / 6) * 17;
        pix(sx, sy, 42, 15, '#05070f'); pix(sx + 1, sy + 1, 40, 13, '#0e1a30');
        for (let b = 0; b < 6; b++) { const hgt = 2 + Math.floor((Math.sin(t * 1.3 + k * 1.7 + b) + 1) * 4); pix(sx + 4 + b * 6, sy + 13 - hgt, 4, hgt, (k * 5 + b) % 11 ? '#5ad08a' : '#ff6a5a'); } }
      pix(40, fy - 14, 220, 6, '#3b4a7a'); pix(40, fy - 14, 220, 2, '#5a6aa0'); pix(50, fy - 8, 4, 8, '#24305e'); pix(246, fy - 8, 4, 8, '#24305e');
      for (let k = 0; k < 7; k++) pix(56 + k * 30, fy - 16, 6, 2, (Math.floor(t * 2 + k) % 3) ? '#4af' : '#ffd84a');
      pix(100, fy - 12, 12, 10, '#24305e'); pix(190, fy - 12, 12, 10, '#24305e');
    } else if (r.id === 'meet') {   // the 3×3 wall, table, chairs
      for (let k = 0; k < 9; k++) { const sx = 110 + (k % 3) * 28, sy = y + 6 + Math.floor(k / 3) * 15;
        pix(sx, sy, 26, 13, '#05070f'); pix(sx + 1, sy + 1, 24, 11, meet ? ['#3a6aa8', '#5a3a6a', '#2a6a4a', '#7a5a2a'][k % 4] : '#141a30');
        if (meet) cat(sx + 9, sy + 4, meet.p[k] || '#ccc', 1, false); }
      pix(60, fy - 12, 190, 4, '#6a4a32'); pix(70, fy - 8, 4, 8, '#4a3020'); pix(236, fy - 8, 4, 8, '#4a3020');
      for (let k = 0; k < 6; k++) pix(72 + k * 30, fy - 18, 10, 6, '#24305e');
    } else if (r.id === 'lib') {   // shelves and a ladder, a reading cat
      for (let k = 0; k < 6; k++) { const sx = 14 + k * 46; pix(sx, y + 8, 40, FH - 17, '#5a3a24');
        for (let row = 0; row < 4; row++) for (let b = 0; b < 9; b++) pix(sx + 2 + b * 4, y + 10 + row * 11, 3, 9 - ((b + row + k) % 3), ['#c8584a', '#4a7ac8', '#e8c85a', '#5aa86a', '#a86ac8'][(b * 3 + row + k) % 5]); }
      pix(200, y + 6, 2, FH - 13, '#a07a4a'); pix(212, y + 6, 2, FH - 13, '#a07a4a'); for (let k = 0; k < 6; k++) pix(200, y + 10 + k * 8, 14, 1, '#a07a4a');
    } else if (r.id === 'bots') {   // little bots at desks, screens blinking
      const n = 7;
      for (let k = 0; k < n; k++) { const bx = 14 + k * 40, by = fy - 12;
        pix(bx, by, 34, 4, '#8a6a42'); pix(bx + 2, by + 4, 3, 8, '#6a4a2a'); pix(bx + 29, by + 4, 3, 8, '#6a4a2a');   // desk
        pix(bx + 18, by - 13, 14, 10, '#c8d0e0'); pix(bx + 19, by - 12, 12, 8, (Math.floor(t * 1.5 + k) % 4) ? '#1a3a5a' : '#2a5a3a');   // monitor
        for (let l = 0; l < 3; l++) pix(bx + 20, by - 11 + l * 2, 3 + ((k + l + Math.floor(t * 3)) % 7), 1, '#9be37d');
        const hop = Math.floor(t * 4 + k) % 6 === 0 ? 1 : 0;   // the bot, typing
        pix(bx + 4, by - 12 - hop, 12, 10, '#b8c4d8'); pix(bx + 6, by - 9 - hop, 2, 2, '#4af'); pix(bx + 12, by - 9 - hop, 2, 2, '#4af');
        pix(bx + 9, by - 16 - hop, 2, 4, '#8890a8'); pix(bx + 8, by - 17 - hop, 4, 2, (Math.floor(t * 3 + k * 2) % 4) ? '#9be37d' : '#ffd84a'); }
    } else {   // lobby: glass doors, reception desk, plants, the concierge
      pix(10, y + 10, 50, FH - 17, '#9fd0ff55'); pix(34, y + 10, 2, FH - 17, '#c8d0e0'); pix(10, y + 10, 50, 2, '#c8d0e0');
      pix(130, fy - 18, 90, 18, '#ffd84a'); pix(130, fy - 18, 90, 3, '#fff1a6'); pix(130, fy - 3, 90, 3, '#c9971c');
      pix(250, fy - 14, 10, 14, '#7a4a2a'); pix(244, fy - 30, 22, 18, '#3f9a5a'); pix(80, fy - 14, 10, 14, '#7a4a2a'); pix(74, fy - 30, 22, 18, '#3f9a5a');
    }
    // who is here (tower staff): the concierge at the desk, the office manager walking floor to floor
    for (const a of AGENTS.filter((a) => a.at === '냥피스 타워')) {
      const isC = a.name === '컨시어지', fl = isC ? 3 : [2, 1, 0][Math.floor(t / 9) % 3];
      if (fl !== i) continue;
      const x = isC ? 168 : 40 + ((t * 18) % (BW - 80)), bob = Math.sin(t * 6) > 0 ? 1 : 0;
      cat(Math.round(x), fy - 12 - (isC ? 16 : 0) - bob, a, 2);
      tag(x + 7, fy - (isC ? 34 : 18), `<b>${T(a.name)}</b>`, 'who');
    }
    tag(-14, y + FH / 2, `<b>${T(r.ko)}</b><i>${T(r.sub)}</i>`, 'room');
  }

  // ── the meeting room: a wall of 3×3 screens
  function placeOf(a) {
    const live = (window.MeoCats || []).find((c) => c.a === a), c = cityOf(a.city);
    let markName = a.at, type = '';
    const FUN = ['park', 'beach', 'market', 'stadium', 'wheel', 'museum', 'statue', 'mountain'];
    if (live && live.k) markName = live.k.name;
    else if (a.state === 'play' || a.state === 'trip') { const f = (c.map && c.map.marks || []).filter((m) => FUN.includes(m[1])); if (f.length) markName = f[a.name.length % f.length][0]; }
    const mk = (c.map && c.map.marks || []).find((m) => m[0] === markName); if (mk) type = mk[1];
    const hr = (new Date().getUTCHours() + Math.round((c.lon || 0) / 15) + 48) % 24;
    return { city: T(c.ko || a.city), mark: markName, type, hr, night: hr < 6 || hr >= 19 };
  }
  function startMeet() {
    meet = { t0: performance.now() / 1000, p: [...AGENTS.slice(0, 8), { name: '나', color: '#ffd84a', me: true }], talk: 0, line: '' };
    bar.innerHTML = `<b>${T('회의실')}</b> <span>${T('화상 회의 · 9명 연결 중…')}</span>` + barBtns(); wire();
    setTimeout(() => { if (meet) { bar.querySelector('span').textContent = T('화상 회의 · 9명 참석'); } }, 9 * 350);
  }
  function endMeet() { meet = null; bar.innerHTML = `<b>${T('회의실')}</b> <span>${T('화상 회의')}</span><div>${T('회의를 열면 고양이들이 지금 있는 곳에서 들어온다냥.')}</div>` + barBtns(); wire(); }
  const LINES = { work: ['지금 {m}에서 일하는 중이냥', '이번 주 할 일 거의 끝났다냥', '{c}는 지금 {h}시다냥'], nap: ['(하품) 잠깐 졸았다냥…', '집에서 들어왔다냥, 잠옷 바람이냥'],
    sleep: ['…zZ (자는 중)'], play: ['놀다가 잠깐 들어왔다냥!', '{m} 날씨 좋다냥'], trip: ['{c} 여행 중! 배경 보이냥?', '여기 {m}이냥 🏖'] };
  function drawMeet(t) {
    const W = cv.width / s, H = cv.height / s;
    pix(-ox, -oy, W, H, '#1b1f3a');
    pix(-ox, 0, W, 240, '#2b3462'); for (let x = -ox; x < W; x += 24) pix(x, 0, 1, 240, '#323c70');   // wall panels
    pix(-ox, 240, W, H, '#5a3e2a'); for (let x = -ox; x < W; x += 30) pix(x, 240, 1, 80, '#4a3020');   // floor
    pix(-ox, 238, W, 3, '#151c3c');
    // the screen wall: 3×3, each 148×74 with bezels
    pix(10, 4, 460, 236, '#05070f');
    const Tm = meet ? t - meet.t0 : 0;
    if (meet && Math.floor(Tm / 4) !== meet.tk) { meet.tk = Math.floor(Tm / 4); meet.talk = (meet.talk + 1 + Math.floor((Tm * 7) % 3)) % 8; }
    for (let k = 0; k < 9; k++) {
      const x = 14 + (k % 3) * 152, y = 8 + Math.floor(k / 3) * 77, w = 148, h = 74;
      const p = meet && meet.p[k], on = p && Tm > k * .35;
      if (!on) { pix(x, y, w, h, '#0c1124'); if (meet) tag(x + w / 2, y + h / 2 - 6, T('연결 중…'), 'dim'); else if (k === 4) tag(x + w / 2, y + h / 2 - 6, T('회의 대기 중'), 'dim'); continue; }
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (p.me) drawMe(x, y, w, h, t); else drawTile(p, x, y, w, h, t, k === meet.talk);
      g.restore();
      const speak = !p.me && k === meet.talk && p.state !== 'sleep';
      if (speak) { g.strokeStyle = '#9be37d'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); }
      const pl = p.me ? null : placeOf(p);
      tag(x + 4, y + h - 3, `<b>${T(p.name)}</b>${pl ? ` <i>📍${pl.city} · ${p.state === 'nap' || p.state === 'sleep' ? T('집') : T(pl.mark)}</i>` : ''}${p.me ? '' : speak ? ' 🎙' : ' 🔇'}`, 'nm');
      if (speak) { const ls = LINES[p.state] || LINES.work, ln = T(ls[meet.tk % ls.length], { m: T(pl.mark), c: pl.city, h: pl.hr });
        tag(x + w / 2, y + 4, ln, 'say'); }
    }
    // the table in front, empty chairs (everyone is remote), a camera on top of the wall
    pix(60, 262, 360, 10, '#6a4a32'); pix(60, 262, 360, 2, '#8a6a4a'); pix(80, 272, 6, 26, '#4a3020'); pix(394, 272, 6, 26, '#4a3020');
    for (let k = 0; k < 7; k++) { pix(80 + k * 50, 248, 20, 14, '#24305e'); pix(80 + k * 50, 246, 20, 3, '#3b4a7a'); }
    pix(236, 0, 8, 4, '#222'); pix(239, 1, 2, 2, meet ? '#ff5a5a' : '#444');
  }
  function drawMe(x, y, w, h, t) {
    const g2 = g.createLinearGradient(0, y, 0, y + h); g2.addColorStop(0, '#2a3566'); g2.addColorStop(1, '#151c3c'); g.fillStyle = g2; g.fillRect(x, y, w, h);
    pix(x + 90, y + 8, 50, 28, '#0e1640'); pix(x + 114, y + 8, 2, 28, '#151c3c');   // the boss room window
    pix(x, y + h - 16, w, 16, '#6a4a32');
    cat(x + w / 2 - 14, y + h - 42 + (Math.sin(t * 2) > .8 ? 1 : 0), '#ffd84a', 4);
  }
  function drawTile(a, x, y, w, h, t, talking) {
    const pl = placeOf(a), st = a.state, home = st === 'nap' || st === 'sleep';
    if (home) {   // at home: a bedroom, moonlit or sunny, the cat in bed
      pix(x, y, w, h, pl.night || st === 'sleep' ? '#1d2140' : '#6a5a8a'); pix(x, y + h - 20, w, 20, '#5a3e2a');
      pix(x + 14, y + 10, 30, 24, pl.night ? '#0b1030' : '#9fd0ff'); pix(x + 28, y + 10, 2, 24, '#3a2a4a'); if (pl.night) pix(x + 20, y + 14, 5, 5, '#fff1a6');
      pix(x + 60, y + h - 34, 70, 16, '#e8e0f0'); pix(x + 60, y + h - 38, 14, 20, '#8a5a3a'); pix(x + 80, y + h - 34, 50, 10, a.color + '');
      pix(x + 64, y + h - 42, 16, 8, '#fff');
      cat(x + 66, y + h - 48 + (Math.sin(t * 1.5) > 0 ? 1 : 0), a, 2, st !== 'sleep');
      if (st === 'sleep' || Math.sin(t) > 0) { const zt = (t * .8) % 2; g.fillStyle = `rgba(255,255,255,${1 - zt / 2})`; g.font = '700 10px monospace'; g.fillText('z', x + 86 + zt * 6, y + h - 46 - zt * 10); }
      return;
    }
    // out and about: the sky at that city's hour, and the kind of place behind
    const sky = pl.hr < 5 || pl.hr >= 20 ? ['#0b1030', '#26305e'] : pl.hr < 7 ? ['#3a3a7a', '#f0a070'] : pl.hr >= 17 ? ['#4a4a9a', '#ffa86a'] : ['#6fb0ff', '#d8ecff'];
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); g.fillStyle = gr; g.fillRect(x, y, w, h);
    const dark = pl.hr < 6 || pl.hr >= 19, ground = y + h - 14, ty = pl.type;
    if (ty === 'beach' || st === 'trip') { pix(x, ground - 14, w, 14, dark ? '#1a3a6a' : '#3a8ad8'); for (let k = 0; k < w; k += 9) pix(x + ((k + t * 10) % w), ground - 10, 5, 1, '#cfe8ff');
      pix(x, ground, w, 14, '#e8d29a'); pix(x + 18, ground - 30, 3, 30, '#8a5a3a'); pix(x + 8, ground - 34, 24, 6, '#3f9a5a'); pix(x + w - 40, ground - 22, 28, 4, '#ff6a6a'); pix(x + w - 27, ground - 18, 2, 18, '#ddd'); }
    else if (ty === 'park' || ty === 'mountain' || st === 'play') { pix(x, ground, w, 14, '#4a9a4a'); for (let k = 0; k < 6; k++) { const tx = x + 6 + k * 26; pix(tx + 4, ground - 12, 4, 12, '#6a4228'); pix(tx, ground - 26, 13, 15, dark ? '#1f5a3a' : '#3f9a5a'); } }
    else if (ty === 'stadium') { pix(x, y + 20, w, 34, '#3a3a5a'); for (let r = 0; r < 4; r++) for (let k = 0; k < w; k += 4) pix(x + k, y + 22 + r * 8, 2, 3, ['#ff5a5a', '#fff', '#4a8aff', '#ffd84a'][(k + r * 3) % 4]);
      pix(x, ground, w, 14, '#3a9a4a'); pix(x + 6, y + 4, 3, 16, '#888'); pix(x + 2, y + 2, 11, 4, '#fff1a6'); }
    else { // a street of the city with its landmark rising behind
      const tall = ty === 'tower' || ty === 'hq' || ty === 'skyscraper';
      for (let k = 0; k < 8; k++) { const bh = 18 + ((k * 13) % 24), bx = x + k * 20 - 4; pix(bx, ground - bh, 18, bh, dark ? '#1f2850' : '#8fa8c8');
        for (let yy = ground - bh + 3; yy < ground - 2; yy += 5) for (let xx = bx + 3; xx < bx + 15; xx += 5) if ((xx + yy) % 3) pix(xx, yy, 2, 2, dark ? '#ffd86a' : '#dfeaff'); }
      if (tall) { pix(x + w - 36, y + 6, 10, ground - y - 6, dark ? '#2a3466' : '#b8c8e0'); pix(x + w - 33, y, 4, 8, '#ddd'); }
      else if (ty === 'temple' || ty === 'palace') { pix(x + w - 60, ground - 26, 50, 26, '#a84a3a'); pix(x + w - 66, ground - 34, 62, 8, '#3a3a4a'); pix(x + w - 62, ground - 38, 54, 4, '#3a3a4a'); }
      pix(x, ground, w, 14, '#6a6e7e'); pix(x, ground + 6, w, 1, '#ffd84a');
    }
    // the cat, big, at the camera; mouth moves while talking
    const bob = Math.sin(t * 2 + a.name.length) > .7 ? 1 : 0;
    cat(x + w / 2 - 14, y + h - 40 - bob, a, 4);
    if (talking && Math.floor(t * 8) % 2) pix(x + w / 2 - 2, y + h - 40 - bob + 18, 4, 2, '#1c1430');
  }

  function frame(ts) {
    const t = ts / 1000; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    const dpr = devicePixelRatio || 1; g.setTransform(s * dpr, 0, 0, s * dpr, ox * s * dpr, oy * s * dpr);
    tags = []; if (view === 'meet') drawMeet(t); else drawBldg(t); syncTags();
    raf = requestAnimationFrame(frame);
  }
  addEventListener('meolang', () => { if (!view) return; if (view === 'meet') { if (!meet) endMeet(); else { bar.innerHTML = `<b>${T('회의실')}</b> <span>${T('화상 회의 · 9명 참석')}</span>` + barBtns(); wire(); } } else { bar.innerHTML = `<b>${T('냥피스 타워')}</b> <span>${T('층을 누르면 안내 · 회의실은 들어가기')}</span>` + barBtns(); wire(); } });
  window.Tower = {
    open(which) {
      el(); const v = which === 'meet' ? 'meet' : 'bldg', same = view === v; view = v;
      cv.hidden = tagEl.hidden = bar.hidden = false; document.body.classList.add('intower'); fit();
      if (!same) { if (v === 'meet') endMeet(); else { meet = null; bar.innerHTML = `<b>${T('냥피스 타워')}</b> <span>${T('층을 누르면 안내 · 회의실은 들어가기')}</span>` + barBtns(); wire(); } }
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    },
    close() { if (!cv) return; view = null; meet = null; cancelAnimationFrame(raf); cv.hidden = tagEl.hidden = bar.hidden = true; document.body.classList.remove('intower'); },
  };
})();
