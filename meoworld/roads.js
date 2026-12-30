// The city map's roads as a network (the cats on the map must walk along the streets, not across the blocks).
// MapRoads(d) takes citymap4 data (d.r = four road classes, flat point lists, d.q units per map pixel) and gives route(x0, y0, x1, y1) → points in map pixels.
(() => {
  function build(d) {
    const k = 1 / d.q, X = [], Y = [], adj = [], cell = new Map(), ck = (a, b) => a * 100003 + b, G = 6, M = 1.5;
    const near = (x, y, r, skip) => { let best = -1, bd = r * r; const c = Math.floor(x / G), e = Math.floor(y / G), n = Math.ceil(r / G); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const v of cell.get(ck(c + i, e + j)) || []) { if (skip && skip(v)) continue; const q = (X[v] - x) ** 2 + (Y[v] - y) ** 2; if (q < bd) { bd = q; best = v; } } return best; };
    const node = (x, y) => { let v = near(x, y, M); if (v < 0) { v = X.length; X.push(x); Y.push(y); adj.push([]); const c = ck(Math.floor(x / G), Math.floor(y / G)); cell.has(c) ? cell.get(c).push(v) : cell.set(c, [v]); } return v; };
    const link = (a, b, w) => { if (a === b) return; const l = Math.hypot(X[a] - X[b], Y[a] - Y[b]) * w; adj[a].push(b, l); adj[b].push(a, l); };
    const W = [1, 1, 1.08, 1.2], ends = [];
    d.r.forEach((t, c) => { for (const r of t) { let p = -1; for (let i = 0; i < r.length; i += 2) { const x = r[i] * k, y = r[i + 1] * k; if (p >= 0) { const L = Math.hypot(x - X[p], y - Y[p]), n = Math.floor(L / 5), px = X[p], py = Y[p]; for (let s = 1; s < n; s++) { const v = node(px + (x - px) * s / n, py + (y - py) * s / n); link(p, v, W[c]); p = v; } } const v = node(x, y); if (p >= 0) link(p, v, W[c]); else ends.push(v); p = v; } ends.push(p); } });
    for (const v of ends) if (adj[v].length <= 2) { const o = adj[v][0], b = near(X[v], Y[v], 7, (u) => u === v || u === o); if (b >= 0) link(v, b, 1.5); }   // a loose end next to another road joins it
    // the biggest connected part is the one the cats use
    const comp = new Int32Array(X.length).fill(-1), size = []; for (let i = 0; i < X.length; i++) if (comp[i] < 0) { const st = [i], id = size.length; let n = 0; comp[i] = id; while (st.length) { const v = st.pop(); n++; for (let j = 0; j < adj[v].length; j += 2) if (comp[adj[v][j]] < 0) { comp[adj[v][j]] = id; st.push(adj[v][j]); } } size.push(n); }
    const main = size.indexOf(Math.max(...size)), off = (v) => comp[v] !== main, at = (x, y) => { for (const r of [12, 40, 120, 400, 1200]) { const v = near(x, y, r, off); if (v >= 0) return v; } return -1; };
    const g = new Float64Array(X.length), from = new Int32Array(X.length), seen = new Int32Array(X.length); let run = 0;
    function route(x0, y0, x1, y1) { const s = at(x0, y0), e = at(x1, y1); if (s < 0 || e < 0) return null; run += 2; const H = [], F = [], h = (v) => Math.hypot(X[v] - X[e], Y[v] - Y[e]);   // A*, binary heap
      const push = (v, f) => { let i = H.length; H.push(v); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; H[i] = H[p]; F[i] = F[p]; i = p; } H[i] = v; F[i] = f; };
      const pop = () => { const v = H[0], lv = H.pop(), lf = F.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= lf) break; H[i] = H[c]; F[i] = F[c]; i = c; } H[i] = lv; F[i] = lf; } return v; };
      g[s] = 0; from[s] = -1; seen[s] = run; push(s, h(s));
      while (H.length) { const v = pop(); if (v === e) break; if (seen[v] === run + 1) continue; seen[v] = run + 1; const a = adj[v]; for (let j = 0; j < a.length; j += 2) { const u = a[j], n = g[v] + a[j + 1]; if (seen[u] === run + 1 || (seen[u] === run && g[u] <= n)) continue; g[u] = n; from[u] = v; seen[u] = run; push(u, n + h(u)); } }
      const out = []; for (let v = e; v >= 0; v = from[v]) out.push([X[v], Y[v]]); return out.reverse(); }
    return { route, nodes: X.length, share: size[main] / X.length };
  }
  if (typeof window !== 'undefined') window.MapRoads = build; else module.exports = build;
})();
