/* office.js — the office itself: rooms, cats, bots, wall monitors, info sheet, popups, settings.
 *
 * EN: render(data) builds the rooms from /api/office (only when the set of rooms/cats changes; otherwise it
 *     updates cells in place), and a 300 ms timer redraws the sprites. Start reading at render(), then
 *     need() (the "?" and "!" marks), then the popups. The chat popup lives in chat.js.
 * KO: render(data) 가 /api/office 로 방을 짓는다(방·고양이 구성이 바뀔 때만 새로 짓고, 아니면 칸만 고친다). 300ms 타이머가
 *     그림을 다시 그린다. render() → need()(머리 위 "?"·"!") → 팝업 순서로 읽으면 된다. 대화 팝업은 chat.js.
 * JA: render(data) が /api/office から部屋を組み立てる（部屋や猫の構成が変わった時だけ作り直し、それ以外はセルだけ更新）。
 *     300ms のタイマーがドット絵を描き直す。render() → need()（頭上の「?」「!」）→ ポップアップの順に読む。会話ポップアップは chat.js。
 */
'use strict';

// Room themes: wall colour, floor pattern, wall decoration, floor props. `wallH` = taller wall for wall-mounted things.
const THEME = {
  control: { wall: '#5b6b8c', dark: '#3a4560', floor: 'wood', deco: 'plain', wallH: 46, floorDeco: [['end', 'plant0']] },
  news:    { wall: '#7a5c8c', dark: '#4e3a5a', floor: 'carpet', deco: 'plain', wallH: 46, floorDeco: [['start', 'plant1']] },
  lab:     { wall: '#4f7a78', dark: '#30504e', floor: 'tile', deco: 'plant', floorDeco: [['end', 'plant2']] },
  server:  { wall: '#2f5560', dark: '#1c363e', floor: 'server', deco: 'clock', floorDeco: [['start', 'plant1']] },
  dev:     { wall: '#5d6274', dark: '#3a3e4c', floor: 'darkwood', deco: 'clock', floorDeco: [['start', 'tower'], ['end', 'plant0']] },
  game:    { wall: '#3c3556', dark: '#241f36', floor: 'neon', deco: 'poster' },
  mail:    { wall: '#8c6b4f', dark: '#5a4330', floor: 'beige', deco: 'mail', floorDeco: [['end', 'plant1']] },
  meeting: { wall: '#6b7f5c', dark: '#44543a', floor: 'carpet', deco: 'board', floorDeco: [['start', 'plant1'], ['end', 'plant0']] },
  lobby:   { wall: '#7d8a80', dark: '#4f5a52', floor: 'lobby', deco: 'info', floorDeco: [['start', 'plant2'], ['start', 'plant0'], ['end', 'plant1'], ['end', 'plant2']] },
  lounge:  { wall: '#8c5c6b', dark: '#5a3a45', floor: 'purple', deco: 'lamp', floorDeco: [['start', 'tower'], ['end', 'plant2'], ['end', 'plant0']] },
};
const RANK = { permission: 0, error: 1, working: 2, idle: 3, away: 4, sleep: 5 };

// ── Settings: pixel-art upscaling and text style, per device.
let artScale = [1, 2, 4].includes(+ls('mw.art')) ? +ls('mw.art') : 1;
if (window.Sprites && Sprites.setArt) Sprites.setArt(artScale);
// Text style: pixel or smooth. (Older versions had 'pixel-s' / 'pixel-l': 'pixel-l' becomes 'pixel' one size up.)
const TEXT_SIZES = ['s', 'm', 'l', 'xl'];
const FONT_MODES = ['pixel', 'smooth'];
if (ls('mw.font') === 'pixel-l') { const i = TEXT_SIZES.indexOf(ls('mw.textSize') || 'm'); ls('mw.textSize', TEXT_SIZES[Math.min(3, (i < 0 ? 1 : i) + 1)]); }
if (/^pixel-/.test(ls('mw.font') || '')) ls('mw.font', 'pixel');
let fontMode = FONT_MODES.includes(ls('mw.font')) ? ls('mw.font') : 'pixel';
const applyFont = () => { const c = document.documentElement.classList; c.remove('font-pixel', 'font-smooth'); c.add('font-' + fontMode); };
applyFont();
// Text size: small / medium / large / extra large, the same pixel sizes in both styles (style.css "Text size").
let textSize = TEXT_SIZES.includes(ls('mw.textSize')) ? ls('mw.textSize') : 'm';
const applyTextSize = () => { const c = document.documentElement.classList; c.remove('ts-s', 'ts-l', 'ts-xl'); if (textSize !== 'm') c.add('ts-' + textSize); };
applyTextSize();
// Office position on wide windows: left / center / right (style.css "Office position").
const OFFICE_POS = ['l', 'c', 'r'];
let officePos = OFFICE_POS.includes(ls('mw.officePos')) ? ls('mw.officePos') : 'c';
const applyOfficePos = () => { const c = document.documentElement.classList; c.remove('opos-l', 'opos-r'); if (officePos !== 'c' && !CHAT_ONLY) c.add('opos-' + officePos); };
applyOfficePos();
// "Phone" = the same narrow-screen test used for the narrow office default below.
const PHONE_MQ = matchMedia('(max-width: 767px)');
const isPhone = () => PHONE_MQ.matches;

let data = null;
let frame = 0;
const cells = new Map();   // key → {kind, canvas, ctx, item, look, el}
let roomSig = '';

// ── Sprite canvases and the optional Scale2x (EPX) upscaling ──
// EN: Sprites are always drawn at base resolution on an offscreen canvas; flush() copies it to the visible canvas
//     at 1×, or smooths it with EPX once (2×) or twice (4×). The CSS size never changes, only the backing pixels.
//     At 4× ("HD" in Settings) Sprites.hd adds rounded corners, shading and face detail; plain canvases (dials, text) skip that.
// KO: 그림은 늘 원래 해상도로 화면 밖 캔버스에 그리고, flush() 가 보이는 캔버스로 옮긴다(1×), 또는 EPX 로 한 번(2×)·두 번(4×) 다듬는다.
//     CSS 크기는 그대로이고 픽셀 수만 바뀐다.
// JA: ドット絵は常に元の解像度で画面外キャンバスに描き、flush() が表示用キャンバスへ写す（1×）、または EPX で 1 回（2×）・2 回（4×）
//     なめらかにする。CSS の大きさは変わらず、ピクセル数だけが変わる。
function canvas(cls, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.className = cls; return cv;
}
function pixOf(cv) {
  if (!cv._pix) { const b = document.createElement('canvas'); b.width = cv._bw || cv.width; b.height = cv._bh || cv.height; cv._bw = b.width; cv._bh = b.height; cv._pix = { base: b, ctx: b.getContext('2d') }; }
  return cv._pix;
}
function epx(src, w, h) {
  const out = new Uint32Array(w * h * 4), W2 = w * 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = src[y * w + x], A = y > 0 ? src[(y - 1) * w + x] : P, D = y < h - 1 ? src[(y + 1) * w + x] : P;
    const C = x > 0 ? src[y * w + x - 1] : P, B = x < w - 1 ? src[y * w + x + 1] : P;
    const o = (y * 2) * W2 + x * 2;
    out[o] = C === A && C !== D && A !== B ? A : P;
    out[o + 1] = A === B && A !== C && B !== D ? B : P;
    out[o + W2] = D === C && D !== B && C !== A ? C : P;
    out[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
  }
  return out;
}
function flush(cv) {
  const p = pixOf(cv), w = cv._bw, h = cv._bh, s = artScale;
  if (cv.width !== w * s || cv.height !== h * s) { cv.width = w * s; cv.height = h * s; p.last = null; }
  const g = cv.getContext('2d');
  if (s === 1) { g.clearRect(0, 0, w, h); g.drawImage(p.base, 0, 0); return; }
  let px = new Uint32Array(p.ctx.getImageData(0, 0, w, h).data.buffer), cw = w, ch = h;
  if (s === 4) {   // HD: Sprites.hd does the two EPX steps and the rest; skipped when the picture has not changed
    const key = s + (cv._plain ? 'p' : 'h');
    if (p.key === key && p.last && p.last.length === px.length && px.every((v, i) => v === p.last[i])) return;
    p.key = key; p.last = px.slice();
    if (!cv._plain) { g.putImageData(new ImageData(new Uint8ClampedArray(S.hd(px, w, h, p.ctx._hd, p.ctx._hdE, p.ctx._hdK, p.ctx._hdB).buffer), w * 4, h * 4), 0, 0); return; }
  } else p.last = null;
  for (let k = 1; k < s; k *= 2) { px = epx(px, cw, ch); cw *= 2; ch *= 2; }
  g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), cw, ch), 0, 0);
}
// Draw into a sprite canvas: fn gets the base-resolution context. plain = no HD shading (dials, text, windows).
function paint(cv, fn, plain) { const p = pixOf(cv); p.ctx._hd = p.ctx._hdE = p.ctx._hdK = p.ctx._hdB = null; if (plain) cv._plain = true; fn(p.ctx); flush(cv); }

function draw(c) {
  if (c.chair && c.chair.width !== c.chair._bw * artScale) paint(c.chair, S.drawChair);   // static: only on first draw / art scale change
  paint(c.canvas, (g) => {
    if (c.kind === 'desk') S.drawDesk(g, c.item, c.look, frame, !need(c.item), ROAM.has(c.item.id), !!c.chair);
    else if (c.kind === 'sofa') S.drawSofa(g, c.look, frame, c.item);
    else if (c.kind === 'tower') S.drawTower(g, frame);
    else S.drawCabinet(g, c.item, frame);
  });
}
setInterval(() => { if (document.hidden) return; if (!reduced) frame++; roamTick(); cells.forEach(draw); }, 300);

// ── Roaming: idle agents now and then leave the desk ──
// EN: An idle agent (nothing to ask or report) sometimes walks off to exercise on the floor, look at a plant or the
//     window, climb the cat tower and nap on it, or do its own species thing, then walks back. Driven by the frame tick
//     above; the sprite sits in the room's .roam layer and moves with a CSS transform (no layout per frame). At most a
//     third of a room's idle agents roam at once (one on phones); none with reduced motion, in the lounge or while
//     dragging. The moment the agent's state changes it is back at its desk (roamTick and updateAgentCell).
const ROAM = new Map();   // agent id → plan {start, out, act, end, from, to, pose, el, room, left}
const ROAM_SPEED = 3;     // base px per frame while walking
function roamOK(c) {
  const a = c.item;
  return !a.npc && !reduced && !window.mwDragging && a.state === 'idle' && !a.panic && !need(a) && c.el.isConnected && c.el.offsetWidth > 0 &&
    c.el.closest('.room')?.dataset.theme !== 'lounge';
}
function roamEnd(id) {
  const r = ROAM.get(id);
  if (!r) return;
  r.el.remove(); ROAM.delete(id);
  const c = cells.get('a:' + id); if (c) draw(c);
}
// Where things are on this room's floor, in CSS px from the floor's padding box (read once, when a roam starts).
function roamSpots(floor, P) {
  const off = (el) => { let x = 0, y = 0; for (let e = el; e && e !== floor; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  const W = floor.clientWidth, H = floor.clientHeight, spots = { W, H, tower: [], plant: [], window: [] };
  floor.querySelectorAll('canvas.deco').forEach((cv) => {
    if (cv.hidden) return;
    const [x, y] = off(cv);
    if (cv.classList.contains('tower')) spots.tower.push([x + 21 * P, y + 4 * P], [x + 8 * P, y + 13 * P]);   // top and middle decks
    else spots.plant.push([x < W / 2 ? x + 26 * P : x - 10 * P, y + 26 * P]);                               // beside the pot
  });
  const room = floor.closest('.room'), wall = room.querySelector('.wall');
  if (!wall.querySelector('.gauges, .boards, .offboard')) {   // a wall with windows (64-px tile, window centre at 18)
    const dx = floor.getBoundingClientRect().left - wall.getBoundingClientRect().left, z = (floor.getBoundingClientRect().width / floor.offsetWidth) || 1;
    for (let k = 0; k < 12; k++) { const x = (18 + 64 * k) * P - dx / z; if (x > 16 * P && x < W - 16 * P) spots.window.push([x, 2 * P]); }
  }
  spots.cabs = [...floor.querySelectorAll('.cab-cell')].map((el) => off(el)[0] + el.offsetWidth / 2);   // bots stand on the floor too
  spots.desk = (cell) => { const [x, y] = off(cell.querySelector('canvas')); return [x + 18 * P, y + 23 * P]; };   // the seat line = the lane behind the desks (roamPath)
  // Obstacles: the desk / bot drawings themselves (not their name labels: walking in front of a desk is fine) as
  // [x0, y0, x1, y1, cell].
  spots.blocks = [...floor.querySelectorAll('.desks > .cell')].map((el) => { const cv = el.querySelector('canvas'), [x, y] = off(cv); return [x, y, x + cv.offsetWidth, y + cv.offsetHeight, el]; });
  // Depth by the feet line: each desk / bot / prop gets z = 2 × its bottom edge; a roamer gets 2 × its feet + 1.
  // Things on a desk (laptop, mug, bubble, badge, name label) take the desk's own floor line; the chair behind it has its
  // own (its seat, 23 art px down), so an agent walking back to the seat stands in front of the chair, behind the desk.
  // The cell itself gets no z-index (that would make it one layer), its children do.
  // A floor that is not shown (another floor is open) measures 0 everywhere: keep the depths it had, or the chair
  // (0 + its seat line) would end up in front of the desk and the agent (0).
  if (W && H) for (const [, y0, , y1, el] of spots.blocks) {
    el.style.zIndex = '';
    for (const ch of el.children) ch.style.zIndex = ch.classList.contains('chair') ? roamDepth(y0 + 23 * P) : roamDepth(y1);
  }
  let towerZ = 0;
  floor.querySelectorAll('canvas.deco').forEach((cv) => { const z = roamDepth(off(cv)[1] + cv.offsetHeight); cv.style.zIndex = z; if (cv.classList.contains('tower')) towerZ = Math.max(towerZ, z); });
  spots.towerZ = towerZ;
  return spots;
}
// Walk only through open floor: a coarse grid (4 base px) over the floor, breadth-first search from the agent's seat to
// the free cell nearest the goal. Returns waypoints or null.
// EN: Nobody walks through a desk, not even their own. A desk cell blocks two bands: the desk body (front) and the seat
//     area (chair and whoever sits there). Between them one grid row stays open — the lane behind the desks, at the seat
//     line. An agent gets up into that lane, walks behind the row (in front of the chairs, hidden up to the waist by the
//     desks) to the end of the row, and only there steps out onto the open floor. Desks standing side by side leave no
//     gap (the body band is padded for the walker's width), so the way is always around the row.
// KO: 책상은 아무도 통과하지 않는다(자기 책상도). 책상 칸은 두 띠를 막는다: 책상 몸통(앞)과 자리(의자와 앉은 동물). 그 사이
//     격자 한 줄만 열려 있다 — 책상 뒤 통로(의자 높이). 일어난 에이전트는 그 통로로 책상 줄 뒤를 따라(의자 앞, 책상에 허리까지
//     가려진 채) 줄 끝까지 가서야 바닥으로 나온다. 나란히 붙은 책상 사이는 막혀 있어서(몸 너비만큼 여유) 늘 줄을 돌아서 간다.
// JA: 机は誰も通り抜けない（自分の机も）。机のセルは 2 つの帯をふさぐ：机本体（手前）と席（椅子と座っている動物）。その間の
//     グリッド 1 行だけが開いている — 机の後ろの通路（椅子の高さ）。立ち上がったエージェントはその通路で机の列の後ろを
//     （椅子の前、机に腰まで隠れて）列の端まで歩き、そこで初めて床に出る。並んだ机の間はふさがれていて、必ず列を回り込む。
function roamPath(sp, P, from, to, own) {
  const g = 4 * P, cols = Math.max(1, Math.floor(sp.W / g)), rows = Math.max(1, Math.floor(sp.H / g));
  const blocked = new Uint8Array(cols * rows), padX = 7 * P, padTop = 2 * P, padBot = 1 * P;
  for (const [x0, y0, x1, y1, el] of sp.blocks) {
    const c0 = Math.max(0, Math.floor((x0 - padX) / g)), c1 = Math.min(cols - 1, Math.floor((x1 + padX) / g));
    const r0 = Math.max(0, Math.floor((y0 - padTop) / g)), r1 = Math.min(rows - 1, Math.floor((y1 + padBot) / g));
    const lane = el.classList.contains('cab-cell') ? -1 : Math.floor((y0 + 23 * P) / g);   // bots have no lane: solid
    for (let r = r0; r <= r1; r++) {
      if (r === lane) continue;
      // the seat band is only as wide as the desk itself (no padding): the lane's ends stay open
      const a = r < lane ? Math.max(0, Math.floor(x0 / g)) : c0, b = r < lane ? Math.min(cols - 1, Math.floor((x1 - 1) / g)) : c1;
      for (let c = a; c <= b; c++) blocked[r * cols + c] = 1;
    }
  }
  for (let c = 0; c < cols; c++) blocked[c] = 1;   // keep the feet off the very top edge (the wall line)
  const cell = ([x, y]) => [Math.max(0, Math.min(cols - 1, Math.floor(x / g))), Math.max(0, Math.min(rows - 1, Math.floor(y / g)))];
  const [sc, sr] = cell(from), [tc, tr] = cell(to);
  const prev = new Int32Array(cols * rows).fill(-1), q = [sr * cols + sc];
  prev[q[0]] = q[0];
  let best = -1, bestD = Infinity;
  for (let i = 0; i < q.length; i++) {
    const n = q[i], c = n % cols, r = (n / cols) | 0;
    const d = Math.abs(c - tc) + Math.abs(r - tr);
    if (!blocked[n] && d < bestD) { bestD = d; best = n; if (!d) break; }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
      const m = rr * cols + cc; if (prev[m] !== -1 || blocked[m]) continue;   // open floor only (the seat is in the open lane)
      prev[m] = n; q.push(m);
    }
  }
  if (best < 0 || bestD > 2) return null;   // no open floor reaches the goal: stay at the desk this time
  const pts = [];
  for (let n = best; ; n = prev[n]) { pts.push([(n % cols) * g + g / 2, ((n / cols) | 0) * g + g / 2]); if (n === prev[n]) break; }
  pts.reverse(); pts[0] = from; pts.push(to);
  // keep only the corners
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const a = out[out.length - 1], b = pts[i], c = pts[i + 1]; if ((b[0] - a[0]) * (c[1] - b[1]) !== (b[1] - a[1]) * (c[0] - b[0])) out.push(b); }
  out.push(pts[pts.length - 1]);
  return out;
}
// Point at distance d along a polyline, and its length.
const polyLen = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
function polyAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === pts.length - 1) { const u = l ? Math.min(1, d / l) : 1; return [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], b[0] < a[0]]; }
    d -= l;
  }
  return [pts[pts.length - 1], false];
}
const roamDepth = (y) => 2 * Math.max(0, Math.round(y));
const EXERCISE = ['jacks', 'stretch', 'yoga', 'squat', 'pushup'];
function ownMove(an) {
  if (an === 'dog') return 'spin';
  if (an === 'rabbit') return 'hop';
  if (S.DINOS.includes(an) || an === 'robot') return 'stomp';
  if (an === 'bunny') return 'hop';
  if (S.swims({ animal: an })) return 'swim';
  return '';
}
function roamPlan(c, r) {
  const floor = c.el.closest('.floor');
  const P = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 3;
  const sp = roamSpots(floor, P), from = sp.desk(c.el);
  const kinds = ['exercise', 'exercise', 'own'];
  if (sp.tower.length) kinds.push('tower', 'tower');
  if (sp.plant.length) kinds.push('look');
  if (sp.window.length) kinds.push('look');
  let kind = kinds[(r >>> 3) % kinds.length], pose, to;
  const own = ownMove(c.look.animal);
  if (kind === 'own' && !own) kind = 'exercise';
  const pickOf = (list) => list[(r >>> 9) % list.length];
  if (kind === 'tower') { to = pickOf(sp.tower); pose = 'sit'; }
  else if (kind === 'look') { const l = sp.window.length && (!sp.plant.length || (r >>> 13) % 2) ? sp.window : sp.plant; to = pickOf(l); pose = 'look'; }
  else {   // an open spot along the front of the floor, not too far from the desk
    let x = from[0] + (((r >>> 9) % 2) ? 1 : -1) * (30 + (r >>> 11) % 50) * P;
    const cab = sp.cabs.find((cx) => Math.abs(cx - x) < 24 * P);
    if (cab !== undefined) x = cab + (x < cab ? -1 : 1) * 26 * P;
    x = Math.max(16 * P, Math.min(sp.W - 16 * P, x));
    to = [x, sp.H - 2 * P]; pose = kind === 'own' ? own : EXERCISE[(r >>> 15) % EXERCISE.length];
  }
  const path = roamPath(sp, P, from, to, c.el);
  if (!path) return null;
  const out = Math.max(3, Math.ceil(polyLen(path) / (ROAM_SPEED * P)));
  const act = 40 + (r >>> 18) % 40;
  const up = S.roamUp ? S.roamUp(c.look) : 0;   // a long-necked animal gets a taller canvas (sprites.js ROAM_UP); the feet stay on the same line
  const el = canvas('roamer', S.ROAM_W, S.ROAM_H + up);
  if (up) el.style.height = `calc(${S.ROAM_H + up}px * var(--px))`;
  el.title = c.item.name;
  el.addEventListener('click', () => pick(c.item.id));
  el.addEventListener('contextmenu', (e) => {   // arrange.js opens the menu for the desk cell
    e.preventDefault(); e.stopPropagation();
    c.el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }));
  });
  floor.querySelector('.roam').append(el);
  return { start: frame, out, act, end: frame + out * 2 + act, from, to, path, back: path.slice().reverse(), len: polyLen(path), pose, el, up, room: floor, P,
    onTower: kind === 'tower', towerZ: sp.towerZ };
}
function roamTick() {
  for (const [id, r] of ROAM) { const c = cells.get('a:' + id); if (!c || frame >= r.end || !r.el.isConnected || !roamOK(c)) roamEnd(id); }
  if (reduced || window.mwDragging) return;
  const idle = new Map(), busy = new Map();
  cells.forEach((c) => { if (c.kind === 'desk' && roamOK(c)) { const f = c.el.closest('.floor'); idle.set(f, (idle.get(f) || 0) + 1); } });
  ROAM.forEach((r) => busy.set(r.room, (busy.get(r.room) || 0) + 1));
  cells.forEach((c) => {
    if (c.kind !== 'desk' || ROAM.has(c.item.id)) return;
    const id = c.item.id, h = S.hash(id), C = 300 + (h % 150), f = frame + (h >>> 7) % C;
    if (f % C !== 30 || !roamOK(c)) return;                                  // a chance once per cycle (~90–135 s)
    const r = S.hash(id + '#roam' + Math.floor(f / C));
    if (r % 3) return;
    const floor = c.el.closest('.floor'), cap = isPhone() ? 1 : Math.max(1, Math.floor((idle.get(floor) || 0) / 3));
    if ((busy.get(floor) || 0) >= cap) return;
    const plan = roamPlan(c, r);
    if (!plan) return;
    ROAM.set(id, plan); busy.set(floor, (busy.get(floor) || 0) + 1);
    draw(c);
  });
  ROAM.forEach((r, id) => {
    const c = cells.get('a:' + id), k = frame - r.start;
    let pos, pose, left = r.left, l2;
    if (k < r.out) { [pos, l2] = polyAt(r.path, r.len * k / r.out); pose = 'walk'; left = l2; }
    else if (k < r.out + r.act) { pos = r.to; pose = r.pose === 'sit' && k - r.out > r.act / 2 ? 'nap' : r.pose; left = false; }
    else { [pos, l2] = polyAt(r.back, r.len * (k - r.out - r.act) / r.out); pose = 'walk'; left = l2; }
    let [x, y] = pos;
    if (pose === 'swim') { const g = (k - r.out) * Math.PI / 12; x += Math.cos(g) * 10 * r.P - 10 * r.P; y += Math.sin(g) * 6 * r.P - 8 * r.P; }
    r.left = left;
    const snap = (v) => Math.round(v / r.P) * r.P;   // whole art pixels: moves in dot steps, one per tick
    r.el.style.transform = `translate(${snap(x - 15 * r.P)}px, ${snap(y - (30 + r.up) * r.P)}px)${left ? ' scaleX(-1)' : ''}`;
    // in front of whatever stands higher up the floor, behind what stands lower; on the cat tower: in front of the tower
    r.el.style.zIndex = r.onTower && k >= r.out - 2 && k < r.out + r.act + 2 ? r.towerZ + 1 : roamDepth(y) + 1;
    paint(r.el, (g) => S.drawRoamer(g, c.look, pose, pose === 'walk' ? k : k - r.out, frame));
  });
}

