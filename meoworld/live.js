// The real agents: who is on comes from the Meowffice of this server
// (/api/office, through this server's /api/mw/office). Loaded right after data.js, before the map is built, so the
// first read is synchronous (one small local request); after that it refreshes every 5 s.
// Only on/off, asks, tool and the last line come from the Meowffice. Where an agent is and what it does in the world
// (work / nap / play / sleep) is the world's own (an agent that is off may still play outside, one that is on
// may nap). In Meowffice mode the tower floors place them as 0.4.x does.
// Roaming: every 3–5 h (the length itself random) each agent either stays or moves to another city, at random.
// It is worked out from the agent's id and the clock, so every device and every reload shows the same world.
// Gather / scatter (, shared through /api/mw/world): "gather" puts everyone in one city; "scatter" goes back to roaming.
(function () {
  const pick = (v) => (v && typeof v === 'object' ? v[LANG] || v.en || v.ko || Object.values(v)[0] : v) || '';
  const H = (t) => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };   // 0..1, fixed per text
  const HOUR = 3600e3, E0 = Date.UTC(2026, 11, 21), STAY = 0.5;
  const WSTATES = ['work', 'work', 'nap', 'play', 'sleep'];
  const cities = () => CITIES.filter((c) => c.map && c.map.marks && c.map.marks.some((m) => m[1] !== 'hq'));
  const markIn = (cid, seed) => { const ms = CITIES.find((c) => c.id === cid).map.marks.filter((m) => m[1] !== 'hq'); return ms[Math.floor(H(seed) * ms.length)][0]; };
  const fixed = (a) => a.kind === 'npc' || a.at === '냥피스 타워';   // the concierge and the office manager stay in the tower
  let world = { mode: 'scatter' };

  // The office manager lives in the tower, with the concierge.
  // Where the agent starts (step 0): its sample place, or one from its id.
  function start(a) {
    if (a.state === 'trip' && a.trip) return { city: a.trip, at: markIn(a.trip, a.id + '/trip'), state: 'play' };
    if (a.city && a.at) return { city: a.city, at: a.at, state: a.state || 'work' };
    const cs = cities(), c = cs[Math.floor(H(a.id + '/c0') * cs.length)];
    return { city: c.id, at: markIn(c.id, a.id + '/m0'), state: WSTATES[Math.floor(H(a.id + '/s0') * WSTATES.length)] };
  }
  // Walk the agent's steps from E0 up to now (kept per agent, so each check only adds the new steps).
  function roam(a, now) {
    const r = a._roam || (a._roam = { n: 0, t: E0, pos: start(a) });
    const cs = cities();
    for (;;) {
      const len = (3 + 2 * H(a.id + '/len/' + r.n)) * HOUR;
      if (r.t + len > now) break;
      r.t += len; r.n++;
      const k = a.id + '/' + r.n, state = WSTATES[Math.floor(H(k + '/s') * WSTATES.length)];
      if (H(k + '/go') < STAY) { r.pos = { ...r.pos, state }; continue; }   // stays where it is
      const others = cs.filter((c) => c.id !== r.pos.city), c = others[Math.floor(H(k + '/c') * others.length)];
      r.pos = { city: c.id, at: markIn(c.id, k + '/m'), state };
    }
    return r.pos;
  }
  // Put every agent where the world says, now. True when anything moved.
  function settle() {
    const now = Date.now(); let moved = false;
    const g = world.mode === 'gather' && CITIES.some((c) => c.id === world.city) ? world.city : null;
    for (const a of AGENTS) {
      if (fixed(a)) continue;
      const p = roam(a, now), city = g || p.city, at = g ? (g === p.city ? p.at : markIn(g, a.id + '/g')) : p.at;
      if (a.city !== city || a.at !== at || a.state !== p.state) { a.city = city; a.at = at; a.state = p.state; moved = true; }
      delete a.trip;
    }
    return moved;
  }
  let names = {};   // tmux → { name: the harness's own session name, live: harness is up } (api/mw/names)
  function apply(list, first) {
    const real = (list || []).filter((r) => r && r.id && r.kind !== 'shell');
    if (!real.length) return false;
    const seen = new Set();
    for (const r of real) {
      seen.add(r.id);
      let a = AGENTS.find((x) => x.id === r.id);
      if (!a) {
        if (!first) continue;   // a new agent appears on the next page load (the map places everyone once)
        a = { id: r.id, kind: r.kind, look: r.look || {}, color: '#ffd166', role: '' };
        if (r.id === 'office-manager') Object.assign(a, { city: 'seoul', at: '냥피스 타워', state: 'work' });
        AGENTS.push(a);
      }
      const role = pick(r.role).split(/[:：]/)[0].trim(); a.role = role.length > 18 ? role.slice(0, 17) + '…' : role;   // in this page's language
      a.real = true; const hn = names[r.id] || {}; a.name = hn.name || pick(r.name) || r.id; a.live = !!hn.live; a.kind = r.kind || a.kind; if (r.look) a.look = r.look;
      a.on = r.state !== 'sleep'; a.busy = r.state === 'working'; a.asks = !!r.asks; a.tool = r.tool || '';
      a.said = r.said && r.said.text || ''; a.last = r.last || 0; a.fav = !!r.fav; a.model = r.model && r.model.name ? r.model : null;   // model + thinking effort, for the messenger list
    }
    if (first) for (let i = AGENTS.length - 1; i >= 0; i--) if (AGENTS[i].kind !== 'npc' && !seen.has(AGENTS[i].id)) AGENTS.splice(i, 1);   // sample-only agents go
    return true;
  }
  const get = (u) => { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 ? JSON.parse(x.responseText) : null; };
  try { names = get('api/mw/names') || {}; } catch (e) {}
  try { const d = get('api/mw/office'); if (d) window.MeoLive = apply(d.agents, true); } catch (e) { console.warn('live agents', e); }
  try { world = get('api/mw/world') || world; } catch (e) {}
  settle();
  window.MeoNamed = (id, name) => { names[id] = Object.assign(names[id] || { live: true }, { name }); };
  window.MeoWorld = {
    get: () => world,
    set(mode, city) {   // gather to `city`, or scatter; shared with every device through the server
      return fetch('api/mw/world', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, city }) })
        .then((r) => (r.ok ? r.json() : null)).then((w) => { if (w) { world = w; if (settle()) dispatchEvent(new Event('meomove')); dispatchEvent(new Event('meoworld')); } return w; });
    },
  };
  setInterval(() => {
    fetch('api/mw/names', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((n) => { if (n) names = n; }).catch(() => {})
      .then(() => fetch('api/mw/office', { cache: 'no-store' })).then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && apply(d.agents, false)) dispatchEvent(new Event('meoagents')); }).catch(() => {});
    fetch('api/mw/world', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((w) => {
      const changed = w && JSON.stringify(w) !== JSON.stringify(world); if (w) world = w;
      if (settle()) dispatchEvent(new Event('meomove'));
      if (changed) dispatchEvent(new Event('meoworld'));
    }).catch(() => {});
  }, 5000);
})();
