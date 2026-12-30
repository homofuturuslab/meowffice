/* football.js — the matches at the two Seoul stadiums for the Meoworld street view (football at 서울월드컵경기장,
 * baseball at 잠실야구장, which has its own block at the end).
 * Eleven-a-side shrunk to five plus a keeper each: cats in kits chase one ball, pass, shoot and score; the
 * scoreboard counts the goals and the match clock; supporters jump in the stands (home red-black, away end on the right).
 * Opponents change by the day. Exposes window.MeoBall = { setup, frame }.
 */
(() => {
  const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const HOME = { name: '서울', a: '#c8262a', b: '#1a1a1e', s: '#1a1a1e' };
  const AWAY = [{ name: '대전', a: '#7a1f4a', s: '#2f6a4a' }, { name: '부산', a: '#f4f4f4', s: '#c8262a', c: '#c8262a' }, { name: '대구', a: '#7fc4ec', s: '#1f3a6a' },
    { name: '울산', a: '#2f5aa8', s: '#2f5aa8', c: '#f2c230' }, { name: '전북', a: '#2f8f4a', s: '#2f8f4a' }, { name: '포항', a: '#f4f4f4', s: '#f4f4f4', c: '#c8262a' },
    { name: '인천', a: '#2a4a9a', b: '#1a1a1e', s: '#1a1a1e' }, { name: '강원', a: '#f28c28', s: '#f28c28', c: '#1f3a6a' }];
  // London: the Premier League clubs (home kit colours only — no badges) and England at Wembley
  const PLC = { '아스널': { name: '아스널', en: 'ARS', a: '#d8262a', c: '#f4f4f4', s: '#f4f4f4' }, '첼시': { name: '첼시', en: 'CHE', a: '#1f4aa8', s: '#1f4aa8' },
    '토트넘': { name: '토트넘', en: 'TOT', a: '#f4f4f4', s: '#1a2a5a', c: '#1a2a5a' }, '웨스트햄': { name: '웨스트햄', en: 'WHU', a: '#7a2438', c: '#7fc4ec', s: '#f4f4f4' },
    '풀럼': { name: '풀럼', en: 'FUL', a: '#f4f4f4', s: '#1a1a1e', c: '#1a1a1e' }, '팰리스': { name: '팰리스', en: 'CRY', a: '#1f4aa8', b: '#c8262a', s: '#1f4aa8' },
    '브렌트퍼드': { name: '브렌트퍼드', en: 'BRE', a: '#d8262a', b: '#f4f4f4', s: '#1a1a1e' }, '리버풀': { name: '리버풀', en: 'LIV', a: '#c8102e', s: '#c8102e' },
    '맨시티': { name: '맨시티', en: 'MCI', a: '#7fc4ec', s: '#f4f4f4' }, '맨유': { name: '맨유', en: 'MUN', a: '#da291c', s: '#f4f4f4', c: '#1a1a1e' },
    '뉴캐슬': { name: '뉴캐슬', en: 'NEW', a: '#f4f4f4', b: '#1a1a1e', s: '#1a1a1e' }, '에버턴': { name: '에버턴', en: 'EVE', a: '#2a4aa8', s: '#f4f4f4' },
    '빌라': { name: '빌라', en: 'AVL', a: '#7a2438', c: '#9ad0f0', s: '#f4f4f4' }, '브라이턴': { name: '브라이턴', en: 'BHA', a: '#2f6ac8', b: '#f4f4f4', s: '#2f6ac8' },
    '울버햄튼': { name: '울버햄튼', en: 'WOL', a: '#f2a228', s: '#1a1a1e', c: '#1a1a1e' }, '노팅엄': { name: '노팅엄', en: 'NFO', a: '#c8262a', s: '#f4f4f4' } };
  const NAT = { '잉글랜드': { name: '잉글랜드', en: 'ENG', a: '#f4f4f4', s: '#1a2a5a', c: '#c8262a' } };
  const NATAWAY = [{ name: '독일', en: 'GER', a: '#f4f4f4', s: '#1a1a1e', c: '#1a1a1e' }, { name: '프랑스', en: 'FRA', a: '#1f2a6a', s: '#f4f4f4' }, { name: '스페인', en: 'ESP', a: '#c8262a', s: '#1f2a6a', c: '#f2c230' },
    { name: '브라질', en: 'BRA', a: '#f2d230', s: '#2f5aa8', c: '#2f8f4a' }, { name: '한국', en: 'KOR', a: '#d8262a', s: '#1a1a1e' }, { name: '이탈리아', en: 'ITA', a: '#2f5aa8', s: '#f4f4f4' }];
  function teams(club, day) {
    if (!club) return [HOME, AWAY[day % AWAY.length]];
    if (club.league === 'NAT') return [NAT[club.home], NATAWAY[day % NATAWAY.length]];
    if (club.league === 'NBA') return [NBA[club.home], NBAAWAY[day % NBAAWAY.length]];
    if (club.league === 'NHL') return [NHL[club.home], NHLAWAY[day % NHLAWAY.length]];
    // a ground that brings its own clubs (land/<city>.js): teams[0] is at home, the rest take turns by the day
    if (club.league === 'LOC') return [club.teams[0], club.teams[1 + day % (club.teams.length - 1)]];
    const home = PLC[club.home], others = Object.values(PLC).filter((t) => t !== home); return [home, others[day % others.length]];
  }
  // NBA and NHL (indoor arenas): home kits by club, the visitors change by the day
  const NBA = { NYK: { name: 'NYK', en: 'NYK', a: '#f4f4f4', s: '#f4f4f4', c: '#2f5aa8', seat: '#2f5aa8', paint: '#2f5aa8' },
    BKN: { name: 'BKN', en: 'BKN', a: '#1a1a1e', s: '#1a1a1e', c: '#f4f4f4', seat: '#2a2a30', paint: '#1a1a1e' },
    GSW: { name: 'GSW', en: 'GSW', a: '#1d428a', s: '#1d428a', c: '#ffc72c', seat: '#1d428a', paint: '#1d428a' } };
  const NBAAWAY = [['BOS', '#2f8f4a', '#f4f4f4'], ['LAL', '#552583', '#f2b830'], ['MIA', '#c8262a', '#1a1a1e'], ['CHI', '#c8262a', '#1a1a1e'], ['PHI', '#2f5aa8', '#c8262a'],
    ['DEN', '#1f3a6a', '#f2c230'], ['MIL', '#2f5a3a', '#efe4c8'], ['DAL', '#2f5aa8', '#c8ccd2']].map(([n, a, c]) => ({ name: n, en: n, a, s: a, c }));
  const NHL = { NYR: { name: 'NYR', en: 'NYR', a: '#2f4aa8', s: '#2f4aa8', c: '#c8262a', seat: '#2f4aa8' } };
  const NHLAWAY = [['BOS', '#f4f4f4', '#f2b830'], ['NJD', '#f4f4f4', '#c8262a'], ['PIT', '#f4f4f4', '#1a1a1e'], ['TOR', '#f4f4f4', '#1f3a8a'], ['MTL', '#f4f4f4', '#a8262a'],
    ['NYI', '#f4f4f4', '#f28c28'], ['DET', '#f4f4f4', '#c8262a'], ['PHI', '#f4f4f4', '#f28c28']].map(([n, a, c]) => ({ name: n, en: n, a, s: '#1a1a1e', c }));
  const FORM_B = [[.18, .3], [.2, .72], [.36, .5], [.42, .2], [.44, .8]];
  const FORM_H = [[.04, .5, 'gk'], [.24, .3], [.24, .7], [.42, .35], [.44, .7]];
  const dark = (c) => { const v = parseInt(c.slice(1), 16); return '#' + [16, 8, 0].map((sh) => Math.round(((v >> sh) & 255) * .82).toString(16).padStart(2, '0')).join(''); };
  const KEEP = [{ a: '#f2c230', s: '#1a1a1e', c: '#1a1a1e' }, { a: '#7fe07a', s: '#1a1a1e', c: '#1a1a1e' }];
  // formation in pitch units (x 0..1 own goal → their goal, y 0..1 far touchline → near)
  const FORM = [[.08, .45, 'gk'], [.3, .25], [.3, .7], [.55, .45], [.72, .2], [.75, .75]];

  // supporters: a few looks pre-drawn in two jump frames (index i*2 + team), reused along the rows
  function fanLooks(Sp, teams) {
    const W2 = Sp.ROAM_W, H2 = Sp.ROAM_H + (Sp.ROAM_UP || 0), cy = 7 + H2 - Sp.ROAM_H, looks = [];
    for (let i = 0; i < 16; i++) for (const team of teams) {
      const lk = { ...Sp.look('fan/' + i, 'claude') }; lk.tie = null; delete lk.outfit; delete lk.acc;
      looks.push({ team, frames: [0, 1].map((f) => { const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const q = cv.getContext('2d');
        Sp.drawRoamer(q, lk, 'jacks', f, 1); window.MeoWear.kit(q, lk, f ? cy - 2 : cy, team); return cv; }) });
    }
    return looks;
  }
  // Seats. A stand is stepped rows (ROW px apart), each row a line of seats SEAT px wide. The seats and the risers are
  // painted once into a canvas the size of the scene; each frame draws the rows back to front, every row's slice of
  // that canvas and then the cats sitting in it, so the next row down hides the bodies of the row behind it.
  const ROW = 12, SEAT = 15;
  function stands(c, regions, colour, team, avoid) {
    const cv = document.createElement('canvas'); cv.width = c.W; cv.height = c.H; const q = cv.getContext('2d'), rows = [];
    const P = (x, y, col, w = 1, h = 1) => { q.fillStyle = col; q.fillRect(Math.round(x), Math.round(y), w, h); };
    for (const { y0, y1, fits } of regions) {
      for (let y = y1 - ROW, r = 0; y >= y0; y -= ROW, r++) {
        const seats = [];
        for (let x = (r % 2) * 7 - SEAT; x < c.W; x += SEAT) {
          if (fits && !fits(x, y) || avoid && avoid(x, y)) continue;
          const col = colour(x, y);
          P(x, y, '#3a3e4a', SEAT, ROW); P(x, y, '#5a5e6a', SEAT, 1);                       // the concrete step
          P(x + 2, y + 2, col, SEAT - 4, 7); P(x + 2, y + 2, 'rgba(255,255,255,.25)', SEAT - 4, 1); // the seat back
          P(x + 3, y + 9, 'rgba(0,0,0,.35)', SEAT - 6, 2);
          const h = (x * 31 + y * 17) >>> 0;
          if (h % 100 < 90) seats.push({ x: x + SEAT / 2, y, ph: h % 7, team: team(x, y), look: (h >> 3) % 16 }); }
        rows.push({ y, seats }); } }
    rows.sort((a, z) => a.y - z.y);
    return { cv, rows };
  }
  // ── New cats (CatBreed + CatWear) for everyone in the stadium, drawn on the street's overlay canvas at screen
  // resolution. NC = { g, s, cam, dpr, vw } comes from street.js each frame; without it the old dot sprites are used.
  let NC = null; const ncache = new Map(), FAN = 23, PL = 34;
  const hsh = (t) => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
  const lum = (c) => { const v = parseInt(String(c).slice(1), 16); return ((v >> 16) & 255) * .3 + ((v >> 8) & 255) * .59 + (v & 255) * .11; };
  const ink = (k) => (k.c && k.c !== k.a ? k.c : lum(k.a) > 150 ? '#1a1a1e' : '#f4f4f4');
  const wr = (o) => { const w = { hat: '', top: '', bot: '', shoes: '', acc: [], hand: '', hand2: '', ...o }; w.id = 'mb/' + [w.hat, w.top, w.bot, w.shoes, w.acc.join(','), w.hand, w.hand2].join('|'); return w; };
  const WEAR = {
    football: (k) => wr({ top: k.b ? `tee:${k.a}:${k.b}:vstripes` : `tee:${k.a}:${ink(k)}:num`, bot: `shorts:${k.s}`, shoes: 'shoe:k' }),
    basketball: (k) => wr({ hat: `band:${ink(k)}::sweat`, top: `tank:${k.a}:${ink(k)}:num`, bot: `shorts:${k.s}:${ink(k)}:side`, shoes: 'shoe:w' }),
    hockey: (k) => wr({ hat: `helmet:${k.a === '#f4f4f4' ? k.c || '#1a1a1e' : k.a}:w`, top: `long:${k.a}:${ink(k)}:num:stripes`, bot: `pants:${k.s}`, shoes: 'boot:k', acc: ['gloves:k'] }),
    baseball: (k, no) => wr({ hat: `cap:${k.cap || k.c || '#1a1a1e'}`, top: `long:${k.a}:${lum(k.a) > 150 ? (lum(k.c || '#000') < 150 ? k.c : k.cap) || ink(k) : ink(k)}:num:pipe:cuff:belt:logo-${k.name}${no ? ':no-' + no : ''}`, bot: `pants:${k.s}`, shoes: 'shoe:k' }),
    fan: (k) => { const c2 = ink(k), sc = k.s && k.s !== k.a ? k.s : c2; return [wr({ top: `tee:${k.a}:${c2}` }), wr({ top: `tee:${k.a}:${c2}`, acc: [`scarf:${sc}`] }), wr({ hat: `cap:${k.cap || (k.a === '#f4f4f4' ? sc : k.a)}`, top: `tee:${k.a}:${c2}` })]; },
    ref: (sport) => sport === 'football' ? wr({ top: 'tee:#1a1a1e:#f2c230', bot: 'shorts:#1a1a1e', shoes: 'shoe:k' }) : wr({ top: 'long:#f4f4f4:#1a1a1e:vstripes', bot: 'pants:#1a1a1e', shoes: sport === 'hockey' ? 'boot:k' : 'shoe:k' }),
    ump: () => wr({ hat: 'cap:#1a1a1e', top: 'tee:#26304a:#f4f4f4', bot: 'pants:#5a5e6a', shoes: 'shoe:k' }),
    cheer: (col) => wr({ hat: `band:${col}::bow`, top: `tank:${col}:w:star`, bot: `skirt:${col}:w`, shoes: 'shoe:w', hand: 'pom', hand2: 'pom' }) };
  const kindOf = (seed, pool, off) => { const L = window.CatBreed.list; return L[hsh(seed + '/' + (off || 0)) % L.length].id; };
  // a sprite at about hpx screen pixels tall; only a few new ones are made per frame so a full stand does not stall the page
  const cat = (kind, view, wear, pose, hpx, cap) => { const px = Math.min(cap || 160, Math.max(32, Math.ceil(hpx / 16) * 16)), key = kind + '|' + view + '|' + px + '|' + (wear ? wear.id : '') + '|' + (pose ? pose.key : '');
    let im = ncache.get(key); if (im) return im; if (NC.left <= 0) return null; NC.left--; if (ncache.size > 1500) ncache.clear();
    try { im = window.CatBreed.draw(kind, view, px, wear, pose); } catch { return null; } ncache.set(key, im); return im; };
  // x = the cat's middle, feet = where it stands (scene pixels); cut = nothing is drawn below this scene y; flip = mirrored
  const put = (im, x, feet, hh, cut, flip) => { if (!im) return; const g = NC.g, s = NC.s, H = hh * s, Wd = H * im.width / im.height, top = feet * s - H * .963, X0 = (x - NC.cam) * s;
    if (X0 < -Wd || X0 > NC.vw + Wd) return; const fr = cut == null ? 1 : Math.min(1, (cut * s - top) / H); if (fr <= 0) return;
    if (flip) { g.save(); g.translate(X0, 0); g.scale(-1, 1); g.drawImage(im, 0, 0, im.width, im.height * fr, -Wd / 2, top, Wd, H * fr); g.restore(); }
    else g.drawImage(im, 0, 0, im.width, im.height * fr, X0 - Wd / 2, top, Wd, H * fr); };
  // The football goal in two halves (a ball in the goal lies behind the near netting): back = far side, back net, far post;
  // front = roof, near side net, near post and crossbar. Same measures as the pitch lines in street.js footballGround.
  const goalHalf = (c, front) => { const g = NC.g, s = NC.s, G = c.G, W = c.W; for (const e of [-1, 1]) { const gl = (y) => 46 - (y - G) * .3, f0 = G + 16, n0 = G + 48, PH = 36, D = 22, BH = 24;
      if ((e < 0 ? NC.cam > 60 : W - 60 > NC.cam + NC.vw / s)) continue;
      const Q = (u, y) => [((e < 0 ? u : W - u) - NC.cam) * s, y * s], F0 = gl(f0), N0 = gl(n0);
      const mesh = (a, b, d, h, nu, nv) => { g.beginPath(); const at = (u, v) => { const x1 = a[0] + (b[0] - a[0]) * u, y1 = a[1] + (b[1] - a[1]) * u, x2 = h[0] + (d[0] - h[0]) * u, y2 = h[1] + (d[1] - h[1]) * u; return Q(x1 + (x2 - x1) * v, y1 + (y2 - y1) * v); };
        for (let i = 0; i <= nu; i++) { g.moveTo(...at(i / nu, 0)); g.lineTo(...at(i / nu, 1)); } for (let j = 0; j <= nv; j++) { g.moveTo(...at(0, j / nv)); g.lineTo(...at(1, j / nv)); }
        g.lineWidth = Math.max(.8, .34 * s); g.strokeStyle = 'rgba(240,244,248,.62)'; g.stroke(); };
      const bar = (pts, w, col) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...Q(...p)) : g.moveTo(...Q(...p))); g.lineWidth = w * s; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(); };
      const post = (pts, w) => { bar(pts, w + .7, '#8d949e'); bar(pts, w, '#ffffff'); };
      if (!front) { mesh([F0 - D, f0 - BH], [F0, f0 - PH], [F0, f0], [F0 - D, f0], 8, 9); mesh([F0 - D, f0 - BH], [N0 - D, n0 - BH], [N0 - D, n0], [F0 - D, f0], 11, 8);
        bar([[F0, f0 - PH], [F0 - D, f0 - BH], [F0 - D, f0], [N0 - D, n0]], .8, '#c8ccd2'); post([[F0, f0], [F0, f0 - PH]], 1.7); }
      else { mesh([F0 - D, f0 - BH], [F0, f0 - PH], [N0, n0 - PH], [N0 - D, n0 - BH], 8, 10); mesh([N0 - D, n0 - BH], [N0, n0 - PH], [N0, n0], [N0 - D, n0], 8, 11);
        bar([[F0 - D, f0 - BH], [N0 - D, n0 - BH], [N0 - D, n0]], .8, '#d8dce2'); bar([[N0 - D, n0 - BH], [N0, n0 - PH]], .8, '#d8dce2'); post([[F0, f0 - PH], [N0, n0 - PH], [N0, n0 + .5]], 2.3); } } };
  const oline = (x1, y1, x2, y2, col, w) => { const g = NC.g, s = NC.s; g.beginPath(); g.moveTo((x1 - NC.cam) * s, y1 * s); g.lineTo((x2 - NC.cam) * s, y2 * s); g.lineWidth = w * s; g.lineCap = 'round'; g.strokeStyle = col; g.stroke(); };
  const odot = (x, y, rx, ry, col, edge) => { const g = NC.g, s = NC.s; g.beginPath(); g.ellipse((x - NC.cam) * s, y * s, rx * s, ry * s, 0, 0, 7); g.fillStyle = col; g.fill(); if (edge) { g.lineWidth = .5 * s; g.strokeStyle = edge; g.stroke(); } };
  const useNew = (nc) => { NC = nc && window.CatBreed && window.CatWear ? nc : null; if (NC) NC.left = 8; return NC; };
  const drawFansN = (g, fb, t, hype, hide) => { const B = window.CatBreed, jump = Math.floor(t * (hype ? 8 : 4)), st = fb.stand, W = st.cv.width, L = B.list, hp = FAN * NC.s * NC.dpr;
    if (!fb.fw) fb.fw = fb.fanTeams.map(WEAR.fan);
    for (const row of st.rows) { g.drawImage(st.cv, 0, row.y, W, ROW, 0, row.y, W, ROW);
      for (const f of row.seats) { if (hide && hide(f.x, row.y)) continue; const on = hype || (jump + f.ph) % 9 === 0, k = f.look % 12, kind = L[(k * 5 + 3) % L.length].id, w = fb.fw[f.team][k % 3];
        const im = cat(kind, 'front', w, on ? B.pose('cheer', t * 1.6 + f.ph / 7, 4) : null, hp, 96) || (on ? cat(kind, 'front', w, null, hp, 96) : null);
        put(im, f.x, row.y + 19 - (on ? 1.5 : 0), FAN, row.y + ROW + 1); } } };
  // a player, referee or umpire: side view while running (mirrored to the left), front or back view while standing
  const drawPN = (p, t, wear, seed, stand) => { const B = window.CatBreed, mv = p.moving || stand === 'run', hp = PL * NC.s * NC.dpr; if (!p.nk) p.nk = kindOf(seed, 5, p.ti || 0);
    const view = mv ? (p.dir < 0 ? 'sideL' : 'side') : stand === 'side' ? (p.dir < 0 ? 'sideL' : 'side') : stand || 'front';
    const im = cat(p.nk, view, wear, mv ? B.pose('walkSide', t * 1.7 + (p.hx || 0) * .37, 8) : null, hp) || (p.im && p.imV === view ? p.im : cat(p.nk, view, wear, null, hp)); if (!im) return; p.im = im; p.imV = view;
    put(im, p.x, p.y, PL, null, view === 'sideL'); };
  const drawFans = (g, fb, t, hype) => { const jump = Math.floor(t * (hype ? 8 : 4)), st = fb.stand, W = st.cv.width;
    for (const row of st.rows) { g.drawImage(st.cv, 0, row.y, W, ROW, 0, row.y, W, ROW);
      for (const f of row.seats) { const fr = hype || (jump + f.ph) % 9 === 0 ? (jump + f.ph) % 2 : 0, fm = fb.looks[f.look * 2 + f.team].frames[fr];
        g.drawImage(fm, Math.round(f.x) - 14, row.y + 13 - (fb.seatCy + 15) - (fr ? 2 : 0)); } } };
  // a big hand-painted cloth: a cat's face in the club colours (black and red), sometimes a tabby, sometimes a white cat
  // 걸개: a supporters' banner — a shaded pixel portrait of a cat on the club's red-black stripes. Drawn per pixel: the head is
  // lit from the upper left with a darker rim, fur has short strands, tabbies get the forehead M and cheek bars, the eyes have
  // a gradient iris, slit pupil and catch-light, and there is a pale muzzle with a pink nose, mouth and whiskers.
  const FURS = [{ b: '#e3913a', l: '#f7c47c', d: '#a8581c', s: '#9a4a14', m: '#fbe6c8', ear: '#e8a090', eye: ['#7a9a2a', '#c8d84a'] },   // orange tabby
                { b: '#e8e4dc', l: '#ffffff', d: '#b0aaa2', s: null, m: '#ffffff', ear: '#f0a8a8', eye: ['#3a7ac0', '#8ad0f0'] },        // white
                { b: '#2a2a32', l: '#4c4c5a', d: '#121216', s: null, m: '#3a3a44', ear: '#5a4048', eye: ['#c88a1a', '#f2d050'] },          // black
                { b: '#8c929c', l: '#bcc2cc', d: '#5a606a', s: '#4a505a', m: '#e8eaee', ear: '#d89898', eye: ['#5a8a3a', '#b8d860'] }];    // grey tabby
  function banner(q, w, h, k, cols = ['#c22628', '#1c1c22']) {
    const hx = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const mixc = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
    const P = (x, y, col, ww = 1, hh = 1) => { q.fillStyle = col; q.fillRect(Math.round(x), Math.round(y), ww, hh); };
    const nz = (x, y) => { let v = (x * 374761393 + y * 668265263 + k * 97) | 0; v = (v ^ (v >>> 13)) * 1274126177; return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const F = FURS[k % FURS.length];
    // cloth: stripes with soft vertical folds and a weave
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fold = .5 + .5 * Math.sin(x / w * Math.PI * 5 + 1), base = Math.floor(x / 12) % 2 ? cols[1] : cols[0];
      P(x, y, mixc(base, '#000000', .28 * fold + ((x + y) % 2) * .04 - .02)); }
    const cx = w / 2, cy = h * .55, R = h * .36;
    const ear = (sd, u, v) => { // inside the ear triangle? returns 0 none, 1 fur, 2 inner
      const bx0 = sd * .98, bx1 = sd * .3, tx = sd * .82, ty = -1.42, by = -.45;
      const inTri = (ax, ay, bx, by2, cx2, cy2, x, y) => { const d = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
        const d1 = d(x, y, ax, ay, bx, by2), d2 = d(x, y, bx, by2, cx2, cy2), d3 = d(x, y, cx2, cy2, ax, ay); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
      if (!inTri(bx0, by, bx1, by - .3, tx, ty, u, v)) return 0;
      return inTri(bx0 * .86 + tx * .14, by - .02, bx1 * .7 + tx * .3, by - .26, tx * .96, ty * .82, u, v) ? 2 : 1; };
    const head = (u, v) => { const a = 1.05 + .16 * Math.max(0, Math.min(1, v + .2)), bb = v < 0 ? .92 : .82; return (u / a) ** 2 + (v / bb) ** 2; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + .5 - cx) / R, v = (y + .5 - cy) / R, hd = head(u, v), e = Math.max(ear(-1, u, v), ear(1, u, v));
      if (hd > 1 && !e) { if (hd < 1.12 && v > -.6) P(x, y, 'rgba(0,0,0,.35)'); continue; }   // soft shadow on the cloth
      let col;
      if (e === 2 && hd > .92) col = mixc(F.ear, F.d, .25 + nz(x, y) * .2);
      else { const lit = -(u * .55 + v * .75), rim = Math.max(0, hd - .72) / .28;
        col = lit > 0 ? mixc(F.b, F.l, lit * .9) : mixc(F.b, F.d, -lit * .8);
        col = mixc(col, F.d, rim * .55);
        if (nz(x, y) < .22) col = mixc(col, nz(x + 1, y) < .5 ? F.l : F.d, .35);                 // fur strands
        if (F.s) { const m = (Math.abs(u) < .5 && v > -.95 && v < -.42 && (Math.abs(Math.abs(u) - .1) < .045 || Math.abs(Math.abs(u) - .3 + (v + .7) * .25) < .05))
                     || (Math.abs(u) > .62 && Math.abs(u) < 1.02 && (Math.abs(v - .05 - (Math.abs(u) - .6) * .25) < .05 || Math.abs(v - .25 - (Math.abs(u) - .6) * .3) < .045));
          if (m) col = mixc(F.s, col, .2); }
        const mz = ((Math.abs(u) - .17) / .25) ** 2 + ((v - .34) / .2) ** 2, chin = (u / .26) ** 2 + ((v - .6) / .16) ** 2;
        if (mz < 1 || chin < 1) col = mixc(F.m, col, Math.min(1, Math.min(mz, chin)) * .45); }
      P(x, y, col); }
    // eyes: almond shape, dark liner, gradient iris, slit pupil, catch-light
    for (const sd of [-1, 1]) { const ex = cx + sd * R * .4, ey = cy - R * .08, rx = R * .21, ry = R * .15;
      for (let y = Math.floor(ey - ry - 1); y <= ey + ry + 1; y++) for (let x = Math.floor(ex - rx - 1); x <= ex + rx + 1; x++) {
        const du = (x + .5 - ex) / rx, dv = (y + .5 - ey + du * sd * ry * .25) / ry, d = du * du + dv * dv * (1 + .3 * Math.abs(du));
        if (d > 1.25) continue; if (d > .85) { P(x, y, '#141014'); continue; }
        let col = mixc(F.eye[0], F.eye[1], (dv + 1) / 2); if (Math.abs(x + .5 - ex) < R * .045 + .5) col = '#0a0a0c'; P(x, y, col); }
      P(ex - rx * .45, ey - ry * .5, '#ffffff', 2, 2); P(ex + rx * .3, ey + ry * .3, 'rgba(255,255,255,.5)'); }
    // nose, mouth, whiskers
    const ny = cy + R * .2;
    for (let j = 0; j < 4; j++) P(cx - 3 + j, ny + j, F.b === '#2a2a32' ? '#6a4a52' : '#e07a8a', 7 - j * 2, 1);
    P(cx - 2, ny, '#f4b0bc', 2, 1);
    P(cx, ny + 4, '#3a2224', 1, 3);
    for (const sd of [-1, 1]) { P(cx + sd * 1, ny + 7, '#3a2224'); P(cx + sd * 2, ny + 8, '#3a2224'); P(cx + sd * 3, ny + 8, '#3a2224'); P(cx + sd * 4, ny + 7, '#3a2224'); }
    const wc = F.b === '#e8e4dc' ? '#9a9490' : '#f4f4f0';
    for (const sd of [-1, 1]) for (let m = 0; m < 3; m++) for (let i = 0; i < R * .95; i++) {
      const x = cx + sd * (R * .38 + i), y = ny + 3 + (m - 1) * 3 + (m - 1) * i * .12 + (i / R) ** 2 * 3; P(x, y, wc); }
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) P(cx + sd * R * (.24 + i * .07), ny + 3 + (i % 2), '#6a5a50');      // whisker pads
    // hem and fringe, tied on with a rope at the top
    P(0, 0, '#f2c230', w, 2); P(0, h - 6, '#f2c230', w, 2); for (let i = 0; i < w; i += 3) P(i, h - 4, i % 6 ? '#d8a820' : '#f2c230', 2, 4);
    P(0, 0, '#f2c230', 2, h - 4); P(w - 2, 0, '#f2c230', 2, h - 4);
  }
  function setup(scene, c, Sp, opt = {}) {
    const day = Math.floor((Date.now() + 9 * 3600e3) / 86400e3), [HOME, away] = teams(opt.club, day);
    const sport = opt.sport || 'football', arena = sport !== 'football', W = c.W, top = c.G + 12, bot = c.H - 2;
    const pitch = arena ? { x0: Math.round(W * .12), x1: W - Math.round(W * .12), y0: top, y1: bot, gy0: c.G + 26, gy1: c.G + 38 } : { x0: 40, x1: W - 40, y0: top, y1: bot, gy0: c.G + 16, gy1: c.G + 48 };
    const players = [];
    for (const [ti, team] of [[0, HOME], [1, away]]) (sport === 'basketball' ? FORM_B : sport === 'hockey' ? FORM_H : FORM).forEach(([fx, fy, gk], i) => {
      const lk = { ...Sp.look('ball/' + ti + '/' + i + '/' + day, 'claude') }; lk.tie = null; delete lk.outfit; delete lk.acc;
      const hx = ti ? 1 - fx : fx, p = { ti, gk: !!gk, lk, kit: gk ? KEEP[ti] : team, hx, hy: fy, x: 0, y: 0, dir: ti ? -1 : 1, speed: gk ? 34 : 44 + (i * 7) % 12 };
      p.x = pitch.x0 + hx * (pitch.x1 - pitch.x0); p.y = pitch.y0 + fy * (pitch.y1 - pitch.y0); players.push(p); });
    const looks = fanLooks(Sp, [HOME, away]), mid = c.G - 70, topT = c.G - 140, fans = [];
    const seatC = HOME.seat || (HOME.a === '#f4f4f4' ? HOME.s : HOME.a === '#c8262a' ? '#d8362a' : HOME.a);
    const cl2 = HOME.b || (HOME.s !== HOME.a ? HOME.s : HOME.c || '#f4f4f4'), cloth = [HOME.a === '#f4f4f4' ? '#e8e8ec' : HOME.a, cl2 === '#f4f4f4' ? '#e8e8ec' : cl2];
    const bx = arena ? -999 : (c.pan ? c.CX - 73 : Math.round(W * .1)) - 3, by = topT + 11;
    const stand = stands(c, [{ y0: topT + 6, y1: mid }, { y0: mid + 8, y1: c.G - 18 }],
      (x, y) => (!arena && x > W * .8 ? (away.a === '#f4f4f4' ? away.s : away.a) : y < mid ? dark(seatC) : seatC), (x) => (!arena && x > W * .8 ? 1 : 0),
      (x, y) => x + SEAT > bx && x < bx + 152 && y + ROW > by - 8 && y < by + 48);
    scene.fb = { kind: 'football', fanTeams: [HOME, away], ref: { x: W / 2 - 40, y: (top + bot) / 2 - 10, dir: 1, hx: 5 }, sport, arena, en: !!(opt.club && opt.club.en), pitch, players, home: HOME, away, cloth, fans, stand, looks, seatCy: 7 + (Sp.ROAM_UP || 0), score: [0, 0], ball: { x: W / 2, y: (top + bot) / 2, vx: 0, vy: 0, owner: null, cool: 0 }, kickoff: 1.2,
      goalT: 0, last: 0, board: arena ? { x: c.CX - 73, y: c.G - 214 } : { x: c.pan ? c.CX - 73 : Math.round(W * .1), y: c.G - 140 + 14 }, strips: [[c.G - 18, 18], [mid, 6]] };
  }

  const RIM = 46;   // basketball rim height above the floor, px
  function step(fb, dt, W) {
    const { pitch: P, players, ball: b } = fb, rnd = Math.random;
    if (fb.goalT > 0) { fb.goalT -= dt;
      if (fb.goalT > 0 && fb.sport === 'football') { const G = P.gy0 - 16, y = Math.max(G + 24, Math.min(G + 42, b.y)), u = 46 - (y - G) * .3 - 13, k = Math.min(1, dt * 5); b.y += (y - b.y) * k; b.x += ((b.x < W / 2 ? u : W - 1 - u) - b.x) * k; }    if (fb.goalT <= 0) { Object.assign(b, { x: W / 2, y: (P.y0 + P.y1) / 2, vx: 0, vy: 0, owner: null }); fb.kickoff = 1; for (const p of players) { p.x = P.x0 + p.hx * (P.x1 - P.x0); p.y = P.y0 + p.hy * (P.y1 - P.y0); } } return; }
    if (fb.kickoff > 0) { fb.kickoff -= dt; return; }
    const ox = (ti) => (ti ? P.x0 : P.x1);   // the goal a team attacks
    // ball
    if (b.arc) { const a = b.arc; a.t += dt; const f = Math.min(1, a.t / a.T); b.x = a.x0 + (a.x1 - a.x0) * f; b.y = a.y0 + (a.y1 - a.y0) * f; b.h = 14 + (RIM - 14) * f + 70 * Math.sin(Math.PI * f);
      if (f >= 1) { b.arc = null; if (rnd() < .5) { fb.score[a.ti] += a.pts; fb.pts = a.pts; fb.goalT = 1.8; fb.goalBy = a.ti; b.h = 0; return; }
        b.h = 0; b.vx = (a.ti ? 60 : -60) * (rnd() + .3); b.vy = (rnd() - .5) * 90; b.cool = .3; } return; }
    if (b.owner) { const o = b.owner; b.x = o.x + o.dir * 15; b.y = o.y + 3; }   // at the toes, just in front of the cat so it is never hidden
    else { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .97; b.vy *= .97; if (b.y < P.y0) { b.y = P.y0; b.vy = -b.vy; } if (b.y > P.y1) { b.y = P.y1; b.vy = -b.vy; }
      if (b.x < P.x0 - 4 || b.x > P.x1 + 4) {
        if (fb.sport !== 'basketball' && b.y > P.gy0 && b.y < P.gy1) { const t = b.x > W / 2 ? 0 : 1; fb.score[t]++; fb.goalT = 3; fb.goalBy = t; b.vx = b.vy = 0; return; }
        b.x = Math.max(P.x0, Math.min(P.x1, b.x)); b.vx = -b.vx * .5; } }
    b.cool = Math.max(0, b.cool - dt);
    // the nearest outfield player of each team chases; the rest hold their shape shifted toward the ball
    const chasers = [0, 1].map((ti) => players.filter((p) => p.ti === ti && !p.gk).reduce((m, p) => (Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(m.x - b.x, m.y - b.y) ? p : m)));
    for (const p of players) {
      let tx, ty;
      if (p.gk) { tx = p.ti ? P.x1 - 6 : P.x0 + 6; ty = Math.max(P.gy0, Math.min(P.gy1, b.y)); }
      else if (chasers.includes(p) && b.owner !== p) { tx = b.x; ty = b.y + 2; }
      else if (b.owner === p) { tx = ox(p.ti); ty = (P.gy0 + P.gy1) / 2 + Math.sin(p.x * .05) * 20; }
      else { const shift = (b.x - W / 2) * .45; tx = P.x0 + p.hx * (P.x1 - P.x0) + shift; ty = P.y0 + p.hy * (P.y1 - P.y0) + (b.y - (P.y0 + P.y1) / 2) * .3; }
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), v = p.speed * (b.owner === p ? .8 : 1);
      p.moving = d > 3; if (p.moving) { p.x += dx / d * Math.min(d, v * dt); p.y += dy / d * Math.min(d, v * dt * .6); if (Math.abs(dx) > 2) p.dir = dx > 0 ? 1 : -1; }
      // pick up a loose ball, or tackle
      if (!b.cool && Math.hypot(p.x + p.dir * 15 - b.x, p.y + 3 - b.y) < 9 && b.owner !== p && (!b.owner || rnd() < .04)) { b.owner = p; b.cool = .4; }
    }
    // the man on the ball: shoot near goal, sometimes pass
    const o = b.owner;
    if (o && !b.cool) {
      const gx = ox(o.ti), far = Math.abs(gx - o.x);
      if (o.gk || far < W * .22 || rnd() < .015) {
        if (fb.sport === 'basketball' && far < W * .26 && rnd() < .6) { b.owner = null; b.arc = { x0: o.x, y0: o.y + 3, x1: gx + (o.ti ? 10 : -10), y1: (P.gy0 + P.gy1) / 2, t: 0, T: .9, pts: far > W * .2 ? 3 : 2, ti: o.ti }; return; }
        const mate = !o.gk && far < W * .22 ? null : players.filter((p) => p.ti === o.ti && p !== o && !p.gk && (gx - p.x) * (gx - o.x) >= 0)[Math.floor(rnd() * 4)];
        const tx = mate ? mate.x : gx, ty = mate ? mate.y : P.gy0 + rnd() * (P.gy1 - P.gy0) * 1.3 - 4, d = Math.hypot(tx - o.x, ty - o.y) || 1, sp = mate ? 150 : 230;
        b.owner = null; b.vx = (tx - o.x) / d * sp; b.vy = (ty - o.y) / d * sp * .6; b.cool = .25; }
    }
    // the keeper saves a shot that reaches him (two times in three)
    for (const p of players) if (p.gk && !b.owner && Math.hypot(p.x - b.x, p.y - b.y) < 9 && Math.abs(b.vx) > 60 && rnd() < .66) { b.owner = p; b.cool = .6; b.vx = b.vy = 0; }
  }

  function frame(fb, g, t, Sp, wg, walkC, base, c, nc) {
    const N = useNew(nc);
    if (fb.kind === 'baseball') return bframe(fb, g, t, Sp, wg, walkC, base, c);
    const dt = Math.min(.2, fb.last ? t - fb.last : .09); fb.last = t; step(fb, dt, c.W);
    const T = window.MeoShops;
    // supporters, then the strips of base that hide their feet
    if (N) { let hide = null;   // the banner hangs in front of the upper tier: no supporters where it is down
      if (!fb.arena) { const ph = t % 40, k = Math.floor(t / 40), bx = 40 + (k * 211) % Math.max(1, Math.round(c.W * .8) - 132 - 40), by = c.G - 84, h = ph < 14 ? Math.round(66 * Math.min(1, ph / 1.5, (14 - ph) / 1.5)) : 0;
        if (h > 2) hide = (x, y) => x > bx - 10 && x < bx + 142 && y + ROW + 1 > by - 3 && y - 4 < by + h; }
      drawFansN(g, fb, t, fb.goalT > 0, hide); }
    else drawFans(g, fb, t, fb.goalT > 0);
    for (const [y, h] of fb.strips) g.drawImage(base, 0, y, c.W, h, 0, y, c.W, h);
    // the banner hangs over the railing of the upper tier, so it goes on after the strips
    if (!fb.arena) { const cyc = 40, k = Math.floor(t / cyc), ph = t - k * cyc;
      if (ph < 14) { const bw = 132, bh = 66, bx = 40 + (k * 211) % Math.max(1, Math.round(c.W * .8) - bw - 40), by = c.G - 84;
        const un = Math.min(1, ph / 1.5, (14 - ph) / 1.5), h = Math.round(bh * un);
        if (fb.banK !== k) { fb.banK = k; fb.ban = document.createElement('canvas'); fb.ban.width = bw; fb.ban.height = bh; banner(fb.ban.getContext('2d'), bw, bh, k, fb.cloth); }
        if (h > 2) { g.drawImage(fb.ban, 0, 0, bw, h, bx, by, bw, h); px(g, bx - 4, by - 3, '#3a3a40', bw + 8, 3); px(g, bx - 4, by - 3, '#8a8a90', bw + 8, 1); } } }
    // scoreboard
    const { x: sx, y: sy } = fb.board, E = fb.en, aw = E ? fb.away.en : fb.away.name, home = E ? fb.home.en : fb.home.name, hc = fb.home.a === '#f4f4f4' ? '#f4f4f4' : '#ff5a4a';
    if (fb.arena) { for (const cx2 of [sx + 10, sx + 136]) px(g, cx2, 0, '#3a3e4a', 1, sy - 12);                 // the centre-hung board on its cables
      px(g, sx - 16, sy - 12, '#1e2028', 178, 66); px(g, sx - 16, sy - 12, '#4a4e5a', 178, 2); px(g, sx - 22, sy - 6, '#15171e', 6, 54); px(g, sx + 162, sy - 6, '#15171e', 6, 54);
      const hcol = fb.home.a === '#f4f4f4' ? fb.home.c : fb.home.a; px(g, sx - 16, sy + 46, hcol, 178, 6); for (let i = 0; i < 178; i += 6) px(g, sx - 16 + i, sy + 47, '#ffffff40', 3, 3); }
    else px(g, sx - 3, sy - 3, '#2a2c33', 152, 48);
    px(g, sx, sy, '#0a0c12', 146, 42);
    if (T) { T.text(g, home, sx + 22, sy + 4, hc, { align: 'c' }); T.text(g, aw, sx + 124, sy + 4, '#f4f4f4', { align: 'c' });
      T.text(g, fb.score[0] + ' : ' + fb.score[1], sx + 73, sy + 4, '#f2c230', { align: 'c' });
      const now = new Date(), m = (now.getMinutes() + 60 * now.getHours()) % 105, ss = String(59 - now.getSeconds()).padStart(2, '0'), clock = fb.sport === 'basketball' ? 'Q' + (1 + Math.floor(m / 26) % 4) + '  ' + (11 - m % 12) + ':' + ss
        : fb.sport === 'hockey' ? 'P' + (1 + Math.floor(m / 35) % 3) + '  ' + (19 - m % 20) + ':' + ss : E ? (m < 45 ? "1ST " + (m + 1) + "'" : m < 60 ? 'HALF TIME' : "2ND " + (m - 14) + "'") : m < 45 ? '전반 ' + (m + 1) + "'" : m < 60 ? '하프타임' : '후반 ' + (m - 14) + "'";
      if (fb.goalT > 0 && Math.floor(t * 4) % 2) T.text(g, (fb.sport === 'basketball' ? (fb.pts === 3 ? 'THREE! ' : 'BUCKET! ') : 'GOAL!! ') + (fb.goalBy ? aw : home), sx + 73, sy + 24, '#ffffff', { align: 'c' });
      else T.text(g, clock, sx + 73, sy + 24, '#9ad0ff', { align: 'c' }); }
    // players back to front, the ball with its shadow
    const cy = 7 + walkC.height - Sp.ROAM_H, b = fb.ball;
    const drawP = (p) => { try { Sp.drawRoamer(wg, p.lk, p.moving ? 'walk' : 'look', Math.floor(t * 6 + p.hx * 9), Math.floor(t * 6 + p.hx * 9)); } catch { return; }
      window.MeoWear.kit(wg, p.lk, cy, p.kit); const x = Math.round(p.x), y = Math.round(p.y) - walkC.height;
      if (p.dir > 0) g.drawImage(walkC, x - 14, y); else { g.save(); g.translate(x - 14 + walkC.width, y); g.scale(-1, 1); g.drawImage(walkC, 0, 0); g.restore(); }
      if (fb.sport === 'hockey') { const d = p.dir, gy = Math.round(p.y);                                            // the stick, blade on the ice
        for (let k = 0; k < 14; k++) px(g, x + d * (4 + k * .7), gy - 16 + k, p.gk ? '#c8a060' : '#3a2a1e', 2, 1); px(g, x + d * 13 - (d < 0 ? 5 : 0), gy - 2, '#1a1a1e', 6, 2); } };
    const ballDraw = fb.sport === 'hockey' ? () => { const x = Math.round(b.x), y = Math.round(b.y); px(g, x - 3, y - 2, '#0a0a0c', 6, 3); px(g, x - 2, y - 2, '#3a3a40', 4, 1); }
      : fb.sport === 'basketball' ? () => { const x = Math.round(b.x), y = Math.round(b.y), hh = Math.round(b.arc || b.h ? b.h || 0 : (b.owner ? 6 + Math.abs(Math.sin(t * 9)) * 8 : 0));
        px(g, x - 3, y + 1, 'rgba(0,0,0,.35)', 7, 2); px(g, x - 2, y - 6 - hh, '#e8762a', 5, 7); px(g, x - 3, y - 5 - hh, '#e8762a', 7, 5); px(g, x - 3, y - 3 - hh, '#3a1a0e', 7, 1); px(g, x, y - 6 - hh, '#3a1a0e', 1, 7); px(g, x - 1, y - 5 - hh, '#f8a85a', 2, 1); }
      : () => { const x = Math.round(b.x), y = Math.round(b.y); px(g, x - 3, y + 1, 'rgba(0,0,0,.35)', 7, 2);
      px(g, x - 2, y - 6, '#2a2a30', 5, 7); px(g, x - 3, y - 5, '#2a2a30', 7, 5); px(g, x - 2, y - 5, '#ffffff', 5, 5); px(g, x - 1, y - 6, '#ffffff', 3, 7);
      px(g, x - 1, y - 4, '#1a1a1e', 2, 2); px(g, x + 2, y - 2, '#c8ccd2', 1, 2); px(g, x - 2, y - 1, '#c8ccd2', 4, 1); };
    if (N) {   // new cats: both teams, the referee and the ball, all on the overlay so they sort among themselves
      if (!fb.pw) fb.pw = { t: [fb.home, fb.away].map(WEAR[fb.sport] || WEAR.football), k: KEEP.map(WEAR[fb.sport] || WEAR.football), r: WEAR.ref(fb.sport) };
      const r = fb.ref, P = fb.pitch, tx = b.x + (b.x > c.W / 2 ? -44 : 44), ty = Math.max(P.y0 + 6, Math.min(P.y1 - 4, b.y - 12)), dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
      r.moving = d > 8; if (r.moving) { r.x += dx / d * Math.min(d, 38 * dt); r.y += dy / d * Math.min(d, 24 * dt); if (Math.abs(dx) > 2) r.dir = dx > 0 ? 1 : -1; }
      const ballN = fb.sport === 'hockey' ? () => { odot(b.x, b.y - 1, 3, 1.5, '#0a0a0c', '#3a3a40'); }
        : fb.sport === 'basketball' ? () => { const hh = b.arc || b.h ? b.h || 0 : (b.owner ? 6 + Math.abs(Math.sin(t * 9)) * 8 : 0); odot(b.x, b.y + 1, 3.6, 1.2, 'rgba(0,0,0,.3)'); odot(b.x, b.y - 3 - hh, 3.6, 3.6, '#e8762a', '#3a1a0e'); oline(b.x - 3.4, b.y - 3 - hh, b.x + 3.4, b.y - 3 - hh, '#3a1a0e', .5); oline(b.x, b.y - 6.4 - hh, b.x, b.y + .4 - hh, '#3a1a0e', .5); }
        : () => { odot(b.x, b.y + 1, 3.6, 1.2, 'rgba(0,0,0,.3)'); odot(b.x, b.y - 3, 3.5, 3.5, '#ffffff', '#2a2a30'); odot(b.x - .4, b.y - 3.2, 1.2, 1.2, '#1a1a1e'); odot(b.x + 2.4, b.y - 1.6, .8, .8, '#1a1a1e'); odot(b.x - 2.4, b.y - 1.2, .7, .7, '#1a1a1e'); odot(b.x + 1.6, b.y - 5.4, .7, .6, '#1a1a1e'); };
      let done = false; const net = fb.sport === 'football' ? { y: c.G + 48, net: 1 } : null; if (net) goalHalf(c, false);
      for (const p of [...fb.players, r, ...(net ? [net] : [])].sort((a, z) => a.y - z.y)) { if (!done && p.y > b.y) { ballN(); done = true; }
        if (p.net) { goalHalf(c, true); continue; }
        if (p === r) drawPN(r, t, fb.pw.r, 'ref/' + fb.sport); else { drawPN(p, t, p.gk ? fb.pw.k[p.ti] : fb.pw.t[p.ti], 'ball/' + p.ti + '/' + Math.round(p.hx * 100) + '/' + Math.round(p.hy * 100));
          if (fb.sport === 'hockey') { const e = p.dir; oline(p.x + e * 4, p.y - 14, p.x + e * 13, p.y - 1.5, p.gk ? '#c8a060' : '#3a2a1e', 1.4); oline(p.x + e * 13, p.y - 1, p.x + e * 18, p.y - 1, '#1a1a1e', 1.6); } } }
      if (!done) ballN(); return; }
    let drawn = false;
    for (const p of [...fb.players].sort((a, z) => a.y - z.y)) { if (!drawn && p.y > b.y) { ballDraw(); drawn = true; } drawP(p); }
    if (!drawn) ballDraw();
  }


  // ── Baseball at 잠실야구장. The view is from high behind home plate, so the whole diamond shows: the stands and the
  // scoreboard over the outfield fence, the fielders in their places, and in front of us the backs of the home crowd
  // and the cheerleaders dancing on their stage (left). A plate appearance plays out again and again: wind-up, pitch,
  // then a strike, a hit (the batter races the throw to first), or now and then a home run into the stands.
  const BHOME0 = { name: '서울', a: '#f4f4f4', s: '#f4f4f4', c: '#1f2f6a', cap: '#1f2f6a' };
  const BAWAY = [{ name: '부산', a: '#9ab0d0', s: '#9ab0d0', c: '#1f3a6a', cap: '#1f3a6a' }, { name: '대구', a: '#5a8ad8', s: '#f4f4f4', c: '#f4f4f4', cap: '#2f5aa8' },
    { name: '광주', a: '#c8262a', s: '#1a1a1e', c: '#1a1a1e', cap: '#1a1a1e' }, { name: '인천', a: '#7a7e88', s: '#c8262a', c: '#c8262a', cap: '#c8262a' },
    { name: '수원', a: '#1a1a1e', s: '#1a1a1e', c: '#c8262a', cap: '#1a1a1e' }, { name: '대전', a: '#f28c28', s: '#1a1a1e', c: '#1a1a1e', cap: '#1a1a1e' },
    { name: '창원', a: '#1f3a6a', s: '#1f3a6a', c: '#c8a24a', cap: '#1f3a6a' }];
  // MLB (New York, San Francisco): home kits by club, opponents change by the day; the board speaks English
  const MLB = { 'NYY': { name: 'NYY', a: '#f4f4f4', s: '#f4f4f4', c: '#1a2a5a', cap: '#1a2a5a', seat: '#1f3a7a' },
    'NYM': { name: 'NYM', a: '#f4f4f4', s: '#f4f4f4', c: '#2f4aa8', cap: '#2f4aa8', seat: '#2f4aa8' },
    'SF': { name: 'SF', a: '#f2ead8', s: '#f2ead8', c: '#f26a1a', cap: '#1a1a1e', seat: '#3a3e4a' },
    'TOR': { name: 'TOR', a: '#f4f4f4', s: '#f4f4f4', c: '#134a8e', cap: '#134a8e', seat: '#1d2d5c' } };
  const MLBAWAY = [{ name: 'BOS', a: '#9aa0aa', s: '#9aa0aa', c: '#c8262a', cap: '#1a2a5a' }, { name: 'LAD', a: '#9aa0aa', s: '#9aa0aa', c: '#2f5aa8', cap: '#2f5aa8' },
    { name: 'CHC', a: '#9aa0aa', s: '#9aa0aa', c: '#2f4aa8', cap: '#2f4aa8' }, { name: 'ATL', a: '#9aa0aa', s: '#9aa0aa', c: '#c8262a', cap: '#1a2a5a' },
    { name: 'HOU', a: '#9aa0aa', s: '#9aa0aa', c: '#f28c28', cap: '#1a2a5a' }, { name: 'PHI', a: '#9aa0aa', s: '#9aa0aa', c: '#c8262a', cap: '#c8262a' },
    { name: 'SEA', a: '#9aa0aa', s: '#9aa0aa', c: '#1a4a5a', cap: '#1a2a4a' }, { name: 'STL', a: '#9aa0aa', s: '#9aa0aa', c: '#c8262a', cap: '#c8262a' }];
  const BEN = { '스트라이크!': 'STRIKE!', '볼': 'BALL', '안타!': 'BASE HIT!', '2루타!': 'DOUBLE!', '내야안타!': 'INFIELD HIT!', '아웃!': 'OUT!', '아웃! (뜬공)': 'FLY OUT!', '득점!': 'RUN SCORES!', '홈런!!': 'HOME RUN!!' };
  const benglish = (m) => BEN[m] || (/(\d)점 홈런/.test(m) ? (m[0] === '4' ? 'GRAND SLAM!!' : m[0] + '-RUN HOMER!!') : m);
  // line-ups: nine players a side with a shirt number and a made-up name in the park's language (never a real player)
  const KS = '김이박최정강조윤장임한오서신권황안송류홍', K1 = '민서지현도준성태우재승동영상건하', K2 = '준호우현수진혁훈석민환빈규원찬욱';
  const ESUR = ['WHISKERS', 'PAWSON', 'TABBS', 'MITTENS', 'PURRMAN', 'CLAWSON', 'FURLEY', 'MEOWSKI', 'CATSBY', 'TAILOR', 'SNOOZER', 'POUNCEY', 'NIBBLES', 'FLUFFMAN', 'BISCUIT', 'SARDINE', 'YARNELL', 'PURCELL', 'KITTREDGE', 'TUNABY', 'NAPPER', 'SCRATCH', 'MOUSER', 'BELLAMY'];
  const BPOS = ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'];
  const roster = (team, en) => { const nos = new Set(), out = [];
    for (let i = 0; i < 9; i++) { let h = hsh('roster/' + team.name + '/' + i); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); h = (h ^ h >>> 16) >>> 0; let no = 1 + h % 68; while (nos.has(no)) no = no % 99 + 1; nos.add(no);
      let nm = en ? ESUR[(h >>> 7) % ESUR.length] : KS[(h >>> 7) % KS.length] + K1[(h >>> 12) % K1.length] + K2[(h >>> 17) % K2.length];
      while (out.some((r) => r.nm === nm)) nm = en ? ESUR[(ESUR.indexOf(nm) + 1) % ESUR.length] : nm.slice(0, 2) + K2[(K2.indexOf(nm[2]) + 1) % K2.length];
      out.push({ no, nm, pos: BPOS[i], avg: 220 + (h >>> 3) % 120, hr: (h >>> 9) % 34 }); }
    return out; };
  function geo(c) {
    const x = c.CX, H = c.H, FT = c.G - 110, hp = [x, H - 34];
    return { FT, hp, b1: [x + 130, H - 84], b2: [x, H - 134], b3: [x - 130, H - 84], mound: [x, H - 82], bt: FT - 140, screen: [x - 48, FT - 136, 96, 64] };
  }
  const capOn = (q, lk, cy, col) => { const L = lk.lift || 0; q.fillStyle = col; q.fillRect(7 + 4, cy - 2 - L, 8, 3); q.fillRect(7 + 3, cy + 1 - L, 10, 1); q.fillRect(7 + 13, cy + 1 - L, 4, 1); };
  function bsetup(scene, c, Sp, opt = {}) {
    const day = Math.floor((Date.now() + 9 * 3600e3) / 86400e3), cl = opt.club && opt.club.mlb, G = geo(c), x = c.CX, W = c.W;
    const BHOME = cl ? MLB[cl] : BHOME0, away = cl ? MLBAWAY[day % MLBAWAY.length] : BAWAY[day % BAWAY.length], seat = BHOME.seat || '#2f5aa8';
    const mk = (id, team, pos, extra = {}) => { const lk = { ...Sp.look(id, 'claude') }; lk.tie = null; delete lk.outfit; delete lk.acc;
      return { lk, kit: team, x: pos[0], y: pos[1], hx: pos[0], hy: pos[1], dir: 1, ...extra }; };
    const F = [['P', G.mound], ['C', [x, G.hp[1] + 10]], ['1B', [x + 118, G.b1[1] - 8]], ['2B', [x + 62, G.b2[1] + 8]], ['SS', [x - 62, G.b2[1] + 8]], ['3B', [x - 118, G.b3[1] - 8]],
      ['LF', [x - W * .3, G.FT + 44]], ['CF', [x, G.FT + 34]], ['RF', [x + W * .3, G.FT + 44]]];
    const RA = roster(away, !!cl), RH = roster(BHOME, !!cl); let bi = hsh('bi/' + day) % 9;
    const fielders = F.map(([k, pos], i) => mk('bb/f/' + i + '/' + day, away, pos, { pos: k, dir: k === 'C' ? 1 : -1, no: RA[i].no, nm: RA[i].nm }));
    const batter = () => { const r = RH[bi % 9], p = mk('bb/h/' + r.no, BHOME, [G.hp[0] - 16, G.hp[1] + 2], { no: r.no, nm: r.nm, bi: bi % 9 }); bi++; return p; };
    // the line score so far: earlier innings by the day's hash, so the board is not empty when we walk in
    const inn0 = 1 + day % 7, line = [[], []], rs = (k, i) => { const v = hsh('line/' + day + '/' + k + '/' + i) % 10; return v < 6 ? 0 : v < 8 ? 1 : v < 9 ? 2 : 3; };
    for (let i = 0; i < inn0; i++) { line[0][i] = rs(0, i); line[1][i] = i < inn0 - 1 ? rs(1, i) : 0; }
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    // fans in the outfield stands (front view; the away end is the left, the 3루 side)
    const looks = fanLooks(Sp, [BHOME, away]), fans = [], sh = (i) => Math.round(30 + 54 * Math.min(1, Math.abs(i - x) / (W * .5)) ** 1.3);
    const poles = [-1, 1].map((k) => Math.round(G.hp[0] + k * (G.b1[0] - G.hp[0]) * 2.6));
    const stand = stands(c, [{ y0: G.FT - 90, y1: G.FT, fits: (sx, y) => G.FT - y + 4 <= Math.min(sh(sx), sh(sx + SEAT)) }],
      (sx) => (Math.abs(sx - x) < W * .3 ? seat : cl ? (sx < x ? '#2f5aa8' : '#3a6ab8') : sx < x ? '#c8262a' : '#e8862a'), (sx) => (sx < x ? 1 : 0),
      (sx, y) => (sx + SEAT > x - 94 && sx < x + 94 && y < G.FT - 34) || (sx + SEAT > x - 50 && sx < x + 50) || poles.some((p) => sx - 2 < p && p < sx + SEAT + 2));
    // the home crowd in front of us (seen from behind) and the cheerleaders on their stage
    const W2 = Sp.ROAM_W, H2 = Sp.ROAM_H + (Sp.ROAM_UP || 0), cy = 7 + H2 - Sp.ROAM_H, SH = ['#f4f4f4', '#1f2f6a', '#c8262a', '#f2c230', '#3f9b4a', '#e8a0b0', '#7a7e88'];
    const backs = (id, dress) => [0, 1].map((f) => { const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const q = cv.getContext('2d');
      const lk = { ...Sp.look(id, 'claude') }; lk.tie = null; delete lk.outfit; delete lk.acc; Sp.drawRoamer(q, lk, 'jacks', f, 1); dress(q, lk, f ? cy - 2 : cy, f); window.MeoWear.back(q, lk, f ? cy - 2 : cy); return cv; });
    const crowd = [], stage = cl ? [0, 0] : [16, 16 + 4 * 28 + 6];   // MLB parks have no cheer stage
    for (let i = 0; i < 12; i++) crowd.push(backs('bb/crowd/' + i, (q, lk, y) => window.MeoWear.kit(q, lk, y, i % 3 ? { a: SH[i % SH.length], s: '#3a3e4a' } : BHOME)));
    const front = [];
    for (let i = stage[1] + 4; i < W; i += 21) { if (Math.abs(i - x) < 44) continue; front.push({ x: i, feet: c.H + 8 + (i % 3) * 2, ph: i % 5, frames: crowd[(i * 7) % 12] }); }
    const cheer = cl ? [] : [0, 1, 2, 3].map((k) => ({ x: stage[0] + 10 + k * 28, ph: k % 2, frames: backs('bb/cheer/' + k, (q, lk, y, f) => window.MeoWear.cheer(q, lk, y, '#1f2f6a', f)) }));
    scene.fb = { kind: 'baseball', fanTeams: [BHOME, away], cheerCol: '#1f2f6a', umps: [{ x, y: G.hp[1] + 22, dir: 1, hx: 3, v: 'back' }, { x: G.b1[0] + 30, y: G.b1[1] + 8, dir: -1, hx: 7, v: 'front' }], en: !!cl, home: BHOME, G, away, fielders, batter: batter(), newBatter: batter, runner: null, ball: { x: G.mound[0], y: G.mound[1], h: 14 }, phase: 'wind', pt: 0,
      stand, looks, seatCy: 7 + (Sp.ROAM_UP || 0), bases: [null, null, null], movers: [], score: [sum(line[1]), sum(line[0])], line, rosters: [RA, RH], outs: 0, inning: inn0, msg: '', msgT: 0, fans, front, cheer, stage, last: 0 };
  }
  const lerp = (a, b, f) => a + (b - a) * f;
  // Runners stay on their bases between plate appearances. A hit sends everyone on base (and the batter) n bases on,
  // one base after another; whoever reaches home scores. Ground balls and fly balls are mostly outs, as in a real game.
  function bstep(fb, dt, W) {
    const G = fb.G, b = fb.ball, rnd = Math.random, P = fb.fielders[0], B = [G.b1, G.b2, G.b3, G.hp];
    fb.pt += dt; fb.msgT = Math.max(0, fb.msgT - dt);
    const say = (m) => { fb.msg = m; fb.msgT = 2.2; };
    const go = (p, tx, ty, sp) => { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); p.moving = d > 2; if (!p.moving) return true;
      const k = Math.min(d, sp * dt) / d; p.x += dx * k; p.y += dy * k; if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1; return false; };
    const advance = (n, batter) => { const list = [];
      for (let k = 2; k >= 0; k--) if (fb.bases[k]) list.push([fb.bases[k], k]); if (batter) list.push([batter, -1]);
      fb.bases = [null, null, null];
      for (const [p, k] of list) { const to = Math.min(3, k + n), path = []; for (let j = k + 1; j <= to; j++) path.push(B[j]); fb.movers.push({ p, to, path }); } };
    for (const f of fb.fielders) f.moving = false;
    for (const m of fb.movers) if (m.path.length && go(m.p, m.path[0][0], m.path[0][1], 58)) { m.path.shift();
      if (!m.path.length) { if (m.to === 3) { fb.score[0]++; if (fb.line) fb.line[1][fb.inning - 1] = (fb.line[1][fb.inning - 1] || 0) + 1; if (fb.phase !== 'hr') say('득점!'); } else fb.bases[m.to] = m.p; } }
    if (fb.movers.every((m) => !m.path.length)) fb.movers = [];
    if (fb.phase === 'wind') { Object.assign(b, { x: P.x + 6, y: P.y, h: 18 }); if (fb.pt > 1.1) { fb.phase = 'pitch'; fb.pt = 0; } }
    else if (fb.phase === 'pitch') { const f = Math.min(1, fb.pt / .45); Object.assign(b, { x: lerp(P.x + 6, G.hp[0], f), y: lerp(P.y, G.hp[1], f), h: 14 - 4 * f });
      if (f >= 1) { fb.pt = 0; const r = rnd();
        if (r < .3) { say(r < .18 ? '스트라이크!' : '볼'); fb.phase = 'reset'; fb.swing = r < .18 ? .3 : 0; }
        else if (r < .36) { const n = 1 + fb.bases.filter(Boolean).length; say(n > 1 ? n + '점 홈런!!' : '홈런!!'); fb.phase = 'hr'; fb.swing = .3;
          fb.tgt = [G.hp[0] + (rnd() - .5) * W * .8, G.FT - 30]; advance(4, fb.batter); fb.batter = null; }
        else if (r < .68) { fb.swing = .3; const n = rnd() < .22 ? 2 : 1, gap = [-.15, .15, -.42, .42][Math.floor(rnd() * 4)];
          fb.tgt = [G.hp[0] + gap * W + (rnd() - .5) * 30, G.FT + 40 + rnd() * 34];
          fb.chaser = fb.fielders.slice(6).reduce((a, z) => (Math.abs(z.x - fb.tgt[0]) < Math.abs(a.x - fb.tgt[0]) ? z : a));
          fb.hitMsg = n > 1 ? '2루타!' : '안타!'; advance(n, fb.batter); fb.batter = null; fb.phase = 'hit'; fb.thrown = false; }
        else { fb.swing = .3; const f2 = fb.fielders[2 + Math.floor(rnd() * 7)], fly = rnd() < .5;
          fb.tgt = [f2.hx + (rnd() - .5) * 40, Math.max(G.FT + 26, Math.min(G.hp[1] - 40, f2.hy + (rnd() - .5) * 20))]; fb.chaser = f2; fb.fly = fly; fb.flight = fly ? 1.5 : .8;
          fb.phase = 'out'; fb.runner = fb.batter; fb.batter = null; } } }
    else if (fb.phase === 'hit') {                       // a clean hit into a gap: the fielder runs it down and throws it back in
      if (!fb.thrown) { const f = Math.min(1, fb.pt / 1.1); Object.assign(b, { x: lerp(G.hp[0], fb.tgt[0], f), y: lerp(G.hp[1], fb.tgt[1], f), h: 24 * Math.sin(Math.PI * f) });
        if (f >= 1 && fb.msg !== fb.hitMsg) say(fb.hitMsg);
        if (go(fb.chaser, fb.tgt[0], fb.tgt[1], 46) && f >= 1) { fb.thrown = true; fb.pt = 0; fb.from = [fb.chaser.x, fb.chaser.y]; } }
      else { const f = Math.min(1, fb.pt / .7); Object.assign(b, { x: lerp(fb.from[0], G.b2[0], f), y: lerp(fb.from[1], G.b2[1] + 10, f), h: 14 * Math.sin(Math.PI * f) });
        if (f >= 1 && !fb.movers.length) { fb.phase = 'reset'; fb.pt = 0; } } }
    else if (fb.phase === 'out') {                       // a ball hit at someone: caught on the fly, or fielded and thrown to first
      const r = fb.runner, toFirst = go(r, G.b1[0], G.b1[1], 52); r.safe = toFirst;
      if (!fb.thrown) { const f = Math.min(1, fb.pt / fb.flight); Object.assign(b, { x: lerp(G.hp[0], fb.tgt[0], f), y: lerp(G.hp[1], fb.tgt[1], f), h: (fb.fly ? 70 : 6) * Math.sin(Math.PI * f) });
        if (go(fb.chaser, fb.tgt[0], fb.tgt[1], 80) && f >= 1) { if (fb.fly) { say('아웃! (뜬공)'); fb.outs++; fb.runner = null; fb.phase = 'reset'; fb.pt = 0; }
          else { fb.thrown = true; fb.pt = 0; fb.from = [fb.chaser.x, fb.chaser.y]; } } }
      else { const f = Math.min(1, fb.pt / .45); Object.assign(b, { x: lerp(fb.from[0], G.b1[0], f), y: lerp(fb.from[1], G.b1[1], f), h: 10 + 10 * Math.sin(Math.PI * f) });
        if (f >= 1) { if (r.safe) { say('내야안타!'); advance(1, null); fb.bases[0] = r; } else { say('아웃!'); fb.outs++; } fb.runner = null; fb.phase = 'reset'; fb.pt = 0; } } }
    else if (fb.phase === 'hr') { const f = Math.min(1, fb.pt / 1.6); Object.assign(b, { x: lerp(G.hp[0], fb.tgt[0], f), y: lerp(G.hp[1], fb.tgt[1], f), h: 120 * Math.sin(Math.PI * f * .8) });
      if (f >= 1 && !fb.movers.length) { fb.phase = 'reset'; fb.pt = 0; } }
    if (fb.phase === 'reset') {
      let home = true; for (const f of fb.fielders) home = go(f, f.hx, f.hy, 60) && home;
      if (fb.pt > 1.3 && home && !fb.movers.length) { if (fb.outs >= 3) { fb.outs = 0; fb.bases = [null, null, null]; fb.inning = fb.inning % 9 + 1; if (fb.inning === 1) { fb.score = [0, 0]; fb.line = [[], []]; }   // a new game after the ninth
          const r = rnd() < .4 ? 1 + (rnd() < .25) : 0; fb.score[1] += r; fb.line[0][fb.inning - 1] = r; fb.line[1][fb.inning - 1] = 0; }
        fb.batter = fb.newBatter(); fb.phase = 'wind'; fb.pt = 0; fb.swing = 0; fb.thrown = false; } }
    fb.swing = Math.max(0, (fb.swing || 0) - dt);
  }
  // a baseball with its two red seams and their stitches
  const ballN = (x, y, r, a) => { const g = NC.g, s = NC.s, R = r * s; g.save(); g.translate((x - NC.cam) * s, y * s); g.rotate(a);
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = '#fbfaf2'; g.fill(); g.save(); g.clip();
    g.beginPath(); g.arc(R * .35, R * .4, R * 1.1, 0, 7); g.fillStyle = 'rgba(120,110,90,.16)'; g.fill();
    for (const k of [-1, 1]) { const cx = k * R * 1.3, rr = R * .95; g.beginPath(); g.arc(cx, 0, rr, 0, 7); g.lineWidth = Math.max(.5, R * .1); g.strokeStyle = '#d02a2e'; g.stroke();
      g.lineWidth = Math.max(.4, R * .07); for (let q = -1.1; q <= 1.11; q += .37) { const th = (k > 0 ? Math.PI : 0) + q, ux = Math.cos(th), uy = Math.sin(th);
        g.beginPath(); g.moveTo(cx + ux * rr * .84 - uy * R * .08, uy * rr * .84 + ux * R * .08); g.lineTo(cx + ux * rr * 1.16 + uy * R * .08, uy * rr * 1.16 - ux * R * .08); g.stroke(); } }
    g.restore(); g.beginPath(); g.arc(0, 0, R, 0, 7); g.lineWidth = Math.max(.6, R * .13); g.strokeStyle = '#4a4238'; g.stroke(); g.restore(); };
  // the whole scoreboard at screen resolution: both line-ups, the batter on the big screen, the call, the line score (1-9, R), outs and bases
  function boardN(fb, t, c) { const g = NC.g, s = NC.s, G = fb.G, x0 = c.CX - 116, y0 = G.bt - 26, bw = 232, bh = G.FT - 34 - y0, en = fb.en;
    const X = (v) => (v - NC.cam) * s, Y = (v) => v * s, FF = '"Helvetica Neue", Arial, "Apple SD Gothic Neo", sans-serif';
    if (X(x0 + bw) < 0 || X(x0) > NC.vw) return;
    const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(X(x), Y(y), w * s, h * s); };
    const tx = (str, x, y, size, col, al, wt, maxw) => { g.font = (wt || 700) + ' ' + size * s + 'px ' + FF; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(str, X(x), Y(y), maxw ? maxw * s : undefined); };
    const [RA, RH] = fb.rosters, cur = fb.cur, hc = lum(fb.home.c || '#000') < 40 ? '#4a6ad0' : fb.home.c, ac = lum(fb.away.c || fb.away.a) < 40 ? '#8a90a0' : fb.away.c || fb.away.a;
    box(x0 - 3, y0 - 3, bw + 6, bh + 6, '#2b303c'); box(x0 - 3, y0 - 3, bw + 6, 1, '#5a6272'); box(x0, y0, bw, bh, '#070910');
    // line-ups (away left, home right)
    const col = (R, x, team, tc, home) => { box(x, y0 + 2, 47, 9, tc); tx(team.name, x + 23.5, y0 + 6.8, 6.6, lum(tc) > 150 ? '#10121a' : '#ffffff', 'center', 800);
      R.forEach((r, i) => { const y = y0 + 17 + i * 8.4, on = home && cur && cur.bi === i;
        if (on) box(x, y - 4.1, 47, 8.2, 'rgba(242,194,48,.22)');
        tx(String(r.no), x + 9.5, y, 5.6, on ? '#ffd84a' : '#8fb4ff', 'right', 700); tx(r.nm, x + 12, y, en ? 5.2 : 6.2, on ? '#ffffff' : '#c8ccd8', 'left', on ? 700 : 500, 34); }); };
    col(RA, x0 + 2, fb.away, ac, false); col(RH, x0 + bw - 49, fb.home, hc, true);
    // top line: the score, or the call flashing
    const mx = c.CX, flash = fb.msgT > 0 && Math.floor(t * 4) % 2;
    if (fb.msgT > 0) { if (flash) tx(en ? benglish(fb.msg) : fb.msg, mx, y0 + 7, 8.4, '#ffd84a', 'center', 800, 126); }
    else { tx(fb.away.name, mx - 18, y0 + 7, 7, '#c8ccd8', 'right', 700); tx(fb.score[1] + ' : ' + fb.score[0], mx, y0 + 7, 9, '#ffffff', 'center', 800); tx(fb.home.name, mx + 18, y0 + 7, 7, '#c8ccd8', 'left', 700); }
    // the big screen: the batter up close on the club colour, number, name and the season line
    const sx = mx - 64, sy = y0 + 13.5, sw = 128, sh = 66;
    g.save(); g.beginPath(); g.rect(X(sx), Y(sy), sw * s, sh * s); g.clip();
    const gr = g.createLinearGradient(X(sx), Y(sy), X(sx + sw), Y(sy + sh)); gr.addColorStop(0, hc); gr.addColorStop(1, '#0a0c14'); g.fillStyle = gr; g.fillRect(X(sx), Y(sy), sw * s, sh * s);
    g.globalAlpha = .12; g.fillStyle = '#ffffff'; for (let k = -2; k < 9; k++) { g.beginPath(); g.moveTo(X(sx + k * 14), Y(sy + sh)); g.lineTo(X(sx + k * 14 + 26), Y(sy)); g.lineTo(X(sx + k * 14 + 32), Y(sy)); g.lineTo(X(sx + k * 14 + 6), Y(sy + sh)); g.fill(); } g.globalAlpha = 1;
    if (cur) { const r = RH[cur.bi]; if (!cur.wear) cur.wear = WEAR.baseball(cur.kit, cur.no); if (!cur.nk) cur.nk = kindOf('bb/' + cur.kit.name + '/' + cur.no, 5, 0);
      const hh = 116, im = cat(cur.nk, 'front', cur.wear, null, hh * s * NC.dpr, 512) || cur.bigIm; if (im) { cur.bigIm = im; const H = hh * s, Wd = H * im.width / im.height; g.drawImage(im, X(sx + 33) - Wd / 2, Y(sy + 1), Wd, H); }
      tx(String(r.no), sx + sw - 6, sy + 19, 27, 'rgba(255,255,255,.92)', 'right', 800);
      box(sx + 62, sy + 38, sw - 62, 12, 'rgba(7,9,16,.78)'); tx(r.nm, sx + 66, sy + 44.4, en ? 7.4 : 8.6, '#ffffff', 'left', 800, sw - 70);
      tx((en ? 'AVG ' : '타율 ') + '.' + r.avg + (en ? '   HR ' : '  홈런 ') + r.hr, sx + 66, sy + 57, 5.6, '#ffd84a', 'left', 700, sw - 70); }
    g.restore(); g.lineWidth = Math.max(1, .5 * s); g.strokeStyle = '#2a3040'; g.strokeRect(X(sx), Y(sy), sw * s, sh * s);
    // line score: ten columns (1-9 and R) by three rows
    const lx = mx - 64, ly = y0 + 81, cw = 10.4, rh = (bh - 83) / 3, L = fb.line, W0 = 21;
    for (let r = 0; r < 3; r++) { const y = ly + r * rh + rh / 2; if (r) box(lx, ly + r * rh + .4, 128, rh - .8, r === 2 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.03)');
      tx(r === 0 ? '' : (r === 1 ? fb.away : fb.home).name, lx + W0 / 2, y, 6.4, '#ffffff', 'center', 800, W0 - 2);
      for (let i = 0; i < 10; i++) { const cx = lx + W0 + (i + .5) * (i === 9 ? cw : cw) + (i === 9 ? 2 : 0), now = i === fb.inning - 1;
        if (r === 0) tx(i === 9 ? 'R' : String(i + 1), cx, y, 5.8, now ? '#ffd84a' : '#8a90a0', 'center', 700);
        else if (i === 9) tx(String(fb.score[r === 1 ? 1 : 0]), cx, y, 8, '#ffd84a', 'center', 800);
        else { const v = L[r - 1][i]; if (v != null) tx(String(v), cx, y, 7.2, now && r === 2 ? '#ffffff' : '#c8ccd8', 'center', 700); } } }
    // inning, outs and the base diamond under the line-ups' inner edge
    const by = y0 + 98; tx(en ? 'BOT ' + fb.inning : fb.inning + '회말', x0 + 4, by + 3, 7, '#9ad0ff', 'left', 800, 42);
    tx(en ? 'OUT' : '아웃', x0 + 4, by + 19, 6, '#8a90a0', 'left', 700);
    for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(X(x0 + 29 + k * 11), Y(by + 18.6), 3.6 * s, 0, 7); g.fillStyle = k < fb.outs ? '#e83a3a' : '#2a2e3a'; g.fill(); }
    const dx = x0 + bw - 25.5, dy = by + 17; for (const [k, ax, ay] of [[0, 9, 0], [1, 0, -9], [2, -9, 0]]) { g.save(); g.translate(X(dx + ax), Y(dy + ay)); g.rotate(Math.PI / 4); g.fillStyle = fb.bases[k] ? '#ffd84a' : '#2a2e3a'; g.fillRect(-4.6 * s, -4.6 * s, 9.2 * s, 9.2 * s); g.restore(); }
  }
  function bframe(fb, g, t, Sp, wg, walkC, base, c) {
    const dt = Math.min(.2, fb.last ? t - fb.last : .09); fb.last = t; bstep(fb, dt, c.W);
    const T = window.MeoShops, G = fb.G, hype = fb.msgT > 0 && /홈런|안타/.test(fb.msg);
    if (NC) drawFansN(g, fb, t, hype && /홈런/.test(fb.msg)); else drawFans(g, fb, t, hype && /홈런/.test(fb.msg));
    g.drawImage(base, 0, G.FT, c.W, 18, 0, G.FT, c.W, 18);
    // scoreboard: the score across the top of the screen (flashing the call), the inning and outs under it
    const [vx, vy, vw, vh] = G.screen;
    px(g, vx, vy, '#0a0c12', vw, 14); px(g, vx, vy + vh - 13, '#0a0c12', vw, 13);
    if (fb.batter) fb.cur = fb.batter;
    if (T && !NC) { if (fb.msgT > 0 && Math.floor(t * 4) % 2) T.text(g, fb.en ? benglish(fb.msg) : fb.msg, vx + vw / 2, vy + 1, '#f2c230', { align: 'c' });
      else T.text(g, fb.home.name + ' ' + fb.score[0] + ' : ' + fb.score[1] + ' ' + fb.away.name, vx + vw / 2, vy + 1, '#ffffff', { align: 'c' });
      T.text(g, fb.en ? 'BOT ' + fb.inning + '  ' + fb.outs + ' OUT' : fb.inning + '회말 ' + fb.outs + '아웃', vx + vw / 2 - 10, vy + vh - 13, '#9ad0ff', { align: 'c' });
      const dx0 = vx + vw - 14, dy0 = vy + vh - 7;                         // the base diamond: lit where a runner stands
      for (const [k, ox, oy] of [[0, 4, 0], [1, 0, -4], [2, -4, 0]]) px(g, dx0 + ox, dy0 + oy, fb.bases[k] ? '#f2c230' : '#3a3e4a', 3, 3); }
    // players, back to front, then the ball
    const cy = 7 + walkC.height - Sp.ROAM_H;
    const drawP = (p, pose) => { try { Sp.drawRoamer(wg, p.lk, pose, Math.floor(t * 6 + p.hx), Math.floor(t * 6 + p.hx)); } catch { return; }
      window.MeoWear.kit(wg, p.lk, cy, p.kit); capOn(wg, p.lk, cy, p.kit.cap); const x = Math.round(p.x), y = Math.round(p.y) - walkC.height;
      if (p.dir > 0) g.drawImage(walkC, x - 14, y); else { g.save(); g.translate(x - 14 + walkC.width, y); g.scale(-1, 1); g.drawImage(walkC, 0, 0); g.restore(); } };
    const ppl = [...fb.fielders.map((p) => [p, p.moving ? 'walk' : 'look'])];
    if (fb.batter) ppl.push([fb.batter, 'look']); if (fb.runner) ppl.push([fb.runner, 'walk']);
    for (const r of fb.bases) if (r) ppl.push([r, 'look']); for (const m of fb.movers) if (m.path.length) ppl.push([m.p, 'walk']);
    if (NC) {   // new cats: fielders face us, the catcher and the plate umpire are seen from behind, the batter from the side
      const B = window.CatBreed; boardN(fb, t, c); if (!fb.pw) fb.pw = { h: WEAR.baseball(fb.home), a: WEAR.baseball(fb.away), u: WEAR.ump(), f: [...WEAR.fan(fb.home), ...['#f4f4f4', '#c8262a', '#f2c230', '#3f9b4a', '#e8a0b0'].map((a) => wr({ top: `tee:${a}:#3a3e4a` }))], c: WEAR.cheer(fb.cheerCol) };
      const all = [...ppl, ...fb.umps.map((u) => [u, 'ump'])].sort((a, z) => a[0].y - z[0].y);
      // the ball goes in the order of the ground too — the catcher and the umpire, nearer to us, cover it
      const b = fb.ball; let ballD = !(fb.phase !== 'reset' || fb.msgT > 1.5); const ball = () => { ballD = true; odot(b.x, b.y + .5, 2, .7, 'rgba(0,0,0,.3)'); ballN(b.x, b.y - b.h - 1.5, 2.3, fb.phase === 'wind' ? .4 : t * 9); };
      for (const [p, pose] of all) { const bat = p === fb.batter; if (!ballD && p.y > b.y + (p.pos === 'C' || p.v === 'back' ? .5 : 7)) ball();
        if (pose === 'ump') drawPN(p, t, fb.pw.u, 'ump/' + p.hx, p.v);
        else drawPN(p, t, p.no ? p.wear || (p.wear = WEAR.baseball(p.kit, p.no)) : p.kit === fb.home ? fb.pw.h : fb.pw.a, p.no ? 'bb/' + p.kit.name + '/' + p.no : 'bb/' + Math.round(p.hx) + '/' + Math.round(p.hy), pose === 'walk' ? 'run' : bat ? 'side' : p.pos === 'C' ? 'back' : 'front');
        if (bat) { const hx = p.x + 5, hy = p.y - 15; if (fb.swing > 0) oline(hx, hy + 1, hx + 15, hy - 1, '#c89a5a', 1.8); else oline(hx, hy, hx - 5, hy - 15, '#c89a5a', 1.8); } }
      if (!ballD) ball();
      const L = B.list, hp = PL * NC.s * NC.dpr;
      for (const f of fb.front) { const k = hsh('front' + f.x) % 14, kind = L[(k * 5 + 1) % L.length].id, w = fb.pw.f[k % fb.pw.f.length], im = (hype ? cat(kind, 'back', w, B.pose('cheer', t * 1.8 + f.ph / 5, 4), hp) : null) || cat(kind, 'back', w, null, hp);
        put(im, f.x + 7, f.feet - (hype ? 1 : 0), PL); }
      const [s0, s1] = fb.stage, sy = c.H - 14;
      fb.cheer.forEach((ch, i) => { const kind = L[(i * 9 + 4) % L.length].id, im = cat(kind, 'back', fb.pw.c, B.pose('cheer', t * .9 + ch.ph / 2, 4), hp) || cat(kind, 'back', fb.pw.c, null, hp); put(im, ch.x + 7, sy + 1, PL); });
      if (s1 > s0) px(g, s0, sy, '#1f2f6a', s1 - s0, 14); if (s1 > s0) px(g, s0, sy, '#f2c230', s1 - s0, 2); for (let i = s0 + 6; i < s1; i += 16) px(g, i, sy + 5, '#f4f4f4', 8, 4);
      return; }
    for (const [p, pose] of ppl.sort((a, z) => a[0].y - z[0].y)) {
      drawP(p, pose);
      if (p === fb.batter) { const hx = Math.round(p.x) + 4, hy = Math.round(p.y) - 22, sw = fb.swing > 0;   // the bat
        for (let k = 0; k < 14; k++) px(g, sw ? hx + k : hx - 2 - Math.round(k * .4), sw ? hy + 2 : hy - k, '#c89a5a', 2, 2); }
    }
    const b = fb.ball; if (fb.phase !== 'reset' || fb.msgT > 1.5) { px(g, b.x - 2, b.y, 'rgba(0,0,0,.3)', 4, 1); px(g, b.x - 1, b.y - b.h - 3, '#f4f4f4', 3, 3); px(g, b.x, b.y - b.h - 2, '#c8262a'); }
    // the home crowd from behind, and the cheer stage with its four cheerleaders
    for (const f of fb.front) { const fr = hype ? Math.floor(t * 8 + f.ph) % 2 : 0; g.drawImage(f.frames[fr], f.x - 7, f.feet - f.frames[0].height - (fr ? 3 : 0)); }
    const [s0, s1] = fb.stage, sy = c.H - 14;
    for (const ch of fb.cheer) { const fr = Math.floor(t * 3 + ch.ph) % 2; g.drawImage(ch.frames[fr], ch.x - 7, sy - ch.frames[0].height - (fr ? 2 : 0)); }
    if (s1 > s0) px(g, s0, sy, '#1f2f6a', s1 - s0, 14); if (s1 > s0) px(g, s0, sy, '#f2c230', s1 - s0, 2); for (let i = s0 + 6; i < s1; i += 16) px(g, i, sy + 5, '#f4f4f4', 8, 4);
  }
  window.MeoBall = { setup: (kind, scene, c, Sp, opt) => (kind === 'baseball' ? bsetup : setup)(scene, c, Sp, opt), frame, geo, fanWear: (k, i) => WEAR.fan(k)[(i || 0) % 3] };
})();