// ── Over-head marks ──
// EN: '?' when a decision is needed, '!' when it has a report you haven't opened.
// KO: 결정이 필요하면 '?', 아직 안 열어 본 보고가 있으면 '!'.
// JA: 判断が必要なら「?」、まだ開いていない報告があれば「!」。
//   need = 'ask'    — a choice menu is on screen, or it stopped with a reply that asks you something
//   need = 'report' — it finished and is waiting, and you haven't opened its chat since
// "Seen" is per device (localStorage). The first visit is the floor, so a new device doesn't light up every cat.
const SEEN_KEY = 'mw.seen';
let seen = {};
try { seen = JSON.parse(ls(SEEN_KEY) || '{}') || {}; } catch { seen = {}; }
if (!seen._base) { seen._base = Date.now() / 1000; ls(SEEN_KEY, JSON.stringify(seen)); }
function markSeen(id) {
  seen[id] = Date.now() / 1000; ls(SEEN_KEY, JSON.stringify(seen));
  // Opening an agent's chat also closes its speech bubble, on every device (the server keeps the dismissed keys).
  const a = data?.agents?.find((x) => x.id === id);
  if (a?.said && !hidden[a.said.key]) dismissKey(a.said.key);
}
const seenFloor = (id) => Math.max(seen[id] || 0, data?.demo ? 0 : seen._base);
function decOf(a) {
  const dc = data?.decisions; if (!dc) return null;
  return dc.bySession[a.id] || [];
}
function need(a) {
  const dq = decOf(a);
  if (dq) { if (dq.length && a.state !== 'sleep') return 'ask'; }
  else { if (a.state === 'permission') return 'ask'; if (a.state === 'idle' && a.asks) return 'ask'; }
  if (a.state !== 'idle') return '';
  return a.said && !hidden[a.said.key] ? 'report' : '';   // a new reply nobody has opened or closed yet (decided by the server, so all devices agree)
}
// What an agent "says" over its desk: its line in a running meeting, the choices it is waiting on, or the closing
// sentence of a new reply. {kind: 'meet' | 'ask' | 'rep', text, options?, key?}; ask and rep can be closed (key).
function talkOf(a) {
  if (a.state === 'sleep') return null;
  if (a.say) return { kind: 'meet', text: a.say };
  const nd = need(a);
  if (nd === 'ask') {
    const q = (decOf(a) || [])[0];
    if (!q) return null;
    const line = q.line || String(q.question || '').split('\n').map((x) => x.trim()).filter(Boolean).pop() || '';
    return { kind: 'ask', key: q.key, text: line, options: q.options || [] };
  }
  if (nd === 'report') return { kind: 'rep', key: a.said.key, text: a.said.text };
  return null;
}
function bubbleHTML(a) {
  const nd = need(a);
  if (talkOf(a)) return '';                                   // the speech bubble (below) says it in words
  if (nd === 'ask') return '<span class="bubble quest" aria-hidden="true">?</span>';
  if (a.state === 'error') return '<span class="bubble err" aria-hidden="true">✕</span>';
  if (a.state === 'working') return '<span class="bubble" aria-hidden="true"><span class="dots"><i></i><i></i><i></i></span></span>';
  if (a.state === 'sleep') return '<span class="bubble zz" aria-hidden="true">Zz</span>';
  if (nd === 'report') return '<span class="bubble report" aria-hidden="true">!</span>';
  return '';
}
function stateLine(a) {
  if (a.note && a.state !== 'permission' && a.state !== 'sleep' && !need(a)) return a.note;   // set by an agent through mcp_server.py
  if (a.state === 'permission') return `${stName('permission')} · ${toolText(a.tool) || t('tool')}`;
  if (a.state === 'working') return a.tool ? toolText(a.tool) : stName('working');
  if (a.state === 'idle' && need(a) === 'ask') return t('n_ask');
  if (need(a) === 'report') return t('n_report');
  if (a.state === 'idle' && a.bg) return t('bg', { n: a.bg });
  if (a.state === 'sleep') return `${stName('sleep')} · ${ago(a.since)}`;
  return stName(a.state);
}

function makeAgentCell(a) {
  const sofa = a.state === 'sleep';
  const el = document.createElement('button');
  el.className = 'cell';
  el.dataset.id = a.id;
  const cv = sofa ? canvas('sofa', S.SOFA_W, S.SOFA_H) : canvas('desk', S.DESK_W, S.DESK_H);
  const chair = sofa ? null : canvas('chair', S.DESK_W, S.DESK_H);
  if (chair) { chair._bw = S.DESK_W; chair._bh = S.DESK_H; chair.width = 0; el.append(chair); }   // width 0: draw() paints it once
  el.append(cv);
  el.insertAdjacentHTML('beforeend', '<span class="bub"></span><span class="label"><span class="nm"></span><span class="st"></span></span>');
  el.addEventListener('click', () => pick(a.id));
  const c = { kind: sofa ? 'sofa' : 'desk', canvas: cv, chair, item: a, look: lookOf(a), el };
  cells.set('a:' + a.id, c);
  updateAgentCell(c, a);
  return el;
}
function updateAgentCell(c, a) {
  c.item = a;
  if (ROAM.has(a.id) && !roamOK(c)) roamEnd(a.id);   // needs the user or changed state: straight back to the desk
  c.look = lookOf(a);   // animal / outfit / fur may have changed from the context menu or MCP without the room being rebuilt
  { const nf = newFails(a).length; let wn = c.el.querySelector('.warn');
    if (!wn) { wn = document.createElement('span'); wn.className = 'warn cat'; c.el.append(wn); }
    wn.hidden = !nf; wn.textContent = nf ? `⚠${nf}` : ''; }
  c.el.classList.toggle('perm', need(a) === 'ask');
  c.el.querySelector('.bub').innerHTML = bubbleHTML(a);
  { // Speech bubble over the desk (talkOf): a meeting line, the choices it waits on, or the end of a new reply
    const tk = talkOf(a), sig = tk ? [tk.kind, tk.key || '', tk.text, (tk.options || []).join('|')].join('\u0001') : '';
    let sb = c.el.querySelector('.sayb');
    if (!tk) { if (sb) sb.remove(); }
    else if (!sb || sb.dataset.sig !== sig) {
      if (!sb) { sb = document.createElement('span'); c.el.append(sb); }
      sb.className = 'sayb ' + tk.kind + (tk.text === '…' ? ' wait' : ''); sb.dataset.sig = sig; sb.setAttribute('aria-hidden', 'true');
      sb.innerHTML = `<span>${esc(tk.text)}</span>` +
        (tk.options?.length ? `<span class="opts">${tk.options.slice(0, 4).map((o, i) => `<i>${i + 1} ${esc(o)}</i>`).join('')}</span>` : '') +
        (tk.key ? `<span class="sx" role="button" title="${esc(t('close'))}">×</span>` : '');
      // closing it: the key goes to the server, so it stays closed on the phone and the desktop alike
      sb.querySelector('.sx')?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); dismissKey(tk.key); });
    }
    c.el.classList.toggle('meeting', !!a.meeting);
  }
  c.el.querySelector('.nm').textContent = a.name;
  c.el.querySelector('.st').textContent = stateLine(a);
  const role = roleOf(a);
  c.el.title = `${a.name} — ${stName(a.state)}${role ? '\n' + role : ''}`;
  c.el.setAttribute('aria-label', `${a.name}, ${stName(a.state)}. ${stateLine(a)}`);
  draw(c);
}
// ── Lobby concierge: an NPC at the front desk (not an agent) ──
// EN: Always on 1F. A click opens its menu (settings, floors, connect an agent). office.json "concierge.agent" can
//     link it to a resident agent: then a click opens that agent's chat and the concierge works when it works.
// KO: 늘 1층에 있다. 누르면 메뉴(설정·층·에이전트 연결)가 열린다. office.json "concierge.agent" 로 상주 에이전트를
//     연결하면, 누를 때 그 에이전트의 대화가 열리고 그 에이전트가 일할 때 같이 일한다.
// JA: 常に 1 階にいる。押すとメニュー（設定・フロア・エージェント接続）が開く。office.json の "concierge.agent" で常駐
//     エージェントをつなぐと、押したときにそのエージェントのチャットが開き、そのエージェントが働くと一緒に働く。
const conciergeAgent = (d = data) => (d?.concierge?.agent ? d.agents.find((a) => a.id === d.concierge.agent) : null) || null;
const conciergeName = (d = data) => tx(d?.concierge?.name) || t('npc_name');
function makeConcierge(d) {
  const el = document.createElement('button');
  el.className = 'cell npc';
  el.dataset.npc = 'concierge';
  const cv = canvas('desk', S.DESK_W, S.DESK_H);
  const chair = canvas('chair', S.DESK_W, S.DESK_H);
  chair._bw = S.DESK_W; chair._bh = S.DESK_H; chair.width = 0;
  el.append(chair, cv);
  el.insertAdjacentHTML('beforeend', '<span class="bub"></span><span class="label"><span class="nm"></span><span class="st"></span></span>');
  el.addEventListener('click', (e) => {
    const a = conciergeAgent();
    if (a) return pick(a.id);
    const r = el.getBoundingClientRect();
    openFor({ kind: 'npc', el }, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2, { focus: !e.clientX });
  });
  const c = { kind: 'desk', canvas: cv, chair, item: { id: '_concierge', kind: 'npc', npc: true, state: 'idle' }, el };
  cells.set('n:concierge', c);
  updateConcierge(c, d);
  return el;
}
function updateConcierge(c, d) {
  const a = conciergeAgent(d), busy = a && (a.state === 'working' || a.state === 'permission');
  c.item = { id: '_concierge', kind: 'npc', npc: true, state: busy ? 'working' : 'idle' };
  c.look = S.look('_concierge', 'npc', { outfit: 'boss' });
  c.el.querySelector('.bub').innerHTML = a ? bubbleHTML(a) : '';
  c.el.querySelector('.nm').textContent = conciergeName(d);
  c.el.querySelector('.st').textContent = a ? `${a.name} · ${stName(a.state)}` : t('npc_hi');
  c.el.title = a ? `${conciergeName(d)} — ${a.name}` : `${conciergeName(d)} — ${t('npc_hi')}`;
  c.el.setAttribute('aria-label', c.el.title);
  draw(c);
}
// ── Gadgets ──
// EN: A third kind of thing next to agents and bots: something an agent works with while you talk — the first one is
//     a 3D viewer. A gadget is kept in a room (office.json "gadgets") and is not a program or a session. Put it on an
//     agent's desk and that agent's chat opens with the gadget's screen above the conversation (chat.js "Gadgets").
//     Three ways: drag it onto a desk (arrange.js), the agent's menu → "Open with a gadget", or say "bring the 3D
//     viewer" in the chat. Clicking the gadget asks who takes it. (Called a gadget, not a tool: "tool" already means
//     what an agent calls through MCP.)
// KO: 에이전트·봇에 이은 세 번째 물건이다: 에이전트와 이야기하면서 같이 보는 것(첫 번째는 3D 뷰어). 방에 보관하고(office.json
//     "gadgets") 프로그램도 세션도 아니다. 에이전트 책상에 놓으면 그 에이전트의 대화창이 가젯 화면을 위에 얹고 열린다(chat.js
//     "Gadgets"). 방법 셋: 책상에 끌어다 놓기(arrange.js), 에이전트 메뉴 → "가젯 들고 열기", 대화창에서 "3D 뷰어 들고 와".
//     가젯을 누르면 누구에게 줄지 묻는다. ("툴"이 아니라 가젯: 툴은 에이전트가 MCP 로 부르는 도구를 이미 뜻한다.)
// JA: エージェント・ボットに続く 3 つ目のもの: エージェントと話しながら一緒に見るもの（最初は 3D ビューア）。部屋に置いておき
//     （office.json "gadgets"）、プログラムでもセッションでもない。机に置くと、そのエージェントの会話窓がガジェットの画面を上に載せて
//     開く（chat.js "Gadgets"）。方法は 3 つ: 机へドラッグ（arrange.js）、エージェントのメニュー →「ガジェットを持って開く」、
//     会話で「3D ビューア持ってきて」。ガジェットを押すと誰に渡すかを聞く。
const gadgetOf = (id) => (data?.gadgets || []).find((g) => g.id === id);
const gadgetName = (g) => (typeof g.name === 'object' ? (tx(g.name) || g.id) : g.name || g.id);
const gadgetRoom = (g, d) => (d.rooms.some((r) => r.id === g.room && r.theme !== 'lobby') ? g.room : (d.rooms.find((r) => r.theme !== 'lobby') || {}).id);
function drawGadget(ctx) {   // a small screen on a stand showing a wire cube, on a low table
  const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  ctx.clearRect(0, 0, 24, 36);
  R('#1d1b26', 2, 7, 20, 18); R('#2f3b5c', 3, 8, 18, 16);
  R('#7fe0ff', 11, 11, 7, 1); R('#7fe0ff', 17, 11, 1, 7); R('#7fe0ff', 11, 17, 7, 1); R('#7fe0ff', 11, 11, 1, 7);
  R('#7fe0ff', 9, 13, 2, 1); R('#7fe0ff', 15, 13, 2, 1); R('#7fe0ff', 15, 19, 2, 1);
  R('#ffd84a', 7, 14, 7, 1); R('#ffd84a', 13, 14, 1, 7); R('#ffd84a', 7, 20, 7, 1); R('#ffd84a', 7, 14, 1, 7);
  R('#1d1b26', 10, 25, 4, 3); R('#1d1b26', 6, 28, 12, 2);
  R('#8a6f55', 2, 30, 20, 2); R('#5e4a39', 4, 32, 2, 4); R('#5e4a39', 18, 32, 2, 4);
}
function makeGadgetCell(g) {
  const el = document.createElement('button');
  el.className = 'cell cab-cell gadget-cell';
  el.dataset.gadget = g.id;
  const cv = canvas('cab', S.CAB_W, S.CAB_H);
  el.append(cv);
  el.insertAdjacentHTML('beforeend', '<span class="label"><span class="nm"></span><span class="st"></span></span>');
  el.querySelector('.nm').textContent = gadgetName(g);
  el.querySelector('.st').textContent = t('gd_kind_' + g.kind);
  el.title = `${gadgetName(g)} — ${t('gd_hint')}`;
  el.setAttribute('aria-label', el.title);
  el.addEventListener('click', (e) => gadgetPick(g.id, e));
  paint(cv, (c) => drawGadget(c));
  return el;
}
// Click: who takes it? Awake agents, the ones in the gadget's own room first.
function gadgetPick(id, e) {
  const g = gadgetOf(id);
  if (!g || !data || typeof openMenu !== 'function') return;
  const room = gadgetRoom(g, data), up = data.agents.filter((a) => a.state !== 'sleep' && !a.hidden && !a.ax);
  const list = [...up.filter((a) => a.room === room), ...up.filter((a) => a.room !== room)];
  if (!list.length) { toast(t('gd_none')); return; }
  const r = e.currentTarget.getBoundingClientRect();
  openMenu(t('gd_pick', { name: gadgetName(g) }), list.map((a) => ({ label: a.name, act: () => openWithGadget(a.id, id) })), e.clientX || r.left, e.clientY || r.bottom);
}
function openWithGadget(aid, gid) {
  const a = data?.agents.find((x) => x.id === aid), g = gadgetOf(gid);
  if (!a || !g) return;
  if (a.state === 'sleep') { toast(t('gd_asleep', { name: a.name })); return; }
  if (deskChat()) openChatWin(a, null, gid);
  else openChat(a).then(() => gadgetAttach(gid));
}
function makeBotCell(b) {
  const el = document.createElement('button');
  el.className = 'cell cab-cell';
  el.dataset.bot = b.id;
  const cv = canvas('cab', S.CAB_W, S.CAB_H);
  el.append(cv);
  el.insertAdjacentHTML('beforeend', '<span class="warn" hidden></span><span class="label"><span class="nm"></span><span class="st"></span></span>');
  el.addEventListener('click', () => openBot(b.id));
  const c = { kind: 'cab', canvas: cv, item: b, el };
  cells.set('b:' + b.id, c);
  updateBotCell(c, b);
  return el;
}
function updateBotCell(c, b) {
  c.item = b;
  c.el.querySelector('.nm').textContent = botName(b).replace(/\s*\(.*\)$/, '').replace(/ bot$/i, '');
  c.el.querySelector('.st').textContent = t('bot_' + b.state);
  // Warning light: any failure in the last 24 h, whether it is running again or not.
  const nf = failsOf(b.id).length, wn = c.el.querySelector('.warn');
  wn.hidden = !nf; wn.textContent = nf ? `⚠${nf}` : '';
  c.el.setAttribute('aria-label', t('botAria', { name: botName(b), st: t('bot_' + b.state) }) + (nf ? ` · ${t('failN', { n: nf })}` : ''));
  draw(c);
}

