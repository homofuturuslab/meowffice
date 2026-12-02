/* city.js — Nyan City: the pixel city title screen in front of the office. Exposes window.NyanCity.
 *
 * EN: The city appears first; tapping the Meowffice tower opens the office on top of it (the city stays behind,
 *     dimmed). Everything is drawn in code at a small "base" resolution and scaled up with integer factors where
 *     possible: the scene is fit to the viewport HEIGHT and centred on the tower; wider windows simply see more of
 *     the (procedurally generated) street. Static layers (buildings, sky) are drawn once to offscreen canvases; only
 *     a small animated pass (clouds, cars, walking cats, weather, tower windows) runs at ~10 fps, and it stops while
 *     the office is open, the tab is hidden, or with prefers-reduced-motion (then one frame a minute).
 *     Weather (optional): either the browser's location (only after the user allows it, rounded to 0.1° ≈ 10 km) or a
 *     fixed city is sent to Open-Meteo (no key) every 20 min; nothing else is sent anywhere. Debug: ?weather=rain,
 *     snow, clear, partly, overcast, fog, thunder and/or day, dawn, dusk, night (comma separated) force a look.
 *     Theme contract — a theme is ONE object in THEMES (manhattan, tokyo, seoul, paris, london, rome, la, chicago, and ocean =
 *     Aqua City under the sea with `water: true`; each is
 *     assembled by city() from the shared THEME KIT, so all share the tower, street and vehicle code):
 *       { id, name: {en, ko, ja}, place,                                          // place = the city's key in PLACES (weather)
 *         sky: { day: [top, bottom], dawn: [...], dusk: [...], night: [...] },   // sky gradient end colours
 *         palette(light) → colours object P for light = 'day' | 'eve' | 'night' (P.vacant = empty office window),
 *         drawFar(g, c), drawNear(g, c),                                         // static layers, back to front
 *         drawTower(g, c) → { box: {x, y, w, h}, door: {x, y}, slots: [{x, y, w, h}, …] }   // slots = agent windows
 *         drawStreet(g, c) → { lanes: [{y, dir}], walkY },                       // y = wheel line, dir ±1
 *         animate(g, c, t),                                                      // small per-frame extras (steam…)
 *         vehicles: [{ w, h, draw(g, night) }] }                                 // drawn facing right
 *     c (the context given to themes) holds W, H, GROUND, CX, light, cat (weather), P, rnd(i, j), and pixel helpers
 *     px(g, x, y, col, w, h), tri(g, cx, top, h, col), roof(g, x, y, w) (adds a snow cap while snowing), text(…).
 * KO: 도시가 먼저 뜨고, 가운데 냥피스 타워를 누르면 그 위로 사무실이 열린다(도시는 뒤에 어둡게 남는다). 전부 코드로 작은 "기본"
 *     해상도에 그리고 되도록 정수배로 키운다. 장면은 화면 높이에 맞추고 타워를 가운데에 둔다 — 창이 넓으면 (규칙으로 만든) 거리를
 *     더 보여 줄 뿐이다. 건물·하늘 같은 정적 층은 화면 밖 캔버스에 한 번 그리고, 구름·차·걷는 고양이·날씨·타워 창만 약 10fps 로
 *     움직인다. 사무실이 열렸거나 탭이 숨었거나 움직임 줄이기 설정이면 멈춘다(그때는 1분에 한 장).
 *     날씨(선택): 사용자가 허락했을 때만 브라우저 위치(0.1° ≈ 10km 로 반올림) 또는 고른 도시 좌표를 Open-Meteo(키 없음)에
 *     20분마다 보낸다. 그 밖에는 어디에도 아무것도 보내지 않는다. 시험용: ?weather=rain,snow,clear,partly,overcast,fog,thunder
 *     와 day,dawn,dusk,night 를 쉼표로 섞어 강제할 수 있다.
 *     테마 약속 — 테마 하나 = THEMES 안의 객체 하나(맨해튼·도쿄·서울·파리·런던·로마·LA·시카고). 모두 city() 가 공용 부품(THEME KIT)으로
 *     조립해 타워·거리·차 코드를 같이 쓴다. 모양은 위 EN 의 목록과 같다: 이름(en/ko/ja), place(PLACES 의 날씨 키), 하늘 끝
 *     색, palette(밝기), 먼 줄·가까운 줄·타워·거리 그리기(타워는 칸 slots 를, 거리는 차선을 돌려준다), animate, vehicles.
 * JA: 街が先に表示され、中央のニャフィス・タワーを押すとその上にオフィスが開く（街は後ろに暗く残る）。すべてコードで小さな「基本」
 *     解像度に描き、できるだけ整数倍で拡大する。画面の高さに合わせ、タワーを中央に置く — 横に広い画面では（規則で生成した）通りが
 *     多く見えるだけ。建物・空などの静的レイヤーは画面外キャンバスに一度だけ描き、雲・車・歩く猫・天気・タワーの窓だけを約 10fps
 *     で動かす。オフィスが開いている間、タブが隠れている間、動きを減らす設定の時は止まる（その時は 1 分に 1 枚）。
 *     天気（任意）: ユーザーが許可した時だけブラウザの位置（0.1° ≈ 10km に丸める）または選んだ都市の座標を Open-Meteo（キー不要）
 *     に 20 分ごとに送る。それ以外はどこにも何も送らない。テスト用: ?weather= に rain,snow,… と day,dawn,dusk,night を混ぜて指定。
 *     テーマの約束 — テーマ 1 つ = THEMES の中のオブジェクト 1 つ（マンハッタン・東京・ソウル・パリ・ロンドン・ローマ・LA・シカゴ）。
 *     すべて city() が共通部品（THEME KIT）で組み立て、タワー・通り・車のコードを共有する。形は上の EN の一覧と同じ。
 */
