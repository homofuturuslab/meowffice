// Meoworld cat kinds: about 50 kinds, real breeds included, drawn on the confirmed head shape and
// 2-heads body. A kind is data: colours, coat pattern, white amount, hair length (long hair changes the outline: cheek
// tufts, neck ruff, plume tail), ear type (fold, curl, big, small, tuft), face (wedge, round cheeks, flat), body, legs, tail.
// CatBreed.draw(kind, 'front' | 'back', px) -> canvas (height px, width 0.72 px). Needs caticon.js (shared outline points).
(function () {
  'use strict';
  const { OUT, capsule, line } = window.CatIcon._;
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const lum = h => { const c = rgb(h); return (c[0] * 3 + c[1] * 6 + c[2]) / 10; };
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return 'rgb(' + [0, 1, 2].map(i => Math.round(x[i] + (y[i] - x[i]) * k)).join(',') + ')'; };
  const rgba = (h, a) => { const c = rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const edgeOf = base => lum(base) < 70 ? '#0b0a10' : mix(base, '#2a1a14', 0.55);
  const O = '#f2a65a', OQ = '#cf7434', CR = '#fff3e0', G = '#a3abb5', GQ = '#5b636d', GW = '#eef0f2', BK = '#2e2e37', WH = '#f7f5f2', PK = '#f3a7b5', DP = '#b8707e';
  // pat: solid mackerel classic spotted rosette ticked point calico tortie hairless. white: 0 none, 1 mitts, 2 bicolour, 3 van.
  // hair: 0 short, 1 semi-long, 2 long. ear: n big small curl fold tuft. wedge / cheek / flat: face. body: slim chunky.
  const LIST = [
    { id: 'kor_cheese', ko: '코리안 숏헤어 치즈태비', f: O, q: OQ, mz: CR, paw: CR, pat: 'mackerel' },
    { id: 'kor_mackerel', ko: '코리안 숏헤어 고등어태비', f: G, q: GQ, mz: GW, paw: GW, pat: 'mackerel', dense: 1 },
    { id: 'kor_calico', ko: '코리안 숏헤어 삼색이', f: '#f6efe4', q: '#3a3230', p: '#e08a3c', w: '#ffffff', pat: 'calico' },
    { id: 'kor_tuxedo', ko: '코리안 숏헤어 턱시도', f: BK, w: '#f4f4f4', i: DP, pat: 'solid', white: 2, tailTip: 1 },
    { id: 'kor_tortie', ko: '코리안 숏헤어 카오스', f: '#33292a', p: '#d9853e', i: DP, pat: 'tortie' },
    { id: 'kor_cow', ko: '코리안 숏헤어 젖소', f: WH, q: '#2e2e37', p: '#2e2e37', w: '#ffffff', pat: 'calico' },
    { id: 'kor_cheese_white', ko: '코리안 숏헤어 치즈+흰', f: O, q: OQ, w: '#fffaf2', pat: 'mackerel', white: 2 },
    { id: 'ash_silver', ko: '아메리칸 숏헤어 실버 클래식태비', f: '#c9ced6', q: '#3a3f48', mz: '#f2f4f6', pat: 'classic', cheek: 0.05, body: 'chunky' },
    { id: 'ash_brown', ko: '아메리칸 숏헤어 브라운 태비', f: '#b08a5e', q: '#3f2c1c', mz: '#efe0c8', pat: 'classic', cheek: 0.05, body: 'chunky' },
    { id: 'bsh_blue', ko: '브리티시 숏헤어 블루', f: '#8e97a6', pat: 'solid', ear: 'small', cheek: 0.1, body: 'chunky' },
    { id: 'bsh_bicolor', ko: '브리티시 숏헤어 블루 바이컬러', f: '#8e97a6', w: WH, pat: 'solid', white: 2, ear: 'small', cheek: 0.1, body: 'chunky' },
    { id: 'bsh_golden', ko: '브리티시 숏헤어 골든', f: '#d9a765', q: '#8f5f2c', mz: '#f6e6c8', pat: 'ticked', ear: 'small', cheek: 0.1, body: 'chunky' },
    { id: 'russian_blue', ko: '러시안 블루', f: '#7b8799', pat: 'solid', ear: 'big', wedge: 0.06, body: 'slim' },
    { id: 'chartreux', ko: '샤르트뢰', f: '#878e9b', pat: 'solid', cheek: 0.07, body: 'chunky' },
    { id: 'korat', ko: '코랫', f: '#99a3b0', pat: 'solid', wedge: 0.12, cheek: 0.06 },
    { id: 'bombay', ko: '봄베이', f: '#1f1f26', i: DP, pat: 'solid' },
    { id: 'siamese', ko: '샴 (씰포인트)', f: '#efe3cf', q: '#4a342a', i: '#8a6a60', pat: 'point', ear: 'big', wedge: 0.14, body: 'slim' },
    { id: 'siamese_blue', ko: '샴 (블루포인트)', f: '#eeeae4', q: '#6f7686', i: '#a9a2ae', pat: 'point', ear: 'big', wedge: 0.14, body: 'slim' },
    { id: 'tonkinese', ko: '통키니즈', f: '#c9ad8e', q: '#6a4d3c', i: '#9a7a6c', pat: 'point', wedge: 0.06 },
    { id: 'burmese', ko: '버미즈', f: '#6a4a36', i: DP, pat: 'solid', cheek: 0.04 },
    { id: 'havana', ko: '하바나 브라운', f: '#6b4330', i: DP, pat: 'solid', ear: 'big', wedge: 0.08, body: 'slim' },
    { id: 'oriental', ko: '오리엔탈 숏헤어', f: '#a8663a', pat: 'solid', ear: 'big', wedge: 0.16, body: 'slim' },
    { id: 'abyssinian', ko: '아비시니안', f: '#c98248', q: '#8a4a22', mz: '#f0d9b8', pat: 'ticked', ear: 'big', wedge: 0.08, body: 'slim' },
    { id: 'singapura', ko: '싱가푸라', f: '#d8c0a0', q: '#8a6a4c', mz: '#f4e8d4', pat: 'ticked', ear: 'big' },
    { id: 'bengal', ko: '벵갈', f: '#d9a05a', q: '#3b2414', p: '#b06a2c', mz: '#f3e2c4', pat: 'rosette' },
    { id: 'bengal_snow', ko: '스노우 벵갈', f: '#efe2c8', q: '#8a6a4a', p: '#cfae84', pat: 'rosette' },
    { id: 'mau', ko: '이집션 마우', f: '#c3c7cc', q: '#33363c', mz: '#eef0f2', pat: 'spotted' },
    { id: 'ocicat', ko: '오시캣', f: '#d2a878', q: '#5a3a22', mz: '#f2e2c8', pat: 'spotted' },
    { id: 'savannah', ko: '사바나', f: '#e0b46e', q: '#2a1c12', mz: '#f6e8cc', pat: 'spotted', ear: 'big', wedge: 0.1, body: 'slim' },
    { id: 'fold_blue', ko: '스코티시 폴드 블루', f: '#939cab', pat: 'solid', ear: 'fold', cheek: 0.1, body: 'chunky' },
    { id: 'fold_cream', ko: '스코티시 폴드 크림태비+흰', f: '#f0c998', q: '#d9a468', w: WH, pat: 'mackerel', white: 2, ear: 'fold', cheek: 0.1, body: 'chunky' },
    { id: 'fold_long', ko: '스코티시 폴드 롱헤어 (하이랜드 폴드)', f: '#c9ced6', q: '#5b636d', mz: GW, pat: 'mackerel', hair: 2, ear: 'fold', cheek: 0.08 },
    { id: 'curl', ko: '아메리칸 컬', f: '#b08a5e', q: '#3f2c1c', w: WH, pat: 'mackerel', white: 2, hair: 1, ear: 'curl' },
    { id: 'munchkin', ko: '먼치킨', f: O, q: OQ, w: '#fffaf2', pat: 'mackerel', white: 2, legs: 'short' },
    { id: 'exotic', ko: '엑조틱 숏헤어', f: '#f0b070', q: '#cf7f3c', mz: CR, pat: 'mackerel', ear: 'small', cheek: 0.12, flat: 1, body: 'chunky' },
    { id: 'sphynx', ko: '스핑크스', f: '#e8bba9', q: '#c08d7e', i: '#e59aa2', pat: 'hairless', ear: 'big', wedge: 0.12, body: 'slim' },
    { id: 'devon_rex', ko: '데본 렉스', f: '#c7b29a', q: '#8d745c', pat: 'ticked', ear: 'big', wedge: 0.16, body: 'slim' },
    { id: 'cornish_rex', ko: '코니시 렉스', f: '#e6e0d8', pat: 'solid', ear: 'big', wedge: 0.14, body: 'slim' },
    { id: 'bobtail', ko: '재패니즈 밥테일 (미케)', f: WH, q: '#2e2a2a', p: '#e08a3c', w: '#ffffff', pat: 'calico', tail: 'bob' },
    { id: 'manx', ko: '맹크스', f: '#b08a5e', q: '#3f2c1c', mz: '#efe0c8', pat: 'mackerel', cheek: 0.06, body: 'chunky', tail: 'none' },
    { id: 'turkish_van', ko: '터키시 반', f: '#d9853e', q: '#b8662a', w: WH, pat: 'solid', white: 3, hair: 1 },
    { id: 'snowshoe', ko: '스노우슈', f: '#eadcc6', q: '#4f3a30', w: '#ffffff', i: '#8a6a60', pat: 'point', white: 2 },
    { id: 'khao_manee', ko: '카오마니', f: '#fbfaf7', pat: 'solid' },
    { id: 'persian_white', ko: '페르시안 화이트', f: '#faf8f4', pat: 'solid', hair: 2, ear: 'small', cheek: 0.12, flat: 1, body: 'chunky' },
    { id: 'chinchilla', ko: '페르시안 친칠라 실버', f: '#e6e8ed', q: '#aab0bc', pat: 'ticked', hair: 2, ear: 'small', cheek: 0.1, flat: 1, body: 'chunky' },
    { id: 'persian_red', ko: '페르시안 레드', f: '#e8964a', q: '#c97430', pat: 'ticked', hair: 2, ear: 'small', cheek: 0.12, flat: 1, body: 'chunky' },
    { id: 'himalayan', ko: '히말라얀', f: '#f1e6d4', q: '#5a4034', i: '#8a6a60', pat: 'point', hair: 2, ear: 'small', cheek: 0.1, flat: 1, body: 'chunky' },
    { id: 'maine_coon', ko: '메인쿤', f: '#a67c52', q: '#3a281a', mz: '#f1e4cf', ruff: '#d9bf9a', pat: 'mackerel', hair: 2, ear: 'tuft', body: 'chunky' },
    { id: 'norwegian', ko: '노르웨이 숲', f: '#b08a5e', q: '#3f2c1c', w: WH, pat: 'mackerel', white: 2, hair: 2, ear: 'tuft' },
    { id: 'siberian', ko: '시베리안', f: '#9d978c', q: '#4a4640', mz: '#e9e4da', ruff: '#c9c3b6', pat: 'mackerel', dense: 1, hair: 2, cheek: 0.06, body: 'chunky' },
    { id: 'ragdoll', ko: '랙돌 (블루 바이컬러)', f: '#f3ebdd', q: '#7d8494', w: '#ffffff', i: '#a9a2ae', pat: 'point', white: 2, hair: 2 },
    { id: 'birman', ko: '버만', f: '#f0e4cc', q: '#5a4034', w: '#ffffff', i: '#8a6a60', pat: 'point', white: 1, hair: 2 },
    { id: 'angora', ko: '터키시 앙고라', f: '#fbfaf7', pat: 'solid', hair: 2, ear: 'big', wedge: 0.08, body: 'slim' },
    { id: 'balinese', ko: '발리니즈', f: '#efe3cf', q: '#4a342a', i: '#8a6a60', pat: 'point', hair: 1, ear: 'big', wedge: 0.14, body: 'slim', plume: 1 },
    { id: 'somali', ko: '소말리', f: '#c98248', q: '#8a4a22', mz: '#f0d9b8', ruff: '#e0a56c', pat: 'ticked', hair: 2, ear: 'big', wedge: 0.06 },
    { id: 'nebelung', ko: '네벨룽', f: '#7b8799', ruff: '#98a3b3', pat: 'solid', hair: 2, ear: 'big', wedge: 0.05 }
  ];
  const BY = {}; LIST.forEach(k => { BY[k.id] = k; });

  function outline(S) {   // head outline: face shape, then fur tufts on the lower sides for longer hair
    const fl = S.hair === 2 ? 0.16 : S.hair === 1 ? 0.07 : 0, we = S.wedge || 0, ch = S.cheek || 0;
    return OUT.map(([x, y], k) => {
      x *= y > 0 ? 1 + ch * (0.5 + 0.5 * Math.min(1, y / 0.3)) - we * y : 1 + ch * 0.5;
      if (fl && y > -0.2 && Math.abs(x) > 0.3) { const d = Math.min(Math.abs(k - 54), Math.abs(k + 72 - 54)), m = 1 + fl * [1, 0.3, 0.6][d % 3]; x *= m; y *= m; }
      return [x, y];
    });
  }
  const poly = (g, pts) => { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
  let ARCH = 0;   // 1 = the ear sits in front of the head: its base follows the head curve
  function earPath(g, s, S, k, back) {   // s -1 left, 1 right
    const E = S.ear, ex = 1 + (S.cheek || 0) * 0.5;
    const P = E === 'fold' && back ? [[-0.95, -0.45], [-0.74, -0.95], [-0.34, -0.8]] : E === 'big' ? [[-1.0, -0.2], [-0.98, -1.37], [-0.2, -0.8]] : E === 'small' ? [[-0.94, -0.36], [-0.84, -1.06], [-0.38, -0.78]]
      : E === 'curl' ? [[-0.96, -0.3], [-0.6, -1.2], [-0.3, -0.78]] : [[-0.96, -0.3], [-0.86, -1.24], [-0.3, -0.78]];
    const m = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
    const q = P.map(p => [-s * ex * -(m[0] + (p[0] - m[0]) * k) * -1 * -1, m[1] + (p[1] - m[1]) * k + (k < 1 ? 0.05 : 0)]).map(p => [s < 0 ? -Math.abs(p[0]) : Math.abs(p[0]), p[1]]);
    g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.arcTo(q[1][0], q[1][1], q[2][0], q[2][1], (E === 'curl' ? 0.22 : 0.07) * k); g.lineTo(q[2][0], q[2][1]);
    if (ARCH && k === 1) { const mx = (q[0][0] + q[2][0]) / 2, my = (q[0][1] + q[2][1]) / 2, d = Math.hypot(mx, my) || 1; g.quadraticCurveTo(mx + mx / d * 0.2, my + my / d * 0.2, q[0][0], q[0][1]); }
    g.closePath();
  }
  function foldPath(g, s, S, crease) { const ex = 1 + (S.cheek || 0) * 0.5, X = x => s * -x * ex;   // folded ear: a rounded flap lying forward on the head
    g.beginPath();
    if (crease) { g.moveTo(X(-0.93), -0.7); g.quadraticCurveTo(X(-0.7), -0.7, X(-0.5), -0.86); return; }
    g.moveTo(X(-1.0), -0.6); g.quadraticCurveTo(X(-0.96), -1.02, X(-0.46), -0.95); g.quadraticCurveTo(X(-0.36), -0.62, X(-0.66), -0.44); g.quadraticCurveTo(X(-0.9), -0.4, X(-1.0), -0.6); g.closePath(); }
  function ruffPath(g, half, top, bot) { const n = 5, L = [];
    for (let i = 0; i <= n; i++) { const t = i / n; L.push([-half * (1 - t), top + (bot - top) * t]);
      if (i < n) { const u = (i + 0.5) / n; L.push([-half * (1 - u) * 0.8, top + (bot - top) * u - 0.09]); } }
    g.beginPath(); g.moveTo(-half, top - 0.2); L.forEach(p => g.lineTo(p[0], p[1])); for (let i = L.length - 2; i >= 0; i--) g.lineTo(-L[i][0], L[i][1]); g.lineTo(half, top - 0.2); g.closePath(); }
  const dot = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  function spot(g, S, x, y, r) { if (S.pat === 'rosette') { dot(g, x, y, r * 1.35, S.p); g.beginPath(); g.arc(x, y, r * 1.35, 0.6, 5.4); g.lineWidth = 0.04; g.strokeStyle = S.q; g.lineCap = 'round'; g.stroke(); } else dot(g, x, y, r, S.q); }
  const TAB = ['mackerel', 'classic', 'spotted', 'rosette', 'ticked'];

  function headCoat(g, S, back) {
    const m = back ? -1 : 1, pat = S.pat, q = S.q;
    if (TAB.includes(pat)) { const lw = pat === 'ticked' ? 0.04 : 0.075, side = pat === 'ticked' ? [] : S.dense ? [-0.12, 0.05, 0.22] : [0.02, 0.22];
      if (!back && pat === 'classic') {   // classic (blotched) tabby: bold M on the forehead, eye liner, thick curved cheek bands
        line(g, 0, -0.95, 0, -0.36, 0.12, q); for (const s of [-1, 1]) { line(g, s * 0.3, -0.95, s * 0.2, -0.46, 0.12, q); line(g, s * 0.56, -0.95, s * 0.46, -0.6, 0.1, q);
          line(g, s * 0.66, 0.0, s * 1.4, -0.22, 0.09, q);
          g.lineCap = 'round'; g.strokeStyle = q; g.lineWidth = 0.12; for (const y of [0.14, 0.4]) { g.beginPath(); g.moveTo(s * 1.4, y - 0.04); g.quadraticCurveTo(s * 1.0, y + 0.16, s * 0.72, y + 0.04); g.stroke(); } } }
      else if (!back) { for (const [x, y] of [[-0.15, -0.5], [0, -0.4], [0.15, -0.5]]) line(g, x, -0.95, x, y, lw, q);
        const sp = pat === 'spotted' || pat === 'rosette';   // spotted coats: small spots toward the edge of the face instead of cheek lines
        for (const s of [-1, 1]) { for (const y of sp ? [] : side) line(g, s * 1.4, y, s * (sp ? 0.86 : 0.74), y + 0.01, 0.07, q);
          if (sp) for (const [x, y, r] of [[0.56, -0.64, 0.045], [0.78, -0.42, 0.05], [0.83, -0.14, 0.05], [0.68, 0.58, 0.045]]) spot(g, S, s * x, y, r); } }
      else { for (const [x, y] of [[-0.3, -0.2], [-0.15, 0.05], [0, 0.2], [0.15, 0.05], [0.3, -0.2]]) line(g, x, -0.95, x, pat === 'ticked' ? y - 0.3 : y, pat === 'classic' ? 0.11 : lw, q);
        for (const s of [-1, 1]) for (const y of side.concat(pat === 'ticked' ? [] : [0.42])) line(g, s * 1.4, y + 0.08, s * 0.6, y + 0.13, pat === 'classic' ? 0.11 : 0.07, q);
        if (pat === 'spotted' || pat === 'rosette') for (const [x, y] of [[-0.45, 0.5], [0.45, 0.5], [0, 0.55]]) spot(g, S, x, y, 0.06); }
    }
    if (pat === 'point' && !back) { const gr = g.createRadialGradient(0, 0.34, 0.12, 0, 0.3, 0.85); gr.addColorStop(0, rgba(q, 0.95)); gr.addColorStop(0.55, rgba(q, 0.6)); gr.addColorStop(1, rgba(q, 0));
      g.fillStyle = gr; g.fillRect(-1.5, -1.3, 3, 2.6); }
    if (pat === 'point' && back) { const gr = g.createLinearGradient(0, -1, 0, -0.4); gr.addColorStop(0, rgba(q, 0.45)); gr.addColorStop(1, rgba(q, 0)); g.fillStyle = gr; g.fillRect(-1.5, -1.3, 3, 2.6); }
    if (pat === 'calico' && !back) { const top = () => { g.lineTo(-0.02, -1.1); g.quadraticCurveTo(0.14, -0.62, -0.06, -0.42); g.lineTo(-0.03, -0.14); };
      g.fillStyle = S.q; g.beginPath(); g.moveTo(-1.5, -1.1); top(); g.quadraticCurveTo(-0.2, 0.36, -0.5, 0.46); g.quadraticCurveTo(-0.85, 0.52, -1.5, 0.62); g.fill();
      g.fillStyle = S.p; g.beginPath(); g.moveTo(1.5, -1.1); top(); g.quadraticCurveTo(0.14, 0.3, 0.5, 0.42); g.quadraticCurveTo(0.85, 0.5, 1.5, 0.56); g.fill();
      g.beginPath(); g.moveTo(-0.02, -1.1); top(); g.lineWidth = 0.025; g.strokeStyle = S.p; g.stroke(); }   // no light seam where the two patches meet
    if (pat === 'calico' && back) {
      g.fillStyle = S.q; g.beginPath(); g.moveTo(1.5, -1.1); g.lineTo(0.02, -1.1); g.quadraticCurveTo(-0.16, -0.3, 0.1, 0.1); g.quadraticCurveTo(0.6, 0.42, 1.5, 0.3); g.fill();
      g.fillStyle = S.p; g.beginPath(); g.moveTo(-1.5, -1.1); g.lineTo(0.02, -1.1); g.quadraticCurveTo(-0.16, -0.3, -0.3, 0.2); g.quadraticCurveTo(-0.8, 0.5, -1.5, 0.44); g.fill(); }
    if (pat === 'tortie') { g.fillStyle = S.p; g.beginPath(); g.moveTo(m * 0.04, -1.1); g.lineTo(m * 1.5, -1.1); g.lineTo(m * 1.5, 0.05); g.quadraticCurveTo(m * 0.5, 0.3, m * 0.12, -0.1); g.closePath(); g.fill();
      for (const [x, y, a, b] of [[-0.55, 0.52, 0.26, 0.17], [0.2, 0.74, 0.2, 0.1], [-0.5, -0.5, 0.16, 0.1]]) { g.beginPath(); g.ellipse(m * x, y, a, b, 0.3, 0, 7); g.fill(); } }
    if (pat === 'hairless') { g.lineWidth = 0.03; g.strokeStyle = q; g.lineCap = 'round';
      for (const [y, r] of [[-0.42, 0.3], [-0.54, 0.24], [-0.66, 0.16]]) { g.beginPath(); g.arc(0, y + 0.5, 0.52, Math.PI * (1.5 - r / 2), Math.PI * (1.5 + r / 2)); g.stroke(); } }
    const w = S.w;
    if (S.white === 3) { g.fillStyle = w; g.fillRect(-1.6, back ? -0.3 : -0.4, 3.2, 2);
      if (!back) { g.beginPath(); g.moveTo(-0.16, -0.38); g.lineTo(0, -0.95); g.lineTo(0.16, -0.38); g.fill(); } }
    if (!back && S.white === 2) { g.fillStyle = w; g.beginPath(); g.moveTo(0, -0.18); g.quadraticCurveTo(-0.08, 0.16, -0.27, 0.37); g.quadraticCurveTo(-0.64, 0.5, -0.72, 1.1);
      g.lineTo(0.72, 1.1); g.quadraticCurveTo(0.64, 0.5, 0.27, 0.37); g.quadraticCurveTo(0.08, 0.16, 0, -0.18); g.fill(); }
    if (!back && S.white === 1) { g.fillStyle = w; g.beginPath(); g.ellipse(0, 0.86, 0.3, 0.16, 0, 0, 7); g.fill(); }
    if (!back && S.mz && !S.white) { g.fillStyle = S.mz; g.beginPath(); g.ellipse(0, S.flat ? 0.45 : 0.5, 0.34, 0.2, 0, 0, 7); g.fill(); }
  }

  const cache = new Map();
  // tall hats (chef, antlers, top hat) were cut flat by the picture's top edge: drawn with headroom, then the part above the brow is pressed in to fit
  function fitHat(c, pad, R, px) { const o = document.createElement('canvas'); o.width = c.width; o.height = px; const q = o.getContext('2d', { willReadFrequently: true }), d = c.getContext('2d').getImageData(0, 0, c.width, pad + 1).data;
    let top = 0; const row = c.width * 4; for (; top <= pad; top++) { let hit = 0; for (let i = top * row + 3; i < (top + 1) * row; i += 4) if (d[i] > 30) { hit = 1; break; } if (hit) break; }
    if (top > pad) { q.drawImage(c, 0, -pad); return o; }
    const b = Math.round(0.8 * R); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, top, c.width, pad + b - top, 0, 1, c.width, b - 1); q.drawImage(c, 0, pad + b, c.width, px - b, 0, b, c.width, px - b); return o; }
  function draw(kind, view, px, wear, pose) {
    const S = typeof kind === 'string' ? BY[kind] : kind; view = view || 'front'; px = px || 256;
    const PZ = pose || {}, id = [S.id, view, px, wear ? wear.id : '', pose ? pose.key : ''].join('|'); if (cache.has(id)) return cache.get(id);
    const back = view === 'back', flip = view === 'sideL', side = view === 'side' || flip, FX = side ? 0.3 : 0, FK = side ? 0.76 : 1, m = back ? -1 : 1, pat = S.pat, f = S.f, q = S.q || f, w = S.w || '#ffffff';
    const c = document.createElement('canvas'); c.width = Math.round(px * 0.72); const pad = wear && wear.hat ? Math.ceil(px * 0.2) : 0; c.height = px + pad; const g = c.getContext('2d', { willReadFrequently: true });
    const R = px / 4.05, cx = c.width / 2, cy = 1.4 * R + pad; g.translate(cx, cy); g.scale(R, R); g.lineJoin = 'round';
    const hair = S.hair || 0, tw = ((S.body === 'slim' ? 0.9 : S.body === 'chunky' ? 1.08 : 1) + (hair === 2 ? 0.1 : hair ? 0.04 : 0)) * (side ? 0.8 : 1), lr = hair === 2 ? 0.035 : hair ? 0.015 : 0;
    const legY = S.legs === 'short' ? 2.0 : 2.36; let LY = legY;
    const lk = s => { const v = s < 0 ? PZ.kL : PZ.kR; return v == null ? 1 : v; }, HIP = 1.72, rch = s => lk(s) * (side ? Math.cos((s < 0 ? PZ.lL : PZ.lR) || 0) : 1);
    // side view (3/4, facing right): s = 1 is the near limb, s = -1 the far one; both swing the same way (positive = forward)
    const sdA = s => (s > 0 ? -0.13 : 0.2) - s * (ax + 0.119), sdL = s => (s > 0 ? -0.07 : 0.09) - s * lx;
    // pose: the body drops so the longer leg still stands on the ground; arms and legs turn about shoulder and hip, clothes are drawn inside the same turn
    g.translate(PZ.dx || 0, (PZ.bob || 0) + (legY - HIP) * (1 - Math.max(rch(-1), rch(1)))); const T0 = g.getTransform();
    const ang = (s, arm) => (arm ? (s < 0 ? PZ.aL : PZ.aR) : (s < 0 ? PZ.lL : PZ.lR)) || 0;
    const armT = s => { const a = ang(s, 1); if (side) { g.translate(sdA(s), 0); g.translate(s * (ax + 0.03), 1.17); g.rotate(-a); g.translate(-s * (ax + 0.03), -1.17); } else if (a) { g.translate(s * (ax + 0.03), 1.17); g.rotate(-s * a); g.translate(-s * (ax + 0.03), -1.17); } };
    const A = (s, fn) => { g.save(); if (side && s < 0) { const T = g.getTransform(); g.setTransform(T0); P.torso(); g.rect(-3, -3, 6, 6); g.clip('evenodd'); g.setTransform(T); } armT(s); fn(); g.restore(); };
    const L = (s, fn) => { const a = ang(s, 0), o = LY; g.save(); if (side) { g.translate(sdL(s), 0); g.translate(s * lx, HIP); g.rotate(-a); g.translate(-s * lx, -HIP); } else if (a) { g.translate(s * lx, HIP); g.rotate(-s * a); g.translate(-s * lx, -HIP); } LY = HIP + (legY - HIP) * lk(s); fn(); LY = o; g.restore(); };
    const ax = 0.5 * tw, lx = 0.244 * tw, van = S.white === 3;
    const tab = pat === 'mackerel' || pat === 'classic', spots = pat === 'spotted' || pat === 'rosette', cal = pat === 'calico', tor = pat === 'tortie', pt = pat === 'point';
    const body = van ? w : f, pawCol = S.white ? w : pt ? q : (S.paw || body), dark = lum(body) < 70;
    // arm whose top is one smooth slope from the neck out to the shoulder (no round bump above the torso)
    const armShape = (s, r0, dx, y1, r1) => () => { const cx = s * (ax + dx); if (side || Math.abs(ang(s, 1)) > 0.6) return capsule(g, s * (ax + 0.03), 1.17, r0 + 0.02, cx, y1, r1); g.beginPath(); g.moveTo(s * 0.15, 0.86); g.quadraticCurveTo(s * (ax + r0 - 0.03), 0.9, s * (ax + r0), 1.27);
      g.lineTo(cx + s * r1, y1); if (s > 0) g.arc(cx, y1, r1, 0, Math.PI, false); else g.arc(cx, y1, r1, Math.PI, 0, true); g.lineTo(s * (ax - r0), 1.2); g.closePath(); };
    const P = {
      torso: () => { const t = tw; g.beginPath(); g.moveTo(-0.2, 0.88); g.quadraticCurveTo(-0.52 * t, 0.95, -0.54 * t, 1.14); g.quadraticCurveTo(-0.4 * t, 1.38, -0.49 * t, 1.62); g.quadraticCurveTo(-0.5 * t, 1.9, 0, 1.9);
        g.quadraticCurveTo(0.5 * t, 1.9, 0.49 * t, 1.62); g.quadraticCurveTo(0.4 * t, 1.38, 0.54 * t, 1.14); g.quadraticCurveTo(0.52 * t, 0.95, 0.2, 0.88); g.closePath(); },
      arm: s => armShape(s, 0.15 + lr, 0.119, 1.857, 0.136 + lr),
      paw: s => () => { g.beginPath(); g.arc(s * (ax + 0.13), 1.9, 0.17 + lr, 0, 7); },
      leg: s => () => capsule(g, s * lx, 1.72, 0.2 + lr, s * lx, LY, 0.158 + lr),
      // front: the paw points at the viewer (wide oval in front of the leg); back: only the round heel shows
      foot: s => () => { g.beginPath(); if (back) g.ellipse(s * lx, LY + 0.04, 0.178 + lr, 0.15, 0, 0, 7); else if (side) g.ellipse(s * lx + 0.07, LY + 0.09, 0.2 + lr, 0.115, 0, 0, 7); else g.ellipse(s * (lx + 0.016), LY + 0.09, 0.215 + lr, 0.12, 0, 0, 7); },
      neck: () => capsule(g, 0, 0.78, 0.18, 0, 0.95, 0.18)
    };
    const part = (path, base, paint) => { path(); g.fillStyle = base; g.fill(); if (paint) { g.save(); path(); g.clip(); paint(); g.restore(); } path(); g.lineWidth = 0.04; g.strokeStyle = edgeOf(base); g.stroke(); };
    // arm outline that melts into the shoulder: inside the torso it is drawn only below the armpit, so the arm is not pasted on top in either view
    const soft = (path, col) => { g.lineWidth = 0.04; g.strokeStyle = col;
      const T = g.getTransform();   // the torso and armpit line stay in the body frame even when the arm is turned
      g.save(); g.setTransform(T0); g.beginPath(); g.rect(-3, 1.34, 6, 3); g.clip(); g.setTransform(T); path(); g.stroke(); g.restore(); if (side) return;
      g.save(); g.setTransform(T0); g.beginPath(); g.rect(-3, -3, 6, 4.34); g.clip(); P.torso(); g.rect(-3, -3, 6, 6); g.clip('evenodd'); g.setTransform(T); path(); g.stroke(); g.restore(); };
    const armPart = (path, base, paint) => { path(); g.fillStyle = base; g.fill(); if (paint) { g.save(); path(); g.clip(); paint(); g.restore(); } soft(path, edgeOf(base)); };
    const bold = pat === 'classic', hb = y => line(g, -1.4, y, 1.4, y, bold ? 0.115 : 0.075, q);
    const ts = PZ.tail || 0, tailPath = () => { g.beginPath(); if (back) { g.moveTo(0.02, 1.74); g.quadraticCurveTo(0.02 + ts * 0.3, 1.3, (hair === 2 || S.plume ? 0.34 : 0.24) + ts, 0.98); } else { g.moveTo(0.3, 1.78); g.quadraticCurveTo(1.12, 1.86, 1.02 + ts * 0.4, 1.2 - ts * 0.4); } };
    const tail = () => { if (side) { g.save(); g.scale(-1, 1); tail0(); g.restore(); } else tail0(); };
    const tail0 = () => { if (S.tail === 'none') return;
      const base = cal ? S.p : pt ? q : f, tip = TAB.includes(pat) || cal ? q : S.tailTip ? w : null;
      if (S.tail === 'bob') { if (!back && !side) return; g.beginPath(); g.arc(side ? 0.44 * tw : 0.04, 1.66, 0.15, 0, 7); g.fillStyle = base; g.fill(); g.lineWidth = 0.04; g.strokeStyle = edgeOf(base); g.stroke(); return; }
      const tw2 = hair === 2 || S.plume ? 0.38 : hair ? 0.27 : 0.19; g.lineCap = 'round';
      if (lum(base) < 70) { tailPath(); g.lineWidth = tw2 + 0.15; g.strokeStyle = 'rgba(255,255,255,.26)'; g.stroke(); }
      tailPath(); g.lineWidth = tw2 + 0.08; g.strokeStyle = edgeOf(base); g.stroke(); tailPath(); g.lineWidth = tw2; g.strokeStyle = base; g.stroke();
      if (tab || spots || cal) { g.lineCap = 'butt'; g.setLineDash(S.dense ? [0.07, 0.1] : [0.09, 0.15]); g.lineDashOffset = -0.1; tailPath(); g.strokeStyle = q; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (tip) { g.beginPath(); if (back) { const tx = (hair === 2 || S.plume ? 0.34 : 0.24) + ts; g.moveTo(tx - 0.05, 1.06); g.lineTo(tx, 0.98); } else { g.moveTo(1.04 + ts * 0.4, 1.3 - ts * 0.4); g.lineTo(1.02 + ts * 0.4, 1.2 - ts * 0.4); } g.strokeStyle = tip; g.stroke(); }
    };
    const X = { g, back, side, flip, fx: FX, fk: FK, m, tw, ax, lx, lr, get legY() { return LY; }, A, L, armT, P, S, line, capsule, soft, armShape, head: k => poly(g, out.map(p => [p[0] * k, p[1] * k])),
      arms: () => { for (const s of [-1, 1]) A(s, () => armPart(P.arm(s), body, limb(s, 1.107, 1.857, true))); }, paws: () => { for (const s of [-1, 1]) A(s, () => part(P.paw(s), pawCol)); } };
    const W = ph => { if (wear && window.CatWear) { g.save(); window.CatWear.paint(X, wear, ph); g.restore(); g.lineJoin = 'round'; } };
    W('behind');
    if (dark) { g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.11; const hl = p => { p(); g.stroke(); }; hl(P.torso); for (const s of [-1, 1]) { A(s, () => { hl(P.arm(s)); hl(P.paw(s)); }); L(s, () => { hl(P.leg(s)); hl(P.foot(s)); }); } }
    if (side || (!back && (hair === 2 || S.plume))) tail();          // a plume shows beside the body from the front too
    const limb = (s, y0, y1, arm) => () => { if (van) return; const x = arm ? s * (ax + 0.06) : s * lx;
      if (tab) for (let y = y0 + 0.22; y < y1 - 0.1; y += S.dense ? 0.15 : bold ? 0.26 : 0.21) hb(y);
      if (spots) { spot(g, S, x - 0.03, y0 + 0.3, 0.045); spot(g, S, x + 0.04, y0 + 0.52, 0.045); }
      if (pt) { const gr = g.createLinearGradient(0, y0 + 0.15, 0, y1 - 0.05); gr.addColorStop(0, rgba(q, 0)); gr.addColorStop(1, rgba(q, 1)); g.fillStyle = gr; g.fillRect(-1.5, y0, 3, y1 - y0 + 0.4); }
      if ((cal || tor) && s * m > 0 === !arm) { g.fillStyle = cal ? q : S.p; g.fillRect(-1.5, y0 - 0.2, 3, 0.75); }
      if (cal && s * m > 0 === arm) { g.fillStyle = S.p; g.fillRect(-1.5, y0 + 0.4, 3, 0.8); }
      if (S.white && !arm) { g.fillStyle = w; g.fillRect(-1.5, y1 - 0.2, 3, 1); } };
    for (const s of [-1, 1]) L(s, () => { part(P.leg(s), body, limb(s, 1.72, LY, false));
      P.foot(s)(); g.fillStyle = pawCol; g.fill(); g.lineWidth = 0.04; g.strokeStyle = edgeOf(pawCol);
      if (back) { g.save(); g.beginPath(); g.rect(-3, LY - 0.01, 6, 1); g.clip(); P.foot(s)(); g.stroke(); g.restore(); }   // heel melts into the leg
      else { P.foot(s)(); g.stroke(); if (!side) for (const d of [-0.075, 0.075]) line(g, s * (lx + 0.016) + d, LY + 0.12, s * (lx + 0.016) + d, LY + 0.2, 0.03, edgeOf(pawCol)); } });
    W('legs');
    part(P.neck, !back && S.white >= 2 ? w : body);
    part(P.torso, body, () => { if (side) g.translate(0.2, 0);
      if (van) { if (back) { g.fillStyle = f; g.beginPath(); g.ellipse(0.2, 1.72, 0.3, 0.2, 0, 0, 7); g.fill(); } return; }
      if (tab && !back) for (const s of [-1, 1]) for (let y = 1.12; y < 1.7; y += S.dense ? 0.16 : bold ? 0.26 : 0.22) line(g, s * 0.7, y, s * 0.37, y + 0.04, bold ? 0.11 : 0.07, q);
      if (pat === 'mackerel' && back) { line(g, 0, 0.9, 0, 1.85, 0.07, q);
        for (let y = 1.04; y < 1.82; y += S.dense ? 0.18 : 0.24) { g.beginPath(); g.moveTo(-0.7, y - 0.04); g.lineTo(0, y + 0.08); g.lineTo(0.7, y - 0.04); g.lineWidth = 0.07; g.strokeStyle = q; g.lineCap = 'round'; g.stroke(); } }
      if (pat === 'classic' && back) { for (const x of [-0.07, 0.07]) line(g, x, 0.9, x, 1.85, 0.06, q); g.lineWidth = 0.07; g.strokeStyle = q; g.lineCap = 'round';
        for (const s of [-1, 1]) { dot(g, s * 0.34, 1.45, 0.07, q); g.beginPath(); g.arc(s * 0.34, 1.45, 0.19, 0, 7); g.stroke(); g.beginPath(); g.arc(s * 0.34, 1.45, 0.33, s > 0 ? -1.9 : 1.25, s > 0 ? 1.9 : 5.05); g.stroke();
          g.beginPath(); g.moveTo(s * 0.14, 1.0); g.quadraticCurveTo(s * 0.4, 0.98, s * 0.6, 1.12); g.stroke(); } }
      if (spots) for (const [x, y] of (back ? [[-0.3, 1.05], [0.3, 1.05], [0, 1.16], [-0.4, 1.3], [0.4, 1.3], [-0.13, 1.4], [0.15, 1.36], [-0.32, 1.56], [0.32, 1.56], [0, 1.62], [-0.16, 1.78], [0.2, 1.76]]
        : [[-0.44, 1.08], [0.44, 1.08], [-0.46, 1.3], [0.46, 1.3], [-0.42, 1.52], [0.42, 1.52], [-0.3, 1.74], [0.3, 1.74]])) spot(g, S, x, y, 0.055);
      if (S.mz && !back && !S.white) { g.fillStyle = S.mz; g.beginPath(); g.ellipse(0, 1.48, 0.3, 0.38, 0, 0, 7); g.fill(); }
      if (pt && back) { const gr = g.createLinearGradient(0, 1.0, 0, 1.9); gr.addColorStop(0, rgba(q, 0.3)); gr.addColorStop(1, rgba(q, 0.05)); g.fillStyle = gr; g.fillRect(-1, 0.8, 2, 1.2); }
      if (cal && !back) { g.fillStyle = S.p; g.beginPath(); g.ellipse(0.46, 1.6, 0.3, 0.3, 0, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.ellipse(-0.46, 1.06, 0.26, 0.2, 0, 0, 7); g.fill(); }
      if (cal && back) { g.fillStyle = S.p; g.beginPath(); g.ellipse(0.26, 1.22, 0.42, 0.3, -0.2, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.ellipse(-0.3, 1.66, 0.34, 0.24, 0.2, 0, 7); g.fill(); }
      if (tor) { g.fillStyle = S.p; for (const [x, y, a, b] of (back ? [[0.25, 1.15, 0.3, 0.2], [-0.3, 1.5, 0.25, 0.2], [0.2, 1.76, 0.2, 0.12]] : [[-0.3, 1.2, 0.22, 0.16], [0.35, 1.6, 0.2, 0.2], [-0.2, 1.8, 0.16, 0.1]])) { g.beginPath(); g.ellipse(x, y, a, b, 0.3, 0, 7); g.fill(); } }
      if (pat === 'hairless') { g.lineWidth = 0.03; g.strokeStyle = q; for (const y of [1.0, 1.08]) { g.beginPath(); g.arc(0, y - 0.5, 0.56, Math.PI * 0.36, Math.PI * 0.64); g.stroke(); } }
      if (S.white === 2 && !back) { g.fillStyle = w; g.beginPath(); g.moveTo(-0.28, 0.8); g.quadraticCurveTo(-0.42, 1.3, -0.1, 1.9); g.lineTo(0.1, 1.9); g.quadraticCurveTo(0.42, 1.3, 0.28, 0.8); g.fill(); }
      if (S.white === 1 && !back) { g.fillStyle = w; g.beginPath(); g.moveTo(-0.14, 0.8); g.quadraticCurveTo(-0.2, 1.2, 0, 1.5); g.quadraticCurveTo(0.2, 1.2, 0.14, 0.8); g.fill(); }
    });
    for (const s of [-1, 1]) A(s, () => { armPart(P.arm(s), body, limb(s, 1.107, 1.857, true)); part(P.paw(s), pawCol); });
    W('body');
    if (hair && !(wear && wear.top)) { const rc = !back && S.white >= 2 ? w : van ? w : S.ruff || (pt ? f : mix(f, '#ffffff', lum(f) < 70 ? 0.12 : 0.28));   // neck ruff
      part(() => ruffPath(g, 0.62 * tw, 0.82, back ? (hair === 2 ? 1.28 : 1.12) : (hair === 2 ? 1.52 : 1.26)), rc); }
    // riders get the head only (no neck, collar or tail) → wipe what lies under it; pose.only = 'head'
    if (PZ.only === 'head') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); }
    // head (tilts about the neck; hats and face go with it)
    g.save(); if (side) g.translate(0.07, 0); if (PZ.head) { g.translate(0, 0.78); g.rotate(PZ.head); g.translate(0, -0.78); }
    const out = outline(S), headP = () => poly(g, out), hd = lum(f) < 70;
    const earCol = s => cal ? (s * m < 0 ? S.q : S.p) : tor ? (s * m < 0 ? f : S.p) : pt ? q : f;
    // side view: the near ear moves in toward the middle, the far ear slides to the far edge and gets narrower
    const hM = g.getTransform(), eM = side ? hM : null, earT = s => { g.setTransform(eM); if (s < 0) g.translate(0.12, 0); else { g.translate(S.ear === 'fold' ? 0.68 : 0.52, 0); g.scale(0.74, 1); g.translate(-0.8, 0); } };
    { g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 0.11;   // light rim round dark fur — each ear by its own colour (a patched cat's dark ears get it like its dark tail)
      if (S.ear !== 'fold' || back) for (const s of [-1, 1]) if (lum(earCol(s)) < 70) { g.save(); if (side) earT(s); earPath(g, s, S, 1, back); g.stroke(); g.restore(); } if (hd) { headP(); g.stroke(); } }
    g.save();
    const ear1 = s => { const col = earCol(s); if (side) earT(s);
      earPath(g, s, S, 1, back); g.fillStyle = col; g.fill();
      if (tab) { g.save(); earPath(g, s, S, 1, back); g.clip(); g.fillStyle = q; g.fillRect(-1.6, -1.6, 3.2, S.ear === 'big' ? 0.42 : 0.56); g.restore(); }
      earPath(g, s, S, 1, back); g.lineWidth = 0.045; g.strokeStyle = edgeOf(col); g.stroke();
      if (!back) { earPath(g, s, S, 0.56, back); g.fillStyle = S.i || PK; g.fill(); }
      if (S.ear === 'tuft') { const ex = 1 + (S.cheek || 0) * 0.5; for (const [dx, dy] of [[-0.04, -0.1], [0.02, -0.12], [0.07, -0.08]]) line(g, s * 0.86 * ex, -1.2, s * (0.86 * ex + dx), -1.2 + dy, 0.045, edgeOf(col));
        if (!back) for (const dx of [-0.08, 0, 0.08]) line(g, s * (0.7 + dx), -0.62, s * (0.74 + dx * 1.6), -0.88, 0.03, '#fff8ec'); } };
    if (S.ear !== 'fold' || back) for (const s of [-1, 1]) ear1(s);
    g.restore(); headP(); g.fillStyle = f; g.fill(); g.save(); headP(); g.clip(); if (side) g.translate(FX * 0.8, 0); headCoat(g, S, back);
    const sh = g.createRadialGradient(-0.3 * m, -0.5, 0.05, 0, 0, 1.45); sh.addColorStop(0, 'rgba(255,255,255,' + (hd ? 0.2 : 0.14) + ')'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = sh; g.fillRect(-1.6, -1.4, 3.2, 2.9); g.restore(); headP(); g.lineWidth = 0.045; g.strokeStyle = edgeOf(f); g.stroke();
    if (S.ear === 'fold' && !back) for (const s of [-1, 1]) { const col = earCol(s); if (side) earT(s); foldPath(g, s, S); g.fillStyle = col; g.fill(); foldPath(g, s, S); g.lineWidth = 0.045; g.strokeStyle = edgeOf(col); g.stroke(); foldPath(g, s, S, 1); g.lineWidth = 0.03; g.stroke(); }
    if (side && S.ear !== 'fold') { ARCH = 1; ear1(-1); ARCH = 0; }   // side view: the near (big) ear sits in front of the head outline
    if (side) g.setTransform(eM);
    if (back) { const Th = g.getTransform(); g.setTransform(T0); tail(); g.setTransform(Th); }
    else { g.save(); if (side) { g.translate(FX, 0); g.scale(FK, 1); }   // face: one ink colour, light where it sits on dark fur (read from what was painted)
      const M = g.getTransform(), at = (x, y) => { const d = g.getImageData(Math.round(M.a * x + M.c * y + M.e), Math.round(M.b * x + M.d * y + M.f), 1, 1).data; return (d[0] * 3 + d[1] * 6 + d[2]) / 10 < 95; };
      const INK = '#1d1518', LIGHT = '#f4f1ea', ey = 0.28, exx = S.flat ? 0.42 : 0.38, ny = S.flat ? 0.34 : 0.41, my = S.flat ? 0.43 : 0.5, ex = 1 + (S.cheek || 0);
      const inks = [-1, 1].map(s => at(s * exx, ey) ? LIGHT : INK), wh = [-1, 1].map(s => at(s * 0.86, 0.45) ? 'rgba(255,255,255,.85)' : 'rgba(40,28,30,.8)'), mi = at(0.09, my + 0.09) ? LIGHT : INK;
      for (const s of [-1, 1]) { g.fillStyle = 'rgba(255,128,160,.5)'; g.beginPath(); g.ellipse(s * 0.63, 0.46, 0.1, 0.06, 0, 0, 7); g.fill(); }
      [-1, 1].forEach((s, k) => [[0.4, 0.33], [0.47, 0.48], [0.54, 0.63]].forEach(([a, b]) => line(g, s * 0.72 * ex, a, s * (1.07 * ex + (hair === 2 ? 0.14 : 0)), b, 0.028, wh[k])));
      [-1, 1].forEach((s, k) => { g.beginPath(); if (PZ.blink) { g.arc(s * exx, ey - 0.03, 0.1, 0.35, Math.PI - 0.35); g.lineWidth = 0.045; g.lineCap = 'round'; g.strokeStyle = inks[k]; g.stroke(); return; } g.fillStyle = inks[k]; g.ellipse(s * exx, ey, 0.085, 0.115, 0, 0, 7); g.fill(); });   // pose.blink = eyes shut
      g.beginPath(); g.arc(-0.078, my, 0.078, 0, Math.PI); g.moveTo(0.156, my); g.arc(0.078, my, 0.078, 0, Math.PI); g.lineWidth = 0.04; g.lineCap = 'round'; g.strokeStyle = mi; g.stroke();
      g.fillStyle = '#ff8fa8'; g.beginPath(); g.moveTo(-0.05, ny); g.lineTo(0.05, ny); g.lineTo(0, ny + 0.06); g.closePath(); g.lineWidth = 0.03; g.strokeStyle = '#ff8fa8'; g.stroke(); g.fill(); g.restore();
    }
    // brimmed hats: the ear comes up through a hole in the brim (only the part above the brim line is redrawn)
    X.earTop = (s, y) => { if (S.ear === 'fold' && !back) return; g.save(); g.setTransform(hM); g.beginPath(); g.rect(-3, -3, 6, 3 + y); g.clip(); ear1(s); g.restore(); };
    W('head'); if (side && S.ear !== 'fold' && wear && /^band/.test(wear.hat || '') && !/:(bow|flower)$/.test(wear.hat)) { ARCH = 1; ear1(-1); ARCH = 0; } g.restore(); if (PZ.only !== 'head') W('front');
    if (cache.size > 900) cache.clear();
    const fin = pad ? fitHat(c, pad, R, px) : c; cache.set(id, fin); return fin;
  }
  // poses: one set of joint values per frame; every cat kind and every costume follows the same values (t 0..1, n frames per loop)
  const POSE = {
    stand: () => ({}),
    idle: u => { const w = Math.sin(u); return { bob: 0.012 * w, aL: 0.03 + 0.02 * w, aR: 0.03 + 0.02 * w, tail: 0.1 * Math.sin(u), head: 0.015 * Math.sin(u) }; },
    walk: u => { const w = Math.sin(u), up = Math.max(0, w), dn = Math.max(0, -w); return { kL: 1 - 0.3 * up, kR: 1 - 0.3 * dn, lL: 0.05 * up, lR: 0.05 * dn, aL: 0.1 + 0.3 * dn, aR: 0.1 + 0.3 * up,
      bob: -0.035 * Math.abs(Math.cos(u)), dx: 0.03 * -w, head: 0.035 * -w, tail: 0.16 * w }; },
    wave: u => ({ aR: 2.05 + 0.3 * Math.sin(u * 2), aL: 0.06, head: 0.05, tail: 0.1 * Math.sin(u), bob: 0.008 * Math.sin(u * 2) }),
    cheer: u => { const w = Math.abs(Math.sin(u)); return { aL: 1.9 + 0.35 * w, aR: 1.9 + 0.35 * w, bob: -0.09 * w, kL: 1 - 0.1 * (1 - w), kR: 1 - 0.1 * (1 - w), tail: 0.2 * Math.sin(u * 2) }; },
    // side walk: legs scissor, arms swing the other way, the swinging leg is lifted; the body drop comes from the leg angles
    walkSide: u => { const w = Math.sin(u), c = Math.cos(u); return { lL: 0.5 * w, lR: -0.5 * w, kL: 1 - 0.18 * Math.max(0, c), kR: 1 - 0.18 * Math.max(0, -c), aL: -0.6 * w, aR: 0.6 * w, head: 0.02 * c, tail: 0.14 * w }; },
    sit: u => ({ kL: 0.3, kR: 0.3, lL: 0.5, lR: 0.5, aL: 0.12, aR: 0.12, tail: 0.12 * Math.sin(u), head: 0.02 * Math.sin(u), bob: 0.006 * Math.sin(u) })
  };
  function poseOf(name, t, n) { n = n || 8; const f = ((Math.floor((t || 0) * n) % n) + n) % n, p = (POSE[name] || POSE.stand)(f / n * Math.PI * 2); p.key = name + n + '.' + f; return p; }
  window.CatBreed = { list: LIST, draw, pose: poseOf, poses: Object.keys(POSE) };
})();