// ── Control-room wall: CPU · GPU · RAM monitors ──
// EN: History comes from the server (it samples every 3 s), so the graphs are full right after a reload. No GPU → no GPU monitor.
// KO: 지난 값은 서버가 3초마다 쌓아 두므로 새로 열어도 그래프가 차 있다. GPU 값이 없으면 GPU 모니터를 뺀다.
// JA: 過去の値はサーバーが 3 秒ごとに貯めているので、開き直してもグラフは埋まっている。GPU の値がなければ GPU モニターは出さない。
const GAUGES = [
  { key: 'cpu', label: 'CPU', color: '#4fe08a', detail: 'cpu', get: (s) => s.cpu },
  { key: 'gpu', label: 'GPU', color: '#ff7ad9', detail: 'gpu', get: (s) => s.gpu },
  { key: 'ram', label: 'RAM', color: '#7fd1ff', detail: 'memory', get: (s) => s.memory },
];
const gauges = () => GAUGES.filter((g) => g.key !== 'gpu' || data?.sys?.gpu !== false);
const sysHist = { cpu: [], gpu: [], ram: [] };
let sysNow = null;
let gaugeEls = [];
function drawGauges() {
  gaugeEls.forEach(({ g, cv, el }) => {
    const v = sysNow ? g.get(sysNow) : null;
    paint(cv, (ctx) => S.drawGauge(ctx, g.label, v, sysHist[g.key], g.color), true);
    el.setAttribute('aria-label', `${g.label} ${v == null ? '' : Math.round(v) + '%'} — ${t('sysOpen')}`);
    el.title = el.getAttribute('aria-label');
  });
}
function makeGauges() {
  const box = document.createElement('div');
  box.className = 'gauges';
  gaugeEls = gauges().map((g) => {
    const el = document.createElement('button');
    el.className = 'gauge';
    const cv = canvas('', S.GAUGE_W, S.GAUGE_H);
    el.append(cv);
    el.addEventListener('click', () => openSys(g.detail));
    box.append(el);
    return { g, cv, el };
  });
  // A window between the monitors and the notice board; the board opens "While you were away".
  const win = canvas('win', S.WIN_W, S.WIN_H);
  paint(win, (g) => S.drawWindow(g, night()), true);
  const nb = document.createElement('button');
  nb.className = 'gauge note';
  const ncv = canvas('', S.NOTE_W, S.NOTE_H);
  nb.append(ncv);
  nb.addEventListener('click', openAway);
  // Wall clock: shows the real time.
  const ccv = canvas('clockc', S.CLOCK_W, S.CLOCK_H);
  ccv.setAttribute('role', 'img');
  clockEl = ccv;
  drawClockNow();
  box.append(ccv, win, nb);
  noteEl = { cv: ncv, el: nb };
  drawNote();
  drawGauges();
  // If the wall is too narrow, drop the window first (monitors and the board matter more).
  const fit = () => { win.hidden = false; if (box.scrollWidth > box.clientWidth + 1) win.hidden = true; };
  requestAnimationFrame(fit);
  new ResizeObserver(fit).observe(box);
  return box;
}
let clockEl = null;
function drawClockNow() {
  if (!clockEl) return;
  paint(clockEl, (g) => S.drawClock(g, new Date()), true);
  clockEl.setAttribute('aria-label', new Date().toTimeString().slice(0, 5));
}
setInterval(drawClockNow, 20000);
let noteEl = null;
function drawNote() {
  if (!noteEl) return;
  const n = awayData?.total || 0;
  paint(noteEl.cv, (g) => S.drawNoteBoard(g, n), true);
  noteEl.el.setAttribute('aria-label', t('noteBoard', { n }));
  noteEl.el.title = t('noteBoard', { n });
}
async function pollSys() {
  if (document.hidden) return;
  try {
    const s = await getJSON('api/sys');
    if (typeof s.cpu !== 'number') return;
    sysNow = s;
    const last = (s.hist || []).slice(-S.GAUGE_N);
    sysHist.cpu = last.map((x) => x[1]); sysHist.ram = last.map((x) => x[2]); sysHist.gpu = last.map((x) => x[3]);
    drawGauges(); sysHead();
  } catch { /* server restarting: next round */ }
}

