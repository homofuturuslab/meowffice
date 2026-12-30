// Meoworld concept: a dot globe and a pixel map per city. Plain canvas, no libraries.
'use strict';
const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const art = document.createElement('canvas'), actx = art.getContext('2d');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], QS = 14;   // 4x4 ordered dither, colour step
const qz = c => Math.round(c / QS) * QS;
const CDAY = new Float32Array(512 * 256);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RAD = Math.PI / 180;
let W, H, DPR, mode = 'globe', cur = null;   // cur = the open city

// The Meowffice tower stands in one city, chosen in the settings on this device (Seoul by default). The concierge and the
// office manager live in it, so they move with it. Seoul keeps its own spot (near 공덕); elsewhere it goes just off the centre.
const TOWER = (() => { try { const id = (JSON.parse(localStorage.getItem('meoworld.opt')) || {}).tower; return CITIES.some(c => c.id === id) ? id : 'seoul'; } catch { return 'seoul'; } })();
const MEOWFFICE = '../meowffice/';   // the office, served by the same server
(() => {
  const SPOT = { seoul: [37.5630, 126.9450] };
  for (const c of CITIES) {
    c.map.marks = c.map.marks.filter(m => m[1] !== 'hq'); c.tower = c.id === TOWER;
    if (c.tower) c.map.marks.unshift(['냥피스 타워', 'hq', ...(SPOT[c.id] || [c.lat + .004, c.lon - .006])]); }
  for (const a of AGENTS) if (a.at === '냥피스 타워') a.city = TOWER;
  for (const a of AGENTS) if (a.state === 'trip' && a.trip) { a.homeCity = a.city; a.city = a.trip; }   // on a trip: shown in the city it visits
})();

function rng(seed) {   // small deterministic random, so a city looks the same every time
  let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function inPoly(x, y, p) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

// ---------------------------------------------------------------- pixel sprites
const SPR = {
  hq:      ['....X....','...XXX...','...X.X...','..XXXXX..','..X.X.X..','..XXXXX..','..X.X.X..','.XXXXXXX.','XXXXXXXXX'],
  tower:   ['....X....','...XXX...','....X....','...XXX...','...XXX...','..XXXXX..','..XXXXX..','.XXXXXXX.'],
  palace:  ['....X....','..XXXXX..','.XXXXXXX.','XXXXXXXXX','.X.X.X.X.','.XXXXXXX.'],
  temple:  ['....X....','...XXX...','..XXXXX..','...XXX...','.XXXXXXX.','..X.X.X..','XXXXXXXXX'],
  bridge:  ['X.......X','XX.....XX','XXXXXXXXX','X.X...X.X'],
  park:    ['...XXX...','..XXXXX..','..XXXXX..','...XXX...','....X....'],
  mountain:['....X....','...XXX...','..XXXXX..','.XXXXXXX.','XXXXXXXXX'],
  museum:  ['...XXX...','.XXXXXXX.','XXXXXXXXX','.X.X.X.X.','.X.X.X.X.','XXXXXXXXX'],
  stadium: ['.XXXXXXX.','XX.....XX','X.......X','XX.....XX','.XXXXXXX.'],
  beach:   ['..XXXXX..','.XXXXXXX.','....X....','....X....','XXXXXXXXX'],
  market:  ['XXXXXXXXX','X.X.X.X.X','XXXXXXXXX','.X.....X.','.XXXXXXX.'],
  statue:  ['...X.....','...XX....','...X.....','..XXX....','..XXX....','.XXXXX...'],
  building:['...XX....','..XXXX...','..XXXX...','..XXXX...','..XXXX...','.XXXXXX..'],
  gate:    ['XXXXXXXXX','XXXXXXXXX','XXX...XXX','XX.....XX','XX.....XX','XX.....XX'],
  wheel:   ['..XXXXX..','.X..X..X.','X...X...X','XXXXXXXXX','X...X...X','.X..X..X.','..XXXXX..','...X.X...','..X...X..'],
  pyramid: ['....X....','...XXX...','..XXXXX..','.XXXXXXX.','XXXXXXXXX'],
};
const SPR_COL = { hq:'#ffd166', tower:'#ff8fab', palace:'#ffb86b', temple:'#ffd6a5', bridge:'#e0e6ff', park:'#7de08f', mountain:'#a8d8a0',
  museum:'#e9e3ff', stadium:'#9be7ff', beach:'#ffe29a', market:'#ffa6c9', statue:'#d8f3dc', building:'#9fc5ff', gate:'#ffcf8b', wheel:'#ffadad', pyramid:'#f2cc8f' };
const CAT = ['X.....X','XX...XX','XXXXXXX','X.XXX.X','XXXXXXX','.XXXXX.'];
const NAP = ['X.X....','XXX.XX.','XXXXXXX'];   // a cat curled up asleep
const ZZ = ['XXX','..X','.X.','XXX'];
const HOUSE = ['XXXXXXXXXXXXX','XXXXXXXXXXXXX','XX.XXXXXXX.XX','XX.XXXXXXX.XX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX','XXXXXXXXXXXXX'];
const ROOF = ['......XXX......','....XXXXXXX....','..XXXXXXXXXXX..','XXXXXXXXXXXXXXX'];
const MARKDEEP = {};
function markDeep(h) {   // the pastel mark colour, more saturated and darker
  if (MARKDEEP[h]) return MARKDEEP[h];
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mx = Math.max(...c);
  return MARKDEEP[h] = 'rgb(' + c.map(v => Math.round(Math.max(0, mx - (mx - v) * 2.4) * .7)) + ')';
}
function sprite(g, rows, x, y, col, k = 1) {
  g.fillStyle = col;
  rows.forEach((row, r) => { for (let q = 0; q < row.length; q++) if (row[q] === 'X') g.fillRect(x + q*k, y + r*k, k, k); });
}

// ---------------------------------------------------------------- sizing
const PX = 1;   // css px per art pixel on the globe (fine dots; still crisp on Retina)
const K = 4;    // markers and cats on the globe are drawn K art pixels per sprite pixel, so they keep their size
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  if (mode === 'globe') sizeGlobe(); else sizeCity();
}
addEventListener('resize', resize);
// 12/27 iPad home-screen app: the globe came out squashed. innerWidth/innerHeight can lag behind the real screen (and no resize event follows),
// so the canvas is sized from its own box, and measured again whenever that box changes.
if (window.ResizeObserver) new ResizeObserver(() => {
  if (cv.clientWidth && cv.clientHeight && (cv.clientWidth !== W || cv.clientHeight !== H)) { last = 0; dispatchEvent(new Event('resize')); }
}).observe(cv);

// ================================================================ GLOBE
const unit = (lat, lon) => [Math.cos(lat*RAD)*Math.sin(lon*RAD), Math.sin(lat*RAD), Math.cos(lat*RAD)*Math.cos(lon*RAD)];
// ---- land colour: soft-edged regions (deserts, mountain ranges, forests, tundra, ice) blended by weight, so borders
// are wavy and colours fade into each other instead of boxes
const DESERTS = [[12,23,26,8],[45,22,10,7],[57,30,6,4],[71,27,4,3],[83,39,8,3],[103,42,13,5],[131,-24,13,7],[21,-23,6,5],[-113,32,6,4],[-69,-24,2,8],[-68,-44,3,6]];
const RANGES = [ // polyline (lon,lat) + half-width in degrees
  [[[69,37],[75,35],[81,30],[88,28],[96,28]], 2.6, 1], [[[-150,62],[-132,57],[-120,49],[-111,42],[-106,35]], 2.6, .6],
  [[[-75,9],[-78,-2],[-75,-14],[-69,-22],[-70,-33],[-72,-46]], 2, .8], [[[5,45],[10,46.5],[15,47]], 1.4, .6],
  [[[39,43.5],[48,41]], 1.2, .4], [[[59,50],[60,58],[64,67]], 1.2, 0], [[[44,37],[50,33],[57,28]], 1.8, 0], [[[-84,34],[-77,40],[-71,44]], 1.4, 0],
  [[[37,10],[38,2],[36,-6]], 2.4, 0], [[[148,-38],[151,-30],[147,-20]], 1.2, 0], [[[80,35],[88,33.5],[97,33]], 4, 0]];
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (c, d, w) => [c[0] + (d[0] - c[0]) * w, c[1] + (d[1] - c[1]) * w, c[2] + (d[2] - c[2]) * w];
function segDist(px, py, a, b, cl) {
  const ax = a[0] * cl, bx = b[0] * cl, dx = bx - ax, dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - a[1]) * dy) / L)); return Math.hypot(px - ax - dx * t, py - a[1] - dy * t);
}
// 3D value noise on the unit sphere (no seams, no polar streaks) and a ridged version for mountain crests
function hash3(x, y, z) { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t, n = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(n(0,0,0), n(1,0,0), u), L(n(0,1,0), n(1,1,0), u), v), L(L(n(0,0,1), n(1,0,1), u), L(n(0,1,1), n(1,1,1), u), v), w);
}
function ridged(x, y, z) {   // sharp crests branching out like real ranges
  let s = 0, a = .5, f = 1, wt = 1;
  for (let o = 0; o < 5; o++) { let r = 1 - Math.abs(vnoise(x * f, y * f, z * f) * 2 - 1); r *= r * wt; wt = Math.min(1, r * 2); s += r * a; a *= .5; f *= 2.1; }
  return s;
}
function biome(lon, lat) {
  const cl = Math.cos(lat * RAD), [ux, uy, uz] = unit(lat, lon);   // wobble from 3D position: no streaks toward the poles
  const warp = .5 * Math.sin(ux * 7 + uy * 4) + .3 * Math.sin(uy * 9 - uz * 5) + .2 * Math.sin(uz * 13 + ux * 11);
  let dsr = 0; for (const [x, y, rx, ry] of DESERTS) { const e = Math.hypot((lon - x) * cl / (rx * Math.max(.4, Math.cos(y * RAD))), (lat - y) / ry) + warp * .22; dsr = Math.max(dsr, 1 - sstep(.7, 1.15, e)); }
  let zone = 0, hiz = 0; for (const [pts, w, hi] of RANGES) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(lon * cl, lat, pts[i - 1], pts[i], cl)); const e = 1 - sstep(.1, 2.3, d / w + warp * .5); if (e > zone) { zone = e; hiz = hi; } }
  // the range line only says where mountains are likely; their shape comes from ridged noise: broken crests, side ridges
  let mtn = 0, snow = 0, rock = 0;
  let up = 0;
  if (zone > 0) { const r = ridged(ux * 15 + 3.1, uy * 15 - 1.7, uz * 15 + 5.3), hgt = zone * (.5 + .65 * r);
    up = sstep(.05, .55, zone);                                   // broad highland the ranges sit on
    mtn = sstep(.45, .8, hgt); rock = vnoise(ux * 40, uy * 40, uz * 40); snow = hiz * sstep(.86, 1, hgt); }
  const abs = Math.abs(lat), trop = 1 - sstep(8, 16, abs + warp * 3), boreal = sstep(48, 55, lat + warp * 3) * (1 - sstep(62, 67, lat + warp * 2));
  const tundra = sstep(62, 69, lat + warp * 3), ice = Math.max(sstep(73, 78, lat + warp * 2), sstep(61, 64, -lat));
  let c = [96, 166, 102];                               // plains
  c = mix(c, [46, 124, 72], trop * .9);                 // rainforest
  c = mix(c, [58, 116, 82], boreal * .85);              // northern forest
  c = mix(c, [146, 152, 124], tundra);                  // tundra
  c = mix(c, [208, 180, 120], dsr);                     // desert
  c = mix(c, [146, 140, 104], up * .55);                 // highland: olive-tan, fades out softly
  c = mix(c, mix([138, 124, 98], [104, 92, 80], rock), mtn * .8);   // foothills -> rock, shade varies
  c = mix(c, [232, 236, 242], snow * .9);              // snow on the highest crests only
  return mix(c, [226, 236, 246], ice);                  // ice caps
}
// A painted surface (equirectangular map) instead of dots: dots at this density shimmer in rings (moire) while spinning.
// Coastlines come from Natural Earth 1:50m land (public domain, via world-atlas land-50m.json), rasterised once at start.
const TW = 2048, TH = 1024, TEX = new Uint8ClampedArray(TW * TH * 3);
const PW = 512, PH = 256, PTEX = new Uint8ClampedArray(PW * PH * 3);   // the dot map (one cell = 4x4 texels, ~0.7 degree)
for (let i = 0; i < PW * PH; i++) { PTEX[i * 3] = 14; PTEX[i * 3 + 1] = 42; PTEX[i * 3 + 2] = 84; }
for (let i = 0; i < TW * TH; i++) { TEX[i * 3] = 16; TEX[i * 3 + 1] = 38; TEX[i * 3 + 2] = 88; }   // deep sea until the map is ready
function topoRings(topo) {   // TopoJSON -> polygons as arrays of [lon,lat] rings
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const ring = ids => ids.flatMap((id, n) => { const a = id < 0 ? arcs[~id].slice().reverse() : arcs[id]; return n ? a.slice(1) : a; });
  const polys = [];
  for (const g of topo.objects.land.geometries) {
    if (g.type === 'Polygon') polys.push(g.arcs.map(ring));
    else if (g.type === 'MultiPolygon') for (const p of g.arcs) polys.push(p.map(ring));
  }
  return polys;
}
function buildTex(polys) {
  // land coverage per texel, 0..1, from an anti-aliased canvas fill: partial values give a sub-texel smooth coast
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff';
  for (const p of polys) {
    g.beginPath();
    // rings that cross the date line: unwrap longitude so the edge doesn't jump across the map, draw the ring at
    // -360/0/+360 so both halves land; a ring that circles a pole (Antarctica) is closed along that pole.
    for (const r of p) {
      const u = []; let off = 0;
      r.forEach(([lon, lat], n) => { if (n) { const d = lon + off - u[n - 1][0]; if (d > 180) off -= 360; else if (d < -180) off += 360; } u.push([lon + off, lat]); });
      const wind = u[u.length - 1][0] - u[0][0];
      if (Math.abs(wind) > 180) { const pole = u.reduce((m, q) => m + q[1], 0) < 0 ? -90 : 90; u.push([u[u.length - 1][0], pole], [u[0][0], pole]); }
      for (const sh of [-360, 0, 360]) u.forEach(([lon, lat], n) => { const x = (lon + sh + 180) / 360 * TW, y = (90 - lat) / 180 * TH; n ? g.lineTo(x, y) : g.moveTo(x, y); });
    }
    g.fill('evenodd');
  }
  const px = g.getImageData(0, 0, TW, TH).data, land = new Float32Array(TW * TH);
  for (let i = 0; i < TW * TH; i++) land[i] = px[i * 4 + 3] / 255;
  // how much land is nearby, as a smooth blurred field (3 box-blur passes ~ gaussian; east-west radius widened toward
  // the poles so it stays round on the sphere). Near the coast it is high (shallow shelf), far out it is 0 (deep sea).
  let a = Float32Array.from(land), b = new Float32Array(TW * TH);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < TH; y++) {
      const lat = 90 - (y + .5) / TH * 180, rx = Math.min(120, Math.round(9 / Math.max(.15, Math.cos(lat * RAD)))), row = y * TW;
      let sum = 0; for (let k = -rx; k <= rx; k++) sum += a[row + (k + TW) % TW];
      for (let x = 0; x < TW; x++) { b[row + x] = sum / (2 * rx + 1); sum += a[row + (x + rx + 1) % TW] - a[row + (x - rx + TW) % TW]; }
    }
    for (let x = 0; x < TW; x++) {
      const ry = 9; let sum = 0; for (let k = -ry; k <= ry; k++) sum += b[Math.min(TH - 1, Math.max(0, k)) * TW + x];
      for (let y = 0; y < TH; y++) { a[y * TW + x] = sum / (2 * ry + 1); sum += b[Math.min(TH - 1, y + ry + 1) * TW + x] - b[Math.max(0, y - ry) * TW + x]; }
    }
  }
  const near = a, SH = [52, 112, 170], DP = [16, 38, 88];
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const lat = 90 - (y + .5) / TH * 180, lon = (x + .5) / TW * 360 - 180, i = y * TW + x, k = i * 3, l = land[i];
    let c = l < 1 ? mix(SH, DP, 1 - Math.min(1, near[i] * 2.6) ** .8) : null;   // shallow shelf fades into the deep ocean
    if (l > 0) c = c ? mix(c, biome(lon, lat), l) : biome(lon, lat);
    TEX[k] = c[0]; TEX[k + 1] = c[1]; TEX[k + 2] = c[2];
  }
  // the dot map itself: PW x PH cells on the sphere's surface. Each cell is land or sea by majority (hard, stepped
  // coast), takes the average colour of its side, then snaps to a short ramp with a 4x4 ordered dither in map space,
  // so the dots are painted on the ball and turn with it.
  const bx = TW / PW, by = TH / PH;
  for (let cy = 0; cy < PH; cy++) for (let cx = 0; cx < PW; cx++) {
    let lf = 0, Ls = [0, 0, 0], Ln = 0, Ss = [0, 0, 0], Sn = 0;
    for (let y = cy * by; y < (cy + 1) * by; y++) for (let x = cx * bx; x < (cx + 1) * bx; x++) {
      const i = y * TW + x, k = i * 3, l = land[i]; lf += l;
      if (l > .5) { Ls[0] += TEX[k]; Ls[1] += TEX[k + 1]; Ls[2] += TEX[k + 2]; Ln++; } else { Ss[0] += TEX[k]; Ss[1] += TEX[k + 1]; Ss[2] += TEX[k + 2]; Sn++; }
    }
    const isL = lf / (bx * by) > .42 && Ln, src = isL ? Ls : Ss, n = isL ? Ln : Sn, o = (cy * PW + cx) * 3, dz = 0;   // no dither: evenly spaced speckles read as a grid
    PTEX[o] = qz(src[0] / n + dz); PTEX[o + 1] = qz(src[1] / n + dz); PTEX[o + 2] = qz(src[2] / n + dz);
  }
}
fetch('land-50m.json').then(r => r.json()).then(t => buildTex(topoRings(t))).catch(e => console.warn('land map', e));
CITIES.forEach(c => { c.u = unit(c.lat, c.lon); });
// Real city terrain (OpenStreetMap, built by tools/citygeo.py): per pixel a kind (0 land, 1 park, 2 wood, 3 sea/lake,
// 4 river) and whether it is inside the city's administrative boundary; plus the square's lon/lat frame.
const GEO = {};
CITIES.forEach(c => { if (!c.map.geo) return;
  const g = GEO[c.id] = { ready: false };
  // wide (2:1) map from citygeo2/; a city not rebuilt yet falls back to its old square map in the middle
  const load = dir => Promise.all([fetch(`${dir}/${c.id}.json`).then(r => { if (!r.ok) throw r.status; return r.json(); }), new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = `${dir}/${c.id}.png`; })]);
  g.p = load('citygeo2').then(v => [...v, true], () => load('citygeo').then(v => [...v, false]))
    .then(([meta, im, wide]) => {
      const cv2 = document.createElement('canvas'); cv2.width = NX; cv2.height = NY; const x = cv2.getContext('2d');
      if (wide) x.drawImage(im, 0, 0, NX, NY);
      else { x.fillStyle = 'rgb(0,0,0)'; x.fillRect(0, 0, NX, NY); x.drawImage(im, N0, 0, NY, NY);
        const half = (meta.E - meta.W) * (N0 / NY); meta = { ...meta, W: meta.W - half, E: meta.E + half }; }
      const d = x.getImageData(0, 0, NX, NY).data, kind = new Uint8Array(NX * NY), ins = new Uint8Array(NX * NY);
      for (let i = 0; i < NX * NY; i++) { const v = Math.round(d[i * 4] / 16); kind[i] = v >> 1; ins[i] = v & 1; }
      Object.assign(g, { meta, kind, ins, ready: true });
    }).catch(e => { g.failed = true; console.warn('citygeo', c.id, e); });
});
function placeGlobe() { AGENTS.forEach((a, i) => {
  const c = CITIES.find(c => c.id === a.city), k = AGENTS.filter(b => b.city === a.city).indexOf(a), ang = k * 2.1 + i;
  a.gu = unit(c.lat + Math.sin(ang) * 2.4, c.lon + Math.cos(ang) * 3.2); a.ph = i;
}); }
placeGlobe();
const STARS = Array.from({ length: 180 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() < .15 ? 3 : 2, p: Math.random() * 6 }));
const G = { yaw: -127 * RAD, pitch: .38, vy: 0, vp: 0, idle: 0, R: 0, CX: 0, CY: 0, spin: null, sel: null };

