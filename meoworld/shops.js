/* shops.js — near-layer Seoul shop houses for the Meoworld street view, at the Meowffice 1.0 level of detail:
 * a lit shop front with an awning and a Hangul sign, a second-floor sign band, windows with frames and blinds,
 * air-con units, a vertical blade sign, rooftop water tanks. Sign names and the crisp pixel-font text are copied from
 * core/web/city.js (Nyan City). Exposes window.MeoShops. Fonts: web/fonts (Galmuri, OFL). */
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = (r) => '#' + r.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, f) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * f)); };
  const px = (g, x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0); };
  const FONT = '700 12px Galmuri11';
  // Crisp text: draw with the pixel font, then keep only solid pixels (no anti-aliased fringe). Cached.
  const textCache = new Map();
  function textSprite(str, font, col) {
    const key = str + '|' + font + '|' + col;
    if (textCache.has(key)) return textCache.get(key);
    const m = document.createElement('canvas').getContext('2d'); m.font = font;
    const w = Math.ceil(m.measureText(str).width) + 2, h = 16;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = font; g.textBaseline = 'top'; g.fillStyle = '#000'; g.fillText(str, 1, 1);
    const id = g.getImageData(0, 0, w, h), d = id.data, rgb = hex(col);
    let minX = w, maxX = 0, minY = h, maxY = 0;
    for (let i = 0; i < d.length; i += 4) {
      const on = d[i + 3] > 110; const p = i / 4, x = p % w, y = (p / w) | 0;
      if (on) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } else d[i + 3] = 0;
    }
    g.putImageData(id, 0, 0);
    const out = { c, x: minX, y: minY, w: Math.max(0, maxX - minX + 1), h: Math.max(0, maxY - minY + 1) };
    textCache.set(key, out);
    return out;
  }
  // Draw text with its ink box's top-left (or centre with align='c') at (x, y). Returns the ink width.
  function text(g, str, x, y, col, opts = {}) {
    const s = textSprite(str, opts.font || '700 12px Galmuri11', col);
    const dx = opts.align === 'c' ? Math.round(x - s.w / 2) : x;
    g.drawImage(s.c, s.x, s.y, s.w, s.h, dx, y, s.w, s.h);
    return s.w;
  }
  const textW = (str, font) => textSprite(str, font || '700 12px Galmuri11', '#000000').w;

  // ══ THEME KIT ═══════════════════════════════════════════════════════════════════════════════════════
  // EN: Shared building blocks for every city: palettes, the "walk outward from the tower" row iterator, window and

  function hsign(g, x, y, str, bg, fg, ink = '#2a1a12') { const w = textW(str) + 6; px(g, x, y, ink, w, 15); px(g, x + 1, y + 1, bg, w - 2, 13); text(g, str, x + 3, y + 2, fg); return w; }
  function vsign(g, x, y, str, bg, fg, ink = '#2a1a12') { const ch = [...str], h = ch.length * 12 + 4;
    px(g, x, y, ink, 13, h); px(g, x + 1, y + 1, bg, 11, h - 2); ch.forEach((s, i) => text(g, s, x + 7, y + 3 + i * 12, fg, { align: 'c' }));
    px(g, x + 12, y - 2, ink, 2, 2); px(g, x + 12, y + h, ink, 2, 2); return h; }
    const SIGNS = [['호텔', '#2f4a9a', '#ffffff'], ['기사식당', '#e8462c', '#ffffff'], ['돈까스', '#e0a030', '#2a1a12'], ['스시', '#2a2a33', '#ffcf3f'],
      ['카페', '#f2a6b8', '#2a1a12'], ['순대국', '#b8262a', '#ffe8b0'], ['떡볶이', '#ff5a3a', '#ffffff'], ['인생네컷', '#ff8ac0', '#ffffff'],
      ['노래방', '#7a4ad8', '#fff3d0'], ['PC방', '#2f6fd8', '#ffffff'], ['약국', '#3fae5a', '#ffffff'], ['치킨', '#ffcf3f', '#2a1a12'],
      ['편의점', '#3f9b4a', '#ffffff'], ['미용실', '#d86aa8', '#ffffff'], ['부동산', '#f4efe6', '#2a2a33'], ['찜질방', '#c86a2a', '#fff3d0'], ['당구장', '#2a6a4a', '#ffffff'],
      ['분식', '#ff8a3a', '#ffffff'], ['김밥', '#2a4a3a', '#ffd84a'], ['국밥', '#7a2a1e', '#ffe8b0'], ['냉면', '#2f6fd8', '#ffffff'], ['칼국수', '#f4efe6', '#b8262a'],
      ['설렁탕', '#fff3d0', '#2a1a12'], ['삼겹살', '#c8372d', '#ffe8b0'], ['갈비', '#5a1a2a', '#ffcf3f'], ['족발', '#e0a030', '#5a1a2a'], ['닭갈비', '#e8462c', '#ffd84a'],
      ['만두', '#f4efe6', '#c8372d'], ['빵집', '#b8823e', '#fff3d0'], ['떡집', '#f2a6b8', '#5a1a2a'], ['꽃집', '#d86aa8', '#fff3d0'], ['서점', '#2a3a6a', '#f4efe6'],
      ['문방구', '#ffd84a', '#2f4a9a'], ['안경', '#1e6a5a', '#ffffff'], ['세탁소', '#7fd1ff', '#1a2a5a'], ['사진관', '#2a2a33', '#ffffff'], ['철물점', '#4a4e5a', '#ffd84a'],
      ['정육점', '#b8262a', '#ffffff'], ['반찬', '#3f9b4a', '#fff3b0'], ['과일', '#ff8a3a', '#fff3d0'], ['한의원', '#5a3424', '#ffd9a0'], ['치과', '#7fd1ff', '#1a2a5a'],
      ['학원', '#2f4a9a', '#ffd84a'], ['태권도', '#f4f4f4', '#2f4a9a'], ['피아노', '#2a2a33', '#f4efe6'], ['독서실', '#2a4a3a', '#f4efe6'], ['은행', '#1a2a5a', '#ffffff'],
      ['열쇠', '#ffcf3f', '#b8262a'], ['구두수선', '#5a3a1e', '#ffe8b0'], ['옷수선', '#7a4ad8', '#ffffff'], ['도장', '#b8262a', '#fff3d0'], ['휴대폰', '#ff4a8a', '#ffffff'],
      ['네일', '#ff8ac0', '#5a1a2a'], ['헬스', '#2a2a33', '#ff5a3a'], ['요가', '#a8dc8a', '#2a4a3a'], ['볼링장', '#3a6fd8', '#ffd84a'], ['오락실', '#2a2a6a', '#7fffd0'],
      ['만화방', '#ffd84a', '#2a2a33'], ['빨래방', '#2f6fd8', '#fff3b0'], ['붕어빵', '#b8823e', '#ffffff'], ['호떡', '#c8641e', '#fff3d0'], ['순두부', '#e8462c', '#fff3d0'],
      ['비빔밥', '#3f9b4a', '#ffd84a'], ['짜장면', '#2a2a33', '#ff8a3a'], ['우동', '#f4efe6', '#2a3a6a'], ['라면', '#c8372d', '#ffd84a'], ['토스트', '#e8b83a', '#5a3424'],
      ['와플', '#ffe8b0', '#7a4a2a'], ['빙수', '#f4f4f4', '#2f6fd8'], ['찻집', '#3a5a3a', '#fff3b0'], ['도넛', '#f2a6b8', '#7a2a4a'], ['버거', '#e0a030', '#b8262a'],
      ['피자', '#2f6a3a', '#ffffff'], ['횟집', '#2a4a8a', '#ffffff'], ['해장국', '#7a2a1e', '#ffd84a'], ['감자탕', '#c86a2a', '#ffffff'], ['백반', '#f4efe6', '#2a4a3a'],
      ['죽집', '#fff3d0', '#7a4a2a'], ['닭강정', '#ff5a3a', '#fff3b0'], ['꽈배기', '#b8823e', '#2a1a12'], ['방앗간', '#6a4a2a', '#ffe8b0'], ['쌀집', '#f4efe6', '#5a3424'],
      ['생선', '#1e4a6a', '#ffffff'], ['야채', '#3fae5a', '#fff3b0'], ['슈퍼', '#e8462c', '#ffd84a'], ['마트', '#2f6fd8', '#ffd84a'], ['완구', '#3a6fd8', '#ffffff'],
      ['가구', '#6a4a2a', '#ffffff'], ['이불', '#f2a6b8', '#2a3a6a'], ['한복', '#7a2a4a', '#ffd9a0'], ['양복점', '#2a2a33', '#e8c84a'], ['신발', '#1e6a5a', '#ffd84a'],
      ['가방', '#5a3424', '#fff3d0'], ['시계', '#1a2a5a', '#e8c84a'], ['금은방', '#e8c84a', '#2a1a12'], ['동물병원', '#3fae5a', '#fff3d0'], ['목욕탕', '#2f6fd8', '#ffffff'],
      ['이발소', '#f4f4f4', '#b8262a'], ['탁구장', '#2a6a4a', '#ffd84a'], ['기원', '#3a2a1e', '#f4efe6'], ['미술학원', '#7a4ad8', '#ffd84a'], ['공방', '#c8641e', '#ffffff'],
      ['도자기', '#e8dcb0', '#2a4a8a'], ['악기', '#5a1a2a', '#ffcf3f'], ['음반', '#2a2a33', '#ff6aa8'], ['인쇄', '#f4efe6', '#2f6fd8'], ['수제비', '#e8b83a', '#2a1a12']];
  const WALLS = ['#b8604a', '#d8cbb0', '#e8e4da', '#a8a8a8', '#c9a27a', '#8a5a48', '#d0c8b8', '#9aa4ae'];
  const AWN = ['#c8372d', '#2f6fd8', '#3f9b4a', '#e0a030', '#7a4ad8', '#2a2a33'];
  // A row of shop houses on the ground line y0. hf(x) 0..1 scales the floor count (keep the middle low).
  // P: the street-view palette (P.n night, P.k(col) for the light of the hour).
  function seoulRow(g, W, y0, P, hf, seed) {
    const deck = SIGNS.slice(); for (let i = deck.length - 1; i > 0; i--) { const j = hash(seed + i, 7) % (i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    let di = 0; const next = (max) => { for (let t = 0; t < deck.length; t++) { const s = deck[(di + t) % deck.length]; if (textW(s[0]) + 6 <= max) { di = (di + t + 1) % deck.length; return s; } } return null; };
    const n = P.n, FL = 15, GF = 24;
    for (let x = -10, k = 0; x < W; k++) {
      const w = 46 + hash(seed, k) % 34, f = hf ? hf(x + w / 2) : 1, floors = Math.max(1, Math.round((1 + hash(seed + 1, k) % 5) * f));
      const wall = P.k(WALLS[hash(seed + 2, k) % WALLS.length]), wd = mix(wall, '#000000', .25), wl = mix(wall, '#ffffff', .18);
      const top = y0 - GF - floors * FL - 4;
      // body, side shadow, parapet
      px(g, x, top, wall, w, y0 - top); px(g, x, top, wd, 1, y0 - top); px(g, x + w - 2, top, mix(wall, '#000000', .12), 2, y0 - top);
      px(g, x - 1, top - 2, wl, w + 2, 2); px(g, x - 1, top, wd, w + 2, 1);
      for (let fl = 0; fl < floors; fl++) { const fy = y0 - GF - (fl + 1) * FL; px(g, x + 1, fy + FL - 1, wd, w - 3, 1);
        // windows: 2-3 per floor, a frame, a sill; lit at night, blinds by day
        const nw = w > 64 ? 3 : 2, ww = Math.floor((w - 8) / nw) - 4;
        for (let i = 0; i < nw; i++) { const wx = x + 5 + i * (ww + 4), lit = n ? hash(seed + wx, fy) % 10 < 6 : false, bl = hash(wx, fy + 3) % 3;
          px(g, wx - 1, fy + 2, mix(wall, '#000000', .45), ww + 2, 10); px(g, wx, fy + 3, lit ? '#ffd98a' : (n ? '#1e2438' : P.k('#7a9ab8')), ww, 8);
          if (!n && bl === 0) px(g, wx, fy + 3, P.k('#e8e4d8'), ww, 3); if (!n) px(g, wx + 1, fy + 3, P.k('#b8d0e4'), 2, 3);
          px(g, wx + (ww >> 1), fy + 3, mix(wall, '#000000', .45), 1, 8); px(g, wx - 1, fy + 12, wl, ww + 2, 1);
          if (hash(seed + 9, wx + fy) % 6 === 0) { px(g, wx + ww - 9, fy + 9, P.k('#e8e8e4'), 9, 6); px(g, wx + ww - 8, fy + 10, P.k('#9a9a9a'), 4, 4); px(g, wx + ww - 8, fy + 15, P.k('#5a5a5a'), 1, 1); } }   // air-con unit
      }
      // second-floor sign band (cram schools, clinics, PC rooms live upstairs)
      let up = false; if (floors >= 3 && hash(seed + 4, k) % 2 === 0) { const s = next(w - 8); if (s) { up = true; const sy = y0 - GF - 2 * FL + 1, sw = textW(s[0]) + 6; hsign(g, x + Math.round((w - sw) / 2), sy, s[0], s[1], s[2]); } }
      // shop front: glass, door, awning stripes, sign board
      const gy = y0 - GF; px(g, x + 1, gy, P.k('#3a3a40'), w - 3, GF);
      px(g, x + 3, gy + 9, n ? '#ffe6a8' : P.k('#8ab0c8'), w - 7, GF - 10); for (let i = x + 3; i < x + w - 4; i += 11) px(g, i, gy + 9, P.k('#3a3a40'), 1, GF - 10);
      { const dx = x + w - 15; px(g, dx, gy + 9, P.k('#2a2a30'), 9, GF - 9); px(g, dx + 1, gy + 10, n ? '#fff0c0' : P.k('#a8c8dc'), 7, GF - 11); }
      if (!n) px(g, x + 4, gy + 10, P.k('#d0e4f0'), 3, 4);
      const aw = AWN[hash(seed + 5, k) % AWN.length]; for (let i = 0; i < w - 3; i++) px(g, x + 1 + i, gy + 8, ((i >> 2) % 2) ? P.k(aw) : P.k('#f4f0e6'), 1, 3);
      const s = next(w - 6); if (s) { const sw = textW(s[0]) + 6; hsign(g, x + Math.round((w - sw) / 2), gy - 8, s[0], s[1], s[2]); }
      // a blade sign down the side of taller houses
      // (inside the house's own wall, never beside an upstairs sign, and ending above the shop sign)
      if (!up && floors >= 3 && hash(seed + 6, k) % 3 === 0) { const v = deck[(di + 5) % deck.length], room = Math.floor((gy - 12 - (top + 6) - 4) / 12);
        if ([...v[0]].length <= Math.min(3, room)) vsign(g, x + w - 17, top + 6, v[0], v[1], v[2]); }
      // rooftop: water tank, antenna, a few with a railing
      const r = hash(seed + 7, k) % 4;
      if (r === 0) { px(g, x + 6, top - 9, P.k('#3a8ad0'), 10, 7); px(g, x + 6, top - 9, P.k('#6aaae0'), 10, 1); px(g, x + 7, top - 2, P.k('#4a4e5a'), 1, 2); px(g, x + 14, top - 2, P.k('#4a4e5a'), 1, 2); }
      if (r === 1) { px(g, x + w - 10, top - 12, P.k('#5a5e68'), 1, 10); px(g, x + w - 14, top - 10, P.k('#5a5e68'), 9, 1); }
      if (r === 2) { for (let i = x; i < x + w; i += 4) px(g, i, top - 6, wd, 1, 4); px(g, x, top - 6, wd, w, 1); }
      x += w + (hash(seed + 8, k) % 4 === 0 ? 4 + hash(seed, k + 99) % 10 : 0);
    }
  }
  window.MeoShops = { seoulRow, text, hsign, textW, ready: () => document.fonts.load(FONT).then(() => textCache.clear()) };
})();
