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
 *     Theme contract — a theme is ONE object in THEMES (manhattan, tokyo, seoul, paris, london, rome, la, chicago, ocean =
 *     Aqua City under the sea with `water: true`, and christmas = a snowy Christmas town whose `title` puts "Merry" before the office's name; each is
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
  const STREET = 84;       // street band below the sidewalk line
  const LANE1 = 42, LANE2 = 76;   // wheel lines of the far and the near lane, below GROUND (a vehicle's bottom row is 4 px lower)
  const HMIN = HD + STREET - 66;  // the least scene height that keeps the first design's sky above the tower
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
    K: ['11111', '00100', '11011'], X: ['11011', '00100', '11011'], U: ['11111', '00001', '11111'], Q: ['01110', '10001', '10011', '01111'], V: ['11100', '00011', '11100'], G: ['01110', '10001', '10111'], ' ': ['00000', '00000'],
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
  // Hand out sign names so that none shows twice on one street. Each list is shuffled once (seeded, so every load looks
  // the same) and dealt in turn to the left and the right of the tower; walking outward, a lot takes the first unused
  // name on its side whose size `measure(text)` is at most `max`. Names that fill at least half the board go first, so
  // short names are kept for narrow lots. null when the names that fit have run out: the caller draws a plain front.
  // list: [text, bg, fg] entries or plain strings. side: -1 / 1. skip: a text kept for a fixed sign elsewhere.
  TINY.J = ['00010', '00001', '11110'];
  const signDeal = new WeakMap(), signUsed = new WeakMap();   // per list: [left, right] names; per drawing: texts used
  const signText = (it) => (Array.isArray(it) ? it[0] : it);
  function pickSign(c, list, side, measure, max, skip) {
    let deal = signDeal.get(list), used = signUsed.get(c);
    if (!deal) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = hash(i, a.length + 17) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
      signDeal.set(list, deal = [a.filter((_, i) => i % 2 === 0), a.filter((_, i) => i % 2 === 1)]);
    }
    if (!used) signUsed.set(c, used = new Set());
    const mine = deal[side < 0 ? 0 : 1];
    for (const lo of [max / 2, 0]) for (const it of mine) {
      const str = signText(it), m = measure(str);
      if (str !== skip && !used.has(str) && m <= max && m >= lo) { used.add(str); return it; }
    }
    return null;
  }
  function hsign(g, x, y, str, bg, fg, ink = '#2a1a12') {
    const w = textW(str) + 6; px(g, x, y, ink, w, 15); px(g, x + 1, y + 1, bg, w - 2, 13); text(g, str, x + 3, y + 2, fg); return w;
  }

  // ── The Meowffice tower (same shape and hit box in every city). skin: colours, blade text, crown (cat / dog / zoo).
  // Podium, a tall shaft, two setbacks, an ear crown with a lit MEOWFFICE band, antenna, and a vertical blade sign.
  const CROWN = { cat: 'MEOWFFICE', dog: 'BOWFFICE', zoo: 'ZOOFFICE', dino: 'DINOFFICE', ocean: 'AQUAFFICE', toy: 'TOYFFICE' };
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
    } else if (sp === 'zoo' || sp === 'toy') {   // round ears (the teddy bear's, for the toys)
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
    const crown = k.crown || CROWN[sp] || CROWN.cat;   // k.crown: a theme's own sign text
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
    const BLADE = { 'ニャフィス': { dog: 'ワンフィス', zoo: 'ズーフィス', dino: 'ダイノフィス', ocean: 'アクアフィス', toy: 'トイフィス' }, '냥피스': { dog: '멍피스', zoo: '쥬피스', dino: '디노피스', ocean: '아쿠아피스', toy: '토이피스' } };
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
    const MID = LANE1 + 7;   // the centre line runs just below the far lane's wheels
    if (mid === 'double') { px(g, 0, GROUND + MID - 1, P.line, W, 1); px(g, 0, GROUND + MID + 1, P.line, W, 1); }
    else if (mid === 'dash') for (let x = (CX % 28) - 28; x < W; x += 28) px(g, x, GROUND + MID, P.zebra, 15, 1);
    else if (mid === 'solid') px(g, 0, GROUND + MID, P.zebra, W, 1);
    if (o.lanes !== false) for (let x = (CX % 30) - 30; x < W; x += 30) { px(g, x, GROUND + 27, P.zebra, 14, 1); px(g, x + 15, GROUND + 65, P.zebra, 14, 1); }
    if (o.edge) px(g, 0, GROUND + 9, P.zebra, W, 1);
    if (o.zigzag) for (const s of [-1, 1]) for (let q = 0; q < 56; q++) {
      const x = s < 0 ? CX - 34 - q : CX + 34 + q, dy = (q % 6 < 3 ? q % 3 : 2 - (q % 3));
      px(g, x, GROUND + 9 + dy, P.zebra); px(g, x, GROUND + MID - 3 + dy, P.zebra);
    }
    for (let q = -4; q <= 4; q++) px(g, CX + q * 7 - 2, GROUND + 8, P.zebra, 4, H - GROUND - 10);
    if (o.furniture) o.furniture(g, c);
    const L = o.leftHand;   // Tokyo, London: the near lane runs left
    return { lanes: [{ y: GROUND + LANE1, dir: L ? 1 : -1 }, { y: GROUND + LANE2, dir: L ? -1 : 1 }], walkY: GROUND + 4, manholes: o.manholes || [] };   // wheel lines: a bus (42 tall) in the far lane just clears the pavement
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
  // Sized so that an animal at the scooter rider's scale (a head about 9×10) is seen riding in each one:
  // a car is 54×28, a bus 108×42, a double-decker 100×54. Wheels are 9 px with a hub (scooters keep 6).
  const wheel = (g, x, y, s = 7) => {
    const t = '#1e1e24';
    if (s < 7) { px(g, x + 1, y, t, 4, 6); px(g, x, y + 1, t, 6, 4); px(g, x + 2, y + 2, '#8a8a94', 2, 2); return; }   // 6 px: scooters
    if (s > 7) {                                                                                                         // 9 px: cars and buses
      px(g, x + 3, y, t, 3, 9); px(g, x + 1, y + 1, t, 7, 7); px(g, x, y + 3, t, 9, 3);
      px(g, x + 3, y + 2, '#8a8a94', 3, 5); px(g, x + 2, y + 3, '#8a8a94', 5, 3); px(g, x + 3, y + 3, '#b4b8c2', 3, 3); px(g, x + 4, y + 4, '#f0f0f4', 1, 1);
      return;
    }
    px(g, x + 2, y, t, 3, 7); px(g, x + 1, y + 1, t, 5, 5); px(g, x, y + 2, t, 7, 3);
    px(g, x + 2, y + 2, '#8a8a94', 3, 3); px(g, x + 3, y + 3, '#dcdce2', 1, 1);
  };
  // Wheel with its arch cut into the body above it (x, y: the wheel's top-left). s: 7 or 9.
  const arch = (g, x, y, body, s = 9) => {
    const dk = mix(body, '#000000', 0.55);
    if (s > 7) { px(g, x + 1, y - 2, dk, 7, 1); px(g, x - 1, y - 1, dk, 11, 6); } else { px(g, x, y - 1, dk, 7, 1); px(g, x - 1, y, dk, 9, 4); }
    wheel(g, x, y, s);
  };
  const lights = (g, w, y, nt, h = 3) => {
    px(g, w - 2, y, nt ? '#fff6c8' : '#f4f4f4', 2, h); px(g, w - 1, y, nt ? '#ffffff' : '#fff2b8', 1, h - 1);
    px(g, 0, y, nt ? '#ff5a48' : '#d8352a', 2, h);
  };
  const winC = (nt) => (nt ? '#ffe08a' : '#bfe3f7');
  const SIL = '#2a2a33', CHROME = '#b4b8c2';
  const shine = (g, x, y, nt) => { if (!nt) { px(g, x, y, '#e6f5fd', 3, 1); px(g, x, y + 1, '#e6f5fd', 2, 1); px(g, x, y + 2, '#e6f5fd', 1, 1); } };
  const bumpers = (g, w, y) => { px(g, 0, y, CHROME, 2, 3); px(g, w - 2, y, CHROME, 2, 3); };
  // Riders. An animal seen in a window or an open seat, facing right: two ears, the head, an eye, a pale muzzle with a
  // pink nose, and `sh` rows of shoulder. 9 px wide and 10 tall without the shoulders: the scooter rider's scale.
  // k picks the fur and the shirt; `fur` overrides it.
  const FURS = ['#e8a85a', '#8a8f9a', '#f4efe6', '#4a4a55', '#c8783a', '#e8d0a0'], SHIRTS = ['#3a5a8a', '#b0503a', '#3a7a5a', '#6a4a8a', '#c8a23a', '#4a8a9a', '#d86a8a'];
  const seedOf = (col) => col.charCodeAt(1) + col.charCodeAt(3) * 3 + col.charCodeAt(5) * 7;
  function animal(g, x, y, k, sh = 2, fur) {
    k = Math.abs(k | 0); fur = fur || FURS[k % FURS.length];
    const top = SHIRTS[(k >> 1) % SHIRTS.length], dk = mix(fur, '#000000', 0.22), dark = hex(fur)[0] + hex(fur)[1] + hex(fur)[2] < 300;
    px(g, x + 1, y, fur, 2, 2); px(g, x + 6, y, fur, 2, 2); px(g, x + 1, y + 1, '#f2a6b8'); px(g, x + 6, y + 1, '#f2a6b8'); px(g, x, y + 1, dk, 1, 1);   // ears
    px(g, x, y + 2, fur, 9, 7); px(g, x + 1, y + 9, fur, 7, 1); px(g, x, y + 2, dk, 1, 7); px(g, x + 1, y + 9, dk, 3, 1);                                   // head
    px(g, x + 5, y + 4, dark ? '#f2d86a' : '#2a2a33', 1, 2); px(g, x + 6, y + 6, mix(fur, '#ffffff', 0.7), 3, 3); px(g, x + 8, y + 6, '#e8788a', 1, 1); px(g, x + 7, y + 8, '#2a2a33', 2, 1);   // eye, muzzle, nose, mouth
    if (sh) { px(g, x - 1, y + 10, top, 10, sh); px(g, x - 1, y + 10, mix(top, '#000000', 0.25), 2, sh); px(g, x + 3, y + 10, fur, 3, 1); }
  }
  // Saloon car, 54×28 (+oy): the driver in the front window, sometimes a passenger behind.
  function sedan(g, nt, body, roof, oy = 0, k = seedOf(body)) {
    const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.22), hi = mix(body, '#ffffff', 0.25), gl = winC(nt);
    // cabin: rounded roof, raked screens, centre pillar
    px(g, 17, oy, roof, 20, 1); px(g, 15, oy + 1, roof, 24, 1); px(g, 13, oy + 2, roof, 29, 3); px(g, 12, oy + 5, roof, 31, 3); px(g, 11, oy + 8, roof, 34, 6);
    px(g, 15, oy + 3, gl, 10, 11); px(g, 14, oy + 6, gl, 1, 8); px(g, 13, oy + 9, gl, 1, 5);
    px(g, 27, oy + 3, gl, 13, 11); px(g, 40, oy + 5, gl, 1, 9); px(g, 41, oy + 7, gl, 1, 7); px(g, 42, oy + 9, gl, 2, 5);
    shine(g, 16, oy + 3, nt); shine(g, 28, oy + 3, nt);
    if (k % 3 !== 1) animal(g, 15, oy + 3, k + 3, 1);
    animal(g, 29, oy + 3, k, 1); px(g, 40, oy + 9, SIL, 1, 4); px(g, 39, oy + 9, SIL, 1, 1);   // driver, steering wheel
    // body: rounded ends, belt highlight, sill, doors
    px(g, 2, oy + 13, body, 9, 1); px(g, 45, oy + 12, body, 7, 2); px(g, 45, oy + 12, hi, 6, 1);
    px(g, 1, oy + 14, body, 52, 1); px(g, 0, oy + 15, body, 54, 9); px(g, 1, oy + 24, dk, 52, 1); px(g, 2, oy + 14, hi, 42, 1);
    px(g, 26, oy + 15, ln, 1, 9); px(g, 12, oy + 15, ln, 1, 6); px(g, 44, oy + 15, ln, 1, 5);
    px(g, 19, oy + 17, SIL, 3, 1); px(g, 32, oy + 17, SIL, 3, 1); px(g, 43, oy + 11, roof, 3, 2);   // handles, mirror
    bumpers(g, 54, oy + 21); arch(g, 6, oy + 19, body); arch(g, 39, oy + 19, body);
    lights(g, 54, oy + 16, nt, 4);
  }
  const VEH = {
    car: (body, roof) => ({ w: 54, h: 28, draw(g, nt) { sedan(g, nt, body, roof); } }),
    taxi: (body, roof, sign) => ({ w: 54, h: 31, draw(g, nt) {
      px(g, 20, 1, '#2a1a12', 14, 3); px(g, 21, 0, nt ? '#fff3a0' : sign, 12, 3); px(g, 21, 3, '#2a1a12', 12, 1);
      sedan(g, nt, body, roof, 3);
      for (let q = 3; q < 50; q += 4) px(g, q, 22, (q >> 2) % 2 ? '#2a2a33' : '#f4f4f4', 2, 1);   // chequer band on the doors
      arch(g, 6, 22, body); arch(g, 39, 22, body);
    } }),
    bus: (body, stripe, w = 48, win) => { const W = Math.round(w * 2.25); return { w: W, h: 42, draw(g, nt) {   // w comes in old units (48 → 108)
      const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.18), gl = nt ? '#ffe08a' : (win || '#9fc8e8'), fr = mix(body, '#000000', 0.45), k0 = seedOf(body);
      px(g, 4, 0, mix(body, '#000000', 0.12), W - 9, 1); px(g, 2, 1, body, W - 5, 1); px(g, 0, 2, body, W, 36); px(g, 1, 38, dk, W - 2, 1);
      px(g, 12, 0, '#8a8f9a', 18, 1); px(g, W - 1, 2, mix(body, '#000000', 0.12), 1, 3);   // roof unit, raked nose
      px(g, 0, 22, stripe, W, 6); px(g, 0, 28, ln, W, 1);
      // side windows, an animal in most of them
      for (let q = 4, i = 0; q + 12 <= W - 31; q += 14, i++) {
        px(g, q - 1, 4, fr, 14, 15); px(g, q, 5, gl, 12, 13); shine(g, q + 1, 5, nt);
        if ((k0 + i) % 4 !== 3) animal(g, q + 1 + (i % 2), 6, k0 + i * 5, 2);
      }
      // front door: two glass leaves
      px(g, W - 28, 4, fr, 14, 30); px(g, W - 27, 5, gl, 5, 19); px(g, W - 21, 5, gl, 5, 19); px(g, W - 27, 25, body, 5, 8); px(g, W - 21, 25, body, 5, 8);
      // windscreen, driver, route blind, mirror
      px(g, W - 13, 4, fr, 12, 18); px(g, W - 12, 5, gl, 10, 16); animal(g, W - 12, 8, k0 + 9, 3); px(g, W - 3, 15, SIL, 1, 5);
      px(g, W - 13, 1, SIL, 12, 3); px(g, W - 12, 2, nt ? '#ffb030' : '#f0c060', 10, 1); px(g, W - 1, 8, SIL, 1, 6);
      px(g, 34, 29, ln, 1, 8); px(g, 48, 29, ln, 1, 8); px(g, 2, 31, fr, 6, 3);   // panel seams, rear grille
      bumpers(g, W, 34); arch(g, 12, 33, body); arch(g, W - 42, 33, body);
      lights(g, W, 29, nt, 4);
    } }; },
    decker: (body) => ({ w: 100, h: 54, draw(g, nt) {   // London double-decker
      const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.2), fr = mix(body, '#000000', 0.5), gl = winC(nt), k0 = seedOf(body);
      px(g, 4, 0, mix(body, '#ffffff', 0.15), 92, 1); px(g, 1, 1, body, 98, 1); px(g, 0, 2, body, 100, 48); px(g, 1, 50, dk, 98, 1);
      px(g, 0, 20, '#f2e6c8', 100, 4); px(g, 0, 24, ln, 100, 1);
      // upper deck
      px(g, 3, 3, fr, 95, 15);
      for (let q = 4, i = 0; q < 80; q += 14, i++) { px(g, q, 4, gl, 12, 13); shine(g, q + 1, 4, nt); if (i % 3 !== 1) animal(g, q + 1 + (i % 2), 5, k0 + i * 3, 2); }
      px(g, 88, 4, gl, 9, 13); animal(g, 88, 5, k0 + 4, 2);
      // lower deck: saloon windows, doorway, driver's cab
      px(g, 3, 26, fr, 57, 15);
      for (let q = 4, i = 0; q < 50; q += 14, i++) { px(g, q, 27, gl, 12, 13); shine(g, q + 1, 27, nt); if (i % 2 === 0) animal(g, q + 2, 28, k0 + 7 + i * 3, 2); }
      px(g, 62, 25, fr, 13, 24); px(g, 63, 26, gl, 5, 17); px(g, 69, 26, gl, 5, 17); px(g, 63, 44, SIL, 11, 4);
      px(g, 77, 26, fr, 21, 16); px(g, 78, 27, gl, 19, 14); animal(g, 84, 28, k0 + 1, 3); px(g, 95, 34, SIL, 1, 5); px(g, 99, 30, SIL, 1, 6);
      px(g, 78, 20, SIL, 19, 4); px(g, 79, 21, nt ? '#ffb030' : '#f0e0a0', 17, 2);   // route blind
      px(g, 2, 44, fr, 6, 3); px(g, 30, 42, ln, 1, 8); px(g, 46, 42, ln, 1, 8);
      bumpers(g, 100, 46); arch(g, 12, 45, body); arch(g, 80, 45, body);
      lights(g, 100, 42, nt, 4);
    } }),
    cab: (body) => ({ w: 54, h: 31, draw(g, nt) {     // London black cab: tall rounded roof, amber TAXI light
      const hi = mix(body, '#ffffff', 0.22), ln = mix(body, '#ffffff', 0.12), gl = winC(nt), k = seedOf(body);
      px(g, 22, 0, SIL, 11, 3); px(g, 23, 1, nt ? '#ffd040' : '#e8a020', 9, 1);
      px(g, 14, 3, hi, 28, 1); px(g, 11, 4, body, 34, 1); px(g, 10, 5, body, 36, 12);
      px(g, 12, 6, gl, 9, 11); px(g, 23, 6, gl, 10, 11); px(g, 35, 6, gl, 9, 11); px(g, 44, 9, gl, 1, 8); shine(g, 13, 6, nt);
      animal(g, 12, 6, k + 2, 1); animal(g, 35, 6, k + 5, 1);   // a fare in the back, the driver in front
      // long bonnet and boot below the glass, chrome waistline
      px(g, 1, 16, body, 52, 1); px(g, 0, 17, body, 54, 10); px(g, 1, 27, mix(body, '#000000', 0.4), 52, 1); px(g, 2, 16, hi, 7, 1); px(g, 46, 16, hi, 6, 1);
      px(g, 2, 21, CHROME, 50, 1); px(g, 22, 17, ln, 1, 10); px(g, 34, 17, ln, 1, 10); px(g, 26, 19, CHROME, 3, 1); px(g, 38, 19, CHROME, 3, 1);
      px(g, 52, 20, CHROME, 2, 4);   // upright grille
      bumpers(g, 54, 24); arch(g, 6, 22, body); arch(g, 39, 22, body);
      lights(g, 54, 17, nt, 3);
    } }),
    tall: (body, roof, sign) => ({ w: 54, h: 33, draw(g, nt) {   // boxy tall taxi with a roof lamp (Tokyo)
      const dk = mix(body, '#000000', 0.3), ln = mix(body, '#ffffff', 0.14), gl = winC(nt), k = seedOf(body) + seedOf(sign);
      px(g, 23, 0, sign, 8, 4); px(g, 24, 1, nt ? '#fff3a0' : mix(sign, '#ffffff', 0.5), 6, 2); px(g, 21, 4, SIL, 12, 1);
      px(g, 9, 4, roof, 12, 1); px(g, 33, 4, roof, 12, 1); px(g, 8, 5, roof, 39, 1); px(g, 7, 6, body, 41, 13);
      px(g, 9, 7, gl, 15, 11); px(g, 27, 7, gl, 15, 11); px(g, 42, 8, gl, 3, 10); px(g, 45, 12, gl, 1, 6); shine(g, 10, 7, nt);
      if (k % 2) animal(g, 12, 7, k + 1, 1);
      animal(g, 30, 7, k + 4, 1); px(g, 43, 13, SIL, 1, 4);
      px(g, 1, 18, body, 52, 1); px(g, 0, 19, body, 54, 10); px(g, 1, 29, dk, 52, 1);
      px(g, 2, 21, '#e8c84a', 50, 1); px(g, 25, 19, ln, 1, 10); px(g, 8, 19, ln, 1, 6); px(g, 19, 23, CHROME, 3, 1); px(g, 33, 23, CHROME, 3, 1);
      px(g, 46, 15, roof, 3, 2);   // wing mirror
      bumpers(g, 54, 26); arch(g, 6, 24, body); arch(g, 39, 24, body);
      lights(g, 54, 21, nt, 3);
    } }),
    mini: (body) => ({ w: 44, h: 27, draw(g, nt) {    // tiny round city car (Rome, Paris, Tokyo)
      const dk = mix(body, '#000000', 0.25), hi = mix(body, '#ffffff', 0.3), ln = mix(body, '#000000', 0.2), gl = winC(nt), k = seedOf(body);
      px(g, 14, 0, hi, 16, 1); px(g, 12, 1, body, 20, 1); px(g, 10, 2, body, 25, 12);
      px(g, 12, 3, gl, 8, 11); px(g, 11, 7, gl, 1, 7); px(g, 22, 3, gl, 11, 11); px(g, 33, 5, gl, 1, 9); px(g, 34, 8, gl, 1, 6); shine(g, 12, 3, nt);
      animal(g, 23, 3, k, 1); px(g, 33, 10, SIL, 1, 3);
      px(g, 3, 14, body, 39, 1); px(g, 1, 15, body, 42, 1); px(g, 0, 16, body, 44, 7); px(g, 1, 23, dk, 42, 1); px(g, 4, 14, hi, 36, 1);
      px(g, 21, 15, ln, 1, 8); px(g, 25, 17, SIL, 3, 1); px(g, 35, 11, body, 3, 2);
      px(g, 0, 21, CHROME, 2, 2); px(g, 42, 21, CHROME, 2, 2);
      arch(g, 5, 18, body); arch(g, 30, 18, body);
      px(g, 42, 16, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 16, nt ? '#ff5a48' : '#d8352a', 1, 3);
    } }),
    deux: (body) => ({ w: 50, h: 28, draw(g, nt) {    // Paris "umbrella" car: arched roof, separate fenders
      const dk = mix(body, '#000000', 0.25), rib = mix(body, '#000000', 0.2), hi = mix(body, '#ffffff', 0.25), gl = winC(nt), k = seedOf(body);
      // ribbed canvas roof sweeping down to the tail
      px(g, 15, 0, body, 18, 1); px(g, 11, 1, body, 26, 1); px(g, 8, 2, body, 31, 1); px(g, 7, 3, body, 33, 11); px(g, 4, 9, body, 3, 5);
      for (let q = 12; q < 36; q += 4) px(g, q, 1, rib, 1, 2);
      px(g, 10, 4, gl, 10, 10); px(g, 23, 3, gl, 11, 11); px(g, 34, 5, gl, 3, 9); px(g, 37, 9, gl, 1, 5); shine(g, 11, 4, nt);
      animal(g, 24, 3, k, 1); px(g, 36, 10, SIL, 1, 3);
      if (k % 2) animal(g, 10, 4, k + 2, 0);
      // low body, long nose, round separate wings
      px(g, 1, 14, body, 48, 1); px(g, 0, 15, body, 50, 7); px(g, 2, 22, dk, 46, 1); px(g, 40, 12, body, 8, 2); px(g, 40, 12, hi, 7, 1);
      px(g, 22, 14, rib, 1, 8); px(g, 25, 17, SIL, 3, 1); for (let q = 41; q < 47; q += 2) px(g, q, 15, rib, 1, 3);   // bonnet louvres
      px(g, 3, 16, dk, 15, 1); px(g, 2, 17, dk, 17, 5); px(g, 32, 16, dk, 15, 1); px(g, 31, 17, dk, 17, 5);
      wheel(g, 6, 19, 9); wheel(g, 35, 19, 9);
      px(g, 0, 22, CHROME, 2, 2); px(g, 48, 22, CHROME, 2, 2);
      px(g, 48, 13, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 47, 13, CHROME, 1, 3); px(g, 0, 15, nt ? '#ff5a48' : '#d8352a', 1, 3);
    } }),
    scooter: (body, seat = '#5a3a28', box) => ({ w: 24, h: 31, draw(g, nt) {   // Vespa-like scooter with a helmeted rider, optional delivery box
      const dk = mix(body, '#000000', 0.25), hi = mix(body, '#ffffff', 0.3);
      g.save(); g.translate(0, 13);
      {   // rider: drawn first so the shield and seat cover the knees and rump
        const k = (body.charCodeAt(1) + body.charCodeAt(3) + body.charCodeAt(5)) % 4, K = '#2a2a33';
        const fur = ['#e8a85a', '#8a8f9a', '#f4efe6', '#4a4a55'][k], hel = box || ['#d8352a', '#f2c230', '#3a6ab0', '#f4f4f4'][k];
        const jk = ['#3a5a8a', '#6a4a8a', '#3a7a5a', '#b0503a'][k], pt = '#3a3a48', sx = box ? 10 : 7;
        px(g, sx - 2, 3, fur, 2, 2); px(g, sx - 3, 1, fur, 1, 3);                                     // tail
        px(g, sx, -2, jk, 6, 9); px(g, sx, -2, mix(jk, '#000000', 0.25), 1, 9);                        // back and jacket
        px(g, sx + 3, 5, pt, 7, 2); px(g, sx + 9, 6, pt, 2, 5); px(g, sx + 9, 11, K, 3, 1);            // thigh, shin, shoe on the footboard
        px(g, sx + 4, 0, jk, 16 - sx - 4, 2); px(g, sx + 4, 2, mix(jk, '#000000', 0.25), 16 - sx - 5, 1); px(g, 15, 0, fur, 2, 2);   // arm to the handlebar
        px(g, sx, -9, fur, 9, 7); px(g, sx + 1, -2, fur, 6, 1);                                        // head
        px(g, sx, -12, hel, 9, 5); px(g, sx + 1, -13, hel, 7, 1); px(g, sx, -12, mix(hel, '#ffffff', 0.35), 6, 1); px(g, sx, -8, mix(hel, '#000000', 0.3), 9, 1);   // helmet
        px(g, sx + 2, -7, K, 1, 5);                                                                    // chin strap
        px(g, sx + 6, -6, K, 1, 2); px(g, sx + 7, -4, '#f4efe6', 2, 2); px(g, sx + 8, -4, '#f2a6b8', 1, 1);   // eye, muzzle, nose
      }
      if (box) {
        px(g, 0, 0, box, 10, 8); px(g, 0, 0, mix(box, '#ffffff', 0.3), 10, 1); px(g, 0, 7, mix(box, '#000000', 0.3), 10, 1);
        px(g, 3, 3, '#f4f4f4', 4, 2); px(g, 2, 8, SIL, 6, 1);
      }
      // handlebar, mirror, front shield and mudguard
      px(g, 17, 1, SIL, 6, 1); px(g, 16, 0, SIL, 1, 2); px(g, 22, 2, SIL, 1, 1); px(g, 18, 2, SIL, 1, 2);
      px(g, 17, 4, body, 3, 9); px(g, 18, 3, body, 3, 3); px(g, 17, 4, hi, 1, 7); px(g, 16, 11, body, 7, 1); px(g, 16, 12, dk, 1, 2); px(g, 22, 12, dk, 1, 2);
      // seat, rounded engine cowl, footboard
      px(g, box ? 9 : 5, 7, seat, box ? 7 : 10, 2); px(g, box ? 9 : 5, 7, mix(seat, '#ffffff', 0.25), box ? 7 : 10, 1);
      px(g, 3, 9, body, 11, 1); px(g, 1, 10, body, 13, 3); px(g, 2, 13, dk, 11, 1); px(g, 3, 10, hi, 8, 1);
      px(g, 13, 12, body, 5, 2); px(g, 13, 14, dk, 5, 1); px(g, 5, 11, dk, 4, 1);
      wheel(g, 2, 12, 6); wheel(g, 17, 12, 6);
      px(g, 21, 4, nt ? '#fff6c8' : '#f4f4f4', 1, 2); px(g, 0, 10, nt ? '#ff5a48' : '#d8352a', 1, 2);
      g.restore();
    } }),
    kei: (body) => ({ w: 52, h: 28, draw(g, nt) {      // Japanese mini truck: cab in front, flat bed behind
      const dk = mix(body, '#000000', 0.3), sd = mix(body, '#000000', 0.15), ln = mix(body, '#000000', 0.28), gl = winC(nt), k = seedOf(body) + 1;
      // upright cab
      px(g, 35, 0, body, 13, 1); px(g, 34, 1, body, 16, 1); px(g, 33, 2, body, 19, 22);
      px(g, 36, 3, gl, 11, 11); px(g, 47, 4, gl, 3, 10); shine(g, 37, 3, nt); animal(g, 37, 3, k, 1); px(g, 48, 10, SIL, 1, 4);
      px(g, 34, 14, ln, 1, 9); px(g, 37, 16, SIL, 3, 1); px(g, 51, 8, SIL, 1, 4);
      // drop-side bed with ribs and cargo crates
      px(g, 5, 4, '#b88a54', 14, 9); px(g, 5, 4, '#d0a468', 14, 1); px(g, 11, 4, '#8a6238', 1, 9); px(g, 5, 8, '#8a6238', 14, 1);
      px(g, 21, 7, '#6a9a4a', 9, 6); px(g, 21, 7, '#8aba6a', 9, 1);
      px(g, 0, 13, body, 33, 1); px(g, 0, 14, sd, 33, 9); for (let q = 8; q < 32; q += 8) px(g, q, 14, ln, 1, 9);
      px(g, 0, 23, body, 52, 1); px(g, 1, 24, dk, 50, 1); px(g, 0, 13, body, 1, 11);
      px(g, 0, 21, CHROME, 1, 3); px(g, 50, 21, CHROME, 2, 3);
      arch(g, 6, 19, body); arch(g, 38, 19, body);
      px(g, 50, 16, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 16, nt ? '#ff5a48' : '#d8352a', 1, 3);
    } }),
    van: (body, stripe) => ({ w: 60, h: 33, draw(g, nt) {
      const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.2), gl = winC(nt), k = seedOf(body) + (stripe ? seedOf(stripe) : 2);
      // box, sloping cab nose
      px(g, 3, 0, mix(body, '#000000', 0.1), 40, 1); px(g, 1, 1, body, 45, 1); px(g, 0, 2, body, 47, 26);
      px(g, 47, 2, body, 2, 3); px(g, 47, 5, body, 5, 4); px(g, 47, 9, body, 8, 4); px(g, 47, 13, body, 11, 3); px(g, 47, 16, body, 13, 12); px(g, 1, 28, dk, 58, 1);
      if (stripe) px(g, 0, 19, stripe, 60, 4);
      px(g, 37, 5, gl, 11, 13); px(g, 48, 6, gl, 3, 12); px(g, 51, 9, gl, 2, 9); px(g, 53, 13, gl, 2, 5); shine(g, 38, 5, nt);
      animal(g, 38, 6, k, 2); px(g, 51, 12, SIL, 1, 5);
      px(g, 56, 13, SIL, 2, 3);   // mirror
      px(g, 35, 2, ln, 1, 26); px(g, 18, 2, ln, 1, 26); px(g, 2, 2, ln, 1, 24); px(g, 30, 21, SIL, 3, 1); px(g, 38, 21, SIL, 3, 1); px(g, 21, 12, ln, 12, 1);
      bumpers(g, 60, 24); arch(g, 8, 24, body); arch(g, 43, 24, body);
      lights(g, 60, 19, nt, 4);
    } }),
    pickup: (body) => ({ w: 60, h: 30, draw(g, nt) {
      const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.2), hi = mix(body, '#ffffff', 0.22), gl = winC(nt), k = seedOf(body) + 4;
      // cab
      px(g, 29, 0, body, 17, 1); px(g, 28, 1, body, 19, 1); px(g, 27, 2, body, 22, 12);
      px(g, 30, 3, gl, 12, 11); px(g, 42, 4, gl, 3, 10); px(g, 45, 6, gl, 2, 8); px(g, 47, 9, gl, 1, 5); shine(g, 31, 3, nt);
      animal(g, 32, 3, k, 1); px(g, 44, 10, SIL, 1, 4);
      // bed rail, body, bonnet
      px(g, 0, 11, body, 27, 3); px(g, 1, 11, hi, 26, 1);
      px(g, 0, 14, body, 60, 11); px(g, 1, 25, dk, 58, 1); px(g, 49, 13, body, 10, 1); px(g, 49, 13, hi, 9, 1); px(g, 59, 14, mix(body, '#000000', 0.12), 1, 1);
      px(g, 27, 14, ln, 1, 11); px(g, 45, 14, ln, 1, 9); px(g, 0, 17, ln, 27, 1); px(g, 31, 17, SIL, 3, 1); px(g, 48, 10, SIL, 3, 2);
      px(g, 58, 19, '#d8d8d8', 2, 3);
      bumpers(g, 60, 22); arch(g, 6, 21, body); arch(g, 43, 21, body);
      lights(g, 60, 15, nt, 3);
    } }),
    convertible: (body, cat = '#e8a85a') => ({ w: 60, h: 27, draw(g, nt) {   // open top with a cat at the wheel
      const dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.25), k = seedOf(body);
      // seat back, then the driver: head and shoulders above the doors, an arm to the wheel
      px(g, 19, 6, '#3a2a22', 4, 8); px(g, 19, 6, '#5a4232', 4, 1);
      animal(g, 23, 1, k, 3, cat); px(g, 31, 12, SHIRTS[(k >> 1) % SHIRTS.length], 5, 2); px(g, 35, 11, cat, 2, 2);
      px(g, 37, 9, SIL, 1, 5); px(g, 36, 9, SIL, 1, 1);
      // raked windscreen
      px(g, 39, 5, CHROME, 2, 1); px(g, 40, 6, winC(nt), 2, 3); px(g, 41, 9, winC(nt), 2, 3); px(g, 42, 12, winC(nt), 2, 1); px(g, 39, 6, CHROME, 1, 3); px(g, 40, 9, CHROME, 1, 3); px(g, 41, 12, CHROME, 1, 1);
      // long low body with a tail fin and a white flash
      px(g, 0, 10, body, 13, 2); px(g, 0, 12, body, 3, 1); px(g, 1, 13, body, 58, 1); px(g, 0, 14, body, 60, 9); px(g, 1, 23, dk, 58, 1);
      px(g, 13, 12, body, 6, 1); px(g, 43, 12, body, 15, 1); px(g, 44, 12, hi, 13, 1); px(g, 1, 10, hi, 11, 1);
      px(g, 5, 16, '#f4f4f4', 50, 1); px(g, 29, 14, mix(body, '#000000', 0.2), 1, 9); px(g, 32, 17, CHROME, 3, 1);
      px(g, 0, 21, CHROME, 2, 2); px(g, 58, 21, CHROME, 2, 2);
      arch(g, 6, 18, body); arch(g, 43, 18, body);
      px(g, 58, 14, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 10, nt ? '#ff5a48' : '#d8352a', 2, 4);
    } }),
  };

  // Theme assembly: shared tower / animate defaults around the per-city parts.
  function city(spec) {
    return { ...spec, palette: palette(spec.pal), drawTower: (g, c) => (spec.tower ? spec.tower(g, c) : tower(g, c, spec.skin)), animate: (g, c, t) => { if (spec.anim) spec.anim(g, c, t); beacon(g, c, t); } };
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
  //    Street row is at the animals' scale: 18 px storeys, 9×12 sash windows, 22 px doors on a stoop, 32 px shop fronts.
  THEMES.manhattan = (() => {
    const dk = (col, f = 0.25) => mix(col, '#000000', f), lt = (col, f = 0.25) => mix(col, '#ffffff', f);
    const INK = '#2a1a12', BRASS = '#e8c84a';
    // What a Manhattan block really has at street level: delis, pizza by the slice, bagels, laundries, barbers, news stands …
    const SHOPS = [['DELI', '#f4efe6', '#c8372d'], ['PIZZA', '#c8372d', '#ffffff'], ['BAGELS', '#e0a030', '#2a1a12'], ['BOOKS', '#2a4a3a', '#f4efe6'],
      ['COFFEE', '#3a2a1e', '#ffe8b0'], ['BAR', '#1a2a5a', '#ffcf3f'], ['DINER', '#7fd1ff', '#1a2a5a'], ['FLOWERS', '#d86aa8', '#ffffff'],
      ['RECORDS', '#2a2a33', '#ffcf3f'], ['HOT DOGS', '#c8372d', '#ffd84a'], ['LAUNDRY', '#2f6fd8', '#ffffff'], ['BARBER', '#f4efe6', '#1a2a5a'],
      ['PHARMACY', '#3fae5a', '#ffffff'], ['HARDWARE', '#b8262a', '#ffe8b0'], ['TAILOR', '#5a3a1e', '#ffe8b0'], ['BAKERY', '#f2a6b8', '#5a1a2a'],
      ['NEWS', '#ffcf3f', '#2a1a12'], ['BODEGA', '#e8862c', '#fff3d0'], ['NAILS', '#ff8ac0', '#ffffff'], ['PAWN SHOP', '#2a2a33', '#ffe8b0'],
      ['PRETZELS', '#7a4a2a', '#ffe8b0'], ['CHEESECAKE', '#fff3d0', '#7a2a1e'], ['COMICS', '#ffd84a', '#c8372d'], ['CAMERAS', '#2a2a33', '#7fd1ff'],
      ['LOCKSMITH', '#e0a030', '#2a1a12'], ['SHOE REPAIR', '#5a3424', '#ffd9a0'], ['DRY CLEANER', '#7fd1ff', '#1a2a5a'], ['GROCERY', '#2f6a3a', '#ffffff'],
      ['FRUIT', '#3fae5a', '#fff3b0'], ['NOODLES', '#c8372d', '#ffd84a'], ['DUMPLINGS', '#b8262a', '#ffe8b0'], ['TOYS', '#3a6fd8', '#ffd84a'],
      ['HATS', '#2a4a3a', '#ffe8b0'], ['ART SUPPLY', '#7a4ad8', '#fff3d0'], ['BIKES', '#1e6a5a', '#ffffff'], ['JAZZ CLUB', '#2a2a6a', '#9fd8ff'],
      ['JEWELRY', '#1a2a5a', '#e8c84a'], ['SOUP', '#e8462c', '#ffffff'], ['FALAFEL', '#2f6a3a', '#ffe8b0'], ['STAMPS', '#f4efe6', '#2a4a8a']];
    const AWN = ['#c8372d', '#2f6a4a', '#2a4a8a', '#e0a030'];
    const glassOf = (P, x, y) => (P.light === 'day' ? (hash(x, y) % 4 ? '#b4cfe4' : '#d6e6f1') : pane(P, x, y));
    const shopGlass = (P) => (P.lit ? '#ffe2a0' : '#c4dcec');
    // Sash window: lintel, frame, two panes with a meeting rail, sill.
    const sash = (g, P, x, y, w, h, trim) => {
      const pc = glassOf(P, x, y), fr = dk(trim, 0.3);
      px(g, x - 1, y - 2, trim, w + 2, 2); px(g, x, y, fr, w, h); px(g, x + 1, y + 1, pc, w - 2, h - 2);
      px(g, x + 1, y + (h >> 1), fr, w - 2, 1); px(g, x - 1, y + h, trim, w + 2, 1);
      if (P.light === 'day') { px(g, x + 1, y + 1, '#f2f8fc', 2, 1); px(g, x + 1, y + 2, '#f2f8fc', 1, 1); }
    };
    // Fire escape: a railed balcony under each storey's windows, stairs between them, a drop ladder at the bottom.
    const fireEscape = (g, x, top, n, FL, col) => {
      for (let s = 0; s < n; s++) {
        const y = top + s * FL + 17;
        px(g, x, y, col, 19, 2); px(g, x, y - 7, col, 19, 1);
        for (let q = 0; q < 19; q += 3) px(g, x + q, y - 7, col, 1, 7);
        if (s < n - 1) { line(g, x + 3, y + 2, x + 13, y + FL - 7, col); line(g, x + 6, y + 2, x + 16, y + FL - 7, col); }
      }
      const y = top + (n - 1) * FL + 19;
      px(g, x + 8, y, col, 1, 9); px(g, x + 11, y, col, 1, 9); for (let r = 2; r < 9; r += 2) px(g, x + 8, y + r, col, 4, 1);
    };
    const waterTower = (g, x, y) => {   // y = roof line; 16 wide, 27 tall
      const leg = '#3a2a20', hoop = '#5e3a20';
      px(g, x + 1, y - 7, leg, 1, 7); px(g, x + 14, y - 7, leg, 1, 7); px(g, x + 7, y - 7, leg, 2, 7);
      line(g, x + 2, y - 6, x + 6, y - 1, leg); line(g, x + 13, y - 6, x + 9, y - 1, leg); px(g, x, y - 8, leg, 16, 1);
      px(g, x, y - 21, '#8a5a34', 16, 13); px(g, x + 12, y - 21, '#74482a', 4, 13);
      for (let q = 3; q < 12; q += 4) px(g, x + q, y - 21, '#7a4e2c', 1, 13);
      for (const b of [18, 14, 10]) px(g, x, y - b, hoop, 16, 1);
      for (let r = 0; r < 6; r++) { const hw = Math.round(1 + r * 1.6); px(g, x + 8 - hw, y - 27 + r, hoop, hw * 2, 1); }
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
    // Mid-rise: stone base with a brass lobby door under a canopy, 16 px storeys of 9×10 windows between piers.
    function midrise(g, c, left, w, k) {
      const { P, GROUND } = c, [body, trim] = P.mid[hash(k, 5) % P.mid.length];
      const n = 5 + (hash(k, 3) % 2), FL = 16, GF = 30, h = GF + n * FL + 4, top = GROUND - h;
      px(g, left, top, body, w, h); px(g, left + w - 3, top, dk(body, 0.1), 3, h);
      const nb = Math.floor((w - 4) / 12), x0 = left + ((w - (nb * 12 - 3)) >> 1);
      for (let j = 0; j <= nb; j++) px(g, x0 + j * 12 - 2, top + 3, trim, 1, n * FL + 1);
      for (let s = 0; s < n; s++) for (let j = 0; j < nb; j++) {
        const x = x0 + j * 12, y = top + 7 + s * FL, pc = glassOf(P, x, y);
        px(g, x, y, pc, 9, 10); px(g, x + 4, y, dk(trim, 0.3), 1, 10); px(g, x, y + 10, dk(trim, 0.3), 9, 1);
        px(g, x + 1, y + 12, dk(body, 0.08), 7, 2);
        if (P.light === 'day') px(g, x, y, '#f2f8fc', 2, 1);
      }
      px(g, left, top, trim, w, 3);
      px(g, left + 6, top - 8, body, w - 12, 8); px(g, left + 6, top - 8, trim, w - 12, 2); c.roof(g, left, top, w); c.roof(g, left + 6, top - 8, w - 12);
      if (hash(k, 6) % 2) waterTower(g, left + 10, top - 8); else { px(g, left + (w >> 1), top - 24, P.iron, 1, 16); px(g, left + (w >> 1) - 2, top - 14, P.iron, 5, 1); }
      // ground floor
      const gy = GROUND - GF, cx = left + (w >> 1), lit = shopGlass(P);
      px(g, left, gy, trim, w, GF); px(g, left, gy, dk(trim, 0.2), w, 2); px(g, left, GROUND - 3, dk(trim, 0.15), w, 3);
      for (let x = left + 5; x + 9 < left + w - 3; x += 13) {
        if (Math.abs(x + 4 - cx) < 18) continue;
        px(g, x, GROUND - 24, dk(trim, 0.35), 9, 19); px(g, x + 1, GROUND - 23, lit, 7, 17); px(g, x + 1, GROUND - 15, dk(trim, 0.35), 7, 1);
      }
      px(g, cx - 8, GROUND - 24, '#c8a04a', 16, 24); px(g, cx - 7, GROUND - 23, '#2a2a33', 14, 23);
      px(g, cx - 6, GROUND - 22, lit, 5, 16); px(g, cx + 1, GROUND - 22, lit, 5, 16); px(g, cx - 6, GROUND - 5, '#c8a04a', 5, 2); px(g, cx + 1, GROUND - 5, '#c8a04a', 5, 2);
      px(g, cx - 2, GROUND - 13, BRASS, 1, 4); px(g, cx + 1, GROUND - 13, BRASS, 1, 4);
      const can = ['#2f6a4a', '#7a2a1e', '#2a3a5a'][hash(k, 9) % 3];
      px(g, cx - 13, GROUND - 28, can, 26, 4); px(g, cx - 13, GROUND - 25, dk(can, 0.3), 26, 1); px(g, cx - 12, GROUND - 24, BRASS, 1, 2); px(g, cx + 11, GROUND - 24, BRASS, 1, 2);
      c.roof(g, cx - 13, GROUND - 28, 26);
    }
    // Brownstone: 1–3 upper storeys over either a stoop with a panelled door or a shop front with a sign band.
    function brownstone(g, c, left, w, k, side) {
      const { P, GROUND } = c, FL = 18, [body, trim] = P.bricks[hash(k, 5) % P.bricks.length];
      const shop = hash(k, 11) % 3 === 0, GF = shop ? 32 : 28, n = 1 + (hash(k, 4) % 3), h = GF + n * FL + 6, top = GROUND - h;
      px(g, left, top, body, w, h); px(g, left + w - 2, top, dk(body, 0.12), 2, h);
      for (let y = top + 9; y < GROUND - GF; y += 6) for (let x = left + 2 + (hash(y, k) % 7); x < left + w - 6; x += 9 + (hash(x, y) % 5)) px(g, x, y, dk(body, 0.1), 4, 1);   // brick courses
      px(g, left - 2, top, trim, w + 4, 3); px(g, left - 1, top + 3, dk(trim, 0.2), w + 2, 2); for (let x = left; x < left + w; x += 4) px(g, x, top + 5, trim, 2, 1);
      c.roof(g, left - 2, top, w + 4);
      const nc = Math.floor((w - 8) / 15), gx = (w - nc * 9) / (nc + 1), colX = (j) => left + Math.round(gx * (j + 1) + 9 * j);
      for (let s = 0; s < n; s++) for (let j = 0; j < nc; j++) sash(g, P, colX(j), top + 10 + s * FL, 9, 12, trim);
      if (n > 1) fireEscape(g, colX(side < 0 ? 0 : nc - 1) - 5, top + 6, n, FL, P.iron);
      px(g, left, GROUND - GF, trim, w, 2);
      if (shop) {
        const gl = shopGlass(P), fr = dk(trim, 0.35), sg = pickSign(c, SHOPS, side, tinyW, w - 14);
        px(g, left, GROUND - 32, trim, 3, 32); px(g, left + w - 3, GROUND - 32, trim, 3, 32);
        px(g, left + 3, GROUND - 32, INK, w - 6, 10); px(g, left + 4, GROUND - 31, sg ? sg[1] : trim, w - 8, 8);
        if (sg) tiny(g, sg[0], left + ((w - tinyW(sg[0])) >> 1), GROUND - 30, sg[2]);
        const right = hash(k, 12) % 2, dx = right ? left + w - 18 : left + 5, wx = right ? left + 5 : left + 21, ww = w - 26;
        px(g, wx, GROUND - 22, fr, ww, 18); px(g, wx + 1, GROUND - 21, gl, ww - 2, 16); px(g, wx, GROUND - 4, dk(trim, 0.2), ww, 4);
        for (let x = wx + 14; x < wx + ww - 8; x += 14) px(g, x, GROUND - 21, fr, 1, 16);
        for (let x = wx + 3; x < wx + ww - 4; x += 5) { const hh = 3 + (hash(x, k) % 4); px(g, x, GROUND - 5 - hh, ['#c8372d', '#e0a030', '#3a6fd8', '#3f8f5a', '#f4efe6'][hash(x, 3) % 5], 3, hh); }   // goods in the window
        if (P.light === 'day') line(g, wx + 4, GROUND - 12, wx + 10, GROUND - 20, '#eef6fb');
        px(g, dx, GROUND - 22, fr, 13, 22); px(g, dx + 2, GROUND - 20, gl, 9, 12); px(g, dx + 2, GROUND - 7, dk(trim, 0.1), 9, 6);
        px(g, right ? dx + 2 : dx + 10, GROUND - 11, BRASS, 1, 3); px(g, dx + 1, GROUND - 1, P.walkD, 11, 1);
        if (hash(k, 14) % 2) {   // striped awning over the window
          const aw = AWN[hash(k, 15) % AWN.length];
          px(g, wx - 1, GROUND - 23, aw, ww + 2, 4); for (let x = wx + 2; x < wx + ww; x += 6) px(g, x, GROUND - 23, '#f4efe6', 3, 4);
          for (let x = wx - 1; x < wx + ww; x += 4) px(g, x, GROUND - 19, aw, 3, 1);
          c.roof(g, wx - 1, GROUND - 23, ww + 2);
        }
      } else {
        const dj = nc >> 1, stone = P.d('#b8b0a4', '#56525e'), doorC = ['#3a5a3a', '#7a2a1e', '#2a3a5a', '#3a2a1e'][hash(k, 13) % 4];
        for (let j = 0; j < nc; j++) {
          const x = colX(j);
          if (j !== dj) {   // parlour window with an iron guard
            sash(g, P, x, GROUND - 23, 9, 14, trim); px(g, x - 1, GROUND - 15, P.iron, 11, 1); for (let q = 0; q < 10; q += 2) px(g, x - 1 + q, GROUND - 15, P.iron, 1, 6); px(g, x - 1, GROUND - 9, P.iron, 11, 1);
            continue;
          }
          const dx = x - 3;   // door case, 15 wide, on a two-step stoop
          px(g, dx, GROUND - 28, trim, 15, 24); px(g, dx - 1, GROUND - 30, lt(trim, 0.15), 17, 2);
          px(g, dx + 2, GROUND - 26, INK, 11, 22); px(g, dx + 3, GROUND - 25, P.lit ? '#ffcf70' : '#9ab8cc', 9, 3); px(g, dx + 7, GROUND - 25, INK, 1, 3);
          px(g, dx + 3, GROUND - 21, doorC, 9, 17);
          px(g, dx + 4, GROUND - 20, lt(doorC, 0.2), 3, 6); px(g, dx + 8, GROUND - 20, lt(doorC, 0.2), 3, 6); px(g, dx + 4, GROUND - 12, dk(doorC, 0.25), 3, 6); px(g, dx + 8, GROUND - 12, dk(doorC, 0.25), 3, 6);
          px(g, dx + 10, GROUND - 13, BRASS, 1, 2);
          px(g, dx - 2, GROUND - 4, stone, 19, 2); px(g, dx - 2, GROUND - 3, dk(stone, 0.15), 19, 1); px(g, dx - 4, GROUND - 2, stone, 23, 2); px(g, dx - 4, GROUND - 1, dk(stone, 0.15), 23, 1);
          for (const rx of [dx - 4, dx + 18]) { px(g, rx, GROUND - 13, P.iron, 1, 11); px(g, rx - 1, GROUND - 14, P.iron, 3, 1); }
        }
      }
      if (hash(k, 7) % 3) waterTower(g, left + 4 + (hash(k, 8) % Math.max(1, w - 24)), top);
    }
    // Near row: brownstones (fire escapes, water tanks, stoops, corner shops) and a few mid-rises.
    function drawNear(g, c) {
      nearRow(c, { w: (k) => 58 + (hash(k, 1) % 24) }, (left, w, k, side, i) => {
        if (i > 0 && hash(k, 2) % 4 === 0) midrise(g, c, left, w, k); else brownstone(g, c, left, w, k, side);
      });
    }
    // 42 px cast-iron lamp with a crook arm (the kit's LAMP.nyc is 28 px: too short beside the animals).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = P.iron;
      px(g, x - 2, GROUND - 2, col, 6, 2); px(g, x - 1, GROUND - 7, col, 4, 5); px(g, x, GROUND - 40, col, 2, 34);
      px(g, x - 1, GROUND - 28, col, 4, 1); px(g, x + 1, GROUND - 42, col, 7, 2); px(g, x, GROUND - 41, col, 2, 2); px(g, x + 7, GROUND - 41, col, 2, 2);
      px(g, x + 4, GROUND - 39, col, 8, 2); px(g, x + 5, GROUND - 37, P.lamp, 6, 3); px(g, x + 6, GROUND - 34, P.lamp, 4, 1);
      glow(g, c, x - 4, GROUND - 34, 24, 34);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { manholes: [CX - 120, CX + 96, CX + 330, CX - 330], furniture(g2, cc) {
        // street trees in iron guards, between the lamps
        const leaf = P.d('#4f9a4a', '#1e3a34'), leafL = P.d('#6fb85a', '#2a4a40'), leafD = P.d('#3a7a3e', '#182e2c'), bark = P.d('#6a4a32', '#3a2e2a');
        const tree = (gg, cc2, x) => {
          px(gg, x, GROUND - 22, bark, 3, 22); px(gg, x - 2, GROUND - 24, bark, 2, 4); px(gg, x + 3, GROUND - 25, bark, 2, 5);
          disc(gg, x + 1, GROUND - 30, 10, leaf); disc(gg, x - 3, GROUND - 33, 5, leafL); disc(gg, x + 6, GROUND - 27, 4, leafD);
          for (let q = 0; q < 9; q++) px(gg, x - 7 + (hash(x, q) % 16), GROUND - 38 + (hash(q, x) % 15), q % 2 ? leafL : leafD, 2, 1);
          px(gg, x - 3, GROUND - 9, P.iron, 9, 1); px(gg, x - 3, GROUND - 9, P.iron, 1, 9); px(gg, x + 5, GROUND - 9, P.iron, 1, 9);
        };
        lamps(g2, cc, tree, 240, 205);
        // subway entrances (green globes on posts, a sign over the stairs) on both sides of the plaza
        const gr = '#2b5a3a', globe = night(cc) ? '#7affb0' : '#4fe08a';
        const sub = (x) => {   // 29 wide, 37 tall with the globes
          px(g2, x + 2, GROUND - 10, '#16161c', 25, 10); px(g2, x + 2, GROUND - 7, '#2a2a33', 25, 1); px(g2, x + 2, GROUND - 4, '#34343f', 25, 1); px(g2, x + 2, GROUND - 1, '#40404c', 25, 1);
          px(g2, x + 1, GROUND - 14, gr, 27, 2); for (let q = 3; q < 27; q += 3) px(g2, x + q, GROUND - 12, gr, 1, 12);
          px(g2, x, GROUND - 31, gr, 2, 31); px(g2, x + 27, GROUND - 31, gr, 2, 31);
          px(g2, x, GROUND - 29, INK, 29, 9); px(g2, x + 1, GROUND - 28, gr, 27, 7); tiny(g2, 'SUBWAY', x + 2, GROUND - 27, '#ffffff');
          for (const gx of [x + 1, x + 28]) { disc(g2, gx, GROUND - 34, 3, globe); px(g2, gx - 1, GROUND - 36, '#d8ffe8', 1, 1); }
          if (night(cc)) glow(g2, cc, x - 4, GROUND - 40, 37, 14);
        };
        sub(CX - 79); sub(CX + 50);
        lamps(g2, cc, lamp);
        const hydrant = (x) => {   // 10 px
          const r = '#c8372d', d = '#96281f';
          px(g2, x + 1, GROUND - 10, r, 4, 1); px(g2, x, GROUND - 9, r, 6, 2); px(g2, x + 1, GROUND - 7, r, 4, 6); px(g2, x - 1, GROUND - 6, r, 8, 2); px(g2, x + 4, GROUND - 7, d, 1, 6); px(g2, x + 2, GROUND - 5, d, 2, 2); px(g2, x, GROUND - 1, d, 6, 1);
        };
        hydrant(CX - 112); hydrant(CX + 190);
        const bin = (x) => {   // wire litter basket, 12 px
          const m = P.d('#5a6a5e', '#30383a');
          px(g2, x - 1, GROUND - 12, m, 10, 1); for (let q = 0; q < 8; q += 2) px(g2, x + q, GROUND - 11, m, 1, 11); px(g2, x, GROUND - 7, m, 8, 1); px(g2, x, GROUND - 1, m, 8, 1);
        };
        bin(CX + 112); bin(CX - 236);
      } });
    }
    // Theme-own cabs at 1.5×, built on the kit's wheel arches, bumpers and lights so they match the shared cars.
    const Y = '#ffcf1a', YD = '#e0b010', YS = '#b88a08';
    const vehicles = [
      { w: 39, h: 20, draw(g, nt) {   // checker cab: boxy body, roof light, a two-row checker band
        px(g, 15, 0, INK, 9, 3); px(g, 16, 0, nt ? '#fff3a0' : '#ffe14a', 7, 2);
        px(g, 8, 3, YD, 23, 1); px(g, 7, 4, Y, 25, 6); px(g, 6, 8, Y, 1, 2);
        px(g, 9, 5, winC(nt), 9, 5); px(g, 20, 5, winC(nt), 9, 5); px(g, 13, 5, YD, 1, 5); px(g, 29, 5, '#2a2a33', 1, 5); px(g, 30, 6, winC(nt), 1, 4);
        if (!nt) { px(g, 10, 5, '#e6f5fd', 2, 1); px(g, 10, 6, '#e6f5fd', 1, 1); }
        px(g, 23, 6, '#2a2a33', 1, 1); px(g, 26, 6, '#2a2a33', 1, 1); px(g, 23, 7, '#2a2a33', 4, 3);   // driver
        px(g, 1, 10, Y, 37, 1); px(g, 0, 11, Y, 39, 5); px(g, 2, 10, mix(Y, '#ffffff', 0.35), 35, 1); px(g, 1, 16, YS, 37, 1);
        for (let k = 1; k < 37; k += 4) { px(g, k, 12, INK, 2, 1); px(g, k + 2, 13, INK, 2, 1); }
        px(g, 19, 11, YD, 1, 5); px(g, 8, 11, YD, 1, 4); px(g, 30, 11, YD, 1, 3); px(g, 15, 11, '#2a2a33', 2, 1); px(g, 26, 11, '#2a2a33', 2, 1); px(g, 31, 9, YD, 2, 1);
        bumpers(g, 39, 14); arch(g, 5, 13, Y); arch(g, 27, 13, Y); lights(g, 39, 11, nt);
      } },
      VEH.car('#d8453a', '#b8352c'), VEH.car('#3a6fd8', '#2c58b0'), VEH.car('#e9e6df', '#cfcac0'), VEH.car('#3f8f5a', '#2f6f45'),
      VEH.bus('#e9e6df', '#2f6fb8'),
      { w: 36, h: 17, draw(g, nt) { sedan(g, nt, Y, YD); for (let k = 13; k < 24; k += 4) { px(g, k, 11, INK, 2, 1); px(g, k + 2, 12, INK, 2, 1); } } },   // yellow sedan with a checker stripe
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
    // What a Tokyo side street really shows, on vertical boards one to five characters long (kana and everyday kanji):
    // ramen, takoyaki, sushi, izakaya, karaoke, soba, udon, grilled meat, cutlets, a hotel, a drugstore, pachinko, a cafe,
    // then the small trades: bath house, tofu, rice, fish, tea, books, flowers, stationery, clocks, a barber, a cram school …
    const SIGNS = [['ラーメン', '#c8372d', '#ffffff'], ['たこやき', '#e8862c', '#fff3d0'], ['すし', '#2a2a33', '#ffcf3f'], ['いざかや', '#7a2a1e', '#ffe8b0'],
      ['カラオケ', '#7a4ad8', '#fff3d0'], ['そば', '#3a5a3a', '#f4efe6'], ['うどん', '#f4efe6', '#2a2a33'], ['やきにく', '#b8262a', '#ffd84a'],
      ['とんかつ', '#e0a030', '#2a1a12'], ['ホテル', '#2f6fd8', '#ffffff'], ['くすり', '#3fae5a', '#ffffff'], ['パチンコ', '#ff4a8a', '#ffffff'], ['カフェ', '#f2a6b8', '#2a1a12'],
      ['湯', '#2f6fd8', '#ffffff'], ['本', '#2a4a3a', '#f4efe6'], ['花', '#d86aa8', '#ffffff'], ['茶', '#3a5a3a', '#fff3b0'], ['肉', '#b8262a', '#ffffff'],
      ['魚', '#2a4a8a', '#ffffff'], ['米', '#f4efe6', '#b8262a'], ['麺', '#c8372d', '#ffd84a'], ['質', '#2a2a33', '#ffcf3f'], ['塾', '#f4efe6', '#2a3a7a'],
      ['氷', '#f4f4f4', '#c8372d'], ['鰻', '#3a2a1e', '#ffe8b0'], ['靴', '#5a3424', '#ffd9a0'], ['傘', '#7a4ad8', '#ffffff'], ['畳', '#6a7a3a', '#fff3d0'],
      ['喫茶', '#5a3424', '#ffe8b0'], ['書店', '#2a3a6a', '#f4efe6'], ['餃子', '#e8462c', '#ffffff'], ['弁当', '#e0a030', '#2a1a12'], ['豆腐', '#f4efe6', '#2a4a3a'],
      ['文具', '#2f6fd8', '#ffd84a'], ['眼鏡', '#1e6a5a', '#ffffff'], ['時計', '#2a2a33', '#e8c84a'], ['旅館', '#7a2a1e', '#ffe8b0'], ['定食', '#f4efe6', '#c8372d'],
      ['歯科', '#7fd1ff', '#1a2a5a'], ['床屋', '#f4f4f4', '#2a4a8a'], ['パン', '#b8823e', '#fff3d0'], ['もち', '#f2a6b8', '#5a1a2a'], ['団子', '#3fae5a', '#fff3b0'],
      ['天丼', '#e8862c', '#2a1a12'], ['牛丼', '#c8641e', '#ffffff'], ['古本', '#6a4a2a', '#ffe8b0'], ['写真', '#2a2a33', '#7fd1ff'], ['楽器', '#5a1a2a', '#ffcf3f'],
      ['模型', '#3a6fd8', '#ffffff'], ['古着', '#d86aa8', '#fff3d0'], ['釣具', '#1e4a6a', '#fff3b0'], ['金物', '#4a4e5a', '#ffd84a'], ['手芸', '#ff8ac0', '#ffffff'],
      ['八百屋', '#3f9b4a', '#ffffff'], ['和菓子', '#7a2a4a', '#ffd9a0'], ['駄菓子', '#ffcf3f', '#c8372d'], ['不動産', '#f4efe6', '#2a2a33'], ['美容室', '#d86aa8', '#ffffff'],
      ['英会話', '#2f4a9a', '#ffffff'], ['自転車', '#1e6a5a', '#fff3b0'], ['カレー', '#e0a030', '#7a2a1e'], ['おでん', '#7a4a2a', '#ffe8b0'], ['ケーキ', '#fff3d0', '#d8457a'],
      ['ゲーム', '#2a2a6a', '#7fffd0'], ['マンガ', '#ffd84a', '#2a2a33'], ['カメラ', '#2a2a33', '#ffffff'], ['サウナ', '#c86a2a', '#fff3d0'],
      ['てんぷら', '#e8b83a', '#2a1a12'], ['おにぎり', '#f4f4f4', '#2a2a33'], ['たいやき', '#b8823e', '#ffffff'], ['クレープ', '#f2a6b8', '#7a2a4a'], ['レコード', '#2a2a33', '#ff6aa8'],
      ['ランドリー', '#7fd1ff', '#1a2a5a'], ['ビリヤード', '#2a6a4a', '#ffffff'], ['ボウリング', '#3a6fd8', '#ffd84a']];
    // Rooftop billboards are in Latin letters and name other things than the kana boards below them.
    const ROOF_SIGNS = ['BAR', 'SAKE', 'CINEMA', 'ARCADE', 'ANIME', 'GOLF', 'SPA', 'CLINIC', 'BANK', 'DISCO', 'TOYS', 'MUSIC', 'RADIO', 'TV', 'GYM',
      'DENTAL', 'SCHOOL', 'PARKING', 'CURRY', 'GYOZA', 'MATCHA', 'BENTO', 'ONSEN', 'KIMONO', 'AUDIO', 'TAXI', 'TEA', 'PETS', 'ZOO', 'JUDO'];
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
      const { P, GROUND } = c, lit = P.lit, warm = lit ? '#ffe2a0' : P.glass, SH = 30;   // SH: shop-front height
      const wood = P.d('#8a5c3c', '#46322a'), woodD = P.d('#5a3a26', '#2c201c'), steel = P.d('#d8dade', '#5a5c66');
      // rooftop billboard on two legs: double-size letters when the lot is wide enough
      const billboard = (left, top, w, k) => {
        const bg = hash(k, 7) % 2 ? '#ffcf3f' : '#7fd1ff', side = left + w / 2 < c.CX ? -1 : 1, big = pickSign(c, ROOF_SIGNS, side, (t) => tinyW(t, 2) + 8, w - 6);
        if (big) {
          const bw = tinyW(big, 2) + 8, bx = left + ((w - bw) >> 1);
          px(g, bx + 3, top - 4, P.iron, 2, 4); px(g, bx + bw - 5, top - 4, P.iron, 2, 4);
          px(g, bx, top - 20, '#2a1a12', bw, 16); px(g, bx + 1, top - 19, bg, bw - 2, 14); tiny(g, big, bx + 4, top - 17, '#2a1a12', 2);
          return;
        }
        const rs = pickSign(c, ROOF_SIGNS, side, tinyW, w - 10); if (!rs) return;
        px(g, left + 4, top - 4, P.iron, 1, 4); px(g, left + w - 5, top - 4, P.iron, 1, 4); tsign(g, left + 2, top - 13, rs, bg, '#2a1a12');
      };
      nearRow(c, { seed: 2, w: (k) => 38 + (hash(k, 1) % 22), gap: (k) => (hash(k, 9) % 4 === 0 ? 3 : 0) }, (left, w, k, side) => {
        const h = 58 + (hash(k, 4) % 54), top = GROUND - h, [body, trim] = P.bld[hash(k, 5) % P.bld.length];
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 2); c.roof(g, left - 1, top, w + 2);
        px(g, side < 0 ? left : left + w - 2, top + 2, trim, 2, h - 2);
        // upper storeys, 17 px each: a framed band of 7×10 windows with a mullion and a sill
        const n = Math.floor((w - 6) / 9), x0 = left + ((w - (n * 9 - 2)) >> 1);
        for (let y = GROUND - SH - 14; y >= top + 5; y -= 17) {
          px(g, left + 3, y - 1, trim, w - 6, 12); px(g, left + 2, y + 11, trim, w - 4, 1);
          for (let q = 0; q < n; q++) { const x = x0 + q * 9; px(g, x, y, pane(P, x, y), 7, 10); px(g, x + 3, y, trim, 1, 10); px(g, x, y + 6, trim, 7, 1); }
          if (hash(k, y) % 3 === 0) {   // air conditioner on a bracket under the windows
            const ax = side < 0 ? left + 3 : left + w - 11;
            px(g, ax, y + 10, steel, 8, 5); px(g, ax + 1, y + 11, P.iron, 4, 3); px(g, ax + 2, y + 12, steel, 2, 1); px(g, ax + 6, y + 11, P.iron, 1, 1); px(g, ax, y + 15, P.iron, 8, 1);
          }
        }
        const r = hash(k, 6) % 3;
        if (r === 0) {   // water tank on legs
          const tx = left + 5, tank = P.d('#c8ccd2', '#4a4e5a');
          px(g, tx, top - 12, tank, 13, 9); px(g, tx, top - 12, P.d('#e2e5ea', '#5c606c'), 13, 1); px(g, tx + 9, top - 11, P.d('#a8adb6', '#3c404a'), 4, 8);
          px(g, tx + 1, top - 3, P.iron, 1, 3); px(g, tx + 11, top - 3, P.iron, 1, 3); px(g, tx + 6, top - 3, P.iron, 1, 3); px(g, tx + 5, top - 14, tank, 3, 2);
        } else if (r === 1 && hash(k, 14) % 3 === 0) billboard(left, top, w, k);
        if (hash(k, 7) % 3 !== 0 && h > 60) { const it = pickSign(c, SIGNS, side, (t) => [...t].length * 12 + 4, h - SH - 12); if (it) vsign(g, side < 0 ? left + w - 8 : left - 5, top + 9, it[0], it[1], it[2]); }
        // ground-floor shop, 30 px: a door 22 px tall beside a window
        const sy = GROUND - SH, dw = 14, doorLeft = hash(k, 16) % 2 === 0, dx = doorLeft ? left + 5 : left + w - 5 - dw, wx = doorLeft ? dx + dw + 3 : left + 5, ww = w - 27;
        if (hash(k, 10) % 2) {   // timber front: sliding lattice door under a noren curtain, a paper window, a red lantern
          const nc = ['#2a3a6a', '#7a2a2a', '#2a5a3a'][hash(k, 11) % 3], red = lit ? '#ff6a4a' : '#c8372d';
          px(g, left + 2, sy, wood, w - 4, SH); px(g, left + 1, sy, woodD, w - 2, 3); px(g, left + 2, GROUND - 3, woodD, w - 4, 3);
          px(g, dx, GROUND - 23, woodD, dw, 23); px(g, dx + 1, GROUND - 22, warm, dw - 2, 22); px(g, dx + 6, GROUND - 22, woodD, 2, 22);
          for (let y = GROUND - 17; y < GROUND - 5; y += 4) px(g, dx + 1, y, woodD, dw - 2, 1);
          px(g, dx + 1, GROUND - 5, wood, 5, 5); px(g, dx + 8, GROUND - 5, wood, 5, 5); px(g, dx + 4, GROUND - 12, woodD, 1, 3); px(g, dx + 9, GROUND - 12, woodD, 1, 3);
          px(g, dx - 2, GROUND - 25, P.iron, dw + 4, 1); px(g, dx - 1, GROUND - 24, nc, dw + 2, 9);
          for (let x = dx + 3; x < dx + dw; x += 4) { px(g, x, GROUND - 19, warm, 1, 4); px(g, x - 3, GROUND - 22, '#f4efe6', 2, 2); }
          px(g, wx, sy + 7, woodD, ww, 16); px(g, wx + 1, sy + 8, warm, ww - 2, 14);
          for (let x = wx + 4; x < wx + ww - 2; x += 4) px(g, x, sy + 8, woodD, 1, 14);
          px(g, wx + 1, sy + 12, woodD, ww - 2, 1); px(g, wx + 1, sy + 17, woodD, ww - 2, 1); px(g, wx - 1, sy + 23, woodD, ww + 2, 1);
          const lx = doorLeft ? dx + dw + 4 : dx - 9;   // paper lantern by the door
          px(g, lx + 2, sy + 3, P.iron, 1, 2); px(g, lx + 1, sy + 5, P.iron, 3, 1); px(g, lx, sy + 6, red, 5, 7); px(g, lx + 1, sy + 13, P.iron, 3, 1);
          px(g, lx + 2, sy + 7, lit ? '#ffe2a0' : '#2a1a12', 1, 5); if (P.light === 'night') { g.fillStyle = '#ff8a5a22'; g.fillRect(lx - 3, sy + 3, 11, 14); }
        } else {                 // glass front: striped awning, a glass door with a handle, a display window with goods
          const ac = hash(k, 12) % 2 ? '#3a7ad8' : '#3fae5a';
          px(g, left + 2, sy, trim, w - 4, SH); px(g, left + 2, GROUND - 4, mix(trim, '#000000', 0.2), w - 4, 4);
          px(g, wx, sy + 9, P.iron, ww, 17); px(g, wx + 1, sy + 10, warm, ww - 2, 15);
          for (let x = wx + 10; x < wx + ww - 4; x += 10) px(g, x, sy + 10, P.iron, 1, 15);
          px(g, wx + 1, sy + 19, mix(warm, '#000000', 0.15), ww - 2, 1);
          for (let x = wx + 2, q = 0; x + 3 < wx + ww - 1; x += 4, q++) if (hash(k + q, 19) % 4) px(g, x, sy + 20 + (hash(k + q, 20) % 2), ['#e8462c', '#ffcf3f', '#2f6fd8', '#f4f4f4', '#3fae5a'][hash(k + q, 21) % 5], 3, 5 - (hash(k + q, 20) % 2));
          px(g, dx, GROUND - 23, P.iron, dw, 23); px(g, dx + 1, GROUND - 22, warm, dw - 2, 20); px(g, dx + 1, GROUND - 2, steel, dw - 2, 2);
          px(g, dx + 1, GROUND - 17, P.iron, dw - 2, 1); px(g, doorLeft ? dx + dw - 4 : dx + 3, GROUND - 13, steel, 1, 5);
          px(g, left + 1, sy + 1, '#f4f4f4', w - 2, 6); for (let x = left + 1; x < left + w - 1; x += 6) px(g, x, sy + 1, ac, 3, 6);
          px(g, left + 1, sy, mix(ac, '#000000', 0.25), w - 2, 1); for (let x = left + 1; x < left + w - 2; x += 3) px(g, x, sy + 7, hash(x, 3) % 2 ? ac : '#f4f4f4', 2, 1);
        }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W } = c;
      return streetBase(g, c, { leftHand: true, centre: 'dash', edge: true, tactile: P.d('#e8c43a', '#7a6a3a'), furniture(g2, cc) {
        const pole = P.d('#a29e96', '#4a4a52'), poleD = P.d('#86827a', '#3a3a42'), can = P.d('#7a7e86', '#3a3c44');
        // utility poles: crossarms with insulators, a transformer can, a street lamp, sagging wires to the next pole
        for (const dir of [-1, 1]) {
          const xs = []; for (let x = CX + dir * 78; x > -60 && x < W + 60; x += dir * 92) xs.push(x);
          xs.forEach((x, j) => {
            px(g2, x, GROUND - 56, pole, 3, 56); px(g2, x + 2, GROUND - 56, poleD, 1, 56);
            px(g2, x - 6, GROUND - 52, P.iron, 15, 1); px(g2, x - 4, GROUND - 45, P.iron, 11, 1);
            for (const ix of [-6, -2, 4, 8]) px(g2, x + ix, GROUND - 54, '#e8e8ec', 1, 2); px(g2, x - 4, GROUND - 47, '#e8e8ec', 1, 2); px(g2, x + 6, GROUND - 47, '#e8e8ec', 1, 2);
            px(g2, x + 3, GROUND - 42, can, 6, 9); px(g2, x + 4, GROUND - 41, P.d('#9a9ea6', '#4a4c56'), 1, 7); px(g2, x + 4, GROUND - 43, P.iron, 4, 1);
            px(g2, x - 6, GROUND - 37, pole, 6, 1); px(g2, x - 9, GROUND - 37, poleD, 4, 1); px(g2, x - 9, GROUND - 36, P.lamp, 4, 2);
            for (let q = 0; q < 3; q++) px(g2, x, GROUND - 12 + q * 4, q % 2 ? '#2a2a33' : '#e8c43a', 3, 4);
            glow(g2, cc, x - 16, GROUND - 34, 18, 34);
            const nx = xs[j + 1]; if (nx === undefined) return;
            const span = Math.abs(nx - x);
            for (const [oy, ox] of [[52, -6], [52, 8], [45, -4]]) for (let q = 0; q <= span; q++) px(g2, x + ox + dir * q, GROUND - oy + Math.round(Math.sin(Math.PI * q / span) * 6), '#2a2a33');
          });
        }
        // vending machine, a little taller than a pedestrian: lit display with three shelves, coin slot, pick-up tray
        const vend = (x, col) => {
          px(g2, x, GROUND - 25, P.iron, 13, 25); px(g2, x + 1, GROUND - 24, col, 11, 23); px(g2, x + 1, GROUND - 24, mix(col, '#ffffff', 0.35), 11, 1);
          px(g2, x + 2, GROUND - 22, P.lit ? '#fff6d0' : '#dfe8f0', 9, 12);
          for (let r = 0; r < 3; r++) { px(g2, x + 2, GROUND - 19 + r * 4, P.d('#b8c0c8', '#8a8470'), 9, 1); for (let q = 0; q < 4; q++) px(g2, x + 3 + q * 2, GROUND - 22 + r * 4, ['#e8462c', '#2f6fd8', '#3fae5a', '#f08a2a'][(q + r) % 4], 1, 3); }
          px(g2, x + 2, GROUND - 9, mix(col, '#000000', 0.2), 9, 3); px(g2, x + 9, GROUND - 9, P.iron, 2, 3); px(g2, x + 3, GROUND - 8, P.lit ? '#7fe08a' : '#f4f4f4', 2, 1);
          px(g2, x + 2, GROUND - 5, P.iron, 9, 3); px(g2, x + 3, GROUND - 4, '#4a4a55', 7, 1); glow(g2, cc, x - 3, GROUND - 26, 19, 26);
        };
        vend(CX - 77, '#e8e8ec'); vend(CX - 63, '#d8352a'); vend(CX + 50, '#2f6fd8');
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
    // a photo booth, karaoke, a PC room, a pharmacy, fried chicken, a convenience store, a hair salon, an estate agent,
    // then the rest of a neighbourhood: snack bars, noodle and soup houses, rice-cake and side-dish shops, a laundry,
    // a photo studio, a hardware store, clinics, cram schools, a comic-book room, a bath house, a key cutter …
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
    // A larger hanok than the kit's (door 21 px tall): stone plinth, timber posts, lattice doors and windows,
    // a tiled roof with up-turned eaves and a ridge.
    function bigHanok(g, P, x, base, w) {
      const tile = P.d('#3e434e', '#22252e'), tileL = P.d('#5a606c', '#30343e'), wallC = P.d('#f0e8d8', '#c8bca4'), wood = P.d('#7a4a2c', '#4a3020'), woodD = P.d('#5a3620', '#342218');
      const paper = P.lit ? '#ffd890' : '#e6d6b4', wt = base - 29, bays = Math.floor((w - 13) / 13), mid = bays >> 1;
      px(g, x + 1, base - 4, P.d('#a8a49a', '#5a5850'), w - 2, 4); px(g, x + 1, base - 4, P.d('#c4c0b6', '#6a6860'), w - 2, 1);
      for (let q = x + 8; q < x + w - 4; q += 9) px(g, q, base - 3, P.d('#8e8a80', '#4a4840'), 1, 3);
      px(g, x + 5, wt, wallC, w - 10, 25);
      for (let b = 0; b < bays; b++) {
        const bx = x + 8 + b * 13;
        if (b === mid) {   // double lattice door with solid lower panels
          px(g, bx - 1, wt + 3, woodD, 12, 22); px(g, bx, wt + 4, paper, 10, 16); px(g, bx, wt + 20, wood, 10, 5);
          px(g, bx + 4, wt + 4, woodD, 2, 21); for (let r = wt + 7; r < wt + 20; r += 3) px(g, bx, r, wood, 10, 1);
          px(g, bx + 2, wt + 4, wood, 1, 16); px(g, bx + 7, wt + 4, wood, 1, 16); px(g, bx + 3, wt + 14, '#d8b060', 1, 2); px(g, bx + 6, wt + 14, '#d8b060', 1, 2);
        } else {           // lattice window over a plank panel
          px(g, bx - 1, wt + 4, woodD, 12, 14); px(g, bx, wt + 5, paper, 10, 12);
          for (let r = wt + 7; r < wt + 17; r += 3) px(g, bx, r, wood, 10, 1); for (let q = bx + 3; q < bx + 10; q += 3) px(g, q, wt + 5, wood, 1, 12);
          px(g, bx - 1, wt + 19, wood, 12, 6); px(g, bx - 1, wt + 19, woodD, 12, 1); px(g, bx + 5, wt + 20, woodD, 1, 5);
        }
      }
      for (let q = x + 5; q <= x + w - 8; q += 13) { px(g, q, wt, wood, 3, 25); px(g, q + 2, wt, woodD, 1, 25); }
      px(g, x + 3, wt, woodD, w - 6, 2); for (let q = x + 4; q < x + w - 4; q += 3) px(g, q, wt + 2, wood, 2, 1);   // beam and rafter ends
      for (let r = 0; r < 16; r++) {
        const inset = Math.round(r * 1.05), y = wt - 1 - r;
        px(g, x - 7 + inset, y, tile, w + 14 - inset * 2, 1);
        if (r < 14) for (let q = x - 6 + inset + (r % 2); q < x + w + 6 - inset; q += 4) px(g, q, y, tileL);
      }
      px(g, x - 7, wt - 1, tileL, w + 14, 1);
      for (const [s, ex] of [[-1, x - 7], [1, x + w + 6]]) { px(g, ex + (s < 0 ? -2 : 0), wt - 3, tile, 3, 2); px(g, ex + (s < 0 ? -4 : 2), wt - 5, tile, 3, 2); px(g, ex + (s < 0 ? -5 : 4), wt - 6, tile, 2, 1); }
      px(g, x + 9, wt - 20, tile, w - 18, 4); px(g, x + 9, wt - 20, tileL, w - 18, 1); px(g, x + 6, wt - 22, tile, 5, 4); px(g, x + w - 11, wt - 22, tile, 5, 4);
    }
    // Lots of the near row (the first one on the left is the hanok). drawStreet walks the same lots to stand trees
    // and lamps between buildings, clear of the signboards.
    const LOTS = { seed: 3, w: (k, side, i) => (side < 0 && i === 0 ? 94 : 56 + (hash(k, 1) % 24)) };
    function drawNear(g, c) {
      const { P, GROUND } = c, lit = P.lit, glassC = lit ? '#ffe8b0' : P.glass, steel = P.d('#d8dade', '#6a6c78'), SH = 29;   // SH: shop-front height
      nearRow(c, LOTS, (left, w, k, side, i) => {
        if (side < 0 && i === 0) { bigHanok(g, P, left + 9, GROUND, 78); return; }
        const h = 68 + (hash(k, 4) % 34), top = GROUND - h, [body, trim] = P.bld[hash(k, 5) % P.bld.length];
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 2); px(g, left + w - 2, top + 2, mix(body, trim, 0.5), 2, h - 2);
        px(g, left + 1, top - 2, P.d('#4f9a6a', '#2a4a3e'), w - 2, 2); c.roof(g, left + 1, top - 2, w - 2);   // green rooftop
        if (hash(k, 6) % 2) {   // blue rooftop water tank
          const tx = left + w - 17, a = P.d('#4a8ad8', '#2a3a6a');
          px(g, tx, top - 13, a, 12, 10); px(g, tx, top - 13, P.d('#7ab0ee', '#3a4c84'), 12, 1); px(g, tx + 9, top - 12, P.d('#3a70b8', '#222f58'), 3, 9); px(g, tx + 4, top - 15, a, 4, 2);
          px(g, tx + 1, top - 3, P.iron, 10, 1);
        }
        // upper storeys, 17 px each: framed 8×10 windows with a transom bar and a sill
        const n = Math.floor((w - 5) / 11), x0 = left + ((w - (n * 11 - 3)) >> 1);
        for (let y = GROUND - 62; y >= top + 5; y -= 17) for (let q = 0; q < n; q++) {
          const x = x0 + q * 11;
          px(g, x - 1, y - 1, trim, 10, 12); px(g, x, y, pane(P, x, y), 8, 10); px(g, x, y + 3, trim, 8, 1); px(g, x + 4, y + 4, trim, 1, 6); px(g, x - 2, y + 11, trim, 12, 1);
        }
        // signboard across the whole front, the way Korean shops carry them
        const hs = pickSign(c, SIGNS, side, textW, w - 12);
        if (hs) {
          px(g, left + 1, GROUND - 47, '#2a1a12', w - 2, 17); px(g, left + 2, GROUND - 46, hs[1], w - 4, 15); px(g, left + 2, GROUND - 46, mix(hs[1], '#ffffff', 0.3), w - 4, 1);
          text(g, hs[0], left + ((w - textW(hs[0])) >> 1), GROUND - 44, hs[2]);
        }
        if (h > 84) { const vs = pickSign(c, SIGNS, side, (t) => [...t].length * 12 + 4, h - 58); if (vs) vsign(g, side < 0 ? left + w - 8 : left - 5, top + 6, vs[0], vs[1], vs[2]); }
        // ground-floor shop, 29 px: glass front on a low riser, shelves of goods, a door 23 px tall
        const sy = GROUND - SH, goods = ['#e8462c', '#ffcf3f', '#2f6fd8', '#f4f4f4', '#3fae5a', '#f2a6b8'];
        px(g, left + 2, sy, trim, w - 4, SH); px(g, left + 4, sy + 3, glassC, w - 8, SH - 8); px(g, left + 2, GROUND - 5, mix(trim, '#000000', 0.2), w - 4, 5);
        for (const ry of [sy + 13, sy + 21]) {
          px(g, left + 4, ry, mix(glassC, '#000000', 0.18), w - 8, 1);
          for (let x = left + 5, q = 0; x + 3 < left + w - 4; x += 4, q++) if (hash(k + q, ry) % 3) px(g, x, ry - 4, goods[hash(k + q, ry + 1) % goods.length], 3, 4);
        }
        for (let x = left + 4 + 13; x < left + w - 10; x += 13) px(g, x, sy + 3, trim, 1, SH - 8);
        if (hash(k, 10) % 2) {   // double glass door in the middle
          const dx = left + (w >> 1) - 11;
          px(g, dx, GROUND - 24, P.iron, 22, 24); px(g, dx + 1, GROUND - 23, glassC, 9, 21); px(g, dx + 12, GROUND - 23, glassC, 9, 21);
          px(g, dx + 1, GROUND - 2, steel, 9, 2); px(g, dx + 12, GROUND - 2, steel, 9, 2); px(g, dx + 8, GROUND - 14, steel, 1, 6); px(g, dx + 13, GROUND - 14, steel, 1, 6);
          px(g, dx + 2, GROUND - 22, lit ? '#fff6d8' : '#ffffff', 1, 6); px(g, dx + 13, GROUND - 22, lit ? '#fff6d8' : '#ffffff', 1, 6);
        } else {                 // single door at one end under a small awning
          const dl = hash(k, 11) % 2 === 0, dx = dl ? left + 5 : left + w - 19, ac = ['#c94f4f', '#2f5fb8', '#3f9b4a'][hash(k, 12) % 3];
          px(g, dx, GROUND - 24, P.iron, 14, 24); px(g, dx + 1, GROUND - 23, glassC, 12, 21); px(g, dx + 1, GROUND - 2, steel, 12, 2); px(g, dx + 1, GROUND - 17, P.iron, 12, 1);
          px(g, dl ? dx + 10 : dx + 3, GROUND - 13, steel, 1, 5);
          px(g, dx - 2, sy, mix(ac, '#000000', 0.25), 18, 1); px(g, dx - 2, sy + 1, ac, 18, 4); for (let x = dx - 2; x < dx + 16; x += 6) px(g, x, sy + 1, '#f4f4f4', 3, 4);
          for (let x = dx - 2; x < dx + 15; x += 3) px(g, x, sy + 5, ac, 2, 1);
        }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', tactile: P.d('#e8c43a', '#7a6a3a'), furniture(g2, cc) {
        // lamp post, 44 px, with two short lamp heads (the kit's arm lamp is 36 px and would reach over the signboards)
        const lamp = (g3, c3, x) => {
          const col = P.d('#8a909a', '#4a4e5c'), colD = P.d('#6e747e', '#3a3e4a');
          px(g3, x, GROUND - 42, col, 2, 42); px(g3, x - 1, GROUND - 7, colD, 4, 7); px(g3, x - 1, GROUND - 8, col, 4, 1);
          px(g3, x - 6, GROUND - 43, colD, 14, 1); px(g3, x, GROUND - 44, col, 2, 1); px(g3, x - 6, GROUND - 42, P.lamp, 5, 2); px(g3, x + 3, GROUND - 42, P.lamp, 5, 2);
          glow(g3, c3, x - 10, GROUND - 40, 22, 40);
        };
        // ginkgo street tree in autumn yellow, 40 px (the kit's is 24)
        const tree = (x) => {
          const a = P.d('#f2c63a', '#7a6a3a'), b = P.d('#d8a428', '#5e5232'), hi = P.d('#ffe070', '#8c7c48'), tr = P.d('#6a4a32', '#3a2e2a'), trD = P.d('#523826', '#2c2420');
          px(g2, x - 3, GROUND - 1, P.d('#7a6a55', '#3a3430'), 9, 1); px(g2, x, GROUND - 18, tr, 3, 18); px(g2, x + 2, GROUND - 18, trD, 1, 18);
          px(g2, x - 2, GROUND - 19, tr, 2, 2); px(g2, x + 3, GROUND - 20, trD, 2, 2);
          for (let r = 0; r < 26; r++) {
            const hw = Math.round(11 * Math.pow(Math.sin(Math.PI * (r + 0.5) / 26), 0.7)), y = GROUND - 41 + r;
            px(g2, x + 1 - hw, y, a, 2 * hw + 1, 1);
            if (r > 9) px(g2, x + 2, y, b, hw, 1);
            if (r > 2 && r < 12) px(g2, x + 1 - hw + 2, y, hi, Math.max(1, hw - 3), 1);
            for (let q = -hw + 1; q < hw; q += 3) if (hash(x + q, r) % 5 === 0) px(g2, x + 1 + q, y, hash(x + q, r + 1) % 2 ? b : hi);
          }
          for (const lx of [-7, -4, 6, 9]) px(g2, x + lx, GROUND + (lx & 1), a);   // fallen leaves
        };
        nearRow(cc, LOTS, (left, w, k, side, i) => {   // at the outer edge of each lot: tree, lamp, tree, …
          const x = side < 0 ? left - 2 : left + w + (hash(k, 9) % 3 === 0 ? 3 : 0);
          if ((i + (side > 0 ? 1 : 0)) % 2 === 0) tree(x); else lamp(g2, cc, x);
        });
        // bus stop: glass shelter 28 px tall with a bench and a route panel, and a stop sign on a pole
        const bx = CX + 56, blue = P.d('#2f6fd8', '#24407a'), blueD = P.d('#2458b0', '#1c3260');
        px(g2, bx - 1, GROUND - 28, blue, 42, 3); px(g2, bx - 1, GROUND - 25, blueD, 42, 1); px(g2, bx - 1, GROUND - 28, P.d('#6a9cee', '#34509a'), 42, 1);
        px(g2, bx + 1, GROUND - 24, P.iron, 2, 24); px(g2, bx + 37, GROUND - 24, P.iron, 2, 24);
        g2.fillStyle = P.lit ? '#ffe9a040' : '#cfe6f560'; g2.fillRect(bx + 3, GROUND - 24, 34, 18);
        px(g2, bx + 3, GROUND - 6, P.iron, 34, 1); px(g2, bx + 15, GROUND - 24, P.iron, 1, 18);
        px(g2, bx + 27, GROUND - 23, blue, 9, 15); px(g2, bx + 28, GROUND - 21, '#f4f4f4', 7, 3); for (let q = 0; q < 4; q++) px(g2, bx + 28, GROUND - 16 + q * 2, '#f4f4f4', q % 2 ? 5 : 7, 1);
        px(g2, bx + 4, GROUND - 9, P.d('#8a6a4a', '#4a3a2e'), 21, 2); px(g2, bx + 5, GROUND - 7, P.iron, 1, 7); px(g2, bx + 23, GROUND - 7, P.iron, 1, 7);
        const sx = bx - 5;   // stop sign, in the gap before the first building
        px(g2, sx, GROUND - 31, P.iron, 1, 31); px(g2, sx - 3, GROUND - 38, blue, 7, 7); px(g2, sx - 2, GROUND - 37, '#f4f4f4', 5, 5); px(g2, sx - 1, GROUND - 36, blue, 3, 2); px(g2, sx - 1, GROUND - 33, blue, 1, 1); px(g2, sx + 1, GROUND - 33, blue, 1, 1);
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
  // Shop names of a Paris street: bakers, cheese, books, flowers, crepes, a chemist, cafes, then the small trades.
  const PARIS_SIGNS = [['BOULANGERIE', '#7a2a1e', '#ffe8b0'], ['FROMAGERIE', '#f4efe6', '#2a3a7a'], ['LIBRAIRIE', '#2a4a3a', '#f4efe6'], ['FLEURISTE', '#d86aa8', '#ffffff'],
    ['CREPERIE', '#2a3a7a', '#ffcf3f'], ['PHARMACIE', '#3fae5a', '#ffffff'], ['BRASSERIE', '#2a2a33', '#ffcf3f'], ['BISTRO', '#c8372d', '#ffffff'],
    ['TABAC', '#b8262a', '#ffffff'], ['HOTEL', '#2a2a33', '#f4efe6'], ['CAFE', '#2a2a33', '#ffcf3f'], ['VINS', '#5a1a2a', '#f4efe6'],
    ['PATISSERIE', '#f2a6b8', '#5a1a2a'], ['CHOCOLATIER', '#3a2a1e', '#e8c66a'], ['BOUCHERIE', '#b8262a', '#fff3d0'], ['EPICERIE', '#2f6a3a', '#ffe8b0'],
    ['PRIMEUR', '#3f9b4a', '#ffffff'], ['CONFISERIE', '#ff8ac0', '#ffffff'], ['GLACIER', '#bfe6ee', '#2a3a7a'], ['TRAITEUR', '#6a4a2a', '#ffe8b0'],
    ['PARFUMERIE', '#f4efe6', '#7a2a4a'], ['CHAPELIER', '#2a2a33', '#e8c66a'], ['MERCERIE', '#7a4ad8', '#fff3d0'], ['PAPETERIE', '#2a4a8a', '#f4efe6'],
    ['BIJOUX', '#1a2a5a', '#e8c66a'], ['ANTIQUITES', '#5a3a1e', '#ffcf3f'], ['BROCANTE', '#7a6a4a', '#fff3d0'], ['GALERIE', '#f4efe6', '#2a2a33'],
    ['CINEMA', '#b8262a', '#ffd84a'], ['THEATRE', '#5a1a2a', '#ffcf3f'], ['COIFFEUR', '#f4f4f4', '#2a4a8a'], ['TAILLEUR', '#2a2a33', '#ffffff'],
    ['CORDONNIER', '#5a3424', '#ffd9a0'], ['HORLOGER', '#2a4a3a', '#e8c66a'], ['OPTICIEN', '#1e6a5a', '#ffffff'], ['JOUETS', '#e8462c', '#ffd84a'],
    ['DISQUES', '#2a2a33', '#ff6aa8'], ['PRESSE', '#ffd84a', '#2a2a33'], ['LAVERIE', '#7fd1ff', '#1a2a5a'], ['SALON DE THE', '#e8dcb0', '#5a3424'],
    ['RESTAURANT', '#7a2a1e', '#ffffff'], ['BOUILLON', '#f4efe6', '#b8262a'], ['CHARCUTERIE', '#c8372d', '#ffe8b0'], ['MODES', '#d86aa8', '#2a1a12'],
    ['TISSUS', '#2a3a7a', '#f2a6b8'], ['GANTS', '#6a4a2a', '#ffffff'], ['VELOS', '#ffcf3f', '#2a4a3a'], ['ATELIER', '#4a4e5a', '#fff3d0'],
    ['PHOTO', '#2a2a33', '#7fd1ff'], ['MUSIQUE', '#5a1a2a', '#f4efe6'], ['LUTHIER', '#8a5c3c', '#fff3d0'], ['DROGUERIE', '#e0a030', '#2a1a12'],
    ['MACARONS', '#a8dcc0', '#7a2a4a'], ['BONBONS', '#ff8ac0', '#fff3b0'], ['MIEL', '#e8b83a', '#3a2a1e'], ['OLIVES', '#5a6a2a', '#fff3d0'],
    ['EPICES', '#c8641e', '#fff3d0'], ['CREMERIE', '#fff3d0', '#2a3a7a'], ['ROTISSERIE', '#a8392a', '#ffd84a'], ['GAUFRES', '#b8823e', '#ffffff'],
    ['THES', '#3a5a3a', '#fff3b0'], ['SAVONS', '#b8a0e0', '#2a2a33'], ['CARTES', '#f4efe6', '#c8372d'], ['PAINS', '#b8823e', '#2a1a12']];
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
    const win = (P, x, y) => (P.lit ? pane(P, x, y) : '#c3d6e6');   // street-row window glass: blue by day so the frames read
    // Shop name in full-size letters on a flat 11-row board centred on cx.
    const board = (g, cx, y, str, bg, fg) => { const w = textW(str) + 6, x = cx - (w >> 1), th = textSprite(str, '700 12px Galmuri11', fg).h; px(g, x, y, bg, w, 11); text(g, str, x + 3, y + Math.max(1, (11 - th) >> 1), fg); };
    const TERRACE = ['CAFE', 'BISTRO', 'BRASSERIE', 'CREPERIE', 'RESTAURANT', 'BOUILLON', 'GLACIER', 'SALON DE THE'], GOODS = ['#e8b05a', '#c8372d', '#f2a6b8', '#7ab86a', '#f4efe6'];
    // Round café table with two wicker chairs on the pavement.
    function table(g, P, x, base) {
      const ir = P.d('#3a3a44', '#22222c'), wk = P.d('#c89a58', '#6a5440'), topc = P.d('#f4efe6', '#a8a4b0');
      px(g, x - 3, base - 9, topc, 7, 1); px(g, x, base - 8, ir, 1, 8); px(g, x - 1, base - 1, ir, 3, 1);
      for (const s of [-1, 1]) { const b = x + s * 8, a = Math.min(b, b - s * 2); px(g, b, base - 11, wk, 1, 7); px(g, a, base - 5, wk, 3, 1); px(g, a, base - 4, ir, 1, 4); px(g, a + 2, base - 4, ir, 1, 4); }
    }
    // Stone block at the animals' scale: a 32 px shop floor, three 16 px storeys with 7×10 French windows, a tall mansard.
    function haussmann(g, c, left, w, k) {
      const { P, GROUND } = c, GF = 32, SH = 16, n = 3, h = GF + n * SH + 2 + (hash(k, 4) % 3) * 2, top = GROUND - h, [body, shade] = P.stone[hash(k, 5) % P.stone.length];
      const nc = Math.floor((w - 8) / 13), x0 = left + ((w - (nc * 13 - 4)) >> 1);
      px(g, left, top, body, w, h); px(g, left + w - 2, top, shade, 2, h - GF);
      // zinc mansard with a dormer over every window column, chimney stacks with pots
      for (let r = 0; r < 16; r++) { const ins = Math.round(r * 0.3) + (r > 12 ? (r - 12) * 2 : 0); px(g, left + ins, top - 1 - r, r === 15 ? P.zincD : P.zinc, w - 2 * ins, 1); }
      for (let x = left + 3; x < left + w - 3; x += 3) px(g, x, top - 12, P.zincD, 1, 11);
      c.roof(g, left + 11, top - 16, w - 22);
      for (let q = 0; q < nc; q++) { const x = x0 + q * 13; px(g, x, top - 12, body, 9, 12); px(g, x - 1, top - 13, shade, 11, 1); px(g, x + 1, top - 11, win(P, x, top), 7, 9); px(g, x + 4, top - 11, body, 1, 9); }
      for (let q = left + 12 + (hash(k, 6) % 6); q < left + w - 18; q += 26) { px(g, q, top - 24, P.chim, 7, 8); px(g, q - 1, top - 24, shade, 9, 1); px(g, q + 1, top - 27, P.d('#c86a4a', '#5a3a3c'), 2, 3); px(g, q + 4, top - 27, P.d('#c86a4a', '#5a3a3c'), 2, 3); }
      px(g, left - 1, top, shade, w + 2, 2);
      // storeys: the lowest (and sometimes the top) has a balcony across the whole front, the others one rail per window
      for (let f = 0; f < n; f++) {
        const y = GROUND - GF - (n - f) * SH, full = f === n - 1 || (f === 0 && hash(k, 12) % 2 === 0);
        for (let q = 0; q < nc; q++) {
          const x = x0 + q * 13;
          px(g, x - 1, y + 1, shade, 11, 1); px(g, x, y + 2, shade, 9, 12); px(g, x + 1, y + 3, win(P, x, y), 7, 10); px(g, x + 4, y + 3, shade, 1, 10);
          if (!full) { px(g, x - 1, y + 10, P.iron, 11, 1); px(g, x - 1, y + 13, P.iron, 11, 1); for (let b = x - 1; b < x + 10; b += 2) px(g, b, y + 11, P.iron, 1, 2); }
        }
        if (full) { px(g, left + 1, y + 10, P.iron, w - 2, 1); for (let b = left + 1; b < left + w - 1; b += 2) px(g, b, y + 11, P.iron, 1, 2); px(g, left, y + 13, P.iron, w, 1); px(g, left + 1, y + 14, shade, w - 2, 1); }
      }
      // painted wooden shop front: name board, a glazed double door 12×20, two display windows under striped awnings
      const y0 = GROUND - GF, base = ['#7a2a2e', '#1e4a3a', '#22346a', '#2a2a33', '#6a4a2a'][hash(k, 7) % 5], front = P.d(base, mix(base, '#0a0c20', 0.4));
      const frontD = mix(front, '#000000', 0.32), frontL = mix(front, '#ffffff', 0.18), glass = P.lit ? '#ffd890' : '#c6dae8', gold = P.d('#e8c66a', '#9a8650');
      const awB = ['#c8372d', '#2a6a4a', '#2a3a7a'][hash(k, 13) % 3], aw = P.d(awB, mix(awB, '#0a0c20', 0.3)), cream = P.d('#f4efe6', '#b0acb8');
      const cx = left + (w >> 1), dx = cx - 6, ps = hash(k, 8) % 5 ? pickSign(c, PARIS_SIGNS, cx < c.CX ? -1 : 1, textW, w - 12) : null, terrace = ps && TERRACE.includes(ps[0]);
      px(g, left, y0, front, w, GF); px(g, left, y0, frontD, w, 1); px(g, left, y0 + 11, frontD, w, 1);
      px(g, left, y0 + 12, frontL, 2, 20); px(g, left + w - 2, y0 + 12, frontD, 2, 20);
      if (ps) board(g, cx, y0, ps[0], ps[1], ps[2]); else { px(g, left + 5, y0 + 3, gold, w - 10, 1); px(g, left + 5, y0 + 8, gold, w - 10, 1); }
      for (const [bx, bw] of [[left + 4, dx - 3 - (left + 4)], [dx + 15, left + w - 4 - (dx + 15)]]) {
        px(g, bx - 1, GROUND - 20, frontD, bw + 2, 17); px(g, bx, GROUND - 19, glass, bw, 15);
        const nm = Math.max(1, Math.round(bw / 11)); for (let j = 1; j < nm; j++) px(g, bx + Math.round(j * bw / nm), GROUND - 19, frontD, 1, 15);
        px(g, bx, GROUND - 8, frontD, bw, 1); for (let x = bx + 1; x + 2 < bx + bw; x += 4) px(g, x, GROUND - 10, GOODS[hash(x, k) % GOODS.length], 2, 2);
        px(g, bx, GROUND - 3, frontL, bw, 1);
        if (terrace || hash(k, 14) % 3) for (let x = bx - 1, s = 0; x < bx + bw + 1; x += 3, s++) {
          const cw = Math.min(3, bx + bw + 1 - x); px(g, x, GROUND - 20, s % 2 ? cream : aw, cw, 5); px(g, x, GROUND - 15, mix(s % 2 ? cream : aw, '#000000', 0.25), cw, s % 2 ? 1 : 2);
        }
        if (terrace && bw >= 17) table(g, P, bx + (bw >> 1), GROUND);
      }
      px(g, dx - 1, GROUND - 21, frontD, 14, 21); px(g, dx, GROUND - 20, frontL, 12, 20); px(g, dx + 1, GROUND - 19, glass, 10, 3);
      px(g, dx + 1, GROUND - 15, glass, 4, 8); px(g, dx + 7, GROUND - 15, glass, 4, 8); px(g, dx + 1, GROUND - 5, front, 4, 4); px(g, dx + 7, GROUND - 5, front, 4, 4);
      px(g, dx + 5, GROUND - 15, frontD, 2, 15); px(g, dx + 5, GROUND - 9, gold, 2, 2);
    }
    // Triumphal arch: one big vaulted opening, an attic band and relief panels on the piers.
    function arch(g, c, left, w) {
      const { P, GROUND } = c, st = P.d('#ece0c6', '#6e6878'), sd = P.d('#cbbb9c', '#4e4858'), h = 68, top = GROUND - h, cx = left + (w >> 1), dark = P.lit ? '#3a3046' : P.d('#8fb0cc', '#2a3050');
      px(g, left, top, st, w, h); px(g, left + w - 5, top, sd, 5, h);
      px(g, left - 1, top, sd, w + 2, 2); px(g, left, top + 5, sd, w, 1); px(g, left - 1, top + 12, sd, w + 2, 2); c.roof(g, left - 1, top, w + 2);
      for (let x = left + 4; x < left + w - 5; x += 6) px(g, x, top + 7, sd, 3, 3);
      const ot = top + 30;
      px(g, cx - 11, ot, dark, 22, GROUND - ot);
      for (let dy = 0; dy < 11; dy++) { const hw = Math.round(11 * Math.sqrt(1 - Math.pow((11 - dy) / 11, 2))); px(g, cx - hw, ot - 11 + dy, dark, 2 * hw, 1); }
      px(g, cx - 1, top + 16, sd, 2, 4);
      for (const x of [left + 3, left + w - 15]) { px(g, x, top + 24, sd, 12, 22); px(g, x + 1, top + 25, P.d('#ddd0b4', '#5e5868'), 10, 20); px(g, x - 3 + (x > cx ? 0 : 0), ot + 18, sd, 18, 1); }
      px(g, left - 1, GROUND - 5, sd, cx - 11 - left + 1, 5); px(g, cx + 11, GROUND - 5, sd, left + w - cx - 10, 5);
    }
    function drawNear(g, c) {
      nearRow(c, { seed: 4, w: (k, side, i) => (side < 0 && i === 1 ? 58 : 60 + (hash(k, 1) % 22)), gap: (k, side, i) => (side < 0 && (i === 0 || i === 1) ? 10 : 0) },
        (left, w, k, side, i) => (side < 0 && i === 1 ? arch(g, c, left, w) : haussmann(g, c, left, w, k)));
    }
    // Cast-iron post with two lanterns, 43 px (the kit's pair lamp is 28).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = '#2e3a32';
      px(g, x, GROUND - 36, col, 2, 36); px(g, x - 1, GROUND - 8, col, 4, 8); px(g, x - 2, GROUND - 2, col, 6, 2); px(g, x - 1, GROUND - 22, col, 4, 1);
      px(g, x - 7, GROUND - 33, col, 16, 1); px(g, x - 4, GROUND - 32, col, 1, 2); px(g, x + 5, GROUND - 32, col, 1, 2); px(g, x - 1, GROUND - 38, col, 4, 2); px(g, x, GROUND - 40, col, 2, 2);
      for (const lx of [x - 9, x + 6]) { px(g, lx + 1, GROUND - 34, col, 3, 1); px(g, lx, GROUND - 40, col, 5, 6); px(g, lx + 1, GROUND - 39, P.lamp, 3, 4); px(g, lx, GROUND - 41, col, 5, 1); px(g, lx + 1, GROUND - 42, col, 3, 1); px(g, lx + 2, GROUND - 43, col, 1, 1); }
      glow(g, c, x - 14, GROUND - 34, 30, 34);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'dash', edge: true, furniture(g2, cc) {
        lamps(g2, cc, lamp);
        // advertising column, 44 px: three posters under a domed cap
        const mx = CX - 70, gr = P.d('#2e4a3a', '#1e2e26'), grL = P.d('#44664f', '#2a3e34');
        px(g2, mx, GROUND - 32, gr, 14, 32); px(g2, mx - 1, GROUND - 4, gr, 16, 4); px(g2, mx, GROUND - 32, grL, 1, 28);
        ['#e8c66a', '#c8372d', '#7fd1ff'].forEach((pc, q) => { const y = GROUND - 31 + q * 9, col = P.d(pc, mix(pc, '#202040', 0.5)); px(g2, mx + 1, y, col, 12, 8); px(g2, mx + 3, y + 2, mix(col, '#ffffff', 0.5), 8, 1); px(g2, mx + 3, y + 4, mix(col, '#000000', 0.4), 5, 1); px(g2, mx + 3, y + 6, mix(col, '#000000', 0.4), 7, 1); });
        px(g2, mx - 2, GROUND - 35, gr, 18, 3); px(g2, mx, GROUND - 37, gr, 14, 2); px(g2, mx + 2, GROUND - 39, gr, 10, 2); px(g2, mx + 4, GROUND - 41, gr, 6, 2); px(g2, mx + 6, GROUND - 44, gr, 2, 3);
        // metro gate: two curved lamp stalks, a name plate, railings round the stair
        const ex = CX + 54, lampC = P.lit ? '#ffb04a' : '#e8784a';
        for (const x of [ex, ex + 28]) { px(g2, x, GROUND - 40, gr, 2, 40); px(g2, x - 1, GROUND - 45, lampC, 4, 5); px(g2, x, GROUND - 46, lampC, 2, 1); px(g2, x - 1, GROUND - 3, gr, 4, 3); }
        px(g2, ex + 3, GROUND - 6, '#1e1e24', 24, 6); px(g2, ex + 3, GROUND - 3, '#34343f', 24, 1);
        for (let x = ex + 2; x < ex + 28; x += 2) px(g2, x, GROUND - 13, gr, 1, 13); px(g2, ex + 2, GROUND - 13, gr, 26, 1);
        tsign(g2, ex + 2, GROUND - 42, 'METRO', '#e8c66a', '#2e4a3a', gr);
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
    const win = (P, x, y) => (P.lit ? pane(P, x, y) : '#c3d6e6');   // street-row window glass: blue by day so the frames read
    // Painted fronts: old pub names (the first is kept for the pub beside the tower) and the shops of a London high street.
    const PUBS = ['THE CAT', 'CROWN', 'ANCHOR', 'THE BELL', 'RED LION', 'WHITE HART', 'THE ROSE', 'THE SWAN', 'THE SHIP', 'OLD OAK', 'THE FOX', 'THE STAR',
      'GREEN MAN', 'THE EAGLE', 'THE LAMB', 'THE GLOBE', 'THE HARP', 'THE OWL', 'THE PLOUGH', 'TEA ROOM', 'BOOKS', 'CHEMIST', 'BAKERY', 'FLORIST',
      'FISH & CHIPS', 'TAILOR', 'BUTCHER', 'GROCER', 'CHEESE', 'HATTER', 'UMBRELLAS', 'STAMPS', 'MAPS', 'TOYS', 'SWEETS', 'PIES', 'CAFF', 'ANTIQUES',
      'PRINTS', 'CLOCKS', 'IRONMONGER', 'POST OFFICE', 'NEWSAGENT', 'BARBER', 'SHOES', 'WOOL', 'TEAS', 'MUSIC'], DOORS = ['#c8372d', '#2a4a8a', '#2a6a4a', '#e8c43a', '#2a2a33'];
    // Sash window: a white box frame, two sashes, one glazing bar down the middle.
    function sash(g, P, x, y, w, h, white) {
      const hh = (h - 3) >> 1;
      px(g, x, y, white, w, h); px(g, x + 1, y + 1, win(P, x, y), w - 2, hh); px(g, x + 1, y + 2 + hh, win(P, x + 1, y), w - 2, h - 3 - hh); px(g, x + (w >> 1), y + 1, white, 1, h - 2);
    }
    // Terraces at the animals' scale: a 32 px ground floor (stucco with a panelled door 12×22, or a pub front), two or three 16 px storeys.
    function drawNear(g, c) {
      const { P, GROUND } = c, white = P.d('#f4f0e8', '#aaa8b8'), whiteD = P.d('#d4cec2', '#7c7a8e'), brass = P.d('#e8c66a', '#b89a50');
      nearRow(c, { seed: 5, w: (k) => 56 + (hash(k, 1) % 18), gap: (k) => (hash(k, 9) % 4 === 0 ? 4 : 0) }, (left, w, k, side, i) => {
        const GF = 32, SH = 16, n = hash(k, 4) % 3 === 0 ? 3 : 2, h = GF + n * SH + 4 + (hash(k, 4) % 2) * 3, top = GROUND - h, stucco = hash(k, 5) % 3 === 0;
        const [body, trim] = stucco ? P.stucco : P.bricks[hash(k, 5) % P.bricks.length], y0 = GROUND - GF, cx = left + (w >> 1);
        px(g, left, top, body, w, h); px(g, left - 1, top, trim, w + 2, 3); c.roof(g, left - 1, top, w + 2);
        for (let q = left + 4 + (hash(k, 6) % 5); q < left + w - 12; q += 26) {
          px(g, q, top - 10, stucco ? P.bricks[0][0] : trim, 11, 10); px(g, q - 1, top - 10, stucco ? P.bricks[0][1] : body, 13, 2);
          for (let p = 0; p < 3; p++) px(g, q + 1 + p * 4, top - 14, P.d('#c86a4a', '#5e3a38'), 2, 4);
        }
        const nc = Math.floor((w - 6) / 14), x0 = left + ((w - (nc * 14 - 5)) >> 1);
        for (let f = 0; f < n; f++) for (let q = 0; q < nc; q++) { const x = x0 + q * 14, y = y0 - (n - f) * SH; px(g, x, y + 1, trim, 9, 1); sash(g, P, x, y + 2, 9, 13, white); px(g, x - 1, y + 15, white, 11, 1); }
        const pub = i % 3 === 1;   // every third lot is a pub
        if (pub) {
          const pcb = ['#1e4a32', '#5a1a22', '#1e2a52'][i === 1 && side > 0 ? 0 : hash(k, 10) % 3], pc = P.d(pcb, mix(pcb, '#06081a', 0.3)), pcD = mix(pc, '#000000', 0.35), pcL = mix(pc, '#ffffff', 0.16);
          const glass = P.lit ? '#ffd080' : '#c2d4e2', dx = cx - 6, name = i === 1 && side > 0 ? PUBS[0] : (pickSign(c, PUBS, side, textW, w - 12, PUBS[0]) || '');
          px(g, left, y0, pc, w, GF); px(g, left - 1, y0, pcD, w + 2, 1); px(g, left, y0 + 11, pcD, w, 1); px(g, left, y0 + 1, pcD, 3, 10); px(g, left + w - 3, y0 + 1, pcD, 3, 10);
          if (name) text(g, name, cx, y0 + 1 + Math.max(0, (10 - textSprite(name, '700 12px Galmuri11', brass).h) >> 1), brass, { align: 'c' });
          for (const [bx, bw] of [[left + 4, dx - 3 - (left + 4)], [dx + 15, left + w - 4 - (dx + 15)]]) {   // leaded windows over panelled stall risers
            px(g, bx - 1, GROUND - 21, pcD, bw + 2, 16); px(g, bx, GROUND - 20, glass, bw, 14);
            for (let x = bx + 3; x < bx + bw - 1; x += 4) px(g, x, GROUND - 20, pc, 1, 14); px(g, bx, GROUND - 15, pc, bw, 1);
            px(g, bx, GROUND - 4, pcD, bw, 3); px(g, bx + 1, GROUND - 3, pcL, bw - 2, 1);
          }
          px(g, dx - 1, GROUND - 21, pcD, 14, 21); px(g, dx, GROUND - 20, pcL, 12, 20); px(g, dx + 2, GROUND - 18, glass, 8, 8); px(g, dx + 5, GROUND - 18, pcL, 2, 8); px(g, dx + 2, GROUND - 14, pcL, 8, 1);
          px(g, dx + 2, GROUND - 8, pc, 8, 5); px(g, dx + 10, GROUND - 11, brass, 1, 3); px(g, dx + 1, GROUND - 2, P.d('#b89a4a', '#8a743c'), 10, 1);
          // hanging flower baskets between the first-floor windows
          for (const x of nc > 1 ? [x0 + 8, x0 + (nc - 1) * 14 - 6] : []) {
            px(g, x + 2, y0 - 10, P.iron, 1, 3); px(g, x, y0 - 7, P.d('#3fae5a', '#2a6a44'), 6, 3); px(g, x + 1, y0 - 4, P.d('#6a4a2a', '#3a2e2a'), 4, 1);
            px(g, x + 1, y0 - 8, '#e8462c', 1, 1); px(g, x + 4, y0 - 8, '#f2a6b8', 1, 1); px(g, x + 2, y0 - 6, '#ffd23e', 1, 1); px(g, x + 5, y0 - 6, '#e8462c', 1, 1);
          }
        } else {
          const su = P.stucco[0], sd = P.stucco[1], doorB = DOORS[hash(k, 8) % 5], door = P.d(doorB, mix(doorB, '#06081a', 0.35)), doorD = mix(door, '#000000', 0.28);
          const onL = hash(k, 12) % 2 === 0, dx = onL ? left + 7 : left + w - 19;
          px(g, left, y0, su, w, GF); px(g, left - 1, y0, sd, w + 2, 2); for (let y = y0 + 7; y < GROUND; y += 5) px(g, left, y, sd, w, 1);
          // ground-floor sashes beside the door, spear railings in front
          const ax = onL ? dx + 18 : left + 3, aw = (onL ? left + w - 3 : dx - 6) - ax, nw = Math.max(1, Math.floor((aw + 5) / 16)), sx = ax + ((aw - (nw * 16 - 5)) >> 1);
          for (let q = 0; q < nw; q++) { sash(g, P, sx + q * 16, GROUND - 27, 11, 18, white); px(g, sx + q * 16 - 1, GROUND - 9, whiteD, 13, 1); }
          for (let x = left + 1; x < left + w - 1; x += 2) px(g, x, GROUND - 10, P.iron, 1, 10);
          px(g, left + 1, GROUND - 8, P.iron, w - 2, 1); px(g, left + 1, GROUND - 1, P.iron, w - 2, 1);
          // door case: pilasters and entablature, fanlight, six-panel door with letter box and knob, a stone step
          px(g, dx - 4, GROUND - 29, su, 20, 29); px(g, dx - 3, GROUND - 28, white, 18, 28); px(g, dx - 4, GROUND - 29, whiteD, 20, 1); px(g, dx - 1, GROUND - 27, whiteD, 14, 27);
          px(g, dx, GROUND - 26, win(P, dx, top), 12, 3); px(g, dx + 3, GROUND - 26, white, 1, 3); px(g, dx + 8, GROUND - 26, white, 1, 3);
          px(g, dx, GROUND - 22, door, 12, 22);
          for (const ox of [2, 7]) { px(g, dx + ox, GROUND - 20, doorD, 3, 6); px(g, dx + ox, GROUND - 9, doorD, 3, 7); }
          px(g, dx + 4, GROUND - 13, brass, 4, 1); px(g, dx + 5, GROUND - 11, brass, 2, 2);
          px(g, dx - 4, GROUND - 2, whiteD, 20, 2); px(g, dx - 6, GROUND - 12, P.iron, 2, 12); px(g, dx + 16, GROUND - 12, P.iron, 2, 12);
        }
      });
    }
    // Black post with one glazed lantern, 44 px (the kit's lantern lamp is 34).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = P.iron;
      px(g, x, GROUND - 30, col, 2, 30); px(g, x - 1, GROUND - 9, col, 4, 9); px(g, x - 2, GROUND - 2, col, 6, 2); px(g, x - 1, GROUND - 20, col, 4, 1);
      px(g, x - 4, GROUND - 31, col, 10, 1); px(g, x - 2, GROUND - 32, col, 6, 1);
      px(g, x - 3, GROUND - 39, col, 8, 7); px(g, x - 2, GROUND - 38, P.lamp, 6, 5);
      px(g, x - 4, GROUND - 40, col, 10, 1); px(g, x - 2, GROUND - 41, col, 6, 1); px(g, x - 1, GROUND - 42, col, 4, 1); px(g, x, GROUND - 44, col, 2, 2);
      glow(g, c, x - 12, GROUND - 32, 26, 32);
    }
    const globe = (g, x, y, col) => { px(g, x - 1, y, col, 4, 6); px(g, x - 2, y + 1, col, 6, 4); };   // crossing beacon globe
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { leftHand: true, centre: 'dash', zigzag: true, furniture(g2, cc) {
        lamps(g2, cc, lamp);
        geo.beacons = [CX - 50, CX + 48];
        for (const x of geo.beacons) { for (let y = 0; y < 30; y++) px(g2, x, GROUND - 1 - y, Math.floor(y / 5) % 2 ? '#f4f4f4' : '#2a2a33', 2, 1); globe(g2, x, GROUND - 37, '#a85a1a'); }
        // phone box, 38 px: domed roof, a light strip, glazing bars
        const red = P.d('#d8282a', '#9a2028'), redD = P.d('#a81e24', '#6e161e'), pb = CX - 80, lit = P.lit ? '#fff0b0' : '#cfe3f5';
        px(g2, pb, GROUND - 33, red, 16, 33); px(g2, pb + 14, GROUND - 33, redD, 2, 33); px(g2, pb - 1, GROUND - 2, redD, 18, 2);
        px(g2, pb - 1, GROUND - 35, red, 18, 2); px(g2, pb + 1, GROUND - 37, red, 14, 2); px(g2, pb + 4, GROUND - 38, red, 8, 1);
        px(g2, pb + 2, GROUND - 32, P.lit ? '#fff0b0' : '#f4f0e8', 12, 3); for (let x = pb + 3; x < pb + 13; x += 2) px(g2, x, GROUND - 31, '#2a2a33', 1, 1);
        px(g2, pb + 2, GROUND - 27, lit, 12, 21);
        for (let y = GROUND - 24; y < GROUND - 6; y += 4) px(g2, pb + 2, y, red, 12, 1);
        px(g2, pb + 5, GROUND - 27, red, 1, 21); px(g2, pb + 10, GROUND - 27, red, 1, 21); px(g2, pb + 12, GROUND - 16, '#2a2a33', 1, 3);
        // pillar box, 22 px
        const bx = CX + 62;
        px(g2, bx, GROUND - 19, red, 10, 19); px(g2, bx + 8, GROUND - 19, redD, 2, 19); px(g2, bx - 1, GROUND - 21, red, 12, 2); px(g2, bx + 1, GROUND - 22, red, 8, 1);
        px(g2, bx + 2, GROUND - 17, '#2a2a33', 6, 1); px(g2, bx + 3, GROUND - 14, P.d('#f4f0e8', '#aaa8b8'), 4, 3); px(g2, bx - 1, GROUND - 3, '#2a2a33', 12, 3);
      } });
    }
    function anim(g, c, t) {
      if (geo.clock) clockHands(g, geo, '#2a2a33');
      if (geo.beacons && Math.floor(t * 1.2) % 2 === 0) for (const x of geo.beacons) { globe(g, x, c.GROUND - 37, '#ffa83a'); px(g, x - 1, c.GROUND - 36, '#ffe0a0', 2, 2); }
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
  // Shop names of a Roman street: places to eat, the food trades, then craftsmen and small shops.
  const ROME_SIGNS = [['TRATTORIA', '#7a2a1e', '#ffe8b0'], ['GELATERIA', '#f2a6b8', '#2a1a12'], ['TABACCHI', '#1a2a5a', '#ffffff'], ['PIZZERIA', '#c8372d', '#ffffff'],
    ['FARMACIA', '#3fae5a', '#ffffff'], ['ALIMENTARI', '#2f6a3a', '#f4efe6'], ['OSTERIA', '#5a3a1e', '#ffcf3f'], ['ENOTECA', '#5a1a2a', '#f4efe6'],
    ['FORNO', '#e0a030', '#2a1a12'], ['HOTEL', '#2a2a33', '#f4efe6'], ['CAFFE', '#3a2a1e', '#ffe8b0'], ['BAR', '#2f6a3a', '#f4efe6'],
    ['PASTICCERIA', '#f4efe6', '#7a2a4a'], ['SALUMERIA', '#b8262a', '#fff3d0'], ['MACELLERIA', '#a8392a', '#ffffff'], ['PESCHERIA', '#2a4a8a', '#ffffff'],
    ['LATTERIA', '#fff3d0', '#2a4a8a'], ['LIBRERIA', '#2a4a3a', '#f4efe6'], ['EDICOLA', '#ffd84a', '#2a2a33'], ['CARTOLERIA', '#2f6fd8', '#fff3d0'],
    ['FERRAMENTA', '#4a4e5a', '#ffd84a'], ['SARTORIA', '#2a2a33', '#e8c66a'], ['CALZOLAIO', '#5a3424', '#ffd9a0'], ['BARBIERE', '#f4f4f4', '#b8262a'],
    ['OROLOGI', '#1a2a5a', '#e8c66a'], ['GIOIELLI', '#e8c66a', '#2a1a12'], ['ANTICHITA', '#6a4a2a', '#ffcf3f'], ['CERAMICHE', '#2a6a9a', '#fff3d0'],
    ['PROFUMERIA', '#d86aa8', '#ffffff'], ['MERCERIA', '#7a4ad8', '#fff3d0'], ['PASTA FRESCA', '#e8dcb0', '#7a2a1e'], ['ROSTICCERIA', '#c8641e', '#ffffff'],
    ['TAVOLA CALDA', '#7a2a1e', '#ffd84a'], ['RISTORANTE', '#2a2a33', '#ffcf3f'], ['PANINI', '#b8823e', '#ffffff'], ['SUPPLI', '#e8862c', '#2a1a12'],
    ['CREMERIA', '#bfe6ee', '#2a3a7a'], ['CIOCCOLATO', '#3a2a1e', '#f2a6b8'], ['DOLCI', '#ff8ac0', '#ffffff'], ['FIORI', '#d86aa8', '#fff3b0'],
    ['OLIO', '#5a6a2a', '#fff3d0'], ['MIELE', '#e8b83a', '#3a2a1e'], ['SPEZIE', '#c8641e', '#fff3d0'], ['FRUTTA', '#3f9b4a', '#ffd84a'],
    ['MODA', '#2a2a33', '#f2a6b8'], ['SCARPE', '#7a2a1e', '#ffffff'], ['BORSE', '#8a5c3c', '#fff3d0'], ['GUANTI', '#5a1a2a', '#ffe8b0'],
    ['OTTICA', '#1e6a5a', '#ffffff'], ['FOTO', '#2a2a33', '#7fd1ff'], ['MUSICA', '#2a3a7a', '#ffcf3f'], ['DISCHI', '#2a2a33', '#ff6aa8'],
    ['GIOCATTOLI', '#e8462c', '#ffd84a'], ['TESSUTI', '#2a3a7a', '#f2a6b8'], ['SETA', '#a8dcc0', '#2a4a3a'], ['CUOIO', '#6a4426', '#ffd9a0'],
    ['LANA', '#f4efe6', '#b8262a'], ['CARTA', '#f4efe6', '#2a4a8a'], ['ARTE', '#b8262a', '#ffd84a'], ['CORNICI', '#8a6a2a', '#fff3d0'],
    ['VETRO', '#7fd1ff', '#1a2a5a'], ['CINEMA', '#b8262a', '#ffffff'], ['TEATRO', '#5a1a2a', '#e8c66a'], ['PENSIONE', '#2f4a9a', '#ffffff'],
    ['LAVANDERIA', '#2f6fd8', '#ffffff'], ['GNOCCHI', '#f4efe6', '#2f6a3a'], ['FORMAGGI', '#ffd84a', '#7a2a1e'], ['ERBE', '#3fae5a', '#ffffff']];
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
    const win = (P, x, y) => (P.lit ? pane(P, x, y) : '#c3d6e6');   // street-row window glass: blue by day so the frames read
    // Shop name in full-size letters on a framed board (13 rows) centred on cx.
    const board = (g, cx, y, str, bg, fg) => { const w = textW(str) + 8, x = cx - (w >> 1), th = textSprite(str, '700 12px Galmuri11', fg).h; px(g, x, y, '#2a1a12', w, 13); px(g, x + 1, y + 1, bg, w - 2, 11); text(g, str, x + 4, y + 1 + Math.max(1, (11 - th) >> 1), fg); };
    const TABLES = ['TRATTORIA', 'PIZZERIA', 'OSTERIA', 'CAFFE', 'BAR', 'GELATERIA', 'RISTORANTE', 'PASTICCERIA', 'TAVOLA CALDA', 'ROSTICCERIA', 'PANINI', 'CREMERIA'];
    // Trattoria table with a checked cloth and two wooden chairs.
    function table(g, P, x, base) {
      const wd = P.d('#6a4426', '#3a2a26'), cl = P.d('#f4efe6', '#a8a4b0'), ck = P.d('#c8372d', '#7a2a30');
      px(g, x - 4, base - 9, cl, 9, 4); for (let q = 0; q < 9; q += 2) { px(g, x - 4 + q, base - 9, ck, 1, 1); px(g, x - 4 + q, base - 7, ck, 1, 1); if (q < 8) px(g, x - 3 + q, base - 8, ck, 1, 1); }
      px(g, x, base - 5, wd, 1, 5);
      for (const s of [-1, 1]) { const b = x + s * 9, a = Math.min(b, b - s * 2); px(g, b, base - 11, wd, 1, 7); px(g, a, base - 5, wd, 3, 1); px(g, a, base - 4, wd, 1, 4); px(g, a + 2, base - 4, wd, 1, 4); }
    }
    // Ochre house at the animals' scale: 24 px arched doorways and shop windows, one to three 16 px storeys with shuttered 7×10 windows.
    function romeBldg(g, c, left, w, k) {
      const { P, GROUND } = c, n = [2, 2, 1, 2, 3][hash(k, 4) % 5], SH = 16, lowY = GROUND - 51, top = lowY - (n - 1) * SH - 6, h = GROUND - top;
      const [body, shade] = P.ochre[hash(k, 5) % P.ochre.length], sh = P.shutter[hash(k, 6) % P.shutter.length], shD = mix(sh, '#000000', 0.24), frame = P.d('#f4efe6', '#8c8a9a');
      px(g, left, top, body, w, h); px(g, left + w - 3, top, shade, 3, h);
      px(g, left - 2, top - 4, P.tile, w + 4, 4); for (let x = left - 2; x < left + w + 2; x += 3) px(g, x, top - 4, P.tileD, 1, 3); px(g, left - 2, top - 1, P.tileD, w + 4, 1); c.roof(g, left - 2, top - 4, w + 4);
      if (hash(k, 7) % 2) {   // roof terrace: a pergola with vines and two potted plants
        const rx = left + 6;
        px(g, rx, top - 14, P.iron, 1, 10); px(g, rx + 19, top - 14, P.iron, 1, 10); px(g, rx - 1, top - 14, P.iron, 22, 1);
        for (let x = rx; x < rx + 20; x += 3) px(g, x, top - 13, P.plant, 2, 2 + (hash(x, k) % 2));
        for (const x of [rx + 4, rx + 12]) { px(g, x, top - 7, P.tileD, 4, 3); px(g, x, top - 10, P.plant, 4, 3); }
      } else { px(g, left + w - 16, top - 11, shade, 6, 7); px(g, left + w - 17, top - 12, P.tile, 8, 2); }
      const nc = w < 64 ? 2 : 3, pitch = Math.floor((w - 23) / (nc - 1)), xs = []; for (let q = 0; q < nc; q++) xs.push(left + 5 + q * pitch);
      for (let f = 0; f < n; f++) xs.forEach((x) => {
        const y = lowY - f * SH, closed = hash(x, y) % 4 === 0;
        px(g, x + 2, y - 1, shade, 9, 1); px(g, x + 2, y + 10, shade, 9, 1);
        px(g, x + 3, y, closed ? sh : win(P, x, y), 7, 10);
        if (closed) { for (let r = y + 1; r < y + 10; r += 2) px(g, x + 3, r, shD, 7, 1); px(g, x + 6, y, shD, 1, 10); }
        else { px(g, x + 6, y, frame, 1, 10); px(g, x + 3, y + 3, frame, 7, 1); px(g, x, y, sh, 3, 10); px(g, x + 10, y, sh, 3, 10); for (let r = y + 1; r < y + 10; r += 2) { px(g, x, r, shD, 3, 1); px(g, x + 10, r, shD, 3, 1); } }
        if (hash(x, y + 1) % 3 === 0) { px(g, x + 2, y + 10, P.tileD, 9, 2); for (let j = 0; j < 4; j++) px(g, x + 3 + j * 2, y + 9, ['#e8462c', '#f2a6b8', P.plant][hash(x + j, y) % 3], 1, 1); }
      });
      if (pitch >= 26 && hash(k, 8) % 2) {   // washing line between two windows
        const y = lowY - (n > 1 ? SH : 0) + 2, a = xs[0] + 13, b = xs[1] - 1;
        for (let x = a; x <= b; x++) px(g, x, y + (x - a > 1 && b - x > 1 ? 1 : 0), P.iron);
        ['#f4f4f4', '#7fd1ff', '#f2a6b8'].forEach((cc, q) => { if (a + 2 + q * 4 + 3 < b) px(g, a + 2 + q * 4, y + 2, P.d(cc, mix(cc, '#202040', 0.45)), 3, 4 + (q % 2)); });
      }
      // ground floor: stone-framed arches, one a panelled double door 13×20 under a fanlight, the others shop windows
      const dq = hash(k, 10) % nc, wood = P.d('#6a4426', '#3a2a26'), woodD = mix(wood, '#000000', 0.3), inside = P.lit ? '#ffcf7a' : '#4a3628', brass = P.d('#e8c66a', '#b89a50');
      const rs = hash(k, 9) % 5 ? pickSign(c, ROME_SIGNS, left + w / 2 < c.CX ? -1 : 1, textW, w - 14) : null, tables = rs && TABLES.includes(rs[0]);
      xs.forEach((x, q) => {
        px(g, x + 3, GROUND - 25, shade, 7, 1); px(g, x + 1, GROUND - 24, shade, 11, 1); px(g, x, GROUND - 23, shade, 13, 1); px(g, x - 1, GROUND - 22, shade, 15, 22);
        px(g, x + 4, GROUND - 24, inside, 5, 1); px(g, x + 2, GROUND - 23, inside, 9, 1); px(g, x + 1, GROUND - 22, inside, 11, 1); px(g, x, GROUND - 21, inside, 13, 21);
        px(g, x + 6, GROUND - 24, woodD, 1, 4); px(g, x, GROUND - 20, woodD, 13, 1);
        if (q === dq) {
          px(g, x, GROUND - 19, wood, 13, 19); px(g, x + 6, GROUND - 19, woodD, 1, 19);
          for (const ox of [1, 8]) { px(g, x + ox, GROUND - 17, woodD, 4, 6); px(g, x + ox, GROUND - 9, woodD, 4, 7); }
          px(g, x + 5, GROUND - 10, brass, 1, 2); px(g, x + 7, GROUND - 10, brass, 1, 2);
        } else {
          px(g, x, GROUND - 5, shade, 13, 5); px(g, x + 1, GROUND - 4, body, 11, 3); px(g, x + 6, GROUND - 19, woodD, 1, 14);
          for (let j = 1; j < 12; j += 3) px(g, x + j, GROUND - 8, ['#e8b05a', '#c8372d', '#f4efe6', '#7ab86a'][hash(x + j, k) % 4], 2, 3);
          if (hash(x, k) % 2) for (let j = 0; j < 13; j += 2) { px(g, x + j, GROUND - 19, P.d(j % 4 ? '#f4efe6' : '#c8372d', j % 4 ? '#a8a4b0' : '#7a2a30'), Math.min(2, 13 - j), 3); }
          if (tables) table(g, P, x + 6, GROUND);
        }
      });
      // shop names as on a Roman street: trattoria, gelateria, bar, tobacconist, pizzeria, chemist, grocer, wine shop, bakery …
      if (rs) board(g, left + (w >> 1) - 1, GROUND - 39, rs[0], rs[1], rs[2]);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 6, start: 48, w: (k, side, i) => (side > 0 && i === 0 ? 104 : 58 + (hash(k, 1) % 20)), gap: (k, side, i) => (side > 0 && i === 0 ? 8 : hash(k, 9) % 3 === 0 ? 14 : 0) }, (left, w, k, side, i) => {
        if (side > 0 && i === 0) { arena(g, P, left, GROUND, w); return; }
        romeBldg(g, c, left, w, k);
        if (hash(k, 9) % 3 === 0) { const x = side < 0 ? left - 7 : left + w + 7; if (hash(k, 11) % 2) cypress(g, x, GROUND - 1, 44, P.cyp, P.cypD); else umbrellaPine(g, x, GROUND - 1, 50, P.pine, P.pineD, P.trunk); }
      });
    }
    // Cast-iron post with two lanterns, 43 px (the kit's pair lamp is 28).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = '#2a2a33';
      px(g, x, GROUND - 36, col, 2, 36); px(g, x - 1, GROUND - 8, col, 4, 8); px(g, x - 2, GROUND - 2, col, 6, 2); px(g, x - 1, GROUND - 22, col, 4, 1);
      px(g, x - 7, GROUND - 33, col, 16, 1); px(g, x - 4, GROUND - 32, col, 1, 2); px(g, x + 5, GROUND - 32, col, 1, 2); px(g, x - 1, GROUND - 38, col, 4, 2); px(g, x, GROUND - 40, col, 2, 2);
      for (const lx of [x - 9, x + 6]) { px(g, lx + 1, GROUND - 34, col, 3, 1); px(g, lx, GROUND - 40, col, 5, 6); px(g, lx + 1, GROUND - 39, P.lamp, 3, 4); px(g, lx, GROUND - 41, col, 5, 1); px(g, lx + 1, GROUND - 42, col, 3, 1); px(g, lx + 2, GROUND - 43, col, 1, 1); }
      glow(g, c, x - 14, GROUND - 34, 30, 34);
    }
    // Fuller potted cypress than the kit's (which is 7 px wide).
    const potCypress = (g, P, x, base) => {
      px(g, x - 5, base - 8, P.tile, 11, 8); px(g, x - 6, base - 9, P.tile, 13, 2); px(g, x - 5, base - 7, P.tileD, 11, 1); px(g, x + 4, base - 6, P.tileD, 2, 6);
      for (let y = 0; y < 30; y++) { const t = y / 30, w = y < 3 ? 0 : Math.round(4.6 * Math.pow(t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75, 0.6)); px(g, x - w, base - 9 - y, P.cyp, w + 1, 1); if (w > 0) px(g, x + 1, base - 9 - y, P.cypD, w, 1); }
    };
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { cobble: true, centre: 'dash', lanes: false, slab: 6, furniture(g2, cc) {
        lamps(g2, cc, lamp);
        const fx = CX - 90, ir = P.d('#3a4a40', '#22282a'), irL = P.d('#56685c', '#343c3c');   // drinking fountain, 23 px
        px(g2, fx, GROUND - 18, ir, 8, 18); px(g2, fx, GROUND - 18, irL, 2, 16); px(g2, fx - 1, GROUND - 20, ir, 10, 2); px(g2, fx + 1, GROUND - 22, ir, 6, 2); px(g2, fx + 3, GROUND - 23, ir, 2, 1);
        px(g2, fx, GROUND - 12, irL, 8, 1); px(g2, fx + 8, GROUND - 13, ir, 4, 1); px(g2, fx + 11, GROUND - 12, ir, 1, 1); px(g2, fx - 1, GROUND - 2, ir, 10, 2); px(g2, fx + 9, GROUND - 1, '#1e1e24', 5, 1);
        for (const x of [CX - 55, CX + 55]) potCypress(g2, P, x, GROUND);
      } });
    }
    function anim(g, c, t) {   // the fountain never stops running
      const x = c.CX - 79, y = c.GROUND - 11;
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
    const dk = (col, f = 0.25) => mix(col, '#000000', f), lt = (col, f = 0.25) => mix(col, '#ffffff', f);
    const INK = '#2a1a12', NEON = ['#2ab0a8', '#e8508a', '#f2a03a'];
    // Roof boards along a Los Angeles boulevard; each name keeps its own letter colour by day.
    const SIGNS = ['TACOS', 'MOTEL', 'DINER', 'SURF', 'FISH', 'DONUTS', 'TIKI', 'VIDEO', 'JUICE', 'BURGERS', 'YOGA', 'VINYL', 'SKATE', 'BIKES', 'PIZZA',
      'CAFE', 'COMICS', 'PHOTO', 'FILMS', 'STUDIO', 'CINEMA', 'BOARDS', 'SHAKES', 'FRIES', 'GYM', 'BOOKS', 'RECORDS', 'THRIFT', 'VINTAGE', 'FLORIST',
      'TAQUERIA', 'BURRITOS', 'ICE CREAM', 'POKE', 'BAGELS', 'COFFEE', 'SALADS', 'CAR WASH', 'SHADES', 'SANDALS', 'SWIM', 'BEACH', 'SUNSET', 'GUITARS',
      'MUSIC', 'ARCADE', 'PETS', 'NAILS', 'HATS', 'TOYS', 'KITES', 'LEMONADE', 'TAMALES', 'CHURROS', 'NACHOS', 'HOT DOGS', 'CANDY', 'GELATO', 'BOBA', 'PIER'];
    const SIGN_INK = ['#c8372d', '#1f8f88', '#d8457a', '#2a4a9a', '#c8641e'];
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
    // Street palm at the animals' scale: a 3–5 px ringed trunk and 18 px fronds with hanging leaflets
    // (the kit's `palm` has a 2 px trunk; it stays for the far row).
    function bigPalm(g, P, x, base, h, lean = 1) {
      const trunk = P.d('#9a7a52', '#4a3e3a'), ring = P.d('#7a5e3e', '#3a302e'), leaf = P.d('#3f8a48', '#1e3a34'), leafL = P.d('#5aa85a', '#2a4a40'), leafD = P.d('#2f6e3a', '#182e2c');
      let tx = x;
      for (let y = 0; y < h; y++) {
        tx = x + Math.round(lean * Math.pow(y / h, 2) * 8);
        const w = y < 3 ? 5 : y < h * 0.45 ? 4 : 3, l = tx - (w >> 1);
        px(g, l, base - y, y % 4 === 3 ? ring : trunk, w, 1); px(g, l + w - 1, base - y, ring, 1, 1);
      }
      const ty = base - h;
      for (const [dx, up] of [[-1, 0.05], [1, 0.05], [-1, 0.5], [1, 0.5], [-1, 1.0], [1, 1.0], [-0.4, 1.5], [0.4, 1.5]]) {
        for (let s = 1; s < 20; s++) {
          const fx = tx + Math.round(dx * s), fy = ty - Math.round(s * up * 0.55) + Math.round(s * s * 0.045);
          if (s > 3) px(g, fx, fy + 2, s % 2 ? leaf : leafD, 1, 1 + (s % 3) + (s > 9 ? 1 : 0));   // leaflets
          px(g, fx, fy, s % 3 ? leaf : leafL, 2, 2);
        }
      }
      px(g, tx - 2, ty, '#6a4a2a', 5, 3); px(g, tx - 1, ty + 3, '#8a6238', 2, 2);
    }
    // Near row: low stucco shops. A 30 px shop front with a 22 px glazed door, a stepped parapet and a roof sign on posts;
    // one lot in four has a second storey under a clay-tile roof.
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 7, w: (k) => 68 + (hash(k, 1) % 30), gap: (k) => (hash(k, 9) % 2 ? 18 : 4) }, (left, w, k, side) => {
        const two = hash(k, 4) % 4 === 0, [body, trim] = P.stucco[hash(k, 5) % P.stucco.length], neon = NEON[hash(k, 7) % 3];
        const h = two ? 54 : 35 + (hash(k, 4) % 7), top = GROUND - h, gl = P.lit ? '#ffe2a0' : '#c4dcec', fr = dk(trim, 0.35);
        px(g, left, top, body, w, h); px(g, left + w - 2, top, dk(body, 0.08), 2, h); px(g, left, top, trim, w, 3);
        let roofY = top;
        if (two) {   // upper storey: three shuttered windows under a tile roof
          const tile = P.d('#c8643a', '#5a3430'), tileD = P.d('#a04a2a', '#42262a');
          px(g, left - 2, top - 2, tile, w + 4, 5); for (let x = left - 2; x < left + w + 2; x += 3) px(g, x, top - 2, tileD, 1, 5); px(g, left - 2, top + 3, tileD, w + 4, 1);
          const nw = Math.floor((w - 10) / 20), gx = (w - nw * 9) / (nw + 1);
          for (let j = 0; j < nw; j++) {
            const x = left + Math.round(gx * (j + 1) + 9 * j), y = top + 8;
            px(g, x, y, fr, 9, 12); px(g, x + 1, y + 1, P.light === 'day' ? '#b4cfe4' : pane(P, x, y), 7, 10); px(g, x + 4, y + 1, fr, 1, 10);
            px(g, x - 3, y, neon, 3, 12); px(g, x + 9, y, neon, 3, 12); for (let r = y + 1; r < y + 12; r += 2) { px(g, x - 3, r, dk(neon, 0.25), 3, 1); px(g, x + 9, r, dk(neon, 0.25), 3, 1); }
            px(g, x - 1, y + 12, trim, 11, 1);
          }
          px(g, left, GROUND - 31, trim, w, 2); roofY = top - 2;
          c.roof(g, left - 2, top - 2, w + 4);
        } else {
          if (hash(k, 6) % 2) { px(g, left + 8, top - 4, body, w - 16, 4); px(g, left + 16, top - 8, body, w - 32, 4); px(g, left + 8, top - 4, trim, w - 16, 1); px(g, left + 16, top - 8, trim, w - 32, 1); roofY = top - 8; c.roof(g, left + 16, top - 8, w - 32); }
          c.roof(g, left, top, w);
          px(g, left + 2, GROUND - 30, neon, w - 4, 2); px(g, left + 2, GROUND - 28, dk(neon, 0.25), w - 4, 1);   // neon band
        }
        // shop front
        const right = hash(k, 12) % 2, dx = right ? left + w - 19 : left + 6, wx = right ? left + 5 : left + 22, ww = w - 27;
        px(g, wx, GROUND - 25, fr, ww, 20); px(g, wx + 1, GROUND - 24, gl, ww - 2, 18); px(g, wx, GROUND - 5, trim, ww, 5); px(g, wx, GROUND - 5, dk(trim, 0.2), ww, 1);
        for (let x = wx + 13; x < wx + ww - 8; x += 13) px(g, x, GROUND - 24, fr, 1, 18);
        px(g, wx + 1, GROUND - 17, fr, ww - 2, 1);
        if (P.light === 'day') { line(g, wx + 4, GROUND - 9, wx + 9, GROUND - 15, '#eef6fb'); line(g, wx + 7, GROUND - 9, wx + 12, GROUND - 15, '#eef6fb'); }
        for (let x = wx + 4; x < wx + ww - 5; x += 7) { const hh = 3 + (hash(x, k) % 4); px(g, x, GROUND - 6 - hh, ['#e8508a', '#f2a03a', '#2ab0a8', '#f4efe6', '#c8372d'][hash(x, 3) % 5], 4, hh); }   // goods on the sill
        px(g, dx - 1, GROUND - 24, fr, 14, 24); px(g, dx + 1, GROUND - 22, gl, 10, 14); px(g, dx + 1, GROUND - 7, lt(fr, 0.2), 10, 6); px(g, dx + 1, GROUND - 8, fr, 10, 1);
        px(g, right ? dx + 1 : dx + 10, GROUND - 13, '#f4f4f4', 1, 4); px(g, dx, GROUND - 1, P.walkD, 12, 1);
        if (hash(k, 14) % 2) {   // striped awning over the window
          px(g, wx - 2, GROUND - 27, neon, ww + 4, 4); for (let x = wx + 1; x < wx + ww + 1; x += 6) px(g, x, GROUND - 27, '#f4efe6', 3, 4);
          for (let x = wx - 2; x < wx + ww + 2; x += 4) px(g, x, GROUND - 23, neon, 3, 1);
          c.roof(g, wx - 2, GROUND - 27, ww + 4);
        }
        // roof sign: a framed board on two posts, 10 px letters
        const s = pickSign(c, SIGNS, side, (t) => tinyW(t, 2), w - 20), sw = s ? tinyW(s, 2) + 8 : 0, sx = left + ((w - sw) >> 1), sy = roofY - 20;
        if (s) {   // no board at all once the names have run out
          px(g, sx + 5, sy + 16, P.iron, 2, 4); px(g, sx + sw - 7, sy + 16, P.iron, 2, 4);
          px(g, sx, sy, INK, sw, 16); px(g, sx + 1, sy + 1, P.lit ? '#ff6aa8' : '#f4f0e8', sw - 2, 14); px(g, sx + 1, sy + 1, P.lit ? '#ffb0d0' : '#ffffff', sw - 2, 1);
          tiny(g, s, sx + 4, sy + 3, P.lit ? '#ffffff' : SIGN_INK[SIGNS.indexOf(s) % SIGN_INK.length], 2);
          c.roof(g, sx, sy, sw);
        }
        if (hash(k, 9) % 2) bigPalm(g, P, side < 0 ? left - 9 : left + w + 8, GROUND, 76 + (hash(k, 10) % 26), side);
      });
    }
    // 46 px boulevard lamp with a long arm (the kit's LAMP.arm is a 2 px pole).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = P.d('#8a909a', '#4a4e5c'), d = P.d('#6c727c', '#3a3e4a');
      px(g, x - 1, GROUND - 6, d, 5, 6); px(g, x, GROUND - 44, col, 3, 38); px(g, x + 2, GROUND - 44, d, 1, 38);
      px(g, x + 1, GROUND - 46, col, 12, 2); px(g, x, GROUND - 45, col, 2, 1); px(g, x + 9, GROUND - 44, d, 6, 2); px(g, x + 10, GROUND - 42, P.lamp, 5, 2);
      glow(g, c, x + 2, GROUND - 40, 22, 40);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', slab: 10, furniture(g2, cc) {
        lamps(g2, cc, lamp, 130);
        bigPalm(g2, P, CX - 60, GROUND, 96, -1); bigPalm(g2, P, CX + 58, GROUND, 104, 1);
        const hyd = (x) => {   // 10 px
          const r = '#e8c43a', d = '#b8962a';
          px(g2, x + 1, GROUND - 10, r, 4, 1); px(g2, x, GROUND - 9, r, 6, 2); px(g2, x + 1, GROUND - 7, r, 4, 6); px(g2, x - 1, GROUND - 6, r, 8, 2); px(g2, x + 4, GROUND - 7, d, 1, 6); px(g2, x + 2, GROUND - 5, d, 2, 2); px(g2, x, GROUND - 1, d, 6, 1);
        };
        hyd(CX - 100); hyd(CX + 170);
        // bus shelter (26 px): posts, a flat roof, a glass back with a poster, a bench
        const sx = CX + 196, m = P.d('#7a8088', '#40444e'), gls = P.lit ? '#ffe2a066' : '#d8ecf688';
        g2.fillStyle = gls; g2.fillRect(sx + 2, GROUND - 22, 34, 18);
        px(g2, sx - 2, GROUND - 26, m, 42, 3); px(g2, sx - 2, GROUND - 23, dk(m, 0.25), 42, 1);
        px(g2, sx, GROUND - 23, m, 2, 23); px(g2, sx + 36, GROUND - 23, m, 2, 23); px(g2, sx + 2, GROUND - 4, m, 34, 1);
        px(g2, sx + 24, GROUND - 21, INK, 11, 16); px(g2, sx + 25, GROUND - 20, '#e8508a', 9, 14); px(g2, sx + 27, GROUND - 17, '#ffe9a0', 5, 5);
        px(g2, sx + 4, GROUND - 8, P.d('#b07a48', '#5a4234'), 18, 2); px(g2, sx + 5, GROUND - 6, m, 1, 6); px(g2, sx + 20, GROUND - 6, m, 1, 6);
        cc.roof(g2, sx - 2, GROUND - 26, 42);
        // bus stop pole
        px(g2, sx + 44, GROUND - 30, m, 1, 30); px(g2, sx + 41, GROUND - 32, '#2a6ab8', 7, 7); px(g2, sx + 43, GROUND - 30, '#ffffff', 3, 3);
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
  // Shop fronts under the elevated tracks: diners and lunch counters, blues and jazz rooms, the everyday trades.
  const CHICAGO_SIGNS = [['BAR', '#1a2a5a', '#ffcf3f'], ['DONUTS', '#f2a6b8', '#5a1a2a'], ['POPCORN', '#c8372d', '#ffe8b0'], ['BURGERS', '#e0a030', '#2a1a12'],
    ['HOT DOGS', '#c8372d', '#ffd84a'], ['PIZZA', '#2f6a3a', '#ffffff'], ['DINER', '#7fd1ff', '#1a2a5a'], ['BLUES', '#2a2a6a', '#9fd8ff'],
    ['TAVERN', '#5a3a1e', '#ffcf3f'], ['DELI', '#f4efe6', '#c8372d'], ['COFFEE', '#3a2a1e', '#ffe8b0'], ['BBQ', '#7a2a1e', '#ffd84a'], ['FRIES', '#ffcf3f', '#c8372d'],
    ['JAZZ', '#2a2a33', '#ff6aa8'], ['DEEP DISH', '#b8262a', '#ffe8b0'], ['RIBS', '#a8392a', '#ffffff'], ['STEAKS', '#5a1a2a', '#f4efe6'],
    ['PIEROGI', '#f4efe6', '#b8262a'], ['TAMALES', '#2f6a3a', '#ffd84a'], ['BAKERY', '#b8823e', '#fff3d0'], ['BARBER', '#f4f4f4', '#2a4a8a'],
    ['RECORDS', '#2a2a33', '#ffcf3f'], ['BOOKS', '#2a4a3a', '#f4efe6'], ['HARDWARE', '#4a4e5a', '#ffd84a'], ['LAUNDRY', '#2f6fd8', '#ffffff'],
    ['PHARMACY', '#3fae5a', '#ffffff'], ['NEWS', '#f4efe6', '#2a2a33'], ['BOWLING', '#3a6fd8', '#ffd84a'], ['THEATER', '#b8262a', '#ffd84a'],
    ['TAILOR', '#5a3a1e', '#ffe8b0'], ['CAMERAS', '#2a2a33', '#7fd1ff'], ['CANDY', '#ff8ac0', '#ffffff'], ['ICE CREAM', '#bfe6ee', '#7a2a4a'],
    ['SODA SHOP', '#e8462c', '#ffffff'], ['PAWN', '#1a2a5a', '#e8c84a'], ['HATS', '#2a4a3a', '#ffe8b0'], ['FLOWERS', '#d86aa8', '#ffffff'],
    ['GYROS', '#2f4a9a', '#ffffff'], ['SUBS', '#e0a030', '#2f6a3a'], ['CHILI', '#c8372d', '#ffffff'], ['PANCAKES', '#e8b83a', '#5a3424'],
    ['MALTS', '#fff3d0', '#c8372d'], ['BIKES', '#1e6a5a', '#ffffff'], ['COMICS', '#ffd84a', '#c8372d'], ['TOYS', '#3a6fd8', '#ffffff'],
    ['GROCERY', '#2f6a3a', '#ffe8b0'], ['FISH FRY', '#1e4a6a', '#fff3b0'], ['SAUSAGES', '#7a2a1e', '#ffe8b0'], ['PIES', '#b8823e', '#2a1a12'],
    ['SHOE SHINE', '#2a2a33', '#e8c84a'], ['PRINTER', '#f4efe6', '#1a2a5a'], ['CLOCKS', '#1a2a5a', '#ffffff']];
  THEMES.chicago = (() => {
    const dk = (col, f = 0.25) => mix(col, '#000000', f), lt = (col, f = 0.25) => mix(col, '#ffffff', f);
    const INK = '#2a1a12', BRASS = '#e8c84a';
    const AWN = ['#c8372d', '#2f6a4a', '#1a2a5a', '#e0a030'];
    const glassOf = (P, x, y) => (P.light === 'day' ? (hash(x, y) % 4 ? '#b4cfe4' : '#d6e6f1') : pane(P, x, y));
    const shopGlass = (P) => (P.lit ? '#ffe2a0' : '#c4dcec');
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
    // Sash window: lintel, frame, two panes with a meeting rail, sill.
    const sash = (g, P, x, y, w, h, trim) => {
      const pc = glassOf(P, x, y), fr = dk(trim, 0.3);
      px(g, x - 1, y - 2, trim, w + 2, 2); px(g, x, y, fr, w, h); px(g, x + 1, y + 1, pc, w - 2, h - 2);
      px(g, x + 1, y + (h >> 1), fr, w - 2, 1); px(g, x - 1, y + h, trim, w + 2, 1);
      if (P.light === 'day') { px(g, x + 1, y + 1, '#f2f8fc', 2, 1); px(g, x + 1, y + 2, '#f2f8fc', 1, 1); }
    };
    // The "L": a steel deck at the animals' scale (9 px lattice girder, 4 px columns with knee braces every 72 px).
    // The kit's `elevated` / `train` are sized for the old street, so this theme draws its own.
    const DECK = 54;   // rail level above GROUND
    function deck(g, c, y) {
      const { W, CX, GROUND, P } = c, st = P.d('#4c5a52', '#262c34'), d = P.d('#36423c', '#1a1e26'), hi = P.d('#62726a', '#323a44');
      for (let x = (CX % 4); x < W; x += 4) px(g, x, y - 2, d, 2, 1);   // ties
      px(g, 0, y - 1, P.d('#8a9690', '#4a525c'), W, 1);                // rail
      px(g, 0, y, st, W, 10); px(g, 0, y, hi, W, 1); px(g, 0, y + 1, d, W, 1); px(g, 0, y + 9, d, W, 1);
      for (let x = (CX % 8) - 8; x < W; x += 8) { line(g, x, y + 2, x + 6, y + 8, d); line(g, x + 6, y + 2, x, y + 8, d); px(g, x + 7, y + 2, d, 1, 7); }
      for (let x = (CX % 72) - 72; x < W + 72; x += 72) {
        px(g, x - 2, y + 10, st, 4, GROUND - y - 10); px(g, x + 1, y + 10, d, 1, GROUND - y - 10);
        px(g, x - 8, y + 10, st, 16, 2); line(g, x - 8, y + 12, x - 3, y + 19, st); line(g, x + 7, y + 12, x + 2, y + 19, st);
        for (let r = y + 16; r < GROUND - 6; r += 6) px(g, x - 1, r, hi, 1, 1);   // rivets
        px(g, x - 4, GROUND - 4, d, 8, 4); px(g, x - 3, GROUND - 6, st, 6, 2);
      }
      c.roof(g, 0, y - 1, W);
    }
    // One "L" car as a sprite (62×24), built once per light and blitted 1:1 each frame.
    const carSprites = new Map();
    function carSprite(nt) {
      if (carSprites.has(nt)) return carSprites.get(nt);
      const cw = 62, cv = document.createElement('canvas'); cv.width = cw; cv.height = 24;
      const g = cv.getContext('2d'), body = '#b8bcc4', roofC = '#8a8e98', stripe = '#c8372d', win = nt ? '#ffe08a' : '#3a4a5a', dkb = dk(body, 0.25);
      px(g, 3, 0, roofC, cw - 6, 1); px(g, 1, 1, roofC, cw - 2, 2); px(g, 0, 3, body, cw, 16); px(g, 0, 3, lt(body, 0.3), cw, 1);
      for (let x = 0; x < cw; x += 2) px(g, x, 12, dkb, 1, 7);   // fluted lower panel
      px(g, 0, 13, stripe, cw, 2);
      for (const x of [3, 25, 35, 51]) { px(g, x - 1, 5, dkb, 10, 9); px(g, x, 6, win, 8, 7); px(g, x + 4, 6, dkb, 1, 7); if (!nt) px(g, x, 6, '#5a6e82', 3, 1); }
      for (const x of [14, 46 - 1]) { px(g, x, 4, dkb, 9, 15); px(g, x + 1, 5, body, 3, 13); px(g, x + 5, 5, body, 3, 13); px(g, x + 1, 6, win, 3, 6); px(g, x + 5, 6, win, 3, 6); }
      px(g, 1, 19, '#2a2a33', cw - 2, 2);
      for (const x of [5, cw - 21]) { px(g, x, 21, '#1e1e24', 16, 2); px(g, x + 1, 21, '#1e1e24', 5, 3); px(g, x + 10, 21, '#1e1e24', 5, 3); px(g, x + 3, 22, '#8a8a94', 1, 1); px(g, x + 12, 22, '#8a8a94', 1, 1); }
      carSprites.set(nt, cv);
      return cv;
    }
    function elTrain(g, c, t, y) {
      const { W } = c, cars = 4, cw = 62, len = cars * (cw + 2), span = W + len + 260, nt = c.P.light !== 'day';
      const x0 = Math.round(((t * 52) % span) - len);
      if (x0 > W || x0 + len < 0) return;
      behindTower(g, c, () => {
        const sp = carSprite(nt);
        for (let q = 0; q < cars; q++) { g.drawImage(sp, x0 + q * (cw + 2), y - 24); if (q) px(g, x0 + q * (cw + 2) - 2, y - 12, '#2a2a33', 2, 6); }
        px(g, x0 + len - 3, y - 9, nt ? '#fff6c8' : '#f4f4f4', 1, 3); px(g, x0, y - 9, '#d8352a', 1, 3);
      });
    }
    // Near row: brick and terracotta blocks, 2–3 storeys of 9×12 sash windows over a 32 px shop front.
    function drawNear(g, c) {
      const { P, GROUND } = c, FL = 18, GF = 32;
      nearRow(c, { seed: 8, w: (k) => 62 + (hash(k, 1) % 24), gap: (k) => (hash(k, 9) % 3 === 0 ? 8 : 0) }, (left, w, k, side, i) => {
        const n = 2 + (hash(k, 4) % 2), par = 8 + (hash(k, 3) % 6), h = GF + n * FL + par, top = GROUND - h, [body, trim] = P.bricks[hash(k, 5) % P.bricks.length];
        px(g, left, top, body, w, h); px(g, left + w - 2, top, dk(body, 0.12), 2, h);
        for (let y = top + par + 3; y < GROUND - GF; y += 6) for (let x = left + 2 + (hash(y, k) % 7); x < left + w - 6; x += 9 + (hash(x, y) % 5)) px(g, x, y, dk(body, 0.1), 4, 1);   // brick courses
        px(g, left - 2, top, trim, w + 4, 3); px(g, left - 1, top + 3, dk(trim, 0.2), w + 2, 2); for (let x = left; x < left + w; x += 4) px(g, x, top + 5, trim, 2, 2);
        c.roof(g, left - 2, top, w + 4);
        const nc = Math.floor((w - 6) / 14), gx = (w - nc * 9) / (nc + 1), colX = (j) => left + Math.round(gx * (j + 1) + 9 * j);
        const bay = hash(k, 6) % 2 === 1 && nc >= 4, bx = left + (w >> 1) - 12;
        for (let s = 0; s < n; s++) {
          const y = top + par + 4 + s * FL;
          for (let j = 0; j < nc; j++) { const x = colX(j); if (bay && x + 9 > bx - 2 && x < bx + 26) continue; sash(g, P, x, y, 9, 12, trim); }
          if (bay) {   // three-part bay window
            px(g, bx, y - 3, trim, 24, 17); px(g, bx - 1, y - 4, lt(trim, 0.15), 26, 2); px(g, bx - 1, y + 13, dk(trim, 0.2), 26, 1);
            for (const [ox, ww] of [[2, 5], [8, 8], [17, 5]]) { px(g, bx + ox, y, glassOf(P, bx + ox, y), ww, 11); px(g, bx + ox, y + 5, dk(trim, 0.3), ww, 1); }
          }
        }
        // shop front: pilasters, sign band, display window with goods, glazed door
        const gl = shopGlass(P), fr = dk(trim, 0.4);
        const cs = i === 1 || hash(k, 7) % 5 ? pickSign(c, CHICAGO_SIGNS, side, tinyW, w - 14) : null;
        px(g, left, GROUND - GF, trim, w, GF); px(g, left, GROUND - GF, lt(trim, 0.15), w, 1);
        px(g, left + 3, GROUND - 31, INK, w - 6, 10); px(g, left + 4, GROUND - 30, cs ? cs[1] : dk(trim, 0.15), w - 8, 8);
        if (cs) tiny(g, cs[0], left + ((w - tinyW(cs[0])) >> 1), GROUND - 29, cs[2]);
        const right = hash(k, 12) % 2, dx = right ? left + w - 18 : left + 5, wx = right ? left + 5 : left + 21, ww = w - 26;
        px(g, wx, GROUND - 21, fr, ww, 17); px(g, wx + 1, GROUND - 20, gl, ww - 2, 15); px(g, wx, GROUND - 4, dk(trim, 0.25), ww, 4);
        for (let x = wx + 14; x < wx + ww - 8; x += 14) px(g, x, GROUND - 20, fr, 1, 15);
        for (let x = wx + 3; x < wx + ww - 4; x += 5) { const hh = 3 + (hash(x, k) % 4); px(g, x, GROUND - 5 - hh, ['#c8372d', '#e0a030', '#3a6fd8', '#3f8f5a', '#f4efe6'][hash(x, 3) % 5], 3, hh); }
        if (P.light === 'day') line(g, wx + 4, GROUND - 11, wx + 10, GROUND - 19, '#eef6fb');
        px(g, dx, GROUND - 22, fr, 13, 22); px(g, dx + 2, GROUND - 20, gl, 9, 12); px(g, dx + 2, GROUND - 7, dk(trim, 0.1), 9, 6);
        px(g, right ? dx + 2 : dx + 10, GROUND - 11, BRASS, 1, 3); px(g, dx + 1, GROUND - 1, P.walkD, 11, 1);
        if (cs && hash(k, 14) % 2) {
          const aw = AWN[hash(k, 15) % AWN.length];
          px(g, wx - 1, GROUND - 22, aw, ww + 2, 4); for (let x = wx + 2; x < wx + ww; x += 6) px(g, x, GROUND - 22, '#f4efe6', 3, 4);
          for (let x = wx - 1; x < wx + ww; x += 4) px(g, x, GROUND - 18, aw, 3, 1);
        }
      });
      deck(g, c, GROUND - DECK);
    }
    // Lanterns hang from the deck columns at 34 px (free-standing posts would hide the shop signs; the kit's LAMP.nyc is 28 px).
    function lamp(g, c, x) {
      const { P, GROUND } = c, col = P.iron;
      px(g, x + 2, GROUND - 36, col, 6, 1); px(g, x + 6, GROUND - 35, col, 1, 2); px(g, x + 4, GROUND - 33, col, 5, 1); px(g, x + 4, GROUND - 32, P.lamp, 5, 4); px(g, x + 5, GROUND - 28, col, 3, 1);
      glow(g, c, x - 4, GROUND - 28, 22, 28);
    }
    function drawStreet(g, c) {
      const { GROUND, CX } = c;
      return streetBase(g, c, { centre: 'double', manholes: [CX - 130, CX + 110], furniture(g2, cc) {
        lamps(g2, cc, lamp, 144, 144);   // on every other deck column
        const mail = (x) => {   // 15 px mailbox on legs
          const b = '#2f5fb8', d = '#22468a';
          px(g2, x + 1, GROUND - 15, b, 8, 1); px(g2, x, GROUND - 14, b, 10, 11); px(g2, x + 8, GROUND - 14, d, 2, 11); px(g2, x + 2, GROUND - 11, '#16161c', 6, 1); px(g2, x + 2, GROUND - 8, '#f4f4f4', 5, 3);
          px(g2, x + 1, GROUND - 3, d, 1, 3); px(g2, x + 8, GROUND - 3, d, 1, 3);
        };
        const news = (x) => {   // 13 px newspaper box
          const r = '#c8372d', d = '#96281f';
          px(g2, x, GROUND - 13, r, 8, 10); px(g2, x + 6, GROUND - 13, d, 2, 10); px(g2, x + 1, GROUND - 11, '#e8eef2', 5, 4); px(g2, x + 1, GROUND - 6, '#f4f4f4', 5, 1); px(g2, x + 1, GROUND - 3, d, 1, 3); px(g2, x + 6, GROUND - 3, d, 1, 3);
        };
        mail(CX - 62); news(CX + 54);
        const hydrant = (x) => {   // 10 px
          const r = '#c8372d', d = '#96281f';
          px(g2, x + 1, GROUND - 10, r, 4, 1); px(g2, x, GROUND - 9, r, 6, 2); px(g2, x + 1, GROUND - 7, r, 4, 6); px(g2, x - 1, GROUND - 6, r, 8, 2); px(g2, x + 4, GROUND - 7, d, 1, 6); px(g2, x + 2, GROUND - 5, d, 2, 2); px(g2, x, GROUND - 1, d, 6, 1);
        };
        hydrant(CX - 176); hydrant(CX + 200);
      } });
    }
    function anim(g, c, t) { steam(g, c, t); elTrain(g, c, t, c.GROUND - DECK - 1); }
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
    // Branching coral clump (x = foot centre, y = seabed line). From 14 px up the branches are 3 px thick and spread wider.
    function coral(g, x, y, h, col, P) {
      const dk = P.d(mix(col, '#000000', 0.25), mix(col, '#0a1830', 0.55)), cc = P.d(col, mix(col, '#0a1830', 0.4)), hi = mix(cc, '#ffffff', 0.25);
      const t = h >= 14 ? 3 : 2, s = h >= 14 ? 1.8 : 1;
      px(g, x, y - h, cc, t, h); px(g, x + t - 1, y - h, dk, 1, h);
      for (const [dx0, f, hh] of [[-4, 0.55, 0.5], [4, 0.4, 0.6], [-2, 0.25, 0.35], [3, 0.75, 0.3]]) {
        const dx = Math.round(dx0 * s), rise = Math.round(2 * s), by = Math.round(y - h * f), bh = Math.max(2, Math.round(h * hh));
        line(g, x, by, x + dx, by - rise, cc, t); px(g, x + dx, by - rise - bh, cc, t, bh); px(g, x + dx + t - 1, by - rise - bh, dk, 1, bh); px(g, x + dx, by - rise - 1 - bh, hi, t, 1);
      }
      px(g, x, y - h - 1, hi, t, 1);
      if (t > 2) for (let q = 3; q < h - 2; q += 5) px(g, x, y - q, hi);   // polyps
    }
    function rock(g, x, y, w, h, P) {
      for (let r = 0; r < h; r++) { const ww = Math.round(w * Math.sqrt(1 - Math.pow(1 - (r + 1) / h, 2))); px(g, x - (ww >> 1), y - h + r, r < 2 ? P.rockL : P.rock, ww, 1); if (h > 8 && r > 2) px(g, x + (ww >> 1) - Math.max(2, ww >> 3), y - h + r, P.rockD, Math.max(2, ww >> 3), 1); }
      px(g, x - (w >> 1), y - 1, P.rockD, w, 1);
    }
    const shell = (g, x, y, col) => { px(g, x, y - 4, col, 7, 3); px(g, x + 1, y - 5, col, 5, 1); px(g, x + 2, y - 6, col, 3, 1); px(g, x + 1, y - 1, mix(col, '#000000', 0.2), 5, 1); for (const q of [1, 3, 5]) px(g, x + q, y - 5, mix(col, '#ffffff', 0.4), 1, 4); };
    const star = (g, x, y, col) => { px(g, x + 3, y - 7, col, 1, 2); px(g, x + 2, y - 5, col, 3, 1); px(g, x, y - 4, col, 7, 1); px(g, x + 1, y - 3, col, 5, 1); px(g, x + 1, y - 2, col, 2, 1); px(g, x + 4, y - 2, col, 2, 1); px(g, x, y - 1, col); px(g, x + 6, y - 1, col); px(g, x + 3, y - 4, mix(col, '#ffffff', 0.4)); };
    // Round hatch door, 12×22 in a brass frame, with a porthole and a wheel handle (the sea-floor buildings' front door).
    function hatch(g, P, x, y) {
      const hi = mix(P.brass, '#ffffff', 0.35), dk = mix(P.brass, '#000000', 0.3);
      px(g, x - 8, y - 22, P.brass, 16, 22); px(g, x - 7, y - 24, P.brass, 14, 2); px(g, x - 5, y - 25, P.brass, 10, 1); px(g, x - 7, y - 24, hi, 14, 1); px(g, x + 7, y - 22, dk, 1, 22);
      px(g, x - 6, y - 21, P.tubeD, 12, 21); px(g, x - 5, y - 23, P.tubeD, 10, 2); px(g, x - 6, y - 21, mix(P.tubeD, '#ffffff', 0.2), 1, 21);
      disc(g, x, y - 16, 3, P.brass); disc(g, x, y - 16, 2, P.lit ? '#7ff0e0' : P.glassW); px(g, x - 1, y - 17, '#ffffffa0');
      px(g, x - 2, y - 9, P.brass, 5, 1); px(g, x, y - 11, P.brass, 1, 5); px(g, x - 1, y - 10, dk, 3, 3); px(g, x, y - 9, hi);       // wheel handle
      for (const q of [-5, 4]) for (const r of [19, 3]) px(g, x + q, y - r, P.brass);                                            // rivets
      px(g, x - 9, y - 2, P.rockD, 18, 2);
    }
    // Glass dome habitat with little lit pods inside (cx = centre, y = seabed line, r = radius). near: bigger pods with
    // window rows and a hatch door at the front, for the ones the animals walk past.
    function habitat(g, c, cx, y, r, k, near) {
      const { P } = c, lit = P.lit ? '#7ff0e0' : P.glassW;
      if (near) for (let q = -1; q <= 1; q++) {
        const w = 11 + (hash(k, q + 5) % 5), h = Math.min(r - 6, 18 + (hash(k, q + 9) % Math.max(4, r - 20))) - (q ? 4 : 0), x = cx + Math.round(q * r * 0.5) - (w >> 1);
        px(g, x, y - h, P.pod, w, h); px(g, x, y - h, mix(P.pod, '#ffffff', 0.2), w, 1); px(g, x + w - 2, y - h, mix(P.pod, '#000000', 0.2), 2, h); px(g, x + 2, y - h - 2, P.pod, w - 4, 2);
        for (let wy = y - h + 4; wy < y - 8; wy += 8) for (let wx = x + 2; wx + 3 < x + w - 1; wx += 5) px(g, wx, wy, hash(wx, wy + k) % 3 ? lit : mix(P.pod, '#000000', 0.3), 3, 4);
      } else for (let q = -2; q <= 2; q++) { const w = 4 + (hash(k, q + 5) % 5), h = 6 + (hash(k, q + 9) % Math.max(4, r - 6)), x = cx + q * (r >> 2) - (w >> 1); px(g, x, y - h, P.pod, w, h); if (hash(k, q) % 2) px(g, x + 1, y - h + 2, lit, w - 2, 1); }
      for (let dy = 0; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy));
        g.fillStyle = P.dome; g.fillRect(cx - w, y - dy, 2 * w + 1, 1);
        px(g, cx - w, y - dy, P.domeRim); px(g, cx + w, y - dy, P.domeRim);
      }
      for (const f of [-0.5, 0, 0.5]) for (let dy = 0; dy < r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); px(g, cx + Math.round(f * w), y - dy, P.domeRib); }
      px(g, cx - (r >> 1), y - r + 3, '#ffffffa0', 3, 1); px(g, cx - (r >> 1) - 1, y - r + 4, '#ffffff80', 1, 2);
      px(g, cx - r - 1, y - 2, P.rockD, 2 * r + 3, 2);
      if (near) { hatch(g, P, cx, y); px(g, cx - r - 2, y - 3, P.brass, 2 * r + 5, 1); }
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
      for (const [dx, r] of [[-150, 34], [168, 40], [-290, 26], [300, 30]]) habitat(g, c, CX + dx, GROUND - 6, r, dx);   // set back on the ridge, behind the street row
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      nearRow(c, { seed: 11, start: 70, w: (k) => 52 + (hash(k, 1) % 28), gap: (k) => (hash(k, 9) % 2 ? 18 : 6) }, (left, w, k) => {
        const kind = hash(k, 2) % 4, mid = left + (w >> 1);
        if (kind === 0) habitat(g, c, mid, GROUND, Math.min(36, (w >> 1) + 2), k, true);
        else if (kind === 1) {   // ruined colonnade with a fallen lintel: fluted columns twice an animal's height
          const h = 44 + (hash(k, 3) % 20), n = Math.max(2, Math.floor((w - 8) / 14));
          for (let q = 0; q < n; q++) {
            const x = left + 3 + q * 14, hh = h - (hash(x, k) % 3 === 0 ? 18 : 0);
            px(g, x, GROUND - hh, P.stone, 7, hh); px(g, x + 5, GROUND - hh, P.stoneD, 2, hh); px(g, x + 2, GROUND - hh + 3, P.stoneD, 1, hh - 6); px(g, x, GROUND - hh, mix(P.stone, '#ffffff', 0.2), 1, hh);
            px(g, x - 1, GROUND - hh - 3, P.stone, 9, 3); px(g, x - 1, GROUND - hh - 1, P.stoneD, 9, 1); px(g, x - 1, GROUND - 3, P.stone, 9, 3); px(g, x - 1, GROUND - 1, P.stoneD, 9, 1);
            if (hh < h) px(g, x + 1, GROUND - hh - 5, P.stone, 4, 2);                                    // broken stump
          }
          px(g, left, GROUND - h - 8, P.stone, n * 14 - 2, 5); px(g, left, GROUND - h - 4, P.stoneD, n * 14 - 2, 1); px(g, left, GROUND - h - 8, mix(P.stone, '#ffffff', 0.2), n * 14 - 2, 1);
          coral(g, left + 12, GROUND, 14, CORAL[hash(k, 5) % CORAL.length], P); coral(g, left + 8, GROUND - h - 8, 7, CORAL[hash(k, 6) % CORAL.length], P);
        } else if (kind === 2) {   // a round tube tower: two columns of brass portholes and a hatch at the foot
          const h = 62 + (hash(k, 3) % 36), tw = Math.min(28, w - 12), x = mid - (tw >> 1);
          disc(g, mid, GROUND - h, tw >> 1, P.tubeD); px(g, mid, GROUND - h - (tw >> 1) - 10, P.brass, 1, 10); px(g, mid - 1, GROUND - h - (tw >> 1) - 11, P.lit ? '#7ff0e0' : P.brass, 3, 2);
          px(g, x, GROUND - h, P.tube, tw, h); px(g, x + tw - 5, GROUND - h, P.tubeD, 5, h); px(g, x + 1, GROUND - h, mix(P.tube, '#ffffff', 0.2), 3, h);
          for (let y = GROUND - h + 12; y < GROUND; y += 18) px(g, x, y, P.tubeD, tw, 1);                // hull bands
          for (let y = GROUND - h + 3; y < GROUND - 36; y += 14) for (const dx of [-6, 6]) { disc(g, mid + dx, y + 4, 4, P.brass); disc(g, mid + dx, y + 4, 3, hash(dx, y + k) % 3 && P.lit ? '#7ff0e0' : P.glassW); px(g, mid + dx - 2, y + 2, '#ffffff90', 2, 1); }
          hatch(g, P, mid, GROUND);
        } else {   // rocky mound covered in coral
          const rh = 22 + (hash(k, 3) % 16);
          rock(g, mid, GROUND, w - 4, rh, P);
          for (let q = 0; q < 3; q++) coral(g, left + 9 + q * ((w - 18) >> 1), GROUND - Math.round(rh * (q === 1 ? 0.9 : 0.5)) - (hash(k, q) % 4), 12 + (hash(k, q + 3) % 12), CORAL[hash(k, q + 7) % CORAL.length], P);
        }
      });
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c;
      px(g, 0, GROUND, P.sand, W, H - GROUND);
      for (let x = 0; x < W; x++) if (hash(x, 2) % 3 === 0) px(g, x, GROUND - 1, P.sand);
      for (let y = GROUND + 4, b = 0; y < H; y += 5, b++) for (let x = ((CX + b * 5) % 11) - 11; x < W; x += 11) px(g, x, y + ((x >> 3) % 2), P.sandD, 5, 1);   // ripples
      for (let i = 0; i < W / 6; i++) px(g, hash(i, 3) % W, GROUND + 2 + (hash(i, 4) % (H - GROUND - 4)), hash(i, 5) % 2 ? P.sandL : P.sandD);   // grains
      // stepping stones from the lobby door down to the front (six: the street band is 66 px)
      for (let q = 0; q < 8; q++) { const y = GROUND + 4 + q * 10, w = 18 + (q % 2) * 4; px(g, CX - (w >> 1) + (q % 2 ? 3 : -3), y, P.slab, w, 6); px(g, CX - (w >> 1) + (q % 2 ? 3 : -3), y, mix(P.slab, '#ffffff', 0.2), w, 1); px(g, CX - (w >> 1) + (q % 2 ? 3 : -3), y + 5, P.slabD, w, 1); }
      // rocks, shells, starfish and coral scattered over the seabed (kept off the plaza in front of the tower)
      for (let i = 0; i < W / 26; i++) {
        const x = hash(i, 11) % W, y = GROUND + 12 + (hash(i, 12) % (H - GROUND - 16)), kind = hash(i, 13) % 6;
        if (Math.abs(x - CX) < 34) continue;
        if (kind === 0) rock(g, x, y, 14 + (hash(i, 14) % 14), 6 + (hash(i, 15) % 5), P);
        else if (kind === 1) shell(g, x, y, P.d('#f6d8c8', '#6a6a88'));
        else if (kind === 2) star(g, x, y, P.d(['#ff8a5a', '#f25a7a', '#ffc04a'][hash(i, 16) % 3], '#5a4a78'));
        else if (kind === 3) coral(g, x, y, 9 + (hash(i, 17) % 8), CORAL[hash(i, 18) % CORAL.length], P);
      }
      for (const dx of [-66, 62, -136, 146]) coral(g, CX + dx, GROUND + 2, 18 + (hash(dx, 1) % 10), CORAL[hash(dx, 2) % CORAL.length], P);
      // street lights: a brass post with a glowing glass globe (42 px), a pink anemone on a rock at its foot
      lamps(g, c, (g2, cc, x) => {
        const glowc = night(cc) ? '#9ff8ff' : '#d8f6ff', hi = mix(P.brass, '#ffffff', 0.35), dk = mix(P.brass, '#000000', 0.3);
        rock(g2, x + 10, GROUND + 2, 16, 6, P);
        for (let q = 0; q < 5; q++) { const th = 11 - (q % 2) * 3 - (q === 4 ? 2 : 0), tx = x + 5 + q * 3 + (q < 2 ? -1 : q > 2 ? 1 : 0); px(g2, x + 5 + q * 3, GROUND - 6, P.d('#d85a8a', '#4a62a8'), 2, 3); px(g2, tx, GROUND - 4 - th, P.d('#f27aa8', '#5a7ac8'), 2, th - 2); px(g2, tx, GROUND - 5 - th, night(cc) ? '#9ff8ff' : '#ffd0e8', 2, 1); }
        px(g2, x - 2, GROUND - 2, P.brass, 6, 3); px(g2, x - 1, GROUND - 6, P.brass, 4, 4); px(g2, x, GROUND - 32, P.brass, 2, 26); px(g2, x + 1, GROUND - 32, dk, 1, 26); px(g2, x - 1, GROUND - 20, P.brass, 4, 2);
        px(g2, x - 2, GROUND - 34, P.brass, 6, 2); px(g2, x - 2, GROUND - 34, hi, 6, 1);
        disc(g2, x + 1, GROUND - 39, 5, P.domeRim); disc(g2, x + 1, GROUND - 39, 4, glowc); px(g2, x - 1, GROUND - 42, '#ffffff', 2, 2); px(g2, x, GROUND - 46, P.brass, 3, 2); px(g2, x + 1, GROUND - 47, P.brass, 1, 1);
        if (night(cc)) { g2.globalAlpha = 0.16; disc(g2, x + 1, GROUND - 39, 13, '#7ff0ff'); g2.globalAlpha = 1; g2.fillStyle = '#7ff0ff1c'; g2.fillRect(x - 11, GROUND - 30, 25, 30); }
      }, 130);
      return { lanes: [{ y: GROUND - 136, dir: 1 }, { y: GROUND + LANE2 - 8, dir: -1 }], walkY: GROUND + 4, manholes: [] };   // swimmers: high in the water, and low over the sand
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
        for (const [x, h, i] of [[L(sh.w) - 6, 24, 0], [L(sh.w) + sh.w + 3, 20, 1], [CX - 56, 14, 2], [CX + 54, 17, 3], [L(sh.w) + 4, 9, 4], [L(sh.w) + sh.w - 4, 10, 0]]) coral(g, x, GROUND, h, CORAL[i], P);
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
    // ── Swimmers in place of vehicles (drawn facing right). Sized against a 16×21 animal: a fish is a handful, the
    //    turtle is animal-sized, the jellyfish a little taller, the manta, submarine and whale clearly bigger.
    const school = (col) => ({ w: 45, h: 20, draw(g, nt) {
      const cc = nt ? mix(col, '#7ff0e0', 0.35) : col, hi = mix(cc, '#ffffff', 0.45), dk = mix(cc, '#000000', 0.25);
      for (const [x, y] of [[0, 3], [14, 0], [28, 4], [7, 12], [21, 10], [35, 14]]) {
        px(g, x + 3, y, cc, 4, 1); px(g, x + 2, y + 1, cc, 6, 3); px(g, x + 3, y + 4, cc, 4, 1); px(g, x + 8, y + 2, cc, 1, 1);
        px(g, x, y, cc, 2, 2); px(g, x, y + 3, cc, 2, 2); px(g, x + 1, y + 2, cc, 1, 1); px(g, x + 4, y - 1 + 1, dk, 2, 1);            // tail, back fin
        px(g, x + 3, y + 3, hi, 4, 1); px(g, x + 4, y + 1, dk, 1, 2); px(g, x + 6, y + 1, '#14181e', 1, 1);
      }
    } });
    const sub = { w: 96, h: 44, draw(g, nt) {   // big enough for a crew: an animal at each porthole and the captain in the tower
      const y = '#f2c43a', yd = '#c8962a', yl = '#fbe08a', gr = '#5a5a66', br = '#8a6a2a', win = nt ? '#ffe08a' : '#9fd8ff';
      px(g, 58, 0, gr, 8, 3); px(g, 58, 0, gr, 3, 8); px(g, 65, 3, '#9fd8ff', 1, 1);                                              // periscope
      px(g, 42, 7, y, 26, 14); px(g, 45, 6, y, 20, 1); px(g, 42, 7, yl, 26, 1); px(g, 64, 9, yd, 4, 12);                          // conning tower
      px(g, 48, 8, br, 13, 12); px(g, 49, 9, win, 11, 11); animal(g, 50, 9, 2, 1); px(g, 49, 9, '#ffffffa0', 2, 2);
      for (let r = 0; r < 23; r++) { const w = Math.round(42 * Math.sqrt(1 - Math.pow((r - 11) / 11.8, 2))); px(g, 51 - w, 19 + r, r > 15 ? yd : y, 2 * w, 1); if (r === 2) px(g, 51 - w + 4, 19 + r, yl, 2 * w - 10, 1); }
      for (const [x, k] of [[21, 0], [39, 3], [57, 7]]) {                                                                         // portholes with the crew looking out
        px(g, x + 2, 21, br, 11, 1); px(g, x, 23, br, 15, 11); px(g, x + 1, 22, br, 13, 13); px(g, x + 2, 35, br, 11, 1);
        px(g, x + 2, 22, win, 11, 13); px(g, x + 1, 23, win, 13, 11); animal(g, x + 3, 23, k, 2); px(g, x + 2, 23, '#ffffffa0', 2, 2);
        px(g, x + 1, 34, br, 1, 1); px(g, x + 13, 34, br, 1, 1);
      }
      for (let x = 24; x < 80; x += 6) px(g, x, 38, yd, 1, 1);                                                                    // rivets
      px(g, 80, 26, br, 7, 7); px(g, 81, 27, nt ? '#fff6c8' : '#e8f4ff', 6, 5);                                                   // headlamp
      px(g, 7, 22, yd, 7, 17); px(g, 4, 28, gr, 4, 6); px(g, 0, 18, gr, 3, 26); px(g, 1, 29, '#8a8a94', 3, 3); px(g, 8, 13, yd, 6, 9); px(g, 8, 39, yd, 6, 3);   // rudder, propeller
      px(g, 32, 43, yd, 40, 1); px(g, 35, 42, yd, 3, 1); px(g, 66, 42, yd, 3, 1);                                                 // skid
      if (nt) { g.fillStyle = '#fff6c030'; g.fillRect(87, 24, 9, 12); }
    } };
    const whale = { w: 96, h: 36, draw(g, nt) {
      const b = nt ? '#2a4a7a' : '#3e6ab0', bd = mix(b, '#000000', 0.22), bh = mix(b, '#ffffff', 0.22), bl = nt ? '#4a6a9a' : '#e8f0f8', gv = mix(bl, b, 0.4);
      px(g, 0, 3, b, 8, 5); px(g, 2, 2, b, 5, 1); px(g, 0, 21, b, 8, 5); px(g, 2, 26, b, 5, 1); px(g, 5, 8, b, 12, 13); px(g, 12, 12, b, 16, 9); px(g, 5, 8, bh, 10, 1);   // flukes, stock
      for (let r = 0; r < 24; r++) {
        const w = Math.round(72 * Math.sqrt(1 - Math.pow((r - 11.5) / 12.2, 2))), x = 95 - w, yy = 6 + r;
        px(g, x, yy, b, w, 1); if (r === 2) px(g, x + 6, yy, bh, w - 16, 1);
        if (r >= 15) { px(g, x + 6, yy, bl, Math.max(0, w - 12), 1); for (let q = x + 10; q < 95 - 8; q += 6) if (r < 22) px(g, q, yy, gv, 1, 1); }                    // pale grooved belly
      }
      px(g, 76, 20, bd, 17, 1); px(g, 76, 19, bd, 1, 1);                                                                          // mouth
      px(g, 78, 14, '#0e1424', 3, 3); px(g, 78, 14, '#ffffff', 1, 1); px(g, 77, 12, bd, 5, 1);
      px(g, 50, 26, bd, 14, 3); px(g, 46, 29, bd, 14, 3); px(g, 44, 32, bd, 9, 2); px(g, 50, 26, b, 13, 1);                         // flipper
      px(g, 62, 4, b, 6, 2); px(g, 72, 5, bd, 3, 1);                                                                              // back hump, blowhole
      for (const [x, yy] of [[40, 10], [52, 8], [66, 9], [30, 13], [84, 11]]) px(g, x, yy, bh, 2, 1);                               // barnacle flecks
    } };
    const jelly = (col) => ({ w: 16, h: 24, draw(g, nt) {
      const cc = nt ? '#9ff8ff' : col, in2 = mix(cc, '#ffffff', 0.45), dk = mix(cc, '#6a3a8a', 0.25);
      px(g, 4, 0, cc, 8, 1); px(g, 2, 1, cc, 12, 2); px(g, 1, 3, cc, 14, 3); px(g, 0, 6, cc, 16, 3); px(g, 3, 2, '#ffffff90', 3, 2); px(g, 5, 5, in2, 6, 3);
      for (let x = 0; x < 16; x += 4) px(g, x, 9, cc, 2, 1); px(g, 0, 8, dk, 16, 1);
      for (const x of [1, 4, 7, 10, 13]) for (let yy = 10; yy < 24 - (x % 3) * 2; yy++) px(g, x + ((yy >> 2) % 2), yy, in2 + 'b0', x === 7 ? 2 : 1, 1);
    } });
    const turtle = { w: 30, h: 15, draw(g, nt) {
      const sh = nt ? '#3e5a4a' : '#7a6a3a', sd = mix(sh, '#000000', 0.28), sl = mix(sh, '#ffffff', 0.25), sk = nt ? '#4a6a5a' : '#8cc46a', skd = mix(sk, '#000000', 0.2);
      px(g, 7, 0, sh, 13, 1); px(g, 5, 1, sh, 18, 2); px(g, 3, 3, sh, 22, 6); px(g, 5, 9, sh, 18, 1); px(g, 7, 0, sl, 13, 1); px(g, 3, 8, sl, 22, 1);
      for (const x of [6, 12, 18]) { px(g, x, 2, sd, 4, 3); px(g, x + 1, 2, sh, 2, 1); } for (const x of [9, 15]) px(g, x, 6, sd, 4, 2);                     // scutes
      px(g, 25, 3, sk, 5, 5); px(g, 24, 5, sk, 1, 3); px(g, 28, 4, '#14100e'); px(g, 27, 7, skd, 3, 1);                                                  // head
      px(g, 17, 10, sk, 7, 2); px(g, 19, 12, sk, 6, 2); px(g, 21, 14, skd, 4, 1); px(g, 5, 10, sk, 6, 2); px(g, 4, 12, sk, 4, 2); px(g, 0, 6, sk, 3, 2);       // flippers, tail
    } };
    const manta = { w: 48, h: 16, draw(g, nt) {
      const b = nt ? '#2a3a5a' : '#3a4a68', bl = mix(b, '#ffffff', 0.18), bd = mix(b, '#000000', 0.25);
      for (let r = 0; r < 11; r++) { const w = 6 + r * 4; px(g, 27 - (w >> 1), 1 + r, b, w, 1); if (r > 1 && r < 9) px(g, 27 - (w >> 1) + 2, 1 + r, bl, 2, 1); }
      px(g, 5, 12, b, 44 - 2, 2); px(g, 8, 14, bd, 34, 1); px(g, 20, 13, '#e8eef4', 16, 1); px(g, 22, 14, '#e8eef4', 12, 1);
      px(g, 0, 7, b, 10, 1); px(g, 0, 8, bd, 6, 1);                                                                                // whip tail
      px(g, 38, 1, b, 3, 4); px(g, 40, 0, b, 2, 2); px(g, 37, 6, '#0e1424', 2, 2); px(g, 37, 6, '#ffffff');                        // head fin, eye
      for (const [x, yy] of [[24, 5], [28, 7], [21, 8], [31, 9]]) px(g, x, yy, bl, 2, 1);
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


  // ── Christmas town (the Christmas edition, "Merry Meowffice"): a snowy little town on Christmas Eve. Snow lies on the roofs and the ground whatever
  //    the real weather is. White hills with pines, a church spire, gabled houses with lit windows and strings of lights,
  //    the office itself is a giant decorated fir, with rows of windows under its boughs and a door in the trunk (its star twinkles), and the town tree stands in the corner. Now and then a red-nosed reindeer
  //    leads Santa's sleigh across the sky. The tower wears snow, light strings and a wreath.
  //    KO: 크리스마스 전날의 눈 내린 작은 마을. 실제 날씨와 상관없이 지붕과 땅에 눈이 쌓여 있다. 타워 오른쪽 광장의 큰 트리(전구가
  //    반짝인다), 가끔 하늘을 지나가는 빨간 코 사슴과 산타 썰매. JA: クリスマスイブの雪の町。実際の天気に関係なく屋根と地面に雪。
  //    タワー右の広場に大きなツリー（電球がまたたく）、ときどき空を横切る赤鼻のトナカイとサンタのそり。
  THEMES.christmas = (() => {
    const geo = { lights: [], tree: null, signs: [] };
    const BULBS = ['#ff4a3a', '#ffd34a', '#4ad0ff', '#ff8ad9', '#7dff7a'];
    const bulb = (g, x, y, i) => { const ci = ((Math.floor(i) % 5) + 5) % 5; px(g, x, y, BULBS[ci]); geo.lights.push([Math.round(x), Math.round(y), ci]); };
    const snowCap = (g, P, x, y, w, t = 2) => { px(g, x, y - t, P.snow, w, t); if (w > 3) px(g, x + 1, y - t - 1, P.snow, w - 2, 1); px(g, x, y - 1, P.snowD, w, 1); };
    function pine(g, P, x, base, h, col) {
      const n = Math.max(2, Math.round(h / 6)), th = (h - 2) / n;
      for (let i = 0; i < h - 2; i++) {
        const k = Math.floor(i / th), f = i - k * th, w = Math.round(k * 1.1 + f * 0.9);
        px(g, x - w, base - h + i, col, 2 * w + 1, 1);
        if (f < 1 || (k === 0 && i < 2)) px(g, x - w, base - h + i, P.snow, w + 1, 1);
      }
      if (h > 36) px(g, x - 1, base - 4, P.d('#5a3a26', '#2e2030'), 3, 4); else px(g, x, base - 2, P.d('#5a3a26', '#2e2030'), 1, 2);
    }
    // The big tree: six tiers of branches lit from the left, snow on the tips, tinsel swags with bulbs, baubles, a star.
    // The foot of a tier of fir boughs: clumps of needles of different widths hanging to different lengths, with gaps between
    // them, so the edge is ragged instead of ruler-straight.
    function boughFringe(g, P, cx, yS, yE, hw, k, w0, wv, l0, lv, tip) {
      let x = -hw - (hash(k, 201) % 3);
      while (x <= hw) {
        const w = w0 + (hash(x, k + 202) % wv), len = l0 + (hash(x, k + 203) % lv), gap = 1 + (hash(x, k + 204) % 3 === 0 ? 1 : 0);
        for (let q = 0; q < w && x + q <= hw + 1; q++) {
          const e = Math.min(q, w - 1 - q), yb = yE + len - (e === 0 ? (w > 6 ? 2 : 1) : e === 1 && w > 6 ? 1 : 0), X = cx + x + q;
          if (yb < yS) continue;
          px(g, X, yS, x + q < -hw * 0.3 ? P.firL : x + q > hw * 0.3 ? P.firD : P.fir, 1, yb - yS + 1);
          if (yb - yS > 1 && hash(X, k + 205) % 3 === 0) px(g, X, yS + (hash(X, k + 206) % (yb - yS)), hash(X, k + 207) % 2 ? P.firD : P.firL);
          px(g, X, yb, tip); if (yb - yS > 2) px(g, X, yb - 1, P.firD);
        }
        x += w + gap;
      }
    }
    // ── The fir at 4× (Settings → Pixel art → HD): drawn from scratch at four times the size, not enlarged.
    // Each tier is three rows of drooping boughs laid like shingles: a dark underside, a lit top, needles, snow on the ones
    // that stick out. Coordinates in here are HD pixels (base × 4).
    const hdLobe = (g4, x, y, w, len, lean, col) => {
      g4.fillStyle = col; g4.beginPath(); g4.moveTo(x - w / 2, y);
      g4.bezierCurveTo(x - w / 2, y + len * 0.55, x + lean - w * 0.2, y + len * 0.95, x + lean, y + len);
      g4.bezierCurveTo(x + lean + w * 0.2, y + len * 0.95, x + w / 2, y + len * 0.55, x + w / 2, y);
      g4.bezierCurveTo(x + w / 2, y - len * 0.3, x - w / 2, y - len * 0.3, x - w / 2, y); g4.fill();
    };
    const hdBlob = (g4, x, y, rx, ry, col) => { g4.fillStyle = col; g4.beginPath(); g4.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g4.fill(); };
    // HD helpers (all in HD pixels): a rounded box as a sub-path, a five-point star, a glass bauble
    const hdRR = (g4, x, y, w, h, rt, rb) => { g4.moveTo(x + rt, y); g4.arcTo(x + w, y, x + w, y + h, rt); g4.arcTo(x + w, y + h, x, y + h, rb); g4.arcTo(x, y + h, x, y, rb); g4.arcTo(x, y, x + w, y, rt); g4.closePath(); };
    const hdStar = (g4, cx, cy, R) => {
      const pt = (i, r) => [cx + Math.sin(i * Math.PI / 5) * r, cy - Math.cos(i * Math.PI / 5) * r];
      const path = (r0, r1) => { g4.beginPath(); for (let i = 0; i < 10; i++) { const [x, y] = pt(i, i % 2 ? r1 : r0); i ? g4.lineTo(x, y) : g4.moveTo(x, y); } g4.closePath(); };
      path(R + 4, R * 0.46 + 4); g4.fillStyle = '#a8741c'; g4.fill();
      path(R, R * 0.46); g4.fillStyle = '#ffd34a'; g4.fill();
      for (let i = 0; i < 10; i += 2) {                                                                    // each point has a lit facet and a shaded one
        const [ax, ay] = pt(i, R), [bx, by] = pt(i - 1, R * 0.46), [dx, dy] = pt(i + 1, R * 0.46);
        g4.fillStyle = '#fff3b0'; g4.beginPath(); g4.moveTo(cx, cy); g4.lineTo(ax, ay); g4.lineTo(bx, by); g4.fill();
        g4.fillStyle = '#e8b030'; g4.beginPath(); g4.moveTo(cx, cy); g4.lineTo(ax, ay); g4.lineTo(dx, dy); g4.fill();
      }
      hdBlob(g4, cx - R * 0.08, cy - R * 0.1, R * 0.16, R * 0.16, '#fffbe0');
    };
    const hdBauble = (g4, x, y, r, col) => {
      g4.fillStyle = '#c9a23a'; g4.fillRect(Math.round(x - 3), Math.round(y - r - 4), 6, 5);
      hdBlob(g4, x, y, r + 1.5, r + 1.5, mix(col, '#000000', 0.45)); hdBlob(g4, x, y, r, r, col);
      g4.save(); g4.beginPath(); g4.arc(x, y, r, 0, Math.PI * 2); g4.clip(); hdBlob(g4, x + r * 0.45, y + r * 0.5, r * 0.9, r * 0.8, mix(col, '#000000', 0.25)); g4.restore();
      hdBlob(g4, x - r * 0.35, y - r * 0.38, r * 0.3, r * 0.26, mix(col, '#ffffff', 0.75));
    };
    function firHD(g4, P, cx, top, bodyH, tiers, hwAt, seed, part, avoid) {      // part: [tier, x from, x to] = only that tier's foot boughs between those x (HD px); 'snow' = only the snow; 'bare' = everything but the snow
      const foot = Array.isArray(part) ? part : null, snowOnly = part === 'snow', noSnow = !!part && !snowOnly;
      const S = 4, th = bodyH / tiers, firK = mix(P.firD, '#000000', 0.3), firLL = mix(P.firL, '#ffffff', 0.16), X0 = cx * S;
      const lobe = (x, y, w, len, lean, col) => {
        g4.fillStyle = col; g4.beginPath(); g4.moveTo(x - w / 2, y);
        g4.bezierCurveTo(x - w / 2, y + len * 0.55, x + lean - w * 0.2, y + len * 0.95, x + lean, y + len);
        g4.bezierCurveTo(x + lean + w * 0.2, y + len * 0.95, x + w / 2, y + len * 0.55, x + w / 2, y);
        g4.bezierCurveTo(x + w / 2, y - len * 0.3, x - w / 2, y - len * 0.3, x - w / 2, y); g4.fill();
      };
      const blob = (x, y, rx, ry, col) => { g4.fillStyle = col; g4.beginPath(); g4.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g4.fill(); };
      for (let k = tiers - 1; k >= 0; k--) {
        const yT = (top + k * th) * S, tierH = th * S, wT = hwAt(Math.ceil(k * th)) * S, wF = (hwAt(Math.ceil((k + 1) * th) - 1) + 1) * S, yF = yT + tierH * 0.74;
        if (foot && foot[0] !== k) continue;
        if (!foot && !snowOnly) {
        // the body of the tier: one calm cone, lighter on the left, darker on the right
        const body = () => { g4.beginPath(); g4.moveTo(X0 - wT * 0.5, yT - tierH * 0.3); g4.quadraticCurveTo(X0 - wT, yT + tierH * 0.45, X0 - wF, yF); g4.lineTo(X0 + wF, yF); g4.quadraticCurveTo(X0 + wT, yT + tierH * 0.45, X0 + wT * 0.5, yT - tierH * 0.3); g4.closePath(); };
        g4.save(); body(); g4.clip();
        g4.fillStyle = P.fir; g4.fillRect(X0 - wF, yT - tierH, 2 * wF, tierH * 2);
        blob(X0 - wF * 0.62, yT + tierH * 0.3, wF * 0.5, tierH * 0.8, P.firL); blob(X0 + wF * 0.72, yT + tierH * 0.5, wF * 0.42, tierH * 0.8, P.firD);
        blob(X0 - wF * 0.72, yT + tierH * 0.1, wF * 0.22, tierH * 0.5, firLL);
        g4.restore();
        // a few quiet scallops on the slope hint at boughs
        }
        const lw = Math.max(14, Math.min(tierH * 0.36, wF * 0.8)), n2 = Math.max(0, Math.round((2 * wF * 0.7) / (lw * 1.5)));
        for (let q = 0; q <= n2 && !foot && !snowOnly; q++) {
          const h1 = hash(q, seed + k * 11 + 40), u = n2 ? (q / n2) * 2 - 1 : 0, x = X0 + u * wF * 0.62 + ((h1 % 9) - 4) * 2, y = yT + tierH * (0.2 + ((h1 >> 8) % 20) / 100), w = lw * 0.9;
          const col = u < -0.3 ? P.firL : u > 0.34 ? P.firD : P.fir;
          lobe(x, y + 3, w, tierH * 0.24, u * w * 0.3, u > 0.34 ? firK : P.firD); lobe(x, y, w, tierH * 0.22, u * w * 0.3, col);
        }
        // the foot: one row of boughs of different lengths
        const n = Math.max(1, Math.round((2 * wF) / (lw * 0.8)));
        const order = [...Array(n + 1).keys()].sort((a, b) => Math.abs(b - n / 2) - Math.abs(a - n / 2));
        for (const q of order) {
          const h1 = hash(q, seed + k * 11), h2 = hash(q, seed + k * 11 + 1), h3 = hash(q, seed + k * 11 + 2);
          const u = n ? (q / n) * 2 - 1 : 0, x = X0 + u * (wF - lw * 0.35) + ((h1 % 7) - 3) * 1.5, w = lw * (0.85 + (h2 % 30) / 100);
          if (foot && (x < foot[1] || x > foot[2])) continue;
          const len = tierH * (0.2 + (h3 % 26) / 100), y = yF - 2 + ((h2 >> 8) % 7) - 3 - Math.abs(u) * tierH * 0.06, lean = u * w * 0.45;
          const col = u < -0.3 ? P.firL : u > 0.34 ? P.firD : P.fir, hi = col === P.firL ? firLL : col === P.fir ? P.firL : P.fir;
          if (!snowOnly) { lobe(x + 1, y + 4, w + 2, len + 3, lean, firK); lobe(x, y, w, len, lean, col); }
          if (!snowOnly && (h1 >> 6) % 2) lobe(x - w * 0.14, y - len * 0.02, w * 0.5, len * 0.45, lean * 0.5, hi);
          if (!noSnow && (Math.abs(u) > 0.7 || (h3 >> 9) % 5 < 2)) {                                                                 // snow on the boughs that stick out
            const sw = w * (Math.abs(u) > 0.7 ? 0.5 : 0.36), sx = x + u * w * 0.1, sy = y - len * 0.1;
            blob(sx + 1, sy + 3, sw, Math.max(4, len * 0.26), P.snowD); blob(sx, sy, sw, Math.max(4, len * 0.24), P.snow);
          }
        }
        for (let m = 0; m < 3 && !noSnow; m++) {                                                           // a little snow lying on the slope
          const hm = hash(m, seed + k * 13 + 7); if (hm % 3 === 0 || k === 0) continue;
          const x = X0 + (((hm >> 4) % 100) / 100 - 0.5) * wF * 1.2, y = yT + tierH * (0.25 + ((hm >> 12) % 30) / 100), r = 5 + ((hm >> 20) % 6);
          if (avoid && avoid(x, y)) continue;
          blob(x + 1, y + 2, r * 1.6, r * 0.6, P.snowD); blob(x, y, r * 1.6, r * 0.6, P.snow);
        }
      }
    }
    function bigTree(g, c, cx, base, Ht, R) {
      const { P } = c, tiers = 6, bodyH = Ht - 22, th = bodyH / tiers, top = base - Ht + 8;
      const big = R > 20, tw = big ? 6 : 4, tubW = big ? 15 : 10, tubH = big ? 12 : 8, gold = P.d('#e0b84a', '#9a8040');
      px(g, cx - tw, base - 28, P.d('#6a4428', '#3a2630'), 2 * tw, 28 - tubH + 2); px(g, cx - tw, base - 28, P.d('#7e5434', '#4a3238'), 3, 28 - tubH + 2); px(g, cx + tw - 2, base - 28, P.d('#523420', '#2c1c26'), 2, 28 - tubH + 2);
      px(g, cx - tubW, base - tubH, P.d('#b03a2e', '#6e2a3a'), 2 * tubW, tubH); px(g, cx + tubW - 3, base - tubH, P.d('#8e2c24', '#55202e'), 3, tubH);
      px(g, cx - tubW - 1, base - tubH - 1, gold, 2 * tubW + 2, 2); px(g, cx - tubW, base - (tubH >> 1), gold, 2 * tubW, 1);
      const hwAt = (i) => { const k = Math.floor(i / th), f = (i - k * th) / th; return Math.round(3 + (k / tiers) * R * 0.74 + f * (R * 0.26 + 3)); };
      const tipK = mix(P.firD, '#000000', 0.3), hdArt = art === 4, balls = [];
      if (hdArt) hdLayer(g, cx - R - 12, top - 8, 2 * R + 24, bodyH + 16, (g4) => firHD(g4, P, cx, top, bodyH - 8, tiers, (i) => hwAt(i * bodyH / (bodyH - 8)), 500));
      for (let i = 0; i < bodyH && !hdArt; i++) {
        const k = Math.floor(i / th), f = (i - k * th) / th, hw = hwAt(i), y = top + i, cut = Math.round(hw * 0.3);
        if (f > 0.72) {                                                                                    // the foot of a tier: only the shaded core here, the ragged fringe comes after
          const core = Math.min(hw - 2, k < tiers - 1 ? hwAt(Math.min(bodyH - 1, Math.ceil((k + 1) * th))) + 1 : hw >> 1);
          if (core > 0) px(g, cx - core, y, tipK, 2 * core + 1, 1);
          continue;
        }
        px(g, cx - hw, y, P.fir, 2 * hw + 1, 1); px(g, cx - hw, y, P.firL, hw - cut, 1); px(g, cx + cut, y, P.firD, hw - cut + 1, 1);
        for (let x = cx - hw + 1 + (hash(i, 1) % 3); x < cx + hw; x += 2 + (hash(x, i) % 3)) px(g, x, y, hash(x, i + 9) % 2 ? P.firL : P.firD);
        if (f > 0.5) { const n = 2 + Math.round((f - 0.55) * 9); px(g, cx - hw, y, P.snow, n, 1); px(g, cx + hw - n + 2, y, P.snowD, n - 1, 1); }   // snow on the branch tips
        if (f < 0.2 && k) for (let x = cx - hw + 1; x < cx + hw; x++) if (hash(x >> 1, k + 40) % 4 === 0) px(g, x, y, P.snow);
      }
      for (let k = 0; k < tiers && !hdArt; k++) {
        const yS = top + Math.ceil((k + 0.72) * th), yE = top + Math.ceil((k + 1) * th) - 1, hw = hwAt(Math.ceil((k + 1) * th) - 1);
        boughFringe(g, P, cx, yS, yE, hw, k + 30, big ? 4 : 3, big ? 5 : 3, -1, big ? 5 : 4, tipK);
        px(g, cx - hw - 1, yS, P.snow, 3, 1); px(g, cx + hw - 1, yS, P.snowD, 2, 1);
      }
      for (let k = 0; k < tiers; k++) {                                                                  // tinsel swags, bulbs along them
        const i0 = Math.round((k + 0.78) * th), hw = hwAt(i0) - 2, y0 = top + i0 - Math.round(th * 0.45), dir = k % 2 ? 1 : -1;
        for (let q = -hw; q <= hw; q++) {
          const u = (q + hw) / (2 * hw || 1), y = y0 + Math.round((dir > 0 ? u : 1 - u) * th * 0.5 + Math.sin(u * Math.PI) * 2);
          px(g, cx + q, y, (q + k) % 2 ? P.d('#ffd34a', '#e0b030') : P.d('#fff3b0', '#ffe9a0'));
          if ((q + hw) % 5 === 2) bulb(g, cx + q, y + 1, (q + hw) / 5 + k);
        }
      }
      for (let n = 0; n < Math.round(R * 1.1); n++) {                                                    // baubles
        const i = 8 + (hash(n, 71) % (bodyH - 12)), hw = hwAt(i) - 3; if (hw < 2) continue;
        const x = cx - hw + (hash(n, 72) % (2 * hw)), y = top + i, col = ['#e83a3a', '#f4c430', '#4a9ae8', '#f4f4f4', '#e86ab0'][n % 5];
        if (hdArt) { if (n % 2 === 0) balls.push([x * 4 + 4, y * 4 + 4, big ? 8 : 6, col]); continue; }   // bigger, so fewer
        px(g, x, y, col, 2, 2); px(g, x, y, mix(col, '#ffffff', 0.6)); px(g, x + 1, y + 1, mix(col, '#000000', 0.25));
      }
      if (hdArt) hdLayer(g, cx - R - 12, top - 22, 2 * R + 24, bodyH + 30, (g4) => { balls.forEach((b) => hdBauble(g4, ...b)); hdStar(g4, cx * 4, (top - 10) * 4, 26); });
      const sy = top - 6;                                                                               // the star
      if (P.lit) { g.globalAlpha = 0.22; disc(g, cx, sy + 3, 8, '#ffe9a0'); g.globalAlpha = 1; }
      if (!hdArt) ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'].forEach((r, j) => [...r].forEach((ch, q) => { if (ch === '#') px(g, cx - 3 + q, sy + j, q === 3 || j === 2 ? '#fff3b0' : '#ffd34a'); }));
      if (!hdArt) px(g, cx, sy + 7, '#e0b030', 1, 2);
      // presents round the tub, snow heaped at the foot
      // (parcels an animal could carry: 8-16 px)
      [[-24, 13, 11, '#e83a3a', '#fff3b0'], [-11, 9, 8, '#4a9ae8', '#f4f4f4'], [11, 15, 13, '#3fae5a', '#e83a3a'], [25, 10, 9, '#f4c430', '#e83a3a'], [-33, 9, 8, '#e86ab0', '#f4f4f4'], [19, 8, 6, '#b45ad0', '#fff3b0']].forEach(([d0, w0, h0, col, rib]) => {
        const m = big ? 1 : 0.75, w = Math.round(w0 * m), h = Math.round(h0 * m), dx = Math.round(d0 * R / 30) - (w >> 1), c1 = P.d(col, mix(col, '#1a1a40', 0.4)), c2 = P.d(rib, mix(rib, '#1a1a40', 0.3));
        px(g, cx + dx, base - h, c1, w, h); px(g, cx + dx + w - 2, base - h, mix(c1, '#000000', 0.2), 2, h); px(g, cx + dx, base - h, mix(c1, '#ffffff', 0.25), w, 1);
        px(g, cx + dx + (w >> 1) - 1, base - h, c2, 2, h); px(g, cx + dx, base - h + (h >> 1), c2, w, 1);
        px(g, cx + dx + (w >> 1) - 3, base - h - 2, c2, 2, 2); px(g, cx + dx + (w >> 1) + 1, base - h - 2, c2, 2, 2); px(g, cx + dx + (w >> 1) - 1, base - h - 1, c2, 2, 1);   // bow
      });
      for (let x = cx - R - 4; x <= cx + R + 4; x++) { const u = (x - cx) / (R + 4); px(g, x, base - Math.round(2 * (1 - u * u)) - (hash(x >> 2, 3) % 2), P.snow, 1, 3); }
      geo.tree = { cx, sy };
    }
    function church(g, c, cx) {
      const { P, GROUND } = c, wall = P.d('#cfd6e4', '#3a4276'), wallD = P.d('#b4bdd0', '#2e3564'), base = GROUND;
      px(g, cx - 24, base - 44, wall, 36, 44); px(g, cx + 8, base - 44, wallD, 4, 44);
      for (let r = 0; r < 12; r++) px(g, cx - 26 + r, base - 44 - 12 + r, P.snow, 40 - 2 * r > 0 ? 40 - 2 * r : 1, 1);
      px(g, cx - 26, base - 45, P.snowD, 40, 1);
      px(g, cx + 12, base - 78, wall, 14, 78); px(g, cx + 23, base - 78, wallD, 3, 78);
      for (let r = 0; r < 26; r++) { const w = Math.max(1, Math.round((r + 1) * 0.62)); px(g, cx + 19 - w, base - 104 + r, wallD, 2 * w, 1); px(g, cx + 19 - w, base - 104 + r, P.snow, w + (r % 6 < 3 ? 1 : -1), 1); }
      px(g, cx + 18, base - 111, P.d('#e0b84a', '#b89a4a'), 2, 8); px(g, cx + 16, base - 108, P.d('#e0b84a', '#b89a4a'), 6, 2);
      disc(g, cx + 19, base - 66, 4, P.d('#f4f0e8', '#ffe9a0')); px(g, cx + 19, base - 69, '#2a2a33', 1, 4); px(g, cx + 19, base - 66, '#2a2a33', 3, 1);
      const win = P.lit ? '#ffd76a' : P.d('#7f95b8', '#7f95b8');
      for (let q = 0; q < 3; q++) { px(g, cx - 19 + q * 10, base - 30, win, 4, 14); px(g, cx - 18 + q * 10, base - 32, win, 2, 2); }
      px(g, cx + 17, base - 48, win, 4, 8); px(g, cx + 16, base - 18, P.d('#6a4428', '#3a2630'), 6, 18);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      geo.lights = []; geo.tree = null; geo.signs = [];
      const tops = ridge(g, c, GROUND, 150, P.mtn, 2.1);
      for (let x = 0; x < W; x++) { const d = 4 + (hash(x >> 1, 14) % 7) + Math.round(3 * Math.sin(x * 0.3)); if (tops[x] < GROUND - 78) px(g, x, tops[x], P.mtnSnow, 1, d); }
      const hills = ridge(g, c, GROUND, 74, P.hillSnow, 5.3);
      for (let x = 0; x < W; x++) if (hash(x, 16) % 5 === 0) px(g, x, hills[x] + 3 + (hash(x, 17) % 30), P.hillD, 2, 1);
      for (let u = -W; u < W; u += 7) {                                                                // pines on the hills, anchored to the tower
        const x = CX + u + (hash(u, 21) % 5); if (x < 0 || x >= W || hash(u, 22) % 3 === 0) continue;
        pine(g, P, x, hills[x] + 4 + (hash(u, 23) % 26), 10 + (hash(u, 24) % 10), P.pineFar);
      }
      for (let u = -W; u < W; u += 23) {                                                               // far cottages: a lit window under a white roof
        const x = CX + u + (hash(u, 31) % 9); if (x < 4 || x >= W - 8 || hash(u, 32) % 2) continue;
        const y = hills[x] + 14 + (hash(u, 33) % 18);
        px(g, x, y, P.cot, 8, 6); px(g, x - 1, y - 2, P.snow, 10, 2); px(g, x + 1, y - 3, P.snow, 6, 1); px(g, x + 2, y + 2, P.lit ? '#ffd76a' : P.farWin, 2, 2); px(g, x + 5, y + 2, P.lit ? '#ffd76a' : P.farWin, 1, 2);
      }
      if (W >= 300) church(g, c, CX - 132);
    }
    // Shops of a Christmas village: things to give, to wear in the snow, and to eat by the fire.
    const SHOPS = [['TOYS', '#c8372d', '#fff3b0'], ['BAKERY', '#7a4a2a', '#ffe8b0'], ['COCOA', '#5a3424', '#ffd9a0'], ['GIFTS', '#1e6a3a', '#fff3b0'], ['BOOKS', '#2a3a6a', '#f4efe6'], ['CANDY', '#f4f4f4', '#c8372d'], ['CAFE', '#1e4a5a', '#fff3b0'],
      ['SLEDS', '#b8262a', '#ffffff'], ['SKATES', '#2a4a8a', '#f4f4f4'], ['MITTENS', '#c8372d', '#ffffff'], ['SCARVES', '#1e6a3a', '#ffd84a'], ['CANDLES', '#7a2a1e', '#ffd84a'],
      ['COOKIES', '#b8823e', '#fff3d0'], ['BELLS', '#e8c84a', '#7a2a1e'], ['WREATHS', '#1e6a3a', '#ffffff'], ['HATS', '#5a1a2a', '#ffe8b0'], ['SOCKS', '#f4f4f4', '#1e6a3a'],
      ['QUILTS', '#7a4ad8', '#fff3d0'], ['CLOCKS', '#3a2a1e', '#e8c84a'], ['MAPS', '#e8dcb0', '#2a3a6a'], ['TEA', '#1e6a5a', '#fff3b0'], ['PIES', '#b8823e', '#ffffff'],
      ['FUDGE', '#3a2a1e', '#f2a6b8'], ['TOFFEE', '#c8641e', '#fff3d0'], ['SOUP', '#e8462c', '#fff3b0'], ['WOOL', '#f4efe6', '#b8262a'], ['YARN', '#d86aa8', '#ffffff'],
      ['SKIS', '#2f6fd8', '#ffffff'], ['BOOTS', '#5a3424', '#ffd9a0'], ['LAMPS', '#2a3a6a', '#ffd84a'], ['STARS', '#1a2a5a', '#ffd84a'], ['POST', '#b8262a', '#ffd84a'],
      ['MUSIC', '#5a1a2a', '#f4efe6'], ['CAROLS', '#1e6a3a', '#f4f4f4'], ['DOLLS', '#f2a6b8', '#5a1a2a'], ['TRAINS', '#2a2a33', '#ff6a4a'], ['PUPPETS', '#7a4ad8', '#ffd84a'],
      ['GINGER', '#a85a36', '#fff3d0'], ['HONEY', '#e8b83a', '#3a2a1e'], ['NUTS', '#6a4a2a', '#ffe8b0'], ['JAM', '#b8262a', '#fff3d0'], ['WAFFLES', '#e8b83a', '#5a3424'],
      ['RIBBON', '#c8372d', '#f4f4f4'], ['TINSEL', '#bfc6d2', '#b8262a'], ['HOLLY', '#1e6a3a', '#ff6a4a'], ['TOAST', '#b8823e', '#2a1a12']];
    const FRAME = '#f4f0e8', sign2 = (s) => tinyW(s, 2);
    // Sash window: cream frame, cross bars, a sill with snow on it.
    function sash(g, P, x, y, w, h, lit) {
      px(g, x - 1, y - 1, FRAME, w + 2, h + 2); px(g, x, y, lit || pane(P, x, y), w, h);
      px(g, x + (w >> 1), y, FRAME, 1, h); px(g, x, y + (h >> 1) - 1, FRAME, w, 1);
      px(g, x - 2, y + h + 1, P.snow, w + 4, 1); px(g, x - 1, y + h, P.snow, w + 2, 1); px(g, x - 2, y + h + 2, P.snowD, w + 4, 1);
    }
    // Town house or shop at the animals' scale: a 32 px ground floor (door 12×22), 18 px upper storeys with 9×11 windows.
    // A shop has a taller front: awning, display window, glazed door, and a sign board with double-size letters.
    function house(g, c, left, w, k) {
      const { P, GROUND } = c, [body, trim] = P.houses[hash(k, 5) % P.houses.length];
      const shop = hash(k, 7) % 5 < 2 && pickSign(c, SHOPS, left + w / 2 < c.CX ? -1 : 1, sign2, w - 10);
      const gf = shop ? 46 : 32, n = shop || w > 62 ? 1 : 1 + (hash(k, 4) % 2), h = gf + n * 18 + 3, top = GROUND - h;
      const gable = hash(k, 6) % 2 === 0, cx = left + (w >> 1), rh = gable ? Math.round(w * 0.34) : 13, slope = rh / (w / 2 + 2);
      const side = mix(body, trim, 0.4), warm = P.lit ? '#ffd890' : '#bcd6ea';
      const chx = left + 6 + (hash(k, 10) % Math.max(1, w - 20)), chy = top - rh - 7 + (gable ? Math.round(Math.abs(chx + 3 - cx) * slope) : 0);   // chimney behind the roof
      px(g, chx, chy, P.brick, 7, rh + 9); px(g, chx + 5, chy, mix(P.brick, '#000000', 0.25), 2, rh + 9);
      for (let y = chy + 2; y < chy + rh + 6; y += 3) px(g, chx + ((y - chy) % 2 ? 1 : 3), y, mix(P.brick, '#000000', 0.25), 2, 1);
      px(g, chx - 1, chy, mix(P.brick, '#000000', 0.25), 9, 2); snowCap(g, P, chx - 1, chy, 9);
      px(g, left, top, body, w, h); px(g, left + w - 3, top, trim, 3, h);
      for (let y = top + 5; y < GROUND - gf; y += 4) px(g, left + 1, y, side, w - 4, 1);                 // clapboards
      if (gable) {
        for (let r = 0; r < rh; r++) {
          const hw = Math.round((r + 1) * (w / 2 + 2) / rh), y = top - rh + r;
          px(g, cx - hw + 2, y, body, Math.max(0, 2 * hw - 4), 1); if (r % 4 === 2) px(g, cx - hw + 5, y, side, Math.max(0, 2 * hw - 10), 1);
          px(g, cx - hw, y, P.snow, 4, 1); px(g, cx + hw - 4, y, P.snow, 4, 1); px(g, cx - hw + 4, y, trim, 1, 1); px(g, cx + hw - 5, y, trim, 1, 1); px(g, cx + hw - 4, y + 1, P.snowD, 4, 1);
        }
        px(g, cx - 3, top - rh - 2, P.snow, 6, 3);
        const ay = top - Math.round(rh * 0.55);                                                          // attic window
        px(g, cx - 4, ay, FRAME, 9, 10); px(g, cx - 3, ay - 1, FRAME, 7, 1); px(g, cx - 3, ay + 1, pane(P, cx, top), 7, 8); px(g, cx, ay + 1, FRAME, 1, 8); px(g, cx - 5, ay + 10, P.snow, 11, 1);
      } else {
        for (let r = 0; r < rh; r++) { const ins = Math.round((rh - 1 - r) * 0.55); px(g, left - 3 + ins, top - rh + r, r > rh - 3 ? P.snowD : P.snow, w + 6 - 2 * ins, 1); }
        for (let x = left + 4 + (hash(k, 11) % 5); x < left + w - 6; x += 11) { px(g, x, top - 5, P.roofT, 4, 2); px(g, x + 5, top - 9, P.roofT, 3, 1); }   // tiles showing through
        const dx = left + 8 + (hash(k, 13) % Math.max(1, w - 26));                                       // a dormer
        px(g, dx, top - 12, body, 11, 10); px(g, dx + 2, top - 10, FRAME, 7, 8); px(g, dx + 3, top - 9, pane(P, dx, top), 5, 6); px(g, dx - 1, top - 14, P.snow, 13, 3); px(g, dx + 1, top - 15, P.snow, 9, 1);
      }
      px(g, left - 1, top, trim, w + 2, 2);
      for (let x = left + 1; x < left + w - 1; x += 3) bulb(g, x, top + 3 + ((x - left) % 6 ? 0 : 1), (x - left) / 3 + k);   // lights under the eave
      const m = Math.max(2, Math.floor((w - 8) / 17)), step = (w - 6) / m;
      for (let r = 0; r < n; r++) for (let q = 0; q < m; q++) {
        const x = left + 3 + Math.round(step * (q + 0.5)) - 5, y = top + 8 + r * 18;
        if (!shop && step >= 16) { px(g, x - 3, y - 1, trim, 2, 13); px(g, x + 10, y - 1, trim, 2, 13); }   // shutters
        sash(g, P, x, y, 9, 11);
      }
      if (shop) {
        const [str, bg, fg] = shop, sw = sign2(str) + 8, sx = left + ((w - sw) >> 1), dark = mix(body, '#000000', 0.3), dx = left + w - 17;
        geo.signs.push([sx - 7, sx + sw + 6]);
        px(g, sx - 1, GROUND - 46, '#2a1a12', sw + 2, 15); px(g, sx, GROUND - 45, bg, sw, 13); px(g, sx, GROUND - 45, mix(bg, '#ffffff', 0.25), sw, 1);
        tiny(g, str, sx + 4, GROUND - 43, fg, 2); px(g, sx - 1, GROUND - 48, P.snow, sw + 2, 2); px(g, sx + 1, GROUND - 49, P.snow, sw - 2, 1);
        px(g, left + 1, GROUND - 26, dark, w - 2, 26);
        px(g, left + 3, GROUND - 23, FRAME, w - 23, 20); px(g, left + 4, GROUND - 22, warm, w - 25, 18);  // display window
        for (let x = left + 4 + Math.round((w - 25) / Math.max(1, Math.round((w - 25) / 14))); x < left + w - 23; x += Math.round((w - 25) / Math.max(1, Math.round((w - 25) / 14)))) px(g, x, GROUND - 22, FRAME, 1, 18);
        px(g, left + 4, GROUND - 17, FRAME, w - 25, 1);
        for (let x = left + 6, i = 0; x < left + w - 26; x += 6, i++) {                                    // goods on show
          const col = ['#e83a3a', '#3fae5a', '#f4c430', '#4a9ae8', '#e86ab0'][hash(k + i, 15) % 5], gh = 3 + (hash(k + i, 16) % 4);
          px(g, x, GROUND - 4 - gh, col, 4, gh); px(g, x + 1, GROUND - 4 - gh, mix(col, '#ffffff', 0.5), 2, 1);
        }
        px(g, left + 2, GROUND - 3, mix(dark, '#000000', 0.2), w - 21, 3);
        px(g, dx - 1, GROUND - 23, FRAME, 14, 23); px(g, dx, GROUND - 22, P.d(bg, mix(bg, '#101030', 0.35)), 12, 22);   // glazed door
        px(g, dx + 2, GROUND - 20, warm, 8, 11); px(g, dx + 5, GROUND - 20, P.d(bg, mix(bg, '#101030', 0.35)), 2, 11);
        px(g, dx + 2, GROUND - 7, mix(bg, '#000000', 0.25), 8, 5); px(g, dx + 9, GROUND - 9, '#ffd34a', 2, 2);
        disc(g, dx + 6, GROUND - 15, 3, '#2f8f4a'); px(g, dx + 5, GROUND - 16, warm, 2, 2); px(g, dx + 5, GROUND - 12, '#e83a3a', 2, 1);   // wreath
        for (let x = left - 1; x < left + w + 1; x += 6) { const red = ((x - left + 1) / 6) % 2 < 1; px(g, x, GROUND - 31, red ? '#c8372d' : '#f4f4f4', 6, 5); px(g, x + 1, GROUND - 26, red ? '#a82a22' : '#d8d8d8', 4, 1); }   // awning
        px(g, left - 1, GROUND - 33, P.snow, w + 2, 2); px(g, left + 1, GROUND - 34, P.snow, w - 2, 1);
      } else {
        const doorL = hash(k, 14) % 2, dx = doorL ? left + 7 : left + w - 19, door = ['#c8372d', '#1e6a3a', '#2a4a8a', '#7a4a2a'][hash(k, 8) % 4], dc = P.d(door, mix(door, '#101030', 0.35)), dd = mix(dc, '#000000', 0.25);
        px(g, left, GROUND - gf, trim, w, 1);
        px(g, dx - 1, GROUND - 24, FRAME, 14, 24); px(g, dx, GROUND - 22, dc, 12, 22);
        px(g, dx + 1, GROUND - 27, FRAME, 10, 3); px(g, dx + 2, GROUND - 26, warm, 8, 2);                // fanlight
        px(g, dx + 2, GROUND - 20, dd, 8, 8); px(g, dx + 2, GROUND - 9, dd, 8, 7); px(g, dx + 3, GROUND - 19, dc, 6, 6); px(g, dx + 3, GROUND - 8, dc, 6, 5);   // panels
        disc(g, dx + 6, GROUND - 16, 3, '#2f8f4a'); px(g, dx + 5, GROUND - 17, dc, 2, 2); px(g, dx + 5, GROUND - 13, '#e83a3a', 2, 2); px(g, dx + 4, GROUND - 19, '#e83a3a');   // wreath
        px(g, dx + 9, GROUND - 11, '#ffd34a', 2, 2);
        px(g, dx - 3, GROUND - 2, P.snowD, 18, 2); px(g, dx - 2, GROUND - 3, P.snow, 16, 1);              // step
        px(g, dx + (doorL ? 15 : -4), GROUND - 22, '#2a2a33', 3, 5); px(g, dx + (doorL ? 16 : -3), GROUND - 21, P.lit ? '#ffe08a' : '#cfe3f5', 1, 3);   // porch lantern
        px(g, dx - 2, GROUND - 28, P.snow, 16, 1);
        const x0 = doorL ? left + 26 : left + 5, span = w - 31, gm = Math.max(1, Math.floor(span / 17)), gs = span / gm;
        for (let q = 0; q < gm; q++) sash(g, P, x0 + Math.round(gs * (q + 0.5)) - 5, GROUND - 23, 11, 14);
      }
      for (let x = left - 2; x < left + w + 2; x++) px(g, x, GROUND - 1 - (hash(x >> 2, k) % 3), P.snow, 1, 3);         // drift against the wall
    }
    function drawNear(g, c) {
      const { P, GROUND, CX } = c;
      nearRow(c, { seed: 12, start: 100, w: (k) => 52 + (hash(k, 1) % 22), gap: (k) => (hash(k, 9) % 3 === 0 ? 20 : 3) }, (left, w, k, side) => {
        if (hash(k, 9) % 3 === 0) pine(g, P, side < 0 ? left - 10 : left + w + 10, GROUND, 44 + (hash(k, 2) % 16), P.pine);
        house(g, c, left, w, k);
      });
      if (c.W < 330) bigTree(g, c, c.W - 22, GROUND, 96, 18);                                           // the town tree stands in the corner; the office is the big one
      else bigTree(g, c, c.W - 48, GROUND, 132, 30);
    }
    // Snowman a head taller than the animals: three balls, coal buttons, carrot, scarf, top hat, stick arms.
    function snowman(g, P, x, base) {
      disc(g, x, base - 8, 8, P.snow); disc(g, x, base - 20, 6, P.snow); disc(g, x, base - 29, 4, P.snow);
      px(g, x + 3, base - 12, P.snowD, 5, 9); px(g, x + 3, base - 23, P.snowD, 3, 6); px(g, x + 2, base - 31, P.snowD, 2, 4); px(g, x - 6, base - 1, P.snowD, 13, 1);
      px(g, x - 2, base - 31, '#2a2a33', 1, 2); px(g, x + 1, base - 31, '#2a2a33', 1, 2); px(g, x, base - 29, '#ff8a2a', 4, 1); px(g, x, base - 28, '#e06a1a', 2, 1);
      px(g, x - 2, base - 27, '#2a2a33'); px(g, x - 1, base - 26, '#2a2a33', 2, 1); px(g, x + 1, base - 27, '#2a2a33');
      for (const dy of [22, 18, 11, 6]) px(g, x - 1, base - dy, '#2a2a33', 2, 2);
      px(g, x - 5, base - 26, '#d8352a', 11, 2); px(g, x + 3, base - 24, '#d8352a', 3, 6); px(g, x + 3, base - 19, '#a82820', 3, 1); px(g, x - 3, base - 26, '#f4f4f4', 1, 2); px(g, x + 1, base - 26, '#f4f4f4', 1, 2);
      px(g, x - 5, base - 34, '#2a2a33', 11, 2); px(g, x - 3, base - 41, '#2a2a33', 7, 7); px(g, x - 3, base - 36, '#d8352a', 7, 2); px(g, x - 2, base - 40, '#4a4a55', 1, 4);
      line(g, x - 6, base - 21, x - 13, base - 26, '#5a3a26'); px(g, x - 13, base - 28, '#5a3a26', 1, 2); px(g, x - 15, base - 26, '#5a3a26', 2, 1);
      line(g, x + 6, base - 21, x + 13, base - 25, '#5a3a26'); px(g, x + 13, base - 27, '#5a3a26', 1, 2); px(g, x + 14, base - 24, '#5a3a26', 2, 1);
    }
    // Victorian lantern post, 46 px, with a wreath and a red bow (the kit lamp is 34 px: too short next to the animals).
    function lamp(g, c, x) {
      const { P, GROUND } = c, I = P.iron;
      px(g, x - 2, GROUND - 3, I, 6, 3); px(g, x - 1, GROUND - 7, I, 4, 4); px(g, x, GROUND - 34, I, 2, 28); px(g, x - 1, GROUND - 35, I, 4, 2); px(g, x - 4, GROUND - 31, I, 10, 1);
      px(g, x - 3, GROUND - 44, I, 8, 10); px(g, x - 2, GROUND - 43, P.lamp, 6, 8); px(g, x, GROUND - 43, I, 2, 8); px(g, x, GROUND - 41, night(c) ? '#fff6c8' : P.lamp, 2, 4);
      px(g, x - 4, GROUND - 45, I, 10, 1); px(g, x - 2, GROUND - 46, I, 6, 1); px(g, x, GROUND - 48, I, 2, 2); snowCap(g, P, x - 4, GROUND - 45, 10, 1);
      disc(g, x + 1, GROUND - 24, 4, '#2f8f4a'); px(g, x - 1, GROUND - 27, '#1e6a3a', 2, 1); px(g, x + 2, GROUND - 21, '#1e6a3a', 2, 1); px(g, x, GROUND - 25, I, 2, 3);
      px(g, x - 2, GROUND - 21, '#e83a3a', 6, 2); px(g, x, GROUND - 20, '#a82820', 2, 1); px(g, x - 2, GROUND - 19, '#e83a3a', 2, 3); px(g, x + 2, GROUND - 19, '#e83a3a', 2, 3);
      glow(g, c, x - 12, GROUND - 36, 26, 36);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c;
      return streetBase(g, c, { centre: 'dash', slab: 10, kerb: P.snowD, furniture(g2, cc) {
        for (let x = 0; x < W; x++) { px(g2, x, GROUND + 6, P.snow, 1, 2 + (hash(x >> 2, 31) % 2)); if (hash(x, 34) % 9 === 0) px(g2, x, GROUND + 1 + (hash(x, 35) % 4), P.walkD, 2, 1); }   // ploughed snow at the kerb
        for (let x = 0; x < W; x += 3) { if (hash(x, 36) % 4 === 0) px(g2, x, GROUND + 12 + (hash(x, 37) % (H - GROUND - 14)), P.slush, 3, 1); }
        lamps(g2, cc, (gg, c2, x) => { for (const [a, b] of geo.signs) if (x > a && x < b) x = x - a < b - x ? a : b; lamp(gg, c2, x); }, 130, 152);   // a lamp steps aside rather than stand in front of a shop sign
        snowman(g2, P, CX - 62, GROUND + 3);
      } });
    }
    // The office is the tree: a giant fir thick with snowy boughs. Under each tier of boughs a row of little arched windows
    // looks out of a wooden nook, the door is in the trunk between the roots, and tinsel, bulbs and baubles hang all over it.
    function treeOffice(g, c) {
      const { P, GROUND, CX, W } = c, R = Math.min(96, (W >> 1) - 3), top = GROUND - 262, bodyH = 222, tiers = 8, th = bodyH / tiers, sp = c.species || 'cat';
      const wood = P.d('#9a6a40', '#5e4238'), woodD = P.d('#74492a', '#402c2e'), woodL = P.d('#b98454', '#775648'), INK = '#2a1a12';
      const hwAt = (i) => { const k = Math.floor(i / th), f = (i - k * th) / th; return Math.round(4 + (k / tiers) * R * 0.8 + f * (R * 0.2 + 5)); };
      const firK = mix(P.firD, '#000000', 0.3);
      const bough = (i) => {
        // the outline waves a little (boughs, not a ruler-straight cone)
        const k = Math.floor(i / th), f = (i - k * th) / th, hw = hwAt(i) + (hash(i >> 1, 77) % 3) - 1 + Math.round(Math.sin(f * Math.PI * 3 + k * 1.7) * 1.6), y = top + i, cut = Math.round(hw * 0.3);
        if (f > 0.8) {                                                                                   // the foot of a tier: tufts of different lengths, so it hangs ragged
          // behind the ragged foot the tree is solid: deep shade as wide as the next tier's top, and the trunk down the middle
          // (without it the sky showed through between the tiers)
          const core = Math.min(hw - 2, hwAt(Math.min(bodyH - 1, Math.ceil((k + 1) * th))) + 3), tk = Math.min(core - 2, Math.round(3 + k * 2.2));
          if (core > 0) px(g, CX - core, y, firK, 2 * core + 1, 1);
          if (tk > 1) { px(g, CX - tk, y, wood, 2 * tk, 1); px(g, CX - tk, y, woodL, 1 + (tk > 5 ? 1 : 0), 1); px(g, CX + tk - 2 - (tk > 5 ? 1 : 0), y, woodD, 2 + (tk > 5 ? 1 : 0), 1); if (hash(y, k + 5) % 3 === 0) px(g, CX - tk + 3 + (hash(y, k) % Math.max(1, 2 * tk - 6)), y, woodD); }
        } else {
          px(g, CX - hw, y, P.fir, 2 * hw + 1, 1); px(g, CX - hw, y, P.firL, hw - cut, 1); px(g, CX + cut, y, P.firD, hw - cut + 1, 1);
          for (let x = CX - hw + 1 + (hash(i, 1) % 3); x < CX + hw; x += 2 + (hash(x, i) % 3)) px(g, x, y, hash(x, i + 9) % 2 ? P.firL : P.firD);
        }
        if (f <= 0.8) { const tl = hash(i, 92) % 4, tr = hash(i, 93) % 4; if (tl > 1) px(g, CX - hw - tl + 1, y, P.firL, tl - 1, 1); if (tr > 1) px(g, CX + hw + 1, y, P.firD, tr - 1, 1); }   // bough tips stick out here and there
        if (f > 0.45 && f < 0.92) { const n = 3 + Math.round((f - 0.45) * 12) + (hash(i, 5) % 2); px(g, CX - hw, y, P.snow, n, 1); px(g, CX + hw - n + 2, y, P.snowD, n - 1, 1); }
        if (f < 0.22 && k) for (let x = CX - hw + 1; x < CX + hw; x++) if (hash(x >> 1, k + 40) % 4 === 0) px(g, x, y, P.snow);
      };
      const hdArt = art === 4;
      for (let i = 0; i < bodyH && !hdArt; i++) bough(i);
      // the ragged foot of each tier: clumps of boughs hanging to different lengths, gaps between them
      const fringe = (k) => boughFringe(g, P, CX, top + Math.ceil((k + 0.8) * th), top + Math.ceil((k + 1) * th) - 1, hwAt(Math.ceil((k + 1) * th) - 1) + 1, k, 6, 8, -3, 9, firK);
      for (let k = 0; k < tiers - 1 && !hdArt; k++) fringe(k);
      if (hdArt) hdLayer(g, CX - R - 16, top - 10, 2 * R + 32, GROUND - top + 10, (g4) => {
        // the trunk first (the lowest boughs hang over it): bark with grooves, lit on the left, roots flaring at the ground
        const S = 4, TW = Math.min(38, R - 20) * S, yA = (top + bodyH - 10) * S, yG = GROUND * S, fl = 15 * S, X0 = CX * S;
        const side = (d) => { g4.lineTo(X0 + d * TW, yA); g4.lineTo(X0 + d * TW, yG - fl * 1.6); g4.quadraticCurveTo(X0 + d * (TW + 6), yG - fl * 0.4, X0 + d * (TW + fl), yG); };
        g4.fillStyle = INK; g4.beginPath(); g4.moveTo(X0, yA); side(-1); g4.lineTo(X0 + TW + fl, yG); g4.lineTo(X0, yG); g4.fill();
        g4.beginPath(); g4.moveTo(X0, yA); side(1); g4.lineTo(X0, yG); g4.fill();
        g4.save(); g4.translate(X0, 0); g4.scale((TW + fl - 4) / (TW + fl), 1); g4.translate(-X0, 0);
        g4.fillStyle = wood; g4.beginPath(); g4.moveTo(X0, yA); side(-1); g4.lineTo(X0, yG); g4.fill(); g4.beginPath(); g4.moveTo(X0, yA); side(1); g4.lineTo(X0, yG); g4.fill();
        g4.restore();
        g4.fillStyle = woodL; g4.fillRect(X0 - TW + 4, yA, 14, yG - fl * 1.5 - yA); g4.fillStyle = woodD; g4.fillRect(X0 + TW - 26, yA, 22, yG - fl * 1.5 - yA);
        for (let n = 0; n < 46; n++) {
          const hn = hash(n, 181), x = X0 - TW + 22 + (hn % Math.max(1, 2 * TW - 52)), y = yA + 30 + ((hn >> 8) % Math.max(1, yG - yA - 90)), len = 22 + ((hn >> 16) % 46);
          g4.fillStyle = woodD; g4.fillRect(x, y, 3, len); g4.fillRect(x + 3, y + 6, 2, len - 14); g4.fillStyle = woodL; g4.fillRect(x - 2, y + 4, 2, len - 10);
        }
        firHD(g4, P, CX, top, bodyH, tiers, hwAt, 100, 'bare');
      });
      // tinsel swags with bulbs, and baubles. In HD they go on last, over the windows' boughs, and keep off the windows.
      const nooks = [], over = [], balls = [], inNook = (x, y) => nooks.some((r) => x >= r[0] - 2 && x <= r[1] + 2 && y >= r[2] - 2 && y <= r[3] + 2);
      const deco = () => {
      for (let k = 1; k < tiers; k++) {
        const i0 = Math.round((k + (hdArt ? 1.12 : 0.8)) * th), hw = hwAt(Math.min(bodyH - 1, Math.round((k + 0.8) * th))) - 3, y0 = top + i0 - Math.round(th * 0.5), dir = k % 2 ? 1 : -1;
        for (let q = -hw; q <= hw; q++) {
          const u = (q + hw) / (2 * hw || 1), y = y0 + Math.round((dir > 0 ? u : 1 - u) * th * 0.45 + Math.sin(u * Math.PI) * 3);
          if (inNook(CX + q, y)) continue;
          px(g, CX + q, y, (q + k) % 2 ? P.d('#ffd34a', '#e0b030') : P.d('#fff3b0', '#ffe9a0'));
          if ((q + hw) % 5 === 2) bulb(g, CX + q, y + 1, (q + hw) / 5 + k);
        }
      }
      for (let n = 0; n < 70; n++) {
        const i = 26 + (hash(n, 71) % (bodyH - 32)), hw = hwAt(i) - 4, x = CX - hw + (hash(n, 72) % (2 * hw)), y = top + i, col = ['#e83a3a', '#f4c430', '#4a9ae8', '#f4f4f4', '#e86ab0'][n % 5];
        if (inNook(x + 1, y + 1)) continue;
        if (hdArt) { if (!inNook(x - 2, y - 2) && !inNook(x + 4, y + 4)) balls.push([x * 4 + 6, y * 4 + 6, 10 + (hash(n, 73) % 3), col]); continue; }
        px(g, x, y, col, 3, 3); px(g, x, y, mix(col, '#ffffff', 0.6)); px(g, x + 2, y + 2, mix(col, '#000000', 0.25));
      }
      if (hdArt) hdLayer(g, CX - R - 16, top - 10, 2 * R + 32, GROUND - top + 10, (g4) => balls.forEach((b) => hdBauble(g4, ...b)));
      };
      if (!hdArt) deco();
      // the trunk shows only at the foot, between the roots; higher up the boughs cover it
      // the foot of the trunk is as wide as the widest row of windows (six of them)
      const TW = Math.min(38, R - 20), tTop = top + bodyH - 6, tw = (y) => Math.round(TW + (y > GROUND - 12 ? (y - GROUND + 12) * 1.2 : 0));
      for (let y = tTop; y < GROUND && !hdArt; y++) {
        const hw = tw(y); px(g, CX - hw, y, wood, 2 * hw, 1); px(g, CX - hw, y, woodL, 3 + (hash(y >> 2, 4) % 2), 1); px(g, CX + hw - 5 - (hash(y >> 2, 7) % 2), y, woodD, 5 + (hash(y >> 2, 7) % 2), 1);
        px(g, CX - hw - 1, y, INK, 1, 1); px(g, CX + hw, y, INK, 1, 1);
      }
      for (let n = 0; n < 40 && !hdArt; n++) { const y = tTop + 3 + (hash(n, 81) % (GROUND - tTop - 8)), hw = tw(y) - 6, x = CX - hw + (hash(n, 82) % (2 * hw)); px(g, x, y, hash(n, 83) % 3 ? woodD : woodL, 1, 3 + (hash(n, 84) % 3)); }
      if (!hdArt) fringe(tiers - 1);                                                                             // the lowest boughs hang over the trunk
      // windows: one floor under each tier of boughs, a row of little arched windows in a wooden nook, snow on the sill
      const slots = [], ww = 8, wh = 6, grid = [];
      for (let k = 2; k < tiers; k++) {
        const n = Math.min(6, 1 + k), y = top + Math.round(k * th) + (hdArt ? 6 : 7), x0 = CX - ((n * 12 - 4) >> 1), nw = n * 12 + 4;
        px(g, CX - (nw >> 1), y - 3, woodD, nw, wh + 7); px(g, CX - (nw >> 1) + 1, y - 2, wood, nw - 2, wh + 5); px(g, CX - (nw >> 1) + 1, y - 2, woodL, 1, wh + 5);
        for (let x = CX - (nw >> 1) - 1; x <= CX + (nw >> 1); x++) { const d = hash(x >> 1, k + 31) % 3; if (d) px(g, x, y + wh + 3, P.snow, 1, d); else px(g, x, y + wh + 3, woodD); }   // snow lying on the sill, a bare patch here and there
        if (!hdArt) for (const s of [-1, 1]) { const ex = CX + s * ((nw >> 1) + 1); disc(g, ex, y + 2, 4, s < 0 ? P.firL : P.firD); disc(g, ex + s * 2, y + 6, 3, P.fir); px(g, ex - 2, y - 2, P.snow, 4, 1); px(g, ex - 1, y - 3, P.snow, 2, 1); }   // tufts hide its ends
        if (!hdArt) for (let x = CX - (nw >> 1) - 2; x < CX + (nw >> 1) + 2; x++) { const d = hash(x >> 1, k + 20) % 3; px(g, x, y - 5, hash(x, k) % 2 ? P.fir : P.firD, 1, 2 + d); if (hash(x >> 2, k + 3) % 3 === 0) px(g, x, y - 6, P.snow, 2, 1); }   // boughs hang over the nook
        if (hdArt) {                                                                                       // HD: the boughs of the tier above hang in front of the nook, and tufts hide its ends
          nooks.push([CX - (nw >> 1), CX + (nw >> 1), y - 3, y + wh + 5, y, x0, n]);
          const yA = top + Math.floor((k - 0.4) * th);
          over.push(() => hdLayer(g, CX - (nw >> 1) - 12, yA, nw + 24, y + 12 - yA, (g4) => {
            const firK = mix(P.firD, '#000000', 0.3), X0 = CX * 4, hwN = ((nw >> 1) + 3) * 4, yN = (y - 6) * 4;
            for (const s of [-1, 1]) { hdLobe(g4, X0 + s * (hwN + 4) + 1, yN + 6, 34, 54, s * 5, firK); hdLobe(g4, X0 + s * (hwN + 4), yN + 2, 30, 50, s * 5, s < 0 ? P.firL : P.firD); }
            firHD(g4, P, CX, top, bodyH, tiers, hwAt, 100, [k - 1, X0 - hwN - 8, X0 + hwN + 8]);
          }));
        }
        for (let q = 0; q < n; q++) grid.push([x0 + q * 12, y, Math.abs(q - (n - 1) / 2)]);
      }
      grid.sort((a, b2) => a[1] - b2[1] || a[2] - b2[2]);                                                // each floor fills from the middle out
      for (const [x, y] of grid) { px(g, x - 1, y - 1, INK, ww + 2, wh + 2); px(g, x, y - 2, INK, ww, 1); px(g, x + 1, y - 2, P.lit ? '#ffe08a' : P.vacant, ww - 2, 1); slots.push({ x, y, w: ww, h: wh }); }
      if (hdArt) {                                                                                         // HD order: trunk and boughs, windows, the boughs in front of them, decorations, and the snow last
        nooks.forEach((nk) => hdLayer(g, nk[0] - 4, nk[2] - 3, nk[1] - nk[0] + 8, 19, (g4) => {         // HD: the nook and its windows, drawn in detail
          const [l, r, t, , wy, wx0, wn] = nk, L = l * 4, T = t * 4, NW = (r - l) * 4, NH = 44, frame = mix(woodL, '#ffffff', 0.4), frameD = mix(woodL, '#ffffff', 0.12);
          g4.fillStyle = INK; g4.beginPath(); hdRR(g4, L - 3, T - 3, NW + 6, NH + 6, 8, 3); g4.fill();
          g4.fillStyle = wood; g4.beginPath(); hdRR(g4, L, T, NW, NH, 6, 2); g4.fill();
          g4.fillStyle = woodD; g4.fillRect(L + 2, T + 1, NW - 4, 7); g4.fillRect(L + NW - 6, T + 4, 4, NH - 6);       // shade under the boughs, and down the right
          g4.fillStyle = woodL; g4.fillRect(L + 2, T + 8, 3, NH - 12);
          for (let q = 0; q <= wn; q++) { const X = (wx0 + q * 12 - 2) * 4; g4.fillStyle = woodD; g4.fillRect(X - 1, T + 8, 2, NH - 14); g4.fillStyle = woodL; g4.fillRect(X + 1, T + 10, 1, NH - 20); }   // planks
          for (let q = 0; q < wn; q++) {
            const X = (wx0 + q * 12) * 4, Y = wy * 4, ring = (ins, col, rt, rb) => { g4.fillStyle = col; g4.beginPath(); hdRR(g4, X - 8 + ins, Y - 11 + ins, 48 - 2 * ins, 41 - 2 * ins, rt, rb); hdRR(g4, X, Y, 32, 24, 5, 4); g4.fill('evenodd'); };
            g4.globalCompositeOperation = 'destination-out'; g4.beginPath(); hdRR(g4, X, Y, 32, 24, 5, 4); g4.fill(); g4.globalCompositeOperation = 'source-over';   // the glass stays open: the pane's light is painted live
            ring(0, INK, 13, 4); ring(3, frame, 10, 2); ring(6, INK, 8, 2);
            g4.fillStyle = frameD; g4.fillRect(X + 34, Y - 2, 3, 26);                                      // the frame's shaded side
            g4.fillStyle = '#ffffff'; g4.fillRect(X + 4, Y + 3, 9, 2); g4.fillRect(X + 4, Y + 5, 2, 6);    // a glint on the glass
          }
          const SY = (wy + 8) * 4;                                                                         // the sill, with snow lying on it
          g4.fillStyle = INK; g4.fillRect(L - 8, SY - 2, NW + 16, 11); g4.fillStyle = wood; g4.fillRect(L - 6, SY, NW + 12, 7); g4.fillStyle = woodL; g4.fillRect(L - 6, SY, NW + 12, 2); g4.fillStyle = woodD; g4.fillRect(L - 6, SY + 5, NW + 12, 2);
          for (let q = 0; q <= wn; q++) { const h1 = hash(q, wy + 230); if (h1 % 4 === 0) continue; const X = (wx0 + q * 12 - 2) * 4 + (h1 % 7) - 3, w = 12 + ((h1 >> 4) % 12); hdBlob(g4, X + 1, SY, w, 4, P.snowD); hdBlob(g4, X, SY - 2, w, 4, P.snow); }
        }, true));
        over.forEach((fn) => fn()); deco();
        hdLayer(g, CX - R - 16, top - 10, 2 * R + 32, GROUND - top + 10, (g4) => firHD(g4, P, CX, top, bodyH, tiers, hwAt, 100, 'snow', (x, y) => nooks.some((r) => x > r[0] * 4 - 24 && x < r[1] * 4 + 24 && y > r[2] * 4 - 12 && y < r[3] * 4 + 12)));
      }
      // the door between the roots: arched, with two little panes, a wreath and two lanterns
      px(g, CX - 9, GROUND - 22, INK, 18, 22); px(g, CX - 7, GROUND - 24, INK, 14, 2); px(g, CX - 5, GROUND - 25, INK, 10, 1);
      px(g, CX - 7, GROUND - 21, P.d('#c8372d', '#8a2c34'), 14, 21); px(g, CX - 5, GROUND - 23, P.d('#c8372d', '#8a2c34'), 10, 2); px(g, CX - 1, GROUND - 23, INK, 1, 23);
      px(g, CX - 5, GROUND - 18, P.lit ? '#ffe08a' : '#cfe3f5', 3, 5); px(g, CX + 2, GROUND - 18, P.lit ? '#ffe08a' : '#cfe3f5', 3, 5); px(g, CX - 3, GROUND - 10, '#ffd34a'); px(g, CX + 2, GROUND - 10, '#ffd34a');
      for (const s of [-1, 1]) { px(g, CX + s * 15 - 1, GROUND - 21, INK, 3, 5); px(g, CX + s * 15, GROUND - 20, P.lit ? '#ffe08a' : '#cfe3f5', 1, 3); }
      disc(g, CX, GROUND - 31, 5, '#2f8f4a'); disc(g, CX, GROUND - 31, 2, wood); px(g, CX - 4, GROUND - 33, '#e83a3a'); px(g, CX + 3, GROUND - 30, '#ffd34a'); px(g, CX - 2, GROUND - 27, '#e83a3a', 5, 2);
      const door = { x: CX, y: GROUND - 21 };
      // the name plate under the top boughs, a string of bulbs below it
      const crown = CROWN[sp] || CROWN.cat, bw = tinyW(crown) + 8, by = top + Math.round(th) + 9;
      px(g, CX - (bw >> 1), by, INK, bw, 11); px(g, CX - (bw >> 1) + 1, by + 1, '#ffd34a', bw - 2, 9);
      for (let q = CX - (bw >> 1) + 2; q < CX + (bw >> 1) - 2; q += 3) { px(g, q, by + 1, '#fff3b0'); px(g, q + 1, by + 9, '#e0a820'); }
      tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK); px(g, CX - (bw >> 1), by - 1, P.snow, bw, 1);
      for (let q = 3; q < bw - 2; q += 4) bulb(g, CX - (bw >> 1) + q, by + 13, q / 4);
      // a red banner with the name, hanging from a bough on the left
      const chars = [...(c.blade || 'MEOW')], bx = CX - 66, bt = GROUND - 150, bh = chars.length * 13 + 5;
      if (R > 80) {
        px(g, bx, bt, INK, 15, bh); px(g, bx + 1, bt + 1, '#c8372d', 13, bh - 2); px(g, bx + 4, bt + bh, INK, 7, 2); px(g, bx + 6, bt + bh + 2, INK, 3, 1); px(g, bx + 5, bt + bh, '#c8372d', 5, 1);
        for (let q = bt + 2; q < bt + bh - 2; q += 3) { px(g, bx + 1, q, '#ffd34a'); px(g, bx + 13, q, '#ffd34a'); }
        chars.forEach((ch, i) => text(g, ch, bx + 8, bt + 4 + i * 13, '#ffffff', { align: 'c' })); px(g, bx - 1, bt - 1, P.snow, 17, 1);
      }
      for (let x = CX - TW - 22; x <= CX + TW + 22; x++) { if (Math.abs(x - CX) < 10) continue; const u = (x - CX) / (TW + 22); px(g, x, GROUND - Math.round(3 * (1 - u * u)) - (hash(x >> 2, 3) % 2), P.snow, 1, 4); }   // snow at the foot
      const sy = top - 15;                                                                              // the star
      if (P.lit) { g.globalAlpha = 0.25; disc(g, CX, sy + 7, 15, '#ffe9a0'); g.globalAlpha = 1; }
      if (hdArt) hdLayer(g, CX - 15, top - 30, 30, 32, (g4) => hdStar(g4, CX * 4, (top - 15) * 4, 44));
      else
      ['.......#.......', '.......#.......', '......###......', '......###......', '.....#####.....', '###############', '.#############.', '..###########..', '...#########...', '...#########...', '..#####.#####..', '..####...####..', '.####.....####.', '.##.........##.', '.#...........#.']
        .forEach((r, j) => [...r].forEach((ch, q) => { if (ch === '#') px(g, CX - 7 + q, sy + j, q === 7 || j === 5 ? '#fff3b0' : j > 9 || q > 10 ? '#e8b838' : '#ffd34a'); }));
      geo.tree = { cx: CX, sy: sy + 4 };
      return { box: { x: CX - R, y: sy - 2, w: 2 * R, h: GROUND - sy + 2 }, door, slots, beacon: { x: -9, y: -9 } };
    }
    // Santa's sleigh: four reindeer in line (the leader's nose glows red), reins, the sleigh with a sack and Santa.
    function deer(g, x, y, f, lead, nt) {
      const b = nt ? '#b88458' : '#9a6a40', d = nt ? '#8a5e3c' : '#6e4a2c', a = '#e8d2a0';
      px(g, x, y + 3, b, 7, 3); px(g, x + 6, y + 1, b, 2, 3); px(g, x + 7, y, b, 3, 2); px(g, x, y + 5, d, 7, 1); px(g, x - 1, y + 3, '#f4efe6');
      px(g, x + 7, y - 2, a, 1, 2); px(g, x + 6, y - 3, a); px(g, x + 8, y - 3, a); px(g, x + 9, y - 2, a);
      px(g, x + 3, y + 3, '#d8352a', 1, 3); px(g, x + 3, y + 6, '#ffd34a');
      if (f) { px(g, x + 1, y + 6, d, 1, 3); px(g, x + 5, y + 6, d, 1, 3); } else { px(g, x - 1, y + 6, d, 2, 1); px(g, x - 2, y + 7, d); px(g, x + 6, y + 6, d, 2, 1); px(g, x + 8, y + 7, d); }
      if (lead) { if (nt) { g.fillStyle = '#ff3b3050'; g.fillRect(x + 9, y, 3, 3); } px(g, x + 10, y + 1, '#ff3b30'); } else px(g, x + 9, y + 1, '#2a1a12');
    }
    function sleigh(g, c, t) {
      const { W, GROUND } = c, nt = c.P.light !== 'day';
      const ph = reducedMotion ? 6.5 : (t + 3) % 48; if (ph > 17) return;                                 // one pass every 48 s (static with reduced motion)
      const u = ph / 17, x0 = Math.round(-90 + u * (W + 180)), y0 = Math.max(40, GROUND - 268) + 34 - 50 * u + 8 * Math.sin(u * 7);
      // each animal and the sleigh rise in turn to pass over the star on the office tree
      const Y = (x) => { const d = x - c.CX, hop = Math.abs(d) < 80 ? Math.min(1, 0.6 + 0.6 * Math.cos(Math.PI * d / 80)) : 0; return Math.round(y0 + (GROUND - 282 - y0) * hop); };
      const f = reducedMotion ? 0 : Math.floor(t * 5) % 2, dy = (i) => (reducedMotion ? 0 : Math.round(Math.sin(t * 4 - i * 0.7) * 1.5)) - i;
      const yb = Y(x0 + 7), dx = (i) => x0 + 22 + i * 12, yd = (i) => Y(dx(i) + 4) + dy(i), rein = nt ? '#c8a878' : '#5a3a26';
      if (!reducedMotion) for (let k = 0; k < 9; k++) { const h = hash(k, Math.floor(t * 6)), sx = x0 - 4 - k * 4 - (h % 3); if (h % 3) px(g, sx, Y(sx) + 8 + k + ((h >>> 4) % 3), k % 2 ? '#fff3b0' : '#ffd34a'); }   // a trail of sparks
      line(g, x0 + 15, yb + 3, dx(0) + 3, yd(0) + 3, rein); for (let i = 0; i < 3; i++) line(g, dx(i) + 3, yd(i) + 3, dx(i + 1) + 3, yd(i + 1) + 3, rein);
      for (let i = 0; i < 4; i++) deer(g, dx(i), yd(i), (f + i) % 2, i === 3, nt);
      const red = '#d8352a', gold = '#ffd34a', y = yb + 1;
      px(g, x0 + 1, y - 4, '#8a5a34', 5, 6); px(g, x0 + 2, y - 5, '#a8744a', 3, 1); px(g, x0 + 2, y - 3, '#6e4a2c', 1, 4);          // sack
      px(g, x0 + 7, y - 3, red, 4, 5); px(g, x0 + 8, y - 6, '#f2c9a0', 3, 3); px(g, x0 + 9, y - 4, '#ffffff', 3, 2); px(g, x0 + 7, y - 8, red, 4, 2); px(g, x0 + 7, y - 6, '#ffffff', 4, 1); px(g, x0 + 6, y - 8, '#ffffff'); px(g, x0 + 10, y - 6, '#2a1a12');   // Santa
      px(g, x0 + 10, y - 1, '#ffffff', 2, 1);
      px(g, x0, y + 1, red, 13, 5); px(g, x0 - 1, y - 2, red, 2, 4); px(g, x0 + 13, y, red, 2, 3); px(g, x0 + 14, y - 1, red, 2, 1); px(g, x0, y + 5, '#a82820', 13, 1); px(g, x0 + 1, y + 2, gold, 11, 1);
      px(g, x0 + 2, y + 6, gold, 1, 2); px(g, x0 + 10, y + 6, gold, 1, 2); px(g, x0 - 1, y + 8, gold, 16, 1); px(g, x0 + 15, y + 7, gold); px(g, x0 + 16, y + 6, gold);
    }
    function anim(g, c, t) {
      const tick = reducedMotion ? 0 : Math.floor(t * 2.5), glow = c.P.light !== 'day';
      geo.lights.forEach(([x, y, ci], i) => {                                                            // twinkle: a third flare, a few go dark
        const r = hash(i, tick) % 6;
        if (r === 0) px(g, x, y, mix(BULBS[ci], '#101020', 0.6));
        else if (r < 3) { if (glow) { g.fillStyle = BULBS[ci] + '50'; g.fillRect(x - 1, y - 1, 3, 3); } px(g, x, y, mix(BULBS[ci], '#ffffff', 0.45)); }
      });
      if (geo.tree && glow && tick % 4 < 2) { const { cx, sy } = geo.tree; px(g, cx - 5, sy + 2, '#fff3b0'); px(g, cx + 5, sy + 2, '#fff3b0'); px(g, cx, sy - 2, '#fff3b0'); px(g, cx, sy + 2, '#ffffff'); }
      sleigh(g, c, t);
    }
    // Pickup bringing a tree home: the kit pickup in red with a fir lying on the bed, tip to the back.
    const truck = { w: 60, h: 30, draw(g, nt) {
      VEH.pickup('#c8372d').draw(g, nt);
      px(g, 3, 4, '#1f7a44', 22, 7); px(g, 7, 2, '#2f9a58', 16, 3); px(g, 0, 6, '#155c34', 6, 3); px(g, 11, 1, '#2f9a58', 9, 1); px(g, 6, 10, '#155c34', 18, 1);
      for (let x = 5; x < 24; x += 5) px(g, x, 3 + (x % 3) * 2, '#f4f8ff', 3, 1);
      px(g, 24, 6, '#6a4428', 3, 3);
    } };
    return city({ id: 'christmas', title: (s) => (/[가-힣]/.test(s) ? '메리 ' + s : /[ぁ-ヶ]/.test(s) ? 'メリー' + s : 'Merry ' + s), name: { en: 'Christmas town', ko: '크리스마스 마을', ja: 'クリスマスの町' },
      sky: { day: ['#8fb4dc', '#e6eef6'], dawn: ['#3a4684', '#f6c4b0'], dusk: ['#2a3070', '#f0a08a'], night: ['#070b24', '#263470'] },
      pal: { mtn: ['#b4c2da', '#222a5a'], mtnSnow: ['#f6f9ff', '#8e9ad2'], hillSnow: ['#e8eff9', '#5c6aa6'], hillD: ['#d2dcee', '#4e5c98'], pineFar: ['#4a7a66', '#1c3a4a'], cot: ['#9a6a52', '#3a2e52'],
        snow: ['#f8fbff', '#b4c0ea'], snowD: ['#d8e2f4', '#8c98c8'], slush: ['#a4aab8', '#4a4e68'], pine: ['#2a7a4c', '#16463a'], fir: ['#1f7f46', '#15603c'], firL: ['#33a05c', '#1f7a4a'], firD: ['#14603a', '#0e4630'],
        brick: ['#8a4a3a', '#4a2c3a'], roofT: ['#7a3a32', '#40283a'],
        walk: ['#eef3fb', '#a2aedc'], walkD: ['#d4deee', '#8a96c6'], road: ['#7c828e', '#33364a'], roadD: ['#6c727e', '#2a2c3e'],
        wall: ['#f3e2c4', '#d8c4a4'], wallD: ['#d4b890', '#a88e70'], wallL: ['#fbeedb', '#ecdcc0'],
        houses: [[['#b5523f', '#6a3440'], ['#8a3a2e', '#48242e']], [['#e8dcc0', '#7a7290'], ['#c4b494', '#585070']], [['#5a8a7a', '#2e4a5a'], ['#40685a', '#203644']],
          [['#c89a5a', '#6a5450'], ['#a07840', '#4a3a3c']], [['#7a8ab0', '#3a4470'], ['#5c6a90', '#2a3258']]] },
      tower: treeOffice, drawFar, drawNear, drawStreet, anim,
      vehicles: [VEH.car('#c8372d', '#a02a22'), truck, VEH.van('#f4f4f4', '#c8372d'), VEH.car('#2f8f4a', '#1e6a3a'), VEH.bus('#c8372d', '#f4f4f4'), VEH.mini('#3a6ab0'), VEH.car('#e8e4da', '#c4beb0')] });
  })();

  // ── THEME savanna BEGIN
  // ── Savanna: the office is a giant baobab — a fat bottle trunk with rows of windows cut into it, a door under a thatch
  //    awning between the roots and a small crown of stubby limbs. Round it: golden grass, flat-topped acacias, thatched
  //    huts, termite mounds, a waterhole, a snow-capped mountain far away, safari jeeps on a dirt track, a campfire at night.
  THEMES.savanna = (() => {
    const geo = { lamps: [], fire: null, water: null, city: null };
    let sunC = null;
    const INK = '#2a1a12';
    const stamp = (g, rows, x, y, col, flip) => rows.forEach((r, j) => [...r].forEach((ch, q) => { if (ch === '#') px(g, x + (flip ? r.length - 1 - q : q), y + j, col); }));
    // far wildlife: one-colour silhouettes, small enough to stay scenery
    const GIRAFFE = ['.........#.', '........###', '........##.', '.......##..', '.......##..', '......##...', '.....###...', '.#######...', '########...', '.######....', '.#....#....', '.#....#....', '.#....#....', '.#....#....'];
    const ELEPHANT = ['...#####.....', '..########...', '.##########..', '############.', '###########.#', '.#########..#', '.##....##...#', '.##....##....'];
    // A paper lantern on a string; its flame is remembered so anim can make it flicker.
    const lantern = (g, P, x, y, col) => {
      px(g, x, y, INK, 1, 3); px(g, x - 1, y + 3, INK, 3, 1); px(g, x - 1, y + 4, col, 3, 3); px(g, x, y + 4, P.lit ? '#ffe9a0' : mix(col, '#ffffff', 0.5), 1, 2); px(g, x - 1, y + 7, INK, 3, 1);
      geo.lamps.push([x, y + 4]);
    };
    // The same lantern at street scale, for the lamp posts.
    const bigLantern = (g, P, x, y, col) => {
      px(g, x, y, INK, 1, 3); px(g, x - 2, y + 3, INK, 5, 1); px(g, x - 3, y + 4, INK, 7, 7); px(g, x - 2, y + 4, col, 5, 7); px(g, x - 2, y + 4, mix(col, '#ffffff', 0.3), 1, 7);
      px(g, x - 1, y + 5, P.lit ? '#ffe9a0' : mix(col, '#ffffff', 0.5), 3, 5); px(g, x, y + 6, P.lit ? '#fffbe0' : mix(col, '#ffffff', 0.7), 1, 3);
      px(g, x - 2, y + 11, INK, 5, 1); px(g, x, y + 12, INK, 1, 2); px(g, x, y + 14, '#ffd34a');
      geo.lamps.push([x, y + 7]);
    };
    // Broad free-standing mountain with a flat top and a level snow line (far away, hazy).
    function mountain(g, P, cx, base, Hm, R) {
      for (let dx = -R; dx <= R; dx++) {
        const u = Math.abs(dx) / R, flat = 0.15;
        const h = Math.round(u < flat ? Hm - (hash(dx >> 2, 91) % 3) : Hm * (1 - Math.pow((u - flat) / (1 - flat), 0.82)));
        if (h <= 0) continue;
        const x = cx + dx, shade = dx > R * 0.06;
        px(g, x, base - h, shade ? P.mtnD : P.mtn, 1, h);
        const cap = Math.round(h - Hm * 0.77 + Math.sin(dx * 0.5) * 3 + (hash(dx, 92) % 3));
        if (cap > 0) px(g, x, base - h, shade ? mix(P.mtnSnow, P.mtnD, 0.3) : P.mtnSnow, 1, cap);
      }
    }
    // Flat-topped acacia: a thin leaning trunk, limbs fanning out under one wide thin pad of leaves.
    function acacia(g, P, x, base, h, r) {
      const fh = Math.round(h * 0.5), fx = x + Math.round(Math.sin(1.5) * 2), top = base - h;
      for (let y = 0; y < fh; y++) { const tx = x + Math.round(Math.sin(y / fh * 1.5) * 2), tw = y < 3 ? 6 : y < 7 ? 4 : 3; px(g, tx - (tw >> 1) + 1, base - y, P.trunkA, tw, 1); if (y > 2 && y % 5 < 3) px(g, tx + 1, base - y, P.barkK, 1, 1); }
      for (const f of [-0.78, -0.32, 0.22, 0.72]) line(g, fx, base - fh, fx + Math.round(f * r), top + 6, P.trunkA, Math.abs(f) < 0.5 ? 2 : 1);
      [0.42, 0.74, 0.92, 1, 1, 0.97, 0.86, 0.62].forEach((f, j) => { const w = Math.round(r * f); px(g, fx - w, top + j, j < 2 ? P.leafL : j > 5 ? P.leafD : P.leaf, 2 * w + 1, 1); });
      px(g, fx - Math.round(r * 0.6), top - 1, P.leafL, Math.round(r * 0.4), 1); px(g, fx + Math.round(r * 0.05), top - 1, P.leafL, Math.round(r * 0.5), 1); px(g, fx + Math.round(r * 0.15), top - 2, P.leafL, Math.round(r * 0.25), 1);
      for (let q = -r + 2; q < r - 2; q += 2) {
        const hq = hash(q, x);
        if (hq % 3 === 0) px(g, fx + q, top + 2 + (hq >>> 4) % 2, P.leafL, 2, 1);
        if (hq % 4 === 1) px(g, fx + q, top + 4 + (hq >>> 6) % 2, P.leafD, 2, 1);
        if (Math.abs(q) < r * 0.6 && hq % 2) px(g, fx + q, top + 8, P.leafD, 2, 1);                       // ragged underside
      }
    }
    // Round mud hut under a thatch cone: a doorway an animal can walk through (a plank leaf standing open, a rolled reed
    // mat over it), a shuttered window, a painted zigzag band round the wall. Door and window glow after dark.
    function hut(g, c, cx, base, w) {
      const { P } = c, hw = w >> 1, wh = Math.max(25, Math.round(w * 0.56)), rh = Math.round(w * 0.56), top = base - wh, warm = P.lit ? '#ffc86a' : '#4a3226';
      px(g, cx - hw, top, P.mud, w, wh); px(g, cx - hw, top, P.mudL, 3, wh); px(g, cx + hw - 6, top, P.mudD, 6, wh);
      for (let n = 0; n < w; n++) px(g, cx - hw + 3 + (hash(n, cx) % (w - 11)), top + 7 + (hash(n, cx + 1) % (wh - 17)), hash(n, 3) % 2 ? P.mudL : P.mudD, 2, 1);   // daub
      px(g, cx - hw, base - 9, P.paint, w, 1); px(g, cx - hw, base - 3, P.paint, w, 1);
      for (let x = cx - hw; x < cx + hw; x++) { const q = (x - cx + 66) % 6; px(g, x, base - 5 - (q < 3 ? q : 5 - q), P.paint); }
      px(g, cx - hw, base - 1, P.mudD, w, 1);
      const dl = cx - (w > 42 ? 13 : 10), dh = 21;                                                        // doorway 10 × 21
      px(g, dl - 1, base - dh - 1, P.barkK, 12, dh + 1); px(g, dl, base - dh - 2, P.barkK, 10, 1); px(g, dl, base - dh, warm, 10, dh);
      px(g, dl, base - dh, P.thatchD, 10, 3); px(g, dl, base - dh + 1, P.thatch, 10, 1); px(g, dl + 2, base - dh, P.barkK, 1, 3); px(g, dl + 7, base - dh, P.barkK, 1, 3);
      px(g, dl, base - dh + 3, P.trunkA, 4, dh - 3); px(g, dl + 1, base - dh + 3, P.bark, 1, dh - 3); px(g, dl + 3, base - dh + 3, P.barkK, 1, dh - 3); px(g, dl, base - 12, P.barkK, 3, 1); px(g, dl, base - 5, P.barkK, 3, 1);
      px(g, dl - 2, base - 1, P.rock, 14, 1);
      const wl = dl + 16, wy = top + 7;                                                                   // window 7 × 9 with one shutter
      if (wl + 9 < cx + hw - 2) {
        px(g, wl - 1, wy - 1, P.barkK, 9, 11); px(g, wl, wy, warm, 7, 9); px(g, wl + 3, wy, P.barkK, 1, 9); px(g, wl, wy + 4, P.barkK, 7, 1);
        px(g, wl + 8, wy - 1, P.trunkA, 3, 11); px(g, wl + 8, wy + 2, P.barkK, 3, 1); px(g, wl + 8, wy + 6, P.barkK, 3, 1); px(g, wl - 2, wy + 10, P.mudL, 13, 1);
      }
      for (let r = 0; r < rh; r++) {
        const w2 = Math.round(1 + (hw + 4) * Math.pow((r + 1) / rh, 0.85)), y = top - rh + r + 3, cut = Math.round(w2 * 0.35);
        px(g, cx - w2, y, r % 5 === 4 ? P.thatchD : P.thatch, 2 * w2 + 1, 1);
        if (r % 5 !== 4) { px(g, cx - w2, y, P.thatchL, Math.max(1, Math.round(w2 * 0.3)), 1); px(g, cx + cut, y, P.thatchD, w2 - cut + 1, 1); }
        if (r > 3 && r % 5 !== 4) for (let x = cx - w2 + 2 + (hash(r, cx) % 4); x < cx + cut; x += 5) px(g, x, y, P.thatchD);   // straw
      }
      for (let x = cx - hw - 4; x <= cx + hw + 4; x += 2) px(g, x, top + 3, P.thatchD, 1, 1 + (hash(x, cx) % 3));   // straw ends under the eave
      px(g, cx - 2, top - rh, P.thatchD, 5, 4); px(g, cx - 1, top - rh - 3, P.thatchD, 3, 3); px(g, cx, top - rh - 5, P.barkK, 1, 2);
    }
    function mound(g, P, x, base, h) {   // termite mound: a lumpy red-earth spire with a smaller one at its side
      for (const [dx, hh, s] of [[Math.round(h / 4), Math.round(h * 0.55), 0.7], [0, h, 1]]) for (let y = 0; y < hh; y++) {
        const w = Math.round((1 + 3.6 * Math.pow(1 - y / hh, 0.7)) * s * Math.max(1, h / 20) + (hash(y >> 1, x + dx) % 2));
        px(g, x + dx - w, base - 1 - y, P.mound, 2 * w, 1); px(g, x + dx + (w >> 1), base - 1 - y, P.moundD, w - (w >> 1), 1); if (w > 2) px(g, x + dx - w, base - 1 - y, P.moundL, 1 + (h > 20 ? 1 : 0), 1); if (h > 20 && hash(y, x + dx + 5) % 6 === 0) px(g, x + dx - (w >> 1), base - 1 - y, P.moundD, 2, 1);
      }
    }
    const bush = (g, P, x, base, r = 7) => { disc(g, x, base - r, r, P.leaf); disc(g, x + r, base - r + 1, r - 1, P.leafD); px(g, x - r + 1, base - 2 * r + 1, P.leafL, r, 1); px(g, x - r, base - 1, P.leafD, 3 * r, 1); };
    const tuft = (g, P, x, base, hq) => { px(g, x, base - 3 - (hq % 4), hq % 5 ? P.tuft : P.tuftG, 1, 4 + (hq % 4)); px(g, x + 1, base - 1 - ((hq >>> 3) % 2), P.tuftL, 1, 2); if (hq % 3 === 0) px(g, x - 1, base - 1, P.tuft, 1, 2); };

    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c, top = GROUND - 38;
      geo.lamps = []; geo.fire = null; geo.water = null;
      mountain(g, P, CX + 85, top, 106, 176);
      const hills = ridge(g, c, top, 30, P.hill, 3.7);
      for (let u = -W; u < W; u += 3) { const x = CX + u; if (x >= 0 && x < W && hash(u, 15) % 4 === 0) px(g, x, hills[x] + 3 + (hash(u, 16) % 12), P.hillD, 3, 1); }
      // the plain: three bands of grass, paler with distance, dithered where they meet
      px(g, 0, top, P.plainF, W, 12); px(g, 0, top + 12, P.plain, W, 14); px(g, 0, top + 26, P.plainN, W, 12);
      for (let x = CX % 2; x < W; x += 2) { px(g, x, top + 11, P.plain); px(g, x + 1, top + 12, P.plainF); px(g, x, top + 25, P.plainN); px(g, x + 1, top + 26, P.plain); }
      for (let u = -W; u < W; u += 2) {
        const x = CX + u, hq = hash(u, 3); if (x < 0 || x >= W || hq % 4) continue;
        const y = top + 2 + ((hq >>> 5) % 34), nearer = y > top + 14;
        px(g, x, y, (hq >>> 9) % 3 ? P.tuft : P.tuftL, nearer ? 2 : 1, 1); if (nearer && (hq >>> 12) % 2) px(g, x, y - 1, P.tuft, 1, 1);
      }
      for (let u = -W; u < W; u += 41) {                                                               // little acacias along the horizon
        const x = CX + u + (hash(u, 21) % 17); if (x < 6 || x >= W - 6 || hash(u, 22) % 3 === 0) continue;
        const y = top + 1 + (hash(u, 23) % 4), s = 4 + (hash(u, 24) % 3);
        px(g, x, y - 6, P.farTree, 1, 6); px(g, x - s, y - 8, P.farTree, 2 * s + 1, 2); px(g, x - s + 2, y - 9, P.farTree, 2 * s - 3, 1);
      }
      // the waterhole, giraffes come down to it
      const wc = { cx: CX + 132, cy: top + 20, rx: 38, ry: 7 };
      for (let dy = -wc.ry; dy <= wc.ry; dy++) {
        const w = Math.round(wc.rx * Math.sqrt(1 - Math.pow(dy / (wc.ry + 0.5), 2)));
        px(g, wc.cx - w - 2, wc.cy + dy, P.mudRim, 2 * w + 5, 1); px(g, wc.cx - w, wc.cy + dy, dy < -3 ? P.waterD : P.water, 2 * w + 1, 1);
      }
      for (let q = 0; q < 7; q++) px(g, wc.cx - 26 + q * 8 + (hash(q, 41) % 4), wc.cy - 3 + (hash(q, 42) % 7), P.waterL, 4 + (hash(q, 43) % 4), 1);
      for (let q = 0; q < 6; q++) { const x = wc.cx + 22 + q * 3, y = wc.cy + 3 - (q > 3 ? q - 3 : 0); px(g, x, y - 5 - (hash(q, 44) % 3), P.reed, 1, 6 + (hash(q, 44) % 3)); if (q % 2) px(g, x, y - 7 - (hash(q, 44) % 3), P.trunkA, 1, 2); }
      geo.water = wc;
      stamp(g, GIRAFFE, CX + 150, top - 8, P.beast); stamp(g, GIRAFFE, CX + 168, top - 4, P.beast, true);
      for (let u = 250; u < W; u += 230) {                                                              // more herds further out on wide screens
        for (const s of [-1, 1]) {
          const x = CX + s * (u + (hash(u, s + 31) % 60)), kind = hash(u, s + 33) % 2;
          if (kind) { stamp(g, ELEPHANT, x, top - 2, P.beast, s < 0); stamp(g, ELEPHANT.slice(3), x + (s < 0 ? 16 : -10), top + 3, P.beast, s < 0); }
          else { stamp(g, GIRAFFE, x, top - 9, P.beast, s > 0); stamp(g, GIRAFFE, x + 15, top - 6, P.beast, s > 0); }
        }
      }
    }
    const rock = (g, P, x, base) => { px(g, x, base - 5, P.rock, 12, 5); px(g, x + 2, base - 7, P.rock, 7, 2); px(g, x + 1, base - 6, mix(P.rock, '#ffffff', 0.25), 5, 1); px(g, x + 8, base - 4, P.moundD, 4, 4); px(g, x, base - 1, P.moundD, 12, 1); };
    function drawNear(g, c) {
      const { P, GROUND, CX, W } = c;
      acacia(g, P, CX - 196, GROUND - 2, 60, 30); hut(g, c, CX - 161, GROUND - 4, 38); hut(g, c, CX - 108, GROUND - 1, 46);
      mound(g, P, CX + 66, GROUND, 30); acacia(g, P, CX + 98, GROUND - 3, 56, 27); bush(g, P, CX + 178, GROUND - 1);
      // a painted board on two posts by the path
      { const x = CX + 150, str = 'SAFARI', sw = tinyW(str) + 6; px(g, x + 2, GROUND - 24, P.trunkA, 2, 24); px(g, x + sw - 4, GROUND - 24, P.trunkA, 2, 24); tsign(g, x, GROUND - 23, str, P.d('#f4ecd8', '#8a80a0'), INK, P.barkK); px(g, x + 1, GROUND - 13, P.barkK, sw - 2, 1); }
      row(c, { start: 214, margin: 90, key: (s, i) => s * 91 + i * 5 + 3, w: (k) => (hash(k, 3) % 6 === 2 ? 96 : 56 + (hash(k, 1) % 30)), gap: (k) => 6 + (hash(k, 2) % 14) }, (left, w, k) => {
        const kind = hash(k, 3) % 6, mid = left + (w >> 1);
        if (kind < 2) acacia(g, P, mid, GROUND - (hash(k, 4) % 5), 48 + (hash(k, 5) % 18), 24 + (hash(k, 6) % 9));
        else if (kind === 2) { hut(g, c, mid - 26, GROUND - 4, 38); hut(g, c, mid + 22, GROUND - 1, 46); }
        else if (kind === 3) { mound(g, P, mid - 12, GROUND, 24 + (hash(k, 4) % 11)); bush(g, P, mid + 10, GROUND - 1); }
        else if (kind === 4) { acacia(g, P, mid + 8, GROUND - 4, 46, 22); mound(g, P, mid - 18, GROUND, 22); }
        else { bush(g, P, mid - 12, GROUND - 2, 6); rock(g, P, mid + 6, GROUND); }
      });
      // the camp by the huts: a ring of stones, crossed logs (the flames are drawn in anim), a stump to sit on
      const fx = CX - 67, fy = GROUND - 1;
      px(g, fx - 8, fy - 2, P.rock, 17, 3); for (const dx of [-8, -3, 2, 6]) { px(g, fx + dx, fy - 3, P.rock, 3, 1); px(g, fx + dx, fy - 3, mix(P.rock, '#ffffff', 0.25), 1, 1); } px(g, fx - 8, fy, P.moundD, 17, 1);
      line(g, fx - 6, fy - 3, fx + 3, fy - 7, P.barkK, 3); line(g, fx - 5, fy - 7, fx + 4, fy - 3, P.trunkA, 3);
      px(g, fx - 19, fy - 6, P.trunkA, 8, 7); px(g, fx - 19, fy - 7, P.barkL, 8, 2); px(g, fx - 17, fy - 7, P.trunkA, 3, 1); px(g, fx - 13, fy - 4, P.barkK, 2, 5);
      geo.fire = { x: fx, y: fy - 6 };
      for (let u = -W; u < W; u += 3) {                                                                 // long grass along the foot of everything
        const x = CX + u, hq = hash(u, 7); if (x < 0 || x >= W || hq % 3 || (Math.abs(u) < 22)) continue;
        tuft(g, P, x, GROUND + 1, hq >>> 4);
      }
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c;
      return streetBase(g, c, { centre: 'none', lanes: false, kerb: P.roadD, furniture(g2, cc) {
        // a trodden earth path instead of paving, a dirt track with wheel ruts, pebbles and grass at its edges
        px(g2, 0, GROUND, P.walk, W, 6);
        for (let u = -W; u < W; u += 2) { const x = CX + u, hq = hash(u, 51); if (x >= 0 && x < W && hq % 5 === 0) px(g2, x, GROUND + 1 + ((hq >>> 4) % 5), (hq >>> 8) % 2 ? P.walkD : P.walkL, 2, 1); }
        for (const ly of [GROUND + LANE1, GROUND + LANE2]) for (const ry of [ly - 6, ly + 2]) for (let u = -W; u < W; u += 4) {   // ruts on the two wheel lines
          const x = CX + u, hq = hash(u, ry); if (x >= 0 && x < W && hq % 6) { px(g2, x, ry + ((hq >>> 5) % 9 === 0 ? 1 : 0), P.roadD, 4, 3); if ((hq >>> 9) % 4 === 0) px(g2, x, ry - 1, P.roadL, 3, 1); }
        }
        for (let u = -W; u < W; u += 3) {
          const x = CX + u, hq = hash(u, 53); if (x < 0 || x >= W) continue;
          if (hq % 7 === 0) px(g2, x, GROUND + 9 + ((hq >>> 4) % (H - GROUND - 11)), (hq >>> 9) % 3 ? P.roadL : P.rock, (hq >>> 12) % 2 + 1, 1);
          if (hq % 9 === 1 && Math.abs(u) > 34) tuft(g2, P, x, GROUND + 9, hq >>> 6);
          if (hq % 5 === 2) px(g2, x, H - 1 - ((hq >>> 6) % 2), P.tuft, 1, 2);
        }
        // the crossing is a row of flat stepping stones: cut the engine's stripes into slabs
        for (let q = -4; q <= 4; q++) for (let y = GROUND + 8 + ((q + 4) % 2) * 3; y < H - 2; y += 8) px(g2, CX + q * 7 - 2, y, P.road, 4, 2);
        lamps(g2, cc, (gg, c2, x) => {   // wooden posts; the lantern's glow comes from anim
          px(gg, x, GROUND - 40, P.trunkA, 3, 40); px(gg, x, GROUND - 40, P.barkK, 1, 40); px(gg, x - 1, GROUND - 3, P.trunkA, 5, 3); px(gg, x, GROUND - 39, P.trunkA, 11, 2);
          line(gg, x + 3, GROUND - 32, x + 8, GROUND - 37, P.trunkA); px(gg, x - 1, GROUND - 41, P.barkK, 5, 1);
          bigLantern(gg, P, x + 9, GROUND - 37, '#e8562a');
        }, 130, 135);
      } });
    }
    // The office is the baobab: a bottle trunk (fat belly, narrower shoulders, flared roots) with a window on every floor,
    // and on top a small crown of stubby limbs that fork twice and end in tufts of leaves. Returns the tower contract.
    function baobab(g, c) {
      const { P, GROUND, CX, W } = c, sp = c.species || 'cat', TH = 178, yT = GROUND - TH, k = Math.min(1, ((W >> 1) - 6) / 84);
      const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const hwAt = (y) => { const u = (GROUND - y) / TH; return Math.round(29 + 17 * (1 - sm(0.42, 0.97, u)) - 4 * (1 - sm(0, 0.3, u)) + (u < 0.08 ? Math.pow(1 - u / 0.08, 2) * 9 : 0)); };   // narrow shoulders, fat belly, a waist above the roots
      // crown: every limb is a run of dabs that thin towards the tip; hooks = where lanterns hang from the two side limbs
      const pts = [], tips = [], hooks = [];
      const grow = (x, y, a, len, r, d, n) => {
        for (let s = 0; s < len; s++) {
          const rr = r * (1 - 0.5 * s / len); pts.push([x, y, rr]);
          if (d === 0 && (n === 1 || n === 41) && (s === Math.round(len * 0.45) || s === Math.round(len * 0.85))) hooks.push([Math.round(x), Math.round(y + rr)]);
          a *= 0.985; x += Math.sin(a); y -= Math.cos(a);                                               // limbs bend up as they go
        }
        if (d === 2) { tips.push([Math.round(x), Math.round(y)]); return; }
        const j = (hash(n, d + 60) % 5) / 14;
        grow(x, y, a - 0.5 - j, len * 0.52, r * 0.5, d + 1, n * 2 + 1); grow(x, y, a + 0.42 + j, len * 0.56, r * 0.5, d + 1, n * 2 + 2);
      };
      [[-24, -1.25, 30], [-15, -0.72, 35], [-5, -0.22, 38], [6, 0.26, 37], [16, 0.75, 35], [24, 1.28, 29]].forEach(([dx, a, len], i) => grow(CX + dx, yT + 5, a, len * k, 5, 0, i * 8 + 1));
      const dab = (x, y, r, col) => { if (r < 0.9) px(g, x, y, col); else if (r < 1.6) px(g, x, y, col, 2, 2); else disc(g, Math.round(x), Math.round(y), Math.round(r), col); };
      for (const [x, y, r] of pts) if (r >= 1.3) dab(x, y, r + 1, P.barkK);
      for (const [x, y, r] of pts) dab(x, y, r, r < 1.3 ? P.barkD : P.bark);
      for (const [x, y, r] of pts) if (r >= 2) dab(x + r * 0.35, y + r * 0.35, r * 0.55, P.barkD);
      for (const [x, y, r] of pts) if (r >= 2) dab(x - r * 0.35, y - r * 0.35, r * 0.45, P.barkL);
      for (const [x, y] of tips) { px(g, x - 2, y - 3, P.leafL, 5, 1); px(g, x - 4, y - 2, P.leaf, 9, 2); px(g, x - 4, y - 2, P.leafL, 3, 1); px(g, x - 3, y, P.leafD, 7, 1); }
      // trunk: lit from the left, smooth bark with a few long grooves and wrinkles
      for (let y = yT - 5; y < GROUND; y++) {
        const hw = y < yT ? hwAt(yT) - Math.round(Math.pow(yT - y, 2) * 0.3) : hwAt(y), lw = Math.round(hw * 0.3) + (y % 2) * 2, dw = Math.round(hw * 0.34) - (y % 2) * 2;
        px(g, CX - hw, y, P.bark, 2 * hw, 1); px(g, CX - hw, y, P.barkL, lw, 1); px(g, CX + hw - dw, y, P.barkD, dw, 1);
        px(g, CX - hw - 1, y, P.barkK); px(g, CX + hw, y, P.barkK);
      }
      [-0.62, -0.3, 0.08, 0.42, 0.72].forEach((f, q) => {
        for (let y = yT + 2; y < GROUND - 2; y++) { if (hash(y >> 3, q + 20) % 5 === 0) continue; px(g, CX + Math.round(f * hwAt(y) + Math.sin(y * 0.07 + q * 2) * 1.5), y, f < -0.4 ? P.bark : f > 0.35 ? P.barkS : P.barkD); }
      });
      for (let n = 0; n < 30; n++) { const y = yT + 4 + (hash(n, 81) % (TH - 12)), hw = hwAt(y) - 8, x = CX - hw + (hash(n, 82) % (2 * hw)); px(g, x, y, x < CX - hw * 0.4 ? P.bark : x > CX + hw * 0.3 ? P.barkS : P.barkD, 3 + (hash(n, 83) % 4), 1); }
      // roots spreading at the foot
      for (const s of [-1, 1]) for (const [d, h] of [[3, 5], [8, 3]]) { const x = CX + s * (hwAt(GROUND - 1) + d) - 3; px(g, x, GROUND - h, s < 0 ? P.barkL : P.barkD, 6, h); px(g, x, GROUND - h - 1, P.barkK, 6, 1); px(g, s < 0 ? x - 1 : x + 6, GROUND - h, P.barkK, 1, h); }
      // windows: a row on every floor, as many as the trunk is wide there; each floor fills from the middle out
      const slots = [], ww = 8, wh = 6, grid = [];
      for (let y = yT + 34; y <= GROUND - 50; y += 13) {
        const n = clamp(Math.floor((2 * (hwAt(y) - 5) + 4) / 12), 3, 6), x0 = CX - ((n * 12 - 4) >> 1);
        for (let q = 0; q < n; q++) grid.push([x0 + q * 12, y, Math.abs(q - (n - 1) / 2)]);
      }
      grid.sort((a, b2) => a[1] - b2[1] || a[2] - b2[2]);
      for (const [x, y] of grid) {
        px(g, x - 1, y - 1, P.barkK, ww + 2, wh + 2); px(g, x, y - 2, P.barkK, ww, 1);                   // arched hollow
        px(g, x - 2, y + wh + 1, P.barkL, ww + 4, 1); px(g, x - 1, y + wh + 2, P.barkS, ww + 2, 1);       // sill
        slots.push({ x, y, w: ww, h: wh });
      }
      // the door between the roots, under a thatch awning on two posts, a lantern each side
      const dc = P.d('#2f8a86', '#1f5a66'), dg = P.lit ? '#ffe08a' : '#cfe3f5';
      px(g, CX - 10, GROUND - 24, INK, 20, 24); px(g, CX - 8, GROUND - 26, INK, 16, 2); px(g, CX - 6, GROUND - 27, INK, 12, 1);
      px(g, CX - 8, GROUND - 23, dc, 16, 23); px(g, CX - 6, GROUND - 25, dc, 12, 2); px(g, CX - 1, GROUND - 25, INK, 2, 25);
      px(g, CX - 6, GROUND - 20, dg, 4, 5); px(g, CX + 2, GROUND - 20, dg, 4, 5); px(g, CX - 3, GROUND - 11, '#ffd34a'); px(g, CX + 2, GROUND - 11, '#ffd34a');
      for (const s of [-1, 1]) px(g, CX + s * 17 - (s > 0 ? 1 : 0), GROUND - 30, P.trunkA, 2, 30);
      for (let r = 0; r < 6; r++) { px(g, CX - 10 - r * 2, GROUND - 36 + r, r % 2 ? P.thatchD : P.thatch, 20 + r * 4, 1); px(g, CX - 10 - r * 2, GROUND - 36 + r, P.thatchL, 3, 1); }
      for (let x = CX - 20; x < CX + 20; x += 2) px(g, x, GROUND - 30, P.thatchD, 1, 1 + (hash(x, 9) % 2));
      for (const s of [-1, 1]) lantern(g, P, CX + s * 13, GROUND - 30, '#f4a030');
      const door = { x: CX, y: GROUND - 23 };
      // the name board hangs high on the trunk; the cast's ears sit on it
      const crown = CROWN[sp] || CROWN.cat, bw = tinyW(crown) + 8, by = yT + 13, bl = CX - (bw >> 1);
      if (sp === 'dog') { for (const s of [-1, 1]) { const x = s < 0 ? bl - 4 : bl + bw; px(g, x, by - 1, INK, 4, 11); px(g, x + (s < 0 ? 1 : 0), by, '#a8683a', 3, 9); px(g, x + (s < 0 ? 0 : 3), by + 8, INK, 1, 2); } }
      else if (sp === 'dino') { for (const dx of [-12, 0, 12]) { tri(g, CX + dx, by - 6, 6, INK); tri(g, CX + dx, by - 4, 4, '#f2864a'); } }
      else if (sp === 'ocean') { for (let r = 0; r < 7; r++) px(g, CX + 4 - r, by - 7 + r, r > 1 ? '#7f95a8' : INK, r + 2, 1); }
      else if (sp === 'zoo' || sp === 'toy') { for (const s of [-1, 1]) { disc(g, CX + s * ((bw >> 1) - 6), by - 2, 4, INK); disc(g, CX + s * ((bw >> 1) - 6), by - 2, 2, '#d2ad84'); } }
      else { for (const s of [-1, 1]) { tri(g, CX + s * ((bw >> 1) - 6), by - 6, 6, INK); tri(g, CX + s * ((bw >> 1) - 6), by - 3, 3, '#f2a6b8'); } }
      px(g, bl, by, INK, bw, 11); px(g, bl + 1, by + 1, '#ffcf3f', bw - 2, 9);
      for (let q = bl + 2; q < bl + bw - 2; q += 3) { px(g, q, by + 1, '#fff3b0'); px(g, q + 1, by + 9, '#e0a820'); }
      tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK);
      // a woven banner with the name hangs from a stub of a branch on the left
      const chars = [...(c.blade || 'MEOW')], bx = CX - 61, bt = GROUND - 148, bh = chars.length * 13 + 5, sx = CX - hwAt(bt - 3);
      for (let q = 0; q < 30; q++) { const x = sx + 3 - q, y = bt - 5 - Math.round(q * 0.18), r = q < 22 ? 2 : 1; px(g, x, y - r - 1, P.barkK, 1, 2 * r + 3); px(g, x, y - r, q % 2 ? P.bark : P.barkL, 1, r + 1); px(g, x, y + 1, P.barkD, 1, r); }
      px(g, sx - 31, bt - 13, P.leafL, 6, 1); px(g, sx - 33, bt - 12, P.leaf, 10, 2); px(g, sx - 32, bt - 10, P.leafD, 7, 1);
      px(g, bx + 3, bt - 6, INK, 1, 6); px(g, bx + 11, bt - 7, INK, 1, 7);
      px(g, bx, bt, INK, 15, bh); px(g, bx + 1, bt + 1, '#c8472d', 13, bh - 2); px(g, bx + 4, bt + bh, INK, 7, 2); px(g, bx + 6, bt + bh + 2, INK, 3, 1); px(g, bx + 5, bt + bh, '#c8472d', 5, 1);
      for (let q = bt + 2; q < bt + bh - 2; q += 2) { px(g, bx + 1, q + ((q >> 1) % 2), '#ffd34a'); px(g, bx + 13, q + ((q >> 1) % 2), '#ffd34a'); }
      chars.forEach((ch, i) => text(g, ch, bx + 8, bt + 4 + i * 13, '#fff3d0', { align: 'c' }));
      // lanterns strung under the side limbs
      hooks.forEach(([x, y], i) => lantern(g, P, x, y, ['#e8562a', '#f4c430', '#f4c430', '#e8562a'][i % 4]));
      for (let x = CX - 62; x <= CX + 62; x += 3) { const hq = hash(x, 77); if (Math.abs(x - CX) > 20 && hq % 2) tuft(g, P, x, GROUND + 1, hq >>> 3); }   // grass round the foot
      geo.city = g.canvas;                                                                              // anim cuts the low sun to the scenery's outline with it
      const xs = tips.map((p) => p[0]), top = Math.min(...tips.map((p) => p[1])) - 5, x0 = Math.min(bx, ...xs) - 6, x1 = Math.max(CX + 52, ...xs) + 6;
      return { box: { x: x0, y: top, w: x1 - x0, h: GROUND - top }, door, slots, beacon: { x: -9, y: -9 } };
    }
    // A big sun when it stands low. The engine's own sun is small; this one is painted over it at the same spot, then
    // everything that stands in front of it (taken from the finished city layer) is cut back out.
    function lowSun(g, c) {
      if (!geo.city || ['overcast', 'rain', 'thunder'].includes(c.cat)) return;
      const info = timeOfDay(Date.now()), s = Math.sin(Math.PI * info.p);
      if (info.body !== 'sun' || s > 0.3) return;
      const { W, GROUND } = c, horizon = GROUND - 30, peak = Math.max(18, GROUND - 300);
      const x = Math.round(W * 0.06 + info.p * W * 0.88), y = Math.round(horizon - s * (horizon - peak)), r = Math.round(21 - 32 * s), R = r + 9, n = 2 * R + 1;
      sunC = sunC || document.createElement('canvas'); sunC.width = sunC.height = n;
      const sg = sunC.getContext('2d');
      sg.globalAlpha = 0.16; disc(sg, R, R, r + 8, '#ffb060'); sg.globalAlpha = 0.3; disc(sg, R, R, r + 3, '#ffb060'); sg.globalAlpha = 1;
      disc(sg, R, R, r, '#ff8a3a'); disc(sg, R, R - 1, r - 3, '#ffa648'); disc(sg, R - 2, R - 3, r >> 1, '#ffc870');
      for (let q = 2; q < r; q += 4) px(sg, R - r, R + q, '#f0703a', 2 * r + 1, 1);                       // haze bars across the lower half
      sg.globalCompositeOperation = 'destination-out'; sg.drawImage(geo.city, x - R, y - R, n, n, 0, 0, n, n);
      g.drawImage(sunC, x - R, y - R);
    }
    function anim(g, c, t) {
      const { P, GROUND, CX, W } = c, lit = P.lit, dark = c.P.light === 'night', tick = reducedMotion ? 0 : Math.floor(t * 6);
      lowSun(g, c);
      if (lit) geo.lamps.forEach(([x, y], i) => {                                                       // lanterns flicker
        const f = hash(i, tick) % 5; g.fillStyle = f ? '#ffc86a2c' : '#ffc86a18'; g.fillRect(x - 3, y - 3, 7, 8); g.fillRect(x - 5, y - 1, 11, 4);
        px(g, x, y, f ? '#fff3b0' : '#ffc050', 1, 2);
      });
      if (geo.fire) {
        const { x, y } = geo.fire;
        if (lit) {                                                                                      // the campfire burns from dusk to dawn
          g.globalAlpha = dark ? 0.1 : 0.06; disc(g, x, y - 4, 30 + (tick % 2), '#ffb050'); g.globalAlpha = dark ? 0.16 : 0.1; disc(g, x, y - 4, 16, '#ffb050'); g.globalAlpha = 1;
          [3, 6, 8, 11, 9, 6, 3].forEach((h0, i) => {
            const h = h0 + (hash(i, tick) % 4), fx = x - 4 + i;
            px(g, fx, y + 2 - h, '#e8562a', 1, h + 1); if (h > 3) px(g, fx, y + 5 - h, '#ff9a3a', 1, h - 2); if (h > 6) px(g, fx, y + 8 - h, '#ffe07a', 1, h - 5);
          });
          if (!reducedMotion) for (let q = 0; q < 3; q++) { const ph = (t * 0.9 + q / 3) % 1; if (hash(q, Math.floor(t * 0.9 + q / 3)) % 2) px(g, x - 3 + (hash(q, Math.floor(t * 0.9 + q / 3) + 5) % 7) + Math.round(Math.sin(ph * 6 + q) * 2), y - 8 - Math.round(ph * 18), ph < 0.5 ? '#ffd34a' : '#e8562a'); }
        } else for (let q = 0; q < 3; q++) {                                                            // by day only a thread of smoke
          const ph = reducedMotion ? q / 3 : (t * 0.35 + q / 3) % 1; g.globalAlpha = 0.5 * (1 - ph); px(g, x + Math.round(Math.sin(ph * 5 + q) * 2), y - 3 - Math.round(ph * 22), '#f4f0e8', 3, 2); g.globalAlpha = 1;
        }
      }
      if (geo.water && !reducedMotion) for (let q = 0; q < 4; q++) {                                    // light moving on the waterhole
        const { cx, cy, rx, ry } = geo.water, hq = hash(q, Math.floor(t * 1.3 + q * 0.4)), dy = (hq % (2 * ry - 3)) - ry + 2, w = Math.round(rx * Math.sqrt(1 - Math.pow(dy / (ry + 0.5), 2))) - 5;
        if (w > 2) px(g, cx - w + ((hq >>> 6) % (2 * w)), cy + dy, P.waterL, 3, 1);
      }
      if (dark && !reducedMotion) for (let i = 0; i < Math.round(W / 40); i++) {                         // fireflies over the grass
        if (hash(i, Math.floor(t * 1.5 + i * 0.3)) % 3 === 0) continue;
        const x = (hash(i, 71) % W) + Math.round(Math.sin(t * 0.5 + i) * 5), y = GROUND - 5 - (hash(i, 72) % 34) + Math.round(Math.cos(t * 0.7 + i * 2) * 3);
        if (Math.abs(x - CX) > 50) px(g, x, y, '#e4ff8a');
      }
      if (!dark && !reducedMotion) {                                                                    // a flight of birds crossing now and then, never in front of the tree
        const span = W + 500, bx = ((t * 9) % span) - 40, by = GROUND - 212;
        for (let q = 0; q < 5; q++) {
          const x = Math.round(bx - Math.abs(q - 2) * 7), y = by + (q - 2) * 4 + Math.round(Math.sin(t * 0.6) * 4), up = Math.floor(t * 3 + q) % 2;
          if (x < 0 || x >= W || Math.abs(x - CX) < 90) continue;
          px(g, x, y, P.bird, 2, 1); px(g, x - 2, y - (up ? 1 : -1), P.bird, 2, 1); px(g, x + 2, y - (up ? 1 : -1), P.bird, 2, 1);
        }
      }
    }
    // Safari traffic, drawn at the animals' scale (1.5× the first set): open jeeps with a canvas top and a spare wheel,
    // a zebra-striped game-drive van with a pop-up roof, a bus with luggage on the roof.
    const TYRE = '#1e1e24', HUB = '#8a8a94';
    const jeep = (body, top) => ({ w: 54, h: 31, draw(g, nt) {                                            // open sides under a canvas top: the driver and a guest
      const dk = mix(body, '#000000', 0.3), lt = mix(body, '#ffffff', 0.25), bar = mix(body, '#000000', 0.5), k = seedOf(body);
      px(g, 5, 0, top, 38, 4); px(g, 5, 0, mix(top, '#ffffff', 0.35), 38, 1); px(g, 4, 1, top, 1, 3); px(g, 5, 4, mix(top, '#000000', 0.25), 38, 1);
      for (let q = 7; q < 42; q += 5) px(g, q, 5, top, 3, 1);                                              // scalloped edge of the canvas
      px(g, 6, 5, bar, 2, 11); px(g, 23, 5, bar, 1, 11); px(g, 40, 5, bar, 2, 11); px(g, 42, 7, winC(nt), 2, 9);
      animal(g, 27, 6, k, 2); animal(g, 10, 6, k + 3, 2); px(g, 38, 11, bar, 1, 5);
      px(g, 1, 16, body, 52, 11); px(g, 43, 14, body, 10, 2); px(g, 53, 16, dk, 1, 11); px(g, 1, 27, dk, 52, 1); px(g, 2, 16, lt, 41, 1); px(g, 43, 14, lt, 9, 1);
      px(g, 23, 17, dk, 1, 10); px(g, 40, 17, dk, 1, 10); px(g, 34, 20, bar, 4, 1); px(g, 17, 20, bar, 4, 1); px(g, 5, 19, lt, 10, 1);   // door seams, handles
      px(g, 44, 18, dk, 7, 1); px(g, 44, 20, dk, 7, 1); px(g, 44, 22, dk, 7, 1);                           // bonnet vents
      px(g, 0, 11, TYRE, 4, 13); px(g, 0, 15, HUB, 3, 5); px(g, 0, 16, '#4a4a54', 1, 3);                  // spare wheel on the back
      arch(g, 7, 22, body); arch(g, 38, 22, body);
      px(g, 51, 26, HUB, 3, 2); px(g, 0, 26, HUB, 2, 2); lights(g, 54, 17, nt, 4);
    } });
    const zebraVan = { w: 62, h: 37, draw(g, nt) {                                                        // a guest looks out under the pop-up roof
      const body = '#f4f0e4', ink = '#2a2a33', trim = '#d8ccb0', gl = winC(nt);
      px(g, 12, 0, trim, 30, 3); px(g, 12, 0, '#f4ecd8', 30, 1); px(g, 13, 3, ink, 1, 10); px(g, 40, 3, ink, 1, 10);
      animal(g, 23, 3, 4, 0);
      px(g, 0, 13, body, 48, 21); px(g, 48, 15, body, 3, 4); px(g, 51, 17, body, 4, 2); px(g, 48, 19, body, 14, 15); px(g, 0, 13, trim, 48, 1); px(g, 0, 33, '#a8a090', 62, 1);
      for (let q = 4, i = 0; q < 40; q += 14, i++) { px(g, q - 1, 15, ink, 14, 14); px(g, q, 16, gl, 12, 12); shine(g, q + 1, 16, nt); animal(g, q + 1 + (i === 2 ? 1 : 0), 16, 1 + i * 3, 2); }
      px(g, 45, 15, ink, 1, 14); px(g, 46, 16, gl, 3, 12); px(g, 49, 18, gl, 2, 10); px(g, 51, 20, gl, 2, 8);
      for (let q = 1; q < 58; q += 7) { px(g, q, 29, ink, 3, 2); px(g, q + 1, 31, ink, 3, 2); if (q % 14 === 1) px(g, q + 4, 29, ink, 2, 1); }   // zebra stripes
      px(g, 55, 21, ink, 4, 1); px(g, 54, 23, ink, 5, 1); px(g, 56, 25, ink, 4, 1); px(g, 31, 29, ink, 1, 4);
      arch(g, 8, 28, body); arch(g, 44, 28, body);
      px(g, 60, 30, HUB, 2, 3); px(g, 0, 30, HUB, 1, 3); lights(g, 62, 25, nt, 4);
    } };
    const safariBus = { w: 90, h: 48, draw(g, nt) {                                                       // the kit bus under a roof rack
      g.save(); g.translate(0, 6); VEH.bus('#e0a83a', '#3f8a5a', 40).draw(g, nt); g.restore();
      px(g, 8, 5, '#5a3a26', 66, 1); for (const q of [8, 30, 52, 73]) px(g, q, 5, '#5a3a26', 1, 2);
      px(g, 12, 0, '#c8472d', 12, 5); px(g, 12, 0, '#e86a4a', 12, 1); px(g, 17, 0, '#8a2a1e', 2, 5); px(g, 27, 1, '#3a6ab0', 11, 4); px(g, 27, 1, '#5a8ad0', 11, 1);
      px(g, 42, 3, '#e8dcc0', 14, 2); px(g, 42, 2, '#f4ecd8', 13, 1); px(g, 60, 0, '#7a4a2a', 10, 5); px(g, 60, 0, '#9a6a44', 10, 1); px(g, 64, 0, '#5a3420', 1, 5);
    } };
    return city({ id: 'savanna', place: 'nairobi', name: { en: 'Savanna', ko: '사바나', ja: 'サバンナ' },
      sky: { day: ['#4a9be0', '#f8e8b8'], dawn: ['#4a3a7a', '#ffb870'], dusk: ['#4e2a5e', '#ff8a3a'], night: ['#060a22', '#2a3270'] },
      pal: { mtn: ['#a4b4d0', '#232a5a'], mtnD: ['#90a2c2', '#1e2450'], mtnSnow: ['#f8fbff', '#9aa6d6'], hill: ['#c8b888', '#2a2e56'], hillD: ['#b4a474', '#252950'],
        plainF: ['#ecd68a', '#3c4064'], plain: ['#e2c268', '#363a5a'], plainN: ['#d6ae50', '#303250'], tuft: ['#b88e34', '#22263e'], tuftL: ['#f6e49a', '#50567a'], tuftG: ['#94a646', '#26403c'],
        farTree: ['#7e8c4e', '#1c2640'], beast: ['#8c7850', '#1e2240'], bird: ['#3a3440', '#3a3440'], rock: ['#a89a88', '#4a4a60'], reed: ['#6e8a3a', '#1e3434'],
        water: ['#58a8dc', '#24387a'], waterD: ['#4a94cc', '#1e3068'], waterL: ['#b4e2f6', '#6a80c0'], mudRim: ['#a88450', '#2c2c46'],
        leaf: ['#7a9a3c', '#1f4038'], leafL: ['#9cba52', '#2c5446'], leafD: ['#5c7a2e', '#16302e'], trunkA: ['#6a4e36', '#2c2430'],
        bark: ['#b8927a', '#5e4a5c'], barkL: ['#d4b49a', '#7a6474'], barkD: ['#977260', '#483a4a'], barkS: ['#84604e', '#3c303e'], barkK: ['#5a4034', '#261c2a'],
        mud: ['#d48c54', '#5c4052'], mudL: ['#e8a870', '#705064'], mudD: ['#aa683c', '#422e40'], paint: ['#f4ecd8', '#8a80a0'],
        thatch: ['#dcb85e', '#5c5266'], thatchL: ['#f2d88c', '#787088'], thatchD: ['#a8843a', '#3e3648'], mound: ['#b46a40', '#4a3446'], moundL: ['#d08a5a', '#644a5a'], moundD: ['#8a4c2c', '#32243a'],
        walk: ['#dcb676', '#4c4458'], walkD: ['#c49c5c', '#3e384a'], walkL: ['#ecd09a', '#5e566c'], road: ['#c48e58', '#463a4a'], roadD: ['#a87646', '#382e3c'], roadL: ['#dcae7a', '#5a4c5c'],
        zebra: ['#e6d2a4', '#6e6478'], line: ['#e6d2a4', '#6e6478'] },
      tower: baobab, drawFar, drawNear, drawStreet, anim,
      vehicles: [jeep('#6f8a4a', '#e8dcc0'), zebraVan, jeep('#d8b070', '#7a5a3a'), safariBus, VEH.pickup('#c8643a'), jeep('#8a9a6a', '#c8b890'), VEH.scooter('#3a6ab0', '#2a2a33', '#c8472d')] });
  })();
  // ── THEME savanna END

  // ── THEME amazon BEGIN
  // ── Amazon rainforest: the office is a treehouse — a giant kapok on buttress roots carrying three thatched cabins,
  //    ladders, a rope bridge and a name banner. Layers of canopy and mist behind, stilt huts in the undergrowth, and in
  //    front a boardwalk, a dirt track (jeeps, drawn in anim) and the river (the two traffic lanes carry boats).
  //    Huts, lamp posts, the dock, the jeeps and the boats are drawn at the walking animals' scale.
  THEMES.amazon = (() => {
    const geo = { lamps: [] };   // lantern positions, for the night flicker
    const INK = '#2a1a12';
    // Leafy clump: an ellipse with a ragged edge, lit from the upper left, shaded below, flecked with single leaves.
    function clump(g, cx, cy, rx, ry, col, colL, colD, seed = 0) {
      for (let dy = -ry; dy <= ry; dy++) {
        const v = dy / ry, w = Math.round(rx * Math.sqrt(1 - v * v)) + (hash(cy + dy, seed + 3) % 3) - 1, y = cy + dy; if (w < 1) continue;
        px(g, cx - w, y, v > 0.5 ? colD : col, 2 * w + 1, 1);
        if (v < 0.2) px(g, cx - w + 1, y, colL, Math.max(1, Math.round(w * (0.75 - (v + 1) * 0.4))), 1);
        if (v <= 0.5) { const s = Math.round(w * 0.55); px(g, cx + s, y, colD, w - s + 1, 1); }
        for (let x = cx - w + 1 + (hash(y, seed) % 4); x < cx + w; x += 3 + (hash(x, y + seed) % 4)) px(g, x, y, hash(x + seed, y) % 2 ? colL : colD);
      }
    }
    // One layer of forest canopy across the screen: a rolling height with scalloped tree tops, anchored to the tower.
    function canopy(g, c, base, amp, col, colL, seed, bump) {
      const tops = [];
      for (let x = 0; x < c.W; x++) {
        const u = x - c.CX, sc = Math.abs(Math.sin(u / bump + seed * 3 + Math.sin(u * 0.031 + seed) * 2));
        const h = Math.round(base + amp * (0.5 * Math.sin(u * 0.017 + seed) + 0.3 * Math.sin(u * 0.043 + seed * 2.3)) + sc * bump * 0.55);
        px(g, x, c.GROUND - h, col, 1, h); tops.push(c.GROUND - h);
      }
      for (let x = 1; x < c.W; x++) if (tops[x] < tops[x - 1]) px(g, x, tops[x], colL, 1, 2); else if (hash(x, Math.round(seed * 10)) % 4 === 0) px(g, x, tops[x] + 1, colL);   // light on each top's left shoulder
      return tops;
    }
    // Emergent trees: flat umbrella crowns on thin trunks standing above a canopy layer.
    function emergents(g, c, tops, step, col, colL, salt) {
      for (let u = -c.W; u < c.W; u += step) {
        const x = c.CX + u + (hash(u, salt) % 15); if (x < 8 || x >= c.W - 8 || hash(u, salt + 1) % 3 === 0) continue;
        const h = 7 + (hash(u, salt + 2) % 9), r = 6 + (hash(u, salt + 3) % 4), ty = tops[x] - h;
        px(g, x, ty, col, 1, h + 2);
        for (let dy = -3; dy <= 2; dy++) { const w = Math.round(r * Math.sqrt(1 - (dy * dy) / 12)); px(g, x - w, ty + dy, col, 2 * w + 1, 1); if (dy < -1) px(g, x - w + 1, ty + dy, colL, w, 1); }
      }
    }
    // A band of mist lying between two layers of forest.
    function mist(g, c, y, h, a) {
      if (c.P.night) a *= 0.55;   // moonlit, not a grey stripe
      for (let x = 0; x < c.W; x += 4) {
        const yy = y + Math.round(Math.sin((x - c.CX) * 0.03 + y) * 2 + Math.sin((x - c.CX) * 0.011) * 3);
        g.globalAlpha = a * 0.5; px(g, x, yy, c.P.mist, 4, h); g.globalAlpha = a; px(g, x, yy + 2, c.P.mist, 4, h - 5);
      }
      g.globalAlpha = 1;
    }
    function vine(g, P, x, y, len, k) {   // hangs from (x, y): a wavy stem with leaves and now and then a flower at the tip
      for (let i = 0; i < len; i++) { const vx = x + (Math.floor((i + k) / 5) % 2); px(g, vx, y + i, P.vine); if (i % 4 === 2) px(g, vx + (i % 8 === 2 ? 1 : -1), y + i, P.leafL); }
      if (hash(k, 44) % 2) px(g, x, y + len, ['#ff7ab0', '#ffb347', '#f4f0e8'][hash(k, 45) % 3], 2, 2);
    }
    function jtree(g, P, x, base, h, k, r) {   // broad-leaved jungle tree with hanging vines
      const R = r || 15 + (hash(k, 31) % 8), top = base - h;
      for (let y = 0; y < h - 6; y++) { const w = y < 6 ? 6 - (y >> 1) : 3; px(g, x - (w >> 1), base - 1 - y, P.bark, w, 1); px(g, x - (w >> 1) + w - 1, base - 1 - y, P.barkD); }
      line(g, x, top + R + 2, x - R + 5, top + (R >> 1) + 2, P.bark, 2); line(g, x, top + R + 6, x + R - 5, top + (R >> 1) + 4, P.barkD, 2);
      clump(g, x - (R >> 1) - 2, top + (R >> 1) + 4, R - 3, (R >> 1) + 1, P.leafD, P.leaf, P.leafS, k);
      clump(g, x + (R >> 1) + 3, top + (R >> 1) + 6, R - 2, (R >> 1) + 2, P.leaf, P.leafL, P.leafD, k + 1);
      clump(g, x, top + (R >> 1) + 1, R, (R >> 1) + 3, P.leaf, P.leafL, P.leafD, k + 2);
      for (let n = 0; n < 4; n++) vine(g, P, x - R + 2 + (hash(k, 50 + n) % (2 * R - 3)), top + R + 1, 6 + (hash(k, 60 + n) % 20), k + n);
    }
    function banana(g, P, x, base) {   // a fan of big leaves with pale ribs
      for (const [dx, hh] of [[-10, 13], [-5, 19], [0, 22], [6, 18], [11, 12]]) for (let s = 0; s <= hh; s++) {
        const f = s / hh, lx = x + Math.round(dx * f * f * 1.2), w = s < 3 || f > 0.88 ? 1 : 3;
        px(g, lx - (w >> 1), base - s, dx < 0 ? P.leafL : dx > 5 ? P.leafD : P.leaf, w, 1); if (w === 3 && s % 2) px(g, lx, base - s, P.rib);
      }
    }
    // Thatch: eave of width w whose lowest row is y - 1, narrowing over rh rows to a ridge pole.
    function thatch(g, c, x, y, w, rh, ridge) {
      const { P } = c;
      for (let r = 0; r < rh; r++) {
        const ins = Math.round(((rh - 1 - r) / (rh - 1)) * ((w - ridge) / 2)), yy = y - rh + r, ww = w - 2 * ins, e = Math.max(2, Math.round(ww * 0.24));
        px(g, x + ins, yy, P.thatch, ww, 1); px(g, x + ins, yy, P.thatchL, e + 1, 1); px(g, x + ins + ww - e, yy, P.thatchD, e, 1);
        for (let q = x + ins + 1 + (hash(r, x) % 3); q < x + ins + ww - 1; q += 2 + (hash(q, r) % 3)) px(g, q, yy, hash(q, r + 5) % 2 ? P.thatchD : P.thatchL);
      }
      for (let q = x; q < x + w; q++) if (hash(q, y) % 3) px(g, q, y, P.thatchD, 1, 1 + (hash(q, y + 1) % 2));   // ragged fringe
      px(g, x + ((w - ridge) >> 1) - 1, y - rh - 1, P.woodD, ridge + 2, 2); c.roof(g, x + ((w - ridge) >> 1), y - rh - 1, ridge);
    }
    const lantern = (g, P, x, y) => {   // paper lantern hanging from (x, y)
      px(g, x, y, INK, 1, 2); px(g, x - 1, y + 2, '#a8402e', 3, 1); px(g, x - 1, y + 3, P.lit ? '#ffe08a' : '#f6e6b4', 3, 3); px(g, x - 1, y + 6, '#a8402e', 3, 1);
      if (P.lit) { g.globalAlpha = P.night ? 0.22 : 0.12; disc(g, x, y + 4, 6, '#ffd070'); g.globalAlpha = 1; px(g, x - 1, y + 3, '#ffe08a', 3, 3); px(g, x, y + 4, '#fff6c8'); geo.lamps.push([x, y + 4]); }
    };
    // The same lantern at street scale (lamp posts, the dock).
    const bigLantern = (g, P, x, y) => {
      px(g, x, y, INK, 1, 2); px(g, x - 2, y + 2, '#a8402e', 5, 1); px(g, x - 3, y + 3, '#a8402e', 7, 6); px(g, x - 2, y + 3, P.lit ? '#ffe08a' : '#f6e6b4', 5, 6); px(g, x, y + 3, P.lit ? '#fff6c8' : '#fff8e0', 1, 6);
      px(g, x - 2, y + 5, P.lit ? '#f4c060' : '#e0cc98', 5, 1); px(g, x - 2, y + 9, '#a8402e', 5, 1); px(g, x, y + 10, '#a8402e', 1, 2);
      if (P.lit) { g.globalAlpha = P.night ? 0.22 : 0.12; disc(g, x, y + 6, 9, '#ffd070'); g.globalAlpha = 1; px(g, x - 2, y + 3, '#ffe08a', 5, 6); px(g, x, y + 4, '#fff6c8', 1, 4); px(g, x - 2, y + 5, '#f4c060', 5, 1); geo.lamps.push([x, y + 6]); }
    };
    // Stilt hut at the animals' scale: plank walls on short posts, a thatched roof, a plank door (10 × 21) reached by
    // steps, and a shuttered window (9 × 10) that glows after dark.
    function hut(g, c, x, base, w, k) {
      const { P } = c, fl = base - 8, top = fl - 27, warm = P.lit ? '#ffd890' : P.glass, dc = P.lit ? '#c88a48' : P.d('#3a7a78', '#2a4a58'), dd = mix(dc, '#000000', 0.25);
      for (const sx of [x + 3, x + (w >> 1) - 1, x + w - 6]) { px(g, sx, fl, P.woodD, 3, 8); px(g, sx, fl, P.wood, 1, 8); }
      line(g, x + 5, fl + 6, x + (w >> 1) - 2, fl + 2, P.woodD); line(g, x + w - 7, fl + 6, x + (w >> 1) + 2, fl + 2, P.woodD);
      px(g, x - 2, fl - 1, P.woodD, w + 4, 3); px(g, x - 2, fl - 1, P.woodL, w + 4, 1);
      px(g, x + 2, top, P.wood, w - 4, 26); for (let y = top + 3; y < fl - 1; y += 4) px(g, x + 2, y, P.seam, w - 4, 1);
      for (let q = x + 6 + (hash(k, 2) % 5); q < x + w - 6; q += 9) px(g, q, top + 3 + 4 * (hash(q, k) % 5), P.seam, 1, 4);
      px(g, x + 2, top, P.woodL, 2, 26); px(g, x + w - 5, top, P.woodD, 3, 26);
      const dl = hash(k, 3) % 2 === 0, dx = dl ? x + 7 : x + w - 17, wx = dl ? x + w - 18 : x + 9;
      px(g, dx - 1, fl - 23, INK, 12, 22); px(g, dx, fl - 22, dc, 10, 21); px(g, dx + 3, fl - 22, dd, 1, 21); px(g, dx + 6, fl - 22, dd, 1, 21); px(g, dx, fl - 15, dd, 10, 1); px(g, dx, fl - 5, dd, 10, 1);
      px(g, dx + 2, fl - 20, INK, 6, 4); px(g, dx + 3, fl - 19, warm, 4, 2); px(g, dx + 8, fl - 11, '#ffd34a', 1, 2);
      px(g, wx - 1, top + 6, INK, 11, 12); px(g, wx, top + 7, warm, 9, 10); px(g, wx + 4, top + 7, INK, 1, 10); px(g, wx, top + 11, INK, 9, 1); px(g, wx - 2, top + 18, P.woodL, 13, 1);
      for (const sx of [wx - 4, wx + 10]) { px(g, sx, top + 6, P.woodD, 3, 12); px(g, sx, top + 9, P.seam, 3, 1); px(g, sx, top + 14, P.seam, 3, 1); }
      px(g, dx, fl + 2, P.woodL, 1, 6); px(g, dx + 9, fl + 2, P.woodD, 1, 6); for (let y = fl + 3; y < base; y += 2) px(g, dx + 1, y, P.woodL, 8, 1);
      thatch(g, c, x - 4, top + 1, w + 8, 14, Math.round(w * 0.4));
      lantern(g, P, dl ? x + w + 1 : x - 2, top + 1);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      geo.lamps = [];
      const a = canopy(g, c, 150, 22, P.canA, P.canAL, 1.3, 7);
      emergents(g, c, a, 37, P.canA, P.canAL, 3);
      mist(g, c, GROUND - 146, 16, 0.55);
      const b = canopy(g, c, 112, 18, P.canB, P.canBL, 4.1, 10);
      emergents(g, c, b, 53, P.canB, P.canBL, 13);
      if (P.lit) for (let u = -W; u < W; u += 61) { const x = CX + u + (hash(u, 23) % 30); if (x > 2 && x < W - 2 && hash(u, 24) % 2) px(g, x, b[x] + 9 + (hash(u, 25) % 14), '#ffc86a', 2, 1); }   // camp fires far off
      mist(g, c, GROUND - 104, 14, 0.45);
      const n = canopy(g, c, 74, 12, P.canC, P.canCL, 7.7, 13);
      for (let x = 0; x < W; x++) {                                                                      // shade and trunks under the nearest wall of forest
        const sh = n[x] + 16 + (hash(x >> 1, 26) % 5); px(g, x, sh, P.canCD, 1, GROUND - sh);
        if (hash(x, 27) % 5 === 0) px(g, x, n[x] + 3 + (hash(x, 28) % 9), P.canCL);
      }
      for (let u = -W; u < W; u += 13) { const x = CX + u + (hash(u, 29) % 7); if (x >= 0 && x < W) px(g, x, n[x] + 12, P.trunkF, 2, GROUND - n[x] - 12); }
      mist(g, c, GROUND - 58, 13, 0.35);
    }
    function drawNear(g, c) {
      const { P, GROUND, CX, W } = c;
      for (let u = -W; u < W; u += 9) {                                                                  // undergrowth along the foot of the forest
        const x = CX + u; if (x < -14 || x > W + 14) continue;
        const r = 7 + (hash(u, 11) % 6); clump(g, x, GROUND - r + 3, r + 3, r, hash(u, 12) % 2 ? P.leaf : P.leafD, P.leafL, P.leafS, u);
      }
      nearRow(c, { seed: 21, start: 206, w: (k) => (hash(k, 1) % 3 === 2 ? 58 : 30 + (hash(k, 2) % 14)), gap: (k) => 2 + (hash(k, 9) % 8) }, (left, w, k, side) => {
        const kind = hash(k, 1) % 3, cx = left + (w >> 1);
        if (kind === 2) { jtree(g, P, cx + side * 6, GROUND, 84 + (hash(k, 4) % 30), k); hut(g, c, left + 1, GROUND, w - 2, k); banana(g, P, side < 0 ? left - 2 : left + w + 2, GROUND); }
        else if (kind === 1) { jtree(g, P, cx, GROUND, 70 + (hash(k, 4) % 46), k); banana(g, P, cx + 13 * side, GROUND); }
        else { palm(g, P, cx - 9, GROUND, 58 + (hash(k, 5) % 30), -1); jtree(g, P, cx + 6, GROUND, 52 + (hash(k, 6) % 24), k, 13); }
      });
      // beside the office: a tall tree and a hut on the left; on the right the tree where the rope bridge lands, a lookout on its deck
      palm(g, P, CX - 203, GROUND, 78, -1); jtree(g, P, CX - 118, GROUND, 122, 5, 21); hut(g, c, CX - 196, GROUND, 52, 4); banana(g, P, CX - 126, GROUND);
      const tx = CX + 140;
      palm(g, P, tx + 30, GROUND, 82, 1);
      jtree(g, P, tx, GROUND, 156, 9, 24); px(g, tx - 3, GROUND - 126, P.bark, 6, 126); px(g, tx + 1, GROUND - 126, P.barkD, 2, 126); px(g, tx - 3, GROUND - 126, P.barkL, 1, 126);
      line(g, tx - 14, GROUND - 101, tx - 3, GROUND - 90, P.woodD, 2); line(g, tx + 14, GROUND - 101, tx + 2, GROUND - 90, P.woodD, 2);
      px(g, tx - 17, GROUND - 104, P.woodD, 34, 3); px(g, tx - 17, GROUND - 104, P.woodL, 34, 1);
      px(g, tx - 8, GROUND - 118, P.wood, 20, 14); px(g, tx - 8, GROUND - 118, P.woodL, 2, 14); px(g, tx + 9, GROUND - 118, P.woodD, 3, 14);
      px(g, tx - 4, GROUND - 115, INK, 8, 7); px(g, tx - 3, GROUND - 114, P.lit ? '#ffd890' : P.glass, 6, 5);
      thatch(g, c, tx - 12, GROUND - 117, 28, 8, 10); lantern(g, P, tx - 14, GROUND - 117);
      px(g, tx - 16, GROUND - 110, P.woodL, 6, 1); px(g, tx - 16, GROUND - 110, P.woodD, 1, 6);
      banana(g, P, CX + 110, GROUND);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c, tr = GROUND + 7, bank = GROUND + 37, wy = GROUND + 40;   // boardwalk, dirt track (30 px: the jeeps), bank, river
      // boardwalk the animals walk on
      px(g, 0, GROUND, P.walk, W, 6); px(g, 0, GROUND, P.walkL, W, 1); px(g, 0, GROUND + 5, P.walkD, W, 1);
      for (let x = (CX % 7); x < W; x += 7) px(g, x, GROUND + 1, P.walkD, 1, 4);
      px(g, 0, GROUND + 6, P.dirtD, W, 1);
      // dirt track: two ruts on the jeeps' wheel lines, pebbles, puddles after rain, grass creeping in from both sides
      px(g, 0, tr, P.dirt, W, bank - tr);
      for (let x = 0; x < W; x += 3) for (const ry of [GROUND + 25, GROUND + 33]) if (hash(x, ry) % 5) px(g, x, ry + (hash(x >> 3, ry) % 2), P.dirtD, 3, 2);
      for (let i = 0; i < W / 4; i++) px(g, hash(i, 3) % W, tr + 1 + (hash(i, 4) % (bank - tr - 2)), hash(i, 5) % 2 ? P.dirtL : P.dirtD, 1 + (hash(i, 6) % 2), 1);
      if (c.cat === 'rain' || c.cat === 'thunder') for (let i = 0; i < W / 40; i++) { const x = hash(i, 7) % W, y = GROUND + 12 + (hash(i, 8) % 9); px(g, x, y, P.waterL, 13, 3); px(g, x + 2, y - 1, P.waterL, 8, 1); px(g, x + 3, y + 3, P.waterL, 7, 1); }
      for (let x = 0; x < W; x += 2) { if (hash(x, 9) % 4 === 0) px(g, x, tr, P.grass, 2, 1 + (hash(x, 10) % 2)); }
      // grassy bank with reeds, then the river (it takes the rest of the street: both boat lanes are on it)
      px(g, 0, bank, P.grass, W, 3);
      for (let x = 0; x < W; x++) { if (hash(x, 11) % 3 === 0) px(g, x, bank - 1 - (hash(x, 12) % 3), P.grass, 1, 3); if (hash(x, 13) % 4 === 0) px(g, x, bank + 1 + (hash(x, 14) % 2), P.grassD); }
      px(g, 0, wy, P.water, W, H - wy); px(g, 0, wy, P.waterD, W, 2);
      for (let y = wy + 3, b = 0; y < H; y += 4, b++) for (let x = ((CX + b * 7) % 17) - 17; x < W; x += 17) px(g, x, y + ((x >> 3) % 2), b % 3 ? P.waterD : P.waterL, 6 + (b % 2) * 3, 1);
      for (let u = -W; u < W; u += 19) {                                                                 // reeds on the bank, lily pads by the shore
        const x = CX + u + (hash(u, 15) % 9); if (x < 0 || x >= W || Math.abs(x - CX) < 40) continue;
        if (hash(u, 16) % 3 === 0) for (let q = 0; q < 4; q++) { const hh = 8 + (hash(u, 17 + q) % 7); px(g, x + q * 2, bank + 3 - hh, q % 2 ? P.grass : P.grassD, 1, hh); if (q % 2) px(g, x + q * 2, bank + 1 - hh, '#8a5a34', 1, 4); }
        else if (hash(u, 16) % 3 === 1) { const y = wy + 2 + (hash(u, 20) % 3); px(g, x, y, P.pad, 9, 3); px(g, x + 1, y - 1, P.pad, 7, 1); px(g, x + 1, y + 3, P.pad, 6, 1); px(g, x, y, P.padL, 5, 1); px(g, x + 1, y - 1, P.padL, 3, 1); px(g, x + 6, y, P.water, 3, 1); px(g, x + 7, y + 1, P.water, 2, 1);
          if (hash(u, 21) % 2) { px(g, x + 2, y - 1, '#ffb0d0', 3, 2); px(g, x + 3, y - 2, '#ffd8e8', 1, 2); } }
      }
      // planks from the door across the track, and the dock with a moored canoe
      for (let q = 0; q < 8; q++) { const y = tr + 1 + q * 4; px(g, CX - 11 + (q % 2), y, P.walk, 21, 3); px(g, CX - 11 + (q % 2), y, P.walkL, 21, 1); px(g, CX - 11 + (q % 2), y + 2, P.walkD, 21, 1); px(g, CX - 1 + (q % 2) * 3, y + 1, P.walkD, 1, 1); }
      const dt = bank - 1, db = GROUND + 50;
      for (const dx of [-16, 13]) px(g, CX + dx, dt + 2, P.woodD, 3, db - dt + 4);
      px(g, CX - 15, dt, P.walk, 30, db - dt); for (let y = dt; y < db; y += 3) px(g, CX - 15, y, P.walkL, 30, 1); px(g, CX - 15, db - 1, P.walkD, 30, 1); for (const q of [-6, 4]) px(g, CX + q, dt + 1, P.walkD, 1, db - dt - 2);
      for (const dx of [-16, 13]) { px(g, CX + dx, db - 21, P.woodD, 3, 22); px(g, CX + dx, db - 21, P.woodL, 1, 22); px(g, CX + dx - 1, db - 22, P.woodD, 5, 1); px(g, CX + dx + (dx < 0 ? -4 : 2), db - 20, P.woodD, 5, 1); bigLantern(g, P, CX + dx + (dx < 0 ? -3 : 5), db - 19); }
      if (P.lit) { g.globalAlpha = 0.35; for (const dx of [-19, 18]) for (let y = db + 5; y < db + 16; y += 2) px(g, CX + dx - (y % 4 ? 0 : 1), y, '#ffd070', 3 + (y % 4 ? 0 : 1), 1); g.globalAlpha = 1; }
      const mx = CX + 21, my = GROUND + 46;                                                               // the moored canoe
      px(g, mx - 1, my - 1, P.hull, 3, 1); px(g, mx + 32, my - 1, P.hull, 3, 1); px(g, mx, my, P.hull, 34, 2); px(g, mx + 2, my + 2, P.hull, 30, 1); px(g, mx + 4, my + 3, P.hullD, 26, 1);
      px(g, mx + 2, my, P.hullD, 30, 1); px(g, mx + 10, my, P.hull, 2, 1); px(g, mx + 22, my, P.hull, 2, 1); line(g, mx - 1, my - 1, CX + 15, my - 4, P.rope);
      line(g, mx + 6, my - 1, mx + 20, my - 2, '#8a5a34'); px(g, mx + 20, my - 3, '#c89a5a', 4, 2);                                // a paddle laid across it
      // lantern posts along the boardwalk
      const post = (x) => { px(g, x, GROUND - 38, P.woodD, 3, 38); px(g, x, GROUND - 38, P.wood, 1, 38); px(g, x - 1, GROUND - 2, P.woodD, 5, 2); px(g, x - 7, GROUND - 37, P.woodD, 10, 2); px(g, x - 7, GROUND - 37, P.woodL, 10, 1); line(g, x - 1, GROUND - 31, x - 5, GROUND - 35, P.woodD); bigLantern(g, P, x - 6, GROUND - 35); };
      for (let x = CX - 134; x > -10; x -= 104) post(x);
      for (let x = CX + 160; x < W + 10; x += 104) post(x);
      return { lanes: [{ y: GROUND + 64, dir: -1 }, { y: GROUND + 78, dir: 1 }], walkY: GROUND + 4, manholes: [] };   // both on the river
    }
    // The office: a giant kapok. Buttress roots with the door between them, three thatched cabins on decks stacked up the
    // trunk (their windows are the agents), ladders from deck to deck, stairs up from the ground, a rope bridge to the next
    // tree, the name on a banner and on a board in the broad crown.
    function treehouse(g, c) {
      const { P, GROUND, CX, W } = c, R = Math.min(96, (W >> 1) - 3), sx = R / 96, sp = c.species || 'cat';
      const Y = (u) => GROUND - u, X = (d) => CX + Math.round(d * sx), warm = P.lit ? '#ffe08a' : '#cfe3f5';
      // limbs spreading into the crown
      for (const [d, u, w] of [[-62, 214, 5], [62, 216, 5], [-30, 238, 4], [30, 240, 4], [-84, 226, 3], [84, 228, 3]]) { line(g, CX - 2, Y(180), X(d), Y(u), P.bark, w); line(g, CX - 3 + w, Y(180), X(d) + w - 1, Y(u), P.barkD, 1); }
      // trunk, flaring into buttress roots
      const hw = (u) => 12 + (u < 48 ? Math.round(Math.pow((48 - u) / 48, 2.2) * 32) : 0);
      for (let u = 0; u < 212; u++) {
        const w = hw(u), y = GROUND - 1 - u;
        px(g, CX - w, y, P.bark, 2 * w, 1); px(g, CX - w, y, P.barkL, 3 + (hash(u >> 2, 4) % 2), 1); px(g, CX + w - 5 - (hash(u >> 2, 7) % 2), y, P.barkD, 5 + (hash(u >> 2, 7) % 2), 1);
        px(g, CX - w - 1, y, INK); px(g, CX + w, y, INK);
        if (u < 46) for (const s of [-1, 1]) { const fx = CX + s * Math.round(7 + (w - 12) * 0.5); px(g, fx, y, s < 0 ? P.barkL : P.barkD); px(g, fx + 1, y, P.barkD); }   // the fins of the roots
      }
      for (let n = 0; n < 70; n++) { const u = 4 + (hash(n, 81) % 200), w = hw(u) - 5, x = CX - w + (hash(n, 82) % (2 * w)); px(g, x, GROUND - 1 - u, hash(n, 83) % 3 ? P.barkD : P.barkL, 1, 3 + (hash(n, 84) % 4)); }
      for (const s of [-1, 1]) { px(g, CX + s * 46 - 2, GROUND - 2, P.bark, 5, 2); px(g, CX + s * 46 - 2, GROUND - 3, INK, 5, 1); }
      // the crown: dark clumps behind, lit ones in front
      for (const [d, u, rx, ry, tone] of [[-64, 216, 30, 17, 0], [66, 218, 30, 17, 0], [0, 240, 60, 22, 0], [-56, 204, 19, 9, 0], [58, 206, 20, 9, 0], [-42, 237, 34, 19, 1], [42, 239, 35, 18, 1],
        [-80, 226, 15, 11, 1], [81, 229, 14, 10, 1], [-4, 249, 36, 13, 1], [22, 224, 24, 11, 1], [-24, 220, 20, 10, 1]])
        clump(g, X(d), Y(u), Math.round(rx * sx), ry, tone ? P.crown : P.crownD, tone ? P.crownL : P.crown, tone ? P.crownD : P.crownS, d + u);
      for (const [d, u, len] of [[-91, 217, 28], [-84, 214, 12], [-70, 206, 20], [-52, 196, 9], [56, 198, 12], [66, 199, 26], [78, 210, 40], [90, 220, 26]]) vine(g, P, X(d), Y(u), len, d);
      // cabins: plank walls on a deck braced to the trunk, two rows of windows, thatch, railings on the deck ends, lanterns
      const slots = [], grid = [], ww = 8, wh = 6;
      const cabin = (x0, x1, u0, cols, dL, dR) => {
        const l = CX + x0, w = x1 - x0, fy = Y(u0), wt = fy - 26;
        line(g, l - dL + 3, fy + 3, CX - 13, fy + 16, P.woodD, 2); line(g, l + w + dR - 5, fy + 3, CX + 11, fy + 16, P.woodD, 2);
        px(g, l - dL, fy, P.woodD, w + dL + dR, 3); px(g, l - dL, fy, P.woodL, w + dL + dR, 1); px(g, l - dL - 1, fy, INK, 1, 3); px(g, l + w + dR, fy, INK, 1, 3);
        px(g, l, wt, P.wood, w, 26); for (let y = wt + 2; y < fy; y += 4) px(g, l, y, P.seam, w, 1);
        for (let q = l + 5 + (hash(u0, 1) % 5); q < l + w - 4; q += 9) px(g, q, wt + 2 + 4 * (hash(q, u0) % 6), P.seam, 1, 4);
        px(g, l, wt, P.woodL, 2, 26); px(g, l + w - 3, wt, P.woodD, 3, 26); px(g, l - 1, wt, INK, 1, 26); px(g, l + w, wt, INK, 1, 26);
        const xw = l + ((w - (cols * 12 - 4)) >> 1);
        for (let r = 0; r < 2; r++) for (let q = 0; q < cols; q++) grid.push([xw + q * 12, wt + 5 + r * 10, Math.abs(q - (cols - 1) / 2)]);
        thatch(g, c, l - 5, wt + 1, w + 10, 13, Math.round(w * 0.5));
        for (const [rx, rw] of [[l - dL, dL - 1], [l + w + 1, dR - 1]]) { px(g, rx, fy - 7, P.woodL, rw, 1); for (let q = rx; q < rx + rw; q += 3) px(g, q, fy - 6, P.woodD, 1, 6); }
        lantern(g, P, l - 3, wt + 2); lantern(g, P, l + w + 2, wt + 2);
      };
      cabin(-42, 34, 50, 6, 12, 16); cabin(-30, 46, 110, 6, 14, 10); cabin(-36, 28, 168, 5, 10, 8);
      grid.sort((a, b) => a[1] - b[1] || a[2] - b[2]);                                                    // top floor first, each row from the middle out
      for (const [x, y] of grid) { px(g, x - 1, y - 1, INK, ww + 2, wh + 2); px(g, x - 2, y + wh + 1, P.woodL, ww + 4, 1); slots.push({ x, y, w: ww, h: wh }); }
      // leaves in front of the top cabin's eaves: it sits inside the crown
      clump(g, CX - 46, Y(203), 11, 6, P.crown, P.crownL, P.crownD, 5); clump(g, CX + 39, Y(205), 12, 6, P.crown, P.crownL, P.crownD, 6); clump(g, CX - 6, Y(212), 16, 5, P.crown, P.crownL, P.crownD, 7);
      // ladders deck to deck, stairs from the ground to the first deck
      const ladder = (x, uB, uT) => { px(g, x, Y(uT) - 5, P.woodL, 1, uT - uB + 5); px(g, x + 5, Y(uT) - 5, P.woodD, 1, uT - uB + 5); for (let y = Y(uT) - 3; y < Y(uB); y += 3) px(g, x + 1, y, P.woodL, 4, 1); };
      ladder(CX + 41, 50, 110); ladder(CX - 43, 110, 168);
      if (R > 88) {
        line(g, CX - 86, GROUND - 1, CX - 54, Y(49), P.woodD, 3);
        for (let s = 0; s <= 12; s++) {
          const x = CX - 89 + Math.round(s * 2.7), y = Y(2 + s * 4);
          px(g, x, y, P.woodL, 6, 1); px(g, x, y + 1, P.woodD, 6, 1);
          if (s % 3 === 0) px(g, x + 1, y - 9, P.woodD, 1, 9);
          if (s === 5 || s === 10) px(g, x + 3, y + 2, P.woodD, 2, GROUND - y - 2);
        }
        line(g, CX - 88, Y(11), CX - 55, Y(59), P.woodL);
      }
      // rope bridge from the middle deck to the next tree
      for (let x = CX + 57, x1 = CX + 124; x <= x1; x++) {
        const f = (x - CX - 57) / 67, y = Math.round(Y(110) + 6 * f + Math.sin(f * Math.PI) * 6);
        px(g, x, y, (x - CX) % 3 ? P.woodL : P.woodD, 1, 2); px(g, x, y - 6, P.rope); if ((x - CX - 57) % 6 === 0) px(g, x, y - 5, P.rope, 1, 5);
      }
      // the banner with the name hangs from a beam on the top deck; a toucan sits on the beam
      const chars = [...(c.blade || 'MEOW')], bx = CX - 79, bt = Y(162), bh = chars.length * 13 + 5;
      if (R > 80) {
        px(g, CX - 83, Y(166), P.woodD, 38, 2); px(g, CX - 83, Y(166), P.woodL, 38, 1); line(g, CX - 66, Y(164), CX - 47, Y(154), P.woodD);
        px(g, bx + 3, bt - 2, P.rope, 1, 2); px(g, bx + 11, bt - 2, P.rope, 1, 2);
        px(g, bx, bt, INK, 15, bh); px(g, bx + 1, bt + 1, '#e0562e', 13, bh - 2); px(g, bx + 4, bt + bh, INK, 7, 2); px(g, bx + 6, bt + bh + 2, INK, 3, 1); px(g, bx + 5, bt + bh, '#e0562e', 5, 1);
        for (let q = bt + 2; q < bt + bh - 2; q += 3) { px(g, bx + 1, q, '#ffd34a'); px(g, bx + 13, q, '#ffd34a'); }
        chars.forEach((ch, i) => text(g, ch, bx + 8, bt + 4 + i * 13, '#fff6dc', { align: 'c' }));
        const qx = CX - 62, qy = Y(166);                                                                   // toucan: black coat, pale bib, a big orange bill
        px(g, qx + 3, qy - 7, '#1e1e24', 4, 6); px(g, qx + 7, qy - 3, '#1e1e24', 2, 4); px(g, qx + 3, qy - 5, '#fff6d8', 2, 3); px(g, qx + 4, qy - 7, '#7fd1ff');
        px(g, qx - 2, qy - 7, '#ffb02a', 5, 2); px(g, qx - 2, qy - 6, '#f2642a', 2, 1); px(g, qx + 4, qy - 1, '#6a8ac8', 2, 1);
      }
      // the door between the roots: round-topped, a porthole pane, a little thatch porch and two lanterns
      px(g, CX - 9, GROUND - 22, INK, 18, 22); px(g, CX - 7, GROUND - 24, INK, 14, 2); px(g, CX - 5, GROUND - 25, INK, 10, 1);
      px(g, CX - 7, GROUND - 21, P.d('#2aa89a', '#1e6a74'), 14, 21); px(g, CX - 5, GROUND - 23, P.d('#2aa89a', '#1e6a74'), 10, 2); px(g, CX - 7, GROUND - 21, P.d('#5cc8b8', '#2e8088'), 2, 21);
      px(g, CX - 3, GROUND - 19, INK, 6, 7); px(g, CX - 2, GROUND - 18, warm, 4, 5); px(g, CX + 4, GROUND - 10, '#ffd34a', 1, 2);
      for (let q = 0; q < 3; q++) px(g, CX - 5 + q * 4, GROUND - 7, P.d('#1e8a80', '#16525c'), 2, 5);
      thatch(g, c, CX - 15, GROUND - 26, 30, 6, 14);
      lantern(g, P, CX - 13, GROUND - 26); lantern(g, P, CX + 13, GROUND - 26);
      px(g, CX - 10, GROUND - 1, P.walkL, 20, 1);
      const door = { x: CX, y: GROUND - 21 };
      // things at the foot: big leaves, crates and a barrel by the ladder side, mushrooms on a root
      banana(g, P, CX + 64, GROUND); banana(g, P, CX - 50, GROUND);
      px(g, CX + 46, GROUND - 9, P.woodD, 10, 9); px(g, CX + 47, GROUND - 8, P.wood, 8, 7); line(g, CX + 47, GROUND - 8, CX + 54, GROUND - 2, P.woodD); px(g, CX + 49, GROUND - 15, P.woodD, 8, 6); px(g, CX + 50, GROUND - 14, P.woodL, 6, 4);
      px(g, CX + 30, GROUND - 5, '#f4efe6', 1, 3); px(g, CX + 29, GROUND - 6, '#e0562e', 3, 2); px(g, CX - 33, GROUND - 4, '#f4efe6', 1, 2); px(g, CX - 34, GROUND - 5, '#e0562e', 3, 1);
      // the name board, hung in the crown; the cast's ears sit on top of it
      const crown = CROWN[sp] || CROWN.cat, bw = tinyW(crown) + 10, bl = CX - (bw >> 1), by = Y(240), EAR = P.d('#8a5a34', '#4a3432');
      if (sp === 'dog') for (const s of [-1, 1]) { const ex = s < 0 ? bl - 5 : bl + bw; px(g, ex, by - 1, EAR, 5, 10); px(g, ex + (s < 0 ? 1 : 0), by + 9, EAR, 4, 2); px(g, ex + (s < 0 ? 3 : 0), by - 1, P.d('#6e4426', '#3a2828'), 2, 10); }
      else if (sp === 'dino') for (const [dx, h] of [[-12, 5], [0, 7], [12, 5]]) { tri(g, CX + dx, by - h, h, EAR); tri(g, CX + dx, by - h + 2, h - 2, '#f2864a'); }
      else if (sp === 'ocean') for (let r = 0; r < 8; r++) px(g, CX + 4 - r, by - 8 + r, '#7f95a8', r + 2, 1);
      else if (sp === 'zoo' || sp === 'toy') for (const ex of [bl + 6, bl + bw - 7]) { disc(g, ex, by - 2, 5, EAR); disc(g, ex, by - 2, 2, '#e2c49a'); }
      else for (const ex of [bl + 7, bl + bw - 8]) { tri(g, ex, by - 7, 7, EAR); tri(g, ex, by - 4, 4, '#f2a6b8'); }
      px(g, bl, by, INK, bw, 11); px(g, bl + 1, by + 1, '#ffd34a', bw - 2, 9);
      for (let q = bl + 2; q < bl + bw - 2; q += 3) { px(g, q, by + 1, '#fff3b0'); px(g, q + 1, by + 9, '#e0a820'); }
      tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK);
      lantern(g, P, bl - 3, by + 2); lantern(g, P, bl + bw + 2, by + 2);
      return { box: { x: CX - R, y: Y(271), w: 2 * R, h: 271 }, door, slots, beacon: { x: -9, y: -9 } };
    }
    // Boats (the lanes are on the river), drawn at the animals' scale: the last rows of each sprite are its wake.
    const WAKE = '#ffffff70', FUR = ['#e8a85a', '#c8c8d0', '#8a6a4a'];
    // An animal's head, as big as the walkers': two ears, eyes looking ahead (to the right), a pale muzzle. 14 × 12.
    const head = (g, x, y, fur) => {
      const lt = mix(fur, '#ffffff', 0.55), dk = mix(fur, '#000000', 0.25);
      px(g, x + 1, y, fur, 2, 1); px(g, x, y + 1, fur, 4, 2); px(g, x + 11, y, fur, 2, 1); px(g, x + 10, y + 1, fur, 4, 2); px(g, x + 1, y + 1, '#f2a6b8', 2, 2); px(g, x + 11, y + 1, '#f2a6b8', 2, 2);
      px(g, x + 1, y + 2, fur, 12, 1); px(g, x, y + 3, fur, 14, 8); px(g, x + 1, y + 11, fur, 12, 1); px(g, x, y + 3, dk, 1, 8); px(g, x + 1, y + 11, dk, 12, 1);
      px(g, x + 6, y + 7, lt, 7, 4); px(g, x + 6, y + 5, INK, 1, 3); px(g, x + 11, y + 5, INK, 1, 3); px(g, x + 6, y + 5, '#ffffff'); px(g, x + 11, y + 5, '#ffffff'); px(g, x + 9, y + 8, '#e8788a', 2, 1); px(g, x + 9, y + 9, INK);
    };
    const canoe = (hull, fur, shirt) => ({ w: 44, h: 24, draw(g, nt) {
      const dk = mix(hull, '#000000', 0.3), lt = mix(hull, '#ffffff', 0.25);
      head(g, 15, 0, fur); px(g, 17, 12, shirt, 10, 6); px(g, 17, 12, mix(shirt, '#ffffff', 0.3), 10, 1); px(g, 25, 13, fur, 5, 2);          // paddler, an arm on the shaft
      px(g, 0, 15, hull, 3, 1); px(g, 41, 15, hull, 3, 1); px(g, 0, 16, hull, 44, 1); px(g, 1, 17, hull, 42, 2); px(g, 3, 19, hull, 38, 2); px(g, 6, 21, dk, 32, 1);
      px(g, 3, 16, lt, 38, 1); px(g, 3, 19, dk, 38, 1); px(g, 11, 17, dk, 1, 2); px(g, 32, 17, dk, 1, 2);
      line(g, 29, 9, 34, 19, '#8a5a34'); px(g, 33, 19, '#c89a5a', 3, 3); px(g, 34, 22, '#c89a5a', 2, 1);                                      // the paddle, blade in the water
      px(g, 4, 13, '#a87a4a', 7, 3); px(g, 4, 13, '#c89a5a', 7, 1);                                                                           // a basket in the stern
      if (nt) { px(g, 39, 8, INK, 1, 7); px(g, 37, 9, '#a8402e', 5, 1); px(g, 37, 10, '#ffe08a', 5, 4); px(g, 37, 14, '#a8402e', 5, 1); }
      px(g, 0, 22, WAKE, 6, 1); px(g, 2, 23, WAKE, 36, 1); px(g, 36, 22, WAKE, 6, 1);
    } });
    const motor = (hull, stripe) => ({ w: 52, h: 24, draw(g, nt) {   // long boat with an outboard, bananas and crates
      const dk = mix(hull, '#000000', 0.3);
      head(g, 7, 1, FUR[1]); px(g, 5, 2, '#e8d08a', 18, 2); px(g, 9, 0, '#e8d08a', 10, 2); px(g, 9, 1, '#c8372d', 10, 1);                     // straw hat with a band
      px(g, 9, 13, '#3a6ab0', 10, 4); px(g, 5, 14, FUR[1], 5, 2);                                                                             // a hand on the tiller
      px(g, 24, 9, '#8ac84a', 12, 6); px(g, 25, 8, '#a8dc5a', 9, 1); px(g, 26, 11, '#5a9a3a', 8, 1); for (let q = 25; q < 36; q += 3) px(g, q, 9, '#c8e86a', 1, 3);   // bananas
      px(g, 38, 7, '#a87a4a', 8, 8); px(g, 38, 7, '#c89a5a', 8, 1); px(g, 41, 8, '#7a5234', 1, 7); px(g, 38, 11, '#7a5234', 8, 1);
      px(g, 0, 10, '#3a3a44', 3, 10); px(g, 0, 8, '#5a5a66', 5, 3); px(g, 1, 9, '#8a8a94', 2, 1); px(g, 0, 20, '#8a8a94', 2, 2);             // outboard motor
      px(g, 3, 14, hull, 46, 1); px(g, 3, 15, hull, 47, 5); px(g, 49, 13, hull, 3, 3); px(g, 50, 16, hull, 1, 2); px(g, 3, 14, mix(hull, '#ffffff', 0.3), 46, 1);
      px(g, 3, 17, stripe, 47, 2); px(g, 5, 20, dk, 43, 1); px(g, 7, 21, dk, 38, 1);
      px(g, 50, 11, nt ? '#fff6c8' : '#f4f4f4', 2, 2);
      px(g, 0, 22, WAKE, 10, 1); px(g, 0, 23, WAKE, 44, 1); px(g, 44, 22, WAKE, 6, 1);
    } });
    const riverboat = { w: 104, h: 39, draw(g, nt) {   // two decks under a tin roof: passengers at the rail above, at the windows below
      const teal = '#2a8a7a', tealD = '#1e6a5e', cream = '#f4efe6', shade = '#d8d0c0', gl = winC(nt);
      px(g, 12, 0, teal, 78, 2); px(g, 12, 2, tealD, 78, 1); px(g, 12, 0, '#4aa898', 78, 1); px(g, 50, 0, '#c8372d', 2, 1);
      px(g, 13, 3, nt ? '#8a7440' : '#35544e', 76, 10);                                                                                       // the shade under the roof
      for (let q = 14; q < 90; q += 15) px(g, q, 3, cream, 1, 11);                                                                            // roof posts
      for (let q = 17, i = 0; q < 80; q += 15, i++) if (i !== 2) animal(g, q + (i % 2) * 2, 4, i * 5 + 1, 3);
      px(g, 13, 13, shade, 76, 1); px(g, 13, 14, cream, 76, 3); for (let q = 14; q < 88; q += 3) px(g, q, 14, shade, 1, 3);                   // rail
      px(g, 7, 17, teal, 88, 2); px(g, 7, 19, tealD, 88, 1);
      px(g, 7, 20, cream, 90, 12);
      for (let q = 10, i = 0; q < 60; q += 14, i++) { px(g, q, 20, gl, 12, 11); px(g, q, 31, shade, 12, 1); if (i % 3 !== 1) animal(g, q + 1, 21, i * 7 + 2, 1); }
      px(g, 67, 20, '#7a4a2c', 9, 12); px(g, 69, 22, gl, 5, 5);                                                                               // door
      px(g, 80, 20, gl, 15, 11); animal(g, 83, 21, 3, 1); px(g, 93, 25, SIL, 1, 5); px(g, 80, 31, shade, 15, 1);                              // wheelhouse, the skipper
      px(g, 1, 32, cream, 102, 2); px(g, 100, 29, cream, 4, 3); px(g, 1, 34, '#e0562e', 100, 2); px(g, 4, 36, '#7a4a2c', 94, 1);
      for (let q = 8; q < 94; q += 16) { px(g, q, 32, '#e8483a', 5, 3); px(g, q + 1, 33, cream, 3, 1); }                                      // life rings
      px(g, 102, 26, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 29, '#d8352a', 2, 3);
      px(g, 0, 37, WAKE, 10, 1); px(g, 0, 38, WAKE, 94, 1); px(g, 92, 37, WAKE, 9, 1);
    } };
    const raft = { w: 52, h: 31, draw(g, nt) {   // log raft with a crate and a lantern pole, poled along by an animal standing on it
      const fur = FUR[2];
      px(g, 47, 7, INK, 1, 18); px(g, 43, 8, INK, 5, 1); px(g, 42, 9, '#a8402e', 5, 1); px(g, 42, 10, nt ? '#ffe08a' : '#f6e6b4', 5, 5); px(g, 42, 15, '#a8402e', 5, 1);
      px(g, 3, 14, '#a87a4a', 13, 11); px(g, 3, 14, '#c89a5a', 13, 1); px(g, 9, 15, '#7a5234', 1, 10); px(g, 3, 19, '#7a5234', 13, 1);
      px(g, 22, 20, fur, 3, 5); px(g, 27, 20, fur, 3, 5); px(g, 21, 12, '#e0562e', 10, 8); px(g, 21, 12, '#f08a6a', 10, 1); head(g, 19, 0, fur);
      line(g, 35, 3, 39, 29, '#8a5a34'); px(g, 30, 14, fur, 7, 2);                                                                            // the pole, a paw on it
      px(g, 1, 25, '#b8895a', 50, 3); for (let q = 1; q < 50; q += 6) px(g, q, 25, '#7a5234', 1, 3); px(g, 1, 25, '#d8ac7a', 50, 1); px(g, 0, 28, '#7a5234', 52, 1);
      px(g, 0, 29, WAKE, 6, 1); px(g, 1, 30, WAKE, 44, 1);
    } };
    // Jeeps on the dirt track are drawn here, not as lane traffic: every engine lane shares one vehicle list, and those are boats.
    const jeeps = new Map();
    function jeep(i, nt) {
      const key = i + '|' + nt; if (jeeps.has(key)) return jeeps.get(key);
      const cv2 = document.createElement('canvas'); cv2.width = 54; cv2.height = 31; const g = cv2.getContext('2d'), body = ['#6a8a3a', '#d8a83a'][i], dk = mix(body, '#000000', 0.3), lt = mix(body, '#ffffff', 0.3), bar = '#3a3a33';
      const fur = FUR[i ? 0 : 2];
      g.translate(54, 0); g.scale(-1, 1);                                                                 // drawn facing right, driven to the left
      px(g, 12, 0, bar, 28, 1); px(g, 12, 1, bar, 2, 16); px(g, 38, 1, bar, 2, 16); px(g, 43, 7, bar, 1, 9); px(g, 44, 8, winC(nt), 2, 8);    // roll bar, windscreen
      head(g, 19, 2, fur); px(g, 21, 14, '#f4efe6', 11, 3); px(g, 31, 14, fur, 6, 2); px(g, 37, 11, bar, 1, 6);                               // the driver, a paw on the wheel
      px(g, 0, 11, '#1e1e24', 4, 13); px(g, 0, 15, '#8a8a94', 3, 5);                                                                          // spare wheel
      px(g, 2, 17, body, 50, 10); px(g, 42, 15, body, 11, 2); px(g, 2, 17, lt, 40, 1); px(g, 42, 15, lt, 10, 1); px(g, 2, 27, dk, 50, 1); px(g, 52, 17, dk, 1, 10);
      px(g, 17, 18, dk, 1, 9); px(g, 39, 18, dk, 1, 9); px(g, 33, 20, bar, 4, 1); px(g, 5, 20, lt, 9, 1); px(g, 44, 19, dk, 7, 1); px(g, 44, 21, dk, 7, 1);
      arch(g, 7, 22, body); arch(g, 38, 22, body); px(g, 51, 26, '#b4b8c2', 3, 2); px(g, 0, 26, '#b4b8c2', 2, 2); lights(g, 54, 18, nt, 4);
      jeeps.set(key, cv2); return cv2;
    }
    function macaw(g, x, y, f, body, wing, tail) {
      px(g, x - 6, y + 1, tail, 5, 1); px(g, x - 2, y, body, 5, 2); px(g, x + 3, y - 1, body, 2, 2); px(g, x + 4, y - 1, '#f4f0e8'); px(g, x + 5, y, '#2a2a33');
      if (f) { px(g, x - 1, y - 3, wing, 3, 3); px(g, x, y - 4, wing, 2, 1); } else { px(g, x - 1, y + 1, wing, 3, 3); px(g, x, y + 4, wing, 2, 1); }
    }
    function anim(g, c, t) {
      const { P, GROUND, CX, W, H } = c, nt = P.light !== 'day';
      for (let i = 0; i < W / 22; i++) {                                                                  // glints drifting down the river
        const x = ((hash(i, 81) % W) + Math.floor(t * (5 + (i % 3) * 2))) % W, y = GROUND + 43 + (hash(i, 82) % Math.max(1, H - GROUND - 45));
        if ((Math.floor(t * 2) + i) % 4) px(g, x, y, P.waterL, 3 + (hash(i, 83) % 3), 1);
      }
      const span = W + 220;
      for (let i = 0; i < 2; i++) {
        const x = Math.round(span - 100 - ((i * span * 0.55 + t * 21) % span)), bump = reducedMotion ? 0 : (Math.floor(t * 5 + i) % 4 === 0 ? 1 : 0);
        if (nt) { g.fillStyle = '#fff6c820'; g.fillRect(x - 18, GROUND + 22, 18, 8); g.fillRect(x - 10, GROUND + 23, 10, 6); }
        g.drawImage(jeep(i, nt), x, GROUND + 5 - bump);
      }
      if (P.lit) {
        const tick = reducedMotion ? 0 : Math.floor(t * 3);
        geo.lamps.forEach(([x, y], i) => { const r = hash(i, tick) % 5; if (r === 0) px(g, x - 1, y - 1, '#ffc860', 3, 3); else if (r === 1) { g.fillStyle = '#ffd07030'; g.fillRect(x - 3, y - 3, 7, 7); px(g, x, y, '#ffffff'); } });
        for (let i = 0, n = Math.round(W / (P.night ? 7 : 16)); i < n; i++) {                              // fireflies
          const ph = (t * 0.5 + (hash(i, 93) % 100) / 100) % 1; if (ph > 0.5 && !reducedMotion) continue;
          const x = (hash(i, 91) % W) + Math.round(Math.sin(t * 0.5 + i) * 6), y = GROUND - 3 - (hash(i, 92) % 150) + Math.round(Math.cos(t * 0.37 + i * 2) * 4);
          g.fillStyle = '#d8ff6a40'; g.fillRect(x - 1, y - 1, 3, 3); px(g, x, y, ph < 0.1 || ph > 0.4 ? '#c8f060' : '#f4ffb0');
        }
      }
      for (let k = 0; k < 4; k++) {                                                                       // wisps of mist drifting past, kept off the office
        const w = 46 + (hash(k, 71) % 40), x = Math.round(((hash(k, 72) % (W + 160)) + t * (1.5 + k * 0.6)) % (W + 160)) - 100, y = GROUND - 50 - (hash(k, 73) % 90);
        if (x + w > CX - 104 && x < CX + 104) continue;
        g.globalAlpha = P.light === 'day' ? 0.16 : 0.22; px(g, x + 6, y, P.mist, w - 14, 1); px(g, x, y + 1, P.mist, w, 2); px(g, x + 10, y + 3, P.mist, w - 16, 1); g.globalAlpha = 1;
      }
      if (!P.night && !reducedMotion) {                                                                   // a pair of macaws crosses the sky now and then
        const ph = (t + 30) % 38;
        if (ph < 15) { const u = ph / 15, x = Math.round(-30 + u * (W + 60)), y = Math.max(30, GROUND - 250) + 26 - Math.round(Math.sin(u * Math.PI) * 14), f = Math.floor(t * 5) % 2;
          macaw(g, x, y, f, '#e83a3a', '#3a7ae8', '#ffd34a'); macaw(g, x - 17, y + 7 + Math.round(Math.sin(t * 2) * 2), 1 - f, '#3a8ae8', '#ffd34a', '#2a5ab0'); }
      }
    }
    return city({ id: 'amazon', place: 'manaus', name: { en: 'Amazon rainforest', ko: '아마존 열대우림', ja: 'アマゾンの熱帯雨林' },
      sky: { day: ['#58b8e8', '#dcf4e0'], dawn: ['#56689e', '#ffd2b0'], dusk: ['#46347c', '#ff9c6e'], night: ['#050f26', '#1a3a4c'] },
      pal: { canA: ['#a4d6c4', '#1a3a56'], canAL: ['#bce2d0', '#22465e'], canB: ['#68b68e', '#143644'], canBL: ['#84ca9e', '#1c4650'], canC: ['#34905c', '#0f2e36'], canCL: ['#4aa86a', '#184046'],
        canCD: ['#22704a', '#0a222c'], trunkF: ['#3a6a4a', '#0c1c26'], mist: ['#f6fff6', '#a8c4e0'],
        leaf: ['#3fa85a', '#1a4c42'], leafL: ['#74d06a', '#286454'], leafD: ['#267c4a', '#113630'], leafS: ['#1a6240', '#0c2a2a'], vine: ['#2f8a4a', '#143c34'], rib: ['#b4e88a', '#3a7a5e'],
        crown: ['#48b85e', '#1f5c48'], crownL: ['#8ade70', '#30805c'], crownD: ['#288a4c', '#13423a'], crownS: ['#1c6e42', '#0e3230'],
        bark: ['#a07c58', '#4e4044'], barkL: ['#c09c72', '#665654'], barkD: ['#735440', '#342a32'],
        wood: ['#cc965c', '#7c5c4c'], woodL: ['#e8ba80', '#98745c'], woodD: ['#98663c', '#563e38'], seam: ['#b47e4a', '#684a42'], rope: ['#e8d8a8', '#8a7c6c'],
        thatch: ['#dcb85c', '#7c6c54'], thatchL: ['#f4d884', '#988666'], thatchD: ['#aa863c', '#564a40'],
        walk: ['#c2925e', '#5e4c4a'], walkL: ['#dcb07c', '#74605a'], walkD: ['#9a6e42', '#46383a'],
        dirt: ['#c8a068', '#4c4246'], dirtD: ['#aa824e', '#3c343a'], dirtL: ['#dcb884', '#5c5054'], grass: ['#58b85a', '#1e4e42'], grassD: ['#3a9448', '#163a34'],
        water: ['#48aaa0', '#113a4a'], waterL: ['#92dcca', '#2a6070'], waterD: ['#2e8c88', '#0c2c3c'], pad: ['#4ab45a', '#1c4e44'], padL: ['#84d870', '#2c6a54'],
        hull: ['#a8683a', '#5a4038'], hullD: ['#7a4a2c', '#3e2c2c'] },
      tower: treehouse, drawFar, drawNear, drawStreet, anim,
      vehicles: [canoe('#a8683a', FUR[0], '#e0562e'), motor('#f4efe6', '#2a8a9a'), riverboat, canoe('#8a5a34', FUR[2], '#3a8ae8'), raft, motor('#e8c84a', '#c8372d'), canoe('#b8743a', FUR[1], '#58b85a')] });
  })();
  // ── THEME amazon END

  // ── THEME cairo BEGIN
  // ── Cairo: the office is a stepped sandstone pyramid (a floor of windows on every step, a pylon door, the name in a
  //    cartouche, a gold cap with the cast's ears) and a sphinx with a cat's face lies beside it. Behind: dunes, far pyramids
  //    and the Nile with lateen sails; along the street mud-brick houses with awnings, market stalls, palms and torches,
  //    all drawn at the walking animals' scale (doors 22 px, a 28 px ground floor).
  //    A camel caravan plods along the back of the pavement (drawn in anim, so its legs can move; vehicles are still sprites).
  THEMES.cairo = (() => {
    const geo = { torches: [], lanterns: [], sphinx: null, cap: null };
    const INK = '#2a1a12';
    // What a Cairo bazaar sells: spices and sweets, cloth and carpets, metalwork, scent, street food.
    const SIGNS = [['BAZAAR', '#a8392a', '#ffe8b0'], ['SPICE', '#c8641e', '#fff3d0'], ['TEA', '#1e6a5a', '#fff3b0'], ['CARPETS', '#7a2a4a', '#ffd9a0'], ['DATES', '#5a3424', '#ffd9a0'],
      ['PAPYRUS', '#e8dcb0', '#5a3a1e'], ['FALAFEL', '#2f6a3a', '#ffe8b0'], ['LAMPS', '#2a3a7a', '#ffd84a'], ['CAFE', '#1e4a6a', '#fff3b0'], ['BREAD', '#b8823e', '#2a1a12'], ['POTS', '#a85a36', '#fff3d0'],
      ['PERFUME', '#7a4ad8', '#ffe8b0'], ['COPPER', '#b8642e', '#fff3d0'], ['BRASS', '#c8a030', '#3a2a1e'], ['SILVER', '#c8ccd2', '#2a3a7a'], ['GOLD', '#3a2a1e', '#e8c84a'],
      ['COTTON', '#f4efe6', '#2a4a8a'], ['LINEN', '#e8dcb0', '#7a2a4a'], ['SILK', '#d86aa8', '#fff3d0'], ['INCENSE', '#5a1a2a', '#ffd9a0'], ['HENNA', '#a8392a', '#ffd84a'],
      ['COFFEE', '#3a2a1e', '#ffe8b0'], ['KOSHARI', '#c8641e', '#ffffff'], ['KEBAB', '#7a2a1e', '#ffd84a'], ['SHAWARMA', '#a85a36', '#ffffff'], ['FIGS', '#7a2a6a', '#ffe8b0'],
      ['OLIVES', '#5a6a2a', '#fff3d0'], ['HONEY', '#e8b83a', '#3a2a1e'], ['NUTS', '#6a4a2a', '#ffe8b0'], ['SWEETS', '#f2a6b8', '#7a2a4a'], ['BAKLAVA', '#c8a030', '#5a1a2a'],
      ['JUICE', '#e8862c', '#ffffff'], ['MANGO', '#ffcf3f', '#a8392a'], ['SUGARCANE', '#3f9b4a', '#fff3b0'], ['SANDALS', '#8a5c3c', '#fff3d0'], ['SCARVES', '#1e8a8a', '#ffffff'],
      ['TENTS', '#a8392a', '#f4efe6'], ['BASKETS', '#b8823e', '#3a2a1e'], ['BEADS', '#2a5aa8', '#ffd84a'], ['GEMS', '#1e4a6a', '#7fffd0'], ['SCARABS', '#1e6a5a', '#e8c84a'],
      ['SOUVENIRS', '#2a3a7a', '#ffe8b0'], ['MAPS', '#e8dcb0', '#2a3a7a'], ['BOOKS', '#2a4a3a', '#f4efe6'], ['INK', '#2a2a33', '#f4efe6'], ['GLASS', '#7fd1ff', '#1a2a5a'],
      ['ALABASTER', '#f4efe6', '#7a4a2a'], ['LEATHER', '#6a4426', '#ffd9a0'], ['SADDLES', '#5a3a1e', '#ffcf3f'], ['TAILOR', '#7a2a4a', '#ffffff'], ['BARBER', '#f4f4f4', '#a8392a'],
      ['HAMMAM', '#1e8a8a', '#fff3d0'], ['OUD', '#5a3424', '#e8c84a'], ['DRUMS', '#a8392a', '#ffffff'], ['TILES', '#2a5aa8', '#ffffff'], ['SOAP', '#a8dcc0', '#2a4a3a'],
      ['OILS', '#5a6a2a', '#ffd84a'], ['HERBS', '#3f9b4a', '#ffffff'], ['SAFFRON', '#e8862c', '#5a1a2a'], ['CUMIN', '#b8823e', '#fff3d0'], ['SESAME', '#e8dcb0', '#3a2a1e'],
      ['BEANS', '#7a4a2a', '#ffffff'], ['RICE', '#f4efe6', '#a8392a'], ['FISH', '#2a5aa8', '#fff3b0'], ['HIBISCUS', '#b8262a', '#ffd9a0']];
    // Where the big pieces stand. The pyramid is as wide as the part of the street you can see without panning (W includes
    // the swipe margin PAN on touch screens), so its corners never fall off a phone; the sphinx overlaps its right corner.
    function plan(c) {
      const { W, CX, GROUND } = c, vis = W - 2 * PAN, R = Math.min(132, (vis >> 1) - 3), nT = clamp(Math.round(R / 14.5), 7, 9), th = 20, capH = 12;
      const top = GROUND - nT * th - capH, obx = CX - clamp(R - 22, 58, 104) - 7;
      // the sphinx: its whole body stays on screen. On narrow screens it cannot move further in than the door's torch,
      // so its back is drawn up to 14 px shorter (cut); and where its head comes in under the engine's hint above the
      // door, it lies with its chin down on its paws (drop) so the face is below the hint.
      const sx = CX + clamp((vis >> 1) - 84, 24, R - 34), cut = clamp(sx + 83 - (CX + (vis >> 1)), 0, 14), drop = sx - CX < 78 ? 16 : 0;
      return { R, nT, th, capH, top, sx, sxEnd: sx + 80 - cut, obx, drop, cut };
    }
    // A brazier on a pole; anim draws the flame (and its glow after dark). Street torches stand taller than an animal;
    // the pair at the pyramid's door keeps its first size.
    function torch(g, c, x, base, h = 31) {
      const { P } = c;
      if (h < 20) { px(g, x, base - h, P.wood, 2, h); px(g, x - 1, base - 2, P.wood, 4, 2); px(g, x - 2, base - h - 2, P.iron, 6, 2); px(g, x - 3, base - h - 3, P.iron, 8, 1); geo.torches.push([x, base - h - 4, 0]); return; }
      px(g, x, base - h, P.wood, 3, h); px(g, x, base - h, P.woodD, 1, h); px(g, x - 1, base - 3, P.wood, 5, 3); px(g, x - 2, base - 1, P.woodD, 7, 1);
      for (const dy of [7, 9, 18]) px(g, x, base - h + dy, P.gold, 3, 1);
      px(g, x - 1, base - h - 1, P.iron, 5, 1); px(g, x - 3, base - h - 4, P.iron, 9, 3); px(g, x - 4, base - h - 5, P.iron, 11, 1); px(g, x - 3, base - h - 4, mix(P.iron, '#ffffff', 0.25), 1, 3);
      geo.torches.push([x + 1, base - h - 6, 1]);
    }
    // Distant pyramid seen from a corner: sunlit left face, shaded right face, faint courses.
    function farPyr(g, P, cx, base, h) {
      for (let i = 0; i < h; i++) {
        const y = base - h + i, l = Math.round(i * 0.82), m = Math.round(i * 0.22);
        px(g, cx - l, y, i % 7 === 6 ? P.pyrFC : P.pyrF, l + m + 1, 1); px(g, cx + m + 1, y, P.pyrFD, l - m, 1);
      }
    }
    const tinyPalm = (g, P, x, base, h) => { px(g, x, base - h, P.palmFD, 1, h); px(g, x - 3, base - h - 1, P.palmF, 7, 1); px(g, x - 2, base - h - 2, P.palmF, 5, 1); px(g, x - 4, base - h, P.palmF, 2, 1); px(g, x + 3, base - h, P.palmF, 2, 1); px(g, x - 4, base - h + 1, P.palmFD); px(g, x + 4, base - h + 1, P.palmFD); };
    function felucca(g, P, x, y, dir) {   // lateen-rigged river boat
      px(g, x - 5, y, P.hull, 11, 2); px(g, x - 4, y + 2, P.hull, 9, 1); px(g, x, y - 10, P.hull, 1, 10);
      for (let r = 0; r < 9; r++) px(g, dir > 0 ? x + 1 : x - Math.round(r * 0.8), y - 10 + r, r % 3 === 2 ? P.sailD : P.sail, Math.round(r * 0.8) + 1, 1);
    }
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c, { R } = plan(c);
      geo.torches = []; geo.lanterns = []; geo.sphinx = null; geo.cap = null;
      ridge(g, c, GROUND - 56, 62, P.duneF, 3.3);
      for (const [dx, h] of [[-Math.round(R * 0.8), 80], [Math.round(R * 0.76), 60], [-R - 78, 70], [-R - 118, 44], [R + 86, 78], [R + 136, 50], [-R - 230, 60], [R + 250, 66]]) farPyr(g, P, CX + dx, GROUND - 58, h);
      const tops = ridge(g, c, GROUND - 52, 24, P.dune, 1.2);
      for (let x = 0; x < W; x++) { if (hash(x >> 1, 3) % 5 === 0) px(g, x, tops[x] + 3 + (hash(x, 4) % 12), P.duneD, 3, 1); px(g, x, tops[x], P.duneL); }   // wind ripples, a bright crest
      px(g, 0, GROUND - 53, P.sand, W, 53);
      // the Nile: green banks, a band of water with glints, a few sails
      px(g, 0, GROUND - 53, P.reed, W, 2); px(g, 0, GROUND - 51, P.nile, W, 9); px(g, 0, GROUND - 42, P.reed, W, 2); px(g, 0, GROUND - 40, P.reedD, W, 1);
      for (let x = (CX % 9); x < W; x += 9) { px(g, x + (hash(x, 5) % 5), GROUND - 50 + (hash(x, 6) % 7), P.nileL, 3 + (hash(x, 7) % 3), 1); if (hash(x, 8) % 3 === 0) px(g, x, GROUND - 54 - (hash(x, 9) % 2), P.reed, 2, 2); }
      for (let u = -W; u < W; u += 31) { const x = CX + u + (hash(u, 11) % 12); if (x > 4 && x < W - 4 && hash(u, 12) % 3) tinyPalm(g, P, x, hash(u, 13) % 2 ? GROUND - 53 : GROUND - 41, 9 + (hash(u, 14) % 5)); }
      for (let u = -W; u < W; u += 67) { const x = CX + u + (hash(u, 15) % 30); if (x > 8 && x < W - 8 && hash(u, 16) % 4) felucca(g, P, x, GROUND - 47 + (hash(u, 17) % 3), hash(u, 18) % 2 ? 1 : -1); }
      for (let x = 0; x < W; x += 2) if (hash(x, 19) % 6 === 0) px(g, x, GROUND - 37 + (hash(x, 20) % 34), P.sandD, 2 + (hash(x, 21) % 3), 1);
    }
    const AWN = [['#c8372d', '#f4efe6'], ['#1e8a8a', '#f4efe6'], ['#e08a2a', '#fff3d0'], ['#2a5aa8', '#f4efe6'], ['#7a2a6a', '#ffd9a0']];
    const awning = (g, P, x, y, w, k) => {   // striped canvas, 6 rows deep, a scalloped hem
      const [a, b] = AWN[hash(k, 31) % AWN.length], A = P.d(a, mix(a, '#141432', 0.4)), B = P.d(b, mix(b, '#141432', 0.4));
      for (let r = 0; r < 6; r++) for (let q = -r; q < w + r; q++) px(g, x + q, y + r, r === 5 ? mix(Math.floor((q + 40) / 4) % 2 ? A : B, '#000000', 0.15) : Math.floor((q + 40) / 4) % 2 ? A : B);
      for (let q = -5; q < w + 5; q++) if ((q + 40) % 4 < 3) px(g, x + q, y + 6, Math.floor((q + 40) / 4) % 2 ? A : B, 1, (q + 40) % 4 === 1 ? 2 : 1);
    };
    const FRUIT = ['#f29a2a', '#3fae5a', '#8a4a2a', '#e8d24a', '#d8452a'];
    const goods = (g, P, x, base, w, k) => {   // crates of oranges, melons and dates out on the pavement
      for (let q = 0, i = 0; q + 9 <= w; q += 10, i++) {
        const col = FRUIT[hash(k + i, 33) % 5], C = P.d(col, mix(col, '#141432', 0.35)), L = P.d(mix(col, '#ffffff', 0.4), mix(col, '#141432', 0.2));
        px(g, x + q, base - 6, P.wood, 9, 6); px(g, x + q, base - 6, P.woodD, 1, 6); px(g, x + q + 8, base - 6, P.woodD, 1, 6); px(g, x + q + 1, base - 3, P.woodD, 7, 1);
        px(g, x + q + 1, base - 8, C, 7, 3); px(g, x + q + 2, base - 9, C, 5, 1); px(g, x + q + 2, base - 9, L, 2, 1); px(g, x + q + 5, base - 8, L, 1, 1); px(g, x + q + 1, base - 7, L, 1, 1);
      }
    };
    const lantern = (g, P, x, y) => {   // a brass lamp on a chain
      px(g, x, y - 3, P.iron, 1, 3); px(g, x - 1, y, P.iron, 3, 1); px(g, x - 2, y + 1, P.iron, 5, 6); px(g, x - 1, y + 2, P.lit ? '#ffd76a' : '#e8c66a', 3, 4); px(g, x, y + 2, P.lit ? '#fff3c0' : '#f4dc94', 1, 4);
      px(g, x - 1, y + 7, P.iron, 3, 1); px(g, x, y + 8, P.gold); if (P.lit) geo.lanterns.push([x, y + 3]);
    };
    const jar = (g, P, x, base) => { px(g, x + 1, base - 9, P.pot, 5, 9); px(g, x, base - 7, P.pot, 7, 5); px(g, x + 2, base - 11, P.pot, 3, 2); px(g, x + 1, base - 12, P.pot, 5, 1); px(g, x + 1, base - 8, mix(P.pot, '#ffffff', 0.3), 1, 5); px(g, x + 5, base - 7, mix(P.pot, '#000000', 0.25), 2, 5); px(g, x, base - 5, P.gold, 7, 1); };
    // Date palm at street scale: a ringed trunk 3 px thick, long drooping fronds, clusters of dates under the crown.
    function datePalm(g, P, x, base, h, lean = 1) {
      const trunk = P.d('#9a7a52', '#4a3e3a'), ring = P.d('#7a5e3e', '#3a302e'), lt = P.d('#b89468', '#5c4e48'), leaf = P.d('#3f8a48', '#1e3a34'), leafL = P.d('#5aa85a', '#2a4a40');
      let tx = x;
      for (let y = 0; y < h; y++) { tx = x + Math.round(lean * Math.pow(y / h, 2) * 7); px(g, tx - (y < 4 ? 1 : 0), base - y, y % 4 === 3 ? ring : trunk, y < 4 ? 5 : 3, 1); if (y % 4 !== 3) px(g, tx, base - y, lt, 1, 1); }
      const ty = base - h;
      for (const [dx, up] of [[-1, 1.0], [1, 1.0], [-1, 0.5], [1, 0.5], [-1, 0], [1, 0], [-0.3, 1.5], [0.35, 1.6]]) {
        for (let q = 1; q < 19; q++) {
          const fx = tx + 1 + Math.round(dx * q * (up > 1.2 ? 0.5 : 1)), fy = ty - Math.round(q * (up > 1.2 ? 0.75 : up * 0.6)) + Math.round(q * q * 0.045);
          px(g, fx, fy, q % 3 ? leaf : leafL, 2, 2); if (q > 3 && q % 2) px(g, fx, fy + 2, leaf, 1, 2);
        }
      }
      px(g, tx - 1, ty, '#6a4a2a', 5, 3); px(g, tx - 3, ty + 3, '#e08a2a', 3, 4); px(g, tx + 3, ty + 3, '#c8641e', 3, 5); px(g, tx - 3, ty + 3, '#f2b04a', 1, 2);
    }
    // Mud-brick house at the animals' scale. The ground floor is 28 px: an arched double door (12 × 22) between two
    // latticed windows, or an open shop front under a striped awning with its name on a board above. Some have an upper
    // storey with arched windows (7 × 10) and wooden lattice bays. Flat roof with a parapet, a dome, jars or washing.
    function house(g, c, left, w, k) {
      const { P, GROUND } = c, shop = hash(k, 7) % 5 < 3 && pickSign(c, SIGNS, left + w / 2 < c.CX ? -1 : 1, tinyW, w - 12), two = hash(k, 4) % 3 !== 0;
      const G = 28, band = shop ? 12 : 0, U = two ? (shop ? 18 : 19) : 0, h = G + band + U + 3, top = GROUND - h, [body, shade] = P.houses[hash(k, 5) % P.houses.length], cx = left + (w >> 1);
      const lite = mix(body, '#ffffff', P.night ? 0.08 : 0.25);
      px(g, left, top, body, w, h); px(g, left + w - 3, top, shade, 3, h); px(g, left, top, mix(body, '#ffffff', P.night ? 0.06 : 0.18), 1, h);
      for (let n = 0; n < w * h / 50; n++) { const bx = left + 2 + (hash(k, n + 40) % (w - 9)), by = top + 5 + (hash(n, k + 41) % (h - 8)); px(g, bx, by, shade, 4, 1); if (n % 3 === 0) px(g, bx + 2, by + 2, shade, 4, 1); }   // brick showing through the plaster
      px(g, left - 1, top - 3, body, w + 2, 3); px(g, left - 1, top - 3, lite, w + 2, 1); px(g, left - 1, top, shade, w + 2, 1);
      const kind = hash(k, 6) % 5;
      if (kind === 0 && w > 30) {                                                                        // a small plastered dome
        for (let dy = 0; dy <= 9; dy++) { const hw = Math.round(11 * Math.sqrt(1 - Math.pow(dy / 10, 2))); px(g, cx - hw, top - 4 - dy, P.domeC, 2 * hw + 1, 1); px(g, cx + (hw >> 1), top - 4 - dy, P.domeD, hw - (hw >> 1) + 1, 1); }
        px(g, cx, top - 18, P.gold, 1, 4); px(g, cx - 1, top - 16, P.gold, 3, 1);
      } else if (kind === 1) { for (let x = left - 1; x < left + w; x += 8) px(g, x, top - 6, body, 4, 3); }   // crenellated parapet
      else if (kind === 2) { for (const dx of [5, 13, w - 12]) { px(g, left + dx, top - 9, P.pot, 5, 6); px(g, left + dx + 1, top - 11, P.pot, 3, 2); px(g, left + dx, top - 9, mix(P.pot, '#ffffff', 0.3), 1, 5); } }   // water jars on the roof
      else if (kind === 3) { px(g, left + 4, top - 15, P.wood, 1, 12); px(g, left + w - 5, top - 15, P.wood, 1, 12); px(g, left + 4, top - 14, P.wood, w - 8, 1); ['#f4f4f4', '#7fd1ff', '#f2a6b8', '#f4d24a', '#f4f4f4', '#a8dc8a'].forEach((cc, q) => { if (8 + q * 8 < w - 12) px(g, left + 8 + q * 8, top - 13, P.d(cc, mix(cc, '#141432', 0.4)), 5, 6 + (q % 2)); }); }   // washing on the roof
      c.roof(g, left - 1, top - 3, w + 2);
      for (let x = left + 4; x < left + w - 4; x += 8) { px(g, x, top + 3, P.wood, 2, 2); px(g, x, top + 5, shade, 2, 1); }   // beam ends
      if (two) {
        const wy = top + 8;
        for (let x = left + 6, i = 0; x + 8 < left + w - 4; x += 14, i++) {
          if (hash(k, 50 + i) % 3 === 0) {                                                               // lattice bay on brackets
            px(g, x - 2, wy - 2, P.wood, 11, 13); px(g, x - 3, wy - 3, P.woodD, 13, 1); for (let r = 0; r < 11; r++) for (let q = 0; q < 9; q++) if ((q + r) % 2) px(g, x - 1 + q, wy - 1 + r, P.lit ? '#ffcf7a' : P.woodD);
            px(g, x - 3, wy + 11, P.wood, 13, 1); px(g, x - 2, wy + 12, P.woodD, 2, 2); px(g, x + 7, wy + 12, P.woodD, 2, 2);
          } else {
            const gl = pane(P, x, wy);
            px(g, x - 1, wy + 1, P.wood, 9, 10); px(g, x, wy, P.wood, 7, 1); px(g, x + 1, wy - 1, P.wood, 5, 1); px(g, x, wy + 2, gl, 7, 8); px(g, x + 1, wy + 1, gl, 5, 1); px(g, x + 2, wy, gl, 3, 1);
            px(g, x + 3, wy, P.wood, 1, 10); px(g, x, wy + 5, P.wood, 7, 1); px(g, x - 2, wy + 11, lite, 11, 1); px(g, x - 1, wy + 12, shade, 9, 1);
          }
        }
        px(g, left, GROUND - G - band, shade, w - 3, 1); px(g, left + 1, GROUND - G - band + 1, lite, w - 4, 1);   // string course over the ground floor
      }
      if (shop) {
        const [str, bg, fg] = shop, sw = tinyW(str) + 6, inner = P.lit ? '#ffcf7a' : P.woodD, dim = P.lit ? '#e8a84a' : mix(P.woodD, '#000000', 0.25);
        tsign(g, left + ((w - sw) >> 1), GROUND - G - 11, str, P.d(bg, mix(bg, '#141432', 0.2)), fg);
        px(g, left + 3, GROUND - 26, inner, w - 6, 26); px(g, left + 3, GROUND - 26, dim, w - 6, 6); px(g, left + 3, GROUND - 26, dim, 2, 26); px(g, left + w - 5, GROUND - 26, dim, 2, 26);
        for (let x = left + 6, i = 0; x + 5 < left + w - 6; x += 7, i++) {                                 // carpets and cloth hung inside, shelves of pots behind
          const col = ['#c8372d', '#2a9a9a', '#e8b83a', '#7a2a6a', '#3a6ab0'][hash(k, 60 + i) % 5], C = P.d(col, mix(col, '#141432', 0.25)), hh = 8 + (hash(i, k) % 5);
          px(g, x, GROUND - 19, C, 5, hh); px(g, x + 1, GROUND - 17, mix(C, '#ffffff', 0.35), 3, 1); px(g, x + 1, GROUND - 19 + hh - 3, mix(C, '#ffffff', 0.35), 3, 1); px(g, x + 2, GROUND - 15, mix(C, '#000000', 0.3), 1, hh - 7);
        }
        px(g, left + 5, GROUND - 5, dim, w - 10, 1);
        px(g, left + 2, GROUND - 22, P.wood, 2, 22); px(g, left + w - 4, GROUND - 22, P.wood, 2, 22);
        awning(g, P, left + 2, GROUND - G, w - 4, k);
        const gw = Math.floor(((w - 8 - 16) >> 1) / 10) * 10;                                              // crates each side, the way in left clear
        goods(g, P, left + 4, GROUND, gw, k); goods(g, P, left + w - 4 - gw, GROUND, gw, k + 7);
        lantern(g, P, cx, GROUND - 18);
      } else {
        const dc = ['#2a8a8a', '#3a5aa8', '#7a4a2a', '#3a7a4a'][hash(k, 9) % 4], D = P.d(dc, mix(dc, '#141432', 0.4)), Dd = mix(D, '#000000', 0.22), Dl = mix(D, '#ffffff', 0.2);
        px(g, cx - 7, GROUND - 23, shade, 14, 23); px(g, cx - 6, GROUND - 24, shade, 12, 1); px(g, cx - 4, GROUND - 25, shade, 8, 1);                 // arched frame
        px(g, cx - 6, GROUND - 22, D, 12, 22); px(g, cx - 5, GROUND - 23, D, 10, 1); px(g, cx - 3, GROUND - 24, D, 6, 1); px(g, cx - 6, GROUND - 22, Dl, 1, 22);
        for (const dx of [-5, 1]) { px(g, cx + dx, GROUND - 19, Dd, 4, 7); px(g, cx + dx, GROUND - 9, Dd, 4, 7); px(g, cx + dx + 1, GROUND - 18, D, 2, 5); }                   // panels
        px(g, cx, GROUND - 24, Dd, 1, 24); px(g, cx - 2, GROUND - 11, P.gold, 1, 2); px(g, cx + 1, GROUND - 11, P.gold, 1, 2); px(g, cx - 5, GROUND - 21, P.gold); px(g, cx + 4, GROUND - 21, P.gold);
        px(g, cx - 8, GROUND - 1, lite, 16, 1);
        for (const s2 of [-1, 1]) { const x = cx + s2 * 17 - 3; if (x > left + 3 && x + 8 < left + w - 4) {                                              // windows behind a wooden lattice
          px(g, x - 1, GROUND - 21, P.wood, 9, 12); px(g, x, GROUND - 22, P.wood, 7, 1); px(g, x, GROUND - 20, pane(P, x, 3), 7, 10);
          for (let r = 0; r < 10; r++) for (let q = 0; q < 7; q++) if ((q + r) % 3 === 0) px(g, x + q, GROUND - 20 + r, P.wood); px(g, x - 2, GROUND - 9, lite, 11, 1);
        } }
        px(g, cx + 8, GROUND - 26, P.iron, 3, 1); lantern(g, P, cx + 10, GROUND - 22);
        if (hash(k, 10) % 2) jar(g, P, left + 3, GROUND);                                                 // a big jar by the wall
      }
    }
    // Market stall: a striped canopy on two poles over a clothed table heaped with fruit, a lantern under the canopy,
    // a sack beside it. The table top is at an animal's chest.
    function stall(g, c, x, w, k) {
      const { P, GROUND } = c;
      px(g, x, GROUND - 32, P.wood, 2, 32); px(g, x + w - 2, GROUND - 32, P.wood, 2, 32); px(g, x, GROUND - 32, P.woodD, 1, 32);
      px(g, x + 2, GROUND - 14, P.wood, w - 4, 2); px(g, x + 2, GROUND - 14, mix(P.wood, '#ffffff', 0.2), w - 4, 1);
      const [a, b] = AWN[hash(k, 35) % AWN.length], A = P.d(a, mix(a, '#141432', 0.4)), Bc = P.d(b, mix(b, '#141432', 0.4));
      for (let q = 3; q < w - 3; q++) px(g, x + q, GROUND - 12, Math.floor(q / 3) % 2 ? A : Bc, 1, 12 - (q % 3 === 1 ? 1 : 0));   // cloth to the ground
      px(g, x + 3, GROUND - 12, P.woodD, w - 6, 1);
      for (let q = 3, i = 0; q + 7 < w - 2; q += 8, i++) { const col = FRUIT[hash(k + i, 34) % 5], C = P.d(col, mix(col, '#141432', 0.35)), L = P.d(mix(col, '#ffffff', 0.4), mix(col, '#141432', 0.2));
        px(g, x + q, GROUND - 17, C, 7, 3); px(g, x + q + 1, GROUND - 19, C, 5, 2); px(g, x + q + 2, GROUND - 20, C, 3, 1); px(g, x + q + 2, GROUND - 19, L, 2, 1); px(g, x + q + 1, GROUND - 17, L, 1, 1); px(g, x + q + 5, GROUND - 16, L, 1, 1); }
      awning(g, P, x - 1, GROUND - 37, w + 2, k + 3); lantern(g, P, x + (w >> 1), GROUND - 27);
      px(g, x + 5, GROUND - 30, P.woodD, 1, 4); px(g, x + 4, GROUND - 26, '#8a4a2a', 3, 5); px(g, x + w - 7, GROUND - 30, P.woodD, 1, 3); px(g, x + w - 8, GROUND - 27, '#e8d24a', 3, 4);   // dates and bananas hung up
      px(g, x + w + 1, GROUND - 8, P.d('#d8c8a0', '#6e6880'), 6, 8); px(g, x + w + 2, GROUND - 10, P.d('#d8c8a0', '#6e6880'), 4, 2); px(g, x + w + 2, GROUND - 9, P.d('#b8a880', '#565068'), 4, 1); px(g, x + w + 5, GROUND - 7, P.d('#b8a880', '#565068'), 2, 7);
    }
    function drawNear(g, c) {
      const { P, GROUND } = c, pl = plan(c), posts = [];
      row(c, { start: pl.R + 12, margin: 70, key: (s, i) => s * 91 + i * 5 + 4242, w: (k) => (hash(k, 2) % 4 === 0 ? 36 : 46 + (hash(k, 1) % 18)), gap: (k) => (hash(k, 9) % 3 === 0 ? 22 : 5) }, (left, w, k, side, i) => {
        if (side > 0 && left < pl.sxEnd + 10) return;                                                    // the sphinx lies here
        if (hash(k, 9) % 3 && i % 2 === 0) posts.push(side < 0 ? left - 4 : left + w + 1);                // a torch where two walls meet, clear of the shop signs
        if (hash(k, 9) % 3 === 0) datePalm(g, P, side < 0 ? left - 12 : left + w + 10, GROUND, 56 + (hash(k, 10) % 22), side);
        if (hash(k, 2) % 4 === 0) stall(g, c, left + 2, w - 4, k); else house(g, c, left, w, k);
      });
      for (const x of posts) torch(g, c, x, GROUND);
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W, H } = c, pl = plan(c);
      return streetBase(g, c, { centre: 'dash', slab: 9, furniture(g2) {
        for (let x = 0; x < W; x += 3) if (hash(x, 36) % 5 === 0) px(g2, x, GROUND + 9 + (hash(x, 37) % (H - GROUND - 11)), P.dust, 3 + (hash(x, 38) % 4), 1);   // sand blown over the road
        for (let x = 0; x < W; x++) if (hash(x >> 2, 39) % 3 === 0) px(g2, x, GROUND + 6, P.sand, 1, 1 + (hash(x >> 2, 40) % 2));
      } });
    }
    // The landmark: a lying sphinx (body side-on, facing the door) whose head, in a striped headcloth, is a cat's — ears
    // through the cloth, kohl-lined green eyes, pink nose, whiskers. anim makes it blink.
    function catSphinx(g, c, x, base, drop = 0, cut = 0) {   // drop: the head lowered that many px (chin on the paws); cut: the back that much shorter
      const { P } = c, st = P.stone, sl = P.stoneL, sd = P.stoneD, so = P.stoneO, b = base - 5, hx = x + 24, hy = b - 57 + drop;
      const gold = P.d('#e8b83a', '#b8923e'), blue = P.d('#2f6fb8', '#27468a'), pink = P.d('#f2a6b8', '#c08a9c');
      px(g, x - 3, base - 5, sd, 84 - cut, 5); px(g, x - 3, base - 5, sl, 84 - cut, 1); for (let q = x + 4; q < x + 80 - cut; q += 11) px(g, q, base - 4, so, 1, 4);   // plinth
      const bx = x; x -= cut;                                                                             // everything behind the shoulders shifts forward by cut
      // tail up behind the haunch, tip curled forward
      px(g, x + 75, b - 24, so, 4, 24); px(g, x + 76, b - 23, st, 2, 23); px(g, x + 71, b - 27, so, 7, 4); px(g, x + 72, b - 26, st, 5, 2);
      // back and haunch as one line: level behind the shoulders, rising over the hip, rounding down to the tail
      for (let dx = 34 + cut; dx <= 74; dx++) {
        const h = dx < 50 ? 24 : dx < 62 ? 24 + Math.round(5 * (dx - 50) / 12) : Math.round(29 * Math.sqrt(Math.max(0, 1 - Math.pow((dx - 62) / 13, 2))));
        if (h < 2) continue;
        px(g, x + dx, b - h, st, 1, h); px(g, x + dx, b - h, so); px(g, x + dx, b - h + 1, sl, 1, dx < 66 ? 2 : 1); if (dx > 68) px(g, x + dx, b - h + 2, sd, 1, h - 2);
      }
      for (let a = 0; a <= 24; a++) { const an = Math.PI * (1 + a / 48); px(g, x + 63 + Math.round(Math.cos(an) * 13), b - 12 + Math.round(Math.sin(an) * 14), sd); }   // the curve of the thigh
      px(g, x + 36 + cut, b - 3, sd, 16 - cut, 3);                                                        // the belly in shade
      for (const [dx, dy, w] of [[38, 15, 5], [44, 9, 4], [40, 19, 3], [58, 16, 4]]) if (dx >= 38 + cut) px(g, x + dx, b - dy, sd, w, 1);   // weathered courses
      px(g, x + 50, b - 7, so, 26, 7); px(g, x + 51, b - 6, sl, 24, 6); px(g, x + 51, b - 2, st, 24, 2); px(g, x + 53, b - 4, so, 1, 4); px(g, x + 56, b - 4, so, 1, 4);   // hind paw
      x = bx;
      // chest and the forelegs stretched out in front
      px(g, x + 11, b - 30, so, 26, 30); px(g, x + 12, b - 30, st, 24, 30); px(g, x + 12, b - 30, sl, 4, 30); px(g, x + 31, b - 30, sd, 5, 30);
      px(g, x - 1, b - 9, so, 30, 9); px(g, x, b - 8, sl, 28, 8); px(g, x, b - 3, st, 28, 3); px(g, x - 1, b - 9, P.wall, 1, 1); px(g, x + 2, b - 5, so, 1, 5); px(g, x + 5, b - 5, so, 1, 5); px(g, x + 8, b - 5, so, 1, 5);
      // headcloth: striped dome, lappets falling to the chest
      const hwAt = (r) => (r < 1 ? 7 : r < 2 ? 10 : r < 3 ? 12 : r < 5 ? 13 : r < 19 ? 14 : 15);
      for (let r = -1; r < 30; r++) { const w = hwAt(Math.max(0, r)) + 1; px(g, hx - w, hy + r, so, 2 * w + 1, 1); }
      for (let r = 0; r < 29; r++) { const w = hwAt(r); px(g, hx - w, hy + r, r % 4 < 2 ? gold : blue, 2 * w + 1, 1); }
      // ears through the cloth
      for (const s of [-1, 1]) { tri(g, hx + s * 8, hy - 9, 10, so); tri(g, hx + s * 8, hy - 7, 8, sl); tri(g, hx + s * 8, hy - 3, 4, pink); }
      for (let r = 0; r < 2; r++) px(g, hx - hwAt(r), hy + r, r % 4 < 2 ? gold : blue, 2 * hwAt(r) + 1, 1);
      // the face: brow band, cheeks wider than the brow, a small chin
      px(g, hx - 10, hy + 5, gold, 21, 2); px(g, hx - 1, hy + 4, P.d('#2ab0a8', '#1e7a7a'), 3, 3);
      const fw = (r) => (r < 2 ? 9 : r < 5 ? 10 : r < 12 ? 11 : r < 14 ? 9 : r < 16 ? 7 : 4);
      for (let r = 0; r < 17; r++) { const w = fw(r); px(g, hx - w, hy + 7 + r, sl, 2 * w + 1, 1); if (r > 4) { px(g, hx - w, hy + 7 + r, st, 2, 1); px(g, hx + w - 1, hy + 7 + r, st, 2, 1); } }
      const ey = hy + 11;
      for (const s of [-1, 1]) {
        const ex = s < 0 ? hx - 8 : hx + 4;
        px(g, ex, ey, INK, 5, 1); px(g, s < 0 ? ex - 1 : ex + 5, ey + 1, INK); px(g, s < 0 ? ex - 2 : ex + 6, ey, INK);          // kohl line and wing
        px(g, ex + 1, ey + 1, P.night ? '#8dff8a' : '#4fbf62', 3, 3); px(g, ex + 2, ey + 1, INK, 1, 3); px(g, ex + 1, ey + 1, '#ffffff');
        px(g, ex, ey + 1, INK, 1, 2); px(g, ex + 4, ey + 1, INK, 1, 2); px(g, ex + 1, ey + 4, so, 3, 1);
        px(g, hx + s * 8 - (s > 0 ? 1 : 0), ey + 6, pink, 2, 1);                                           // blush
        px(g, s < 0 ? hx - 15 : hx + 9, ey + 5, s < 0 ? INK : INK, 7, 1); px(g, s < 0 ? hx - 14 : hx + 9, ey + 8, INK, 6, 1);   // whiskers
      }
      px(g, hx - 1, ey + 5, P.d('#e8788a', '#b86a80'), 3, 1); px(g, hx, ey + 6, P.d('#e8788a', '#b86a80'));
      px(g, hx, ey + 7, INK); px(g, hx - 2, ey + 8, INK, 2, 1); px(g, hx + 1, ey + 8, INK, 2, 1); px(g, hx - 3, ey + 7, INK); px(g, hx + 3, ey + 7, INK);
      // broad collar under the chin
      px(g, hx - 9, hy + 24, P.d('#2ab0a8', '#1e7a7a'), 19, 2); px(g, hx - 8, hy + 26, gold, 17, 1); px(g, hx - 7, hy + 27, P.d('#c8372d', '#8a2c3a'), 15, 2); px(g, hx - 5, hy + 29, gold, 11, 1);
      geo.sphinx = { hx, ey, lid: sl };
    }
    // Obelisk carrying the office name top to bottom (the blade sign of the other cities).
    function obelisk(g, c, x, base) {
      const { P } = c, chars = [...(c.blade || 'MEOW')], bh = chars.length * 13 + 6, top = base - 6 - bh;
      px(g, x - 3, base - 6, P.granD, 21, 6); px(g, x - 3, base - 6, P.granL, 21, 1); px(g, x - 1, base - 9, P.granD, 17, 3);
      px(g, x, top, P.gran, 15, bh - 3); px(g, x, top, P.granL, 2, bh - 3); px(g, x + 12, top, P.granD, 3, bh - 3);
      for (let r = 0; r < 8; r++) { px(g, x + 7 - r, top - 8 + r, P.gold, 2 * r + 1, 1); px(g, x + 7, top - 8 + r, P.goldD, r + 1, 1); }
      const ink = P.night ? '#ffe9a0' : '#4a2018';
      chars.forEach((ch, i) => text(g, ch, x + 8, top + 4 + i * 13, ink, { align: 'c' }));
      c.roof(g, x - 3, base - 6, 21);
      return { x: x - 3, y: top - 8, w: 21, h: base - top + 8 };
    }
    // The office is the pyramid: steps of sandstone, each with a row of windows; a winged sun and the name cartouche near
    // the top, a gold cap wearing the cast's ears, and a pylon doorway between two torches at the foot.
    function pyramidOffice(g, c) {
      const { P, GROUND, CX } = c, sp = c.species || 'cat', { R, nT, th, capH, top, sx, obx, drop, cut } = plan(c), capW = 14;
      const hwOf = (k) => Math.round(capW + (R - capW) * (k + 1) / nT), tierY = (k) => top + capH + k * th;
      const gold = P.gold, goldL = P.goldL, goldD = P.goldD;
      for (let k = 0; k < nT; k++) {
        const hw = hwOf(k), y0 = tierY(k), cut = Math.round(hw * 0.45), prev = k ? hwOf(k - 1) : capW;
        for (let r = 0; r < th; r++) {
          const w = hw - (r < 5 ? 2 : r < 12 ? 1 : 0), y = y0 + r;
          px(g, CX - w, y, P.wall, 2 * w, 1); px(g, CX + cut, y, P.wallS, w - cut, 1); px(g, CX - w, y, P.wallL, 2, 1); px(g, CX + w - 2, y, P.wallD, 2, 1); px(g, CX - w - 1, y, P.edge); px(g, CX + w, y, P.edge);
        }
        px(g, CX - hw + 2, y0, P.wallL, 2 * hw - 4, 2); px(g, CX - hw, y0 + th - 1, P.wallD, 2 * hw, 1);        // bright lip of the step, shadow at its foot
        px(g, CX - hw + 3, y0 + 10, P.joint, 2 * hw - 6, 1);
        for (let x = CX - hw + 5 + (k % 2) * 6; x < CX + hw - 4; x += 12) { px(g, x, y0 + 3, P.joint, 1, 7); if (x + 6 < CX + hw - 3) px(g, x + 6, y0 + 11, P.joint, 1, 8); }
        for (let n = 0; n < hw / 9; n++) { const x = CX - hw + 5 + (hash(n, k + 90) % (2 * hw - 14)); px(g, x, y0 + 4 + (hash(n, k + 91) % 13), hash(n, k + 92) % 2 ? P.wallL : P.wallD, 3, 1); }   // worn blocks
        c.roof(g, CX - hw + 2, y0, hw - 2 - prev); c.roof(g, CX + prev, y0, hw - 2 - prev);
      }
      // gold cap: a block with a little face, and the ears of whoever works here
      const cy = top;
      if (sp === 'dog') { for (const s of [-1, 1]) { px(g, CX + s * 14 - 3, cy - 1, INK, 7, 14); px(g, CX + s * 14 - 2, cy, '#a8683a', 5, 12); px(g, CX + s * 14 - 2 + (s > 0 ? 3 : 0), cy, '#8a5228', 2, 12); px(g, CX + s * 14 - 3, cy + 12, P.wallL, s < 0 ? 2 : 0, 1); } }
      else if (sp === 'dino') { for (const [dx, h] of [[-8, 6], [0, 9], [8, 6]]) { tri(g, CX + dx, cy - h, h, goldD); tri(g, CX + dx, cy - h + 3, h - 3, '#f2864a'); } }
      else if (sp === 'ocean') { for (let r = 0; r < 11; r++) { const right = CX + 5, left = CX + 5 - Math.round(r * 1.1); px(g, left, cy - 11 + r, goldD, right - left + 1, 1); if (r > 3) px(g, left + 2, cy - 11 + r, '#7fc8d8', Math.max(1, right - left - 2), 1); } }
      else if (sp === 'zoo' || sp === 'toy') { for (const s of [-1, 1]) { disc(g, CX + s * 10, cy - 2, 5, goldD); disc(g, CX + s * 10, cy - 2, 2, '#d2ad84'); } }
      else { for (const s of [-1, 1]) { tri(g, CX + s * 7, cy - 9, 9, goldD); tri(g, CX + s * 7, cy - 7, 7, gold); tri(g, CX + s * 7, cy - 3, 4, '#f2a6b8'); } }
      for (let r = 0; r < capH; r++) { const w = 11 + Math.round(3 * r / (capH - 1)); px(g, CX - w, cy + r, gold, 2 * w, 1); px(g, CX - w, cy + r, goldL, 3, 1); px(g, CX + w - 4, cy + r, goldD, 4, 1); }
      px(g, CX - 10, cy, goldL, 20, 1); px(g, CX - 6, cy + 4, INK, 2, 2); px(g, CX + 4, cy + 4, INK, 2, 2); px(g, CX - 1, cy + 7, '#e8788a', 2, 1); px(g, CX - 2, cy + 8, INK); px(g, CX + 1, cy + 8, INK);
      c.roof(g, CX - 10, cy, 20);
      geo.cap = { x: CX, y: cy };
      // step 0: winged sun
      { const y = tierY(0) + 10, span = hwOf(0) - 9, teal = P.d('#2ab0a8', '#1e7a7a'), blue = P.d('#2f6fb8', '#27468a');
        for (const s of [-1, 1]) [[span, blue], [span - 2, gold], [span - 5, teal]].forEach(([len, col], j) => { for (let q = 4; q < len; q++) px(g, CX + s * q - (s < 0 ? 0 : 0), y - 2 + j * 2 + (q > len - 3 ? -1 : 0), col, 1, 2); });
        disc(g, CX, y, 4, goldD); disc(g, CX, y, 3, P.d('#e8642a', '#d8703a')); px(g, CX - 2, y - 2, '#ffb07a', 2, 1); }
      // step 1: the name in a cartouche
      const crown = CROWN[sp] || CROWN.cat, bw = tinyW(crown) + 10, by = tierY(1) + 5;
      px(g, CX - (bw >> 1) + 1, by, INK, bw - 2, 11); px(g, CX - (bw >> 1), by + 1, INK, bw, 9); px(g, CX - (bw >> 1) + 1, by + 1, '#ffd34a', bw - 2, 9);
      px(g, CX - (bw >> 1) + 2, by + 1, '#fff3b0', bw - 4, 1); px(g, CX - (bw >> 1) + 2, by + 9, '#e0a820', bw - 4, 1); px(g, CX + (bw >> 1), by + 1, INK, 2, 9);
      tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK);
      // the obelisk and the sphinx stand in front; windows they would hide are left out
      const base = GROUND, last = nT - 1, ob = obelisk(g, c, obx, base), ww = 8, wh = 6, slots = [], grid = [];
      const hid = (x, y) => (x + ww > CX - 17 && x < CX + 17 && y + wh > base - 34) || (x + ww > ob.x - 2 && x < ob.x + ob.w + 2 && y + wh > ob.y) || (x + ww > sx + 8 && x < sx + 42 && y + wh > base - 74 + drop) || (x + ww > sx - 3 && x < sx + 84 - cut && y + wh > base - 36);
      for (let k = 2; k < last; k++) {
        const n = Math.min(7, k + 2), y = tierY(k) + 8, x0 = CX - ((n * 12 - 4) >> 1);
        for (let q = 0; q < n; q++) if (!hid(x0 + q * 12, y)) grid.push([x0 + q * 12, y, Math.abs(q - (n - 1) / 2)]);
      }
      for (let q = 0; q < 3; q++) for (const x of [CX - 30 - q * 12, CX + 22 + q * 12]) if (!hid(x, tierY(last) + 8)) grid.push([x, tierY(last) + 8, q + 1]);
      grid.sort((a, b2) => a[1] - b2[1] || a[2] - b2[2]);                                                // each floor fills from the middle out
      for (const [x, y] of grid) {
        px(g, x - 1, y - 1, P.frame, ww + 2, wh + 2); px(g, x, y - 2, P.frame, ww, 1); px(g, x + 1, y - 2, P.lit ? '#ffe08a' : P.vacant, ww - 2, 1); px(g, x - 2, y + wh + 1, P.wallL, ww + 4, 1);
        slots.push({ x, y, w: ww, h: wh });
      }
      // pylon doorway: sloping jambs, a painted cornice, teal double doors
      const teal = P.d('#2a9a9a', '#1e6a72'), tealD = P.d('#1e7a7a', '#165058');
      for (let r = 0; r < 27; r++) { const w = 11 + Math.round(r * 3 / 26); px(g, CX - w - 1, base - 27 + r, P.frame, 2 * w + 2, 1); px(g, CX - w, base - 27 + r, P.wallD, 2 * w, 1); }
      px(g, CX - 14, base - 31, P.frame, 28, 4); px(g, CX - 13, base - 30, gold, 26, 2); for (let q = -12; q < 12; q += 4) px(g, CX + q, base - 30, P.d('#2f6fb8', '#27468a'), 2, 2);
      px(g, CX - 8, base - 23, INK, 16, 23); px(g, CX - 7, base - 22, teal, 14, 22); px(g, CX - 7, base - 22, tealD, 14, 1); px(g, CX - 1, base - 22, INK, 2, 22);
      px(g, CX - 5, base - 19, P.lit ? '#ffe08a' : '#cfe3f5', 3, 5); px(g, CX + 2, base - 19, P.lit ? '#ffe08a' : '#cfe3f5', 3, 5); px(g, CX - 3, base - 10, '#ffd34a'); px(g, CX + 2, base - 10, '#ffd34a');
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) px(g, CX + s * 5 - 1, base - 8 + q * 2, tealD, 2, 1);
      const door = { x: CX, y: base - 23 };
      torch(g, c, CX - 20, base, 13); torch(g, c, CX + 18, base, 13);
      for (let x = CX - R - 6; x <= CX + R + 6; x++) { if (Math.abs(x - CX) < 13) continue; px(g, x, base - 1 - (hash(x >> 2, 3) % 2) - (Math.abs(x - CX) > R - 8 ? 1 : 0), P.sand, 1, 3); }   // sand drifted against the foot
      catSphinx(g, c, sx, base, drop, cut);
      return { box: { x: CX - R, y: top - 9, w: 2 * R, h: GROUND - top + 9 }, door, slots, beacon: { x: -9, y: -9 } };
    }
    // A pack camel walking right, taller than the animals it passes (29 px at the hump, the head higher still);
    // (x, y) is the top-left of its body box, its feet are at y + 32. f = leg frame. Saddle cloth, a load on the hump.
    function camel(g, x, y, f, nt, cloth, lead) {
      const tan = nt ? '#a8865e' : '#d2a468', dk = nt ? '#80623f' : '#a87c44', lt = nt ? '#bc9a70' : '#e4bc80', gold = nt ? '#c8a84a' : '#ffd34a', cd = mix(cloth, '#000000', 0.3);
      const legs = f ? [[8, 0, 1], [13, 1, 0], [24, 1, 1], [29, 0, 0]] : [[10, 1, 0], [12, 0, 1], [26, 0, 0], [28, 1, 1]];
      legs.forEach(([dx, back, lift]) => { const col = back ? dk : tan; px(g, x + dx, y + 19, col, 3, 12 - lift); px(g, x + dx + (lift ? 1 : 0), y + 25, col, 3, 6 - lift); px(g, x + dx, y + 25, back ? dk : lt, 1, 2); px(g, x + dx + (lift ? 1 : 0), y + 31 - lift, nt ? '#5c4630' : '#7a5a34', 4, 1); });
      px(g, x + 6, y + 11, tan, 27, 9); px(g, x + 8, y + 10, tan, 23, 1); px(g, x + 7, y + 20, tan, 25, 1); px(g, x + 7, y + 19, dk, 25, 2); px(g, x + 8, y + 10, lt, 21, 1); px(g, x + 6, y + 12, dk, 1, 7);
      px(g, x + 14, y + 5, tan, 12, 6); px(g, x + 15, y + 4, tan, 10, 1); px(g, x + 17, y + 3, lt, 6, 1);                                   // hump
      px(g, x + 5, y + 12, dk, 1, 8); px(g, x + 4, y + 19, dk, 1, 4); px(g, x + 3, y + 22, dk, 2, 3);                                          // tail
      px(g, x + 30, y + 7, tan, 5, 8); px(g, x + 33, y + 1, tan, 4, 8); px(g, x + 35, y - 4, tan, 4, 7); px(g, x + 33, y + 3, dk, 1, 6); px(g, x + 35, y - 2, dk, 1, 4); px(g, x + 30, y + 13, dk, 4, 2);   // neck
      px(g, x + 35, y - 7, tan, 9, 5); px(g, x + 43, y - 6, tan, 3, 5); px(g, x + 36, y - 7, lt, 7, 1); px(g, x + 35, y - 9, dk, 2, 3); px(g, x + 37, y - 8, tan, 1, 1);                               // head, ear
      px(g, x + 40, y - 5, INK, 1, 2); px(g, x + 40, y - 6, lt, 2, 1); px(g, x + 45, y - 5, dk); px(g, x + 43, y - 2, dk, 3, 1); px(g, x + 42, y - 7, cloth, 1, 5); px(g, x + 38, y - 3, cloth, 5, 1);   // eye, nostril, lip, halter
      px(g, x + 12, y + 7, cloth, 17, 9); px(g, x + 12, y + 7, mix(cloth, '#ffffff', 0.25), 17, 1); px(g, x + 12, y + 10, gold, 17, 1); px(g, x + 12, y + 13, gold, 17, 1); px(g, x + 12, y + 15, cd, 17, 1);
      for (let q = 13; q < 28; q += 3) { px(g, x + q, y + 11, gold); px(g, x + q, y + 16, gold, 1, 2); }
      px(g, x + 13, y, '#8a5a34', 14, 5); px(g, x + 14, y - 1, '#a8744a', 12, 1); px(g, x + 13, y + 4, '#6a4426', 14, 1); px(g, x + 17, y - 1, '#e8d8a8', 1, 6); px(g, x + 23, y - 1, '#e8d8a8', 1, 6);     // bundle, roped down
      px(g, x + 12, y + 5, mix(cloth, '#ffffff', 0.15), 16, 2); px(g, x + 12, y + 5, cd, 1, 2); px(g, x + 27, y + 5, cd, 1, 2);                                                               // a rolled carpet
      if (lead && nt) { g.fillStyle = '#ffd76a40'; g.fillRect(x + 39, y, 9, 9); }
      if (lead) { px(g, x + 43, y - 1, INK, 1, 3); px(g, x + 41, y + 2, INK, 5, 5); px(g, x + 42, y + 3, '#ffd76a', 3, 3); px(g, x + 43, y + 7, INK); }                                       // a lantern under the chin
    }
    function caravan(g, c, t) {
      const { W, GROUND } = c, nt = c.P.light !== 'day', span = W + 360;
      const x0 = Math.round(reducedMotion ? W * 0.12 : ((t * 9 + W * 0.12 + 180) % span) - 180), y = GROUND + 1 - 32;
      const CL = ['#c8372d', '#2a8a9a', '#7a3a8a'];
      for (let i = 0; i < 3; i++) {
        const x = x0 - i * 56, f = reducedMotion ? 0 : Math.floor(t * 3 + i * 0.5) % 2;
        if (x > W || x < -50) continue;
        if (i) line(g, x + 44, y - 3, x + 60, y + 13, nt ? '#c8a878' : '#6a4a2a');                         // rope to the camel in front
        camel(g, x, y, f, nt, CL[i], i === 0);
      }
    }
    function anim(g, c, t) {
      const lit = c.P.light !== 'day', tick = reducedMotion ? 0 : Math.floor(t * 6);
      geo.torches.forEach(([x, y, big], i) => {                                                          // flames lick about; a warm halo after dark
        const h = hash(i, tick), lean = (h % 3) - 1, tall = 3 + ((h >>> 3) % 3);
        if (big) {
          const tl = 5 + ((h >>> 3) % 4);
          if (lit) { g.globalAlpha = 0.14; disc(g, x, y - 2, 16, '#ffb04a'); g.globalAlpha = 0.2; disc(g, x, y - 2, 9, '#ffcf6a'); g.globalAlpha = 1; }
          px(g, x - 3, y - 1, '#e8642a', 7, 2); px(g, x - 2, y - 3, '#e8642a', 5, 2); px(g, x - 2 + (lean > 0 ? 1 : 0), y - 5, '#f29a2a', 4, 4); px(g, x - 1 + lean, y - 5 - tl, '#f29a2a', 2, tl); px(g, x + lean, y - 6 - tl, '#e8642a', 1, 1);
          px(g, x - 1, y - 3, '#ffe08a', 3, 3); px(g, x + (lean < 0 ? -1 : 0), y - 6, '#ffe08a', 2, 3);
          return;
        }
        if (lit) { g.globalAlpha = 0.14; disc(g, x + 1, y - 1, 11, '#ffb04a'); g.globalAlpha = 0.2; disc(g, x + 1, y - 1, 6, '#ffcf6a'); g.globalAlpha = 1; }
        px(g, x - 1, y - 1, '#e8642a', 4, 2); px(g, x - 1 + (lean > 0 ? 1 : 0), y - 3, '#f29a2a', 3, 2); px(g, x + lean, y - 2 - tall, '#f29a2a', 2, tall); px(g, x, y - 2, '#ffe08a', 2, 2); px(g, x + (lean < 0 ? 0 : 1), y - 4, '#ffe08a', 1, 2);
      });
      if (lit) geo.lanterns.forEach(([x, y], i) => { g.fillStyle = hash(i, tick >> 1) % 4 ? '#ffd76a38' : '#ffd76a20'; g.fillRect(x - 4, y - 3, 9, 9); });
      if (geo.sphinx && !reducedMotion) {                                                                // the sphinx blinks now and then
        const { hx, ey, lid } = geo.sphinx, ph = t % 7;
        if (ph > 6.7) for (const ex of [hx - 8, hx + 4]) { px(g, ex, ey + 1, lid, 5, 3); px(g, ex, ey + 3, INK, 5, 1); }
      }
      if (geo.cap && lit && !reducedMotion && tick % 12 < 3) { const { x, y } = geo.cap; px(g, x - 9, y + 1, '#ffffff'); px(g, x - 10, y + 1, '#fff3b0', 3, 1); px(g, x - 9, y, '#fff3b0', 1, 3); }   // a glint on the gold
      caravan(g, c, t);
    }
    // sand keeps the sunset's warmth at dawn and dusk (the default evening tint would turn it grey)
    const warm = (d, e, n) => (light) => (light === 'night' ? n : light === 'eve' ? e : d);
    // Own traffic at the kit's new scale: a three-wheeler with a yellow hood, a white taxi with black wings, a pickup of melons.
    const tuk = { w: 44, h: 32, draw(g, nt) {                                                              // the driver in front, a fare on the bench behind
      const Y = '#f2c230', Yd = '#c89a1e', K = '#2a2a33', gl = winC(nt);
      px(g, 4, 0, Y, 31, 4); px(g, 5, 0, '#ffe07a', 28, 1); px(g, 3, 1, Y, 1, 6); px(g, 35, 1, Y, 2, 3); px(g, 37, 3, Y, 1, 3); px(g, 4, 4, Yd, 32, 1); for (let q = 5; q < 34; q += 4) px(g, q, 5, Y, 3, 1);
      px(g, 6, 6, gl, 13, 12); px(g, 21, 6, gl, 14, 12); px(g, 35, 7, gl, 3, 11); px(g, 4, 5, K, 2, 13); px(g, 19, 5, K, 2, 13); px(g, 38, 7, K, 1, 11);
      animal(g, 8, 6, 1, 2); animal(g, 23, 6, 4, 2); px(g, 33, 14, K, 5, 1); px(g, 37, 12, K, 1, 3);       // passenger, driver, handlebar
      px(g, 1, 18, K, 38, 9); px(g, 39, 18, K, 3, 8); px(g, 42, 20, K, 1, 4); px(g, 1, 21, Y, 38, 3); px(g, 1, 18, '#4a4a54', 38, 1); px(g, 19, 18, '#4a4a54', 1, 9); px(g, 2, 27, '#1a1a22', 34, 1);
      px(g, 13, 22, K, 4, 1);                                                                              // door handle
      arch(g, 5, 23, K); px(g, 31, 23, Y, 11, 1); wheel(g, 33, 25);
      px(g, 41, 18, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 18, nt ? '#ff5a48' : '#d8352a', 1, 4);
    } };
    const cab = { w: 54, h: 31, draw(g, nt) {                                                              // the kit taxi in white, black wings front and back
      const K = '#2a2a33';
      VEH.taxi('#f4f4f4', K, '#e8a020').draw(g, nt);
      px(g, 1, 17, K, 12, 3); px(g, 0, 18, K, 4, 4); px(g, 45, 15, K, 7, 2); px(g, 41, 17, K, 12, 3); px(g, 50, 18, K, 4, 4);
      lights(g, 54, 19, nt, 4);
    } };
    const melons = { w: 60, h: 36, draw(g, nt) {                                                           // melons for the market, heaped over the bed rail
      g.save(); g.translate(0, 6); VEH.pickup('#2a8a8a').draw(g, nt); g.restore();
      for (const [x, y] of [[0, 9], [9, 9], [18, 9], [4, 3], [13, 3], [9, 0]]) {
        px(g, x + 2, y, '#2f8f4a', 5, 8); px(g, x + 1, y + 1, '#2f8f4a', 7, 6); px(g, x, y + 2, '#2f8f4a', 9, 4);
        px(g, x + 2, y + 1, '#5ac86a', 1, 6); px(g, x + 5, y, '#1f6a34', 1, 8); px(g, x + 7, y + 2, '#1f6a34', 1, 4); px(g, x + 3, y + 2, '#8ae89a', 1, 2);
      }
      px(g, 0, 17, '#2a8a8a', 27, 3); px(g, 1, 17, mix('#2a8a8a', '#ffffff', 0.22), 26, 1);
    } };
    return city({ id: 'cairo', place: 'cairo', name: { en: 'Cairo', ko: '카이로', ja: 'カイロ' },
      sky: { day: ['#3a98de', '#f6e4b4'], dawn: ['#4a4a8c', '#ffc890'], dusk: ['#46286a', '#ff9450'], night: ['#060a24', '#2a2e68'] },
      pal: { duneF: warm('#e3bf86', '#b47e68', '#34305c'), dune: warm('#f0d49c', '#cc9878', '#454072'), duneD: warm('#dcb87e', '#b88668', '#3a3564'), duneL: warm('#fbe8bc', '#e6b48c', '#5a5488'), sand: warm('#efd6a2', '#c8967a', '#4c4676'), sandD: warm('#dcbe88', '#b2826a', '#403a68'),
        pyrF: warm('#ecd2a2', '#c88e70', '#4c4678'), pyrFC: warm('#e0c290', '#b88062', '#423c6c'), pyrFD: warm('#d0ae7c', '#8a5a5c', '#322c58'),
        nile: ['#4aa6d6', '#24387a'], nileL: ['#9ad8f0', '#4a64b0'], reed: ['#6aac5a', '#22443e'], reedD: ['#4e8a48', '#1a3432'], palmF: ['#4e9450', '#1c3a38'], palmFD: ['#6e5a3c', '#2a2634'],
        sail: ['#fbf4e2', '#aab0d8'], sailD: ['#e2d6b8', '#8088b4'], hull: ['#7a4a2a', '#2e2438'],
        wood: ['#7a4e2c', '#42303a'], woodD: ['#553420', '#2c2230'], pot: ['#b8643a', '#5e3c40'], domeC: ['#f6efe0', '#9a96b4'], domeD: ['#d8ceb8', '#74708e'],
        gold: ['#f4c430', '#e6b838'], goldL: ['#fff0a0', '#ffe48a'], goldD: ['#c8962a', '#b0862e'],
        stone: ['#dcae64', '#a48a6c'], stoneL: ['#f2d08e', '#c8ae88'], stoneD: ['#b6883f', '#78624e'], stoneO: ['#7a5426', '#463630'],
        gran: ['#d49a84', '#8e7080'], granL: ['#eab8a2', '#a88a98'], granD: ['#aa705c', '#644c5c'],
        walk: ['#ead8ac', '#6e667c'], walkD: ['#d4be90', '#595268'], road: ['#a59480', '#3c3846'], roadD: ['#8f7f6c', '#302c3a'], dust: ['#c2ac8c', '#4a4556'],
        wall: ['#eed39c', '#b8a082'], wallS: ['#e0c088', '#a48c72'], wallD: ['#c8a468', '#86705e'], wallL: ['#fbe8bc', '#d2bc9a'], joint: ['#d8b87c', '#9c8670'], edge: ['#b08a50', '#5e4e4c'], frame: ['#6e4c2a', '#3a2c38'],
        houses: [[['#e2b87c', '#6c5a60'], ['#bc8e58', '#4e404a']], [['#d89c6e', '#684c54'], ['#b2764e', '#4a3642']], [['#f0e2c2', '#7e748a'], ['#d2be9a', '#5a5268']],
          [['#e6c2a2', '#74606c'], ['#c69c7e', '#544450']], [['#cdaa7a', '#625662'], ['#a68658', '#443c48']]] },
      tower: pyramidOffice, drawFar, drawNear, drawStreet, anim,
      vehicles: [cab, tuk, VEH.bus('#3a7ac8', '#f4f4f4'), VEH.van('#f4f4f4', '#2a6ab0'), melons, VEH.scooter('#e8a020', '#5a3a28', '#c8372d'), VEH.mini('#e8d8a0'), tuk, VEH.car('#8a8f9a', '#6a6f7a')] });
  })();
  // ── THEME cairo END

  // ── THEME toytown BEGIN
  // ── Toy Town: a town built from studded plastic building bricks. The office is a brick castle (crenellated turrets with
  //    flags, a drawbridge), the big toy shop next door just says TOY SHOP, block houses and stacked-plate trees line the street,
  //    a wooden train crosses a block viaduct and the far hills are a printed play mat. Everything here is a generic,
  //    original toy: no brand names, logos or mascots. No real place, so (like the Christmas town) it has no `place`
  //    and the weather simply follows the user's own setting.
  THEMES.toytown = (() => {
    const BW = 12, BH = 6;   // one brick: 12 x 6 px, three studs wide
    const RED = '#d8352a', BLUE = '#2f6fd0', YEL = '#f4c430', GRN = '#3fae5a', WHT = '#f6efe0', ORG = '#f08a2a', INK = '#2a1a12';
    const geo = { flags: [], store: null, kite: null };
    // every plastic colour gets the same night tint, so lit windows and signs stand out
    const tint = (P, col) => P.d(col, mix(col, '#121646', 0.56));
    // studs along a top edge (centred, one every 4 px)
    const studs = (g, x, y, w, col) => {
      const n = Math.max(1, w >> 2), hi = mix(col, '#ffffff', 0.35);
      for (let i = 0, q = x + ((w - (n * 4 - 2)) >> 1); i < n; i++, q += 4) { px(g, q, y - 2, hi, 2, 1); px(g, q, y - 1, col, 2, 1); }
    };
    // a wall of bricks in running bond, courses counted from the bottom; o: { cols, n } = one brick in n takes another colour
    function bricks(g, x, y, w, h, col, o) {
      px(g, x, y, col, w, h);
      for (let r = 0, yy = y + h - BH; yy > y - BH; yy -= BH, r++) {
        const t = Math.max(y, yy), bh = yy + BH - t;
        for (let xx = x - (r % 2 ? BW / 2 : 0); xx < x + w; xx += BW) {
          const l = Math.max(x, xx), bw = Math.min(x + w, xx + BW) - l; if (bw <= 0) continue;
          const c2 = o && hash(xx - x + 7, r + 31) % o.n === 0 ? o.cols[hash(xx - x, r + 5) % o.cols.length] : col;
          if (c2 !== col) px(g, l, t, c2, bw, bh);
          if (yy >= y) px(g, l, t, mix(c2, '#ffffff', 0.25), bw, 1);
          px(g, l + bw - 1, t, mix(c2, '#000000', 0.22), 1, bh);
        }
      }
    }
    const shade = (g, x, y, w, h) => { px(g, x, y, '#ffffff30', 2, h); px(g, x + w - 3, y, '#00000026', 3, h); };   // light from the left
    // one plain brick / plate with a bright top edge and a dark foot
    const slab = (g, x, y, w, h, col) => { px(g, x, y, col, w, h); px(g, x, y, mix(col, '#ffffff', 0.28), w, 1); px(g, x, y + h - 1, mix(col, '#000000', 0.2), w, 1); };
    // roof of ever shorter courses; returns its top y
    function stepRoof(g, cx, y, w, col, step) {
      let yy = y;
      for (let ww = w; ww >= 8; ww -= 2 * step) { yy -= BH; slab(g, cx - (ww >> 1), yy, ww, BH, col); studs(g, cx - (ww >> 1), yy, ww, col); }
      return yy;
    }
    // little toys for the shop windows; x = centre, b = the shelf they stand on
    function toy(g, kind, x, b) {
      if (kind === 0) {          // teddy bear
        const f = '#b8793e'; px(g, x - 3, b - 5, f, 6, 5); px(g, x - 4, b - 5, f, 1, 3); px(g, x + 3, b - 5, f, 1, 3); px(g, x - 3, b - 10, f, 6, 5);
        px(g, x - 4, b - 11, f, 2, 2); px(g, x + 2, b - 11, f, 2, 2); px(g, x - 1, b - 7, '#e8c89a', 2, 2); px(g, x - 2, b - 9, INK); px(g, x + 1, b - 9, INK);
      } else if (kind === 1) {   // ball
        disc(g, x, b - 5, 4, RED); px(g, x - 4, b - 5, WHT, 9, 2); px(g, x - 2, b - 9, BLUE, 5, 2); px(g, x - 2, b - 7, '#ffffff');
      } else if (kind === 2) {   // rocket
        px(g, x - 2, b - 9, WHT, 4, 9); px(g, x - 1, b - 11, RED, 2, 2); px(g, x - 2, b - 9, RED, 4, 1); px(g, x - 4, b - 4, RED, 2, 4); px(g, x + 2, b - 4, RED, 2, 4); px(g, x - 1, b - 7, BLUE, 2, 2);
      } else if (kind === 3) {   // duck
        px(g, x - 4, b - 5, YEL, 8, 4); px(g, x - 3, b - 1, YEL, 6, 1); px(g, x - 5, b - 6, YEL, 2, 2); px(g, x, b - 9, YEL, 4, 4); px(g, x + 4, b - 7, ORG, 2, 1); px(g, x + 2, b - 8, INK);
      } else if (kind === 4) {   // three blocks
        slab(g, x - 5, b - 5, 5, 5, RED); slab(g, x, b - 5, 5, 5, BLUE); slab(g, x - 3, b - 10, 5, 5, YEL);
      } else {                   // wind-up robot
        px(g, x - 3, b - 7, '#9aa4b4', 7, 5); px(g, x - 2, b - 11, '#b8c2d0', 5, 4); px(g, x - 1, b - 10, RED); px(g, x + 1, b - 10, RED); px(g, x, b - 13, INK, 1, 2);
        px(g, x - 1, b - 6, YEL, 3, 2); px(g, x - 2, b - 2, INK, 2, 2); px(g, x + 1, b - 2, INK, 2, 2);
      }
    }
    // A stack of big blocks far away (pastel by day): cubes with a pyramid, a dome or a pillar on top.
    function blockStack(g, P, cx, base, h0) {
      const w = 16 + (h0 % 3) * 4, n = 3 + ((h0 >>> 3) % 4), COLS = [RED, BLUE, YEL, GRN, ORG];
      const far = (col) => P.d(mix(col, '#e4f2fc', 0.5), mix(col, '#141848', 0.72));
      let y = base, col = far(COLS[0]);
      for (let j = 0; j < n; j++) {
        const bh = 16 + ((h0 >>> (6 + j)) % 2) * 4; col = far(COLS[(h0 + j * 2 + (j >> 1)) % COLS.length]); y -= bh;
        px(g, cx - (w >> 1), y, col, w, bh); px(g, cx - (w >> 1), y, mix(col, '#ffffff', 0.3), w, 1); px(g, cx + (w >> 1) - 3, y, mix(col, '#000000', 0.12), 3, bh);
      }
      col = far(COLS[(h0 >>> 4) % COLS.length]);
      const top = (h0 >>> 12) % 3;
      if (top === 0) tri(g, cx, y - (w >> 1), w >> 1, col);
      else if (top === 1) for (let dy = 0; dy < (w >> 1); dy++) { const hw = Math.round((w >> 1) * Math.sqrt(1 - Math.pow(dy / (w >> 1), 2))); px(g, cx - hw, y - 1 - dy, col, 2 * hw, 1); }
      else { px(g, cx - (w >> 2), y - 12, col, w >> 1, 12); px(g, cx - (w >> 2) - 2, y - 14, col, (w >> 1) + 4, 3); }
    }
    const DECK = 84;   // the wooden viaduct's deck, above every house roof and tree top
    function drawFar(g, c) {
      const { P, GROUND, CX, W } = c;
      // the hills are a play mat: flat printed greens, a grey road with a dashed line, ponds, lollipop trees, flowers
      const road = (tops, off, seed) => {
        for (let x = 0; x < W; x++) {
          const u = x - CX, y = tops[x] + off + Math.round(5 * Math.sin(u * 0.045 + seed));
          px(g, x, y, P.matRoad, 1, 5); if (((u % 8) + 8) % 8 < 4) px(g, x, y + 2, P.matLine);
        }
      };
      const back = ridge(g, c, GROUND, 150, P.mat1, 2.4); road(back, 14, 1);
      for (let u = -W; u < W; u += 37) { const x = CX + u + (hash(u, 81) % 11); if (x > 4 && x < W - 4 && hash(u, 82) % 2) { const y = back[x] + 6; disc(g, x, y, 3, P.matTree); px(g, x, y + 4, P.matTrunk, 1, 3); } }
      const front = ridge(g, c, GROUND, 100, P.mat2, 5.1); road(front, 18, 2);
      for (let u = -W; u < W; u += 29) {
        const x = CX + u + (hash(u, 71) % 9); if (x < 8 || x >= W - 8) continue;
        const y = Math.min(GROUND - 8, front[x] + 30 + (hash(u, 72) % 22)), kind = hash(u, 73) % 4;
        if (kind === 0) { px(g, x - 5, y, P.pond, 10, 1); px(g, x - 7, y + 1, P.pond, 14, 2); px(g, x - 5, y + 3, P.pond, 10, 1); px(g, x - 3, y + 1, P.matLine, 3, 1); }
        else if (kind === 1) { disc(g, x, y, 3, P.matTree); px(g, x, y + 4, P.matTrunk, 1, 3); }
        else if (kind === 2) for (let q = 0; q < 3; q++) px(g, x + q * 4 - 4, y + (q % 2) * 2, [P.d(RED, '#6a3050'), P.d(YEL, '#7a7050'), P.d(WHT, '#8088b8')][q], 2, 2);
      }
      for (const side of [-1, 1]) for (let u = 104, i = 0; u < W / 2 + 30; u += 44 + (hash(i, 61 + side) % 22), i++) {
        if (hash(i, 63 + side) % 4) blockStack(g, P, CX + side * u, GROUND, hash(i, 64 + side));
      }
      // the wooden railway: block piers, an arch block between each pair, a grooved deck
      const deck = GROUND - DECK;
      for (let x = (CX % 26) - 26; x < W; x += 26) {
        px(g, x, deck + 4, P.wood, 6, DECK - 4); px(g, x + 5, deck + 4, P.woodD, 1, DECK - 4);
        for (let y = deck + 16; y < GROUND; y += 12) px(g, x, y, P.woodD, 6, 1);
        px(g, x + 6, deck + 4, P.wood, 20, 3); px(g, x + 6, deck + 7, P.wood, 3, 2); px(g, x + 23, deck + 7, P.wood, 3, 2); px(g, x + 6, deck + 9, P.wood, 1, 2); px(g, x + 25, deck + 9, P.wood, 1, 2);
      }
      px(g, 0, deck, P.wood, W, 4); px(g, 0, deck + 1, P.woodD, W, 1); px(g, 0, deck + 3, P.woodD, W, 1);
    }
    // The toy department store: three storeys of white brick between red brick piers, big windows full of toys, a striped
    // awning over the shop front and a plain TOY SHOP board on the roof.
    function store(g, c, left, w) {
      const { P, GROUND } = c, T = (col) => tint(P, col), h = 118, top = GROUND - h;
      const wht = T(WHT), red = T(RED), blue = T(BLUE), yel = T(YEL), glass = P.lit ? '#ffe7a8' : '#cdeaf8', glassD = P.lit ? '#f4cc78' : '#a8d2ea';
      bricks(g, left + 8, top, w - 16, h, wht, { cols: [T('#e6d8bc')], n: 4 });
      for (const x of [left, left + w - 8]) { bricks(g, x, top - BH, 8, h + BH, red); studs(g, x, top - BH, 8, red); }
      px(g, left + w - 3, top - BH, '#00000026', 3, h + BH);
      slab(g, left + 8, top, w - 16, BH, blue); studs(g, left + 8, top, w - 16, blue); c.roof(g, left + 8, top, w - 16);
      // the roof board: red letters on a white board, lit after dark
      const SIGN = 'TOY SHOP', sw = tinyW(SIGN, 2) + 10, sx = left + ((w - sw) >> 1), sy = top - 22;   // not TOYS: the toy cast's castle banner already says that
      px(g, sx + 5, sy + 16, yel, 3, 6); px(g, sx + sw - 8, sy + 16, yel, 3, 6);
      px(g, sx, sy, red, sw, 16); px(g, sx + 1, sy + 1, P.lit ? '#fff3c8' : '#fff8e8', sw - 2, 14); tiny(g, SIGN, sx + 5, sy + 3, RED, 2); studs(g, sx, sy, sw, red);
      if (night(c)) { g.fillStyle = '#ffe9a01c'; g.fillRect(sx - 3, sy - 3, sw + 6, 22); }
      let n = 0;
      for (let f = 0; f < 2; f++) for (let q = 0; q < 3; q++) {      // upper floors: two toys in each window
        const x = left + 12 + q * 25, y = top + 13 + f * 32;
        px(g, x - 1, y - 1, blue, 24, 24); px(g, x, y, glass, 22, 22); px(g, x, y, glassD, 22, 2); px(g, x - 2, y + 23, T('#e6d8bc'), 26, 2);
        toy(g, (n * 5 + f) % 6, x + 6, y + 22); toy(g, (n++ * 5 + f + 3) % 6, x + 16, y + 22);
      }
      // the shop front: awning, two display windows, the door
      const fy = GROUND - 44;
      px(g, left + 8, fy + 6, T('#e6d8bc'), w - 16, 38);
      for (let x = left + 8, i = 0; x < left + w - 8; x += 4, i++) { px(g, x, fy, i % 2 ? wht : red, 4, 6); px(g, x, fy + 6, i % 2 ? T('#d8ccb4') : T('#a82820'), 4, 1); if (i % 2 === 0) px(g, x + 1, fy + 7, red, 2, 1); }
      for (const x of [left + 11, left + w - 37]) {
        px(g, x - 1, fy + 10, yel, 28, 28); px(g, x, fy + 11, glass, 26, 26); px(g, x, fy + 11, glassD, 26, 2); px(g, x, fy + 34, T('#b0824a'), 26, 3);
        toy(g, n % 6, x + 5, fy + 34); toy(g, (n + 4) % 6, x + 13, fy + 34); toy(g, (n++ + 2) % 6, x + 21, fy + 34);
      }
      const dx = left + (w >> 1) - 8;
      px(g, dx - 1, fy + 12, yel, 18, 32); px(g, dx, fy + 13, blue, 16, 31); px(g, dx + 8, fy + 13, mix(blue, '#000000', 0.3), 1, 31);
      px(g, dx + 2, fy + 16, glass, 5, 14); px(g, dx + 10, fy + 16, glass, 5, 14); px(g, dx + 2, fy + 16, glassD, 5, 2); px(g, dx + 10, fy + 16, glassD, 5, 2);
      px(g, dx + 6, fy + 31, YEL, 1, 4); px(g, dx + 10, fy + 31, YEL, 1, 4); px(g, dx + 1, fy + 38, mix(blue, '#000000', 0.25), 6, 5); px(g, dx + 10, fy + 38, mix(blue, '#000000', 0.25), 6, 5);   // handles, kick plates
      geo.store = { left, right: left + w, x: left + w - 4, y: top - BH - 2 };
    }
    const HOUSE = [RED, BLUE, YEL, GRN, ORG, WHT];
    // Block house at the animals' scale: a 30 px ground floor (five courses; door 12×22), three-course upper storeys.
    function house(g, c, left, w, k) {
      const { P, GROUND } = c, T = (col) => tint(P, col), n = [1, 1, 0, 2][hash(k, 4) % 4], h = 30 + n * 18, top = GROUND - h, cx = left + (w >> 1);
      const ci = hash(k, 5) % HOUSE.length, body = T(HOUSE[ci]), roofC = T(HOUSE[(ci + 1 + (hash(k, 6) % 4)) % HOUSE.length]), wht = T(WHT);
      bricks(g, left, top, w, h, body); shade(g, left, top, w, h);
      if (n < 2 && hash(k, 7) % 3) { const ry = stepRoof(g, cx, top, w + 4, roofC, 9); c.roof(g, cx - 4, ry, 8); }
      else {   // flat roof with a parapet brick at each end
        slab(g, left - 2, top - BH, w + 4, BH, roofC); studs(g, left - 2, top - BH, w + 4, roofC);
        slab(g, left - 2, top - 2 * BH, 12, BH, roofC); studs(g, left - 2, top - 2 * BH, 12, roofC); slab(g, left + w - 10, top - 2 * BH, 12, BH, roofC); studs(g, left + w - 10, top - 2 * BH, 12, roofC);
        c.roof(g, left + 10, top - BH, w - 20);
      }
      const win = (x, y, ww, wh) => {   // white frame, cross bars, a sill
        px(g, x - 1, y - 1, wht, ww + 2, wh + 2); px(g, x, y, pane(P, x, y), ww, wh); px(g, x + (ww >> 1), y, wht, 1, wh); px(g, x, y + (wh >> 1) - 1, wht, ww, 1);
        px(g, x - 2, y + wh + 1, wht, ww + 4, 1); px(g, x - 2, y + wh + 2, '#00000026', ww + 4, 1);
      };
      const m = w >= 56 ? 3 : 2;
      for (let r = 0; r < n; r++) for (let q = 0; q < m; q++) win(left + Math.round(w * (q + 0.5) / m) - 5, top + 4 + r * 18, 9, 11);
      const dl = hash(k, 8) % 2, dx = dl ? left + 6 : left + w - 18, door = T(HOUSE[(ci + 3) % HOUSE.length]), doorD = mix(door, '#000000', 0.22);
      px(g, dx - 1, GROUND - 23, wht, 14, 23); px(g, dx, GROUND - 22, door, 12, 22); px(g, dx, GROUND - 22, mix(door, '#ffffff', 0.3), 12, 1);
      px(g, dx + 2, GROUND - 20, wht, 8, 7); px(g, dx + 3, GROUND - 19, pane(P, dx, top), 6, 5); px(g, dx + 6, GROUND - 19, wht, 1, 5);                  // door light
      px(g, dx + 2, GROUND - 10, doorD, 8, 8); px(g, dx + 3, GROUND - 9, door, 6, 6); px(g, dx + 9, GROUND - 12, YEL, 2, 2); px(g, dx + 3, GROUND - 12, wht, 4, 1);   // panel, knob, letter slot
      slab(g, dx - 3, GROUND - 2, 18, 2, T('#b8bcc8'));
      const x0 = dl ? left + 23 : left + 4, sp = w - 27, gm = sp >= 34 ? 2 : 1, FL = [RED, YEL, '#ff8ad9', WHT];
      for (let q = 0; q < gm; q++) {
        const x = x0 + Math.round(sp * (q + 0.5) / gm) - 6;
        win(x, GROUND - 23, 11, 13);
        px(g, x - 2, GROUND - 8, T('#9a6a40'), 15, 3); px(g, x - 2, GROUND - 9, T(GRN), 15, 1);                                                          // flower box
        for (let f = 0; f < 4; f++) px(g, x - 1 + f * 4, GROUND - 11, T(FL[(hash(k, 12) + f) % 4]), 2, 2);
      }
    }
    // Trees are stacked too: a brick trunk under three round plates (or one ball) with studs on top. 44-56 px tall.
    function tree(g, P, x, base, k) {
      const trunk = tint(P, '#9a6a40'), lf = tint(P, GRN), lfL = tint(P, '#62c878'), lfD = tint(P, '#2f8f4a'), th = 16 + (hash(k, 2) % 3) * 4;
      px(g, x - 3, base - th, trunk, 6, th); px(g, x + 1, base - th, mix(trunk, '#000000', 0.2), 2, th); px(g, x - 3, base - th, mix(trunk, '#ffffff', 0.2), 1, th);
      for (let y = base - 6; y > base - th; y -= 6) px(g, x - 3, y, mix(trunk, '#000000', 0.25), 6, 1);
      let y = base - th;
      if (hash(k, 3) % 2) {
        const R = 14;
        disc(g, x, y - R + 1, R, lf); for (let dy = -R; dy <= R; dy++) { const hw = Math.round(Math.sqrt(R * R - dy * dy)); if (hw > 5) px(g, x + hw - 4, y - R + 1 + dy, lfD, 4, 1); if (dy > R - 4) px(g, x - hw, y - R + 1 + dy, lfD, 2 * hw + 1, 1); }
        px(g, x - 8, y - 23, lfL, 6, 2); px(g, x - 10, y - 21, lfL, 3, 5); px(g, x - 6, y - 20, lfL, 2, 2); studs(g, x - 7, y - 2 * R + 1, 14, lf);
        for (const [ax, ay] of [[-7, -9], [4, -17], [1, -6], [-2, -15]]) { px(g, x + ax, y + ay, tint(P, RED), 3, 3); px(g, x + ax, y + ay, tint(P, '#ff8a80'), 1, 1); px(g, x + ax + 1, y + ay - 1, trunk, 1, 1); }
      } else for (const [w, col] of [[34, lfD], [26, lf], [18, lfL]]) {
        y -= 10; px(g, x - (w >> 1) + 1, y, mix(col, '#ffffff', 0.25), w - 2, 1); px(g, x - (w >> 1), y + 1, col, w, 8); px(g, x - (w >> 1) + 1, y + 9, mix(col, '#000000', 0.25), w - 2, 1);
        px(g, x + (w >> 1) - 3, y + 1, mix(col, '#000000', 0.15), 3, 8); studs(g, x - (w >> 1) + 1, y, w - 2, col);
      }
    }
    function drawNear(g, c) {
      const { P, GROUND } = c;
      geo.store = null;
      nearRow(c, { seed: 21, start: 72, w: (k, side, i) => (side > 0 && i === 0 ? 96 : 44 + (hash(k, 1) % 4) * 6), gap: (k, side, i) => (side > 0 && i === 0 ? 38 : hash(k, 9) % 3 === 0 ? 38 : 10) }, (left, w, k, side, i) => {
        const shop = side > 0 && i === 0;
        if (shop || hash(k, 9) % 3 === 0) tree(g, P, side < 0 ? left - 19 : left + w + 19, GROUND, k);
        if (shop) store(g, c, left, w); else house(g, c, left, w, k);
      });
    }
    // Street lamps are star night-lights on striped poles, 48 px.
    function lamp(g, c, x) {
      const { P, GROUND } = c, lit = night(c), red = tint(P, RED), wht = tint(P, WHT), base = tint(P, '#8a8f9a');
      for (let q = 0; q < 36; q += 6) { px(g, x - 1, GROUND - 38 + q, red, 3, 3); px(g, x - 1, GROUND - 35 + q, wht, 3, 3); }
      px(g, x + 1, GROUND - 38, '#00000026', 1, 36); px(g, x - 3, GROUND - 2, base, 7, 2); px(g, x - 2, GROUND - 4, base, 5, 2);
      ['.....#.....', '.....#.....', '....###....', '###########', '.#########.', '..#######..', '..#######..', '.####.####.', '.##.....##.', '.#.......#.'].forEach((r, j) => [...r].forEach((ch, q) => { if (ch === '#') px(g, x - 5 + q, GROUND - 48 + j, P.lit ? '#fff3b0' : (q + j > 12 ? '#e0a820' : YEL)); }));
      if (lit) { g.globalAlpha = 0.14; disc(g, x, GROUND - 43, 17, '#ffe9a0'); g.globalAlpha = 0.2; disc(g, x, GROUND - 43, 9, '#ffe9a0'); g.globalAlpha = 1; glow(g, c, x - 12, GROUND - 34, 26, 34); }
    }
    function drawStreet(g, c) {
      const { P, GROUND, CX, W } = c, T = (col) => tint(P, col);
      return streetBase(g, c, { centre: 'dash', slab: 16, furniture(g2, cc) {
        for (let x = CX % 4; x < W; x += 4) px(g2, x, GROUND + 2, P.walkD, 2, 1);                       // the pavement is a base plate
        lamps(g2, cc, lamp, 130, 190);
        // alphabet blocks (the kite is tied to the top one) and a ball left out on the pavement
        [[CX - 106, 0, 'A', RED], [CX - 91, 0, 'B', BLUE], [CX - 99, 14, 'C', GRN]].forEach(([x, up, ch, col]) => {
          const y = GROUND + 3 - 14 - up, cc2 = T(col);
          px(g2, x, y, cc2, 14, 14); px(g2, x + 2, y + 2, T('#f6e6c0'), 10, 10); px(g2, x, y, mix(cc2, '#ffffff', 0.3), 14, 1); px(g2, x + 13, y, mix(cc2, '#000000', 0.25), 1, 14); px(g2, x, y + 13, mix(cc2, '#000000', 0.25), 14, 1);
          tiny(g2, ch, x + 4, y + 2, cc2, 2);
        });
        const bx = CX + 70, by = GROUND - 5, R = 8;
        disc(g2, bx, by, R, T(RED)); px(g2, bx - R, by - 1, T(WHT), 2 * R + 1, 3); for (let dy = -R; dy < -1; dy++) { const hw = Math.round(Math.sqrt(R * R - dy * dy)); px(g2, bx - (hw >> 1), by + dy, T(BLUE), hw, 1); }
        for (let dy = -R; dy <= R; dy++) { const hw = Math.round(Math.sqrt(R * R - dy * dy)); if (hw > 3) px(g2, bx + hw - 2, by + dy, '#00000026', 2, 1); }
        px(g2, bx - 5, by - 5, '#ffffffb0', 2, 3); px(g2, bx - 5, by + R + 1, '#00000030', 11, 1);
      } });
    }
    // The office: a castle of studded bricks on a green base plate. A red keep with rows of agent windows, a blue turret
    // with battlements and a pennant at each end, a yellow upper tower under a stepped green roof carrying the name board,
    // an arched gate with the drawbridge let down onto the pavement.
    function castle(g, c) {
      const { P, GROUND, CX } = c, sp = c.species || 'cat', T = (col) => tint(P, col);
      const red = T(RED), blue = T(BLUE), yel = T(YEL), grn = T(GRN), wht = T(WHT), wood = T('#b0824a'), woodD = T('#8a5e34'), steel = T('#8a8f9a');
      const litC = P.lit ? '#ffe08a' : '#cfe3f5', base = GROUND - 3, kTop = GROUND - 176, tTop = GROUND - 200, uTop = GROUND - 222;
      geo.flags = [];
      slab(g, CX - 66, base, 132, 3, grn); studs(g, CX - 66, base, 132, grn);
      // upper tower, its roof and the flag pole
      bricks(g, CX - 24, uTop, 48, kTop - uTop, yel, { cols: [wht], n: 9 }); shade(g, CX - 24, uTop, 48, kTop - uTop);
      const rTop = stepRoof(g, CX, uTop, 56, grn, 6);
      px(g, CX - 1, rTop - 12, steel, 2, 12); px(g, CX - 1, rTop - 13, yel, 2, 1); geo.flags.push([CX + 1, rTop - 12, RED]);
      // the name board (lit after dark) and a round window that glows like a night-light
      const crown = CROWN[sp] || CROWN.cat, bw = Math.max(50, (tinyW(crown) + 9) & ~1), by = uTop + 5;
      px(g, CX - (bw >> 1), by, T(INK), bw, 11); px(g, CX - (bw >> 1) + 1, by + 1, P.lit ? '#fff3c8' : '#fff8e8', bw - 2, 9); tiny(g, crown, CX - (tinyW(crown) >> 1), by + 3, INK);
      const wy = uTop + 30;
      if (P.lit) { g.globalAlpha = 0.2; disc(g, CX, wy, 12, '#ffe9a0'); g.globalAlpha = 1; }
      disc(g, CX, wy, 8, wht); disc(g, CX, wy, 6, P.lit ? '#ffe08a' : '#bfe3f7'); px(g, CX, wy - 6, wht, 1, 13); px(g, CX - 6, wy, wht, 13, 1);
      // turrets: a wider collar course, three merlons, a pennant; arrow slits down the shaft
      for (const s of [-1, 1]) {
        const x = s < 0 ? CX - 62 : CX + 42;
        bricks(g, x, tTop, 20, base - tTop, blue, { cols: [T('#4a8ae0')], n: 5 }); shade(g, x, tTop, 20, base - tTop);
        slab(g, x - 2, tTop - BH, 24, BH, yel);
        for (const q of [0, 9, 18]) { slab(g, x - 2 + q, tTop - 2 * BH, 6, BH, yel); studs(g, x - 2 + q, tTop - 2 * BH, 6, yel); }
        px(g, x + 9, tTop - 2 * BH - 15, steel, 2, 15 + BH); px(g, x + 9, tTop - 2 * BH - 16, yel, 2, 1); geo.flags.push([x + 11, tTop - 2 * BH - 15, s < 0 ? YEL : RED]);
        for (let y = tTop + 8; y < base - 30; y += 40) { px(g, x + 8, y - 1, wht, 4, 11); px(g, x + 9, y, P.lit ? '#ffe08a' : T('#1e2a5a'), 2, 9); }
      }
      // the keep and its battlements
      bricks(g, CX - 42, kTop, 84, base - kTop, red, { cols: [T('#e8554a'), T('#c02a22')], n: 7 }); shade(g, CX - 42, kTop, 84, base - kTop);
      for (let q = 2; q < 84; q += 12) { slab(g, CX - 42 + q, kTop - BH, 8, BH, wht); studs(g, CX - 42 + q, kTop - BH, 8, wht); }
      // agent windows: white frames in rows of five, each floor filled from the middle out
      const slots = [], ww = 8, wh = 6, grid = [];
      for (let y = kTop + 11; y + wh < GROUND - 44; y += 18) for (let q = 0; q < 5; q++) grid.push([CX - 32 + q * 14, y, Math.abs(q - 2)]);
      grid.sort((a, b) => a[1] - b[1] || a[2] - b[2]);
      for (const [x, y] of grid) {
        px(g, x - 1, y - 2, wht, ww + 2, wh + 3); px(g, x - 2, y - 1, wht, ww + 4, 1); px(g, x - 2, y + wh, wht, ww + 4, 2); px(g, x - 2, y + wh + 1, T('#c8bca4'), ww + 4, 1);
        px(g, x, y, P.vacant, ww, wh); slots.push({ x, y, w: ww, h: wh });
      }
      // the gate: yellow arch bricks, a wooden double door, lanterns, and the drawbridge down on its chains
      px(g, CX - 14, GROUND - 30, yel, 28, 30); px(g, CX - 12, GROUND - 33, yel, 24, 3); px(g, CX - 9, GROUND - 35, yel, 18, 2);
      for (let y = GROUND - 26; y < GROUND; y += BH) { px(g, CX - 14, y, mix(yel, '#000000', 0.2), 3, 1); px(g, CX + 11, y, mix(yel, '#000000', 0.2), 3, 1); }
      for (const q of [-7, -1, 5]) px(g, CX + q, GROUND - 35, mix(yel, '#000000', 0.2), 1, 3);
      px(g, CX - 11, GROUND - 28, T(INK), 22, 28); px(g, CX - 9, GROUND - 31, T(INK), 18, 3);
      px(g, CX - 10, GROUND - 27, wood, 20, 27); px(g, CX - 8, GROUND - 30, wood, 16, 3);
      for (const q of [-6, 5]) px(g, CX + q, GROUND - 28, woodD, 1, 28);
      px(g, CX - 1, GROUND - 30, T(INK), 2, 30); px(g, CX - 10, GROUND - 20, steel, 9, 1); px(g, CX + 1, GROUND - 20, steel, 9, 1); px(g, CX - 10, GROUND - 8, steel, 9, 1); px(g, CX + 1, GROUND - 8, steel, 9, 1);
      px(g, CX - 4, GROUND - 14, YEL, 2, 2); px(g, CX + 2, GROUND - 14, YEL, 2, 2);
      for (const s of [-1, 1]) {
        px(g, CX + s * 21 - 2, GROUND - 26, T(INK), 4, 7); px(g, CX + s * 21 - 1, GROUND - 25, litC, 2, 5); px(g, CX + s * 21 - 1, GROUND - 27, T(INK), 2, 1);
        if (night(c)) { g.fillStyle = '#ffe9a026'; g.fillRect(CX + s * 21 - 6, GROUND - 30, 12, 16); }
        for (let y = GROUND - 30; y < GROUND + 4; y += 2) px(g, CX + s * 15 - (s > 0 ? 1 : 0), y, steel);       // chain
      }
      px(g, CX - 14, GROUND, wood, 28, 6); px(g, CX - 14, GROUND + 5, woodD, 28, 1); for (let q = 0; q < 28; q += 4) px(g, CX - 14 + q, GROUND, woodD, 1, 6);
      const door = { x: CX, y: GROUND - 30 };
      // a banner with the office name down the left turret
      const chars = [...(c.blade || 'MEOW')], bx = CX - 60, bt = GROUND - 172, bh = chars.length * 13 + 5;
      px(g, bx, bt, T(INK), 15, bh); px(g, bx + 1, bt + 1, red, 13, bh - 2); px(g, bx + 4, bt + bh, T(INK), 7, 2); px(g, bx + 6, bt + bh + 2, T(INK), 3, 1); px(g, bx + 5, bt + bh, red, 5, 1);
      for (let q = bt + 2; q < bt + bh - 2; q += 3) { px(g, bx + 1, q, yel); px(g, bx + 13, q, yel); }
      chars.forEach((ch, i) => text(g, ch, bx + 8, bt + 4 + i * 13, '#ffffff', { align: 'c' }));
      return { box: { x: CX - 66, y: rTop - 14, w: 132, h: GROUND - rTop + 14 }, door, slots, beacon: { x: -9, y: -9 } };
    }
    // The wooden train, engine in front: used on the viaduct (T tints it after dark) and as a street vehicle.
    const tw = (g, x, y, T) => { const d = T('#3a2a22'); px(g, x + 1, y, d, 2, 1); px(g, x, y + 1, d, 4, 2); px(g, x + 1, y + 3, d, 2, 1); px(g, x + 1, y + 1, T(YEL), 2, 2); };
    function trainDraw(g, x, y, nt, T, n) {
      const wood = T('#d8a868'), woodD = T('#b0824a'), CARGO = [BLUE, YEL, GRN, RED];
      for (let i = 0; i < n; i++) {
        const wx = x + i * 18, col = T(CARGO[i % 4]);
        px(g, wx, y + 7, wood, 16, 3); px(g, wx, y + 9, woodD, 16, 1); slab(g, wx + 2, y + 2, 12, 5, col); studs(g, wx + 2, y + 2, 12, col);
        tw(g, wx + 2, y + 10, T); tw(g, wx + 10, y + 10, T); px(g, wx + 16, y + 8, T('#8a8f9a'), 2, 1);
      }
      const ex = x + n * 18, red = T(RED);
      px(g, ex, y + 7, wood, 20, 3); px(g, ex, y + 9, woodD, 20, 1);
      px(g, ex, y + 1, T(BLUE), 8, 6); px(g, ex, y, T(YEL), 9, 1); px(g, ex + 2, y + 2, nt ? '#ffe08a' : '#bfe3f7', 4, 3);
      px(g, ex + 8, y + 3, red, 10, 4); px(g, ex + 8, y + 3, mix(red, '#ffffff', 0.3), 10, 1); px(g, ex + 18, y + 4, red, 1, 3);
      px(g, ex + 13, y + 1, T(INK), 3, 2); px(g, ex + 12, y, T(INK), 5, 1); px(g, ex + 10, y + 2, T(YEL), 2, 1);
      tw(g, ex + 1, y + 10, T); tw(g, ex + 8, y + 10, T); tw(g, ex + 14, y + 10, T);
      px(g, ex + 19, y + 5, nt ? '#fff6c8' : '#f4f4f4', 1, 2);
    }
    function anim(g, c, t) {
      const { P, GROUND, CX, W, H } = c, T = (col) => tint(P, col), still = reducedMotion, nt = P.light !== 'day';
      // pennants on the castle
      geo.flags.forEach(([x, y, col], i) => {
        for (let q = 0; q < 10; q++) { const h = Math.max(1, 7 - Math.round(q * 0.7)), dy = still ? 0 : Math.round(Math.sin(t * 5 - q * 0.8 + i) * (q / 6)); px(g, x + q, y + dy + ((7 - h) >> 1), q % 4 === 3 ? mix(T(col), '#000000', 0.2) : T(col), 1, h); }
      });
      // the train on the viaduct: it passes behind the castle and the store, so those spans are clipped away
      const len = 3 * 18 + 20, span = W + len + 160, x0 = Math.round(((still ? 30 : t * 13) % span) - len), ty = GROUND - DECK - 14;
      g.save(); g.beginPath(); g.rect(0, 0, CX - 66, H); const r = geo.store ? geo.store.right : CX + 66; g.rect(r, 0, Math.max(0, W - r), H); g.clip();
      trainDraw(g, x0, ty, nt, T, 3);
      if (!still) for (let k = 0; k < 3; k++) { const ph = (t * 0.9 + k / 3) % 1; g.globalAlpha = 0.8 * (1 - ph); px(g, x0 + 3 * 18 + 12 - Math.round(ph * 12), ty - 3 - Math.round(ph * 9), P.night ? '#9aa0c8' : '#ffffff', 2 + Math.round(ph * 3), 2 + Math.round(ph * 2)); g.globalAlpha = 1; }
      g.restore();
      // a kite tied to the alphabet blocks
      const kx = CX - 110 + (still ? 0 : Math.round(Math.sin(t * 0.7) * 4)), ky = GROUND - 214 + (still ? 0 : Math.round(Math.sin(t * 1.1) * 3)), str = P.night ? '#7880b0' : '#f4f4f4';
      line(g, CX - 92, GROUND - 25, kx, ky + 8, str);
      for (let r2 = -6; r2 <= 8; r2++) { const hw = Math.round(r2 <= 0 ? 5 + r2 * 0.8 : 5 - r2 * 0.6); px(g, kx - hw, ky + r2, T(r2 <= 0 ? RED : YEL), hw, 1); px(g, kx, ky + r2, T(r2 <= 0 ? YEL : RED), hw + 1, 1); }
      for (let i = 1; i < 5; i++) { const sx = kx + (still ? 0 : Math.round(Math.sin(t * 3 + i) * 2)), sy = ky + 8 + i * 4; px(g, sx, sy - 2, str, 1, 2); px(g, sx - 1, sy, T([BLUE, YEL, RED][i % 3]), 3, 2); }
      // balloons tied to the store roof
      if (geo.store) [[-7, -30, RED], [2, -40, YEL], [10, -29, BLUE]].forEach(([dx, dy, col0], i) => {
        const col = T(col0), bx = geo.store.x + dx + (still ? 0 : Math.round(Math.sin(t * 0.9 + i * 2) * 1.5)), by = geo.store.y + dy + (still ? 0 : Math.round(Math.sin(t * 1.3 + i) * 1.5));
        line(g, geo.store.x, geo.store.y, bx, by + 6, str);
        px(g, bx - 2, by - 5, col, 5, 1); px(g, bx - 3, by - 4, col, 7, 7); px(g, bx - 2, by + 3, col, 5, 1); px(g, bx - 1, by + 4, col, 3, 1); px(g, bx, by + 5, mix(col, '#000000', 0.3));
        px(g, bx + 2, by - 3, mix(col, '#000000', 0.18), 1, 5); px(g, bx - 2, by - 3, '#ffffffa0', 1, 2);
      });
      // a few big twinkling stars, kept clear of the title above the castle
      if (P.night) for (let i = 0; i < 8; i++) {
        const h = hash(i, 91), side = i % 2 ? 1 : -1, x = CX + side * (84 + (h % Math.max(1, (W >> 1) - 90))), y = 10 + ((h >>> 10) % Math.max(1, GROUND - 250));
        const ph = still ? 1 : Math.floor(t * 1.5 + i * 1.7) % 5;
        px(g, x, y, '#fff3b0'); if (ph < 2) { px(g, x - 1, y, '#fff3b0', 3, 1); px(g, x, y - 1, '#fff3b0', 1, 3); } if (ph === 0) { px(g, x - 2, y, '#ffe08a'); px(g, x + 2, y, '#ffe08a'); px(g, x, y - 2, '#ffe08a'); px(g, x, y + 2, '#ffe08a'); }
      }
    }
    // Vehicles (1.5× the old ones): chunky toy cars with two studs on the roof, the wooden train, and a wind-up bus with its key on the back.
    const hub = (g, x, y, col) => { px(g, x + 1, y, '#1e1e24', 4, 1); px(g, x, y + 1, '#1e1e24', 6, 4); px(g, x + 1, y + 5, '#1e1e24', 4, 1); px(g, x + 2, y + 2, col, 2, 2); };
    const hubB = (g, x, y, col) => { px(g, x + 2, y, '#1e1e24', 5, 1); px(g, x + 1, y + 1, '#1e1e24', 7, 1); px(g, x, y + 2, '#1e1e24', 9, 5); px(g, x + 1, y + 7, '#1e1e24', 7, 1); px(g, x + 2, y + 8, '#1e1e24', 5, 1); px(g, x + 3, y + 3, col, 3, 3); px(g, x + 3, y + 3, mix(col, '#ffffff', 0.5), 1, 1); px(g, x + 2, y + 2, '#3a3a44', 1, 1); px(g, x + 6, y + 6, '#3a3a44', 1, 1); };
    const toyCar = (body, cap = YEL) => ({ w: 50, h: 29, draw(g, nt) {
      const hi = mix(body, '#ffffff', 0.3), dk = mix(body, '#000000', 0.25), gl = winC(nt), k = seedOf(body);
      px(g, 18, 0, hi, 5, 1); px(g, 28, 0, hi, 5, 1); px(g, 18, 1, body, 5, 2); px(g, 28, 1, body, 5, 2);
      px(g, 13, 3, body, 26, 13); px(g, 13, 3, hi, 26, 1); px(g, 15, 5, gl, 10, 11); px(g, 27, 5, gl, 10, 11); px(g, 15, 5, '#ffffff80', 2, 3);
      animal(g, 28, 5, k, 1); if (k % 2) animal(g, 15, 5, k + 3, 1);
      px(g, 1, 14, body, 12, 2); px(g, 39, 14, body, 10, 2); px(g, 1, 16, body, 48, 10); px(g, 0, 18, body, 50, 6); px(g, 1, 14, hi, 12, 1); px(g, 39, 14, hi, 10, 1); px(g, 1, 25, dk, 48, 1);
      px(g, 25, 17, dk, 1, 8); px(g, 28, 18, hi, 4, 1); px(g, 48, 22, '#e8e8e8', 2, 3); px(g, 0, 22, '#e8e8e8', 2, 3);                      // door seam, handle, bumpers
      hubB(g, 5, 20, cap); hubB(g, 35, 20, cap); px(g, 49, 17, nt ? '#fff6c8' : '#f4f4f4', 1, 4); px(g, 0, 17, '#d8352a', 1, 4);
    } });
    const windBus = { w: 90, h: 48, draw(g, nt) {
      const key = '#c8ccd4', hi = mix(RED, '#ffffff', 0.3), dk = mix(RED, '#000000', 0.25), gl = winC(nt);
      px(g, 4, 0, key, 15, 3); px(g, 4, 3, key, 4, 5); px(g, 15, 3, key, 4, 5); px(g, 4, 8, key, 15, 3); px(g, 4, 0, '#eef0f4', 15, 1); px(g, 10, 11, '#9aa0aa', 4, 4);   // the wind-up key
      for (let q = 30; q < 82; q += 9) { px(g, q, 11, hi, 5, 1); px(g, q, 12, RED, 5, 3); }
      px(g, 0, 15, RED, 90, 28); px(g, 0, 15, hi, 90, 1); px(g, 0, 33, YEL, 90, 4); px(g, 0, 33, '#fff0a0', 90, 1); px(g, 0, 42, dk, 90, 1);
      for (let q = 5, i = 0; q < 58; q += 14, i++) { px(g, q - 1, 17, dk, 14, 15); px(g, q, 18, gl, 12, 13); px(g, q, 18, '#ffffff80', 12, 1); if (i !== 1) animal(g, q + 1, 19, i * 3 + 1, 2); }
      px(g, 61, 17, dk, 13, 26); px(g, 62, 18, gl, 5, 14); px(g, 68, 18, gl, 5, 14); px(g, 62, 34, YEL, 11, 1);                                              // the door
      px(g, 76, 17, dk, 14, 17); px(g, 77, 18, gl, 13, 15); animal(g, 78, 20, 5, 3); px(g, 88, 27, INK, 1, 5);
      px(g, 88, 40, '#e8e8e8', 2, 3); px(g, 0, 40, '#e8e8e8', 2, 3);
      hubB(g, 10, 39, WHT); hubB(g, 40, 39, WHT); hubB(g, 74, 39, WHT); px(g, 89, 35, nt ? '#fff6c8' : '#f4f4f4', 1, 4); px(g, 0, 35, '#8a1a14', 1, 4);
    } };
    // The street train, drawn at its own size (the viaduct one stays small: it is far away): an open wagon with two
    // passengers, a wagon of blocks, and the engine with its driver in the cab.
    const trainCar = { w: 126, h: 31, draw(g, nt) {
      const wood = '#d8a868', woodD = '#b0824a', woodL = '#ecc890', CARGO = [BLUE, YEL];
      for (let i = 0; i < 2; i++) {
        const wx = i * 41, col = CARGO[i];
        if (i === 0) { animal(g, wx + 6, 3, 2, 1); animal(g, wx + 21, 3, 5, 1); slab(g, wx + 2, 13, 34, 6, col); }
        else { slab(g, wx + 5, 5, 28, 14, col); px(g, wx + 29, 6, mix(col, '#000000', 0.15), 4, 12); for (let q = wx + 8; q < wx + 30; q += 9) { px(g, q, 3, mix(col, '#ffffff', 0.35), 5, 1); px(g, q, 4, col, 5, 1); } }
        px(g, wx, 19, wood, 38, 7); px(g, wx, 19, woodL, 38, 1); px(g, wx, 25, woodD, 38, 1);
        hubB(g, wx + 4, 22, YEL); hubB(g, wx + 25, 22, YEL); px(g, wx + 38, 22, '#8a8f9a', 3, 2);
      }
      const ex = 82;
      px(g, ex, 19, wood, 44, 7); px(g, ex, 19, woodL, 44, 1); px(g, ex, 25, woodD, 44, 1);
      px(g, ex, 3, BLUE, 17, 16); px(g, ex - 1, 0, YEL, 20, 3); px(g, ex - 1, 0, '#fff0a0', 20, 1); px(g, ex + 3, 5, nt ? '#ffe08a' : '#bfe3f7', 11, 11); animal(g, ex + 4, 5, 3, 1);
      px(g, ex + 17, 8, RED, 22, 11); px(g, ex + 17, 8, mix(RED, '#ffffff', 0.3), 22, 1); px(g, ex + 39, 10, RED, 3, 9); px(g, ex + 17, 18, mix(RED, '#000000', 0.25), 22, 1);
      px(g, ex + 29, 2, INK, 6, 6); px(g, ex + 28, 0, INK, 8, 3); px(g, ex + 21, 5, YEL, 5, 3); px(g, ex + 22, 4, YEL, 3, 1);
      hubB(g, ex + 2, 22, YEL); hubB(g, ex + 17, 22, YEL); hubB(g, ex + 31, 22, YEL); px(g, ex + 7, 26, '#8a8f9a', 29, 1);                    // coupling rod
      px(g, ex + 42, 11, nt ? '#fff6c8' : '#f4f4f4', 2, 4); px(g, ex + 42, 21, woodD, 2, 4);
    } };
    return city({ id: 'toytown', name: { en: 'Toy Town', ko: '토이 타운', ja: 'トイタウン' },
      sky: { day: ['#4aa8ee', '#d8f0ff'], dawn: ['#5a5aa4', '#ffcaa8'], dusk: ['#4a3a84', '#ffa878'], night: ['#0a0e30', '#2a3676'] },
      pal: { mat1: ['#b4e294', '#26406a'], mat2: ['#84cc6c', '#1e3860'], matRoad: ['#c4c8d2', '#3e4672'], matLine: ['#ffffff', '#8890c0'], matTree: ['#4fae5c', '#1a4a56'], matTrunk: ['#9a6a40', '#3a3048'],
        pond: ['#6ac0f0', '#2c4a94'], wood: ['#d8a868', '#6e5860'], woodD: ['#b0824a', '#52424e'],
        walk: ['#e8dec6', '#6c6a8c'], walkD: ['#d0c4a6', '#57567c'], road: ['#7a8090', '#33364e'], roadD: ['#6a7080', '#2a2c42'] },
      tower: castle, drawFar, drawNear, drawStreet, anim,
      vehicles: [toyCar(RED), trainCar, toyCar(BLUE, WHT), windBus, toyCar(YEL, RED), toyCar(GRN), toyCar(ORG, WHT)] });
  })();
  // ── THEME toytown END

  // ══ ENGINE ══════════════════════════════════════════════════════════════════════════════════════════
  const PLACES = { seoul: [37.57, 126.98], tokyo: [35.68, 139.69], paris: [48.86, 2.35], nyc: [40.71, -74.01],
    london: [51.51, -0.13], rome: [41.9, 12.5], la: [34.05, -118.24], chicago: [41.88, -87.63], nairobi: [-1.29, 36.82] };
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
    // The street band grew for the rider-sized vehicles: the scene needs HMIN rows to keep the title clear of the tower.
    // Whole-pixel scale when that gives at least HMIN rows; otherwise fit HMIN rows exactly.
    if (K >= 2 && (vh * dpr) / K >= HMIN && (vh * dpr) / K <= HD * 1.4) { H = Math.ceil((vh * dpr) / K); W = Math.ceil((vw * dpr) / K); scale = K / dpr; }
    else { H = HMIN; scale = vh / HMIN; W = Math.ceil(vw / scale); }
    PAN = coarse ? Math.round(W * 0.35) : 0; W += 2 * PAN;
    GROUND = H - STREET; CX = W >> 1;
    // the pixel-art setting (Settings → Pixel art) applies to the city too: draw at base size, show it smoothed 2× or 4×
    art = artOf();
    if (art > 1) { baseC = baseC || document.createElement('canvas'); baseC.width = W; baseC.height = H; g = baseC.getContext('2d', { willReadFrequently: true }); cv.width = W * art; cv.height = H * art; }
    else { g = outG; cv.width = W; cv.height = H; }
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
    const cg = cityC.getContext('2d', { willReadFrequently: true }); cg.clearRect(0, 0, W, H);
    hdLayers = []; cityPx = null;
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
      const n = Math.max(2, Math.round(W / 270)), span = W + 300;   // one speed per lane, so nothing drives through the vehicle ahead; a bus is 108 long
      for (let k = 0; k < n; k++) {
        const vi = hash(li * 31 + k, 5) % theme.vehicles.length, v = theme.vehicles[vi];
        const speed = ln.speed || 26 + (hash(li, 7) % 10), base = (k * span) / n + (hash(k, li) % 30);
        const x = ln.dir > 0 ? ((base + t * speed) % span) - 150 : span - 150 - ((base + t * speed) % span);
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
  // ── Rain gear
  // EN: When it rains (rain / thunder; not under the sea) every pedestrian carries an umbrella or wears a hooded raincoat
  //     with rain boots. Which one, and its colour, comes from a hash of the walker's id, so it never changes between
  //     frames. Fishbowl wearers always get the umbrella (a hood does not go over a glass ball), and so does the
  //     brachiosaurus (its face is up on the neck, above where the hood opens). The sprite is measured
  //     once per walker (top row, head row) on a scratch canvas; the per-frame work is a handful of fillRects.
  // KO: 비가 오면(rain / thunder, 바닷속 제외) 행인은 모두 우산을 들거나 모자 달린 우비와 장화를 입는다. 어느 쪽인지와 색은
  //     행인 id 해시로 정해서 프레임마다 바뀌지 않는다. 어항을 쓴 동물은 늘 우산이다(유리 공 위에 모자를 씌울 수 없다).
  //     브라키오사우루스도 우산이다(얼굴이 목 위쪽, 모자가 열리는 자리보다 위에 있다).
  //     스프라이트는 행인마다 한 번만 잰다(맨 윗줄·머리 줄). 프레임마다 하는 일은 fillRect 몇 번뿐이다.
  // JA: 雨の時（rain / thunder、海の中は除く）歩行者は全員、傘を差すかフード付きのレインコートと長靴を身に着ける。どちらか、
  //     そして色は歩行者 id のハッシュで決まるので、フレームごとに変わらない。金魚鉢をかぶった動物は必ず傘（ガラス玉に
  //     フードはかぶせられない）。ブラキオサウルスも傘（顔が首の上、フードの開く位置より上にある）。スプライトは歩行者ごとに一度だけ測る（一番上の行・頭の行）。毎フレームの処理は fillRect 数回だけ。
  const BROLLY = [['#e8483a', '#a82a26'], ['#3a7ad8', '#2452a0'], ['#ffd23e', '#c8921a'], ['#3aa86a', '#22764a'], ['#f4f0e8', '#bcb4a8'], ['#b45ad0', '#7e3a9a']];   // canopy, shade
  const SLICKER = [['#ffd23ee8', '#b8821ae8', '#3a7ad8'], ['#ffd23ee8', '#b8821ae8', '#e8483a'], ['#5ab4eee8', '#2a78b8e8', '#ffd23e'], ['#ff8a9ae8', '#c84a66e8', '#f4f0e8'], ['#6acc7ae8', '#2e8a4ee8', '#ffd23e']];   // coat, shade, boots
  let kitC = null;
  function rainKit(w) {
    if (w.kit) return w.kit;
    let h = 7; for (let i = 0; i < w.id.length; i++) h = hash(h, w.id.charCodeAt(i));
    const kit = w.kit = { brolly: !!(S.bowlOn && S.bowlOn(w.lk)) || w.lk.animal === 'brachiosaurus' || (h & 1) === 0, col: null, top: 8, cy: 9 };
    kit.col = kit.brolly ? BROLLY[(h >>> 1) % BROLLY.length] : SLICKER[(h >>> 1) % SLICKER.length];
    try {   // top row of the standing sprite, and of the seated one (always drawn at head row 12): the difference gives the head row
      if (!kitC) { kitC = document.createElement('canvas'); kitC.width = S.ROAM_W; kitC.height = S.ROAM_H + (S.ROAM_UP || 0); }
      const mg = kitC.getContext('2d', { willReadFrequently: true });
      const top = (pose) => { S.drawRoamer(mg, w.lk, pose, 1, 1); const d = mg.getImageData(0, 0, S.ROAM_W, kitC.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return Math.floor((i >> 2) / S.ROAM_W) - (S.ROAM_UP || 0); return 8; };
      const sit = top('sit'); kit.top = top('walk'); kit.cy = clamp(12 + kit.top - sit, 9, 13);
      // the holding hand, per side (0 left, 1 right): e = body edge at hand row hr, m = widest point from the top down to it (the shaft
      // runs just outside, clear of the face), c = the body colour next to the edge. Measured on the walk pose still in kitC.
      const RW = S.ROAM_W, d = mg.getImageData(0, S.ROAM_UP || 0, RW, S.ROAM_H).data, on = (x, y) => x >= 0 && x < RW && d[(y * RW + x) * 4 + 3] > 40, far = (v, lim) => clamp(v, 14 - lim, 14 + lim);
      let hr = Math.min(kit.cy + 11, S.ROAM_H - 6) + (S.bowlOn && S.bowlOn(w.lk) ? 2 : 0);   // under the fishbowl's collar while (hr > kit.cy + 4 && !on(14, hr)) hr--;   // not in the gap between the legs
      kit.hr = hr;
      kit.hand = [-1, 1].map((sd) => {
        let e = 14; while (on(e + sd, hr) && e !== 14 + sd * 8) e += sd;   // 8: a tail is not an arm
        let m = e; for (let yy = kit.top; yy <= hr - 3; yy++) for (let xx = far(sd * 99, 11); xx !== m; xx -= sd) if (on(xx, yy)) { m = xx; break; }
        let c = '#3a3a44'; for (let xx = e - sd; xx !== e - sd * 7; xx -= sd) { const i = (hr * RW + xx) * 4; if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] > 200) { c = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; break; } }
        return { e, m, c };
      });
    } catch { /* keep the defaults */ }
    return kit;
  }
  // Raincoat: painted onto the walker's own sprite (source-atop), so it follows any animal's outline. cy = head row.
  function raincoat(wg, kit) {
    const C = kit.cy, [coat, dark, boot] = kit.col, by = Math.max(26, C + 15);
    wg.globalCompositeOperation = 'source-atop';
    px(wg, 5, 0, coat, 20, C + 3); px(wg, 5, C + 3, coat, 4, 7); px(wg, 21, C + 3, coat, 4, 7);    // hood: top and sides, the face stays open
    px(wg, 9, C + 3, coat); px(wg, 20, C + 3, coat);
    px(wg, 8, C + 4, dark, 1, 6); px(wg, 21, C + 4, dark, 1, 6); px(wg, 10, C + 2, dark, 10, 1); px(wg, 9, C + 3, dark); px(wg, 20, C + 3, dark);   // hood rim
    px(wg, 5, C + 10, coat, 20, by - C - 10);                                                         // coat
    px(wg, 14, C + 12, dark, 1, by - C - 13); px(wg, 5, by - 1, dark, 20, 1);                         // front seam, hem
    px(wg, 5, by, boot, 20, S.ROAM_H - by);                                                          // rain boots
    wg.globalCompositeOperation = 'source-over';
  }
  // Umbrella: canopy just above the head (ty = the sprite's top row on screen), shaft down the heading side to the hand:
  // an arm in the body's own colour reaches from the body edge to the shaft, a paw closes over it, the crook handle hangs below.
  function umbrella(g2, x, sy, kit, side) {
    const ty = sy + kit.top, hy = sy + (kit.hr || kit.cy + 12), hd = kit.hand ? kit.hand[side > 0 ? 1 : 0] : { e: 14 + side * 6, m: 14 + side * 9, c: '#3a3a44' };
    const cx = x + 8 + side * 3, sx = x - 7 + hd.m + side, ex = x - 7 + hd.e, [a, b] = kit.col;
    px(g2, sx, ty - 2, '#8e94a2', 1, hy - ty + 2); px(g2, sx, hy, '#6a4428', 1, 3); px(g2, sx + side, hy + 2, '#6a4428');                                                   // steel shaft, wooden crook handle
    px(g2, Math.min(ex, sx), hy, hd.c, Math.abs(sx - ex) + 1, 1); px(g2, Math.min(ex, sx), hy + 1, '#00000030', Math.abs(sx - ex), 1);     // arm (+ a hint of shade under it)
    px(g2, sx - (side > 0 ? 0 : 1), hy - 1, hd.c, 2, 2); px(g2, sx + side, hy + 1, '#00000040');                                           // paw around the shaft
    px(g2, cx, ty - 9, '#3a3a44');
    px(g2, cx - 2, ty - 8, a, 5, 1); px(g2, cx - 5, ty - 7, a, 11, 1); px(g2, cx - 8, ty - 6, a, 17, 1); px(g2, cx - 10, ty - 5, a, 21, 1); px(g2, cx - 11, ty - 4, a, 23, 2);
    px(g2, cx - 11, ty - 2, b, 5, 1); px(g2, cx - 5, ty - 2, b, 5, 1); px(g2, cx + 1, ty - 2, b, 5, 1); px(g2, cx + 7, ty - 2, b, 5, 1);   // scalloped edge
    px(g2, cx - 6, ty - 6, b, 1, 4); px(g2, cx, ty - 7, b, 1, 5); px(g2, cx + 6, ty - 6, b, 1, 4);                                         // ribs
    px(g2, cx - 4, ty - 7, '#ffffff90', 2, 1); px(g2, cx - 5, ty - 6, '#ffffff90');
  }
  function drawWalkers(g2, t) {
    const y = street.walkY, span = W + 40, cat = weatherCat(), wet = !theme.water && (cat === 'rain' || cat === 'thunder');
    if (!S || !S.drawRoamer) return;
    if (!walkC) { walkC = document.createElement('canvas'); walkC.width = S.ROAM_W; walkC.height = S.ROAM_H + (S.ROAM_UP || 0); }
    const wg = walkC.getContext('2d');
    walkers.forEach((w) => {
      if (!w.lk) return;
      const d = (w.x0 + t * w.speed) % span, x = Math.round(w.dir > 0 ? d - 20 : span - 20 - d);
      const f = Math.floor(t * 4 + w.x0), swim = S.swims ? S.swims(w.lk) : false;
      const bob = swim ? 3 + Math.round(Math.sin(t * 2.4 + w.x0) * 1.5) : 0;   // swimmers drift a little above the ground
      try { S.drawRoamer(wg, w.lk, 'walk', f, f); } catch { return; }
      const kit = wet ? rainKit(w) : null;
      if (kit && !kit.brolly) { wg.save(); wg.translate(0, S.ROAM_UP || 0); raincoat(wg, kit); wg.restore(); }
      const dive = S.diveOn && S.diveOn(w.lk);   // a land animal in Aqua City: air tank, flippers, helmet
      if (dive) { px(g2, w.dir > 0 ? x + 1 : x + 13, y - 11, '#e0b040', 2, 6); px(g2, w.dir > 0 ? x + 1 : x + 13, y - 12, '#8a8f9a', 2, 1); }   // tank on the back, behind the body
      // the sprite is drawn with its tail on the left (walking right); walking left it is mirrored so the tail trails behind
      if (w.dir > 0) g2.drawImage(walkC, x - 7, y - walkC.height - bob);
      else { g2.save(); g2.translate(x - 7 + walkC.width, y - walkC.height - bob); g2.scale(-1, 1); g2.drawImage(walkC, 0, 0); g2.restore(); }
      if (dive) {
        px(g2, x + 2, y - 1, '#ffb347', 5, 1); px(g2, x + 9, y - 1, '#ffb347', 5, 1);                                                    // flippers
        S.drawDiveHelmet(g2, x + 8, y - 15 - bob - (S.headUp ? S.headUp(w.lk) : 0), 9, f);
      }
      if (kit && kit.brolly) umbrella(g2, x, y - S.ROAM_H - bob, kit, w.dir);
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
  let art = 1, baseC = null, outG = null;
  const artOf = () => { const v = +lsGet('mw.art'); return v === 2 || v === 4 ? v : 1; };
  // ── HD layers (pixel art 4×): some things are drawn natively at 4× into their own canvas. The base scene gets the same
  // picture shrunk to a quarter, and present() puts the 4× pixels back wherever the frame still shows that shrunk picture
  // (so walkers, weather and anything drawn later stay on top).
  let hdLayers = [], cityPx = null;
  function hdLayer(g, x0, y0, w, h, fn, top) {            // top: painted whatever the frame shows there (window frames over the animated panes)
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); w = Math.min(W - x0, Math.ceil(w)); h = Math.min(H - y0, Math.ceil(h));
    if (w <= 0 || h <= 0) return;
    const bg = new Uint32Array(g.getImageData(x0, y0, w, h).data.buffer);
    const c4 = document.createElement('canvas'); c4.width = w * 4; c4.height = h * 4;
    const g4 = c4.getContext('2d'); g4.translate(-x0 * 4, -y0 * 4); fn(g4);
    const hd = new Uint32Array(g4.getImageData(0, 0, w * 4, h * 4).data.buffer), W4 = w * 4;
    for (let i = 0; i < hd.length; i++) hd[i] = (hd[i] >>> 24) >= 128 ? (hd[i] | 0xff000000) >>> 0 : 0;   // hard edges: a pixel is there or it is not
    const small = new ImageData(w, h), base = new Uint32Array(small.data.buffer), part = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0, first = 0; const o = y * 4 * W4 + x * 4;
      for (let s = 0; s < 16; s++) { const v = hd[o + (s >> 2) * W4 + (s & 3)]; if (v) { n++; first = first || v; } }
      if (n >= 8) base[y * w + x] = hd[o + 2 * W4 + 2] || hd[o + W4 + 1] || first; else if (n) part[y * w + x] = 1;
    }
    const sc = document.createElement('canvas'); sc.width = w; sc.height = h; sc.getContext('2d').putImageData(small, 0, 0);
    g.drawImage(sc, x0, y0);
    hdLayers.push({ x0, y0, w, h, hd, base, part, bg, top });
  }
  function hdOver(out, fr) {
    const W4 = W * 4;
    if (!cityPx) cityPx = new Uint32Array(cityC.getContext('2d').getImageData(0, 0, W, H).data.buffer);
    for (const L of hdLayers) {
      const lw4 = L.w * 4;
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
        const c = y * L.w + x, b = L.base[c], fi = (L.y0 + y) * W + L.x0 + x, o = (L.y0 + y) * 4 * W4 + (L.x0 + x) * 4, h0 = y * 4 * lw4 + x * 4;
        if (L.top) { if (b || L.part[c]) for (let s = 0; s < 16; s++) { const v = L.hd[h0 + (s >> 2) * lw4 + (s & 3)]; if (v) out[o + (s >> 2) * W4 + (s & 3)] = v; } continue; }
        if (b) {
          if (fr[fi] !== b) continue;
          for (let s = 0; s < 16; s++) {
            const sx = s & 3, sy = s >> 2, v = L.hd[h0 + sy * lw4 + sx];
            if (v) { out[o + sy * W4 + sx] = v; continue; }
            const dx = sx < 2 ? -1 : 1, dy = sy < 2 ? -1 : 1, nx = x + dx, ny = y + dy;                    // an empty corner of the cell: whatever is behind, taken from the neighbour outside
            if (nx < 0 || nx >= L.w || !L.base[c + dx]) { const p = L.x0 + nx; if (p >= 0 && p < W) out[o + sy * W4 + sx] = fr[fi + dx]; }
            else if (ny < 0 || ny >= L.h || !L.base[c + dy * L.w]) { const p = L.y0 + ny; if (p >= 0 && p < H) out[o + sy * W4 + sx] = fr[fi + dy * W]; }
          }
        } else if (L.part[c] && cityPx[fi] === L.bg[c]) {
          for (let s = 0; s < 16; s++) { const v = L.hd[h0 + (s >> 2) * lw4 + (s & 3)]; if (v) out[o + (s >> 2) * W4 + (s & 3)] = v; }
        }
      }
    }
  }
  function epx(src, w, h) {
    const out = new Uint32Array(w * h * 4), W2 = w * 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = src[y * w + x], A = y > 0 ? src[(y - 1) * w + x] : P, D = y < h - 1 ? src[(y + 1) * w + x] : P;
      const C = x > 0 ? src[y * w + x - 1] : P, B = x < w - 1 ? src[y * w + x + 1] : P, o = (y * 2) * W2 + x * 2;
      out[o] = C === A && C !== D && A !== B ? A : P; out[o + 1] = A === B && A !== C && B !== D ? B : P;
      out[o + W2] = D === C && D !== B && C !== A ? C : P; out[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
    }
    return out;
  }
  function present() {
    let px = new Uint32Array(g.getImageData(0, 0, W, H).data.buffer), w = W, h = H; const fr = px;
    for (let k = 1; k < art; k *= 2) { px = epx(px, w, h); w *= 2; h *= 2; }
    if (art === 4 && hdLayers.length) hdOver(px, fr);
    outG.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0);
  }
  function frame() {
    if (artOf() !== art) { fit(); place(); }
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
    if (art > 1) present();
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
    cv = root.querySelector('canvas'); g = outG = cv.getContext('2d');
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
    ui.main.textContent = theme.title ? theme.title(opt.label('cityTitle')) : opt.label('cityTitle');   // theme.title: the Christmas town says "Merry Meowffice"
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
  // ?world=<city id>: opened from Meoworld, whose globe and city came first
  const WORLD = (new URLSearchParams(location.search).get('world') || '').replace(/[^a-z]/g, '');
  const api = {
    THEMES, PLACES,
    redraw() { if (cv) frame(); },
    init(o) {
      opt = o;
      const th = lsGet(PREFIX() + 'cityTheme'); if (th && THEMES[th]) theme = THEMES[th];
      if (S && S.setCityTheme) S.setCityTheme(theme.id);
      build(); fit(); relabel();
      let start = lsGet(PREFIX() + 'citySkip') === '1' ? 'office' : 'city';
      try { const k = sessionStorage.getItem(SKEY); if (k) { start = k; sessionStorage.removeItem(SKEY); } } catch { /* no session storage */ }
      if (WORLD) start = 'office';   // opened from Meoworld: no street title here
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
      if (ui.main) ui.main.textContent = theme.title ? theme.title(opt.label('cityTitle')) : opt.label('cityTitle');
      if (cv) { frame(); place(); }
      if (opt && opt.onTheme) opt.onTheme(id);
    },
  };
  window.NyanCity = api;
})();