function sizeGlobe() {
  art.width = Math.ceil(W / PX); art.height = Math.ceil(H / PX);
  G.R = Math.min(art.width, art.height) * (W < 760 ? .34 : .31); G.CX = art.width / 2; G.CY = art.height * (W < 760 ? .5 : .55);
}
// settings kept on this device
// detailed city maps (real roads, smooth shapes) for every city, the dot map kept and revivable from settings (OPT.map = 'dot').
// One picture per city, built by tools/citymap3.py on the same lon/lat frame as the dot map; loaded when the city is first opened.
const FINE = {};
// "the picture map is too detailed and blurs: follow the real map and draw it as shapes, a map of blocks and roads,
// only inside the purple boundary, so cat icons, simple traffic and day/night colours work". Shapes from tools/citymap4.py
// (citymap4/<id>.json), drawn as canvas paths at the screen's own resolution: sharp at any zoom. The picture maps (citymap3) stay on disk.
function fineMap(id) {
  if (FINE[id]) return FINE[id];
  const f = FINE[id] = { ready: false };
  fetch(`citymap4/${id}.json`).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => {
    const k = 1 / d.q, path = (a, close) => { const p = new Path2D(); for (const r of a) { p.moveTo(r[0] * k, r[1] * k); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] * k, r[i + 1] * k); if (close) p.closePath(); } return p; };
    f.w = path(d.w, 1); f.g = path(d.g, 1); f.c = path(d.c, 1); f.e = path(d.c.filter(r => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } return Math.hypot(x1 - x0, y1 - y0) * k > 90; }), 1);   /* boundary line: big outlines only, islets stay unlined */ f.r = d.r.map(t => path(t)); f.H = d.H; f.W = d.W;
    // simple traffic: dots that run along the longer main roads
    const rnd = rng(id + 'traffic'), long = [];
    for (const t of [0, 1]) for (const r of d.r[t]) { let L = 0; const seg = [0]; for (let i = 2; i < r.length; i += 2) { L += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]) * k; seg.push(L); } if (L > 50) long.push({ r, seg, L, t }); }
    f.cars = []; const BODY = ['#e5484d', '#3b82f6', '#f5c542', '#ffffff', '#4b5563', '#22a06b'];
    for (let i = 0; i < Math.min(90, long.length); i++) { const p = long[(rnd() * long.length) | 0]; f.cars.push({ p, d: rnd() * p.L, v: (rnd() < .5 ? -1 : 1) * (4 + rnd() * 4) * (p.t ? 1 : 1.4)   /* slower */, col: BODY[(rnd() * BODY.length) | 0] }); }
    f.k = k; f.net = window.MapRoads ? MapRoads(d) : null; f.ready = true;
  }).catch(() => { f.failed = true; });
  return f;
}
// colours: day and night, mixed by the city's own sun time (solar hour from its longitude)
const SHAPE_PAL = {
  day:   { out: '#e4e2e6', outW: '#c9dcea', block: '#f1ece3', green: '#bfe3b4', water: '#9fd3f7', cas: '#d9d2c6', road: ['#f7b955', '#fcdc8c', '#ffffff', '#ffffff'], edge: '#68349e', car: '#3a3f55' },
  dayS:  { out: '#e6e1d8', outW: '#c9dcea', block: '#f5ead2', green: '#c9e3ae', water: '#9fd3f7', cas: '#dccfb2', road: ['#f7b955', '#fcdc8c', '#fffdf6', '#fffdf6'], edge: '#68349e', car: '#3a3f55' },
  night: { out: '#0c1126', outW: '#0a1838', block: '#2a3360', green: '#1d5238', water: '#0c2552', cas: '#111630', road: ['#e2a84e', '#8f86a8', '#161c3a', '#161c3a'], edge: '#b58cf0', car: '#ffe9a8' },
};
function shapeNight(c) {   // 0 = day … 1 = night
  const fake = { day: 0, night: 1, dawn: .5, dusk: .5 }[window.MeoTod]; if (fake != null) return fake;
  const now = new Date(), h = (((now.getUTCHours() + now.getUTCMinutes() / 60 + c.lon / 15) % 24) + 24) % 24, d = Math.abs(h - 12);   // hours from solar noon
  return Math.round(Math.max(0, Math.min(1, (d - 5.2) / 1.6)) * 12) / 12;
}
function shapePal(c) {
  const n = shapeNight(c), key = (c.map.sand ? 'S' : 'D') + n; if (shapePal.key === key) return shapePal.pal;
  const A = c.map.sand ? SHAPE_PAL.dayS : SHAPE_PAL.day, Bn = SHAPE_PAL.night, mix = (x, y) => { const p = hex(x), q = hex(y); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * n)).join(',')})`; };
  const pal = { n }; for (const k in A) pal[k] = Array.isArray(A[k]) ? A[k].map((v, i) => mix(v, Bn[k][i])) : mix(A[k], Bn[k]);
  shapePal.key = key; return shapePal.pal = pal;
}
const SHP = { cv: document.createElement('canvas'), key: '', want: '', chg: 0, v: null };
SHP.q = document.createElement('canvas').getContext('2d');
function shapeRender(f, m, V, pal) {
  const cv = SHP.cv, w = Math.round(V.w * DPR), h = Math.round(V.h * DPR); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const q = cv.getContext('2d'), u = m.s / f.H * DPR, px = v => v * DPR / u, zf = Math.pow(m.s / m.s0, .55) * Math.max(.8, Math.min(1.5, m.s0 / 760));
  q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = pal.out; q.fillRect(0, 0, w, h);
  q.setTransform(u, 0, 0, u, (m.ox - V.x) * DPR, (m.oy - V.y) * DPR);
  q.fillStyle = pal.outW; q.fill(f.w, 'evenodd');
  q.save(); q.clip(f.c, 'evenodd');
  q.fillStyle = pal.block; q.fillRect(0, 0, f.W, f.H);
  q.fillStyle = pal.green; q.fill(f.g, 'evenodd');
  q.fillStyle = pal.water; q.fill(f.w, 'evenodd');
  q.lineJoin = q.lineCap = 'round';
  const wd = [3.4, 2.5, 1.7, 1.1].map(v => v * zf);
  q.strokeStyle = pal.cas; for (const t of [2, 1, 0]) { q.lineWidth = px(wd[t] + 1.3); q.stroke(f.r[t]); }   // a darker edge under the roads: the blocks between them read as blocks
  q.lineWidth = px(wd[3] + .9); q.stroke(f.r[3]);
  for (const t of [3, 2, 1, 0]) { q.strokeStyle = pal.road[t]; q.lineWidth = px(wd[t]); q.stroke(f.r[t]); }
  q.restore();
  q.strokeStyle = pal.edge; q.lineWidth = px(3.2); q.lineJoin = 'round'; q.stroke(f.e);
  SHP.v = { ox: m.ox, oy: m.oy, s: m.s };
}
function shapeBlit(f, m, V) {   // redraws only when the view has settled; while it moves the last drawing is stretched (no heavy work every frame)
  const c = C.city, pal = shapePal(c), key = [c.id, shapePal.key, m.ox, m.oy, m.s, DPR, V.w, V.h].join(), now = performance.now();
  if (key !== SHP.want) { SHP.want = key; SHP.chg = now; }
  if (key !== SHP.key && (!SHP.v || SHP.id !== c.id || now - SHP.chg > 110)) { shapeRender(f, m, V, pal); SHP.key = key; SHP.id = c.id; }
  if (key === SHP.key) ctx.drawImage(SHP.cv, Math.round(V.x * DPR), Math.round(V.y * DPR));
  else { const v = SHP.v, k = m.s / v.s; ctx.fillStyle = pal.out; ctx.fillRect(V.x * DPR, V.y * DPR, V.w * DPR, V.h * DPR);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(SHP.cv, (m.ox - k * (v.ox - V.x)) * DPR, (m.oy - k * (v.oy - V.y)) * DPR, SHP.cv.width * k, SHP.cv.height * k); ctx.imageSmoothingEnabled = false; }
}
// "the cats don't follow the streets" → on the shape map a cat's round runs along the real roads (roads.js), at one steady pace.
// Points are in city art px. A stop with no road near it (an island) is left out of the round; a cat that lives there stays there.
function streetRound(f, c) {
  if (c.round !== undefined) return c.round; const U = NY / f.H, st = c.stops, at = (k, i) => [k.x + (i ? 0 : c.dx), k.y + 7]; c.round = null;
  const leg = (a, b) => { const p = f.net.route(a[0] / U, a[1] / U, b[0] / U, b[1] / U); if (!p || p.length < 2) return null; const q = p.map(([x, y]) => [x * U, y * U]);
    if (Math.hypot(q[0][0] - a[0], q[0][1] - a[1]) > 13 || Math.hypot(q[q.length - 1][0] - b[0], q[q.length - 1][1] - b[1]) > 13) return null;
    const pts = [a, ...q, b], seg = [0]; for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = seg[seg.length - 1]; return { pts, seg, L, T: L / Math.max(3.2, Math.min(9, L / 24)) }; };
  const ok = st.filter((k, i) => !i || leg(at(st[0], 0), at(k, i))); if (ok.length < 2) return null;
  const P = ok.map(at), legs = P.map((p, i) => leg(p, P[(i + 1) % P.length])); if (legs.some(l => !l)) return null;
  return c.round = { ok, P, legs, T: legs.reduce((n, l) => n + 14 + l.T, 0) };
}
function onRound(r, ph) {   // → where the cat is at second ph of its round: stop i, or on the way from i to the next
  ph %= r.T; let i = 0; while (i < r.legs.length - 1 && ph >= 14 + r.legs[i].T) { ph -= 14 + r.legs[i].T; i++; }
  const l = r.legs[i], n = (i + 1) % r.ok.length; if (ph < 14) return { i, n, mv: 0, x: r.P[i][0], y: r.P[i][1] };
  const d = Math.min(l.L, (ph - 14) / l.T * l.L); let a = 1, b = l.seg.length - 1; while (a < b) { const m = (a + b) >> 1; if (l.seg[m] < d) a = m + 1; else b = m; }
  const e = (d - l.seg[a - 1]) / ((l.seg[a] - l.seg[a - 1]) || 1), p = l.pts; return { i, n, mv: 1, x: p[a - 1][0] + (p[a][0] - p[a - 1][0]) * e, y: p[a - 1][1] + (p[a][1] - p[a - 1][1]) * e };
}
function shapeCars(f, dt) {
  const m = C.m, pal = shapePal(C.city), u = m.s / f.H, sz = Math.max(2, Math.min(4, 2.2 * Math.sqrt(m.s / m.s0)));
  for (const c of f.cars) {
    const p = c.p; if (!reduce) { c.d += c.v * dt; if (c.d < 0) { c.d = 0; c.v = -c.v; } else if (c.d > p.L) { c.d = p.L; c.v = -c.v; } }
    let i = 1; while (i < p.seg.length - 1 && p.seg[i] < c.d) i++;
    const a = (c.d - p.seg[i - 1]) / ((p.seg[i] - p.seg[i - 1]) || 1), r = p.r, x = (r[i * 2 - 2] + (r[i * 2] - r[i * 2 - 2]) * a) * f.k, y = (r[i * 2 - 1] + (r[i * 2 + 1] - r[i * 2 - 1]) * a) * f.k;
    if (!SHP.q.isPointInPath(f.c, x, y, 'evenodd')) continue;   // only inside the city
    const sx = m.ox + x * u, sy = m.oy + y * u;
    if (pal.n > .6) { ctx.fillStyle = 'rgba(255,225,150,.35)'; ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2); ctx.fillStyle = pal.car; ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz); }
    else { ctx.fillStyle = 'rgba(40,40,60,.55)'; ctx.fillRect(sx - sz / 2 - 1, sy - sz / 2 - 1, sz + 2, sz + 2); ctx.fillStyle = c.col; ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz); }
  }
}
const OPT = Object.assign({ grid: true }, (() => { try { return JSON.parse(localStorage.getItem('meoworld.opt')) || {}; } catch { return {}; } })());
window.MeoOpt = OPT;   // street.js reads the guest animals from here
const saveOpt = () => { try { localStorage.setItem('meoworld.opt', JSON.stringify(OPT)); } catch {} };
// latitude/longitude lines every 30°, front side only, the equator a little brighter
function drawGrid() {
  const dot = (u, a) => { const p = proj(u); if (p[2] > .02) { actx.fillStyle = `rgba(170,200,255,${a * (.35 + .65 * p[2])})`; actx.fillRect(p[0] | 0, p[1] | 0, 1, 1); } };
  for (let lat = -60; lat <= 60; lat += 30) for (let lon = -180; lon < 180; lon += .6) dot(unit(lat, lon), lat ? .32 : .55);
  for (let lon = -180; lon < 180; lon += 30) for (let lat = -88; lat <= 88; lat += .6) dot(unit(lat, lon), lon ? .32 : .5);
}
function proj(u) {
  const cy = Math.cos(G.yaw), sy = Math.sin(G.yaw), cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
  const x1 = u[0]*cy + u[2]*sy, z1 = -u[0]*sy + u[2]*cy, y2 = u[1]*cp - z1*sp, z2 = u[1]*sp + z1*cp;
  return [G.CX + G.R*x1, G.CY - G.R*y2, z2];
}
// The sun's direction for the current time: declination from the day of the year, longitude from UTC time.
function sunDir() {
  const now = new Date(), doy = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
  const dec = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)), hrs = now.getUTCHours() + now.getUTCMinutes() / 60;
  return unit(dec, -(hrs - 12) * 15);
}
// The moon's real direction now (low-precision ephemeris, about 1 degree): the point on Earth it stands over.
// It moves one turn in ~27 days, so on screen it barely moves; it turns with the globe when you drag.
let MOON_C = null;
function moonDir() {
  const now = Date.now();
  if (MOON_C && now - MOON_C.t < 60000) return MOON_C.u;
  const d = now / 864e5 + 2440587.5 - 2451545, r = RAD, eps = 23.439 * r;
  const L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * r, F = (93.272 + 13.229350 * d) * r;
  const lam = (L + 6.289 * Math.sin(M)) * r, bet = 5.128 * Math.sin(F) * r;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps), Math.cos(lam));
  const dec = Math.asin(Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam));
  const gmst = 280.46061837 + 360.98564736629 * d, lon = ((ra / r - gmst) % 360 + 540) % 360 - 180;
  MOON_C = { t: now, u: unit(dec / r, lon) };
  return MOON_C.u;
}
// Moon and satellites, in the globe's own frame (they turn with it when you drag).
const SATS = [
  { r: 1.16, inc: 51.6 * RAD, node: 0.3, per: 14, ph: 0, name: 'ISS' },
  { r: 1.24, inc: 97 * RAD, node: 1.9, per: 19, ph: 2.1 },
  { r: 1.32, inc: 28 * RAD, node: 4.0, per: 24, ph: 4.4 },
];
// satellite drawn big on purpose: two solar panels, a body and an antenna, all with a dark outline so it reads on the globe
const SAT = ['..........r..........','..........a..........','ooooooo.ooooo.ooooooo','opplppo.ohhbo.opplppo','opplppooohbbooopplppo','opplppo.obbbo.opplppo','ooooooo.ooooo.ooooooo'];
const SAT_COL = { o: '#0a0f24', p: '#3f6fd8', l: '#8fb3ff', h: '#f2f5fb', b: '#a9b4c8', a: '#d9e2f2' };
function orbitPos(r, inc, node, a) {
  const x = Math.cos(a), z = Math.sin(a), y = z * Math.sin(inc), zz = z * Math.cos(inc);
  return [r * (x * Math.cos(node) + zz * Math.sin(node)), r * y, r * (-x * Math.sin(node) + zz * Math.cos(node))];
}
function orbiters(t) {
  const tt = reduce ? 0 : t, out = [];
  for (const s of SATS) {
    const a = tt * 2 * Math.PI / s.per + s.ph, p = orbitPos(s.r, s.inc, s.node, a), q = proj(p);
    const trail = []; for (let k = 1; k <= 10; k++) trail.push(proj(orbitPos(s.r, s.inc, s.node, a - k * .045)));
    out.push({ kind: 'sat', x: q[0], y: q[1], z: q[2], trail, s });
  }
  const mu = moonDir(), m = proj([mu[0] * 1.75, mu[1] * 1.75, mu[2] * 1.75]);
  out.push({ kind: 'moon', x: m[0], y: m[1], z: m[2], u: mu });
  return out;
}
function drawOrbiter(o, sun, t) {
  const x = o.x | 0, y = o.y | 0;
  if (o.kind === 'sat') {
    for (let k = 0; k < o.trail.length; k++) { const p = o.trail[k]; if (p[2] < 0 && Math.hypot(p[0] - G.CX, p[1] - G.CY) < G.R) continue; actx.fillStyle = `rgba(180,210,255,${.35 - k * .03})`; actx.fillRect(p[0] | 0, p[1] | 0, 2, 2); }
    const q = 3, blink = Math.sin(t * 5 + o.s.ph) > .7, sx = Math.round(x - 10.5 * q), sy0 = Math.round(y - 4.5 * q);
    SAT.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue;
      actx.fillStyle = ch === 'r' ? (blink ? '#ff5d7a' : '#0a0f24') : SAT_COL[ch]; actx.fillRect(sx + i * q, sy0 + j * q, q, q); } });
    return;
  }
  // the moon: a pixel disc lit from the sun side; its face carries the dark seas (maria) and a few bright craters
  const r = Math.max(6, G.R * .1 | 0), pat = moonFace(r), sp = proj(sun), lx = sp[0] - G.CX, ly = sp[1] - G.CY, lz = sp[2] * G.R, ll = Math.hypot(lx, ly, lz) || 1;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const dd = i * i + j * j; if (dd > r * r) continue;
    const nz = Math.sqrt(r * r - dd), lit = (i * lx + j * ly + nz * lz) / (r * ll);
    const b = lit > .12 ? .78 + .22 * Math.min(1, lit * 1.4) : lit > -.04 ? .55 : .2;   // soft terminator, faint earthshine
    const c = pat[(j + r) * (2 * r + 1) + (i + r)];
    actx.fillStyle = `rgb(${c[0] * b | 0},${c[1] * b | 0},${c[2] * b | 0})`; actx.fillRect(x + i, y + j, 1, 1);
  }
}
// The near side of the moon as seen from Earth: x right, y down, unit disc. Blobs with noisy edges for the maria.
const MARIA = [[-.55,-.02,.34,.5],[-.3,-.42,.26,1],[.13,-.36,.15,1],[.26,-.07,.19,1],[.63,-.28,.11,1],[.5,.12,.13,.9],[.3,.28,.09,.8],[-.2,.36,.15,.8],[-.5,.33,.09,.8],[-.05,-.68,.1,.6],[.15,-.66,.1,.6]];
const MOON_FACES = {};
function moonFace(r) {
  if (MOON_FACES[r]) return MOON_FACES[r];
  const W = 2 * r + 1, out = new Array(W * W);
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const u = i / r, v = j / r, n = vnoise(u * 5 + 7, v * 5 + 3, 1.7) - .5, n2 = vnoise(u * 13 + 1, v * 13 + 9, 4.2) - .5;
    let sea = 0;
    for (const [mx, my, mr, w] of MARIA) { const e = Math.hypot((u - mx) / (w < .6 ? 1.6 : 1), v - my) / mr + n * .9; sea = Math.max(sea, 1 - sstep(.75, 1.15, e)); }
    let c = mix([212, 210, 198], [118, 121, 132], sea * .85);
    c = mix(c, c.map(k => k * (1 + n2 * .35)), 1);            // fine grain
    const ty = Math.hypot(u + .12, v - .72), co = Math.hypot(u + .22, v + .14), ke = Math.hypot(u + .45, v + .08);
    const ray = Math.max(0, Math.cos(Math.atan2(v - .72, u + .12) * 9)) ** 6 * (1 - sstep(.1, .7, ty));
    const bright = Math.max(1 - sstep(.04, .1, ty), (1 - sstep(.03, .07, co)) * .8, (1 - sstep(.02, .05, ke)) * .7, ray * .35);
    c = mix(c, [246, 244, 234], bright);
    out[(j + r) * W + (i + r)] = c.map(k => Math.max(0, Math.min(255, k)));
  }
  return (MOON_FACES[r] = out);
}
function drawGlobe(t, dt) {
  if (G.spin) {
    const k = Math.min(1, (performance.now() - G.spin.t0) / (G.spin.dur || 900)), e = 1 - (1 - k) ** 3;
    G.yaw = G.spin.y0 + G.spin.dy * e; G.pitch = G.spin.p0 + (G.spin.p1 - G.spin.p0) * e; G.idle = 0; if (k >= 1) G.spin = null;
  } else if (!drag) {
    G.yaw += G.vy * dt; G.pitch += G.vp * dt; G.vy *= .95; G.vp *= .95;
    if (!reduce && G.idle > 1500 && !G.sel) G.yaw += 0.00006 * dt;
  }
  G.idle += dt; G.pitch = Math.max(-1.2, Math.min(1.2, G.pitch));
  const aw = art.width, ah = art.height, { CX, CY, R } = G;
  actx.clearRect(0, 0, aw, ah);
  for (const s of STARS) { actx.fillStyle = `rgba(200,215,255,${.35 + .35 * Math.sin(t*1.3 + s.p)})`; actx.fillRect(Math.floor(s.x*aw), Math.floor(s.y*ah), s.s, s.s); }
  const sun = sunDir(), orb = orbiters(t); CDAY.fill(-1);
  for (const o of orb) if (o.z < 0) drawOrbiter(o, sun, t);          // behind the globe: drawn first, the disc hides them
  // (no rings around the globe:)
  // every screen pixel finds which dot-map cell it shows (inverse of proj). Light is worked out per cell too, so the
  // day/night edge steps along the dots instead of cutting through them.
  const img = actx.getImageData(0, 0, aw, ah), d = img.data;
  const cy = Math.cos(G.yaw), sy = Math.sin(G.yaw), cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
  const y0 = Math.max(0, Math.floor(CY - R)), y1 = Math.min(ah - 1, Math.ceil(CY + R)), INV = 1 / R;
  for (let py = y0; py <= y1; py++) {
    const v = -(py + .5 - CY) * INV, half = Math.sqrt(Math.max(0, 1 - v * v)) * R;
    const x0 = Math.max(0, Math.floor(CX - half)), x1e = Math.min(aw - 1, Math.ceil(CX + half));
    for (let px = x0; px <= x1e; px++) {
      const h = (px + .5 - CX) * INV, rr = h * h + v * v; if (rr >= 1) continue;
      const z = Math.sqrt(1 - rr), u1 = v * cp + z * sp, zz = -v * sp + z * cp, u0 = h * cy - zz * sy, u2 = h * sy + zz * cy;
      const cx = Math.min(PW - 1, ((Math.atan2(u0, u2) / Math.PI + 1) * .5 * PW) | 0), cyc = Math.min(PH - 1, ((.5 - Math.asin(Math.max(-1, Math.min(1, u1))) / Math.PI) * PH) | 0);
      const c = cyc * PW + cx, k = c * 3;
      let day = CDAY[c]; if (day < 0) { const lat = (.5 - (cyc + .5) / PH) * Math.PI, lon = ((cx + .5) / PW * 2 - 1) * Math.PI, cl = Math.cos(lat);
        day = CDAY[c] = Math.max(0, Math.min(1, (cl * Math.sin(lon) * sun[0] + Math.sin(lat) * sun[1] + cl * Math.cos(lon) * sun[2]) * 4 + .5)); }
      const sh = (.8 + .2 * z) * (.5 + .5 * day) * (rr > .985 ? .8 : 1), i = (py * aw + px) * 4;
      d[i] = PTEX[k] * sh + 3 * (1 - day); d[i + 1] = PTEX[k + 1] * sh + 5 * (1 - day); d[i + 2] = PTEX[k + 2] * sh + 12 * (1 - day); d[i + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  if (OPT.grid) drawGrid();
  for (const o of orb) if (o.z >= 0) drawOrbiter(o, sun, t);
  const shown = [], icons = [];
  for (const c of CITIES) {
    const [x, y, z] = proj(c.u); c.sx = x * PX; c.sy = y * PX; c.z = z; if (z <= .05) continue;
    const ci = window.CityIcon && CityIcon(c.id, G.sel === c.id);
    if (ci) { if (G.dive) { actx.imageSmoothingEnabled = true; actx.drawImage(ci, x - 21 / PX, y - 37 / PX, 42 / PX, 42 / PX); } else icons.push([ci, c]); }
    else if (c.tower) {
      const bx = x|0, by = y|0;
      actx.fillStyle = '#ffd166'; actx.fillRect(bx-1*K, by-7*K, 3*K, 7*K); actx.fillRect(bx-2*K, by-1*K, 5*K, K);
      actx.fillStyle = '#1c1430'; for (let k = 0; k < 3; k++) actx.fillRect(bx, by+(-6+k*2)*K, K, K);
      actx.fillStyle = Math.sin(t*4) > 0 ? '#ff5d7a' : '#ffd1dc'; actx.fillRect(bx, by-9*K, K, 2*K);
    } else {
      actx.fillStyle = `rgba(255,209,102,${G.sel === c.id ? 1 : .6 + .4 * Math.sin(t*2 + c.lon)})`;
      const s = (G.sel === c.id ? 3 : 2) * K; actx.fillRect((x|0)-K, (y|0)-K, s, s);
    }
    shown.push(c);
  }
  const faces = [];
  for (const a of AGENTS) {
    const [x, y, z] = proj(a.gu); a.sx = x * PX; a.sy = y * PX; a.z = z; if (z <= .1) continue;
    const bob = Math.sin(t*3 + a.ph) > .6 ? 1 : 0;
    actx.fillStyle = 'rgba(0,0,0,.45)'; actx.fillRect((x|0)-2*K, (y|0)-K, 5*K, K);
    const fc = MeoFace(a);   // the real Meowffice HD face: drawn on the screen after blit (1 device px per HD dot), into the art only while diving
    if (fc && !G.dive) faces.push([fc, a.sx - 16, a.sy - 22 - bob*2 - K]);
    else if (fc) { actx.imageSmoothingEnabled = false; actx.drawImage(fc, (x|0) - 16, (y|0) - 22 - bob*2 - K, 32, 22); }
    else sprite(actx, CAT, (x|0) - 3*K, (y|0) - (7 + bob)*K, a.color, K);
  }
  blit();
  ctx.imageSmoothingEnabled = true; icons.sort((a, b) => a[1].sy - b[1].sy);
  for (const [ci, c] of icons) { ctx.globalAlpha = Math.min(1, (c.z - .05) * 4); ctx.drawImage(ci, Math.round(c.sx - 21), Math.round(c.sy - 37), 42, 42); } ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false; for (const [fc, fx, fy] of faces) ctx.drawImage(fc, Math.round(fx), Math.round(fy), 32, 22);
  ctx.font = '700 12px Galmuri11, "Apple SD Gothic Neo", monospace'; ctx.textBaseline = 'middle';
  for (const c of shown) {
    if (c.z < .3 && !c.tower && G.sel !== c.id) continue;
    const label = c.tower ? T('냥피스 타워') + ' · ' + T(c.ko) : T(c.ko), w = ctx.measureText(label).width + 10, lx = c.sx + (window.CityIcon ? 18 : 10), ly = c.sy - (window.CityIcon ? 16 : c.tower ? 30 : 8);
    ctx.globalAlpha = Math.min(1, (c.z - .15) * 3);
    ctx.fillStyle = c.tower || G.sel === c.id ? 'rgba(255,209,102,.92)' : 'rgba(10,16,40,.75)'; ctx.fillRect(lx, ly - 8, w, 16);
    ctx.fillStyle = c.tower || G.sel === c.id ? '#1c1430' : '#d6e2ff'; ctx.fillText(label, lx + 5, ly);
  }
  ctx.globalAlpha = 1;
}
function blit() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#060a1a'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (mode === 'globe' && G.dive) {   // diving into the tower city: zoom about it, bring it to the middle
    const c = G.dive.c, k = Math.max(0, Math.min(1, (performance.now() - G.dive.t0) / 325)), e = k * k * k, s = 1 + e * 11;
    const fx = c.sx + (W / 2 - c.sx) * Math.min(1, k * 1.6), fy = c.sy + (H / 2 - c.sy) * Math.min(1, k * 1.6);
    ctx.setTransform(DPR * s, 0, 0, DPR * s, DPR * (fx - c.sx * s), DPR * (fy - c.sy * s));
    ctx.drawImage(art, 0, 0, art.width * PX, art.height * PX); G.dive.k = k; return;
  }
  if (mode === 'globe') ctx.drawImage(art, 0, 0, art.width * PX * DPR, art.height * PX * DPR);
  else { const m = C.m, V = m.V; ctx.save(); ctx.beginPath(); ctx.rect(V.x * DPR, V.y * DPR, V.w * DPR, V.h * DPR); ctx.clip();
    if (OPT.map !== 'dot' && C.fine && C.fine.ready) { ctx.setTransform(1, 0, 0, 1, 0, 0); shapeBlit(C.fine, m, V); }
    else ctx.drawImage(art, m.ox * DPR, m.oy * DPR, m.w * DPR, m.s * DPR);
    ctx.restore(); }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function faceCity(c) {
  let d = -c.lon * RAD - G.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  G.spin = { y0: G.yaw, dy: d, p0: G.pitch, p1: Math.max(-.6, Math.min(.9, c.lat * RAD * .8)), t0: performance.now() };
}

// ================================================================ CITY
const NY = 320, NX = NY * 2, N0 = (NX - NY) / 2;   // city map in art px (2:1, wide screens); N0: left edge of the old square hand maps
const B = 10, MJ = 50;  // block pitch and major-road pitch (art px); majors are 3 px wide
const C = { base: null, mask: null, walkers: [], marks: [], cats: [], m: { ox: 0, oy: 0, s: 0 } };
const PAL = {
  night: { street:'#151b36', major:'#232c52', roofs:['#2c3866','#34416f','#3c4a7a','#46406e','#2f4a6a','#3a3f5c','#2b5560'], lit:'#ffd98a', dash:'#4a5480', park:'#1f5a3a', tree:'#2f7d4f',
           mount:'#24452f', ridge:'#4f7a52', sand:'#b49a62', water:'#0c2552', wave:'#1f4a8f', bridge:'#8a94b8' },
  sand:  { street:'#2a2233', major:'#3b3043', roofs:['#5a4a4a','#6a5546','#574a5f','#4d4660','#6b5a50','#7a6650'], lit:'#ffe3a1', dash:'#5d4f60', park:'#2f6a45', tree:'#3d8a5a',
           mount:'#4a3f35', ridge:'#7a6a55', sand:'#c9ac6e', water:'#0e2d5e', wave:'#2a5ea6', bridge:'#a89a88' },
  // daylight map (the default): pale land, white streets, yellow main roads, light-grey buildings, green parks, light-blue water
  day:   { street:'#ffffff', major:'#fcd77f', dash:'#f2b94b', roofs:['#e9e5de','#e3ded6','#dedad2','#e7e2d9','#dad5cc','#ece8e1','#e0dcd6'], lit:'#cfcac1', glass:'#c9d9e6', unit:'#bdb7ad',
           park:'#c3e6bf', tree:'#9fd197', mount:'#dbe7cb', ridge:'#c2d6ac', sand:'#f6e7b9', water:'#9fd3f7', wave:'#b9e0fa', bridge:'#ffffff',
           out:[244, 242, 238], outK:.42, edge:[150, 110, 190], spark:0 },
  dayS:  { street:'#fffdf8', major:'#fcd77f', dash:'#f2b94b', roofs:['#ede4d4','#e8dccb','#e4d9c8','#efe6d6','#e0d4c2','#f1e9db','#e6dccd'], lit:'#d6cbb8', glass:'#cfdde6', unit:'#c4b8a4',
           park:'#c3e6bf', tree:'#9fd197', mount:'#e6dcc4', ridge:'#d3c5a6', sand:'#f3e0ae', water:'#9fd3f7', wave:'#b9e0fa', bridge:'#ffffff',
           out:[246, 241, 232], outK:.42, edge:[150, 110, 190], spark:0 },
};
function poly(g, pts, u) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(N0 + x*u, y*u) : g.moveTo(N0 + x*u, y*u)); g.closePath(); }
function shade(h, f) { const c = hex(h).map(v => Math.max(0, Math.min(255, v * f | 0))); return `rgb(${c})`; }
function lot(g, r, pal, x, y, w, h) {   // one building seen from above: roof, lit edge, shadow edge, windows, roof units
  const base = pal.roofs[r() * pal.roofs.length | 0], tall = r();
  g.fillStyle = base; g.fillRect(x, y, w, h);
  g.fillStyle = shade(base, 1.25); g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
  g.fillStyle = shade(base, .7); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
  if (tall > .55 && w > 3 && h > 3) {       // a taller tower: inner roof step and a window grid
    g.fillStyle = shade(base, 1.1); g.fillRect(x + 1, y + 1, w - 2, h - 2);
    for (let j = y + 1; j < y + h - 1; j += 2) for (let i = x + 1; i < x + w - 1; i += 2) if (r() < .32) { g.fillStyle = r() < .85 ? pal.lit : pal.glass || '#9fd8ff'; g.fillRect(i, j, 1, 1); }
  } else {
    if (r() < .5) { g.fillStyle = pal.lit; g.fillRect(x + 1 + (r() * Math.max(1, w - 2) | 0), y + 1 + (r() * Math.max(1, h - 2) | 0), 1, 1); }
    if (r() < .35 && w > 2 && h > 2) { g.fillStyle = pal.unit || '#8c93a8'; g.fillRect(x + 1 + (r() * (w - 2) | 0), y + 1 + (r() * (h - 2) | 0), 1, 1); }
  }
}
function blocks(g, r, pal) {
  g.fillStyle = pal.street; g.fillRect(0, 0, NX, NY);
  for (let y = 0; y < NY; y += B) for (let x = 0; x < NX; x += B) {
    const majX = x % MJ === 0, majY = y % MJ === 0;
    const bx = x + (majX ? 3 : 1), by = y + (majY ? 3 : 1), bw = B - (majX ? 3 : 1), bh = B - (majY ? 3 : 1);
    const pick = r();
    if (pick < .07) {                      // pocket park with trees
      g.fillStyle = pal.park; g.fillRect(bx, by, bw, bh);
      for (let k = 0; k < 5; k++) { const tx = bx + (r() * (bw - 1) | 0), ty = by + (r() * (bh - 1) | 0); g.fillStyle = pal.tree; g.fillRect(tx, ty, 2, 2); g.fillStyle = shade(pal.tree, 1.3); g.fillRect(tx, ty, 1, 1); }
    } else if (pick < .1) {                // plaza with a fountain
      g.fillStyle = shade(pal.major, 1.35); g.fillRect(bx, by, bw, bh); g.fillStyle = '#6fb6ff'; g.fillRect(bx + (bw >> 1) - 1, by + (bh >> 1) - 1, 2, 2);
    } else if (pick < .4) { lot(g, r, pal, bx, by, bw, bh); }
    else if (pick < .75) {                 // two lots
      if (r() < .5) { const s = 3 + (r() * (bw - 5) | 0); lot(g, r, pal, bx, by, s, bh); lot(g, r, pal, bx + s, by, bw - s, bh); }
      else { const s = 3 + (r() * (bh - 5) | 0); lot(g, r, pal, bx, by, bw, s); lot(g, r, pal, bx, by + s, bw, bh - s); }
    } else {                               // four small lots around a courtyard
      const hw = bw >> 1, hh = bh >> 1;
      lot(g, r, pal, bx, by, hw, hh); lot(g, r, pal, bx + hw, by, bw - hw, hh); lot(g, r, pal, bx, by + hh, hw, bh - hh); lot(g, r, pal, bx + hw, by + hh, bw - hw, bh - hh);
    }
    if (majX) { g.fillStyle = pal.major; g.fillRect(x, y, 3, B); g.fillStyle = pal.dash; if ((y / B) % 1 === 0) for (let k = 0; k < B; k += 4) g.fillRect(x + 1, y + k, 1, 2); }
    if (majY) { g.fillStyle = pal.major; g.fillRect(x, y, B, 3); g.fillStyle = pal.dash; for (let k = 0; k < B; k += 4) g.fillRect(x + k, y + 1, 2, 1); }
    if (majX && majY) { g.fillStyle = pal.major; g.fillRect(x, y, 3, 3); }
    if (majX && r() < .5) { g.fillStyle = pal.tree; g.fillRect(x + 3, y + 1 + (r() * (B - 2) | 0), 1, 1); }   // street trees
    if (majY && r() < .5) { g.fillStyle = pal.tree; g.fillRect(x + 1 + (r() * (B - 2) | 0), y + 3, 1, 1); }
  }
}
// Paint real terrain over the street grid: parks and woods from the map, and everything outside the city's
// boundary dimmed (the suburbs), so the city's own shape stands out.
function geoPaint(g, gr, pal, r) {
  const img = g.getImageData(0, 0, NX, NY), d = img.data, park = hex(pal.park), tree = hex(pal.tree), mount = hex(pal.mount), ridge = hex(pal.ridge), st = hex(pal.street);
  for (let i = 0; i < NX * NY; i++) {
    const k = gr.kind[i]; let c = null;
    if (k === 1) c = r() < .14 ? tree : park;
    else if (k === 2) c = r() < .09 ? ridge : mount;
    if (c) { d[i*4] = c[0]; d[i*4+1] = c[1]; d[i*4+2] = c[2]; }
    if (!gr.ins[i]) { if (pal.out) for (let q = 0; q < 3; q++) d[i*4+q] = d[i*4+q] * pal.outK + pal.out[q] * (1 - pal.outK); else for (let q = 0; q < 3; q++) d[i*4+q] = d[i*4+q] * .26 + st[q] * .3; }
  }
  g.putImageData(img, 0, 0);
}
function buildCity(c) {
  const m = c.map, pal = m.sand ? PAL.dayS : PAL.day, u = NY / 100, r = rng(c.id);
  const geo = m.geo ? GEO[c.id] : null;
  if (geo && !geo.ready && !geo.failed) { geo.p.then(() => { if (cur === c && mode === 'city') buildCity(c); }); }
  const gr = geo && geo.ready ? geo : null;
  const base = document.createElement('canvas'); base.width = NX; base.height = NY; const g = base.getContext('2d');
  blocks(g, r, pal);
  if (gr) geoPaint(g, gr, pal, rng(c.id + 'geo'));
  for (const p of m.parks || []) { poly(g, p, u); g.fillStyle = pal.park; g.fill();
    g.save(); poly(g, p, u); g.clip(); g.fillStyle = pal.tree; for (let k = 0; k < 400; k++) g.fillRect(r()*NX|0, r()*NY|0, 1, 1); g.restore(); }
  for (const p of m.mountains || []) { poly(g, p, u); g.fillStyle = pal.mount; g.fill();
    g.save(); poly(g, p, u); g.clip(); g.fillStyle = pal.ridge;
    for (let k = 0; k < 60; k++) { const x = r()*NX|0, y = r()*NY|0; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y + 1, 3, 1); } g.restore(); }
  for (const p of m.beaches || []) { poly(g, p, u); g.fillStyle = pal.sand; g.fill(); }
  // water: sea polygons and rivers, into the picture and into a mask (rivers separately, for bridges)
  const mk = document.createElement('canvas'); mk.width = NX; mk.height = NY; const mg = mk.getContext('2d');
  const rv = document.createElement('canvas'); rv.width = NX; rv.height = NY; const rg = rv.getContext('2d');
  for (const t of [g, mg]) { t.fillStyle = t === g ? pal.water : '#fff'; for (const p of m.water || []) { poly(t, p, u); t.fill(); } }
  for (const t of [g, mg, rg]) for (const rvr of m.rivers || []) {
    t.strokeStyle = t === g ? pal.water : '#fff'; t.lineWidth = rvr.w * u; t.lineJoin = t.lineCap = 'round';
    t.beginPath(); rvr.p.forEach(([x, y], i) => i ? t.lineTo(N0 + x*u, y*u) : t.moveTo(N0 + x*u, y*u)); t.stroke();
  }
  for (const p of m.islands || []) {
    mg.globalCompositeOperation = rg.globalCompositeOperation = 'destination-out';
    poly(mg, p, u); mg.fill(); poly(rg, p, u); rg.fill();
    mg.globalCompositeOperation = rg.globalCompositeOperation = 'source-over';
    g.save(); poly(g, p, u); g.clip(); blocks(g, rng(c.id + p[0]), pal); g.restore();
  }
  const md = mg.getImageData(0, 0, NX, NY).data, rd = rg.getImageData(0, 0, NX, NY).data, mask = new Uint8Array(NX * NY);
  for (let i = 0; i < NX * NY; i++) mask[i] = md[i*4 + 3] > 127 ? (rd[i*4 + 3] > 127 ? 2 : 1) : 0;
  if (gr) for (let i = 0; i < NX * NY; i++) mask[i] = gr.kind[i] === 3 ? 1 : gr.kind[i] === 4 ? 2 : 0;
  // crisp the water edge (anti-aliased fill leaves half-pixels), waves, bridges on major roads over rivers
  const img = g.getImageData(0, 0, NX, NY), d = img.data, wc = hex(pal.water), wv = hex(pal.wave), bc = hex(pal.bridge);
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x; if (!mask[i]) continue;
    let col = wc;
    const onRoadX = x % MJ < 3, onRoadY = y % MJ < 3;
    if (mask[i] === 2 && (onRoadX || onRoadY)) {
      // a bridge only where a major road crosses a narrow river (land within a few pixels on both sides)
      const near = (dx, dy) => { for (let k = 1; k < 10; k++) { const xx = x + dx*k, yy = y + dy*k; if (xx < 0 || yy < 0 || xx >= NX || yy >= NY) return false; if (!mask[yy*NX + xx]) return true; } return false; };
      if ((onRoadY && near(-1, 0) && near(1, 0)) || (onRoadX && near(0, -1) && near(0, 1))) col = bc;
    } else if (r() < .05) col = wv;
    d[i*4] = col[0]; d[i*4+1] = col[1]; d[i*4+2] = col[2]; d[i*4+3] = 255;
  }
  if (gr) {   // the city's outline: inside land pixels that touch outside land
    for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
      const i = y * NX + x; if (!gr.ins[i] || mask[i]) continue;
      if ([i - 1, i + 1, i - NX, i + NX].some(j => !gr.ins[j] && !mask[j])) { const e = pal.edge || [236, 214, 150]; d[i*4] = e[0]; d[i*4+1] = e[1]; d[i*4+2] = e[2]; }
    }
  }
  g.putImageData(img, 0, 0);
  C.base = base; C.mask = mask; C.pal = pal; C.fine = fineMap(c.id); C.city = c;
  const inCity = gr ? (x, y) => gr.ins[(y|0) * NX + (x|0)] === 1 : () => true;
  // landmarks, each with a share of the city's 100 NPC
  const gm = gr && gr.meta, marks = m.marks.map(([name, type, x, y]) => gm
    ? { name, type, x: (y - gm.W) / (gm.E - gm.W) * NX, y: (gm.N - x) / (gm.N - gm.S) * NY }   // [name, type, lat, lon]
    : { name, type, x: N0 + x * u, y: y * u });
  let left = 100; marks.forEach((k, i) => { k.npc = i === marks.length - 1 ? left : Math.max(3, Math.round(100 / marks.length + (r() - .5) * 8)); left -= k.npc; });
  if (left < 0) marks[marks.length - 1].npc += left;
  C.marks = marks;
  // our cats: sleepers lie in their own house near their landmark; workers make the rounds of their landmark and the
  // two nearest others — a stop to work there (the street view shows them doing it), then a walk to the next
  const homeAt = (k, i) => { for (let n = 0; n < 24; n++) { const a = i * 1.7 + n * .9, d = 16 + n * 2, x = Math.round(k.x + Math.cos(a) * d), y = Math.round(k.y + Math.sin(a) * d * .7);
    if (x > 4 && y > 12 && x < NX - 4 && y < NY - 4 && !mask[y * NX + x] && inCity(x, y)) return { x, y }; } return { x: k.x + 18, y: k.y + 10 }; };
  const FUN = ['park', 'beach', 'market', 'stadium', 'wheel', 'museum', 'statue', 'mountain'], fun = marks.filter(k => FUN.includes(k.type));
  const away = (a) => a.state === 'play' || a.state === 'trip', bed = (a) => a.state === 'nap' || a.state === 'sleep';
  C.cats = AGENTS.filter(a => a.city === c.id).map((a, i) => { const k0 = (a.state === 'trip' ? fun[i % Math.max(1, fun.length)] : marks.find(k => k.name === a.at)) || marks[0];
    const same = AGENTS.filter(b => b.city === c.id && b.at === a.at && !bed(b)).indexOf(a), cnt = AGENTS.filter(b => b.city === c.id && b.at === a.at && !bed(b)).length;
    const near = k0.type === 'hq' ? [] : (away(a) && fun.length > 2 ? fun : marks).filter(k => k !== k0 && k.type !== 'hq').sort((p, q) => Math.hypot(p.x - k0.x, p.y - k0.y) - Math.hypot(q.x - k0.x, q.y - k0.y)).slice(0, 2);
    return { a, k0, k: bed(a) ? null : k0, stops: [k0, ...near], sleep: bed(a), away: away(a), home: bed(a) ? homeAt(k0, i) : null,
      off: i * 7.3, ph: Math.max(0, same) * Math.PI + i * .3, dx: Math.round((Math.max(0, same) - (cnt - 1) / 2) * 8) }; });
  window.MeoCats = C.cats;
  // background walkers on streets, not in water
  C.walkers = [];
  for (let n = 0; n < 400 && C.walkers.length < 240; n++) {
    const horiz = r() < .5, x = horiz ? r() * NX : (r() * (NX / B) | 0) * B, y = horiz ? (r() * (NY / B) | 0) * B : r() * NY;
    if (mask[(y|0) * NX + (x|0)] || !inCity(x, y)) continue;
    C.walkers.push({ horiz, x, y, v: (r() < .5 ? -1 : 1) * (.004 + r() * .006), col: ['#ffd6a5','#caffbf','#9bf6ff','#ffadad','#fdffb6'][r()*5|0] });
  }
  // cars on the major roads (two lanes, headlight in front, tail light behind); they may cross bridges, not the sea
  C.cars = [];
  for (let n = 0; n < 320 && C.cars.length < 92; n++) {
    const horiz = r() < .5, dir = r() < .5 ? 1 : -1, lane = dir > 0 ? 2 : 0;
    const x = horiz ? r() * NX : (r() * (NX / MJ) | 0) * MJ + lane, y = horiz ? (r() * (NY / MJ) | 0) * MJ + lane : r() * NY;
    if (mask[(y|0) * NX + (x|0)] === 1 || !inCity(x, y)) continue;
    C.cars.push({ horiz, x, y, v: dir * (.012 + r() * .012), body: ['#e8eefc','#ff6b6b','#ffd166','#7bdff2','#9aa3b8'][r()*5|0] });
  }
  // water sparkles
  C.sparks = [];
  for (let n = 0; n < 4000 && C.sparks.length < 520; n++) { const x = r() * NX | 0, y = r() * NY | 0; if (mask[y * NX + x]) C.sparks.push([x, y, r() * 6.28]); }
  if (W) sizeCity();   // the phone view starts over the landmarks
}
function hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
// The map is twice as wide as tall. A wide screen shows all of it; a narrow one (phones) shows a slice at full
// height and can be dragged sideways, starting where the landmarks are.
function sizeCity() {
  const top = W < 760 ? 76 : 70, bottom = 40, full = Math.max(200, H - top - bottom), s = Math.min(full, (W - 32) / 2) < full * .6 ? full : Math.min(full, (W - 32) / 2);
  art.width = NX; art.height = NY;
  const w = s * 2, fits = w <= W - 32;
  // V: the window the map is shown in (fixed). Zoom (1x = whole height, up to 3x) and pan move the map inside it.
  const V = { x: fits ? (W - w) / 2 : 0, y: top + (full - s) / 2, w: fits ? w : W, h: s };
  C.m = { s0: s, s, w, fits, V, z: 1, ox: V.x, oy: V.y };
  if (!fits) { const ks = C.marks.length ? C.marks : [{ x: NX / 2 }], x0 = Math.min(...ks.map(k => k.x)), x1 = Math.max(...ks.map(k => k.x));
    panCity(W / 2 - (x0 + x1) / 2 * s / NY, 0); }
}
function clampView() { const m = C.m, V = m.V; m.ox = Math.min(V.x, Math.max(V.x + V.w - m.w, m.ox)); m.oy = Math.min(V.y, Math.max(V.y + V.h - m.s, m.oy)); }
function panCity(ox, dx, oy = C.m.oy, dy = 0) { C.m.ox = ox + dx; C.m.oy = oy + dy; clampView(); }
function zoomCity(z, cx, cy) {   // zoom about a screen point (cursor, pinch centre)
  const m = C.m, z1 = Math.max(1, Math.min(3, z)), ax = (cx - m.ox) / m.s, ay = (cy - m.oy) / m.s;
  m.z = z1; m.s = m.s0 * z1; m.w = m.s * 2; m.ox = cx - ax * m.s; m.oy = cy - ay * m.s; clampView();
}
const toScr = (x, y) => [C.m.ox + x * C.m.s / NY, C.m.oy + y * C.m.s / NY];
function drawCity(t, dt) {
  actx.drawImage(C.base, 0, 0);
  const fineOn = OPT.map !== 'dot' && C.fine && C.fine.ready;   // the dot people and cars walk the dot map's made-up streets: only with the dot map
  for (const w of fineOn ? [] : C.walkers) {
    if (!reduce) {
      const nx = w.horiz ? w.x + w.v * dt : w.x, ny = w.horiz ? w.y : w.y + w.v * dt;
      if (nx < 0 || ny < 0 || nx >= NX || ny >= NY || C.mask[(ny|0) * NX + (nx|0)]) w.v = -w.v; else { w.x = nx; w.y = ny; }
    }
    actx.fillStyle = w.col; actx.fillRect(w.x|0, w.y|0, 1, 1);
  }
  if (!fineOn && C.pal && C.pal.spark !== 0) for (const [x, y, p] of C.sparks) { const a = Math.sin(t * 1.7 + p); if (a > .55) { actx.fillStyle = `rgba(150,200,255,${(a - .55) * 1.6})`; actx.fillRect(x, y, 1, 1); } }
  for (const c of fineOn ? [] : C.cars) {
    if (!reduce) {
      let nx = c.horiz ? c.x + c.v * dt : c.x, ny = c.horiz ? c.y : c.y + c.v * dt;
      if (nx < 0) nx += NX; if (nx >= NX) nx -= NX; if (ny < 0) ny += NY; if (ny >= NY) ny -= NY;
      if (C.mask[(ny|0) * NX + (nx|0)] === 1) c.v = -c.v, c.y += c.horiz ? (c.v > 0 ? 2 : -2) : 0, c.x += c.horiz ? 0 : (c.v > 0 ? 2 : -2);
      else { c.x = nx; c.y = ny; }
    }
    const x = c.x | 0, y = c.y | 0, d = c.v > 0 ? 1 : -1;
    actx.fillStyle = c.body; actx.fillRect(x, y, 1, 1);
    actx.fillStyle = '#fff7c2'; actx.fillRect(c.horiz ? x + d : x, c.horiz ? y : y + d, 1, 1);
    actx.fillStyle = '#ff3b4f'; actx.fillRect(c.horiz ? x - d : x, c.horiz ? y : y - d, 1, 1);
  }
  blit();
  const V = C.m.V; ctx.save(); ctx.beginPath(); ctx.rect(V.x, V.y, V.w, V.h); ctx.clip();
  if (fineOn) shapeCars(C.fine, dt);
  // landmark icons and cats: drawn on the screen at the 1x pixel size, whatever the zoom
  const p0 = C.m.s0 / NY;
  const onScr = (ax, ay, fn) => { const [sx, sy] = toScr(ax, ay); ctx.setTransform(DPR * p0, 0, 0, DPR * p0, Math.round(DPR * (sx - ax * p0)), Math.round(DPR * (sy - ay * p0))); fn(ctx); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
  for (const k of C.marks) {
    const rows = SPR[k.type] || SPR.building, w = rows[0].length, h = rows.length, x = Math.round(k.x - w / 2), y = Math.round(k.y - h);
    const sel = C.sel === k, pulse = k.type === 'hq' ? (Math.sin(t * 4) > 0) : false;
    onScr(k.x, k.y, q => {
    const mi = fineOn && window.MarkIcon && MarkIcon(k.type, sel);
    if (mi) {   // shape map: category icons drawn as shapes at cat-face density, 10% smaller than the dot marks were
      const U = 11 / 36, pd = mi.pad * U, sz = 11 + pd * 2; q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
      q.drawImage(mi, k.x - sz / 2, k.y - 11 - pd, sz, sz);
    } else if (fineOn) {   // shape map: no grey box; a deep colour with a halo so the mark stands out on the pale map
      const nt = shapePal(C.city).n > .6, e = .42, Z = 1.36;   // 1.7x, a white rim, then a dark rim, then the deep colour
      q.translate(k.x, k.y); q.scale(Z, Z); q.translate(-k.x, -k.y);
      for (const [r, col] of [[e * 2, nt ? '#ffffff' : '#1c1430'], [e, nt ? '#0b1030' : '#ffffff']])
        for (let a = 0; a < 8; a++) sprite(q, rows, x + Math.cos(a * Math.PI / 4) * r, y + Math.sin(a * Math.PI / 4) * r, col);
      sprite(q, rows, x, y, sel ? (nt ? '#ffffff' : '#d1249a') : nt ? SPR_COL[k.type] : markDeep(SPR_COL[k.type]));
    } else { q.fillStyle = 'rgba(0,0,0,.55)'; q.fillRect(x - 1, y - 1, w + 2, h + 2);
    sprite(q, rows, x, y, sel ? '#ffffff' : SPR_COL[k.type]); }
    if (pulse && !mi) { q.fillStyle = '#ff5d7a'; q.fillRect(x + 4, y - 2, 1, 2); } });
  }
  for (const c of C.cats) {
    let ax, ay, bob = 0;
    if (c.sleep) {   // a little house with the cat curled up in the doorway, z's floating up
      const h = c.home; ax = h.x; ay = h.y; c.k = null; c.doing = c.a.on ? T('집에서 낮잠 중 (켜져 있음)') : T('집에서 자는 중');
      onScr(h.x, h.y, q => { q.fillStyle = 'rgba(0,0,0,.5)'; q.fillRect(h.x - 6, h.y, 13, 1); sprite(q, HOUSE, h.x - 6, h.y - 11, '#e8d6b0');
        sprite(q, ROOF, h.x - 7, h.y - 14, '#c8584a'); q.fillStyle = '#2a1a12'; q.fillRect(h.x - 1, h.y - 4, 3, 4);
        const fz = MeoFace(c.a); if (fz) { q.imageSmoothingEnabled = false; q.drawImage(fz, h.x - 3.84, h.y - 5.28, 7.68, 5.28); } else sprite(q, NAP, h.x - 3, h.y - 2, c.a.color);
        const zt = (t * .6 + c.off) % 3; q.fillStyle = `rgba(234,242,255,${1 - zt / 3})`; sprite(q, ZZ, h.x + 5 + Math.round(zt), h.y - 16 - Math.round(zt * 3), q.fillStyle); });
    } else {
      // the round: 14 s working at a stop, 6 s walking to the next (the tower staff stay at the tower)
      const n = c.stops.length, SEG = n > 1 ? 20 : 1, ph = n > 1 ? ((t + c.off) % (SEG * n)) : 0, si = Math.floor(ph / SEG), f = ph - si * SEG;
      const sr = fineOn && C.fine.net, rd = sr && n > 1 ? streetRound(C.fine, c) : null, w = rd ? onRound(rd, t + c.off) : null;
      const A = w ? rd.ok[w.i] : sr ? c.stops[0] : c.stops[si], B = w ? rd.ok[w.n] : c.stops[(si + 1) % n], mv = w ? w.mv : sr ? 0 : n > 1 && f > 14 ? (f - 14) / 6 : 0, e = mv * mv * (3 - 2 * mv);
      c.k = mv ? null : A; c.doing = mv ? T('{m}(으)로 가는 중', { m: T(B.name) }) : c.a.state === 'trip' ? T('여행 중 — {m} 구경', { m: T(A.name) }) : c.a.state === 'play' ? T('노는 중 — {m}', { m: T(A.name) }) : T('{m}에서 {r} 하는 중', { m: T(A.name), r: T(c.a.role) });
      ax = Math.round(A.x + (B.x - A.x) * e + (mv ? 0 : c.dx)); ay = Math.round(A.y + 7 + (B.y - A.y) * e);
      bob = mv ? (Math.floor(t * 8) % 2) : (Math.sin(t * 3 + c.ph) > .7 ? 1 : 0);
      if (w) { ax = w.x; ay = w.y; }
      if (!mv) ax += Math.round(Math.sin(t * .9 + c.ph) * 1.5);
      onScr(ax, ay, q => { q.fillStyle = 'rgba(0,0,0,.5)'; q.fillRect(ax - 3, ay, 7, 1); if (!MeoFace(c.a)) sprite(q, CAT, ax - 3, ay - 6 - bob, c.a.color); });
    }
    const [qx, qy] = toScr(ax, ay); c.sx = qx; c.sy = qy; c.bob = bob;
  }
  ctx.strokeStyle = 'rgba(143,163,199,.35)'; ctx.lineWidth = 1; ctx.strokeRect(V.x - .5, V.y - .5, V.w + 1, V.h + 1);
  const fs = 12;   // Galmuri11 is crisp at 12px
  ctx.font = `700 ${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.font = `${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`;
  ctx.font = `700 ${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`;
  const marksL = [];
  for (const k of C.marks) {
    const [sx, sy] = toScr(k.x, k.y), w = ctx.measureText(T(k.name)).width + 8, hq = k.type === 'hq' || C.sel === k;
    if (fineOn) { marksL.push([k, sx, sy, w, hq]); continue; }
    ctx.fillStyle = hq ? 'rgba(255,209,102,.95)' : 'rgba(8,12,30,.8)'; ctx.fillRect(sx - w / 2, sy + 3, w, fs + 5);
    ctx.fillStyle = hq ? '#1c1430' : '#e6edff'; ctx.fillText(T(k.name), sx, sy + 3 + (fs + 5) / 2);
  }
  if (marksL.length) {   // shape map: no box — outlined text, moved to a free spot so names don't sit on each other or on a cat's name tag
    const nt = shapePal(C.city).n > .6, used = [], hit = (r) => used.some(u => r[0] < u[0] + u[2] && u[0] < r[0] + r[2] && r[1] < u[1] + u[3] && u[1] < r[1] + r[3]);
    ctx.font = `${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`;
    for (const c of C.cats) { const w = ctx.measureText(c.sleep ? T(c.a.name) + ' zZ' : T(c.a.name)).width + 6, sy = c.sleep ? c.sy - 18 * p0 : c.sy - 28; let ty = sy - fs - 6;
      while (ty > sy - 80 && hit([c.sx - w / 2, ty, w, fs + 4])) ty -= fs + 4;   // two cats in one spot: stack the names
      c.tagY = ty; used.push([c.sx - w / 2, ty, w, fs + 4]); }
    for (const c of C.cats) if (!c.sleep) used.push([c.sx - 19, c.sy - 26, 38, 26]);
    for (const m of marksL) used.push([m[1] - 17, m[2] - 23, 34, 26]);
    ctx.font = `700 ${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`; ctx.lineJoin = 'round';
    marksL.sort((a, b) => (b[4] ? 1 : 0) - (a[4] ? 1 : 0));
    for (const [k, sx, sy, w, hq] of marksL) { const h = fs + 4;
      const spots = [[sx - w / 2, sy + 5], [sx - w / 2, sy - 25 - h], [sx + 19, sy - 11 - h / 2], [sx - 19 - w, sy - 11 - h / 2], [sx - w / 2, sy + 7 + h], [sx - w / 2, sy - 27 - h * 2]];
      const r = spots.find(q => !hit([q[0], q[1], w, h])) || spots[0]; used.push([r[0], r[1], w, h]);
      ctx.lineWidth = 4; ctx.strokeStyle = nt ? 'rgba(8,12,30,.92)' : 'rgba(255,255,255,.95)'; ctx.strokeText(T(k.name), r[0] + w / 2, r[1] + h / 2);
      ctx.fillStyle = hq ? (nt ? '#ffd166' : '#a8206e') : nt ? '#f2f5ff' : '#1c1836'; ctx.fillText(T(k.name), r[0] + w / 2, r[1] + h / 2); }
  }
  ctx.imageSmoothingEnabled = false;   // real Meowffice HD faces at a fixed screen size (32×22 css px = 1 device px per HD dot), above the map icons
  for (const c of C.cats) { const fc = MeoFace(c.a); if (!fc || c.sleep) continue; ctx.drawImage(fc, Math.round(c.sx - 19), Math.round(c.sy - 26 - c.bob * 2), 38, 26); }
  ctx.font = `${fs}px Galmuri11, "Apple SD Gothic Neo", monospace`;
  for (const c of C.cats) {
    const nm = c.sleep ? T(c.a.name) + ' zZ' : T(c.a.name), sx = c.sx, sy = c.sleep ? c.sy - 18 * p0 : c.sy - 28, w = ctx.measureText(nm).width + 6;
    if (fineOn) { const ty = (c.tagY == null ? sy - fs - 6 : c.tagY) + (fs + 4) / 2; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,12,30,.9)'; ctx.strokeText(nm, sx, ty);
      ctx.fillStyle = c.sleep ? '#b9c8e6' : c.a.color; ctx.fillText(nm, sx, ty); continue; }
    ctx.fillStyle = 'rgba(8,12,30,.7)'; ctx.fillRect(sx - w / 2, sy - fs - 6, w, fs + 4);
    ctx.fillStyle = c.sleep ? '#8fa3c7' : c.a.color; ctx.fillText(nm, sx, sy - fs / 2 - 4);
  }
  ctx.textAlign = 'left'; ctx.restore();
}

