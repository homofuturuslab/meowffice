// Meoworld costumes: about 200 sets built from separate parts so they can be mixed later.
// A set = { id, ko, group, hat, top, bot, shoes, acc: [], hand }, each part a spec 'kind:colour:colour2:option…'.
// CatBreed.draw(kind, view, px, set) calls CatWear.paint(X, set, phase) at phases behind / legs / body / head.
(function () {
  'use strict';
  const PAL = { r: '#d6453d', o: '#ee8a34', y: '#f6cf45', g: '#4ea45a', b: '#3f78c9', n: '#27365e', p: '#7d51b8', k: '#25242c', w: '#f8f6f1', e: '#9aa0aa', d: '#4d5059',
    br: '#8a5a36', pk: '#f29bb8', t: '#2fa39a', gd: '#e9b93c', cr: '#f1e3c4', sk: '#8fc7ee', dg: '#2f6b46', m: '#8b2f3c', s: '#c9d0d8', be: '#d8c3a0', li: '#a8d84e',
    in: '#3d3f8f', v: '#b07be0', mi: '#a9e3cf', co: '#f4826c', kh: '#b5a276', ol: '#6c7445', de: '#4a6fa5' };
  const C = x => PAL[x] || x || '#888888';
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const dk = c => { if (c[0] !== '#') return '#1a1418'; const a = hex(c); return 'rgb(' + a.map(v => Math.round(v * 0.5 + 12)).join(',') + ')'; };
  let g;
  const fs = (c, lw) => { g.fillStyle = c; g.fill(); g.lineWidth = lw || 0.04; g.strokeStyle = dk(c); g.lineJoin = 'round'; g.stroke(); };
  const el = (x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, 7); };
  const pl = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  const rc = (x, y, w, h) => { g.beginPath(); g.rect(x, y, w, h); };
  const ln = (x0, y0, x1, y1, w, c) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.stroke(); };
  const stick = (x0, y0, x1, y1, w, c) => { ln(x0, y0, x1, y1, w + 0.05, dk(c)); ln(x0, y0, x1, y1, w, c); };
  const dot = (x, y, r, c) => { el(x, y, r, r); g.fillStyle = c; g.fill(); };
  const star = (x, y, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); fs(c, 0.03); };
  const heart = (x, y, r, c) => { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.2, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.6, y - r * 0.2, x, y + r); fs(c, 0.03); };
  const opt = (o, n) => { const f = o.find(v => v === n || v.startsWith(n + '-')); return f ? (f.includes('-') ? C(f.split('-')[1]) : true) : null; };

  function pattern(o, c2, y0, y1) {   // painted inside a clip
    const has = n => o.includes(n);
    if (has('stripes')) for (let y = y0 + 0.1; y < y1; y += 0.2) { g.fillStyle = c2; g.fillRect(-2, y, 4, 0.09); }
    if (has('vstripes')) for (let x = -1.2; x < 1.2; x += 0.13) { g.fillStyle = c2; g.fillRect(x, y0, 0.03, y1 - y0); }
    if (has('plaid')) { g.globalAlpha = 0.55; for (let y = y0 + 0.08; y < y1; y += 0.22) { g.fillStyle = c2; g.fillRect(-2, y, 4, 0.06); } for (let x = -1.2; x < 1.2; x += 0.22) g.fillRect(x, y0, 0.06, y1 - y0); g.globalAlpha = 1; }
    if (has('dots') || has('flower') || has('glitter') || has('snow')) { let i = 0; for (let y = y0 + 0.1; y < y1; y += 0.17) for (let x = -1.2 + (i++ % 2) * 0.1; x < 1.2; x += 0.2)
      dot(x, y, has('glitter') ? 0.02 : has('flower') ? 0.055 : 0.04, has('glitter') || has('snow') ? '#ffffff' : c2); }
    if (has('diamond')) { let i = 0; for (let y = y0; y < y1 + 0.2; y += 0.2) for (let x = -1.2 + (i++ % 2) * 0.2; x < 1.2; x += 0.4) { pl([[x, y - 0.2], [x + 0.2, y], [x, y + 0.2], [x - 0.2, y]]); g.fillStyle = c2; g.fill(); } }
    if (has('rainbow')) ['r', 'o', 'y', 'g', 'b', 'p'].forEach((k, i) => { g.fillStyle = C(k); g.fillRect(-2, y0 + (y1 - y0) * i / 6, 4, (y1 - y0) / 6 + 0.01); });
    if (has('belly')) { el(0, 1.45, 0.33, 0.42); g.fillStyle = c2; g.fill(); }
    // racing suit panels
    if (has('panel')) { g.fillStyle = c2; g.fillRect(-2, y0, 1.66, y1 - y0); g.fillRect(0.34, y0, 1.66, y1 - y0); }
    if (has('cstripe')) { g.fillStyle = c2; g.fillRect(-0.2, y0, 0.12, y1 - y0); g.fillRect(0.08, y0, 0.12, y1 - y0); }
    if (has('chest')) { g.fillStyle = c2; g.fillRect(-2, 1.1, 4, 0.2); }
    if (has('slash')) { g.fillStyle = c2; pl([[-0.75, 1.0], [-0.75, 1.24], [0.75, 1.74], [0.75, 1.5]]); g.fill(); }
    if (has('check')) for (let r = 0; r < 2; r++) for (let x = -1.2 + r * 0.1, i = 0; x < 1.2; x += 0.2) { g.fillStyle = c2; g.fillRect(x, 1.1 + r * 0.1, 0.1, 0.1); g.fillStyle = '#ffffff'; g.fillRect(x + (r ? -0.1 : 0.1), 1.1 + r * 0.1, 0.1, 0.1); }
  }
  function skirt(X, c, hem, o, c2, top) { const t = X.tw, y0 = top || 1.55, path = () => { g.beginPath(); g.moveTo(-0.47 * t, y0); g.quadraticCurveTo(-0.62 * t, (y0 + hem) / 2, -0.72 * t, hem);
      g.quadraticCurveTo(0, hem + 0.1, 0.72 * t, hem); g.quadraticCurveTo(0.62 * t, (y0 + hem) / 2, 0.47 * t, y0); g.closePath(); };
    path(); g.fillStyle = c; g.fill(); g.save(); path(); g.clip(); pattern(o, c2, y0, hem + 0.1);
    if (o.includes('grass')) for (let x = -1; x < 1; x += 0.1) ln(x * 0.6, y0, x, hem + 0.1, 0.02, dk(c));
    if (o.includes('tutu')) for (let x = -0.8; x < 0.9; x += 0.2) dot(x, hem, 0.12, c2);
    if (opt(o, 'fur')) { g.fillStyle = '#ffffff'; g.fillRect(-2, hem - 0.1, 4, 0.3); } g.restore(); path(); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke(); }

  function bottom(X, a, ph) { const [k, c0, c20, ...o] = a, c = C(c0), c2 = C(c20 || 'w');
    if (ph === 'legs' && k !== 'skirt') {
      for (const s of [-1, 1]) X.L(s, () => { const y1 = k === 'shorts' ? Math.min(2.04, X.legY + 0.04) : k === 'wide' ? X.legY + (X.back ? 0.22 : 0.1) : X.legY + 0.02; const path = k === 'wide' ? () => X.capsule(g, s * X.lx, 1.72, 0.21, s * (X.lx + 0.02), X.legY - 0.06, 0.26) : X.P.leg(s);
        g.save(); path(); g.clip(); g.fillStyle = c; g.fillRect(-2, 1.4, 4, y1 - 1.4); pattern(o, c2, 1.5, y1); if (o.includes('side')) { g.fillStyle = c2; g.fillRect(s * (X.lx + 0.1) - 0.035, 1.4, 0.07, 1.2); } g.restore();
        g.save(); rc(-2, 1.4, 4, y1 - 1.4); g.clip(); path(); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke(); g.restore(); if (k !== 'wide') ln(s * X.lx - 0.15, y1, s * X.lx + 0.15, y1, 0.035, dk(c)); else if (!X.back) ln(s * (X.lx + 0.02) - 0.2, y1, s * (X.lx + 0.02) + 0.2, y1, 0.035, dk(c)); }); }
    if (ph === 'hip' && k !== 'skirt') { g.save(); X.P.torso(); g.clip(); g.fillStyle = c; g.fillRect(-2, 1.6, 4, 1); g.restore(); }
    if ((ph === 'skirt' && k === 'skirt' && !o.includes('under')) || (ph === 'under' && k === 'skirt' && o.includes('under'))) skirt(X, c, o.includes('long') ? 2.34 : 2.06, o, c2, ph === 'under' ? 1.22 : 1.6); }
  // shoes: front = wide toe cap with a flat sole, back = narrower heel with a seam (different outline per view)
  function shoes(X, a) { const [k, c0] = a, c = C(c0), lr = X.lr || 0; for (const s of [-1, 1]) X.L(s, () => { const Y = X.legY, x = s * X.lx + (X.side ? 0.08 : X.back ? 0 : s * 0.016), rx = (X.back ? 0.195 : 0.24) + lr, top = X.back ? 0.17 : 0.15, cy = Y + 0.07;
      // side view: shoe in profile, heel at the back, toe pointing forward
      const x0 = s * X.lx, path = () => { g.beginPath(); if (X.side) { g.moveTo(x0 - 0.15 - lr, Y + 0.22); g.lineTo(x0 - 0.17 - lr, Y - 0.04); g.quadraticCurveTo(x0 - 0.02, Y - 0.1, x0 + 0.13 + lr, Y - 0.04); g.bezierCurveTo(x0 + 0.2 + lr, Y + 0.03, x0 + 0.4 + lr, Y - 0.01, x0 + 0.4 + lr, Y + 0.15); g.quadraticCurveTo(x0 + 0.4 + lr, Y + 0.22, x0 + 0.33 + lr, Y + 0.22); g.closePath(); return; } g.ellipse(x, cy, rx, top, 0, Math.PI, 0); g.lineTo(x + rx, Y + 0.17); g.quadraticCurveTo(x + rx, Y + 0.22, x + rx - 0.05, Y + 0.22); g.lineTo(x - rx + 0.05, Y + 0.22); g.quadraticCurveTo(x - rx, Y + 0.22, x - rx, Y + 0.17); g.closePath(); };
      if (k === 'boot') { g.save(); X.P.leg(s)(); g.clip(); g.fillStyle = c; g.fillRect(-2, Y - 0.26, 4, 1); g.restore(); ln(s * X.lx - 0.16, Y - 0.26, s * X.lx + 0.16, Y - 0.26, 0.04, dk(c)); }
      path(); g.fillStyle = c; g.fill(); g.save(); path(); g.clip(); g.fillStyle = dk(c); g.fillRect(-3, Y + 0.16, 6, 1); g.restore(); path(); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke();
      if (X.side) { if (k === 'sandal') ln(x0 - 0.02, Y - 0.08, x0 + 0.2, Y + 0.14, 0.04, dk(c)); else if (k !== 'boot') { ln(x0 + 0.1, Y - 0.02, x0 + 0.17, Y + 0.05, 0.03, dk(c)); ln(x0 + 0.17, Y, x0 + 0.24, Y + 0.06, 0.03, dk(c)); } }
      else if (X.back) ln(x, Y - 0.04, x, Y + 0.15, 0.03, dk(c));
      else if (k === 'sandal') ln(x - rx + 0.04, Y + 0.04, x + rx - 0.04, Y + 0.04, 0.04, dk(c));
      else if (k !== 'boot') { g.beginPath(); g.ellipse(x, Y + 0.02, rx * 0.5, 0.06, 0, 0, Math.PI); g.lineWidth = 0.03; g.strokeStyle = dk(c); g.stroke(); } }); }

  function top(X, a) { const B = X.back, [k, c0, c20, ...o] = a, c = C(c0), c2 = C(c20 || 'w'), t = X.tw, has = n => o.includes(n);
    const sl = { tank: 0, tee: 1, overall: 1, dress: 1, armor: 1, poncho: 0 }[k], S2 = sl === undefined ? 2 : sl, long = k === 'robe' || k === 'coat' || k === 'dress', hem = has('short') ? 1.44 : has('mid') ? 1.74 : long ? 1.92 : 1.7, main = k === 'overall' ? c2 : c;
    g.save(); X.P.torso(); g.clip(); g.fillStyle = main; g.fillRect(-2, 0.7, 4, hem - 0.7); if (X.flip) g.scale(-1, 1); pattern(o, c2, 0.85, hem); if (X.flip) g.scale(-1, 1);
    if (opt(o, 'fur') && !long) { g.fillStyle = '#ffffff'; g.fillRect(-2, hem - 0.12, 4, 0.14); } g.restore();
    g.save(); rc(-2, 0.7, 4, hem - 0.7); g.clip(); X.P.torso(); g.lineWidth = 0.04; g.strokeStyle = dk(main); g.stroke(); g.restore();
    if (has('short') || has('mid')) { g.save(); X.P.torso(); g.clip(); ln(-1, hem, 1, hem, 0.04, dk(main)); g.restore(); }
    if (k === 'coat' || k === 'dress' || has('longrobe')) skirt(X, main, k === 'coat' ? 2.14 : has('long') || has('longrobe') ? 2.34 : 2.1, o, c2);
    const armsAll = () => { X.arms();
    if (S2) for (const s of [-1, 1]) X.A(s, () => { const y1 = S2 === 1 ? 1.42 : 1.8, path = k === 'robe' ? X.armShape(s, 0.17, 0.13, 1.72, 0.25) : X.P.arm(s);
      g.save(); path(); g.clip(); g.fillStyle = has('sleeve2') ? c2 : main; g.fillRect(-2, 0.8, 4, k === 'robe' ? 2 : y1 - 0.8); if (has('armband')) { g.fillStyle = has('sleeve2') ? main : c2; g.fillRect(-2, 1.36, 4, 0.12); } if (has('stripes') || has('rainbow') || has('plaid')) pattern(o, c2, 0.85, y1);
      if (opt(o, 'fur')) { g.fillStyle = '#ffffff'; g.fillRect(-2, y1 - 0.13, 4, 0.2); } if (has('cuff')) { g.fillStyle = c2; g.fillRect(-2, y1 - 0.1, 4, 0.2); } g.restore();
      if (k === 'robe') X.soft(path, dk(main));
      else { g.save(); rc(-2, 0.8, 4, y1 - 0.8); g.clip(); X.soft(path, dk(main)); g.restore(); ln(s * (X.ax + 0.08) - 0.13, y1, s * (X.ax + 0.08) + 0.13, y1, 0.035, dk(main)); } });
    X.paws(); }; armsAll();
    if (k === 'armor') { for (const s of [-1, 1]) { el(s * (X.ax + 0.02), 1.1, 0.21, 0.17); fs(c2); } if (!B) { g.beginPath(); g.arc(0, 1.0, 0.38, 0.5, 2.6); g.lineWidth = 0.04; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); } }
    if (k === 'poncho') { const path = () => pl([[-0.82, 1.12], [0, 0.82], [0.82, 1.12], [0, 1.98]]); path(); g.fillStyle = c; g.fill(); g.save(); path(); g.clip(); for (let y = 1.1; y < 2; y += 0.22) { g.fillStyle = c2; g.fillRect(-1, y, 2, 0.08); } g.restore(); path(); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke(); }
    const belt = opt(o, 'belt'); if (belt) { g.save(); X.P.torso(); g.clip(); g.fillStyle = belt === true ? '#3a2a22' : belt; g.fillRect(-2, 1.56, 4, 0.12); g.restore(); if (!B) { rc(-0.08, 1.54, 0.16, 0.16); fs(C('gd'), 0.025); } }
    const sash = opt(o, 'sash'); if (sash) { g.save(); X.P.torso(); g.clip(); g.fillStyle = sash === true ? c2 : sash; g.fillRect(-2, 1.4, 4, 0.17); g.restore(); if (!B) { el(0.14, 1.49, 0.1, 0.07); fs(sash === true ? c2 : sash, 0.025); } }
    // a shirt number of its own ('no-23'), a chest mark like a club wordmark ('logo-NY') and a buttoned front ('pipe')
    const NO = (o.find(v => v.startsWith('no-')) || '').slice(3), LG = (o.find(v => v.startsWith('logo-')) || '').slice(5);
    const chest = () => { g.textAlign = 'center';
      if (has('pipe') && !B) { ln(0, 0.92, 0, 1.72, 0.022, c2); for (const y of [1.08, 1.44, 1.62]) dot(0, y, 0.022, dk(c)); }
      g.fillStyle = c2;
      if (LG && !B) { g.save(); g.translate(0, 1.33); g.rotate(-0.07); g.font = 'italic 900 0.25px Georgia, "Times New Roman", serif'; g.lineWidth = 0.05; g.strokeStyle = c; g.lineJoin = 'round'; g.strokeText(LG, 0, 0); g.fillText(LG, 0, 0);
        ln(-0.2, 0.05, 0.2, 0.03, 0.018, c2); g.restore(); g.font = 'bold 0.19px sans-serif'; g.fillStyle = c2; g.fillText(NO || '7', 0.2, 1.62); }
      else if (has('num')) { g.font = 'bold 0.4px sans-serif'; g.fillText(NO || (B ? '10' : '7'), 0, 1.5); } };
    if ((has('num') || LG) && !X.side) chest();
    if (has('sailor') && B) { rc(-0.36, 0.86, 0.72, 0.36); fs(c2); }
    if (k === 'overall' && B) { g.save(); X.P.torso(); g.clip(); g.fillStyle = c; g.fillRect(-2, 1.45, 4, 1); g.restore(); ln(-0.26, 0.92, 0.2, 1.45, 0.09, c); ln(0.26, 0.92, -0.2, 1.45, 0.09, c); }
    if (B) return; g.save(); if (X.side) { g.translate(0.1, 0); g.scale(0.7, 1); if (X.flip) g.scale(-1, 1); if (has('num') || LG) chest(); }   // left-facing cats are drawn on a mirrored canvas: flip chest details back so numbers and patterns read right   // side view: front details sit on the turned chest
    if (k === 'jacket' || k === 'coat') { pl([[-0.17, 0.86], [0, 1.42], [0.17, 0.86]]); g.fillStyle = c2; g.fill(); ln(-0.17, 0.88, 0, 1.42, 0.035, dk(c)); ln(0.17, 0.88, 0, 1.42, 0.035, dk(c)); ln(0, 1.42, 0, k === 'coat' ? 2.1 : 1.68, 0.03, dk(c)); }
    if (k === 'robe') { ln(0.22, 0.9, -0.04, 1.22, 0.1, c2); ln(-0.22, 0.9, 0.12, 1.4, 0.1, c2); }
    if (k === 'overall') { g.save(); X.P.torso(); g.clip(); g.fillStyle = c; g.fillRect(-2, 1.5, 4, 1); g.restore(); rc(-0.27, 1.16, 0.54, 0.4); fs(c); ln(-0.22, 1.16, -0.26, 0.9, 0.08, c); ln(0.22, 1.16, 0.26, 0.9, 0.08, c); dot(-0.2, 1.22, 0.04, C('gd')); dot(0.2, 1.22, 0.04, C('gd')); }
    if (has('btn')) for (const y of [1.1, 1.3, 1.5]) dot(0.06, y, 0.035, C(has('gold') ? 'gd' : 'k'));
    if (has('zip')) ln(0, 0.9, 0, 1.68, 0.03, 'rgba(255,255,255,.75)');
    if (has('pocket')) { g.beginPath(); g.moveTo(-0.26, 1.66); g.lineTo(-0.2, 1.42); g.lineTo(0.2, 1.42); g.lineTo(0.26, 1.66); g.lineWidth = 0.03; g.strokeStyle = dk(c); g.stroke(); ln(-0.08, 0.92, -0.1, 1.2, 0.025, '#ffffff'); ln(0.08, 0.92, 0.1, 1.2, 0.025, '#ffffff'); }
    if (has('star')) star(0, 1.3, 0.2, C('gd')); if (has('heart')) heart(0, 1.3, 0.16, C(c2 === c ? 'pk' : c2)); if (has('logo')) { el(0, 1.3, 0.17, 0.17); fs(c2, 0.03); }
    if (has('cross')) { g.fillStyle = C('r'); g.fillRect(-0.04, 1.14, 0.08, 0.26); g.fillRect(-0.13, 1.23, 0.26, 0.08); }
    if (has('bolt')) { pl([[0.06, 1.08], [-0.12, 1.36], [0, 1.36], [-0.06, 1.58], [0.14, 1.26], [0.02, 1.26]]); fs(C('y'), 0.025); }
    if (has('ribs')) { ln(0, 1.0, 0, 1.6, 0.05, '#ffffff'); for (const y of [1.08, 1.2, 1.32, 1.44]) ln(-0.24, y + 0.03, 0.24, y + 0.03, 0.045, '#ffffff'); }
    if (has('web')) { g.lineWidth = 0.02; g.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 1.3); g.lineTo(Math.cos(i * 0.785) * 0.5, 1.3 + Math.sin(i * 0.785) * 0.5); g.stroke(); } for (const r of [0.14, 0.28]) { el(0, 1.3, r, r); g.stroke(); } }
    if (has('face')) { for (const s of [-1, 1]) { pl([[s * 0.22, 1.16], [s * 0.08, 1.3], [s * 0.26, 1.32]]); g.fillStyle = '#2a1a10'; g.fill(); } g.beginPath(); g.arc(0, 1.42, 0.2, 0.2, 2.94); g.lineWidth = 0.05; g.strokeStyle = '#2a1a10'; g.stroke(); }
    if (has('icing')) { for (const y of [1.0, 1.64]) for (let x = -0.4; x < 0.4; x += 0.16) { g.beginPath(); g.arc(x + 0.08, y, 0.08, 0, Math.PI); g.lineWidth = 0.035; g.strokeStyle = '#ffffff'; g.stroke(); } }
    if (opt(o, 'fur')) { g.save(); X.P.torso(); g.clip(); g.fillStyle = '#ffffff'; g.fillRect(-0.07, 0.8, 0.14, hem - 0.8); g.restore(); }
    if (has('collar')) for (const s of [-1, 1]) { pl([[0, 0.98], [s * 0.26, 0.88], [s * 0.2, 1.12]]); fs('#ffffff', 0.03); }
    if (has('vneck')) { pl([[-0.15, 0.86], [0, 1.12], [0.15, 0.86]]); g.fillStyle = c2; g.fill(); }
    if (has('sailor')) { pl([[-0.3, 0.88], [0, 1.3], [0.3, 0.88], [0.16, 0.86], [0, 1.1], [-0.16, 0.86]]); fs(c2, 0.03); heart(0, 1.34, 0.07, C('r')); }
    const apron = opt(o, 'apron'); if (apron) { rc(-0.3, 1.12, 0.6, long ? 0.9 : 0.6); fs(apron === true ? '#ffffff' : apron, 0.03); ln(-0.25, 1.12, -0.2, 0.9, 0.04, apron === true ? '#ffffff' : apron); ln(0.25, 1.12, 0.2, 0.9, 0.04, apron === true ? '#ffffff' : apron); }
    if (has('badge')) star(-0.22, 1.16, 0.08, C('gd')); if (has('medal')) { ln(0, 0.95, 0, 1.2, 0.05, C('r')); dot(0, 1.25, 0.08, C('gd')); }
    const dsash = opt(o, 'dsash'); if (dsash) { g.save(); X.P.torso(); g.clip(); pl([[-0.6, 0.86], [-0.36, 0.86], [0.6, 1.7], [0.36, 1.7]]); g.fillStyle = dsash === true ? c2 : dsash; g.fill(); g.restore(); }
    const tie = opt(o, 'tie'); if (tie) { pl([[-0.05, 0.92], [0.05, 0.92], [0.08, 1.36], [0, 1.46], [-0.08, 1.36]]); fs(tie === true ? C('r') : tie, 0.025); }
    g.restore(); if (X.side && k !== 'poncho') armsAll();   // side view: the near arm goes over the chest details
  }

  function neck(X, a) { const B = X.back, [k, c0, c20] = a, c = C(c0 || 'r'), c2 = C(c20 || 'gd');
    if (k === 'scarf') { g.beginPath(); g.moveTo(-0.4, 0.84); g.quadraticCurveTo(0, 1.08, 0.4, 0.84); g.lineWidth = 0.19; g.strokeStyle = dk(c); g.lineCap = 'round'; g.stroke(); g.lineWidth = 0.14; g.strokeStyle = c; g.stroke(); if (!B) { rc(0.16, 0.95, 0.16, 0.42); fs(c, 0.03); } }
    if (B) return;
    if (k === 'bowtie') { pl([[0, 1.0], [-0.2, 0.9], [-0.2, 1.1]]); fs(c, 0.03); pl([[0, 1.0], [0.2, 0.9], [0.2, 1.1]]); fs(c, 0.03); dot(0, 1.0, 0.05, dk(c)); }
    if (k === 'beads' || k === 'bell' || k === 'lei' || k === 'medal') { const n = 9; for (let i = 0; i < n; i++) { const t = Math.PI * (0.12 + 0.76 * i / (n - 1)); dot(Math.cos(t) * 0.36, 0.86 + Math.sin(t) * (k === 'lei' ? 0.36 : 0.26), k === 'lei' ? 0.08 : 0.04, k === 'lei' ? C(['pk', 'y', 'r', 'w'][i % 4]) : c); }
      if (k === 'bell') { dot(0, 1.14, 0.09, c2); dot(0, 1.17, 0.025, '#3a2a12'); } if (k === 'medal') { dot(0, 1.2, 0.1, c2); } }
    if (k === 'ruff') for (let x = -0.4; x <= 0.41; x += 0.16) { el(x, 0.95, 0.11, 0.09); fs(c, 0.025); }
  }
  function behind(X, a) { const B = X.back, [k, c0, c20] = a, c = C(c0 || 'r'), c2 = C(c20 || c0 || 'r');
    if (k === 'cape') { pl([[-0.34, 0.86], [0.34, 0.86], [0.86, 2.22], [0.3, 2.12], [0, 2.26], [-0.3, 2.12], [-0.86, 2.22]]); fs(B ? c : c2); if (!B) { /* shoulders */ } }
    if (k === 'wings') { const o = c20 || 'angel'; for (const s of [-1, 1]) { g.save(); g.scale(s, 1);
        if (o === 'bat' || o === 'dragon') { pl([[0.3, 1.1], [1.3, 0.55], [1.2, 1.0], [1.36, 1.3], [1.0, 1.3], [0.9, 1.6], [0.6, 1.4], [0.3, 1.5]]); fs(c); }
        else if (o === 'fairy') { g.globalAlpha = 0.8; el(0.8, 1.0, 0.5, 0.3, -0.6); fs(c, 0.03); el(0.72, 1.55, 0.36, 0.22, 0.5); fs(c, 0.03); g.globalAlpha = 1; }
        else { for (const [x, y, r] of [[0.7, 1.0, 0.3], [0.98, 1.16, 0.24], [0.76, 1.38, 0.24], [1.12, 1.4, 0.16]]) { el(x, y, r, r * 0.8, -0.4); fs(c, 0.03); } }
        g.restore(); } }
    if (k === 'pack') { if (B) { g.beginPath(); g.roundRect(-0.36, 1.0, 0.72, 0.72, 0.14); fs(c); rc(-0.2, 1.36, 0.4, 0.24); fs(c2, 0.03); } }
  }
  function packStraps(X, a) { if (a[0] === 'pack' && !X.back) for (const s of [-1, 1]) ln(s * 0.3, 0.9, s * 0.36, 1.5, 0.07, C(a[1] || 'r')); }

  function face(X, a) { const [k, c0] = a, c = C(c0 || 'k');
    if (k === 'glasses' || k === 'shades' || k === 'monocle') { for (const s of (k === 'monocle' ? [X.flip ? -1 : 1] : [-1, 1])) { el(s * 0.38, 0.28, 0.2, 0.19); if (k === 'shades') { g.fillStyle = '#16161c'; g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(); } g.lineWidth = 0.045; g.strokeStyle = k === 'shades' ? '#16161c' : c; g.stroke(); }
      if (k !== 'monocle') ln(-0.18, 0.26, 0.18, 0.26, 0.04, k === 'shades' ? '#16161c' : c); else { const q = X.flip ? -1 : 1; ln(q * 0.5, 0.45, q * 0.6, 0.9, 0.02, C('gd')); } }
    if (k === 'patch') { const q = X.flip ? -1 : 1; ln(q * -0.95, -0.2, q * 0.9, 0.5, 0.035, '#16161c'); el(q * 0.38, 0.28, 0.2, 0.19); g.fillStyle = '#16161c'; g.fill(); }
    if (k === 'mask' || k === 'medmask') { g.save(); HC(X); g.clip(); if (k === 'mask') { g.fillStyle = c; g.fillRect(-2, 0.4, 4, 2); } else { g.beginPath(); g.roundRect(-0.36, 0.38, 0.72, 0.36, 0.1); fs('#f4f8fb', 0.03); ln(-0.36, 0.45, -1, 0.3, 0.02, '#ffffff'); ln(0.36, 0.45, 1, 0.3, 0.02, '#ffffff'); } g.restore(); }
    if (k === 'eyemask') { g.save(); HC(X); g.clip(); g.fillStyle = c; g.fillRect(-2, 0.1, 4, 0.36); g.restore(); for (const s of [-1, 1]) { el(s * 0.38, 0.28, 0.11, 0.13); g.fillStyle = '#ffffff'; g.fill(); el(s * 0.38, 0.29, 0.05, 0.07); g.fillStyle = '#1d1518'; g.fill(); } }
    if (k === 'stache') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0.5); g.quadraticCurveTo(s * 0.2, 0.42, s * 0.36, 0.56); g.quadraticCurveTo(s * 0.18, 0.62, 0, 0.5); fs(c, 0.02); } }
    if (k === 'beard') { g.beginPath(); g.moveTo(-0.6, 0.5); g.quadraticCurveTo(-0.5, 1.25, 0, 1.3); g.quadraticCurveTo(0.5, 1.25, 0.6, 0.5); g.quadraticCurveTo(0.3, 0.78, 0.12, 0.62); g.quadraticCurveTo(0, 0.7, -0.12, 0.62); g.quadraticCurveTo(-0.3, 0.78, -0.6, 0.5); fs(c0 ? c : '#ffffff', 0.03); }
    if (k === 'nose') { el(0, 0.43, 0.1, 0.1); fs(c0 ? c : C('r'), 0.03); }
    if (k === 'paint') { for (const s of [-1, 1]) { ln(s * 0.56, 0.5, s * 0.72, 0.5, 0.05, c); ln(s * 0.56, 0.6, s * 0.72, 0.6, 0.05, c); } }
    if (k === 'bolts') for (const s of [-1, 1]) { rc(s * 1.0 - 0.07, 0.5, 0.14, 0.12); fs(C('e'), 0.03); }
  }

  // head outline for clipping face accessories; in side view the face frame is shifted, so undo that for the outline
  function HC(X) { if (X.side) { g.save(); g.scale(1 / X.fk, 1); g.translate(-X.fx, 0); X.head(1); g.restore(); } else X.head(1); }
  function hat(X, a) { const B = X.back, FL = X.flip ? -1 : 1, m = X.m * FL, [k, c0, c20, o] = a, c = C(c0 || 'r'), c2 = C(c20 || 'w');
    const dome = (col, yb, sc) => { sc = sc || 1.06; g.save(); rc(-2, -2, 4, yb + 2); g.clip(); X.head(sc); fs(col); g.restore(); g.save(); X.head(sc); g.clip(); ln(-2, yb, 2, yb, 0.04, dk(col)); g.restore(); };
    const band = (col, y0, y1, sc) => { g.save(); X.head(sc || 1.07); g.clip(); g.fillStyle = col; g.fillRect(-2, y0, 4, y1 - y0); ln(-2, y0, 2, y0, 0.03, dk(col)); ln(-2, y1, 2, y1, 0.03, dk(col)); g.restore(); };
    // brimmed hat: wide brim, ears through the brim, crown fitted between the ears (side view: crown hides part of the far ear)
    const brimHat = (y, w0, brim, crown) => { const SD = X.side, cx = SD ? 0.08 : 0, hw = SD ? 0.26 : 0.3, E = l => { if (X.earTop) for (const s of l) X.earTop(s, y); };
      g.save(); g.translate(cx, 0); brim(); g.restore(); if (SD) E([1]); g.save(); g.translate(cx, 0); g.scale(hw / w0, 1); crown(); g.restore();
      g.save(); g.beginPath(); g.rect(-3, y, 6, 3); g.clip(); g.translate(cx, 0); brim(); g.restore(); E(SD ? [-1] : [-1, 1]); };
    if (k === 'cap') { const SD = X.side; dome(c, -0.5); dot(SD ? 0.14 : 0, -0.93, 0.05, dk(c)); if (SD && o !== 'back') { g.beginPath(); g.moveTo(-0.2, -0.5); g.quadraticCurveTo(0.5, -0.7, 1.2, -0.44); g.quadraticCurveTo(1.26, -0.34, 1.1, -0.31); g.quadraticCurveTo(0.45, -0.36, -0.2, -0.5); g.closePath(); fs(C(c20 || c0)); } else if (SD) { el(-0.55, -0.47, 0.42, 0.1); fs(C(c20 || c0)); } else if (!B && o !== 'back') { el(0, -0.5, 0.62, 0.13); fs(C(c20 || c0)); } if (B && o === 'back') { el(0, -0.45, 0.6, 0.12); fs(C(c20 || c0)); } if (!B && c20 && o === 'logo') dot(X.side ? 0.3 : 0, -0.72, 0.1, c2); }
    if (k === 'beanie') { dome(c, -0.44); band(c2, -0.62, -0.44); if (o !== 'nopom') { el(0, -1.0, 0.15, 0.15); fs(c2); } }
    if (k === 'santa') { dome(c, -0.5); g.beginPath(); g.moveTo(m * -0.55, -0.78); g.quadraticCurveTo(m * 0.15, -1.55, m * 0.9, -0.8); g.quadraticCurveTo(m * 0.5, -1.0, m * 0.55, -0.74); g.closePath(); fs(c);
      stick(-0.86, -0.52, 0.86, -0.52, 0.18, '#ffffff'); el(m * 0.9, -0.74, 0.14, 0.14); fs('#ffffff'); }
    if (k === 'cone') { const d = { witch: [0.5, 0.28, -1.8], wiz: [0.55, 0, -1.85], party: [0.3, 0, -1.5], elf: [0.55, 0.5, -1.45], gnome: [0.6, 0, -1.75], tree: [0.6, 0, -1.8], candy: [0.5, 0, -1.6] }[o || 'party'], bw = d[0], ax = d[1] * m, ay = d[2];
      const path = () => pl([[-bw, -0.72], [ax, ay], [bw, -0.72]]); brimHat(-0.72, bw, () => { if (o === 'witch') { el(0, -0.72, 1.3, 0.15); fs(c); } }, () => { path(); g.fillStyle = c; g.fill(); g.save(); path(); g.clip();
      if (o === 'party' || !o) for (let y = -1.5; y < -0.7; y += 0.24) { g.fillStyle = c2; g.fillRect(-1, y, 2, 0.1); }
      if (o === 'candy') { g.fillStyle = C('o'); g.fillRect(-1, -1.3, 2, 0.3); g.fillStyle = C('y'); g.fillRect(-1, -1.0, 2, 0.4); }
      if (o === 'wiz') for (const [x, y] of [[-0.2, -0.95], [0.15, -1.15], [0, -1.45], [0.25, -0.85]]) dot(x * FL, y, 0.045, C('gd'));
      if (o === 'tree') for (const [x, y, q] of [[-0.25, -0.9, 'r'], [0.2, -1.0, 'y'], [0, -1.25, 'b'], [0.3, -0.8, 'pk'], [-0.1, -1.05, 'w']]) dot(x * FL, y, 0.05, C(q));
      if (o === 'witch' || o === 'elf' || o === 'gnome') { g.fillStyle = c2; g.fillRect(-1, -0.88, 2, 0.14); } g.restore(); path(); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke();
      if (o === 'party' || !o || o === 'elf' || o === 'gnome') { el(ax, ay, 0.1, 0.1); fs(o === 'elf' ? C('gd') : c2, 0.03); } if (o === 'tree') star(0, -1.82, 0.15, C('gd')); }); }
    if (k === 'top') { brimHat(-0.76, 0.4, () => { el(0, -0.76, 0.74, 0.11); fs(c); }, () => { rc(-0.4, -1.55, 0.8, 0.8); fs(c); g.fillStyle = c2; g.fillRect(-0.4, -0.98, 0.8, 0.14); }); if (o === 'clover') dot(0.2 * m, -1.2, 0.08, C('li')); }
    if (k === 'crown' || k === 'tiara') { const h = k === 'crown' ? 1 : 0.55, w = k === 'crown' ? 0.44 : 0.36; pl([[-w, -0.74], [-w, -0.74 - 0.4 * h], [-w / 2, -0.74 - 0.18 * h], [0, -0.74 - 0.5 * h], [w / 2, -0.74 - 0.18 * h], [w, -0.74 - 0.4 * h], [w, -0.74]]); fs(c0 ? c : C('gd'));
      dot(0, -0.84, 0.05, C(c20 || 'r')); if (k === 'crown') { dot(-0.26, -0.84, 0.04, C('b')); dot(0.26, -0.84, 0.04, C('b')); } }
    if (k === 'gat') brimHat(-0.76, 0.36, () => { el(0, -0.76, 1.36, 0.2); g.fillStyle = 'rgba(22,22,28,.72)'; g.fill(); g.lineWidth = 0.04; g.strokeStyle = '#0b0b10'; g.stroke(); },
      () => { g.beginPath(); g.roundRect(-0.36, -1.42, 0.72, 0.68, 0.06); g.fillStyle = 'rgba(22,22,28,.93)'; g.fill(); g.lineWidth = 0.04; g.strokeStyle = '#0b0b10'; g.stroke(); ln(-0.36, -0.84, 0.36, -0.84, 0.04, C(c20 || 'd')); });
    if (k === 'wide') { if (o === 'nonla') { pl([[-1.16, -0.6], [0, -1.32], [1.16, -0.6]]); fs(c); ln(-0.5, -0.9, 0.5, -0.9, 0.02, dk(c)); }
      else { const hh = o === 'sombrero' ? -1.5 : o === 'cowboy' ? -1.28 : -1.22; brimHat(-0.68, 0.5, () => { el(0, -0.68, o === 'sombrero' ? 1.4 : 1.34, o === 'sombrero' ? 0.22 : 0.19); fs(c); },
        () => { g.beginPath(); g.moveTo(-0.5, -0.7); g.quadraticCurveTo(-0.52, hh, o === 'cowboy' ? -0.2 : 0, hh); if (o === 'cowboy') g.quadraticCurveTo(0, hh + 0.14, 0.2, hh); g.quadraticCurveTo(0.52, hh, 0.5, -0.7); g.closePath(); fs(c); g.fillStyle = c2; g.fillRect(-0.5, -0.86, 1, 0.12); }); } }
    if (k === 'bucket') brimHat(-0.64, 0.62, () => { g.beginPath(); g.moveTo(-1.16, -0.46); g.quadraticCurveTo(-0.9, -0.7, -0.5, -0.72); g.lineTo(0.5, -0.72); g.quadraticCurveTo(0.9, -0.7, 1.16, -0.46); g.quadraticCurveTo(0, -0.62, -1.16, -0.46); fs(c); }, () => { pl([[-0.62, -0.62], [-0.48, -1.12], [0.48, -1.12], [0.62, -0.62]]); fs(c); g.fillStyle = c2; if (c20) g.fillRect(-0.58, -0.8, 1.16, 0.1); });
    if (k === 'helmet') { dome(c, -0.34, 1.09); g.save(); X.head(1.09); g.clip(); if (o !== 'space' && o !== 'miner') { g.fillStyle = c2; if (X.side) { g.beginPath(); g.moveTo(0.1, -1.2); g.quadraticCurveTo(0.3, -0.9, 0.3, -0.34); g.lineTo(0.42, -0.34); g.quadraticCurveTo(0.42, -0.9, 0.22, -1.2); g.closePath(); g.fill(); } else g.fillRect(-0.07, -2, 0.14, 1.66); } g.restore();
      if (o === 'viking') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.8, -0.6); g.quadraticCurveTo(s * 1.35, -0.7, s * 1.25, -1.25); g.quadraticCurveTo(s * 1.05, -0.9, s * 0.72, -0.82); g.closePath(); fs(C('cr')); }
      if (o === 'plume') { g.beginPath(); g.moveTo(0, -0.95); g.quadraticCurveTo(m * 0.1, -1.6, m * 0.7, -1.3); g.quadraticCurveTo(m * 0.3, -1.25, m * 0.16, -0.94); g.closePath(); fs(C('r')); }
      if (o === 'race') { if (!B) { if (X.side) { g.translate(0.36, 0); g.scale(0.84, 1); } g.beginPath(); g.moveTo(-0.6, -0.42); g.quadraticCurveTo(0, -0.7, 0.6, -0.42); g.quadraticCurveTo(0, -0.5, -0.6, -0.42); g.closePath(); fs('#2c3550', 0.035); ln(-0.3, -0.52, 0.05, -0.56, 0.03, 'rgba(255,255,255,.7)'); if (X.side) { g.scale(1 / 0.84, 1); g.translate(-0.36, 0); } } else { g.save(); X.head(1.09); g.clip(); g.fillStyle = c2; g.fillRect(-2, -0.5, 4, 0.1); g.restore(); } }
      if (o === 'hard' && !B) { if (X.side) { g.beginPath(); g.moveTo(-0.3, -0.36); g.quadraticCurveTo(0.5, -0.52, 1.22, -0.32); g.quadraticCurveTo(1.26, -0.22, 1.1, -0.2); g.quadraticCurveTo(0.4, -0.24, -0.3, -0.36); g.closePath(); } else el(0, -0.36, 0.7, 0.1); fs(c); } if (o === 'miner' && !B) { const lx = X.side ? 0.34 : 0; dot(lx, -0.6, 0.12, '#fff7c0'); el(lx, -0.6, X.side ? 0.1 : 0.12, 0.12); g.lineWidth = 0.03; g.strokeStyle = '#555'; g.stroke(); }
      if (o === 'space') { el(0, 0.02, 1.28, 1.2); g.fillStyle = 'rgba(190,225,255,.16)'; g.fill(); g.lineWidth = 0.05; g.strokeStyle = 'rgba(235,245,255,.8)'; g.stroke(); }
      if (o === 'robot') { ln(0, -0.95, 0, -1.3, 0.04, C('e')); dot(0, -1.34, 0.08, C('r')); } }
    if (k === 'hood') { for (const s of [-1, 1]) { const e = X.side ? (s < 0 ? 0.12 : -0.26) : 0; pl([[s * 1.02 + e * 0.3, -0.2], [s * 0.9 + e, -1.36], [s * 0.2 + e, -0.82]]); if (o !== 'open') fs(c); }
      if (o === 'bear') for (const s of [-1, 1]) { el(s * 0.78, -0.86, 0.26, 0.26); fs(c); dot(s * 0.78, -0.86, 0.13, c2); }
      if (o === 'bunny') for (const s of [-1, 1]) { el(s * 0.4, -1.45, 0.16, 0.5, s * 0.12); fs(c); el(s * 0.4, -1.45, 0.07, 0.36, s * 0.12); g.fillStyle = c2; g.fill(); }
      if (o === 'dino') for (const x of [-0.36, 0, 0.36]) { pl([[x - 0.16, -0.86], [x, -1.22 - (x ? 0 : 0.1)], [x + 0.16, -0.86]]); fs(c2); }
      if (o === 'horn') { pl([[-0.12, -0.9], [0, -1.55], [0.12, -0.9]]); fs(C('gd')); }
      if (o === 'fin') { pl([[-0.2, -0.9], [m * 0.1, -1.5], [0.26, -0.9]]); fs(c); }
      if (o === 'frog') for (const s of [-1, 1]) { el(s * 0.45, -0.98, 0.22, 0.22); fs(c); dot(s * 0.45, -0.98, 0.13, '#ffffff'); dot(s * 0.45, -0.98, 0.06, '#1d1518'); }
      if (o === 'ant') for (const s of [-1, 1]) { ln(s * 0.2, -0.9, s * 0.4, -1.4, 0.035, '#1d1518'); dot(s * 0.4, -1.42, 0.07, c2); }
      if (o === 'point') for (const s of [-1, 1]) { pl([[s * 0.9, -1.36], [s * 0.86, -1.0], [s * 0.6, -1.12]]); g.fillStyle = '#1d1518'; g.fill(); }
      if (B) { X.head(1.1); fs(c); } else { g.beginPath(); const P2 = new Path2D(); X.head(1.1); g.save(); g.clip(); g.beginPath(); g.rect(-2, -2, 4, 4); const hx = X.side ? X.fx * 0.8 : 0, hr = X.side ? 0.68 : 0.82; g.ellipse(hx, 0.14, hr, 0.66, 0, 0, 7); g.fillStyle = c; g.fill('evenodd'); g.restore(); X.head(1.1); g.lineWidth = 0.04; g.strokeStyle = dk(c); g.stroke(); el(hx, 0.14, hr, 0.66); g.stroke(); } }
    if (k === 'band') { if (o === 'bandana') band(c, -0.43, -0.23); else if (o === 'sweat' || o === 'goggles' || o === 'lamp') band(c, -0.74, -0.54);   // the bandana is tied below the ears
      if (o === 'bandana') { pl([[m * 1.0, -0.34], [m * 1.4, -0.18], [m * 1.3, -0.52]]); fs(c, 0.03); }
      if (o === 'goggles' && !B) for (const s of [-1, 1]) { el(s * 0.26, -0.62, 0.2, 0.16); fs('#bfe4f5', 0.05); } if (o === 'lamp' && !B) { el(0, -0.64, 0.14, 0.14); fs('#e8eef2', 0.04); }
      if (o === 'bow') { const x = m * 0.56, y = -0.86; pl([[x, y], [x - 0.3, y - 0.2], [x - 0.3, y + 0.2]]); fs(c); pl([[x, y], [x + 0.3, y - 0.2], [x + 0.3, y + 0.2]]); fs(c); dot(x, y, 0.07, dk(c)); }
      if (o === 'flower') { const x = m * 0.6, y = -0.82; for (let i = 0; i < 5; i++) { el(x + Math.cos(i * 1.257) * 0.13, y + Math.sin(i * 1.257) * 0.13, 0.1, 0.1); fs(c, 0.025); } dot(x, y, 0.07, C(c20 || 'y')); }
      if (o === 'halo') { el(0, -1.4, 0.46, 0.12); g.lineWidth = 0.09; g.strokeStyle = '#b8860b'; g.stroke(); g.lineWidth = 0.055; g.strokeStyle = C('y'); g.stroke(); }
      if (o === 'horns') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.2, -0.86); g.quadraticCurveTo(s * 0.5, -1.0, s * 0.42, -1.32); g.quadraticCurveTo(s * 0.22, -1.1, s * 0.06, -0.88); g.closePath(); fs(c); }
      if (o === 'bunny') for (const s of [-1, 1]) { el(s * 0.3, -1.42, 0.15, 0.52, s * 0.1); fs(c); el(s * 0.3, -1.42, 0.07, 0.38, s * 0.1); g.fillStyle = c2; g.fill(); }
      if (o === 'antler') for (const s of [-1, 1]) { stick(s * 0.25, -0.86, s * 0.42, -1.4, 0.06, c); stick(s * 0.33, -1.1, s * 0.6, -1.22, 0.05, c); stick(s * 0.38, -1.25, s * 0.2, -1.42, 0.05, c); }
      if (o === 'ant') for (const s of [-1, 1]) { ln(s * 0.2, -0.86, s * 0.4, -1.36, 0.035, '#1d1518'); dot(s * 0.4, -1.38, 0.08, c); }
      if (o === 'phones') { g.beginPath(); g.arc(0, -0.1, 1.02, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 0.1; g.strokeStyle = dk(c); g.stroke(); for (const s of [-1, 1]) { el(s * 1.02, 0.0, 0.16, 0.26); fs(c); } }
      if (o === 'leaf') for (let i = 0; i < 9; i++) { const t = Math.PI * (1.1 + 0.8 * i / 8); el(Math.cos(t) * 0.8, -0.1 + Math.sin(t) * 0.8, 0.12, 0.06, t + 1.57); fs(c, 0.02); }
      if (o === 'veil') { g.globalAlpha = 0.6; pl([[-0.7, -0.8], [0.7, -0.8], [1.15, 1.6], [-1.15, 1.6]]); if (B) fs('#ffffff', 0.02); g.globalAlpha = 1; pl([[-0.3, -0.76], [-0.3, -0.96], [0, -0.86], [0.3, -0.96], [0.3, -0.76]]); fs(C('gd')); }
      if (o === 'frill') for (let x = -0.3; x <= 0.31; x += 0.2) { const fx = X.side ? x * 0.84 + 0.12 : x; el(fx, -0.84 + (X.side ? 0.1 * (fx - 0.12) * (fx - 0.12) : 0), 0.12, 0.1); fs(c, 0.03); } }
    if (k === 'chef') { for (const [x, y, r] of [[-0.36, -1.18, 0.3], [0.36, -1.18, 0.3], [0, -1.32, 0.36]]) { el(x, y, r, r); fs(c0 ? c : '#ffffff'); } rc(-0.46, -1.06, 0.92, 0.32); fs(c0 ? c : '#ffffff'); }
    if (k === 'grad') { dome(c, -0.62); pl([[-0.84, -0.96], [0, -1.22], [0.84, -0.96], [0, -0.72]]); fs(c); ln(0, -0.96, m * 0.62, -0.86, 0.03, C('gd')); ln(m * 0.62, -0.86, m * 0.62, -0.56, 0.05, C('gd')); }
    if (k === 'flat') { g.beginPath(); g.moveTo(-0.6, -0.7); g.lineTo(-0.74, -1.14); g.quadraticCurveTo(0, -1.32, 0.74, -1.14); g.lineTo(0.6, -0.7); g.closePath(); fs(c); g.fillStyle = c2; g.fillRect(-0.62, -0.86, 1.24, 0.13);
      if (!B && o !== 'sailor') { el(0, -0.68, 0.5, 0.1); fs('#1b1b22'); dot(0, -1.02, 0.08, C('gd')); } if (o === 'tall') { rc(-0.5, -1.7, 1, 0.6); fs(c); if (!B) dot(0, -1.4, 0.08, C('gd')); } }
    if (k === 'tricorn') { g.beginPath(); g.moveTo(-1.02, -0.68); g.quadraticCurveTo(-0.6, -1.3, 0, -1.08); g.quadraticCurveTo(0.6, -1.3, 1.02, -0.68); g.quadraticCurveTo(0, -0.5, -1.02, -0.68); fs(c0 ? c : '#22222a');
      if (!B) { dot(0, -0.86, 0.11, '#ffffff'); dot(-0.04, -0.87, 0.025, '#111'); dot(0.04, -0.87, 0.025, '#111'); } }
    if (k === 'nurse') { pl([[-0.4, -0.74], [-0.32, -1.08], [0.32, -1.08], [0.4, -0.74]]); fs('#ffffff'); if (!B) { g.fillStyle = C('r'); g.fillRect(-0.035, -1.02, 0.07, 0.22); g.fillRect(-0.11, -0.945, 0.22, 0.07); } }
    if (k === 'jokduri') { g.beginPath(); g.roundRect(-0.22, -1.12, 0.44, 0.38, 0.1); fs('#22222a'); dot(0, -1.16, 0.07, C('r')); dot(-0.1, -0.92, 0.04, C('g')); dot(0.1, -0.92, 0.04, C('b')); dot(0, -0.84, 0.04, C('gd')); }
    if (k === 'ushanka') { dome(c, -0.5); for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 1.0 - 0.15, -0.56, 0.3, 0.9, 0.12); fs(c2); } if (!B) { g.beginPath(); g.roundRect(-0.5, -0.8, 1, 0.26, 0.08); fs(c2); } }
    if (k === 'fez') { pl([[-0.36, -0.74], [-0.28, -1.22], [0.28, -1.22], [0.36, -0.74]]); fs(c); ln(0, -1.22, m * 0.4, -0.9, 0.03, '#1d1518'); }
    if (k === 'beret') { el(m * 0.1, -0.84, 0.76, 0.27, m * -0.12); fs(c); ln(m * 0.1, -1.1, m * 0.14, -1.2, 0.04, dk(c)); }
    if (k === 'turban') { el(0, -0.78, 0.9, 0.5); fs(c); g.lineWidth = 0.03; g.strokeStyle = dk(c); for (const r of [0.3, 0.55]) { g.beginPath(); g.arc(0, -0.3, r + 0.4, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); } if (!B) { dot(0, -0.72, 0.09, c2); } }
    if (k === 'jester') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -0.72); g.lineTo(s * 0.72, -0.72); g.quadraticCurveTo(s * 1.3, -1.0, s * 1.2, -1.4); g.quadraticCurveTo(s * 0.6, -1.3, 0, -1.0); g.closePath(); fs(s * m < 0 ? c : c2); dot(s * 1.2, -1.42, 0.08, C('gd')); } }
    if (k === 'pumpkin') { el(0, -0.9, 0.62, 0.38); fs(C('o')); g.lineWidth = 0.025; g.strokeStyle = dk(C('o')); for (const r of [0.2, 0.42]) { el(0, -0.9, r, 0.38); g.stroke(); } pl([[-0.06, -1.24], [0.02, -1.48], [0.14, -1.44], [0.08, -1.24]]); fs(C('dg')); }
    if (k === 'wig') { if (o === 'afro') { el(0, -0.72, 1.12, 0.66); fs(c); } else if (o === 'mohawk') { for (const x of [-0.3, -0.1, 0.1, 0.3]) { pl([[x - 0.14, -0.84], [x, -1.5], [x + 0.14, -0.84]]); fs(c); } }
      else { dome(c, -0.52, 1.07); if (o === 'bun') { el(0, -1.08, 0.3, 0.26); fs(c); } if (o === 'long' || o === 'tails') for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * (o === 'tails' ? 1.16 : 1.0) - 0.16, -0.56, 0.32, o === 'tails' ? 1.1 : 1.5, 0.14); fs(c); } } }
  }

  function hand(X, a) { const F = !X.back, [k, c0, c20] = a, c = C(c0 || 'br'), c2 = C(c20 || 'gd'), W = C('br'), Sv = C('s');
    X.armT(X.m); g.translate(X.m * (X.ax + 0.13), 1.9); g.scale(X.m, 1);
    const T = { sword: () => { stick(0.02, 0.0, 0.3, -1.1, 0.09, c0 ? c : Sv); stick(-0.12, -0.12, 0.2, -0.04, 0.06, C('gd')); stick(0, 0.02, -0.04, 0.2, 0.06, W); },
      wand: () => { stick(0, 0.12, 0.18, -0.6, 0.045, W); star(0.2, -0.7, 0.17, c0 ? c : C('y')); },
      staff: () => { stick(0.04, 0.6, 0.04, -1.3, 0.07, W); el(0.04, -1.42, 0.15, 0.15); fs(c0 ? c : C('sk')); },
      cane: () => { stick(0.04, 0.6, 0.04, -0.5, 0.06, c); g.beginPath(); g.arc(0.2, -0.5, 0.16, Math.PI, 0); g.lineWidth = 0.11; g.strokeStyle = dk(c); g.stroke(); g.lineWidth = 0.06; g.strokeStyle = c; g.stroke(); },
      candy: () => { for (const [w, q, dash] of [[0.14, '#7a1c1c', []], [0.09, '#ffffff', []], [0.09, C('r'), [0.1, 0.12]]]) { g.beginPath(); g.moveTo(0.04, 0.55); g.lineTo(0.04, -0.5); g.arc(0.22, -0.5, 0.18, Math.PI, 0); g.lineWidth = w; g.strokeStyle = q; g.setLineDash(dash); g.lineCap = 'butt'; g.stroke(); } g.setLineDash([]); },
      broom: () => { stick(0.04, 0.5, 0.04, -1.2, 0.06, W); pl([[-0.14, 0.4], [0.22, 0.4], [0.3, 0.86], [-0.22, 0.86]]); fs(C('y')); },
      lolli: () => { stick(0.03, 0.2, 0.1, -0.5, 0.04, '#ffffff'); el(0.12, -0.7, 0.22, 0.22); fs(c0 ? c : C('pk')); g.beginPath(); g.arc(0.12, -0.7, 0.11, 0, 4.5); g.lineWidth = 0.04; g.strokeStyle = '#ffffff'; g.stroke(); },
      balloon: () => { ln(0.02, 0, 0.3, -1.05, 0.02, '#dddddd'); el(0.34, -1.4, 0.3, 0.36); fs(c0 ? c : C('r')); },
      fan: () => { g.beginPath(); g.moveTo(0.02, 0); g.arc(0.02, 0, 0.6, -2.3, -0.5); g.closePath(); fs(c0 ? c : '#ffffff'); for (const t of [-1.9, -1.4, -0.9]) ln(0.02, 0, 0.02 + Math.cos(t) * 0.6, Math.sin(t) * 0.6, 0.02, dk(c)); },
      flag: () => { stick(0.04, 0.3, 0.04, -1.2, 0.05, W); rc(0.06, -1.2, 0.56, 0.36); fs(c0 ? c : C('r')); },
      fish: () => { el(0.16, -0.3, 0.16, 0.34); fs(c0 ? c : C('sk')); pl([[0.16, 0.0], [0.02, 0.24], [0.3, 0.24]]); fs(c0 ? c : C('sk')); if (F) dot(0.12, -0.46, 0.03, '#111'); },
      book: () => { rc(-0.14, -0.4, 0.44, 0.52); fs(c0 ? c : C('m')); if (F) ln(-0.06, -0.4, -0.06, 0.12, 0.03, '#ffffff'); },
      trident: () => { stick(0.04, 0.6, 0.04, -1.2, 0.06, c0 ? c : C('gd')); for (const x of [-0.16, 0.04, 0.24]) stick(x, -1.1, x, -1.5, 0.05, c0 ? c : C('gd')); stick(-0.16, -1.1, 0.24, -1.1, 0.05, c0 ? c : C('gd')); },
      bucket: () => { g.beginPath(); g.arc(0.06, 0.12, 0.26, Math.PI, 0); g.lineWidth = 0.03; g.strokeStyle = '#333'; g.stroke(); el(0.06, 0.4, 0.28, 0.26); fs(c0 ? c : C('o')); if (!c0 && F) { dot(-0.04, 0.36, 0.04, '#2a1a10'); dot(0.16, 0.36, 0.04, '#2a1a10'); } },
      lantern: () => { ln(0.04, 0, 0.04, 0.2, 0.02, '#333'); g.beginPath(); g.roundRect(-0.12, 0.2, 0.32, 0.42, 0.08); fs(c0 ? c : C('r')); if (F) dot(0.04, 0.41, 0.07, '#fff3a8'); },
      bouquet: () => { pl([[-0.06, 0.2], [0.14, 0.2], [0.3, -0.3], [-0.22, -0.3]]); fs(C('g')); for (const [x, y, q] of [[-0.14, -0.38, 'pk'], [0.06, -0.48, 'r'], [0.26, -0.38, 'y'], [0.06, -0.3, 'w']]) { el(x, y, 0.12, 0.12); fs(C(q), 0.025); } },
      hammer: () => { stick(0.04, 0.3, 0.14, -0.8, 0.06, W); g.save(); g.translate(0.15, -0.85); g.rotate(0.1); rc(-0.28, -0.16, 0.56, 0.3); fs(c0 ? c : Sv); g.restore(); },
      wrench: () => { stick(0.04, 0.2, 0.14, -0.7, 0.08, Sv); g.beginPath(); g.arc(0.16, -0.82, 0.15, -0.6, 3.7); g.lineWidth = 0.08; g.strokeStyle = dk(Sv); g.stroke(); },
      racket: () => { stick(0.04, 0.2, 0.12, -0.4, 0.05, c); el(0.18, -0.82, 0.26, 0.36, 0.15); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill(); g.lineWidth = 0.06; g.strokeStyle = c; g.stroke(); },
      ball: () => { el(0.08, 0.34, 0.26, 0.26); fs(c0 ? c : '#ffffff'); g.beginPath(); g.arc(0.08, 0.34, 0.26, 0.4, 2.2); g.lineWidth = 0.025; g.strokeStyle = dk(c); g.stroke(); el(0.08, 0.34, 0.09, 0.09); g.stroke(); },
      bat: () => { stick(0.02, 0.2, 0.32, -1.0, 0.11, c0 ? c : C('be')); },
      mic: () => { stick(0.03, 0.1, 0.08, -0.34, 0.07, '#333333'); el(0.1, -0.46, 0.12, 0.12); fs(Sv); },
      torch: () => { stick(0.03, 0.2, 0.08, -0.4, 0.07, W); pl([[-0.06, -0.4], [0.08, -0.86], [0.24, -0.4]]); fs(C('o')); },
      scythe: () => { stick(0.04, 0.6, 0.04, -1.3, 0.06, W); g.beginPath(); g.moveTo(0.04, -1.3); g.quadraticCurveTo(0.6, -1.4, 0.76, -0.86); g.quadraticCurveTo(0.5, -1.16, 0.04, -1.16); fs(Sv); },
      pick: () => { stick(0.04, 0.3, 0.12, -0.9, 0.06, W); g.beginPath(); g.moveTo(-0.3, -0.72); g.quadraticCurveTo(0.12, -1.12, 0.56, -0.72); g.quadraticCurveTo(0.12, -0.94, -0.3, -0.72); fs(Sv); },
      pan: () => { stick(0.04, 0.1, 0.1, -0.4, 0.06, '#333333'); el(0.14, -0.66, 0.3, 0.28); fs('#44464e'); },
      brush: () => { stick(0.03, 0.1, 0.14, -0.6, 0.05, W); pl([[0.08, -0.6], [0.22, -0.6], [0.2, -0.86]]); fs(c0 ? c : C('r')); },
      gift: () => { rc(-0.18, 0.12, 0.5, 0.46); fs(c0 ? c : C('r')); g.fillStyle = c2; g.fillRect(0.03, 0.12, 0.08, 0.46); g.fillRect(-0.18, 0.31, 0.5, 0.08); },
      bow: () => { g.beginPath(); g.arc(-0.2, -0.3, 0.7, -1.0, 1.0); g.lineWidth = 0.08; g.strokeStyle = dk(W); g.stroke(); g.lineWidth = 0.045; g.strokeStyle = W; g.stroke(); ln(0.18, -0.89, 0.18, 0.29, 0.015, '#eeeeee'); },
      pom: () => { for (let i = 0; i < 9; i++) { el(0.04 + Math.cos(i * 0.7) * 0.17, 0.1 + Math.sin(i * 0.7) * 0.17, 0.12, 0.12); fs(c0 ? c : C('y'), 0.02); } },
      umbrella: () => { stick(0.04, 0.2, 0.04, -1.0, 0.045, '#555555'); g.beginPath(); g.arc(0.04, -1.0, 0.66, Math.PI, 0); g.closePath(); fs(c0 ? c : C('y')); },
      camera: () => { g.beginPath(); g.roundRect(-0.2, -0.1, 0.5, 0.36, 0.06); fs('#3a3a44'); if (F) { el(0.05, 0.08, 0.11, 0.11); fs('#bfe4f5', 0.03); } },
      flask: () => { pl([[-0.02, -0.5], [0.12, -0.5], [0.12, -0.26], [0.3, 0.06], [-0.2, 0.06], [-0.02, -0.26]]); fs('rgba(255,255,255,.5)', 0.03); pl([[0.2, -0.1], [0.3, 0.06], [-0.2, 0.06], [-0.1, -0.1]]); g.fillStyle = c0 ? c : C('li'); g.fill(); },
      lens: () => { stick(0.04, 0.1, 0.12, -0.3, 0.06, '#333333'); el(0.18, -0.54, 0.24, 0.24); g.fillStyle = 'rgba(190,225,255,.4)'; g.fill(); g.lineWidth = 0.06; g.strokeStyle = '#333333'; g.stroke(); },
      cup: () => { rc(-0.1, -0.3, 0.32, 0.36); fs(c0 ? c : '#ffffff'); g.beginPath(); g.arc(0.24, -0.12, 0.09, -1.4, 1.4); g.lineWidth = 0.035; g.strokeStyle = '#888'; g.stroke(); },
      carrot: () => { pl([[-0.04, -0.5], [0.2, -0.5], [0.08, 0.2]]); fs(C('o')); pl([[0.0, -0.5], [0.08, -0.76], [0.16, -0.5]]); fs(C('g'), 0.025); },
      shield: () => { g.beginPath(); g.moveTo(-0.3, -0.3); g.lineTo(0.36, -0.3); g.quadraticCurveTo(0.36, 0.3, 0.03, 0.5); g.quadraticCurveTo(-0.3, 0.3, -0.3, -0.3); fs(c0 ? c : C('b')); if (F) star(0.03, 0.02, 0.14, c2); else ln(-0.14, 0.0, 0.2, 0.0, 0.06, dk(c0 ? c : C('b'))); },
      glove: () => { el(0.04, 0.02, 0.24, 0.24); fs(c0 ? c : C('r')); },
      axe: () => { stick(0.04, 0.4, 0.12, -0.9, 0.06, W); g.beginPath(); g.moveTo(0.1, -0.9); g.quadraticCurveTo(0.56, -1.0, 0.56, -0.5); g.quadraticCurveTo(0.3, -0.66, 0.1, -0.6); fs(Sv); },
      sparkler: () => { stick(0.03, 0.1, 0.16, -0.6, 0.025, '#888888'); star(0.18, -0.7, 0.2, C('y')); }
    }; (T[k] || (() => {}))(); }

  function paint(X, w, ph) { g = X.g; const p = s => s ? s.split(':') : null, acc = (w.acc || []).map(p), is = (a, list) => list.includes(a[0]);
    const BH = ['cape', 'wings', 'pack'], NK = ['scarf', 'bowtie', 'beads', 'bell', 'lei', 'medal', 'ruff'];
    const hands = () => { if (w.hand) { g.save(); hand(X, p(w.hand)); g.restore(); } if (w.hand2) { g.save(); hand({ ...X, m: -X.m }, p(w.hand2)); g.restore(); } };
    if (ph === 'behind' && !X.back) { if (X.side) g.translate(-0.22, 0); acc.filter(a => is(a, BH)).forEach(a => behind(X, a)); }
    if (ph === 'behind' && X.back) hands();   // seen from behind, held things sit in front of the cat: body, arms and clothes cover them
    if (ph === 'legs') { const wide = w.bot && w.bot.startsWith('wide'); if (wide && w.shoes) shoes(X, p(w.shoes)); if (w.bot) bottom(X, p(w.bot), 'legs'); if (!wide && w.shoes) shoes(X, p(w.shoes)); }
    if (ph === 'body') { if (w.bot) { bottom(X, p(w.bot), 'hip'); bottom(X, p(w.bot), 'under'); } if (w.top) { g.save(); top(X, p(w.top)); g.restore(); } acc.filter(a => a[0] === 'gloves').forEach(a => { for (const s of [-1, 1]) X.A(s, () => { X.P.paw(s)(); fs(C(a[1] || 'k')); }); }); if (w.bot) bottom(X, p(w.bot), 'skirt');
      if (X.back) acc.filter(a => is(a, BH)).forEach(a => behind(X, a)); acc.forEach(a => packStraps(X, a)); acc.filter(a => is(a, NK)).forEach(a => neck(X, a));
      if (!X.back) hands(); }
    if (ph === 'front' && !X.back) hands();   // held things pass in front of the head and hat
    if (ph === 'head') { if (w.hat) hat(X, p(w.hat)); if (!X.back) { if (X.side) { g.translate(X.fx, 0); g.scale(X.fk, 1); } acc.filter(a => !is(a, BH) && !is(a, NK)).forEach(a => face(X, a)); } }
  }

  // id|이름|hat|top|bot|shoes|acc,acc|hand|hand2
  const G = [['trad', '전통의상', `
hanbok_dopo|한복 도포와 갓|gat|robe:sk:w:sash-n|wide:w|shoe:k||fan
hanbok_chima|한복 치마저고리|band:r:y:bow|robe:y:r:short|skirt:r::long:under|shoe:w||
hanbok_king|임금 곤룡포|flat:k:k:sailor|robe:r:gd:belt-gd:star|wide:r|boot:k||
hanbok_queen|왕비 당의|jokduri|robe:g:gd:mid|skirt:n::long:under|shoe:w|beads:gd|
hanbok_bride|전통 혼례 신부|jokduri|robe:g:r:rainbow:mid|skirt:r::long:under|shoe:r|paint:r|
hanbok_groom|전통 혼례 신랑|flat:k:k:sailor|robe:n:r:belt-r|wide:n|boot:k||
hanbok_seonbi|선비|gat|robe:w:k:sash-k|wide:w|shoe:k||book:n
hanbok_saekdong|색동저고리|band:r:y:bow|robe:y:r:rainbow:short|skirt:pk::long:under|shoe:w||
hanbok_mugwan|무관 (구군복)|wide:k:r:cowboy|robe:n:r:belt-r|wide:n|boot:k||sword
hanbok_farmer|농악 풍물패|band:w:w:flower|robe:w:b:dsash-r:sash-y|wide:w|shoe:w||
hanbok_haenyeo|해녀|band:w::goggles|long:k|pants:k|shoe:k||bucket:o
kimono|기모노|band:pk:y:flower|robe:pk:w:sash-r:flower|skirt:pk:w:long:flower|sandal:r||fan:r
yukata|유카타|band:w:y:flower|robe:in:w:sash-y:dots|skirt:in:w:long:dots|sandal:br||lantern
samurai|사무라이|helmet:k:gd:viking|armor:r:k:belt-k|wide:k|sandal:br||sword
ninja|닌자|hood:k::open|long:k:k:belt-r|pants:k|shoe:k|mask:k|sword
miko|무녀|band:r::bow|robe:w:r|wide:r|sandal:r||wand
happi|마쓰리 핫피|band:w::bandana|jacket:b:w:sash-w|shorts:w|sandal:br||fan
hanfu|한푸|band:pk:y:flower|robe:sk:w:sash-pk|skirt:w::long|shoe:w||fan:pk
qipao|치파오|band:r:y:flower|dress:r:gd:btn:gold||shoe:r||fan:gd
kungfu|쿵후 도복|flat:k:r:sailor|long:k:w:btn:cuff|pants:k|shoe:k||
emperor|황제 용포|crown|robe:y:r:belt-r:star|wide:y|boot:k||
aodai|아오자이|wide:be::nonla|coat:w:w|pants:w|sandal:br||bouquet
sari|사리|band:gd:r:flower|dress:o:gd:dsash-gd:long||sandal:gd|beads:gd|
kurta|쿠르타와 터번|turban:o:gd|long:cr:o:btn:gold|pants:w|sandal:br||
thai|태국 전통 무용복|cone:gd:r:gnome|dress:gd:r:sash-r:glitter||sandal:gd|beads:gd|
kilt|스코틀랜드 킬트|beret:dg|jacket:k:w:btn|skirt:r:dg:plaid|boot:k||
lederhosen|레더호젠|bucket:dg:r|tee:w:w:plaid|shorts:br|boot:br||cup
dirndl|디른들|band:r:y:flower|dress:g:w:apron-w:vneck||shoe:k||cup
flamenco|플라멩코|band:r:y:flower|dress:r:k:dots:long||shoe:k||fan:k
mariachi|마리아치|wide:k:gd:sombrero|jacket:k:w:btn:gold|pants:k:gd:side|boot:k|stache,bowtie:r|
poncho|판초|wide:be:r:sombrero|poncho:r:y|pants:br|sandal:br||
cowboy|카우보이|wide:br:k:cowboy|long:r:w:plaid|pants:de|boot:br|scarf:r|
hula|훌라|band:pk:y:flower|tank:co|skirt:li::grass|sandal:br|lei|
dashiki|다시키|fez:g|long:o:g:diamond|pants:g|sandal:br|beads:gd|
pharaoh|파라오|turban:gd:b|tank:w:gd:belt-gd|skirt:w|sandal:gd|beads:b|staff:gd
toga|로마 토가|band:g::leaf|robe:w:r:dsash-r|skirt:w::long|sandal:br||
gladiator|검투사|helmet:s:r:plume|armor:br:s:belt|skirt:r|sandal:br||sword|shield:r
viking|바이킹|helmet:s:gd:viking|long:br:be:belt|pants:d|boot:br||axe
russia|우샨카와 털 코트|ushanka:br:be|coat:r:w:fur|pants:k|boot:k||
dutch|네덜란드 전통복|nurse|dress:b:w:apron-w||shoe:y||bouquet
french|베레모 파리지앵|beret:r|long:w:n:stripes|pants:k|shoe:k|scarf:r|bat:be
deel|몽골 델|cone:r:gd:gnome|robe:b:o:sash-o|wide:b|boot:br||
turkey|페즈와 조끼|fez:r|jacket:r:w:btn:gold|wide:b|shoe:k|stache|
thobe|토브와 케피예|hood:w::open|coat:w:w|pants:w|sandal:br||
parka|이누이트 파카|hood:br:w:open|coat:br:w:fur|pants:br|boot:be||fish
peru|안데스 추요|ushanka:r:y|poncho:r:b|pants:k|sandal:br||
`], ['job', '직업', `
chef|요리사|chef|long:w:w:btn|pants:k:w:plaid|shoe:k|scarf:r|pan
police|경찰|flat:n:k|long:n:w:badge:belt-k:tie-k|pants:n|shoe:k||
fire|소방관|helmet:r:y:hard|coat:y:d:stripes|pants:y|boot:k||axe
doctor|의사|band:w::lamp|coat:w:sk|pants:sk|shoe:w|beads:e|book:w
nurse|간호사|nurse|dress:w:r:cross||shoe:w||
surgeon|수술복|beanie:mi:mi:nopom|tee:mi:mi:vneck|pants:mi|shoe:w|medmask|
astronaut|우주비행사|helmet:w:w:space|long:w:r:badge:belt-e|pants:w|boot:w||flag:b
pilot|조종사|flat:n:gd|jacket:n:w:tie-k:badge|pants:n|shoe:k|shades|
captain|선장|flat:w:n|jacket:w:n:btn:gold|pants:w|shoe:k||lens
sailor|수병|flat:w:b:sailor|long:w:b:sailor|pants:b|shoe:k||
farmer|농부|wide:be:br:straw|tee:r:w:plaid|pants:de|boot:br||carrot
builder|건설 작업자|helmet:y:y:hard|tee:o:y:stripes|pants:de|boot:br||hammer
mechanic|정비사|cap:b|overall:b:e|pants:b|boot:k||wrench
scientist|과학자|band:d::goggles|coat:w:b|pants:d|shoe:k|glasses|flask
detective|탐정|bucket:br:k|coat:be:w:belt-br|pants:br|shoe:br||lens
painter|화가|beret:k|long:w:b:stripes:apron-be|pants:d|shoe:k||brush
barista|바리스타|cap:k|tee:w:w:apron-br|pants:k|shoe:k||cup
baker|제빵사|chef|tee:w:w:apron-pk|pants:be|shoe:w||bat:be
teacher|선생님||long:mi:w:collar|skirt:n|shoe:k|glasses|book:g
student|교복 (바지)||jacket:n:w:tie-r:badge|pants:e:n:plaid|shoe:k|pack:br|
schoolgirl|교복 (치마)|band:r::bow|jacket:n:w:tie-r|skirt:e:n:plaid|shoe:k|pack:r|
judge|판사 법복|wig:w:w:long|robe:k:w|skirt:k::long|shoe:k||hammer:br
office|회사원 정장||jacket:n:w:tie-r|pants:n|shoe:k|glasses|cup
postman|집배원|flat:b:r|long:b:w:badge:collar|pants:b|shoe:k|pack:br|book:w
rider|배달 라이더|helmet:r:w|jacket:k:r:zip|pants:k|boot:k|pack:t|gift:be:br
miner|광부|helmet:y:y:miner|overall:de:e|pants:de|boot:k||pick
fisher|낚시꾼|bucket:kh|tank:kh:kh:pocket|pants:ol|boot:dg||fish
gardener|정원사|wide:be:g:straw|tee:w:g:apron-g|pants:be|boot:dg||bouquet
photo|사진가|cap:k:k:back|jacket:kh:w:pocket|pants:d|shoe:k||camera
rocker|록스타|wig:k::long|jacket:k:r:btn|pants:k|boot:k|shades|mic
dj|디제이|band:r::phones|long:k:li:bolt|pants:k|shoe:w|shades|
idol|아이돌|band:pk::bow|dress:pk:w:glitter:heart||boot:w||mic
ballerina|발레리나|tiara|tank:pk|skirt:pk:w:tutu|shoe:pk||
maid|메이드|band:w::frill|dress:k:w:apron-w:collar||shoe:k||cup
butler|집사||jacket:k:w:btn|pants:k|shoe:k|bowtie:k,monocle|cup
magician|마술사|top:k:r|jacket:k:w:btn|pants:k|shoe:k|cape:k:r,bowtie:r|wand:w
clown|광대|wig:r::afro|long:y:r:dots|wide:b|shoe:r|ruff:w,nose|balloon:b
ringmaster|서커스 단장|top:k:gd|jacket:r:w:btn:gold|pants:w|boot:k|stache,bowtie:k|cane:k
lifeguard|인명 구조원|cap:r:w|tank:r:w:cross|shorts:r|sandal:y|beads:y|ball:o
soldier|군인|helmet:ol:ol|long:ol:kh:pocket:belt|pants:ol|boot:k||
conductor|기관사|flat:n:r|jacket:n:w:btn:gold|pants:n|shoe:k||flag:g
racer|레이서|helmet:r:w|long:r:w:zip:logo|pants:r:w:side|boot:k||
`], ['fantasy', '판타지', `
knight|기사|helmet:s:s:plume|armor:s:e:belt|pants:d|boot:d||sword|shield:b
paladin|성기사|helmet:gd:w:plume|armor:gd:w:belt|pants:w|boot:gd|cape:w:b|hammer:gd|shield:w
wizard|마법사|cone:p:gd:wiz|robe:p:gd:sash-gd:longrobe||shoe:br|beard|staff
archer|엘프 궁수|cone:g:br:elf|tee:g:br:belt|pants:br|boot:br|pack:br|bow
fighter|떠돌이 격투가|band:r::bandana|robe:w:w:belt-k|wide:w|||glove:r|glove:r
rogue|도적|hood:d::open|long:d:k:belt|pants:k|boot:k|mask:k|sword
cleric|성직자|flat:w:gd:sailor|robe:w:gd:sash-gd:longrobe||shoe:w|medal:gd|staff:gd
bard|음유시인|wide:g:r:cowboy|jacket:g:y:btn:gold|pants:br|boot:br||mic
pirate_cap|해적 선장|tricorn|coat:r:w:btn:gold:belt|pants:k|boot:k|patch|sword
pirate|해적 선원|band:r::bandana|tee:w:r:stripes|shorts:k|boot:br|patch|
dragon_knight|용기사|helmet:k:r:viking|armor:k:m:belt|pants:k|boot:k|wings:m:dragon|trident:s
demon_king|마왕|band:m::horns|robe:k:p:sash-p:longrobe||boot:k|cape:k:p|staff:p
angel|천사|band:y::halo|robe:w:gd:sash-gd:longrobe||sandal:gd|wings:w:angel|
fairy|요정|band:pk:y:flower|dress:li:w:glitter||shoe:li|wings:sk:fairy|wand
mermaid|인어 공주|tiara|tank:v|skirt:t:mi:long:dots||beads:w|trident
space_monk|우주 수도승|hood:br::open|robe:be:br:sash-br:longrobe||boot:br||sword:sk
robot|로봇|helmet:s:e:robot|armor:s:e:belt-r|pants:e|boot:d||wrench
alien|외계인|hood:li:pk:ant|long:li:w:belly|pants:li|shoe:li||
steampunk|스팀펑크 발명가|top:br:gd|jacket:br:cr:btn:gold|pants:d|boot:br|monocle|wrench
king|왕|crown|robe:r:w:fur:belt-gd|wide:r|boot:k|cape:r:w,beard:be|staff:gd
queen|여왕|crown|dress:p:gd:long:vneck||shoe:gd|cape:p:w,beads:gd|
prince|왕자|tiara|jacket:w:b:btn:gold:dsash-b|pants:w|boot:k||sword
jester|궁정 광대|jester:r:y|long:r:y:diamond|pants:y|shoe:r|ruff:w|
alchemist|연금술사|band:br::goggles|coat:dg:be:belt|pants:br|boot:br|pack:br|flask:p
monster_hunter|괴수 사냥꾼|helmet:br:be:viking|armor:br:be:belt|pants:d|boot:br||hammer:e
explorer|유적 탐험가|wide:kh:br:cowboy|long:kh:w:pocket|pants:br|boot:br|pack:br|torch
`], ['xmas', '크리스마스·겨울', `
santa|산타|santa:r|coat:r:w:fur:belt-k|pants:r|boot:k|beard|gift
mrs_santa|산타 원피스|santa:r|dress:r:w:fur:belt-k||boot:k||candy
elf|산타 요정|cone:g:r:elf|tee:g:r:belt-r:collar|pants:r:w:stripes|shoe:g|bell|gift:g:r
reindeer|루돌프|band:br::antler|long:br:be:belly|pants:br|boot:k|nose,bell|
snowman|눈사람|top:k:r|long:w:w:btn|pants:w|boot:k|scarf:r,nose:o|broom
gingerbread|진저브레드 쿠키||long:br:w:icing:btn|pants:br|shoe:br|bowtie:r|candy
tree|크리스마스 트리|cone:dg:r:tree|dress:dg:r:dots||boot:br||gift:y:r
nutcracker|호두까기 인형|flat:k:gd:tall|jacket:r:w:btn:gold:belt-k|pants:w|boot:k|stache|sword
choir|성가대|band:y::halo|robe:w:r:longrobe||shoe:k|scarf:r|book:r
sweater|못난이 스웨터|beanie:g:r|long:r:g:snow:stripes|pants:de|boot:br||cup:r
puffer|겨울 패딩|beanie:n:w|long:n:n:zip:stripes|pants:k|boot:br|scarf:y|
skier|스키어|beanie:r:w|jacket:sk:w:zip|pants:n|boot:k|shades|staff:r
skater|피겨 스케이터|tiara|dress:sk:w:glitter||boot:w||
earmuff|귀마개와 코트|band:pk::phones|coat:cr:w:btn|pants:br|boot:br|scarf:pk|cup
snow_princess|눈의 공주|tiara|dress:sk:w:long:glitter:snow||shoe:w|cape:sk:w|wand:w
`], ['halloween', '할로윈', `
witch|마녀|cone:k:p:witch|dress:k:p:belt-p||boot:k||broom
vampire|뱀파이어|wig:k|jacket:k:r:btn|pants:k|shoe:k|cape:k:r,bowtie:r|
pumpkin|호박|pumpkin|long:o:k:face|pants:dg|shoe:dg||bucket
ghost|유령|hood:w::open|robe:w:w:longrobe||||lantern:sk
skeleton|해골|hood:k::open|long:k:w:ribs|pants:k|shoe:k|paint:w|
mummy|미라|hood:cr::open|long:cr:be:stripes|pants:cr:be:stripes|shoe:cr||
zombie|좀비|wig:dg::mohawk|tee:ol:m:dots|pants:br|shoe:k|paint:g|
devil|악마|band:r::horns|long:r:k:belt-k|pants:r|boot:k|cape:r:k|trident:r
bat|박쥐|hood:k|long:k:d:belly|pants:k|shoe:k|wings:k:bat|
franken|프랑켄슈타인|wig:k|jacket:d:g:btn|pants:k|boot:k|bolts,paint:k|
werewolf|늑대인간|hood:br:be:bear|tee:r:k:plaid|shorts:de|||
scarecrow|허수아비|wide:be:br:straw|long:o:br:plaid|pants:de:br:dots|boot:br|nose:o,scarf:y|
reaper|사신|hood:k::open|robe:k:d:longrobe||shoe:k||scythe
candycorn|캔디콘|cone:w:o:candy|dress:o:y:stripes||shoe:w||bucket
spider|거미|hood:k:r:ant|long:k:w:web|pants:k|shoe:k||
madsci|미친 과학자|wig:w::afro|coat:w:g:btn|pants:d|boot:k|glasses|flask:g
red_hood|빨간 망토|hood:r::open|dress:w:b:apron-w||shoe:k|cape:r:r|bucket:br
jeoseung|저승사자|gat|robe:k:d:sash-d:longrobe||shoe:k|paint:w|book:k
jiangshi|강시|flat:n:r:sailor|robe:n:r:btn:gold|wide:n|shoe:k|paint:b|
dokkaebi|도깨비|band:y::horns|tank:y:k:dots|shorts:y:k:dots|||bat:br
gumiho|구미호|band:w:pk:bunny|robe:w:r:sash-r|skirt:w::long|shoe:w|paint:r|fan:w
`], ['party', '명절·축제', `
newyear|새해 파티|cone:gd:k:party|jacket:k:w:glitter|pants:k|shoe:k|shades,bowtie:gd|sparkler
birthday|생일|cone:pk:y:party|tee:y:pk:heart|shorts:b|shoe:w||balloon:r|gift:b:y
valentine|발렌타인|band:r::bow|long:pk:r:heart|skirt:r|shoe:r||bouquet
easter|부활절 토끼|band:w:pk:bunny|tee:mi:w:dots|shorts:y|shoe:w|bowtie:pk|bucket:li
stpatrick|성 패트릭|top:g:k:clover|jacket:g:w:btn:gold|pants:g|shoe:k|bowtie:g|cup
liondance|사자춤|hood:r:gd:bear|long:r:y:stripes|pants:r:y:stripes|shoe:k||
samba|삼바 카니발|band:r:y:flower|tank:gd:gd:glitter|skirt:r:y:tutu|sandal:gd|beads:g,wings:o:fairy|
mardigras|가면 무도회|jester:p:g|jacket:p:gd:btn:gold|pants:g|shoe:k|eyemask:gd,beads:gd|
graduate|졸업식|grad:k|robe:k:w:longrobe||shoe:k|medal:b|book:w
groom|신랑||jacket:k:w:btn|pants:k|shoe:k|bowtie:w|
bride|신부|band:w::veil|dress:w:w:long:glitter||shoe:w|beads:w|bouquet
lunar|설빔과 복주머니|band:r:y:bow|robe:pk:b:rainbow|skirt:b::long|shoe:w||gift:r:gd
picnic|벚꽃 소풍|wide:be:pk:straw|dress:w:pk:plaid||shoe:pk||bucket:be
beachfest|여름 해변 축제|wide:be:r:straw|tee:r:y:flower|shorts:b|sandal:y|shades,lei|
`], ['sports', '운동', `
soccer|축구||tee:r:w:num|shorts:w|shoe:k||ball
baseball|야구|cap:n|long:w:n:vstripes:num|pants:w|shoe:k||bat
basketball|농구|band:r::sweat|tank:o:w:num|shorts:o:w:side|shoe:w||ball:o
tennis|테니스|cap:w|tee:w:g:collar|skirt:w|shoe:w||racket:r
taekwondo|태권도|band:b::sweat|robe:w:k:belt-k|wide:w|||
judo|유도||robe:b:b:belt-br|wide:b|||
boxing|권투|band:r::sweat||shorts:r:w:side|boot:r||glove:r|glove:r
swim|수영|beanie:b:b:nopom||shorts:b:w:side||shades|
cycling|사이클|helmet:y:k|tee:y:k:zip:logo|shorts:k|shoe:w|shades|
runner|마라톤|band:li::sweat|tank:li:k:num|shorts:k|shoe:o||
skate|스케이트보드|beanie:k:k:nopom|long:e:k:pocket|shorts:kh|shoe:r||
golf|골프|cap:w:g|tee:g:w:collar|pants:be:br:plaid|shoe:w||staff:s
football|미식축구|helmet:n:w|armor:n:n:num|pants:w|shoe:k||ball:br
hockey|아이스하키|helmet:b:w|long:b:w:num:stripes|pants:k|boot:k||cane:br
cheer|치어리더|band:r::bow|tank:r:w:star|skirt:r:w|shoe:w||pom|pom
fencing|펜싱||long:w:e:zip|pants:w|shoe:w|medmask|sword
gymnast|리듬체조|band:p::bow|tank:p:pk:glitter|shorts:p|||wand:pk
surfer|서퍼|wig:y||shorts:t:w:flower||lei|shield:sk:w
climber|등반가|helmet:o:o|tee:t|pants:d|boot:br|pack:r|pick
gamer|프로게이머|band:k::phones|long:k:p:logo:zip|pants:k|shoe:w|glasses|
`], ['daily', '일상·계절', `
hoodie|후드티|hood:e::open|long:e:w:pocket|pants:de|shoe:w||
denim|청재킷|cap:k|jacket:de:w:btn|pants:k|shoe:w||
tracksuit|트레이닝복||long:r:w:zip:cuff|pants:r:w:side|shoe:w||
pajama|잠옷|cone:sk:w:gnome|long:sk:w:dots|pants:sk:w:dots|||lolli
bathrobe|목욕 가운|turban:w|robe:w:sk:sash-sk|skirt:w|||cup
raincoat|우비|hood:y::open|coat:y:y:btn|pants:b|boot:y||umbrella:r
swimtube|물놀이|wide:be:b:straw||shorts:co:w:dots|sandal:b|shades|ball:y
wintercoat|더플 코트|beanie:m:w|coat:kh:w:btn|pants:d|boot:br|scarf:m|
cardigan|사서|wig:br::bun|long:be:w:btn:vneck|skirt:br|shoe:br|glasses|book:m
punk|펑크|wig:pk::mohawk|jacket:k:w:btn|pants:r:k:plaid|boot:k|beads:s|
hiphop|힙합|cap:r:r:back|tee:w:k:logo|pants:k|shoe:w|beads:gd,shades|mic
preppy|프레피|beret:n|long:cr:m:diamond:collar|pants:be|shoe:br|bowtie:m,glasses|book:n
kidoverall|멜빵바지 꼬마|cap:y|overall:de:y|pants:de|shoe:r||lolli
sundress|여름 원피스|wide:be:y:straw|dress:y:w:dots||sandal:w||bouquet
officelady|오피스룩||jacket:be:w:btn|skirt:k|shoe:k|beads:w|cup
turtleneck|검은 터틀넥||long:k|pants:de|shoe:w|glasses|
camper|캠핑|bucket:ol|tank:ol:kh:pocket|pants:kh|boot:br|pack:o|lantern:y
homecook|집밥 요리|band:w::bandana|tee:y:w:apron-r|pants:de|||pan
tourist|관광객|cap:w:b|tee:t:y:flower|shorts:kh|sandal:br|pack:b,shades|camera
grandma|할머니|wig:e::bun|long:v:w:btn|skirt:d::long|shoe:br|glasses,beads:w|cane:br
grandpa|할아버지|beret:e|long:w:g:diamond:collar|pants:br|shoe:br|stache:e,glasses|cane:br
baby|아기|hood:w::open|tee:sk:w:logo|shorts:w|||lolli:r
gym|헬스|band:k::sweat|tank:k:li:logo|shorts:e|shoe:li||cup:li
kpop|무대 의상|wig:v|jacket:w:k:glitter:btn|pants:w|boot:k|beads:s|mic
retro80|80년대 에어로빅|band:pk::sweat|tank:v:y:bolt|shorts:t|boot:pk||
disco|디스코|wig:k::afro|long:w:gd:collar:vneck|wide:gd|shoe:w|shades,beads:gd|
hippie|히피|band:o:y:flower|long:w:w:rainbow|wide:de|sandal:br|glasses:o,beads:g|
goth|고딕|band:k::bow|dress:k:p:collar||boot:k|beads:s|umbrella:k
autumn|가을 트렌치|beret:br|coat:be:w:belt-br:btn|pants:k|boot:br|scarf:o|cup
spring|봄 가디건|band:pk:y:flower|long:mi:w:btn|skirt:w:pk:dots|shoe:w||
`], ['animal', '동물 잠옷', `
bear|곰|hood:br:be:bear|long:br:be:belly|pants:br|shoe:br||
bunny|토끼|hood:w:pk:bunny|long:w:pk:belly|pants:w|shoe:w||carrot
dino|공룡|hood:g:y:dino|long:g:y:belly|pants:g|shoe:g||
frog|개구리|hood:li:w:frog|long:li:w:belly|pants:li|shoe:li||
shark|상어|hood:e:w:fin|long:e:w:belly|pants:e|shoe:e||fish
unicorn|유니콘|hood:w:pk:horn|long:w:pk:rainbow|pants:w|shoe:pk||wand:pk
tiger|호랑이|hood:o:w:bear|long:o:k:stripes|pants:o:k:stripes|shoe:o||
panda|판다|hood:w:k:bear|long:k:w:belly|pants:k|shoe:k||
penguin|펭귄|hood:k:o|long:k:w:belly|pants:k|shoe:o||fish
bee|꿀벌|band:y::ant|long:y:k:stripes|pants:k|shoe:k|wings:w:fairy|
ladybug|무당벌레|band:r::ant|long:r:k:dots|pants:k|shoe:k|wings:r:fairy|
chick|병아리|hood:y:o|long:y:w:belly|pants:y|shoe:o||
cow|젖소|hood:w:pk:bear|long:w:k:dots|pants:w:k:dots|shoe:k|bell:r|
fox|여우|hood:o:w|long:o:w:belly|pants:o|shoe:k||
koala|코알라|hood:e:w:bear|long:e:w:belly|pants:e|shoe:e||
dragon|아기 용|hood:r:y:dino|long:r:y:belly|pants:r|shoe:r|wings:r:dragon|torch
butterfly|나비|band:v::ant|dress:v:pk:glitter||shoe:v|wings:pk:fairy|wand
`], ['racing', '레이싱 수트', `
race_red|레드 두 줄|helmet:r:w:race|long:r:w:cstripe:armband|pants:r:w:side|boot:k|gloves:k|
race_blue|블루 가슴 띠|helmet:b:w:race|long:b:w:chest:num|pants:b:w:side|boot:w|gloves:w|
race_yellow|옐로 옆판|helmet:y:k:race|long:y:k:panel:zip|pants:y:k:side|boot:k|gloves:k|
race_green|그린 사선|helmet:dg:y:race|long:dg:y:slash:armband|pants:dg:y:side|boot:k|gloves:y|
race_white|화이트 레드 소매|helmet:w:r:race|long:w:r:sleeve2:chest:num|pants:w:r:side|boot:r|gloves:r|
race_black|블랙 골드|helmet:k:gd:race|long:k:gd:cstripe:armband|pants:k:gd:side|boot:gd|gloves:gd|
race_orange|오렌지 체커|helmet:o:k:race|long:o:k:check:zip|pants:o:k:side|boot:k|gloves:k|
race_pink|핑크 하트|helmet:pk:w:race|long:pk:w:panel:heart|pants:pk:w:side|boot:w|gloves:w|
race_purple|퍼플 번개|helmet:p:y:race|long:p:y:sleeve2:bolt|pants:p:y:side|boot:k|gloves:k|
race_mint|민트 사선|helmet:t:w:race|long:t:w:slash:num|pants:t:w:side|boot:w|gloves:w|
race_silver|실버 레드 옆판|helmet:s:r:race|long:s:r:panel:armband:zip|pants:s:r:side|boot:r|gloves:k|
race_navy|네이비 스타|helmet:n:r:race|long:n:w:chest:star|pants:n:r:side|boot:r|gloves:w|
`]];
  const sets = [];
  for (const [gid, gko, txt] of G) for (const row of txt.trim().split('\n')) { const f = row.split('|');
    sets.push({ id: f[0], ko: f[1], group: gid, groupKo: gko, hat: f[2] || '', top: f[3] || '', bot: f[4] || '', shoes: f[5] || '', acc: (f[6] || '').split(',').filter(Boolean), hand: f[7] || '', hand2: f[8] || '' }); }
  window.CatWear = { sets, paint, pal: PAL };
})();
