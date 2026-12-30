/* street.js — 냥월드 landmark street view: a pixel street in front of one landmark, in the style of the Meowffice
 * title street (core/web/city.js): sky by the city's real sun, far skyline, the landmark in the middle, a street with
 * walking cats (core sprites.js via /core/sprites.js). Exposes window.Street.open(city, mark, cats) / close().
 * Everything is drawn in code at a small base resolution and scaled up by an integer factor.
 * Landmarks: SPECIAL[city/name] draws a hand-made one (from photo study); otherwise TYPE[type] draws a generic one.
 * Season (bare trees in winter etc.) follows the city's month and hemisphere.
 */
(function () {
  'use strict';
  const S = () => window.Sprites;
  const BH = 400, SH = 450, STREET = 84;
  const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
  const sh = s => { let h = 7; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const rnd = (a, b) => hash(a, b) / 4294967296;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, f) => { const x = hx(a), y = hx(b); return '#' + x.map((v, i) => clamp(Math.round(v + (y[i] - v) * f), 0, 255).toString(16).padStart(2, '0')).join(''); };
  const px = (g, x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const ln = (g, x0, y0, x1, y1, col, w = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) px(g, x0 + (x1 - x0) * i / n - (w >> 1), y0 + (y1 - y0) * i / n, col, w, 1); };
  // smooth value noise for textures (mountains, stone)
  function vn(x, y, sd) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = rnd(xi * 7 + sd, yi), b = rnd((xi + 1) * 7 + sd, yi), c = rnd(xi * 7 + sd, yi + 1), d = rnd((xi + 1) * 7 + sd, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  const fbm = (x, y, sd) => vn(x / 14, y / 14, sd) * .55 + vn(x / 6, y / 6, sd + 3) * .3 + vn(x / 2.5, y / 2.5, sd + 5) * .15;

  const TZ = { seoul: 'Asia/Seoul', tokyo: 'Asia/Tokyo', shanghai: 'Asia/Shanghai', singapore: 'Asia/Singapore', bangkok: 'Asia/Bangkok',
    mumbai: 'Asia/Kolkata', dubai: 'Asia/Dubai', istanbul: 'Europe/Istanbul', moscow: 'Europe/Moscow', cairo: 'Africa/Cairo',
    capetown: 'Africa/Johannesburg', berlin: 'Europe/Berlin', paris: 'Europe/Paris', london: 'Europe/London', newyork: 'America/New_York',
    toronto: 'America/Toronto', sf: 'America/Los_Angeles', mexico: 'America/Mexico_City', rio: 'America/Sao_Paulo',
    buenos: 'America/Argentina/Buenos_Aires', sydney: 'Australia/Sydney' };
  // per-city flavour: far skyline height, hills behind, left-hand traffic, bus colours
  const FLAVOR = { seoul: { hills: '#3c5a48', sky: 80, bus: ['#2f6fd0', '#3aa04a'], taxi: '#f08a3a' }, tokyo: { sky: 100, left: 1, kei: ['#9fd8c8', '#f2e6c8', '#f4b8c0', '#e8e8ec', '#a8c8e8', '#f2d070'], jtaxi: '#1f2a4f' }, shanghai: { sky: 120 }, singapore: { sky: 100, palms: 1, left: 1 },
    bangkok: { sky: 80, palms: 1, left: 1, moto: 7, tuk: [['#1e6ad0', '#2aa04a'], ['#e8342a', '#1e6ad0'], ['#2aa04a', '#f2c230'], ['#f2c230', '#e8342a'], ['#7a3ab0', '#2aa04a']] }, mumbai: { sky: 70, palms: 1, left: 1, tuk: [['#1a1a1e', '#f2c230'], ['#2a7a3a', '#f2c230']] }, dubai: { sky: 130, sand: 1, palms: 1 }, istanbul: { sky: 60, hills: '#55604a' },
    moscow: { sky: 70, snow: 1 }, cairo: { sky: 50, sand: 1, palms: 1 }, capetown: { sky: 50, hills: '#4a5a48', left: 1 }, berlin: { sky: 60 },
    paris: { sky: 50 }, london: { sky: 70, left: 1, bus: ['#d0281e'], deck: 1, cab: '#16161a' }, newyork: { sky: 150, taxi: '#f2c230' }, toronto: { sky: 100, snow: 1 }, sf: { sky: 90, hills: '#5a6a4a' },
    mexico: { sky: 60, hills: '#6a6a58' }, rio: { sky: 60, hills: '#3e6a44', palms: 1 }, buenos: { sky: 70 }, sydney: { sky: 90, left: 1 } };

  // ── sun: altitude (deg) and whether it is morning, at the city's place and now
  function sun(lat, lon, now) {
    const d0 = Date.UTC(now.getUTCFullYear(), 0, 0), doy = (now - d0) / 864e5;
    const dec = 23.44 * Math.sin(2 * Math.PI * (284 + doy) / 365) * Math.PI / 180;
    const utc = now.getUTCHours() + now.getUTCMinutes() / 60, solar = ((utc + lon / 15) % 24 + 24) % 24;
    const ha = (solar - 12) * 15 * Math.PI / 180, la = lat * Math.PI / 180;
    const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * 180 / Math.PI;
    return { alt, am: solar < 12, solar };
  }
  const SKY = { day: ['#4f8fd8', '#b8dcf2'], dawn: ['#3b4a86', '#f4b98c'], dusk: ['#2e2b62', '#ee8a68'], night: ['#090d26', '#232c58'] };
  function todOf(s) { return s.alt > 7 ? 'day' : s.alt > -7 ? (s.am ? 'dawn' : 'dusk') : 'night'; }
  function seasonOf(city, now) {
    if (Math.abs(city.lat) < 24) return 'summer';
    const m = (now.getUTCMonth() + (city.lat < 0 ? 6 : 0)) % 12;
    return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
  }

  // ── palette by light and season
  function palette(tod, season) {
    const n = tod === 'night', e = tod === 'dawn' || tod === 'dusk';
    const k = (c, f = .55) => n ? mix(c, '#0a0e22', f) : e ? mix(c, '#5a3c50', .25) : c;
    const LEAF = { summer: ['#6aa84f', '#4a8a3e', '#33663a'], spring: ['#9acb6a', '#6eaa4e', '#4a8040'], autumn: ['#e0a040', '#c8702e', '#8e4a2a'], winter: ['#9a8a74', '#7e705e', '#605648'] }[season];
    return { n, e, k, season, far: k('#8094b0', .6), far2: k('#6a7c9a', .6), farWin: n ? '#ffd98a' : k('#c9d8ea'),
      walk: k('#c2b6a4'), walkD: k('#a89a86'), walkL: k('#d4cab8'), kerb: k('#8a8276'), kerbL: k('#b0a898'), road: k('#4a4c55'), roadD: k('#41434b'), roadL: k('#55575f'),
      line: k('#e8c64a'), zebra: k('#e9e9e2'), iron: k('#2f3640'), ironL: k('#56606c'), lamp: n ? '#ffe7a0' : k('#d8e0e8'),
      leaf: k(LEAF[0]), leafM: k(LEAF[1]), leafD: k(LEAF[2]), pine: k('#4e7a4a'), pineD: k('#34543a'), pineL: k('#6a9460'), trunk: k('#6a4a34'), twig: k('#8a7462'), pineBark: k('#9a5a3a'),
      stone: k('#c9c0ae'), stoneD: k('#a89e8a'), stoneDD: k('#857c6c'), stoneL: k('#e2dccd'), red: k('#b8443a'), redD: k('#8e2f2a'), redL: k('#d0604c'),
      green: k('#3f8a72'), greenL: k('#6fb89a'), blue: k('#3a5f9a'), roofT: k('#4a4e58'), roofTD: k('#33363e'), roofTL: k('#6a6f7a'), eave: k('#2a2220'),
      gold: k('#d9b04a'), goldL: k('#f0d27a'), goldD: k('#a07a2a'), glass: k('#7fb0d8'), glassD: k('#5a86b0'), white: k('#eef0f2'), wood: k('#8a5a3a'),
      bronze: k('#5a5a44'), bronzeL: k('#8a8a62'), bronzeD: k('#3a3a2c'),
      sand: k('#e2c890'), sea: k('#3f7fb6'), seaL: k('#7ab4dc'), water: k('#3c6a8a'), win: n ? '#ffd98a' : k('#a9c4de'), winOff: k('#4a5468') };
  }

  // ── shared bits
  function tri(g, cx, top, h, col, slope = 1) { for (let i = 0; i < h; i++) px(g, cx - Math.round(i * slope), top + i, col, Math.round(i * slope) * 2 + 1, 1); }
  function disc(g, cx, cy, r, colFn) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) { const c = colFn(i, j); if (c) px(g, cx + i, cy + j, c); } }
  // sprite from strings: each char looks up a colour in map ('.' or missing = clear)
  function spr(g, x, y, rows, map, flip = false) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = map[r[i]]; if (col) px(g, flip ? x + r.length - 1 - i : x + i, y + j, col); } }); }
  // simple East-Asian roof (generic types)
  function eastRoof(g, cx, y, w, h, col, edge, lift = 4) {
    for (let i = 0; i <= h; i++) {
      const f = i / h, hw = Math.round(w / 2 * (0.42 + 0.58 * f));
      for (let x = -hw; x <= hw; x++) { const u = Math.abs(x) / (w / 2), up = Math.round(lift * Math.pow(u, 4));
        if (i === h) px(g, cx + x, y - up, edge, 1, 2); else if (u < .98) px(g, cx + x, y - h + i - (f > .7 ? up * (f - .7) / .3 : 0), col); }
    }
    px(g, cx - Math.round(w * .21) - 2, y - h - 1, edge, Math.round(w * .42) + 5, 2);
  }
  // Korean palace roof (photo study of 광화문): tile grooves, white-plastered ridge with 취두 ends, white hip lines with
  // 잡상 figures, round tile ends along the eave, dark under-eave and a 단청 bracket (공포) band. y = eave line.
  function hanokRoof(g, cx, y, w, h, P, lift = 8) {
    const hw0 = w / 2, upAt = (x, f) => lift * Math.pow(Math.min(1, Math.abs(x) / hw0), 3.2) * (f > .5 ? (f - .5) / .5 : 0);
    // under-eave shadow and brackets first (the roof overhangs them)
    for (let x = -Math.round(hw0 * .9); x <= Math.round(hw0 * .9); x++) { const up = Math.round(upAt(x, 1));
      px(g, cx + x, y - up + 1, P.eave, 1, 3);
      const k = ((x + 400) >> 1) % 4; px(g, cx + x, y - up + 4, [P.green, P.blue, P.green, P.red][k], 1, 2); if (((x + 400) & 3) === 0) px(g, cx + x, y - up + 4, P.goldL, 1, 1); }
    for (let i = 0; i <= h; i++) {
      const f = i / h, hw = Math.round(hw0 * (.38 + .62 * f));
      for (let x = -hw; x <= hw; x++) {
        const yy = Math.round(y - h + i - upAt(x, f));
        let col = ((x + 400) % 3 === 0) ? P.roofTD : P.roofT;   // tile rows (골)
        if (f < .18) col = P.roofTD; else if (i === h || i === h - 1) col = P.roofTL;
        px(g, cx + x, yy, col);
        if (i === h && ((x + 400) & 1)) px(g, cx + x, yy + 1, P.stoneL);            // round tile ends (막새)
      }
    }
    // hip lines (내림마루) with 잡상, ridge (용마루) with 취두
    const rx = Math.round(hw0 * .38);
    for (const s of [-1, 1]) {
      const x0 = cx + s * rx, x1 = cx + s * Math.round(hw0 * .97), y0 = y - h, y1 = y - lift - 1;
      ln(g, x0, y0, x1, y1, P.stoneL, 2); ln(g, x0, y0 + 1, x1, y1 + 1, P.roofTD, 1);
      for (let q = 0; q < 4; q++) { const t = .55 + q * .1, zx = x0 + (x1 - x0) * t, zy = y0 + (y1 - y0) * t; px(g, zx, zy - 3, P.roofTD, 2, 3); px(g, zx + (s > 0 ? 0 : 1), zy - 4, P.roofTD, 1, 1); }
      px(g, x0 - (s > 0 ? 0 : 3), y0 - 7, P.roofTD, 4, 6); px(g, x0 - (s > 0 ? -1 : 2), y0 - 9, P.roofTD, 2, 2);   // 취두
    }
    px(g, cx - rx, y - h - 4, P.stoneL, rx * 2, 3); px(g, cx - rx, y - h - 5, P.roofTD, rx * 2, 1); px(g, cx - rx, y - h - 1, P.roofTD, rx * 2, 1);
    return y - h - 9;
  }
  function windows(g, x, y, w, h, P, seed, gap = 4, ww = 2, wh = 3) {
    for (let j = y + 3; j < y + h - wh; j += wh + 3) for (let i = x + 2; i < x + w - ww; i += gap) px(g, i, j, rnd(seed + i, j) < (P.n ? .45 : .9) ? P.win : P.winOff, ww, wh);
  }
  // trees: leafy crowns made of shaded blobs, or bare branches in winter
  function limb(g, x, y, a, len, d, P, seed, w) {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; ln(g, x, y, x2, y2, d > 2 ? P.trunk : P.twig, w);
    if (d <= 0) return; const sp = .3 + rnd(seed, d) * .35;
    limb(g, x2, y2, a - sp, len * (.66 + rnd(seed, 7) * .12), d - 1, P, seed * 3 + 1, Math.max(1, w - 1));
    limb(g, x2, y2, a + sp * .9, len * (.64 + rnd(seed, 9) * .12), d - 1, P, seed * 5 + 2, Math.max(1, w - 1));
  }
  function tree(g, x, base, h, P, seed, kind = 'leaf') {
    if (kind === 'leaf' && P.season === 'winter') { limb(g, x, base, -Math.PI / 2 + (rnd(seed, 1) - .5) * .2, h * .36, 5, P, seed, 2); return; }
    if (kind === 'pine') return pine(g, x, base, h, P, seed);
    px(g, x - 1, base - h * .45, P.trunk, 3, h * .45);
    const blobs = 6;
    for (let k = 0; k < blobs; k++) { const bx = x + (rnd(seed, k) - .5) * h * .42, by = base - h * .62 + (rnd(seed, k + 9) - .5) * h * .34, r = Math.round(h * (.16 + rnd(seed, k + 3) * .08));
      disc(g, Math.round(bx), Math.round(by), r, (i, j) => { const l = -(i + j) / (r * 1.4) + (rnd(seed + i * 3, j + k) - .5) * .5; return l > .35 ? P.leaf : l > -.3 ? P.leafM : P.leafD; }); }
    if (P.season === 'spring' && rnd(seed, 50) < .5) for (let q = 0; q < h; q++) px(g, x + (rnd(seed, q) - .5) * h * .6, base - h * .62 + (rnd(seed, q + 99) - .5) * h * .5, P.k('#f4b8cc'), 2, 2);
  }
  // Korean red pine: leaning reddish trunk, flat layered crowns
  function pine(g, x, base, h, P, seed) {
    const lean = (rnd(seed, 1) - .5) * .5; let tx = x, ty = base;
    for (let i = 0; i < h * .8; i++) { tx = x + Math.sin(i / h * 2.2) * h * .08 + lean * i; ty = base - i; px(g, tx, ty, P.pineBark, 2, 1); }
    for (let k = 0; k < 4; k++) { const cy = base - h * (.45 + k * .15), cx = x + lean * h * (.45 + k * .15) + (rnd(seed, k) - .5) * h * .3, rw = Math.round(h * (.28 - k * .04)), rh = Math.max(2, Math.round(h * .07));
      for (let j = -rh; j <= rh; j++) for (let i = -rw; i <= rw; i++) if ((i * i) / (rw * rw) + (j * j) / (rh * rh) <= 1 + (rnd(seed + i, j) - .5) * .4) px(g, cx + i, cy + j, j < -rh * .3 ? P.pineL : (rnd(i, j + seed) < .5 ? P.pine : P.pineD)); }
  }
  function palm(g, x, base, h, P) {
    for (let i = 0; i < h; i++) px(g, x + Math.round(Math.sin(i / h * 1.2) * 3), base - i, P.trunk, 2, 1);
    const tx = x + Math.round(Math.sin(1.2) * 3), ty = base - h;
    for (const [dx, dy] of [[-1, 0], [1, 0], [-.7, .5], [.7, .5], [0, -.6]]) for (let k = 0; k < 11; k++) px(g, tx + dx * k, ty + dy * k + (k * k) / 16, P.pine, 2, 1);
  }
  function ridgeLine(g, c, base, amp, col, seed) {
    for (let x = 0; x < c.W; x++) { const v = Math.sin(x * .011 + seed) * .5 + Math.sin(x * .027 + seed * 2) * .3 + Math.sin(x * .061 + seed * 3) * .15;
      const h = Math.round(amp * (.55 + v * .45)); px(g, x, base - h, col, 1, h); }
  }
  // a textured mountain: forest (pines + leafy/bare trees by season), granite where `rock` says, lit from the left, hazed by `fog`
  function mountain(g, c, P, o) {
    const fogC = P.n ? '#141a38' : '#a8bcd0', f = o.fog || 0, F = col => f ? mix(col, fogC, f) : col;
    const cols = { pine: [P.pineL, P.pine, P.pineD].map(F), leaf: [P.leaf, P.leafM, P.leafD].map(F), rock: [P.stoneL, P.stone, P.stoneD, P.stoneDD].map(F) };
    let pk = 1; for (let i = -o.half; i <= o.half; i++) pk = Math.max(pk, o.hf(i));
    for (let i = -o.half; i <= o.half; i++) {
      const x = o.cx + i; if (x < 0 || x >= c.W) continue;
      let h = o.hf(i); if (h <= 0) continue; h = Math.round(h + (vn(x / 2.2, 0, o.seed) - .5) * 4);
      const slope = o.hf(i - 3) - o.hf(i + 3), lit = slope < 0 ? 0 : 2;   // facing left (rising to the right) = lit
      for (let y = o.base - h; y < o.base; y++) {
        const hh = o.base - y, n = fbm(x, y, o.seed), sh2 = vn(x / 4, y / 4, o.seed + 11);
        let col;
        const rk = o.rock ? (hh / pk - o.rock) * 1.6 + (n - .5) * 1.2 + (o.rockAt ? o.rockAt(i) : 0) : -1;
        if (rk > .1) { const q = n + (lit ? .08 : -.12) + (sh2 - .5) * .3; col = cols.rock[q > .68 ? 0 : q > .5 ? 1 : q > .34 ? 2 : 3];
          if (rnd(x, y) < .04) col = cols.rock[3]; }                                     // cracks
        else { const isPine = fbm(x + 300, y, o.seed + 1) > (o.pines != null ? o.pines : .45), set = isPine ? cols.pine : cols.leaf;
          const q = sh2 + (lit ? .1 : -.12) + (y === o.base - h ? .3 : 0); col = set[q > .62 ? 0 : q > .38 ? 1 : 2]; }
        px(g, x, y, col);
      }
    }
  }
  // copy what stands above `top` into the water below it, rippled, then tint
  function water(b, c, top, bot, P, seed) {
    for (let y = top; y < bot; y++) { const d = y - top, src = top - 1 - d; if (src < 0) break;
      b.drawImage(b.canvas, 0, src, c.W, 1, Math.round(Math.sin(y * .8 + seed) * (1 + d * .05)), y, c.W, 1); }
    b.fillStyle = P.water + 'a8'; b.fillRect(0, top, c.W, bot - top);
    for (let i = 0; i < c.W * (bot - top) / 60; i++) { const x = hash(i, 5) % c.W, y = top + 2 + hash(i, 6) % (bot - top - 2); px(b, x, y, mix(P.water, P.n ? '#8090c0' : '#ffffff', .35), 3 + hash(i, 7) % 6, 1); }
    px(b, 0, top, mix(P.water, '#000000', .3), c.W, 1);
  }
  // draw a scene function at a smaller scale (distance), e.g. 광화문 far behind the plaza
  function mini(b, fn, x, G, scale, P) {
    const W2 = 560, H2 = 360, t = document.createElement('canvas'); t.width = W2; t.height = H2; const tg = t.getContext('2d');
    fn(tg, { W: W2, H: H2, G: H2, CX: W2 / 2 }, P);
    b.imageSmoothingEnabled = true; b.drawImage(t, 0, 0, W2, H2, Math.round(x - W2 / 2 * scale), Math.round(G - H2 * scale), Math.round(W2 * scale), Math.round(H2 * scale)); b.imageSmoothingEnabled = false;
  }
  // low city blocks (houses, villas, apartments) with windows; red neon church crosses at night (very Seoul)
  // haze 0..1 fades blocks toward the far colour; hf(x) scales the height (e.g. lower in the middle to keep the view open)
  // sc scales floors, windows and widths (2+ for buildings right behind the sidewalk, at the cats' scale)
  function cityBlocks(g, c, P, y0, hmin, hmax, seed, crosses = false, haze = 0, hf = null, gap = 0, sc = 1) {
    const tones = ['#d8cdb8', '#c9b49a', '#b8826a', '#e4e0d6', '#a8a8a0', '#cfc2a8', '#9a8270'].map(v => mix(P.k(v, .62), P.far, haze));
    for (let x = -6, k = 0; x < c.W; k++) {
      const w = Math.round((10 + hash(seed, k) % 22) * sc), h = Math.round((hmin + hash(seed + 1, k) % (hmax - hmin)) * (hf ? hf(x) : 1)), col = tones[hash(seed + 2, k) % tones.length];
      px(g, x, y0 - h, col, w, h); px(g, x, y0 - h, mix(col, '#000000', .25), 1, h); px(g, x, y0 - h, mix(col, '#ffffff', .2), w, 1);
      { const fl = Math.round(5 * sc), ws = Math.round(2 * sc), st = Math.round(4 * sc);
        for (let j = y0 - h + Math.round(3 * sc); j < y0 - ws; j += fl) for (let i = x + ws; i < x + w - ws; i += st) { const on = rnd(i + seed, j) < (P.n ? .5 : .85);
          px(g, i, j, on ? (P.n ? '#ffd98a' : mix(col, '#3a4a5a', .45)) : mix(col, '#000000', .35), ws, ws); if (sc > 1.5) px(g, i, j + ws, mix(col, '#000000', .3), ws, 1); }
        if (sc > 1.5) { px(g, x, y0 - h, mix(col, '#000000', .35), w, 2); if (h > 30) px(g, x + 2, y0 - Math.round(9 * sc), P.k('#3a4048'), w - 4, Math.round(9 * sc));
          if (h > 30) for (let i = x + 3; i < x + w - 8; i += 9) px(g, i, y0 - Math.round(9 * sc) + 2, P.n && rnd(i, seed) < .7 ? '#ffe6a8' : P.glassD, 7, Math.round(9 * sc) - 3); } }
      if (hash(seed + 3, k) % 5 === 0) px(g, x + 2, y0 - h - Math.round(3 * sc), mix(col, '#000000', .3), Math.round(4 * sc), Math.round(3 * sc));                // rooftop tank
      if (crosses && P.n && hash(seed + 4, k) % 31 === 0) { const cx = x + (w >> 1); px(g, cx, y0 - h - 9, '#ff3a4a', 1, 8); px(g, cx - 2, y0 - h - 7, '#ff3a4a', 5, 1); }
      x += w + hash(seed + 5, k) % 3 + (gap && hash(seed + 6, k) % 3 === 0 ? 2 + hash(seed + 7, k) % gap : 0);
    }
  }

  // ── generic landmarks by type. Each draws centred at c.CX on the ground line c.G and returns its top y.
  const TYPE = {
    tower(g, c, P, s) { const H = 200 + s % 40, x = c.CX; px(g, x - 3, c.G - H, P.white, 6, H); px(g, x - 1, c.G - H - 30, P.stoneD, 2, 30);
      px(g, x - 10, c.G - H * .72, P.white, 20, 12); px(g, x - 10, c.G - H * .72 + 4, P.glass, 20, 3); px(g, x - 6, c.G - H * .38, P.white, 12, 6);
      for (let i = 0; i < 16; i++) px(g, x - 10 - i, c.G - i * 1.2, P.stoneD, 1, 1), px(g, x + 9 + i, c.G - i * 1.2, P.stoneD, 1, 1);
      if (P.n) px(g, x - 1, c.G - H - 32, '#ff5a4a', 2, 2); return c.G - H - 32; },
    building(g, c, P, s) { const H = 180 + s % 60, w = 52, x = c.CX - w / 2;
      px(g, x, c.G - H, P.glassD, w, H); for (let j = c.G - H + 2; j < c.G - 4; j += 4) px(g, x + 2, j, P.glass, w - 4, 2);
      for (let i = x + 6; i < x + w; i += 8) px(g, i, c.G - H, P.glassD, 1, H); tri(g, c.CX, c.G - H - 24, 24, P.glassD, .9); px(g, c.CX, c.G - H - 38, P.stoneD, 1, 14);
      return c.G - H - 38; },
    museum(g, c, P) { const w = 170, x = c.CX - w / 2, H = 74;
      px(g, x - 6, c.G - 8, P.stoneD, w + 12, 8); px(g, x, c.G - H, P.stone, w, H - 8);
      for (let i = 0; i < 11; i++) { const cx = x + 8 + i * 15; px(g, cx, c.G - H + 10, P.stoneL, 5, H - 18); px(g, cx - 1, c.G - H + 8, P.stoneD, 7, 2); }
      px(g, x - 4, c.G - H, P.stoneD, w + 8, 4); tri(g, c.CX, c.G - H - 24, 24, P.stone, 3.4); tri(g, c.CX, c.G - H - 18, 16, P.stoneD, 3.4);
      px(g, c.CX - 8, c.G - 26, P.roofT, 16, 18); return c.G - H - 24; },
    temple(g, c, P) { const x = c.CX; px(g, x - 56, c.G - 6, P.stoneD, 112, 6);
      for (let k = 0; k < 4; k++) { const y = c.G - 6 - k * 30, w = 80 - k * 14; px(g, x - w / 2 + 6, y - 22, P.red, w - 12, 22); hanokRoof(g, x, y - 20, w + 14, 9, P, 4); }
      px(g, x - 1, c.G - 6 - 4 * 30 - 26, P.gold, 2, 26); return c.G - 160; },
    palace(g, c, P) { const x = c.CX, w = 210; px(g, x - w / 2, c.G - 8, P.stoneD, w, 8);
      px(g, x - w / 2 + 10, c.G - 48, P.red, w - 20, 40); for (let i = x - w / 2 + 14; i < x + w / 2 - 12; i += 10) px(g, i, c.G - 44, P.wood, 3, 34);
      hanokRoof(g, x, c.G - 46, w + 16, 16, P, 7); px(g, x - 44, c.G - 80, P.red, 88, 18); return hanokRoof(g, x, c.G - 76, 120, 14, P, 6); },
    market(g, c, P, s) { const cols = [P.red, '#e0a040', P.green, '#4a7ac0', '#c86aa0'];
      for (let k = -4; k <= 4; k++) { const x = c.CX + k * 30 - 13, col = cols[(k + 4 + s) % cols.length];
        px(g, x, c.G - 30, P.wood, 2, 30); px(g, x + 24, c.G - 30, P.wood, 2, 30); for (let i = 0; i < 26; i += 4) px(g, x + i, c.G - 36, i % 8 ? col : P.white, 4, 8);
        px(g, x + 2, c.G - 14, P.wood, 22, 3); for (let i = 0; i < 5; i++) px(g, x + 4 + i * 4, c.G - 17, ['#e05a3a', '#f0c040', '#6ab04a'][(i + k + 9) % 3], 3, 3);
        if (P.n) px(g, x + 12, c.G - 28, '#ffcf6a', 3, 3); }
      return c.G - 40; },
    park(g, c, P, s) { for (let k = -6; k <= 6; k++) tree(g, c.CX + k * 22 + (s >> (k + 6)) % 7, c.G - 2, 44 + (hash(s, k) % 24), P, s + k);
      px(g, c.CX - 16, c.G - 8, P.stone, 32, 6); px(g, c.CX - 1, c.G - 20, P.seaL, 2, 12); px(g, c.CX - 12, c.G - 7, P.seaL, 24, 2); return c.G - 80; },
    statue(g, c, P) { const x = c.CX; px(g, x - 14, c.G - 44, P.stoneD, 28, 44); px(g, x - 18, c.G - 48, P.stone, 36, 4);
      px(g, x - 5, c.G - 92, P.greenL, 10, 44); px(g, x - 3, c.G - 102, P.greenL, 6, 10); px(g, x + 5, c.G - 108, P.greenL, 3, 24); return c.G - 108; },
    gate(g, c, P) { const x = c.CX; px(g, x - 44, c.G - 90, P.stone, 88, 90); px(g, x - 15, c.G - 55, P.roofT, 30, 55);
      for (let i = 0; i < 30; i++) { const d = (i - 15) / 15; px(g, x - 15 + i, c.G - 55 - Math.round(Math.sqrt(1 - d * d) * 15), P.roofT, 1, Math.round(Math.sqrt(1 - d * d) * 15)); }
      px(g, x - 48, c.G - 98, P.stoneD, 96, 8); return c.G - 98; },
    bridge(g, c, P) { const y = c.G - 34; px(g, 0, c.G - 2, P.sea, c.W, 4); px(g, 0, y, P.roofT, c.W, 5);
      for (const k of [-1, 1]) { const tx = c.CX + k * 90; px(g, tx - 4, y - 100, P.red, 8, 134); px(g, tx - 6, y - 66, P.red, 12, 3); px(g, tx - 6, y - 96, P.red, 12, 3);
        for (let i = 0; i < 180; i++) { const xx = tx - 90 + i, d = (i - 90) / 90; px(g, xx, y - 98 + Math.round(94 * (1 - d * d)), P.redD, 1, 1); } }
      return y - 102; },
    stadium(g, c, P) { const x = c.CX; for (let i = -100; i <= 100; i++) { const h = 62 - Math.round(i * i / 330); px(g, x + i, c.G - h, P.stone, 1, h); if (i % 6 === 0) px(g, x + i, c.G - h + 6, P.stoneD, 1, h - 12); }
      px(g, x - 102, c.G - 64, P.white, 204, 3); if (P.n) for (const k of [-1, 1]) { px(g, x + k * 90, c.G - 100, P.iron, 2, 38); px(g, x + k * 90 - 5, c.G - 104, '#fff6c0', 12, 5); } return c.G - 104; },
    mountain(g, c, P, s) { mountain(g, c, P, { cx: c.CX, base: c.G, half: 260, seed: s % 97, rock: .7, hf: i => 170 * Math.exp(-(i * i) / 9000) }); return c.G - 170; },
    beach(g, c, P) { px(g, 0, c.G - 44, P.sea, c.W, 32); for (let x = 0; x < c.W; x += 6) px(g, x, c.G - 38 + (x % 12 ? 0 : 2), P.seaL, 3, 1); px(g, 0, c.G - 12, P.sand, c.W, 12);
      for (let k = -4; k <= 4; k += 2) palm(g, c.CX + k * 44, c.G - 6, 54, P); for (let k = -3; k <= 3; k += 3) { px(g, c.CX + k * 32, c.G - 28, P.white, 1, 18); for (let i = -9; i <= 9; i++) px(g, c.CX + k * 32 + i, c.G - 29 + Math.abs(i) / 3, i % 4 < 2 ? P.red : P.white); }
      return c.G - 64; },
    wheel(g, c, P) { const x = c.CX, R = 90, cy = c.G - R - 16; for (let a = 0; a < 360; a += 2) { const r = a * Math.PI / 180; px(g, x + Math.cos(r) * R, cy + Math.sin(r) * R, P.white, 2, 2); }
      for (let a = 0; a < 360; a += 20) { const r = a * Math.PI / 180; for (let k = 0; k < R; k += 3) px(g, x + Math.cos(r) * k, cy + Math.sin(r) * k, P.stoneD); px(g, x + Math.cos(r) * R - 3, cy + Math.sin(r) * R, P.glass, 6, 5); }
      for (let i = 0; i < R + 16; i++) { px(g, x - i * .35, cy + i, P.stoneD, 2, 1); px(g, x + i * .35, cy + i, P.stoneD, 2, 1); } return cy - R; },
    pyramid(g, c, P) { for (const [dx, hh] of [[0, 150], [-170, 90], [160, 70]]) { tri(g, c.CX + dx, c.G - hh, hh, P.sand, 1.3); for (let i = 0; i < hh; i++) px(g, c.CX + dx, c.G - hh + i, mix(P.sand, '#000000', .18), Math.round(i * 1.3), 1); } return c.G - 150; },
    hq(g, c, P) { const w = 76, H = 240, x = c.CX - w / 2, body = P.k('#6a5ac8'), bodyD = P.k('#54469e'), bodyL = P.k('#8a7ae0');
      px(g, x - 30, c.G - 40, bodyD, w + 60, 40); windows(g, x - 26, c.G - 38, w + 52, 28, P, 3, 6, 4, 4);
      px(g, x, c.G - H, body, w, H); px(g, x, c.G - H, bodyL, 6, H); px(g, x + w - 6, c.G - H, bodyD, 6, H);
      for (let j = c.G - H + 20; j < c.G - 50; j += 30) px(g, x, j, bodyD, w, 2);
      windows(g, x + 8, c.G - H + 10, w - 16, H - 56, P, 9, 6, 3, 4);
      px(g, c.CX - 14, c.G - 26, P.gold, 28, 26); px(g, c.CX - 12, c.G - 24, P.k('#3a2e18'), 24, 24); px(g, c.CX, c.G - 24, P.gold, 1, 24);
      px(g, c.CX - 22, c.G - 52, P.k('#1c1430'), 44, 9); px(g, c.CX - 20, c.G - 50, P.n ? '#ffd166' : P.gold, 40, 1); px(g, c.CX - 20, c.G - 46, P.n ? '#ffd166' : P.gold, 40, 1);
      tri(g, c.CX, c.G - H - 18, 18, body, 2.1);
      for (const k of [-1, 1]) { tri(g, c.CX + k * 22, c.G - H - 36, 18, P.k('#f2a65a'), .5); tri(g, c.CX + k * 22, c.G - H - 30, 10, P.k('#ffc8d8'), .3); }
      return c.G - H - 36; },
  };

  // ── 광화문 (drawn on its own so 광화문 광장 can show it small in the distance)
  function gwanghwamun(g, x, G, P, wallsTo) {
    // palace walls to both sides: granite blocks, a tile cap
    for (const k of [-1, 1]) { const a = k < 0 ? Math.max(0, x - wallsTo) : x + 115, bw = k < 0 ? x - 115 - a : Math.min(wallsTo, 9999) - 115;
      if (bw <= 0) continue;
      px(g, a, G - 32, P.stone, bw, 32);
      for (let j = G - 32; j < G; j += 6) { px(g, a, j, P.stoneD, bw, 1); for (let i = a + ((j >> 1) % 2) * 6; i < a + bw; i += 12) px(g, i, j, P.stoneD, 1, 6); }
      px(g, a, G - 36, P.roofT, bw, 4); px(g, a, G - 38, P.stoneL, bw, 2); px(g, a, G - 34, P.eave, bw, 1); }
    // 육축: ashlar stone base with three arches
    const L = x - 115, T = G - 60;
    for (let j = T; j < G; j += 7) for (let i = L - ((j / 7 | 0) % 2) * 7; i < x + 115; i += 14) {
      const q = rnd(i, j); px(g, Math.max(L, i), j, q < .3 ? P.stoneL : q < .8 ? P.stone : P.stoneD, Math.min(14, x + 115 - Math.max(L, i)), 7);
      px(g, Math.max(L, i), j, P.stoneDD, 1, 7); }
    for (let j = T; j < G; j += 7) px(g, L, j, P.stoneDD, 230, 1);
    px(g, L - 3, T - 3, P.stoneL, 236, 3); px(g, L - 3, T, P.stoneDD, 236, 1);
    for (const dx of [-48, 0, 48]) { const r = dx ? 12 : 16, top = G - (dx ? 24 : 30) - r, w = r * 2, ax = x + dx - r;
      for (let i = -r - 3; i <= r + 3; i++) { const d = Math.sqrt(Math.max(0, (r + 3) * (r + 3) - i * i)); px(g, x + dx + i, top + r - d, P.stoneL, 1, d + 1); }   // voussoir ring
      px(g, ax, top + r, '#1a1210', w, G - top - r); for (let i = -r; i <= r; i++) { const d = Math.sqrt(Math.max(0, r * r - i * i)); px(g, x + dx + i, top + r - d, '#1a1210', 1, d + 1); }
      for (const sd of [ax, ax + w - 4]) { px(g, sd, top + r, P.red, 4, G - top - r); for (let j = top + r + 3; j < G - 2; j += 5) px(g, sd + 1, j, P.goldL, 1, 1), px(g, sd + 3, j + 2, P.goldL, 1, 1); }   // open studded doors
      if (!P.n) px(g, x + dx - 3, G - 10, P.k('#5a6a50'), 6, 10); else px(g, x + dx - 4, G - 14, '#ffcf6a55', 8, 14); }
    // parapet on top
    px(g, L + 4, T - 10, P.stoneL, 222, 7); for (let i = L + 10; i < x + 110; i += 11) px(g, i, T - 7, P.stoneDD, 3, 3);
    px(g, L + 2, T - 12, P.roofT, 226, 2);
    // lower storey: red columns, lattice, 단청 beam
    const ly = T - 12;
    px(g, x - 80, ly - 22, P.redD, 160, 22);
    for (let i = x - 78; i <= x + 76; i += 13) { px(g, i, ly - 22, P.red, 4, 22); px(g, i, ly - 22, P.redL, 1, 22); }
    for (let i = x - 74; i < x + 74; i += 13) for (let j = ly - 18; j < ly - 2; j += 3) px(g, i, j, P.k('#5a3a28'), 8, 1);
    px(g, x - 82, ly - 26, P.green, 164, 4); for (let i = x - 80; i < x + 80; i += 8) px(g, i + 2, ly - 25, P.blue, 3, 2), px(g, i, ly - 25, P.redL, 1, 2);
    let y = hanokRoof(g, x, ly - 26, 232, 18, P, 10);
    // upper storey with railing and 현판
    const uy = ly - 50;
    px(g, x - 60, uy - 20, P.redD, 120, 22);
    for (let i = x - 58; i <= x + 56; i += 12) { px(g, i, uy - 20, P.red, 3, 22); px(g, i, uy - 20, P.redL, 1, 22); }
    px(g, x - 62, uy + 1, P.redD, 124, 2); for (let i = x - 60; i < x + 60; i += 4) px(g, i, uy - 2, P.red, 1, 3);
    px(g, x - 62, uy - 24, P.green, 124, 4); for (let i = x - 60; i < x + 60; i += 8) px(g, i + 2, uy - 23, P.blue, 3, 2), px(g, i, uy - 23, P.redL, 1, 2);
    px(g, x - 14, uy - 19, P.goldD, 28, 12); px(g, x - 13, uy - 18, P.k('#1c2433'), 26, 10);
    for (const gx of [-8, 0, 8]) { px(g, x + gx - 2, uy - 16, P.goldL, 4, 1); px(g, x + gx - 1, uy - 15, P.goldL, 1, 4); px(g, x + gx + 1, uy - 14, P.goldL, 1, 3); px(g, x + gx - 2, uy - 12, P.goldL, 4, 1); }
    y = hanokRoof(g, x, uy - 24, 180, 24, P, 12);
    return y;
  }
  // 해치: a seated stone guardian, from photos (curled mane, chest out, on a plinth)
  const HAECHI = ['....aa....', '...abba...', '..abbcba..', '..abbbba..', '...abba...', '..abbbbaa.', '.abbbbbba.', '.abbbbbbba', '.abbaabbba', '.aba..abba', 'aaaa.aaaaa'];
  function haechi(g, x, G, P, flip) { px(g, x - 9, G - 12, P.stoneD, 18, 12); px(g, x - 10, G - 13, P.stoneL, 20, 2); spr(g, x - 5, G - 24, HAECHI, { a: P.stoneD, b: P.stone, c: P.stoneDD }, flip); }
  // 수문장: palace gate guard, red robe, black hat, holding a flag pole
  const GUARD = ['..kk..', '.kkkk.', 'kkkkkk', '..ff..', '..ff..', '.rrrr.', 'rryyrr', 'rrrrrr', 'r.rr.r', '.rrrr.', '.rrrr.', '.rrrr.', '.rrrr.', '.k..k.', '.k..k.'];
  function guard(g, x, G, P) { spr(g, x, G - 15, GUARD, { k: P.k('#1a1a1e'), f: P.k('#e8c09a'), r: P.red, y: P.gold }); px(g, x + 6, G - 26, P.wood, 1, 26); px(g, x + 7, G - 26, P.k('#f0c040'), 6, 5); px(g, x + 7, G - 24, P.blue, 6, 1); }

  // ── hand-made landmarks. { draw, sky (far skyline), near (street trees) }
  // cfg: lotte (draw 롯데월드타워), seed, dist (fence text), signs, club ({mlb: code} for an MLB park)
    // 잠실야구장 (photos and articles: an open outfield with no roof, a padded green fence about 2.8 m high, outfield
    // bleachers rising toward the corners, a big scoreboard in centre field over a dark batter's eye, light towers round
    // the rim, yellow foul poles; 롯데월드타워 stands beyond right field). Seen from behind home plate: the field is the ground.
  function baseballGround(cfg) { return { sky: false, near: false, ground: 'field', play: 'baseball', club: cfg.club, hd: 1, minW: 400,
      far(g, c, P) { const hz = P.n ? '#1a2240' : mix(P.far, '#c8d4e2', .3), FT = c.G - 110;
        cityBlocks(g, c, P, FT - 40, 12, cfg.lotte ? 46 : 70, cfg.seed || 51, false, .5);
        if (!cfg.lotte) return; const tx = c.CX + Math.round(c.W * .3);
        for (let j = 0; j < 200; j++) { const hw = Math.round(3 + 12 * (j / 200) ** 1.2); px(g, tx - hw, FT - 230 + j, P.n ? '#2c365a' : mix(hz, '#ffffff', .3), hw * 2, 1); }
        px(g, tx - 1, FT - 236, P.n ? '#2c365a' : mix(hz, '#ffffff', .3), 2, 6); if (P.n) px(g, tx, FT - 238, '#ff5a5a', 1, 2); },
      draw(g, c, P) {
        const x = c.CX, G = c.G, W = c.W, H = c.H, n = P.n, L = (col) => (n ? mix(col, '#101830', .12) : P.k(col)), S = window.MeoShops;
        const Q = window.MeoBall ? MeoBall.geo(c) : { FT: G - 110, hp: [x, H - 34], b1: [x + 130, H - 84], b2: [x, H - 134], b3: [x - 130, H - 84], mound: [x, H - 82], bt: G - 250, screen: [x - 48, G - 246, 96, 64] };
        const FT = Q.FT, sh = (i) => Math.round(30 + 54 * Math.min(1, Math.abs(i - x) / (W * .5)) ** 1.3);
        const CROWD = ['#e8462c', '#f2c230', '#f4f4f4', '#2f4a9a', '#1a1a1e', '#e8a0b0', '#c8372d', '#7fd1ff'];
        for (let i = 0; i < W; i++) { if (Math.abs(i - x) < 48) continue; const h = sh(i), y0 = FT - h;
          px(g, i, y0, L('#3a3e4a'), 1, h); px(g, i, y0 - 2, L('#cfd4dc'), 1, 2);
          for (let r = 3; r < h - 3; r += 4) { px(g, i, y0 + r, hash(i, r) % 10 < 7 ? L(CROWD[hash(i >> 1, r + 7) % CROWD.length]) : L('#2f5aa8'), 1, 2); px(g, i, y0 + r + 2, L('#232a3a'), 1, 1); } }
        px(g, x - 48, FT - 30, L('#1e3a2a'), 96, 30);                                                          // batter's eye
        // centre-field scoreboard: line-ups either side of the video screen, the line score below
        const bw = 180, bt = Q.bt, bb = FT - 34;
        px(g, x - 30, bb, L('#4a4e5a'), 6, FT - 30 - bb); px(g, x + 24, bb, L('#4a4e5a'), 6, FT - 30 - bb);
        px(g, x - bw / 2 - 3, bt - 3, L('#2a2c33'), bw + 6, bb - bt + 6); px(g, x - bw / 2, bt, '#0a0c12', bw, bb - bt);
        for (let r = 0; r < 9; r++) for (const sx of [x - bw / 2 + 5, x + bw / 2 - 37]) { px(g, sx, bt + 6 + r * 7, '#f2c230', 4, 3); px(g, sx + 6, bt + 6 + r * 7, '#f4f4f4', 14 + hash(sx, r) % 12, 3); }
        { const [vx, vy, vw, vh] = Q.screen; for (let j = 0; j < vh; j++) px(g, vx, vy + j, mix('#2f6fd8', '#7fd1ff', j / vh), vw, 1);
          const fx = x, fy = vy + 34; for (let j = -12; j <= 12; j++) for (let i = -16; i <= 16; i++) if (i * i / 256 + j * j / 144 <= 1) px(g, fx + i, fy + j, '#f2a64a');
          for (const s2 of [-1, 1]) for (let k = 0; k < 8; k++) px(g, fx + s2 * 9 + (s2 < 0 ? -8 + k : 0), fy - 11 - k, '#f2a64a', 8 - k, 1);
          px(g, fx - 7, fy - 3, '#1a1a1e', 3, 4); px(g, fx + 4, fy - 3, '#1a1a1e', 3, 4); px(g, fx - 2, fy + 3, '#e8708a', 4, 2); }
        for (let k = 0; k < 12; k++) { const cx2 = x - 78 + k * 13; px(g, cx2, bb - 22, '#1e2232', 11, 18); px(g, cx2 + 4, bb - 18, '#f2c230', 3, 1); px(g, cx2 + 4, bb - 10, '#f2c230', 3, 1);
          if (hash(k, 3) % 3 === 0) px(g, cx2 + 5, bb - 17, '#f2c230', 1, 6); if (hash(k, 4) % 4 === 0) px(g, cx2 + 5, bb - 9, '#f2c230', 1, 6); }
        // light towers on the rim
        for (const f of [-.43, -.22, .22, .43]) { const lx = Math.round(x + f * W), lb = FT - sh(lx), lt = Math.max(22, FT - 180 - Math.round(Math.abs(f) * 30));
          px(g, lx - 1, lt, L('#8a8f9c'), 3, lb - lt); px(g, lx - 16, lt - 18, L('#3a3e4a'), 32, 18);
          for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) px(g, lx - 14 + i * 4, lt - 16 + j * 4, n ? '#fff8d8' : L('#e8ecf0'), 3, 3);
          if (n) { g.fillStyle = '#fff4c014'; for (let r = 40; r > 8; r -= 8) g.fillRect(lx - r, lt - 9 - r / 2, r * 2, r); } }
        // the fence
        px(g, 0, FT, L('#2f6a3a'), W, 18); px(g, 0, FT, '#f2c230', W, 2); for (let i = (x % 40); i < W; i += 40) px(g, i, FT + 2, L('#265a30'), 1, 16);
        if (S) { S.text(g, cfg.dist || '120M', x, FT + 4, '#ffffff', { align: 'c' });
          for (const [f, str, bg, fg] of cfg.signs || [[-.36, '냥피스', '#f2c230', '#2a1a12'], [-.2, '홈런존', '#c8372d', '#ffffff'], [.2, '잠실', '#2f4a9a', '#ffffff'], [.36, '치킨', '#ffcf3f', '#2a1a12']]) {
            const bx = Math.round(x + f * W); S.hsign(g, bx - 20, FT + 2, str, bg, fg); } }
        // the field: warning track, striped outfield grass
        px(g, 0, FT + 18, L('#b07a50'), W, 7);
        for (let y = FT + 25; y < H; y++) for (let i = 0; i < W; i += 2) { const st = (((i + (y - FT) * 2) >> 5) + ((y - FT) >> 4)) % 2; px(g, i, y, st ? L('#4aa856') : L('#3f9b4a'), 2, 1); }
        // the infield: a dirt diamond (with the arc behind the bases), the grass square inside, foul lines to the poles
        const [hx, hy] = Q.hp, dx = Q.b1[0] - hx, dy = hy - Q.b2[1];
        const inD = (i, y, k) => Math.abs(i - hx) / (dx * k) + Math.abs(y - (hy - dy / 2)) / (dy / 2 * k) <= 1;
        for (let y = Q.b2[1] - 26; y < H; y++) for (let i = hx - dx - 40; i < hx + dx + 40; i++) {
          const arc = ((i - hx) / (dx * 1.05)) ** 2 + ((y - (hy - dy * .45)) / (dy * .78)) ** 2 <= 1 && y < hy - dy * .25;
          if (arc || inD(i, y, 1.16)) px(g, i, y, L((i * 3 + y * 5) % 11 ? '#c08a5a' : '#b47e50')); }
        for (let y = Q.b2[1]; y < hy; y++) for (let i = hx - dx; i < hx + dx; i++) if (inD(i, y, .86)) px(g, i, y, ((i + y) >> 3) % 2 ? L('#4aa856') : L('#3f9b4a'));
        for (let k = 0; k <= 400; k++) { const f = k / 400; px(g, hx + (dx * 2.6) * f, hy - (dy * .5 * 2.6) * f, '#f4f4f4'); px(g, hx - (dx * 2.6) * f, hy - (dy * .5 * 2.6) * f, '#f4f4f4'); }
        for (const s2 of [-1, 1]) { const fx = Math.round(hx + s2 * dx * 2.6); px(g, fx, FT - 110, '#f2c230', 2, 128); }
        { const [mx, my] = Q.mound; for (let j = -6; j <= 6; j++) for (let i = -14; i <= 14; i++) if (i * i / 196 + j * j / 36 <= 1) px(g, mx + i, my + j, L('#c89a68')); px(g, mx - 3, my - 1, '#f4f4f4', 6, 1); }
        for (const [bx, by] of [Q.b1, Q.b2, Q.b3]) { px(g, bx - 3, by - 2, '#f4f4f4', 7, 4); px(g, bx - 3, by + 2, '#c8c8c8', 7, 1); }
        for (let j = -7; j <= 7; j++) for (let i = -20; i <= 20; i++) if (i * i / 400 + j * j / 49 <= 1) px(g, hx + i, hy + j, L('#c08a5a'));
        px(g, hx - 3, hy - 1, '#f4f4f4', 7, 3); px(g, hx - 15, hy - 5, '#f4f4f4', 8, 1); px(g, hx - 15, hy + 3, '#f4f4f4', 8, 1); px(g, hx + 8, hy - 5, '#f4f4f4', 8, 1); px(g, hx + 8, hy + 3, '#f4f4f4', 8, 1);
        return bt; } }; }

  // An indoor arena (NBA or NHL) seen from the side: a dark bowl under the catwalks, the seats (painted by football.js),
  // an LED ribbon, and the floor: a wooden court with hoops at both ends, or white ice with boards, glass and nets.
  // The centre-hung scoreboard and the players come from football.js (sport 'basketball' or 'hockey').
  const RIMH = 46;
  function arenaGround(cfg) { return { sky: false, near: false, ground: 'field', play: 'football', sport: cfg.sport, club: cfg.club,
    draw(g, c, P) {
      const x = c.CX, G = c.G, W = c.W, H = c.H, S = window.MeoShops, x0 = Math.round(W * .12), x1 = W - x0, my = G + 32;
      for (let y = 0; y < G; y++) px(g, 0, y, mix('#06070c', '#181a24', y / G), W, 1);
      for (let i = 20; i < W; i += 90) { px(g, i, 30, '#22242e', 60, 2); for (let k = 0; k < 60; k += 6) px(g, i + k, 26 + (k / 6) % 2 * 4, '#22242e', 1, 6);
        px(g, i + 28, 34, '#fff4d0', 5, 3); g.fillStyle = 'rgba(255,244,192,.05)'; g.fillRect(i + 10, 37, 40, 60); }
      px(g, 0, G - 146, '#0d0f16', W, 128);
      px(g, 0, G - 156, '#0a0c12', W, 10);
      for (let i = 0, k = 0; i < W; i += 110, k++) { const a = cfg.ads[k % cfg.ads.length]; px(g, i + 2, G - 155, a[1], 106, 8); }
      if (cfg.sport === 'basketball') {
        for (let y = G; y < H; y++) { const r = (y - G) >> 2; for (let i = 0; i < W; i += 30) { const pl = (r * 7 + ((i + r * 37) / 30 | 0)) % 3; px(g, i, y, pl === 0 ? '#c8945a' : pl === 1 ? '#d8a468' : '#d09c60', 30, 1); } }
        for (let y = G; y < H; y += 4) px(g, 0, y, '#b88650', W, 1);
        px(g, 0, G, '#1a1a1e', W, 8); px(g, 0, G + 8, '#ffffff', W, 1); px(g, 0, H - 3, '#ffffff', W, 1);
        for (const bx of [x0, x1]) px(g, bx, G + 8, '#ffffff', 1, H - G - 11);
        px(g, x, G + 8, '#ffffff', 1, H - G - 11);
        for (let a = 0; a < 6.283; a += .02) px(g, x + Math.cos(a) * 34, my + Math.sin(a) * 13, '#ffffff');
        for (const [bx, d] of [[x0, 1], [x1, -1]]) {
          const kx = d > 0 ? bx : bx - 96; px(g, kx, my - 16, cfg.paint, 96, 32); px(g, kx, my - 16, '#ffffff', 96, 1); px(g, kx, my + 16, '#ffffff', 96, 1); px(g, bx + d * 96, my - 16, '#ffffff', 1, 33);
          for (let a = -1.57; a <= 1.57; a += .02) px(g, bx + d * 96 + d * Math.cos(a) * 14, my + Math.sin(a) * 16, '#ffffff');
          for (let a = -1.4; a <= 1.4; a += .01) { const yy = my + Math.sin(a) * 34; if (yy > G + 8 && yy < H - 3) px(g, bx + d * (12 + Math.cos(a) * 170), yy, '#ffffff'); }
          // the hoop: padded base behind the baseline, the arm, the glass board, the orange rim and the net
          const sx = bx - d * 30; px(g, sx - 10, my - 8, '#1a1a1e', 20, 14); px(g, sx - 10, my - 8, cfg.paint, 20, 3);
          for (let k = 0; k < 58; k++) px(g, sx - 2, my - 8 - k, '#3a3e4a', 4, 1);
          for (let k = 0; k < 30; k++) px(g, sx + d * k, my - 66, '#3a3e4a', 1, 3);
          const gx = bx + d * 2; px(g, gx - 2, my - 84, '#d8e4ec', 4, 30); px(g, gx - 2, my - 84, '#ffffff', 4, 1);
          px(g, gx + d * 2 - (d < 0 ? 12 : 0), my - RIMH, '#e8622a', 14, 2);
          for (let k = 0; k < 10; k++) px(g, gx + d * (3 + k * 1.2) - (d < 0 ? 1 : 0), my - RIMH + 2, '#f4f4f4', 1, Math.round(7 - Math.abs(k - 5) * .6)); }
        for (let i = 0, k = 0; i < W; i += 76, k++) { const a = cfg.ads[k % cfg.ads.length]; px(g, i + 1, G - 17, a[1], 74, 16); if (S) S.text(g, a[0], i + 38, G - 16, a[2], { align: 'c' }); }
      } else {
        for (let y = G; y < H; y++) px(g, 0, y, mix('#e6eef4', '#f6fafc', (y - G) / (H - G)), W, 1);
        for (let k = 0; k < 400; k++) { const sx = (k * 97) % W, sy = G + 10 + (k * 53) % (H - G - 10); px(g, sx, sy, '#dce6ee', 3 + k % 4, 1); }
        px(g, x - 2, G + 8, '#c8262a', 4, H - G - 8); for (const f of [-.2, .2]) px(g, x + f * W - 2, G + 8, '#2f5aa8', 4, H - G - 8);
        for (const bx of [x0, x1]) px(g, bx, G + 8, '#c8262a', 1, H - G - 8);
        const ring = (cx2, cy2, r, col) => { for (let a = 0; a < 6.283; a += .02) px(g, cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r * .38, col); };
        ring(x, my, 34, '#2f5aa8'); px(g, x - 1, my - 1, '#2f5aa8', 3, 3);
        for (const fx of [x0 + 70, x1 - 70]) for (const fy of [my - 16, my + 16]) { ring(fx, fy, 22, '#c8262a'); px(g, fx - 1, fy - 1, '#c8262a', 3, 3); }
        for (const [bx, d] of [[x0, 1], [x1, -1]]) {
          for (let a = -1.57; a <= 1.57; a += .03) px(g, bx + d * Math.cos(a) * 12, my + Math.sin(a) * 9, 'rgba(120,180,230,.7)');
          const nx = d > 0 ? bx - 14 : bx; px(g, nx, my - 22, '#e8eef4', 14, 18); for (let i = 0; i < 14; i += 2) px(g, nx + i, my - 22, '#c8d0d8', 1, 18); for (let j = 0; j < 18; j += 3) px(g, nx, my - 22 + j, '#c8d0d8', 14, 1);
          px(g, bx - (d > 0 ? 1 : 0), my - 22, '#c8262a', 2, 20); px(g, nx, my - 23, '#c8262a', 15, 2); px(g, nx, my - 4, '#c8262a', 15, 2); }
        px(g, 0, G - 18, '#f4f4f4', W, 26); px(g, 0, G + 4, '#f2c230', W, 4);
        for (let i = 0, k = 0; i < W; i += 76, k++) { const a = cfg.ads[k % cfg.ads.length]; px(g, i + 2, G - 14, a[1], 72, 15); if (S) S.text(g, a[0], i + 38, G - 13, a[2], { align: 'c' }); }
        g.fillStyle = 'rgba(190,220,240,.16)'; g.fillRect(0, G - 52, W, 34); for (let i = 0; i < W; i += 60) px(g, i, G - 52, 'rgba(230,240,250,.5)', 2, 34);
      }
      return 0; } }; }

  // A football ground seen from the halfway line: roof, two tiers of seats, LED boards, the pitch and its goals. cfg: roof
  // ('masts' = 상암's membrane, 'white'/'silver'/'dark' = cantilever), ads [[text, bg, ink]], club (teams and colours for
  // football.js), far() or a skyline with shard (x fraction for The Shard), arch (Wembley), cottage (Craven Cottage).
  function sangamFar(g, c, P) { const hz = P.n ? '#18223a' : mix(P.far, '#b8c8b0', .35);
        for (const [f, w, h] of [[-.36, 170, 74], [-.1, 130, 62]]) { const cx2 = Math.round(c.CX + f * c.W);
          for (let i = -w; i <= w; i++) { const e = Math.abs(i) / w, y = Math.round(h * Math.min(1, (1 - e) * 3.2) + 2 * Math.sin(i * .2)); if (y > 0) px(g, cx2 + i, c.G - 150 - y, hz, 1, y + 150); } }
        cityBlocks(g, c, P, c.G - 140, 10, 110, 61, false, .45, (x) => (x > c.CX + c.W * .12 ? 1 : .25)); }
  function footballGround(cfg) { return { sky: false, near: false, ground: 'field', play: 'football', club: cfg.club, minW: 620,
      far(g, c, P) { if (cfg.far) return cfg.far(g, c, P);
        cityBlocks(g, c, P, c.G - 140, 10, 120, cfg.seed || 77, false, .45);
        if (cfg.shard) { const sx = Math.round(c.W * cfg.shard), sb = c.G - 140, hz = P.n ? '#2a3456' : mix(P.far, '#c8d8e8', .3);
          for (let j = 0; j < 210; j++) { const w = Math.max(1, Math.round(26 * (1 - j / 210))); px(g, sx - w, sb - j, hz, w * 2, 1); if (j % 9 === 0 && P.n) px(g, sx - w + 2, sb - j, '#ffe6a0', 2, 1); } } },
      draw(g, c, P) {
        const x = c.CX, G = c.G, W = c.W, H = c.H, n = P.n, L = (col) => (n ? mix(col, '#101830', .1) : P.k(col)), S = window.MeoShops;
        const top = G - 140, mid = G - 70, CROWD = ['#d8262a', '#1a1a1e', '#c8372d', '#1a1a1e', '#f4f4f4', '#d8262a', '#2a2a30', '#f2c230'];
        const seats = (i, y0, y1) => { px(g, i, y0, L('#3a3e4a'), 1, y1 - y0); for (let r = y0 + 2; r < y1 - 2; r += 4) { px(g, i, r, hash(i, r) % 10 < 8 ? L(CROWD[hash(i >> 1, r + 3) % CROWD.length]) : L('#8a909c'), 1, 2); px(g, i, r + 2, L('#2a2e3a'), 1, 1); } };
        for (let i = 0; i < W; i++) { const bow = Math.round(8 * Math.sin(Math.PI * i / W)); seats(i, mid + 6, G - 10); px(g, i, mid, L('#6a6e78'), 1, 6); seats(i, top + bow, mid); }
        // the scoreboard at one end of the upper tier
        { const sx = c.pan ? c.CX - 73 : Math.round(W * .1), sy = top + 14; px(g, sx - 3, sy - 3, L('#2a2c33'), 152, 48); px(g, sx, sy, '#0a0c12', 146, 42); }   // panning view (phone): the board stands over the halfway line (fixed, not riding with the camera)
        const back = top - 30;
        if (cfg.roof === 'masts') {
        // the roof: masts behind, a white membrane sagging between them, cables fanning down; lights along its edge
        const NM = 9, mx = (k) => Math.round(W * (k + .5) / NM);
        for (let k = 0; k < NM; k++) { const m = mx(k), lean = Math.round((m - x) / W * 24); for (let j = 0; j < 90; j++) px(g, m + Math.round(lean * j / 90), back - j + 6, L('#e8ecf0'), 2, 1); }
        for (let i = 0; i < W; i++) { const k = Math.min(NM - 1, Math.floor(i / (W / NM))), f = (i - (mx(k) - W / NM / 2)) / (W / NM), sag = Math.round(9 * Math.sin(Math.PI * f)), bow = Math.round(8 * Math.sin(Math.PI * i / W));
          const fe = top + bow - 4 + sag - 9;
          for (let y = back - Math.round(4 * Math.sin(Math.PI * f)); y < fe; y++) px(g, i, y, n ? mix('#6a7090', '#a8b0d0', (y - back) / 40) : L(mix('#f4f2ec', '#d8dce2', (y - back) / 40)), 1, 1);
          px(g, i, fe, L('#bcc2cc'), 1, 2); if (i % 22 === 0) { px(g, i, fe + 2, n ? '#fff8d8' : L('#e8ecf0'), 3, 2); if (n) { g.fillStyle = '#fff4c010'; g.fillRect(i - 10, fe + 4, 23, 30); } } }
        for (let k = 0; k < NM; k++) { const m = mx(k), lean = Math.round((m - x) / W * 24), tx = m + lean, ty = back - 84;
          for (const tgt of [m - W / NM * .45, m + W / NM * .45, m]) { const steps = 60; for (let s2 = 0; s2 < steps; s2++) px(g, tx + (tgt - tx) * s2 / steps, ty + (back + 4 - ty) * s2 / steps, L('#9aa0aa'), 1, 1); } }
        }
        else {
          // a plain cantilever roof: steel trusses on the back wall, the roof's underside dark, a light strip along its edge;
          // Wembley adds its great white arch over everything, Craven Cottage its little brick pavilion in the corner
          const rc = cfg.roof === 'white' ? '#e8eaee' : cfg.roof === 'silver' ? '#b8c0c8' : '#4a4e58';
          if (cfg.arch) { const ax0 = W * .06, ax1 = W * .94, ah = 150; for (let i = ax0; i <= ax1; i++) { const f = (i - ax0) / (ax1 - ax0), y = back - 8 - ah * Math.sin(Math.PI * f);
            px(g, i, y, n ? '#e8ecf8' : '#ffffff', 1, 4); if (Math.round(i) % 7 === 0) px(g, i, y + 1, n ? '#9aa0b8' : '#c8ccd2', 1, 2); } }
          for (let i = 0; i < W; i++) { const bow = Math.round(8 * Math.sin(Math.PI * i / W)), fe = top + bow - 12;
            for (let y = back; y < fe; y++) px(g, i, y, L(mix(rc, '#1a1c22', .25 + .5 * (y - back) / Math.max(1, fe - back))), 1, 1);
            px(g, i, back - 3, L(mix(rc, '#ffffff', .2)), 1, 3); px(g, i, fe, L('#22242a'), 1, 3);
            if (i % 40 < 2) px(g, i, back, L('#2a2c33'), 1, fe - back);
            if (i % 40 < 20 && (i % 40) % 4 === 0) { const k2 = (i % 40) / 20; px(g, i, back + Math.round((fe - back) * k2), L('#6a6e78'), 2, 1); }
            if (i % 18 === 0) { px(g, i, fe + 1, n ? '#fff8d8' : L('#e8ecf0'), 4, 2); if (n) { g.fillStyle = '#fff4c010'; g.fillRect(i - 10, fe + 3, 24, 30); } } }
          if (cfg.cottage) { const cx2 = Math.round(W * .9), cb = G - 18; px(g, cx2 - 34, cb - 46, L('#a8563a'), 68, 46); for (let j = cb - 44; j < cb; j += 4) px(g, cx2 - 34, j, L('#8a4430'), 68, 1);
            for (let j = 0; j < 22; j++) px(g, cx2 - 38 + j * 1.7, cb - 46 - j, L('#4a3a34'), 76 - j * 3.4, 1);
            for (const wx of [-24, -6, 12]) { px(g, cx2 + wx, cb - 36, L('#f4f0e4'), 12, 14); px(g, cx2 + wx + 1, cb - 35, n ? '#ffe0a0' : L('#8aa8c8'), 10, 12); px(g, cx2 + wx + 5, cb - 35, L('#f4f0e4'), 1, 12); }
            px(g, cx2 - 6, cb - 62, L('#f4f0e4'), 12, 10); px(g, cx2 - 4, cb - 60, L('#2a2a30'), 8, 6); }
        }
        // the LED boards round the pitch
        const ADS = cfg.ads;
        px(g, 0, G - 18, '#14161e', W, 18);
        for (let i = 0, k = 0; i < W; i += 76, k++) { const a = ADS[k % ADS.length]; px(g, i + 1, G - 17, a[1], 74, 16); if (S) S.text(g, a[0], i + 38, G - 16, a[2], { align: 'c' }); }
        // the pitch: mowing stripes, touchline, halfway line, centre circle, a goal at each end
        for (let y = G; y < H; y++) px(g, 0, y, ((y - G) >> 3) % 2 ? L('#4aa856') : L('#3c9448'), W, 1);
        const lw = '#f4f4f4'; px(g, 0, G + 4, lw, W, 1); px(g, x, G + 4, lw, 1, H - G - 4);
        const ccy = G + 46; for (let a = 0; a < 360; a += .5) { const r = a * Math.PI / 180; px(g, x + Math.cos(r) * 64, ccy + Math.sin(r) * 22, lw); } px(g, x - 1, ccy - 1, lw, 3, 2);
        // each end: goal line, penalty box and goal area (slanted, as the pitch recedes), then the goal — net first
        // (back stanchions, roof, side and back netting in a mesh), white posts and crossbar in front, shadow on the grass
        for (const s2 of [-1, 1]) { const X = (u) => s2 < 0 ? u : W - 1 - u, gl = (y) => 46 - (y - G) * .3, f0 = G + 16, n0 = G + 48, PH = 36, D = 22;
          for (let y = G + 4; y < H; y++) px(g, X(gl(y)), y, lw);                                                                    // goal line
          for (let y = G + 12; y < G + 72; y++) px(g, X(gl(y) + 96), y, lw);                                                       // penalty box
          for (let u = gl(G + 12); u < gl(G + 12) + 96; u++) px(g, X(u), G + 12, lw); for (let u = gl(G + 72); u < gl(G + 72) + 96; u++) px(g, X(u), G + 72, lw);
          for (let y = G + 14; y < G + 52; y++) px(g, X(gl(y) + 34), y, lw);                                                       // goal area
          for (let u = gl(G + 14); u < gl(G + 14) + 34; u++) px(g, X(u), G + 14, lw); for (let u = gl(G + 52); u < gl(G + 52) + 34; u++) px(g, X(u), G + 52, lw);
          px(g, X(gl(G + 32) + 68), G + 32, lw, 2, 1);                                                                              // penalty spot
          const fx = gl(f0), nx = gl(n0), bfx = fx - D, bnx = nx - D, BH = PH - 12;
          for (let y = f0; y <= n0 + 3; y++) { const a = (y - f0) / (n0 - f0); px(g, X(gl(y) - D - 4), y + 1, 'rgba(0,0,0,.18)', D + 4, 1); }   // shadow
          if (ov && window.CatBreed && window.CatWear) continue;   // the goal itself is drawn by football.js in two halves, so the ball can lie between them
          const net = (u, y) => { if (((Math.round(u) + y) % 3 === 0) || ((Math.round(u) - y + 300) % 3 === 0)) px(g, X(u), y, 'rgba(236,240,244,.55)'); };
          for (let y = f0; y <= n0; y++) { const a = (y - f0) / (n0 - f0), back = bfx + (bnx - bfx) * a;
            for (let j = 0; j < BH; j++) net(back, y - j);                                                                          // back net
            const top = y - PH, btop = y - BH; for (let u = back; u <= gl(y); u++) { const k = (u - back) / Math.max(1, gl(y) - back); net(u, Math.round(btop + (top - btop) * k)); } }   // roof
          for (const [py, bx2] of [[f0, bfx], [n0, bnx]]) for (let u = bx2; u <= gl(py); u++) { const k = (u - bx2) / Math.max(1, gl(py) - bx2), tp = Math.round(py - BH - (PH - BH) * k);
            for (let y = tp; y <= py; y++) net(u, y); }                                                                             // side nets
          for (const [py, bx2] of [[f0, bfx], [n0, bnx]]) { px(g, X(bx2), py - BH, '#c8ccd2', 1, BH); for (let u = bx2; u <= gl(py); u++) px(g, X(u), Math.round(py - BH - (PH - BH) * (u - bx2) / Math.max(1, gl(py) - bx2)), '#c8ccd2'); }
          for (let y = f0; y <= n0; y++) { const a = (y - f0) / (n0 - f0); px(g, X(bfx + (bnx - bfx) * a), y - BH, '#c8ccd2'); px(g, X(bfx + (bnx - bfx) * a), y, '#b0b6be'); }
          // posts and crossbar: white with a grey shade side
          for (const [py, pxx] of [[f0, fx], [n0, nx]]) { const w2 = py === n0 ? 3 : 2; px(g, Math.min(X(pxx), X(pxx + w2 - 1)), py - PH, '#ffffff', w2, PH + 1); px(g, X(pxx + (s2 < 0 ? w2 - 1 : 0)), py - PH, '#b8bec6', 1, PH + 1); }
          for (let y = f0; y <= n0; y++) { const u = gl(y); px(g, Math.min(X(u), X(u + 2)), y - PH, '#ffffff', 3, 2); px(g, X(u), y - PH + 2, '#b8bec6', 2, 1); } }
        return back - 84; } }; }
  const SANGAM = { roof: 'masts', far: sangamFar,
    ads: [['냥피스', '#f2c230', '#2a1a12'], ['냥다방', '#c8262a', '#1a1a1e'], ['서울', '#2f4a9a', '#ffffff'], ['참치캔', '#1a1a1e', '#f4f4f4'], ['상암', '#3f9b4a', '#ffffff']] };
  // the London grounds speak English: boards, scoreboard (three-letter club codes, like the real ones) and clock
  const plAds = (club, word, col, ink) => [['MEOWFFICE', '#f2c230', '#2a1a12'], [club, col, ink], ['CAT LEAGUE', '#3a1a5a', '#ffffff'], [word, '#1a1a1e', '#f4f4f4'], ['LONDON', '#2f6aa8', '#ffffff']];
  const EPL = (home) => ({ league: 'PL', home, en: 1 });
  const LONDON = {
    '에미레이츠 스타디움': { roof: 'white', shard: .8, ads: plAds('NORTH PAWS', 'TEA & TUNA', '#d8262a', '#ffffff'), club: EPL('아스널') },
    '스탬퍼드 브리지': { roof: 'dark', shard: .7, ads: plAds('WEST PAWS', 'KIPPERS', '#1f4aa8', '#ffffff'), club: EPL('첼시') },
    '토트넘 홋스퍼 스타디움': { roof: 'silver', shard: .15, ads: plAds('WHISKERS', 'YARN CO', '#f4f4f4', '#1a2a5a'), club: EPL('토트넘') },
    '런던 스타디움': { roof: 'white', shard: .3, ads: plAds('EAST PAWS', 'PIE & MASH', '#7a2438', '#7fc4ec'), club: EPL('웨스트햄') },
    '크레이븐 코티지': { roof: 'dark', cottage: 1, ads: plAds('RIVER CATS', 'THAMES', '#f4f4f4', '#1a1a1e'), club: EPL('풀럼') },
    '셀허스트 파크': { roof: 'dark', shard: .6, ads: plAds('SOUTH PAWS', 'BIRDWATCH', '#1f4aa8', '#c8262a'), club: EPL('팰리스') },
    '지테크 커뮤니티 스타디움': { roof: 'silver', ads: plAds('BUZZ CATS', 'HONEY', '#d8262a', '#ffffff'), club: EPL('브렌트퍼드') },
    '웸블리 스타디움': { roof: 'white', arch: 1, ads: [['MEOWFFICE', '#f2c230', '#2a1a12'], ['WEMBLEY', '#1a2a5a', '#ffffff'], ['ENGLAND', '#f4f4f4', '#1a2a5a'], ['MILK CUP', '#1a1a1e', '#f4f4f4'], ['LONDON', '#2f6aa8', '#ffffff']], club: { league: 'NAT', home: '잉글랜드', en: 1 } } };
  // New York and San Francisco: MLB parks and NBA/NHL arenas (the NFL teams play outside these city lines)
  const usAds = (a, b, c2) => [['MEOWFFICE', '#f2c230', '#2a1a12'], a, b, c2];
  const MSG_DAY = Math.floor(Date.now() / 864e5);
  // ── 자유의 여신상: harbour from a passing ferry. Base: sky, far shore, water. The island (with the statue) and the
  // ferry deck are drawn every frame (scene.anim) so the island can glide by as the ferry sails.
  const libLayout = c => { const iy = Math.min(c.G - 30, Math.max(c.G - 76, 233)); return { iy, hz: iy - 14 }; };
  function libertyFar(b, c, P) {
    const { hz } = libLayout(c), W = c.W, hazy = P.n ? '#1a2244' : mix(P.far, '#c8d8e8', .25), hazy2 = P.n ? '#141a36' : mix(P.far2, '#c8d8e8', .15);
    // Jersey City (left edge) and Brooklyn (right): low hazy shores
    for (let x = 0, k = 0; x < W; k++) { const w = 6 + hash(k, 401) % 12, h = 3 + hash(k, 402) % 7; px(b, x, hz - h, hazy2, w, h); x += w; }
    // Lower Manhattan: a dense cluster of towers, One WTC the tallest with its spire
    const mx = Math.round(W * .2), span = Math.round(W * .3);
    for (let x = mx - span / 2, k = 0; x < mx + span / 2; k++) {
      const d = Math.abs(x - mx) / (span / 2), w = 5 + hash(k, 411) % 9, h = Math.round((10 + hash(k, 412) % 34) * (1 - d * .6));
      px(b, x, hz - h, hazy, w, h); px(b, x, hz - h, mix(hazy, '#ffffff', P.n ? .05 : .18), 1, h);
      if (P.n) for (let j = hz - h + 2; j < hz - 1; j += 3) for (let i = x + 1; i < x + w - 1; i += 2) if (rnd(i, j) < .3) px(b, i, j, '#ffd98a');
      x += w + (hash(k, 413) % 3 === 0 ? 1 : 0); }
    const ox = mx + 6, oh = 64;                                   // One World Trade Center: square base, chamfered taper, spire
    for (let j = 0; j < oh; j++) { const hw = Math.round(6 - j * 3.6 / oh); px(b, ox - hw, hz - j, hazy, hw * 2 + 1, 1); px(b, ox - hw, hz - j, mix(hazy, '#ffffff', P.n ? .08 : .3), hw, 1);
      if (P.n && j % 3 === 0 && j < oh - 4) px(b, ox - hw + 1, hz - j, '#cfe0ff', hw * 2 - 1, 1); }
    px(b, ox, hz - oh - 14, P.n ? '#e8f0ff' : mix(hazy, '#ffffff', .4), 1, 14); if (P.n) px(b, ox, hz - oh - 15, '#ff6060');
    // the water's far edge
    px(b, 0, hz, P.n ? '#0e1430' : mix(P.water, '#000000', .2), W, 1);
    water(b, c, hz + 1, c.G, P, 7);
  }
  // the statue, feet at (x0, fy). All copper-green patina, lit from the left; flame in gold leaf.
  function libertyStatue(g, x0, fy, P) {
    const K = P.k, C = { h: K('#b6e4d0'), l: K('#8ccab1'), m: K('#68a892'), d: K('#4a8774'), dd: K('#33634f'), k: K('#22453a') };
    const put = (x, y, col) => px(g, x, y, col), Y = j => fy - j;
    const tone = u => u < .1 ? C.h : u < .3 ? C.l : u < .62 ? C.m : u < .86 ? C.d : C.dd;
    // raised right arm (viewer's left) with its hanging sleeve, drawn first so the head and robe sit in front
    const A0 = [x0 - 10, 60], A1 = [x0 - 15, 82], A2 = [x0 - 18, 100];
    for (let s = 0; s <= 1; s += .02) {
      const [p, q, t] = s < .5 ? [A0, A1, s * 2] : [A1, A2, (s - .5) * 2], cx = p[0] + (q[0] - p[0]) * t, cj = p[1] + (q[1] - p[1]) * t;
      const w = s < .45 ? 9 - s * 4 : 6.2 - (s - .45) * 4.4;
      for (let i = 0; i < w; i++) { const u = i / w; put(cx - w / 2 + i, Y(cj), tone(u * .95)); }
      if (s < .5) put(cx + w / 2 - 2, Y(cj), C.dd);                               // the sleeve's fold
      if (s < .4 && Math.round(cj) % 5 === 0) put(cx - w / 2 + 2, Y(cj), C.d);
    }
    for (let j = 97; j <= 103; j++) for (let i = -3; i <= 3; i++) put(A2[0] + i, Y(j), (i + j) % 3 === 0 ? C.d : i < 0 ? C.l : C.m);   // fist
    // the torch: handle, cup with its balcony railing, flame in gold leaf
    const tx = A2[0];
    for (let j = 103; j < 111; j++) { put(tx - 1, Y(j), C.l); put(tx, Y(j), C.m); put(tx + 1, Y(j), C.dd); if (j % 3 === 0) px(g, tx - 1, Y(j), C.d, 3, 1); }
    for (let j = 111; j < 115; j++) { const hw = 2 + (j - 111) * 1.3; for (let i = -hw; i <= hw; i++) put(tx + i, Y(j), tone((i + hw) / (2 * hw + 1))); }
    px(g, tx - 7, Y(115), C.h, 15, 1); px(g, tx - 7, Y(116), C.dd, 15, 1);
    for (let i = -7; i <= 7; i += 2) put(tx + i, Y(117), C.m); px(g, tx - 7, Y(118), C.l, 15, 1);
    const fl = P.n ? ['#fff6c8', '#ffd760', '#e89a28'] : [K('#fff3b8'), K('#f2c24c'), K('#c08a26')];
    spr(g, tx - 5, Y(134), ['.....h.....', '....hh.....', '....hgh....', '...hhgg....', '...hggg.G..', '..hhgggGG..', '..hggggGG..', '.hhggggGGG.', '.hgggggGGG.', 'hhggggGGGGG', 'hgggggGGGGG', 'hggggGGGGG.', '.gggggGGGG.', '..ggGGGGG..', '...GGGGG...'],
      { h: fl[0], g: fl[1], G: fl[2] });
    if (P.n) { g.fillStyle = '#ffd76026'; for (let r = 14; r > 6; r -= 2) g.fillRect(tx - r, Y(127) - r, r * 2, r * 2); }
    // the robe (stola), slightly swaying, with deep vertical folds
    const RT = 58, hwAt = j => j < 4 ? 19 : 18.5 - (j - 4) * .1, cxAt = j => x0 + Math.round(Math.sin(j / RT * Math.PI) * -1.5);
    for (let j = 0; j <= RT; j++) { const hw = hwAt(j), L = cxAt(j) - hw, wd = hw * 2;
      for (let i = 0; i <= wd; i++) { if (j === 0 && (i % 6 === 1)) continue; put(L + i, Y(j), tone(i / wd)); } }
    const FU = [.1, .2, .31, .42, .53, .64, .75, .87];
    FU.forEach((u, k) => { const top = 18 + (k * 7) % 16;
      for (let j = 1; j < top; j++) { const hw = hwAt(j), x = Math.round(cxAt(j) - hw + u * hw * 2 + Math.sin(j * .13 + k * 1.7) * 1.3);
        put(x, Y(j), u > .7 ? C.k : C.dd); if (u < .8) put(x - 1, Y(j), u < .3 ? C.h : C.l); } });
    put(x0 - 6, Y(0), C.l); put(x0 - 5, Y(0), C.l); put(x0 - 4, Y(0), C.m); put(x0 - 3, Y(0), C.d);   // her right foot's toes under the hem
    // the pallium (cloak) across the body: a diagonal edge from the left shoulder down to the right hip, then hanging on the right
    const edge = j => j >= 24 ? x0 - 17 + (j - 24) * 30 / 32 : x0 + 4 + (24 - j) * .45;
    for (let j = 8; j <= 56; j++) { const e = Math.round(edge(j)), R = cxAt(j) + hwAt(j);
      for (let x = e; x <= R; x++) { const d = x - e, u = (x - (cxAt(j) - hwAt(j))) / (hwAt(j) * 2);
        let col = tone(Math.min(1, u * .9 + .12)); if (d === 5 || d === 10 || d === 16 || d === 23) col = C.dd; else if (d === 4 || d === 9 || d === 15 || d === 22) col = C.l;
        put(x, Y(j), col); }
      put(e, Y(j), C.k); put(e - 1, Y(j), C.h);
      if (j < 20) { const R2 = cxAt(j) + hwAt(j); for (let q = 0; q < 2; q++) if ((j + q) % 4 === 0) put(R2 - q, Y(j), C.k); } }
    // chest and shoulders under the cloak's top, then the neck
    for (let j = 57; j <= 66; j++) { const hw = j < 61 ? 13 : j < 64 ? 13 - (j - 60) * 3 : 3; for (let i = -hw; i <= hw; i++) put(x0 + i, Y(j), tone((i + hw) / (2 * hw + 1)));
      if (j < 62) put(x0 + Math.round((j - 57) * 1.6) - 2, Y(j), C.dd); }
    // the tablet in her left arm (viewer's right): JULY IV MDCCLXXVI, held against the body, top leaning out
    for (let j = 33; j <= 59; j++) { const L = x0 + 8 + Math.round((j - 33) * .13);
      for (let i = 0; i < 11; i++) put(L + i, Y(j), j === 59 ? C.h : j === 33 ? C.k : i === 0 ? C.l : i >= 9 ? C.dd : C.m); }
    for (const [j, a, n] of [[52, 2, 6], [48, 2, 3], [48, 6, 2], [44, 1, 7]]) { const L = x0 + 8 + Math.round((j - 33) * .13); for (let i = 0; i < n; i++) if ((i + j) % 3 !== 2) put(L + a + i, Y(j), C.dd); }
    for (let i = 0; i < 6; i++) { put(x0 + 7 + i, Y(34), i % 2 ? C.d : C.l); put(x0 + 7 + i, Y(35), C.m); }                    // fingers under the tablet
    // the head: a cat's face under the seven-rayed crown
    const hc = [x0, 75];
    [160, 133, 111, 90, 69, 47, 20].forEach((a, k) => { const r = a * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r);
      for (let t = 8; t < 22; t++) { const x = hc[0] + dx * t, j = hc[1] + dy * t, w = t < 14 ? 1 : 0;
        put(x, Y(j), k < 3 ? C.l : k > 4 ? C.d : C.m); if (w) put(x + (dx > 0 ? -1 : 1) * Math.abs(dy) * 1, Y(j) + Math.abs(dx), C.dd); }
      put(hc[0] + dx * 22, Y(hc[1] + dy * 22), C.h); });
    const HEAD = [
      '..kk.............kk..',
      '..kdk...........kdk..',
      '..kldk.........kdmk..',
      '..klddk.......kdddk..',
      '.kllddkkkkkkkkkdddmk.',
      '.dkwkwkwkwkwkwkwkwkd.',
      '.dhlhlhlhlhlhlhlhldd.',
      '.dllmmmmmmmmmmmmmddd.',
      'dllmmmmmmmmmmmmmmmddd',
      'dlmkkkkmmmmmmmkkkkmdd',
      'dlmkeehkmmmmmkeehkmdd',
      'dllmkkkmmmmmmmkkkmmdd',
      'dhlmmmmmmnnnmmmmmmddd',
      '.dllmmmmmmnmmmmmmmdd.',
      '.dllmmmmmknkmmmmmddd.',
      '..ddlmmmmmmmmmmmdddd.',
      '...dddlmmmmmmmdddd...',
      '.....ddddddddddd.....',
    ];
    const eye = P.n ? '#9fe0c0' : C.k;
    spr(g, x0 - 10, Y(84), HEAD, { h: C.h, l: C.l, m: C.m, d: C.d, k: C.k, w: P.n ? '#ffe08a' : K('#2a3a48'), e: eye, n: C.k });
    for (const k of [-1, 0, 1]) for (let i = 1; i <= 7; i++) { const y = Y(71) + k + Math.round(i * k * .45); put(x0 - 9 - i, y, C.k); put(x0 + 11 + i, y, C.k); }
    return Y(133);
  }
  // pedestal (granite) and Fort Wood's star-shaped walls; returns the statue's foot line
  function libertyBase(g, x0, iy, P) {
    const K = P.k, S = { l: K('#e4dccb'), m: K('#cbc1ac'), d: K('#a99f8a'), dd: K('#867d6c'), k: K('#5e574b') };
    const fw = iy - 16;
    // the fort: eleven-pointed star seen from the water: facets turning toward or away from the light
    for (let x = -96; x <= 96; x++) { const ph = ((x + 96) % 24) / 24, lit = ph < .5, h = 16 - Math.round(Math.abs(ph - .5) * 6);
      px(g, x0 + x, iy - h, lit ? S.m : S.d, 1, h); if ((iy - h + x) % 4 === 0) px(g, x0 + x, iy - h + 3 + (x & 3), S.dd); px(g, x0 + x, iy - h, lit ? S.l : S.m); }
    for (let j = iy - 12; j < iy; j += 4) for (let x = -96; x <= 96; x += 7) px(g, x0 + x + ((j >> 2) % 2) * 3, j, S.dd);   // block joints
    px(g, x0 - 5, iy - 9, S.k, 10, 9); px(g, x0 - 4, iy - 10, S.k, 8, 1);   // the entrance
    // the pedestal: plinth, shaft with rusticated corners and panels, band of discs, loggia, cornice, parapet
    const tiers = [[0, 10, 36], [10, 56, 28], [56, 60, 30], [60, 73, 25], [73, 78, 29], [78, 82, 22]];
    for (const [a, b, hw] of tiers) for (let j = a; j < b; j++) { const y = fw - j, taper = a === 10 ? Math.round((j - 10) * .06) : 0, w = hw - taper;
      for (let i = -w; i <= w; i++) { const u = (i + w) / (2 * w); px(g, x0 + i, y, u < .08 ? S.l : u < .7 ? S.m : u < .78 ? S.d : S.dd); } }
    for (let j = 0; j < 10; j += 2) px(g, x0 - 36 + j * 2, fw - j, S.l, 72 - j * 4, 1);                                   // the plinth's steps
    for (let j = 12; j < 56; j += 4) { px(g, x0 - 27, fw - j, S.dd, 54, 1); for (const s of [-1, 1]) px(g, x0 + s * 22 - 2, fw - j - 2, S.d, 5, 1); }  // stone courses
    for (const s of [-1, 1]) for (let j = 12; j < 56; j++) px(g, x0 + s * 20, fw - j, s < 0 ? S.l : S.dd);                    // corner piers
    px(g, x0 - 10, fw - 48, S.dd, 20, 1); px(g, x0 - 10, fw - 22, S.l, 20, 1);                                             // the central panel
    for (let j = 23; j < 48; j++) { px(g, x0 - 10, fw - j, S.l); px(g, x0 + 9, fw - j, S.dd); }
    disc(g, x0, fw - 35, 4, (i, j) => i * i + j * j > 12 ? S.dd : i + j < 0 ? S.l : S.m);
    for (let i = -27; i <= 27; i += 6) disc(g, x0 + i, fw - 58, 1, (a, b) => a + b < 0 ? S.l : S.dd);                    // the band of shields
    for (let i = -22; i <= 21; i += 4) { px(g, x0 + i, fw - 71, P.n ? '#ffe2a0' : S.k, 2, 10); px(g, x0 + i + 2, fw - 71, S.l, 1, 10); }   // loggia
    px(g, x0 - 25, fw - 61, S.l, 50, 1); px(g, x0 - 29, fw - 74, S.l, 58, 1); px(g, x0 - 29, fw - 73, S.dd, 58, 1); px(g, x0 - 22, fw - 82, S.l, 44, 1);
    for (let i = -28; i <= 28; i += 2) px(g, x0 + i, fw - 77, S.d);
    return fw - 82;
  }
  function libertyScene(g, c, P) {
    const { iy } = libLayout(c), W = c.W, H = c.H, G = c.G, x0 = 230;
    // the island on its own canvas: trees, lawn, fort, pedestal, statue, then its reflection in the water
    const isl = document.createElement('canvas'); isl.width = 460; isl.height = H; const q = isl.getContext('2d');
    px(q, 30, iy - 2, P.k('#7a9a5a'), 400, 3); px(q, 26, iy + 1, P.stoneD, 410, 2); px(q, 26, iy + 3, P.stoneDD, 410, 1);
    for (let k = 0; k < 22; k++) { const tx = 40 + k * 18 + hash(k, 431) % 8; if (Math.abs(tx - x0) < 100) continue; tree(q, tx, iy - 1, 14 + hash(k, 432) % 10, P, k + 430); }
    px(q, 380, iy - 16, P.k('#d8d2c4'), 26, 14); px(q, 378, iy - 18, P.k('#8a5a4a'), 30, 3); for (let i = 382; i < 404; i += 5) px(q, i, iy - 12, P.n ? '#ffd98a' : P.k('#5a6a7a'), 2, 3);   // a museum hall
    px(q, 48, iy - 40, P.iron, 1, 38); px(q, 49, iy - 40, P.k('#c8372d'), 7, 5); px(q, 49, iy - 40, P.k('#2f4a8a'), 3, 2);  // the island's flag
    const fy = libertyBase(q, x0, iy, P); libertyStatue(q, x0, fy, P);
    if (P.n) { q.fillStyle = '#fff2c018'; for (let j = 0; j < 60; j++) q.fillRect(x0 - 40 + j * .3, fy - 130 + j * 2, 80 - j * .6, 2); }   // floodlight wash
    const top = iy + 4, bot = G;
    q.globalAlpha = .38; for (let y = top; y < bot; y++) { const src = iy - (y - iy) * 1.1; if (src < 0) break; q.drawImage(isl, 0, Math.round(src), 460, 1, Math.round(Math.sin(y * .7) * (1 + (y - top) * .06)), y, 460, 1); }
    q.globalAlpha = 1; q.globalCompositeOperation = 'source-atop'; q.fillStyle = P.water + '70'; q.fillRect(0, top, 460, bot - top); q.globalCompositeOperation = 'source-over';
    // the ferry's deck: rails, white bulwark with a blue stripe, a life ring, a sign, painted deck, benches
    const dk = document.createElement('canvas'); dk.width = W; dk.height = H; const d = dk.getContext('2d');
    const wh = P.k('#f2f4f4'), whD = P.k('#b9c0c4'), blu = P.k('#24508e');
    px(d, 0, G - 30, wh, W, 2); px(d, 0, G - 28, whD, W, 1); px(d, 0, G - 21, wh, W, 1); px(d, 0, G - 14, wh, W, 1);
    for (let x = 6; x < W; x += 24) { px(d, x, G - 30, wh, 2, 22); px(d, x + 2, G - 28, whD, 1, 20); }
    px(d, 0, G - 8, wh, W, 8); px(d, 0, G - 8, P.k('#ffffff'), W, 1); px(d, 0, G - 5, blu, W, 2); px(d, 0, G - 1, whD, W, 1);
    px(d, 0, G, P.k('#7f8c8a'), W, H - G); for (let y = G + 3; y < H; y += 5) px(d, 0, y, P.k('#76827f'), W, 1);
    for (let y = G; y < H; y += 5) for (let x = (y * 7) % 46; x < W; x += 46) px(d, x, y, P.k('#6a7573'), 1, 5);
    const lr = Math.round(W * .8);                                                                      // life ring on the rail
    disc(d, lr, G - 19, 6, (i, j) => { const r = i * i + j * j; if (r < 8) return null; const a = Math.atan2(j, i); return Math.floor((a + Math.PI) / (Math.PI / 2)) % 2 ? P.k('#e8582a') : P.k('#f4f4f0'); });
    px(d, Math.round(W * .28), G - 27, blu, 62, 11); px(d, Math.round(W * .28) + 1, G - 26, P.k('#ffffff'), 60, 1);
    d.font = '7px sans-serif'; d.fillStyle = P.k('#ffffff'); d.fillText('LIBERTY ISLAND', Math.round(W * .28) + 4, G - 18);
    for (const bx of [Math.round(W * .12), Math.round(W * .52)]) { px(d, bx, H - 22, P.k('#6a4a34'), 70, 3); px(d, bx, H - 17, P.k('#8a5e3e'), 70, 3); px(d, bx + 4, H - 14, P.iron, 2, 14); px(d, bx + 64, H - 14, P.iron, 2, 14); }
    const fx = W - 34;                                                                                  // the stern flagpole
    px(d, fx, G - 96, P.iron, 2, 88); px(d, fx - 1, G - 98, P.gold, 4, 2);
    // gulls over the harbour
    const gulls = [0, 1, 2].map(k => ({ y: 40 + k * 22 + hash(k, 441) % 18, v: 9 + k * 4, o: hash(k, 442) % 600, ph: k }));
    scene.anim = (g2, t) => {
      const ix = c.CX + 40 - x0;                              // the island stays put (an island must not float)
      g2.drawImage(isl, ix, 0);
      for (const s of gulls) { const x = (s.o + t * s.v) % (W + 40) - 20, y = s.y + Math.sin(t * 1.3 + s.ph) * 3, up = Math.floor(t * 3 + s.ph) % 2;
        const col = P.n ? '#9aa4c0' : '#ffffff'; px(g2, x - 3, y - (up ? 1 : 0), col, 3, 1); px(g2, x + 1, y - (up ? 1 : 0), col, 3, 1); px(g2, x, y, col, 1, 1); px(g2, x - 4, y - (up ? 2 : 0), '#4a4a50'); px(g2, x + 4, y - (up ? 2 : 0), '#4a4a50'); }
      g2.drawImage(dk, 0, 0);
      // the flag waving in the wind
      for (let i = 0; i < 26; i++) { const wv = Math.round(Math.sin(t * 6 - i * .45) * 1.5 * i / 26);
        for (let j = 0; j < 14; j++) { const blue = i < 11 && j < 7, col = blue ? (((i + j) % 3 === 0) ? P.k('#ffffff') : P.k('#2a3f7a')) : ((j >> 1) % 2 ? P.k('#f4f4f4') : P.k('#c8302a'));
          px(g2, fx + 2 + i, G - 96 + j + wv, col); } }
    };
    return 12;
  }

  const USA = {
    newyork: {
      // 자유의 여신상 (photos: copper-green statue on a granite pedestal inside star-shaped Fort Wood on Liberty Island;
      // seen from the deck of a ferry passing the island, Lower Manhattan and One WTC across the harbour). Face: a cat.
      '자유의 여신상': { sky: true, near: false, ground: 'ferry',
        far(b, c, P) { libertyFar(b, c, P); },
        draw(g, c, P) { return libertyScene(g, c, P); } },
      '양키 스타디움': baseballGround({ club: { mlb: 'NYY' }, dist: '408 FT', seed: 71, signs: [[-.36, 'MEOWFFICE', '#f2c230', '#2a1a12'], [-.2, 'BRONX', '#1a2a5a', '#ffffff'], [.2, 'TUNA BROS', '#1a2a5a', '#ffffff'], [.36, 'HOT DOGS', '#c8262a', '#ffffff']] }),
      '시티 필드': baseballGround({ club: { mlb: 'NYM' }, dist: '408 FT', seed: 73, signs: [[-.36, 'MEOWFFICE', '#f2c230', '#2a1a12'], [-.2, 'QUEENS', '#f28c28', '#ffffff'], [.2, 'YARN CO', '#2f4aa8', '#ffffff'], [.36, 'PIZZA', '#c8262a', '#ffffff']] }),
      '매디슨 스퀘어 가든': MSG_DAY % 2
        ? arenaGround({ sport: 'hockey', club: { league: 'NHL', home: 'NYR', en: 1 }, ads: usAds(['ICE CATS', '#2f4aa8', '#ffffff'], ['HOCKEY', '#1a1a1e', '#ffffff'], ['NEW YORK', '#c8262a', '#ffffff']) })
        : arenaGround({ sport: 'basketball', paint: '#2f5aa8', club: { league: 'NBA', home: 'NYK', en: 1 }, ads: usAds(['SLAM PAWS', '#f28c28', '#ffffff'], ['HOOP LEAGUE', '#1a2a5a', '#ffffff'], ['NEW YORK', '#2f5aa8', '#ffffff']) }),
      '바클레이스 센터': arenaGround({ sport: 'basketball', paint: '#2a2a30', club: { league: 'NBA', home: 'BKN', en: 1 }, ads: usAds(['NET CATS', '#1a1a1e', '#ffffff'], ['HOOP LEAGUE', '#1a2a5a', '#ffffff'], ['BROOKLYN', '#f4f4f4', '#1a1a1e']) }) },
    sf: {
      '오라클 파크': baseballGround({ club: { mlb: 'SF' }, dist: '399 FT', seed: 79, signs: [[-.36, 'MEOWFFICE', '#f2c230', '#2a1a12'], [-.2, 'BIG CATS', '#f26a1a', '#1a1a1e'], [.2, 'SPLASH', '#2f6aa8', '#ffffff'], [.36, 'GARLIC FRIES', '#efe4c8', '#2a1a12']] }),
      '체이스 센터': arenaGround({ sport: 'basketball', paint: '#1d428a', club: { league: 'NBA', home: 'GSW', en: 1 }, ads: usAds(['BAY CATS', '#1d428a', '#ffc72c'], ['HOOP LEAGUE', '#1a2a5a', '#ffffff'], ['THE BAY', '#ffc72c', '#1d428a']) }) } };

  const SPECIAL = {
    'seoul/잠실야구장': baseballGround({ lotte: 1 }),
    // 서울월드컵경기장 (photos and articles: an oval football-only bowl in two tiers, a white Teflon membrane roof over 90%
    // of the seats hung from masts and cables, shaped like a 방패연 kite and the 황포돛배 sails of the old 마포나루; the
    // 하늘공원·노을공원 hills just west, DMC towers to the north-east; crowds in red for the national team).
    'seoul/서울월드컵경기장': footballGround(SANGAM),
    // 경복궁 근정전 (photos: two-tier stone terrace 월대 with carved balustrades and a central stair, the two-roofed hall with
    // 단청 and red columns, uneven granite paving 박석 with the rank stones 품계석 in rows, red corridors 회랑 around the
    // courtyard, 북악산 rising behind to the right and 인왕산 to the left). This scene has a palace courtyard, no road.
    'seoul/경복궁': { sky: false, near: false, ground: 'court', dress: 'hanbok', event: 'guard', draw(g, c, P) {
      const x = c.CX, G = c.G, mb = G - 96;
      mountain(g, c, P, { cx: x - 330, base: mb, half: 240, seed: 21, rock: .45, fog: .35, pines: .35, hf: i => 110 * Math.exp(-(i * i) / 9000) + 26 * Math.exp(-((i - 100) ** 2) / 3000) });
      mountain(g, c, P, { cx: x + 150, base: mb, half: 360, seed: 23, rock: .62, fog: .15, pines: .3,
        hf: i => 190 * Math.exp(-((i + 10) ** 2) / 11000) + 26 * Math.exp(-((i - 160) ** 2) / 4000) + 4 * Math.sin(i * .09), rockAt: i => -Math.abs(i + 10) / 160 });
      // 경회루 behind the west wing (left, back): its big two-tier hipped roof and upper hall rise over the corridor, willows by the pond
      const cb = G - 52;
      { const kx = Math.round(c.W * .14), ky = cb - 46;
        for (const tx of [kx - 120, kx + 112]) tree(g, tx, cb - 30, 52, P, tx);
        px(g, kx - 84, ky - 18, P.redD, 168, 24); for (let i = kx - 82; i <= kx + 80; i += 12) { px(g, i, ky - 18, P.red, 3, 24); px(g, i, ky - 18, P.redL, 1, 24); }
        for (let i = kx - 78; i < kx + 78; i += 12) for (let j = ky - 14; j < ky + 4; j += 3) px(g, i, j, P.k('#5a3a28'), 7, 1);
        px(g, kx - 86, ky - 22, P.green, 172, 4); for (let i = kx - 84; i < kx + 84; i += 8) px(g, i + 2, ky - 21, P.blue, 3, 2), px(g, i, ky - 21, P.redL, 1, 2);
        hanokRoof(g, kx, ky - 22, 230, 34, P, 14);
        if (P.n) for (let i = kx - 78; i < kx + 78; i += 12) px(g, i + 1, ky - 12, '#ffcf6a40', 6, 12); }
      // corridor 회랑 across the back of the courtyard
      px(g, 0, cb - 26, P.redD, c.W, 26); for (let i = 2; i < c.W; i += 14) { px(g, i, cb - 26, P.red, 3, 26); px(g, i, cb - 26, P.redL, 1, 26); }
      for (let i = 0; i < c.W; i += 14) for (let j = cb - 22; j < cb - 4; j += 3) px(g, i + 5, j, P.k('#5a3a28'), 7, 1);
      px(g, 0, cb - 30, P.green, c.W, 4); for (let i = 0; i < c.W; i += 8) px(g, i + 2, cb - 29, P.blue, 3, 2);
      px(g, 0, cb - 33, P.eave, c.W, 3);
      for (let i = 0; i < 14; i++) { const f = i / 14; px(g, 0, cb - 47 + i, f < .2 ? P.roofTD : (i % 3 ? P.roofT : P.roofTD), c.W, 1); }
      px(g, 0, cb - 50, P.stoneL, c.W, 3); px(g, 0, cb - 34, P.roofTL, c.W, 1);
      px(g, 0, cb, P.stoneD, c.W, 3);
      // 박석 courtyard: uneven granite slabs to the front
      const pb = [P.stone, P.stoneD, mix(P.stone, P.stoneD, .5), mix(P.stoneD, P.stoneDD, .4)];
      for (let y = cb + 3, r = 0; y < c.H; r++) { const rh = 4 + hash(r, 77) % 3;
        for (let i = -(hash(r, 78) % 14); i < c.W; ) { const w = 6 + hash(i + 999, y) % 14, q = hash(i, y) % 4, dy = hash(i, y + 1) % 2;
          px(g, i, y + dy, pb[q], w - 1, rh - dy); px(g, i, y + dy, mix(pb[q], '#ffffff', .12), w - 2, 1); i += w; }
        y += rh; }
      // 어도: the raised royal path down the middle
      for (const [dx, w] of [[-20, 40]]) { px(g, x + dx, cb + 3, P.stoneL, w, c.H - cb); px(g, x + dx - 2, cb + 3, P.stoneDD, 2, c.H - cb); px(g, x + dx + w, cb + 3, P.stoneDD, 2, c.H - cb);
        for (let y = cb + 6; y < c.H; y += 8) px(g, x + dx, y, P.stone, w, 1); px(g, x - 7, cb + 3, P.stoneD, 1, c.H - cb); px(g, x + 6, cb + 3, P.stoneD, 1, c.H - cb); }
      // 월대: two stone tiers with balustrades, stairs in the middle
      const tiers = [[230, G - 30, 18], [178, G - 48, 16]];
      for (const [hw, y0, h] of tiers) {
        px(g, x - hw, y0 - h, P.stone, hw * 2, h); for (let j = y0 - h; j < y0; j += 6) for (let i = x - hw + ((j >> 1) % 2) * 6; i < x + hw; i += 12) px(g, i, j, P.stoneD, 1, 6);
        for (let j = y0 - h; j < y0; j += 6) px(g, x - hw, j, P.stoneD, hw * 2, 1); px(g, x - hw, y0 - h, P.stoneL, hw * 2, 1);
        px(g, x - hw, y0 - h - 7, P.stoneL, hw * 2, 2); for (let i = x - hw; i <= x + hw; i += 10) px(g, i, y0 - h - 9, P.stoneL, 2, 9);   // 돌난간
        for (let i = x - hw + 2; i < x + hw; i += 10) px(g, i + 2, y0 - h - 4, P.stoneD, 6, 1);
        for (let j = 0; j < h; j += 3) { const sw = 36 + j * .3; px(g, x - sw / 2, y0 - h + j, j % 6 ? P.stoneL : P.stone, sw, 3); }      // stairs
        px(g, x - 6, y0 - h, P.stoneD, 12, h); px(g, x - 5, y0 - h + 2, P.stone, 10, h - 4);                                              // 답도 slab
        px(g, x - 21, y0 - h - 9, P.stoneL, 3, h + 9); px(g, x + 18, y0 - h - 9, P.stoneL, 3, h + 9);
        for (const k of [-1, 1]) { const dx = x + k * (hw - 14); px(g, dx - 6, y0 - h - 10, P.bronze, 12, 9); px(g, dx - 7, y0 - h - 11, P.bronzeL, 14, 2); px(g, dx - 4, y0 - h - 1, P.bronzeD, 8, 1); }   // 드므
      }
      // 근정전: lower storey, lower roof, upper storey, hipped-gable upper roof
      const hb = G - 64, w1 = 250, ly = hb - 40;
      px(g, x - w1 / 2 - 4, hb - 3, P.stoneL, w1 + 8, 3);
      // upper storey first (the lower roof overlaps its foot)
      const uy = ly - 16;
      px(g, x - 92, uy - 26, P.redD, 184, 30); for (let i = x - 90; i <= x + 88; i += 14) { px(g, i, uy - 26, P.red, 3, 30); px(g, i, uy - 26, P.redL, 1, 30); }
      for (let i = x - 86; i < x + 86; i += 14) for (let j = uy - 22; j < uy - 2; j += 3) px(g, i, j, P.k('#5a3a28'), 9, 1);
      px(g, x - 94, uy - 30, P.green, 188, 4); for (let i = x - 92; i < x + 92; i += 8) px(g, i + 2, uy - 29, P.blue, 3, 2), px(g, i, uy - 29, P.redL, 1, 2);
      px(g, x - 13, uy - 27, P.goldD, 26, 12); px(g, x - 12, uy - 26, P.k('#1c2433'), 24, 10);
      for (const gx of [-6, 6]) { px(g, x + gx - 3, uy - 24, P.goldL, 6, 1); px(g, x + gx - 1, uy - 23, P.goldL, 1, 5); px(g, x + gx - 3, uy - 19, P.goldL, 6, 1); }
      hanokRoof(g, x, uy - 30, 236, 30, P, 14);
      // lower storey: 5 bays of red columns with lattice doors
      px(g, x - w1 / 2, ly, P.redD, w1, 40);
      for (let i = x - w1 / 2 + 2; i <= x + w1 / 2 - 4; i += 25) { px(g, i, ly, P.red, 4, 40); px(g, i, ly, P.redL, 1, 40); }
      for (let i = x - w1 / 2 + 7; i < x + w1 / 2 - 6; i += 25) { for (let j = ly + 6; j < hb - 4; j += 3) px(g, i, j, P.k('#5a3a28'), 15, 1); for (let q = 0; q < 15; q += 5) px(g, i + q, ly + 6, P.k('#5a3a28'), 1, 30);
        if (P.n) px(g, i + 1, ly + 8, '#ffcf6a40', 13, 26); }
      px(g, x - w1 / 2 - 2, ly - 4, P.green, w1 + 4, 4); for (let i = x - w1 / 2; i < x + w1 / 2; i += 8) px(g, i + 2, ly - 3, P.blue, 3, 2), px(g, i, ly - 3, P.redL, 1, 2);
      hanokRoof(g, x, ly - 4, 300, 14, P, 10);
      // side 회랑: the east and west corridors running from the back corridor down to us along both edges (not true perspective —
      // a slanted floor line, columns growing as they come nearer, the roof band riding on top)
      for (const sd of [-1, 1]) {
        const X = (u) => sd < 0 ? u : c.W - 1 - u, fx = (y) => 26 + 140 * ((y - cb) / (c.H - cb)) ** 1.15, hcol = (y) => 28 + 70 * (y - cb) / (c.H - cb);
        for (let y = cb; y < c.H; y++) { const e = Math.round(fx(y)), hc = hcol(y), f = (y - cb) / (c.H - cb), rh = 8 + 18 * f;
          const top = Math.round(y - hc), rt = Math.round(top - rh);
          for (let u = 0; u <= e; u++) px(g, X(u), y, mix(P.k('#3a2a22'), P.k('#5a4232'), (u / Math.max(1, e)) * .5), 1, 1);             // shaded floor inside
          for (let u = e - 2; u <= e + 2; u++) px(g, X(u), y, P.stoneL, 1, 1);                                                                // stone kerb
          for (let j = rt; j < top; j++) { const k = (j - rt) / rh; px(g, X(e), j, k > .82 ? P.eave : (Math.floor(j / 2) % 3 ? P.roofT : P.roofTD), 1, 1); }
          px(g, X(e), top, P.green, 1, 2); px(g, X(e), top + 2, P.redD, 1, Math.max(1, hc * .14)); }
        for (let n = 0; n < 12; n++) { const y = Math.round(cb + (c.H - cb) * (n / 11) ** 1.3); if (y <= cb + 2) continue;
          const e = Math.round(fx(y)), hc = hcol(y), cw = Math.max(2, Math.round(2 + 6 * (y - cb) / (c.H - cb)));
          px(g, Math.min(X(e - cw), X(e)), Math.round(y - hc), P.red, cw, Math.round(hc)); px(g, X(e - (sd < 0 ? 0 : cw - 1)), Math.round(y - hc), P.redL, 1, Math.round(hc));
          px(g, Math.min(X(e - cw - 1), X(e + 1)), y - 2, P.stoneD, cw + 2, 3); }
      }
      // 품계석: rows of small rank stones either side of the royal path
      for (const yy of [G - 14, G + 60]) for (let k = 1; k <= 12; k++) for (const sd of [-1, 1]) { const sx = x + sd * (34 + k * 32), edge = 34 + 140 * ((yy - cb) / (c.H - cb)) ** 1.15; if (sx < edge || sx > c.W - edge) continue;
        const hh = yy > G ? 16 : 10, ww = yy > G ? 7 : 5; px(g, sx - ww / 2 - 1, yy - hh - 1, P.stoneDD, ww + 2, hh + 2); px(g, sx - ww / 2, yy - hh, P.stoneL, ww, hh); px(g, sx + ww / 2 - 1, yy - hh, P.stone, 1, hh);
        px(g, sx - ww / 2 - 2, yy + 1, P.stoneDD, ww + 4, 2); px(g, sx - 1, yy - hh + 2, P.stoneD, 2, hh - 4); }
      return G - 190; } },

    // N서울타워 (photos: on top of 남산, white shaft, grey stacked observation drum, red-white antenna; a red-white lattice
    // mast beside it; cable car up the slope; dense low city at the foot)
    'seoul/N서울타워': {
      // our cats: the first rides the cable car up the hill, the rest look out over the city from the observation deck
      post: (c, n) => Array.from({ length: n }, (_, i) => i ? { x: scene.deck.x + (i - 1) * 12, y: scene.deck.y, s: .5, pose: 'look', act: '타워 앞 전망 마당' } : { x: 0, y: c.G, ride: 'cable', act: '케이블카 타는 중' }),
      far(g, c, P) { const fl = c.G - 48, hz = P.n ? '#161c34' : mix(P.far, '#c8d4e2', .35), hz2 = P.n ? '#1c2440' : mix(P.far, '#c8d4e2', .2);
        // two hazy ridges (관악산 / 북한산 side) on the far layer's raised floor, then a far city in front of them
        for (const [cx, h, w, col] of [[c.CX - 430, 96, 300, hz], [c.CX + 420, 120, 340, hz], [c.CX - 640, 60, 200, hz2], [c.CX + 700, 70, 220, hz2]])
          for (let i = -w; i <= w; i++) { const y = Math.round(h * Math.exp(-(i * i) / (w * w / 3)) + 4 * Math.sin(i * .09) + 2 * Math.sin(i * .37)); if (y > 0) px(g, cx + i, fl - y, col, 1, y + 48); }
        cityBlocks(g, c, P, fl + 2, 8, 46, 35, false, .45, x => .6 + .6 * Math.abs(x - c.CX) / (c.W / 2)); px(g, 0, fl + 2, P.n ? '#141a2e' : mix(P.far, '#8a96a6', .3), c.W, 48); },
      near(g, c, P) { const hf = x => { const d = Math.abs(x - c.CX) / (c.W / 2); return .25 + .9 * d; };
        if (window.MeoShops) MeoShops.seoulRow(g, c.W, c.G, P, hf, 33); else cityBlocks(g, c, P, c.G, 26, 96, 33, true, 0, hf, 10, 2.4); },
      draw(g, c, P) {
      const x = c.CX, G = c.G, base = G, sum = 100, hf = i => 26 + sum * Math.exp(-((i + 10) ** 2) / 30000) + 18 * Math.exp(-((i - 170) ** 2) / 3000) + 3 * Math.sin(i * .07) + 40 * Math.exp(-(i * i) / 160000);   // +26: the mid layer's raised floor, running on down behind the near layer
      mountain(g, c, P, { cx: x, base, half: 460, seed: 31, rock: 2, pines: .5, hf });
      const sy = base - Math.round(hf(0)) + 2;
      // cable car
      ln(g, x - 330, base - 46, x - 70, sy + 22, P.iron, 1); ln(g, x - 330, base - 43, x - 70, sy + 25, P.iron, 1);
      // two cabins shuttle up and down the two cables (drawn every frame, see scene.anim)
      scene.anim = (g2, t) => { const T = 26, ph = (t % T) / T, u = ph < .5 ? ph * 2 : 2 - ph * 2, e = u * u * (3 - 2 * u);
        for (const [k, q] of [[0, .4 + .56 * e], [3, .96 - .56 * e]]) { const cx2 = Math.round(x - 330 + 260 * q), cy2 = Math.round(base - 46 + k + (sy + 22 - base + 46) * q);
          const rd = scene.rider && scene.riderC && !k ? scene.rider : null, hw = rd ? 13 : 8, ch = rd ? 24 : 15, wh = rd ? 13 : 7;
          const bd = P.k(k ? '#3a8ad0' : '#e0603a'), bdD = mix(bd, '#000000', .3), wy = cy2 + 7;
          px(g2, cx2 - 3, cy2 - 1, P.iron, 7, 2); px(g2, cx2, cy2 + 1, P.iron, 1, 3);                                     // trolley and hanger
          px(g2, cx2 - hw, cy2 + 4, bd, hw * 2 + 1, ch); px(g2, cx2 - hw + 1, cy2 + 3, bd, hw * 2 - 1, 1); px(g2, cx2 - hw + 1, cy2 + 4, mix(bd, '#ffffff', .3), hw * 2 - 1, 1);
          px(g2, cx2 - hw + 1, wy, P.n ? '#ffe0a0' : P.glass, hw * 2 - 1, wh);                                           // window band
          if (rd) { g2.save(); g2.beginPath(); g2.rect(cx2 - hw + 1, wy, hw * 2 - 1, wh); g2.clip(); g2.drawImage(scene.riderC, cx2 - 13, wy - 17, 28, 40); g2.restore();   // our cat's face at the window
            px(g2, cx2 - hw + 1, wy, mix(bd, '#ffffff', .5), 2, 1); }
          else px(g2, cx2, wy, bdD, 1, wh);
          px(g2, cx2 - hw, wy + wh, bdD, hw * 2 + 1, 2); px(g2, cx2 - hw, cy2 + 4 + ch - 1, P.k('#2a2c30'), hw * 2 + 1, 1);
          if (rd) tag(g2, cx2, cy2 - 6, rd.name, rd.act); } };
      px(g, x - 76, sy + 18, P.stone, 14, 8); px(g, x - 77, sy + 16, P.roofT, 16, 2);
      // lattice broadcast mast (left)
      { const mx = x - 30, mb = sy + 4, mh = 74;
        for (let j = 0; j < mh; j++) { const hw = 1 + Math.round(6 * (1 - j / mh)), col = ((j / 12) | 0) % 2 ? P.white : P.red;
          px(g, mx - hw, mb - j, col); px(g, mx + hw, mb - j, col); if (j % 6 === 0) px(g, mx - hw, mb - j, col, hw * 2 + 1, 1);
          if (j % 12 < 6) px(g, mx - hw + Math.round((j % 6) / 6 * hw * 2), mb - j, col); }
        if (P.n) px(g, mx, mb - mh - 2, '#ff4a4a', 1, 2); }
      // base buildings and terraces
      px(g, x - 34, sy - 4, P.stoneL, 68, 6); px(g, x - 34, sy + 2, P.stoneD, 68, 2);
      scene.deck = { x: x + 18, y: sy - 4 };   // the terrace at the tower's foot, where our cats look out over Seoul (posts)
      for (let i = x - 34; i < x + 34; i += 2) px(g, i, sy - 8, (i >> 1) % 3 ? P.iron : P.k('#e8c040'), 1, 4);   // railing hung with love locks
      px(g, x - 16, sy - 18, P.white, 32, 14); px(g, x - 16, sy - 18, P.stone, 32, 2); windows(g, x - 16, sy - 17, 32, 12, P, 77, 4, 2, 2);
      // shaft
      const st = sy - 18, sh2 = 54, tw = P.n ? '#9adcf2' : P.white, tL = P.n ? '#c8f0ff' : P.k('#ffffff'), tD = P.n ? '#5aa8c8' : P.k('#c8ccd2');
      for (let j = 0; j < sh2; j++) { const hw = j < 10 ? 5 - (j >> 2) : 3; px(g, x - hw, st - j, tw, hw * 2 + 1, 1); px(g, x - hw, st - j, tL, 1, 1); px(g, x + hw, st - j, tD, 1, 1); }
      // observation pod (bottom up)
      let y = st - sh2;
      for (let j = 0; j < 7; j++) { const hw = 4 + j * 1.6; px(g, x - hw, y - j, j % 2 ? P.stone : P.stoneL, hw * 2 + 1, 1); }
      y -= 7; px(g, x - 15, y - 2, P.stoneDD, 31, 2); y -= 2;
      px(g, x - 15, y - 16, P.stone, 31, 16); px(g, x - 15, y - 16, P.stoneL, 3, 16); px(g, x + 13, y - 16, P.stoneD, 3, 16);
      px(g, x - 15, y - 12, P.n ? '#ffe2a0' : P.glassD, 31, 6); for (let i = x - 13; i < x + 15; i += 3) px(g, i, y - 12, P.stoneDD, 1, 6);
      px(g, x - 15, y - 4, P.stoneD, 31, 1); px(g, x - 15, y - 15, P.stoneD, 31, 1);
      y -= 16; px(g, x - 13, y - 3, P.stoneL, 27, 3); y -= 3; px(g, x - 10, y - 4, P.stone, 21, 4); px(g, x - 10, y - 4, P.stoneL, 21, 1); y -= 4;
      px(g, x - 6, y - 3, P.stoneD, 13, 3); y -= 3;
      // antenna: red and white bands, thinning
      for (let j = 0; j < 36; j++) { const hw = j < 10 ? 2 : j < 24 ? 1 : 0, col = ((j / 7) | 0) % 2 ? P.white : P.red; px(g, x - hw, y - j, col, hw * 2 + 1, 1); }
      if (P.n) { for (let r = 34; r > 4; r -= 6) { g.fillStyle = '#58c8ff0d'; g.beginPath(); g.arc(x + .5, y + 20, r, 0, 7); g.fill(); } px(g, x, y - 38, '#ff4a4a', 1, 2); }
      return y - 46; } },

    // 롯데월드타워 (photos: a slender, gently curved cone of pale silver-blue glass, a seam down the middle, an open lattice
    // crown; the low white curved mall at its foot; 석촌호수 in front with the Magic Island castle on the water)
    'seoul/롯데월드타워': { sky: true, near: false, draw(g, c, P) {
      const x = c.CX + 30, G = c.G, shore = G - 56, top = 26, H = shore - 22 - top;
      // mall podium: curved white blocks
      for (const [dx, w, h] of [[-110, 120, 34], [90, 140, 26], [-20, 70, 44]]) {
        for (let i = 0; i < w; i++) { const u = i / w, hh = Math.round(h * (1 - Math.pow(2 * u - 1, 6) * .5)); px(g, x + dx - w / 2 + i, shore - hh, P.k('#e6e8ea'), 1, hh); px(g, x + dx - w / 2 + i, shore - hh, P.k('#ffffff'), 1, 2); }
        for (let j = shore - h + 6; j < shore - 2; j += 5) px(g, x + dx - w / 2 + 6, j, P.n ? '#ffe2b0' : P.glassD, w - 12, 2); }
      // Magic Island: white castle walls, towers with blue cone roofs, a pink one in the middle
      const mx = x - 220, my = shore + 8;
      px(g, mx - 50, my, P.k('#8a7a6a'), 100, 6);
      for (const [dx, w, h, roof] of [[-34, 10, 22, '#3a6ad0'], [-18, 12, 30, '#3a6ad0'], [0, 14, 44, '#e88aa8'], [18, 12, 28, '#3a6ad0'], [34, 10, 18, '#3a6ad0']]) {
        px(g, mx + dx - w / 2, my - h, P.k('#f4f0ea'), w, h); px(g, mx + dx - w / 2 + w - 2, my - h, P.k('#d8d0c4'), 2, h);
        for (let j = my - h + 4; j < my - 3; j += 7) px(g, mx + dx - 1, j, P.n ? '#ffd98a' : P.k('#5a6a8a'), 2, 3);
        tri(g, mx + dx, my - h - Math.round(w * 1.3), Math.round(w * 1.3), P.k(roof), .42); px(g, mx + dx, my - h - Math.round(w * 1.3) - 4, P.gold, 1, 4); }
      px(g, mx - 46, my - 10, P.k('#f4f0ea'), 92, 10); for (let i = mx - 46; i < mx + 46; i += 4) px(g, i, my - 12, P.k('#f4f0ea'), 2, 2);
      // lakeside trees (cherry; bare in winter)
      for (let q = 0; q < 16; q++) { const tx = 10 + q * (c.W / 16) + hash(q, 1) % 10; if (Math.abs(tx - mx) < 60) continue; tree(g, tx, shore + 2, 22 + hash(q, 2) % 8, P, q + 40); }
      px(g, 0, shore + 1, P.stoneD, c.W, 2);
      water(g, c, shore + 3, G - 6, P, 4);
      px(g, 0, G - 6, P.stone, c.W, 6); for (let i = 0; i < c.W; i += 10) px(g, i, G - 6, P.stoneD, 1, 6);
      return top; },
      // 12/26 photo study (aerial over 석촌호수, Commons "Lotte World morning view 8"): the tower is a slim brush tip — the sides bulge and
      // only pull in near the top, a dark seam runs up the middle and opens into a notch between the two crown lobes (open lattice),
      // fine vertical ribs, darker belt floors, a low dark-glass base under a white canopy
      fine(F, c, P) {
        const x = c.CX + 30, shore = c.G - 56, top = 26, Ht = shore - top, hw0 = 25, u = F.u, k = F.k;
        const lit = P.n ? '#56688a' : P.k('#eef4f9'), mid = P.n ? '#3a4a6a' : P.k('#c2d3e2'), shade = P.n ? '#2a3654' : P.k('#93a9c0'), dark = P.n ? '#1a2238' : P.k('#5f7690');
        const belts = [.19, .38, .55, .69, .8], fl = Math.max(2, Math.round(1.5 * k)), m = Math.max(4, Math.round(2.5 * k));
        for (let n = 0; n < Ht * k; n++) {
          const y = top + n * u, f = (shore - y) / Ht, hw = hw0 * (.07 + .93 * (1 - Math.pow(f, 2.05))), L = x - hw, Wd = 2 * hw, gap = f > .8 ? (f - .8) / .2 * hw * .5 + .3 : .3;
          if (f > .9) {                                                   // crown: two lobes of open lattice, sky in the notch
            for (const [a, b] of [[L, x - gap], [x + gap, x + hw]]) { F.r(a, y, b - a, u, P.n ? 'rgba(40,52,84,.7)' : 'rgba(206,220,234,.72)');
              for (let i = Math.round(a * k); i < Math.round(b * k); i++) if ((i + n) % m === 0 || (i - n + 4000) % m === 0 || i === Math.round(a * k) || i === Math.round(b * k) - 1) F.r(i * u, y, u, u, P.n ? '#ffe9a8' : lit); }
            continue; }
          for (let j = 0; j < 6; j++) { F.r(L + (hw - gap) * j / 6, y, (hw - gap) / 6 + u, u, mix(lit, mid, j / 5)); F.r(x + gap + (hw - gap) * j / 6, y, (hw - gap) / 6 + u, u, mix(mid, shade, j / 5)); }
          F.r(x - gap, y, 2 * gap, u, f > .1 ? dark : mid); F.r(L, y, u, u, lit); F.r(x + hw - u, y, u, u, dark);
          if (belts.some((b) => Math.abs(f - b) < .007)) F.r(L, y, Wd, u, 'rgba(20,36,60,.38)');
          else if (n % fl === 0) { F.r(L, y, Wd, u, 'rgba(20,36,60,.1)'); if (P.n) for (let j = 0; j < 22; j++) if (rnd(j, n) < .3) F.r(L + Wd * (j + .2) / 22, y + u, Wd / 22 * .6, u * (fl - 1), '#f2d58a'); }
          if (k > 1 || n % 2 === 0) for (let j = 1; j < 12; j++) if (j !== 6) F.r(L + Wd * j / 12, y, u, u, j < 6 ? 'rgba(255,255,255,.3)' : 'rgba(20,36,60,.14)');   // ribs that close in toward the tip
        }
        F.r(x - hw0 - 1, shore - 4, 2 * hw0 + 2, 4, dark); for (let i = -hw0 + 1; i < hw0 - 1; i += 3) F.r(x + i, shore - 3.5, 2, 3.5, P.n ? '#ffe2b0' : P.k('#7f96ae'));
        F.r(x - hw0 - 4, shore - 5, 2 * hw0 + 8, 1, P.k('#ffffff')); F.r(x - hw0 - 4, shore - 4, 2 * hw0 + 8, u, P.k('#c8d0d8'));
      } },

    // 여의도 63빌딩 (photos: gold mirror-glass tower, slightly tapering, with IFC's grey glass towers and Parc.1's red-framed
    // tops beside it, seen across the Han River)
    'seoul/여의도 63빌딩': { sky: true, near: false, draw(g, c, P) {
      const x = c.CX - 50, G = c.G, bank = G - 58;
      // Parc.1 and IFC
      for (const [dx, w, h] of [[200, 30, 190], [250, 30, 170]]) { const bx = x + dx; px(g, bx, bank - h, P.k('#8a96a6'), w, h); windows(g, bx + 2, bank - h + 4, w - 4, h - 8, P, dx, 4, 2, 2);
        for (const ex of [0, w - 3]) px(g, bx + ex, bank - h - 16, P.k('#d0503a'), 3, h + 16); px(g, bx, bank - h - 16, P.k('#d0503a'), w, 3); }
      for (const [dx, w, h] of [[100, 34, 140], [140, 30, 175], [178, 26, 118]]) { const bx = x + dx; px(g, bx, bank - h, P.k('#6a8aa8'), w, h); px(g, bx, bank - h, P.k('#9ab8d0'), 4, h);
        for (let j = bank - h + 3; j < bank; j += 4) px(g, bx + 2, j, P.n ? (rnd(bx, j) < .5 ? '#ffe0a0' : '#2a3a52') : P.k('#88a8c4'), w - 4, 1); }
      // 63: gold glass trapezoid with a setback near the top
      const H = 218, wb = 60, wt = 46;
      for (let j = 0; j < H; j++) {
        const f = j / H, hw = Math.round((wb + (wt - wb) * f) / 2 - (f > .9 ? 3 : 0)), yy = bank - j;
        for (let i = -hw; i <= hw; i++) {
          const u = (i + hw) / (2 * hw), streak = Math.sin((i - j * .35) * .12) > .85;
          let col = u < .5 ? (streak ? P.k('#fff0b8') : P.k('#f0c86e')) : (streak ? P.k('#e8c070') : P.k('#c08a3a'));
          if ((i + hw) % 3 === 0) col = mix(col, '#5a3a10', .25); if (j % 4 === 0) col = mix(col, '#5a3a10', .12);
          if (P.n) col = rnd(i, j) < .2 && j % 4 && (i + hw) % 3 ? '#ffdc8a' : mix(col, '#0a0e22', .55);
          px(g, x + i, yy, col);
        }
      }
      px(g, x - wt / 2 + 6, bank - H - 6, P.k('#b08038'), wt - 12, 6); px(g, x - 1, bank - H - 20, P.stoneD, 2, 14); if (P.n) px(g, x - 1, bank - H - 21, '#ff4a4a', 2, 2);
      px(g, x - 60, bank - 14, P.k('#d8c08a'), 40, 14); px(g, x - 58, bank - 12, P.glassD, 36, 8);   // low glass podium
      px(g, 0, bank, P.k('#5a7a4a'), c.W, 3);
      water(g, c, bank + 3, G - 10, P, 9);
      // a river cruise boat
      { const bx = x + 160, by = G - 22; px(g, bx, by, P.k('#f2f2f0'), 44, 5); px(g, bx + 6, by - 6, P.k('#f2f2f0'), 26, 6); px(g, bx + 8, by - 5, P.n ? '#ffe0a0' : P.glassD, 22, 3); px(g, bx, by + 3, P.blue, 44, 2); }
      px(g, 0, G - 10, P.stoneD, c.W, 10); for (let i = 0; i < c.W; i += 8) px(g, i, G - 10, P.stoneDD, 1, 10); px(g, 0, G - 10, P.stoneL, c.W, 1);
      return bank - H - 20; } },

    // 동대문 DDP (photos: a huge flowing silver blob of aluminium panels, an open overhang at one end, green roof patches,
    // Doota and fashion towers behind; at night the panels glitter and the LED rose garden lights up)
    'seoul/동대문 DDP': { sky: true, near: false, draw(g, c, P) {
      const x = c.CX, G = c.G;
      for (const [dx, w, h, sign] of [[-250, 40, 150, '#e04a6a'], [-190, 30, 110, '#4a8ae0'], [200, 46, 170, '#f0a030'], [260, 30, 120, '#40c0a0']]) {
        const bx = x + dx; px(g, bx, G - h, P.k('#8a8e98'), w, h); windows(g, bx, G - h, w, h, P, dx, 4, 2, 3);
        px(g, bx + 4, G - h + 8, P.n ? sign : P.k(sign), w - 8, 10); }
      const L = 270, sil = P.k('#c4c8cc'), silL = P.k('#e8ecee'), silD = P.k('#8a9098'), shade = P.k('#2a2c32', .4);
      for (let i = -L; i <= L; i++) {
        const u = i / L, top = Math.round(86 * Math.pow(1 - u * u, .55) * (1 + .14 * Math.sin(u * 3 + 1))), bot = u < -.42 ? Math.round(40 * Math.pow((-.42 - u) / .58, .7)) : 0;
        if (top <= bot) continue;
        if (bot) { px(g, x + i, G - bot, shade, 1, bot); if (P.n && rnd(i, 1) < .05) px(g, x + i, G - 3, '#ffe0a0', 1, 2); }
        for (let y = G - top; y < G - bot; y++) {
          const v = (G - bot - y) / (top - bot), seamH = ((v * 11) % 1) < .12, seamV = (i + 400 + Math.round(v * 6)) % 10 === 0;
          let col = v > .8 ? silL : v > .35 ? sil : silD; if (i > L * .3) col = mix(col, '#000000', .12);
          if (seamH || seamV) col = mix(col, '#000000', .18);
          if (P.n) { col = mix('#2c3346', '#56607a', v); if (seamH || seamV) col = '#232838'; if ((seamH || seamV) && rnd(i * 3, y) < .35) col = '#bcd4ff'; else if (rnd(i * 7, y) < .025) col = '#e8f0ff'; }
          px(g, x + i, y, col);
        }
        px(g, x + i, G - top, P.n ? '#a8c0ff' : P.k('#ffffff'), 1, 1);
        if (u > -.25 && u < .45 && top > 60) px(g, x + i, G - top, P.season === 'winter' ? P.k('#8a8a6a') : P.leafM, 1, 2);
      }
      px(g, x + 70, G - 22, P.n ? '#ffe2b0' : P.glassD, 60, 22); for (let i = x + 70; i < x + 130; i += 6) px(g, i, G - 22, silD, 1, 22);   // entrance glass
      // LED roses (lit at night), a rose garden on the left
      if (P.n) for (let j = 0; j < 4; j++) for (let i = x - 260; i < x - 60; i += 4) { const rx = i + (j % 2) * 2, ry = G - 3 - j * 3; px(g, rx, ry, P.k('#3a5a3a'), 1, 2); px(g, rx, ry - 1, rnd(i, j) < .15 ? '#ff9ab8' : '#f4f8ff', 2, 1); }
      return G - 100; },
      // 12/26 photo study (Commons, DDP exterior): one seamless aluminium shell — soft sky-lit top fading to a darker belly, a fine
      // grid of panel joints that bends with the surface, the left end lifted off the ground with a dark lit underside, glass at the entrance
      fine(F, c, P) {
        const x = c.CX, G = c.G, L = 270, u = F.u, k = F.k;
        const hi = P.n ? '#6a7692' : P.k('#f4f6f7'), md = P.n ? '#414a62' : P.k('#c9cdd1'), lo = P.n ? '#262c3e' : P.k('#8d939b'), joint = P.n ? 'rgba(10,14,26,.5)' : 'rgba(40,46,56,.2)';
        for (let n = -L * k; n <= L * k; n++) {
          const i = n * u, t = i / L, top = 86 * Math.pow(1 - t * t, .55) * (1 + .14 * Math.sin(t * 3 + 1)), bot = t < -.42 ? 40 * Math.pow((-.42 - t) / .58, .7) : 0;
          if (top - bot < 1) continue;
          const h = top - bot, side = Math.max(0, Math.min(1, (t - .1) / .5)) * .16;
          for (let j = 0; j < 14; j++) { const v0 = j / 14, v = (j + .5) / 14;      // v 0 = top
            let col = v < .22 ? mix(hi, md, v / .22) : mix(md, lo, Math.pow((v - .22) / .78, 1.3)); if (side) col = mix(col, '#000000', side);
            F.r(x + i, G - top + h * v0, u, h / 14 + u, col); }
          for (let j = 1; j < 12; j++) F.r(x + i, G - top + h * (j / 12) * (j / 12 * .35 + .65), u, u, joint);      // joints, closer together near the top
          if ((n + L * k) % (5 * k) === 0) for (let j = 0; j < h * k; j++) F.r(x + i + Math.sin(j / (h * k) * 1.6) * 3 * (t < 0 ? 1 : -1), G - top + j * u, u, u, joint);
          else if (rnd(n, 3) < .012) F.r(x + i, G - top + h * (.2 + rnd(n, 4) * .6), 1.5, 1, P.n ? '#dfeaff' : 'rgba(255,255,255,.55)');   // a brighter panel here and there
          F.r(x + i, G - top, u, 2 * u, P.n ? '#b4c8ff' : P.k('#ffffff'));
          if (bot > 1) { F.r(x + i, G - bot, u, u * 2, P.n ? '#ffe6b8' : P.k('#5a6068')); if (P.n) F.r(x + i, G - bot + 2 * u, u, 1, 'rgba(255,224,170,.25)'); }
        }
        F.r(x + 70, G - 22, 60, 22, P.n ? '#ffe2b0' : P.glassD); F.r(x + 70, G - 22, 60, u * 2, lo);
        for (let i = 0; i <= 60; i += 3) F.r(x + 70 + i, G - 22, u, 22, lo); F.r(x + 70, G - 11, 60, u, lo);
        if (!P.n) F.r(x + 72, G - 21, 20, 20, 'rgba(255,255,255,.14)');
      } },

    // 광화문 광장 (photos: 이순신 statue standing on a tall pedestal with the turtle ship at its foot; 세종대왕 sitting in gold
    // further back; 광화문 and 북악산 at the far end; 세종문화회관 on the left)
    // 광화문 광장 seen from the road at its south end: the square runs straight up to 광화문, 북악산 behind. 이순신, then
    // 세종대왕, stand on its centre line; trees and the 역사물길 water channel line its edges, 세종대로 runs either side.
    // Cats fill the square at every depth (people), a busker plays near the front, and in winter the 광화문 마켓 is on.
    'seoul/광화문 광장': { sky: false, near: false, event: 'chwita', evFeet: (c) => c.G - 6,
      people(c) { const HZ = c.G - 116, PB = c.G + 2, gx = c.CX + 30, hw = (y) => 30 + (c.W * .34 - 30) * (y - HZ) / (PB - HZ), sx = gx + hw(PB - 30) * .55;
        const spots = [{ x: sx - 12, y: PB - 34, still: 1 }, { x: sx + 12, y: PB - 34, still: 1 }];
        for (let k = 0; k < 7; k++) { const a = Math.PI * (.15 + .7 * k / 6); spots.push({ x: Math.round(sx + Math.cos(a) * 46 - 10), y: Math.round(PB - 30 + Math.sin(a) * 16), still: 1 }); }
        return { n: 40, front: c.G + 10, lane(i, h) { if (i < spots.length) return spots[i];
          const f = .06 + (h % 1000) / 1000 * .86, y = Math.round(HZ + (PB - HZ) * f), w = hw(y) * .86;
          return h % 6 === 0 ? { x: Math.round(gx - w + (h >> 4) % Math.round(2 * w)), y, still: 1 } : { y, lo: Math.round(gx - w), hi: Math.round(gx + w) }; } }; },
      draw(g, c, P) {
      g.save(); g.translate(0, -60);
      const x = c.CX, G = c.G;
      mountain(g, c, P, { cx: x + 30, base: G - 70, half: 360, seed: 41, rock: .6, fog: .4, pines: .3, hf: i => 120 * Math.exp(-((i + 10) ** 2) / 11000) + 15 * Math.exp(-((i - 160) ** 2) / 4000), rockAt: i => -Math.abs(i + 10) / 160 });
      mountain(g, c, P, { cx: x - 300, base: G - 70, half: 200, seed: 42, rock: .5, fog: .5, hf: i => 80 * Math.exp(-(i * i) / 8000) });
      mini(g, (tg, c2, P2) => gwanghwamun(tg, c2.CX, c2.G, P2, 280), x + 30, G - 62, .3, P);
      // buildings either side: 세종문화회관 (left), office towers (right) — set back at the far end of the square
      g.save(); g.translate(0, -50);
      { const bx = 0, bw = x - 170; px(g, bx, G - 110, P.stoneL, bw, 110); for (let i = bx + 4; i < bx + bw; i += 9) px(g, i, G - 100, P.stone, 5, 92);
        px(g, bx, G - 116, P.stoneD, bw + 8, 8); px(g, bx, G - 108, P.stoneDD, bw + 4, 2); if (P.n) for (let i = bx + 6; i < bx + bw; i += 9) px(g, i + 1, G - 60, '#ffe0a088', 3, 50); }
      for (const [dx, w, h, col] of [[170, 70, 190, '#5a6a7a'], [250, 80, 150, '#4a4644']]) { const bx = x + dx; px(g, bx, G - h, P.k(col), w, h); windows(g, bx, G - h, w, h, P, dx, 5, 3, 3); px(g, bx, G - h, P.k('#8a9aaa'), w, 2); }
      g.restore(); g.restore();
      // the square in perspective: granite paving between the two halves of 세종대로, joints running to the gate
      const H = G + 2, W = c.W, HZ = G - 116, gx = x + 30, hw = (y) => 30 + (W * .34 - 30) * (y - HZ) / (H - HZ);
      const ROAD = P.k('#3a3c44'), WALK = P.k('#8e8c88'), STONE = P.k('#b8b0a2'), JOINT = P.k('#a09888'), WATER = P.n ? '#3a5a90' : P.k('#5a8ac8');
      for (let y = HZ; y < H; y++) { const h1 = hw(y), f = (y - HZ) / (H - HZ);
        px(g, 0, y, WALK, W, 1); px(g, gx - h1 * 1.5, y, ROAD, h1 * 3.5, 1); px(g, gx - h1, y, STONE, h1 * 2, 1);
        for (let k = -6; k <= 6; k++) px(g, gx + k / 6 * h1, y, JOINT);
        px(g, gx - h1 * .9, y, WATER, Math.max(1, h1 * .05), 1);                                                    // 역사물길
        for (const lane of [-1.25, 1.2, 1.45, 1.7]) if (Math.floor(f * 30) % 2) px(g, gx + lane * h1, y, P.k('#e8e6e0'));   // lane dashes
        px(g, gx - h1 * 1.5, y, P.k('#e8e6e0')); px(g, gx + h1 * 2, y, P.k('#e8e6e0')); }
      for (let n = 1; n < 16; n++) { const y = Math.round(HZ + (H - HZ) * (n / 16) ** 2), h1 = hw(y); px(g, gx - h1, y, JOINT, h1 * 2, 1); }
      // flower beds along the right of the square, trees down both edges (bigger as they come nearer)
      for (let n = 1; n <= 9; n++) { const f = (n / 9) ** 1.4, y = Math.round(HZ + (H - HZ) * f), h1 = hw(y);
        px(g, gx + h1 * .62, y - 2 - f * 4, P.k('#4a8a4a'), h1 * .18, 2 + f * 4); for (let i = 0; i < h1 * .18; i += 3) px(g, gx + h1 * .62 + i, y - 3 - f * 4, P.k(['#e8708a', '#f2c230', '#f4f4f4'][(i + n) % 3]), 2, 1);
        tree(g, gx - h1 * 1.02, y, 16 + 54 * f, P, n * 7); tree(g, gx + h1 * 1.02, y, 16 + 54 * f, P, n * 11); }
      // 광화문 마켓 in winter: stalls with striped roofs and lights, and a big tree; a busking stage near the front all year
      const mo = +new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(new Date());
      if (mo === 12 || mo <= 1 || mo === 11) {
        for (let n = 0; n < 5; n++) { const f = .22 + n * .14, y = Math.round(HZ + (H - HZ) * f), h1 = hw(y), sc = .5 + f, sw = Math.round(30 * sc), sh = Math.round(22 * sc), bx = Math.round(gx - h1 * .72);
          px(g, bx, y - sh, P.k('#6a4a34'), sw, sh); px(g, bx + 2, y - sh + 6 * sc, P.n ? '#ffe0a0' : P.k('#e8d8b8'), sw - 4, sh * .4);
          for (let i = -2; i < sw + 2; i += 4) px(g, bx + i, y - sh - 5 * sc, (i / 4) % 2 ? '#c8262a' : '#f4f4f4', 4, 5 * sc);
          for (let i = 0; i < sw; i += 3) px(g, bx + i, y - sh + 1, ['#f2c230', '#ff6a5a', '#7fd1ff'][(i + n) % 3]); }
        const tx = Math.round(gx + hw(G - 10) * .3), ty = G - 10;
        for (let j = 0; j < 70; j++) { const w2 = Math.round(2 + j * .32); px(g, tx - w2, ty - 70 + j, P.k(j % 9 < 2 ? '#2a6a3a' : '#2f7a44'), w2 * 2, 1);
          if (j % 6 === 3) for (let i = -w2; i < w2; i += 5) px(g, tx + i + (j % 4), ty - 70 + j, ['#f2c230', '#ff5a5a', '#f4f4f4', '#7fd1ff'][(i + j) & 3]); }
        px(g, tx - 3, ty, P.k('#6a4a34'), 6, 6); px(g, tx - 3, ty - 76, '#f2c230', 7, 7); px(g, tx - 1, ty - 78, '#fff4c0', 3, 11); }
      { const sx = Math.round(gx + hw(H - 30) * .55), sy = H - 34;
        px(g, sx - 34, sy - 2, P.k('#3a3e4a'), 68, 6); px(g, sx - 34, sy - 3, P.k('#5a5e6a'), 68, 1);
        for (const ax of [sx - 40, sx + 32]) { px(g, ax, sy - 22, '#1a1a1e', 9, 20); px(g, ax + 2, sy - 18, '#4a4e5a', 5, 5); px(g, ax + 2, sy - 10, '#4a4e5a', 5, 5); }
        px(g, sx, sy - 26, '#2a2a30', 1, 24); px(g, sx - 1, sy - 28, '#4a4a50', 3, 3); }
      // in front: the usual sidewalk and 세종대로 with its traffic (drawn by build)
      // 세종대왕 (gold, seated) on a dark stone pedestal, further back
      g.save(); g.translate(0, -44);
      { const sx = x + 70, sb = G - 34; px(g, sx - 22, sb - 5, P.k('#4a4c50'), 44, 25); px(g, sx - 24, sb - 7, P.k('#5a5c60'), 48, 3); px(g, sx - 8, sb + 4, P.goldD, 16, 5);
        { const fc = document.createElement('canvas'); fc.width = 18; fc.height = 22; spr(fc.getContext('2d'), 0, 0, [
          '.......kkkk.......', '......kkkkkk......', '....kk.kkkk.kk....', '.......ffff.......', '.......fFFf.......', '.......fbbf.......', '........bb........',
          '.....ggggggggg....', '....gGgggyggggg...', '...gGggggyggggGg..', '...gGgggggggggGg..', '...ggggwwwwggggg..', '..gggggwWWwgggggg.', '..gGgggwwwwggggGg.',
          '..ggggggggggggggg.', '.ggggggggggggggggg', '.gGggggggggggggGgg', '.ggggggggggggggggg', '.gggggg....gggggg.', '..gggg......gggg..', '..GGGG......GGGG..', '.ssssssssssssssss.'],
          { k: P.k('#2a2418'), f: P.goldL, F: P.gold, b: P.goldD, g: P.gold, G: P.goldD, y: P.goldL, w: P.goldL, W: P.goldD, s: P.goldD });
          g.drawImage(fc, 0, 0, 18, 22, sx - 18, sb - 51, 36, 44); } }
      g.restore(); g.save(); g.translate(0, -8);
      // 이순신 (bronze, standing, sword before him) on a tall granite pedestal, the turtle ship at its foot
      { const sx = x - 40, G0 = G - 4;
        for (const [w, h, y0] of [[70, 5, 0], [58, 5, 5], [46, 5, 10]]) px(g, sx - w / 2, G0 - y0 - h, P.stoneD, w, h);
        const pt = G0 - 15 - 84; px(g, sx - 16, pt, P.stoneL, 32, 84); px(g, sx + 12, pt, P.stone, 4, 84); px(g, sx - 9, pt + 20, P.stoneD, 18, 40); px(g, sx - 7, pt + 22, P.stoneDD, 14, 36);
        px(g, sx - 20, pt - 4, P.stoneL, 40, 4); px(g, sx - 18, pt - 1, P.stoneDD, 36, 1);
        { const fc = document.createElement('canvas'); fc.width = 24; fc.height = 38; spr(fc.getContext('2d'), 0, 0, [
          '...........k............', '..........kkk...........', '.........kkkkk..........', '........bbbbbbb.........', '........bfffffb.........', '........bfffffb.........', '.........bfffb..........',
          '......cccbbbbbccc.......', '....cccbbbbbbbbbccc.....', '...ccbbbLbbbbbbbbbcc....', '...ccbbLLbbbbbbbbbccc...', '...cbbbLbbbsbbbbbbbcc...', '..ccbbbbbbbsbbbbbbbbcc..', '..ccbbbbbbhsshbbbbbbcc..',
          '..ccbbbbbbhsshbbbbbbcc..', '..cccbbbbbbsbbbbbbbccc..', '..cccyyyyyysyyyyyyyccc..', '..cccbbbbbbsbbbbbbbccc..', '..cccbLbbbbsbbbbbbbccc..', '..cccbLbbbbsbbbbbbbccc..', '..cccbbbbbbsbbbbbbbccc..',
          '..ccbbLbbbbsbbbbbbbbccc.', '..ccbbbbbbbsbbbbbbbbccc.', '.cccbLbbbbbsbbbbbbbbbcc.', '.cccbbbbbbbsbbbbbbbbbcc.', '.ccbbLbbbbbsbbbbbbbbbccc', '.ccbbbbbbbbsbbbbbbbbbccc', '.ccbbbbbbbbsbbbbbbbbbccc',
          '.ccbbbbbbbbsbbbbbbbbbccc', '.ccbbbb..bbsbb..bbbbbccc', '.ccbbbb..bbsbb..bbbbbccc', 'cccbbbb..bbsbb..bbbbbccc', 'cccbbbb..bbsbb..bbbbbccc', 'cccdddd..ddsdd..ddddcccc', 'cccdddd..dddd...ddddcccc', 'cccdddd..dddd...ddddcccc',
          'ccdddddd.dddd..dddddcccc', '.ddddddd.ddddd.ddddddcc.'],
          { k: P.bronzeD, b: P.bronze, L: P.bronzeL, c: P.bronzeD, f: P.bronzeL, s: P.k('#2a2a20'), h: P.bronzeL, y: P.bronzeL, d: P.bronzeD });
          g.drawImage(fc, 0, 0, 24, 38, sx - 19, pt - 61, 38, 61); }   // the figure, scaled up 1.6x
        // turtle ship at the foot
        const tx = sx + 18, ty = G0 - 2;
        spr(g, tx, ty - 12, ['......................dd.', '....s.s.s.s.s.s.s....ddd', '...ssssssssssssssss.dddd', '..ssssssssssssssssssdd..', '.rrrrrrrrrrrrrrrrrrrr...', 'bbbbbbbbbbbbbbbbbbbbbb..', '.bbbbbbbbbbbbbbbbbbbb...', '..bbbbbbbbbbbbbbbbbb....', '...bbbbbbbbbbbbbbbb.....'],
          { s: P.bronzeD, r: P.bronzeL, b: P.bronze, d: P.bronzeL });
        px(g, tx - 2, ty - 3, P.stoneD, 30, 3); }
      g.restore();
      return G - 200; } },
  };
  for (const [k, v] of Object.entries(LONDON)) SPECIAL['london/' + k] = footballGround(v);
  // ── London: the Palace of Westminster and Big Ben (Elizabeth Tower), drawn at scale s (1 = Big Ben 120 px tall)
  // Photos: warm buff limestone, tall narrow Gothic panels, the gilded clock stage, a steep slate spire with gold trim;
  // the long river front bristling with pinnacles, the Central Tower's spire and the square Victoria Tower at the far end;
  // Westminster Abbey's two west towers peeping over the roofs behind.
  function westminster(g, c, P, bx, base, s, haze = 0) {
    const H = (k) => mix(k, P.n ? '#141a34' : '#b8c8dc', haze), R = (v) => Math.round(v * s);
    const st = H(P.n ? '#c8a860' : P.k('#cdb07a')), stL = H(P.n ? '#f0d48a' : P.k('#e6cc98')), stD = H(P.n ? '#7a6438' : P.k('#9c8256')),
      sl = H(P.k('#3a4250')), slL = H(P.k('#5a6472')), au = H(P.n ? '#ffe08a' : P.k('#d9b04a')), face = P.n ? '#fff2c0' : H(P.k('#f4f0e2'));
    // Abbey west towers, further back and hazier
    for (const ax of [bx + R(104), bx + R(116)]) { const hh = R(66), w = R(8), col = mix(st, P.n ? '#141a34' : '#b8c8dc', .3);
      px(g, ax, base - hh, col, w, hh); px(g, ax + w - 1, base - hh, mix(col, '#000000', .15), 1, hh);
      for (let j = base - hh + R(8); j < base - R(10); j += R(10)) px(g, ax + 2, j, mix(col, '#000000', .2), Math.max(1, w - 4), R(5));
      for (const q of [0, w - 1]) px(g, ax + q, base - hh - R(6), col, 1, R(6)); }
    // the river front
    const fy = base - R(32);
    px(g, bx + R(6), fy, st, c.W - bx, R(32)); px(g, bx + R(6), fy, stL, c.W - bx, 1);
    for (let i = bx + R(8); i < c.W; i += Math.max(2, R(4))) { px(g, i, fy + 2, stD, 1, R(28)); if ((i - bx) % Math.max(4, R(8)) < 2) px(g, i, fy - R(5), st, 1, R(5)); }
    for (let j = fy + R(8); j < base - 2; j += R(9)) px(g, bx + R(6), j, stD, c.W - bx, 1);
    if (P.n) for (let i = bx + R(10); i < c.W; i += R(6)) for (let j = fy + R(11); j < base - 3; j += R(9)) if (rnd(i, j) < .35) px(g, i, j, '#ffd98a', 1, 2);
    // Central Tower: an octagonal lantern with a slim spire
    { const cx = bx + R(72), w = R(12), top = fy - R(40); px(g, cx - w / 2, top, st, w, R(40)); px(g, cx - w / 2, top, stL, 2, R(40)); px(g, cx + w / 2 - 2, top, stD, 2, R(40));
      for (let j = top + R(6); j < fy - 2; j += R(8)) px(g, cx - w / 2 + 2, j, stD, w - 4, R(4));
      tri(g, cx, top - R(22), R(22), sl, w / 2 / Math.max(1, R(22))); px(g, cx, top - R(26), au, 1, R(5)); }
    // Victoria Tower: square and tall, corner pinnacles, the flag
    { const vx = bx + R(128), w = R(22), hh = R(96), top = base - hh; px(g, vx, top, st, w, hh); px(g, vx, top, stL, 2, hh); px(g, vx + w - 2, top, stD, 2, hh);
      for (let j = top + R(8); j < base - R(34); j += R(12)) for (let i = vx + 3; i < vx + w - 3; i += 4) px(g, i, j, stD, 2, R(7));
      for (const q of [0, w - 2]) px(g, vx + q, top - R(8), st, 2, R(8)); px(g, vx + 3, top - 2, stD, w - 6, 2);
      px(g, vx + w / 2, top - R(26), P.iron, 1, R(20)); px(g, vx + w / 2 + 1, top - R(26), P.k('#c8262a'), R(9), R(5)); px(g, vx + w / 2 + 1, top - R(24), P.k('#ffffff'), R(9), 1); }
    // Elizabeth Tower (Big Ben)
    const w = R(14), hh = R(120), top = base - hh, x0 = bx - w / 2;
    px(g, x0, base - R(76), st, w, R(76)); px(g, x0, base - R(76), stL, 2, R(76)); px(g, x0 + w - 2, base - R(76), stD, 2, R(76));
    for (let i = x0 + 3; i < x0 + w - 2; i += 3) px(g, i, base - R(74), stD, 1, R(70));
    for (let j = base - R(74); j < base; j += R(12)) px(g, x0, j, stD, w, 1);
    // clock stage: wider, gilded trim, the four faces (we see one): white dial, black ring and numerals, gold hands
    const cs = base - R(96), cw = w + R(4);
    px(g, bx - cw / 2, cs, st, cw, R(20)); px(g, bx - cw / 2, cs, au, cw, 1); px(g, bx - cw / 2, cs + R(20) - 1, au, cw, 1);
    { const r = Math.max(3, R(6)), cy = cs + R(10);
      disc(g, bx, cy, r, (i, j) => { const d = i * i + j * j; return d > (r - 1) * (r - 1) ? stD : face; });
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; px(g, Math.round(bx + Math.sin(a) * (r - 1.6)), Math.round(cy - Math.cos(a) * (r - 1.6)), P.k('#2a2a30')); }
      ln(g, bx, cy, bx, cy - r + 2, P.k('#3a2a18')); ln(g, bx, cy, bx + r - 3, cy, P.k('#3a2a18'));
      if (P.n) { g.fillStyle = '#fff2c022'; g.beginPath(); g.arc(bx + .5, cy + .5, r + 4, 0, 7); g.fill(); } }
    // belfry with lancet openings, then the steep slate spire with gilded ribs and corner pinnacles
    const bf = cs - R(12); px(g, x0, bf, st, w, R(12)); for (const i of [x0 + 3, x0 + w / 2 - 1, x0 + w - 5]) px(g, i, bf + 3, P.n ? '#ffe7a0' : stD, 2, R(8));
    px(g, x0 - 1, bf, au, w + 2, 1);
    const sp = R(30); for (let j = 0; j < sp; j++) { const hw = Math.max(0, Math.round((w / 2 + 1) * (1 - j / sp))); px(g, bx - hw, bf - j, j % 4 ? sl : slL, hw * 2 + 1, 1); if (j % 5 === 0) px(g, bx - hw, bf - j, au, hw * 2 + 1, 1); }
    px(g, bx, bf - sp - R(8), au, 1, R(8)); px(g, bx - 1, bf - sp - R(3), au, 3, 1);
    for (const q of [x0 - 1, x0 + w]) { px(g, q, bf - R(8), st, 1, R(8)); px(g, q, bf - R(9), au, 1, 1); }
    return top - R(12);
  }
  // The London Eye seen from the Golden Jubilee footbridge side (photos: the white rim truss and cable spokes, 32 egg-shaped
  // glass capsules on the outside of the rim, the A-frame legs raking back to the bank; County Hall beside it with its
  // red roofs and curved colonnade; Westminster Bridge in green; Big Ben and Parliament across the bend, the Thames in front)
  // 버킹엄 궁전: inside the palace, the Centre Room behind the famous balcony. Through its three tall windows:
  // the forecourt with two sentry boxes, the railings and the crowd, the Victoria Memorial and The Mall.
  // The Changing of the Guard (EVENTS.kguard: 11:00 Mon/Wed/Fri/Sun, daily in June-July, or the button) marches across the
  // forecourt, seen through the windows. Guards are cats in bearskins; grey greatcoats in winter (Nov-Mar), red tunics otherwise.
  function buckingham() {
    const lay = (c) => { const FB = c.G - 30, WB = FB - 26, TOP = 72, gap = 120, ww = 60; return { FB, WB, TOP, ww, xs: [-1, 0, 1].map(k => c.CX + k * gap - ww / 2) }; };
    const half = (L, y, e = 0) => { const r = L.ww / 2 + e, top = L.TOP - e, cy = top + r; if (y < top || y >= L.WB) return -1; if (y >= cy) return r; const dy = cy - y; return dy > r ? -1 : Math.floor(Math.sqrt(r * r - dy * dy)); };
    const winPath = (g, L) => { g.beginPath(); for (const x0 of L.xs) for (let y = L.TOP; y < L.WB; y++) { const h = half(L, y); if (h > 0) g.rect(x0 + L.ww / 2 - h, y, h * 2, 1); } };
    const bars = (g, L, col) => { for (const x0 of L.xs) { const cx = x0 + L.ww / 2;
        for (let y = L.TOP + 6; y < L.WB; y++) { const h = half(L, y); if (h > 0) for (const dx of [-15, 0, 15]) if (Math.abs(dx) < h - 1) px(g, cx + dx, y, col); }
        px(g, x0, L.TOP + 30, col, L.ww, 2); for (let y = L.TOP + 56; y < L.WB - 4; y += 26) px(g, x0, y, col, L.ww, 1); } };
    const FUR = ['#e8a860', '#f2f0ea', '#6a6a72', '#d8c4a0', '#2c2c30', '#c47a42'], RED = '#c8262a';
    function soldier(g, x, y, o) {   // a cat guardsman, 22px: bearskin, cat face with gold chin strap and whiskers, tunic, belt, trousers
      const B = '#121216', gold = '#e8c040', D = '#1c1c24', f = o.fur, eye = f === '#2c2c30' ? '#e8d860' : '#1a1a1a', cl = o.coat;
      px(g, x - 1, y - 21, B, 3, 1); px(g, x - 2, y - 20, B, 5, 1); px(g, x - 3, y - 19, B, 7, 6); px(g, x - 2, y - 19, '#2a2a30', 1, 4);
      px(g, x - 2, y - 13, f, 5, 3); px(g, x - 1, y - 13, eye); px(g, x + 1, y - 13, eye); px(g, x, y - 12, '#e8909a');
      px(g, x - 3, y - 13, gold, 1, 3); px(g, x + 3, y - 13, gold, 1, 3); px(g, x - 4, y - 12, '#e6e6e6'); px(g, x + 4, y - 12, '#e6e6e6');
      px(g, x - 3, y - 10, cl, 7, 6); px(g, x, y - 10, gold); px(g, x, y - 8, gold); px(g, x - 3, y - 6, '#f2f2f2', 7, 1);
      if (cl !== RED) px(g, x - 3, y - 10, '#4a4e58', 7, 1);   // greatcoat collar
      const st = o.still ? 0 : (o.fr % 2 ? 1 : -1);
      px(g, x - 2 + Math.min(0, st), y - 5, D, 2, 5); px(g, x + 1 + Math.max(0, st), y - 5, D, 2, 5);
      if (o.k === 'band') { px(g, x - 5, y - 9, gold, 3, 2); px(g, x - 6, y - 11, gold, 1, 4); }
      else if (o.k === 'drum') { px(g, x - 3, y - 9, '#f2f2f2', 7, 4); px(g, x - 3, y - 9, RED, 7, 1); px(g, x - 3, y - 6, RED, 7, 1); px(g, x - 2, y - 8, '#1f3a8a', 1, 2); px(g, x + 2, y - 8, '#1f3a8a', 1, 2); }
      else if (o.k === 'colour') { px(g, x + 3, y - 33, '#8a6a2a', 1, 29); px(g, x + 2, y - 34, gold, 3, 2); px(g, x + 4, y - 32, '#a8162a', 13, 9); px(g, x + 4, y - 24, gold, 13, 1); px(g, x + 16, y - 32, gold, 1, 9); px(g, x + 8, y - 30, gold, 4, 4); px(g, x + 9, y - 29, '#a8162a', 2, 2); }
      else if (o.k === 'off') { px(g, x + 3, y - 15, '#e4e8ee', 1, 10); px(g, x + 2, y - 6, gold, 3, 1); px(g, x - 3, y - 9, '#a8162a', 7, 1); }
      else { px(g, x + 3, y - 17, '#3a2a1c', 1, 12); px(g, x + 3, y - 20, '#d8dce4', 1, 3); }
    }
    // the New Guard: officer, band (one drummer), the Colour, then the guardsmen two by two
    const NEW = [{ k: 'off' }, ...Array.from({ length: 8 }, (_, i) => ({ k: i === 5 ? 'drum' : 'band' })), { k: 'off' }, { k: 'colour' }, ...Array.from({ length: 14 }, () => ({ k: 'g' }))];
    return { sky: false, near: false, ground: 'hall', event: 'kguard',
      post: (c, n) => Array.from({ length: n }, (_, i) => ({ x: Math.round(c.CX - (n - 1) * 60 + i * 120), y: c.G + 4, pose: 'look', act: '발코니 방에서 창밖 구경' })),
      draw(g, c, P) {
        const L = lay(c), { FB, WB, TOP, ww, xs } = L, W = c.W, H = c.H, CX = c.CX;
        const K = P.n ? (x) => mix(x, '#1c1220', .22) : (x) => x, O = (x) => P.k(x), gold = K('#d8b04a'), goldL = K('#f2d878');
        const mo = +new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/London', month: 'numeric' }).format(new Date());
        L.coat = mo >= 11 || mo <= 3 ? '#5e636e' : RED; L.bar = K('#f4ecd4'); scene.buck = L;
        // ── outside, painted on its own canvas and shown only through the windows
        const oc = document.createElement('canvas'); oc.width = W; oc.height = FB; const o = oc.getContext('2d');
        for (let y = 0; y < 186; y++) px(o, 0, y, P.n ? mix('#0c1230', '#2a3660', y / 186) : O(mix('#8fbce6', '#dcebf6', y / 186)), W, 1);
        if (P.n) for (let i = 0; i < 70; i++) px(o, hash(i, 801) % W, hash(i, 802) % 130, '#ffffff');
        // plane trees of St James's and Green Park along The Mall
        for (let x = -10, k = 0; x < W + 10; k++) { const r = 9 + hash(k, 803) % 8, ty = 160 - hash(k, 804) % 10;
          px(o, x - 1, ty, O('#4a3a2a'), 2, 186 - ty);
          for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j * 1.7 <= r * r) px(o, x + i, ty + j, O(rnd(x + i, ty + j) < .25 ? '#6f9a52' : j < -r / 3 ? '#4f7e3e' : '#3c6430'));
          x += r + 3 + hash(k, 805) % 6; }
        px(o, 0, 174, O('#6f9058'), W, 12);
        for (let y = 166; y < 186; y++) { const hw = Math.round((y - 162) * 4); px(o, CX - hw, y, O('#b4644e'), hw * 2, 1); }   // the red Mall
        // Victoria Memorial: marble steps and basins, the pedestal with the seated queen, gilded Winged Victory on top
        const mb = P.n ? '#e8dcbc' : O('#eceadf'), ms = P.n ? '#b8aa88' : O('#c4c0b0'), mg = P.n ? '#ffd860' : O('#e8bc38');
        px(o, CX - 52, 178, ms, 104, 8); px(o, CX - 46, 172, mb, 92, 7); px(o, CX - 46, 175, O('#8ab4cc'), 18, 2); px(o, CX + 28, 175, O('#8ab4cc'), 18, 2);
        px(o, CX - 16, 128, mb, 32, 44); px(o, CX + 9, 128, ms, 7, 44); px(o, CX - 18, 126, ms, 36, 3); px(o, CX - 18, 168, ms, 36, 4);
        px(o, CX - 6, 146, ms, 12, 4); px(o, CX - 4, 140, mb, 8, 7); px(o, CX - 2, 137, mb, 4, 3); px(o, CX - 3, 147, mb, 6, 14);   // the seated queen
        px(o, CX - 30, 160, mb, 10, 12); px(o, CX + 20, 160, mb, 10, 12); px(o, CX - 28, 156, mg, 6, 4); px(o, CX + 22, 156, mg, 6, 4);   // corner groups
        px(o, CX - 9, 112, mb, 18, 16); px(o, CX - 7, 108, ms, 14, 4); px(o, CX - 4, 103, mg, 8, 5);
        px(o, CX - 2, 89, mg, 4, 14); px(o, CX - 1, 86, mg, 3, 3); ln(o, CX - 2, 95, CX - 12, 86, mg, 2); ln(o, CX + 2, 95, CX + 12, 86, mg, 2); ln(o, CX - 3, 93, CX - 10, 92, mg); ln(o, CX + 2, 93, CX + 9, 92, mg);
        // the crowd at the railings, then the railings: black with gilded spear tips, the Centre Gate in gold, stone piers with lamps
        for (let x = 0; x < W; x += 3) { if (hash(x, 806) % 5 === 0) continue; const hy = 186 + hash(x, 807) % 3;
          px(o, x, hy, O(['#f0c8a0', '#e8a860', '#6a6a72', '#f2f0ea', '#d8c4a0'][hash(x, 808) % 5]), 2, 2);
          px(o, x, hy + 2, O(['#c8262a', '#2f5aa8', '#f2c230', '#3a8a4a', '#f2f2f2', '#2a2a30', '#d87aa8'][hash(x, 809) % 7]), 2, 6); }
        const ir = P.n ? '#08080c' : O('#1a1a1e');
        px(o, 0, 186, ir, W, 1); px(o, 0, 197, ir, W, 2); for (let x = 0; x < W; x += 3) { px(o, x, 183, ir, 1, 15); px(o, x, 182, mg); }
        for (const dx of [-24, 18]) { px(o, CX + dx, 168, mb, 7, 31); px(o, CX + dx, 168, ms, 7, 2); px(o, CX + dx + 2, 162, ir, 3, 6); px(o, CX + dx + 1, 158, P.n ? '#ffe9a0' : mg, 5, 4); }
        px(o, CX - 17, 176, ir, 35, 22); for (let i = -16; i <= 16; i += 4) px(o, CX + i, 177, mg, 1, 20); ln(o, CX - 16, 184, CX, 178, mg); ln(o, CX, 178, CX + 16, 184, mg);
        px(o, CX - 4, 171, mg, 9, 5); px(o, CX - 3, 169, mg, 1, 2); px(o, CX, 168, mg, 1, 3); px(o, CX + 3, 169, mg, 1, 2); px(o, CX - 2, 172, '#a8162a', 5, 2);
        if (P.n) for (const dx of [-24, 18]) { o.fillStyle = '#ffe9a022'; o.fillRect(CX + dx - 8, 150, 23, 20); }
        // the gravel forecourt, two sentry boxes with a guardsman in each
        px(o, 0, 199, O('#d8c69c'), W, FB - 199); for (let i = 0; i < W * 4; i++) px(o, hash(i, 811) % W, 199 + hash(i, 812) % (FB - 199), O(rnd(i, 813) < .5 ? '#c4b084' : '#e8dab4'));
        for (const x0 of [xs[0], xs[2]]) { const sx = x0 + 30, sb = O('#202228');
          px(o, sx - 8, 210, sb, 16, 30); for (let i = 0; i < 9; i++) px(o, sx - 8 + i, 210 - i, sb, 16 - i * 2, 1); px(o, sx - 6, 214, O('#3a3a42'), 12, 24); px(o, sx - 2, 204, mg, 4, 3);
          soldier(o, sx, 238, { coat: L.coat, fur: FUR[(sx >> 3) % FUR.length], still: 1 }); px(o, sx - 9, 240, O('#b8a47a'), 18, 2); }
        // ── the room
        px(g, 0, 0, K('#efe2c0'), W, 34);
        for (let x = (CX % 40) - 40; x < W; x += 40) { px(g, x + 4, 4, K('#e2cf9e'), 32, 20); px(g, x + 6, 6, K('#f6ecd2'), 28, 16); px(g, x + 18, 12, gold, 4, 4); px(g, x + 19, 13, goldL, 2, 2); }
        px(g, 0, 25, gold, W, 2); for (let x = 0; x < W; x += 4) px(g, x, 27, K('#b8902e'), 2, 3); px(g, 0, 30, K('#e8c860'), W, 4);
        px(g, 0, 34, K('#a51e2a'), W, WB - 34);   // crimson silk damask
        for (let y = 38; y < WB - 2; y += 10) for (let x = ((y / 10) % 2) * 6; x < W; x += 12) { const d = K('#8c1622'); px(g, x + 2, y, d, 3, 1); px(g, x + 1, y + 1, d, 5, 2); px(g, x + 2, y + 3, d, 3, 1); px(g, x + 3, y + 1, K('#bc3440')); }
        px(g, 0, WB, K('#efe4c8'), W, FB - WB); px(g, 0, WB, gold, W, 2); px(g, 0, FB - 3, K('#c89a3e'), W, 3);
        for (let x = (CX % 30) - 30; x < W; x += 30) { px(g, x + 4, WB + 6, gold, 22, 1); px(g, x + 4, FB - 8, gold, 22, 1); px(g, x + 4, WB + 6, gold, 1, 14); px(g, x + 25, WB + 6, gold, 1, 14); }
        // windows: gilt architrave, the view, glazing bars, keystone, sill; velvet curtains tied back; pelmet with fringe
        for (const x0 of xs) { const cx = x0 + ww / 2; for (let y = TOP - 4; y < WB; y++) { const h = half(L, y, 4); if (h > 0) px(g, cx - h, y, gold, h * 2, 1); } }
        g.save(); winPath(g, L); g.clip(); g.drawImage(oc, 0, 0); g.restore(); bars(g, L, L.bar);
        for (const x0 of xs) { const cx = x0 + ww / 2; px(g, cx - 4, TOP - 9, gold, 8, 9); px(g, cx - 2, TOP - 7, K('#f6ecd2'), 4, 5); px(g, x0 - 7, WB - 3, K('#f6ecd2'), ww + 14, 4); px(g, x0 - 7, WB, gold, ww + 14, 1);
          px(g, x0 - 20, TOP - 18, gold, ww + 40, 6); px(g, x0 - 20, TOP - 18, goldL, ww + 40, 1); for (let i = x0 - 19; i < x0 + ww + 20; i += 3) px(g, i, TOP - 12, gold, 1, 3);
          const ty = WB - 56;
          for (let y = TOP - 12; y < FB; y++) { const w = Math.round(y < ty ? 17 - (y - TOP + 12) / (ty - TOP + 12) * 9 : 8 + Math.min(1, (y - ty) / 70) * 9);
            for (const [a, dir] of [[x0 - 3, -1], [x0 + ww + 3, 1]]) for (let i = 0; i < w; i++) { const xx = dir < 0 ? a - i : a + i; px(g, xx, y, K(i % 4 === 1 ? '#5e0e18' : i % 4 === 3 ? '#9a2232' : '#7a1420')); } }
          for (const tx of [x0 - 12, x0 + ww + 10]) { px(g, tx, ty - 2, gold, 4, 4); px(g, tx + 1, ty + 2, gold, 2, 8); px(g, tx, ty + 9, goldL, 4, 2); } }
        // chandeliers between the windows
        for (const hx of [CX - 60, CX + 60]) { px(g, hx, 34, gold, 1, 14);
          px(g, hx - 9, 50, gold, 19, 2); px(g, hx - 14, 57, gold, 29, 2); px(g, hx - 3, 47, gold, 7, 14); px(g, hx - 1, 61, gold, 3, 5);
          for (let i = -13; i <= 13; i += 3) { px(g, i + hx, 59, K('#cfe6f4'), 1, 2 + (Math.abs(i) % 2) * 2); if (Math.abs(i) < 9) px(g, i + hx, 52, K('#cfe6f4'), 1, 2); }
          for (const i of [-12, -6, 6, 12]) { px(g, hx + i, 54, K('#f8f4e8'), 1, 3); px(g, hx + i, 52, '#ffd860', 1, 2); }
          if (P.n) for (const r of [40, 28, 16]) { g.fillStyle = '#ffe9a016'; g.fillRect(hx - r, 56 - r * .7, r * 2, r * 1.4); } }
        // two thrones under a crimson canopy (left), royal cat portraits and gilt consoles (right and between)
        const TX = CX - 300;
        if (TX > -40) { px(g, TX - 32, 104, K('#7a1420'), 64, FB - 104); px(g, TX - 32, 104, gold, 64, 2); px(g, TX - 32, 104, gold, 2, FB - 104); px(g, TX + 30, 104, gold, 2, FB - 104);
          px(g, TX - 38, 88, gold, 76, 16); for (let i = TX - 36; i < TX + 38; i += 4) px(g, i, 104, gold, 2, 4); px(g, TX - 38, 88, goldL, 76, 1);
          px(g, TX - 6, 74, gold, 12, 14); px(g, TX - 7, 70, gold, 2, 5); px(g, TX - 1, 68, gold, 2, 7); px(g, TX + 5, 70, gold, 2, 5); px(g, TX - 4, 80, '#a8162a', 8, 4);
          px(g, TX - 44, FB - 2, K('#a51e2a'), 88, 7); px(g, TX - 44, FB - 2, gold, 88, 1); px(g, TX - 36, FB - 8, K('#a51e2a'), 72, 6); px(g, TX - 36, FB - 8, gold, 72, 1);
          for (const sx of [TX - 13, TX + 13]) { px(g, sx - 9, FB - 52, gold, 18, 34); px(g, sx - 6, FB - 49, K('#b8202c'), 12, 26); px(g, sx - 3, FB - 58, gold, 6, 6); px(g, sx - 2, FB - 46, gold, 4, 4);
            px(g, sx - 10, FB - 22, gold, 20, 4); px(g, sx - 9, FB - 24, K('#b8202c'), 18, 2); px(g, sx - 9, FB - 18, gold, 2, 10); px(g, sx + 7, FB - 18, gold, 2, 10); } }
        const pics = [CX - 210, CX + 210, CX + 300];
        pics.forEach((x, n) => { if (x < -30 || x > W + 30) return; const fur = FUR[(n * 2 + 1) % FUR.length], dk = '#1a1a1a';
          px(g, x - 24, 92, gold, 48, 60); px(g, x - 22, 94, goldL, 44, 1); px(g, x - 20, 96, K('#24342a'), 40, 52);
          px(g, x - 14, 128, K(n % 2 ? '#2a3a8a' : '#a8162a'), 28, 20); px(g, x - 15, 126, K('#f4f2ea'), 30, 5); for (let i = -13; i < 14; i += 4) px(g, x + i, 128, '#1a1a1a');
          px(g, x - 8, 108, K(fur), 16, 16); px(g, x - 8, 104, K(fur), 4, 4); px(g, x + 4, 104, K(fur), 4, 4); px(g, x - 7, 105, K('#e8a0a8'), 2, 2); px(g, x + 5, 105, K('#e8a0a8'), 2, 2);
          px(g, x - 5, 113, fur === '#2c2c30' ? '#e8d860' : dk, 2, 2); px(g, x + 3, 113, fur === '#2c2c30' ? '#e8d860' : dk, 2, 2); px(g, x - 1, 117, '#e8909a', 2, 1); px(g, x - 3, 120, K('#f4f2ea'), 6, 3);
          px(g, x - 6, 100, gold, 12, 4); px(g, x - 6, 98, gold, 2, 2); px(g, x - 1, 97, gold, 2, 3); px(g, x + 4, 98, gold, 2, 2); px(g, x - 1, 101, '#a8162a', 2, 2);
          px(g, x - 20, FB - 18, K('#f2ece0'), 40, 3); px(g, x - 18, FB - 15, gold, 2, 15); px(g, x + 16, FB - 15, gold, 2, 15); px(g, x - 18, FB - 15, gold, 36, 3);
          px(g, x - 4, FB - 28, K('#2f5aa8'), 8, 10); px(g, x - 3, FB - 26, K('#f4f2ea'), 6, 1); for (let i = 0; i < 7; i++) px(g, x - 7 + hash(i, n + 820) % 14, FB - 34 + hash(i, n + 821) % 6, K(['#f2c8d8', '#f4f2ea', '#e85a6a'][i % 3]), 2, 2); });
        // parquet floor, the long crimson runner, brass posts and the visitor rope
        px(g, 0, FB, K('#7a4a26'), W, H - FB);
        for (let y = FB; y < H; y += 6) for (let x = ((y - FB) / 6 % 2) * 6 - 12; x < W; x += 12) { px(g, x, y, K('#8f5a30'), 11, 5); px(g, x, y, K('#a8703e'), 11, 1); }
        px(g, 0, FB + 24, K('#a01c28'), W, 28); px(g, 0, FB + 26, gold, W, 1); px(g, 0, FB + 49, gold, W, 1);
        for (let x = 0; x < W; x += 16) { px(g, x + 6, FB + 30, K('#7a1420'), 4, 1); px(g, x + 4, FB + 31, K('#7a1420'), 8, 1); px(g, x + 6, FB + 46, K('#7a1420'), 4, 1); }
        for (let x = 20; x < W; x += 72) { px(g, x, FB + 2, gold, 2, 14); px(g, x - 2, FB + 15, gold, 6, 2); px(g, x - 1, FB + 1, goldL, 4, 2);
          for (let i = 2; i < 72; i++) px(g, x + i, FB + 4 + Math.round(4 * Math.sin(Math.PI * i / 72)), K('#8a1620'), 1, 2); }
        // the Changing of the Guard, drawn every frame through the windows
        scene.anim = (g2, t) => { const Lb = scene.buck; if (!Lb) return;
          if (t - (Lb.chk || -99) > 10) { Lb.chk = t; Lb.on = EVENTS.kguard.on(); }
          const SPD = 12, span = W + NEW.length * 6 + 80; let d = null;
          if (scene.evT0) { d = (performance.now() / 1000 - scene.evT0) * SPD; if (d > span) { scene.evT0 = 0; d = null; } }
          if (d == null && Lb.on) d = (t * SPD) % span;
          if (d == null) return;
          const fr = Math.floor(t * 3);
          g2.save(); winPath(g2, Lb); g2.clip();
          for (let i = 0; i < 12; i++) soldier(g2, CX + 4 + i * 11, 226, { coat: Lb.coat, fur: FUR[(i + 3) % FUR.length], still: 1, k: i === 0 ? 'off' : 'g' });   // the Old Guard, waiting in line
          NEW.forEach((r, k) => { const x = Math.round(d - 20 - (k >> 1) * 12 - (k > 10 ? 10 : 0)); if (x < -20 || x > W + 20) return;
            soldier(g2, x, k % 2 ? 246 : 254, { coat: Lb.coat, fur: FUR[k % FUR.length], fr, k: r.k }); });
          g2.restore(); bars(g2, Lb, Lb.bar); };
      } };
  }
  function londonEye() {
    const lay = (c) => { const BK = c.G - 58; return { BK, ex: Math.round(c.W * .3), R: 112, bb: Math.round(c.W * .8), RV: c.G - 18 }; };
    return { sky: true,
      far(g, c, P) { const { BK, bb } = lay(c), hz = P.n ? '#1a2242' : mix(P.far, '#c8d4e2', .3);
        for (let x = -6, k = 0; x < c.W; k++) { const w = 10 + hash(k, 611) % 22, h = 6 + hash(k, 612) % 22; px(g, x, BK - h, hz, w, h + 2); if (P.n) for (let j = BK - h + 3; j < BK - 2; j += 4) for (let i = x + 2; i < x + w - 2; i += 4) if (rnd(i, j) < .3) px(g, i, j, '#e8c078', 1, 1); x += w + 1; }
        // Westminster Bridge: seven low arches, painted green, lamps along the parapet
        const x0 = Math.round(c.W * .56), x1 = bb - 8, dy = BK - 9, gr = P.k('#3f7a5a'), grD = P.k('#2a5640'), grL = P.k('#6aa080');
        px(g, x0, dy, gr, x1 - x0, 4); px(g, x0, dy, grL, x1 - x0, 1); px(g, x0, dy - 3, grD, x1 - x0, 1);
        for (let i = x0; i < x1; i += 6) px(g, i, dy - 3, grD, 1, 3);
        const n = 7, aw = (x1 - x0) / n;
        for (let k = 0; k < n; k++) { const ax = x0 + k * aw; px(g, Math.round(ax), dy + 4, P.k('#8a8270'), 3, BK - dy - 4);
          for (let i = 3; i < aw; i++) { const u = (i - 3) / (aw - 3), h = Math.round(5 * Math.sin(u * Math.PI)); px(g, Math.round(ax + i), dy + 4, grD, 1, Math.max(1, 5 - h)); } }
        scene.bridge = { x0, x1, y: dy };
        westminster(g, c, P, bb, BK, 1, .12);
      },
      draw(g, c, P) { const { BK, ex, R, RV } = lay(c), W = c.W;
        // South Bank: the quay wall and Jubilee Gardens' trees
        px(g, 0, BK - 4, P.k('#8a9a6a'), Math.round(W * .57), 4); px(g, 0, BK - 1, P.stoneD, Math.round(W * .57), 2); px(g, 0, BK + 1, P.stoneDD, Math.round(W * .57), 1);
        // County Hall: portland stone, rows of windows, a steep red-tiled roof with dormers, the curved colonnade in the middle
        { const hx = ex + 118, hw = Math.round(W * .56) - hx, top = BK - 60, st = P.k('#ddd6c4'), stD = P.k('#b0a690'), rf = P.k('#9a4a36'), rfD = P.k('#6e3426');
          px(g, hx, top, st, hw, 56); px(g, hx, top, P.k('#efe9da'), hw, 1);
          for (let j = top + 6; j < BK - 6; j += 7) for (let i = hx + 4; i < hx + hw - 3; i += 5) px(g, i, j, P.n && rnd(i, j) < .45 ? '#ffd98a' : P.k('#6a7484'), 2, 4);
          for (let j = 0; j < 12; j++) { const inset = Math.round(j * .9); px(g, hx + inset, top - j, j % 3 ? rf : rfD, hw - inset * 2, 1); }
          for (let i = hx + 8; i < hx + hw - 8; i += 14) { px(g, i, top - 9, st, 5, 6); px(g, i - 1, top - 10, rfD, 7, 1); px(g, i + 1, top - 7, P.k('#5a6474'), 3, 3); }
          const mx = hx + Math.round(hw / 2), cw = 46;   // the crescent: a darker recess with a run of tall columns
          px(g, mx - cw / 2, top + 10, stD, cw, 38); for (let i = mx - cw / 2 + 2; i < mx + cw / 2 - 1; i += 4) { px(g, i, top + 12, P.k('#f2ecdc'), 2, 34); px(g, i + 2, top + 12, P.k('#8a826e'), 1, 34); }
          px(g, mx - cw / 2 - 2, top + 8, P.k('#efe9da'), cw + 4, 2); px(g, mx - 5, top - 22, st, 10, 12); tri(g, mx, top - 30, 8, rf, .7); px(g, mx, top - 34, P.iron, 1, 4); }
        for (let k = 0; k < 9; k++) { const tx = 12 + k * 22 + hash(k, 621) % 8; if (Math.abs(tx - ex) < 44 || Math.abs(tx - (ex - 64)) < 20) continue; tree(g, tx, BK - 3, 16 + hash(k, 622) % 8, P, k + 620); }
        // the Eye
        const cy = BK - R - 16, rim = P.n ? '#9ad0ff' : P.k('#f2f4f6'), rimD = P.n ? '#5a8ad8' : P.k('#b8c0c8'), cab = P.n ? '#c8b8ff' : P.k('#d8dde2');
        // A-frame legs raking back to the bank, with their backstay cables
        for (const [lx, w2] of [[ex - 78, 3], [ex - 46, 3]]) ln(g, ex, cy, lx, BK - 3, rimD, w2);
        ln(g, ex, cy, ex - 62, BK - 3, rim, 1); for (const lx of [ex - 120, ex - 104]) ln(g, ex - 30, cy + 48, lx, BK - 3, P.ironL, 1);
        px(g, ex - 84, BK - 6, P.stoneD, 44, 4);
        // spokes: 64 thin cables
        for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; for (let r = 8; r < R - 6; r += 2) px(g, Math.round(ex + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), mix(rimD, P.n ? '#141a3a' : '#c8d8ea', .45)); }
        // the rim: inner and outer rings with a zigzag truss between
        for (let a = 0; a < 720; a++) { const r = a / 720 * Math.PI * 2; px(g, Math.round(ex + Math.cos(r) * R), Math.round(cy + Math.sin(r) * R), rim); px(g, Math.round(ex + Math.cos(r) * (R - 5)), Math.round(cy + Math.sin(r) * (R - 5)), rimD); }
        for (let k = 0; k < 96; k++) { const a0 = k / 96 * Math.PI * 2, a1 = (k + .5) / 96 * Math.PI * 2; ln(g, ex + Math.cos(a0) * R, cy + Math.sin(a0) * R, ex + Math.cos(a1) * (R - 5), cy + Math.sin(a1) * (R - 5), rimD); }
        // hub and spindle
        disc(g, ex, cy, 6, (i, j) => (i * i + j * j > 20 ? rimD : rim)); px(g, ex - 1, cy - 1, P.iron, 3, 3);
        // 32 capsules: drawn every frame in scene.anim, so the wheel turns (one turn in 4 minutes; the real one takes 30)
        scene.eye = { ex, cy, R, rimD, cab };
        if (P.n) { g.fillStyle = '#6a8aff10'; for (let r = R + 14; r > R - 10; r -= 4) { g.beginPath(); g.arc(ex + .5, cy + .5, r, 0, 7); g.fill(); } }
        // the boarding pier on the water
        px(g, ex - 26, BK - 2, P.k('#e8eaec'), 56, 3); px(g, ex - 26, BK + 1, P.k('#7a8088'), 56, 2); for (let i = ex - 24; i < ex + 30; i += 9) px(g, i, BK - 7, P.iron, 1, 5);
        // the river, from the far bank down to our embankment wall
        water(g, c, BK + 3, RV, P, 11);
        // our side: the Victoria Embankment's granite parapet
        px(g, 0, RV, P.k('#8a8a86'), W, c.G - RV); px(g, 0, RV, P.k('#b4b2aa'), W, 2); px(g, 0, RV + 2, P.k('#6e6e6a'), W, 1);
        for (let x = 0; x < W; x += 16) px(g, x, RV + 3, P.k('#76766f'), 1, c.G - RV - 3);
        return cy - R - 10;
      },
      // the Embankment's cast-iron dolphin lamp standards along the parapet, London planes at the two ends
      near(g, c, P) { const RV = c.G - 18;
        for (let x = 30; x < c.W; x += 92) { const ir = P.k('#24282c'), irL = P.k('#4a5058');
          px(g, x - 4, RV - 2, ir, 9, 4); px(g, x - 3, RV - 8, ir, 7, 6); px(g, x - 5, RV - 7, P.k('#3a5a4a'), 2, 4); px(g, x + 4, RV - 7, P.k('#3a5a4a'), 2, 4);   // twin dolphins round the foot
          px(g, x - 1, RV - 46, ir, 3, 38); px(g, x, RV - 46, irL, 1, 38); px(g, x - 3, RV - 30, ir, 7, 2);
          px(g, x - 3, RV - 54, ir, 7, 2); disc(g, x, RV - 50, 3, () => (P.n ? '#ffe7a0' : P.k('#e8eef2'))); px(g, x, RV - 56, ir, 1, 2);
          if (P.n) { g.fillStyle = '#ffe7a016'; g.beginPath(); g.arc(x + .5, RV - 50, 14, 0, 7); g.fill(); } }
        for (const tx of [6, 40, c.W - 40, c.W - 8]) tree(g, tx, c.G, 52, P, tx + 7);
        // things moving: a sightseeing boat along the river, a red bus over Westminster Bridge
        scene.anim = (g2, t) => { const bt = (t * 9) % (c.W + 160) - 80, by = RV - 10, wh = P.k('#f2f4f4'), bl = P.k('#1f3a6a');
          const E = scene.eye; if (E) { const { ex, cy, R, rimD, cab } = E, rot = t / 240 * Math.PI * 2;
            for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2 + .05 + rot, qx = Math.round(ex + Math.cos(a) * (R + 6)), qy = Math.round(cy + Math.sin(a) * (R + 6));
              ln(g2, ex + Math.cos(a) * R, cy + Math.sin(a) * R, qx, qy, rimD);
              for (let j = -4; j <= 4; j++) { const hw = Math.round(5 * Math.sqrt(1 - (j / 4.6) ** 2)); px(g2, qx - hw, qy + j, j === -4 || j === 4 ? rimD : cab, hw * 2 + 1, 1); }
              px(g2, qx - 3, qy - 2, P.n ? '#fff0c0' : P.k('#8ab8d8'), 7, 4); px(g2, qx - 3, qy - 2, P.n ? '#ffffff' : P.k('#c8e4f4'), 2, 1); px(g2, qx - 4, qy + 3, P.k('#4a5260'), 9, 1); }
            // our cats ride too: spread round the wheel, each in a bigger capsule with its face enlarged at the window
            const rs = (scene.walkers || []).filter((w) => w.ride === 'eye' && w.rc);
            rs.forEach((w, i) => { const k = (i * 11 + 3) % 32, a = k / 32 * Math.PI * 2 + .05 + rot, qx = Math.round(ex + Math.cos(a) * (R + 12)), qy = Math.round(cy + Math.sin(a) * (R + 12));
              ln(g2, ex + Math.cos(a) * R, cy + Math.sin(a) * R, qx, qy, rimD);
              for (let j = -12; j <= 12; j++) { const hw = Math.round(16 * Math.sqrt(1 - (j / 12.6) ** 2)); px(g2, qx - hw, qy + j, Math.abs(j) >= 11 ? rimD : cab, hw * 2 + 1, 1); }
              px(g2, qx - 12, qy - 8, P.n ? '#fff0c0' : P.k('#bfe0f4'), 25, 15);
              g2.save(); g2.beginPath(); g2.rect(qx - 12, qy - 8, 25, 15); g2.clip(); g2.drawImage(w.rc, qx - 21, qy - 34, 42, 60); g2.restore();
              px(g2, qx - 12, qy - 8, P.k('#ffffff'), 3, 1); px(g2, qx - 13, qy + 7, P.k('#4a5260'), 27, 2);
              tag(g2, qx, qy - 22, w.name, w.act); });
            // the spokes' hub collar turns too: a short bright mark on the hub
            px(g2, Math.round(ex + Math.cos(rot) * 4), Math.round(cy + Math.sin(rot) * 4), P.n ? '#ffffff' : P.k('#f2f4f6'), 1, 1); }
          px(g2, Math.round(bt), by, wh, 62, 6); px(g2, Math.round(bt) + 2, by + 6, bl, 58, 3); px(g2, Math.round(bt) + 60, by + 2, wh, 4, 4);
          px(g2, Math.round(bt) + 6, by - 6, wh, 44, 6); for (let i = 8; i < 48; i += 6) px(g2, Math.round(bt) + i, by - 5, P.n ? '#ffe7a0' : P.k('#7fb0d8'), 4, 3);
          px(g2, Math.round(bt) + 10, by - 8, bl, 36, 2);
          const B = scene.bridge; if (B) { const bx2 = B.x0 + ((t * 6) % (B.x1 - B.x0 + 20)) - 10; if (bx2 > B.x0 && bx2 < B.x1 - 8) { px(g2, Math.round(bx2), B.y - 8, P.k('#d0281e'), 8, 6); px(g2, Math.round(bx2) + 1, B.y - 7, P.n ? '#ffe7a0' : P.k('#9ac0dc'), 6, 1); px(g2, Math.round(bx2) + 1, B.y - 4, P.n ? '#ffe7a0' : P.k('#9ac0dc'), 6, 1); } } };
      } };
  }
  SPECIAL['london/버킹엄 궁전'] = buckingham();
  SPECIAL['london/런던 아이·빅벤'] = Object.assign(londonEye(), { post: (c, n) => Array.from({ length: n }, () => ({ x: 0, y: c.G, ride: 'eye', act: '런던 아이 타는 중' })) });
  for (const [city, set] of Object.entries(USA)) for (const [k, v] of Object.entries(set)) SPECIAL[city + '/' + k] = v;
  // ── cars, taxis and buses
  function vehicle(g, x, yb, v, P, dir) {
    const flip = dir < 0, X = i => flip ? x + v.w - 1 - i : x + i;
    const body = v.col, dark = mix(body, '#000000', .3), lite = mix(body, '#ffffff', .3), gl = P.n ? '#2a3448' : P.k('#9ac0dc');
    if (v.kind === 'bus') {
      for (let i = 0; i < v.w; i++) { px(g, X(i), yb - 24, i < 2 || i > v.w - 3 ? dark : body, 1, 20); px(g, X(i), yb - 25, lite, 1, 1); }
      for (let i = 4; i < v.w - 6; i += 8) for (let q = 0; q < 6; q++) px(g, X(i + q), yb - 21, P.n ? '#ffe0a0' : gl, 1, 7);
      for (let q = 0; q < 4; q++) px(g, X(v.w - 5 + q), yb - 21, gl, 1, 11);
      px(g, flip ? x : x, yb - 8, P.k('#f2f2f0'), v.w, 2);
    } else {
      for (let i = 0; i < v.w; i++) { const u = i / v.w, roof = u > .22 && u < .72, hgt = roof ? 14 : (u < .1 || u > .9) ? 7 : 8;
        px(g, X(i), yb - 4 - hgt, body, 1, hgt); px(g, X(i), yb - 4 - hgt, lite, 1, 1);
        if (roof && u > .26 && u < .68 && Math.abs(u - .47) > .025) px(g, X(i), yb - 16, gl, 1, 4); }
      if (v.kind === 'taxi') { px(g, X(Math.round(v.w * .44)), yb - 21, P.k('#f2f2f0'), 4, 3); if (P.n) px(g, X(Math.round(v.w * .44)), yb - 21, '#fff0a0', 4, 3); }
    }
    for (const wx of [Math.round(v.w * .18), Math.round(v.w * .78)]) { px(g, X(wx) - 3, yb - 6, '#16161a', 7, 6); px(g, X(wx) - 1, yb - 4, P.k('#9aa0a8'), 3, 2); }
    px(g, X(v.w - 1), yb - 10, P.n ? '#fff3b0' : P.k('#f2f2d8'), 1, 2); px(g, X(0), yb - 10, '#d83a3a', 1, 2);
    if (P.n) { g.fillStyle = '#fff3b033'; g.fillRect(flip ? x - 24 : x + v.w, yb - 10, 24, 6); }
  }

  // ── scene state
  let cv, g, W, H, s = 3, P, scene = null, raf = 0, base = null, walkC = null, t0 = 0, VW = 0, SW = 0, OX = 0, HT = 0, HDN = 0, lo = null, og = null;
  function el() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.id = 'street'; cv.hidden = true; document.body.appendChild(cv);
    // a tap on an agent's cat (not only its name tag) opens that agent's messenger chat
    swipeOn(cv);
    cv.addEventListener('click', (e) => { if (!scene || !window.MeoMsgr || swiped()) return; const lx = (e.clientX - OX) / s + Math.round(scene.c.cam), ly = e.clientY / s, m = 3;
      const q = tags.filter((q) => q.box && lx >= q.box[0] - m && lx <= q.box[0] + q.box[2] + m && ly >= q.box[1] - m && ly <= q.box[1] + q.box[3] + m).pop(); if (!q) return;
      const ag = scene.cats.find((x) => x.id === q.id) || scene.cats.find((x) => x.name === q.name); if (ag) window.MeoMsgr.open(ag.id); });
    ov = document.createElement('canvas'); ov.id = 'streetcats'; ov.hidden = true; document.body.appendChild(ov); og2 = ov.getContext('2d');
    tagEl = document.createElement('div'); tagEl.id = 'streettags'; swipeOn(tagEl); tagEl.addEventListener('click', (e) => { const d = e.target.closest('.stag'); if (!d || swiped() || !scene || !window.MeoMsgr) return; const ag = scene.cats.find(x => x.id === d.dataset.id) || scene.cats.find(x => x.name === d.dataset.n); if (ag) window.MeoMsgr.open(ag.id); }); tagEl.hidden = true; document.body.appendChild(tagEl);
    const hd = document.createElement('div'); hd.className = 'ui'; hd.id = 'streethead'; hd.hidden = true;
    hd.innerHTML = '<button class="btn small" id="streetback"></button><div><h2 id="streetname"></h2><div class="sub" id="streetsub"></div></div><button class="btn small" id="streetevent" hidden></button>';
    document.body.appendChild(hd);
    document.getElementById('streetback').onclick = () => { if (scene && scene.onBack) scene.onBack(); };
    document.getElementById('streetevent').onclick = () => { if (scene) scene.evT0 = performance.now() / 1000; };
    addEventListener('resize', () => { if (scene) build(); });
    addEventListener('meolang', () => { if (scene) headText(); });
  }
  // the header in the language the user picked; signs inside the picture stay in the city's own language
  const TT = (k, v) => window.T ? window.T(k, v) : k;
  function headText() {
    const { city, mark } = scene, $ = (id) => document.getElementById(id), lang = document.documentElement.lang || 'ko';
    $('streetback').textContent = TT('◀ 도시 지도로'); $('streetname').textContent = TT(mark.name);
    const eb = $('streetevent'), ev = (SPECIAL[city.id + '/' + mark.name] || {}).event;
    eb.hidden = !ev; if (ev) eb.textContent = TT(EVENTS[ev].button);
    const tm = new Intl.DateTimeFormat(lang, { timeZone: TZ[city.id], hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
    $('streetsub').textContent = `${TT(city.ko)} · ${TT('지금 {t}', { t: tm })} (${TT({ day: '낮', dawn: '새벽', dusk: '저녁', night: '밤' }[scene.tod])})`;
  }
  // What our cats do at a landmark (they stay at their landmark, doing what fits it, not roaming the streets).
  // A SPECIAL may give its own post(c, n) list; stadiums put them in the stands cheering; otherwise by the landmark's type.
  const ACT = { market: ['look', '장 보는 중'], museum: ['look', '관람 중'], park: ['yoga', '공원에서 요가'], stadium: ['jacks', '응원 중'],
    building: ['look', '전망 구경'], temple: ['sit', '참배 중'], tower: ['look', '전망대 구경'], palace: ['look', '궁 구경'], statue: ['look', '사진 찍는 중'],
    beach: ['nap', '일광욕 중'], gate: ['look', '구경 중'], bridge: ['look', '강 구경'], mountain: ['stretch', '등산 중'], wheel: ['look', '관람차 기다리는 중'],
    pyramid: ['look', '구경 중'], hq: ['look', '근무 중'] };
  function postsFor(opt, mark, c, n, PPL) {
    if (!n) return [];
    if (opt.post) { const r = opt.post(c, n); if (r && r.length) return r; }
    const fb = scene.fb;
    if (fb && fb.kind === 'baseball')   // in the home crowd in front of us, seen from behind, cheering in the home shirt
      return Array.from({ length: n }, (_, i) => ({ x: Math.round(c.W / 2 + (i % 2 ? 1 : -1) * (c.W * .3 + (i >> 1) * 28)), y: c.G - 126, pose: 'jacks', act: '응원 중', team: fb.home || 1, flag: 1 }));
    if (fb)                             // front row of the home end
      return Array.from({ length: n }, (_, i) => ({ x: Math.round(c.W * (.36 + (i % 4) * .14) + (i >> 2) * 18), y: c.G - 98 - (i >> 2) * 10, pose: 'jacks', act: '응원 중', team: fb.home || 1, flag: 1 }));
    const [pose, act] = ACT[mark.type] || ['look', '구경 중'];
    return Array.from({ length: n }, (_, i) => ({ x: Math.round(c.CX - (n - 1) * 16 + i * 32), y: PPL ? PPL.front : c.G + 5 - (i % 2) * 2, pose, act }));
  }
  // Meoworld is a cat world. Other animals (dogs, dinosaurs, sea animals, other mammals) only walk in when the settings say so.
  const GUESTS = { dog: ['dog'], dino: ['trex', 'triceratops', 'stegosaurus', 'raptor'], sea: ['penguin', 'seal', 'turtle', 'crab', 'octopus'], mammal: ['rabbit', 'bear', 'panda', 'fox', 'raccoon'] };
  function guestLook(Sp, id) {
    const on = ((window.MeoOpt && window.MeoOpt.guests) || []).filter(k => GUESTS[k]);
    if (!on.length || hash(id, 'guest'.length) % 4 || !Sp.setSpecies) return Sp.look(id, 'claude');
    const list = on.flatMap(k => GUESTS[k]), animal = list[hash(id, 17) % list.length];
    Sp.setSpecies('zoo'); try { return Sp.look(id, 'claude', { animal }); } finally { Sp.setSpecies('cat'); }
  }
  function build() {
    // the whole height always shows. The scene is a fixed 450 dots tall and 16:9 (800 dots) wide, scaled to the window height;
    // a window wider than 16:9 gets black bands left and right (SW = stage width on screen, OX = its left edge), a narrower one shows the middle.
    const vw = innerWidth, vh = HT = innerHeight; H = SH; s = vh / H; SW = Math.min(vw, Math.round(H * 16 / 9 * s)); OX = Math.round((vw - SW) / 2); VW = Math.min(Math.round(H * 16 / 9), Math.ceil(SW / s));
    // a pitch needs its width — on a narrow (phone) screen the scene is drawn minW wide and the view pans after the ball (c.pan, c.cam);
    // hd: the finished frame goes through EPX (once or twice) onto a canvas of 2× or 4× the dots — still pixel art, finer
    const sp0 = SPECIAL[scene.city.id + '/' + scene.mark.name] || {};
    W = Math.max(sp0.minW || 0, Math.round(H * 16 / 9));   // every landmark keeps its 16:9 layout — a narrower screen shows the middle of it instead of squeezing the sides together
    HDN = s * (window.devicePixelRatio || 1) > 2.05 && VW * H <= 400000 ? 4 : 2;   // every landmark goes through the finer pass, not only the ball parks
    if (HDN) { cv.width = VW * HDN; cv.height = H * HDN; cv.style.width = VW * s + 'px'; cv.style.height = H * s + 'px';
      if (!lo) lo = document.createElement('canvas'); lo.width = W; lo.height = H; g = lo.getContext('2d', { willReadFrequently: true }); og = cv.getContext('2d'); }
    else { cv.width = W; cv.height = H; cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; g = cv.getContext('2d'); }
    cv.style.transform = ''; g.imageSmoothingEnabled = false;
    { const k = s * (window.devicePixelRatio || 1) / (HDN || 1); cv.style.imageRendering = Math.abs(k - Math.round(k)) < .01 ? '' : 'auto';   // an uneven scale would show dots of different widths
      cv.style.left = OX + 'px'; cv.style.right = 'auto'; cv.style.boxShadow = OX ? '0 0 0 100vmax #000' : '';
      for (const el of [ov, tagEl]) if (el) { el.style.left = OX + 'px'; el.style.right = 'auto'; el.style.width = SW + 'px'; }
      if (ov) ov.style.height = HT + 'px';   // not 100vh: in an iPhone home-screen app that is taller than innerHeight, and cars and cats slid down off the street
      if (tagEl) tagEl.style.overflow = 'hidden';
      const wx = document.getElementById('wxfx'); if (wx) wx.style.clipPath = OX ? 'inset(0 ' + OX + 'px)' : ''; }
    const { city, mark } = scene, now = new Date(), sn = sun(city.lat, city.lon, now), tod = window.MeoTod || todOf(sn);   // MeoTod: preview a time of day (testing)
    P = palette(tod, seasonOf(city, now)); scene.tod = tod; scene.sun = sn;
    const c = { W, H, G: H - STREET, CX: Math.round(W / 2), VW, pan: W > VW, cam: Math.round((W - VW) * (scene.view != null ? scene.view : .5)) }; scene.c = c;
    base = document.createElement('canvas'); base.width = W; base.height = H; const b = base.getContext('2d'); b.imageSmoothingEnabled = false;
    // sky: bands with a dithered seam, like the Meowffice street
    const wx = window.MeoWx && window.MeoWx.on() ? window.MeoWx.of(city.id) : null, [top, bot] = wx ? window.MeoWx.sky(SKY[tod], tod, wx) : SKY[tod], n = 14, bh = Math.ceil(c.G / n) + 1;
    for (let i = 0; i < n; i++) { const col = mix(top, bot, i / (n - 1)), y = i * bh; px(b, 0, y, col, W, bh); if (i < n - 1) { const nx = mix(top, bot, (i + 1) / (n - 1)); for (let x = i % 2; x < W; x += 2) px(b, x, y + bh - 1, nx); } }
    const dull = wx && (wx.gloom || wx.cloud > .8);   // heavy cloud, rain or fog: no stars, moon or sun disc
    if (dull) { }
    else if (tod === 'night') { for (let i = 0; i < W * c.G / 900; i++) px(b, hash(i, 1) % W, hash(i, 2) % Math.round(c.G * .6), rnd(i, 3) < .2 ? '#ffffff' : '#9aa6d0');
      const mx = Math.round(W * .84), my = Math.round(c.G * .14); for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (i * i + j * j <= 64) px(b, mx + i, my + j, (i + 3) ** 2 + j * j <= 52 ? '#f2edd8' : '#c9c4b0'); }
    else { const sx = Math.round(W * (sn.am ? .16 : .84)), sy = Math.round(c.G * clamp(.75 - sn.alt / 90, .08, .7)); for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) if (i * i + j * j <= 100) px(b, sx + i, sy + j, tod === 'day' ? '#fff6d0' : '#ffc890'); }
    const f = FLAVOR[city.id] || { sky: 60 }, seed = sh(city.id + mark.name);
    const sp = SPECIAL[city.id + '/' + mark.name], opt = sp || {};
    // Layout, back to front (6 bands): ⓪ sky · ① far (distant hills, hazy skyline) · ② mid (the landmark)
    // · ③ near (trees or low buildings in front, kept low in the middle) · ④ sidewalk where the cats walk · ⑤ road with cars.
    // A SPECIAL may replace ①/③ with far()/near(), turn them off (sky:false / near:false), or use its own ground.
    // ① far: sky is done; distant hills and skyline (or the landmark's own far layer)
    if (opt.far) opt.far(b, c, P);
    else if (opt.sky !== false) {
      if (f.hills) ridgeLine(b, c, c.G, 100, P.n ? mix(f.hills, '#0a0e22', .6) : mix(f.hills, '#a8bcd0', .35), seed % 7);
      for (const [row, col, hmax] of [[0, P.far, f.sky + 40], [1, P.far2, f.sky]]) {
        for (let x = -10, k = 0; x < W; k++) { const w = 14 + hash(seed + row, k) % 26, h = 20 + hash(seed + row * 7, k) % hmax; px(b, x, c.G - h, col, w, h);
          if (row) for (let j = c.G - h + 4; j < c.G - 4; j += 6) for (let i = x + 3; i < x + w - 3; i += 5) if (rnd(i, j) < (P.n ? .35 : .15)) px(b, i, j, P.farWin, 2, 2); x += w + hash(k, row) % 4; }
      }
    }
    // ② mid: the landmark (it may set scene.anim for moving parts)
    scene.opt = opt; scene.props = null; scene.anim = null; scene.bg = null; scene.fine = sp && sp.fine;
    (sp ? sp.draw : (TYPE[mark.type] || TYPE.building))(b, c, P, seed);
    // ③ near: street trees on both sides (or the landmark's own near layer)
    if (typeof opt.near === 'function') opt.near(b, c, P);
    else if (opt.near !== false) for (let x = 16; x < W; x += 52) { if (Math.abs(x - c.CX) < 200) continue; f.palms ? palm(b, x, c.G, 50, P) : tree(b, x, c.G, 46, P, x); }
    // ④ sidewalk where the cats walk, ⑤ kerb and road — unless the landmark has its own ground (palace courtyard)
    const G = c.G;
    if (!opt.ground) {
    px(b, 0, G, P.walk, W, 12);
    for (let j = 0; j < 12; j += 4) for (let x = (j % 8 ? 4 : 0); x < W; x += 8) { px(b, x, G + j, P.walkD, 1, 4); px(b, x + 1, G + j, P.walkL, 6, 1); }
    px(b, 0, G + 12, P.kerbL, W, 1); px(b, 0, G + 13, P.kerb, W, 2);
    px(b, 0, G + 15, P.road, W, H - G - 15);
    for (let i = 0; i < W * (H - G) / 18; i++) px(b, hash(i, 31) % W, G + 15 + hash(i, 32) % (H - G - 15), rnd(i, 33) < .5 ? P.roadD : P.roadL);
    px(b, 0, G + 47, P.line, W, 1); px(b, 0, G + 49, P.line, W, 1);
    for (let x = (c.CX % 34) - 34; x < W; x += 34) { px(b, x + 17, G + 31, P.zebra, 16, 1); px(b, x + 17, G + 65, P.zebra, 16, 1); }
    for (let q = -5; q <= 5; q++) px(b, c.CX + q * 8 - 2, G + 17, P.zebra, 5, H - G - 19);
    for (let x = c.CX - 150; x > -10; x -= 130) lamp(b, x, G); for (let x = c.CX + 150; x < W + 10; x += 130) lamp(b, x, G);
    }
    // walkers: the cats who work here stay at their landmark doing what fits it (posts), then NPC from the landmark's share
    // cats and cars are laid out for a full-HD (16:9) wide street; a narrower screen shows the middle of it and the rest goes on out of sight
    const RW = scene.RW = Math.max(W, Math.round(H * 16 / 9)), RX = scene.RX = Math.round((RW - W) / 2);
    const Sp = S(); scene.walkers = [];
    scene.fb = null; if (opt.play && Sp && Sp.look && window.MeoBall && window.MeoWear) MeoBall.setup(opt.play, scene, c, Sp, opt);
    if (Sp && Sp.look) {
      const PPL = !scene.fb && opt.people ? opt.people(c) : null;
      const posts = postsFor(opt, mark, c, scene.cats.length, PPL);
      scene.cats.forEach((a, i) => { const id = a.id || a.name, q = posts[i] || posts[0];
        scene.walkers.push({ id, name: a.name, here: 1, lk: Sp.look(id, a.kind || 'claude', a.look || {}), dress: opt.dress, pick: hash(seed, i + 70) % 64, dir: 1, speed: 0, x0: q.x, y: q.y, pose: q.pose, act: q.act, ride: q.ride, team: q.team, back: q.back, s: q.s, ti: i, flag: q.flag }); });
      if (!scene.fb) {
      const BUSY = 1.1;   // 10% more people and cars
      const npc = PPL ? Math.round(PPL.n * BUSY * RW / Math.round(H * 16 / 9)) : Math.round(Math.min(10, Math.max(3, Math.round((mark.npc || 5) / 2))) * BUSY * RW / Math.round(H * 16 / 9));
      let nk = 0;
      for (let i = 0; i < npc; i++) { const id = city.id + '/' + mark.name + '#' + i, j = i + scene.cats.length, L = PPL ? PPL.lane(nk++, hash(seed, j + 90)) : null;
        if (L && !L.still && L.lo <= 30 && L.hi >= W - 30) L.lo = L.hi = null;   // cats go their own way — a lane that spans the screen is a one-way walk, in at one edge and out at the other
        scene.walkers.push({ id, guest: 1, lk: guestLook(Sp, id), dress: opt.dress, pick: hash(seed, j + 70) % 64, dir: hash(seed, j) % 2 ? 1 : -1, speed: L && L.still ? 0 : 7 + hash(seed, j + 9) % 6,
          ...(L ? { x0: L.still ? L.x : hash(seed, j + 20) % 997, y: L.y, lo: L.lo, hi: L.hi } : { x0: hash(seed, j + 20) % (RW + 40), y: G + 5 - (j % 2) * 2 }) }); }
      }
      // see-through jelly cats (jelly.js) — some strolling cats have one hopping along, and one or two are out on their own
      if (window.MeoJelly && !scene.fb) { const wk = scene.walkers.filter((w) => w.guest && w.speed);
        wk.forEach((w, i) => { w.petK = i % 3 === 1; });
        for (let i = 0; i < (wk.length > 5 ? 2 : wk.length ? 1 : 0); i++) { const L = wk[Math.floor(Math.random() * wk.length)]; scene.walkers.push({ jelly: MeoJelly.make(), x0: 0, speed: 0, y: L.y + .5, lo: L.lo, hi: L.hi, dir: i % 2 ? 1 : -1 }); } }
      scene.walkers.sort((a, z) => (a.ride ? -1 : 0) - (z.ride ? -1 : 0) || a.y - z.y);
    }
    scene.evKind = opt.event; scene.evFeet = opt.evFeet ? opt.evFeet(c) : c.G + 4;
    scene.troop = opt.event && Sp && Sp.look ? EVENTS[opt.event].troop.map((r, i) => ({ ...r, lk: Sp.look(city.id + '/guard#' + i, 'claude') })) : null;
    const right = f.left ? -1 : 1, bus = f.bus || ['#2f6fd0'], taxi = f.taxi || '#f2c230', cols = ['#d8483a', '#e8e6e0', '#2a2c30', '#8a96a6', '#3a6ab0'];
    // The Meowffice fleet (vehicles.js): an animal at the wheel of every car, bus and scooter. Each lane keeps one speed
    // and evenly spaced vehicles so they never drive through each other.
    const MV = window.MeoVeh;
    if (MV && !opt.ground) {
      const V = MV.VEH, dk = c2 => mix(c2, '#000000', .18), car = (i) => cols[hash(seed, i) % cols.length];
      // City details: London's red double-deckers and black cabs, Bangkok / Mumbai tuk-tuks everywhere.
      const B = i => f.deck ? V.decker(bus[i % bus.length]) : V.bus(bus[i % bus.length], '#f4f4f4', i ? 36 : 48);
      const T = () => f.cab ? V.cab(f.cab) : f.jtaxi ? V.jtaxi(f.jtaxi) : V.taxi(taxi, dk(taxi), '#ffffff');
      const kc = i => f.kei ? V.kei(f.kei[hash(seed, i + 90) % f.kei.length]) : V.car(car(i), dk(car(i)));
      const tk = i => { const t2 = f.tuk[hash(seed, i + 70) % f.tuk.length]; return V.tuk(t2[0], t2[1]); };
      const lanes = f.tuk ? [[tk(0), B(0), tk(1), V.scooter('#e8e8ec', '#2a2a33', '#e8462c'), tk(2)], [tk(3), T(), tk(4), V.car(car(2), dk(car(2))), tk(5)]]
        : f.kei ? [[kc(0), B(0), kc(1), V.scooter('#e8e8ec', '#2a2a33', '#e8462c')], [T(), kc(2), T(), kc(3)]]
        : [[B(0), V.car(car(1), dk(car(1))), f.cab ? T() : V.scooter('#e8e8ec', '#2a2a33', '#e8462c')],
           [T(), B(1), V.car(car(2), dk(car(2)))]];
      const MOTO = [['#e8e8ec', '#2a2a33'], ['#d8352a', '#2a2a33'], ['#2a6ab0', '#3a2a20'], ['#f2c230', '#2a2a33'], ['#2a2a33', '#5a3a28'], ['#3aa06a', '#2a2a33'], ['#f4a8b8', '#5a3a28']], MOTOBOX = ['#e8462c', '#2aa04a', '#f08a3a'];
      const dress = (v, id) => { v.cid = id; if (v.seats) v.furs = Array.from({ length: v.seats }, (_, i) => furOf(riderCat(id + ':' + i))); return v; };   // sleeves end in the rider's own paws
      const bake = (v, flip) => { const cv2 = document.createElement('canvas'); cv2.width = v.w; cv2.height = v.h; const q = cv2.getContext('2d'), Z = v.hd && (v.res || 8) || 4;
        if (flip) { q.translate(v.w, 0); q.scale(-1, 1); }
        // bigger cars with the new cats riding. The riders' seats are noted while the car is drawn, the car goes through EPX once (2× dots)
        const rec = window.CatBreed && window.CatWear; let riders = [], hd;
        if (v.hd) {   // 12/26: vehicles that have a shape drawing (straight outlines) are drawn straight at 4×
          hd = document.createElement('canvas'); hd.width = v.w * Z; hd.height = v.h * Z; const q4 = hd.getContext('2d'); if (flip) { q4.translate(v.w * Z, 0); q4.scale(-1, 1); } q4.scale(Z, Z);
          MV.rec = rec ? [] : null; try { v.hd(q4, !!P.n); } finally { riders = (MV.rec || []).map(r => ({ ...r, x: r.x / Z, y: r.y / Z })); MV.rec = null; }
        } else {
          MV.rec = rec ? [] : null; try { v.draw(q, !!P.n); } finally { riders = MV.rec || []; MV.rec = null; }
          // cars in high resolution too → EPX twice (4× dots)
          const a = epx(epx(new Uint32Array(q.getImageData(0, 0, v.w, v.h).data.buffer), v.w, v.h), v.w * 2, v.h * 2); hd = document.createElement('canvas'); hd.width = v.w * 4; hd.height = v.h * 4;
          hd.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(a.buffer), v.w * 4, v.h * 4), 0, 0); }
        // a rider's head may be covered by the roof (no ears over the outline) → note where its window starts (r.top, dots)
        if (riders.length) { const d = hd.getContext('2d').getImageData(0, 0, hd.width, hd.height).data, at = (x, y) => (y * hd.width + x) * 4;
          for (const r of riders) { let top = 99; for (const dx of [2.5, 4.5, 6.5]) { const X = Math.max(0, Math.min(hd.width - 1, Math.round((r.x + dx) * Z))); let Y = Math.min(hd.height - 1, Math.round((r.y + 3) * Z)); const o = at(X, Y);
              const tr = d[o + 3] < 200;   // an open seat (tuk-tuk): the head stays under the canopy above it
              while (Y > 0) { const p = at(X, Y - 1); if ((d[p + 3] < 200) !== tr || (!tr && Math.abs(d[p] - d[o]) + Math.abs(d[p + 1] - d[o + 1]) + Math.abs(d[p + 2] - d[o + 2]) > 30)) break; Y--; }
              top = Math.min(top, Y / Z); }
            r.top = top; } }
        if (v.hd && riders.length && !riders[0].head) { seatRiders(v, hd, Z, flip, !!P.n, riders, v.cid || seed + v.w); riders = []; }
        return { img: hd, w: v.w, h: v.h, riders }; };
      const K = scene.carK = s < 2 ? 1.5 : Math.max(s + 1, Math.round(s * 1.4)) / s;
      scene.cars = []; scene.span = Math.max(Math.round(RW + 150 * K), Math.round((RW + 160) * K / 1.1));   // 10% shorter loop = cars pass 10% more often
      // no car rides the centre line — all four lanes are used (two each way, wheels inside the lane marks at G+31 / G+47·49 / G+65),
      // fewer cars in all (the top lane may cover part of the sidewalk). The tallest of a direction keeps to the lane away from the sidewalk.
      const LY = [G + 29, G + 45, G + 64, H - 2], LS = [22, 27, 31, 25];
      lanes.forEach((row, half) => { const dir = (half ? 1 : -1) * right, keep = row.slice(0, Math.min(3, row.length - 1)).sort((p, q2) => p.h - q2.h), per = [[], []];
        keep.forEach((v, i) => per[i === keep.length - 1 ? 1 : i % 2].push(v));
        per.forEach((list, j) => { const lane = half * 2 + j, off = hash(seed, lane + 50) % 300;
          list.forEach((v, i) => dress(v, seed + ':' + lane + ':' + i) && scene.cars.push({ dir, y: LY[lane], speed: LS[lane] * K, x0: off + i * scene.span / list.length, id: seed + ':' + lane + ':' + i, ...bake(v, dir < 0) })); });
        // scooters ride in the gaps between the cars (a lane keeps one speed, so they never touch); f.moto = how many each way (Southeast Asia: a swarm)
        for (let j = 0, nm = f.moto || 1; j < nm; j++) { const jl = j % 2, lane = half * 2 + jl, n = Math.max(1, per[jl].length), off = hash(seed, lane + 50) % 300, gi = (j >> 1) % n, slot = Math.floor((j >> 1) / n);
          const hh = hash(seed, 300 + half * 40 + j), c = MOTO[hh % MOTO.length], bx = (hh >> 3) % 4 ? null : MOTOBOX[(hh >> 6) % MOTOBOX.length], two = !bx && f.moto && (hh >> 5) % 3 === 0 ? 1 + ((hh >> 9) & 1) : 0;
          scene.cars.push({ dir, y: LY[lane], speed: LS[lane] * K, x0: off + (gi + .5) * scene.span / n + (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 44 * K, id: seed + ':m' + lane + ':' + j, ...bake(dress(V.scooter(c[0], c[1], bx, two, hh >>> 4), seed + ':m' + lane + ':' + j), dir < 0) }); } });
      scene.cars.sort((p, q2) => p.y - q2.y);
    } else scene.cars = opt.ground ? [] : [0, 1, 2, 3].map(i => { const kind = i === 1 ? 'bus' : i === 2 ? 'taxi' : 'car', lane = i % 2;
      return { dir: (lane ? 1 : -1) * right, y: G + (lane ? 44 : 78), x0: hash(seed, i + 40) % W, speed: (kind === 'bus' ? 18 : 26) + hash(seed, i + 41) % 16,
        v: { kind, w: kind === 'bus' ? 62 : 30, col: P.k(kind === 'bus' ? bus[hash(seed, i) % bus.length] : kind === 'taxi' ? taxi : cols[hash(seed, i) % cols.length]) } }; });
  }
  function lamp(b, x, G) { px(b, x, G - 40, P.iron, 2, 40); px(b, x + 1, G - 40, P.ironL, 1, 40); px(b, x - 1, G - 2, P.iron, 4, 2); px(b, x, G - 42, P.iron, 9, 2); px(b, x + 5, G - 40, P.iron, 5, 2); px(b, x + 5, G - 38, P.lamp, 5, 1);
    if (P.n) { b.fillStyle = '#ffe9a01c'; for (let j = 0; j < 36; j++) b.fillRect(x + 7 - j * .35, G - 37 + j, j * .7 + 2, 1); } }
  // ── Events. 수문장 교대식 at 경복궁: every day but Tuesday at 10:00 and 14:00 (20 min), or when the button asks.
  // The troop marches across the courtyard behind the walkers: 오방색 flags, the chief in blue, guards in red with spears;
  // the 엄고수 beats the big drum (삼태극 on its head) by the left edge.
  const OBANG = ['#f2c230', '#2f5aa8', '#f4f4f4', '#c8372d', '#2a2a30'];
  const EVENTS = {
    guard: { button: '수문장 교대식 보기',
      troop: [{ role: 'flag', col: OBANG[0] }, { role: 'flag', col: OBANG[1] }, { role: 'chief' }, ...Array.from({ length: 6 }, () => ({ role: 'spear' })),
        { role: 'flag', col: OBANG[2] }, { role: 'flag', col: OBANG[3] }, { role: 'flag', col: OBANG[4] }, { role: 'drum' }],
      on() { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
        const v = k => (p.find(x => x.type === k) || {}).value, m = +v('hour') * 60 + +v('minute');
        return v('weekday') !== 'Tue' && ((m >= 600 && m < 620) || (m >= 840 && m < 860)); } },
  };
  // Buckingham Palace (London time): 11:00 on Mon/Wed/Fri/Sun, every day in June and July, about 45 min. Drawn by the scene's anim.
  EVENTS.kguard = { button: '근위병 교대식 보기', troop: [],
    on() { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/London', weekday: 'short', month: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      const v = k => (p.find(x => x.type === k) || {}).value, m = +v('hour') * 60 + +v('minute'), mo = +v('month');
      return (mo === 6 || mo === 7 || ['Mon', 'Wed', 'Fri', 'Sun'].includes(v('weekday'))) && m >= 660 && m < 705; } };
  EVENTS.chwita = { button: '취타대 행진 보기', troop: EVENTS.guard.troop, on: EVENTS.guard.on };
  let evCheck = 0, evOn = false;
  function drawEvent(g, t, Sp, wg) {
    if (!scene.troop.length) return;   // events with no troop draw themselves in the scene's anim
    const c = scene.c, G = c.G, feet = scene.evFeet, SPD = 13, marchers = scene.troop.filter(r => r.role !== 'drum'), NC = ov && window.CatBreed && window.CatWear, GAP = NC ? 30 : 24, span = c.W + marchers.length * GAP + 80;
    if (t - evCheck > 10) { evCheck = t; evOn = EVENTS[scene.evKind].on(); }
    let d;
    if (scene.evT0) { d = (performance.now() / 1000 - scene.evT0) * SPD; if (d > span) { scene.evT0 = 0; d = null; } }
    if (d == null) { if (!evOn) return; d = (t * SPD) % span; }
    const cy = 7 + walkC.height - Sp.ROAM_H, fr = Math.floor(t * 4);
    // the guards are the new cats too — side view, marching in step, in 수문군 dress; flags and spears drawn as shapes over them
    const GW = { spear: 'robe:r:k:belt-k', flag: 'robe:y:r:belt-r', chief: 'robe:b:r:belt-r', drum: 'robe:r:y:belt-y' };
    const hs = (scene.cars && scene.cars.length && scene.carK ? 19.66 * scene.carK : 38), cam = Math.round(c.cam || 0), u = hs / 38 * s;
    const ncat = (r, x, pose) => { const B = window.CatBreed;
      if (!r.nc) r.nc = { kind: B.list[shash('guard' + r.lk.id + r.role + (r.col || '') + scene.troop.indexOf(r)) % B.list.length].id, wear: { hat: 'wide:k:r:cowboy', top: GW[r.role] || GW.spear, bot: 'wide:w', shoes: 'boot:k', acc: [], hand: '', hand2: '' } };
      const side = pose === 'walk', img = B.draw(r.nc.kind, side ? 'side' : 'front', 200, r.nc.wear, B.pose(side ? 'walkSide' : 'wave', side ? d / (STRIDE * hs) : t * .9, 8));
      const hh = hs * s, ww = hh * img.width / img.height, px0 = (x + 7 - cam) * s, fy = feet * s;
      if (px0 < -80 * s || px0 > SW + 80 * s) return true;
      const pole = (dx, top, col) => { og2.fillStyle = col; og2.fillRect(px0 + dx * u - .6 * u, fy - top * u, 1.2 * u, (top - 2) * u); };
      if (r.role === 'flag') { const dx = 9, top = 56; pole(dx, top, '#5a3424'); og2.fillStyle = '#f2c230'; og2.fillRect(px0 + dx * u - 1.6 * u, fy - (top + 2) * u, 3.2 * u, 2.4 * u);
        const fx = px0 + dx * u - .6 * u, fy0 = fy - (top - 1) * u, fw = 19 * u, fh = 16 * u, wv = Math.sin(t * 5 + x * .2) * u;
        og2.beginPath(); og2.moveTo(fx, fy0); og2.lineTo(fx - fw, fy0 + wv); og2.lineTo(fx - fw, fy0 + fh + wv); og2.lineTo(fx, fy0 + fh); og2.closePath(); og2.fillStyle = r.col; og2.fill(); og2.lineWidth = Math.max(1, .5 * u); og2.strokeStyle = 'rgba(40,20,16,.55)'; og2.stroke();
        og2.fillStyle = '#c8372d'; for (let j = 0; j < 4; j++) { const y0 = fy0 + wv + j * fh / 4; og2.beginPath(); og2.moveTo(fx - fw, y0); og2.lineTo(fx - fw - 3.4 * u, y0 + fh / 8 - u); og2.lineTo(fx - fw, y0 + fh / 4); og2.fill(); }   // 화염각 edge
        og2.fillRect(fx - fw, fy0 + fh + wv * .5 - .2 * u, fw, 1.3 * u); og2.beginPath(); og2.arc(fx - fw / 2, fy0 + fh / 2 + wv / 2, 3 * u, 0, 7); og2.fillStyle = r.col === '#f4f4f4' ? '#c8372d' : '#f4f4f4'; og2.fill(); }
      og2.imageSmoothingEnabled = true; og2.drawImage(img, px0 - ww / 2, fy - hh * .963, ww, hh);
      if (r.role === 'spear') { const dx = 9, top = 54; pole(dx, top - 6, '#5a3424'); const sx = px0 + dx * u;
        og2.beginPath(); og2.moveTo(sx, fy - (top + 3) * u); og2.lineTo(sx + 1.5 * u, fy - (top - 4) * u); og2.lineTo(sx, fy - (top - 6) * u); og2.lineTo(sx - 1.5 * u, fy - (top - 4) * u); og2.closePath(); og2.fillStyle = '#d8dce4'; og2.fill(); og2.lineWidth = Math.max(1, .4 * u); og2.strokeStyle = '#6a707c'; og2.stroke();
        og2.fillStyle = '#d83a2a'; og2.beginPath(); og2.moveTo(sx - 1.2 * u, fy - (top - 6) * u); og2.lineTo(sx + 1.2 * u, fy - (top - 6) * u); og2.lineTo(sx + 2 * u, fy - (top - 11) * u); og2.lineTo(sx - 2 * u, fy - (top - 11) * u); og2.fill(); }
      return true; };
    const cat = (r, x, pose, f) => { if (NC) { try { return ncat(r, x, pose); } catch { return false; } } try { Sp.drawRoamer(wg, r.lk, pose, f, f); } catch { return false; } MeoWear.guard(wg, r.lk, cy, r.role === 'chief'); g.drawImage(walkC, x - 7, feet - walkC.height); return true; };
    // the big drum on its stand, and the drummer
    const dx = Math.round(c.W * .09), dy = feet - 24, beat = Math.floor(t * 2.5) % 2;
    px(g, dx - 15, feet - 40, P.k('#8a2a1e'), 3, 40); px(g, dx + 13, feet - 40, P.k('#8a2a1e'), 3, 40); px(g, dx - 17, feet - 42, P.k('#a8362a'), 34, 3);
    for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) { const r2 = i * i + j * j; if (r2 > 150) continue;
      let col = r2 > 100 ? '#a8263a' : '#efe2c4';
      if (r2 <= 72) { const a = (Math.atan2(j, i) + Math.sqrt(r2) * .32) / (Math.PI * 2), k = ((Math.floor(a * 3) % 3) + 3) % 3; col = ['#c8372d', '#2f5aa8', '#f2c230'][k]; }
      if (r2 > 100 && (i + j) % 5 === 0) col = '#f2c230'; px(g, dx + i, dy + j, P.k(col)); }
    const drum = scene.troop.find(r => r.role === 'drum');
    if (drum && cat(drum, dx + 24, 'look', fr) && !NC) { const sx = dx + 22, sy = feet - 26; for (let i = 0; i < 8; i++) px(g, sx - i, sy + (beat ? i * .3 - 6 + i * .4 : i * .6), P.k('#5a3424'), 1, 1); }
    // the marchers, lead on the right, all in step
    marchers.forEach((r, k) => { const x = Math.round(d - 30 - k * GAP); if (x < -30 || x > c.W + 30) return;
      if (!cat(r, x, 'walk', fr) || NC) return;
      const hx = x + 16, top = feet - 44;
      if (r.role === 'flag') { px(g, hx, top, P.k('#5a3424'), 1, 40); px(g, hx - 1, top - 2, P.k('#f2c230'), 3, 2);
        px(g, hx - 15, top + 1, P.k(r.col), 15, 13); for (let j = 0; j < 13; j += 2) px(g, hx - 16 - (j % 4 ? 1 : 0), top + 1 + j, P.k('#c8372d'), 2, 1);   // 화염각 edge
        px(g, hx - 15, top + 14, P.k('#c8372d'), 15, 1); px(g, hx - 9, top + 6, P.k(r.col === '#f4f4f4' ? '#c8372d' : '#f4f4f4'), 3, 3); }
      else if (r.role === 'spear') { px(g, hx, top + 4, P.k('#5a3424'), 1, 36); px(g, hx, top, P.k('#d8dce4'), 1, 4); px(g, hx - 1, top + 2, P.k('#d8dce4'), 3, 1); px(g, hx - 1, top + 5, P.k('#d83a2a'), 3, 2); }
    });
  }
  // the cats at a landmark are the new Meoworld cats (catbreed.js kinds + catwear.js costumes, joint poses).
  // They are drawn on their own canvas over the scene at the screen's own resolution; the old dot sprite stays for
  // other animals, riders (cable car, London Eye), team kits, the ball games and the parades.
  let ov = null, og2 = null;
  const shash = (t) => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
  const FURKIND = { calico: ['kor_calico'], tuxedo: ['kor_tuxedo', 'kor_cow'], black: ['bombay'], white: ['khao_manee', 'angora', 'persian_white'], cheese: ['kor_cheese', 'kor_cheese_white'], mackerel: ['kor_mackerel', 'ash_silver'] };
  function newCat(w) {
    if (w.nc !== undefined) return w.nc;
    const B = window.CatBreed, Wr = window.CatWear; w.nc = null;
    if (!B || !Wr || (w.lk && w.lk.animal && w.lk.animal !== 'cat')) return null;
    const h = shash(w.id + (w.pass ? '~' + w.pass % 9973 : '')), pool = w.here ? FURKIND[w.lk && w.lk.furKey] : null, kind = pool ? pool[h % pool.length] : B.list[h % B.list.length].id;
    const of = (f) => Wr.sets.filter(f), xmas = new Date().getMonth() === 11;
    const sets = w.dress === 'hanbok' ? of((x) => x.id.startsWith('hanbok')) : xmas && (h >>> 5) % 2 ? of((x) => x.group === 'xmas') : of((x) => x.group === 'daily');
    if (w.team && typeof w.team === 'object' && window.MeoBall && MeoBall.fanWear) return (w.nc = { kind, wear: MeoBall.fanWear(w.team, h >>> 9), ph: (h % 97) / 97 });   // supporters in the home shirt
    return (w.nc = { kind, wear: sets.length ? sets[(h >>> 9) % sets.length] : null, ph: (h % 97) / 97 });
  }
  const RIDE = { kL: .55, kR: .55, lL: -.9, lR: -.9, aL: -.9, aR: -.7, key: 'ride' };   // sitting on a scooter: knees up, paws to the handlebar
  function riderCat(key) { const B = window.CatBreed, Wr = window.CatWear, h = shash(key), xmas = new Date().getMonth() === 11;
    const sets = Wr.sets.filter(xmas && (h >>> 5) % 2 ? (x) => x.group === 'xmas' : (x) => x.group === 'daily');
    return { kind: B.list[h % B.list.length].id, wear: sets.length ? bareHands(sets[(h >>> 9) % sets.length]) : null }; }
  const BARE = {};   // riders hold nothing (an umbrella or a cup hid their faces)
  const bareHands = (w) => BARE[w.id] || (BARE[w.id] = { ...w, id: w.id + '-ride', hand: '', hand2: '' });
  // nobody hangs out of the car. The car and its riders are one picture: the cats are painted into the panes only (the panes come from a
  // second drawing of the car with the glass in a key colour), so doors, pillars and the steering wheel stay in front of them.
  function seatRiders(v, hd, Z, flip, night, riders, id) { const MV = window.MeoVeh, mk = () => { const c = document.createElement('canvas'); c.width = hd.width; c.height = hd.height; return c; };
    const m = mk(), mq = m.getContext('2d', { willReadFrequently: true }); if (flip) { mq.translate(hd.width, 0); mq.scale(-1, 1); } mq.scale(Z, Z); MV.glass = 1; MV.rec = []; try { v.hd(mq, night); } finally { MV.glass = 0; MV.rec = null; }
    const im = mq.getImageData(0, 0, m.width, m.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] ? (d[i] + d[i + 2] - 2 * d[i + 1]) / 510 : 0; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.max(0, Math.min(1, (k - .55) / .4)) * 255; }
    mq.setTransform(1, 0, 0, 1, 0, 0); mq.putImageData(im, 0, 0);
    const l = mk(), q = l.getContext('2d'), FK = 1.22, LX = 1.05; q.imageSmoothingQuality = 'high'; q.scale(Z, Z);
    riders.forEach((r, i) => { const n = riderCat(id + ':' + i), img = window.CatBreed.draw(n.kind, flip ? 'sideL' : 'side', 240, n.wear), k = img.width / 11.6, sh = Math.min(img.height, (10.9 + Math.max(1, r.sh)) * k), dh = sh / k * FK, w = 11.6 * FK / LX, cx = r.x + 4.5;
      q.save(); if (flip) { q.translate(cx, 0); q.scale(-1, 1); q.translate(-cx, 0); } q.drawImage(img, 0, 0, img.width, sh, cx - w / 2, r.y + 10 + r.sh - (10.9 + r.sh * .3) * FK, w, dh); q.restore(); });
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0); hd.getContext('2d').save(); const h = hd.getContext('2d'); h.setTransform(1, 0, 0, 1, 0, 0); h.drawImage(l, 0, 0); h.restore(); }
  // on a narrow (phone) screen swipe left and right to see the sides. The scene follows the finger, glides on a little and stops at its
  // edges; at a match the view goes back to following the ball 4 s after the last touch.
  const SWP = { id: null, x: 0, x0: 0, cam: 0, v: 0, t: 0, until: 0, end: 0, moved: false };
  const swiped = () => SWP.moved && performance.now() - SWP.end < 350;
  const camTo = (x) => { const c = scene.c, m = c.W - c.VW, y = Math.max(0, Math.min(m, x)); c.cam = y; scene.view = m > 0 ? y / m : .5; return y === x; };
  const swiping = () => SWP.id !== null && SWP.moved || Math.abs(SWP.v) > 8;
  function swipeOn(el) {
    el.addEventListener('pointerdown', (e) => { if (!scene || !scene.c || !scene.c.pan || SWP.id !== null || e.button) return; Object.assign(SWP, { id: e.pointerId, x: e.clientX, x0: e.clientX, cam: scene.c.cam, v: 0, t: performance.now(), moved: false }); });
    if (el !== cv) return;
    const up = (e) => { if (e.pointerId !== SWP.id) return; SWP.id = null; SWP.end = performance.now(); if (SWP.end - SWP.t > 80 || !SWP.moved) SWP.v = 0; if (SWP.moved) SWP.until = SWP.end + 4000; };
    addEventListener('pointermove', (e) => { if (e.pointerId !== SWP.id || !scene || !scene.c) return; const dx = e.clientX - SWP.x0; if (!SWP.moved && Math.abs(dx) < 7) return; SWP.moved = true;
      const now = performance.now(), dt = Math.max(1, now - SWP.t); SWP.v += ((SWP.x - e.clientX) / s / dt * 1000 - SWP.v) * .5; SWP.x = e.clientX; SWP.t = now; camTo(SWP.cam - dx / s); });
    addEventListener('pointerup', up); addEventListener('pointercancel', up); }
  const HEAD = { only: 'head', key: 'head' };   // riders on open vehicles get the head only, the body belongs to the vehicle
  function furOf(n) { const S = window.CatBreed.list.find((x) => x.id === n.kind), f = S.white === 3 ? S.w || '#ffffff' : S.f; return { f, p: S.white ? S.w || '#ffffff' : S.pat === 'point' ? S.q : S.paw || f, t: S.pat === 'calico' ? S.p || S.f : S.pat === 'point' ? S.q || S.f : S.f }; }
  const STRIDE = .303;   // walkSide: leg .64 swings ±.5 rad → 1.23 of the figure's 4.05 units per cycle
  function drawNew(w, n, x, t, pose, cam, dir) {
    const B = window.CatBreed, k = w.s || 1, name = pose === 'walk' ? 'walk' : pose === 'jacks' ? 'cheer' : 'idle';
    const sd = name === 'walk' && !w.back && dir;   // walking left or right: side view, mirrored for left
    const hh = (scene.cars && scene.cars.length && scene.carK ? 19.66 * scene.carK : 38) * k * s;   // walkers the same size as the cats in the cars
    // no more skating — the legs follow the ground covered (one cycle = two steps = STRIDE of the cat's height), not the clock
    const ph = sd && w.speed ? dir * x / (STRIDE * hh / s) : t * (name === 'walk' ? 1.3 : name === 'cheer' ? 1.1 : .45);
    const img = B.draw(n.kind, sd ? (dir < 0 ? 'sideL' : 'side') : w.back ? 'back' : 'front', 200, n.wear, B.pose(sd ? 'walkSide' : name, ((ph + n.ph) % 1 + 1) % 1, sd ? 12 : 8));
    const ww = hh * img.width / img.height;
    if (sd && dir < 0) { og2.save(); og2.translate((x + 7 * k - cam) * s, 0); og2.scale(-1, 1); og2.drawImage(img, -ww / 2, w.y * s - hh * .963, ww, hh); og2.restore(); return; }
    og2.drawImage(img, (x + 7 * k - cam) * s - ww / 2, w.y * s - hh * .963, ww, hh);
  }
  // jelly cats: a pet keeps a little behind its cat; a lone one strolls, stops to wobble, and leaves at the side
  const jellyR = (k = 1) => (scene.cars && scene.cars.length && scene.carK ? 19.66 * scene.carK : 38) * k * .22;
  function jellyAt(j, tx, y, r, v, t, cam, dpr) { MeoJelly.step(j, t, tx, y, r, v); if (j.x < cam - 60 || j.x > cam + SW / s + 60) return; og2.save(); og2.scale(s, s); og2.translate(-cam, 0); try { MeoJelly.paint(og2, j, t, r, s * dpr); } finally { og2.restore(); } }
  function petJelly(w, x, dir, t, cam, dpr) { if (!window.MeoJelly) return;
    if (w.pet === undefined) w.pet = !w.met || Math.random() < .7 ? MeoJelly.make() : null; w.met = 1;   // the next cat on this path may come without one
    if (w.pet) { const r = jellyR(w.s); jellyAt(w.pet, x - dir * r * 3.1, w.y + .4, r, w.speed, t, cam, dpr); } }
  function soloJelly(w, t, cam, dpr) { const j = w.jelly, r = jellyR(w.s), RX = scene.RX || 0, a = w.lo != null ? w.lo : -RX - r * 3, b = w.hi != null ? w.hi : W + RX + r * 3;
    if (w.gx == null) { w.gx = a + (b - a) * (.2 + .6 * Math.random()); w.lt = t; w.until = t + 3; w.go = 0; }
    const dt = Math.min(.1, t - w.lt); w.lt = t; if (t > w.until) { w.go = !w.go; w.until = t + (w.go ? 5 + 7 * Math.random() : 3 + 5 * Math.random()); }
    if (w.go) w.gx += w.dir * 9 * dt;
    if (w.gx < a || w.gx > b) { if (w.lo != null) { w.dir = w.gx < a ? 1 : -1; w.gx = w.gx < a ? a : b; } else if (j.x == null || j.x < a + r * 2 || j.x > b - r * 2) { w.dir = Math.random() < .5 ? 1 : -1; w.gx = w.dir > 0 ? a : b; w.jelly = MeoJelly.make(); w.go = 1; w.until = t + 9; return; } }
    jellyAt(j, w.gx, w.y, r, 9, t, cam, dpr); }
  // a name tag over one of our cats, with what it is doing under the name
  // (HTML over the canvas in the pixel font at 12px, so it stays sharp and readable; cx, y are scene pixels, y the tag's bottom)
  let tags = [], tagEl = null;
  function tag(g, cx, y, name, act, id, box) { tags.push({ cx, y: y + 8, name, act, id, box }); }
  function syncTags() {
    if (!tagEl) return; const kids = tagEl.children; tagEl.style.fontSize = 12 * Math.max(1, Math.round(s * .75)) + 'px';
    tags.forEach((q, i) => { let d = kids[i]; if (!d) { d = document.createElement('div'); d.className = 'stag'; tagEl.appendChild(d); }
      const html = `<b>${TT(q.name)}</b>${q.act ? ` <i>${TT(q.act)}</i>` : ''}`; if (d._h !== html) { d.innerHTML = html; d._h = html; }
      d.style.left = Math.round((q.cx - (scene ? Math.round(scene.c.cam) : 0)) * s) + 'px'; d.style.top = Math.round(q.y * s) + 'px'; d.dataset.n = q.name; d.dataset.id = q.id || ''; d.hidden = false; });
    for (let i = tags.length; i < kids.length; i++) kids[i].hidden = true;
  }
  // 12/26: twenty pictures a second instead of ten (walking looked like skating); a slow device rests three times its drawing time,
  // and while the user is typing it stays at ten so the keys come first
  // 12/26 22h user: cars flickered to and fro → what moves over the picture (cars, walkers, props: cheap) and the picture itself (scene.anim + enlarging
  // it: heavy) have their own beat: the first at the screen's own pace (30 a second where it costs over 5.5 ms), the second as before (about 20, fewer where it costs more)
  let costL = 4, costH = 12, tH = 0;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const ae = document.activeElement, typing = ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT' || ae.isContentEditable);
    if (!scene || ts - t0 < (typing ? 90 : costL < 5.5 ? 14 : Math.min(100, Math.max(30, costL * 3)))) return; t0 = ts;
    if (SWP.id === null && Math.abs(SWP.v) > 8) { const dt = Math.min(.05, (ts - (SWP.g || ts)) / 1000); if (!scene.c.pan || !camTo(scene.c.cam + SWP.v * dt)) SWP.v = 0; else SWP.v *= Math.exp(-dt * 4); } SWP.g = ts;
    const heavy = swiping() || SWP.id !== null || !!scene.fb || !scene.bg || ts - tH >= (typing ? 180 : Math.min(150, Math.max(46, costH * 5))); if (heavy) tH = ts;
    const c0 = performance.now(); try { paint(ts, heavy); } finally { const d = performance.now() - c0; if (heavy) costH += (d - costH) * .1; else costL += (d - costL) * .1; }
  }
  // depth. A landmark may give props(c, P): things and cats that share the ground with the walkers. Each is painted over the picture
  // in the order of its feet y, together with the walkers: { y (number or t => number), draw(q, t) } in scene units, or, for a still thing,
  // { y, x, top, w, h, draw(q) } (box in scene units; drawn once and kept). front: 1 = nearer than the road, painted after the cars.
  function drawProp(p, t, cam0, dpr) {
    if (p.w && !p.live) { const k = s * dpr, x = (p.x - cam0) * s; if (x > SW || x + p.w * s < 0) return;
      if (!p._c || p._k !== k) { const cv2 = document.createElement('canvas'); cv2.width = Math.max(1, Math.ceil(p.w * k)); cv2.height = Math.max(1, Math.ceil(p.h * k)); const q = cv2.getContext('2d'); q.scale(k, k); q.translate(-p.x, -p.top); q.lineCap = q.lineJoin = 'round'; q.imageSmoothingQuality = 'high'; p.draw(q); p._c = cv2; p._k = k; }
      og2.drawImage(p._c, x, p.top * s, p._c.width / dpr, p._c.height / dpr); return; }
    og2.save(); og2.scale(s, s); og2.translate(-cam0, 0); og2.lineCap = og2.lineJoin = 'round'; try { p.draw(og2, t); } finally { og2.restore(); } }
  function paint(ts, heavy = true) {
    const t = ts / 1000; tags = []; g.clearRect(0, 0, W, H); if (heavy && scene.anim) scene.anim(g, t);
    const Sp = S(); if (!Sp || !Sp.drawRoamer) return;
    if (!walkC) { walkC = document.createElement('canvas'); walkC.width = Sp.ROAM_W; walkC.height = Sp.ROAM_H + (Sp.ROAM_UP || 0); }
    const wg = walkC.getContext('2d'), span = (scene.RW || W) + 64, RX = scene.RX || 0, cam0 = Math.round(scene.c.cam || 0), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (ov) { if (ov.width !== Math.round(SW * dpr) || ov.height !== Math.round(HT * dpr)) { ov.width = Math.round(SW * dpr); ov.height = Math.round(HT * dpr); }
      og2.setTransform(dpr, 0, 0, dpr, 0, 0); og2.clearRect(0, 0, SW, HT); og2.imageSmoothingQuality = 'high'; }
    let evDone = !scene.troop;
    if (scene.fb) MeoBall.frame(scene.fb, g, t, Sp, wg, walkC, base, scene.c, ov ? { g: og2, s, cam: cam0, dpr, vw: SW } : null);
    if (!scene.props) { let l = []; try { l = scene.opt && scene.opt.props && ov ? scene.opt.props(scene.c, P, scene) || [] : []; } catch (e) { console.error('props', e); } scene.props = l; }
    const fy = (p) => typeof p.y === 'function' ? p.y(t) : p.y, PR = scene.props.filter((p) => !p.front).map((p) => [fy(p), p]).sort((a, b) => a[0] - b[0]); let pi = 0;
    const upTo = (y) => { while (pi < PR.length && PR[pi][0] <= y) { const p = PR[pi++][1]; try { drawProp(p, t, cam0, dpr); } catch (e) { if (!p._e) console.error('prop', e); p._e = 1; } } };
    for (const w of scene.walkers) {
      if (!w.ride) upTo(w.y);
      if (w.jelly) { if (ov) soloJelly(w, t, cam0, dpr); continue; }
      if (!evDone && w.y > scene.evFeet) { drawEvent(g, t, Sp, wg); evDone = true; }
      let x, dir = w.dir; const fr = Math.floor(t * 4 + w.x0);
      if (w.lo != null && w.speed) { const L = Math.max(1, w.hi - w.lo), d2 = (w.x0 + t * w.speed) % (2 * L); x = w.lo + (d2 < L ? d2 : 2 * L - d2); dir = d2 < L ? 1 : -1; }
      else { const go = w.x0 + t * w.speed, d = go % span; if (w.guest && w.speed) { const n = Math.floor(go / span); if (n !== w.pass) { w.pass = n; w.nc = undefined; w.pet = undefined; } }   // whoever comes in next is somebody else
        x = w.speed ? (w.dir > 0 ? d - 36 : span - 36 - d) - RX : w.x0; }
      const pose = w.pose || (w.speed ? 'walk' : 'look'), cy0 = 7 + walkC.height - Sp.ROAM_H, hop = pose === 'jacks' ? fr % 2 : 0;
      const nc = ov && !w.ride ? newCat(w) : null; if (!nc) x = Math.round(x);
      if (nc) { let ok = 1; try { drawNew(w, nc, x, t, pose, cam0, dir); } catch { ok = 0; w.nc = null; }
        if (ok && w.petK && w.speed) petJelly(w, x + 7 * (w.s || 1), dir, t, cam0, dpr);
        if (ok) { const k = w.s || 1, bw = Math.round(walkC.width * k), bh = Math.round(walkC.height * k), by = w.y - bh;
          if (w.flag) { const fx = x + 20, fy = by + 2 - (hop ? 4 : 0); px(g, fx, fy, P.iron, 1, 22); const tm = w.team || {}; for (let j = 0; j < 10; j++) px(g, fx + 1, fy + j, j % 4 < 2 ? (tm.a || '#c8262a') : (tm.s || '#1a1a1e'), 12 - (hop ? 0 : (j >> 2)), 1); }
          if (w.here) tag(g, x + 7 * k, by - 2 - (w.ti % 2) * 9, w.name, w.act, w.id, [Math.round(x - 7 * k), by, bw, bh]);
          continue; } }
      try { Sp.drawRoamer(wg, w.lk, pose, pose === 'jacks' ? hop : fr, fr); } catch { continue; }
      if (w.dress === 'hanbok' && window.MeoWear) MeoWear.hanbok(wg, w.lk, cy0, w.pick);
      if (w.team && window.MeoWear && MeoWear.kit && typeof w.team === 'object') MeoWear.kit(wg, w.lk, hop ? cy0 - 2 : cy0, w.team);
      if (w.back && window.MeoWear && MeoWear.back) MeoWear.back(wg, w.lk, hop ? cy0 - 2 : cy0);
      if (w.ride === 'eye') { if (!w.rc) { w.rc = document.createElement('canvas'); w.rc.width = walkC.width; w.rc.height = walkC.height; }
        const rq = w.rc.getContext('2d'); rq.clearRect(0, 0, walkC.width, walkC.height); rq.drawImage(walkC, 0, 0); continue; }   // drawn in a London Eye capsule by the scene's anim
      if (w.ride) { if (!scene.riderC) { scene.riderC = document.createElement('canvas'); scene.riderC.width = walkC.width; scene.riderC.height = walkC.height; }
        const rq = scene.riderC.getContext('2d'); rq.clearRect(0, 0, walkC.width, walkC.height); rq.drawImage(walkC, 0, 0); scene.rider = w; continue; }   // drawn in the far cable car by the scene's anim
      if (w.s) { const sw = Math.round(walkC.width * w.s), shh = Math.round(walkC.height * w.s), yy = w.y - shh; g.drawImage(walkC, x - Math.round(7 * w.s), yy, sw, shh); tag(g, x + 4, yy - 9 - (w.ti % 2) * 9, w.name, w.act, w.id, [x - Math.round(7 * w.s), yy, sw, shh]); continue; }
      const y = w.y - walkC.height - (hop ? 3 : 0);
      if (dir > 0 || !w.speed) g.drawImage(walkC, x - 7, y); else { g.save(); g.translate(x - 7 + walkC.width, y); g.scale(-1, 1); g.drawImage(walkC, 0, 0); g.restore(); }
      if (w.flag) { const fx = x + 20, fy = y + 2 - (hop ? 4 : 0); px(g, fx, fy, P.iron, 1, 22); const tm = w.team || {}; for (let j = 0; j < 10; j++) px(g, fx + 1, fy + j, j % 4 < 2 ? (tm.a || '#c8262a') : (tm.s || '#1a1a1e'), 12 - (hop ? 0 : (j >> 2)), 1); }   // a club flag waved over the head
      if (w.here) tag(g, x + 7, y - 2 - (w.ti % 2) * 9, w.name, w.act, w.id, [x - 7, y, walkC.width, walkC.height]);
    }
    upTo(1e9); if (!evDone) drawEvent(g, t, Sp, wg);
    for (const car of scene.cars) { if (car.img) { const K = scene.carK, span = scene.span, d = (car.x0 + t * car.speed) % span, x = (car.dir > 0 ? d - 140 * K : span - 140 * K - d) - RX;
        const u = K * s, sx = Math.round((x - cam0) * s), sy = car.y * s - car.h * u; if (sx > SW || sx + car.w * u * 1.05 < 0) continue;
        // cars 5% longer (room for the riders), riders show less body and a bigger face (bottom stays on the window sill)
        const LX = 1.05, FK = 1.22, BK = .3;
        og2.imageSmoothingEnabled = true; og2.drawImage(car.img, sx, sy, car.w * u * LX, car.h * u);
        // riders face the way the car goes (side view, mirrored when it drives left); a scooter rider shows whole, sitting
        car.riders.forEach((r, i) => { const n = r.nc || (r.nc = riderCat(car.id + ':' + i)), Lf = car.dir < 0, img = window.CatBreed.draw(n.kind, Lf ? 'sideL' : 'side', r.head ? 200 : 120, n.wear, r.full ? RIDE : r.head ? HEAD : undefined), q = img.width / 11.6;
          if (r.full && img._bot == null) { const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data; let y = img.height - 1; for (; y > 0; y--) { let hit = 0; for (let x = 0; x < img.width; x += 2) if (d[(y * img.width + x) * 4 + 3] > 60) { hit = 1; break; } if (hit) break; } img._bot = y + 1; }
          if (r.head) { const hw = 11.6 * u * FK, hh2 = hw * img.height / img.width, hx = sx + (r.x + 4.5) * u * LX;   // chin (0.545 of the picture) a little over the collar
            og2.save(); if (r.roof && r.top) { og2.beginPath(); og2.rect(sx - 9 * u, sy + r.top * u, car.w * u * LX + 18 * u, car.h * u); og2.clip(); }
            if (Lf) { og2.translate(hx, 0); og2.scale(-1, 1); og2.translate(-hx, 0); } og2.drawImage(img, hx - hw / 2, sy + (r.y + 10.7) * u - hh2 * .545, hw, hh2); og2.restore(); return; }
          const sh2 = r.full ? img._bot : Math.min(img.height, (10.9 + r.sh * BK) * q), dh = sh2 / q * u * FK, cx = sx + (r.x + 4.5) * u * LX;
          og2.save(); if (r.top && !r.full) { og2.beginPath(); og2.rect(sx - 9 * u, sy + r.top * u, car.w * u * LX + 18 * u, car.h * u); og2.clip(); }
          if (Lf) { og2.translate(cx, 0); og2.scale(-1, 1); og2.translate(-cx, 0); }
          og2.drawImage(img, 0, 0, img.width, sh2, cx - 5.8 * u * FK, sy + (r.y - .9 + 10.9 + r.sh) * u - dh, 11.6 * u * FK, dh); og2.restore(); });
        continue; }
      const span = W + 90, d = (car.x0 + t * car.speed) % span, x = Math.round(car.dir > 0 ? d - 70 : span - 70 - d); vehicle(g, x, car.y, car.v, P, car.dir); }
    for (const p of scene.props) if (p.front) try { drawProp(p, t, cam0, dpr); } catch (e) { if (!p._e) console.error('prop', e); p._e = 1; }
    const c = scene.c;
    if (c.pan && scene.fb && !swiping() && performance.now() > SWP.until && SWP.id === null) { const b = scene.fb.ball, tx = clamp((b && isFinite(b.x) ? b.x : c.CX) - c.VW / 2, 0, W - c.VW); c.cam += (tx - c.cam) * .3; if (Math.abs(tx - c.cam) < .6) c.cam = tx; }
    const cam = Math.round(c.cam);
    if (!heavy) { syncTags(); return; }
    if (HDN) present(cam); else cv.style.transform = c.pan ? 'translateX(' + -cam * s + 'px)' : '';
    syncTags();
  }
  // EPX (Scale2x): each dot becomes 2×2, corners cut where two neighbours agree — stair-steps turn into finer steps
  function epx(src, w, h) {
    const out = new Uint32Array(w * h * 4), w2 = w * 2;
    for (let y = 0; y < h; y++) { const yu = y ? y - 1 : y, yd = y < h - 1 ? y + 1 : y;
      for (let x = 0; x < w; x++) { const p = src[y * w + x], a = src[yu * w + x], d = src[yd * w + x], l = src[y * w + (x ? x - 1 : x)], r = src[y * w + (x < w - 1 ? x + 1 : x)], o = y * 2 * w2 + x * 2;
        out[o] = l === a && l !== d && a !== r ? a : p; out[o + 1] = a === r && a !== l && r !== d ? r : p;
        out[o + w2] = d === l && d !== r && l !== a ? l : p; out[o + w2 + 1] = r === d && r !== a && d !== l ? d : p; } }
    return out;
  }
  // backgrounds in high resolution, redrawn from real photos. The still background is built once at the fine size
  // (dot drawing → EPX → the landmark's own fine(F, c, P) pass in 1/HDN dots); each frame only the moving things are smoothed and laid over it.
  function fineKit(q, k) { const u = 1 / k, sn = (v) => Math.round(v * k) / k;
    return { g: q, k, u, r(x, y, w, h, col) { q.fillStyle = col; const a = sn(x), b = sn(y); q.fillRect(a, b, Math.max(u, sn(x + w) - a), Math.max(u, sn(y + h) - b)); } }; }
  function bgHD() {
    const k = HDN, out = document.createElement('canvas'); out.width = W * k; out.height = H * k; const q = out.getContext('2d');
    let a = new Uint32Array(base.getContext('2d').getImageData(0, 0, W, H).data.buffer), w = W, h = H;
    for (let n = k; n > 1; n >>= 1) { a = epx(a, w, h); w *= 2; h *= 2; }
    q.putImageData(new ImageData(new Uint8ClampedArray(a.buffer), w, h), 0, 0);
    if (scene.fine) { q.save(); q.scale(k, k); try { scene.fine(fineKit(q, k), scene.c, P); } catch (e) { console.error('street fine', e); } q.restore(); }
    return out;
  }
  let dynC = null;
  function present(cam) {
    if (!scene.bg) scene.bg = bgHD();
    const im = g.getImageData(cam, 0, VW, H); let a = new Uint32Array(im.data.buffer), w = VW, h = H;
    for (let k = HDN; k > 1; k >>= 1) { a = epx(a, w, h); w *= 2; h *= 2; }
    if (!dynC) dynC = document.createElement('canvas'); if (dynC.width !== w || dynC.height !== h) { dynC.width = w; dynC.height = h; }
    dynC.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(a.buffer), w, h), 0, 0);
    og.drawImage(scene.bg, cam * HDN, 0, w, h, 0, 0, w, h); og.drawImage(dynC, 0, 0);
  }
  // Shared kit for the per-city landmark files (web/land/<city>.js): they register SPECIAL['<city>/<name>'] = {...}.
  // SPECIAL is looked up each time a street opens, so files loaded after this one are fine.
  window.StreetKit = { bakeRide: (v, dir, night, id) => { const Z = v.res || 8, hd = document.createElement('canvas'); hd.width = v.w * Z; hd.height = v.h * Z; const q = hd.getContext('2d'); if (dir < 0) { q.translate(v.w * Z, 0); q.scale(-1, 1); } q.scale(Z, Z); const MV = window.MeoVeh; if (v.seats) v.furs = Array.from({ length: v.seats }, (_, i) => furOf(riderCat(id + ':' + i)));
      MV.rec = []; let r; try { v.hd(q, !!night); } finally { r = MV.rec.map((p) => ({ ...p, x: p.x / Z, y: p.y / Z })); MV.rec = null; }
      if (r.length && !r[0].head) { seatRiders(v, hd, Z, dir < 0, !!night, r, id); r = []; } return { img: hd, w: v.w, h: v.h, riders: r }; }, SPECIAL, EVENTS, TYPE, ACT, FLAVOR, TZ, px, ln, mix, hash, rnd, vn, fbm, clamp, sh, BH, STREET, tri, disc, spr, eastRoof, hanokRoof,
    windows, tree, limb, pine, palm, ridgeLine, mountain, water, mini, cityBlocks, baseballGround, footballGround, arenaGround, usAds, westminster, tag,
    get scene() { return scene; }, get s() { return s; } };
  window.Street = {
    open(city, mark, cats, onBack) {
      el(); scene = { city, mark, cats: cats || [], onBack }; build();
      if (window.MeoShops) MeoShops.ready().then(() => { if (scene) build(); }, () => {});   // shop signs need the pixel font
      cv.hidden = false; ov.hidden = false; tagEl.hidden = false; tagEl.innerHTML = ''; document.getElementById('streethead').hidden = false; document.body.classList.add('instreet');
      headText();
      cancelAnimationFrame(raf); t0 = 0; raf = requestAnimationFrame(frame);
    },
    close() { scene = null; cancelAnimationFrame(raf); if (cv) { cv.hidden = true; ov.hidden = true; tagEl.hidden = true; tagEl.innerHTML = ''; document.getElementById('streethead').hidden = true; } document.body.classList.remove('instreet'); const wx = document.getElementById('wxfx'); if (wx) wx.style.clipPath = ''; },
    isOpen: () => !!scene,
    has: (cid, name) => !!SPECIAL[cid + '/' + name],   // a landmark with its own hand-made picture
  };
})();