// ================================================================ loop
let last = performance.now();
let fcost = 0;
function frame(now) {
  const t = now / 1000;
  // typing in the messenger lagged 4~5 s on a big window — the globe is worked out pixel by pixel (≈100 ms a frame at 3360 px wide)
  // and left the page no time for keys. A still globe is now drawn only as often as leaves the page mostly free, and far less while a text box has the cursor.
  const ae = document.activeElement, typing = !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
  const moving = mode === 'globe' ? !!(drag || G.spin || G.dive || Math.abs(G.vy) + Math.abs(G.vp) > 1e-5) : !!(G.zin || G.dive);
  const gap = typing ? Math.max(250, fcost * 8) : moving ? 0 : mode === 'globe' ? Math.max(0, fcost * 3) : 0;
  if (now - last < gap) { requestAnimationFrame(frame); return; }
  const dt = Math.min(moving ? 50 : 400, now - last); last = now; const c0 = performance.now();
  if (mode === 'globe') drawGlobe(t, dt); else drawCity(t, dt);
  fcost += (performance.now() - c0 - fcost) * .3;
  if (G.dive && G.dive.k != null) {   // fade to the tower's night blue, then open the tower
    const a = Math.max(0, (G.dive.k - .55) / .45); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(11,16,48,${a})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (G.dive.k >= 1) { G.dive = null; G.zin = { t0: performance.now() }; location.hash = '#/city/' + TOWER; }
  }
  if (G.zin && mode === 'city' && C.m) zoomIn(now);
  requestAnimationFrame(frame);
}