(function () {
  'use strict';
  const S = window.Sprites;
  const HD = 400;          // design height in base pixels; extra height becomes sky
  const STREET = 58;       // street band below the sidewalk line
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
  const rnd = (a, b) => hash(a, b) / 4294967296;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── Colour helpers
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = (r) => '#' + r.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, f) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * f)); };

  // ── Pixel helpers (shared with themes)
  const px = (g, x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const tri = (g, cx, top, h, col) => { for (let i = 0; i < h; i++) px(g, cx - i, top + i, col, 2 * i + 1, 1); };
  const disc = (g, cx, cy, r, col) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); px(g, cx - w, cy + dy, col, 2 * w + 1, 1); } };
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
  //     sign helpers, the Meowffice tower itself (one shape for every city, only its skin changes), the street, lamps,
  //     landmark shapes and vehicle sprites. A city theme only describes what makes it different.
  // KO: 모든 도시가 같이 쓰는 부품 — 팔레트, 타워에서 바깥으로 건물을 늘어놓는 반복기, 창·간판 도우미, 냥피스 타워(모양은 모든
  //     도시가 같고 옷만 바뀐다), 거리, 가로등, 랜드마크 모양, 차 그림. 도시 테마는 다른 점만 적는다.
  // JA: すべての都市で共有する部品 — パレット、タワーから外へ建物を並べる反復子、窓・看板の補助、ニャフィス・タワー（形は全都市共通で
  //     着せ替えだけ変わる）、通り、街灯、ランドマークの形、車のスプライト。都市テーマは違う所だけを書く。
  const THEMES = {};

  // Palette from a spec: '#fixed' | [day, night] | [[day, night], …] | fn(light). Unlisted keys get the shared defaults.
  // P.d(day, night) tints a one-off colour the same way.
  function palette(spec) {
    return (light) => {
      const night = light === 'night', eve = light === 'eve';
      const d = (c, n) => (night ? n : eve ? mix(mix(c, n, 0.55), '#6a3a5a', 0.18) : c);
      const res = (v) => (typeof v === 'function' ? v(light) : typeof v === 'string' ? v : typeof v[0] === 'string' ? d(v[0], v[1]) : v.map(res));
      const P = { light, lit: light !== 'day', night, d,
        farWin: night ? '#ffd76a' : eve ? '#ffe2a0' : '#e7eff6', glass: night ? '#3a3f66' : eve ? '#c9b6c8' : '#e9f0f6', glassLit: '#ffe08a',
        vacant: night ? '#2b3052' : eve ? '#b7a9be' : '#a9c0d6',
        walk: d('#c4c8d0', '#5a5a6e'), walkD: d('#a9aeb8', '#4a4a5c'), road: d('#7d828c', '#34343f'), roadD: d('#6e737c', '#2c2c36'),
        line: night ? '#d8d070' : '#f4ecc0', zebra: night ? '#8d8d9a' : '#eef0f2', lamp: night ? '#ffe9a0' : '#f4f4f4', iron: '#2a2a33',
        wall: d('#f3dcb5', '#dcc39b'), wallD: d('#d2b287', '#a88d68'), wallL: d('#fbe9cc', '#efd9b4') };
      for (const k in spec) P[k] = res(spec[k]);
      return P;
    };
  }
  const pane = (P, x, y) => (P.lit && hash(x, y) % 3 ? P.glassLit : P.glass);      // one office window, lit at random after dark
  const night = (c) => c.P.light === 'night';

  // Walk outward from the tower on both sides: fn(left, w, k, side, i, x) for each lot. o: start, margin, key(side, i), w(k, side, i), gap(k)
  function row(c, o, fn) {
    for (const side of [-1, 1]) {
      let x = o.start;
      for (let i = 0; x < c.W / 2 + o.margin; i++) {
        const k = o.key(side, i), w = o.w(k, side, i), left = side < 0 ? c.CX - x - w : c.CX + x;
        fn(left, w, k, side, i, x);
        x += w + o.gap(k, side, i);
      }
    }
  }
  // Distant skyline of towers with a dotted window grid. o: { w: [min, range], h: [min, range], seed, col, win, top(g, c, left, top, w, k, h) }
  function farRow(g, c, o) {
    const { P, GROUND } = c, col = o.col || P.far;
    row(c, { start: o.start ?? 8, margin: 40, key: (s, i) => s * 1000 + i + (o.seed || 0), w: (k) => o.w[0] + (hash(k, 1) % o.w[1]), gap: (k) => hash(k, 5) % (o.gap || 4) },
      (left, w, k, side, i, x) => {
        const h = o.h[0] + (hash(k, 2) % o.h[1]) - (x < 70 ? (o.dip ?? 20) : 0), top = GROUND - h;
        px(g, left, top, typeof col === 'function' ? col(k) : col, w, h);
        if (o.win !== false) for (let yy = top + 3; yy < GROUND - 2; yy += 4) for (let xx = left + 2; xx < left + w - 2; xx += 3)
          if (hash(xx, yy) % 100 < (P.lit ? 38 : 55)) px(g, xx, yy, o.winCol || P.farWin, 1, 2);
        if (o.top) o.top(g, c, left, top, w, k, h);
      });
  }
  // Near row of buildings (start 64 px out from the tower centre by default). draw(left, w, k, side, i)
  function nearRow(c, o, draw) {
    row(c, { start: o.start ?? 64, margin: 60, key: (s, i) => s * 77 + i * 3 + (o.seed || 0) * 1013, w: o.w, gap: o.gap || ((k) => (hash(k, 9) % 3 === 0 ? 8 : 1)) }, draw);
  }
  // Pixel line (for spokes, braces, cables).
  function line(g, x0, y0, x1, y1, col, w = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) px(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, col, w, 1);
  }

  // 5-row pixel letters (each string = one column, rows top→bottom) for crown bands and small shop signs
  const TINY = { M: ['11111', '01000', '00100', '01000', '11111'], E: ['11111', '10101', '10001'], O: ['01110', '10001', '01110'],
    W: ['11110', '00001', '00110', '00001', '11110'], F: ['11111', '10100', '10000'], I: ['10001', '11111', '10001'], C: ['01110', '10001', '10001'],
    B: ['11111', '10101', '01010'], Z: ['10011', '10101', '11001'], A: ['01111', '10100', '01111'], D: ['11111', '10001', '01110'],
    H: ['11111', '00100', '11111'], L: ['11111', '00001', '00001'], N: ['11111', '01000', '00100', '00010', '11111'], R: ['11111', '10100', '01011'],
    S: ['01001', '10101', '10010'], T: ['10000', '11111', '10000'], Y: ['11000', '00111', '11000'], P: ['11111', '10100', '01000'],
    K: ['11111', '00100', '11011'], U: ['11111', '00001', '11111'], Q: ['01110', '10001', '10011', '01111'], V: ['11100', '00011', '11100'], G: ['01110', '10001', '10111'], ' ': ['00000', '00000'],
    0: ['01110', '10001', '01110'], 1: ['01001', '11111', '00001'], 2: ['10011', '10101', '01001'], 3: ['10001', '10101', '01010'] };
  const tinyW = (str, s = 1) => [...str].reduce((w, ch) => w + ((TINY[ch] || ['']).length + 1) * s, -s);
  function tiny(g, str, x, y, col, s = 1) {
    for (const ch of str) { (TINY[ch] || []).forEach((colBits, i) => { for (let r = 0; r < 5; r++) if (colBits[r] === '1') px(g, x + i * s, y + r * s, col, s, s); }); x += ((TINY[ch] || ['']).length + 1) * s; }
  }
  // Small framed shop sign with TINY letters; returns its width. Vertical signs use the pixel font (Hangul / kana).
  function tsign(g, x, y, str, bg, fg, ink = '#2a1a12') {
    const w = tinyW(str) + 6; px(g, x, y, ink, w, 9); px(g, x + 1, y + 1, bg, w - 2, 7); tiny(g, str, x + 3, y + 2, fg); return w;
  }
  function vsign(g, x, y, str, bg, fg, ink = '#2a1a12') {
    const ch = [...str], h = ch.length * 12 + 4;
    px(g, x, y, ink, 13, h); px(g, x + 1, y + 1, bg, 11, h - 2);
    ch.forEach((s, i) => text(g, s, x + 7, y + 3 + i * 12, fg, { align: 'c' }));
    px(g, x + 12, y - 2, ink, 2, 2); px(g, x + 12, y + h, ink, 2, 2);
    return h;
  }
  // Pick a sign for building k from a list of [text, bg, fg] (or plain strings): the first one, starting at a hashed
  // place, whose size `measure(text)` is at most `max`. null when none fits. Real streets mix many kinds of shops.
  function pickSign(list, k, salt, measure, max) {
    for (let i = 0, n = list.length, at = hash(k, salt) % n; i < n; i++) { const it = list[(at + i) % n], str = Array.isArray(it) ? it[0] : it; if (measure(str) <= max) return it; }
    return null;
  }
  function hsign(g, x, y, str, bg, fg, ink = '#2a1a12') {
    const w = textW(str) + 6; px(g, x, y, ink, w, 15); px(g, x + 1, y + 1, bg, w - 2, 13); text(g, str, x + 3, y + 2, fg); return w;
  }

  // ── The Meowffice tower (same shape and hit box in every city). skin: colours, blade text, crown (cat / dog / zoo).
  // Podium, a tall shaft, two setbacks, an ear crown with a lit MEOWFFICE band, antenna, and a vertical blade sign.
  const CROWN = { cat: 'MEOWFFICE', dog: 'BOWFFICE', zoo: 'ZOOFFICE', dino: 'DINOFFICE', ocean: 'AQUAFFICE' };
  function tower(g, c, skin = {}) {
    const k = { sign: '#ffcf3f', ink: '#2a1a12', roofc: '#3b2a22', pink: '#f2a6b8', awning: '#c94f4f', stripe: '#f4efe6',
      signHi: '#fff3b0', signLo: '#e0a820', blade: '#d94f4f', bladeDot: '#ffe9a0', bladeInk: '#fff3d0', antenna: '#6a6a78', ...skin };
    const { P, GROUND, CX } = c, INK = k.ink, ROOFC = k.roofc;
    const pod = { w: 92, h: 30 }, sh = { w: 72, top: GROUND - 186 }, s1 = { w: 60, top: GROUND - 214 }, s2 = { w: 48, top: GROUND - 242 };
    const L = (w) => CX - (w >> 1);
    px(g, L(sh.w), sh.top, P.wall, sh.w, GROUND - sh.top);
    px(g, L(sh.w), sh.top, P.wallL, 3, GROUND - sh.top); px(g, L(sh.w) + sh.w - 3, sh.top, P.wallD, 3, GROUND - sh.top);
    px(g, L(s1.w), s1.top, P.wall, s1.w, sh.top - s1.top); px(g, L(s1.w) + s1.w - 3, s1.top, P.wallD, 3, sh.top - s1.top);
    px(g, L(sh.w) - 1, sh.top, P.wallD, sh.w + 2, 2); c.roof(g, L(sh.w) - 1, sh.top, sh.w + 2);
    px(g, L(s2.w), s2.top, P.wall, s2.w, s1.top - s2.top); px(g, L(s1.w) - 1, s1.top, P.wallD, s1.w + 2, 2); c.roof(g, L(s1.w) - 1, s1.top, s1.w + 2);
    // ears (cat: pointed, dog: floppy flaps hanging off the crown sides, zoo: round bear ears) + crown line + antenna
    // with beacon (beacon blinks in animate)
    const earL = L(s2.w) + 8, earR = L(s2.w) + s2.w - 9, sp = c.species || 'cat';
    if (sp === 'dog') {
      const FLAP = '#a8683a', FLAPD = '#8a5228';
      for (const [x0, dir] of [[L(s2.w) - 11, -1], [L(s2.w) + s2.w - 1, 1]]) {
        for (let r = 0; r < 26; r++) {
          const cut = r > 21 ? (r - 21) * 2 - (r === 22 ? 1 : 0) : 0, x = x0 + (dir < 0 ? cut >> 1 : 0) + (r < 3 ? (dir < 0 ? 3 - r : 0) : 0);
          const w = 12 - cut - (r < 3 ? 3 - r : 0);
          px(g, x, s2.top - 4 + r, ROOFC, w, 1);
          if (r > 0 && r < 25 && w > 2) { px(g, x + 1, s2.top - 4 + r, FLAP, w - 2, 1); px(g, dir < 0 ? x + 1 : x + w - 3, s2.top - 4 + r, FLAPD, 2, 1); }
        }
      }
      // a rounded head-top dome between the flaps
      for (let r = 0; r < 6; r++) { const w = s2.w - 10 - (r < 3 ? (3 - r) * 6 : 0); px(g, CX - (w >> 1), s2.top - 6 + r, ROOFC, w, 1); }
    } else if (sp === 'dino') {        // three stegosaurus plates along the crown
      for (const [dx, h] of [[-15, 11], [0, 16], [15, 11]]) { tri(g, CX + dx, s2.top - h, h, ROOFC); tri(g, CX + dx, s2.top - h + 4, h - 5, '#f2864a'); }
    } else if (sp === 'ocean') {       // a dorsal fin
      for (let r = 0; r < 18; r++) { const right = CX + 8 + Math.round(r * 0.2), left = CX + 8 - Math.round(r * 1.15); px(g, left, s2.top - 18 + r, ROOFC, right - left + 1, 1); if (r > 3) px(g, left + 2, s2.top - 18 + r, '#7f95a8', Math.max(1, right - left - 3), 1); }
    } else if (sp === 'zoo') {
      disc(g, earL, s2.top - 5, 8, ROOFC); disc(g, earR, s2.top - 5, 8, ROOFC);
      disc(g, earL, s2.top - 5, 4, '#d2ad84'); disc(g, earR, s2.top - 5, 4, '#d2ad84');
    } else {
      tri(g, earL, s2.top - 15, 15, ROOFC); tri(g, earR, s2.top - 15, 15, ROOFC);
      tri(g, earL, s2.top - 9, 8, k.pink); tri(g, earR, s2.top - 9, 8, k.pink);
    }
    px(g, L(s2.w) - 1, s2.top - 1, ROOFC, s2.w + 2, 3); c.roof(g, L(s2.w) - 1, s2.top - 1, s2.w + 2);
    px(g, CX - 1, s2.top - 48, k.antenna, 2, 47); px(g, CX - 2, s2.top - 30, k.antenna, 4, 2); px(g, CX - 3, s2.top - 18, k.antenna, 6, 2);
    // crown sign band
    const by = s2.top + 7, bw = s2.w - 4;
    px(g, L(bw), by, INK, bw, 11); px(g, L(bw) + 1, by + 1, k.sign, bw - 2, 9);
    for (let q = L(bw) + 2; q < L(bw) + bw - 2; q += 3) { px(g, q, by + 1, k.signHi); px(g, q + 1, by + 9, k.signLo); }
    const crown = CROWN[sp] || CROWN.cat;
    tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK);
    for (let q = 0; q < 3; q++) px(g, L(s2.w) + 6 + q * 14, s2.top + 21, P.lit ? '#ffe08a' : P.vacant, 6, 3);
    // art-deco piers on the shaft and window slots
    const slots = [], cols = 5, ww = 8, wh = 6, gap = 4, x0 = CX - ((cols * ww + (cols - 1) * gap) >> 1);
    for (let q = 1; q < cols; q++) px(g, x0 + q * (ww + gap) - 3, sh.top + 4, P.wallD, 2, GROUND - pod.h - sh.top - 6);
    for (let y = sh.top + 6; y + wh <= GROUND - pod.h - 4; y += wh + 4) {
      for (let q = 0; q < cols; q++) { const x = x0 + q * (ww + gap); px(g, x - 1, y + wh, P.wallD, ww + 2, 1); slots.push({ x, y, w: ww, h: wh }); }
    }
    // setback windows (decor)
    for (let y = s1.top + 6; y < sh.top - 4; y += 9) for (let q = 0; q < 4; q++) px(g, L(s1.w) + 7 + q * 12, y, P.lit ? (hash(q, y) % 2 ? P.glassLit : P.vacant) : P.vacant, 8, 5);
    // podium: lobby with display windows, an awning and a revolving door
    const pl = L(pod.w), pt = GROUND - pod.h;
    px(g, pl, pt, P.wallD, pod.w, pod.h); px(g, pl - 1, pt, ROOFC, pod.w + 2, 3);
    for (const side of [0, 1]) for (let q = 0; q < 2; q++) {
      const x = side ? CX + 24 + q * 10 : CX - 42 + q * 10;
      px(g, x, pt + 8, INK, 9, 16); px(g, x + 1, pt + 9, P.lit ? '#ffe08a' : '#cfe3f5', 7, 14);
    }
    px(g, CX - 22, pt + 4, k.awning, 44, 5); for (let q = 0; q < 44; q += 6) px(g, CX - 22 + q, pt + 9, k.stripe, 3, 2);
    px(g, CX - 16, pt + 11, INK, 32, GROUND - pt - 11);
    const door = { x: CX, y: pt + 11 };
    // blade sign (vertical) on the left edge of the shaft: the localized name, or the city's own (Seoul 냥피스, Tokyo ニャフィス)
    // a city's own-language blade (Tokyo ニャフィス, Seoul 냥피스) follows the office animals too
    const BLADE = { 'ニャフィス': { dog: 'ワンフィス', zoo: 'ズーフィス', dino: 'ダイノフィス', ocean: 'アクアフィス' }, '냥피스': { dog: '멍피스', zoo: '쥬피스', dino: '디노피스', ocean: '아쿠아피스' } };
    const name = (k.bladeText && ((BLADE[k.bladeText] || {})[sp] || k.bladeText)) || c.blade || 'MEOW', chars = [...name];
    const bx = L(sh.w) - 9, bt = sh.top + 18, bh = chars.length * 13 + 5;
    px(g, bx, bt, INK, 15, bh); px(g, bx + 1, bt + 1, k.blade, 13, bh - 2);
    for (let q = bt + 2; q < bt + bh - 2; q += 3) { px(g, bx + 1, q, k.bladeDot); px(g, bx + 13, q, k.bladeDot); }
    chars.forEach((ch, i) => text(g, ch, bx + 8, bt + 4 + i * 13, k.bladeInk, { align: 'c' }));
    px(g, bx + 13, bt - 3, INK, 3, 2); px(g, bx + 13, bt + bh + 1, INK, 3, 2);
    if (k.extra) k.extra(g, c, { L, sh, s1, s2, pod, slots, door, blade: { x: bx, y: bt, h: bh } });   // per-theme dressing (Aqua City: dome, coral)
    return { box: { x: L(pod.w) - 6, y: s2.top - 48, w: pod.w + 12, h: GROUND - (s2.top - 48) }, door, slots, beacon: { x: CX - 1, y: s2.top - 50 } };
  }
  const beacon = (g, c, t) => { if (Math.floor(t * 1.5) % 2 === 0) { const b = c.layout.beacon; px(g, b.x, b.y, '#ff4a3a', 2, 2); } };
  // The tower's shaft spans CX ± 36: things that pass "behind" it (trains) are clipped to the rest of the screen.
  function behindTower(g, c, draw) {
    g.save(); g.beginPath(); g.rect(0, 0, c.CX - 36, c.H); g.rect(c.CX + 36, 0, c.W, c.H); g.clip(); draw(); g.restore();
  }

  // ── Street: sidewalk, kerb, road, centre line, lane dashes and the zebra crossing in front of the lobby.
  // o: { slab, tactile, cobble, centre: 'double'|'dash'|'solid', edge, zigzag, leftHand, manholes, furniture(g, c) }
  function streetBase(g, c, o = {}) {
    const { P, GROUND, CX, W, H } = c, slab = o.slab || 8;
    px(g, 0, GROUND, P.walk, W, 6);
    for (let x = (CX % slab); x < W; x += slab) px(g, x, GROUND, P.walkD, 1, 6);
    if (o.tactile) { px(g, 0, GROUND + 2, o.tactile, W, 2); for (let x = CX % 3; x < W; x += 3) px(g, x, GROUND + 2, mix(o.tactile, '#000000', 0.2)); }
    px(g, 0, GROUND + 6, o.kerb || P.roadD, W, 1);
    px(g, 0, GROUND + 7, P.road, W, H - GROUND - 7);
    if (o.cobble) for (let y = GROUND + 8, b = 0; y < H; y += 3, b++) {
      px(g, 0, y, P.roadD, W, 1);
      for (let x = (CX % 4) + (b % 2) * 2; x < W; x += 4) px(g, x, y + 1, P.roadD, 1, 2);
    }
    const mid = o.centre || 'double';
    if (mid === 'double') { px(g, 0, GROUND + 28, P.line, W, 1); px(g, 0, GROUND + 30, P.line, W, 1); }
    else if (mid === 'dash') for (let x = (CX % 20) - 20; x < W; x += 20) px(g, x, GROUND + 29, P.zebra, 11, 1);
    else if (mid === 'solid') px(g, 0, GROUND + 29, P.zebra, W, 1);
    if (o.lanes !== false) for (let x = (CX % 22) - 22; x < W; x += 22) { px(g, x, GROUND + 18, P.zebra, 10, 1); px(g, x + 11, GROUND + 40, P.zebra, 10, 1); }
    if (o.edge) px(g, 0, GROUND + 9, P.zebra, W, 1);
    if (o.zigzag) for (const s of [-1, 1]) for (let q = 0; q < 56; q++) {
      const x = s < 0 ? CX - 34 - q : CX + 34 + q, dy = (q % 6 < 3 ? q % 3 : 2 - (q % 3));
      px(g, x, GROUND + 9 + dy, P.zebra); px(g, x, GROUND + 27 + dy, P.zebra);
    }
    for (let q = -4; q <= 4; q++) px(g, CX + q * 7 - 2, GROUND + 8, P.zebra, 4, H - GROUND - 10 > 46 ? 46 : H - GROUND - 10);
    if (o.furniture) o.furniture(g, c);
    const L = o.leftHand;   // Tokyo, London: the near lane runs left
    return { lanes: [{ y: GROUND + 24, dir: L ? 1 : -1 }, { y: GROUND + 46, dir: L ? -1 : 1 }], walkY: GROUND + 4, manholes: o.manholes || [] };
  }
  // Lamps every `step` px from 140 px out (beyond the tower plaza), on both sides.
  function lamps(g, c, draw, step = 120, first = 140) {
    for (let x = c.CX - first; x > -10; x -= step) draw(g, c, x);
    for (let x = c.CX + first; x < c.W + 10; x += step) draw(g, c, x);
  }
  const glow = (g, c, x, y, w, h) => { if (night(c)) { g.fillStyle = '#ffe9a022'; g.fillRect(x, y, w, h); } };
  const LAMP = {
    nyc(g, c, x) { const { P, GROUND } = c; px(g, x, GROUND - 26, P.iron, 2, 26); px(g, x - 4, GROUND - 28, P.iron, 10, 3); px(g, x - 3, GROUND - 25, P.lamp, 8, 2); glow(g, c, x - 9, GROUND - 23, 20, 23); },
    pair(g, c, x, col = '#2e3a32') {   // Paris / Rome: cast-iron post with two lanterns
      const { P, GROUND } = c; px(g, x, GROUND - 24, col, 2, 24); px(g, x - 1, GROUND - 4, col, 4, 4); px(g, x - 5, GROUND - 22, col, 12, 1);
      for (const lx of [x - 6, x + 5]) { px(g, lx, GROUND - 27, col, 3, 5); px(g, lx + 1, GROUND - 26, P.lamp, 1, 3); px(g, lx, GROUND - 28, col, 3, 1); }
      glow(g, c, x - 11, GROUND - 22, 24, 22);
    },
    lantern(g, c, x) {   // London: black post with one lantern
      const { P, GROUND } = c; px(g, x, GROUND - 24, P.iron, 2, 24); px(g, x - 1, GROUND - 3, P.iron, 4, 3);
      px(g, x - 2, GROUND - 31, P.iron, 6, 7); px(g, x - 1, GROUND - 30, P.lamp, 4, 5); px(g, x - 1, GROUND - 33, P.iron, 4, 2); px(g, x, GROUND - 34, P.iron, 2, 1);
      glow(g, c, x - 9, GROUND - 26, 20, 26);
    },
    arm(g, c, x) {   // Tokyo / Seoul / LA: tall modern pole leaning over the road
      const { P, GROUND } = c, col = P.d('#8a909a', '#4a4e5c');
      px(g, x, GROUND - 36, col, 2, 36); px(g, x + 1, GROUND - 37, col, 7, 1); px(g, x + 6, GROUND - 36, P.lamp, 4, 2);
      glow(g, c, x, GROUND - 34, 16, 34);
    },
  };

  // ── Vehicles (drawn facing right, wheels on the bottom row)
  const wheel = (g, x, y) => { px(g, x, y, '#1e1e24', 5, 4); px(g, x + 2, y + 1, '#8a8a94', 1, 1); };
  const lights = (g, w, y, nt, h = 2) => { px(g, w - 1, y, nt ? '#fff6c8' : '#f4f4f4', 1, h); px(g, 0, y, '#d8352a', 1, h); };
  const winC = (nt) => (nt ? '#ffe08a' : '#bfe3f7');
  function sedan(g, nt, body, roof, oy = 0) {
    px(g, 5, oy, roof, 12, 4); px(g, 7, oy + 1, winC(nt), 4, 3); px(g, 12, oy + 1, winC(nt), 4, 3);
    px(g, 0, oy + 4, body, 24, 5); px(g, 0, oy + 7, mix(body, '#000000', 0.3), 24, 1); wheel(g, 3, oy + 8); wheel(g, 16, oy + 8);
    lights(g, 24, oy + 5, nt);
  }
  const VEH = {
    car: (body, roof) => ({ w: 24, h: 11, draw(g, nt) { sedan(g, nt, body, roof); } }),
    taxi: (body, roof, sign) => ({ w: 24, h: 13, draw(g, nt) { px(g, 9, 0, '#2a1a12', 6, 2); px(g, 10, 0, nt ? '#fff3a0' : sign, 4, 1); sedan(g, nt, body, roof, 2); } }),
    bus: (body, stripe, w = 48, win) => ({ w, h: 19, draw(g, nt) {
      px(g, 0, 0, body, w, 14); px(g, 0, 10, stripe, w, 3); px(g, 0, 0, mix(body, '#000000', 0.12), w, 1);
      for (let q = 3; q < w - 4; q += 7) px(g, q, 3, nt ? '#ffe08a' : (win || '#9fc8e8'), 5, 5);
      px(g, w - 4, 3, nt ? '#ffe08a' : (win || '#9fc8e8'), 4, 7); wheel(g, 5, 14); wheel(g, w - 12, 14);
      px(g, w - 1, 11, nt ? '#fff6c8' : '#f4f4f4', 1, 2);
    } }),
    decker: (body) => ({ w: 46, h: 27, draw(g, nt) {   // London double-decker
      px(g, 1, 0, body, 44, 1); px(g, 0, 1, body, 46, 22); px(g, 0, 11, '#f2e6c8', 46, 2); px(g, 0, 21, mix(body, '#000000', 0.3), 46, 1);
      for (let q = 3; q < 40; q += 6) { px(g, q, 3, winC(nt), 5, 5); px(g, q, 14, winC(nt), 5, 5); }
      px(g, 41, 3, winC(nt), 4, 5); px(g, 41, 14, winC(nt), 4, 7); px(g, 36, 14, '#2a2a33', 4, 8);
      wheel(g, 5, 23); wheel(g, 34, 23); px(g, 45, 18, nt ? '#fff6c8' : '#f4f4f4', 1, 2); px(g, 0, 18, '#d8352a', 1, 2);
    } }),
    cab: (body) => ({ w: 24, h: 13, draw(g, nt) {     // London black cab: tall rounded roof, amber TAXI light
      px(g, 11, 0, nt ? '#ffd040' : '#e8a020', 3, 1); px(g, 5, 1, body, 14, 1); px(g, 4, 2, body, 16, 4);
      px(g, 6, 2, winC(nt), 4, 3); px(g, 11, 2, winC(nt), 4, 3); px(g, 16, 2, winC(nt), 3, 3);
      px(g, 0, 6, body, 24, 5); px(g, 0, 5, body, 4, 1); px(g, 20, 5, body, 4, 1); px(g, 1, 8, '#9a9aa4', 22, 1);
      wheel(g, 3, 10); wheel(g, 16, 10); lights(g, 24, 7, nt);
    } }),
    tall: (body, roof, sign) => ({ w: 24, h: 14, draw(g, nt) {   // boxy tall taxi with a roof lamp (Tokyo)
      px(g, 11, 0, sign, 3, 2); px(g, 4, 2, roof, 15, 1); px(g, 3, 3, body, 18, 4);
      px(g, 5, 3, winC(nt), 6, 3); px(g, 12, 3, winC(nt), 6, 3); px(g, 0, 7, body, 24, 5); px(g, 0, 10, mix(body, '#000000', 0.3), 24, 1);
      px(g, 2, 8, '#e8c84a', 20, 1); wheel(g, 3, 11); wheel(g, 16, 11); lights(g, 24, 8, nt);
    } }),
    mini: (body) => ({ w: 18, h: 10, draw(g, nt) {    // tiny round city car (Rome, Paris, Tokyo kei)
      px(g, 5, 0, body, 8, 1); px(g, 4, 1, body, 10, 3); px(g, 5, 1, winC(nt), 3, 2); px(g, 9, 1, winC(nt), 4, 2);
      px(g, 1, 4, body, 16, 3); px(g, 0, 5, body, 18, 2); px(g, 0, 6, mix(body, '#000000', 0.25), 18, 1);
      px(g, 2, 7, '#1e1e24', 4, 3); px(g, 12, 7, '#1e1e24', 4, 3); lights(g, 18, 4, nt, 1);
    } }),
    deux: (body) => ({ w: 22, h: 12, draw(g, nt) {    // Paris "umbrella" car: arched roof, separate fenders
      px(g, 6, 0, body, 9, 1); px(g, 4, 1, body, 13, 1); px(g, 3, 2, body, 15, 3); px(g, 5, 2, winC(nt), 4, 3); px(g, 10, 2, winC(nt), 4, 3);
      for (let q = 6; q < 15; q += 2) px(g, q, 0, mix(body, '#000000', 0.2), 1, 1);
      px(g, 1, 5, body, 20, 3); px(g, 0, 6, body, 22, 2); px(g, 1, 7, mix(body, '#000000', 0.25), 6, 2); px(g, 15, 7, mix(body, '#000000', 0.25), 6, 2);
      wheel(g, 2, 8); wheel(g, 15, 8); px(g, 21, 5, nt ? '#fff6c8' : '#f4f4f4', 1, 1); px(g, 0, 6, '#d8352a', 1, 1);
    } }),
    scooter: (body, seat = '#5a3a28', box) => ({ w: 16, h: 12, draw(g, nt) {   // Vespa-like scooter, optional delivery box
      if (box) { px(g, 0, 0, box, 7, 6); px(g, 1, 1, mix(box, '#ffffff', 0.3), 5, 1); }
      px(g, 13, 1, '#2a2a33', 3, 1); px(g, 12, 2, body, 2, 6); px(g, 4, 5, seat, 7, 1);
      px(g, 2, 6, body, 8, 3); px(g, 1, 7, body, 2, 2); px(g, 6, 8, body, 7, 1);
      px(g, 1, 9, '#1e1e24', 4, 3); px(g, 11, 9, '#1e1e24', 4, 3); px(g, 2, 10, '#8a8a94', 1, 1); px(g, 12, 10, '#8a8a94', 1, 1);
      px(g, 14, 3, nt ? '#fff6c8' : '#f4f4f4', 1, 1); px(g, 1, 6, '#d8352a', 1, 1);
    } }),
    kei: (body) => ({ w: 22, h: 11, draw(g, nt) {      // Japanese mini truck: cab in front, flat bed behind
      px(g, 14, 0, body, 8, 8); px(g, 16, 1, winC(nt), 5, 3); px(g, 0, 4, body, 14, 1); px(g, 0, 4, body, 1, 4);
      px(g, 0, 7, body, 22, 1); px(g, 0, 5, mix(body, '#000000', 0.15), 14, 2); px(g, 0, 8, mix(body, '#000000', 0.3), 22, 1);
      wheel(g, 2, 7); wheel(g, 15, 7); lights(g, 22, 5, nt);
    } }),
    van: (body, stripe) => ({ w: 28, h: 15, draw(g, nt) {
      px(g, 0, 0, body, 22, 11); px(g, 22, 3, body, 6, 8); px(g, 23, 4, winC(nt), 3, 3); px(g, 0, 0, mix(body, '#000000', 0.1), 22, 1);
      if (stripe) px(g, 0, 6, stripe, 28, 2); px(g, 0, 10, mix(body, '#000000', 0.3), 28, 1);
      wheel(g, 3, 11); wheel(g, 20, 11); lights(g, 28, 8, nt);
    } }),
    pickup: (body) => ({ w: 28, h: 12, draw(g, nt) {
      px(g, 13, 0, body, 9, 5); px(g, 15, 1, winC(nt), 5, 3); px(g, 0, 4, body, 13, 1);
      px(g, 0, 5, body, 28, 4); px(g, 0, 7, mix(body, '#000000', 0.3), 28, 1); px(g, 26, 5, '#d8d8d8', 2, 1);
      wheel(g, 3, 8); wheel(g, 20, 8); lights(g, 28, 5, nt);
    } }),
    convertible: (body, cat = '#e8a85a') => ({ w: 28, h: 10, draw(g, nt) {   // open top with a cat driver's ears
      px(g, 10, 0, cat, 1, 1); px(g, 13, 0, cat, 1, 1); px(g, 10, 1, cat, 4, 3); px(g, 17, 1, '#2a2a33', 1, 3); px(g, 18, 1, winC(nt), 1, 2);
      px(g, 0, 3, body, 6, 1); px(g, 0, 4, body, 28, 3); px(g, 0, 6, mix(body, '#000000', 0.3), 28, 1); px(g, 3, 4, '#f4f4f4', 22, 1);
      wheel(g, 3, 6); wheel(g, 20, 6); lights(g, 28, 4, nt);
    } }),
  };

  // Theme assembly: shared tower / animate defaults around the per-city parts.
  function city(spec) {
    return { ...spec, palette: palette(spec.pal), drawTower: (g, c) => tower(g, c, spec.skin), animate: (g, c, t) => { if (spec.anim) spec.anim(g, c, t); beacon(g, c, t); } };
  }

  // ── Landmark & prop shapes (original pixel interpretations; each takes the palette P for day / night tints)
  // Curved lattice tower with an arch between the legs and three platforms (Paris). pts collects pixels for the night sparkle.
  function eiffel(g, P, cx, base, H, pts) {
    const col = P.night ? '#e8a838' : P.d('#7d5d42', '#e8a838'), dk = P.night ? '#a8682a' : P.d('#5a4232', '#a8682a');
    const hw = (t) => 1 + 27 * Math.pow(1 - t, 2.6);
    for (let y = 0; y < H; y++) {
      const t = y / H, w = Math.round(hw(t)), yy = base - y;
      let open = 0;
      if (t < 0.17) open = Math.round((w - Math.max(3, w * 0.34)) * Math.sqrt(Math.max(0, 1 - Math.pow(t / 0.17, 2.4))));
      else if (t > 0.2 && t < 0.39) open = Math.round(w * 0.4);
      if (open > 0) { px(g, cx - w, yy, col, w - open, 1); px(g, cx + open + 1, yy, col, w - open, 1); } else px(g, cx - w, yy, col, 2 * w + 1, 1);
      if (w > 2) for (let x = cx - w + 1; x < cx + w; x++) if (Math.abs(x - cx) > open && ((x - cx + y) % 4 === 0 || (cx - x + y) % 4 === 0)) px(g, x, yy, dk);
      if (pts && y % 3 === 0) { const off = open + 1 + (hash(y, 11) % Math.max(1, w - open)); pts.push([cx + (y % 2 ? off : -off), yy]); }
    }
    const deck = (t, ext, rows) => { const y = Math.round(base - t * H), w = Math.round(hw(t)) + ext; px(g, cx - w, y - rows + 1, col, 2 * w + 1, rows); px(g, cx - w, y + 1, dk, 2 * w + 1, 1); };
    deck(0.17, 3, 3); deck(0.39, 2, 2); deck(0.86, 1, 2);
    px(g, cx, base - H - 8, col, 1, 8);
  }
  // Red-and-white lattice broadcast tower with two observation decks (Tokyo).
  function redTower(g, P, cx, base, H) {
    const R = P.night ? '#ff8a3a' : P.d('#e8462c', '#ff8a3a'), Wh = P.night ? '#ffe2b0' : P.d('#f6f1ea', '#ffe2b0'), dk = P.night ? '#c0501a' : P.d('#b5321c', '#a83a1a');
    const hw = (t) => 0.6 + 22 * Math.pow(1 - t, 2.0);
    for (let y = 0; y < H * 0.86; y++) {
      const t = y / H, w = Math.round(hw(t)), yy = base - y, col = t < 0.37 ? R : Math.floor((t - 0.37) * 26) % 2 ? Wh : R;
      let open = 0;
      if (t < 0.12) open = Math.round((w - Math.max(3, w * 0.3)) * Math.sqrt(Math.max(0, 1 - Math.pow(t / 0.12, 2.4))));
      else if (t > 0.14 && t < 0.34) open = Math.round(w * 0.36);
      if (open > 0) { px(g, cx - w, yy, col, w - open, 1); px(g, cx + open + 1, yy, col, w - open, 1); } else px(g, cx - w, yy, col, 2 * w + 1, 1);
      if (w > 2 && col === R) for (let x = cx - w + 1; x < cx + w; x++) if (Math.abs(x - cx) > open && ((x - cx + y) % 4 === 0 || (cx - x + y) % 4 === 0)) px(g, x, yy, dk);
    }
    const deck = (t, ext, rows) => {
      const y = Math.round(base - t * H), w = Math.round(hw(t)) + ext;
      px(g, cx - w, y - rows, Wh, 2 * w + 1, rows); px(g, cx - w + 1, y - rows + 2, P.lit ? '#fff0b0' : '#7a8aa0', 2 * w - 1, 2); px(g, cx - w, y, R, 2 * w + 1, 1);
    };
    deck(0.37, 4, 7); deck(0.7, 3, 4);
    for (let y = Math.round(H * 0.86); y < H + 6; y++) px(g, cx, base - y, Math.floor(y / 5) % 2 ? Wh : R, 1, 1);
  }
  // Very tall slender lattice spire with two ring decks (Tokyo).
  function spire(g, P, cx, base, H) {
    const c1 = P.night ? '#4060b0' : P.d('#e8eef5', '#4060b0'), c2 = P.night ? '#2c4488' : P.d('#b8c8da', '#2c4488'), litC = P.night ? '#a8d4ff' : '#5a6a84';
    for (let y = 0; y < H; y++) {
      const t = y / H, yy = base - y;
      const w = t < 0.6 ? Math.round(6.5 - 4 * (t / 0.6)) : t < 0.86 ? 2 : 0;
      px(g, cx - w, yy, c1, 2 * w + 1, 1);
      if (w >= 2) { px(g, cx + 1, yy, c2, w, 1); if (y % 6 === 0) px(g, cx - w, yy, c2, 2 * w + 1, 1); }
      if (P.night && w >= 1 && y % 2 === 0) px(g, cx, yy, litC);
    }
    const deck = (t, w, rows) => { const y = Math.round(base - t * H); px(g, cx - w, y - rows, c1, 2 * w + 1, rows); px(g, cx + 1, y - rows, c2, w, rows); px(g, cx - w + 1, y - rows + 2, litC, 2 * w - 1, 2); px(g, cx - w, y, c2, 2 * w + 1, 1); };
    deck(0.6, 7, 7); deck(0.8, 4, 4);
  }
  // Snow-capped volcano in the far distance (Tokyo, wide screens only).
  function volcano(g, P, cx, base, Hm) {
    const col = P.d('#9fb4d2', '#2a3468'), sh = P.d('#8da4c6', '#242d5e'), snow = P.d('#f6f9ff', '#a4aed8');
    for (let y = 0; y < Hm; y++) {
      const hw = Math.round(7 + y * 1.4 + Math.pow(y / Hm, 2) * Hm * 1.3), yy = base - Hm + y;
      px(g, cx - hw, yy, col, hw, 1); px(g, cx, yy, sh, hw + 1, 1);
      if (y < Hm * 0.45) for (let x = cx - hw; x <= cx + hw; x++) {
        const lim = Hm * 0.26 + Math.sin((x - cx) * 0.45) * 5 + (hash(x, 77) % 4) - (Math.abs(x - cx) / hw) * 4;
        if (y < lim) px(g, x, yy, x > cx ? mix(snow, sh, 0.25) : snow);
      }
    }
  }
  // Rounded hill with tree texture; returns its top y (Seoul, Paris).
  function hill(g, cx, base, R, Hh, col, dot) {
    for (let dx = -R; dx <= R; dx++) {
      const u = dx / R, h = Math.round(Hh * Math.pow(Math.max(0, 1 - u * u), 0.55)); if (h <= 0) continue;
      px(g, cx + dx, base - h, col, 1, h);
      if (dot) for (let yy = base - h + 1 + (hash(dx, 3) % 3); yy < base; yy += 3 + (hash(dx, yy) % 3)) px(g, cx + dx, yy, dot);
    }
    return base - Hh;
  }
  // Mountain ridge across the whole width, anchored to the tower so it doesn't shift with window width.
  function ridge(g, c, base, amp, col, seed, dot) {
    const tops = [];
    for (let x = 0; x < c.W; x++) {
      const u = x - c.CX, h = Math.round(amp * (0.55 + 0.25 * Math.sin(u * 0.021 + seed) + 0.15 * Math.sin(u * 0.057 + seed * 2) + 0.06 * Math.sin(u * 0.17 + seed)));
      px(g, x, base - h, col, 1, h + 1); tops.push(base - h);
      if (dot && hash(x, 5) % 3 === 0) px(g, x, base - h + 2 + (hash(x, 6) % Math.max(1, h - 2)), dot);
    }
    return tops;
  }
  // Drum + ribbed dome + lantern (Rome, London). Returns the top y.
  function dome(g, P, cx, y0, r, o = {}) {
    const st = o.stone || P.d('#e6d6b4', '#7c7464'), sd = o.stoneD || P.d('#c2ae88', '#5c5648'), lead = o.lead || P.d('#93a6b0', '#3c4a62'), leadL = o.leadL || P.d('#b9c9d0', '#4e5e78');
    const dh = 9;
    px(g, cx - r - 2, y0 - dh, st, 2 * r + 5, dh); px(g, cx - r - 3, y0 - dh, sd, 2 * r + 7, 1);
    for (let x = cx - r; x <= cx + r; x += 3) px(g, x, y0 - dh + 2, sd, 1, dh - 3);
    const h = Math.round(r * 1.1), yb = y0 - dh - 1;
    for (let dy = 0; dy <= h; dy++) {
      const w = Math.round(r * Math.sqrt(1 - Math.pow(dy / h, 2)) + 0.3);
      px(g, cx - w, yb - dy, lead, 2 * w + 1, 1); px(g, cx - w, yb - dy, leadL, Math.max(1, Math.round(w * 0.6)), 1);
      for (const f of [-0.66, -0.33, 0.33, 0.66]) px(g, cx + Math.round(f * w), yb - dy, mix(lead, '#000000', 0.18));
    }
    const lt = yb - h;
    px(g, cx - 2, lt - 7, st, 5, 7); px(g, cx - 1, lt - 5, sd, 1, 3); px(g, cx + 1, lt - 5, sd, 1, 3); tri(g, cx, lt - 10, 3, lead);
    px(g, cx, lt - 14, sd, 1, 4); px(g, cx - 1, lt - 13, sd, 3, 1);
    return lt - 14;
  }
  // Gothic clock tower whose clock face is drawn live in animate (London). geo.clock = {x, y}
  function clockTower(g, P, cx, base, geo) {
    const st = P.d('#d4b478', '#7e7058'), sd = P.d('#a8884f', '#5a4e3c'), gold = P.d('#e8c66a', '#b89a4a'), roofC = P.d('#3e4e5e', '#20283a');
    const top = base - 160;
    px(g, cx - 9, top, st, 18, 160); px(g, cx + 5, top, sd, 4, 160);
    for (const x of [cx - 5, cx - 1, cx + 3]) px(g, x, top + 4, sd, 1, 152);
    for (let y = top + 8; y < base - 10; y += 12) { px(g, cx - 7, y, P.lit ? '#ffd88a' : sd, 2, 4); px(g, cx + 1, y, P.lit ? '#ffd88a' : sd, 2, 4); }
    const ct = top - 24;
    px(g, cx - 11, ct, st, 22, 24); px(g, cx + 6, ct, sd, 5, 24); px(g, cx - 12, ct, gold, 24, 2); px(g, cx - 12, ct + 22, gold, 24, 2);
    disc(g, cx, ct + 12, 8, gold); disc(g, cx, ct + 12, 7, P.lit ? '#ffeaa8' : '#f6f0dc');
    geo.clock = { x: cx, y: ct + 12 };
    const bt = ct - 14;
    px(g, cx - 10, bt, st, 20, 14); px(g, cx + 5, bt, sd, 5, 14);
    for (let q = 0; q < 3; q++) { px(g, cx - 7 + q * 5, bt + 4, P.lit ? '#a87a3a' : '#5a4632', 3, 8); px(g, cx - 6 + q * 5, bt + 3, P.lit ? '#a87a3a' : '#5a4632', 1, 1); }
    for (let r = 0; r < 40; r++) { const w = Math.round(10 - r * 0.23); px(g, cx - w, bt - r, roofC, 2 * w + 1, 1); if (r % 5 === 2) px(g, cx - w + 1, bt - r, gold, 1, 1); }
    for (const x of [cx - 11, cx + 9]) { px(g, x, bt - 9, st, 2, 9); px(g, x, bt - 12, gold, 1, 3); }
    px(g, cx, bt - 48, gold, 1, 8); px(g, cx - 1, bt - 44, gold, 3, 1);
  }
  function clockHands(g, geo, col) {
    const d = new Date(), m = d.getMinutes(), h = (d.getHours() % 12) + m / 60, { x, y } = geo.clock;
    line(g, x, y, Math.round(x + Math.sin(h / 6 * Math.PI) * 3), Math.round(y - Math.cos(h / 6 * Math.PI) * 3), col);
    line(g, x, y, Math.round(x + Math.sin(m / 30 * Math.PI) * 5), Math.round(y - Math.cos(m / 30 * Math.PI) * 5), col);
  }
  // Observation wheel with capsules on an A-frame (London).
  function wheelRing(g, P, cx, cy, r, base) {
    const rim = P.d('#eef1f4', '#a4b0d0'), sp = P.d('#c4ccd6', '#5a6488'), cap = P.night ? '#a8e0ff' : P.d('#f8fbfd', '#a8e0ff');
    line(g, cx, cy, cx - Math.round(r * 0.55), base, sp, 2); line(g, cx, cy, cx + Math.round(r * 0.3), base, sp, 2);
    for (let q = 0; q < 16; q++) { const a = (q / 16) * Math.PI * 2; line(g, cx, cy, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), sp); }
    for (let a = 0; a < 360; a += 1) { const s = a * Math.PI / 180; px(g, cx + Math.cos(s) * r, cy + Math.sin(s) * r, rim); px(g, cx + Math.cos(s) * (r - 2), cy + Math.sin(s) * (r - 2), rim); }
    for (let q = 0; q < 32; q++) { const s = (q / 32) * Math.PI * 2; px(g, Math.round(cx + Math.cos(s) * (r + 2)) - 1, Math.round(cy + Math.sin(s) * (r + 2)) - 1, cap, 3, 2); }
    px(g, cx - 2, cy - 2, rim, 5, 5);
  }
  // Glass shard skyscraper (London, wide screens).
  function shard(g, P, cx, base, H) {
    const a = P.night ? '#2c3a66' : P.d('#cbd8e4', '#2c3a66'), b = P.night ? '#222c52' : P.d('#9fb2c6', '#222c52');
    for (let y = 0; y < H; y++) {
      const t = y / H, w = Math.round(15 * (1 - t)), yy = base - y;
      if (t > 0.9) { px(g, cx - w - 1, yy, a, 1, 1); px(g, cx + w, yy, b, 1, 1); continue; }
      px(g, cx - w, yy, a, w, 1); px(g, cx, yy, b, w + 1, 1);
      if (y % 7 === 0) px(g, cx - w, yy, mix(a, '#ffffff', 0.3), 2 * w + 1, 1);
      if (P.lit && y % 4 === 0 && w > 2) px(g, cx - w + 1 + (hash(y, 4) % (2 * w - 1)), yy, '#ffe08a');
    }
  }
  // Ruined elliptical arena with three arcaded tiers and an attic (Rome); the fallen end faces the tower. Lit arches at night.
  function arena(g, P, left, base, w) {
    const st = P.d('#ddc89e', '#7a6e62'), sd = P.d('#b9a37a', '#5c5248'), hole = P.night ? '#ffbe6a' : P.d('#5e4a36', '#ffbe6a'), inner = P.d('#c9b48c', '#6a5e54');
    const tiers = [18, 17, 16, 11], full = 62;
    const cv = (u) => Math.round(Math.pow(2 * u - 1, 2) * 3);                       // tier lines dip at the ends (ellipse)
    const topAt = (u) => (u < 0.16 ? 34 : u < 0.27 ? 44 : u < 0.36 ? 52 : full);   // stepped ruin on the tower side
    // inner ring seen where the outer wall has fallen
    px(g, left + 2, base - 50, inner, Math.round(w * 0.36), 50);
    for (let x = left + 4; x < left + w * 0.36; x += 6) { px(g, x, base - 46, sd, 3, 7); px(g, x, base - 30, sd, 3, 6); }
    for (let x = left; x < left + w; x++) {
      const u = (x - left) / w, h = topAt(u) - cv(u), edge = Math.min(u, 1 - u);
      px(g, x, base - h, edge < 0.05 ? sd : st, 1, h);
      if (topAt(u) < full) px(g, x, base - h, sd, 1, 1 + (hash(x, 2) % 3));          // broken top edge
    }
    let acc = 0;
    tiers.forEach((th, ti) => {
      acc += th;
      for (let x = left; x < left + w; x++) { const u = (x - left) / w; if (topAt(u) >= acc) px(g, x, base - acc + cv(u), sd, 1, 1); }
      for (let x = left + 3; x + 4 < left + w; x += 7) {
        const u = (x + 2 - left) / w, y = base - acc + cv(u);
        if (topAt(u) < acc) continue;
        if (ti < 3) { px(g, x, y + 4, hole, 4, th - 5); px(g, x + 1, y + 3, hole, 2, 1); px(g, x + 5, y + 2, sd, 1, th - 2); }
        else { px(g, x + 5, y + 2, sd, 1, th - 3); if ((x - left) % 14 < 7) px(g, x + 1, y + 4, sd, 2, 3); }
      }
    });
  }
  const cypress = (g, x, base, h, col, colD) => {
    for (let y = 0; y < h; y++) {
      const t = y / h, w = y < 2 ? 0 : Math.round(3.3 * Math.pow(t < 0.22 ? t / 0.22 : 1 - (t - 0.22) / 0.78, 0.65));
      px(g, x - w, base - y, col, w + 1, 1); if (w > 0) px(g, x + 1, base - y, colD, w, 1);
    }
  };
  const umbrellaPine = (g, x, base, h, col, colD, trunk) => {
    for (let y = 0; y < h - 6; y++) px(g, x + Math.round(Math.sin(y / h * 2) * 2), base - y, trunk, 2, 1);
    const tx = x + Math.round(Math.sin((h - 6) / h * 2) * 2), ty = base - h;
    for (let r = 0; r < 8; r++) { const w = r < 2 ? 10 + r * 3 : r < 6 ? 17 : 17 - (r - 5) * 3; px(g, tx - w, ty + r, r > 5 ? colD : col, 2 * w + 2, 1); }
    for (let q = -14; q < 16; q += 5) px(g, tx + q, ty + (hash(q, x) % 2), mix(col, '#ffffff', 0.12), 3, 1);
  };
  function palm(g, P, x, base, h, lean = 1) {
    const trunk = P.d('#9a7a52', '#4a3e3a'), ring = P.d('#7a5e3e', '#3a302e'), leaf = P.d('#3f8a48', '#1e3a34'), leafL = P.d('#5aa85a', '#2a4a40');
    let tx = x;
    for (let y = 0; y < h; y++) { tx = x + Math.round(lean * Math.pow(y / h, 2) * 6); px(g, tx, base - y, y % 3 ? trunk : ring, 2, 1); }
    const ty = base - h;
    for (const [dx, up] of [[-1, 1.0], [1, 1.0], [-1, 0.45], [1, 0.45], [-1, -0.1], [1, -0.1], [0.3, 1.6]]) {
      for (let s = 1; s < 13; s++) {
        const fx = tx + 1 + Math.round(dx * s * (up > 1.2 ? 0.25 : 1)), fy = ty - Math.round(s * (up > 1.2 ? 0.6 : up * 0.55)) + Math.round(s * s * 0.06);
        px(g, fx, fy, s % 3 ? leaf : leafL, 2, 1); if (s > 3 && s % 2) px(g, fx, fy + 1, leaf, 1, 1);
      }
    }
    px(g, tx, ty + 1, '#6a4a2a', 3, 2);
  }
  const ginkgo = (g, P, x, base) => {   // street tree in autumn yellow
    px(g, x, base - 10, P.d('#6a4a32', '#3a2e2a'), 2, 10);
    const a = P.d('#f2c63a', '#7a6a3a'), b = P.d('#d8a428', '#5e5232');
    for (let r = 0; r < 12; r++) { const w = Math.round(6 * Math.sin(Math.PI * (r + 0.5) / 12)); px(g, x + 1 - w, base - 24 + r, a, 2 * w, 1); if (r > 4) px(g, x + 1, base - 24 + r, b, w, 1); }
  };
  // Hanok: tiled roof with up-turned eaves over a white wall with wooden posts and lattice doors (Seoul).
  function hanok(g, P, x, base, w, h = 26) {
    const tile = P.d('#3e434e', '#22252e'), tileL = P.d('#5a606c', '#30343e'), wallC = P.d('#f0e8d8', '#c8bca4'), wood = P.d('#7a4a2c', '#4a3020');
    const top = base - h + 11;
    px(g, x + 2, base - 3, P.d('#a8a49a', '#5a5850'), w - 4, 3);
    px(g, x + 4, top, wallC, w - 8, base - 3 - top);
    for (let q = x + 4; q < x + w - 4; q += 9) px(g, q, top, wood, 2, base - 3 - top);
    for (let q = x + 7; q + 5 < x + w - 4; q += 9) { px(g, q, top + 3, P.lit ? '#ffd890' : '#e6d6b4', 5, base - 8 - top); for (let r = top + 4; r < base - 6; r += 2) px(g, q, r, wood, 5, 1); px(g, q + 2, top + 3, wood, 1, base - 8 - top); }
    for (let r = 0; r < 10; r++) {
      const inset = Math.round(r * 0.9), y = top - 1 - r;
      px(g, x - 3 + inset, y, r === 9 ? tileL : tile, w + 6 - inset * 2, 1);
      if (r < 8) for (let q = x - 2 + inset; q < x + w + 3 - inset; q += 3) px(g, q, y, tileL);
    }
    px(g, x - 5, top - 3, tile, 3, 1); px(g, x - 6, top - 4, tile, 2, 1); px(g, x + w + 2, top - 3, tile, 3, 1); px(g, x + w + 4, top - 4, tile, 2, 1);
    px(g, x + 6, top - 12, tile, w - 12, 2); px(g, x + 4, top - 13, tile, 3, 2); px(g, x + w - 7, top - 13, tile, 3, 2);
  }
  // Elevated rail deck with riveted steel girders and columns down to the sidewalk (Chicago).
  function elevated(g, c, y) {
    const { W, CX, GROUND, P } = c, st = P.d('#4c5a52', '#262c34'), dk = P.d('#36423c', '#1a1e26');
    px(g, 0, y - 1, dk, W, 1); px(g, 0, y, st, W, 6); px(g, 0, y + 5, dk, W, 1);
    for (let x = (CX % 6); x < W; x += 6) { line(g, x, y + 1, x + 3, y + 4, dk); line(g, x + 3, y + 1, x, y + 4, dk); }
    for (let x = (CX % 48) - 48; x < W; x += 48) { px(g, x, y + 6, st, 3, GROUND - y - 6); px(g, x - 3, y + 6, st, 9, 2); px(g, x - 1, GROUND - 2, dk, 5, 2); }
    c.roof(g, 0, y - 1, W);
  }
  // A short train running along the deck, behind the tower.
  function train(g, c, t, y, o) {
    const { W } = c, cars = o.cars || 4, cw = 34, len = cars * (cw + 2), span = W + len + 260, nt = c.P.light !== 'day';
    const x0 = Math.round(((t * o.speed) % span) - len);
    if (x0 > W || x0 + len < 0) return;
    behindTower(g, c, () => {
      for (let q = 0; q < cars; q++) {
        const x = x0 + q * (cw + 2);
        px(g, x, y - 13, o.roof, cw, 2); px(g, x, y - 11, o.body, cw, 10); px(g, x, y - 4, o.stripe, cw, 2);
        for (let k = 3; k < cw - 4; k += 6) px(g, x + k, y - 9, nt ? '#ffe08a' : '#3a4a5a', 4, 4);
        px(g, x + 15, y - 10, mix(o.body, '#000000', 0.25), 4, 8);
        px(g, x + 3, y - 1, '#1e1e24', 6, 1); px(g, x + cw - 9, y - 1, '#1e1e24', 6, 1);
      }
      px(g, x0 + len - 3, y - 7, nt ? '#fff6c8' : '#f4f4f4', 1, 2);
    });
  }

  // Steam rising from manholes (street.manholes), Manhattan and Chicago.
  function steam(g, c, t) {
    const { GROUND } = c;
    // manhole steam
    (c.street.manholes || []).forEach((x, i) => {
      px(g, x, GROUND + 12, '#2a2a33', 8, 2);
      for (let k = 0; k < 4; k++) {
        const ph = (t * 1.2 + k / 4 + i * 0.37) % 1, y = GROUND + 10 - ph * 22, wob = Math.round(Math.sin((ph + i) * 9) * 2);
        g.globalAlpha = 0.75 * (1 - ph); px(g, x + 2 + wob, y, night(c) ? '#9aa0b8' : '#eef2f6', 4 + Math.round(ph * 3), 2); g.globalAlpha = 1;
      }
    });
  }

  // ══ THEMES ══════════════════════════════════════════════════════════════════════════════════════════
  // EN: Eight cities. Each keeps the same centre (the Meowffice tower, the zebra crossing, walking cats) and differs in
  //     skyline, landmarks, palette, street furniture and traffic. `place` names the city's weather location in PLACES.
  // KO: 도시 여덟 곳. 가운데(냥피스 타워·횡단보도·걷는 고양이)는 같고 스카이라인·랜드마크·색·거리 소품·차가 다르다.
  //     `place` 는 PLACES 안의 그 도시 날씨 위치 이름이다.
  // JA: 8 都市。中央（ニャフィス・タワー、横断歩道、歩く猫）は同じで、スカイライン・ランドマーク・色・街の小物・車が違う。
  //     `place` は PLACES にあるその都市の天気の場所名。

  // ── Manhattan: art-deco towers, brick brownstones with fire escapes and water tanks, yellow cabs, subway globes.
  THEMES.manhattan = (() => {
    const fireEscape = (g, x, top, bottom, col) => {
      for (let y = top; y < bottom - 8; y += 10) { px(g, x, y + 8, col, 12, 1); for (let k = 0; k < 8; k++) px(g, x + (y / 10 % 2 ? 11 - k : k), y + k, col); }
    };
    const waterTower = (g, x, y) => {   // y = roof line
      px(g, x + 1, y - 3, '#3a2a20', 1, 3); px(g, x + 8, y - 3, '#3a2a20', 1, 3); px(g, x + 1, y - 4, '#3a2a20', 8, 1);
      px(g, x, y - 12, '#8a5a34', 10, 8); px(g, x, y - 10, '#6b4426', 10, 1); px(g, x, y - 7, '#6b4426', 10, 1);
      tri(g, x + 4, y - 16, 4, '#5e3a20'); px(g, x + 5, y - 16, '#5e3a20', 1, 4);
    };
    // Far skyline: stepped art-deco towers, spires, antennas, cat-ear crowns.
    function drawFar(g, c) {
      farRow(g, c, { w: [16, 18], h: [110, 120], top(g2, cc, left, top, w, k) {
        const { P } = cc, kind = hash(k, 3) % 5;
        let sx = left, sw = w; const steps = kind === 4 ? 0 : 1 + (hash(k, 4) % 3);
        for (let s = 0; s < steps; s++) { sx += 2; sw -= 4; if (sw < 4) break; px(g2, sx, top - 4 * (s + 1), P.far, sw, 4); }
        const tip = top - 4 * steps, mid = Math.round(sx + sw / 2);
        if (kind === 0) px(g2, mid - 1, tip - 14, P.far, 2, 14);
        if (kind === 1) { tri(g2, mid, tip - 16, 16, P.far); for (let q = 2; q < 16; q += 3) px(g2, mid - (q >> 1), tip - 16 + q, P.farTrim, q, 1); px(g2, mid, tip - 22, P.far, 1, 6); }
        if (kind === 2 && sw > 8) { tri(g2, sx + 3, tip - 6, 6, P.far); tri(g2, sx + sw - 4, tip - 6, 6, P.far); }
        if (kind === 3 && sw > 10) cc.roof(g2, sx, tip, sw);
      } });
    }
    // Near row: brownstones (fire escapes, water tanks, stoops) and a few mid-rises.
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { w: (k) => 40 + (hash(k, 1) % 18) }, (left, w, k, side, i) => {
        const mid = i > 0 && hash(k, 2) % 4 === 0;
        const h = mid ? 96 + (hash(k, 3) % 40) : 50 + (hash(k, 4) % 30), top = GROUND - h;
        if (mid) {
          const [body, trim] = P.mid[hash(k, 5) % P.mid.length];
          px(g, left, top, body, w, h); px(g, left, top, trim, w, 2);
          for (let xx = left + 3; xx < left + w - 4; xx += 5) px(g, xx, top + 4, trim, 1, h - 4);
          for (let yy = top + 5; yy < GROUND - 8; yy += 6) for (let xx = left + 4; xx < left + w - 4; xx += 5) px(g, xx, yy, pane(P, xx, yy), 3, 4);
          px(g, left + 4, top - 6, body, w - 8, 6); c.roof(g, left + 4, top - 6, w - 8);
          if (hash(k, 6) % 2) waterTower(g, left + 8, top - 6); else px(g, left + w / 2, top - 18, P.iron, 1, 12);
        } else {
          const [body, trim] = P.bricks[hash(k, 5) % P.bricks.length];
          px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 3); c.roof(g, left - 1, top, w + 2);
          for (let yy = top + 7; yy < GROUND - 12; yy += 10) for (let xx = left + 4; xx < left + w - 5; xx += 8) { px(g, xx, yy, trim, 6, 7); px(g, xx + 1, yy + 1, pane(P, xx, yy), 4, 5); }
          fireEscape(g, side < 0 ? left + 2 : left + w - 14, top + 12, GROUND - 6, P.iron);
          const dx = left + (w >> 1) - 4;                                    // stoop + door
          px(g, dx, GROUND - 11, trim, 8, 11); px(g, dx + 1, GROUND - 10, P.lit ? '#ffcf70' : '#5a3a28', 6, 9);
          px(g, dx - 2, GROUND - 2, P.walkD, 12, 2);
          if (hash(k, 7) % 3) waterTower(g, left + 5 + (hash(k, 8) % Math.max(1, w - 18)), top);
        }
      });
    }
    function drawStreet(g, c) {
      const { GROUND, CX } = c;
      return streetBase(g, c, { manholes: [CX - 120, CX + 96, CX + 330, CX - 330], furniture(g2, cc) {
        // subway entrances (green globes) on both sides of the plaza, lamps further out, hydrants
        const sub = (x) => { px(g2, x, GROUND - 14, '#2b5a3a', 2, 14); px(g2, x + 14, GROUND - 14, '#2b5a3a', 2, 14); px(g2, x - 1, GROUND - 18, '#4fe08a', 4, 4); px(g2, x + 13, GROUND - 18, '#4fe08a', 4, 4); px(g2, x + 2, GROUND - 5, '#1e1e24', 12, 5); px(g2, x + 2, GROUND - 7, '#2b5a3a', 12, 2); };
        sub(CX - 66); sub(CX + 50);
        lamps(g2, cc, LAMP.nyc);
        const hydrant = (x) => { px(g2, x, GROUND - 6, '#c8372d', 4, 6); px(g2, x - 1, GROUND - 4, '#c8372d', 6, 1); px(g2, x + 1, GROUND - 7, '#c8372d', 2, 1); };
        hydrant(CX - 100); hydrant(CX + 190);
      } });
    }
    const vehicles = [
      { w: 26, h: 13, draw(g, nt) {   // checker cab
        px(g, 10, 0, '#2a1a12', 6, 2); px(g, 11, 0, '#ffe14a', 4, 1);
        px(g, 5, 2, '#ffcf1a', 15, 4); px(g, 7, 3, winC(nt), 5, 3); px(g, 13, 3, winC(nt), 5, 3);
        px(g, 0, 6, '#ffcf1a', 26, 5); for (let k = 2; k < 24; k += 4) px(g, k, 8, '#2a1a12', 2, 1);
        wheel(g, 3, 10); wheel(g, 18, 10); px(g, 25, 7, nt ? '#fff6c8' : '#f4f4f4', 1, 2); px(g, 0, 7, '#d8352a', 1, 2);
      } },
      VEH.car('#d8453a', '#b8352c'), VEH.car('#3a6fd8', '#2c58b0'), VEH.car('#e9e6df', '#cfcac0'), VEH.car('#3f8f5a', '#2f6f45'),
      VEH.bus('#e9e6df', '#2f6fb8'),
      { w: 24, h: 11, draw(g, nt) { sedan(g, nt, '#ffcf1a', '#e0b010'); for (let k = 2; k < 22; k += 4) px(g, k, 6, '#2a1a12', 2, 1); } },
    ];
    const pal = {
      far: ['#9db3cc', '#252a52'], farTrim: ['#b7c8da', '#323a6a'],
      bricks: [[['#a25a45', '#5e372f'], ['#6e3a2c', '#40241e']], [['#8d7aa8', '#4e4262'], ['#5e4f75', '#342a42']],
        [['#7f9bb8', '#425268'], ['#556d88', '#2b3646']], [['#b0654c', '#64392d'], ['#7a4030', '#41231b']],
        [['#c08a5a', '#6a4c33'], ['#80583a', '#43301f']], [['#9aa48a', '#4b5244'], ['#66705a', '#2f3529']]],
      mid: [[['#c9c3b5', '#4a4a5e'], ['#a49e90', '#33334a']], [['#b8a58a', '#4c4436'], ['#8f7f68', '#342e24']], [['#9fb1b8', '#3c4a54'], ['#7a8c94', '#29343c']]],
    };
    return city({ id: 'manhattan', place: 'nyc', name: { en: 'Manhattan', ko: '맨해튼', ja: 'マンハッタン' },
      sky: { day: ['#3f8fdc', '#c3e7fb'], dawn: ['#34407e', '#ffb88a'], dusk: ['#2b2f6a', '#ff8a5c'], night: ['#090d26', '#28336a'] },
      pal, drawFar, drawNear, drawStreet, anim: steam, vehicles });
  })();

  // ── Tokyo: lattice broadcast tower and a slender spire, a far snowy volcano, narrow buildings with vertical kana signs,
  //    utility poles with sagging wires, vending machines, left-hand traffic with tall taxis and kei trucks.
  THEMES.tokyo = (() => {
    // What a Tokyo side street really shows: ramen, takoyaki, sushi, izakaya, karaoke, soba, udon, yakiniku, tonkatsu,
    // a hotel, a drugstore, pachinko, a cafe (kana only: the pixel font has few kanji).
    const SIGNS = [['ラーメン', '#c8372d', '#ffffff'], ['たこやき', '#e8862c', '#fff3d0'], ['すし', '#2a2a33', '#ffcf3f'], ['いざかや', '#7a2a1e', '#ffe8b0'],
      ['カラオケ', '#7a4ad8', '#fff3d0'], ['そば', '#3a5a3a', '#f4efe6'], ['うどん', '#f4efe6', '#2a2a33'], ['やきにく', '#b8262a', '#ffd84a'],
      ['とんかつ', '#e0a030', '#2a1a12'], ['ホテル', '#2f6fd8', '#ffffff'], ['くすり', '#3fae5a', '#ffffff'], ['パチンコ', '#ff4a8a', '#ffffff'], ['カフェ', '#f2a6b8', '#2a1a12']];
    const ROOF_SIGNS = ['HOTEL', 'SUSHI', 'RAMEN', 'KARAOKE', 'BAR', 'SAKE'];
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      if (W >= 380) volcano(g, P, CX - 214, GROUND - 66, 112);
      farRow(g, c, { w: [14, 16], h: [84, 110], seed: 31, top(g2, cc, left, top, w, k, h) {
        if (hash(k, 3) % 3 === 0 && w > 10) px(g2, left + 2, top - 3, cc.P.far, w - 4, 3);                 // rooftop machine room
        if (h > 150) { px(g2, left + (w >> 1), top - 8, cc.P.far, 1, 8); if (cc.P.lit) px(g2, left + (w >> 1), top - 9, '#ff4a3a'); }
      } });
      spire(g, P, CX - 70, GROUND, 300);
      redTower(g, P, CX + 68, GROUND, 228);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 2, w: (k) => 24 + (hash(k, 1) % 16), gap: (k) => (hash(k, 9) % 4 === 0 ? 3 : 0) }, (left, w, k, side) => {
        const h = 54 + (hash(k, 4) % 56), top = GROUND - h, [body, trim] = P.bld[hash(k, 5) % P.bld.length];
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 2); c.roof(g, left - 1, top, w + 2);
        px(g, side < 0 ? left : left + w - 2, top + 2, trim, 2, h - 2);
        for (let y = top + 6; y < GROUND - 18; y += 10) {
          px(g, left + 3, y, trim, w - 6, 6);
          for (let x = left + 4; x < left + w - 5; x += 4) px(g, x, y + 1, pane(P, x, y), 3, 4);
          if (hash(k, y) % 4 === 0) { const ax = side < 0 ? left + 2 : left + w - 7; px(g, ax, y + 6, P.d('#d8dade', '#5a5c66'), 5, 3); px(g, ax + 1, y + 7, P.iron, 2, 1); }
        }
        const r = hash(k, 6) % 3;
        if (r === 0) { px(g, left + 4, top - 8, P.d('#c8ccd2', '#4a4e5a'), 9, 6); px(g, left + 5, top - 2, P.iron, 1, 2); px(g, left + 11, top - 2, P.iron, 1, 2); }
        else if (r === 1 && w > 27 && hash(k, 14) % 3 === 0) {
          px(g, left + 4, top - 4, P.iron, 1, 4); px(g, left + w - 5, top - 4, P.iron, 1, 4);
          const rs = pickSign(ROOF_SIGNS, k, 15, tinyW, w - 10);
          if (rs) tsign(g, left + 2, top - 13, rs, hash(k, 7) % 2 ? '#ffcf3f' : '#7fd1ff', '#2a1a12');
        }
        if (hash(k, 7) % 3 !== 0 && h > 60) { const it = pickSign(SIGNS, k, 8, (t) => [...t].length * 12 + 4, h - 26); if (it) vsign(g, side < 0 ? left + w - 8 : left - 5, top + 9, it[0], it[1], it[2]); }
        // ground-floor shop: noren curtain over a lit doorway, or a striped awning
        const sy = GROUND - 14;
        px(g, left + 2, sy, trim, w - 4, 14); px(g, left + 3, sy + 2, P.lit ? '#ffe2a0' : P.glass, w - 6, 12);
        if (hash(k, 10) % 2) { const nc = ['#2a3a6a', '#7a2a2a', '#2a5a3a'][hash(k, 11) % 3]; px(g, left + 4, sy + 2, nc, w - 8, 6); for (let x = left + 8; x < left + w - 5; x += 5) px(g, x, sy + 4, P.lit ? '#ffe2a0' : P.glass, 1, 4); }
        else { for (let x = left + 2; x < left + w - 2; x += 4) px(g, x, sy, hash(k, 12) % 2 ? '#3a7ad8' : '#3fae5a', 2, 4); px(g, left + 2, sy, '#f4f4f4', w - 4, 1); }
        if (P.light === 'night' && hash(k, 13) % 2) { px(g, left + 4, sy - 4, '#ff6a4a', 3, 4); px(g, left + w - 7, sy - 4, '#ff6a4a', 3, 4); }   // red lanterns
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W } = c;
      return streetBase(g, c, { leftHand: true, centre: 'dash', edge: true, tactile: P.d('#e8c43a', '#7a6a3a'), furniture(g2, cc) {
        const pole = P.d('#a29e96', '#4a4a52');
        for (const dir of [-1, 1]) {
          const xs = []; for (let x = CX + dir * 78; x > -60 && x < W + 60; x += dir * 92) xs.push(x);
          xs.forEach((x, j) => {
            px(g2, x, GROUND - 46, pole, 2, 46); px(g2, x - 4, GROUND - 42, P.iron, 10, 1); px(g2, x - 3, GROUND - 37, P.iron, 8, 1);
            px(g2, x + 2, GROUND - 33, P.d('#7a7e86', '#3a3c44'), 4, 5); px(g2, x - 3, GROUND - 46, pole, 3, 1); px(g2, x - 4, GROUND - 46, P.lamp, 2, 2);
            glow(g2, cc, x - 10, GROUND - 44, 14, 44);
            const nx = xs[j + 1]; if (nx === undefined) return;
            const span = Math.abs(nx - x);
            for (const [oy, ox] of [[42, -4], [42, 5], [37, -3]]) for (let q = 0; q <= span; q++) px(g2, x + ox + dir * q, GROUND - oy + Math.round(Math.sin(Math.PI * q / span) * 5), '#2a2a33');
          });
        }
        const vend = (x, col) => {
          px(g2, x, GROUND - 17, P.iron, 9, 17); px(g2, x + 1, GROUND - 16, col, 7, 15); px(g2, x + 2, GROUND - 15, P.lit ? '#fff6d0' : '#dfe8f0', 5, 6);
          for (let q = 0; q < 3; q++) for (let r = 0; r < 2; r++) px(g2, x + 2 + q * 2, GROUND - 14 + r * 3, ['#e8462c', '#2f6fd8', '#3fae5a'][(q + r) % 3]);
          px(g2, x + 2, GROUND - 6, P.iron, 5, 2); glow(g2, cc, x - 3, GROUND - 18, 15, 18);
        };
        vend(CX - 68, '#e8e8ec'); vend(CX - 58, '#d8352a'); vend(CX + 50, '#2f6fd8');
      } });
    }
    return city({ id: 'tokyo', place: 'tokyo', name: { en: 'Tokyo', ko: '도쿄', ja: '東京' },
      sky: { day: ['#4a9be0', '#d2ecf8'], dawn: ['#3a3f80', '#ffb8a0'], dusk: ['#2f2a6a', '#ff9070'], night: ['#0a0e28', '#2a2f66'] },
      pal: { far: ['#a9b9cc', '#262c55'], wall: ['#f6ecdc', '#dccaac'], wallD: ['#d6c2a4', '#aa926e'], wallL: ['#fdf5e8', '#efdcbc'],
        bld: [[['#d8d2c4', '#5a566a'], ['#bdb6a6', '#46424f']], [['#b9c2c8', '#454c5e'], ['#9aa4ac', '#363c4c']], [['#e8e0cc', '#605a66'], ['#cfc6b0', '#4a4652']],
          [['#c9b09a', '#54485a'], ['#a8907a', '#40364a']], [['#a9b8b0', '#3e4a50'], ['#8a9a92', '#30383e']], [['#e4c4c0', '#5e4a56'], ['#c4a29e', '#4a3a46']]] },
      skin: { blade: '#c8372d', bladeText: 'ニャフィス', awning: '#2a3a6a' },
      drawFar, drawNear, drawStreet,
      vehicles: [VEH.tall('#1e2440', '#141830', '#ffcf3f'), VEH.kei('#f2f2ee'), VEH.bus('#f4f2ea', '#2f9a5a'), VEH.car('#e8e6e0', '#cfcac0'),
        VEH.mini('#f6c0cc'), VEH.tall('#3f8f5a', '#2f6f45', '#ffcf3f'), VEH.car('#c8372d', '#a82c24')] });
  })();

  // ── Seoul: a tower on a green hill, a tapering supertall, mountains behind numbered apartment blocks, a hanok, shops
  //    with Hangul signs, autumn ginkgo trees, a bus stop, blue and green buses and orange taxis.
  THEMES.seoul = (() => {
    // What a Seoul street really shows: a hotel, a drivers' diner, pork cutlet, sushi, cafes, sundae soup, tteokbokki,
    // a photo booth, karaoke, a PC room, a pharmacy, fried chicken, a convenience store, a hair salon, an estate agent.
    const SIGNS = [['호텔', '#2f4a9a', '#ffffff'], ['기사식당', '#e8462c', '#ffffff'], ['돈까스', '#e0a030', '#2a1a12'], ['스시', '#2a2a33', '#ffcf3f'],
      ['카페', '#f2a6b8', '#2a1a12'], ['순대국', '#b8262a', '#ffe8b0'], ['떡볶이', '#ff5a3a', '#ffffff'], ['인생네컷', '#ff8ac0', '#ffffff'],
      ['노래방', '#7a4ad8', '#fff3d0'], ['PC방', '#2f6fd8', '#ffffff'], ['약국', '#3fae5a', '#ffffff'], ['치킨', '#ffcf3f', '#2a1a12'],
      ['편의점', '#3f9b4a', '#ffffff'], ['미용실', '#d86aa8', '#ffffff'], ['부동산', '#f4efe6', '#2a2a33'], ['찜질방', '#c86a2a', '#fff3d0'], ['당구장', '#2a6a4a', '#ffffff']];
    function supertall(g, P, cx, base, H) {
      const a = P.night ? '#36447a' : P.d('#d8e2ec', '#36447a'), b = P.night ? '#283260' : P.d('#a6b6c8', '#283260');
      for (let y = 0; y < H; y++) {
        const t = y / H, w = Math.round(1 + 12 * Math.pow(1 - t, 0.85)), yy = base - y;
        if (t > 0.9 && y % 2) continue;
        px(g, cx - w, yy, a, w, 1); px(g, cx, yy, b, w + 1, 1);
        if (P.lit && y % 3 === 0 && w > 2) px(g, cx - w + 1 + (hash(y, 8) % (2 * w - 1)), yy, '#ffe08a');
      }
      px(g, cx, base - H - 6, b, 1, 6); if (P.lit) px(g, cx, base - H - 7, '#ff4a3a');
    }
    function hillTower(g, P, cx, top) {
      const wc = P.d('#eeece6', '#8a8aa0'), sd = P.d('#c4c0b6', '#5e5e74');
      px(g, cx - 10, top - 4, sd, 21, 6); px(g, cx - 7, top - 8, wc, 15, 4);
      px(g, cx - 2, top - 80, wc, 5, 72); px(g, cx + 1, top - 80, sd, 2, 72);
      const py = top - 94;
      px(g, cx - 5, py + 12, wc, 11, 2); px(g, cx - 7, py + 4, wc, 15, 8); px(g, cx - 6, py + 2, wc, 13, 2); px(g, cx + 3, py + 4, sd, 4, 8);
      px(g, cx - 7, py + 6, P.lit ? (P.night ? '#8ad0ff' : '#ffe08a') : '#6a7a90', 15, 2);
      px(g, cx - 1, py - 14, wc, 3, 16);
      for (let y = 0; y < 30; y++) px(g, cx, py - 14 - y, Math.floor(y / 5) % 2 ? '#e8462c' : '#f4f4f4', 1, 1);
      if (P.lit) px(g, cx, py - 45, '#ff4a3a');
    }
    function drawFar(g, c) {
      const { P, GROUND, CX } = c;
      ridge(g, c, GROUND, 190, P.mtn, 1.3, P.mtnD);
      farRow(g, c, { w: [18, 14], h: [64, 64], seed: 57, win: false, col: (k) => (hash(k, 9) % 3 ? P.apt : P.far), top(g2, cc, left, top, w, k, h) {
        const glassy = hash(k, 9) % 3 === 0;
        for (let y = top + 10; y < GROUND - 1; y += 4) {
          px(g2, left + 1, y, glassy ? P.farTrim : P.aptD, w - 2, 1);
          if (P.lit) for (let x = left + 2; x < left + w - 2; x += 3) if (hash(x, y) % 100 < 40) px(g2, x, y - 2, P.farWin, 2, 2);
        }
        if (!glassy && w >= 18) tiny(g2, '10' + (1 + (hash(k, 4) % 3)), left + (w >> 1) - 5, top + 3, P.aptNum);
        if (glassy) { px(g2, left + 2, top - 3, P.far, w - 4, 3); }
        cc.roof(g2, left, top, w);
      } });
      supertall(g, P, CX - 74, GROUND, 296);
      const top = hill(g, CX + 74, GROUND, 58, 116, P.hill, P.hillD);
      hillTower(g, P, CX + 74, top);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 3, w: (k, side, i) => (side < 0 && i === 0 ? 60 : 40 + (hash(k, 1) % 18)) }, (left, w, k, side, i) => {
        if (side < 0 && i === 0) { hanok(g, P, left + 4, GROUND, w - 6, 30); return; }
        const h = 56 + (hash(k, 4) % 44), top = GROUND - h, [body, trim] = P.bld[hash(k, 5) % P.bld.length];
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 2);
        px(g, left + 1, top - 2, P.d('#4f9a6a', '#2a4a3e'), w - 2, 2); c.roof(g, left + 1, top - 2, w - 2);   // green rooftop
        if (hash(k, 6) % 2) { px(g, left + w - 12, top - 9, P.d('#4a8ad8', '#2a3a6a'), 8, 7); px(g, left + w - 11, top - 2, P.iron, 6, 1); }
        for (let y = top + 6; y < GROUND - 34; y += 12) for (let x = left + 3; x < left + w - 5; x += 6) px(g, x, y, pane(P, x, y), 5, 7);
        const hs = pickSign(SIGNS, k, 8, textW, w - 9);
        if (hs) hsign(g, left + ((w - textW(hs[0]) - 6) >> 1), GROUND - 33, hs[0], hs[1], hs[2]);
        if (h > 66) { const vs = pickSign(SIGNS, k, 18, (t) => [...t].length * 12 + 4, h - 46); if (vs && (!hs || vs[0] !== hs[0])) vsign(g, side < 0 ? left + w - 8 : left - 5, top + 8, vs[0], vs[1], vs[2]); }
        px(g, left + 2, GROUND - 16, trim, w - 4, 16); px(g, left + 4, GROUND - 14, P.lit ? '#ffe8b0' : P.glass, w - 8, 14); px(g, left + (w >> 1) - 1, GROUND - 14, trim, 2, 14);
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', tactile: P.d('#e8c43a', '#7a6a3a'), furniture(g2, cc) {
        lamps(g2, cc, LAMP.arm);
        for (let x = CX - 100; x > -10; x -= 100) ginkgo(g2, P, x, GROUND);
        for (let x = CX + 110; x < cc.W + 10; x += 100) ginkgo(g2, P, x, GROUND);
        // bus stop shelter
        const bx = CX + 50, blue = P.d('#2f6fd8', '#24407a');
        px(g2, bx, GROUND - 22, blue, 28, 2); px(g2, bx + 1, GROUND - 20, P.iron, 1, 20); px(g2, bx + 26, GROUND - 20, P.iron, 1, 20);
        g2.fillStyle = P.lit ? '#ffe9a040' : '#cfe6f560'; g2.fillRect(bx + 2, GROUND - 20, 24, 14);
        px(g2, bx + 4, GROUND - 7, P.d('#8a6a4a', '#4a3a2e'), 18, 2); px(g2, bx + 20, GROUND - 19, blue, 5, 7);
      } });
    }
    return city({ id: 'seoul', place: 'seoul', name: { en: 'Seoul', ko: '서울', ja: 'ソウル' },
      sky: { day: ['#3d8fd8', '#cfe7f6'], dawn: ['#363e80', '#ffb894'], dusk: ['#2b2c6a', '#ff8e66'], night: ['#090c26', '#262f66'] },
      pal: { far: ['#a3b6cc', '#262c55'], farTrim: ['#bccbdc', '#323a6a'], mtn: ['#9cb2c4', '#1c2246'], mtnD: ['#8aa2b6', '#181d3c'],
        apt: ['#e2e4e6', '#3a3e60'], aptD: ['#c4c8cc', '#2c3050'], aptNum: ['#8a929c', '#6a6e90'], hill: ['#5f9a5a', '#1e3434'], hillD: ['#4a8048', '#172a2a'],
        bld: [[['#d4d0c8', '#55526a'], ['#aaa69c', '#3e3c50']], [['#c2ccd6', '#444c62'], ['#9aa6b2', '#343a4e']], [['#e2d2bc', '#5e5462'], ['#bca88e', '#46404c']], [['#b8b0a8', '#4c4658'], ['#958c84', '#3a3446']]] },
      skin: { blade: '#2f5fb8', bladeText: '냥피스', awning: '#2f5fb8', bladeDot: '#bfe3ff' },
      drawFar, drawNear, drawStreet,
      vehicles: [VEH.bus('#2f6fd8', '#f4f4f4'), VEH.bus('#3fae5a', '#f4f4f4', 36), VEH.taxi('#f08a2a', '#d8701a', '#ffffff'), VEH.car('#f4f4f4', '#d8d8dc'),
        VEH.car('#2a2a33', '#1e1e24'), VEH.scooter('#e8e8ec', '#2a2a33', '#e8462c'), VEH.taxi('#c8ccd2', '#a8aeb6', '#2f6fd8')] });
  })();

  // ── Paris: curved lattice tower (sparkles at night), a white domed basilica on its hill, zinc mansard roofs with
  //    balconies and café awnings, an advertising column, an art-nouveau metro gate, little umbrella-roof cars.
  const PARIS_SIGNS = [['BOULANGERIE', '#7a2a1e', '#ffe8b0'], ['FROMAGERIE', '#f4efe6', '#2a3a7a'], ['LIBRAIRIE', '#2a4a3a', '#f4efe6'], ['FLEURISTE', '#d86aa8', '#ffffff'],
    ['CREPERIE', '#2a3a7a', '#ffcf3f'], ['PHARMACIE', '#3fae5a', '#ffffff'], ['BRASSERIE', '#2a2a33', '#ffcf3f'], ['BISTRO', '#c8372d', '#ffffff'],
    ['TABAC', '#b8262a', '#ffffff'], ['HOTEL', '#2a2a33', '#f4efe6'], ['CAFE', '#2a2a33', '#ffcf3f'], ['VINS', '#5a1a2a', '#f4efe6']];
  THEMES.paris = (() => {
    const sparkle = [];
    function basilica(g, P, cx, top) {
      const w = P.d('#f6f2ea', '#b8b6cc'), s = P.d('#d6d0c2', '#8a88a4');
      px(g, cx - 20, top - 16, w, 40, 17); px(g, cx + 10, top - 16, s, 10, 17);
      for (let q = 0; q < 6; q++) px(g, cx - 17 + q * 6, top - 10, s, 3, 6);
      const small = (x, y, r) => { for (let dy = 0; dy <= r + 1; dy++) { const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - Math.pow(dy / (r + 1), 2)))); px(g, x - hw, y - dy, w, 2 * hw + 1, 1); px(g, x + 1, y - dy, s, Math.max(0, hw), 1); } px(g, x, y - r - 4, s, 1, 3); };
      small(cx - 15, top - 17, 5); small(cx + 15, top - 17, 5);
      px(g, cx + 22, top - 44, w, 7, 44); px(g, cx + 26, top - 44, s, 3, 44); px(g, cx + 23, top - 38, s, 2, 5); small(cx + 25, top - 45, 3);
      px(g, cx - 8, top - 28, w, 17, 12); for (let x = cx - 7; x < cx + 9; x += 3) px(g, x, top - 26, s, 1, 9);
      for (let dy = 0; dy <= 17; dy++) { const hw = Math.round(9 * Math.pow(Math.max(0, 1 - Math.pow(dy / 17, 2.2)), 0.5)); px(g, cx - hw, top - 29 - dy, w, 2 * hw + 1, 1); px(g, cx + 2, top - 29 - dy, s, Math.max(0, hw - 2), 1); }
      px(g, cx - 1, top - 52, w, 3, 6); px(g, cx, top - 56, s, 1, 4);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX } = c;
      farRow(g, c, { w: [16, 18], h: [44, 40], seed: 77, dip: 0, top(g2, cc, left, top, w, k) {
        for (let r = 1; r <= 4; r++) px(g2, left + r, top - r, P.zinc, w - 2 * r, 1);
        for (let q = left + 3; q < left + w - 4; q += 7 + (hash(k, q) % 4)) px(g2, q, top - 7, P.chim, 3, 4);
      } });
      if (c.W >= 380) {   // business district on the far west edge: glass towers and a hollow cube
        for (const [dx, w, h] of [[-232, 12, 96], [-252, 16, 128], [-300, 14, 110], [-318, 12, 84]]) { px(g, CX + dx, GROUND - h, P.farTrim, w, h); px(g, CX + dx + w - 3, GROUND - h, P.far, 3, h); }
        const qx = CX - 284, qy = GROUND - 92; px(g, qx, qy, P.farTrim, 26, 26); px(g, qx + 4, qy + 4, P.far, 18, 22);
      }
      const top = hill(g, CX - 80, GROUND, 64, 92, P.hill, P.hillD);
      // The hill is round and the basilica is flat-bottomed: a stone terrace fills the gap down to the slope under the
      // whole building (nave and bell tower), with a stair down the middle, so nothing hangs in the air.
      { const st = P.d('#cfc8b8', '#7c7a96'), stD = P.d('#b4ac9a', '#66648a');
        for (let dx = -23; dx <= 31; dx++) { const u = dx / 64, yh = GROUND - Math.round(92 * Math.pow(Math.max(0, 1 - u * u), 0.55)); if (yh > top) { px(g, CX - 80 + dx, top, st, 1, yh - top + 1); px(g, CX - 80 + dx, top, stD, 1, 1); if ((dx + 23) % 6 === 0) px(g, CX - 80 + dx, top + 1, stD, 1, yh - top); } }
        for (let q = 0; q < 5; q++) px(g, CX - 80 - 3 - q, top + 1 + q, P.d('#e6e0d2', '#9896b0'), 7 + 2 * q, 1); }
      basilica(g, P, CX - 80, top);
      sparkle.length = 0;
      eiffel(g, P, CX + 66, GROUND, 262, sparkle);
    }
    function haussmann(g, c, left, w, k) {
      const { P, GROUND } = c, h = 74 + (hash(k, 4) % 10), top = GROUND - h, [body, shade] = P.stone[hash(k, 5) % P.stone.length];
      px(g, left, top, body, w, h);
      for (let r = 0; r < 12; r++) { const ins = Math.round(r * 0.3) + (r > 9 ? (r - 9) * 2 : 0); px(g, left + ins, top - 1 - r, P.zinc, w - 2 * ins, 1); }
      for (let x = left + 2; x < left + w - 2; x += 3) px(g, x, top - 9, P.zincD, 1, 8);
      c.roof(g, left + 4, top - 12, w - 8);
      for (let x = left + 5; x + 5 < left + w - 3; x += 10) { px(g, x, top - 9, body, 5, 7); px(g, x + 1, top - 8, pane(P, x, top), 3, 5); px(g, x, top - 10, shade, 5, 1); }
      for (let q = left + 3 + (hash(k, 6) % 6); q < left + w - 6; q += 18) { px(g, q, top - 17, P.chim, 5, 6); px(g, q + 1, top - 19, '#c86a4a', 1, 2); px(g, q + 3, top - 19, '#c86a4a', 1, 2); }
      px(g, left - 1, top, shade, w + 2, 2);
      for (let f = 0, y = top + 4; y < GROUND - 22; f++, y += 10) {
        for (let x = left + 3; x < left + w - 5; x += 7) { px(g, x, y, shade, 5, 8); px(g, x + 1, y + 1, pane(P, x, y), 3, 6); }
        if (f === 1 || f === 4) { px(g, left + 1, y + 8, P.iron, w - 2, 1); for (let x = left + 1; x < left + w - 1; x += 2) px(g, x, y + 6, P.iron, 1, 2); px(g, left + 1, y + 5, P.iron, w - 2, 1); }
        else for (let x = left + 3; x < left + w - 5; x += 7) px(g, x, y + 6, P.iron, 5, 1);
      }
      // ground floor café: striped awning over lit windows, a door
      const ay = GROUND - 15, col = ['#c8372d', '#2a6a4a', '#2a3a7a'][hash(k, 7) % 3];
      px(g, left + 1, ay + 4, shade, w - 2, 11); px(g, left + 3, ay + 6, P.lit ? '#ffd890' : P.glass, w - 6, 9); px(g, left + (w >> 1) - 2, ay + 6, P.d('#4a3a2e', '#2a2226'), 4, 9);
      for (let x = left + 1; x < left + w - 1; x += 4) { px(g, x, ay, col, 2, 4); px(g, x + 2, ay, '#f4efe6', 2, 4); px(g, x, ay + 4, col, 2, 1); }
      // shop names as on a Paris street: baker, cheese shop, bookshop, florist, crêpes, chemist, tobacconist, bistro …
      const ps = hash(k, 8) % 4 ? pickSign(PARIS_SIGNS, k, 18, tinyW, w - 14) : null;
      if (ps) tsign(g, left + ((w - tinyW(ps[0]) - 6) >> 1), ay - 10, ps[0], ps[1], ps[2]);
    }
    // Triumphal arch: one big vaulted opening, an attic band and relief panels on the piers.
    function arch(g, c, left, w) {
      const { P, GROUND } = c, st = P.d('#ece0c6', '#6e6878'), sd = P.d('#cbbb9c', '#4e4858'), h = 56, top = GROUND - h, cx = left + (w >> 1);
      px(g, left, top, st, w, h); px(g, left + w - 4, top, sd, 4, h);
      px(g, left - 1, top, sd, w + 2, 2); px(g, left - 1, top + 10, sd, w + 2, 2); px(g, left, top + 4, sd, w, 1); c.roof(g, left - 1, top, w + 2);
      const ow = 16, ot = top + 22;
      px(g, cx - (ow >> 1), ot, P.lit ? '#3a3046' : P.d('#8fb0cc', '#2a3050'), ow, GROUND - ot);
      for (let dy = 0; dy < 8; dy++) { const hw = Math.round((ow >> 1) * Math.sqrt(1 - Math.pow((8 - dy) / 8, 2))); px(g, cx - hw, ot - 8 + dy, P.lit ? '#3a3046' : P.d('#8fb0cc', '#2a3050'), 2 * hw, 1); }
      for (const x of [left + 3, left + w - 11]) { px(g, x, top + 18, sd, 8, 12); px(g, x + 1, top + 19, P.d('#ddd0b4', '#5e5868'), 6, 10); }
      px(g, cx - 12, top + 13, sd, 24, 1);
    }
    function drawNear(g, c) {
      nearRow(c, { seed: 4, w: (k, side, i) => (side < 0 && i === 2 ? 46 : 44 + (hash(k, 1) % 14)), gap: (k, side, i) => (side < 0 && (i === 1 || i === 2) ? 10 : 0) },
        (left, w, k, side, i) => (side < 0 && i === 2 ? arch(g, c, left, w) : haussmann(g, c, left, w, k)));
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'dash', edge: true, furniture(g2, cc) {
        lamps(g2, cc, (gg, ccc, x) => LAMP.pair(gg, ccc, x, '#2e3a32'));
        // advertising column
        const mx = CX - 64, gr = P.d('#2e4a3a', '#1e2e26');
        px(g2, mx, GROUND - 22, gr, 10, 22); px(g2, mx - 1, GROUND - 3, gr, 12, 3);
        ['#e8c66a', '#c8372d', '#7fd1ff'].forEach((pc, q) => px(g2, mx + 1, GROUND - 19 + q * 5, P.d(pc, mix(pc, '#202040', 0.5)), 8, 4));
        px(g2, mx - 1, GROUND - 24, gr, 12, 2); px(g2, mx + 1, GROUND - 26, gr, 8, 2); px(g2, mx + 3, GROUND - 28, gr, 4, 2); px(g2, mx + 4, GROUND - 30, gr, 2, 2);
        // metro gate
        const ex = CX + 50;
        px(g2, ex, GROUND - 20, gr, 2, 20); px(g2, ex + 16, GROUND - 20, gr, 2, 20);
        for (let q = 0; q <= 16; q++) px(g2, ex + q, GROUND - 21 - Math.round(Math.sin(Math.PI * q / 16) * 3), gr, 2, 1);
        px(g2, ex + 4, GROUND - 22, '#e8c66a', 10, 3); px(g2, ex - 1, GROUND - 24, P.lit ? '#ffb04a' : '#e8784a', 3, 3); px(g2, ex + 16, GROUND - 24, P.lit ? '#ffb04a' : '#e8784a', 3, 3);
        px(g2, ex + 2, GROUND - 6, '#1e1e24', 14, 6); for (let x = ex + 2; x < ex + 16; x += 2) px(g2, x, GROUND - 13, gr, 1, 7);
      } });
    }
    function anim(g, c, t) {
      if (!night(c) || !sparkle.length) return;
      for (let q = 0; q < 14; q++) { const p = sparkle[hash(q, Math.floor(t * 6)) % sparkle.length]; px(g, p[0], p[1], '#ffffff'); }
    }
    return city({ id: 'paris', place: 'paris', name: { en: 'Paris', ko: '파리', ja: 'パリ' },
      sky: { day: ['#6aa6dc', '#e4eef6'], dawn: ['#3e4082', '#ffc0a8'], dusk: ['#3a3270', '#ffa0a0'], night: ['#0a0c28', '#2c2e6a'] },
      pal: { far: ['#b4bfcd', '#2a2e58'], farTrim: ['#c8d0dc', '#343a66'], zinc: ['#8e9cac', '#323a5e'], zincD: ['#7a8898', '#2a3050'], chim: ['#c09a80', '#4a3e4c'], hill: ['#7aa070', '#22383a'], hillD: ['#64885c', '#1a2c2e'],
        walk: ['#d8cdb8', '#5c5864'], walkD: ['#bfb39c', '#4c4854'], road: ['#6e7480', '#30323c'], roadD: ['#61666f', '#282a34'],
        wall: ['#f4e8d0', '#d8c8a8'], wallD: ['#d4c09e', '#a8946e'], wallL: ['#fcf4e4', '#ecdcbc'],
        stone: [[['#ecdfc6', '#6a6270'], ['#cbbb9c', '#4e4858']], [['#e4d8c0', '#64606e'], ['#c4b498', '#4a4656']], [['#f0e6d2', '#6e6878'], ['#d2c4a6', '#524c5c']]] },
      skin: { blade: '#2a3a7a', awning: '#2a3a7a', bladeDot: '#e8c66a' },
      drawFar, drawNear, drawStreet, anim,
      vehicles: [VEH.deux('#a8aeb4'), VEH.mini('#c8372d'), VEH.bus('#ece8da', '#2f8f6a'), VEH.taxi('#2a2a33', '#1e1e24', '#6ad0ff'),
        VEH.car('#3a5fa8', '#2c4a88'), VEH.scooter('#e8dcc0', '#6a4a32'), VEH.deux('#e8d8a8')] });
  })();

  // ── London: gothic clock tower with a live clock face, an observation wheel, terraces with chimney pots, a pub,
  //    red phone box and post box, blinking crossing beacons with zigzag lines, double-deckers and black cabs (left-hand).
  THEMES.london = (() => {
    const geo = {};
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      farRow(g, c, { w: [16, 16], h: [70, 90], seed: 91, top(g2, cc, left, top, w, k) {
        const kind = hash(k, 3) % 4;
        if (kind === 0 && w > 10) for (let r = 1; r < 8; r++) px(g2, left, top - r, P.far, w - Math.round(r * w / 8), 1);   // slanted glass top
        if (kind === 1) for (let q = left + 2; q < left + w - 3; q += 6) px(g2, q, top - 5, P.far, 3, 5);                      // chimney stacks
        if (kind === 2) px(g2, left + (w >> 1), top - 10, P.far, 1, 10);
      } });
      if (W >= 380) {
        const sx = CX - 196; px(g, sx - 22, GROUND - 92, P.farTrim, 44, 92); dome(g, P, sx, GROUND - 92, 14, { stone: P.farTrim, stoneD: P.far, lead: P.far, leadL: P.farTrim });
        shard(g, P, CX + 196, GROUND, 232);
      }
      clockTower(g, P, CX - 70, GROUND, geo);
      wheelRing(g, P, CX + 76, GROUND - 112, 50, GROUND);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 5, w: (k) => 40 + (hash(k, 1) % 14), gap: (k) => (hash(k, 9) % 4 === 0 ? 4 : 0) }, (left, w, k, side, i) => {
        const h = 56 + (hash(k, 4) % 20), top = GROUND - h, stucco = hash(k, 5) % 3 === 0;
        const [body, trim] = stucco ? P.stucco : P.bricks[hash(k, 5) % P.bricks.length];
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 3); c.roof(g, left - 1, top, w + 2);
        for (let q = left + 3 + (hash(k, 6) % 5); q < left + w - 8; q += 20) {
          px(g, q, top - 8, stucco ? P.bricks[0][0] : trim, 8, 8); px(g, q - 1, top - 8, trim, 10, 1);
          for (let p = 0; p < 3; p++) px(g, q + p * 3, top - 11, '#c86a4a', 2, 3);
        }
        for (let y = top + 7; y < GROUND - 18; y += 12) for (let x = left + 4; x < left + w - 6; x += 9) {
          px(g, x, y, '#f4f0e8', 6, 8); px(g, x + 1, y + 1, pane(P, x, y), 4, 3); px(g, x + 1, y + 5, pane(P, x + 1, y), 4, 2);
        }
        const pub = (i === 1 && side > 0) || hash(k, 7) % 6 === 0;
        if (pub) {
          const pc = P.d('#1e4a32', '#163626');
          px(g, left + 1, GROUND - 18, pc, w - 2, 18); px(g, left + 3, GROUND - 12, P.lit ? '#ffd080' : P.glass, w - 6, 9);
          for (let x = left + 7; x < left + w - 4; x += 6) px(g, x, GROUND - 12, pc, 1, 9);
          tsign(g, left + ((w - tinyW('THE CAT') - 6) >> 1), GROUND - 20, 'THE CAT', pc, '#e8c66a');
          px(g, left + 2, GROUND - 26, '#3fae5a', 4, 3); px(g, left + w - 6, GROUND - 26, '#3fae5a', 4, 3); px(g, left + 3, GROUND - 27, '#e8462c', 1, 1); px(g, left + w - 4, GROUND - 27, '#f2a6b8', 1, 1);
        } else {
          const dx = left + (w >> 1) - 4, door = ['#c8372d', '#2a4a8a', '#2a6a4a', '#e8c43a', '#2a2a33'][hash(k, 8) % 5];
          px(g, dx - 1, GROUND - 15, '#f4f0e8', 10, 15); px(g, dx + 1, GROUND - 12, door, 6, 12); px(g, dx + 1, GROUND - 14, pane(P, dx, top), 6, 1);
          for (let x = left + 1; x < left + w - 1; x += 2) { if (x >= dx - 1 && x < dx + 9) continue; px(g, x, GROUND - 6, P.iron, 1, 6); }
          px(g, left + 1, GROUND - 6, P.iron, w - 2, 1);
        }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { leftHand: true, centre: 'dash', zigzag: true, furniture(g2, cc) {
        lamps(g2, cc, LAMP.lantern);
        geo.beacons = [CX - 50, CX + 48];
        for (const x of geo.beacons) { for (let y = 0; y < 22; y++) px(g2, x, GROUND - 1 - y, Math.floor(y / 3) % 2 ? '#f4f4f4' : '#2a2a33', 2, 1); px(g2, x - 1, GROUND - 26, '#a85a1a', 4, 4); }
        const red = P.d('#d8282a', '#9a2028'), pb = CX - 72;   // phone box
        px(g2, pb, GROUND - 24, red, 11, 24); px(g2, pb - 1, GROUND - 26, red, 13, 2); px(g2, pb + 2, GROUND - 28, red, 7, 2);
        px(g2, pb + 1, GROUND - 23, '#2a2a33', 9, 2); px(g2, pb + 2, GROUND - 19, P.lit ? '#fff0b0' : '#cfe3f5', 7, 14);
        for (let y = GROUND - 17; y < GROUND - 5; y += 3) px(g2, pb + 2, y, red, 7, 1); px(g2, pb + 5, GROUND - 19, red, 1, 14);
        const px0 = CX + 60;                                        // pillar box
        px(g2, px0, GROUND - 13, red, 7, 13); px(g2, px0 + 1, GROUND - 15, red, 5, 2); px(g2, px0 + 1, GROUND - 10, '#2a2a33', 5, 1); px(g2, px0 - 1, GROUND - 2, '#2a2a33', 9, 2);
      } });
    }
    function anim(g, c, t) {
      if (geo.clock) clockHands(g, geo, '#2a2a33');
      if (geo.beacons && Math.floor(t * 1.2) % 2 === 0) for (const x of geo.beacons) { px(g, x - 1, c.GROUND - 26, '#ffa83a', 4, 4); px(g, x, c.GROUND - 26, '#ffe0a0', 1, 1); }
    }
    return city({ id: 'london', place: 'london', name: { en: 'London', ko: '런던', ja: 'ロンドン' },
      sky: { day: ['#7fa2c4', '#dce4ea'], dawn: ['#3c4278', '#f6b8a0'], dusk: ['#2c3066', '#f0907a'], night: ['#0a0d24', '#2a3060'] },
      pal: { far: ['#a8b4c2', '#262b52'], farTrim: ['#c2cad4', '#323a66'], road: ['#686c74', '#2e2e38'], roadD: ['#5c6068', '#26262f'],
        wall: ['#f0e4ce', '#d6c6a6'], wallD: ['#cdb898', '#a48e6c'], wallL: ['#faf2e2', '#eadabe'],
        stucco: [['#ece6da', '#5e5c6c'], ['#cfc8ba', '#46445a']],
        bricks: [[['#9a5a3c', '#583630'], ['#6e3e2a', '#3e241e']], [['#b07a52', '#60443a'], ['#7e5236', '#422e26']], [['#8a4a3a', '#4e2e2c'], ['#5e3226', '#36201c']]] },
      skin: { blade: '#1e4a32', awning: '#1e4a32', stripe: '#e8c66a', bladeDot: '#e8c66a' },
      drawFar, drawNear, drawStreet, anim,
      vehicles: [VEH.decker('#d8282a'), VEH.cab('#1e1e24'), VEH.car('#3a4a6a', '#2c3a54'), VEH.decker('#d8282a'), VEH.van('#f4f4f4'),
        VEH.cab('#1e1e24'), VEH.car('#c8c8cc', '#a8a8b0')] });
  })();

  // ── Rome: a ribbed dome over a basilica, a ruined arcaded arena, terracotta roofs with green shutters and washing
  //    lines, cypresses and umbrella pines, cobbles, a drinking fountain, scooters and tiny cars.
  const ROME_SIGNS = [['TRATTORIA', '#7a2a1e', '#ffe8b0'], ['GELATERIA', '#f2a6b8', '#2a1a12'], ['TABACCHI', '#1a2a5a', '#ffffff'], ['PIZZERIA', '#c8372d', '#ffffff'],
    ['FARMACIA', '#3fae5a', '#ffffff'], ['ALIMENTARI', '#2f6a3a', '#f4efe6'], ['OSTERIA', '#5a3a1e', '#ffcf3f'], ['ENOTECA', '#5a1a2a', '#f4efe6'],
    ['FORNO', '#e0a030', '#2a1a12'], ['HOTEL', '#2a2a33', '#f4efe6'], ['CAFFE', '#3a2a1e', '#ffe8b0'], ['BAR', '#2f6a3a', '#f4efe6']];
  THEMES.rome = (() => {
    function drawFar(g, c) {
      const { P, GROUND, CX } = c;
      farRow(g, c, { w: [14, 18], h: [44, 44], seed: 13, dip: 0, top(g2, cc, left, top, w, k, h) {
        px(g2, left - 1, top - 2, P.tileF, w + 2, 2);
        const kind = hash(k, 3) % 6;
        if (kind === 0) { px(g2, left + 3, top - 34, P.far, 6, 34); px(g2, left + 4, top - 30, P.farTrim, 1, 4); px(g2, left + 7, top - 30, P.farTrim, 1, 4); tri(g2, left + 5, top - 39, 5, P.tileF); }
        if (kind === 1 && w > 14) { for (let dy = 0; dy < 7; dy++) { const hw = Math.round(6 * Math.sqrt(1 - Math.pow(dy / 7, 2))); px(g2, left + (w >> 1) - hw, top - 3 - dy, P.farTrim, 2 * hw + 1, 1); } px(g2, left + (w >> 1), top - 12, P.farTrim, 1, 3); }
      } });
      for (const dx of [-128, -150, 120, 210, -240, 290]) { const x = CX + dx; umbrellaPine(g, x, GROUND - 30, 40 + (hash(dx, 1) % 14), P.pineF, P.pineF, P.pineF); }
      const bx = CX - 74;
      px(g, bx - 26, GROUND - 106, P.stone, 52, 106); px(g, bx + 14, GROUND - 106, P.stoneD, 12, 106);
      for (let x = bx - 24; x < bx + 26; x += 6) px(g, x, GROUND - 100, P.stoneD, 1, 100);
      px(g, bx - 28, GROUND - 108, P.stoneD, 56, 3); for (let x = bx - 26; x < bx + 27; x += 5) px(g, x, GROUND - 111, P.stoneD, 1, 3);
      dome(g, P, bx, GROUND - 108, 20, { stone: P.stone, stoneD: P.stoneD });
      for (const [dx, h] of [[-104, 48], [-112, 40], [150, 52], [160, 44]]) cypress(g, CX + dx, GROUND - 40, h, P.cyp, P.cypD);
    }
    function romeBldg(g, c, left, w, k) {
      const { P, GROUND } = c, h = 54 + (hash(k, 4) % 28), top = GROUND - h, [body, shade] = P.ochre[hash(k, 5) % P.ochre.length], sh = P.shutter[hash(k, 6) % P.shutter.length];
      px(g, left, top, body, w, h); px(g, left + w - 3, top, shade, 3, h);
      px(g, left - 2, top - 3, P.tile, w + 4, 3); for (let x = left - 2; x < left + w + 2; x += 2) px(g, x, top - 1, P.tileD, 1, 1); c.roof(g, left - 2, top - 3, w + 4);
      if (hash(k, 7) % 2) { px(g, left + 4, top - 9, P.iron, 1, 6); px(g, left + 14, top - 9, P.iron, 1, 6); px(g, left + 3, top - 9, P.iron, 13, 1); for (let x = left + 3; x < left + 16; x += 3) px(g, x, top - 8, P.plant, 2, 2); }
      const cols = []; for (let x = left + 5; x < left + w - 9; x += 11) cols.push(x);
      for (let y = top + 6; y < GROUND - 22; y += 12) cols.forEach((x) => {
        const closed = hash(x, y) % 4 === 0;
        px(g, x, y, closed ? sh : pane(P, x, y), 4, 7); px(g, x - 2, y, sh, 2, 7); px(g, x + 4, y, sh, 2, 7);
        if (closed) for (let r = y + 1; r < y + 7; r += 2) px(g, x, r, mix(sh, '#000000', 0.2), 4, 1);
        if (hash(x, y + 1) % 3 === 0) { px(g, x - 1, y + 7, P.tileD, 6, 1); px(g, x, y + 6, '#e8462c', 1, 1); px(g, x + 3, y + 6, '#f2a6b8', 1, 1); }
      });
      if (cols.length > 1 && hash(k, 8) % 2) {   // washing line between two windows
        const y = top + 16, x0 = cols[0] + 5, x1 = cols[1] - 2;
        for (let x = x0; x <= x1; x++) px(g, x, y + (x - x0 > 1 && x1 - x > 1 ? 1 : 0), P.iron);
        ['#f4f4f4', '#7fd1ff', '#f2a6b8'].forEach((cc, q) => { if (x0 + 1 + q * 3 + 2 < x1) px(g, x0 + 1 + q * 3, y + 2, cc, 2, 3); });
      }
      for (let x = left + 3; x + 8 < left + w - 2; x += 12) { px(g, x, GROUND - 13, shade, 9, 13); px(g, x + 1, GROUND - 11, P.lit ? '#ffcf7a' : '#4a3628', 7, 11); px(g, x + 2, GROUND - 12, P.lit ? '#ffcf7a' : '#4a3628', 5, 1); }
      // shop names as on a Roman street: trattoria, gelateria, bar, tobacconist, pizzeria, chemist, grocer, wine shop, bakery …
      const rs = hash(k, 9) % 4 ? pickSign(ROME_SIGNS, k, 19, tinyW, w - 14) : null;
      if (rs) tsign(g, left + ((w - tinyW(rs[0]) - 6) >> 1), GROUND - 24, rs[0], rs[1], rs[2]);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 6, start: 48, w: (k, side, i) => (side > 0 && i === 0 ? 104 : 40 + (hash(k, 1) % 14)), gap: (k, side, i) => (side > 0 && i === 0 ? 8 : hash(k, 9) % 3 === 0 ? 14 : 0) }, (left, w, k, side, i) => {
        if (side > 0 && i === 0) { arena(g, P, left, GROUND, w); return; }
        romeBldg(g, c, left, w, k);
        if (hash(k, 9) % 3 === 0) { const x = side < 0 ? left - 7 : left + w + 7; if (hash(k, 11) % 2) cypress(g, x, GROUND - 1, 44, P.cyp, P.cypD); else umbrellaPine(g, x, GROUND - 1, 50, P.pine, P.pineD, P.trunk); }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { cobble: true, centre: 'dash', lanes: false, slab: 6, furniture(g2, cc) {
        lamps(g2, cc, (gg, ccc, x) => LAMP.pair(gg, ccc, x, '#2a2a33'));
        const fx = CX - 58, ir = P.d('#3a4a40', '#22282a');   // drinking fountain
        px(g2, fx, GROUND - 12, ir, 5, 12); px(g2, fx - 1, GROUND - 13, ir, 7, 2); px(g2, fx + 5, GROUND - 9, ir, 3, 1); px(g2, fx - 1, GROUND - 1, ir, 9, 1);
        for (const x of [CX - 80, CX + 64]) { px(g2, x - 4, GROUND - 6, P.tile, 9, 6); px(g2, x - 3, GROUND - 6, P.tileD, 7, 1); cypress(g2, x, GROUND - 6, 20, P.cyp, P.cypD); }
      } });
    }
    function anim(g, c, t) {   // the fountain never stops running
      const x = c.CX - 51, y = c.GROUND - 9;
      for (let q = 0; q < 3; q++) { const ph = (t * 2 + q / 3) % 1; px(g, x, y + Math.round(ph * 8), night(c) ? '#8fb6e8' : '#bfe3f7', 1, 2); }
    }
    return city({ id: 'rome', place: 'rome', name: { en: 'Rome', ko: '로마', ja: 'ローマ' },
      sky: { day: ['#3f93d9', '#f2e8cc'], dawn: ['#3c3c7a', '#ffbe8a'], dusk: ['#3a2a60', '#ff9a50'], night: ['#0a0c26', '#2c2c62'] },
      pal: { far: ['#d8c4a4', '#2e2c50'], farTrim: ['#e6d6ba', '#3a385e'], tileF: ['#c4825e', '#3e3048'], pineF: ['#7e9a76', '#1e2c34'],
        stone: ['#eadcbc', '#6e6870'], stoneD: ['#c8b690', '#544e58'], tile: ['#b85a36', '#5a3434'], tileD: ['#8e4026', '#3e2426'],
        cyp: ['#2e5a32', '#152822'], cypD: ['#22462a', '#10201c'], pine: ['#3e6a3a', '#1a2c26'], pineD: ['#2e5230', '#14221e'], trunk: ['#7a5a3e', '#3a2e2a'], plant: ['#4f9a4a', '#2a4a34'],
        walk: ['#d6c8ae', '#5a5662'], walkD: ['#bcae94', '#4a4652'], road: ['#8a8278', '#3a3640'], roadD: ['#6e675e', '#2c2a32'],
        wall: ['#f6dcb0', '#dcbe90'], wallD: ['#d8b07c', '#ac8a5e'], wallL: ['#fdecc8', '#efd6aa'],
        ochre: [[['#dca060', '#6a4e44'], ['#b8823e', '#4e3a34']], [['#c8704a', '#5e3a36'], ['#a2563a', '#46302c']], [['#e8cc88', '#6e604e'], ['#c4a868', '#524a3e']], [['#e4b48a', '#6a5048'], ['#c09068', '#4e3c36']]],
        shutter: [['#3e6a3a', '#22362a'], ['#5a7a4a', '#2c3a2a'], ['#7a4a2a', '#3a2a22']] },
      skin: { blade: '#a8392a', awning: '#2f6a3a', bladeDot: '#e8c66a' },
      drawFar, drawNear, drawStreet, anim,
      vehicles: [VEH.scooter('#7ab89a'), VEH.mini('#8ac8e8'), VEH.scooter('#e8e0c8', '#8a5a3a'), VEH.taxi('#f4f4f4', '#d8d8dc', '#2a2a33'),
        VEH.mini('#f2d86a'), VEH.bus('#c8372d', '#8a8a94'), VEH.scooter('#c8372d', '#2a2a33')] });
  })();

  // ── Los Angeles: dry hills with a big MEOW sign, a downtown cluster with a crowned cylinder, palms everywhere, low pastel
  //    stucco shops with TACOS / MOTEL / DINER signs, convertibles and pickups on a wide sunny boulevard.
  THEMES.la = (() => {
    function drawFar(g, c) {
      const { P, GROUND, CX } = c;
      ridge(g, c, GROUND, 120, P.hillF, 4.1, P.hillFD);
      const hx = CX + 74, R = 120, Hh = 180;
      hill(g, hx, GROUND, R, Hh, P.hill, P.hillD);
      const lx = CX + 46, uL = (lx - hx) / R;   // the hillside letters, on one line below the slope
      tiny(g, 'MEOW', lx, GROUND - Math.round(Hh * Math.pow(Math.max(0, 1 - uL * uL), 0.55)) + 6, P.letters, 2);
      for (const [dx, h, w] of [[-150, 130, 16], [-106, 120, 12], [-124, 190, 20], [-52, 150, 16], [-88, 170, 18]]) {
        const left = CX + dx - (w >> 1), top = GROUND - h;
        px(g, left, top, P.far, w, h); px(g, left + w - 3, top, P.farD, 3, h);
        for (let yy = top + 3; yy < GROUND - 2; yy += 4) for (let xx = left + 2; xx < left + w - 2; xx += 3) if (hash(xx, yy) % 100 < (P.lit ? 38 : 55)) px(g, xx, yy, P.farWin, 1, 2);
        if (dx === -124) for (let r = 1; r < 10; r++) px(g, left, top - r, P.far, Math.max(2, w - r * 2), 1);   // sail top
      }
      const cx = CX - 70, h = 214;   // crowned cylinder tower
      for (let y = 0; y < h; y++) { px(g, cx - 10, GROUND - y, P.glassT, 21, 1); px(g, cx + 4, GROUND - y, P.farD, 7, 1); if (y % 4 === 0) px(g, cx - 9, GROUND - y, mix(P.glassT, '#ffffff', 0.2), 12, 1); }
      for (let r = 0; r < 3; r++) px(g, cx - 9 + r * 2, GROUND - h - 4 - r * 4, P.glassT, 19 - r * 4, 4);
      px(g, cx - 10, GROUND - h - 1, P.lit ? '#ffe08a' : P.farD, 21, 1); px(g, cx - 4, GROUND - h - 15, P.lit ? '#ffe08a' : P.farD, 9, 1);
      for (const dx of [-170, -40, 150, 200, 260, -230]) palm(g, P, CX + dx, GROUND - 30, 70 + (hash(dx, 3) % 30), hash(dx, 4) % 2 ? 1 : -1);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c, SIGNS = ['TACOS', 'MOTEL', 'DINER', 'SURF', 'FISH'];
      nearRow(c, { seed: 7, w: (k) => 44 + (hash(k, 1) % 20), gap: (k) => (hash(k, 9) % 2 ? 12 : 2) }, (left, w, k, side) => {
        const h = 28 + (hash(k, 4) % 18), top = GROUND - h, [body, trim] = P.stucco[hash(k, 5) % P.stucco.length];
        px(g, left, top, body, w, h); px(g, left, top, trim, w, 2);
        if (hash(k, 6) % 2) { px(g, left + 6, top - 4, body, w - 12, 4); px(g, left + 12, top - 7, body, w - 24, 3); px(g, left + 6, top - 4, trim, w - 12, 1); }
        c.roof(g, left, top, w);
        px(g, left + 3, top + 6, P.lit ? '#ffe2a0' : P.glass, w - 6, h - 12); for (let x = left + 3; x < left + w - 3; x += 9) px(g, x, top + 6, trim, 1, h - 12);
        px(g, left + 2, top + 4, ['#2ab0a8', '#e8508a', '#f2a03a'][hash(k, 7) % 3], w - 4, 2);
        const s = SIGNS[hash(k, 8) % SIGNS.length], sw = tinyW(s) + 6;
        tsign(g, left + ((w - sw) >> 1), top - 12, s, P.lit ? '#ff6aa8' : '#f4f0e8', P.lit ? '#ffffff' : '#c8372d');
        px(g, left + (w >> 1) - 1, top - 3, P.iron, 2, 3);
        if (hash(k, 9) % 2) palm(g, P, side < 0 ? left - 6 : left + w + 5, GROUND, 74 + (hash(k, 10) % 26), side);
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', slab: 10, furniture(g2, cc) {
        lamps(g2, cc, LAMP.arm, 130);
        palm(g2, P, CX - 60, GROUND, 96, -1); palm(g2, P, CX + 58, GROUND, 104, 1);
        const hyd = (x) => { px(g2, x, GROUND - 6, '#e8c43a', 4, 6); px(g2, x - 1, GROUND - 4, '#e8c43a', 6, 1); px(g2, x + 1, GROUND - 7, '#c8a42a', 2, 1); };
        hyd(CX - 96); hyd(CX + 170);
      } });
    }
    return city({ id: 'la', place: 'la', name: { en: 'Los Angeles', ko: '로스앤젤레스', ja: 'ロサンゼルス' },
      sky: { day: ['#3a9ae8', '#f8e4b8'], dawn: ['#3e3a7c', '#ffbe8a'], dusk: ['#3a2a6a', '#ff8048'], night: ['#0c0c2a', '#3a2c62'] },
      pal: { far: ['#b8c4d0', '#2a2c56'], farD: ['#a0aebc', '#22244a'], glassT: ['#9ec4dc', '#2c3a66'], hillF: ['#c8b48e', '#2a2a4a'], hillFD: ['#b4a07a', '#222240'],
        hill: ['#b49a6a', '#30304e'], hillD: ['#8f8a52', '#262642'], letters: ['#ffffff', '#c8ccdc'],
        walk: ['#e2dccc', '#605c66'], walkD: ['#ccc4b2', '#504c58'], road: ['#8c8c92', '#3a3a44'], roadD: ['#7c7c84', '#30303a'],
        wall: ['#fae0d2', '#e0c2b2'], wallD: ['#e0b4a4', '#b48c80'], wallL: ['#fff0e6', '#f2d8ca'],
        stucco: [[['#f2c6c8', '#6a4c5c'], ['#d89aa0', '#523a4a']], [['#bfe4d2', '#3e5a5a'], ['#8ec8b0', '#2e4848']], [['#f6e8c6', '#6a6458'], ['#e2c896', '#524c44']], [['#c6d8f2', '#444e6a'], ['#9ab8e0', '#343c56']]] },
      skin: { blade: '#e8508a', awning: '#2ab0a8', bladeDot: '#ffe9a0' },
      drawFar, drawNear, drawStreet,
      vehicles: [VEH.convertible('#d8352a'), VEH.pickup('#3a6aa8'), VEH.van('#f4f4f4'), VEH.car('#2a2a33', '#1e1e24'),
        VEH.bus('#e8762a', '#c8372d'), VEH.convertible('#5ac8c8', '#2a2a33'), VEH.car('#c8ccd2', '#a8aeb6')] });
  })();

  // ── Chicago: a black stepped tower of bundled tubes with twin antennas, an X-braced tapering tower, corn-cob towers,
  //    brick and terracotta blocks, and the elevated train rattling past on its steel deck.
  const CHICAGO_SIGNS = [['BAR', '#1a2a5a', '#ffcf3f'], ['DONUTS', '#f2a6b8', '#5a1a2a'], ['POPCORN', '#c8372d', '#ffe8b0'], ['BURGERS', '#e0a030', '#2a1a12'],
    ['HOT DOGS', '#c8372d', '#ffd84a'], ['PIZZA', '#2f6a3a', '#ffffff'], ['DINER', '#7fd1ff', '#1a2a5a'], ['BLUES', '#2a2a6a', '#9fd8ff'],
    ['TAVERN', '#5a3a1e', '#ffcf3f'], ['DELI', '#f4efe6', '#c8372d'], ['COFFEE', '#3a2a1e', '#ffe8b0'], ['BBQ', '#7a2a1e', '#ffd84a'], ['FRIES', '#ffcf3f', '#c8372d']];
  THEMES.chicago = (() => {
    function bundled(g, P, cx, base) {
      const b = P.d('#2c2e36', '#181a24'), l = P.d('#3e414c', '#242734'), cols = [[-15, 196], [-10, 282], [-5, 282], [0, 282], [5, 240], [10, 240]];
      cols.forEach(([dx, h], q) => {
        px(g, cx + dx, base - h, q % 2 ? b : l, 5, h);
        for (let y = base - h + 3; y < base; y += 3) if (P.lit ? hash(dx, y) % 3 === 0 : y % 6 === 0) px(g, cx + dx + 1 + (hash(y, dx) % 3), y, P.lit ? '#ffd76a' : P.d('#565a68', '#2c3040'), 1, 1);
      });
      for (const y of [base - 196, base - 240]) px(g, cx - 16, y, l, 32, 1);
      px(g, cx - 7, base - 322, '#d4d8de', 1, 40); px(g, cx + 1, base - 318, '#d4d8de', 1, 36);
      if (P.lit) { px(g, cx - 7, base - 323, '#ff4a3a'); px(g, cx + 1, base - 319, '#ff4a3a'); }
    }
    function braced(g, P, cx, base, H) {
      const b = P.d('#2a2c34', '#171922'), l = P.d('#565a66', '#30333e');
      for (let y = 0; y < H; y++) {
        const w = Math.round(13 - 5 * (y / H)), yy = base - y, s = (y % 36) / 36;
        px(g, cx - w, yy, b, 2 * w + 1, 1);
        if (y % 36 === 0) px(g, cx - w, yy, l, 2 * w + 1, 1);
        px(g, cx - w + Math.round(s * 2 * w), yy, l); px(g, cx + w - Math.round(s * 2 * w), yy, l);
        if (P.lit && y % 4 === 2 && hash(y, 3) % 2) px(g, cx - w + 1 + (hash(y, 5) % (2 * w - 1)), yy, '#ffd76a');
      }
      px(g, cx - 8, base - H - 3, l, 17, 3); px(g, cx - 5, base - H - 38, '#c8ccd4', 1, 36); px(g, cx + 4, base - H - 42, '#c8ccd4', 1, 40);
      if (P.lit) { px(g, cx - 5, base - H - 39, '#ff4a3a'); px(g, cx + 4, base - H - 43, '#ff4a3a'); }
    }
    function cob(g, P, cx, base, h) {
      const a = P.d('#e6e2d8', '#4a4c66'), d = P.d('#a8a49a', '#2c2e44');
      px(g, cx - 6, base - 30, d, 13, 30);
      for (let y = base - h; y < base - 30; y += 3) { px(g, cx - 7, y, a, 15, 2); px(g, cx - 6, y + 2, P.lit && hash(cx, y) % 2 ? '#ffd76a' : d, 13, 1); for (let x = cx - 6; x < cx + 8; x += 3) px(g, x, y + 1, d, 1, 1); }
      px(g, cx - 6, base - h - 2, a, 13, 2);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      farRow(g, c, { w: [16, 18], h: [124, 100], seed: 23, top(g2, cc, left, top, w, k) {
        const kind = hash(k, 3) % 4;
        if (kind === 0) { px(g2, left + 3, top - 6, P.far, w - 6, 6); px(g2, left + (w >> 1), top - 18, P.far, 1, 12); }
        if (kind === 1 && w > 12) for (let r = 1; r < 10; r++) px(g2, left + r, top - r, P.far, Math.max(1, w - 2 * r), 1);
        if (kind === 2) cc.roof(g2, left, top, w);
      } });
      if (W >= 380) { cob(g, P, CX + 168, GROUND, 120); cob(g, P, CX + 186, GROUND, 120); }
      bundled(g, P, CX - 72, GROUND);
      braced(g, P, CX + 76, GROUND, 236);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 8, w: (k) => 40 + (hash(k, 1) % 16), gap: (k) => (hash(k, 9) % 3 === 0 ? 6 : 0) }, (left, w, k, side, i) => {
        const h = 66 + (hash(k, 4) % 34), top = GROUND - h, [body, trim] = P.bricks[hash(k, 5) % P.bricks.length];
        px(g, left, top, body, w, h);
        px(g, left - 2, top, trim, w + 4, 3); px(g, left - 1, top + 3, trim, w + 2, 1); for (let x = left; x < left + w; x += 3) px(g, x, top + 4, trim, 1, 1);
        c.roof(g, left - 2, top, w + 4);
        const bay = hash(k, 6) % 2 && w > 46, bx = left + (w >> 1) - 7;
        for (let y = top + 8; y < GROUND - 14; y += 11) {
          for (let x = left + 4; x < left + w - 6; x += 8) { if (bay && x + 6 > bx && x < bx + 14) continue; px(g, x, y, trim, 6, 8); px(g, x + 1, y + 1, pane(P, x, y), 4, 6); }
          if (bay) { px(g, bx, y - 1, trim, 14, 10); px(g, bx + 1, y, pane(P, bx, y), 3, 8); px(g, bx + 5, y, pane(P, bx + 5, y), 4, 8); px(g, bx + 10, y, pane(P, bx + 10, y), 3, 8); }
        }
        px(g, left + 1, GROUND - 13, trim, w - 2, 13); px(g, left + 3, GROUND - 11, P.lit ? '#ffe2a0' : P.glass, w - 6, 11);
        // shop names as on a Chicago street: a bar, donuts, popcorn, burgers, hot dogs, deep-dish pizza, a diner, blues …
        const cs = i === 1 || hash(k, 7) % 5 ? pickSign(CHICAGO_SIGNS, k, 21, tinyW, w - 12) : null;
        if (cs) tsign(g, left + ((w - tinyW(cs[0]) - 6) >> 1), GROUND - 22, cs[0], cs[1], cs[2]);
      });
      elevated(g, c, GROUND - 46);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', manholes: [CX - 130, CX + 110], furniture(g2, cc) {
        lamps(g2, cc, LAMP.nyc);
        const box = (x, col) => { px(g2, x, GROUND - 9, col, 6, 9); px(g2, x - 1, GROUND - 10, col, 8, 2); px(g2, x + 1, GROUND - 7, '#2a2a33', 4, 1); };
        box(CX - 60, '#2f5fb8'); box(CX + 54, '#c8372d');
      } });
    }
    function anim(g, c, t) { steam(g, c, t); train(g, c, t, c.GROUND - 47, { speed: 46, cars: 4, body: '#b8bcc4', roof: '#8a8e98', stripe: '#c8372d' }); }
    return city({ id: 'chicago', place: 'chicago', name: { en: 'Chicago', ko: '시카고', ja: 'シカゴ' },
      sky: { day: ['#3b84cf', '#c9e2f4'], dawn: ['#34407c', '#ffb48a'], dusk: ['#2a2e68', '#ff8a5a'], night: ['#080c24', '#262f66'] },
      pal: { far: ['#98aac0', '#232850'], farTrim: ['#b2c2d4', '#30386a'],
        wall: ['#ece0cc', '#d2c2a6'], wallD: ['#ccb898', '#a28e6e'], wallL: ['#f6eedc', '#e6d6ba'],
        bricks: [[['#a65a42', '#5c3830'], ['#743c2c', '#3e241e']], [['#c88a5e', '#684a38'], ['#946040', '#46322a']], [['#d8c4a0', '#5e5a58'], ['#b09a76', '#46423e']], [['#8a5a4a', '#4c3430'], ['#5e3a2e', '#34221e']]] },
      skin: { blade: '#5aa8e0', awning: '#2a2a33', stripe: '#c8372d', bladeDot: '#e8462c', bladeInk: '#ffffff' },
      drawFar, drawNear, drawStreet, anim,
      vehicles: [VEH.bus('#e9e6df', '#2f5fb8'), VEH.taxi('#ffcf1a', '#e0b010', '#ffffff'), VEH.car('#2a2a33', '#1e1e24'), VEH.van('#f4f4f4', '#2f6fd8'),
        VEH.car('#8a2a2a', '#6a2020'), VEH.pickup('#5a6a7a'), VEH.car('#e9e6df', '#cfcac0')] });
  })();

  // ── Aqua City (Aquaffice's special edition): the city at the bottom of the sea. Sand and rocks instead of the street,
  //    kelp and coral, a sunken skyline with glass domes, light rays from the surface, rising bubbles, fish schools, a
  //    submarine and a whale in place of traffic. The tower gets a glass dome, brass portholes and coral. `water: true`
  //    tells the engine: no sun, moon, stars, clouds or falling weather (anim maps weather to murk, bubbles, marine snow).
  THEMES.ocean = (() => {
    const CORAL = ['#ff7a8a', '#ff9a4a', '#f25aa8', '#ffd04a', '#b07af2'];
    // Branching coral clump (x = foot centre, y = seabed line).
    function coral(g, x, y, h, col, P) {
      const dk = P.d(mix(col, '#000000', 0.25), mix(col, '#0a1830', 0.55)), cc = P.d(col, mix(col, '#0a1830', 0.4));
      px(g, x, y - h, cc, 2, h); px(g, x + 1, y - h, dk, 1, h);
      for (const [dx, f, hh] of [[-4, 0.55, 0.5], [4, 0.4, 0.6], [-2, 0.25, 0.35], [3, 0.75, 0.3]]) {
        const by = Math.round(y - h * f), bh = Math.max(2, Math.round(h * hh));
        line(g, x, by, x + dx, by - 2, cc); px(g, x + dx, by - 2 - bh, cc, 2, bh); px(g, x + dx, by - 3 - bh, mix(cc, '#ffffff', 0.25), 2, 1);
      }
      px(g, x, y - h - 1, mix(cc, '#ffffff', 0.25), 2, 1);
    }
    function rock(g, x, y, w, h, P) {
      for (let r = 0; r < h; r++) { const ww = Math.round(w * Math.sqrt(1 - Math.pow(1 - (r + 1) / h, 2))); px(g, x - (ww >> 1), y - h + r, r < 2 ? P.rockL : P.rock, ww, 1); }
      px(g, x - (w >> 1), y - 1, P.rockD, w, 1);
    }
    const shell = (g, x, y, col) => { px(g, x, y - 3, col, 5, 2); px(g, x + 1, y - 4, col, 3, 1); px(g, x + 1, y - 1, mix(col, '#000000', 0.2), 3, 1); px(g, x + 2, y - 4, mix(col, '#ffffff', 0.4), 1, 3); };
    const star = (g, x, y, col) => { px(g, x + 2, y - 5, col, 1, 2); px(g, x, y - 3, col, 5, 1); px(g, x + 1, y - 2, col, 3, 1); px(g, x, y - 1, col); px(g, x + 4, y - 1, col); };
    // Glass dome habitat with little lit pods inside (cx = centre, y = seabed line, r = radius).
    function habitat(g, c, cx, y, r, k) {
      const { P } = c;
      for (let q = -2; q <= 2; q++) { const w = 4 + (hash(k, q + 5) % 5), h = 6 + (hash(k, q + 9) % Math.max(4, r - 6)), x = cx + q * (r >> 2) - (w >> 1); px(g, x, y - h, P.pod, w, h); if (hash(k, q) % 2) px(g, x + 1, y - h + 2, P.lit ? '#7ff0e0' : P.glassW, w - 2, 1); }
      for (let dy = 0; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy));
        g.fillStyle = P.dome; g.fillRect(cx - w, y - dy, 2 * w + 1, 1);
        px(g, cx - w, y - dy, P.domeRim); px(g, cx + w, y - dy, P.domeRim);
      }
      for (const f of [-0.5, 0, 0.5]) for (let dy = 0; dy < r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); px(g, cx + Math.round(f * w), y - dy, P.domeRib); }
      px(g, cx - (r >> 1), y - r + 3, '#ffffffa0', 3, 1); px(g, cx - (r >> 1) - 1, y - r + 4, '#ffffff80', 1, 2);
      px(g, cx - r - 1, y - 2, P.rockD, 2 * r + 3, 2);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX } = c;
      ridge(g, c, GROUND - 8, 70, P.ridge, 2.2);
      // sunken skyline: towers with domes, broken tops and spires
      farRow(g, c, { w: [14, 16], h: [80, 90], dip: 14, col: P.far, winCol: P.farWin, seed: 3, top(g2, cc, left, top, w, k) {
        const kind = hash(k, 3) % 4, mid = left + (w >> 1);
        if (kind === 0) { disc(g2, mid, top, w >> 1, P.far); px(g2, mid, top - (w >> 1) - 6, P.far, 1, 6); }
        else if (kind === 1) { px(g2, mid - 1, top - 16, P.far, 2, 16); px(g2, mid - 3, top - 10, P.far, 6, 2); }
        else if (kind === 2) for (let x = left; x < left + w; x++) px(g2, x, top - (hash(x, k) % 6), P.far, 1, 6);   // broken top
        else tri(g2, mid, top - 9, 9, P.far);
      } });
      for (const [dx, r] of [[-150, 34], [168, 40], [-290, 26], [300, 30]]) habitat(g, c, CX + dx, GROUND, r, dx);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 11, w: (k) => 36 + (hash(k, 1) % 24), gap: (k) => (hash(k, 9) % 2 ? 14 : 4) }, (left, w, k) => {
        const kind = hash(k, 2) % 4, mid = left + (w >> 1);
        if (kind === 0) habitat(g, c, mid, GROUND, Math.min(26, (w >> 1) + 2), k);
        else if (kind === 1) {   // ruined colonnade with a fallen lintel
          const h = 34 + (hash(k, 3) % 20);
          for (let x = left + 2; x < left + w - 4; x += 8) { const hh = h - (hash(x, k) % 3 === 0 ? 14 : 0); px(g, x, GROUND - hh, P.stone, 4, hh); px(g, x + 3, GROUND - hh, P.stoneD, 1, hh); px(g, x - 1, GROUND - hh - 2, P.stone, 6, 2); }
          px(g, left, GROUND - h - 5, P.stone, w - 8, 3); px(g, left, GROUND - h - 3, P.stoneD, w - 8, 1);
          coral(g, left + 4, GROUND, 8, CORAL[hash(k, 5) % CORAL.length], P);
        } else if (kind === 2) {   // a round tube tower with portholes
          const h = 50 + (hash(k, 3) % 40), tw = Math.min(18, w - 6), x = mid - (tw >> 1);
          px(g, x, GROUND - h, P.tube, tw, h); px(g, x + tw - 4, GROUND - h, P.tubeD, 4, h); px(g, x + 1, GROUND - h, mix(P.tube, '#ffffff', 0.2), 2, h);
          for (let y = GROUND - h + 5; y < GROUND - 8; y += 9) { disc(g, mid, y + 2, 2, P.brass); px(g, mid - 1, y + 1, P.lit ? '#7ff0e0' : P.glassW, 3, 3); }
          disc(g, mid, GROUND - h, tw >> 1, P.tubeD); px(g, mid, GROUND - h - (tw >> 1) - 8, P.brass, 1, 8);
        } else {   // rocky mound covered in coral
          rock(g, mid, GROUND, w - 4, 16 + (hash(k, 3) % 14), P);
          for (let q = 0; q < 3; q++) coral(g, left + 6 + q * ((w - 12) >> 1), GROUND - 6 - (hash(k, q) % 6), 6 + (hash(k, q + 3) % 8), CORAL[hash(k, q + 7) % CORAL.length], P);
        }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c;
      px(g, 0, GROUND, P.sand, W, H - GROUND);
      for (let x = 0; x < W; x++) if (hash(x, 2) % 3 === 0) px(g, x, GROUND - 1, P.sand);
      for (let y = GROUND + 4, b = 0; y < H; y += 5, b++) for (let x = ((CX + b * 5) % 11) - 11; x < W; x += 11) px(g, x, y + ((x >> 3) % 2), P.sandD, 5, 1);   // ripples
      for (let i = 0; i < W / 6; i++) px(g, hash(i, 3) % W, GROUND + 2 + (hash(i, 4) % (H - GROUND - 4)), hash(i, 5) % 2 ? P.sandL : P.sandD);   // grains
      // stepping stones from the lobby door down to the front
      for (let q = 0; q < 5; q++) { const y = GROUND + 4 + q * 10, w = 14 + (q % 2) * 4; px(g, CX - (w >> 1) + (q % 2 ? 3 : -3), y, P.slab, w, 5); px(g, CX - (w >> 1) + (q % 2 ? 3 : -3), y + 4, P.slabD, w, 1); }
      // rocks, shells, starfish and coral scattered over the seabed (kept off the plaza in front of the tower)
      for (let i = 0; i < W / 22; i++) {
        const x = hash(i, 11) % W, y = GROUND + 8 + (hash(i, 12) % (H - GROUND - 12)), kind = hash(i, 13) % 6;
        if (Math.abs(x - CX) < 30) continue;
        if (kind === 0) rock(g, x, y, 10 + (hash(i, 14) % 10), 4 + (hash(i, 15) % 4), P);
        else if (kind === 1) shell(g, x, y, P.d('#f6d8c8', '#6a6a88'));
        else if (kind === 2) star(g, x, y, P.d(['#ff8a5a', '#f25a7a', '#ffc04a'][hash(i, 16) % 3], '#5a4a78'));
        else if (kind === 3) coral(g, x, y, 6 + (hash(i, 17) % 6), CORAL[hash(i, 18) % CORAL.length], P);
      }
      for (const dx of [-60, 56, -130, 140]) coral(g, CX + dx, GROUND + 2, 12 + (hash(dx, 1) % 8), CORAL[hash(dx, 2) % CORAL.length], P);
      // glowing anemone "lamps" where the other cities have street lights
      lamps(g, c, (g2, cc, x) => {
        rock(g2, x, GROUND + 1, 10, 4, P);
        const glowc = night(cc) ? '#9ff8ff' : '#ffb0d8';
        for (let q = 0; q < 5; q++) { px(g2, x - 4 + q * 2, GROUND - 8 + (q % 2), P.d('#f27aa8', '#5a7ac8'), 1, 6); px(g2, x - 4 + q * 2, GROUND - 9 + (q % 2), glowc); }
        if (night(cc)) { g2.fillStyle = '#7ff0ff22'; g2.fillRect(x - 10, GROUND - 16, 21, 16); }
      }, 130);
      return { lanes: [{ y: GROUND - 136, dir: 1 }, { y: GROUND + 42, dir: -1 }], walkY: GROUND + 4, manholes: [] };
    }
    // The tower's sea dressing: brass porthole rings round the agent windows, barnacles, coral at the foot and on the
    // setbacks, and a glass dome over the crown (the antenna pokes out of it).
    function extra(g, c, geo) {
      const { P, GROUND, CX } = c, { L, sh, s1, s2, slots } = geo;
      for (const sl of slots) { px(g, sl.x - 1, sl.y - 1, P.brass, sl.w + 2, sl.h + 2); px(g, sl.x - 1, sl.y - 1, mix(P.brass, '#ffffff', 0.3), sl.w + 2, 1); px(g, sl.x - 1, sl.y - 1, P.wall); px(g, sl.x + sl.w, sl.y - 1, P.wall); px(g, sl.x - 1, sl.y + sl.h, P.wall); px(g, sl.x + sl.w, sl.y + sl.h, P.wall); }
      // Not Aquaffice (cats, dogs, zoo, dinos live here): the tower stands dry inside an air pocket, so no barnacles or coral on it.
      const dry = !!c.species && c.species !== 'ocean';
      if (!dry) {
        for (let i = 0; i < 26; i++) { const x = L(sh.w) + 2 + (hash(i, 21) % (sh.w - 4)), y = sh.top + 4 + (hash(i, 22) % (GROUND - sh.top - 40)); px(g, x, y, P.barnacle, 2, 1); px(g, x, y + 1, mix(P.barnacle, '#000000', 0.25), 2, 1); }
        for (const [x, h, i] of [[L(sh.w) - 4, 16, 0], [L(sh.w) + sh.w + 2, 14, 1], [CX - 52, 10, 2], [CX + 50, 12, 3], [L(sh.w) + 4, 8, 4], [L(sh.w) + sh.w - 4, 9, 0]]) coral(g, x, GROUND, h, CORAL[i], P);
        coral(g, L(s1.w) + 3, s1.top, 7, CORAL[2], P); coral(g, L(sh.w) + sh.w - 5, sh.top, 8, CORAL[4], P); coral(g, L(sh.w) + 6, sh.top, 6, CORAL[3], P);
      }
      const r = 34, cy = s2.top + 4;
      for (let dy = 0; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy));
        g.fillStyle = P.dome; g.fillRect(CX - w, cy - dy, 2 * w + 1, 1);
        px(g, CX - w, cy - dy, P.domeRim); px(g, CX + w, cy - dy, P.domeRim);
      }
      for (const f of [-0.55, 0.55]) for (let dy = 0; dy < r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); px(g, CX + Math.round(f * w), cy - dy, P.domeRib); }
      px(g, CX - r - 2, cy, P.brass, 2 * r + 5, 2);
      for (let a = 0.55; a < 1.25; a += 0.04) px(g, Math.round(CX - Math.cos(a) * (r - 4)), Math.round(cy - Math.sin(a) * (r - 4)), '#ffffffb0');   // highlight arc
      if (dry) {   // the air pocket: a tall glass bell from the seabed to above the antenna, brass ring at its foot
        const R = 60, top = s2.top - 64, y0 = top + R;
        for (let y = top; y < GROUND; y++) {
          const dy = Math.max(0, y0 - y), w = Math.round(Math.sqrt(R * R - dy * dy));
          g.fillStyle = P.dome; g.fillRect(CX - w, y, 2 * w + 1, 1);
          g.fillStyle = '#f2fcff26'; g.fillRect(CX - w, y, 2 * w + 1, 1);   // air is paler than the water around it
          px(g, CX - w, y, P.domeRim, 2, 1); px(g, CX + w - 1, y, P.domeRim, 2, 1);
          if (dy > R - 3) px(g, CX - w, y, P.domeRim, 2 * w + 1, 1);                                   // the crown closes
        }
        for (const f of [-0.5, 0.5]) for (let y = top + 2; y < GROUND; y += 2) { const dy = Math.max(0, y0 - y), w = Math.round(Math.sqrt(R * R - dy * dy)); px(g, CX + Math.round(f * w), y, P.domeRib); }
        for (let q = 0.5; q < 1.3; q += 0.03) px(g, Math.round(CX - Math.cos(q) * (R - 5)), Math.round(y0 - Math.sin(q) * (R - 5)), '#ffffffc0');   // glint on the crown
        px(g, CX - R + 5, y0 + 6, '#ffffff90', 1, 46); px(g, CX - R + 7, y0 + 14, '#ffffff60', 1, 22);       // glint down the side
        px(g, CX - R - 3, GROUND - 3, P.brass, 2 * R + 7, 3); px(g, CX - R - 3, GROUND - 3, mix(P.brass, '#ffffff', 0.35), 2 * R + 7, 1);
      }
    }
    // ── Swimmers in place of vehicles (drawn facing right)
    const school = (col) => ({ w: 30, h: 13, draw(g, nt) {
      for (const [x, y] of [[0, 2], [9, 0], [18, 3], [5, 8], [14, 7], [23, 9]]) {
        const cc = nt ? mix(col, '#7ff0e0', 0.35) : col;
        px(g, x + 1, y, cc, 4, 3); px(g, x, y, cc, 1, 1); px(g, x, y + 2, cc, 1, 1); px(g, x + 5, y + 1, cc, 1, 1); px(g, x + 4, y, '#14181e', 1, 1); px(g, x + 1, y + 2, mix(cc, '#ffffff', 0.4), 3, 1);
      }
    } });
    const sub = { w: 40, h: 18, draw(g, nt) {
      const y = '#f2c43a', yd = '#c8962a';
      px(g, 24, 0, '#5a5a66', 1, 3); px(g, 24, 0, '#5a5a66', 4, 1);
      px(g, 17, 3, y, 11, 5); px(g, 17, 3, mix(y, '#ffffff', 0.3), 11, 1);
      px(g, 6, 7, y, 30, 9); px(g, 4, 8, y, 34, 7); px(g, 3, 10, y, 36, 3); px(g, 6, 14, yd, 30, 2);
      for (const x of [12, 20, 28]) { px(g, x, 9, '#8a6a2a', 4, 4); px(g, x + 1, 10, nt ? '#ffe08a' : '#9fd8ff', 2, 2); }
      px(g, 0, 9, '#5a5a66', 3, 5); px(g, 1, 7, '#5a5a66', 1, 9);
      if (nt) { g.fillStyle = '#fff6c040'; g.fillRect(39, 9, 1, 4); px(g, 38, 10, '#fff6c8', 2, 2); }
    } };
    const whale = { w: 60, h: 22, draw(g, nt) {
      const b = nt ? '#2a4a7a' : '#3e6ab0', bl = nt ? '#4a6a9a' : '#e8f0f8';
      for (let r = 0; r < 14; r++) { const w = Math.round(44 * Math.sqrt(1 - Math.pow((r - 7) / 7.5, 2))); px(g, 54 - w, 4 + r, b, w, 1); }
      px(g, 14, 12, bl, 38, 4); for (let x = 18; x < 50; x += 4) px(g, x, 13, mix(bl, b, 0.4), 1, 3);
      px(g, 0, 2, b, 5, 3); px(g, 0, 12, b, 5, 3); px(g, 3, 5, b, 9, 7); px(g, 8, 8, b, 8, 3);
      px(g, 46, 9, '#0e1424', 2, 2); px(g, 30, 16, mix(b, '#000000', 0.2), 8, 3);
    } };
    const jelly = (col) => ({ w: 11, h: 15, draw(g, nt) {
      const cc = nt ? '#9ff8ff' : col;
      px(g, 2, 0, cc, 7, 1); px(g, 1, 1, cc, 9, 3); px(g, 0, 4, cc, 11, 2); px(g, 2, 1, '#ffffff80', 2, 1);
      for (const x of [1, 4, 6, 9]) for (let y = 6; y < 15; y++) px(g, x + ((y >> 2) % 2), y, mix(cc, '#ffffff', 0.2) + 'b0');
    } });
    const turtle = { w: 24, h: 11, draw(g, nt) {
      const sh = nt ? '#3e5a4a' : '#7a6a3a', sk = nt ? '#4a6a5a' : '#8cc46a';
      px(g, 4, 1, sh, 13, 1); px(g, 2, 2, sh, 17, 5); px(g, 4, 7, sh, 13, 1); for (const x of [5, 9, 13]) px(g, x, 3, mix(sh, '#000000', 0.25), 3, 2);
      px(g, 19, 3, sk, 4, 3); px(g, 21, 3, '#14100e'); px(g, 6, 8, sk, 4, 3); px(g, 14, 8, sk, 4, 3); px(g, 0, 4, sk, 2, 2);
    } };
    const manta = { w: 32, h: 11, draw(g, nt) {
      const b = nt ? '#2a3a5a' : '#3a4a68';
      for (let r = 0; r < 7; r++) { const w = 4 + r * 4; px(g, 18 - (w >> 1), 1 + r, b, w, 1); }
      px(g, 4, 8, b, 26, 1); px(g, 14, 8, '#e8eef4', 8, 1); px(g, 0, 5, b, 6, 1); px(g, 26, 2, b, 2, 2); px(g, 25, 3, '#0e1424');
    } };
    // ── Per-frame water: light rays, caustics, kelp, bubbles, plankton glow at night, marine snow, storm murk.
    function anim(g, c, t) {
      const { W, GROUND, CX, H, cat, light } = c, nt = light === 'night', stormy = cat === 'rain' || cat === 'thunder', murky = stormy || cat === 'overcast' || cat === 'fog';
      if (!nt) {   // god rays from the surface, slanting and drifting
        const a = (light === 'day' ? 0.075 : 0.045) * (murky ? 0.45 : 1);
        g.fillStyle = `rgba(230,250,255,${a})`;
        const n = Math.max(3, Math.round(W / 110));
        for (let i = 0; i < n; i++) {
          const x0 = (hash(i, 71) % (W + 120)) - 60 + Math.sin(t * 0.13 + i * 1.7) * 18, w0 = 8 + (hash(i, 72) % 18), len = GROUND - 30 - (hash(i, 73) % 90);
          for (let y = 0; y < len; y += 2) g.fillRect(Math.round(x0 + y * 0.32), y, Math.round(w0 * (1 + y / 260)), 2);
        }
        g.fillStyle = `rgba(255,255,255,${murky ? 0.12 : 0.22})`;   // caustic shimmer near the surface and on the sand
        for (let i = 0; i < W / 9; i++) { const x = (hash(i, 74) % W) + Math.round(Math.sin(t * 1.3 + i) * 3), y = 2 + (hash(i, 75) % 26); if ((hash(i, 76) + Math.floor(t * 3)) % 3) g.fillRect(x, y, 3 + (i % 3), 1); }
        for (let i = 0; i < W / 14; i++) { const x = (hash(i, 77) % W) + Math.round(Math.sin(t * 1.1 + i * 2) * 2), y = GROUND + 6 + (hash(i, 78) % (H - GROUND - 8)); if ((hash(i, 79) + Math.floor(t * 2.5)) % 4 < 2) g.fillRect(x, y, 3, 1); }
      }
      // kelp swaying (rooted on the seabed line, off the plaza)
      const kelp = nt ? '#1e4a3a' : '#3f9a5a', kelpD = nt ? '#163a2e' : '#2f7a46';
      for (let i = 0; i < W / 26; i++) {
        const x0 = hash(i, 81) % W; if (Math.abs(x0 - CX) < 62) continue;
        const h = 30 + (hash(i, 82) % 60), ph = hash(i, 83) % 7;
        for (let y = 0; y < h; y += 2) { const sw = Math.sin(t * 0.9 + ph + y * 0.07) * 4 * (y / h); px(g, x0 + sw, GROUND + 2 - y, y % 6 < 2 ? kelpD : kelp, 2, 2); if (y % 10 === 4) px(g, x0 + sw + (y % 20 ? 2 : -2), GROUND + 2 - y, kelp, 2, 1); }
      }
      // bubbles: more when stormy, plus a stream from the tower dome vent
      g.fillStyle = nt ? 'rgba(170,240,255,0.55)' : 'rgba(235,250,255,0.75)';
      const nb = Math.round((W / 14) * (stormy ? 2.2 : 1));
      for (let i = 0; i < nb; i++) {
        const sp = 12 + (hash(i, 91) % 16), y = GROUND + 4 - ((hash(i, 92) % (GROUND + 30)) + t * sp) % (GROUND + 30), x = (hash(i, 93) % W) + Math.round(Math.sin(t * 2 + i) * 2);
        const big = hash(i, 94) % 5 === 0; g.fillRect(x, Math.round(y), big ? 2 : 1, big ? 2 : 1);
      }
      for (let i = 0; i < 6; i++) { const y = c.layout.beacon.y + 40 - ((t * 16 + i * 9) % 60); g.fillRect(CX + 6 + Math.round(Math.sin(t * 3 + i) * 1.5), Math.round(y), i % 3 ? 1 : 2, i % 3 ? 1 : 2); }
      if (nt) {   // bioluminescent plankton, pulsing
        for (let i = 0; i < W / 8; i++) { const on = (Math.sin(t * 1.6 + i * 1.3) + 1) / 2; if (on < 0.4) continue; px(g, (hash(i, 95) % W) + Math.round(Math.sin(t * 0.4 + i) * 3), hash(i, 96) % (GROUND - 10), on > 0.85 ? '#c8fff4' : i % 3 ? '#5ff0d8' : '#8ab8ff'); }
      }
      if (cat === 'snow') {   // marine snow drifting down
        g.fillStyle = 'rgba(240,248,255,0.7)';
        for (let i = 0; i < W / 5; i++) { const y = ((hash(i, 97) % H) + t * (3 + (i % 4))) % H; g.fillRect((hash(i, 98) % W) + Math.round(Math.sin(t * 0.6 + i) * 3), Math.round(y), 1, 1); }
      }
      if (murky) { g.fillStyle = stormy ? 'rgba(8,24,40,0.22)' : 'rgba(40,70,90,0.16)'; g.fillRect(0, 0, W, H); }
      if (cat === 'thunder' && !reducedMotion && Math.floor(t * 2) % 23 === 0) { g.fillStyle = 'rgba(220,240,255,0.18)'; g.fillRect(0, 0, W, Math.round(GROUND * 0.4)); }
    }
    return city({ id: 'ocean', water: true, porthole: true, name: { en: 'Aqua City (under the sea)', ko: '아쿠아시티 (바닷속)', ja: 'アクアシティ（海底）' },
      sky: { day: ['#5ac4ec', '#1a64a0'], dawn: ['#5a9ac8', '#1a4a80'], dusk: ['#4a7ab8', '#183e72'], night: ['#0c2a4c', '#030c1c'] },
      pal: { far: ['#3a86b4', '#0d2846'], farWin: ['#5aa6d0', '#5ff0d8'], ridge: ['#2f72a0', '#0a2038'],
        dome: ['#c8f4ff38', '#7ff0ff22'], domeRim: ['#e6faffb0', '#9ff8ffa0'], domeRib: ['#e6faff60', '#9ff8ff50'], pod: ['#2a6a94', '#0e2c4a'], glassW: ['#9fe0f8', '#2a4a6a'],
        stone: ['#9ab8c0', '#2e4658'], stoneD: ['#7898a4', '#22384a'], tube: ['#6aa4bc', '#1e3e58'], tubeD: ['#4e86a0', '#152e46'], brass: ['#d4aa50', '#8a7040'],
        rock: ['#6a8494', '#22384a'], rockL: ['#8aa4b0', '#2e4a5e'], rockD: ['#4e6878', '#182a3a'], barnacle: ['#d8dcd0', '#6a7a88'],
        sand: ['#e6d6a8', '#3a4a5e'], sandD: ['#cdbb8a', '#2e3c50'], sandL: ['#f4e8c4', '#4a5a70'], slab: ['#c8c0b0', '#4a5266'], slabD: ['#a49c8c', '#363e52'],
        wall: ['#bcdcd6', '#5a7a8a'], wallD: ['#94bcb6', '#44606e'], wallL: ['#d8eeea', '#6e8e9e'],
        vacant: (l) => (l === 'night' ? '#163a5a' : l === 'eve' ? '#5a8ab0' : '#7ab8d8'), glass: ['#a8e0f0', '#2a4a6a'] },
      skin: { blade: '#2a8ab8', awning: '#e85a7a', stripe: '#ffe9a0', bladeDot: '#ffd04a', bladeInk: '#ffffff', roofc: '#2a4a5a', antenna: '#8a9aa8', extra },
      drawFar, drawNear, drawStreet, anim,
      vehicles: [school('#ffd04a'), sub, school('#c8d8e8'), whale, jelly('#f6b4de'), turtle, school('#ff8a5a'), manta, jelly('#b2caf8')] });
  })();


  // ══ ENGINE ══════════════════════════════════════════════════════════════════════════════════════════
  const PLACES = { seoul: [37.57, 126.98], tokyo: [35.68, 139.69], paris: [48.86, 2.35], nyc: [40.71, -74.01],
    london: [51.51, -0.13], rome: [41.9, 12.5], la: [34.05, -118.24], chicago: [41.88, -87.63] };
  let opt = null, root, cv, g, ui = {};
  let W = 0, H = 0, scale = 1, GROUND = 0, CX = 0;
  let tiltIOS = null;       // iOS only: () => whether motion access was granted in this session
  let tiltAsk = () => {};   // set up in panHooks on iPhone: asks for motion access (needs a tap)
  const tiltOn = () => lsGet(PREFIX() + 'cityTilt') !== 'off';   // per device; a "no" to the iPhone prompt turns it off
  let PAN = 0, panOff = 0, tiltOff = 0, drag = null;   // touch screens: city drawn PAN base px wider on each side (swipe / tilt to peek)
  let theme = THEMES.manhattan, ctx = null, layout = null, street = null;
  let skyC = null, cityC = null, skyKey = '', cityKey = '';
  let agents = [], walkers = [];
  let mode = 'city', timer = 0, wx = null, flash = 0, nextFlash = 0;
  const force = {};
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

  (new URLSearchParams(location.search).get('weather') || '').split(',').forEach((w) => {
    if (['day', 'dawn', 'dusk', 'night'].includes(w)) force.tod = w;
    else if (['clear', 'partly', 'overcast', 'fog', 'rain', 'snow', 'thunder'].includes(w)) force.cat = w;
  });

  // ── Sun / time of day. Times are absolute ms; without weather the local clock gives 06:00–18:00.
  function sunTimes(now) {
    if (wx && wx.rise && wx.rise.length >= 2) {
      const r = wx.rise.map((s) => s * 1000), s = wx.set.map((x) => x * 1000);
      // pick the day whose [sunset of previous day, sunrise of next] window contains now
      let i = r.findIndex((v, k) => now < (s[k] || Infinity) || k === r.length - 1);
      if (i < 0) i = 0;
      return { rise: r[i], set: s[i], setPrev: i > 0 ? s[i - 1] : s[i] - 864e5, riseNext: r[i + 1] || r[i] + 864e5 };
    }
    const d = new Date(now); d.setHours(6, 0, 0, 0); const rise = +d; d.setHours(18); const set = +d;
    return { rise, set, setPrev: set - 864e5, riseNext: rise + 864e5 };
  }
  function timeOfDay(now) {
    const st = sunTimes(now), M = 60000;
    let tod = 'night';
    if (now >= st.rise - 40 * M && now < st.rise + 30 * M) tod = 'dawn';
    else if (now >= st.rise + 30 * M && now < st.set - 30 * M) tod = 'day';
    else if ((now >= st.set - 30 * M && now < st.set + 40 * M) || (now >= st.setPrev && now < st.setPrev + 40 * M)) tod = 'dusk';
    if (force.tod) tod = force.tod;
    let body, p;
    if (force.tod) { body = tod === 'night' ? 'moon' : 'sun'; p = { dawn: 0.06, day: 0.38, dusk: 0.94, night: 0.4 }[tod]; }
    else if (now >= st.rise && now <= st.set) { body = 'sun'; p = (now - st.rise) / (st.set - st.rise); }
    else { body = 'moon'; p = now > st.set ? (now - st.set) / (st.riseNext - st.set) : (now - st.setPrev) / (st.rise - st.setPrev); }
    return { tod, body, p: clamp(p, 0, 1) };
  }
  const weatherCat = () => force.cat || (wx && wx.cat) || 'clear';
  const lightOf = (tod) => (tod === 'day' ? 'day' : tod === 'night' ? 'night' : 'eve');

  // ── Layout: fit the viewport height; integer device-pixel scale when it doesn't add too much sky.
  function fit() {
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight, dpr = devicePixelRatio || 1;
    let K = Math.floor((vh * dpr) / HD);
    if (vw < vh && K >= 3) K--;   // phones (portrait): one step smaller, so the tower leaves sky for the title
    if (K >= 2 && (vh * dpr) / K <= HD * 1.4) { H = Math.ceil((vh * dpr) / K); W = Math.ceil((vw * dpr) / K); scale = K / dpr; }
    else { H = HD; scale = vh / HD; W = Math.ceil(vw / scale); }
    PAN = coarse ? Math.round(W * 0.35) : 0; W += 2 * PAN;
    GROUND = H - STREET; CX = W >> 1;
    cv.width = W; cv.height = H;
    cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px';
    cityKey = skyKey = '';
    applyPan(0, false);
  }
  // ── Peek sideways (touch screens): swipe drags the street, letting go springs back; tilting the phone shifts the view.
  //    The canvas, the tower's tap target and the hint move together with a CSS transform (smooth even at ~10 fps drawing).
  const coarse = matchMedia('(pointer: coarse)').matches;
  const panMax = () => PAN * scale;
  function applyPan(off, animate) {
    panOff = off = clamp(off, -panMax(), panMax());
    const tr = animate ? 'transform .45s cubic-bezier(.2,.8,.25,1)' : 'none';
    cv.style.transition = tr; cv.style.transform = `translateX(${(-PAN * scale + off).toFixed(1)}px)`;
    if (ui.tower) { ui.tower.style.transition = tr; ui.tower.style.transform = `translateX(${off.toFixed(1)}px)`; }
    if (ui.hint) { ui.hint.style.transition = tr; ui.hint.style.transform = `translate(calc(-50% + ${off.toFixed(1)}px), -100%)`; }
  }
  function panHooks() {
    if (!coarse) return;
    let swallow = false;
    root.addEventListener('pointerdown', (e) => {
      if (mode !== 'city' || e.pointerType === 'mouse' || drag) return;
      drag = { id: e.pointerId, x0: e.clientX, start: panOff, moved: false };
    });
    root.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved && Math.abs(dx) > 8) drag.moved = true;
      if (drag.moved) applyPan(drag.start + dx, false);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) swallow = true;   // a swipe that ends on the tower must not open the office
      drag = null; applyPan(mode === 'city' ? tiltOff : 0, true);
    };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    root.addEventListener('click', (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    root.addEventListener('pointerdown', () => { swallow = false; }, true);
    // Tilt: Android just sends deviceorientation. iOS needs requestPermission() from a user gesture, shows a system
    // prompt for it, and a home-screen app forgets the answer when it closes — so asking at launch meant a popup every
    // time the app was opened. On iOS we therefore never ask by ourselves: tilting is off when the app opens, and
    // Settings → "Tilt the phone" turns it on for this session (one prompt, from that tap).
    if (reducedMotion || typeof DeviceOrientationEvent === 'undefined') return;
    let base = null, rq = 0;
    const onTilt = (e) => {
      if (e.gamma == null || e.beta == null || !tiltOn()) return;
      const a = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      const v = a === 90 ? e.beta : (a === -90 || a === 270) ? -e.beta : a === 180 ? -e.gamma : e.gamma;
      if (base == null) base = v;
      base += (v - base) * 0.005;                        // slowly re-centre on however the phone is held
      const target = -clamp((v - base) / 20, -1, 1) * panMax() * 0.8;
      tiltOff += (target - tiltOff) * 0.25;
      if (mode !== 'city' || drag || rq) return;
      rq = requestAnimationFrame(() => { rq = 0; if (mode === 'city' && !drag) applyPan(tiltOff, false); });
    };
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') { addEventListener('deviceorientation', onTilt); return; }
    let asking = false, on = false;
    const ask = () => {
      if (asking || on || !tiltOn()) return;
      asking = true;
      DeviceOrientationEvent.requestPermission().then((r) => {
        if (r === 'granted') { on = true; addEventListener('deviceorientation', onTilt); off(); }
        else { off(); lsSet(PREFIX() + 'cityTilt', 'off'); }   // "no": stop asking on this device (Settings turns it back on)
      }).catch(() => {}).finally(() => { asking = false; });
    };
    tiltAsk = ask;
    tiltIOS = () => on;
    const off = () => {};
  }
  function contextFor(light) {
    return { W, H, GROUND, CX, light, cat: weatherCat(), P: theme.palette(light), rnd, hash, px, tri, text, textW, mix,
      blade: opt.label('cityBlade'), species: opt.species ? opt.species() : 'cat',
      roof: (gg, x, y, w) => { if (weatherCat() === 'snow' && !theme.water) { px(gg, x, y - 2, '#f4f8ff', w, 2); px(gg, x + 1, y - 3, '#ffffff', w - 2, 1); } } };
  }
  // Static city layer (rebuilt when size, light, weather category, theme or language changes).
  function buildCity(light) {
    const key = [W, H, light, weatherCat(), theme.id, opt.label('cityBlade'), opt.species ? opt.species() : 'cat'].join('|');
    if (key === cityKey) return;
    cityKey = key;
    ctx = contextFor(light);
    cityC = cityC || document.createElement('canvas'); cityC.width = W; cityC.height = H;
    const cg = cityC.getContext('2d'); cg.clearRect(0, 0, W, H);
    theme.drawFar(cg, ctx);
    if (ctx.light !== 'day') { cg.fillStyle = ctx.light === 'night' ? '#0a0c2040' : '#3a204020'; cg.fillRect(0, 0, W, GROUND); }
    theme.drawNear(cg, ctx);
    street = theme.drawStreet(cg, ctx);
    layout = theme.drawTower(cg, ctx);
    ctx.layout = layout; ctx.street = street;
    vehCache.clear();
    makeWalkers();
    place();
  }
  // Sky layer: gradient bands with dithered edges, sun or moon, stars. Rebuilt every minute at most.
  function buildSky(info) {
    const cat = weatherCat(), key = [W, H, info.tod, cat, Math.round(info.p * 200), theme.id].join('|');
    if (key === skyKey) return;
    skyKey = key;
    skyC = skyC || document.createElement('canvas'); skyC.width = W; skyC.height = H;
    const sg = skyC.getContext('2d');
    let [top, bot] = theme.sky[info.tod];
    if (theme.water) {   // under the sea: deeper = darker, a bright wavy surface at the top, a soft sun patch by day; no stars
      if (['rain', 'thunder', 'overcast', 'fog'].includes(cat)) { top = mix(top, '#2a4a60', 0.35); bot = mix(bot, '#081624', 0.3); }
      const n = 14, bh = Math.ceil(GROUND / n) + 1;
      for (let i = 0; i < n; i++) {
        const col = mix(top, bot, Math.pow(i / (n - 1), 0.8)), y = i * bh; px(sg, 0, y, col, W, bh);
        if (i < n - 1) { const nx = mix(top, bot, Math.pow((i + 1) / (n - 1), 0.8)); for (let x = (i % 2); x < W; x += 2) px(sg, x, y + bh - 1, nx); }
      }
      px(sg, 0, GROUND, bot, W, H - GROUND);
      const surf = mix(top, '#ffffff', info.tod === 'night' ? 0.12 : 0.4);
      for (let x = 0; x < W; x++) px(sg, x, 0, surf, 1, 2 + Math.round(1.5 + Math.sin(x * 0.11) * 1.5 + Math.sin(x * 0.037) * 1));
      if (info.tod !== 'night') { const x = Math.round(W * 0.06 + info.p * W * 0.88); sg.globalAlpha = 0.18; disc(sg, x, 0, 26, '#ffffff'); sg.globalAlpha = 0.25; disc(sg, x, 0, 12, '#ffffff'); sg.globalAlpha = 1; }
      return;
    }
    const grey = { overcast: 0.6, rain: 0.65, snow: 0.5, thunder: 0.75, fog: 0.45 }[cat] || 0;
    if (grey) { const gr = info.tod === 'night' ? '#1a1c24' : cat === 'thunder' ? '#4a4c58' : '#8e98a6'; top = mix(top, gr, grey); bot = mix(bot, info.tod === 'night' ? '#2a2e3a' : '#c4cad2', grey); }
    const n = 12, bh = Math.ceil(GROUND / n) + 1;
    for (let i = 0; i < n; i++) {
      const col = mix(top, bot, i / (n - 1)), y = i * bh; px(sg, 0, y, col, W, bh);
      if (i < n - 1) { const nx = mix(top, bot, (i + 1) / (n - 1)); for (let x = (i % 2); x < W; x += 2) px(sg, x, y + bh - 1, nx); }
    }
    px(sg, 0, GROUND, bot, W, H - GROUND);
    const night = info.tod === 'night';
    if (night || info.tod === 'dusk' && info.p > 0.9) {
      const nStars = Math.round((W * GROUND) / 650);
      for (let i = 0; i < nStars; i++) { const h = hash(i, 7); const y = (h >>> 9) % Math.max(1, GROUND - 120); px(sg, h % W, y, (h & 7) ? '#cfd6ff' : '#ffffff'); }
    }
    if (grey >= 0.6 && cat !== 'snow') return;             // heavy clouds hide the sun / moon
    const horizon = GROUND - 30, peak = Math.max(18, GROUND - 300);
    const x = Math.round(W * 0.06 + info.p * W * 0.88), y = Math.round(horizon - Math.sin(Math.PI * info.p) * (horizon - peak));
    if (info.body === 'sun') {
      const warm = info.tod !== 'day';
      sg.globalAlpha = 0.25; disc(sg, x, y, 11, warm ? '#ffcf8a' : '#fff6c0'); sg.globalAlpha = 1;
      disc(sg, x, y, 7, warm ? '#ffb04a' : '#ffe680'); disc(sg, x - 2, y - 2, 3, warm ? '#ffd08a' : '#fff6c0');
    } else {
      // phase 0 = new, 0.5 = full; a thin crescent is kept even near new moon so the moon stays visible
      const phase = (((Date.now() / 864e5 - 6.8) / 29.53) % 1 + 1) % 1, lit = 1 - Math.abs(phase - 0.5) * 2;
      const m = document.createElement('canvas'); m.width = m.height = 15; const mg = m.getContext('2d');
      disc(mg, 7, 7, 6, '#fff6c8'); px(mg, 5, 6, '#e6dcae', 2, 2); px(mg, 8, 9, '#e6dcae', 2, 1);
      const off = Math.round(clamp(lit, 0.18, 1) * 12) * (phase < 0.5 ? -1 : 1);
      if (lit < 0.94) { mg.globalCompositeOperation = 'destination-out'; disc(mg, 7 + off, 7, 6, '#000'); }
      sg.globalAlpha = 0.12 + lit * 0.12; disc(sg, x, y, 10, '#fff6c8'); sg.globalAlpha = 1;
      sg.drawImage(m, x - 7, y - 7);
    }
  }

  // ── Clouds: a few pre-shaped puffs drifting with the wind.
  function cloudShape(g2, x, y, w, col, shade) {
    px(g2, x, y + 4, col, w, 5); px(g2, x + (w >> 3), y + 1, col, w >> 1, 4); px(g2, x + (w >> 1), y, col, (w >> 2) + 2, 5);
    px(g2, x + 2, y + 8, shade, w - 2, 1);
  }
  function drawClouds(g2, t, info) {
    const cat = weatherCat();
    const n = { clear: 3, partly: 7, overcast: 16, fog: 8, rain: 14, snow: 12, thunder: 16 }[cat];
    const night = info.tod === 'night';
    const dark = cat === 'rain' || cat === 'thunder' || cat === 'overcast';
    const col = night ? (dark ? '#2e3340' : '#3a4166') : info.tod !== 'day' ? (dark ? '#8a7f8a' : '#ffd8c8') : dark ? '#b7bec8' : '#ffffff';
    const shade = night ? '#232838' : dark ? '#8f96a2' : info.tod !== 'day' ? '#e0a8a0' : '#dfeaf2';
    const wind = clamp((wx && wx.wind) || 8, 3, 40) / 4;
    const count = Math.round(n * Math.max(1, W / 420));
    for (let i = 0; i < count; i++) {
      const w = 22 + (hash(i, 31) % 40), sp = wind * (0.6 + w / 60), span = W + 80;
      const x = (((hash(i, 32) % span) + t * sp) % span) - 60, y = 14 + (hash(i, 33) % Math.max(20, GROUND - 190));
      cloudShape(g2, Math.round(x), y, w, col, shade);
    }
  }

  // ── Vehicles and walkers
  const vehCache = new Map();
  function vehSprite(i, dir, night) {
    const key = i + '|' + dir + '|' + night;
    if (vehCache.has(key)) return vehCache.get(key);
    const v = theme.vehicles[i], c = document.createElement('canvas'); c.width = v.w; c.height = v.h;
    const vg = c.getContext('2d');
    if (dir < 0) { vg.translate(v.w, 0); vg.scale(-1, 1); }
    v.draw(vg, night);
    vehCache.set(key, c);
    return c;
  }
  function drawTraffic(g2, t) {
    const night = ctx.light !== 'day';
    street.lanes.forEach((ln, li) => {
      const n = Math.max(2, Math.round(W / 150)), span = W + 140;
      for (let k = 0; k < n; k++) {
        const vi = hash(li * 31 + k, 5) % theme.vehicles.length, v = theme.vehicles[vi];
        const speed = 18 + (hash(li, k) % 14), base = (k * span) / n + (hash(k, li) % 40);
        const x = ln.dir > 0 ? ((base + t * speed) % span) - 70 : span - 70 - ((base + t * speed) % span);
        g2.drawImage(vehSprite(vi, ln.dir, night), Math.round(x), ln.y - v.h + 4);
      }
    });
  }
  const heads = new Map();
  function headOf(lk, id) {
    if (heads.has(id)) return heads.get(id);
    const c = document.createElement('canvas'); c.width = 16; c.height = 11;
    try { S && S.drawHead(c.getContext('2d'), lk, true); } catch { /* sprites missing */ }
    heads.set(id, c); return c;
  }
  function makeWalkers() {
    const awake = agents.filter((a) => a.state !== 'sleep');
    const pool = awake.length ? awake : [{ id: 'nyan-a', kind: 'claude' }, { id: 'nyan-b', kind: 'agy' }, { id: 'nyan-c', kind: 'codex' }, { id: 'nyan-d', kind: 'claude' }];
    const n = clamp(Math.round(W / 70), 3, 9);
    walkers = [];
    for (let i = 0; i < n; i++) {
      const a = pool[i % pool.length], lk = a.look || (S ? S.look(a.id + (i >= pool.length ? '~' + i : ''), a.kind) : null);
      walkers.push({ id: a.id + '#' + i, lk, dir: hash(i, 41) % 2 ? 1 : -1, speed: 6 + (hash(i, 42) % 6), x0: hash(i, 43) % (W + 40) });
    }
  }
  // Street walkers are the same full sprites as in the office (sprites.js drawRoamer): each animal's own body, walking
  // or swimming as it would there, fishbowl included. Diving gear (land animals in Aqua City) is added on top here.
  let walkC = null;
  function drawWalkers(g2, t) {
    const y = street.walkY, span = W + 40;
    if (!S || !S.drawRoamer) return;
    if (!walkC) { walkC = document.createElement('canvas'); walkC.width = S.ROAM_W; walkC.height = S.ROAM_H; }
    const wg = walkC.getContext('2d');
    walkers.forEach((w) => {
      if (!w.lk) return;
      const d = (w.x0 + t * w.speed) % span, x = Math.round(w.dir > 0 ? d - 20 : span - 20 - d);
      const f = Math.floor(t * 4 + w.x0), swim = S.swims ? S.swims(w.lk) : false;
      const bob = swim ? 3 + Math.round(Math.sin(t * 2.4 + w.x0) * 1.5) : 0;   // swimmers drift a little above the ground
      try { S.drawRoamer(wg, w.lk, 'walk', f, f); } catch { return; }
      const dive = S.diveOn && S.diveOn(w.lk);   // a land animal in Aqua City: air tank, flippers, helmet
      if (dive) { px(g2, w.dir > 0 ? x + 1 : x + 13, y - 11, '#e0b040', 2, 6); px(g2, w.dir > 0 ? x + 1 : x + 13, y - 12, '#8a8f9a', 2, 1); }   // tank on the back, behind the body
      g2.drawImage(walkC, x - 7, y - S.ROAM_H - bob);
      if (dive) {
        px(g2, x + 2, y - 1, '#ffb347', 5, 1); px(g2, x + 9, y - 1, '#ffb347', 5, 1);                                                    // flippers
        S.drawDiveHelmet(g2, x + 8, y - 15 - bob, 9, f);
      }
    });
  }

  // ── Tower windows = agents
  const GLYPH = { ask: [7, 1, 3, 0, 2], report: [2, 2, 2, 0, 2], error: [5, 2, 5, 0, 0] };   // 3-bit rows
  function drawWindows(g2, t) {
    const night = ctx.light === 'night', eve = ctx.light === 'eve';
    const COL = { work: night ? '#ffd76a' : eve ? '#ffe08a' : '#fff0a8', idle: night ? '#8fb6e8' : '#d4e8ff', sleep: night ? '#141830' : '#56627a',
      ask: Math.floor(t * 2) % 2 ? '#ffcf3f' : '#ffe58a', report: '#7fd1ff', error: '#ff5a4a' };
    layout.slots.forEach((s, i) => {
      const a = agents[i];
      if (!a) { const v = night && hash(i, 3) % 4 === 0 ? mix(ctx.P.vacant, '#8a8fc8', 0.35) : ctx.P.vacant; px(g2, s.x, s.y, v, s.w, s.h); px(g2, s.x, s.y, mix(v, '#ffffff', 0.25), 2, 1); return; }
      if (theme.porthole) { px(g2, s.x + 1, s.y, COL[a.state] || COL.idle, s.w - 2, s.h); px(g2, s.x, s.y + 1, COL[a.state] || COL.idle, s.w, s.h - 2); }   // round-ish porthole
      else px(g2, s.x, s.y, COL[a.state] || COL.idle, s.w, s.h);
      if (a.state === 'work') px(g2, s.x + 1, s.y + s.h - 2, '#c9a04a', s.w - 2, 1);   // desk silhouette
      const gl = GLYPH[a.state];
      if (gl) gl.forEach((row, r) => { for (let b = 0; b < 3; b++) if (row & (4 >> b)) px(g2, s.x + 3 + b, s.y + r + (s.h > 6 ? 1 : 0), a.state === 'error' ? '#ffffff' : '#2a1a12'); });
    });
  }

  // ── Weather overlays
  function drawWeather(g2, t, info) {
    const cat = weatherCat();
    if (cat === 'rain' || cat === 'thunder') {
      g2.fillStyle = info.tod === 'night' ? '#8fa0d0a0' : '#dfe8f8b0';
      const n = Math.round((W * H) / 700);
      for (let i = 0; i < n; i++) {
        const y = ((hash(i, 51) % H) + t * 170) % H, x = (((hash(i, 52) % (W + 40)) - y * 0.25) % (W + 40) + W + 40) % (W + 40) - 20;
        g2.fillRect(Math.round(x), Math.round(y), 1, 3); g2.fillRect(Math.round(x) - 1, Math.round(y) + 3, 1, 2);
      }
      for (let i = 0; i < W / 30; i++) { const ph = (t * 3 + i * 0.37) % 1; if (ph < 0.3) px(g2, (hash(i, 53) % W), GROUND + 8 + (hash(i, 54) % (H - GROUND - 10)), '#dfe8f8', 2, 1); }
    }
    if (cat === 'snow') {
      const n = Math.round((W * H) / 900);
      for (let i = 0; i < n; i++) {
        const big = hash(i, 61) % 4 === 0, y = ((hash(i, 62) % H) + t * (big ? 16 : 11)) % H;
        const x = (hash(i, 63) % W) + Math.round(Math.sin(t * 0.8 + i) * 3);
        px(g2, x, y, '#ffffff', big ? 2 : 1, big ? 2 : 1);
      }
    }
    if (cat === 'fog') {
      for (let k = 0; k < 6; k++) { g2.fillStyle = `rgba(220,226,235,${0.1 + k * 0.035})`; g2.fillRect(0, GROUND - 150 + k * 22 + Math.round(Math.sin(t * 0.2 + k) * 3), W, 26); }
    }
    if (cat === 'thunder' && !reducedMotion) {
      if (!nextFlash) nextFlash = t + 4 + (Math.random() * 8);
      if (t >= nextFlash) { flash = t; nextFlash = t + 5 + Math.random() * 10; }
      if (t - flash < 0.25) {
        g2.fillStyle = 'rgba(255,255,255,0.45)'; g2.fillRect(0, 0, W, H);
        let x = Math.round(W * (0.2 + (hash(Math.floor(flash), 9) % 60) / 100)), y = 0;
        while (y < GROUND - 120) { const nx = x + (hash(x, y) % 7) - 3; px(g2, Math.min(x, nx), y, '#fffbe0', Math.abs(nx - x) + 2, 6); x = nx; y += 6; }
      }
    }
  }

  // ── Frame
  let t0 = performance.now();
  function frame() {
    const now = Date.now(), t = (performance.now() - t0) / 1000;
    const info = timeOfDay(now), light = lightOf(info.tod);
    buildCity(light); buildSky(info);
    g.imageSmoothingEnabled = false;
    g.drawImage(skyC, 0, 0);
    if (info.tod === 'night' && !reducedMotion && !theme.water) {          // a few twinkling stars
      for (let i = 0; i < 12; i++) { const h = hash(i, Math.floor(t * 2)); px(g, h % W, (h >>> 9) % Math.max(1, GROUND - 140), '#ffffff'); }
    }
    if (!theme.water) drawClouds(g, t, info);
    g.drawImage(cityC, 0, 0);
    drawWindows(g, t);
    theme.animate(g, ctx, t);
    drawWalkers(g, t);
    drawTraffic(g, t);
    if (!theme.water) drawWeather(g, t, info);   // Aqua City: theme.anim maps the weather (murk, bubbles, marine snow)
  }
  function loop() {
    timer = 0;
    if (!cv || document.hidden) return;
    frame();
    // Office open: 'still' keeps the last frame (blurred behind); 'live' keeps the street moving at ~5 fps, dimmed only.
    if (mode !== 'city' && bgMode() !== 'live') return;
    timer = setTimeout(loop, reducedMotion ? 60000 : mode === 'city' ? 100 : 200);
  }
  function kick() { clearTimeout(timer); timer = 0; loop(); }
  function bgMode() {
    const v = lsGet(PREFIX() + 'cityBg');
    return v === 'live' || v === 'still' ? v : (matchMedia('(max-width: 767px)').matches ? 'still' : 'live');
  }

  // ── Overlay placement (title, tap target, hint) in CSS pixels
  function place() {
    if (!layout) return;
    const vh = root.clientHeight || innerHeight, top = vh - H * scale;
    const css = (x, y) => [(x - PAN) * scale, top + y * scale];
    const b = layout.box, [bx, by] = css(b.x, b.y);
    Object.assign(ui.tower.style, { left: bx + 'px', top: by + 'px', width: b.w * scale + 'px', height: b.h * scale + 'px' });
    const [dx, dy] = css(layout.door.x, layout.door.y - 16);
    Object.assign(ui.hint.style, { left: dx + 'px', top: dy + 'px' });
    const room = by;                                        // space above the antenna
    const below = ui.gear.offsetTop + ui.gear.offsetHeight + 10;   // clear of the weather chip / language / gear row (and the notch)
    ui.title.style.top = Math.max(below, (room - ui.title.offsetHeight) / 2) + 'px';
  }

  // ── Weather: Open-Meteo, from the chosen place or (with permission) the browser's rounded location.
  const PREFIX = () => opt.prefix || 'city.';
  const WX_TTL = 20 * 60000;
  const wxMode = () => { const v = lsGet(PREFIX() + 'cityWx'); return v && (v === 'auto' || v === 'off' || PLACES[v]) ? v : 'auto'; };
  function mapCode(c, cover) {
    if ([95, 96, 99].includes(c)) return 'thunder';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    if (c === 45 || c === 48) return 'fog';
    if (c === 3) return 'overcast';
    if (c === 1 || c === 2 || cover > 50) return 'partly';
    return 'clear';
  }
  function useWx(d) {
    wx = d; skyKey = cityKey = '';
    renderChip();
    if (mode === 'city') kick(); else frame();
  }
  // "Auto" weather needs a rough position. The browser's location prompt comes back on every launch of a home-screen
  // app, so the rounded position (~10 km) is remembered on this device and reused: the prompt appears once, when there
  // is no remembered position, or when "Auto" is picked again in Settings. A refusal is remembered for 30 days.
  function getPos(askAgain) {
    let saved = null; try { saved = JSON.parse(lsGet(PREFIX() + 'cityPos') || 'null'); } catch { saved = null; }
    if (saved && !askAgain) {
      if (saved.lat != null) return Promise.resolve(saved);
      if (saved.no && Date.now() - saved.no < 30 * 86400000) return Promise.resolve(null);
    }
    return new Promise((res) => {
      if (!navigator.geolocation) return res(saved && saved.lat != null ? saved : null);
      navigator.geolocation.getCurrentPosition((p) => {
        const pos = { lat: Math.round(p.coords.latitude * 10) / 10, lon: Math.round(p.coords.longitude * 10) / 10, at: Date.now() };
        lsSet(PREFIX() + 'cityPos', JSON.stringify(pos)); res(pos);
      }, () => { if (!(saved && saved.lat != null)) lsSet(PREFIX() + 'cityPos', JSON.stringify({ no: Date.now() })); res(saved && saved.lat != null ? saved : null); },
      { enableHighAccuracy: false, maximumAge: 3600000, timeout: 20000 });
    });
  }
  async function refreshWx(forceNow, askPos) {
    const m = wxMode();
    if (m === 'off' || force.cat) return;
    if (document.hidden && !forceNow) return;
    let cache = null; try { cache = JSON.parse(lsGet(PREFIX() + 'cityWxCache') || 'null'); } catch { cache = null; }
    if (cache && cache.mode === m && Date.now() - cache.at < WX_TTL) { if (!wx || wx.at !== cache.at) useWx(cache); return; }
    let lat, lon;
    if (PLACES[m]) [lat, lon] = PLACES[m];
    else {
      const p = await getPos(askPos); if (!p) return;
      lat = p.lat; lon = p.lon;   // already rounded to ~10 km
    }
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,is_day,cloud_cover,precipitation,temperature_2m,wind_speed_10m&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=2&past_days=1`;
    try {
      const r = await fetch(url, { cache: 'no-store', referrerPolicy: 'no-referrer', credentials: 'omit' });
      if (!r.ok) return;
      const j = await r.json(), cur = j.current || {};
      if (wxMode() !== m) return;                           // the setting changed meanwhile
      const d = { mode: m, at: Date.now(), cat: mapCode(cur.weather_code, cur.cloud_cover || 0), code: cur.weather_code, temp: cur.temperature_2m,
        isDay: cur.is_day, wind: cur.wind_speed_10m, rise: (j.daily && j.daily.sunrise) || [], set: (j.daily && j.daily.sunset) || [] };
      lsSet(PREFIX() + 'cityWxCache', JSON.stringify(d));
      useWx(d);
    } catch { /* offline: keep the clock-only sky */ }
  }
  function startWx() {
    let cache = null; try { cache = JSON.parse(lsGet(PREFIX() + 'cityWxCache') || 'null'); } catch { cache = null; }
    if (cache && cache.mode === wxMode() && wxMode() !== 'off' && Date.now() - cache.at < 6 * 3600000) { wx = cache; renderChip(); }
    refreshWx(true);
    setInterval(() => refreshWx(false), 5 * 60000);           // cheap check; only fetches when the cache is 20 min old
  }
  const WX_ICON = { clear: ['☀', '☾'], partly: ['⛅', '☁'], overcast: ['☁', '☁'], fog: ['🌫', '🌫'], rain: ['☂', '☂'], snow: ['❄', '❄'], thunder: ['⚡', '⚡'] };
  function renderChip() {
    const cat = force.cat || (wx && wxMode() !== 'off' ? wx.cat : null);
    if (!cat) { ui.wx.hidden = true; return; }
    const night = force.tod ? force.tod === 'night' : wx ? !wx.isDay : timeOfDay(Date.now()).tod === 'night';
    const temp = wx && wx.temp != null && !force.cat ? ` ${Math.round(wx.temp)}°` : '';
    const place = PLACES[wxMode()] && !force.cat ? ' · ' + opt.label('wxp_' + wxMode()) : '';
    ui.wx.textContent = WX_ICON[cat][night ? 1 : 0] + temp + place;
    ui.wx.title = opt.label('wx_' + cat);
    ui.wx.setAttribute('aria-label', opt.label('wx_' + cat) + temp);
    ui.wx.hidden = false;
  }

  // ── DOM
  function build() {
    root = document.createElement('div'); root.id = 'city'; root.className = 'city';
    root.innerHTML = `<canvas class="city-cv" aria-hidden="true"></canvas>
      <div class="city-ui">
        <div class="city-title"><h2 class="ct-main"></h2><p class="ct-sub"></p></div>
        <span class="city-wx" role="note" hidden></span>
        <button type="button" class="city-lang"><svg width="14" height="14" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 0h4v1h-4zM2 1h2v1h-2zM5 1h2v1h-2zM8 1h2v1h-2zM1 2h1v1h-1zM4 2h1v1h-1zM7 2h1v1h-1zM10 2h1v1h-1zM1 3h1v1h-1zM4 3h1v1h-1zM7 3h1v1h-1zM10 3h1v1h-1zM0 4h12v1h-12zM0 5h1v1h-1zM4 5h1v1h-1zM7 5h1v1h-1zM11 5h1v1h-1zM0 6h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM11 6h1v1h-1zM0 7h12v1h-12zM1 8h1v1h-1zM4 8h1v1h-1zM7 8h1v1h-1zM10 8h1v1h-1zM1 9h1v1h-1zM4 9h1v1h-1zM7 9h1v1h-1zM10 9h1v1h-1zM2 10h2v1h-2zM5 10h2v1h-2zM8 10h2v1h-2zM4 11h4v1h-4z"/></svg><span></span></button>
        <button type="button" class="city-gear"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M7 1h2v2h2V2h2v2h-1v2h2v2h-2v2h1v2h-2v-1H9v2H7v-2H5v1H3v-2h1V8H2V6h2V4H3V2h2v1h2zM6 6v4h4V6z"/></svg></button>
        <button type="button" class="city-tower"></button>
        <div class="city-hint" aria-hidden="true"><span></span><i>▼</i></div>
        <div class="city-credit">© 2026 HomoFuturus</div>
      </div>`;
    document.body.prepend(root);
    cv = root.querySelector('canvas'); g = cv.getContext('2d');
    ui = { title: root.querySelector('.city-title'), main: root.querySelector('.ct-main'), sub: root.querySelector('.ct-sub'), wx: root.querySelector('.city-wx'),
      gear: root.querySelector('.city-gear'), lang: root.querySelector('.city-lang'), tower: root.querySelector('.city-tower'), hint: root.querySelector('.city-hint') };
    ui.tower.addEventListener('click', () => api.enter());
    ui.gear.addEventListener('click', () => opt.openSettings && opt.openSettings());
    ui.lang.addEventListener('click', () => opt.nextLang && opt.nextLang());   // cycles EN → KO → JA like the header globe
    panHooks();
    let rq = 0;
    addEventListener('resize', () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { fit(); frame(); place(); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (mode === 'city') kick(); refreshWx(false); } });
  }
  function relabel() {
    heads.clear();   // office animals may have changed: pedestrians get new faces
    ui.main.textContent = opt.label('cityTitle');
    ui.sub.textContent = opt.label('citySub');
    ui.hint.querySelector('span').textContent = opt.label('cityHint');
    ui.tower.setAttribute('aria-label', opt.label('cityEnter'));
    ui.tower.title = opt.label('cityEnter');
    ui.gear.setAttribute('aria-label', opt.label('settings')); ui.gear.title = opt.label('settings');
    const lc = ((opt.lang && opt.lang()) || document.documentElement.lang || 'en').slice(0, 2).toUpperCase();
    ui.lang.querySelector('span').textContent = lc;
    ui.lang.setAttribute('aria-label', opt.label('langBtn')); ui.lang.title = ui.lang.getAttribute('aria-label');
    root.setAttribute('aria-label', opt.label('cityName'));
    cityKey = ''; renderChip();
    if (cv) { frame(); place(); }
  }

  const SKEY = 'nyancity.mode';
  const api = {
    THEMES, PLACES,
    init(o) {
      opt = o;
      const th = lsGet(PREFIX() + 'cityTheme'); if (th && THEMES[th]) theme = THEMES[th];
      if (S && S.setCityTheme) S.setCityTheme(theme.id);
      build(); fit(); relabel();
      let start = lsGet(PREFIX() + 'citySkip') === '1' ? 'office' : 'city';
      try { const k = sessionStorage.getItem(SKEY); if (k) { start = k; sessionStorage.removeItem(SKEY); } } catch { /* no session storage */ }
      if (start === 'office') api.enter(true); else api.leave(true);
      startWx();
      if (document.fonts) document.fonts.load('700 12px Galmuri11').then(() => { textCache.clear(); cityKey = ''; frame(); place(); }).catch(() => {});
    },
    // agents: [{id, kind, look?, state: 'work'|'idle'|'sleep'|'ask'|'report'|'error'}] in window order
    setAgents(list) {
      const sig = list.map((a) => a.id + a.state).join(',');
      const ids = list.filter((a) => a.state !== 'sleep').map((a) => a.id).join(',');
      agents = list;
      if (ids !== api._ids) { api._ids = ids; if (cv) makeWalkers(); }
      if (sig !== api._sig) { api._sig = sig; if (cv && mode !== 'city') frame(); }
    },
    enter(quiet) {
      mode = 'office'; drag = null;
      if (cv) applyPan(0, false);
      const h = document.documentElement.classList; h.remove('city-mode'); h.add('city-bg');
      h.toggle('city-live', bgMode() === 'live');
      if (cv) frame();
      clearTimeout(timer); timer = 0;
      if (bgMode() === 'live') timer = setTimeout(loop, 200);
      if (!quiet && opt.onEnter) opt.onEnter();
    },
    leave(quiet) {
      mode = 'city';
      const h = document.documentElement.classList; h.add('city-mode'); h.remove('city-bg');
      kick(); place();
      if (!quiet) { ui.tower.focus({ preventScroll: true }); if (opt.onLeave) opt.onLeave(); }
    },
    isCity: () => mode === 'city',
    relabel,
    keepForReload() { try { sessionStorage.setItem(SKEY, mode); } catch { /* ignore */ } },
    // settings
    weatherMode: wxMode,
    setWeatherMode(v) { lsSet(PREFIX() + 'cityWx', v); wx = null; skyKey = cityKey = ''; renderChip(); if (v !== 'off') refreshWx(true, v === 'auto'); if (cv) frame(); },
    skip: () => lsGet(PREFIX() + 'citySkip') === '1',
    // Behind the office: 'still' (blurred, paused) or 'live' (dimmed, moving). Default: live on desktop, still on phones.
    bgMode,
    canTilt: () => coarse && !reducedMotion && typeof DeviceOrientationEvent !== 'undefined',
    tiltMode: () => ((tiltIOS ? tiltIOS() : tiltOn()) ? 'on' : 'off'),
    setTilt(v) {   // called from a Settings tap, which counts as the gesture iOS wants
      lsSet(PREFIX() + 'cityTilt', v === 'off' ? 'off' : 'on');
      if (v === 'off') { tiltOff = 0; if (mode === 'city' && !drag) applyPan(0, true); } else tiltAsk();
    },
    setBgMode(v) { lsSet(PREFIX() + 'cityBg', v === 'live' ? 'live' : 'still'); document.documentElement.classList.toggle('city-live', mode !== 'city' && bgMode() === 'live'); kick(); },
    setSkip(on) { lsSet(PREFIX() + 'citySkip', on ? '1' : '0'); },
    themeId: () => theme.id,
    setTheme(id) {
      if (!THEMES[id]) return;
      theme = THEMES[id]; lsSet(PREFIX() + 'cityTheme', id); cityKey = skyKey = ''; vehCache.clear(); heads.clear();
      if (S && S.setCityTheme) S.setCityTheme(id);   // sprites.js: fishbowl helmets for sea creatures in land cities
      if (cv) { frame(); place(); }
      if (opt && opt.onTheme) opt.onTheme(id);
    },
  };
  window.NyanCity = api;
})();
