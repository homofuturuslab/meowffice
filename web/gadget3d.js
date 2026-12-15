/* Meowffice — the 3D viewer gadget: look at a .glb model above the chat (view only).
 *
 * EN: Loaded on demand by chat.js (import('./gadget3d.js')) the first time a 3D viewer gadget is put on a desk, so
 *     three.js (web/vendor, MIT) costs nothing until then. mount(box, opts) draws into `box` and returns
 *     { reset(), dispose() }. Drag turns the model, wheel / pinch zooms, right-drag or two fingers moves it.
 *     opts: model (URL of a .glb), sky (URL of a 360° equirectangular picture, optional: it becomes the background and
 *     the light), baked (true = the model's colours are final — lighting baked into its textures — so no tone
 *     mapping), orbit [azimuth°, polar°, distance] and target [x, y, z] for the first view (optional; otherwise the
 *     model is framed from its bounding box), onState(text) for the loading / error line.
 *     Compressed models (Draco, meshopt, KTX2) are not supported: export a plain .glb.
 * KO: 3D 뷰어 가젯을 처음 책상에 올릴 때 chat.js 가 불러온다(import('./gadget3d.js')). 그 전에는 three.js(web/vendor, MIT)를
 *     받지 않는다. mount(box, opts) 는 box 안에 그리고 { reset(), dispose() } 를 돌려준다. 끌면 돌리고, 휠·두 손가락으로
 *     확대하고, 오른쪽 끌기·두 손가락으로 옮긴다. opts: model(.glb 주소), sky(360° 파노라마 그림 주소, 선택: 배경과 빛이 된다),
 *     baked(true = 빛을 텍스처에 구운 모델이라 색을 그대로 낸다), orbit [방위°, 고도°, 거리]·target [x, y, z](첫 시점, 선택:
 *     없으면 모델 크기에 맞춘다), onState(글)(불러오는 중·오류 표시). 압축 모델(Draco·meshopt·KTX2)은 못 연다.
 * JA: 3D ビューアのガジェットを初めて机に置いた時に chat.js が読み込む（import('./gadget3d.js')）。それまで three.js
 *     （web/vendor, MIT）は読まない。mount(box, opts) は box に描き { reset(), dispose() } を返す。ドラッグで回転、
 *     ホイール・ピンチで拡大、右ドラッグ・2 本指で移動。opts: model（.glb の URL）、sky（360° パノラマ画像、任意：背景と光になる）、
 *     baked（true = 光をテクスチャに焼いたモデルなので色をそのまま出す）、orbit [方位°, 仰角°, 距離]・target [x, y, z]
 *     （最初の視点、任意）、onState(文)。圧縮モデル（Draco・meshopt・KTX2）は開けない。
 */
import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

export function mount(box, opts = {}) {
  const say = (s) => { if (opts.onState) opts.onState(s); };
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = opts.baked ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const cv = renderer.domElement;
  cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  box.append(cv);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a2740);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 5000);
  camera.position.set(6, 4, 8);
  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = true; controls.dampingFactor = 0.12;
  controls.screenSpacePanning = true;
  controls.maxPolarAngle = Math.PI * 0.98;

  // Lights for models that are not baked (a baked model is emissive and ignores them).
  const hemi = new THREE.HemisphereLight(0xffe2c4, 0x40405a, opts.sky ? 0.5 : 1.4);
  const sun = new THREE.DirectionalLight(0xffd2a0, opts.sky ? 1.2 : 2.2);
  sun.position.set(-6, 5, 4);
  scene.add(hemi, sun);

  let dead = false, dirty = true, raf = 0, pmrem = null, envRT = null, skyTex = null, root = null;
  const draw = () => { dirty = true; };
  controls.addEventListener('change', draw);

  function size() {
    const w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    draw();
  }
  const ro = new ResizeObserver(size); ro.observe(box);
  size();

  function tick() {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (controls.update()) dirty = true;      // damping still moving
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(tick);

  if (opts.sky) {
    new THREE.TextureLoader().load(opts.sky, (tex) => {
      if (dead) { tex.dispose(); return; }
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      skyTex = tex;
      scene.background = tex;
      pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromEquirectangular(tex);
      scene.environment = envRT.texture;
      draw();
    }, undefined, () => { /* no sky: the plain backdrop stays */ });
  }

  // First view: the whole model from a three-quarter angle, unless the gadget says where to stand.
  function frame() {
    // Ground and sea planes are often many times wider than what stands on them: frame the solid things, not the sheet.
    let bb = new THREE.Box3();
    const one = new THREE.Box3(), sz = new THREE.Vector3();
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      one.setFromObject(o).getSize(sz);
      const big = Math.max(sz.x, sz.y, sz.z), thin = Math.min(sz.x, sz.y, sz.z);
      if (big > 0 && thin / big >= 0.02) bb.union(one);
    });
    if (bb.isEmpty()) bb = new THREE.Box3().setFromObject(root);
    if (bb.isEmpty()) return;
    const c = bb.getCenter(new THREE.Vector3()), r = Math.max(0.01, bb.getSize(new THREE.Vector3()).length() / 2);
    const tgt = Array.isArray(opts.target) && opts.target.length === 3 ? new THREE.Vector3(...opts.target) : c;
    const o = Array.isArray(opts.orbit) && opts.orbit.length === 3 ? opts.orbit : [-30, 72, r / Math.tan(camera.fov * Math.PI / 360) * 0.85];
    const az = o[0] * Math.PI / 180, po = o[1] * Math.PI / 180, d = Math.max(0.01, o[2]);
    camera.position.set(tgt.x + d * Math.sin(po) * Math.sin(az), tgt.y + d * Math.cos(po), tgt.z + d * Math.sin(po) * Math.cos(az));
    camera.near = Math.max(0.01, Math.min(r / 500, d / 100)); camera.far = Math.max(1000, r * 60); camera.updateProjectionMatrix();
    controls.target.copy(tgt);
    controls.minDistance = Math.min(r / 200, d / 20); controls.maxDistance = r * 12;
    controls.update(); controls.saveState();
    draw();
  }

  say('loading');
  new GLTFLoader().load(opts.model, (gltf) => {
    if (dead) return;
    root = gltf.scene;
    scene.add(root);
    frame();
    say('');
  }, (ev) => { if (ev.total) say('loading ' + Math.round(100 * ev.loaded / ev.total) + '%'); },
  (err) => { if (!dead) say('fail' + (err && err.message ? ': ' + String(err.message).slice(0, 120) : '')); });

  return {
    reset() { controls.reset(); draw(); },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      if (root) root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        for (const m of [].concat(o.material || [])) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      });
      if (envRT) envRT.dispose();
      if (pmrem) pmrem.dispose();
      if (skyTex) skyTex.dispose();
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch { /* already gone */ }
      cv.remove();
    },
  };
}