// ================================================================ input
let drag = null, pinch = null;
const PTS = new Map(), pdist = () => { const [a, b] = [...PTS.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
const tip = $('tip'), card = $('card');
function hitGlobe(mx, my) {
  let best = null, bd = 22 * 22;
  for (const a of AGENTS) if (a.z > .1) { const d = (a.sx - mx) ** 2 + (a.sy - 14 - my) ** 2; if (d < bd) { bd = d; best = { html: `<b>${T(a.name)}</b> · ${T(a.role)} @${T(CITIES.find(c => c.id === a.city).ko)}`, city: a.city }; } }
  for (const c of CITIES) if (c.z > .05) { const d = (c.sx - mx) ** 2 + (c.sy - my) ** 2; if (d < bd) { bd = d; const n = AGENTS.filter(a => a.city === c.id).length; best = { html: `<b>${T(c.ko)}</b> · ${T('랜드마크')} ${c.map.marks.length}${n ? ` · ${T('고양이')} ${n}` : ''}`, city: c.id }; } }
  return best;
}
function hitCity(mx, my) {
  let best = null, bd = 20 * 20;
  for (const c of C.cats) { const sx = c.sx, sy = c.sy - 3 * C.m.s0 / NY, d = (sx - mx) ** 2 + (sy - my) ** 2; if (d < bd) { bd = d; best = { html: `<b>${T(c.a.name)}</b> · ${T(c.a.role)} — ${c.doing || ''}`, mark: c.k || c.k0, agent: c.a }; } }
  for (const k of C.marks) { const [sx, y1] = toScr(k.x, k.y), sy = y1 - 4 * C.m.s0 / NY, d = (sx - mx) ** 2 + (sy - my) ** 2; if (d < bd) { bd = d; best = { html: `<b>${T(k.name)}</b> · ${T(TYPE_KO[k.type])}`, mark: k }; } }
  return best;
}
cv.addEventListener('pointerdown', e => {
  if (G.dive) return;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
  if (mode === 'globe') { cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); G.idle = 0; G.spin = null; }
  else { PTS.set(e.pointerId, [e.clientX, e.clientY]); if (PTS.size === 2) { pinch = { d: pdist(), z: C.m.z }; drag.moved = 99; }
    else if (C.m.z > 1 || !C.m.fits) { cv.setPointerCapture(e.pointerId); drag.ox = C.m.ox; drag.oy = C.m.oy; drag.x0 = e.clientX; drag.y0 = e.clientY; } }
});
cv.addEventListener('pointermove', e => {
  if (drag && mode === 'globe') {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(1, performance.now() - drag.t), k = 1 / (G.R * PX);
    G.yaw += dx * k; G.pitch += dy * k; G.vy = dx * k / dt; G.vp = dy * k / dt; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now(); G.idle = 0; tip.hidden = true; return;
  }
  if (mode !== 'globe' && PTS.has(e.pointerId)) PTS.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && PTS.size === 2) { const [a, b] = [...PTS.values()]; zoomCity(pinch.z * pdist() / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
  if (drag && drag.ox != null) { panCity(drag.ox, e.clientX - drag.x0, drag.oy, e.clientY - drag.y0); drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0)); tip.hidden = true; return; }
  if (drag) drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
  const h = mode === 'globe' ? hitGlobe(e.clientX, e.clientY) : hitCity(e.clientX, e.clientY);
  cv.classList.toggle('point', !!h);
  if (h && e.pointerType === 'mouse') { tip.innerHTML = h.html; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.hidden = false; } else tip.hidden = true;
});
cv.addEventListener('pointerup', e => {
  PTS.delete(e.pointerId); if (PTS.size < 2) pinch = null;
  const d = drag; drag = null; cv.classList.remove('drag');
  if (!d || d.moved > 6) return;
  if (mode === 'globe') { const h = hitGlobe(e.clientX, e.clientY); if (h) location.hash = '#/city/' + h.city; else closeCard(); }   // a tap on a city goes straight in; its facts show on the map, top right (cityInfo)
  else { const h = hitCity(e.clientX, e.clientY); if (h && h.agent && h.agent.kind !== 'npc' && window.MeoMsgr) window.MeoMsgr.open(h.agent.id);   // a cat on the map opens its chat window
    else if (h && h.mark) location.hash = '#/city/' + cur.id + '/' + C.marks.indexOf(h.mark); else closeCard(); }   // a tap goes straight in; the landmark's card shows there, top right (markInfo)
});
cv.addEventListener('dblclick', e => { if (mode === 'globe') { const h = hitGlobe(e.clientX, e.clientY); if (h) location.hash = '#/city/' + h.city; } });
cv.addEventListener('pointerleave', () => { tip.hidden = true; });
cv.addEventListener('pointercancel', e => { PTS.delete(e.pointerId); pinch = null; drag = null; });
cv.addEventListener('wheel', e => { if (mode === 'globe') return; e.preventDefault();
  zoomCity(C.m.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0025)), e.clientX, e.clientY); }, { passive: false });
