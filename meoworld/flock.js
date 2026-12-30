// Gather / scatter buttons ("모여라냥~, 해산~냥~ … 각 나라별 언어로 귀여운 svg폰트"). The label is drawn as SVG
// letters (Galmuri11 bold, thick outline, each letter hopping in turn) in the page language. Gather sends everyone to one
// city — the open city, or on the globe the chosen city (the tower city when none is chosen); scatter sends them back
// to roaming. Shared with every device through live.js → /api/mw/world.
(function () {
  const L = {
    gather: { ko: '모여라냥~', en: "Gather 'round, meow~", ja: 'あつまれニャ〜', es: '¡A juntarse, miau~!' },
    scatter: { ko: '해산~냥~', en: 'Scatter, meow~', ja: 'かいさんニャ〜', es: '¡A dispersarse, miau~!' },
  };
  const LOOK = { gather: { bg: '#ff9ec4', hi: '#ffd1e4' }, scatter: { bg: '#7fe0c4', hi: '#c6f7e7' } };
  const FONT = '700 20px Galmuri11', ESC = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const mc = document.createElement('canvas').getContext('2d');
  const el = document.getElementById('flock');

  // One button as an SVG: a pill with cat ears and a paw, then the letters one by one.
  function svg(kind, sub) {
    const text = L[kind][LANG] || L[kind].ko, lk = LOOK[kind];
    mc.font = FONT;
    const chars = [...text], ws = chars.map((ch) => mc.measureText(ch).width), tw = ws.reduce((p, q) => p + q, 0);
    const padL = 44, padR = 18, w = Math.ceil(padL + tw + padR), h = sub ? 58 : 48, y0 = 10;
    let x = padL, letters = '';
    chars.forEach((ch, i) => {
      if (ch.trim()) letters += `<text class="fl-ch" x="${(x + ws[i] / 2).toFixed(1)}" y="${y0 + 26}" style="animation-delay:${(i * 0.09).toFixed(2)}s">${ESC(ch)}</text>`;
      x += ws[i];
    });
    return `<svg class="fl-svg" width="${w}" height="${h + y0}" viewBox="0 0 ${w} ${h + y0}" aria-hidden="true">
      <path d="M16 ${y0 + 4} L22 ${y0 - 8} L30 ${y0 + 2} Z M${w - 30} ${y0 + 2} L${w - 22} ${y0 - 8} L${w - 16} ${y0 + 4} Z" fill="${lk.bg}" stroke="#2a1a12" stroke-width="3" stroke-linejoin="round"/>
      <rect x="2" y="${y0}" width="${w - 4}" height="${h - 4}" rx="${(h - 4) / 2}" fill="${lk.bg}" stroke="#2a1a12" stroke-width="3"/>
      <rect x="12" y="${y0 + 5}" width="${w - 40}" height="6" rx="3" fill="${lk.hi}" opacity=".8"/>
      <g fill="#2a1a12" transform="translate(22 ${y0 + 22})"><ellipse cx="0" cy="3" rx="6" ry="5"/><circle cx="-6" cy="-4" r="2.4"/><circle cx="-2" cy="-7" r="2.4"/><circle cx="2.6" cy="-7" r="2.4"/><circle cx="6.4" cy="-4" r="2.4"/></g>
      ${letters}
      ${sub ? `<text class="fl-sub" x="${(padL + tw / 2).toFixed(1)}" y="${y0 + 44}">${ESC(sub)}</text>` : ''}
    </svg>`;
  }
  const cityName = (id) => { const c = CITIES.find((c) => c.id === id); return c ? T(c.ko) : id; };
  let sig = '';
  function render(force) {
    if (!el || !window.MeoWorld) return;
    const w = MeoWorld.get(), inCity = mode === 'city' && cur, target = inCity ? cur.id : (G.sel || TOWER);
    const hide = document.body.classList.contains('instreet') || document.body.classList.contains('intower') || /^#\/(duel|tower)/.test(location.hash);
    const showG = !hide && !(w.mode === 'gather' && w.city === target), showS = !hide && w.mode === 'gather';
    const k = [LANG, target, inCity ? 1 : 0, showG, showS, w.mode, w.city].join('|');
    if (k === sig && !force) return; sig = k;
    el.innerHTML = (showG ? `<button class="fl-btn" data-k="gather" title="${ESC(cityName(target))}">${svg('gather', inCity ? '' : '@' + cityName(target))}</button>` : '')
      + (showS ? `<button class="fl-btn" data-k="scatter" title="${ESC(cityName(w.city))}">${svg('scatter', inCity && w.city === target ? '' : '@' + cityName(w.city))}</button>` : '');
    el.querySelectorAll('.fl-btn').forEach((b) => b.onclick = () => {
      b.classList.add('pop'); b.disabled = true;
      MeoWorld.set(b.dataset.k, b.dataset.k === 'gather' ? target : undefined).finally(() => render(true));
    });
  }
  const again = () => render(true);
  (document.fonts ? document.fonts.load(FONT, '모여라냥あ') : Promise.resolve()).then(again, again);
  addEventListener('hashchange', () => setTimeout(again, 0));
  addEventListener('meolang', () => setTimeout(again, 0));
  addEventListener('meoworld', again);
  setInterval(() => render(false), 400);   // follows the city chosen on the globe
})();
