/* Meoworld tower.
 * ?mw=tower: this page is Meoworld's office building, shown in a frame on Meoworld. Same code, same theme
 * and scale settings as the real office, but the server sends the tower's own floors (mwtower.py), and edits
 * (drag, room and floor menus, hide/show) change only the tower. Leaving (city button, Esc on the street) tells the
 * Meoworld page instead of loading Meoworld inside the frame. */
(function () {
  const mw = new URLSearchParams(location.search).get('mw');
  // One server serves both, so the parent page is this origin.
  const parentOrigin = location.origin;
  const WORLD_URL = location.pathname.replace(/[^/]*$/, '') + '../meoworld/#/';   // one server, one tree: /meowffice/ and /meoworld/
  // the door (/) opens the mode this device used last. This page on its own (not in Meoworld's frame) = Meowffice.
  if (window.parent === window) {
    try { const o = JSON.parse(localStorage.getItem('meoworld.opt')) || {}; if (o.mode !== 'office') { o.mode = 'office'; localStorage.setItem('meoworld.opt', JSON.stringify(o)); } } catch { /* private mode */ }
  }
  // ?mw=embed = Meowffice mode of Meoworld (#/meowffice): the floors unchanged; leaving tells the Meoworld page.
  if (mw === 'embed') {
    window.MW_EMBED = true;
    window.mwLeave = (why) => {
      if (window.parent !== window) window.parent.postMessage({ t: 'mw-leave', mw: 'embed', why: why || 'mode' }, parentOrigin);
      else location.href = WORLD_URL;
    };
    return;
  }
  if (mw !== 'tower') return;
  window.MW_TOWER = true;
  document.documentElement.classList.add('mw-tower');
  // only the building is borrowed. No floor shortcuts, no city button, no Meowffice title here — the
  // Meoworld page draws its own "back to the city" button over this frame (meoworld/web app.js #officeback).
  const st = document.createElement('style');
  st.textContent = 'html.mw-tower #floors-btn, html.mw-tower #city-btn, html.mw-tower #fpop { display: none !important; } html.mw-tower .top h1 { visibility: hidden; min-width: 96px; }'
    // behind the building = that city's Meoworld map. The frame is see-through and its own street backdrop is off; the Meoworld page draws the map under it.
    + ' html.mw-tower .city-cv { display: none !important; } html.mw-tower.city-bg #city { background: transparent !important; } html.mw-tower, html.mw-tower body { background: transparent !important; }'
    // in Meoworld the animals are cats only, and the look (animals, city, weather, backdrop, app icon) is not set from here.
    + ' html.mw-tower #settings-body fieldset:is(' + ['species', 'ctheme', 'wx', 'appicon', 'cbg', 'tilt', 'city'].map((n) => ':has(input[name=' + n + '])').join(',') + ') { display: none !important; }';
  document.head.appendChild(st);
  const f = window.fetch.bind(window);
  window.fetch = (u, o) => (typeof u === 'string' && /^\/?api\/office(\/edit)?$/.test(u) ? f(u + '?mw=tower', o) : f(u, o));
  // The settings sheet must come in front of Meoworld's messenger, which floats over this frame: tell the page when it opens and closes.
  addEventListener('DOMContentLoaded', () => {
    const st = document.getElementById('settings'); if (!st || window.parent === window) return;
    const say = () => window.parent.postMessage({ t: 'mw-sheet', on: !st.hidden }, parentOrigin);
    new MutationObserver(say).observe(st, { attributes: true, attributeFilter: ['hidden'] });
  });
  window.mwLeave = () => {
    if (window.parent !== window) window.parent.postMessage({ t: 'mw-leave' }, parentOrigin);
    else location.href = WORLD_URL;
  };
})();