// ── Number board (office.json "board"): up to three small screens on a room's wall ──
function drawBars(cv, vals, color) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const max = Math.max(1, ...vals);
  const step = Math.max(2, Math.min(6, Math.floor(W / Math.max(1, vals.length)))), x0 = W - vals.length * step;
  vals.forEach((v, i) => {
    const h = v > 0 ? Math.max(1, Math.round((v / max) * H)) : 0;
    g.fillStyle = i === vals.length - 1 ? '#ffffff' : color;      // the newest bar is white
    g.fillRect(x0 + i * step, H - h, step - 1, h);
  });
}
const num = (v) => (v == null || v === '' ? '–' : typeof v === 'number' ? v.toLocaleString('en-US') : String(v));
function makeBoard(b) {
  const el = document.createElement('div');
  el.className = 'boards';
  el.innerHTML = b.items.map((it) => `<div class="board" style="--c:${esc(it.color)}"><span class="bt"><b>${esc(it.label)}</b><span class="bv">${esc(num(it.value))}</span></span>` +
    `<span class="bs">${esc(tx(it.sub))}</span>${it.series?.length ? '<canvas width="42" height="10"></canvas>' : ''}</div>`).join('');
  el.querySelectorAll('canvas').forEach((cv, i) => { const it = b.items.filter((x) => x.series?.length)[i]; drawBars(cv, it.series, it.color); });
  if (b.link) {   // board.link: tap the board to open your own page over the office
    el.classList.add('linked'); el.tabIndex = 0; el.setAttribute('role', 'button');
    const open = () => openLinkPop(b.link, tx(b.title) || b.items.map((it) => it.label).join(' · '));
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  }
  return el;
}
function openLinkPop(url, title) {
  $('#linkpop').style.setProperty('--fur', '#7a5c8c');
  $('#linkpop-title').textContent = title; $('#linkpop-close').textContent = t('close');
  $('#linkpop-frame').src = url + (url.includes('?') ? '&' : '?') + 'lang=' + lang + '&theme=' + curTheme();
  $('#linkpop').hidden = back.hidden = false;
}
function closeLinkPop() { if ($('#linkpop').hidden) return; $('#linkpop').hidden = true; $('#linkpop-frame').src = 'about:blank'; backSync(); }
$('#linkpop-close').addEventListener('click', closeLinkPop);
// ── Process popup: tap a wall monitor to see who is using that resource. Polled every 2 s while open.
function fmtSize(bytes) {
  const k = 1024, u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(u.length - 1, Math.max(0, Math.floor(Math.log(bytes || 1) / Math.log(k))));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + u[i];
}
function procRow(r, color) {
  return `<div class="prow">
    <div class="p1"><span class="pn">${esc(r.name)}</span>
      <span class="pv">${r.pct.toFixed(1)}%${r.bytes !== undefined ? ` <em>${fmtSize(r.bytes)}</em>` : ''}</span></div>
    <div class="p3"><span class="pbar"><b style="width:${Math.max(1, Math.min(100, r.pct))}%;background:${color}"></b></span>
      <span class="pw">${r.pid ? `pid ${r.pid}` : esc(t('sys_count', { n: r.count }))}</span></div></div>`;
}
let sysKind = null, sysTimer = null;
function renderSys(d) {
  const g = GAUGES.find((x) => x.detail === sysKind);
  const rows = d ? d[sysKind] || [] : [];
  $('#sys-title').textContent = t('sys_' + sysKind) + (rows.length ? ` (${rows.length})` : '');
  const list = $('#sys-list');
  const keep = list.scrollTop;
  list.innerHTML = rows.length ? rows.map((r) => procRow(r, g.color)).join('')
    : `<p class="pempty">${esc(sysKind === 'gpu' ? t('sys_nogpu') : !d ? t('sys_fail') : d.ready ? t('sys_none') : t('sys_measuring'))}</p>`;
  list.scrollTop = keep;
  $('#sys-note').textContent = sysKind === 'memory' ? t('sys_note') : '';
  $('#sys-note').hidden = sysKind !== 'memory';
  sysHead();
}
function sysHead() {
  if (!sysKind) return;
  $('#sys-tabs').innerHTML = gauges().map((g) => {
    const v = sysNow ? g.get(sysNow) : null;
    return `<button type="button" data-kind="${g.detail}" class="${g.detail === sysKind ? 'on' : ''}" style="--c:${g.color}">${g.label} ${v == null ? '' : Math.round(v) + '%'}</button>`;
  }).join('');
  $('#sys-close').textContent = t('close');
}
async function loadSys() {
  if (!sysKind || document.hidden) return;
  const kind = sysKind;
  let d = null;
  try { const r = await api('api/procs'); if (r.ok) d = await r.json(); } catch { /* shown as "couldn't load" */ }
  if (sysKind === kind) renderSys(d);
}
function openSys(kind) {
  const fresh = sysKind === null;
  sysKind = kind;
  $('#sys').style.setProperty('--fur', '#9fb2e0');
  $('#sys-list').scrollTop = 0;
  renderSys({ ready: false });
  $('#sys').hidden = back.hidden = false;
  loadSys();
  if (fresh) sysTimer = setInterval(loadSys, 2000);
}
function closeSys() {
  if (sysKind === null) return;
  sysKind = null;
  clearInterval(sysTimer);
  $('#sys').hidden = true;
  backSync();
}
$('#sys-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (b) openSys(b.dataset.kind); });

// ── Failures and decisions ──
// fails = bot failures in the last 24 h (by bot id).
//   bot machine: a warning light while any failure is recent
//   cat: failures of the bots it owns that happened after you last opened that cat
// ✕ dismisses a failure or a "waiting on you" item (stored server-side in ~/.meowffice/dismissed.json).
async function dismissKey(key) {
  try { const r = await api('api/dismiss', { key }); if (!r.ok) return false; } catch { return false; }
  if (data?.fails) for (const k of Object.keys(data.fails)) { data.fails[k] = data.fails[k].filter((f) => f.key !== key); if (!data.fails[k].length) delete data.fails[k]; }
  if (data?.decisions) for (const k of Object.keys(data.decisions.bySession)) data.decisions.bySession[k] = data.decisions.bySession[k].filter((q) => q.key !== key);
  if (data?.agents) for (const a of data.agents) if (a.said?.key === key) a.said = null;
  hidden[key] = Date.now();
  if (data) render(data);
  return true;
}
const hidden = {};   // just-dismissed keys, kept out until the next server round catches up
function dropHidden(d) {
  const live = Object.keys(hidden).filter((k) => Date.now() - hidden[k] < 10000);
  if (!live.length) return;
  for (const k of Object.keys(d.fails || {})) { d.fails[k] = d.fails[k].filter((f) => !live.includes(f.key)); if (!d.fails[k].length) delete d.fails[k]; }
  if (d.decisions) for (const k of Object.keys(d.decisions.bySession)) d.decisions.bySession[k] = d.decisions.bySession[k].filter((q) => !live.includes(q.key));
}
function decHTML(a) {
  const dq = decOf(a) || [];
  if (!dq.length) return '';
  return `<h3>? ${esc(t('reqs'))}</h3><div class="sched-in">` + dq.map((q) =>
    `<div class="prow"><div class="p1"><span class="pn wrap">${esc(t('k_' + q.kind))}</span><button type="button" class="xbtn" data-dismiss="${esc(q.key)}" title="${esc(t('later'))}" aria-label="${esc(t('later'))}">✕</button></div>
      <div class="p2 wrapq">${esc((q.question || '').trim().split('\n').slice(-4).join('\n'))}</div></div>`).join('') + '</div>';
}
const failsOf = (botId) => (data?.fails && data.fails[botId]) || [];
function agentFails(a) {
  return (data?.bots || []).filter((b) => b.owner === a.id).flatMap((b) => failsOf(b.id).map((f) => ({ ...f, bot: botName(b) })))
    .sort((x, y) => (y.t || 0) - (x.t || 0));
}
const newFails = (a) => (a.state === 'sleep' ? [] : agentFails(a).filter((f) => (f.t || 0) > seenFloor(a.id)));
function failsHTML(list, showBot) {
  if (!list.length) return '';
  return `<h3>⚠ ${esc(t('recent'))}</h3><div class="sched-in">` + list.map((f) => {
    const d = new Date((f.t || 0) * 1000), when = `${d.getMonth() + 1}/${d.getDate()} ${hhmm(f.t)}`;
    const sub = [showBot ? f.bot : '', t('failed'), f.note].filter(Boolean).join(' · ');
    return `<div class="prow srow failed"><div class="p1"><span class="pn wrap"><i>${esc(when)}</i> ${esc(f.title || '')}</span><button type="button" class="xbtn" data-dismiss="${esc(f.key)}" title="${esc(t('dismiss'))}" aria-label="${esc(t('dismiss'))}">✕</button></div><div class="p2">${esc(sub)}</div></div>`;
  }).join('') + '</div>';
}

function groupRooms(d) {
  const by = {};
  d.rooms.forEach((r) => (by[r.id] = []));
  d.agents.forEach((a) => (by[a.room] || (by[a.room] = [])).push(a));
  Object.values(by).forEach((list) => list.sort((x, y) => (x.guest - y.guest) || x.name.localeCompare(y.name)));
  return by;
}

// ── Lounge: only the few cats that went to sleep most recently keep a sofa (3 / 4 / 5 for a narrow / medium / wide
//    office, one row); the rest go on the "off-duty list", an LED board on the lounge wall that scrolls right to left.
const loungeSofas = () => WIDTHS[officeWidth] || 4;
let offDuty = [];
function loungeSplit(by, d) {
  offDuty = [];
  d.rooms.filter((r) => r.theme === 'lounge').forEach((r) => {
    const list = by[r.id] || [];
    const asleep = list.filter((a) => a.state === 'sleep').sort((x, y) => (y.since || 0) - (x.since || 0));
    const off = new Set(asleep.slice(loungeSofas()).map((a) => a.id));
    if (!off.size) return;
    asleep.slice(loungeSofas()).forEach((a) => offDuty.push({ ...a, room: r.id }));
    by[r.id] = list.filter((a) => !off.has(a.id));
  });
}
function makeOffBoard() {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'offboard';
  const names = offDuty.map((a) => a.name).join('  ·  ');
  el.innerHTML = `<b class="ob-t">${esc(t('offTitle'))}<span class="ob-n">${offDuty.length}</span></b>` +
    `<span class="ob-win"><span class="ob-run">${esc(t('offThanks'))}  ★  ${esc(names)}</span></span>`;
  el.style.setProperty('--dur', Math.max(10, Math.round((t('offThanks').length + names.length) * 0.32)) + 's');
  el.setAttribute('aria-label', `${t('offTitle')} (${offDuty.length}): ${offDuty.map((a) => a.name).join(', ')}`);
  el.addEventListener('click', openOffDuty);
  return el;
}
function openOffDuty() {
  $('#offduty').style.setProperty('--fur', '#8c5c6b');
  renderOffDuty();
  $('#offduty').hidden = back.hidden = false;
}
function renderOffDuty() {
  $('#offduty-title').textContent = t('offTitle');
  $('#offduty-sum').textContent = t('offThanks');
  $('#offduty-close').textContent = t('close');
  const day = (s) => { const d = new Date(s * 1000), n = new Date(); return d.toDateString() === n.toDateString() ? hhmm(s) : `${d.getMonth() + 1}/${d.getDate()}`; };
  $('#offduty-list').innerHTML = offDuty.length ? offDuty.map((a) =>
    `<li><time>${a.since ? day(a.since) : ''}</time><button type="button" class="off-nm" data-id="${esc(a.id)}">${esc(a.name)}</button><span class="t">${esc(roleOf(a) || '')}</span></li>`).join('')
    : `<li class="none">${esc(t('nothing'))}</li>`;
}
function closeOffDuty() { if ($('#offduty').hidden) return; $('#offduty').hidden = true; backSync(); }
$('#offduty-close').addEventListener('click', closeOffDuty);
$('#offduty-list').addEventListener('click', (e) => { const b = e.target.closest('.off-nm'); if (!b) return; closeOffDuty(); pick(b.dataset.id); });

function render(d) {
  if (CHAT_ONLY) { chatLabels(); return; }   // chat-only window: no office to draw
  const byAll = groupRooms(d), by = { ...byAll };
  loungeSplit(by, d);
  const bots = d.bots;
  const fl = floorsOf(d);
  const sig = [lang, artScale, d.concierge?.agent || '', d.rooms.map((r) => r.id + ':' + r.theme + ':' + (r.pictures || 0) + '.' + (r.picv || 0) + ':' + JSON.stringify(r.name ?? '') + ':' + (by[r.id] || []).map((a) => a.id + (a.state === 'sleep' ? 'z' : '')).join(',')).join('|'),
    bots.map((b) => b.id + b.room).join(','), (d.gadgets || []).map((g) => g.id + g.room + JSON.stringify(g.name)).join(','), JSON.stringify(d.board || ''), d.sys?.gpu, JSON.stringify(fl), offDuty.map((a) => a.id).join(',')].join('#');
  const office = $('#office');
  // While something is being dragged (arrange.js) the rooms are not rebuilt; the drop re-renders.
  if (sig !== roomSig && !window.mwDragging) {
    roomSig = sig;
    floors = fl;
    ROAM.forEach((r) => r.el.remove()); ROAM.clear();
    cells.clear();
    gaugeEls = []; noteEl = null; clockEl = null;
    office.textContent = '';
    const nt = night();
    const roomBy = new Map(d.rooms.map((r) => [r.id, r]));
    let walled = false;
    fl.forEach((f) => {
      // A storey: the floor sign ("3F · name") on top, then its rooms side by side (or wrapped).
      const st = document.createElement('section');
      st.className = 'storey';
      st.dataset.floor = f.id;
      st.dataset.num = f.num;
      if (f.fixed) st.dataset.fixed = '1';
      st.setAttribute('aria-label', `${floorNo(f)} · ${floorName(f)}`);
      st.innerHTML = `<div class="fsign" tabindex="0"><b class="fno">${floorNo(f)}</b><span class="fname">${esc(floorName(f))}</span></div><div class="frooms"></div>`;
      const row = st.querySelector('.frooms');
      f.rooms.forEach((id) => {
        const r = roomBy.get(id);
        const th = THEME[r.theme] || THEME.dev;
        const sec = document.createElement('section');
        sec.className = 'room';
        sec.dataset.room = r.id;
        sec.dataset.theme = r.theme;
        sec.style.setProperty('--wall', th.wall);
        sec.style.setProperty('--wall-dark', th.dark);
        const board = d.board && d.board.room === r.id;
        const offB = r.theme === 'lounge' && offDuty.length > 0 && !board;
        // The first control room carries the monitors; a room with the number board gets the tall wall too.
        const monitors = !walled && r.theme === 'control';
        if (monitors) walled = true;
        const pics = !monitors && !board && !offB ? Math.min(6, r.pictures | 0) : 0;   // framed pictures from office.json (rooms[].pictures)
        const wallH = monitors || board || offB || pics ? 46 : (th.wallH && th.wallH !== 46 ? th.wallH : 28);
        sec.style.setProperty('--wall-img', `url(${S.wallURL(th.wall, monitors || board || offB || pics || f.basement ? 'plain' : th.deco === 'plain' ? 'clock' : th.deco, nt, wallH)})`);
        sec.style.setProperty('--wall-h', wallH + 'px');
        sec.style.setProperty('--floor-img', `url(${S.floorURL(th.floor)})`);
        sec.setAttribute('aria-label', roomName(r));
        // Floor = [props at the start] [desk block, exactly N desks wide] [props at the end] (see layoutOffice).
        sec.innerHTML = `<div class="wall"><span class="plate" tabindex="0">${esc(roomName(r))}<span class="n"></span></span></div>` +
          '<div class="floor"><div class="deco-s"></div><div class="desks"></div><div class="deco-e"></div><div class="roam" aria-hidden="true"></div></div>';
        if (monitors) sec.querySelector('.wall').prepend(makeGauges());
        else if (board) sec.querySelector('.wall').prepend(makeBoard(d.board));
        else if (offB) sec.querySelector('.wall').prepend(makeOffBoard());
        else if (pics) sec.querySelector('.wall').prepend(makePics(r.id, pics, r.picv));
        const desks = sec.querySelector('.desks');
        if (r.theme === 'lobby') desks.append(makeConcierge(d));
        (by[r.id] || []).forEach((a) => desks.append(makeAgentCell(a)));
        if (r.theme === 'meeting' && typeof makeRecorder === 'function') sec.querySelector('.deco-e').append(makeRecorder());   // meeting.js
        const roomBots = bots.filter((b) => b.room === r.id);
        // Bots start on their own row, below the cats.
        if (roomBots.length && desks.children.length) desks.insertAdjacentHTML('beforeend', '<span class="row-break" aria-hidden="true"></span>');
        roomBots.forEach((b) => desks.append(makeBotCell(b)));
        const roomGadgets = (d.gadgets || []).filter((g) => gadgetRoom(g, d) === r.id);
        if (roomGadgets.length && desks.children.length && !roomBots.length) desks.insertAdjacentHTML('beforeend', '<span class="row-break" aria-hidden="true"></span>');
        roomGadgets.forEach((g) => desks.append(makeGadgetCell(g)));
        if (!desks.children.length) desks.innerHTML = `<span class="empty">${esc(t('empty'))}</span>`;
        // Floor props (plants, cat tower): decoration only, hidden from screen readers.
        (th.floorDeco || []).forEach(([where, what], i) => {
          const tower = what === 'tower';
          const cv = canvas('deco ' + (tower ? 'tower' : 'plant'), tower ? S.TOWER_W : S.PLANT_W, tower ? S.TOWER_H : S.PLANT_H);
          cv.setAttribute('aria-hidden', 'true');
          if (tower) { const c = { kind: 'tower', canvas: cv }; cells.set(`d:${r.id}:${i}`, c); draw(c); } else paint(cv, (g) => S.drawPlant(g, +what.slice(5)));
          sec.querySelector(where === 'start' ? '.deco-s' : '.deco-e').append(cv);
        });
        row.append(sec);
      });
      office.append(st);
    });
    layoutOffice();
  } else {
    d.agents.forEach((a) => { const c = cells.get('a:' + a.id); if (c) updateAgentCell(c, a); });
    bots.forEach((b) => { const c = cells.get('b:' + b.id); if (c) updateBotCell(c, b); });
    { const c = cells.get('n:concierge'); if (c) updateConcierge(c, d); }
  }
  // Head-count on each name plate (the lounge counts its off-duty list too).
  if (!$('#offduty').hidden) renderOffDuty();
  office.querySelectorAll('.room').forEach((sec) => {
    const list = byAll[sec.dataset.room] || [];
    const awake = list.filter((a) => a.state !== 'sleep').length;
    sec.querySelector('.plate .n').textContent = sec.dataset.theme === 'lobby' ? '' : t('people', { n: sec.dataset.theme === 'lounge' ? list.length : awake });
  });
  mmDraw();
  renderFavs();
  if (!$('#fpop').hidden) renderFpop();
  renderCounts(d);
  renderBar(d);
  chatLabels();
  showBanner(d.tmux === false ? t('noTmux') : d.configError ? t('cfgErr', { e: d.configError }) : d.demo ? t('demoNote') : '');
  cityFeed(d);
}

// ── Pictures on a room wall
// EN: office.json rooms[].pictures = ["/path/a.png", ...] (up to 6) hangs framed pictures on that room's wall. The page only
//     knows how many there are; /api/pic?room=&i= serves the files. Click one to see it large (click again or Esc to close).
// KO: office.json rooms[].pictures = ["/경로/a.png", ...](최대 6장)을 그 방 벽에 액자로 건다. 화면은 장수만 알고 파일은
//     /api/pic?room=&i= 가 준다. 누르면 크게 보이고, 다시 누르거나 Esc 로 닫는다.
// JA: office.json の rooms[].pictures = ["/path/a.png", ...]（最大 6 枚）をその部屋の壁に額縁で掛ける。ページは枚数だけを
//     知り、ファイルは /api/pic?room=&i= が返す。押すと大きく表示、もう一度押すか Esc で閉じる。
function makePics(rid, n, v) {
  const el = document.createElement('div'); el.className = 'pics';
  for (let i = 0; i < n; i++) {
    const im = document.createElement('img'); im.className = 'wpic'; im.alt = ''; im.loading = 'lazy'; im.tabIndex = 0;
    im.src = `api/pic?room=${encodeURIComponent(rid)}&i=${i}&v=${v || 0}`;   // v changes when a file is replaced
    im.addEventListener('error', () => im.remove());
    el.append(im);
  }
  const open = (im) => {
    document.getElementById('picview')?.remove();
    const v = document.createElement('div'); v.id = 'picview'; v.tabIndex = -1;
    const big = document.createElement('img'); big.alt = ''; big.src = im.src; v.append(big);
    const close = () => v.remove();
    v.addEventListener('click', close);
    v.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    document.body.append(v); v.focus({ preventScroll: true });
  };
  el.addEventListener('click', (e) => { const im = e.target.closest('img.wpic'); if (im) { e.stopPropagation(); open(im); } });
  el.addEventListener('keydown', (e) => { const im = e.target.closest('img.wpic'); if (im && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(im); } });
  return el;
}
// ── Nyan City tower windows (city.js): one window per cat, in floor order (top floor first), coloured by the same "?" / "!" logic.
function cityFeed(d) {
  if (!window.NyanCity) return;
  const by = groupRooms(d), list = [];
  const st = (a) => { const nd = need(a); return nd === 'ask' ? 'ask' : a.state === 'error' ? 'error' : nd === 'report' ? 'report' : a.state === 'working' ? 'work' : a.state === 'sleep' ? 'sleep' : 'idle'; };
  floorsOf(d).forEach((f) => f.rooms.forEach((id) => (by[id] || []).forEach((a) => list.push({ id: a.id, kind: a.kind, look: lookOf(a), state: st(a) }))));
  NyanCity.setAgents(list);
}

function renderCounts(d) {
  const n = (s) => d.agents.filter((a) => a.state === s).length;
  const err = n('error');
  const perm = d.agents.filter((a) => need(a) === 'ask').length, rpt = d.agents.filter((a) => need(a) === 'report').length;
  const runBots = d.bots.filter((b) => b.state === 'running').length;
  const nf = Object.values(d.fails || {}).reduce((x, v) => x + v.length, 0);
  $('#counts').innerHTML = [
    perm ? `<span class="count hot need">${esc(t('c_perm', { n: perm }))}</span>` : '',
    rpt ? `<span class="count rpt">${esc(t('c_report', { n: rpt }))}</span>` : '',
    nf ? `<span class="count fail">${esc(t('c_fail', { n: nf }))}</span>` : '',
    err ? `<span class="count hot">${esc(t('c_err', { n: err }))}</span>` : '',
    `<span class="count">${esc(t('c_work', { n: n('working') }))}</span>`,
    `<span class="count">${esc(t('c_idle', { n: n('idle') }))}</span>`,
    `<span class="count sleep">${esc(t('c_sleep', { n: n('sleep') }))}</span>`,
    d.bots.length ? `<span class="count bots">${esc(t('c_bot', { n: runBots }))}</span>` : '',
  ].join('');
  document.title = (perm ? `(${perm}) ` : '') + t('product');
}

function renderBar(d) {
  // Like a taskbar: whoever spoke last comes first (the newest bubble in its conversation); sleeping agents are left
  // out — they are in the lounge, and there is nothing to open.
  const at = (a) => a.last || a.since || 0;
  const list = d.agents.filter((a) => a.state !== 'sleep').sort((x, y) => (at(y) - at(x)) || x.name.localeCompare(y.name));
  const bar = $('#bar');
  bar.textContent = '';
  list.forEach((a) => {
    const b = document.createElement('button');
    const nd = need(a);
    b.className = 'chip ' + a.state + (nd ? ' need-' + nd : '') + (chatWins.get(a.id)?.min ? ' cwmin' : '');
    b.dataset.id = a.id;
    const cv = canvas('', 16, 11);
    paint(cv, (g) => S.drawHead(g, lookOf(a)));
    b.append(cv);
    b.insertAdjacentHTML('beforeend', `<span class="dot"></span><b>${esc(a.name)}</b><span class="s">${esc(nd === 'ask' ? '?' : nd === 'report' ? '!' : '')} ${esc(nd && a.state === 'idle' ? t(nd === 'ask' ? 'n_ask' : 'n_report') : stName(a.state))}</span>`);
    b.addEventListener('click', () => { const w = chatWins.get(a.id); if (w?.min) cwRestore(w); else pick(a.id); });   // a minimised window comes back
    bar.append(b);
  });
}
function showBanner(msg) {
  const b = $('#banner');
  if (b.textContent !== msg) b.textContent = msg;
  if (b.hidden !== !msg) { b.hidden = !msg; layoutOffice(); }
}

// ── Info sheet ──
const sheet = $('#sheet'), back = $('#sheet-back');
const POPUPS = ['#sys', '#away', '#settings', '#offduty', '#meet', '#linkpop'];
// The dim backdrop stays while any popup is open (the sheet can sit on top of the chat popup).
function backSync() { back.hidden = sheet.hidden && !chat && POPUPS.every((p) => $(p).hidden || $(p).classList.contains('deskwin')); }   // a floating window (meeting.js) needs no backdrop
sheet.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-dismiss]'); if (!b) return;
  b.disabled = true;
  if (await dismissKey(b.dataset.dismiss)) { if (sheetOpen) sheetOpen(); } else b.disabled = false;
});
let sheetOpen = null;   // re-render function, used when the language changes
function showSheet(html, headLook) {
  sheet.innerHTML = html;
  if (headLook) paint(sheet.querySelector('.sh-head canvas'), (g) => S.drawHead(g, headLook));
  sheet.hidden = back.hidden = false;
  sheet.querySelector('.close').focus();
  sheet.querySelector('.close').addEventListener('click', closeSheet);
}
function closeSheet() { sheet.hidden = true; sheetOpen = null; backSync(); }
back.addEventListener('click', () => (!sheet.hidden ? closeSheet() : chat ? closeChat() : !$('#sys').hidden ? closeSys() : !$('#away').hidden ? closeAway() : !$('#offduty').hidden ? closeOffDuty() : !$('#meet').hidden && !$('#meet').classList.contains('deskwin') ? closeMeet() : !$('#linkpop').hidden ? closeLinkPop() : closeSettings()));
$('#sys-close').addEventListener('click', closeSys);
// While the chat popup is open, Esc belongs to the terminal (it interrupts Claude), so it doesn't close anything.
// With nothing open, Esc goes back to the city.
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !chat) { if (!$('#sys').hidden) closeSys(); else if (!$('#away').hidden) closeAway(); else if (!$('#offduty').hidden) closeOffDuty(); else if (!$('#settings').hidden) closeSettings(); else if (!sheet.hidden) closeSheet(); else if (cwTop()) closeChatWin(cwTop().id); else if (window.NyanCity && !NyanCity.isCity() && !$('#lightbox:not([hidden])')) NyanCity.leave(); } });

