/* land/_kit.js — shared drawing helpers for the per-city landmark street views (web/land/<city>.js).
 * Built on window.StreetKit (street.js). Exposes window.LandKit. Everything draws at the street's base resolution
 * (BH 400, ground line c.G = H - 84), with the palette P of the city's time of day and season.
 */
(() => {
  'use strict';
  const SK = window.StreetKit; if (!SK) return;
  const { px, ln, mix, hash, rnd, disc, tri, clamp } = SK;
  const L = {};
  L.SK = SK;
  // ── where our cats stand: spread n posts round the middle, at least ~110 px apart (name tags never overlap)
  L.spread = (c, n, y, pose, act, o = {}) => {
    const x0 = (o.x0 != null ? o.x0 : .14) * c.W, x1 = (o.x1 != null ? o.x1 : .86) * c.W, per = Math.max(1, Math.floor((x1 - x0) / 110) + 1);
    return Array.from({ length: n }, (_, i) => { const row = Math.floor(i / per), k = i % per, m = Math.min(per, n - row * per);
      const gap = m > 1 ? Math.min(o.gap || 150, (x1 - x0) / (m - 1)) : 0, cx = (x0 + x1) / 2 + (o.shift || 0);
      return { x: Math.round(cx + (k - (m - 1) / 2) * gap + row * 55), y: y - row * 14, pose, act, ...(o.extra || {}) }; });
  };
  // posts from a list of fixed spots [xFrac, y, pose, act]; more cats than spots → the next round goes a step back and over
  L.spots = (c, n, list) => Array.from({ length: n }, (_, i) => { const q = list[i % list.length], r = Math.floor(i / list.length);
    return { x: Math.round(c.W * q[0] + r * 56), y: q[1] - r * 14, pose: q[2], act: q[3], ...(q[4] || {}) }; });
  // ── light
  L.glow = (g, x, y, r, col = '#ffe7a0', a = '14') => { g.fillStyle = col + a; for (let k = r; k > 2; k -= Math.max(2, r / 5)) { g.beginPath(); g.arc(x + .5, y + .5, k, 0, 7); g.fill(); } };
  L.wins = (g, x, y, w, h, P, o = {}) => { const gx = o.gx || 4, gy = o.gy || 5, ww = o.ww || 2, wh = o.wh || 3, sd = o.seed || 0, lit = o.lit != null ? o.lit : .45;
    for (let j = y + (o.top || 2); j <= y + h - wh - 1; j += gy) for (let i = x + (o.left || 2); i <= x + w - ww - 1; i += gx)
      px(g, i, j, P.n ? (rnd(i + sd, j) < lit ? (o.litCol || '#ffd98a') : (o.offN || '#1e2438')) : (o.day || P.win), ww, wh); };
  // a plain box building: lit top edge, shaded right side, window grid
  L.block = (g, x, base, w, h, col, P, o = {}) => { const top = base - h;
    px(g, x, top, col, w, h); px(g, x, top, mix(col, '#ffffff', .22), w, 1); px(g, x + w - Math.max(1, Math.round(w * .12)), top, mix(col, '#000000', .18), Math.max(1, Math.round(w * .12)), h);
    if (o.wins !== false) L.wins(g, x, top, w - Math.max(1, Math.round(w * .12)), h, P, o); return top; };
  // glass tower with mullions and floor lines; hw(j) gives the half width at height j above base (taper)
  L.tower = (g, cx, base, h, hw, P, o = {}) => { const col = o.col || P.glass, cD = o.colD || P.glassD, cL = o.colL || mix(col, '#ffffff', .35), fl = o.fl || 4, mu = o.mu || 5;
    for (let j = 0; j < h; j++) { const w = Math.max(1, Math.round(hw(j))), y = base - j, x0 = cx - w + (o.lean ? Math.round(o.lean(j)) : 0);
      for (let i = 0; i < w * 2; i++) { const u = i / (w * 2); let q = u < .3 ? cL : u > .72 ? cD : col;
        if ((i + (o.mo || 0)) % mu === 0) q = mix(q, '#000000', .18); if (j % fl === 0) q = mix(q, '#000000', .12);
        if (P.n && j % fl === 2 && (i % mu) && rnd(x0 + i, y + (o.seed || 0)) < (o.lit || .4)) q = '#ffd98a';
        px(g, x0 + i, y, q); } } return base - h; };
  // ── classical bits
  L.columns = (g, x0, x1, top, bot, col, colD, gap = 6, cw = 2) => { for (let i = x0; i <= x1 - cw; i += gap) { px(g, i, top, col, cw, bot - top); px(g, i + cw, top, colD, 1, bot - top); px(g, i - 1, top, col, cw + 2, 1); px(g, i - 1, bot - 1, col, cw + 2, 1); } };
  L.pediment = (g, cx, y, hw, h, col, line) => { for (let j = 0; j < h; j++) { const w = Math.round(hw * (j + 1) / h); px(g, cx - w, y - h + j, col, w * 2, 1); } ln(g, cx - hw, y, cx, y - h, line); ln(g, cx + hw, y, cx, y - h, line); px(g, cx - hw - 1, y, line, hw * 2 + 2, 1); };
  // a dome (half ellipse) lit from the left, with ribs; returns its top y
  L.dome = (g, cx, base, rx, ry, col, colL, colD, o = {}) => { const ribs = o.ribs || 0;
    for (let j = 0; j < ry; j++) { const f = 1 - (j / ry) ** 2, w = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((j + .5) / ry) ** 2))); const y = base - j;
      for (let i = -w; i < w; i++) { const u = (i + w) / (2 * w || 1); let q = u < .32 ? colL : u > .7 ? colD : col;
        if (ribs && w > 2 && Math.round((Math.asin(clamp(i / w, -1, 1)) / Math.PI + .5) * ribs * 2) % 2 === 0 && Math.abs(i) < w - 1 && ((i + w) % Math.max(2, Math.round(2 * w / ribs)) === 0)) q = mix(q, '#000000', .2);
        px(g, cx + i, y, q); } void f; }
    if (o.lantern) { px(g, cx - 2, base - ry - 6, colD, 4, 6); px(g, cx - 1, base - ry - 6, colL, 1, 6); px(g, cx - 3, base - ry - 7, col, 6, 1); px(g, cx, base - ry - 12, o.tip || colD, 1, 5); return base - ry - 12; }
    return base - ry; };
  // ribbed dome with clear meridian ribs
  L.ribDome = (g, cx, base, rx, ry, col, colL, colD, rib, n = 8) => { L.dome(g, cx, base, rx, ry, col, colL, colD);
    for (let k = 1; k < n; k++) { const a = -Math.PI / 2 + Math.PI * k / n; for (let j = 0; j < ry; j++) { const w = rx * Math.sqrt(Math.max(0, 1 - ((j + .5) / ry) ** 2)); px(g, Math.round(cx + Math.sin(a) * w), base - j, rib); } } };
  // onion dome (Moscow / St Basil): bulb wider than its neck, a point on top; pat = 'stripe' | 'zig' | 'scale' | null
  L.onion = (g, cx, base, r, h, a, b, o = {}) => { const prof = t => t < .55 ? Math.sin((t / .55) * Math.PI * .62 + .32) * 1.0 : Math.max(0, Math.cos((t - .55) / .45 * Math.PI / 2)) ** 1.6;
    for (let j = 0; j < h; j++) { const t = j / h, w = Math.max(0, Math.round(r * prof(t))), y = base - j;
      for (let i = -w; i <= w; i++) { const u = (i + w) / (2 * w + 1); let q = a;
        if (o.pat === 'stripe') q = Math.floor((Math.asin(clamp(i / (w + .01), -1, 1)) + j * .09) * 3) % 2 ? a : b;
        else if (o.pat === 'zig') q = (Math.floor(j / 3) + Math.floor((i + 40 + (j % 6 < 3 ? j % 3 : 3 - j % 3)) / 3)) % 2 ? a : b;
        else if (o.pat === 'scale') q = ((j >> 1) + ((i + 40) >> 1)) % 3 === 0 ? b : a;
        if (u < .25) q = mix(q, '#ffffff', .25); else if (u > .75) q = mix(q, '#000000', .25);
        px(g, cx + i, y, q); } }
    px(g, cx, base - h - 6, o.tip || '#e8c860', 1, 7); px(g, cx - 2, base - h - 3, o.tip || '#e8c860', 5, 1); return base - h - 6; };
  L.drum = (g, cx, base, hw, h, col, colD, win) => { px(g, cx - hw, base - h, col, hw * 2, h); px(g, cx + Math.round(hw * .4), base - h, colD, Math.round(hw * .6), h);
    if (win) for (let i = cx - hw + 2; i < cx + hw - 2; i += 4) px(g, i, base - h + 2, win, 1, h - 4); return base - h; };
  L.spire = (g, cx, base, hw, h, col, colD) => { for (let j = 0; j < h; j++) { const w = Math.max(0, Math.round(hw * (1 - j / h))); px(g, cx - w, base - j, col, w, 1); px(g, cx, base - j, colD, w + 1, 1); } return base - h; };
  L.minaret = (g, x, base, h, col, colD, cap, o = {}) => { const w = o.w || 4; px(g, x - w / 2, base - h, col, w, h); px(g, x + w / 2 - 1, base - h, colD, 1, h);
    for (const f of o.balc || [.55, .8]) { const y = Math.round(base - h * f); px(g, x - w / 2 - 1, y, colD, w + 2, 2); px(g, x - w / 2 - 1, y - 1, col, w + 2, 1); }
    L.spire(g, x, base - h, w / 2 + 1, o.cone || 14, cap, mix(cap, '#000000', .25)); px(g, x, base - h - (o.cone || 14) - 4, o.tip || '#d9b04a', 1, 4); };
  L.arch = (g, cx, base, w, h, col) => { const r = w / 2; for (let j = 0; j < h; j++) { const y = base - j, top = h - r; const hw = j < top ? r : Math.round(Math.sqrt(Math.max(0, r * r - (j - top) ** 2))); if (hw > 0) px(g, cx - hw, y, col, hw * 2, 1); } };
  // a truss between two tapering edges (Eiffel legs, bridge towers): X braces every `step`
  L.truss = (g, xl0, xr0, y0, xl1, xr1, y1, col, step = 6) => { ln(g, xl0, y0, xl1, y1, col, 1); ln(g, xr0, y0, xr1, y1, col, 1);
    const n = Math.max(1, Math.round(Math.abs(y0 - y1) / step)); for (let k = 0; k < n; k++) { const a = k / n, b2 = (k + 1) / n, la = xl0 + (xl1 - xl0) * a, ra = xr0 + (xr1 - xr0) * a, lb = xl0 + (xl1 - xl0) * b2, rb = xr0 + (xr1 - xr0) * b2, ya = y0 + (y1 - y0) * a, yb = y0 + (y1 - y0) * b2;
      ln(g, la, ya, rb, yb, col); ln(g, ra, ya, lb, yb, col); } };
  L.cable = (g, x0, y0, x1, y1, sag, col) => { const n = Math.max(2, Math.abs(x1 - x0)); for (let i = 0; i <= n; i++) { const t = i / n; px(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t), col); } };
  // ── grounds (for scenes with their own ground)
  L.paving = (g, c, P, y0, col, colD, o = {}) => { const tw = o.tw || 14; px(g, 0, y0, col, c.W, c.H - y0);
    for (let y = y0, r = 0; y < c.H; r++) { const rh = Math.round(3 + r * (o.grow || .6)); px(g, 0, y, colD, c.W, 1);
      const w2 = Math.round(tw * (1 + r * .12)); for (let x = (r % 2) * (w2 >> 1); x < c.W; x += w2) px(g, x, y, colD, 1, rh); y += rh; }
    if (o.light) px(g, 0, y0, o.light, c.W, 1); };
  L.lawn = (g, c, P, y0, y1, o = {}) => { const a = P.season === 'winter' ? P.k('#8a9a6a') : P.k('#6aa04a'), b = P.season === 'winter' ? P.k('#76865a') : P.k('#4e8a3c'), d = P.season === 'winter' ? P.k('#a0a87a') : P.k('#8ac060');
    for (let y = y0; y < y1; y++) for (let x = 0; x < c.W; x += 2) { const v = SK.vn(x / 9, y / 4, o.seed || 3) * .6 + SK.rnd(x, y * 7 + (o.seed || 3)) * .4; px(g, x, y, v > .66 ? d : v > .3 ? a : b, 2, 1); } };
  L.sand = (g, c, P, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = 0; x < c.W; x += 2) { const v = SK.vn(x / 7, y / 3, 9); px(g, x, y, v > .6 ? mix(P.sand, '#ffffff', .2) : v > .35 ? P.sand : mix(P.sand, '#8a6a40', .15), 2, 1); } };
  L.sea = (g, c, P, y0, y1, o = {}) => { const col = o.col || P.sea, cL = o.colL || P.seaL;
    for (let y = y0; y < y1; y++) { const f = (y - y0) / Math.max(1, y1 - y0); px(g, 0, y, mix(mix(col, '#c8dcf0', P.n ? 0 : .25), col, f), c.W, 1); }
    for (let i = 0; i < c.W * (y1 - y0) / 50; i++) { const x = hash(i, 71) % c.W, y = y0 + 1 + hash(i, 72) % Math.max(1, y1 - y0 - 1); px(g, x, y, P.n ? mix(col, '#8090c0', .4) : cL, 2 + hash(i, 73) % (2 + Math.round((y - y0) / 8)), 1); } };
  // a beach: sea from y0, wet sand line, dry sand to the bottom; waves roll in with scene.anim (returns a frame fn)
  L.beach = (g, c, P, ySea, ySand) => { L.sea(g, c, P, ySea, ySand); L.sand(g, c, P, ySand, c.H); px(g, 0, ySand, mix(P.sand, '#6a5a40', .3), c.W, 2);
    return (g2, t) => { for (let k = 0; k < 3; k++) { const ph = ((t * .25 + k / 3) % 1), y = Math.round(ySand - 10 + ph * 11); for (let x = 0; x < c.W; x += 3) if (Math.sin(x * .07 + k * 2 + t) > -.3) px(g2, x, y, P.n ? '#8090b0' : '#ffffff', 3, 1); } }; };
  // ── signs in the city's language (crisp pixel font from shops.js; plain box until the font is ready)
  L.sign = (g, x, y, str, bg, fg, o = {}) => { const S = window.MeoShops; if (!S) { px(g, x, y, bg, str.length * 7, 15); return str.length * 7; }
    if (o.c) x = Math.round(x - (S.textW(str) + 6) / 2); return S.hsign(g, x, y, str, bg, fg, o.ink); };
  L.text = (g, str, x, y, col, o = {}) => { const S = window.MeoShops; if (S) return S.text(g, str, x, y, col, o); return 0; };
  L.vsign = (g, x, y, str, bg, fg) => { const ch = [...str], h = ch.length * 12 + 4; px(g, x, y, '#2a1a12', 13, h); px(g, x + 1, y + 1, bg, 11, h - 2); ch.forEach((s, i) => L.text(g, s, x + 7, y + 3 + i * 12, fg, { align: 'c' })); return h; };
  // ── market stalls: striped awnings, goods, a keeper's lamp at night
  L.stalls = (g, c, P, base, x0, x1, o = {}) => { const cols = o.cols || [['#d8483a', '#f4efe6'], ['#2f6fd0', '#f4efe6'], ['#3f9b4a', '#f4efe6'], ['#f2c230', '#c8372d']];
    const goods = o.goods || ['#e8462c', '#f2c230', '#6aa84f', '#e0a040', '#c8372d', '#f4efe6', '#8a5a3a'];
    for (let x = x0, k = 0; x < x1 - 20; k++) { const w = (o.w || 34) + hash(k, 401) % 10, [a, b] = cols[hash(k, 402) % cols.length], h = o.h || 26;
      px(g, x + 1, base - h, P.k('#5a4030'), 2, h); px(g, x + w - 3, base - h, P.k('#5a4030'), 2, h);
      for (let i = 0; i < w; i++) px(g, x + i, base - h - 6, P.k(((i >> 2) % 2) ? a : b), 1, 6 + (i % 4 === 0 ? 1 : 0));
      for (let i = 0; i < w; i += 4) px(g, x + i, base - h, P.k(((i >> 2) % 2) ? a : b), 3, 2);
      px(g, x + 1, base - 10, P.k('#8a5a3a'), w - 2, 3); px(g, x + 1, base - 7, P.k('#6a4430'), w - 2, 7);
      for (let i = x + 3; i < x + w - 4; i += 3) px(g, i, base - 12 - hash(i, k) % 3, P.k(goods[hash(i, k + 5) % goods.length]), 2, 2 + hash(i, 3) % 2);
      if (o.hang) for (let i = x + 4; i < x + w - 4; i += 5) px(g, i, base - h + 2, P.k(goods[hash(i, k + 9) % goods.length]), 2, 3 + hash(i, 2) % 3);
      if (o.signs && o.signs.length) { const sg = o.signs[k % o.signs.length]; L.sign(g, x + w / 2, base - h - 21, sg[0], sg[1], sg[2], { c: 1 }); }
      if (P.n) { px(g, x + w / 2, base - h + 2, '#ffe7a0', 2, 2); L.glow(g, x + w / 2, base - h + 4, 14, '#ffd98a', '12'); }
      x += w + (o.gap || 4); } };
  // red Chinese lanterns along a line
  L.lanterns = (g, x0, x1, y, col = '#d8262a', step = 14, P) => { for (let x = x0; x < x1; x += step) { const yy = y + Math.round(Math.sin((x - x0) / (x1 - x0 + 1) * Math.PI) * 4);
    px(g, x - 2, yy, col, 5, 5); px(g, x - 3, yy + 1, col, 7, 3); px(g, x - 1, yy - 1, '#f2c230', 3, 1); px(g, x - 1, yy + 5, '#f2c230', 3, 1); px(g, x, yy + 6, '#f2c230', 1, 2);
    if (P && P.n) L.glow(g, x, yy + 2, 8, '#ff6a4a', '18'); }
    L.cable(g, x0 - 6, y - 1, x1, y - 1, 4, '#3a2a20'); };
  L.torii = (g, cx, base, w, h, col, colD) => { const hw = w / 2; px(g, cx - hw + 4, base - h, col, 4, h); px(g, cx + hw - 8, base - h, col, 4, h); px(g, cx - hw + 7, base - h, colD, 1, h); px(g, cx + hw - 5, base - h, colD, 1, h);
    px(g, cx - hw + 2, base - h + 8, col, w - 4, 3); px(g, cx - 2, base - h + 3, col, 4, 6);
    for (let i = -hw - 4; i <= hw + 4; i++) { const up = Math.round(3 * (Math.abs(i) / (hw + 4)) ** 3); px(g, cx + i, base - h - 3 - up, col, 1, 4); px(g, cx + i, base - h - 4 - up, '#1a1a1e', 1, 1); } };
  // stepped Thai roof with chofa horns and tiers; y = eave line; tiers stacked upward
  L.thaiRoof = (g, cx, y, w, h, P, o = {}) => { const col = o.col || P.k('#c8462c'), edge = o.edge || P.k('#2f6a3a'), trim = o.trim || P.gold, tiers = o.tiers || 3;
    let top = y; for (let t = 0; t < tiers; t++) { const tw = w * (1 - t * .18), th = Math.round(h / tiers), yb = y - t * Math.round(th * .7);
      for (let j = 0; j < th; j++) { const hw = Math.round(tw / 2 * (1 - j / th * .55)); px(g, cx - hw, yb - j, j % 3 ? col : mix(col, '#000000', .15), hw * 2, 1); px(g, cx - hw, yb - j, edge, 2, 1); px(g, cx + hw - 2, yb - j, edge, 2, 1); }
      for (const s of [-1, 1]) { const ex = cx + s * Math.round(tw / 2); ln(g, ex, yb, ex + s * 3, yb - 6, trim, 1); px(g, ex + s * 3 - (s < 0 ? 1 : 0), yb - 8, trim, 2, 2); }
      top = yb - th; }
    ln(g, cx, top - 2, cx, top - 10, trim); px(g, cx - 1, top - 2, trim, 3, 2); return top - 10; };
  // Khmer-style prang (corn-cob tower): stacked tiers narrowing to a spike, decorated bands
  L.prang = (g, cx, base, hw, h, col, colD, dots, o = {}) => { for (let j = 0; j < h; j++) { const t = j / h, w = Math.max(1, Math.round(hw * (t < .25 ? 1 - t * .6 : .85 * Math.cos((t - .25) / .75 * Math.PI / 2) ** .8))); const y = base - j;
      const band = (j % 7) < 2; px(g, cx - w, y, band ? colD : col, w * 2, 1); px(g, cx + Math.round(w * .45), y, mix(band ? colD : col, '#000000', .2), Math.round(w * .55), 1);
      if (!band && dots && (j % 7) === 4) for (let i = -w + 1; i < w - 1; i += 3) px(g, cx + i, y, dots[(i + j + 40) % dots.length]); }
    px(g, cx, base - h - 10, o.tip || colD, 1, 10); return base - h - 10; };
  // bell-shaped stupa (chedi) with a ringed spire
  L.chedi = (g, cx, base, hw, h, col, colD, o = {}) => { const bh = Math.round(h * .45);
    for (let j = 0; j < 4; j++) px(g, cx - hw - 4 + j, base - j * 2 - 2, colD, (hw + 4 - j) * 2, 2);
    for (let j = 0; j < bh; j++) { const w = Math.round(hw * Math.sqrt(Math.max(0, 1 - (j / bh) ** 2.2))); px(g, cx - w, base - 8 - j, col, w * 2, 1); px(g, cx + Math.round(w * .4), base - 8 - j, colD, Math.round(w * .6), 1); }
    const sb = base - 8 - bh; px(g, cx - Math.round(hw * .35), sb - 4, colD, Math.round(hw * .7), 4);
    for (let j = 0; j < h - bh - 12; j++) { const w = Math.max(1, Math.round(hw * .28 * (1 - j / (h - bh - 12)))); px(g, cx - w, sb - 4 - j, j % 3 ? col : colD, w * 2, 1); }
    return base - h; };
  // a cat face (statues and figures are cats in Meoworld): ears, eyes, nose, whiskers; r = head half width
  L.catFace = (g, cx, cy, r, col, colD, eye = '#1a1a1e', o = {}) => { disc(g, cx, cy, r, (i, j) => (i > r * .3 && j > -r * .2 ? colD : col));
    for (const s of [-1, 1]) { for (let j = 0; j < r; j++) { const w = Math.max(0, Math.round(r * .45 * (1 - j / r))); px(g, cx + s * Math.round(r * .55) - w, cy - r * .6 - j, j < r * .4 ? col : (s > 0 ? colD : col), w * 2 + 1, 1); } }
    if (!o.blank) { px(g, cx - Math.round(r * .45), cy - 1, eye, Math.max(1, Math.round(r * .2)), Math.max(1, Math.round(r * .25))); px(g, cx + Math.round(r * .3), cy - 1, eye, Math.max(1, Math.round(r * .2)), Math.max(1, Math.round(r * .25)));
      px(g, cx - 1, cy + Math.round(r * .3), o.nose || colD, 2, 1);
      if (r >= 5) for (const s of [-1, 1]) { px(g, cx + s * (r + 1) - (s < 0 ? 2 : 0), cy + Math.round(r * .3), colD, 3, 1); } } };
  // a little boat; dir 1 points right
  L.boat = (g, x, y, w, P, o = {}) => { const hull = o.hull || P.k('#f2f4f4'), deck = o.deck || P.k('#c8372d');
    for (let j = 0; j < 5; j++) px(g, x + j, y + j, hull, w - j * 2, 1); px(g, x, y, deck, w, 1);
    if (o.cabin !== false) { px(g, x + Math.round(w * .3), y - 5, hull, Math.round(w * .4), 5); for (let i = x + Math.round(w * .3) + 1; i < x + Math.round(w * .7) - 2; i += 3) px(g, i, y - 4, P.n ? '#ffe7a0' : P.k('#7fb0d8'), 2, 2); } };
  // flag on a pole (stripes: list of colours, horizontal by default)
  L.flag = (g, x, y, cols, o = {}) => { const w = o.w || 12, h = o.h || 8; px(g, x, y, '#3a3a40', 1, o.pole || 22);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = o.vert ? Math.floor(i / w * cols.length) : Math.floor(j / h * cols.length); px(g, x + 1 + i, y + j + Math.round(Math.sin(i * .5) * .6), cols[k]); } };
  // a dense far skyline (several layers of haze); hmax per layer
  L.skyline = (g, c, P, base, layers, seed = 1) => { layers.forEach(([hmin, hmax, haze], li) => { const col = mix(P.far2, P.n ? '#0e1430' : '#c8d6e6', haze);
    for (let x = -8, k = 0; x < c.W; k++) { const w = 8 + hash(seed + li, k) % 20, h = hmin + hash(seed + li * 7, k) % (hmax - hmin); px(g, x, base - h, col, w, h);
      if (P.n) for (let j = base - h + 3; j < base - 2; j += 4) for (let i = x + 2; i < x + w - 2; i += 3) if (rnd(i, j + li) < .25) px(g, i, j, '#e8c878', 1, 1);
      x += w + hash(k, li + 3) % 3; } }); };
  // plain tree row helper
  L.trees = (g, x0, x1, base, h, P, step = 22, seed = 1) => { for (let x = x0, k = 0; x < x1; x += step, k++) SK.tree(g, x + hash(k, seed) % 6, base, h + hash(k, seed + 1) % 8, P, seed * 31 + k); };
  // ── high-resolution helpers (12/26): smooth shapes for a landmark's fine() pass and for moving things
  // Moving things in high resolution: scene.anim = L.live(paint). The finished still background is copied once; each frame the
  // visible part is put back and paint(q, t, v) draws on top in scene dots (v.k = canvas pixels per dot, v.x0..v.x1 = visible dots).
  L.live = (paint) => { let bg = null, still = null;
    return (g2, t) => { const sc = SK.scene; if (!sc || !sc.bg) return; const c = sc.c, k = sc.bg.width / c.W;
      if (sc.bg !== bg) { bg = sc.bg; still = document.createElement('canvas'); still.width = bg.width; still.height = bg.height; still.getContext('2d').drawImage(bg, 0, 0); }
      const q = bg.getContext('2d'), x0 = Math.max(0, Math.round(c.cam) - 2), x1 = Math.min(c.W, x0 + c.VW + 4), a = Math.round(x0 * k), w = Math.round((x1 - x0) * k);
      q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.drawImage(still, a, 0, w, bg.height, a, 0, w, bg.height); q.scale(k, k);
      try { paint(q, t, { k, x0, x1, g2 }); } finally { q.restore(); } }; };
  // one of the new cats, kept in our own cache; h = drawn height in dots, feet at (x, y)
  const CATS = new Map();
  L.catImg = (kind, view, set, pose, t = 0, res = 120) => { const B = window.CatBreed, R = window.CatWear; if (!B || !R) return null;
    const p = B.pose(pose, t, 8), id = [kind, view, set, p.key, res].join('|'); let im = CATS.get(id);
    if (!im) { im = B.draw(kind, view, res, set ? R.sets.find(s => s.id === set) : null, p); CATS.set(id, im); } return im; };
  L.cat = (q, x, y, h, kind, view, set, pose, t, res) => { const im = L.catImg(kind, view === 'left' ? 'sideL' : view, set, pose, t, res); if (!im) return; const w = h * im.width / im.height;
    if (view === 'left') { q.save(); q.translate(x, 0); q.scale(-1, 1); q.drawImage(im, -w / 2, y - h * .963, w, h); q.restore(); } else q.drawImage(im, x - w / 2, y - h * .963, w, h); };
  // filled polygon from a flat list of points; heavy sign lettering fitted into a box (centred)
  L.poly = (q, pts, col) => { q.fillStyle = col; q.beginPath(); q.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) q.lineTo(pts[i], pts[i + 1]); q.closePath(); q.fill(); };
  const TW = new Map();
  L.txt = (q, str, cx, cy, mw, mh, col, o = {}) => { const f = (o.w || 900) + ' 100px ' + (o.font || '"Arial Black","Helvetica Neue",Arial,sans-serif'), key = str + f; let w = TW.get(key);
    if (!w) { q.save(); q.font = f; w = q.measureText(str).width; q.restore(); TW.set(key, w); }
    const sz = Math.min(mh / .73, mw / w * 100); q.save(); q.font = f; q.textBaseline = 'alphabetic'; q.textAlign = o.align || 'center'; q.translate(cx, cy + sz * .36); q.scale(sz / 100, sz / 100);
    if (o.stroke) { q.lineJoin = 'round'; q.lineWidth = (o.sw || .12) * 100; q.strokeStyle = o.stroke; q.strokeText(str, 0, 0); }
    q.fillStyle = col; q.fillText(str, 0, 0); q.restore(); return sz; };
  window.LandKit = L;
})();
