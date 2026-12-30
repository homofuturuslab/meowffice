// Meoworld cat icon.
// Head shape and expressions follow the front view of the confirmed 3D cat head ("head 0.5"
// recordings/cat-body-trial/r4c): egg-round head, ears on the outer corners, dot eyes, w mouth, blush, whiskers.
// The coat is the Meowffice one: Sprites.look() furKey (cheese, mackerel, calico, tuxedo, black, white) and its colours.
// Everything is drawn with canvas paths: no image files.
(function () {
  'use strict';
    const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const lum = h => { const c = rgb(h); return (c[0] * 3 + c[1] * 6 + c[2]) / 10; };
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return 'rgb(' + [0, 1, 2].map(i => Math.round(x[i] + (y[i] - x[i]) * k)).join(',') + ')'; };

  // front outline of the confirmed head: HeadMix 0.5 ("Mid": 0.4 soft box + 0.6 sculpted head with cheek puffs), computed
  // from the numbers of that shape and scaled so the half-width is 1 (y down). 72 points, every 5 degrees.
  const OUT = [[0.987,-0.0],[0.987,-0.086],[0.982,-0.173],[0.969,-0.26],[0.947,-0.345],[0.914,-0.426],[0.872,-0.503],[0.821,-0.575],[0.762,-0.639],[0.696,-0.696],[0.625,-0.745],[0.549,-0.785],[0.471,-0.815],[0.39,-0.837],[0.31,-0.852],[0.231,-0.863],[0.153,-0.871],[0.077,-0.875],[0.0,-0.877],[-0.077,-0.875],[-0.153,-0.871],[-0.231,-0.863],[-0.31,-0.852],[-0.39,-0.837],[-0.471,-0.815],[-0.549,-0.785],[-0.625,-0.745],[-0.696,-0.696],[-0.762,-0.639],[-0.821,-0.575],[-0.872,-0.503],[-0.914,-0.426],[-0.947,-0.345],[-0.969,-0.26],[-0.982,-0.173],[-0.987,-0.086],[-0.987,-0.0],[-0.986,0.086],[-0.991,0.175],[-1.0,0.268],[-0.998,0.363],[-0.979,0.456],[-0.94,0.543],[-0.884,0.619],[-0.814,0.683],[-0.735,0.735],[-0.65,0.774],[-0.561,0.801],[-0.472,0.818],[-0.385,0.826],[-0.302,0.83],[-0.223,0.833],[-0.147,0.836],[-0.073,0.838],[-0.0,0.839],[0.073,0.838],[0.147,0.836],[0.223,0.833],[0.302,0.83],[0.385,0.826],[0.472,0.818],[0.561,0.801],[0.65,0.774],[0.735,0.735],[0.814,0.683],[0.884,0.619],[0.94,0.543],[0.979,0.456],[0.998,0.363],[1.0,0.268],[0.991,0.175],[0.986,0.086]];
  function head(g) { g.beginPath(); OUT.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
  function ear(g, sx, k) {                        // sx -1 left, 1 right; k < 1 shrinks toward the middle (inner ear)
    const P = [[-0.96, -0.3], [-0.86, -1.24], [-0.3, -0.78]], m = [-0.72, -0.76];
    const q = P.map(p => [-sx * (m[0] + (p[0] - m[0]) * k), m[1] + (p[1] - m[1]) * k + (k < 1 ? 0.03 : 0)]);
    g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.arcTo(q[1][0], q[1][1], q[2][0], q[2][1], 0.07 * k); g.lineTo(q[2][0], q[2][1]); g.closePath();
  }
  const line = (g, a, b, c, d, w, col) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.stroke(); };

  // coat markings inside the head clip; returns what the features need to know
  function coat(g, key, F) {
    const tabby = n => {
      for (const [x, y] of [[-0.15, -0.5], [0, -0.4], [0.15, -0.5]]) line(g, x, -0.9, x, y, 0.075, F.q);
      for (const s of [-1, 1]) for (const y of (n > 2 ? [-0.12, 0.05, 0.22] : [0.02, 0.22])) line(g, s * 1.1, y, s * 0.74, y + 0.01, 0.07, F.q);
    };
    const muzzle = c => { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0.5, 0.34, 0.2, 0, 0, 7); g.fill(); };
    if (key === 'calico') {
      const top = () => { g.lineTo(-0.02, -1.1); g.quadraticCurveTo(0.14, -0.62, -0.06, -0.42); g.lineTo(-0.03, -0.14); };
      g.fillStyle = F.q; g.beginPath(); g.moveTo(-1.3, -1.1); top(); g.quadraticCurveTo(-0.2, 0.36, -0.5, 0.46); g.quadraticCurveTo(-0.85, 0.52, -1.3, 0.62); g.fill();
      g.fillStyle = F.p; g.beginPath(); g.moveTo(1.3, -1.1); top(); g.quadraticCurveTo(0.14, 0.3, 0.5, 0.42); g.quadraticCurveTo(0.85, 0.5, 1.3, 0.56); g.fill();
      return { earL: F.q, earR: F.p };
    }
    if (key === 'tuxedo') {
      g.fillStyle = F.w; g.beginPath(); g.moveTo(0, -0.18); g.quadraticCurveTo(-0.08, 0.16, -0.27, 0.37); g.quadraticCurveTo(-0.64, 0.5, -0.68, 1);
      g.lineTo(0.68, 1); g.quadraticCurveTo(0.64, 0.5, 0.27, 0.37); g.quadraticCurveTo(0.08, 0.16, 0, -0.18); g.fill();
      return {};
    }
    if (key === 'black') { muzzle(F.w); return {}; }
    if (key === 'white') { muzzle(F.w); return {}; }
    if (F.q !== F.f) tabby(key === 'mackerel' ? 3 : 2);
    muzzle(F.w);
    return { tip: F.q };
  }

  // expressions are one ink colour (as on the 3D cat): dot eyes, arcs, the w mouth
  function eye(g, x, ink, face) {
    const y = 0.28;
    if (face === 'happy' || face === 'sleep') {
      g.beginPath(); face === 'happy' ? g.arc(x, y + 0.05, 0.1, Math.PI * 1.08, Math.PI * 1.92) : g.arc(x, y - 0.04, 0.1, Math.PI * 0.08, Math.PI * 0.92);
      g.lineWidth = 0.055; g.lineCap = 'round'; g.strokeStyle = ink; g.stroke(); return;
    }
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, 0.085, 0.115, 0, 0, 7); g.fill();
  }

  const cache = new Map();
  // lk: Sprites.look() result (furKey + fur colours). face: 'neutral' | 'happy' | 'sleep'. px: canvas size (square).
  function icon(lk, face, px) {
    face = face || 'neutral'; px = px || 128;
    const F = lk.fur, key = lk.furKey, id = [key, F.f, F.p, F.q, F.w, F.e, face, px].join('|');
    if (cache.has(id)) return cache.get(id);
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
    const R = px * 0.42; g.translate(px / 2, px * 0.585); g.scale(R, R); g.lineJoin = 'round';
    const darkCoat = lum(F.f) < 70, edge = darkCoat ? '#0b0a10' : mix(F.o, F.f, 0.25);
    const probe = document.createElement('canvas').getContext('2d'); const M = coat(probe, key, F);   // colours only
    if (darkCoat || M.earL) { g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.11;             // light rim so dark fur reads on dark pages
      for (const s of [-1, 1]) { ear(g, s, 1); g.stroke(); } head(g); g.stroke(); }
    for (const s of [-1, 1]) {
      const col = (s < 0 ? M.earL : M.earR) || F.f;
      ear(g, s, 1); g.fillStyle = col; g.fill();
      if (M.tip) { g.save(); ear(g, s, 1); g.clip(); g.fillStyle = M.tip; g.fillRect(-1.3, -1.4, 2.6, 0.36); g.restore(); }
      ear(g, s, 1); g.lineWidth = 0.045; g.strokeStyle = lum(col) < 70 ? '#0b0a10' : edge; g.stroke();
      ear(g, s, 0.56); g.fillStyle = F.i; g.fill();
    }
    head(g); g.fillStyle = F.f; g.fill();
    g.save(); head(g); g.clip(); coat(g, key, F);
    const sh = g.createRadialGradient(-0.3, -0.5, 0.05, 0, 0, 1.35);
    sh.addColorStop(0, 'rgba(255,255,255,' + (darkCoat ? 0.2 : 0.14) + ')'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = sh; g.fillRect(-1.3, -1.3, 2.6, 2.6); g.restore();
    head(g); g.lineWidth = 0.045; g.strokeStyle = edge; g.stroke();
    // features
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,128,160,.5)'; g.beginPath(); g.ellipse(s * 0.63, 0.46, 0.1, 0.06, 0, 0, 7); g.fill(); }
    const wd = side => (key === 'calico' ? side < 0 : darkCoat) ? 'rgba(255,255,255,.85)' : 'rgba(40,28,30,.8)';
    for (const s of [-1, 1]) [[0.4, 0.33], [0.47, 0.48], [0.54, 0.63]].forEach(([a, b]) => line(g, s * 0.72, a, s * 1.07, b, 0.028, wd(s)));
    const INK = '#1d1518', LIGHT = '#f4f1ea';   // light ink only where the feature sits on dark fur
    eye(g, -0.38, key === 'calico' || darkCoat ? LIGHT : INK, face); eye(g, 0.38, darkCoat ? LIGHT : INK, face);
    const ink = key === 'black' ? LIGHT : INK;
    g.beginPath(); g.arc(-0.078, 0.5, 0.078, 0, Math.PI); g.moveTo(0.156, 0.5); g.arc(0.078, 0.5, 0.078, 0, Math.PI);
    g.lineWidth = 0.04; g.lineCap = 'round'; g.strokeStyle = ink; g.stroke();
    g.fillStyle = '#ff8fa8'; g.beginPath(); g.moveTo(-0.05, 0.41); g.lineTo(0.05, 0.41); g.lineTo(0, 0.47); g.closePath(); g.lineWidth = 0.03; g.strokeStyle = '#ff8fa8'; g.stroke(); g.fill();
    cache.set(id, c); return c;
  }

  // ---- full body, no clothes: front and back, to look at the body and back-of-head markings.
  // Proportions are the confirmed 2-heads body (CatBodyTrial BodySpec.Make(2)) with the base widths: one body type, no
  // male / female variants. Units: head half-width = 1, origin = head centre, y down.
  function capsule(g, x0, y0, r0, x1, y1, r1) { const a = Math.atan2(y1 - y0, x1 - x0), h = Math.PI / 2;
    g.beginPath(); g.arc(x0, y0, r0, a + h, a + 3 * h); g.arc(x1, y1, r1, a - h, a + h); g.closePath(); }
  const P = {
    torso: g => { g.beginPath(); g.moveTo(-0.2, 0.88); g.quadraticCurveTo(-0.52, 0.95, -0.54, 1.14); g.quadraticCurveTo(-0.4, 1.38, -0.49, 1.62);
      g.quadraticCurveTo(-0.5, 1.9, 0, 1.9); g.quadraticCurveTo(0.5, 1.9, 0.49, 1.62); g.quadraticCurveTo(0.4, 1.38, 0.54, 1.14); g.quadraticCurveTo(0.52, 0.95, 0.2, 0.88); g.closePath(); },
    arm: s => g => capsule(g, s * 0.5, 1.107, 0.15, s * 0.619, 1.857, 0.136),
    paw: s => g => { g.beginPath(); g.arc(s * 0.63, 1.9, 0.17, 0, 7); },
    leg: s => g => capsule(g, s * 0.244, 1.72, 0.2, s * 0.244, 2.36, 0.158),
    foot: s => g => { g.beginPath(); g.ellipse(s * 0.26, 2.46, 0.21, 0.11, 0, 0, 7); },
    neck: g => capsule(g, 0, 0.78, 0.18, 0, 0.95, 0.18)
  };
  function backCoat(g, key, F, m) {            // back of the head (m = -1: sides are mirrored against the front)
    if (key === 'calico') {
      g.fillStyle = F.q; g.beginPath(); g.moveTo(-m * 1.3, -1.1); g.lineTo(-m * 0.02, -1.1); g.quadraticCurveTo(m * 0.16, -0.3, -m * 0.1, 0.1); g.quadraticCurveTo(-m * 0.6, 0.42, -m * 1.3, 0.3); g.fill();
      g.fillStyle = F.p; g.beginPath(); g.moveTo(m * 1.3, -1.1); g.lineTo(-m * 0.02, -1.1); g.quadraticCurveTo(m * 0.16, -0.3, m * 0.3, 0.2); g.quadraticCurveTo(m * 0.8, 0.5, m * 1.3, 0.44); g.fill();
      return;
    }
    if ((key === 'cheese' || key === 'mackerel') && F.q !== F.f) {
      for (const [x, y] of [[-0.3, -0.2], [-0.15, 0.05], [0, 0.2], [0.15, 0.05], [0.3, -0.2]]) line(g, x, -0.9, x, y, 0.075, F.q);
      for (const s of [-1, 1]) for (const y of (key === 'mackerel' ? [-0.05, 0.15, 0.35, 0.55] : [0.1, 0.32, 0.54])) line(g, s * 1.1, y, s * 0.6, y + 0.05, 0.07, F.q);
    }
  }
  // lk: Sprites.look() result. view: 'front' | 'back'. px: canvas height (width = 0.62 px).
  function full(lk, view, px) {
    view = view || 'front'; px = px || 256; const back = view === 'back', m = back ? -1 : 1;
    const F = lk.fur, key = lk.furKey, id = ['full', key, F.f, F.p, F.q, F.w, view, px].join('|');
    if (cache.has(id)) return cache.get(id);
    const c = document.createElement('canvas'); c.width = Math.round(px * 0.62); c.height = px; const g = c.getContext('2d');
    const R = px / 4.05, cx = c.width / 2, cy = 1.36 * R; g.translate(cx, cy); g.scale(R, R); g.lineJoin = 'round';
    const darkCoat = lum(F.f) < 70, edge = darkCoat ? '#0b0a10' : mix(F.o, F.f, 0.25);
    const tab = (key === 'cheese' || key === 'mackerel') && F.q !== F.f, cal = key === 'calico', n = key === 'mackerel' ? 1 : 0;
    const pawCol = key === 'black' ? F.f : F.w;
    const part = (path, base, paint) => { path(g); g.fillStyle = base; g.fill(); if (paint) { g.save(); path(g); g.clip(); paint(); g.restore(); }
      path(g); g.lineWidth = 0.04; g.strokeStyle = lum(base) < 70 ? '#0b0a10' : edge; g.stroke(); };
    if (darkCoat) { g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.11;
      for (const p of [P.torso, P.arm(-1), P.arm(1), P.paw(-1), P.paw(1), P.leg(-1), P.leg(1), P.foot(-1), P.foot(1)]) { p(g); g.stroke(); } }
    const hb = (y, col) => line(g, -1.2, y, 1.2, y, 0.075, col);
    for (const s of [-1, 1]) {                                             // legs and feet
      part(P.foot(s), pawCol);
      part(P.leg(s), F.f, () => { if (tab) for (const y of (n ? [1.95, 2.1, 2.25] : [2.0, 2.2])) hb(y, F.q);
        if (cal && s * m > 0) { g.fillStyle = F.q; g.fillRect(-1, 1.5, 2, 0.52); } if (cal && s * m < 0 && back) { g.fillStyle = F.p; g.fillRect(-1, 2.05, 2, 0.5); } });
    }
    part(P.neck, key === 'tuxedo' && !back ? F.w : F.f);
    part(P.torso, F.f, () => {
      if (tab && !back) { g.fillStyle = F.w; g.beginPath(); g.ellipse(0, 1.48, 0.3, 0.38, 0, 0, 7); g.fill();
        for (const s of [-1, 1]) for (const y of (n ? [1.12, 1.28, 1.44, 1.6] : [1.18, 1.4, 1.62])) line(g, s * 0.62, y, s * 0.37, y + 0.04, 0.07, F.q); }
      if (tab && back) { line(g, 0, 0.9, 0, 1.85, 0.07, F.q);
        for (const y of (n ? [1.02, 1.2, 1.38, 1.56, 1.74] : [1.08, 1.32, 1.56, 1.78])) { g.beginPath(); g.moveTo(-0.62, y - 0.04); g.lineTo(0, y + 0.08); g.lineTo(0.62, y - 0.04); g.lineWidth = 0.07; g.strokeStyle = F.q; g.lineCap = 'round'; g.stroke(); } }
      if (cal && !back) { g.fillStyle = F.p; g.beginPath(); g.ellipse(0.46, 1.6, 0.3, 0.3, 0, 0, 7); g.fill(); g.fillStyle = F.q; g.beginPath(); g.ellipse(-0.46, 1.06, 0.26, 0.2, 0, 0, 7); g.fill(); }
      if (cal && back) { g.fillStyle = F.p; g.beginPath(); g.ellipse(0.26, 1.22, 0.42, 0.3, -0.2, 0, 7); g.fill(); g.fillStyle = F.q; g.beginPath(); g.ellipse(-0.3, 1.66, 0.34, 0.24, 0.2, 0, 7); g.fill(); }
      if (key === 'tuxedo' && !back) { g.fillStyle = F.w; g.beginPath(); g.moveTo(-0.24, 0.8); g.quadraticCurveTo(-0.38, 1.3, 0, 1.78); g.quadraticCurveTo(0.38, 1.3, 0.24, 0.8); g.fill(); }
    });
    for (const s of [-1, 1]) {                                             // arms and paws
      part(P.arm(s), F.f, () => { if (tab) for (const y of (n ? [1.3, 1.45, 1.6] : [1.36, 1.58])) hb(y, F.q);
        if (cal && s * m < 0) { g.fillStyle = F.q; g.fillRect(-1, 0.9, 2, 0.6); } if (cal && s * m > 0) { g.fillStyle = F.p; g.fillRect(-1, 1.42, 2, 0.6); } });
      part(P.paw(s), pawCol);
    }
    if (!back) { const hp = Math.round(R / 0.42), ic = icon(lk, 'neutral', hp);   // the icon is the front of the head
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(ic, Math.round(cx - hp / 2), Math.round(cy - hp * 0.585)); g.restore(); }
    else {
      if (darkCoat) { g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.11; for (const s of [-1, 1]) { ear(g, s, 1); g.stroke(); } head(g); g.stroke(); }
      for (const s of [-1, 1]) { const col = cal ? (s > 0 ? F.q : F.p) : F.f;   // back: the dark ear is on the other side
        ear(g, s, 1); g.fillStyle = col; g.fill();
        if (tab) { g.save(); ear(g, s, 1); g.clip(); g.fillStyle = F.q; g.fillRect(-1.3, -1.4, 2.6, 0.36); g.restore(); }
        ear(g, s, 1); g.lineWidth = 0.045; g.strokeStyle = lum(col) < 70 ? '#0b0a10' : edge; g.stroke(); }
      head(g); g.fillStyle = F.f; g.fill(); g.save(); head(g); g.clip(); backCoat(g, key, F, m);
      const sh = g.createRadialGradient(0.3, -0.5, 0.05, 0, 0, 1.35); sh.addColorStop(0, 'rgba(255,255,255,' + (darkCoat ? 0.2 : 0.14) + ')'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
      g.fillStyle = sh; g.fillRect(-1.3, -1.3, 2.6, 2.6); g.restore(); head(g); g.lineWidth = 0.045; g.strokeStyle = edge; g.stroke();
      // tail (seen from behind it stands in front of the back): base, rings, tip
      const tail = () => { g.beginPath(); g.moveTo(0.02, 1.74); g.quadraticCurveTo(0.02, 1.3, 0.24, 0.98); };
      const base = cal ? F.p : F.f; g.lineCap = 'round';
      if (darkCoat) { tail(); g.lineWidth = 0.34; g.strokeStyle = 'rgba(255,255,255,.26)'; g.stroke(); }
      tail(); g.lineWidth = 0.27; g.strokeStyle = lum(base) < 70 ? '#0b0a10' : edge; g.stroke(); tail(); g.lineWidth = 0.19; g.strokeStyle = base; g.stroke();
      if (tab || cal) { g.lineCap = 'butt'; g.setLineDash(n ? [0.07, 0.1] : [0.09, 0.15]); g.lineDashOffset = -0.1; tail(); g.strokeStyle = F.q; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      const tip = tab || cal ? F.q : key === 'tuxedo' ? F.w : null;
      if (tip) { g.beginPath(); g.moveTo(0.19, 1.06); g.lineTo(0.24, 0.98); g.strokeStyle = tip; g.stroke(); }
    }
    cache.set(id, c); return c;
  }
  window.CatIcon = { icon, full, _: { OUT, capsule, line }, coats: ['cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'white'] };
})();