// Tapping a cat opens its chat popup; a sleeping cat has no session, so it opens the info sheet.
function pick(id) {
  const a = data?.agents.find((x) => x.id === id);
  if (a?.ax && !deskChat()) { const L = typeof a.ax.label === 'object' ? tx(a.ax.label) : a.ax.label; annexChatOpen(a.ax.id, a.ax.tmux, L || a.ax.id, a.name); return; }   // a traveller: full-screen chat through the relay
  if (!a || a.state === 'sleep') openAgent(id);
  else if (deskChat()) openChatWin(a);   // desktop: one floating window per cat (chatwin.js)
  else openChat(a);
}
// ── Agent settings (in the info sheet) ──
// EN: The same values as office.json agents.<session>: name, role, room, the wake / sleep commands and the timers
//     (auto sleep, stay awake, wake when the server starts). Saved with one agent_set edit; the MCP tool agent_set
//     writes the same fields, so what an agent changes shows up here on the next open.
// KO: office.json agents.<세션> 과 같은 값이다: 이름·역할·방, 깨우기·재우기 명령, 타이머(자동으로 재우기·항상 켜 두기·
//     서버 켤 때 깨우기). agent_set 한 번으로 저장하고, MCP 도구 agent_set 도 같은 칸을 쓰므로 에이전트가 바꾼 값이
//     다음에 열 때 여기에 보인다.
// JA: office.json の agents.<セッション> と同じ値: 名前・役割・部屋、起こす / 寝かせるコマンド、タイマー（自動で寝かせる・
//     常に起こしておく・サーバー起動時に起こす）。agent_set 1 回で保存し、MCP ツールの agent_set も同じ項目を書くので、
//     エージェントが変えた値は次に開いた時ここに出る。
function agentSetHTML(a) {
  const s = a.settings;
  if (!s) return '';   // demo office: nothing to save
  const home = a.homeRoom || a.room, named = a.name !== a.id && !(a.manager && a.name === t('mgr_name'));
  const txt = (k, v, ph = '') => `<label class="as-f"><span>${esc(t('as_' + k))}</span><input type="text" name="${k}" value="${esc(v || '')}" placeholder="${esc(ph)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  const chk = (k, v) => `<label class="sopt"><input type="checkbox" name="${k}"${v ? ' checked' : ''}><span>${esc(t('as_' + k))}</span></label>`;
  const rooms = (data?.rooms || []).filter((r) => r.theme !== 'lobby' && r.theme !== 'lounge');
  return `<details class="aset"><summary>⚙ ${esc(t('as_title'))}</summary><form>
    ${txt('name', named ? a.name : '', a.manager ? t('mgr_name') : a.id)}${txt('role', roleOf(a))}
    <label class="as-f"><span>${esc(t('as_room'))}</span><select name="room">${rooms.map((r) => `<option value="${esc(r.id)}"${r.id === home ? ' selected' : ''}>${esc(roomName(r))}</option>`).join('')}</select></label>
    <label class="as-f"><span>${esc(t('as_auto'))}</span><input type="number" name="auto" min="0" max="10080" step="1" inputmode="numeric" value="${s.autoSleep || ''}" placeholder="${esc(t('as_off'))}"></label>
    <p class="why">${esc(t('as_autoHint'))}</p>
    ${chk('keep', s.keepAwake)}${chk('onStart', s.wakeOnStart)}
    ${txt('wake', s.wake, 'claude --continue')}${txt('wakeCwd', s.wakeCwd, '~/projects/app')}${txt('sleep', s.sleep)}
    <p class="why">${esc(t('as_cmdHint'))}</p>
    <div class="sh-wake"><button type="submit" class="btn-wake">${esc(t('as_save'))}</button></div>
  </form></details>`;
}
function agentSetBind(a) {
  const f = sheet.querySelector('.aset form'), s = a.settings;
  if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (k) => f.elements[k].value.trim(), args = {};
    const named = a.name !== a.id && !(a.manager && a.name === t('mgr_name'));
    if (v('name') !== (named ? a.name : '')) args.name = v('name');
    if (v('role') !== roleOf(a)) args.role = v('role');
    if (f.elements.room.value && f.elements.room.value !== (a.homeRoom || a.room)) args.room = f.elements.room.value;
    const n = Math.max(0, Math.min(10080, parseInt(v('auto'), 10) || 0));
    if (n !== (s.autoSleep || 0)) args.auto_sleep = n;
    if (f.elements.keep.checked !== !!s.keepAwake) args.keep_awake = f.elements.keep.checked;
    if (f.elements.onStart.checked !== !!s.wakeOnStart) args.wake_on_start = f.elements.onStart.checked;
    if (v('wake') !== s.wake || v('wakeCwd') !== s.wakeCwd) args.wake = { cmd: v('wake'), cwd: v('wakeCwd'), tmux: s.wakeTmux !== false };
    if (v('sleep') !== s.sleep) args.sleep = v('sleep');
    if (!Object.keys(args).length) { toast(t('as_same')); return; }
    if (await officeEdit('agent_set', { session: a.id, ...args })) { toast(t('as_saved')); if (!sheet.hidden) { await openAgent(a.id); const d = sheet.querySelector('.aset'); if (d) d.open = true; } }
  });
}
async function openAgent(id) {
  let a;
  try { a = await getJSON('api/agent?tmux=' + encodeURIComponent(id)); } catch { return; }
  if (a && a.name && typeof a.name === 'object') a.name = tx(a.name) || a.id;   // {en, ko, ja} names from office.json
  if (!a || a.error) return;
  sheetOpen = () => openAgent(id);
  const lk = lookOf(a);
  const fur = furText(lk), wear = lk.outfit ? t('wear_' + lk.outfit) : '';
  // Top right: the session's app icon. Claude with Remote Control → a link to that conversation in the Claude app;
  // otherwise (agy, Codex, Claude without a link) just the icon, dimmed when it can't be opened.
  const ico = `<canvas class="app-ico" width="9" height="9"></canvas>`;
  const appName = { claude: 'Claude', agy: 'Antigravity', codex: 'Codex', opencode: 'opencode' }[a.kind];
  const app = !appName ? ''
    : a.remote ? `<a class="app-open" href="${esc(a.remote)}" target="_blank" rel="noopener" title="${esc(t('openApp'))}" aria-label="${esc(t('openApp'))}">${ico}</a>`
    : `<span class="app-open${a.kind === 'claude' ? ' off' : ''}" title="${esc(appName)}">${ico}</span>`;
  showSheet(`
    <div class="sh-head"><canvas width="16" height="11"></canvas>
      <div><h2 id="sheet-name">${esc(a.name)}</h2>
        ${roleOf(a) ? `<div class="sub">${esc(roleOf(a))}</div>` : ''}
        <div class="sub"><span class="pill ${a.state}">${esc(stName(a.state))}</span> ${esc(a.state === 'sleep' ? ago(a.since) : toolText(a.tool || ''))} · ${esc(fur)}${wear ? ' · ' + esc(wear) : ''} · ${esc(a.kind)}</div>
      </div>
      <span class="sh-acts">${app}<button class="btn-x close" aria-label="${esc(t('close'))}">${esc(t('close'))}</button></span></div>
    <div class="why">${esc(t('why'))}: ${esc(whyOf(a))}</div>
    ${a.model?.name ? `<div class="why">${esc(t('model'))}: ${esc(modelName(a.model.name))}${a.model.sure ? '' : ' ' + esc(t('guess'))}</div>` : ''}
    ${a.lastUser ? `<h3>${esc(t('lastAsk'))}</h3><div class="quote">${esc(a.lastUser)}</div>` : ''}
    ${decHTML(a)}
    ${failsHTML(agentFails(a), true)}
    ${a.state === 'sleep' && a.canWake ? `<div class="sh-wake"><button type="button" class="btn-wake">☀ ${esc(t('cm_wake'))}</button></div>` : ''}
    ${agentSetHTML(a)}
  `, lk);
  agentSetBind(a);
  sheet.querySelector('.btn-wake')?.addEventListener('click', () => { sheet.querySelector('.close')?.click(); wakeAgent(a); });
  const ic = sheet.querySelector('.app-ico'); if (ic) paint(ic, (g) => S.drawAppIcon(g, a.kind));
  appGetHook(sheet.querySelector('a.app-open'), a.kind);
}

// Phones: Android gets an intent link (the Claude app if installed, otherwise its Play Store page). iPhone / iPad keep the
// claude.ai link, which iOS hands to the Claude app when it is installed (universal link); if the page is still in front
// 2 s after the tap, nothing took it, so a "Get the Claude app" App Store link appears.
const STORE = {
  claude: { ios: 'https://apps.apple.com/app/id6473753684', android: 'https://play.google.com/store/apps/details?id=com.anthropic.claude' },
};
function appGetHook(link, kind) {
  const st = STORE[kind], mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  if (!link || !st || !mobile) return;
  if (/Android/i.test(navigator.userAgent)) {   // Chrome opens the app if installed, otherwise the Play Store page
    const u = new URL(link.href);
    link.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=${st.android.split('id=')[1]};S.browser_fallback_url=${encodeURIComponent(st.android)};end`;
    return;
  }
  const url = st.ios;
  link.addEventListener('click', () => {
    let left = false;
    const away = () => { if (document.hidden) left = true; };
    document.addEventListener('visibilitychange', away);
    setTimeout(() => {
      document.removeEventListener('visibilitychange', away);
      if (left || sheet.hidden || sheet.querySelector('.app-get')) return;
      sheet.querySelector('.sh-head').insertAdjacentHTML('afterend',
        `<div class="links app-get"><span>${esc(t('appNone'))}</span><a href="${esc(url)}" target="_blank" rel="noopener">${esc(t('appGet'))}</a></div>`);
    }, 2000);
  });
}

function openBot(id) {
  const b = data?.bots.find((x) => x.id === id);
  if (!b) return;
  sheetOpen = () => openBot(id);
  const owner = data.agents.find((a) => a.id === b.owner);
  showSheet(`
    <div class="sh-head"><div><h2 id="sheet-name">🕹 ${esc(botName(b))}</h2>${tx(b.summary) ? `<div class="sub">${esc(tx(b.summary))}</div>` : ''}
      <div class="sub"><span class="pill ${b.state === 'running' ? 'working' : b.state === 'fail' ? 'error' : ''}">${esc(t('bot_' + b.state))}</span>
      ${b.lastTitle ? esc(b.lastTitle) + (b.lastT ? ' · ' + esc(ago(b.lastT)) : '') : ''}</div></div>
      <button class="btn-x close" aria-label="${esc(t('close'))}">${esc(t('close'))}</button></div>
    ${owner ? `<h3>${esc(t('owner'))}</h3><div class="quote">${esc(owner.name)} — ${esc(stName(owner.state))}</div>
      <div class="links"><a class="ghost" href="#" data-open="${esc(owner.id)}">${esc(t('see', { name: owner.name }))}</a></div>` : ''}
    ${failsHTML(failsOf(id), false)}
  `);
  sheet.querySelector('[data-open]')?.addEventListener('click', (e) => { e.preventDefault(); openAgent(owner.id); });
}

// ── While you were away (the notice board on the control-room wall) ──
const AWAY_KEY = 'mw.lastSeen';
const AWAY_ICON = { done: '✔', permission: '❗', error: '✕', sleep: '💤', wake: '☀', 'bot-end': '▶', 'bot-fail': '⚠' };
function lastSeen() { return +ls(AWAY_KEY) || 0; }
function awayText(e) {
  const head = I18N.en['e_' + e.kind] ? t('e_' + e.kind, { name: e.name }) : e.name || '';
  let detail = e.kind === 'error' ? tx(e.why) : e.detail;
  if (e.kind === 'permission') detail = toolText(detail);
  return detail ? `${head}: ${detail}` : head;
}
let awayData = null;
async function loadAway() {
  const since = lastSeen() || Date.now() / 1000 - 6 * 3600;
  try { awayData = await getJSON('api/away?since=' + since); } catch { return; }
  drawNote();
  if (!$('#away').hidden) renderAway();
}
function renderAway() {
  const r = awayData || { items: [], total: 0, summary: {} }, s = r.summary || {};
  const parts = [
    s.permission ? t('s_perm', { n: s.permission }) : '', s.done ? t('s_done', { n: s.done }) : '', s.error ? t('s_err', { n: s.error }) : '',
    s.botEnd ? t('s_botEnd', { n: s.botEnd }) : '', s.botFail ? t('s_botFail', { n: s.botFail }) : '',
  ].filter(Boolean);
  $('#away-title').textContent = t('awayTitle');
  $('#away-sum').textContent = parts.join(' · ') || t('nothing');
  $('#away-list').innerHTML = r.items.length ? r.items.map((e) =>
    `<li><time>${hhmm(e.t)}</time><span class="k">${AWAY_ICON[e.kind] || '·'}</span><span class="t">${esc(awayText(e))}</span></li>`).join('')
    : `<li class="none">${esc(t('nothing'))}</li>`;
  $('#away-ok').textContent = t('ok'); $('#away-ok').setAttribute('aria-label', t('okAria'));
  $('#away-close').textContent = t('close');
}
function openAway() {
  $('#away').style.setProperty('--fur', '#c99a62');
  renderAway();
  $('#away-list').scrollTop = 0;
  $('#away').hidden = back.hidden = false;
  loadAway();
}
function closeAway() { if ($('#away').hidden) return; $('#away').hidden = true; backSync(); }
$('#away-close').addEventListener('click', closeAway);
$('#away-ok').addEventListener('click', () => {      // mark everything up to now as read
  ls(AWAY_KEY, String(Date.now() / 1000));
  awayData = { items: [], total: 0, summary: {} };
  drawNote();
  closeAway();
});

