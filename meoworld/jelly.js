// Jelly cats: see-through slime cats . They hop after a walking cat or stroll on their own.
// Pictures are sprites, made when first needed: a few wobble patterns of 24 frames, picked at random, plus one hop.
(() => {
  const C = { mint: '80edbd1a9478ccff8c124d40dbff9e', soda: '8cd2ff2470d9d2f0ff0f2e66e6f6ff', grape: 'b894ff6138c7f0d2ff2e1066f5e0ff', sakura: 'ffadd2d6508affe6dc6b1a3dfff0f0', strawberry: 'ff7373c21a2effcc995c0a14ffd9b3',
    peach: 'ffb373e0611fffeb995e2408fff0c0', lemon: 'ffeb6bd99e0dffffb35c3d05ffffd0', lime: 'b3f25a4d9e14f2ff99244a06f5ffc0', ocean: '5ad9e00d7a99b3fff2063847d0fff8', cola: 'd98c4d7a3814ffcc732e1205ffe0a0', milk: 'f0f0fa9ea8ccffffff333852ffffff', midnight: '6670c01f2266a6b3fff2f2ffc8d0ff' };
  const BLUSH = { sakura: '#ff6f8f', strawberry: '#ffb0b0', midnight: '#ff8fb0' }, NAMES = Object.keys(C), PAL = {};
  for (const k of NAMES) { const v = C[k].match(/.{6}/g); PAL[k] = { base: v[0], deep: v[1], glow: v[2], ink: '#' + v[3], heart: v[4], blush: BLUSH[k] || '#ff949e' }; }
  const rgba = (h, a) => `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  const N = 24, PI = Math.PI, sin = Math.sin, cos = Math.cos;
  // body at rest: half outline, x 0..1, y up; the ears are the two bumps on top
  const HALF = [[0, 0], [.42, 0], [.76, .03], [.95, .16], [1, .36], [.95, .62], [.86, .88], [.8, 1.1], [.78, 1.32], [.68, 1.47], [.53, 1.48], [.38, 1.36], [.2, 1.29], [0, 1.28]];
  // wobble patterns: u 0..1, all start and end at rest. sx/sy size, lean (top lags), ear (ears lag more), rip (waves round the skin), hx/hy heart
  const PAT = {
    sway: (u) => { const e = sin(PI * u) ** 2, a = u * PI * 4; return { lean: .23 * e * sin(a), ear: .1 * e * sin(a - .8), hx: -.13 * e * sin(a - 1.1), sx: 1 + .02 * e, sy: 1 - .02 * e }; },
    ripple: (u) => { const e = sin(PI * u) ** 2; return { rip: .06 * e, ph: u * PI * 6, hy: .05 * e * sin(u * PI * 6 - 1) }; },
    boing: (u) => { const d = Math.exp(-3.2 * u) * (1 - u), k = -sin(u * PI * 8) * .32 * d; return { sy: 1 + k, sx: 1 - k * .75, hy: k * .8, ear: .02 * d * sin(u * PI * 12), sq: u < .45 }; },
    giggle: (u) => { const e = sin(PI * u) ** 2; return { lean: .05 * e * sin(u * PI * 12), rip: .02 * e, ph: u * PI * 10, sy: 1 + .035 * e * sin(u * PI * 12 + 1), hx: .06 * e * sin(u * PI * 12 - 1), sq: u > .15 && u < .85 }; },
    // one hop: crouch, take off, stretch in the air, soft landing with an echo
    hop: (u) => { let k; if (u < .2) k = -.2 * sin(PI / 2 * u / .2); else if (u < .7) { const a = (u - .2) / .5; k = -.2 + (.2 + .15) * Math.min(1, a * 4) - (.15) * Math.max(0, a * 4 - 1) / 3; } else { const a = (u - .7) / .3; k = -.24 * sin(PI * Math.min(1, a * 1.5)) * (1 - a) + .06 * sin(PI * Math.max(0, a * 1.5 - .5)) * (1 - a); }
      return { sy: 1 + k, sx: 1 - k * .7, ear: -.1 * sin(PI * 2 * u), lean: -.07 * sin(PI * 2 * u), hy: -.4 * k, hx: -.08 * sin(PI * 2 * u) }; } };
  const DUR = { sway: 2.2, ripple: 2, boing: 1.3, giggle: 1.5, hop: .62 }, IDLE = ['sway', 'ripple', 'boing', 'giggle'];
  // height of the body over the ground during a hop, and how much of the way is done
  const air = (u) => { const a = Math.max(0, Math.min(1, (u - .2) / .5)); return { h: 4 * a * (1 - a), go: a }; };
  const M = 1.45, WH = 2 * M, HH = 2.15;    // picture box in body units: x -M..M, y -.2..1.95
  function bake(col, name, f, dir, w) {
    const P = PAL[col], cv = document.createElement('canvas'); cv.width = w; cv.height = Math.ceil(w * HH / WH); const q = cv.getContext('2d'), k = w / WH;
    q.setTransform(k, 0, 0, k, w / 2, cv.height - .2 * k); q.lineCap = q.lineJoin = 'round';
    const o = Object.assign({ sx: 1, sy: 1, lean: 0, ear: 0, rip: 0, ph: 0, hx: 0, hy: 0 }, PAT[name](f / N));
    const at = (x, y) => { const v = y / 1.48, r = 1 + o.rip * sin(3 * Math.atan2(y - .6, x) - o.ph) * Math.min(1, y * 3); return [x * r * o.sx + o.lean * v * v * dir + (y > 1 ? o.ear * (y - 1) * 2 * dir : 0), -y * (y > .1 ? r : 1) * o.sy]; };
    const pts = HALF.map(p => at(p[0], p[1])).concat(HALF.slice(1, -1).reverse().map(p => at(-p[0], p[1]))), n = pts.length;
    const body = new Path2D(); body.moveTo(...pts[0]); for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n]; body.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
    const el = (x, y, a, b, r = 0) => { q.beginPath(); q.ellipse(x, y, a, b, r, 0, PI * 2); };
    q.save(); q.clip(body);
    let G = q.createRadialGradient(0, -.62 * o.sy, .1, 0, -.6 * o.sy, 1.15); G.addColorStop(0, rgba(P.base, .3)); G.addColorStop(.6, rgba(P.base, .5)); G.addColorStop(1, rgba(P.deep, .74)); q.fillStyle = G; q.fillRect(-2, -3, 4, 4);
    const hx = o.hx * dir, hy = -(.58 * o.sy + o.hy); G = q.createRadialGradient(hx, hy, .05, hx, hy, .62); G.addColorStop(0, rgba(P.heart, .62)); G.addColorStop(.55, rgba(P.heart, .3)); G.addColorStop(1, rgba(P.glow, 0)); q.fillStyle = G; el(hx, hy, .62, .58); q.fill();
    G = q.createLinearGradient(0, -.42, 0, 0); G.addColorStop(0, rgba(P.glow, 0)); G.addColorStop(1, rgba(P.glow, .4)); q.fillStyle = G; q.fillRect(-2, -.42, 4, .5);          // light gathered at the foot
    q.fillStyle = 'rgba(255,255,255,.5)'; const b = f / N * PI * 2; for (const [x, y, r, s] of [[-.45, .3, .05, 0], [.5, .85, .04, 2], [.12, 1.02, .032, 4]]) { const p = at(x + .02 * sin(b + s), y + .04 * sin(b + s)); el(p[0], p[1], r, r); q.fill(); }
    q.lineWidth = .17; q.strokeStyle = rgba(P.glow, .42); q.stroke(body); q.restore();
    q.lineWidth = .055; q.strokeStyle = rgba(P.deep, .85); q.stroke(body);
    // face on the skin, turned to where it goes
    const fx = .26 * dir, e1 = at(fx - .33, .52), e2 = at(fx + .33, .52), m = at(fx, .36), ey = (p) => { q.beginPath(); if (o.sq) { const s = p === e1 ? 1 : -1; q.moveTo(p[0] - .09 * s, p[1] - .08); q.lineTo(p[0] + .07 * s, p[1]); q.lineTo(p[0] - .09 * s, p[1] + .08); } else q.arc(p[0], p[1] + .04, .115, PI * 1.08, PI * 1.92); q.stroke(); };
    q.fillStyle = P.blush; q.globalAlpha = .6; for (const x of [-.55, .55]) { const p = at(fx + x, .36); if (Math.abs(p[0]) < .92) { el(p[0], p[1], .1, .06); q.fill(); } } q.globalAlpha = 1;
    q.strokeStyle = P.ink; q.lineWidth = .06; ey(e1); ey(e2); q.lineWidth = .05; q.beginPath(); q.arc(m[0] - .065, m[1], .065, 0, PI); q.moveTo(m[0] + .13, m[1]); q.arc(m[0] + .065, m[1], .065, 0, PI); q.stroke();
    // hard white lights, always from the upper left
    q.fillStyle = 'rgba(255,255,255,.93)'; let p = at(-.44, .98); el(p[0], p[1], .19, .1, -.5); q.fill(); p = at(-.66, 1.27); el(p[0], p[1], .045, .12, .25); q.fill(); p = at(-.6, .74); el(p[0], p[1], .06, .045); q.fill(); q.fillStyle = 'rgba(255,255,255,.5)'; p = at(.6, 1.3); el(p[0], p[1], .035, .08, -.2); q.fill();
    return cv; }
  const KEEP = new Map(), pic = (col, name, f, dir, w) => { const id = col + name + f + '|' + dir + '|' + w; let c = KEEP.get(id); if (!c) { c = bake(col, name, f, dir, w); KEEP.set(id, c); if (KEEP.size > 420) { let n = 90; for (const k of KEEP.keys()) { KEEP.delete(k); if (--n < 0) break; } } } return c; };
  const rnd = Math.random, pick = (a) => a[Math.floor(rnd() * a.length)];
  // one jelly: goes to where it is told by hopping, wobbles at random while it stays
  const make = (o = {}) => ({ col: o.col && PAL[o.col] ? o.col : pick(NAMES), x: null, y: 0, dir: 1, st: 'sway', at: 0, from: 0, to: 0, br: rnd() * 6 });
  // target x, ground y, r = half width in scene units, vmax = speed it must be able to keep up with
  function step(j, t, tx, y, r, vmax) {
    if (j.x == null || Math.hypot(tx - j.x, y - j.y) > r * 16) { j.x = j.from = j.to = tx; j.y = j.y0 = j.y1 = y; j.st = pick(IDLE); j.at = t - rnd(); j.r0 = r; }
    let u = (t - j.at) / DUR[j.st]; if (u < 0) { j.at = t; u = 0; }
    const far = Math.hypot(tx - j.x, (y - j.y) * 2) > r * .9;
    if (u >= 1 || (j.st !== 'hop' && far && u > .12)) {
      if (j.st === 'hop') { j.x = j.to; j.y = j.y1; }
      const dx = tx - j.x, dy = y - j.y, d = Math.hypot(dx, dy * 2); j.at = t; u = 0; j.from = j.to = j.x; j.y0 = j.y1 = j.y;
      if (d > r * .9) { j.st = 'hop'; if (Math.abs(dx) > r * .3) j.dir = dx > 0 ? 1 : -1; const f = Math.min(1 + vmax * DUR.hop * .6 / d, Math.max(r * 2.4, vmax * DUR.hop * 1.6) / d); j.to = j.x + dx * f; j.y1 = j.y + dy * Math.min(1, f); }
      else j.st = pick(IDLE); }
    j.u = u; j.py = j.y0 + (j.y1 - j.y0) * (j.st === 'hop' ? air(u).go : 0); }
  function paint(q, j, t, r, px) {          // px: device pixels per scene unit
    const P = PAL[j.col], a = j.st === 'hop' ? air(j.u) : { h: 0, go: 0 }, x = j.from + (j.to - j.from) * a.go, h = a.h * r * 1.15, w = Math.min(320, Math.max(48, Math.ceil(r * WH * px / 32) * 32)), im = pic(j.col, j.st, Math.min(N - 1, Math.floor(j.u * N)), j.dir, w), b = 1 + .018 * sin(t * 2.24 + j.br);
    q.save(); q.fillStyle = 'rgba(40,40,60,.24)'; const s = 1 - a.h * .3; q.beginPath(); q.ellipse(x + r * .1, j.py, r * 1.05 * s, r * .24 * s, 0, 0, PI * 2); q.fill();
    q.fillStyle = rgba(P.glow, .4); q.beginPath(); q.ellipse(x + r * .3, j.py + r * .05, r * .8 * s, r * .16 * s, 0, 0, PI * 2); q.fill();
    const W = r * WH / b, H = r * HH * b; q.imageSmoothingQuality = 'high'; q.drawImage(im, x - W / 2, j.py - h - H * (HH - .2) / HH, W, H); q.restore(); }
  // a jelly that follows somebody on a path known by the clock: at(t) => { x, y } or null; hgt(y) = how tall a cat is there. A thing for a landmark's props()
  const follow = (at, hgt, o = {}) => { let j = null, tt = NaN, r = 5; const up = (t) => { if (t === tt) return j; tt = t; const h0 = at(t), p = h0 && at(t - (o.late || 1.5)); if (!p) { j = null; return null; }
      r = hgt(p.y) * .22; if (!j) j = make(); step(j, t, p.x, p.y + .3, r, o.v || 9); return j; };
    return { get: (t) => { const a = up(t); return a && { x: a.x, y: a.py }; }, y: (t) => { const a = up(t); return a ? a.py : -99; }, draw: (q, t) => { if (up(t)) paint(q, j, t, r, q.getTransform().a); } }; };
  // one out on its own between free spots: spot() => [x, y]; hgt as above
  const loner = (spot, hgt) => { let j = null, tt = NaN, r = 5, to = null, wait = 0; const up = (t) => { if (t === tt) return j; const dt = Math.min(.1, t - tt || 0); tt = t; if (!j) { j = make(); to = spot(); j.gx = to[0]; j.gy = to[1]; wait = t + 2 + rnd() * 5; }
      r = hgt(j.gy) * .22; if (t > wait) { const dx = to[0] - j.gx, dy = to[1] - j.gy, d = Math.hypot(dx, dy * 2), m = r * 1.7 * dt; if (d <= m || !d) { j.gx = to[0]; j.gy = to[1]; to = spot([j.gx, j.gy]); wait = t + 3 + rnd() * 6; } else { j.gx += dx / d * m; j.gy += dy / d * m; } }
      step(j, t, j.gx, j.gy, r, r * 1.7); return j; };
    return { y: (t) => { up(t); return j.py; }, draw: (q, t) => { up(t); paint(q, j, t, r, q.getTransform().a); } }; };
  window.MeoJelly = { follow, loner, NAMES, PAL, PAT, pic, make, step, paint, clear: () => KEEP.clear(), size: () => KEEP.size };
})();
