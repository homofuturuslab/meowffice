/* wear.js — costumes drawn over a walking Meowffice cat (Sprites.drawRoamer 'walk' pose) in the Meoworld street view.
 * Body map (core/web/sprites.js CAT): shirt rows 11–15 (row 11 cols 2–13, rows 12–15 cols 1–14), hips rows 16–18,
 * legs from row 19; hats sit between the ears (rows -1..3) and follow the head lift. Origin: cx = 7, cy = 7 + headroom.
 *
 * 한복 (Korean, not Chinese): a short 저고리 with the white 동정 collar crossing on a diagonal and a long 고름 ribbon,
 * worn over a high-waisted bell 치마 (women); or a longer 저고리 over puffed 바지 with a black horsehair 갓 (men).
 * 수문장 (palace gate guard, 15th-century dress as re-enacted at 경복궁): a red 철릭 robe with a belt, a black 전립 hat
 * with a red tassel and a feather; the chief wears blue. Exposes window.MeoWear.
 */
(() => {
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); };
  const INK = '#2a1a14', HAT = '#16161c';
  // women: [저고리, 치마, 고름 · 깃]   men: [저고리, 바지, 조끼 or null]
  const WOMEN = [['#f6e27a', '#d23a4a', '#b8263a'], ['#f8d0dc', '#2f4a8a', '#c8375a'], ['#bfe6c4', '#d8486a', '#8a2a5a'],
    ['#fbf8f0', '#6a3a9a', '#c8375a'], ['#fbd8a8', '#2f7a6a', '#a8263a'], ['#d8e8fa', '#e05a7a', '#2f4a8a']];
  const MEN = [['#f6f2e6', '#ece4d0', '#2f4a7a'], ['#dfe8ee', '#e8e2d2', null], ['#efe2c8', '#d8ccb0', '#5a3a2a'], ['#f6f2e6', '#d8dce4', '#3a5a3a']];

  // skirt or robe from row r0 to row 19, flaring out by one column every `step` rows
  function bell(P, r0, col, step) {
    for (let r = r0; r <= 19; r++) { const e = Math.floor((r - r0) / step), l = -e, rr = 15 + e;
      P(l, r, INK); P(l + 1, r, col, rr - l - 1); P(rr, r, INK);
      if (r > r0 && r < 19) { P(l + 3, r, shade(col, .86)); P(rr - 3, r, shade(col, .86)); }   // folds
      if (r === 19) P(l, r, INK, rr - l + 1); }
  }
  function collar(P, kc) {   // 동정 (white band) crossing from the neck down to the right, 깃 beside it
    P(6, 11, '#ffffff', 2); P(7, 12, '#ffffff', 2); P(8, 13, '#ffffff', 2); P(8, 11, kc); P(9, 12, kc); P(10, 13, kc);
  }
  function hanbok(q, lk, cy, pick) {
    const P = (x, y, c, w = 1, h = 1) => { q.fillStyle = c; q.fillRect(7 + x, cy + y, w, h); };
    const H = (x, y, c, w = 1, h = 1) => P(x, y - (lk.lift || 0), c, w, h);
    if (pick % 2 === 0) {   // 치마저고리
      const [j, ch, rb] = WOMEN[(pick >> 1) % WOMEN.length];
      bell(P, 14, ch, 2);
      P(2, 11, j, 12); P(1, 12, j, 14, 2); P(1, 13, shade(j, .88), 14); P(1, 12, shade(j, .9)); P(14, 12, shade(j, .9));
      collar(P, rb);
      P(10, 13, rb, 2); P(10, 14, rb, 1, 5); P(11, 14, rb, 1, 4);                        // 고름: bow and two long tails
      P(4, 1, '#f2c230'); P(3, 2, '#c8372d');                                                // a small 뒤꽂이 pin by the ear
    } else {                // 바지저고리 + 갓
      const [j, b, v] = MEN[(pick >> 1) % MEN.length];
      P(2, 11, j, 12); P(1, 12, j, 14, 4);
      if (v) { P(1, 12, v, 4, 4); P(11, 12, v, 4, 4); P(5, 15, v); P(10, 15, v); }          // 조끼 (vest)
      collar(P, shade(j, .7));
      P(9, 14, '#a8263a'); P(9, 15, '#a8263a');                                              // short 고름
      for (let r = 16; r <= 18; r++) { P(0, r, INK); P(1, r, b, 14); P(15, r, INK); } P(7, 17, shade(b, .8), 2, 2);
      P(0, 18, shade(b, .7), 16);                                                             // 대님 ties
      H(5, -3, HAT, 6, 4); H(6, -4, HAT, 4); H(5, -1, '#3a3a44', 6);                          // 갓: tall crown
      q.globalAlpha = .82; H(-1, 1, HAT, 18); q.globalAlpha = 1;                              // wide see-through brim
      for (const y of [3, 5, 7, 9]) H(2, y, '#e8d8a0');                                       // bead strap (갓끈)
    }
  }
  function guard(q, lk, cy, chief) {
    const P = (x, y, c, w = 1, h = 1) => { q.fillStyle = c; q.fillRect(7 + x, cy + y, w, h); };
    const H = (x, y, c, w = 1, h = 1) => P(x, y - (lk.lift || 0), c, w, h);
    const robe = chief ? '#2f4a8a' : '#c8372d';
    bell(P, 14, robe, 3);
    P(2, 11, robe, 12); P(1, 12, robe, 14, 2); P(1, 13, shade(robe, .88), 14);
    collar(P, shade(robe, .6));
    P(1, 14, '#1f2f6a', 14); P(7, 14, '#f2c230', 2);                                          // 광다회 belt and its clasp
    H(5, -3, HAT, 6, 4); H(2, 1, HAT, 12); H(6, -4, HAT, 4);                                  // 전립
    H(7, -6, '#d83a2a', 2, 2); H(6, -5, '#d83a2a', 4);                                        // red tassel on top
    H(11, -5, '#4a8a5a'); H(12, -6, '#3a6aa8'); H(13, -7, '#4a8a5a'); H(12, -7, '#f2c230');   // feather
  }
  // football kit: k = { a: shirt, b: stripe colour or null (vertical stripes), s: shorts, c: collar }
  function kit(q, lk, cy, k) {
    const P = (x, y, c, w = 1, h = 1) => { q.fillStyle = c; q.fillRect(7 + x, cy + y, w, h); };
    P(2, 11, k.a, 12); P(1, 12, k.a, 14, 4);
    if (k.b) for (const x of [3, 7, 11]) { P(x, 11, k.b, 2, 5); }
    P(6, 11, k.c || '#f4f4f4', 4); P(7, 12, k.c || '#f4f4f4', 2);
    P(1, 16, k.s, 14, 3); P(7, 17, shade(k.s, .7), 2, 2);
  }
  // seen from behind: everything above the shirt that is not outline becomes fur (no eyes, nose or ear pink)
  function back(q, lk, cy) {
    const F = lk.fur, hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), o = hx(F.o), f = hx(F.f), W = q.canvas.width, H = Math.min(q.canvas.height, cy + 11);
    const im = q.getImageData(0, 0, W, H), d = im.data;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; if (Math.abs(d[i] - o[0]) + Math.abs(d[i + 1] - o[1]) + Math.abs(d[i + 2] - o[2]) < 30) continue; d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; }
    q.putImageData(im, 0, 0);
  }
  // cheerleader: a crop top in the team colour, a white pleated skirt with a coloured hem, pom-poms up or down
  function cheer(q, lk, cy, col, up) {
    const P = (x, y, c, w = 1, h = 1) => { q.fillStyle = c; q.fillRect(7 + x, cy + y, w, h); };
    P(2, 11, col, 12); P(1, 12, col, 14, 3); P(1, 14, '#f4f4f4', 14);
    for (let r = 15; r <= 18; r++) { const e = r - 15; P(-e, r, INK); P(1 - e, r, '#f4f4f4', 14 + 2 * e - 1); P(15 + e, r, INK); for (let k = 2 - e; k < 15 + e; k += 3) P(k, r, '#d8dce4'); }
    P(-3, 19, col, 22);
    const pom = (x, y) => { for (const [a, b] of [[0, 1], [1, 0], [2, 1], [1, 2], [1, 1], [0, 0], [2, 2], [3, 1], [1, 3]]) P(x + a, y + b, (a + b) % 2 ? '#f2c230' : col, 1, 1); };
    if (up) { pom(-3, 1); pom(16, 1); } else { pom(-3, 13); pom(16, 13); }
  }
  window.MeoWear = { hanbok, guard, kit, back, cheer };
})();