// ── Settings popup (gear button) ──
// EN: Three groups. "All devices": office animals, city theme, weather place (and the header's light / dark) — saved to
//     office.json on change, see uiThemePush. "This device" (localStorage): app icon, pixel art 1× / 2× / 4× (EPX), text
//     style and size, office width (3 / 4 / 5 desks a row) and position (left / center / right on wide windows), minimap,
//     Nyan City at start and its background. "Office layout (all devices)": hidden agents and a hint that floors and rooms
//     are arranged in the office itself. Changing the scale rebuilds the rooms; font and size only swap classes on <html>
//     (style.css). Phones don't get the city-background choice (the office covers the city there, so it stays still).
// KO: 세 묶음. "모든 기기": 사무실 동물, 도시 테마, 날씨 위치(그리고 머리띠의 밝게·어둡게) — 바꾸면 office.json 에 저장
//     (uiThemePush 참고). "이 기기"(localStorage): 앱 아이콘, 도트 그림 1×·2×·4×(EPX), 글자 모양과 크기, 사무실 폭(한 줄 책상
//     3·4·5개)과 위치(넓은 창에서 왼쪽·가운데·오른쪽), 미니맵, 시작할 때 냥시티와 그 배경. "사무실 배치(모든 기기)": 숨긴 직원,
//     층·방은 사무실에서 바로 배치한다는 안내. 배율을 바꾸면 방을 다시 짓고, 글꼴·크기는 <html> 의 클래스만 바꾼다(style.css).
//     폰에는 도시 배경 선택이 없다(사무실이 도시를 덮으니 정지로 둔다).
// JA: 3 つのまとまり。「すべての端末」: オフィスの動物、街のテーマ、天気の場所（とヘッダーのライト・ダーク）— 変えると
//     office.json に保存（uiThemePush 参照）。「この端末」（localStorage）: アプリのアイコン、ドット絵 1×・2×・4×（EPX）、文字の
//     形と大きさ、オフィスの幅（1 列に机 3・4・5 つ）と位置（広い窓で左・中央・右）、ミニマップ、起動時のニャンシティとその背景。
//     「オフィスの配置（すべての端末）」: 隠した社員、フロアや部屋はオフィスで直接配置するという案内。倍率を変えると部屋を作り直し、
//     文字の形・大きさは <html> のクラスを替えるだけ（style.css）。スマホには街の背景の選択がない（オフィスが街を覆うので静止のまま）。
let applyMsg = null;   // {text}: the shared look could not be saved (shown in Settings until it closes)
// Settings → Travellers (annex.py): see the agents of your other offices here / show this office's agents there.
// Saved in office.json "trip" (op trip_set), so every device of this office shows the same choice.
function tripBox() {
  const tr = data.trip, nm = (o) => (typeof o.name === 'object' ? tx(o.name) : o.name) || o.id;
  const box = (k, on) => `<label class="sopt"><input type="checkbox" name="trip_${k}"${on ? ' checked' : ''}><span>${esc(t('trip_' + k))}</span></label>`;
  const offs = tr.offices || [];
  return `<fieldset><legend>${esc(t('set_trip'))}</legend>${box('see', tr.see)}${box('share', tr.share)}
    <p class="snote">${esc(offs.length ? t('trip_list').replace('{list}', offs.map(nm).join(', ')) : t('trip_none'))}</p><p class="snote">${esc(t('trip_note'))}</p></fieldset>`;
}
function renderSettings() {
  const opt = (name, val, cur, label) => `<label class="sopt"><input type="radio" name="${name}" value="${val}"${String(cur) === String(val) ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  const NC = window.NyanCity;
  $('#settings-title').textContent = t('settings');
  $('#settings-close').textContent = t('close');
  // Meowffice / Meoworld: the two modes of the same server
  const ML = { ko: ['보기 방식', '냥피스', '냥월드', '냥피스 = 건물 층마다 사무실. 냥월드 = 지구·도시에 흩어진 고양이들.'],
    ja: ['表示モード', 'ニャフィス', 'ニャワールド', 'ニャフィス = ビルの階ごとのオフィス。ニャワールド = 地球と街に散らばる猫たち。'],
    es: ['Modo', 'Meowffice', 'Meoworld', 'Meowffice = la oficina por plantas. Meoworld = los gatos por el mundo.'] }[lang] || ['Mode', 'Meowffice', 'Meoworld', 'Meowffice = the office, floor by floor. Meoworld = the cats around the globe.'];
  $('#settings-body').innerHTML = `<fieldset><legend>${esc(ML[0])}</legend>${opt('appmode', 'office', window.MW_TOWER ? 'world' : 'office', ML[1])}${opt('appmode', 'world', window.MW_TOWER ? 'world' : 'office', ML[2])}<p class="snote">${esc(ML[3])}</p></fieldset>
    <h3 class="sgroup">${esc(t('sg_shared'))}</h3>
    <p class="snote">${esc(t('sg_sharedNote'))}</p>
    <fieldset><legend>${esc(t('set_species'))}</legend>${SPECIES.map((v) => opt('species', v, species, t('sp_' + v))).join('')}<p class="snote">${esc(t('set_speciesNote'))}</p></fieldset>
    ${NC ? `<fieldset><legend>${esc(t('set_theme'))}</legend>${Object.values(NC.THEMES).map((th) => opt('ctheme', th.id, NC.themeId(), tx(th.name))).join('')}</fieldset>
    <fieldset><legend>${esc(t('set_wx'))}</legend>${['auto', 'seoul', 'tokyo', 'paris', 'nyc', 'london', 'rome', 'la', 'chicago', 'off'].filter((v) => v === 'auto' || v === 'off' || !NC.PLACES || NC.PLACES[v]).map((v) => opt('wx', v, NC.weatherMode(), t(v === 'auto' || v === 'off' ? 'wxo_' + v : 'wxp_' + v))).join('')}<p class="snote">${esc(t('set_wxNote'))}</p></fieldset>` : ''}
    ${applyMsg ? `<p class="s-applied err" role="status">${esc(applyMsg.text)}</p>` : ''}
    <h3 class="sgroup">${esc(t('sg_device'))}</h3>
    <fieldset><legend>${esc(t('set_appIcon'))}</legend>${['auto', ...SPECIES.filter((v) => !NO_ICON.includes(v))].map((v) => opt('appicon', v, appIconPick(), t('ai_' + v))).join('')}<p class="snote">${esc(t('set_appIconNote'))}</p></fieldset>
    <fieldset><legend>${esc(t('set_art'))}</legend>${opt('art', 1, artScale, t('set_art1'))}${opt('art', 2, artScale, t('set_art2'))}${opt('art', 4, artScale, t('set_art4'))}</fieldset>
    <fieldset><legend>${esc(t('set_font'))}</legend>${opt('font', 'pixel', fontMode, t('set_fpx'))}${opt('font', 'smooth', fontMode, t('set_fsm'))}</fieldset>
    <fieldset><legend>${esc(t('set_tsize'))}</legend>${TEXT_SIZES.map((v) => opt('tsize', v, textSize, t('ts_' + v))).join('')}<p class="snote">${esc(t('set_tsizeNote'))}</p></fieldset>
    <fieldset><legend>${esc(t('set_width'))}</legend>${opt('owidth', 'narrow', officeWidth, t('set_wN'))}${opt('owidth', 'medium', officeWidth, t('set_wM'))}${opt('owidth', 'wide', officeWidth, t('set_wW'))}<p class="snote">${esc(t('set_widthNote'))}</p></fieldset>
    ${!isPhone() && officeSlack ? `<fieldset><legend>${esc(t('set_pos'))}</legend>${OFFICE_POS.map((v) => opt('opos', v, officePos, t('pos_' + v))).join('')}<p class="snote">${esc(t('set_posNote'))}</p></fieldset>` : ''}
    <fieldset><legend>${esc(t('set_mm'))}</legend><label class="sopt"><input type="checkbox" name="mmalways"${mmAlways ? ' checked' : ''}><span>${esc(t('set_mmAlways'))}</span></label></fieldset>
    ${NC ? `<fieldset><legend>${esc(t('set_city'))}</legend>${opt('city', 'show', NC.skip() ? 'skip' : 'show', t('set_cityShow'))}${opt('city', 'skip', NC.skip() ? 'skip' : 'show', t('set_citySkip'))}</fieldset>
    ${isPhone() ? '' : `<fieldset><legend>${esc(t('set_cbg'))}</legend>${opt('cbg', 'still', NC.bgMode(), t('set_cbgStill'))}${opt('cbg', 'live', NC.bgMode(), t('set_cbgLive'))}<p class="snote">${esc(t('set_cbgNote'))}</p></fieldset>`}
    ${NC.canTilt && NC.canTilt() ? `<fieldset><legend>${esc(t('set_tilt'))}</legend>${opt('tilt', 'on', NC.tiltMode(), t('set_tiltOn'))}${opt('tilt', 'off', NC.tiltMode(), t('set_tiltOff'))}<p class="snote">${esc(t('set_tiltNote'))}</p></fieldset>` : ''}` : ''}
    <p class="snote">${esc(t('set_note'))}</p>
    <h3 class="sgroup">${esc(t('sg_office'))}</h3>
    <p class="snote">${esc(t('sg_officeHint'))}</p>
    ${data?.trip ? tripBox() : ''}
    ${data?.hidden?.length ? `<fieldset><legend>${esc(t('set_hidden'))}</legend>${data.hidden.map((h) => `<div class="ph-copy"><span class="hid-nm">${esc(tx(h.name) || h.id)}</span><button type="button" class="ph-btn" data-unhide="${esc(h.id)}">${esc(t('set_unhide'))}</button></div>`).join('')}</fieldset>` : ''}
    <fieldset class="phone" id="set-phone"></fieldset>
    <fieldset class="phone" id="set-agents"></fieldset>`;
  renderPhone();
}

// ── Shared look: office animals, city theme, weather place, light / dark — the same on every device ──
// EN: Changing any of the four on a device saves all four to office.json ("ui_theme" with the server time "at", via
//     POST /api/office/edit op ui_theme_set). Every device remembers the last "at" it took (mw.uiThemeAt) and adopts a
//     newer one through the ordinary setters, so the look follows the latest change anywhere. Agents' looks (outfit,
//     fur, animal) were always in office.json. Screen-fitting settings (text, width, scale…) stay per device.
// KO: 어느 기기에서든 넷 중 하나를 바꾸면 넷을 모두 office.json 에 저장한다(서버 시각 "at" 과 함께 "ui_theme",
//     POST /api/office/edit 의 ui_theme_set). 기기마다 마지막으로 받은 "at" 을 기억하고(mw.uiThemeAt) 더 새 값을 평소 설정
//     함수로 받아들이므로, 어디서 바꾸든 마지막 것을 따라간다. 에이전트 외모(옷·털·동물)는 원래 office.json. 화면 맞춤
//     설정(글자·폭·배율 등)은 기기마다 따로.
// JA: どの端末でも 4 つのどれかを変えると 4 つすべてを office.json に保存する（サーバー時刻 "at" 付きの "ui_theme"、
//     POST /api/office/edit の ui_theme_set）。各端末は最後に取り込んだ "at" を覚え（mw.uiThemeAt）、より新しい値を普段の
//     設定関数で取り込むので、どこで変えても最後の変更に従う。エージェントの見た目（服・毛・動物）は元から office.json。
//     画面合わせの設定（文字・幅・倍率など）は端末ごと。
const UI_AT = 'mw.uiThemeAt';
function uiThemeAdopt(u) {
  if (CHAT_ONLY || !u || !(u.at > (+ls(UI_AT) || 0))) return;
  ls(UI_AT, String(u.at));
  if (normSp(u.species) && !spQuery) { ls('mw.species', u.species); setSpecies(u.species); }
  const NC = window.NyanCity;
  if (NC) {
    if (u.city && NC.THEMES[u.city] && u.city !== NC.themeId()) { NC.setTheme(u.city); cityAutoClear(); }
    if (u.weather && (u.weather === 'auto' || u.weather === 'off' || NC.PLACES?.[u.weather]) && u.weather !== NC.weatherMode()) NC.setWeatherMode(u.weather);
  }
  if (u.mode === 'light' || u.mode === 'dark') { document.documentElement.dataset.theme = u.mode; ls(THEME_KEY, u.mode); }
  else if (u.mode === 'auto') { delete document.documentElement.dataset.theme; try { localStorage.removeItem(THEME_KEY); } catch { /* storage blocked */ } }
  if (!$('#settings').hidden) renderSettings();
}
let uiPushT = 0;
function uiThemePush() { clearTimeout(uiPushT); uiPushT = setTimeout(uiThemeSave, 400); }   // after species → Aqua City etc. settle
async function uiThemeSave() {
  if (CHAT_ONLY || window.MW_TOWER) return;   // Meoworld's tower never changes the office's shared theme
  const NC = window.NyanCity;
  let r, j = {};
  try {
    r = await api('api/office/edit', { op: 'ui_theme_set', species, city: NC ? NC.themeId() : null, weather: NC ? NC.weatherMode() : null, mode: document.documentElement.dataset.theme || 'auto' });
    j = await r.json().catch(() => ({}));
  } catch { r = null; }
  if (r && r.ok && j.ui_theme) { ls(UI_AT, String(j.ui_theme.at)); applyMsg = null; }
  else applyMsg = { text: t('set_applyFail', { e: (j && j.error) || (r ? r.status : t('ed_net')) }) };
  if (!$('#settings').hidden) renderSettings();
}

// ── Phone access (Tailscale Serve) ──
// EN: GET /api/remote only reads Tailscale's status (remote.py); nothing here changes your Tailscale setup. Not installed →
//     download link; installed but not serving our port → the `tailscale serve --bg <port>` command and 3 steps;
//     serving → the https URL and a QR code of it (qr.js). The plain local URL is always shown.
// KO: GET /api/remote 는 Tailscale 상태를 읽기만 한다(remote.py). 여기서 Tailscale 설정을 바꾸는 일은 없다. 없으면 → 받기 링크,
//     깔려 있지만 우리 포트를 안 넘기면 → `tailscale serve --bg <포트>` 명령과 3단계, 넘기고 있으면 → https 주소와 그 QR(qr.js).
//     이 컴퓨터용 주소는 늘 보인다.
// JA: GET /api/remote は Tailscale の状態を読むだけ（remote.py）。ここで Tailscale の設定を変えることはない。未インストール →
//     ダウンロードのリンク、入っているがこのポートを転送していない → `tailscale serve --bg <ポート>` と 3 手順、転送中 →
//     https の URL とその QR（qr.js）。このコンピューター用の URL は常に表示する。
let remoteInfo = null, remoteErr = false;
async function loadRemote() {
  renderAgentSetup();
  try { remoteInfo = await getJSON('api/remote'); remoteErr = false; } catch { remoteErr = true; }
  if (!$('#settings').hidden) renderPhone();
  if (!agentSetup) { try { agentSetup = await getJSON('api/agentsetup'); } catch { agentSetup = null; } if (!$('#settings').hidden) renderAgentSetup(); }
}
// ── Settings: "Let your agents decorate" ──
// EN: The office can be arranged by the agents themselves through the built-in MCP server (mcp_server.py). This box
//     shows one copyable line per harness that connects it (and installs the guide as a skill), then things to say.
// KO: 사무실은 내장 MCP 서버(mcp_server.py)로 에이전트가 직접 꾸밀 수 있다. 이 칸은 하네스마다 연결하는(안내서를 스킬로 까는)
//     한 줄 명령을 복사할 수 있게 보여 주고, 그다음 시켜 볼 말을 보여 준다.
// JA: オフィスは内蔵 MCP サーバー（mcp_server.py）でエージェント自身が飾れる。この欄はハーネスごとに接続する（ガイドをスキルとして
//     入れる）1 行コマンドをコピーできる形で示し、続けて頼み方の例を示す。
let agentSetup = null;
const HARNESS_NAME = { claude: 'Claude Code', agy: 'Antigravity (agy)', codex: 'Codex', opencode: 'opencode' };
function renderAgentSetup() {
  const box = $('#set-agents');
  if (!box) return;
  const copyRow = (v) => `<div class="ph-copy"><code>${esc(v)}</code><button type="button" class="ph-btn" data-copy="${esc(v)}">${esc(t('ph_copy'))}</button></div>`;
  const hs = agentSetup?.harnesses || [];
  box.innerHTML = `<legend>${esc(t('as_title'))}</legend><p class="ph-p">${esc(t('as_intro'))}</p>` +
    (hs.length ? `<ol class="ph-steps"><li>${esc(t('as_s1'))}${hs.map((h) => `<p class="snote as-h">${esc(HARNESS_NAME[h.harness] || h.harness)}</p>${copyRow(h.install)}`).join('')}</li>
      <li>${esc(t('as_s2'))}</li><li>${esc(t('as_s3'))}${['as_p1', 'as_p2', 'as_p3'].map((k) => copyRow(t(k))).join('')}</li></ol>
      <p class="snote">${esc(t('as_note'))}</p>` : `<p class="snote">${esc(t('ph_check'))}</p>`);
}
function renderPhone() {
  const box = $('#set-phone');
  if (!box) return;
  const r = remoteInfo;
  const copyRow = (v) => `<div class="ph-copy"><code>${esc(v)}</code><button type="button" class="ph-btn" data-copy="${esc(v)}">${esc(t('ph_copy'))}</button></div>`;
  let body;
  if (!r) body = `<p class="snote">${esc(t(remoteErr ? 'ph_fail' : 'ph_check'))}</p>`;
  else if (!r.installed) body = `<p class="ph-p">${esc(t('ph_none'))}</p><p class="ph-p"><a href="https://tailscale.com/download" target="_blank" rel="noopener noreferrer">${esc(t('ph_dl'))}</a></p>`;
  else if (r.serving && r.url) {
    let qr = '';
    try { qr = QR.svg(r.url).replace('role="img"', `role="img" aria-label="${esc(t('ph_qr', { url: r.url }))}"`); } catch { /* too long for v10 */ }
    body = `<p class="ph-p">${esc(t('ph_on'))}</p>${qr ? `<div class="ph-qr">${qr}</div>` : ''}${copyRow(r.url)}
      ${r.funnel ? `<p class="ph-p ph-warn">${esc(t('ph_funnel'))}</p>` : ''}${r.demo ? `<p class="snote">${esc(t('ph_demo'))}</p>` : ''}`;
  } else {
    body = `${r.running ? '' : `<p class="ph-p ph-warn">${esc(t('ph_off'))}</p>`}<ol class="ph-steps">
      <li>${esc(t('ph_s1'))} <a href="https://tailscale.com/download" target="_blank" rel="noopener noreferrer">${esc(t('ph_dl'))}</a></li>
      <li>${esc(t('ph_s2'))}${copyRow(r.command)}</li><li>${esc(t('ph_s3'))}</li></ol>`;
  }
  const local = r?.local || `${location.protocol}//${location.host}/`;
  box.innerHTML = `<legend>${esc(t('set_phone'))}</legend>${body}
    ${r && r.installed ? `<p class="snote">${esc(t('ph_tail'))}</p>` : ''}
    <p class="ph-p ph-local">${esc(t('ph_local'))}</p>${copyRow(local)}`;
}
async function copyText(v) {
  try { await navigator.clipboard.writeText(v); return true; } catch { /* not a secure context, or blocked */ }
  const ta = document.createElement('textarea');
  ta.value = v; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.append(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}
$('#settings-body').addEventListener('click', async (e) => {
  const u = e.target.closest('[data-unhide]');
  if (u) { u.disabled = true; if (await officeEdit('agent_set', { session: u.dataset.unhide, hidden: false })) renderSettings(); else u.disabled = false; return; }
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  if (await copyText(b.dataset.copy)) { b.textContent = t('ph_copied'); setTimeout(() => { b.textContent = t('ph_copy'); }, 1500); }
});
function openSettings() { $('#settings').style.setProperty('--fur', '#a7c4a0'); renderSettings(); $('#settings').hidden = back.hidden = false; loadRemote(); }
function closeSettings() { if ($('#settings').hidden) return; $('#settings').hidden = true; applyMsg = null; backSync(); }
$('#settings-close').addEventListener('click', closeSettings);
$('#settings-body').addEventListener('change', (e) => {
  const el = e.target;
  if (el.name === 'appmode' && window.MW_TOWER) { if (el.value === 'office') window.top.location.href = location.pathname.replace(/[^/]*$/, '') + '../meowffice/'; return; }   // Meoworld's tower: already Meoworld mode
  if (el.name === 'appmode' && el.value === 'world' && window.mwLeave) { window.mwLeave('mode'); return; }
  if (el.name === 'appmode' && el.value === 'world') { location.href = location.pathname.replace(/[^/]*$/, '') + '../meoworld/#/'; return; }
  if (el.name === 'species') { ls('mw.species', el.value); setSpecies(el.value); uiThemePush(); }
  if (el.name === 'appicon') { ls('mw.appIcon', el.value); applyAppIcon(); }
  if (el.name === 'art') { artScale = +el.value; ls('mw.art', String(artScale)); S.setArt(artScale); if (window.NyanCity && NyanCity.redraw) NyanCity.redraw(); roomSig = ''; if (data) render(data); if (chat) paint($('#chat-face'), (g) => S.drawHead(g, lookOf(data?.agents.find((a) => a.id === chat.id) || { id: chat.id, kind: chat.kind }))); }
  if (el.name === 'font') { fontMode = el.value; ls('mw.font', fontMode); applyFont(); textChanged(); }
  if (el.name === 'tsize') { textSize = el.value; ls('mw.textSize', textSize); applyTextSize(); textChanged(); }
  if (el.name === 'opos') { officePos = el.value; ls('mw.officePos', officePos); applyOfficePos(); layoutOffice(); }
  if (el.name === 'owidth') { officeWidth = el.value; ls('mw.officeWidth', officeWidth); roomSig = ''; if (data) render(data); }   // the lounge keeps a different number of sofas
  if (el.name === 'trip_see' || el.name === 'trip_share') {
    const k = el.name.slice(5);
    api('api/office/edit', { op: 'trip_set', [k]: el.checked }).then((r) => { if (!r.ok) throw new Error(r.status); poll(); }).catch(() => { el.checked = !el.checked; });
  }
  if (el.name === 'mmalways') { mmAlways = el.checked; ls('mw.minimapAlways', mmAlways ? '1' : '0'); layoutOffice(); mmShow(); }
  if (el.name === 'city') NyanCity.setSkip(el.value === 'skip');
  if (el.name === 'ctheme') { NyanCity.setTheme(el.value); cityAutoClear(); uiThemePush(); }   // picked by hand: no automatic restore
  if (el.name === 'cbg') NyanCity.setBgMode(el.value);
  if (el.name === 'tilt') NyanCity.setTilt(el.value);
  if (el.name === 'wx') { NyanCity.setWeatherMode(el.value); uiThemePush(); }
});
$('#gear').addEventListener('click', openSettings);
// Text style or size changed: re-measure (header / bar heights, minimap) and tell open chat windows.
function textChanged() {
  cwTellAll({ chatWin: 'text', font: fontMode, size: textSize });
  requestAnimationFrame(layoutOffice);
}
// ── Phones: the office covers the city, so the city behind it stays still (no "live" choice, no animation) ──
// EN: A stored "live" is dropped on a phone-width screen (city.js then falls back to its default: still when narrow,
//     live when wide), and the dimmed-live look is switched off. Widening the window again restarts the default.
// KO: 폰 폭 화면에서는 저장된 "live" 를 지운다(그러면 city.js 기본값: 좁으면 정지, 넓으면 움직임). 어둡게 움직이는 모습도 끈다.
//     창을 다시 넓히면 기본값대로 다시 움직인다.
// JA: スマホ幅の画面では保存された "live" を消す（city.js の既定値に戻る: 狭いと静止、広いと動く）。暗く動く見た目も切る。
//     窓をまた広げると既定値どおり再び動く。
function cityBgPhone(boot) {
  if (CHAT_ONLY) return;
  if (isPhone()) {
    try { if (localStorage.getItem('mw.cityBg') === 'live') localStorage.removeItem('mw.cityBg'); } catch { /* storage blocked */ }
    document.documentElement.classList.remove('city-live');
  } else if (!boot && window.NyanCity && !NyanCity.isCity() && NyanCity.bgMode() === 'live') NyanCity.enter(true);
}
cityBgPhone(true);
PHONE_MQ.addEventListener('change', () => { cityBgPhone(); if (!$('#settings').hidden) renderSettings(); });
$('#city-btn').addEventListener('click', () => window.NyanCity && NyanCity.leave());

// ── Theme (light / dark): shared with every device like the office animals (uiThemePush); until someone picks one the OS setting applies ──
const THEME_KEY = 'mw.theme';
const curTheme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
$('#theme').addEventListener('click', () => { const v = curTheme() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = v; ls(THEME_KEY, v); uiThemePush(); });

// ── Language ──
function applyStatic() {
  document.documentElement.lang = lang;
  document.documentElement.dataset.species = species;   // style.css: the chat popup's ears
  drawNote();
  $('#office').setAttribute('aria-label', t('office'));
  $('#bar').setAttribute('aria-label', t('staff'));
  $('#product').textContent = t('product');
  document.title = t('product');
  const lb = $('#lang');
  lb.title = t('langBtn'); lb.setAttribute('aria-label', t('langBtn'));
  $('#lang-code').textContent = lang.toUpperCase();
  for (const [id, k] of [['#theme', 'theme'], ['#gear', 'settings'], ['#city-btn', 'cityBack'], ['#floors-btn', 'floorsBtn']]) { $(id).title = t(k); $(id).setAttribute('aria-label', t(k)); }
  $('#city-lbl').textContent = t('cityBtn');
  if (mm) mm.setAttribute('aria-label', t('mm'));
  renderFavs();
}
// ── Office animals (cat / dog / zoo): redraw everything with the new looks and names ──
// EN: setSpecies() is the settings choice (also sent to open chat windows); speciesRedraw() repaints after any change,
//     including office.json's default arriving with /api/office (main.js).
// KO: setSpecies() 는 설정에서 고른 값(열린 대화 창에도 보낸다). speciesRedraw() 는 바뀐 뒤 다시 그린다(main.js 에서
//     /api/office 로 온 office.json 기본값이 바뀌었을 때도).
// JA: setSpecies() は設定での選択（開いている会話窓にも送る）。speciesRedraw() は変わった後に描き直す（main.js で
//     /api/office から届いた office.json の既定値が変わった時も）。
function setSpecies(v) {
  v = normSp(v) || 'cat';
  if (v === species) return;
  species = v; S.setSpecies(v);
  speciesRedraw();
  cwTellAll({ chatWin: 'species', species: v });
}
// ── Aquaffice takes the city under the sea ──
// EN: Switching to Aquaffice switches the city theme to 'ocean' and remembers the previous one (mw.cityPrev); switching to
//     another species restores it, unless the city was picked by hand since (that clears the memory). Sea creatures in a
//     land city wear fishbowl helmets (sprites.js bowlOn), so the office repaints when the city theme changes.
// KO: 아쿠아피스로 바꾸면 도시 테마를 'ocean'(아쿠아시티)으로 바꾸고 전 테마를 기억한다(mw.cityPrev). 다른 동물로 바꾸면 되돌린다.
//     그 사이 도시를 손으로 고르면 기억을 지운다. 땅 위 도시의 바다 생물은 어항 헬멧을 쓰므로(sprites.js bowlOn) 도시 테마가
//     바뀌면 사무실을 다시 그린다.
// JA: アクアフィスにすると街のテーマを 'ocean'（アクアシティ）にし、前のテーマを覚える（mw.cityPrev）。別の動物にすると戻す。
//     その間に街を手で選ぶと記憶を消す。陸の街の海の生き物は金魚鉢ヘルメットをかぶるので（sprites.js bowlOn）、街のテーマが
//     変わるとオフィスを描き直す。
let spShown = species;
const cityAutoClear = () => { ls('mw.cityPrev', ''); };
const CITY_OF = { ocean: 'ocean', toy: 'toytown' };   // casts with a city of their own: Aquaffice → Aqua City, Toyffice → Toy Town
function cityFollowSpecies(from, to) {
  const NC = window.NyanCity;
  if (CHAT_ONLY || !NC || from === to) return;
  const own = CITY_OF[to], was = CITY_OF[from];
  if (own && NC.THEMES[own]) {
    if (NC.themeId() === own) return;
    const keep = was && NC.themeId() === was ? ls('mw.cityPrev') : '';   // from one own city straight to another: keep the first memory
    const prev = keep || NC.themeId();
    NC.setTheme(own); ls('mw.cityPrev', prev);
  } else if (was) {
    const prev = ls('mw.cityPrev');
    if (prev && NC.themeId() === was && NC.THEMES[prev]) NC.setTheme(prev);
    cityAutoClear();
  }
}
function cityThemeChanged() { roomSig = ''; if (data) render(data); }
// ── App icon (per device): the tab icon, apple-touch-icon and manifest follow the pick ('auto' = the office animals).
//    A home-screen icon is copied when it is added, so a change shows there only after adding it again.
const NO_ICON = ['toy'];   // casts without their own icon files yet: they keep the cat icon
const appIconPick = () => { const v = ls('mw.appIcon'); return v === 'auto' || (SPECIES.includes(v) && !NO_ICON.includes(v)) ? v : 'auto'; };
function applyAppIcon() {
  const pick = appIconPick(), sp0 = pick === 'auto' ? species : pick, sp = NO_ICON.includes(sp0) ? 'cat' : sp0, suf = sp === 'cat' ? '' : '-' + sp;
  const set = (sel, href) => { const el = document.querySelector(sel); if (el && el.getAttribute('href') !== href) el.setAttribute('href', href); };
  set('link[rel="icon"]', `icons/favicon-32${suf}.png`);
  set('link[rel="apple-touch-icon"]', `icons/icon-180${suf}.png`);
  set('link[rel="manifest"]', sp === 'cat' ? 'manifest.webmanifest' : `manifest-${sp}.webmanifest`);
}
function speciesRedraw() {
  applyAppIcon();
  if (spShown !== species) { const from = spShown; spShown = species; cityFollowSpecies(from, species); }
  applyStatic();
  roomSig = '';
  if (data) render(data);
  if (chat) { chatLabels(); chatFace(); }
  if (!sheet.hidden && sheetOpen) sheetOpen();
  if (!$('#settings').hidden) renderSettings();
  if (window.NyanCity) NyanCity.relabel();
}
function setLang(v) {
  v = norm(v);
  if (!v || v === lang) return;
  lang = v;
  applyStatic();
  if (data) render(data);
  loadAway();
  if (!sheet.hidden && sheetOpen) sheetOpen();
  if (sysKind) loadSys();
  if (!$('#settings').hidden) renderSettings();
  if (chat) { chat.sig = ''; loadChat(); }
  cwTellAll({ chatWin: 'lang', lang });   // open chat windows follow
  if (window.NyanCity) NyanCity.relabel();
  drawClockNow();
}
$('#lang').addEventListener('click', () => { const v = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]; ls('mw.lang', v); setLang(v); });

