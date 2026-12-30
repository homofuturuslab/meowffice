// Meoworld weather: each city's real weather right now, shown over the landmark scenes and the city map —
// dimmer light under cloud, rain, snow, fog, a flash in a storm. The time of day (day / dawn / dusk / night) stays with street.js;
// MeoWx.sky() greys its sky and hides the sunrise or sunset glow when it rains hard. Settings: OPT.weather (default on).
// Data: /api/mw/weather (the server asks Open-Meteo for the 21 city coordinates, every 15 minutes). Test: window.MeoWxTest = { kind, amt, cloud }.
(() => {
  let DATA = {};
  const on = () => typeof OPT === 'undefined' || OPT.weather !== false;
  const pull = () => on() && fetch('api/mw/weather').then(r => r.ok ? r.json() : {}).then(d => { if (d && typeof d === 'object') DATA = d; }).catch(() => {});
  addEventListener('load', pull); setInterval(pull, 15 * 60 * 1000);   // after app.js has read the settings: nothing is asked when the weather is off
  window.MeoWxPull = pull;
  const AMT = { 51: .25, 53: .35, 55: .45, 56: .3, 57: .45, 61: .45, 63: .7, 65: 1, 66: .5, 67: .9, 80: .5, 81: .75, 82: 1, 71: .35, 73: .65, 75: 1, 77: .4, 85: .6, 86: 1, 95: .9, 96: 1, 99: 1 };
  function of(id) {
    if (window.MeoWxTest) { const t = window.MeoWxTest; return { kind: t.kind || 'clear', amt: t.amt == null ? .7 : t.amt, cloud: t.cloud == null ? .9 : t.cloud, wind: t.wind || 8, gloom: t.kind === 'fog' || ((t.kind === 'rain' || t.kind === 'storm' || t.kind === 'snow') && (t.amt == null ? .7 : t.amt) >= .6) }; }
    const w = DATA[id]; if (!w) return null;
    const c = w.code | 0, cloud = Math.max(0, Math.min(1, (w.cloud || 0) / 100));
    const kind = c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 51 ? 'rain' : c === 45 || c === 48 ? 'fog' : cloud > .55 || c === 3 ? 'cloud' : 'clear';
    const amt = AMT[c] || 0;
    return { kind, amt, cloud: kind === 'clear' ? cloud : Math.max(cloud, kind === 'cloud' ? .6 : .85), wind: w.wind || 0, gloom: kind === 'fog' || amt >= .6 };
  }
  const hx = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mixc = (a, b, k) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  // sky colours for the scene: grey with cloud; no sunrise / sunset colours when it pours or the fog is in
  function sky(pair, tod, w) {
    if (!w || w.kind === 'clear') return pair;
    const n = tod === 'night', grey = n ? ['#14182a', '#262c40'] : tod === 'day' ? ['#7f8a99', '#b4bcc6'] : ['#59606e', '#8f97a3'];
    const k = w.gloom ? .92 : Math.min(.8, w.cloud * .55 + w.amt * .3);
    return [mixc(pair[0], grey[0], k), mixc(pair[1], grey[1], k)];
  }
  const cv = document.createElement('canvas'); cv.id = 'wxfx'; cv.hidden = true; const g = cv.getContext('2d');
  const rn = (i, k) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 33) return; last = now;
    const m = /^#\/city\/([a-z]+)(\/\d+)?/.exec(location.hash), b = document.body.classList;
    const w = m && on() && !b.contains('inoffice') && !b.contains('intower') && !b.contains('induel') ? of(m[1]) : null;
    if (!w || w.kind === 'clear') { if (!cv.hidden) cv.hidden = true; return; }
    if (!cv.parentNode) document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    cv.hidden = false; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const map = !m[2], K = map ? .6 : 1, t = now / 1000, wet = w.kind === 'rain' || w.kind === 'storm';
    // light: a little darker under cloud, more in rain; snow and fog lift it to a pale grey instead
    const dim = (w.cloud * .1 + (wet ? w.amt * .2 : 0)) * K; if (dim > .01) { g.fillStyle = `rgba(40,48,66,${dim.toFixed(3)})`; g.fillRect(0, 0, W, H); }
    if (w.kind === 'snow') { g.fillStyle = `rgba(226,232,242,${(.06 + w.amt * .1) * K})`; g.fillRect(0, 0, W, H); }
    if (w.kind === 'fog') {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(214,220,226,${.5 * K})`); gr.addColorStop(.6, `rgba(214,220,226,${.38 * K})`); gr.addColorStop(1, `rgba(214,220,226,${.16 * K})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) { const bw = W * (.5 + rn(i, 1) * .5), x = ((rn(i, 2) * (W + bw) + t * (6 + rn(i, 3) * 10)) % (W + bw)) - bw, y = H * (.12 + rn(i, 4) * .6), bh = 40 + rn(i, 5) * 70;
        const q = g.createRadialGradient(x + bw / 2, y, 0, x + bw / 2, y, bw / 2); q.addColorStop(0, `rgba(236,240,244,${.2 * K})`); q.addColorStop(1, 'rgba(236,240,244,0)'); g.save(); g.translate(0, y); g.scale(1, bh / bw); g.translate(0, -y); g.fillStyle = q; g.fillRect(x, y - bw / 2, bw, bw); g.restore(); }
    }
    if (wet) {
      const n = Math.min(520, Math.round(w.amt * W * H / 5200 * K)), sl = .12 + Math.min(.3, w.wind / 90), len = 12 + w.amt * 14, vy = 900 + w.amt * 500;
      g.strokeStyle = `rgba(214,226,244,${.34 + w.amt * .2})`; g.lineWidth = 1.2; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i < n; i++) { const sp = .75 + rn(i, 3) * .5, y = ((rn(i, 2) * (H + 40) + t * vy * sp) % (H + 40)) - 20, x = ((rn(i, 1) * (W + 200) - y * sl + 4000 * W) % (W + 200)) - 100 + y * sl - H * sl * .5;
        g.moveTo(x, y); g.lineTo(x - len * sl * sp, y - len * sp); }
      g.stroke();
      if (w.kind === 'storm') { const p = t % 9.3; if (p < .09 || (p > .22 && p < .3)) { g.fillStyle = 'rgba(240,244,255,.22)'; g.fillRect(0, 0, W, H); } }
    }
    if (w.kind === 'snow') {
      const n = Math.min(420, Math.round((.3 + w.amt * .7) * W * H / 6500 * K));
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < n; i++) { const r = 1 + rn(i, 3) * 2.2, vy = 26 + r * 22, y = ((rn(i, 2) * (H + 20) + t * vy) % (H + 20)) - 10, x = (((rn(i, 1) * W + Math.sin(t * (.5 + rn(i, 4)) + i) * 14 + t * w.wind * .8) % W) + W) % W;
        g.globalAlpha = .55 + rn(i, 5) * .45; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
  }
  requestAnimationFrame(frame);
  window.MeoWx = { of, on, sky, get data() { return DATA; } };
})();