addEventListener('keydown', e => {
  if (e.key === 'Escape' && location.hash.startsWith('#/tower')) { location.hash = location.hash.startsWith('#/tower/meet') ? '#/tower' : '#/city/' + TOWER; return; }
  if (e.key === 'Escape') { if (!card.hidden) closeCard(); else if (window.Street.isOpen()) location.hash = '#/city/' + cur.id; else if (mode === 'city') location.hash = '#/'; }
  if (mode === 'globe') { const k = { ArrowLeft: [-.08, 0], ArrowRight: [.08, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (k) { G.yaw += k[0]; G.pitch += k[1]; G.idle = 0; } }
});
function closeCard() { card.hidden = true; G.sel = null; C.sel = null; }
function selectCity(id) {
  const c = CITIES.find(c => c.id === id), here = AGENTS.filter(a => a.city === id);
  G.sel = id; faceCity(c);
  card.innerHTML = `<h3>${c.tower ? '🏢 ' : ''}${T(c.ko)} ${LANG === 'en' ? '' : `<span class="k">${c.en}</span>`}</h3>
    ${c.tower ? `<div class="k">${T('냥피스 타워 — 컨시어지와 오피스 관리자만 있는 곳')}</div>` : ''}
    <div><span class="k">${T('랜드마크')}</span> ${c.map.marks.length}</div>
    <div><span class="k">${T('여기 있는 고양이')}</span>${here.length ? '' : ' ' + T('없음')}</div>
    ${here.length ? '<ul>' + here.map(a => `<li>${T(a.name)} <span class="k">— ${T(a.role)}</span></li>`).join('') + '</ul>' : ''}
    <button class="btn main" id="enter">${T('이 도시로 들어가기 ▶')}</button>`;
  card.hidden = false; $('enter').onclick = () => { location.hash = '#/city/' + id; };
}
function cityInfo(c) {   // what the globe's city card used to say, shown on the city map instead
  markInfo(null); const el = $('markinfo'), here = AGENTS.filter(a => a.city === c.id);
  el.innerHTML = `<h3>${c.tower ? '🏢 ' : ''}${T(c.ko)} ${LANG === 'en' ? '' : `<span class="k">${c.en}</span>`}</h3>
    ${c.tower ? `<div class="k">${T('냥피스 타워 — 컨시어지와 오피스 관리자만 있는 곳')}</div>` : ''}
    <div><span class="k">${T('랜드마크')}</span> ${c.map.marks.length}</div>
    <div><span class="k">${T('여기 있는 고양이')}</span>${here.length ? '' : ' ' + T('없음')}</div>
    ${here.length ? '<ul>' + here.map(a => `<li>${T(a.name)} <span class="k">— ${T(a.role)}</span></li>`).join('') + '</ul>' : ''}`;
  el.hidden = false;
}
function markInfo(k) {
  let el = $('markinfo'); if (!el) { el = document.createElement('div'); el.className = 'ui'; el.id = 'markinfo'; document.body.appendChild(el);
    el.addEventListener('click', e => { if (e.target.closest('h3')) el.classList.toggle('open'); }); }   // phones: folded to its title, tap to open
  el.classList.remove('open');
  if (!k) { el.hidden = true; return; }
  const here = C.cats.filter(c => c.k === k);
  el.innerHTML = `<h3>${T(k.name)}</h3><div class="k">${T(TYPE_KO[k.type])}</div>
    ${k.type === 'hq' ? `<div>${T('컨시어지와 오피스 관리자가 있는 곳. 여기서 고양이들을 세계 곳곳으로 보낸다냥.')}</div>` : ''}
    <div><span class="k">${T('여기 있는 고양이')}</span> ${here.length ? here.map(c => T(c.a.name)).join(', ') : T('없음')}</div>
    ${k.type === 'hq' ? `<button class="btn main" id="intower2">${T('냥피스 타워로 들어가기 ▶')}</button>` : ''}`;
  el.hidden = false; if ($('intower2')) $('intower2').onclick = () => { location.hash = '#/tower'; };
}
function openMark(k) {
  const here = C.cats.filter(c => c.k === k);
  C.sel = k;
  card.innerHTML = `<h3>${T(k.name)}</h3><div class="k">${T(TYPE_KO[k.type])}</div>
    ${k.type === 'hq' ? `<div>${T('컨시어지와 오피스 관리자가 있는 곳. 여기서 고양이들을 세계 곳곳으로 보낸다냥.')}</div>` : ''}
    <div><span class="k">${T('여기 있는 고양이')}</span> ${here.length ? here.map(c => T(c.a.name)).join(', ') : T('없음')}</div>
    ${k.type === 'hq' ? `<button class="btn main" id="intower">${T('냥피스 타워로 들어가기 ▶')}</button> <button class="btn" id="enter">${T('앞 거리 보기')}</button>`
      : `<button class="btn main" id="enter">${T('거리로 가 보기 ▶')}</button>`}`;
  card.hidden = false; $('enter').onclick = () => { location.hash = '#/city/' + cur.id + '/' + C.marks.indexOf(k); };
  if ($('intower')) $('intower').onclick = () => { location.hash = '#/tower'; };   // Meoworld's own tower (tower.js), not the 0.4.x floors
}

// ================================================================ routing
// Globe → office in one go: after the globe dive the tower city's map comes up out of the night blue,
// zooms (to 3×) onto the tower, and the office fades in over it. The office is Meoworld's own Meowffice copy (/meowffice/,
// ?mw=tower: the tower's own floors, same theme and scale settings) in a frame; it was loading since the dive began.
const officeSrc = () => { let s = null; try { s = localStorage.getItem('mw.lang'); } catch (e) {}
  return `${towerURL()}&mw=tower&species=cat${s ? '' : '&lang=' + LANG}`; };   // no language chosen yet: the same one as this page   // Meoworld's office is cats only
function officeFrame() {
  let f = $('office');
  if (!f) { f = document.createElement('iframe'); f.id = 'office'; f.title = T('냥피스 타워'); f.src = officeSrc(); document.body.appendChild(f); }
  return f;
}
function officeShow(on) {
  const f = on ? officeFrame() : $('office');
  if (!f) return;
  f.classList.toggle('on', on); f.style.visibility = ''; f.style.opacity = '';
  let b = $('officeback');   // Meoworld's own way back to the city map, in Meoworld's look (the frame's city button is hidden)
  if (on && !b) { b = document.createElement('button'); b.id = 'officeback'; b.className = 'btn small'; b.onclick = () => { location.hash = '#/city/' + TOWER; }; document.body.appendChild(b); }
  if (b) { b.textContent = T('◀ 도시로'); b.hidden = !on; }
  if (!on) document.body.classList.remove('officesheet');
  document.body.classList.toggle('inoffice', on);   // the messenger button stays over the office
  if (on) setTimeout(() => { try { f.focus(); } catch {} }, 50);
  // the city map shows behind the building. A frame is see-through only when its colour scheme equals the page inside, so follow it (the office theme can change).
  clearInterval(officeShow.cs); const cs = () => { try { f.style.colorScheme = getComputedStyle(f.contentDocument.documentElement).colorScheme || ''; } catch {} };
  if (on) { cs(); officeShow.cs = setInterval(cs, 1500); }
}
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data && e.data.t === 'mw-sheet') { document.body.classList.toggle('officesheet', !!e.data.on); return; }   // the office's settings come in front of the messenger
  if (e.origin !== location.origin || !e.data || e.data.t !== 'mw-leave') return;
  location.hash = '#/city/' + TOWER;
});
function zoomIn(now) {
  const z = G.zin, k = Math.min(1, (now - z.t0) / 750), hq = C.marks.find(x => x.type === 'hq');
  const f = officeFrame(); f.style.visibility = 'visible';
  if (!hq) { G.zin = null; document.body.classList.remove('diving'); location.hash = '#/tower'; return; }
  const m = C.m;
  if (z.p == null) { zoomCity(1, W / 2, H / 2); z.p = toScr(hq.x, hq.y); }
  const e = k < .15 ? 0 : (k - .15) / .85, ee = e * e * (3 - 2 * e), zz = 1 + 2 * ee;
  m.z = zz; m.s = m.s0 * zz; m.w = m.s * 2;
  m.ox = z.p[0] + (W / 2 - z.p[0]) * ee - hq.x * m.s / NY; m.oy = z.p[1] + (H / 2 - z.p[1]) * ee - hq.y * m.s / NY; clampView();
  const nav = Math.max(0, 1 - k / .2);   // out of the night blue
  if (nav) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(11,16,48,${nav})`; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  f.style.opacity = Math.max(0, (k - .7) / .3);
  if (k >= 1) { G.zin = null; document.body.classList.remove('diving'); location.hash = '#/tower'; }
}

function route() {
  window.MeoTower = TOWER;
  const tw = location.hash.match(/^#\/tower(\/meet)?/);   // inside the tower (tower.js): the five rooms, the meeting room
  if (tw && tw[1]) { officeShow(false); closeCard(); tip.hidden = true; window.Street.close(); window.Tower.open('meet'); return; }
  if (window.Tower) window.Tower.close();
  if (tw) { closeCard(); tip.hidden = true; window.Street.close();
    const tc = CITIES.find(c => c.id === TOWER);   // the tower city's map stays drawn behind the building (opened straight at #/tower: build it)
    if (tc && (cur !== tc || mode !== 'city')) { mode = 'city'; cur = tc; resize(); buildCity(tc); }
    officeShow(true); return; }
  if (!G.zin) officeShow(false);
  const m = location.hash.match(/^#\/city\/([a-z]+)(?:\/(\d+))?/), c = m && CITIES.find(c => c.id === m[1]);
  if (c && m[2] != null && (c.map.marks[+m[2]] || [])[1] === 'hq') { window.MeoGoAgent = null; location.replace('#/tower'); return; }   // the Meowffice Tower needs no street picture, it opens the office at once
  closeCard(); tip.hidden = true;
  if (c) {
    if (cur !== c || mode !== 'city') { mode = 'city'; cur = c; buildCity(c); }
    let k = m[2] != null && C.marks[+m[2]];
    if (window.MeoGoAgent) { const q = !k && C.cats.find(x => x.a.id === window.MeoGoAgent); window.MeoGoAgent = null;   // "show on the map" goes into the landmark the cat is at, when that landmark has its own picture
      if (q && q.k && window.Street.has(c.id, q.k.name)) { location.replace('#/city/' + c.id + '/' + C.marks.indexOf(q.k)); return; } }
    if (G.hq) { G.hq = false; const hq = !k && C.marks.find(x => x.type === 'hq'); if (hq) setTimeout(() => openMark(hq), 0); }   // after the dive: the tower card, one tap from the office
    if (k) window.Street.open(c, k, C.cats.filter(x => x.k === k).map(x => x.a), () => { location.hash = '#/city/' + c.id; });
    else window.Street.close(); if (k) markInfo(k); else cityInfo(c); document.body.classList.add('incity'); cv.classList.add('city');
    $('logo').hidden = true; $('cityhead').hidden = false;
    $('cityname').textContent = (c.tower ? '🏢 ' : '') + T(c.ko);
    const n = AGENTS.filter(a => a.city === c.id).length;
    $('citysub').textContent = `${LANG === 'en' ? '' : c.en + ' · '}${T('랜드마크')} ${c.map.marks.length}`;
    $('hint').textContent = T('휠·두 손가락으로 확대(3배까지) · 끌어서 이동 · 랜드마크나 고양이를 누르면 정보 · Esc 는 지구로') + (c.map.geo ? ' · ' + T('지형 © OpenStreetMap 기여자') : '');
  } else {
    window.Street.close();
    if (mode === 'city' && cur) { G.sel = null; faceCity(cur); }
    mode = 'globe'; cur = null; document.body.classList.remove('incity'); cv.classList.remove('city');
    $('logo').hidden = false; $('cityhead').hidden = true;
    $('hint').textContent = T('끌어서 돌리기 · 도시를 누르면 들어가기');
  }
  $('citysel').value = c ? c.id : '';
  resize();
}
addEventListener('hashchange', route);
// The agents moved (roaming every 3–5 h, or gather / scatter — live.js): the globe, the open city map and the counts follow.
addEventListener('meomove', () => {
  placeGlobe(); langStatic();
  if (mode === 'city' && cur && !window.Street.isOpen()) { closeCard(); buildCity(cur); route(); }
});
$('back').onclick = () => { location.hash = '#/'; };
// Three steps: globe → the tower city (the tower button dives there and opens the tower card) → Meoworld's own Meowffice
// (at /meowffice/) in this tab, straight into the floors: ?world=<city> skips its street title screen and turns its
// city button into "back to this city". Same host as this page: 127.0.0.1 stays plain http, the Serve address https.
const towerURL = () => `${MEOWFFICE}?world=${TOWER}`;
// Mode: Meowffice mode = the copy's floors at /meowffice/, Meoworld mode = this page. Kept on this device; the copy's
// settings switch back with ?mode=world.
{ const q = new URLSearchParams(location.search);
  // the door (/) opens the mode this device used last. Opening this page is using Meoworld.
  if (window.parent === window && OPT.mode !== 'world') { OPT.mode = 'world'; saveOpt(); }
  if (q.get('mode') === 'world') history.replaceState(null, '', location.pathname + location.hash); }
$('tower').onclick = () => {
  if (G.dive) return;
  const c = CITIES.find(c => c.id === TOWER);
  officeFrame();
  if (reduce) { location.hash = '#/tower'; return; }
  closeCard(); tip.hidden = true; G.sel = TOWER; faceCity(c); G.spin.t0 = performance.now(); G.spin.dur = 350;   // every stage twice as fast
  G.dive = { c, t0: performance.now() + 375 }; document.body.classList.add('diving');
};
$('settings').onclick = () => {
  card.innerHTML = `<h3>${T('설정')}</h3>`
    + `<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:2px solid #3b4a7a"><div style="white-space:nowrap"><b>${T('보기 방식')}</b> <label style="margin-left:10px;white-space:nowrap"><input type="radio" name="optmode" value="office"> ${T('냥피스')}</label> <label style="margin-left:10px;white-space:nowrap"><input type="radio" name="optmode" value="world" checked> ${T('냥월드')}</label></div>`
    + `<div class="k">${T('냥피스 = 건물 층마다 사무실. 냥월드 = 지구·도시에 흩어진 고양이들.')}</div></div>`
    + `<div class="statbox">${statHTML}</div>`   // the mode switch is always first in settings; the head count moved from the corner of the screen into this card
    + `<label class="opt" style="display:block;margin-bottom:8px">${T('언어')} <select id="optlang">` + LANGS.map(l => `<option value="${l}"${l === LANG ? ' selected' : ''}>${LANG_NAME[l]}</option>`).join('') + '</select></label>'
    + `<label class="opt"><input type="checkbox" id="optgrid"> ${T('지구에 위도·경도선 보이기')}</label>`
    + `<label class="opt" style="display:block;margin-top:8px"><input type="checkbox" id="optwx"${OPT.weather !== false ? ' checked' : ''}> ${T('날씨 효과 (실제 날씨: 흐림·비·눈·안개)')}</label>`
    + `<label class="opt" style="display:block;margin-top:8px">${T('도시 지도 모양')} <select id="optmap"><option value="fine">${T('도형 지도')}</option><option value="dot"${OPT.map === 'dot' ? ' selected' : ''}>${T('도트 지도')}</option></select></label>`
    + `<label class="opt" style="display:block;margin-top:8px">${T('냥피스 타워를 세울 도시')} <select id="opttower">`
    + CITIES.map(c => `<option value="${c.id}"${c.id === TOWER ? ' selected' : ''}>${T(c.ko)}</option>`).join('') + '</select></label>'
    + `<div class="k">${T('컨시어지와 오피스 관리자는 타워에 같이 산다냥. 바꾸면 다시 그린다.')}</div>`
    + `<div style="margin-top:10px">${T('다른 동물도 가끔 거리에 나오게 (기본은 고양이만)')}</div>`
    + [['dog', '개'], ['dino', '공룡'], ['sea', '바다 동물'], ['mammal', '다른 포유류']].map(([k, n]) => `<label class="opt" style="display:inline-block;margin-right:10px"><input type="checkbox" class="optguest" value="${k}"${(OPT.guests || []).includes(k) ? ' checked' : ''}> ${T(n)}</label>`).join('');
  document.querySelectorAll('input[name=optmode]').forEach(el => el.onchange = () => { if (el.value === 'office' && el.checked) { OPT.mode = 'office'; saveOpt(); location.href = towerURL(); } });
  $('optlang').onchange = e => { setLang(e.target.value); $('settings').onclick(); };
  card.hidden = false; const cb = $('optgrid'); cb.checked = !!OPT.grid; cb.onchange = () => { OPT.grid = cb.checked; saveOpt(); };
  document.querySelectorAll('.optguest').forEach(el => el.onchange = () => { OPT.guests = [...document.querySelectorAll('.optguest')].filter(e => e.checked).map(e => e.value); saveOpt(); });
  $('optmap').onchange = e => { OPT.map = e.target.value; saveOpt(); };
  $('optwx').onchange = e => { OPT.weather = e.target.checked; saveOpt(); if (OPT.weather && window.MeoWxPull) window.MeoWxPull(); };
  $('opttower').onchange = e => { OPT.tower = e.target.value; saveOpt(); location.hash = '#/'; location.reload(); };
};
const langBtn = document.createElement('button'); langBtn.className = 'btn small'; langBtn.id = 'lang';
langBtn.onclick = () => setLang(LANGS[(LANGS.indexOf(LANG) + 1) % LANGS.length]);
document.querySelector('#status .pick').after(langBtn);
langBtn.after($('settings')); $('settings').className = 'btn small gear'; $('settings').textContent = '⚙';   // settings = a gear next to the language button
let statHTML = '';
function langStatic() {
  langBtn.textContent = LANG.toUpperCase(); langBtn.title = LANG_NAME[LANG] + ' — ' + T('눌러서 언어 바꾸기');   // text that sits in index.html or is built once; redone when the language changes
  document.title = T('냥월드');
  const set = (sel, k) => { const e = document.querySelector(sel); if (e) e.textContent = T(k); };
  set('#logo h1', '냥월드'); set('#logo .sub', '고양이 에이전트들이 전 세계에서 재택 중');
  set('#back', '◀ 지구로'); set('#feed .t', '최근 소식'); set('#msgmenu', '💬 메신저'); set('#tower', '냥피스 타워'); $('settings').title = T('설정'); $('settings').setAttribute('aria-label', T('설정'));
  const pk = document.querySelector('.pick'); if (pk && pk.firstChild && pk.firstChild.nodeType === 3) pk.firstChild.textContent = T('도시') + ' ';
  cv.setAttribute('aria-label', T('냥월드 지도'));
  const v = $('citysel').value;
  $('citysel').innerHTML = `<option value="">${T('— 지구 —')}</option>` + CITIES.map(c => `<option value="${c.id}">${T(c.ko)}</option>`).join(''); $('citysel').value = v;
  statHTML = `<div><span class="live"></span>${T('<b>{a}</b> 마리 일하는 중 · <b>{b}</b> 자는 중 · <b>{c}</b> 노는 중 · <b>{d}</b> 개 도시', { a: AGENTS.filter(a => a.state === 'work').length, b: AGENTS.filter(a => a.state === 'nap' || a.state === 'sleep').length, c: AGENTS.filter(a => a.state === 'play' || a.state === 'trip').length, d: new Set(AGENTS.map(a => a.city)).size })}</div><div>${T('도시 {n} · NPC <b>{m}</b> (정보만)', { n: CITIES.length, m: CITIES.length * 100 })}</div>`;
}
langStatic();
addEventListener('meolang', () => { langStatic(); msgs.innerHTML = ''; feedSig = ''; push(); push(); const open = !card.hidden && card.querySelector('#optlang'); route(); if (open) $('settings').onclick(); });
$('citysel').onchange = e => { location.hash = e.target.value ? '#/city/' + e.target.value : '#/'; };
const msgs = $('msgs'); let fi = 0;
let feedSig = '';
function push() {   // the agents' real last words (live.js), the newest three; the sample lines only when the Meowffice is not answering
  const real = AGENTS.filter(a => a.real && a.said).sort((p, q) => (q.last || 0) - (p.last || 0)).slice(0, 3).reverse();
  if (real.length) {
    const h = (x) => String(x).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const sig = real.map(a => a.id + a.last).join('|') + document.documentElement.lang; if (sig === feedSig) return; feedSig = sig;
    msgs.innerHTML = real.map(a => `<div class="msg"><span class="who">${h(T(a.name))}</span> <span class="where">@${h(T((CITIES.find(c => c.id === a.city) || {}).ko || ''))}</span><br>${h(a.said.replace(/\s+/g, ' ').slice(0, 90))}${a.said.length > 90 ? '…' : ''}</div>`).join('');
    return;
  }
  if (AGENTS.some(a => a.real)) { msgs.innerHTML = ''; return; }   // the Meowffice answers but nobody has said anything yet: no sample lines
  if (!FEED.length) return;
  const [w, c, m] = FEED[fi++ % FEED.length], el = document.createElement('div');
  el.className = 'msg'; el.innerHTML = `<span class="who">${T(w)}</span> <span class="where">@${T(c)}</span><br>${T(m)}`;
  msgs.appendChild(el); while (msgs.children.length > 3) msgs.firstChild.remove();
}
push(); push(); setInterval(push, 4000);
route();
requestAnimationFrame(frame);