// ── Floors: the office is a building, rooms grouped into storeys ──
// EN: The server sends floors top to bottom (config.py build_floors). An older server without them gets the same rule
//     here: work rooms two to a floor in config order, the lounge alone at the bottom. Numbered from the bottom (1F).
// KO: 서버가 층을 위에서 아래 순서로 보낸다(config.py build_floors). 층이 없는 옛 서버면 여기서 같은 규칙을 쓴다:
//     일하는 방을 설정 순서대로 두 개씩 한 층, 라운지는 맨 아래 따로. 번호는 아래부터(1F).
// JA: サーバーはフロアを上から順に送る（config.py build_floors）。フロアのない古いサーバーならここで同じ規則を使う：
//     仕事部屋を設定順に 2 室ずつ 1 フロア、ラウンジは一番下に単独。番号は下から（1F）。
let floors = [];
const floorNo = (f) => (f.num < 0 ? `B${-f.num}` : `${f.num}F`);   // basements: B1, B2 …
function floorsOf(d) {
  const ids = new Set(d.rooms.map((r) => r.id)), placed = new Set();
  const fl = [];
  (Array.isArray(d.floors) ? d.floors : []).forEach((f) => {
    const rs = (f.rooms || []).filter((id) => ids.has(id) && !placed.has(id));
    rs.forEach((id) => placed.add(id));
    if (rs.length) fl.push({ id: String(f.id), name: f.name || null, rooms: rs, level: f.level, fixed: !!f.fixed, basement: !!f.basement });
  });
  const rest = d.rooms.filter((r) => !placed.has(r.id));
  const work = rest.filter((r) => r.theme !== 'lounge' && r.theme !== 'lobby'), lounge = rest.filter((r) => r.theme === 'lounge');
  for (let k = 0; k < work.length; k += 2) fl.push({ id: 'auto-' + work[k].id, name: null, rooms: work.slice(k, k + 2).map((r) => r.id) });
  if (lounge.length) fl.push({ id: 'auto-lounge', name: null, lounge: true, rooms: lounge.map((r) => r.id) });
  // Floor number: the server's `level` (fixed, may come from office.json), else counted from the bottom.
  return fl.map((f, i) => ({ ...f, num: Number.isInteger(f.level) ? f.level : fl.length - i }));
}
// A floor without a name is called after its rooms ("Lab · Dev room"); the lounge floor is "Lounge".
function floorName(f) {
  const n = tx(f.name);
  if (n) return n;
  if (f.lounge) return t('fl_lounge');
  return f.rooms.map((id) => { const r = data?.rooms.find((x) => x.id === id); return r ? roomName(r) : id; }).join(' · ');
}
const storeyEl = (id) => [...document.querySelectorAll('#office .storey')].find((el) => el.dataset.floor === id);

// ── Office width and fit-to-window ──
// EN: Width setting = how many desks fit in one row of a room: Narrow 3, Medium 4, Wide 5. Computed from the desk cell
//     (48 art px × --px) and the CSS gaps: room = border 2×4 + floor padding 2×8 + two prop columns + 2×4 gap + N desks
//     + (N−1)×4 gap. The prop columns are as wide as the widest first prop (cat tower / plant) of any room, so every
//     room on every floor gets the same width; props that don't fit their column are hidden. Rooms of one floor sit
//     side by side only if each still gets the Narrow width, otherwise they wrap. Then the whole office is zoomed down
//     to fit narrower windows and phones (no horizontal scroll), and centered on wider ones.
// KO: 폭 설정 = 방 한 줄에 책상이 몇 개 들어가나: 좁게 3, 보통 4, 넓게 5. 책상 칸(48 도트 × --px)과 CSS 간격으로 계산한다:
//     방 = 테두리 2×4 + 바닥 여백 2×8 + 소품 칸 둘 + 간격 2×4 + 책상 N개 + 간격 (N−1)×4. 소품 칸은 모든 방의 첫 소품
//     (캣타워·화분) 중 가장 넓은 것만큼이라 모든 층의 모든 방이 같은 폭이 되고, 칸에 안 들어가는 소품은 숨긴다. 한 층의
//     방들은 저마다 좁게 폭 이상을 받을 수 있을 때만 나란히 서고, 아니면 줄을 바꾼다. 그다음 창이 좁거나 폰이면
//     사무실 전체를 zoom 으로 줄여 맞추고(가로 스크롤 없음), 넓으면 가운데에 둔다.
// JA: 幅の設定 = 部屋の 1 列に机がいくつ入るか：狭い 3、普通 4、広い 5。机のセル（48 ドット × --px）と CSS の間隔から計算：
//     部屋 = 枠 2×4 + 床の余白 2×8 + 小物列 2 つ + 間隔 2×4 + 机 N 個 + 間隔 (N−1)×4。小物列はどの部屋の最初の小物
//     （キャットタワー・植木鉢）のうち一番広いものに合わせるので、全フロアの全部屋が同じ幅になり、列に入らない小物は隠す。
//     同じフロアの部屋は、それぞれが狭いの幅以上を取れる時だけ横に並び、そうでなければ折り返す。最後に窓が狭い時や
//     スマホではオフィス全体を zoom で縮めて合わせ（横スクロールなし）、広ければ中央に置く。
const WIDTHS = { narrow: 3, medium: 4, wide: 5 };
// Default: Narrow on phones (the office scales to fit, so fewer desks per row keeps text readable), Medium elsewhere.
let officeWidth = WIDTHS[ls('mw.officeWidth')] ? ls('mw.officeWidth') : (matchMedia('(max-width: 767px)').matches ? 'narrow' : 'medium');
const STOREY_SIDE = 11;   // .storey border 3 + padding 8 (style.css)
function layoutOffice() {
  const office = $('#office');
  if (!office || CHAT_ONLY) return;
  ROAM.forEach((r, id) => roamEnd(id));   // positions are about to change: roamers go back to their desks
  const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--px')) || 3;
  const cellW = 48 * px, GAP = 4, CHROME = 2 * 4 + 2 * 8 + 2 * GAP, RG = 14;
  const decoW = (cv) => ((cv.classList.contains('tower') ? 28 : 16) + 4) * px;   // canvas + 2 px margins each side
  const boxes = [...office.querySelectorAll('.deco-s, .deco-e')];
  let side = 0;
  boxes.forEach((b) => { if (b.firstElementChild) side = Math.max(side, decoW(b.firstElementChild)); });
  boxes.forEach((b) => { let used = 0; [...b.children].forEach((cv) => { used += decoW(cv); cv.hidden = used > side; }); });
  const block = (n) => n * cellW + (n - 1) * GAP;
  const roomW = (n) => CHROME + 2 * side + block(n);
  const W = roomW(WIDTHS[officeWidth]), minW = roomW(3);
  office.style.setProperty('--office-w', W + 'px');
  office.querySelectorAll('.storey').forEach((st) => {
    const rs = [...st.querySelectorAll('.frooms > .room')];
    const cols = Math.max(1, Math.min(rs.length, Math.floor((W + RG) / (minW + RG))));
    const w = Math.floor((W - (cols - 1) * RG) / cols);
    const fit = Math.max(1, Math.floor((w - CHROME - 2 * side + GAP) / (cellW + GAP)));
    rs.forEach((r) => { r.style.width = w + 'px'; r.style.setProperty('--desks-w', block(fit) + 'px'); r.style.setProperty('--side-w', side + 'px'); });
  });
  // Measure with clientWidth: on phones innerWidth grows to the content width when something overflows.
  const vw = document.documentElement.clientWidth || innerWidth;
  const pad = vw < 768 ? 8 : 16;
  const avail = vw - (mmAlways ? mmWidth() : 0);
  const need = W + 2 * STOREY_SIDE + 2 * pad;
  const z = Math.min(1, avail / need);
  office.style.zoom = z < 1 ? z.toFixed(4) : '';
  officeSlack = z >= 1 && avail - need >= 48;   // room to spare beside the building: the position setting matters
  // Vertical centring: the office is at least as tall as the space between the header (+ banner) and the staff bar,
  // and style.css centres its storeys in it. min-height is in zoomed pixels, hence the division.
  // Above the office: header, banner and their margins (= where the office starts on the page). Below: the staff bar.
  // The body's bottom padding (bar + 8 px breathing room) is only needed when the page scrolls, so a building that fits
  // gets a negative bottom margin of the difference and is centred on the true gap between banner and bar.
  const zz = z < 1 ? +z.toFixed(4) : 1, ocs = getComputedStyle(office);
  const vh = document.documentElement.clientHeight || innerHeight;
  const otop = office.getBoundingClientRect().top + scrollY, barH = $('#bar')?.offsetHeight || 0;
  const padB = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
  const sts = office.querySelectorAll('.storey');
  const contentH = sts.length ? (sts[sts.length - 1].getBoundingClientRect().bottom - sts[0].getBoundingClientRect().top) / zz
    + (parseFloat(ocs.paddingTop) || 0) + (parseFloat(ocs.paddingBottom) || 0) : 0;
  const fitH = Math.floor((vh - otop - barH) / zz), fits = contentH <= fitH && padB > barH;
  office.style.minHeight = Math.max(0, fits ? fitH : Math.floor((vh - otop - padB) / zz)) + 'px';
  office.style.marginBottom = fits ? `${(barH - padB) / zz}px` : '';
  mmDraw();
}
let officeSlack = false;
addEventListener('resize', () => { clearTimeout(layoutOffice.t); layoutOffice.t = setTimeout(layoutOffice, 120); });
// The header can wrap to two lines (and text size changes it): keep the centring right.
if (!CHAT_ONLY && window.ResizeObserver) { let hh = 0; new ResizeObserver(() => { const h = $('.top').offsetHeight; if (h !== hh) { hh = h; document.documentElement.style.setProperty('--top-h', h + 'px'); layoutOffice(); } }).observe($('.top')); }

