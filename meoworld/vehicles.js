/* vehicles.js — the Meowffice street's cars, buses and scooters, each with an animal at the wheel. Exposes window.MeoVeh.
 * Copied from core/web/city.js (Nyan City) so Meoworld can draw the same fleet without loading the whole city.
 * Keep in step by hand if the originals change. Each vehicle: { w, h, draw(g, night) }, drawn facing right. */
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = (r) => '#' + r.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, f) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * f)); };
  const px = (g, x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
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
  const GLASS = '#ff00ff';   // while MeoVeh.glass is set the window panes are painted in this key colour → the mask that keeps riders inside the car
  const winC = (nt) => MV.glass ? GLASS : (nt ? '#ffe08a' : '#bfe3f7');
  const SIL = '#2a2a33', CHROME = '#b4b8c2';
  const shine = (g, x, y, nt) => { if (!nt) { px(g, x, y, '#e6f5fd', 3, 1); px(g, x, y + 1, '#e6f5fd', 2, 1); px(g, x, y + 2, '#e6f5fd', 1, 1); } };
  const bumpers = (g, w, y) => { px(g, 0, y, CHROME, 2, 3); px(g, w - 2, y, CHROME, 2, 3); };
  // Riders. An animal seen in a window or an open seat, facing right: two ears, the head, an eye, a pale muzzle with a
  // pink nose, and `sh` rows of shoulder. 9 px wide and 10 tall without the shoulders: the scooter rider's scale.
  // k picks the fur and the shirt; `fur` overrides it.
  const FURS = ['#e8a85a', '#8a8f9a', '#f4efe6', '#4a4a55', '#c8783a', '#e8d0a0'], SHIRTS = ['#3a5a8a', '#b0503a', '#3a7a5a', '#6a4a8a', '#c8a23a', '#4a8a9a', '#d86a8a'];
  const seedOf = (col) => col.charCodeAt(1) + col.charCodeAt(3) * 3 + col.charCodeAt(5) * 7;
  function animal(g, x, y, k, sh = 2, fur, ext) {
    // 12/26: while MeoVeh.rec is a list, a rider is only noted (where it sits, in canvas pixels) — the street draws a new Meoworld cat there
    if (MV.rec) { const m = g.getTransform(), a = m.a * x + m.e, b = m.a * (x + 9) + m.e; MV.rec.push({ x: Math.min(a, b), y: m.f + y * m.d, k: k | 0, sh, ...ext }); return; }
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
  // cars in more detail with straight outlines → the saloon is also drawn with shapes (g is scaled, units stay dots)
  function sedanHD(g, nt, body, roof, oy = 0, k = seedOf(body)) {
    const dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.3), gl = winC(nt), ol = mix(body, '#000000', 0.55);
    const poly = (pts, col, stroke) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], oy + p[1]) : g.moveTo(p[0], oy + p[1])); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = .5; g.lineJoin = 'round'; g.stroke(); } };
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, oy + y, w, h); };
    // cabin: straight raked screens, flat roof
    poly([[10.5, 14], [14.6, 1], [16, .3], [37.5, .3], [39.2, 1], [45.6, 14]], roof, mix(roof, '#000000', 0.45));
    poly([[13.2, 13.5], [16, 2.8], [25.2, 2.8], [25.2, 13.5]], gl); poly([[27.2, 2.8], [38.3, 2.8], [43.6, 13.5], [27.2, 13.5]], gl);
    g.globalAlpha = .45; poly([[17.5, 2.8], [19.5, 2.8], [16.2, 13.5], [14.6, 13.5]], '#ffffff'); poly([[29, 2.8], [30.6, 2.8], [28.6, 9], [27.2, 9]], '#ffffff'); g.globalAlpha = 1;
    if (k % 3 !== 1) animal(g, 15, oy + 3, k + 3, 1);
    animal(g, 29, oy + 3, k, 1); R(40, 9.5, .8, 4, SIL); R(38.8, 9.5, 2, .8, SIL);
    // body: one smooth shell, bonnet a little lower than the boot line, belt highlight, sill, door seams
    const shell = () => { g.beginPath(); g.moveTo(0, oy + 18); g.quadraticCurveTo(.2, oy + 13.4, 3.5, oy + 13.4); g.lineTo(45, oy + 13.4); g.lineTo(46.5, oy + 12.2); g.lineTo(50.5, oy + 12.6); g.quadraticCurveTo(54, oy + 13.2, 54, oy + 17.5);
      g.lineTo(54, oy + 23); g.quadraticCurveTo(54, oy + 25, 52, oy + 25); g.lineTo(2, oy + 25); g.quadraticCurveTo(0, oy + 25, 0, oy + 23); g.closePath(); };
    shell(); g.fillStyle = body; g.fill(); g.save(); shell(); g.clip();
    R(0, 13.4, 54, 1.1, hi); R(0, 19.5, 54, 4, mix(body, '#000000', 0.1)); R(0, 23.5, 54, 1.5, dk);
    R(25.9, 14.5, .5, 9, ln); R(11.9, 14.5, .5, 6, ln); R(44, 14.5, .5, 5, ln); R(18.5, 16.6, 3.2, .9, SIL); R(31.5, 16.6, 3.2, .9, SIL);
    R(51.6, 15.6, 2.4, 3.4, nt ? '#fff6c8' : '#f6f6f0'); R(52.6, 15.6, 1.4, 2, nt ? '#ffffff' : '#fff2b8'); R(0, 15.6, 2, 3.4, nt ? '#ff5a48' : '#d8352a');
    R(49, 21.4, 5, 1.8, CHROME); R(0, 21.4, 4, 1.8, CHROME);
    for (const wx of [10.5, 43.5]) { g.fillStyle = mix(body, '#000000', 0.6); g.beginPath(); g.arc(wx, oy + 23.6, 5.9, 0, 7); g.fill(); }
    g.restore(); shell(); g.strokeStyle = ol; g.lineWidth = .5; g.stroke();
    poly([[43.2, 11], [46, 11], [46, 12.8], [43.6, 12.8]], roof, mix(roof, '#000000', 0.45));   // mirror
    for (const wx of [10.5, 43.5]) { const C = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(wx, oy + 23.5, r, 0, 7); g.fill(); };
      C(4.5, '#1c1c22'); C(2.7, '#8a8f9a'); C(1.9, '#c4c8d0'); C(.7, '#f0f0f4'); g.fillStyle = '#8a8f9a'; for (let a = 0; a < 5; a++) { g.save(); g.translate(wx, oy + 23.5); g.rotate(a * 1.2566); g.fillRect(-.25, -1.9, .5, 1.3); g.restore(); } }
  }
  // every city's vehicles get the same treatment — shape drawings with straight outlines (units stay dots, g is scaled 4×)
  const HDK = (g) => { const K = {
    R(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); },
    path(pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); },
    poly(pts, col, stroke) { K.path(pts); if (col) { g.fillStyle = col; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = .5; g.lineJoin = 'round'; g.stroke(); } },
    rr(x, y, w, h, r, col, stroke) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = .5; g.stroke(); } },
    win(x, y, w, h, gl, nt) { K.R(x, y, w, h, gl); if (!nt && !MV.glass) { g.globalAlpha = .5; K.poly([[x + .4, y], [x + 1.9, y], [x + .4, y + 3.2]], '#ffffff'); g.globalAlpha = 1; } },
    wh(cx, cy, r, body, low = 1.5) { g.fillStyle = mix(body, '#000000', 0.6); g.beginPath(); g.arc(cx, cy, r + 1.4, Math.PI, 0); g.lineTo(cx + r + 1.4, cy + low); g.lineTo(cx - r - 1.4, cy + low); g.closePath(); g.fill();
      const C = (q, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fill(); }; C(r, '#1c1c22'); C(r * .6, '#8a8f9a'); C(r * .42, '#c4c8d0'); C(r * .16, '#f0f0f4');
      g.fillStyle = '#8a8f9a'; for (let a = 0; a < 5; a++) { g.save(); g.translate(cx, cy); g.rotate(a * 1.2566); g.fillRect(-.25, -r * .42, .5, r * .28); g.restore(); } },
    lamps(w, y, nt, h = 3.4) { K.R(w - 2.2, y, 2.2, h, nt ? '#fff6c8' : '#f6f6f0'); K.R(w - 1.2, y, 1.2, h * .6, nt ? '#ffffff' : '#fff2b8'); K.R(0, y, 1.8, h, nt ? '#ff5a48' : '#d8352a'); } }; return K; };
  const OL = (c) => mix(c, '#000000', 0.55);
  // the rider's body belongs to the vehicle drawing (seated, hands on the bar); the street only adds the cat's head.
  // Long sleeves, trousers, gloves and shoes, so no fur shows and any cat's head fits.
  const PANTS = ['#3a3f52', '#5a4a3a', '#2f4a5a', '#4a4a55', '#6a5a7a'], GLOVE = '#26262e';
  // rider bodies in the cats' own hand — tapered limbs, a pear-shaped body, one thin even outline (LW), folds and seams
  const LW = .24, EDGE = (c) => { const h = hex(c); return h[0] + h[1] + h[2] < 210 ? '#0b0a10' : mix(c, '#2a1a14', 0.55); };
  const tap = (g, x0, y0, r0, x1, y1, r1) => { const a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0) || 1, b = Math.acos(Math.max(-1, Math.min(1, (r0 - r1) / d)));
    g.beginPath(); g.arc(x0, y0, r0, a + b, a - b + Math.PI * 2); g.arc(x1, y1, r1, a - b, a + b); g.closePath(); g.fill(); };
  const tube = (g, pts, col, edge) => { for (const e of edge === false ? [0] : [LW, 0]) { g.fillStyle = e ? EDGE(col) : col; for (let i = 1; i < pts.length; i++) tap(g, pts[i - 1][0], pts[i - 1][1], pts[i - 1][2] + e, pts[i][0], pts[i][1], pts[i][2] + e); } };
  const crease = (g, col, x0, y0, cx, cy, x1, y1, w = .2) => { g.strokeStyle = EDGE(col); g.globalAlpha = .6; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); g.globalAlpha = 1; };
  const limb = (g, pts, w, col) => tube(g, pts.map((q, i) => [q[0], q[1], w * (i === 0 ? .58 : i === pts.length - 1 ? .43 : .5)]), col);
  // seated body, seen from the side and facing right; (x, y1) = middle of the seat line, y0 = shoulder line. st: 0 jacket, 1 hoodie, 2 tee
  const torso = (g, x, y0, y1, lean, col, st = 0, kw = 1) => { const h = y1 - y0, E = EDGE(col), lt = mix(col, '#ffffff', 0.22), dk = mix(col, '#000000', 0.2); g.save(); g.translate(x, y1); g.rotate(lean); g.scale(kw, 1); g.lineJoin = 'round';
    const P = () => { g.beginPath(); g.moveTo(-.9, -h - .3); g.quadraticCurveTo(-2.7, -h + .5, -2.9, -h * .56); g.quadraticCurveTo(-3.7, -h * .2, -3.1, .5); g.quadraticCurveTo(-.4, 1.5, 2.7, .5); g.quadraticCurveTo(3.4, -h * .3, 2.5, -h * .62); g.quadraticCurveTo(2.5, -h + .3, 1.3, -h - .3); g.closePath(); };
    if (st === 1) { g.beginPath(); g.ellipse(-2.1, -h + 1, 1.5, 1.05, .7, 0, 7); g.fillStyle = dk; g.fill(); g.strokeStyle = E; g.lineWidth = LW; g.stroke(); }
    P(); g.fillStyle = col; g.fill(); g.save(); P(); g.clip();
    g.fillStyle = dk; g.beginPath(); g.moveTo(-4, .1 - h * .5); g.quadraticCurveTo(-2.1, -h * .15, -1.6, 2); g.lineTo(-5, 2); g.closePath(); g.fill();
    g.fillStyle = lt; g.beginPath(); g.ellipse(1.1, -h * .72, .75, h * .16, .1, 0, 7); g.fill();
    if (st !== 2) { g.fillStyle = dk; g.fillRect(-4, -.35, 8, 2.2); g.strokeStyle = E; g.lineWidth = .16; g.beginPath(); g.moveTo(-4, -.4); g.quadraticCurveTo(0, .35, 4, -.4); g.stroke(); }
    if (st === 0) { g.strokeStyle = '#e8e8ee'; g.lineWidth = .22; g.beginPath(); g.moveTo(1.9, -h); g.quadraticCurveTo(2.3, -h * .5, 2.1, .4); g.stroke(); }
    if (st === 2) { g.fillStyle = lt; g.fillRect(-4, -h * .52, 8, .85); }
    g.restore(); crease(g, col, -2.3, -1.3, -1.3, -.9, -.6, -1.4); crease(g, col, 1.2, -1.5, 1.9, -1.1, 2.6, -1.6);
    P(); g.strokeStyle = E; g.lineWidth = LW; g.stroke(); g.restore(); };
  const shoe = (g, x, y, col = '#d8d4ca') => { const E = EDGE(col), P = () => { g.beginPath(); g.moveTo(x + .3, y - .3); g.lineTo(x + 2.1, y - .3); g.quadraticCurveTo(x + 2.5, y + .5, x + 3.6, y + .6); g.quadraticCurveTo(x + 4.4, y + .9, x + 4.2, y + 1.7); g.lineTo(x, y + 1.7); g.quadraticCurveTo(x - .2, y + .6, x + .3, y - .3); g.closePath(); };
    g.lineJoin = 'round'; P(); g.fillStyle = col; g.fill(); g.save(); P(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y + 1.15, 6, .7); g.restore(); P(); g.strokeStyle = E; g.lineWidth = LW; g.stroke(); crease(g, col, x + 1.9, y + .4, x + 2.3, y + .1, x + 2.6, y + .1, .18); };
  // a paw closed on something: round, two toe lines
  const paw = (g, x, y, r, col) => { const E = EDGE(col); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = E; g.lineWidth = LW; g.stroke(); g.lineWidth = .16; g.lineCap = 'round'; for (const d of [-.3, .3]) { g.beginPath(); g.moveTo(x + r * .35, y + d * r * 1.3); g.lineTo(x + r * .85, y + d * r * 1.3); g.stroke(); } };
  const tailOf = (g, x, y, col, k = 1) => { const E = EDGE(col), T = () => { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 3 * k, y + .6, x - 5.2 * k, y - .6, x - 4.6 * k, y - 4.4); }; g.lineCap = 'round'; T(); g.strokeStyle = E; g.lineWidth = 1.25 + LW * 2; g.stroke(); T(); g.strokeStyle = col; g.lineWidth = 1.25; g.stroke(); };
  // sleeve from shoulder over elbow to wrist; its top melts into the body (no outline round the shoulder). st 2: short sleeve, fur below the elbow
  const sleeve = (g, S, El, Wr, col, st, fur) => { const pts = [[...S, .98], [...El, .86], [...Wr, .74]]; g.fillStyle = 'rgba(0,0,0,0)';
    const sk = st === 2 ? fur : col; g.save(); g.beginPath(); g.rect(-20, -20, 90, 90); g.arc(S[0], S[1], 1.25, 0, 7, true); g.clip('evenodd'); tube(g, pts, sk); g.restore(); tube(g, pts, sk, false);
    if (st === 2) { const q = .62, M = [S[0] + (El[0] - S[0]) * q, S[1] + (El[1] - S[1]) * q]; g.save(); g.beginPath(); g.rect(-20, -20, 90, 90); g.arc(S[0], S[1], 1.25, 0, 7, true); g.clip('evenodd'); tube(g, [[...S, 1.04], [...M, 1.08]], col); g.restore(); tube(g, [[...S, 1.04], [...M, 1.08]], col, false); }
    else { crease(g, col, El[0] - .5, El[1] - .7, El[0] - .1, El[1] - .2, El[0] + .1, El[1] - .8); const cx = Wr[0] - (Wr[0] - El[0]) * .12, cy = Wr[1] - (Wr[1] - El[1]) * .12, a = Math.atan2(Wr[1] - El[1], Wr[0] - El[0]) + Math.PI / 2; crease(g, col, cx - Math.cos(a) * .66, cy - Math.sin(a) * .66, cx + .2, cy, cx + Math.cos(a) * .66, cy + Math.sin(a) * .66, .22); } };
  // trousers' hips on the seat (x = middle, y = seat line): legs grow out of them, the shirt hangs loose over the top
  const hips = (g, x, y, col) => { const P = () => { g.beginPath(); g.moveTo(x - 2.1, y - 2); g.quadraticCurveTo(x - 3, y - .4, x - 2.3, y + .7); g.quadraticCurveTo(x - .2, y + 1.3, x + 2, y + .8); g.quadraticCurveTo(x + 2.7, y - .6, x + 2, y - 2); g.closePath(); }; P(); g.fillStyle = col; g.fill(); g.strokeStyle = EDGE(col); g.lineWidth = LW; g.stroke(); };
  const FUR0 = [{ f: '#e8a85a', p: '#e8a85a', t: '#e8a85a' }, { f: '#8a8f9a', p: '#f4efe6', t: '#8a8f9a' }];
  const dot = (g, x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); };
  const busHD = (g, nt, body, stripe, W, win) => { const K = HDK(g), dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.25), gl = MV.glass ? GLASS : (nt ? '#ffe08a' : (win || '#9fc8e8')), fr = mix(body, '#000000', 0.45), k0 = seedOf(body);
    K.rr(11, 0, 20, 2, .8, '#8a8f9a');
    K.rr(0, .8, W, 38.4, 2.6, body); g.save(); K.rr(0, .8, W, 38.4, 2.6); g.clip();
    K.R(0, .8, W, 1, mix(body, '#ffffff', 0.25)); K.R(0, 22, W, 6, stripe); K.R(0, 28, W, .6, ln); K.R(0, 37.6, W, 1.6, dk);
    for (let q = 4, i = 0; q + 12 <= W - 31; q += 14, i++) { K.rr(q - 1, 4, 14, 15, 1.2, fr); K.win(q, 5, 12, 13, gl, nt); if ((k0 + i) % 4 !== 3) animal(g, q + 1 + (i % 2), 6, k0 + i * 5, 2); }
    K.rr(W - 28, 4, 14, 30, 1, fr); K.win(W - 27, 5, 5.6, 19, gl, nt); K.win(W - 20.6, 5, 5.6, 19, gl, nt); K.R(W - 27, 25, 5.6, 8, mix(body, '#000000', 0.08)); K.R(W - 20.6, 25, 5.6, 8, mix(body, '#000000', 0.08)); K.R(W - 21.2, 14, .5, 4, CHROME);
    K.rr(W - 13, 4, 12.4, 18, 1.4, fr); K.win(W - 12, 5, 10.6, 16, gl, nt); animal(g, W - 12, 8, k0 + 9, 3); K.R(W - 3, 15, .8, 5, SIL);
    K.rr(W - 13.4, 1.4, 12.6, 2.8, .6, SIL); K.R(W - 12.4, 2, 10.6, 1.3, nt ? '#ffb030' : '#f0c060');
    K.R(34, 29, .5, 8, ln); K.R(48, 29, .5, 8, ln); K.rr(2, 31, 6, 3, .6, fr); for (let j = 0; j < 3; j++) K.R(2.6, 31.6 + j, 4.8, .3, dk);
    K.R(0, 34, 2.4, 2.6, CHROME); K.R(W - 2.4, 34, 2.4, 2.6, CHROME); K.lamps(W, 29, nt, 4);
    g.restore(); K.rr(0, .8, W, 38.4, 2.6, null, OL(body)); K.R(W - .9, 8, .9, 6, SIL);
    K.wh(16.5, 37.5, 4.5, body, 1.6); K.wh(W - 37.5, 37.5, 4.5, body, 1.6); };
  const deckerHD = (g, nt, body) => { const K = HDK(g), W = 100, dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.22), gl = MV.glass ? GLASS : nt ? '#ffe08a' : '#a9cde6', fr = '#2a2a33', k0 = seedOf(body);
    K.rr(0, .4, W, 49.6, 3, body); g.save(); K.rr(0, .4, W, 49.6, 3); g.clip();
    K.R(0, .4, W, 1.2, hi); K.R(0, 46, W, 4, '#2a2a30'); K.R(0, 46, W, .6, '#3a3a42');
    K.rr(14, 5, W - 30, 13, 1.2, fr); K.R(15, 6, W - 32, 11, gl);
    for (let q = 15, i = 0; q + 10 < W - 17; q += 12, i++) { K.R(q + 11, 6, .8, 11, fr); if ((k0 + i) % 3 !== 2) animal(g, q + 1, 7, k0 + i * 7, 1); }
    K.rr(14, 27, W - 46, 12, 1.2, fr); K.R(15, 28, W - 48, 10, gl);
    for (let q = 15, i = 0; q + 10 < W - 33; q += 12, i++) { K.R(q + 11, 28, .8, 10, fr); if ((k0 + i) % 4 !== 1) animal(g, q + 1, 28, k0 + i * 5 + 3, 0); }
    K.R(0, 19, W, .7, hi); K.rr(24, 20.6, 40, 4.4, .6, '#f2ead6'); K.R(26, 22, 18, .9, '#3a3a48'); K.R(46, 21.8, 8, 1.8, '#d0281e');
    K.poly([[2.4, 40], [3, 40], [11.4, 6], [10.8, 6]], fr); K.poly([[3, 40], [7, 40], [15, 6], [11.4, 6]], gl);
    K.rr(W - 15, 5, 14.4, 13, 1.4, fr); K.win(W - 14, 6, 12.6, 11, gl, nt);
    K.rr(W - 15, 21, 14.4, 5, .8, fr); K.R(W - 14, 22, 12.4, 3, nt ? '#ffb030' : '#f0b020'); K.R(W - 12, 23, 3, 1, '#2a2a33'); K.R(W - 7, 23, 4, 1, '#2a2a33');
    K.rr(W - 15, 27, 14.4, 15, 1.4, fr); K.win(W - 14, 28, 12.6, 13, gl, nt); animal(g, W - 13, 30, k0 + 11, 3); K.R(W - 4, 37, .8, 4, fr);
    K.rr(W - 31, 27, 15, 19, 1, fr); K.win(W - 30, 28, 6.2, 17, gl, nt); K.win(W - 23.2, 28, 6.2, 17, gl, nt);
    K.rr(40, 39, 14, 7, .8, fr); K.R(41, 40, 5.6, 6, gl); K.R(47.2, 40, 5.8, 6, gl);
    K.lamps(W, 40, nt, 4); K.R(0, 5, 1.2, 2.4, nt ? '#ff5a48' : '#d8352a');
    g.restore(); K.rr(0, .4, W, 49.6, 3, null, OL(body)); K.R(W - 1, 30, 1, 6, fr);
    K.wh(17.5, 49.5, 4.5, body, .4); K.wh(W - 21.5, 49.5, 4.5, body, .4); };
  // an upright saloon: London cab / Tokyo taxi (lamp on the roof, three windows, short bonnet)
  const cabHD = (g, nt, body, o) => { const K = HDK(g), dk = mix(body, '#000000', 0.4), hi = mix(body, '#ffffff', 0.28), md = mix(body, '#ffffff', 0.12), gl = winC(nt), W = o.W, by = o.by, h = o.h;
    o.lamp(K);
    K.poly([[o.cx, by + 1], [o.cx + 1.6, 6.4], [o.cx + 4.2, 4], [o.cx + 37.6, 4], [o.cx + 40.2, 6.8], [o.cx + 42.6, by + 1]], body, OL(body)); K.R(o.cx + 4.4, 4.2, 33, .7, hi);
    K.win(o.cx + 2, 8, 12, by - 9, gl, nt); K.win(o.cx + 16, 8, 13, by - 9, gl, nt); K.poly([[o.cx + 31, 8], [o.cx + 38.4, 8], [o.cx + 41, by - 1], [o.cx + 31, by - 1]], gl);
    if (o.pass) animal(g, o.cx + 18, 8, o.k + 2, 0); animal(g, o.cx + 30, 8, o.k, 0);
    const shell = () => { g.beginPath(); g.moveTo(0, by + 3); g.quadraticCurveTo(0, by, 3, by); g.lineTo(W - 7, by); g.lineTo(W - 6.4, by - 2); g.lineTo(W - 2.4, by - 1.6); g.quadraticCurveTo(W, by - 1, W, by + 2.4);
      g.lineTo(W, h - 2); g.quadraticCurveTo(W, h, W - 2, h); g.lineTo(2, h); g.quadraticCurveTo(0, h, 0, h - 2); g.closePath(); };
    shell(); g.fillStyle = body; g.fill(); g.save(); shell(); g.clip();
    K.R(0, by, W, 1, md); K.R(0, h - 1.4, W, 1.4, dk); K.R(o.cx + 15, by + 1, .5, 9.6, dk); K.R(o.cx + 29, by + 1, .5, 9.6, dk); K.R(o.cx + 8.4, by + 3.6, 3, .8, CHROME); K.R(o.cx + 22.4, by + 3.6, 3, .8, CHROME);
    if (o.stripe) K.R(0, by + 5, W, .9, o.stripe);
    if (o.grille) { K.R(W - 2.6, by + 2.4, 2.6, 6, CHROME); for (let j = 0; j < 4; j++) K.R(W - 2.2, by + 3 + j * 1.3, 2.2, .4, '#5a5e68'); K.R(0, h - 3.4, W, .9, CHROME); }
    K.R(W - 4.6, by + .4, 3, 2.8, nt ? '#fff6c8' : '#e8e8ee'); K.R(W - 3.6, by + 1.2, 1, 1, '#ffffff'); K.R(0, by + 2, 1.6, 3.2, nt ? '#ff5a48' : '#d8352a');
    g.restore(); shell(); g.strokeStyle = OL(body === '#16161a' ? '#3a3a44' : body); g.lineWidth = .5; g.stroke();
    K.wh(10.5, h + .5, 4.5, body, 1.2); K.wh(W - 9.5, h + .5, 4.5, body, 1.2); };
  const keiHD = (g, nt, body, roof) => { const K = HDK(g), dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.3), gl = winC(nt), k0 = seedOf(body);
    const shell = () => { g.beginPath(); g.moveTo(1, 5); g.quadraticCurveTo(1.2, .4, 5, .4); g.lineTo(37, .4); g.quadraticCurveTo(40, .6, 41, 4); g.lineTo(43, 15.4); g.lineTo(43, 24); g.quadraticCurveTo(43, 26, 41, 26); g.lineTo(3, 26); g.quadraticCurveTo(1, 26, 1, 24); g.closePath(); };
    shell(); g.fillStyle = body; g.fill(); g.save(); shell(); g.clip();
    K.R(0, 0, 44, 3, roof); K.R(0, .4, 44, .8, mix(roof, '#ffffff', .4));
    K.win(4, 4, 13, 9, gl, nt); K.win(19, 4, 12, 9, gl, nt); K.poly([[33, 4], [39.2, 4], [41, 13], [33, 13]], gl);
    if (k0 % 2) animal(g, 6, 4, k0 + 3, 0); animal(g, 22, 4, k0, 0); K.R(33.4, 9, .8, 3.4, SIL);
    K.R(0, 15.6, 44, .9, hi); K.R(0, 24.6, 44, 1.4, dk); K.R(18, 14, .5, 10.6, dk); K.R(32, 14, .5, 10.6, dk); K.R(11, 18, 3, .8, CHROME); K.R(25, 18, 3, .8, CHROME);
    K.R(40.4, 17, 2.6, 3, nt ? '#fff6c8' : '#f4f4f4'); K.rr(38, 21, 5, 3, .5, '#f2d230'); K.R(39, 22, 3, 1, '#2a6a3a'); K.R(1, 17, 1.4, 4, nt ? '#ff5a48' : '#d8352a');
    g.restore(); shell(); g.strokeStyle = OL(body); g.lineWidth = .5; g.stroke(); K.poly([[40.6, 9], [43, 9], [43, 11], [41, 11]], SIL);
    K.wh(8.5, 26.3, 3.7, body, .2); K.wh(35.5, 26.3, 3.7, body, .2); };
  // scooters carry the new cats too. The rider is only noted (full: the whole cat shows, feet on the footboard at y 24);
  // `two` seats a second cat behind, `box` is a delivery box on the tail.
  const scooterHD = (g, nt, body, seat, box, two, kk, furs) => { const K = HDK(g), dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.35), k0 = kk == null ? seedOf(body) : kk;
    const circ = (x, y, r, col, st) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); if (st) { g.strokeStyle = st; g.lineWidth = .4; g.stroke(); } };
    const whl = (cx, cy) => { circ(cx, cy, 3.6, '#1e1e24'); circ(cx, cy, 1.9, '#8a8a94'); circ(cx, cy, .8, '#dcdce2'); };
    g.lineCap = 'round'; g.strokeStyle = SIL; g.lineWidth = 1; g.beginPath(); g.moveTo(22.6, 12.5); g.lineTo(24.8, 27.2); g.stroke();
    whl(5.6, 27.3); whl(24.8, 27.3);
    g.strokeStyle = body; g.lineWidth = 1.3; g.beginPath(); g.arc(24.8, 27.3, 4.7, Math.PI * 1.08, Math.PI * 1.82); g.stroke();
    if (box) { K.rr(.4, 9.2, 8.2, 7.6, 1, box, OL(box)); K.R(1.2, 10, 6.6, .8, mix(box, '#ffffff', 0.35)); K.R(2.4, 12.2, 4.2, 1.6, '#f4f4f4'); K.R(2.6, 16.8, 4, 1.8, SIL); }
    const cowl = () => { g.beginPath(); g.moveTo(1.2, 23); g.quadraticCurveTo(1.6, 18.6, 6.5, 18.6); g.lineTo(14.6, 18.6); g.lineTo(16, 23.8); g.lineTo(21.2, 23.8); g.lineTo(21.2, 25.6); g.lineTo(11, 25.6); g.quadraticCurveTo(9.6, 26.9, 6, 26.6); g.lineTo(2.4, 26); g.closePath(); };
    cowl(); g.fillStyle = body; g.fill(); g.save(); cowl(); g.clip(); K.R(1, 18.6, 14, .9, hi); K.R(1, 24.8, 21, .9, dk); K.R(6, 21.4, 6, .7, dk); g.restore(); cowl(); g.strokeStyle = OL(body); g.lineWidth = .5; g.lineJoin = 'round'; g.stroke();
    K.R(.9, 21, 1, 1.8, nt ? '#ff5a48' : '#d8352a');
    const wide = two || !box; K.rr(wide ? 3.4 : 8, 16.6, wide ? 12 : 7.6, 2.2, 1, seat, OL(seat));
    K.poly([[20.6, 25.6], [21.4, 12.6], [22.6, 11.8], [23.8, 12.6], [23.4, 25.6]], body, OL(body)); K.R(21.6, 13.2, .7, 11, hi);
    circ(24.2, 14.2, 1.1, nt ? '#fff6c8' : '#f4f4f4', SIL);
    K.R(21.6, 7.6, .6, 3.2, SIL); circ(21.9, 7.2, 1.1, CHROME, SIL); K.R(20, 10.6, 4.2, 1, SIL); K.R(19.4, 10.4, 1.8, 1.4, '#16161a');
    // four riders: alone, with a delivery box, two astride (arms round the driver), two with the passenger side-saddle
    const SH = box ? mix(box, '#000000', 0.1) : SHIRTS[(k0 >> 1) % SHIRTS.length], PN = PANTS[k0 % PANTS.length], SH2 = SHIRTS[(k0 >> 4) % SHIRTS.length], PN2 = PANTS[(k0 >> 2) % PANTS.length];
    const tx = two ? 14.2 : 13.7, px0 = 6.5, SY = 11.3, F = furs || FUR0, D = F[two ? 1 : 0] || FUR0[0], Q = F[0] || FUR0[1], st = box ? 0 : (k0 >> 2) % 3, st2 = (k0 >> 5) % 3, SO = ['#e8e4da', '#c8483a', '#4a6a9a', '#3a3a44'];
    // sits upright, body and limbs in the cats' own proportions (smaller and thinner), arms and legs nearly straight; the bar sweeps back to the paws
    const leg = (hx, hy, kx, ky, ax, ay, col, so) => { shoe(g, ax - .9, ay - .1, so); tube(g, [[hx, hy, 1.18], [kx, ky, 1.04], [ax, ay, .84]], col); crease(g, col, kx - 1, ky - .3, kx - .5, ky + .1, kx - .4, ky + .6); crease(g, col, ax - .78, ay + .05, ax, ay + .4, ax + .78, ay + .05, .2); };
    g.strokeStyle = SIL; g.lineWidth = .8; g.lineCap = 'round'; g.beginPath(); g.moveTo(22, 11.2); g.quadraticCurveTo(20.6, 10.7, 18.9, 12.2); g.stroke();
    if (!box) tailOf(g, (two ? px0 : tx) - 1.8, 16.4, two ? Q.t : D.t, two ? .74 : 1);
    tube(g, [[tx + 1.2, 12.5, .84], [tx + 3.2, 13.1, .76], [19.3, 11.7, .68]], mix(st === 2 ? D.f : SH, '#000000', 0.25)); paw(g, 19.9, 11.4, .8, mix(D.p, '#000000', 0.18));   // far arm
    const dkr = (c) => mix(c, '#000000', 0.2), TY = 15.7;
    if (two) { if (two === 2) leg(px0 + 1.2, 16.6, px0 + 2.7, 18.7, px0 + 2.8, 21.6, dkr(PN2), SO[k0 % 4]); hips(g, px0, 16.6, PN2);
      if (two === 2) leg(px0 - .3, 16.7, px0 + .8, 18.9, px0 + .7, 21.8, PN2, SO[k0 % 4]); else leg(px0 + .7, 16.6, px0 + 3.8, 18.5, px0 + 4.9, 21.8, PN2, SO[k0 % 4]);
      torso(g, px0, SY, TY, .02, SH2, st2, .82); }
    tube(g, [[tx + 1, 16.5, 1.05], [tx + 3.8, 18.2, .95], [18.8, 21.6, .78]], dkr(PN));                 // far leg, just showing in front of the near one
    hips(g, tx, 16.6, PN); leg(tx + .7, 16.6, tx + 3.1, 18.7, 18, 22.2, PN, SO[(k0 >> 3) % 4]);        // from the hips forward and down to the footboard
    torso(g, tx, SY, TY, .05, SH, st, .82);                                                          // the shirt over the hips and the top of the thigh
    if (box) { g.save(); g.translate(tx, TY); g.rotate(.05); K.R(-2.25, -2.5, 4.3, .6, '#f4f4e0'); g.restore(); }   // reflective band on the courier's jacket
    if (two) { sleeve(g, [px0 + .5, 12.8], [px0 + 2.6, 14.5], [tx - .9, 14.6], SH2, st2, Q.f); paw(g, tx - .2, 14.6, .88, Q.p); }      // holding on to the driver
    sleeve(g, [tx + .5, 12.8], [tx + 2.7, 13.9], [18.4, 12.7], SH, st, D.f); paw(g, 19, 12.3, .95, D.p);    // near arm, paw closed on the grip
    if (two) animal(g, px0 - 4.3, 1, k0 + 5, 0, null, { head: 1 });
    animal(g, tx - 4.2, 1, k0, 0, null, { head: 1 }); };
  const tukHD = (g, nt, body, canopy, trim, furs) => { const K = HDK(g), cd = mix(canopy, '#000000', 0.3), dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.3), k0 = seedOf(body);
    // redrawn as a real three-wheeler — rear tub with a passenger bench, the driver on a saddle holding a motorbike bar,
    // one front wheel under a mudguard, a raked windscreen and a roof on posts. Bodies are drawn here; the street adds the heads (cut at the roof).
    const SH = SHIRTS[(k0 >> 1) % SHIRTS.length], SH2 = SHIRTS[(k0 >> 4) % SHIRTS.length], PN = PANTS[k0 % PANTS.length], PN2 = PANTS[(k0 >> 2) % PANTS.length];
    K.R(1, 3, .9, 17, SIL); K.R(19.2, 3, .8, 17, SIL);                                              // roof posts
    g.strokeStyle = SIL; g.lineWidth = .8; g.lineCap = 'round'; g.beginPath(); g.moveTo(34.6, 3.4); g.lineTo(37.6, 17.6); g.stroke();
    g.globalAlpha = .55; K.poly([[33.4, 4], [34.6, 4], [37.4, 17.4], [36, 17.4]], nt ? '#ffe08a' : '#cfeaf8'); g.globalAlpha = 1;   // windscreen
    K.rr(2.2, 13, 2.6, 10, 1, mix(trim, '#000000', 0.2), OL(trim));                                  // bench backrest
    limb(g, [[27.4, 19], [33.4, 18.9]], 1.7, mix(SH, '#000000', 0.3));
    const F = furs || FUR0, Q = F[0] || FUR0[0], D = F[1] || FUR0[1]; torso(g, 10.4, 17, 23, .03, SH2, (k0 >> 5) % 2, .88); torso(g, 25.8, 17, 22.4, .14, SH, (k0 >> 2) % 2, .88);
    K.rr(21.6, 22.6, 8.4, 2, 1, '#3a2a22', '#16161a');                                               // driver's saddle
    limb(g, [[11, 22.6], [16, 23], [16.4, 26.4]], 2.3, PN2); limb(g, [[10.6, 18.6], [13.6, 21.4], [15.6, 22.2]], 1.8, SH2); paw(g, 15.8, 22.2, 1.05, Q.p);   // passenger: knees forward, a paw on the knee
    // front: fork, mudguard, nose with the lamp, bar
    g.strokeStyle = SIL; g.lineWidth = 1.1; g.beginPath(); g.moveTo(33.8, 18.6); g.lineTo(36.6, 28.4); g.stroke();
    K.wh(36.6, 28.4, 3.5, body, -.4);
    g.strokeStyle = body; g.lineWidth = 1.5; g.beginPath(); g.arc(36.6, 28.4, 4.7, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    K.poly([[32.6, 27], [33.2, 20], [35.6, 18.6], [38.6, 19.4], [39.6, 22.6], [37.4, 23.6], [35.6, 27]], body, OL(body)); K.R(33.8, 20.4, .7, 5.6, hi);
    dot(g, 38.6, 21, 1.3, nt ? '#fff6c8' : '#f4f4f4'); g.strokeStyle = SIL; g.lineWidth = .4; g.beginPath(); g.arc(38.6, 21, 1.3, 0, 7); g.stroke();
    K.R(32.4, 18.2, 3.6, .9, SIL);
    // rear tub and the low floor under the driver
    const shell = () => { g.beginPath(); g.moveTo(0, 21); g.quadraticCurveTo(0, 19.4, 1.8, 19.4); g.lineTo(18.4, 19.4); g.quadraticCurveTo(20.4, 19.6, 20.6, 22); g.lineTo(21, 25.6); g.lineTo(33.4, 25.6); g.lineTo(33.4, 27.6); g.lineTo(1.6, 27.6); g.quadraticCurveTo(0, 27.6, 0, 26); g.closePath(); };
    shell(); g.fillStyle = body; g.fill(); g.save(); shell(); g.clip();
    K.R(0, 19.4, 21, .9, hi); K.R(0, 26.6, 34, 1, dk); K.R(2, 22.2, 16, 1, trim); K.R(2, 23.8, 16, .5, mix(trim, '#000000', 0.3)); K.R(0, 21, 1.2, 2.6, nt ? '#ff5a48' : '#d8352a');
    g.restore(); shell(); g.strokeStyle = OL(body); g.lineWidth = .5; g.lineJoin = 'round'; g.stroke();
    K.R(0, 18.4, 20.4, .8, CHROME); K.R(8, 18.4, .6, 1.2, CHROME); K.R(14, 18.4, .6, 1.2, CHROME);   // chrome rail round the tub
    K.wh(8, 28.4, 3.6, body, -.8);
    limb(g, [[26.2, 22.8], [30.4, 23], [30.9, 25.4]], 2.3, PN); shoe(g, 29.8, 25.2);                 // driver's near leg in front of the floor edge
    torso(g, 25.8, 17, 21.9, .14, SH, (k0 >> 2) % 2, .88);                                              // the shirt hangs over the trousers
    limb(g, [[28, 19.2], [30.6, 20.8], [33.2, 18.8]], 1.9, SH); paw(g, 33.3, 18.6, 1.2, D.p);       // near arm, glove on the grip
    // roof: a curved canopy with a fringe
    g.beginPath(); g.moveTo(.2, 3.6); g.quadraticCurveTo(.4, .5, 4, .5); g.lineTo(31, .5); g.quadraticCurveTo(35, .8, 36.4, 3.8); g.lineTo(.2, 3.8); g.closePath(); g.fillStyle = canopy; g.fill(); g.strokeStyle = OL(canopy); g.lineWidth = .5; g.stroke();
    K.R(3, 1, 28, .7, mix(canopy, '#ffffff', 0.35)); K.R(.4, 3.1, 35.6, .7, cd);
    for (let q = 1; q < 35; q += 2.4) { g.beginPath(); g.arc(q + 1.2, 3.8, 1.2, 0, Math.PI); g.fillStyle = (q / 2.4 | 0) % 2 ? trim : canopy; g.fill(); }
    animal(g, 6.3, 7.3, k0 + 4, 0, null, { head: 1, roof: 1 }); animal(g, 22.4, 7.1, k0, 0, null, { head: 1, roof: 1 }); };
  const VEH = {
    car: (body, roof) => ({ w: 54, h: 28, draw(g, nt) { sedan(g, nt, body, roof); }, hd(g, nt) { sedanHD(g, nt, body, roof); } }),
    taxi: (body, roof, sign) => ({ w: 54, h: 31, draw(g, nt) {
      px(g, 20, 1, '#2a1a12', 14, 3); px(g, 21, 0, nt ? '#fff3a0' : sign, 12, 3); px(g, 21, 3, '#2a1a12', 12, 1);
      sedan(g, nt, body, roof, 3);
      for (let q = 3; q < 50; q += 4) px(g, q, 22, (q >> 2) % 2 ? '#2a2a33' : '#f4f4f4', 2, 1);   // chequer band on the doors
      arch(g, 6, 22, body); arch(g, 39, 22, body);
    }, hd(g, nt) {
      g.fillStyle = '#2a1a12'; g.fillRect(20.5, .6, 13, 3); g.fillStyle = nt ? '#fff3a0' : sign; g.fillRect(21.2, 0, 11.6, 2.9);
      sedanHD(g, nt, body, roof, 3);
      for (let q = 13; q < 44; q += 2) { g.fillStyle = (q >> 1) % 2 ? '#2a2a33' : '#f4f4f4'; g.fillRect(q, 3 + 18.2, 2, 1); }
    } }),
    bus: (body, stripe, w = 48, win) => { const W = Math.round(w * 2.25); return { w: W, h: 42, hd(g, nt) { busHD(g, nt, body, stripe, W, win); }, draw(g, nt) {   // w comes in old units (48 → 108)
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
    // London double-decker (modern red bus, 100×54): two decks of windows with animals, the diagonal staircase glazing at the
    // back, a front route blind, two doors below, black skirt.
    decker: (body = '#d0281e') => ({ w: 100, h: 54, hd(g, nt) { deckerHD(g, nt, body); }, draw(g, nt) {
      const W = 100, dk = mix(body, '#000000', 0.3), ln = mix(body, '#000000', 0.2), hi = mix(body, '#ffffff', 0.22), gl = nt ? '#ffe08a' : '#a9cde6', fr = '#2a2a33', k0 = seedOf(body);
      px(g, 5, 0, ln, W - 10, 1); px(g, 2, 1, body, W - 4, 2); px(g, 0, 3, body, W, 44); px(g, 1, 1, hi, W - 6, 1);
      px(g, 0, 46, '#2a2a30', W, 4); px(g, 0, 46, '#3a3a42', W, 1);                                     // skirt
      // upper deck: long glazing band, animals looking out
      px(g, 14, 5, fr, W - 30, 13); px(g, 15, 6, gl, W - 32, 11);
      for (let q = 15, i = 0; q + 10 < W - 17; q += 12, i++) { px(g, q + 11, 6, fr, 1, 11); if ((k0 + i) % 3 !== 2) animal(g, q + 1, 7, k0 + i * 7, 1); shine(g, q + 1, 6, nt); }
      // lower deck windows
      px(g, 14, 27, fr, W - 46, 12); px(g, 15, 28, gl, W - 48, 10);
      for (let q = 15, i = 0; q + 10 < W - 33; q += 12, i++) { px(g, q + 11, 28, fr, 1, 10); if ((k0 + i) % 4 !== 1) animal(g, q + 1, 28, k0 + i * 5 + 3, 0); }
      // between decks: a body band with a thin highlight and a slim cream advert
      px(g, 0, 19, hi, W, 1); px(g, 24, 21, '#f2ead6', 40, 4); px(g, 26, 22, '#3a3a48', 18, 1); px(g, 46, 22, '#d0281e', 8, 2);
      // rear staircase: diagonal glass strip
      for (let j = 0; j < 34; j++) { const x = 3 + Math.round(j * 8 / 34); px(g, x, 39 - j, gl, 4, 1); px(g, x - 1, 39 - j, fr, 1, 1); }
      // front: windscreens on both decks, driver, route blind with a number
      px(g, W - 15, 5, fr, 14, 13); px(g, W - 14, 6, gl, 13, 11); shine(g, W - 13, 6, nt);
      px(g, W - 15, 21, fr, 14, 5); px(g, W - 14, 22, nt ? '#ffb030' : '#f0b020', 12, 3); px(g, W - 12, 23, '#2a2a33', 3, 1); px(g, W - 7, 23, '#2a2a33', 4, 1);
      px(g, W - 15, 27, fr, 14, 15); px(g, W - 14, 28, gl, 13, 13); animal(g, W - 13, 30, k0 + 11, 3); px(g, W - 4, 37, fr, 1, 4);
      // doors: front (right) and middle, glass leaves
      px(g, W - 31, 27, fr, 15, 19); px(g, W - 30, 28, gl, 6, 17); px(g, W - 23, 28, gl, 6, 17);
      px(g, 40, 39, fr, 14, 7); px(g, 41, 40, gl, 5, 6); px(g, 47, 40, gl, 6, 6);
      px(g, W - 1, 30, fr, 1, 6); px(g, W, 31, fr, 1, 1);                                                 // mirror
      arch(g, 13, 45, body); arch(g, W - 26, 45, body); lights(g, W, 40, nt, 4); px(g, 0, 5, nt ? '#ff5a48' : '#d8352a', 1, 2);
    } }),
    // London black cab (54×34): tall upright cabin, amber TAXI roof light, round chrome grille and headlamp.
    cab: (body = '#16161a') => ({ w: 56, h: 34, hd(g, nt) { const k = seedOf(body) + 5; cabHD(g, nt, body, { W: 55, by: 17, h: 29.5, cx: 7, k, pass: k % 2, grille: 1,
      lamp(K) { K.rr(24, 0, 12, 4.2, .8, '#2a1a12'); K.R(25, 1, 10, 2, nt ? '#ffd060' : '#f2b030'); K.R(27, 1.5, 6, .8, '#5a3a12'); } }); }, draw(g, nt) {
      const dk = mix(body, '#000000', 0.4), hi = mix(body, '#ffffff', 0.28), md = mix(body, '#ffffff', 0.12), gl = winC(nt), k0 = seedOf(body) + 5;
      px(g, 24, 0, '#2a1a12', 12, 4); px(g, 25, 1, nt ? '#ffd060' : '#f2b030', 10, 2); px(g, 27, 1, '#5a3a12', 6, 1);   // TAXI light
      px(g, 11, 4, body, 34, 1); px(g, 9, 5, body, 38, 2); px(g, 7, 7, body, 42, 11); px(g, 11, 4, hi, 30, 1);
      px(g, 9, 8, gl, 12, 9); px(g, 23, 8, gl, 13, 9); px(g, 38, 8, gl, 8, 9); px(g, 46, 10, gl, 1, 7); px(g, 47, 12, gl, 1, 5);
      shine(g, 10, 8, nt); shine(g, 24, 8, nt);
      if (k0 % 2) animal(g, 25, 8, k0 + 2, 0); animal(g, 37, 8, k0, 0);
      px(g, 0, 17, body, 54, 1); px(g, 0, 18, body, 55, 11); px(g, 48, 15, body, 6, 3); px(g, 1, 18, md, 52, 1); px(g, 1, 29, dk, 52, 1);
      px(g, 22, 18, dk, 1, 10); px(g, 36, 18, dk, 1, 10); px(g, 29, 21, CHROME, 3, 1); px(g, 15, 21, CHROME, 3, 1);
      px(g, 52, 19, CHROME, 3, 6); px(g, 53, 20, '#5a5e68', 1, 4);                                              // grille
      px(g, 50, 17, nt ? '#fff6c8' : '#e8e8ee', 3, 3); px(g, 51, 18, '#ffffff', 1, 1);                         // round lamp
      px(g, 0, 27, CHROME, 55, 1); px(g, 0, 19, nt ? '#ff5a48' : '#d8352a', 1, 3);
      arch(g, 6, 25, body); arch(g, 41, 25, body);
    } }),
    // Tuk-tuk / auto-rickshaw (42×32): canopy, open passenger bench at the back, the driver up front, three wheels
    // (two shown). Bangkok: bright bodies under a coloured canopy; Mumbai: black below, yellow canopy.
    tuk: (body, canopy, trim = '#e8e8ec') => ({ w: 42, h: 32, res: 10, seats: 2, hd(g, nt) { tukHD(g, nt, body, canopy, trim, this.furs); }, draw(g, nt) {
      const cd = mix(canopy, '#000000', 0.3), dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.3), k0 = seedOf(body);
      px(g, 2, 1, canopy, 32, 4); px(g, 1, 2, canopy, 1, 3); px(g, 4, 0, mix(canopy, '#ffffff', 0.3), 28, 1); px(g, 1, 5, cd, 34, 1);
      for (let q = 2; q < 34; q += 3) px(g, q, 6, trim, 1, 1);                                                // fringe
      px(g, 34, 2, canopy, 2, 4); px(g, 36, 4, canopy, 2, 4); px(g, 36, 8, nt ? '#ffe08a' : '#bfe3f7', 2, 7);    // canopy nose, windscreen
      px(g, 3, 6, SIL, 1, 12); px(g, 33, 6, SIL, 1, 10);
      animal(g, 7, 6, k0 + 4, 3); animal(g, 25, 6, k0, 2); px(g, 34, 14, SIL, 3, 1); px(g, 36, 12, SIL, 1, 2);   // passenger, driver, handlebar
      px(g, 0, 17, body, 26, 9); px(g, 1, 16, body, 22, 1); px(g, 0, 17, hi, 26, 1); px(g, 0, 25, dk, 26, 1); px(g, 4, 19, trim, 16, 1);
      px(g, 24, 19, body, 12, 6); px(g, 35, 15, body, 4, 9); px(g, 38, 16, body, 3, 6); px(g, 26, 24, dk, 12, 1); px(g, 35, 15, hi, 4, 1);
      px(g, 39, 17, nt ? '#fff6c8' : '#f4f4f4', 2, 3); px(g, 0, 18, nt ? '#ff5a48' : '#d8352a', 1, 2);
      wheel(g, 4, 25); wheel(g, 32, 25); px(g, 3, 24, dk, 9, 1);
    } }),
    // Japanese kei car (44×30): a tall little box on small wheels, flat nose, two-tone roof, pastel paint, yellow plate.
    kei: (body, roof = '#f4f4f0') => ({ w: 44, h: 30, hd(g, nt) { keiHD(g, nt, body, roof); }, draw(g, nt) {
      const dk = mix(body, '#000000', 0.3), hi = mix(body, '#ffffff', 0.3), gl = winC(nt), k0 = seedOf(body);
      px(g, 4, 0, roof, 34, 1); px(g, 3, 1, roof, 36, 2); px(g, 2, 3, body, 38, 13); px(g, 39, 4, body, 2, 12); px(g, 3, 1, mix(roof, '#ffffff', .4), 30, 1);
      px(g, 4, 4, gl, 13, 9); px(g, 19, 4, gl, 12, 9); px(g, 33, 4, gl, 6, 9); px(g, 39, 6, gl, 1, 7); shine(g, 5, 4, nt); shine(g, 20, 4, nt);
      if (k0 % 2) animal(g, 6, 4, k0 + 3, 0); animal(g, 22, 4, k0, 0); px(g, 33, 9, SIL, 1, 3);
      px(g, 1, 16, body, 42, 9); px(g, 1, 16, hi, 40, 1); px(g, 1, 24, dk, 42, 1); px(g, 18, 16, dk, 1, 8); px(g, 32, 16, dk, 1, 8);
      px(g, 11, 18, CHROME, 3, 1); px(g, 25, 18, CHROME, 3, 1);
      px(g, 40, 17, nt ? '#fff6c8' : '#f4f4f4', 3, 3); px(g, 38, 21, '#f2d230', 5, 3); px(g, 39, 22, '#2a6a3a', 3, 1);   // lamp, yellow kei plate
      px(g, 0, 17, nt ? '#ff5a48' : '#d8352a', 1, 4); px(g, 40, 3, body, 1, 2); px(g, 40, 9, SIL, 2, 2);
      arch(g, 5, 21, body, 7); arch(g, 32, 21, body, 7);
    } }),
    // Tokyo taxi (54×33): tall rounded hatch in deep indigo with a little roof lamp (andon) and a gold pinstripe.
    jtaxi: (body = '#1f2a4f') => ({ w: 54, h: 33, hd(g, nt) { const k = seedOf(body) + 1; cabHD(g, nt, body, { W: 53, by: 16, h: 28.5, cx: 6, k, pass: k % 3, stripe: '#c8a24a',
      lamp(K) { K.rr(23, 0, 9, 4.2, .8, '#2a1a12'); K.R(24, 1, 7, 2, nt ? '#ffe9a0' : '#f4f0e0'); K.R(25, 2, 5, .8, '#d0402a'); } }); }, draw(g, nt) {
      const dk = mix(body, '#000000', 0.4), hi = mix(body, '#ffffff', 0.25), gl = winC(nt), k0 = seedOf(body) + 1;
      px(g, 23, 0, '#2a1a12', 9, 4); px(g, 24, 1, nt ? '#ffe9a0' : '#f4f0e0', 7, 2); px(g, 25, 2, '#d0402a', 5, 1);
      px(g, 10, 4, body, 34, 1); px(g, 8, 5, body, 38, 2); px(g, 6, 7, body, 42, 10); px(g, 10, 4, hi, 30, 1);
      px(g, 8, 8, gl, 12, 8); px(g, 22, 8, gl, 13, 8); px(g, 37, 8, gl, 8, 8); px(g, 45, 10, gl, 2, 6); shine(g, 9, 8, nt);
      if (k0 % 3) animal(g, 24, 8, k0 + 2, 0); animal(g, 36, 8, k0, 0);
      px(g, 0, 16, body, 53, 11); px(g, 47, 14, body, 5, 2); px(g, 1, 16, hi, 50, 1); px(g, 1, 27, dk, 51, 1); px(g, 0, 21, '#c8a24a', 53, 1);
      px(g, 21, 17, dk, 1, 9); px(g, 35, 17, dk, 1, 9); px(g, 50, 17, nt ? '#fff6c8' : '#e8e8ee', 3, 3); px(g, 0, 18, nt ? '#ff5a48' : '#d8352a', 1, 3);
      arch(g, 6, 24, body); arch(g, 40, 24, body);
    } }),
    scooter: (body, seat = '#5a3a28', box, two, kk) => ({ w: 30, h: 31, res: 10, seats: two ? 2 : 1, hd(g, nt) { scooterHD(g, nt, body, seat, box, two, kk, this.furs); }, draw(g, nt) {   // Vespa-like scooter with a helmeted rider, optional delivery box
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
  };
  const MV = window.MeoVeh = { VEH, animal, rec: null };
})();