// ── Minimap scrollbar ──
// EN: Replaces the page scrollbar (hidden in style.css). A strip on the right edge with a miniature of the building:
//     each floor a dark block, its rooms in their wall colours, cats as dots by state (working warm, waiting cool,
//     asleep dark, needs you yellow + blinking, report blue, error red), and the viewport rectangle. Drag the rectangle
//     or tap/drag anywhere on the strip to scroll; hover shows the floor name. Redrawn only on data polls, layout and
//     resize — scrolling just moves the rectangle. Not "always": it shows while scrolling / hovering, then fades to a
//     thin line after 1.5 s; the line's edge zone still takes a finger or the mouse.
// KO: 페이지 스크롤바(style.css 에서 숨김)를 대신한다. 오른쪽 끝의 띠에 건물 축소판: 층마다 어두운 블록, 방은 벽 색,
//     고양이는 상태 색 점(일함 따뜻한 색, 기다림 차가운 색, 잠 어두운 색, 결정 필요 노랑 깜빡임, 보고 파랑, 오류 빨강),
//     그리고 지금 보이는 곳 네모. 네모를 끌거나 띠 아무 데나 누르거나 끌면 이동하고, 마우스를 올리면 층 이름이 뜬다.
//     데이터 폴링·배치·창 크기 때만 다시 그리고, 스크롤은 네모만 옮긴다. '늘 보이기'가 아니면 스크롤·마우스 올림 동안
//     보였다가 1.5초 뒤 얇은 선으로 줄고, 그 선 가장자리도 손가락·마우스를 받는다.
// JA: ページのスクロールバー（style.css で隠す）の代わり。右端の帯に建物の縮小図：フロアごとに暗いブロック、部屋は壁の色、
//     猫は状態の色の点（作業中 暖色、待機 寒色、睡眠 暗色、判断待ち 黄色の点滅、報告 青、エラー 赤）、そして表示中の枠。
//     枠をドラッグするか、帯のどこかをタップ／ドラッグすると移動し、マウスを乗せるとフロア名が出る。データ取得・配置・
//     窓の大きさが変わった時だけ描き直し、スクロールは枠を動かすだけ。「常に表示」でなければスクロール中・ホバー中に
//     表示し、1.5 秒後に細い線に戻る。その線の端も指やマウスを受け付ける。
let mmAlways = ls('mw.minimapAlways') === '1';
const mmWidth = () => ((document.documentElement.clientWidth || innerWidth) < 768 ? 30 : 40);
const MM_DOT = { work: '#ff9a3c', idle: '#8fd4e8', sleep: '#3a3646', ask: '#ffd84a', report: '#3d8bff', error: '#ff4a3a' };
let mm = null, mmScale = 1, mmBands = [], mmDrag = null, mmHover = false, mmFade = 0;
function mmInit() {
  if (CHAT_ONLY || mm) return;
  mm = document.createElement('div');
  mm.className = 'minimap';
  mm.id = 'minimap';
  mm.setAttribute('role', 'scrollbar');
  mm.setAttribute('aria-controls', 'office');
  mm.setAttribute('aria-orientation', 'vertical');
  mm.setAttribute('aria-label', t('mm'));
  mm.innerHTML = '<div class="mm-body"><canvas class="mm-base"></canvas><canvas class="mm-blink"></canvas></div><div class="mm-view"></div><div class="mm-tip" hidden></div>';
  document.body.append(mm);
  mmApply();
  mm.addEventListener('pointerdown', mmDown);
  mm.addEventListener('pointermove', mmMove);
  mm.addEventListener('pointerup', mmUp);
  mm.addEventListener('pointercancel', mmUp);
  mm.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { mmHover = true; mmShow(); } });
  mm.addEventListener('pointerleave', () => { mmHover = false; mm.querySelector('.mm-tip').hidden = true; mmShow(); });
  let raf = 0;
  addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; mmView(); if (!mmDrag) mmShow(); }); }, { passive: true });
  if (document.fonts) document.fonts.ready.then(() => mmDraw());
}
function mmApply() {
  if (!mm) return;
  mm.classList.toggle('always', mmAlways);
  document.documentElement.classList.toggle('mm-always', mmAlways);
  document.documentElement.style.setProperty('--mm-w', mmWidth() + 'px');
}
// Visible now; fades back to the thin line 1.5 s after the last scroll / hover / drag.
function mmShow() {
  if (!mm) return;
  mm.classList.add('live');
  clearTimeout(mmFade);
  if (!mmHover && !mmDrag) mmFade = setTimeout(() => mm.classList.remove('live'), 1500);
}
// Position the strip between the header and the staff bar, and the viewport rectangle in it.
function mmBox() {
  const top = $('.top')?.offsetHeight || 0, bot = $('#bar')?.offsetHeight || 0;
  mm.style.top = top + 'px';
  mm.style.bottom = bot + 'px';
  return Math.max(40, innerHeight - top - bot);
}
function mmView() {
  if (!mm) return;
  const v = mm.querySelector('.mm-view'), H = mm.clientHeight;
  const vh = Math.max(10, innerHeight * mmScale);
  v.style.height = vh + 'px';
  v.style.top = Math.max(0, Math.min(H - vh, scrollY * mmScale)) + 'px';
  mm.setAttribute('aria-valuenow', String(Math.round(scrollY)));
}
const mmState = (a) => { const nd = need(a); return nd === 'ask' ? 'ask' : a.state === 'error' ? 'error' : nd === 'report' ? 'report' : a.state === 'working' ? 'work' : a.state === 'sleep' ? 'sleep' : 'idle'; };
function mmDraw() {
  if (!mm) mmInit();
  if (!mm) return;
  mmApply();
  const H = mmBox(), W = mmWidth(), dpr = Math.min(3, devicePixelRatio || 1);
  const docH = Math.max(document.documentElement.scrollHeight, innerHeight);
  mmScale = H / docH;
  mm.setAttribute('aria-valuemax', String(Math.max(0, docH - innerHeight)));
  const [base, blink] = mm.querySelectorAll('canvas');
  [base, blink].forEach((cv) => { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; });
  const g = base.getContext('2d'), gb = blink.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0); gb.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sts = [...document.querySelectorAll('#office .storey')];
  mmBands = [];
  if (sts.length) {
    // x: the building's width maps onto the strip (minus a 3 px margin); y: the whole page maps onto the strip height.
    const r0 = sts[0].getBoundingClientRect(), x0 = r0.left, sx = (W - 6) / Math.max(1, r0.width);
    const X = (x) => 3 + (x - x0) * sx, Y = (y) => (y + scrollY) * mmScale;
    const byId = new Map((data?.agents || []).map((a) => [a.id, a]));
    let blinks = 0;
    sts.forEach((st) => {
      const r = st.getBoundingClientRect();
      g.fillStyle = '#2b2838';
      g.fillRect(X(r.left), Y(r.top), r.width * sx, Math.max(2, r.height * mmScale));
      mmBands.push({ id: st.dataset.floor, y0: Y(r.top), y1: Y(r.bottom), label: st.getAttribute('aria-label') });
      st.querySelectorAll('.room').forEach((room) => {
        const rr = room.getBoundingClientRect(), th = THEME[room.dataset.theme] || THEME.dev;
        const y = Y(rr.top), h = Math.max(2, rr.height * mmScale), x = X(rr.left), w = Math.max(2, rr.width * sx);
        g.fillStyle = th.dark; g.fillRect(x, y, w, h);
        g.fillStyle = th.wall; g.fillRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h * 0.3));
        room.querySelectorAll('.cell[data-id]').forEach((cell) => {
          const a = byId.get(cell.dataset.id); if (!a) return;
          const cr = cell.getBoundingClientRect(), k = mmState(a);
          const cx = Math.round(X(cr.left + cr.width / 2)) - 1.5, cy = Math.round(Y(cr.top + cr.height * 0.45)) - 1.5;
          const gg = k === 'ask' ? gb : g;
          if (k === 'ask') blinks++;
          gg.fillStyle = '#0008'; gg.fillRect(cx - 0.5, cy - 0.5, 4, 4);
          gg.fillStyle = MM_DOT[k]; gg.fillRect(cx, cy, 3, 3);
        });
      });
    });
    blink.classList.toggle('on', blinks > 0);
  }
  mmView();
}
function mmScrollTo(y, grab, smooth) {
  const top = (y - grab) / mmScale;
  window.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduced ? 'smooth' : 'auto' });
}
function mmTip(y) {
  const tip = mm.querySelector('.mm-tip'), b = mmBands.find((x) => y >= x.y0 && y <= x.y1);
  tip.hidden = !b;
  if (b) { tip.textContent = b.label; tip.style.top = Math.max(0, Math.min(mm.clientHeight - 20, (b.y0 + b.y1) / 2 - 10)) + 'px'; }
}
function mmDown(e) {
  if (e.button > 0) return;
  e.preventDefault();
  const y = e.clientY - mm.getBoundingClientRect().top;
  const vt = scrollY * mmScale, vh = Math.max(10, innerHeight * mmScale);
  // Grabbing the rectangle keeps its offset; anywhere else centres the view there (on release if it was a tap).
  mmDrag = { id: e.pointerId, y0: y, grab: y >= vt && y <= vt + vh ? y - vt : vh / 2, inRect: y >= vt && y <= vt + vh, moved: false };
  try { mm.setPointerCapture(e.pointerId); } catch { /* old browser */ }
  mm.classList.add('drag');
  mmShow();
}
function mmMove(e) {
  const y = e.clientY - mm.getBoundingClientRect().top;
  if (!mmDrag) { if (e.pointerType === 'mouse') mmTip(y); return; }
  if (Math.abs(y - mmDrag.y0) > 3) mmDrag.moved = true;
  if (mmDrag.moved) { mmScrollTo(y, mmDrag.grab); mmTip(y); }
}
function mmUp(e) {
  if (!mmDrag) return;
  const y = e.clientY - mm.getBoundingClientRect().top;
  if (!mmDrag.moved && !mmDrag.inRect && e.type === 'pointerup') mmScrollTo(y, mmDrag.grab, true);
  mmDrag = null;
  mm.classList.remove('drag');
  if (e.pointerType !== 'mouse') mm.querySelector('.mm-tip').hidden = true;
  mmShow();
}

// ── Floor shortcuts: header button, number keys ──
// EN: The floors button opens a short list of floors; tap one to scroll there. Keys 1–9 jump to that floor number on desktop.
// KO: 층 단추를 누르면 층 목록이 열리고, 누르면 그 층으로 간다. 데스크톱에서는 숫자 키 1–9 로 그 번호의 층으로 간다.
// JA: フロアボタンでフロア一覧が開き、押すとそこへ移動。デスクトップでは数字キー 1–9 でその番号のフロアへ。
function jumpFloor(id) {
  const st = storeyEl(id);
  if (!st) return;
  const top = st.getBoundingClientRect().top + scrollY - ($('.top')?.offsetHeight || 0) - 6;
  window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
  st.classList.remove('flash'); void st.offsetWidth; st.classList.add('flash');
  mmShow();
}
function renderFpop() {
  const pop = $('#fpop');
  const cats = (f) => (data?.agents || []).filter((a) => f.rooms.includes(a.room)).length;
  pop.innerHTML = `<div class="fp-head">${esc(t('floors'))}</div>` +
    floors.map((f) => { const lb = `${floorNo(f)}`;
      return `<div class="frow"><button type="button" class="fgo" data-jump="${esc(f.id)}" aria-label="${esc(t('fl_go', { f: lb + ' · ' + floorName(f) }))}"><b>${lb}</b><span class="fnm">${esc(floorName(f))}</span><span class="fct">${esc(t('fl_cats', { n: cats(f) }))}</span></button></div>`; }).join('');
}
// ── Favourite agents: faces pinned at the top of the office ──
// EN: Pin an agent from its menu (right-click / long-press → ★). Its face stays in a row under the header, with a dot for
//     its state; tap the face to open its chat, right-click / long-press it for the same menu. Saved in office.json
//     (agents.<session>.fav, edit op agent_set), so every device shows the same faces.
// KO: 에이전트 메뉴(오른쪽 클릭·길게 누르기 → ★)에서 고정한다. 얼굴이 제목줄 아래에 계속 보이고 점으로 상태를 알린다.
//     얼굴을 누르면 대화창이 열리고, 오른쪽 클릭·길게 누르면 같은 메뉴가 나온다. office.json 에 저장(agents.<세션>.fav,
//     agent_set)하므로 모든 기기에 같은 얼굴이 보인다.
// JA: エージェントのメニュー（右クリック・長押し → ★）で固定。顔がヘッダーの下に並び、点で状態を示す。
//     顔を押すとチャットが開き、右クリック・長押しで同じメニュー。office.json に保存（agents.<セッション>.fav、agent_set）
//     するので、どの端末でも同じ顔が並ぶ。
try { localStorage.removeItem('mw.favFloors'); } catch {}   // the old floor pins are gone
const isFav = (id) => !!(data?.agents || []).find((a) => a.id === id)?.fav;
function toggleFav(id) { return officeEdit('agent_set', { session: id, fav: !isFav(id) }); }
// The first version kept the pins per device (mw.favAgents): hand them to the server once, then forget them.
let favMoved = false;
async function favMigrate() {
  if (favMoved || !data || data.demo || typeof officeEdit !== 'function') return;
  favMoved = true;
  let old = [];
  try { old = JSON.parse(ls('mw.favAgents') || '[]'); } catch { old = []; }
  if (!Array.isArray(old) || !old.length) return;
  for (const id of old) if (data.agents.some((a) => a.id === id && !a.fav)) await api('api/office/edit', { op: 'agent_set', session: id, fav: true }).catch(() => null);
  try { localStorage.removeItem('mw.favAgents'); } catch {}
}
const favFaces = {};
function favFace(a) {
  const lk = lookOf(a), key = JSON.stringify(lk) + '|' + (ls('mw.species') || '') + '|' + artScale;
  if (favFaces[a.id]?.key !== key) { const cv = canvas('', 16, 11); paint(cv, (g) => S.drawHead(g, lk)); favFaces[a.id] = { key, url: cv.toDataURL() }; }
  return favFaces[a.id].url;
}
let favSig = null;
function renderFavs() {
  const box = $('#fav-bar');
  if (!box || CHAT_ONLY) return;
  favMigrate();
  const html = (data?.agents || []).filter((a) => a.fav).map((a) => {
    const nd = need(a), st = nd === 'ask' ? 'ask' : nd === 'report' ? 'report' : a.state;
    return `<button type="button" class="favface" data-id="${esc(a.id)}" data-st="${esc(st)}" title="${esc(`${a.name} · ${stateLine(a)}`)}" aria-label="${esc(`${a.name} · ${stateLine(a)}`)}"><img src="${favFace(a)}" alt="" draggable="false" /><i class="fdot" aria-hidden="true"></i></button>`;
  }).join('');
  if (html === favSig) return;
  favSig = html; box.innerHTML = html; box.parentElement.hidden = !html;
}
function openFpop() { renderFpop(); $('#fpop').hidden = false; $('#floors-btn').setAttribute('aria-expanded', 'true'); }
function closeFpop() { if ($('#fpop').hidden) return false; $('#fpop').hidden = true; $('#floors-btn').setAttribute('aria-expanded', 'false'); return true; }
if (!CHAT_ONLY) {
  $('#floors-btn').addEventListener('click', (e) => { e.stopPropagation(); $('#fpop').hidden ? openFpop() : closeFpop(); });
  document.addEventListener('click', (e) => {
    const j = e.target.closest('[data-jump]');
    if (j && j.closest('#fpop')) { jumpFloor(j.dataset.jump); closeFpop(); return; }
    const fv = e.target.closest('#fav-bar .favface');
    if (fv) { closeFpop(); pick(fv.dataset.id); return; }
    if (!e.target.closest('#fpop')) closeFpop();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && closeFpop()) { e.stopImmediatePropagation(); return; }
    if (!/^[1-9]$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = document.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (chat || chatWins.size || !sheet.hidden || POPUPS.some((p) => !$(p).hidden) || (window.NyanCity && NyanCity.isCity())) return;
    const f = floors.find((x) => x.num === +e.key);
    if (f) { e.preventDefault(); jumpFloor(f.id); }
  }, true);
}
