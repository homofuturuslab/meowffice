/* sprites.js — all pixel art, drawn in code (no image files). Exposes window.Sprites.
 *
 * EN: Every agent is a cat in clothes. Fur, ear shape and shirt come from a hash of the session id, so a cat
 *     always looks the same; office.json can pick `fur` and `outfit`. Functions draw at logical-pixel size onto
 *     a 2D context; CSS scales the canvas up (image-rendering: pixelated) and office.js can smooth it with EPX.
 *     Start at look() and drawDesk(). setSpecies('dog' | 'zoo' | 'dino' | 'ocean') turns the cats into dogs, a mix of
 *     animals, dinosaurs or sea creatures (HEADS).
 * KO: 직원은 모두 옷 입은 고양이다. 털·귀·셔츠는 세션 이름의 해시로 정해져 늘 같은 모습이고, office.json 의 fur·outfit 으로
 *     바꿀 수 있다. 함수들은 논리 픽셀 크기로 그리고, CSS 가 키우며(pixelated), office.js 가 EPX 로 다듬을 수 있다.
 *     look() 과 drawDesk() 부터 읽으면 된다. setSpecies('dog' | 'zoo' | 'dino' | 'ocean') 로 강아지·여러 동물·공룡·바다 생물로
 *     바꾼다(HEADS).
 * JA: スタッフは全員、服を着た猫。毛・耳・シャツはセッション名のハッシュで決まるので毎回同じ姿で、office.json の fur・outfit で
 *     変えられる。関数は論理ピクセルの大きさで描き、CSS が拡大し（pixelated）、office.js が EPX でなめらかにできる。
 *     look() と drawDesk() から読む。setSpecies('dog' | 'zoo' | 'dino' | 'ocean') で犬・いろんな動物・恐竜・海の生き物に
 *     替わる（HEADS）。
 */
(function () {
  'use strict';

  // ── Six coats. o outline, f fur, p cheek patch, q forehead stripes, w muzzle, i inner ear, e eyes
  const FUR = {
    cheese:   { f: '#f2a65a', p: '#f2a65a', q: '#cf7434', w: '#fff3e0', o: '#3a2418', i: '#f3a7b5', e: '#2a1a12' },
    mackerel: { f: '#a3abb5', p: '#a3abb5', q: '#5b636d', w: '#eef0f2', o: '#262a30', i: '#f3a7b5', e: '#1d1f24' },
    calico:   { f: '#f6efe4', p: '#e08a3c', q: '#3a3230', w: '#ffffff', o: '#3a2c26', i: '#f3a7b5', e: '#2a1f1a' },
    tuxedo:   { f: '#2e2e37', p: '#2e2e37', q: '#2e2e37', w: '#f4f4f4', o: '#101014', i: '#d98a9a', e: '#8fd16a' },
    black:    { f: '#26262e', p: '#26262e', q: '#26262e', w: '#3a3a45', o: '#0c0c10', i: '#b8707e', e: '#f5d142' },
    white:    { f: '#f7f5f2', p: '#f7f5f2', q: '#e6e0d8', w: '#ffffff', o: '#5a5258', i: '#f3a7b5', e: '#4a90d9' },
  };
  const FUR_KEYS = Object.keys(FUR);

  // ── Species modes / 동물 모드 / 動物モード
  // EN: 'cat' (Meowffice), 'dog' (Bowffice: every agent a dog) or 'zoo' (Zooffice: each agent its own animal by hash,
  //     office.json `animal` overrides). setSpecies() switches it for every look() made afterwards.
  // KO: 'cat'(냥피스), 'dog'(멍피스: 모두 강아지), 'zoo'(쥬피스: 해시로 직원마다 다른 동물, office.json 의 animal 로 고정).
  //     setSpecies() 뒤에 만드는 look() 부터 바뀐다.
  // JA: 'cat'（ニャフィス）、'dog'（ワンフィス: 全員犬）、'zoo'（ズーフィス: ハッシュで一人ずつ違う動物、office.json の animal で固定）。
  //     setSpecies() の後に作る look() から変わる。
  const SPECIES = ['cat', 'dog', 'zoo', 'dino', 'ocean'];
  let species = 'cat';
  const setSpecies = (s) => { species = SPECIES.includes(s) ? s : 'cat'; };
  const getSpecies = () => species;

  // Dog coats. E ears (floppy ones are darker), n nose, ears 'up' (Shiba/Jindo/Corgi) or 'flop', mark on the face.
  const DOG = {
    shiba:     { ears: 'up', mark: 'brows', f: '#dc8f45', p: '#dc8f45', q: '#fbeedd', w: '#fbeedd', o: '#3a2414', i: '#f6c9a6', E: '#dc8f45', e: '#2a1a12', n: '#2a1a12' },
    jindo:     { ears: 'up', f: '#f6f1e8', p: '#f6f1e8', q: '#e9dfcf', w: '#ffffff', o: '#6a5a50', i: '#f3b7b5', E: '#f6f1e8', e: '#2a1f1a', n: '#2a2226' },
    corgi:     { ears: 'up', mark: 'blaze', f: '#e8913a', p: '#e8913a', q: '#ffffff', w: '#ffffff', o: '#4a2810', i: '#f6c6a8', E: '#e8913a', e: '#2a1a12', n: '#2a1a12' },
    beagle:    { ears: 'flop', mark: 'blaze', f: '#c98a4a', p: '#c98a4a', q: '#ffffff', w: '#ffffff', o: '#3a2414', i: '#f3a7b5', E: '#7a4422', e: '#2a1a12', n: '#1d1410' },
    golden:    { ears: 'flop', f: '#e6b462', p: '#e6b462', q: '#e6b462', w: '#f6dca0', o: '#4a2e14', i: '#f3a7b5', E: '#c48a3a', e: '#2a1a12', n: '#2a1a12' },
    blacklab:  { ears: 'flop', dark: true, f: '#2e2e36', p: '#2e2e36', q: '#2e2e36', w: '#45454f', o: '#0c0c10', i: '#b8707e', E: '#1e1e24', e: '#c8843c', n: '#0c0c10', paw: '#45454f' },
    dalmatian: { ears: 'flop', mark: 'spots', f: '#f7f5f2', p: '#2a2a30', q: '#2a2a30', w: '#ffffff', o: '#3a3a42', i: '#f3a7b5', E: '#2a2a30', e: '#2a1f1a', n: '#1d1d22' },
  };
  const DOG_KEYS = Object.keys(DOG);
  // Zoo animals (cat and dog use the coats above). k eye patch / mask, b beak, paw = paw / flipper colour.
  const ZOO = {
    rabbit:  [{ f: '#f7f3ee', p: '#f6b6c4', q: '#f7f3ee', w: '#ffffff', o: '#6a5a5e', i: '#f6b6c4', e: '#2a1f22', n: '#f08aa0' },
              { f: '#c9a07a', p: '#e8a0a8', q: '#c9a07a', w: '#f4e6d4', o: '#4a3020', i: '#f2bcc0', e: '#2a1a12', n: '#e8889a' }],
    bear:    [{ f: '#8a5a34', p: '#8a5a34', q: '#5e3a20', w: '#d2ad84', o: '#2e1a0e', i: '#d2ad84', e: '#1a100a', n: '#2a1a12' }],
    panda:   [{ f: '#f7f5f2', p: '#f7f5f2', q: '#2a2a32', w: '#ffffff', o: '#2a2a32', i: '#2a2a32', E: '#2a2a32', k: '#2a2a32', e: '#0a0a0e', n: '#2a2a32', paw: '#2a2a32' }],
    fox:     [{ f: '#e8792e', p: '#e8792e', q: '#ffffff', w: '#fff6ea', o: '#4a2410', i: '#fff0e0', E: '#3a2418', e: '#2a1408', n: '#2a1408', paw: '#3a2418' }],
    penguin: [{ dark: true, f: '#2a2a34', p: '#f6b6c4', q: '#2a2a34', w: '#ffffff', o: '#0c0c12', i: '#2a2a34', b: '#f2a03a', e: '#14141a', n: '#f2a03a', paw: '#2a2a34' }],
    raccoon: [{ f: '#9a9aa4', p: '#9a9aa4', q: '#3a3a44', w: '#f4f4f6', o: '#24242a', i: '#3a3a44', E: '#3a3a44', k: '#3a3a44', e: '#0a0a0e', n: '#1a1a1f', paw: '#3a3a44' }],
  };
  // Dinoffice and Aquaffice: every agent a dinosaur / a sea creature, picked by hash like the zoo (HEADS has their faces).
  Object.assign(ZOO, {
    trex:          [{ f: '#6fbf5a', p: '#6fbf5a', q: '#4e9a42', w: '#e6efb8', o: '#1f3a1a', i: '#ffffff', m: '#6a2228', e: '#1a1a1a', n: '#1f3a1a' },
                    { f: '#e8964a', p: '#e8964a', q: '#c0702e', w: '#fbe6c0', o: '#4a2410', i: '#ffffff', m: '#6a2228', e: '#1a1a1a', n: '#4a2410' }],
    triceratops:   [{ f: '#7fb7d8', p: '#7fb7d8', q: '#ffd36a', w: '#f6e6c4', o: '#25303e', i: '#fff4d8', E: '#f08a4a', e: '#1a1a1a', n: '#25303e' },
                    { f: '#c3a0dc', p: '#c3a0dc', q: '#fff0a0', w: '#f6e6c4', o: '#35284a', i: '#fff4d8', E: '#5fbf8a', e: '#1a1a1a', n: '#35284a' }],
    stegosaurus:   [{ f: '#7cc47a', p: '#f4a6a6', q: '#5a9a58', w: '#e8f2c8', o: '#1f3a20', i: '#f6c26b', E: '#f2864a', e: '#1a1a1a', n: '#1f3a20' },
                    { f: '#d8c46a', p: '#f4a6a6', q: '#b09a40', w: '#f6f0d0', o: '#3a3010', i: '#f6c26b', E: '#d84a4a', e: '#1a1a1a', n: '#3a3010' }],
    brachiosaurus: [{ f: '#9ab0d8', p: '#f4b0c0', q: '#7a90c0', w: '#dfe7f6', o: '#25304e', e: '#1a1a1a', n: '#25304e' },
                    { f: '#a8cf9a', p: '#f4b0c0', q: '#80aa72', w: '#e6f2dc', o: '#24401e', e: '#1a1a1a', n: '#24401e' }],
    pterodactyl:   [{ f: '#d39060', p: '#d39060', q: '#a86a40', w: '#f6dcb8', o: '#3a2010', E: '#a8688a', b: '#f2c14e', e: '#1a1a1a', n: '#f2c14e', paw: '#a8688a' },
                    { f: '#86aed0', p: '#86aed0', q: '#5a82a8', w: '#e0ecf6', o: '#1e2e44', E: '#5a7aa8', b: '#f2a03a', e: '#1a1a1a', n: '#f2a03a', paw: '#5a7aa8' }],
    raptor:        [{ f: '#d9894a', p: '#d9894a', q: '#7a4422', w: '#f6dcb0', o: '#3a1e0c', i: '#ffffff', m: '#6a2228', e: '#e8b020', n: '#3a1e0c' },
                    { f: '#8aaa5a', p: '#8aaa5a', q: '#3e5a2a', w: '#e6efc6', o: '#1e2e10', i: '#ffffff', m: '#6a2228', e: '#e8b020', n: '#1e2e10' }],
    octopus:       [{ f: '#ee7690', p: '#ffb6c6', q: '#c84a6a', w: '#ffd0da', o: '#4a1a2a', e: '#1a1018', n: '#a83a5a', paw: '#ee7690' },
                    { f: '#ab80dc', p: '#e0c0f8', q: '#7a52b0', w: '#e6d6f8', o: '#2e1a48', e: '#140e1e', n: '#6a3aa0', paw: '#ab80dc' }],
    fish:          [{ f: '#f2782a', p: '#f2782a', q: '#1e1a1a', w: '#ffffff', o: '#3a1a0a', E: '#f2782a', e: '#14100e', n: '#e0503a', paw: '#f2782a' },
                    { f: '#3a72d8', p: '#3a72d8', q: '#141a3a', w: '#ffd84a', o: '#101a40', E: '#ffd84a', e: '#0c0e18', n: '#2a4aa0', paw: '#ffd84a' }],
    shark:         [{ f: '#8299ac', p: '#8299ac', q: '#5a6a7a', w: '#eef2f6', o: '#24303a', i: '#ffffff', m: '#5a1f2a', e: '#14181e', n: '#24303a', paw: '#8299ac' },
                    { f: '#5a7a9e', p: '#5a7a9e', q: '#3e5674', w: '#e6eef6', o: '#18263a', i: '#ffffff', m: '#5a1f2a', e: '#0e1420', n: '#18263a', paw: '#5a7a9e' }],
    crab:          [{ f: '#e8503a', p: '#ffb0a0', q: '#b83a28', w: '#ffd8c8', o: '#5a1a12', m: '#5a1a12', e: '#14100e', n: '#5a1a12', paw: '#e8503a' },
                    { f: '#f08a3a', p: '#ffc8a0', q: '#c06a20', w: '#ffe6c8', o: '#5a2c0a', m: '#5a2c0a', e: '#14100e', n: '#5a2c0a', paw: '#f08a3a' }],
    jellyfish:     [{ f: '#f6b4de', p: '#ff8ac0', q: '#d880b8', w: '#ffe6f6', o: '#7a3a68', i: '#fff0fa', m: '#7a3a68', e: '#3a1a34', n: '#7a3a68', paw: '#d880b8' },
                    { f: '#b2caf8', p: '#f6a0c8', q: '#8aa4e0', w: '#e6efff', o: '#3a4a88', i: '#f2f6ff', m: '#3a4a88', e: '#1a2240', n: '#3a4a88', paw: '#8aa4e0' }],
    seal:          [{ f: '#bcc6ce', p: '#f4b8c0', q: '#4a5058', w: '#eef2f4', o: '#3a424a', e: '#14141a', n: '#2a2a30', paw: '#9aa4ac' },
                    { mark: 'spots', f: '#a2acb4', p: '#f4b8c0', q: '#5e6870', w: '#e6eaee', o: '#2e363e', e: '#14141a', n: '#2a2a30', paw: '#88929a' }],
    turtle:        [{ f: '#8cc46a', p: '#f4b0a0', q: '#7a5a2a', w: '#e6efc0', o: '#24381a', E: '#c8a050', m: '#3a2a1a', e: '#14100e', n: '#24381a', paw: '#8cc46a' },
                    { f: '#b8d07a', p: '#f4b0a0', q: '#2e5a3a', w: '#eef4d0', o: '#2a3a14', E: '#6aa86a', m: '#3a2a1a', e: '#14100e', n: '#2a3a14', paw: '#b8d07a' }],
    whale:         [{ f: '#4a7ac8', p: '#f4b0c0', q: '#a8b8d0', w: '#e8f0f8', o: '#1a2a4a', i: '#9fd8ff', e: '#0e1424', n: '#1a2a4a', paw: '#4a7ac8' },
                    { f: '#6a7c98', p: '#f4b0c0', q: '#b0bccc', w: '#eef2f6', o: '#222c3e', i: '#9fd8ff', e: '#0e1424', n: '#222c3e', paw: '#6a7c98' }],
    pufferfish:    [{ f: '#f6d04a', p: '#f4a0a0', q: '#c8a030', w: '#fff6d0', o: '#5a4214', e: '#14100e', n: '#e07050', paw: '#f6d04a' },
                    { f: '#f6c890', p: '#f4a0a0', q: '#b07a40', w: '#fff4e0', o: '#5a3a14', e: '#14100e', n: '#e07050', paw: '#a8d070' }],
  });
  const ANIMALS = ['cat', 'dog', 'rabbit', 'bear', 'panda', 'fox', 'penguin', 'raccoon'];
  const DINOS = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'pterodactyl', 'raptor'];
  const SEA = ['octopus', 'fish', 'shark', 'crab', 'jellyfish', 'seal', 'penguin', 'turtle', 'whale', 'pufferfish'];
  const ALL_ANIMALS = [...new Set(ANIMALS.concat(DINOS, SEA))];
  // Creatures that float rather than walk (city pedestrians drift, no legs).
  // EN: Who swims, who walks. SWIM = no legs at all: they drift everywhere (in a fishbowl on land). WATER_SWIM = at home in
  //     both: an octopus walks on its eight arms on land (fishbowl on its head) and swims under the sea; penguins, seals and
  //     turtles walk on land and swim in Aqua City. A crab walks everywhere, on the seabed too.
  // KO: 누가 헤엄치고 누가 걷나. SWIM = 다리가 아예 없음: 어디서나 떠다닌다(육지에선 어항 속). WATER_SWIM = 둘 다 되는 동물:
  //     문어는 육지에서 여덟 다리로 걷고(머리에 어항) 바닷속에선 헤엄친다. 펭귄·물개·거북도 육지에선 걷고 아쿠아시티에선 헤엄친다.
  //     게는 어디서나(바다 밑에서도) 걷는다.
  // JA: 誰が泳ぎ誰が歩くか。SWIM = 脚がまったくない：どこでも漂う（陸では金魚鉢の中）。WATER_SWIM = 両方できる動物：
  //     タコは陸では 8 本の腕で歩き（頭に金魚鉢）、海の中では泳ぐ。ペンギン・アザラシ・カメも陸では歩き、アクアシティでは泳ぐ。
  //     カニはどこでも（海底でも）歩く。
  //     On land nobody floats any more: fish, sharks and whales walk upright on their tail fins (the side fins are their
  //     arms), jellyfish step on their tentacles like the octopus, and the pufferfish rolls along.
  //     육지에서는 이제 아무도 떠다니지 않는다: 물고기·상어·고래는 꼬리지느러미로 서서 걷고(옆지느러미가 팔), 해파리는 문어처럼
  //     촉수로 걷고, 복어는 데굴데굴 굴러간다.
  //     陸ではもう誰も漂わない：魚・サメ・クジラは尾びれで立って歩き（胸びれが腕）、クラゲはタコのように触手で歩き、フグは転がる。
  const SWIM = new Set(['fish', 'shark', 'jellyfish', 'whale', 'pufferfish']);   // no legs: these swim whenever there is water
  const WATER_SWIM = ['octopus', 'penguin', 'seal', 'turtle', 'fish', 'shark', 'jellyfish', 'whale', 'pufferfish'];
  // Aquaffice in a land city: sea creatures wear a round fishbowl helmet. city.js tells us the theme (setCityTheme).
  let cityTheme = (() => { try { return localStorage.getItem('mw.cityTheme') || ''; } catch { return ''; } })();
  const setCityTheme = (id) => { cityTheme = id || ''; };
  // Zooffice mixes everyone (land animals, dinosaurs, sea creatures); its sea creatures (not the zoo penguin) wear bowls on land too.
  // Penguins and seals are at home in both: no fishbowl on land, and in Aqua City they swim along instead of walking.
  const AMPHI = ['penguin', 'seal'];
  const swims = (lk) => cityTheme === 'ocean' && WATER_SWIM.includes(lk.animal);
  const bowlOn = (lk) => cityTheme !== 'ocean' && !AMPHI.includes(lk.animal) && ((species === 'ocean' && SEA.includes(lk.animal)) || (species === 'zoo' && SEA.includes(lk.animal) && !ANIMALS.includes(lk.animal)));
  // The other way round: any land animal (cat, dog, zoo, dino — whatever is not a sea animal) out in Aqua City wears diving gear.
  const diveOn = (lk) => cityTheme === 'ocean' && !SEA.includes(lk.animal);
  const animalsFor = (sp) => (sp === 'dino' ? DINOS : sp === 'ocean' ? SEA : sp === 'zoo' ? ALL_ANIMALS : []);
  const SHIRTS = ['#6fa8dc', '#93c47d', '#e6a0c4', '#f6c26b', '#b4a7d6', '#76c7c0', '#e8846b', '#c9d26a'];
  const TIE = { npc: '#c9a227', claude: '#d97757', agy: '#3f74d6', codex: '#9aa3b5', opencode: '#5c6f66' };
  const NOSE = '#e88a9a';

  // 16×16 upper body, front view. Eyes are drawn separately (left 3,6 / right 11,6).
  const CAT = [
    '.oo..........oo.',
    '.ofo........ofo.',
    '.oifo.oooo.ofio.',
    '.offfoffffofffo.',
    'offfffqffqfffffo',
    'offpffffffffpffo',
    'offffffffffffffo',
    'offffffffffffffo',
    'offffwwnnwwffffo',
    '.offwwwwwwwwffo.',
    '..oowwwwwwwwoo..',
    '.osssswttwsssso.',
    'ossssssttsssssso',
    'ossssssttsssssso',
    'ossssssttsssssso',
    'ossssssttsssssso',
  ];
  // Folded ears (Scottish fold): only the top three rows change
  const FOLD = ['................', '.oo..........oo.', '.ofoo.oooo.oofo.'];

  // ── Sleeping poses (lounge) — one map per animal, side view with the head on the left, eyes shut.
  // Letters as in CAT/HEADS, plus P = paw / flipper colour. hx: columns of the head (it stays on the pillow while the
  // body breathes). fold: rows swapped in for folded-ear cats. spots: [row, col] pixels set to q for spotted coats
  // (Dalmatian, spotted seal). floor: tank creatures that lie on the sand instead of floating.
  const SLEEP = {
    cat: { hx: 10, rows: [
      '...o...o..................',
      '..oio.oio..ooooooooo......',
      '..offoffo.offqffqfffoo....',
      '.offffffooffffffffffffoo..',
      'offqfqfffoffffffffffffffo.',
      'offffffffoffffffffffffffo.',
      'ofooffoofoffffffffffpffffo',
      'offffnffofffffffffffppfffo',
      '.ofwwwwfoffffffffffffpfffo',
      'oqoowwoofffffffffffffffffo',
      'oqffqffqffqffqffqffqffffo.',
      '.oooooooooooooooooooooooo..'],
      fold: [[0, '..........................'], [1, '..oooooo...ooooooooo......'], [2, '.ooffffoo.offqffqfffoo....']] },
    dogFlop: { hx: 13, rows: [
      '......oooo..................o.',
      '....oofffffo...............ofo',
      '...offffffffo....oooooooooofo.',
      '..offfffffEEEoooofffffffffffo.',
      '.offoofffEEEEEfffffffffffffffo',
      'onwwfffffEEEEEffffffffffoofffo',
      'owwwwffffEEEEEfffffffffofffffo',
      '.owwwwfffoEEEofffffffffoffffo.',
      '..ooooooooooofffffffffffofffo.',
      '.oPPPPoPPPPoooooooooooooooPPPPo',
      '..oooo.oooo.............oooooo.'],
      spots: [[3, 20], [5, 17], [6, 27], [2, 7], [7, 15], [4, 24]] },
    dogUp: { hx: 12, rows: [
      '........oo..................o.',
      '.......oiio................ofo',
      '....oooiifo......oooooooooofo.',
      '..offffffffoooooofffffffffffo.',
      '.offoofffffffffffffffffffffffo',
      'onwwffffffoffffffffffffffoofffo',
      'owwwwfffffoffffffffffffofffffo',
      '.owwwwwwwoffffffffffffffoffffo.',
      '..ooooooooooofffffffffffofffo.',
      '.oPPPPoPPPPoooooooooooooooPPPPo',
      '..oooo.oooo.............oooooo.'] },
    rabbit: { hx: 8, rows: [
      '...ooooooooooo..........',
      '..ofiiiiiiiiifoo........',
      '..offffffffffffo.oooo...',
      '.offfoooooooooooofffoo..',
      '.offffffffffffffffffffo.',
      'offoofffffffffffffffffwo',
      'onpfffffffffffffffffwwwo',
      'owwfffffffffffffffffffwo',
      '.owwffffffffffffffffffffo',
      '..oowoofffffffoofffffffo.',
      '....ooooooooooooooooooo..'] },
    bear: { hx: 10, rows: [
      '...........oo........oo.......',
      '..........oPPo......oPPo......',
      '.ooo..ooo.offo......offo......',
      'ofifoofifooffoooooooofooooo...',
      'offffffffoffwwwwwwwwwwwwwffoo.',
      'offoofooffofwwwwwwwwwwwwwwwffo',
      'offffffffffwwwwwwwwwwwwwwwwffo',
      'offwwwwwfffwwwwwwwwwwwwwwwwffo',
      '.ofwnnwfffofwwwwwwwwwwwwwwffo.',
      '..owwwwooooffffffffffffffooo..',
      '...oooo...oooooooooooooooo....'] },
    panda: { hx: 10, rows: [
      '...........oo........oo.......',
      '..........oEEo......oEEo......',
      '.ooo..ooo.oEEo......oEEo......',
      'oEEEooEEEooEEoooooooEEoooo....',
      'offffffffoEEEfffffffEEEEEEoo..',
      'okkkfkkkfoEEffffffffffffEEEEo.',
      'okkkfkkkfffffffffffffffffffEEo',
      'offffffffffffffffffffffffffEEo',
      '.offnnffffofffffffffffffffEEo.',
      '..offffoooooffffffffffffffooo.',
      '...oooo...ooooooooooooooooo...'] },
    fox: { hx: 10, rows: [
      '..o...o.....................',
      '.oEo.oEo...oooooooooo.......',
      '.oiEooiEoooffffffffffoo.....',
      '.offffffffoffffffffffffo....',
      'offooffoofoffffffffffffffo..',
      'offffffffooffffffffffffffo..',
      '.oofffffoooooooooooooffffffo',
      'owwwoffffffffffffffffoffffo.',
      'owwwwoffffffffffffffffffoffo',
      'owwwwofffffffffffffffffffffo',
      '.owwwoffffffffffffffffffffo.',
      '..oooooooooooooooooooooooo..'] },
    raccoon: { hx: 10, rows: [
      '..oo..oo..................',
      '.oEEooEEo..ooooooooo......',
      '.owffffwo.offqffqfffoo....',
      '.offffffooffffffffffffoo..',
      'okkkkkkkfoffffffffffffffo.',
      'okookkookoffffffffffffffo.',
      'owwffwwfoffffffffffffffffo',
      'offwnwwfofffffffffffffffffo',
      '.owwwwwfofffffffffffffffffo',
      '..oooooqqqffqqqffqqqffqqffo',
      '.oqqqfffqqqfffqqqfffqqfoo..',
      '..oooooooooooooooooooooo...'] },
    penguin: { hx: 0, rows: [
      '....oooooo....',
      '...offffffo...',
      '..offffffffo..',
      '..offoofffffo.',
      '.obbffwwfffffo',
      '..oobwwwwffffo',
      '...owwwwwwfffo',
      '..ofwwwwwwwffo',
      '.offwwwwwwwwffo',
      '.ofwwwwwwwwwwfo',
      'offwwwwwwwwwwffo',
      'offwwwwwwwwwwffo',
      '.ofwwwwwwwwwwfo.',
      '.owwwwwwwwwwwwo.',
      '..owwwwwwwwwwo..',
      '...oooooooooo...',
      '..obbbo..obbbo..'] },
    seal: { hx: 12, rows: [
      '....oooooo........................',
      '..ooffffffoo......ooooooooooo.....',
      '.offffffffffoooooofffffffffffoo...',
      'offoofffffffffffffffffffffffffooo.',
      'offfffpffffffffffffffffffffffffoPo',
      'onwwwffffffffffffffffffffffffffoPPo',
      '.owwwwfffffffffffffffffffffffoPPo.',
      '..oowwwwwwwwwwwwwwwwwwwwwwwwoooo..',
      '....ooPPPo.oooooooooooooooo.......',
      '.....ooooo........................'],
      spots: [[2, 20], [3, 14], [4, 25], [5, 18], [3, 8]] },
    trex: { hx: 11, rows: [
      '.ooooooo...........................',
      'offqfqffo..........ooooooooo.......',
      'offfffffffo.....oooffqffqfffoo.....',
      'offoofffffffooooffffffffffffffooo..',
      'offffffffffffffffffffffffffffffffoo',
      'ofmmmmmmmfffoofffffffffffffffffooo.',
      'owwwwwwwwffofofffwwwwwwwwwwfffoo...',
      '.oooooooooooowooooooooooooooooo....'] },
    triceratops: { hx: 12, rows: [
      '......ooooo.........................',
      '.....oEqEqEo........................',
      '....oEEEEEEEo.......................',
      '...ioEEqEEqEo...ooooooooooooo.......',
      '..iiooEEEEEEoooofffffffffffffooo....',
      '.ii.offfffEEoffffffffffffffffffoo...',
      '..offoofffEEfffffffffffffffffffffoo.',
      'iofffffffffoffffffffffffffffffffffo',
      'iownffffffoofffwwwwwwwwwwwwfffoooo.',
      '.ooooooooo.oooooooooooooooooooo....'] },
    stegosaurus: { hx: 8, rows: [
      '...........oo..oo..oo..............',
      '..........oEEooEEooEEo.............',
      '.........oEEEoEEEoEEEEo............',
      '.....ooooEEEoEEEoEEEEoEoo..........',
      '...ooffffffffffffffffffffoo.....o.o',
      '..offooffffqffffqffffqfffffoooooioi',
      '.onffffffffffffffffffffffffffffffo.',
      '..owwwwffffwwwwwwwwwwwwffffffoooo..',
      '...oooooooooooooooooooooooooo......'] },
    brachiosaurus: { hx: 13, rows: [
      '..........ooooo...................',
      '........ooffffoo..................',
      '.......offffffffo.................',
      '......offfoooofffo................',
      '.....offfo....offfo...............',
      '..oooffo......offfoooooooooo......',
      '.offffffo......ofoffqffqffffoo....',
      'offoofffo......offfffffffffffffo..',
      'ofwwwnffo.....offffffffffffffffooo',
      '.owwwwwo.....offfffffffffffffffffo',
      '..ooooo......owwwwwwwwwwwwwffffoo.',
      '.............oooooooooooooooooo...'] },
    pterodactyl: { hx: 11, rows: [
      '............ooooooooooooo....',
      '......ooo..oEEEEEEEEEEEEEoo..',
      '.....oEEEooEEEEEEEEEEEEEEEEoo',
      '....oofffffoEEEEEEEEEEEEEEEEo',
      '.oooffoofffoEEEEEEEEEEEEEEEEo',
      'bbbbbffffffoffffffffffffEEEo.',
      '.ooobbffffoffwwwwwwwwwffooo..',
      '.....ooooooooooooooooooooo...'] },
    raptor: { hx: 13, rows: [
      '...ooooo....................',
      '..offqffoo.oooooooooooo.....',
      '.offffffffoooffqffqffqffoo..',
      'offoofffffffoffffffffffffffo',
      'offffffffffffoffffffffffffffo',
      'ommmmmmmfffffoffffffffffffffo',
      'owwwwwwwffffoffffffffffffffo.',
      '.oooooooofofqqfqqfqqfqqfqqfo.',
      '.......oqfqffqffqffqffqffqo..',
      '........oooooooooooooooooo...'] },
    // ── In the tank (bottom-dwellers rest on the sand, swimmers float)
    octopus: { floor: true, rows: [
      '.......oooooo.......',
      '.....ooffffffoo.....',
      '....offqffffqffo....',
      '...offffffffffffo...',
      '...offffffffffffo...',
      '...offoofffooffffo..',
      '...ofpffffffffpffo..',
      '....offffffffffo....',
      '..ooffoffoffoffoo...',
      '.offoffoffoffoffoo..',
      'ofpo.ofo.ofo.ofo.opfo',
      'oo...oo...oo..oo..oo'] },
    fish: { rows: [
      '......ooo........',
      '....ooEEEoo......',
      '..ooffqwqffoo..oo',
      '.offffqwqffffooEo',
      'ofoofqwqffffffEEo',
      'onffffqwqffffooEo',
      '.ooffqwqffffo..oo',
      '...oooEEooo......',
      '.....ooo.........'] },
    shark: { floor: true, rows: [
      '.............oo.............',
      '............offo............',
      '.......oooooofffooooooo...oo',
      '....ooffffffffffffffffooooffo',
      '..offoofffoqoqoffffffffffffo.',
      '.offffffffffffffffffffffffo..',
      'owwwwwwwwwwwwwwwwwwwwwffoffo.',
      '.oooooowwwwwwwwwwwwwoooo.oo..',
      '.......oooooooooooooo........'] },
    crab: { floor: true, rows: [
      '.ooo..............ooo.',
      'offfo............offfo',
      'of.ffo..........offo.fo',
      '.offfo..oooooo..offfo.',
      '..ooo.ooffffffoo.ooo..',
      '.....offooffooffo.....',
      '....ofpffffffffpfo....',
      '...offffffmmffffffo...',
      '..ooooooooooooooooooo.',
      '.ofo.ofo.....ofo.ofo..'] },
    jellyfish: { rows: [
      '....oooooooo....',
      '..ooiiffffffoo..',
      '.oiiffffffffffo.',
      '.oiffffffffffffo',
      'offoofffffoofffo',
      'ofpffffffffffpfo',
      'oqqqqqqqqqqqqqqo',
      '.oqo.oqooqo.oqo.',
      '..q..q.qq.q..q..',
      '...q.q.qq.q.q...',
      '..q..q.qq.q..q..',
      '...q..q..q..q...'] },
    turtle: { floor: true, rows: [
      '..........oooooooooo.......',
      '........ooEEqEEEqEEEoo.....',
      '.......oEqqEEqqEEqqEEEo....',
      '.ooooo.oEEEqEEEEqEEEqEEo...',
      'offfffooEEEEEEEEEEEEEEEEo..',
      'ofoofffoooooooooooooooooo..',
      '.offfffoffffffffffffffffffo',
      '..ooooPPoooooooooooooPPPoo.',
      '.....oooo...........ooo....'] },
    whale: { rows: [
      '..........................oo',
      '....oooooooooooo.........oPo',
      '..ooffffffffffffoooo....oPo.',
      '.offffffffffffffffffoooofo..',
      'offoofffffffffffffffffffo...',
      'offffffffffffffffffffffo....',
      'owwqwwqwwqwwqwwffffffoo.....',
      '.owqwwqwwqwwqwwwwoooo.......',
      '..oooooooooooooooo..........'] },
    pufferfish: { rows: [
      '...o..o..o.....',
      '....oooooooo...',
      '..ooffqffqffoo.',
      'o.offffffffffo.',
      '.offoofffoofffo',
      'oofffffffffffoo',
      '.ofpwwwwwwwpfo.',
      'o.owwwwwwwwwo.o',
      '...ooooooooo...'] },
  };
  // Water creatures sleep in a little aquarium instead of on the sofa (seal and penguin keep the sofa).
  const TANK = new Set(['octopus', 'fish', 'shark', 'crab', 'jellyfish', 'turtle', 'whale', 'pufferfish']);
  function sleepMap(lk) {
    const key = lk.animal === 'dog' ? (lk.head === 'dogUp' ? 'dogUp' : 'dogFlop') : lk.animal;
    const M = SLEEP[key] || SLEEP.cat;
    const rows = M.rows.slice();
    const set = (r, c, str) => { if (rows[r]) rows[r] = rows[r].slice(0, c) + str + rows[r].slice(c + str.length); };
    if (lk.fold && M.fold) M.fold.forEach(([r, str]) => (rows[r] = str));
    if (lk.fur.mark === 'spots' && M.spots) M.spots.forEach(([r, c]) => { if ('fE'.includes(rows[r]?.[c])) set(r, c, 'q'); });
    return { M, rows, w: Math.max(...rows.map((r) => r.length)), h: rows.length };
  }
  const sleepPal = (lk) => Object.assign(catPal(lk), { P: lk.fur.paw || (lk.fur.w === '#3a3a45' ? lk.fur.f : lk.fur.w) });

  function hash(s) {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // A look is fixed by a hash of its id (animal, fur, ears, shirt); office.json may set `fur`, `outfit` and (zoo) `animal`.
  // lk.animal = cat | dog | rabbit | …, lk.head = which head map (HEADS) to draw, lk.furKey = coat name (for labels).
  function look(id, kind, o) {
    const h = hash(id);
    o = o || {};
    let animal = species === 'dog' ? 'dog' : 'cat';
    if (species === 'zoo') animal = ALL_ANIMALS.includes(o.animal) ? o.animal : ALL_ANIMALS[hash(id + '#zoo') % ALL_ANIMALS.length];
    else if (species === 'dino' || species === 'ocean') {
      const list = animalsFor(species);
      animal = list.includes(o.animal) ? o.animal : list[hash(id + '#' + species) % list.length];
    }
    let furKey = FUR_KEYS[h % FUR_KEYS.length], fur = FUR[furKey], head = 'cat';
    if (animal === 'dog') { furKey = DOG_KEYS[(h >>> 3) % DOG_KEYS.length]; fur = DOG[furKey]; head = fur.ears === 'up' ? 'dogUp' : 'dogFlop'; }
    else if (animal !== 'cat') { const coats = ZOO[animal]; fur = coats[(h >>> 3) % coats.length]; furKey = animal; head = animal; }
    const lk = {
      animal, head, furKey, fur,
      fold: animal === 'cat' && ((h >>> 4) % 5) === 0,
      // face variations (stable per id): taller head (lift 1–2 rows), tall ear tips, oval eyes, wide/small muzzle
      lift: 1 + ((h >>> 11) & 1),
      tips: animal === 'cat' && ((h >>> 13) % 3) === 0,
      oval: ((h >>> 15) % 3) === 0 && !fur.k && animal !== 'dog' && !HEADS[head]?.noOval,   // no oval eyes inside a mask or under dog brows
      muzzle: animal === 'cat' ? (h >>> 17) % 3 : 0,
      shirt: kind === 'shell' ? '#8b8f99' : SHIRTS[(h >>> 7) % SHIRTS.length],
      tie: TIE[kind] || null,
    };
    // office.json `fur`: a cat coat for cats, a dog coat (shiba, beagle, …) for dogs
    if (animal === 'cat' && FUR[o.fur]) { lk.furKey = o.fur; lk.fur = FUR[o.fur]; }
    if (animal === 'dog' && DOG[o.fur]) { lk.furKey = o.fur; lk.fur = DOG[o.fur]; lk.head = DOG[o.fur].ears === 'up' ? 'dogUp' : 'dogFlop'; }
    lk.dark = !!lk.fur.dark || ['tuxedo', 'black'].includes(lk.furKey);
    if (WEAR[o.outfit]) {
      lk.outfit = o.outfit;
      const w = WEAR[o.outfit];
      if (w.shirt) lk.shirt = w.shirt;
      if (w.tie !== undefined) lk.tie = w.tie;
    }
    return lk;
  }
  const WEAR = {
    postman: { shirt: '#2f4a7a', tie: null }, boss: { shirt: '#2b2f45', tie: '#c0392b' }, trader: { shirt: '#3a3e4c', tie: '#3f9b4a' },
    guard: { shirt: '#f2c14e', tie: null }, builder: {}, editor: { shirt: '#f4f4f4' }, reporter: { shirt: '#c4a36a', tie: null },
    keeper: { shirt: '#cfe6ee', tie: null }, labcoat: { shirt: '#f4f4f4' }, artist: { shirt: '#6f8fb8', tie: null }, student: {}, coder: { shirt: '#4a4f63', tie: null },
    gamer: {}, soldier: { shirt: '#5a7a3a', tie: null }, explorer: { shirt: '#d9c7a3', tie: null },
    captain: { shirt: '#1f2f52', tie: null }, pirate: {}, crown: {}, scarf: {}, pearls: {}, snorkel: {},
  };
  const OUTFITS = Object.keys(WEAR);
  function drawOutfit(ctx, x, y, lk, headOnly, lift = 0) {
    const w = lk.outfit;
    if (!w) return;
    const P = (dx, dy, c, ww = 1, hh = 1) => px(ctx, x + dx, y + dy, c, ww, hh);
    const HD = HEADS[lk.head] || {};
    // rabbits: hats sit lower, between the long ears; brachiosaurus: higher, on the small head atop the (desk-only) long neck
    const drop = (HD.hatDrop || 0) + (HD.hatDy || 0) - (lift && HD.neck ? HD.neck.n : 0);
    const H = (dx, dy, c, ww = 1, hh = 1) => HD.noHat ? 0 : px(ctx, x + dx, y - lift + drop + dy, c, ww, hh);   // hats follow the lifted head top
    const gold = '#f2c14e', ink = '#14151c';
    // ── Hats (between the ears, columns 4–11, rows -1–3)
    const cap = (top, band, brim, badge) => { H(5, -1, shade(top, 0.7), 6); H(4, 0, top, 8, 3); H(4, 2, band, 8); H(3, 3, brim, 10); if (badge) H(7, 0, badge, 2, 2); };
    const phones = (c) => { H(3, 3, ink, 10); H(-1, 5, c, 2, 4); H(15, 5, c, 2, 4); };
    if (w === 'postman') cap('#2f4a7a', '#c0392b', ink, gold);
    else if (w === 'guard') cap('#1f2430', gold, ink, '#d8d8d8');
    else if (w === 'builder') { H(5, 0, gold, 6); H(4, 1, gold, 8, 2); H(7, 0, '#fff3c0', 2, 3); H(3, 3, '#d9a436', 10); }
    else if (w === 'soldier') { H(5, 0, '#5a7a3a', 6); H(4, 1, '#5a7a3a', 8, 2); H(6, 1, '#4a6630', 2); H(9, 2, '#4a6630', 2); H(3, 3, '#4a6630', 10); }
    else if (w === 'editor') { H(4, 2, '#57b860', 8); H(3, 3, '#3f9b4a', 10); H(3, 4, '#3f9b4a80', 10); }            // green editor visor
    else if (w === 'reporter') { H(5, 0, '#6b4a2e', 6, 2); H(5, 2, ink, 6); H(3, 3, '#8a5a34', 10); }               // fedora
    else if (w === 'explorer') { H(5, 0, '#d9c7a3', 6, 2); H(5, 2, '#8a5a34', 6); H(2, 3, '#c4b089', 12); }
    else if (w === 'artist') { H(5, 0, '#c0392b', 7); H(4, 1, '#c0392b', 8, 2); H(8, -1, '#c0392b'); H(3, 2, '#a52f24', 3); }   // beret
    else if (w === 'student') { H(3, 1, ink, 10); H(5, 2, ink, 6); H(12, 1, gold, 1, 3); }                           // mortarboard and tassel
    else if (w === 'labcoat' || w === 'keeper') { H(3, 4, ink, 10); H(4, 4, '#7fd1ff', 3); H(9, 4, '#7fd1ff', 3); }                    // goggles pushed up
    else if (w === 'coder') phones('#5d6274');
    else if (w === 'gamer') { phones('#e0503a'); H(13, 9, ink, 2); H(12, 9, '#e0503a'); }                           // headset mic
    else if (w === 'captain') { cap('#f4f4f4', '#1f2f52', ink, gold); }
    else if (w === 'pirate') { H(4, 0, '#c0392b', 8, 3); H(3, 2, '#a52f24', 10); H(5, 1, '#f4f4f4'); H(9, 0, '#f4f4f4'); H(12, 3, '#c0392b', 2, 2); }   // spotted bandana with a knot
    else if (w === 'crown') { H(4, 1, gold, 8, 2); H(4, 0, gold); H(7, -1, gold, 2, 2); H(11, 0, gold); H(5, 2, '#e0503a'); H(10, 2, '#3f74d6'); H(4, 3, '#d9a436', 8); }
    else if (w === 'snorkel') { H(2, 5, ink, 12, 4); H(3, 6, '#7fd1ff', 4, 2); H(9, 6, '#7fd1ff', 4, 2); H(14, 0, '#ffb347', 2, 8); H(13, 0, '#ffb347', 2, 1); }   // mask and tube
    // Round the neck (row 11): fits every body, clothes or not.
    if (!headOnly) {
      if (w === 'scarf') { P(3, 11, '#e0503a', 10); P(4, 10, '#c0392b', 8); P(10, 12, '#e0503a', 2, 3); P(10, 14, '#f4efe6', 2); }
      else if (w === 'pearls') { for (let i = 0; i < 5; i++) P(3 + i * 2, 11, '#fff6f0'); P(4, 11, '#e8d8d0'); P(12, 11, '#fff6f0'); P(7, 12, '#fff6f0', 2); }
      else if (w === 'captain' && !HD.noClothes) { P(4, 12, gold, 1, 3); P(11, 12, gold, 1, 3); P(6, 12, gold); P(9, 12, gold); }
    }
    if (headOnly || HD.noClothes) return;
    // ── Clothes (body rows 11–15)
    const buttons = (c) => { for (const yy of [12, 14]) { P(6, yy, c); P(9, yy, c); } };
    if (w === 'postman') { for (let i = 0; i < 5; i++) P(3 + i * 2, 11 + i, '#8a5a34', 2); buttons(gold); P(1, 12, '#1d2f52', 1, 4); P(14, 12, '#1d2f52', 1, 4); }
    else if (w === 'boss' || w === 'trader') { P(4, 12, shade(lk.shirt, 1.5), 1, 3); P(11, 12, shade(lk.shirt, 1.5), 1, 3); P(11, 13, gold); }   // lapels and gold pin
    else if (w === 'guard') { P(1, 13, '#d8d8d8', 14); P(5, 12, '#d8d8d8', 1, 4); P(10, 12, '#d8d8d8', 1, 4); }         // hi-vis stripes
    else if (w === 'builder') { P(5, 12, '#e0503a', 1, 4); P(10, 12, '#e0503a', 1, 4); }                               // overalls
    else if (w === 'editor') { P(4, 12, '#6b4a2e', 1, 4); P(11, 12, '#6b4a2e', 1, 4); }                                // suspenders
    else if (w === 'reporter') { P(4, 12, '#a88a52', 1, 4); P(11, 12, '#a88a52', 1, 4); P(10, 12, '#f7f5f2', 3, 2); P(11, 12, '#e0503a'); }   // coat collar and press badge
    else if (w === 'labcoat') { P(5, 12, '#d8d8d8', 1, 4); P(10, 12, '#d8d8d8', 1, 4); P(11, 13, '#3f74d6', 2); }       // coat front and pen
    else if (w === 'keeper') { P(5, 12, '#9cc3cf', 1, 4); P(10, 12, '#9cc3cf', 1, 4); P(11, 12, '#8a5a34', 3, 4); P(12, 13, '#f7f5f2', 1, 2); }   // coat front and clipboard
    else if (w === 'artist') { P(3, 13, '#ffe14a'); P(11, 12, '#e0503a'); P(6, 14, '#4fe08a'); P(12, 14, '#f4efe6'); }  // paint splashes
    else if (w === 'coder') { P(6, 12, '#d8d8d8', 1, 2); P(9, 12, '#d8d8d8', 1, 2); P(5, 14, shade(lk.shirt, 0.8), 6, 2); }   // hoodie strings and pocket
    else if (w === 'soldier') { P(3, 12, '#4a6630', 2, 2); P(10, 13, '#4a6630', 3, 2); P(6, 14, '#6b8a45', 2); buttons('#3a4a22'); }
    else if (w === 'explorer') { P(4, 12, '#8a5a34', 3, 2); P(9, 12, '#8a5a34', 3, 2); for (let i = 0; i < 5; i++) P(11 - i * 2, 11 + i, '#6b4a2e', 2); }   // pockets and bag strap
  }
  function px(ctx, x, y, c, w = 1, h = 1) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
  }

  function drawMap(ctx, rows, pal, ox, oy) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row[c]];
        if (col) px(ctx, ox + c, oy + r, col);
      }
    }
  }

  // ── Other animals' heads / 다른 동물의 머리 / ほかの動物の頭
  // EN: Rows 0–10 of the 16-wide upper body (rows 11–15, the shirt, are shared with the cat). Keys as in CAT, plus
  //     E ear / ear flap, k eye patch or mask, b beak. liftAt / face: where the plain `face` rows go when lk.lift makes the
  //     head taller (rows from liftAt down stay put, so eyes and outfits line up). tall: extra ear rows on the desk
  //     (the 16×11 status-bar head leaves them out). eyes: x of the two eyes. hatDrop: hats sit this much lower.
  // KO: 폭 16 상반신의 0–10행(셔츠인 11–15행은 고양이와 같다). 글자는 CAT 과 같고 E 귀·늘어진 귀, k 눈 반점·가면, b 부리가 더 있다.
  //     liftAt·face: lk.lift 로 머리를 키울 때 face 행을 넣는 자리(liftAt 아래는 그대로라 눈·옷이 맞는다). tall: 책상에서만 더 긴 귀
  //     (16×11 상태 막대 머리에는 없음). eyes: 두 눈의 x. hatDrop: 모자를 이만큼 낮게.
  // JA: 幅 16 の上半身の 0–10 行目（シャツの 11–15 行目は猫と共通）。文字は CAT と同じで、E 耳・垂れ耳、k 目の模様・マスク、b くちばしが加わる。
  //     liftAt・face: lk.lift で頭を高くする時に face 行を入れる位置（liftAt から下は動かないので目と服が合う）。tall: 机の上だけ長い耳
  //     （16×11 のステータスバーの頭にはない）。eyes: 両目の x。hatDrop: 帽子をこれだけ下げる。
  const HEADS = {
    cat: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11] },
    dogUp: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.oo..........oo.',
      '.oio........oio.',
      'oiifo.oooo.ofiio',
      'oiiffoffffoffiio',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffwwwwwwffffo',
      'offwwwnnnnwwwffo',
      '.owwwwwnnwwwwwo.',
      '..oowwowwowwoo..'] },
    dogFlop: { liftAt: 4, face: 'oEEffffffffffEEo', eyes: [4, 10], rows: [
      '....oooooooo....',
      '..ooffffffffoo..',
      '.oEEffffffffEEo.',
      'oEEffffffffffEEo',
      'oEEffffffffffEEo',
      'oEEffffffffffEEo',
      'oEEffffffffffEEo',
      'oEEfffwwwwfffEEo',
      'oEEffwnnnnwffEEo',
      '.oEofwwnnwwfoEo.',
      '..o.owowwowo.o..'] },
    rabbit: { liftAt: 5, face: '.offffffffffffo.', eyes: [3, 11], hatDrop: 1, tall: { at: 1, n: 3 }, rows: [
      '....oo....oo....',
      '...ofio..oifo...',
      '...ofio..oifo...',
      '...ofio..oifo...',
      '..oofiooooifoo..',
      '.offffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpffwwnnwwffpfo',
      '.offwwwwwwwwffo.',
      '..oowwowwowwoo..'] },
    bear: { liftAt: 3, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.ooo........ooo.',
      'ofifo......ofifo',
      'ofiifoooooofiifo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offfffwwwwfffffo',
      'offffwnnnnwffffo',
      '.offfwowwowfffo.',
      '..oofwwwwwwfoo..'] },
    panda: { liftAt: 3, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.ooo........ooo.',
      'oEEEo......oEEEo',
      'oEEEEooooooEEEEo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offkkffffffkkffo',
      'ofkkkffffffkkkfo',
      'ofkkkffffffkkkfo',
      'offkkffnnffkkffo',
      '.offffffffffffo.',
      '..ooffffffffoo..'] },
    fox: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      'oo............oo',
      'oEo..........oEo',
      'ofio........oifo',
      'ofiio.oooo.oiifo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'owwffffffffffwwo',
      'owwwwwwnnwwwwwwo',
      '.owwwwwwwwwwwwo.',
      '..oowwwwwwwwoo..'] },
    penguin: { liftAt: 3, face: '.offffffffffffo.', eyes: [3, 11], rows: [
      '................',
      '....oooooooo....',
      '..ooffffffffoo..',
      '.offffffffffffo.',
      'offfwwwffwwwfffo',
      'offwwwwwwwwwwffo',
      'ofwwwwwwwwwwwwfo',
      'ofwwwwwwwwwwwwfo',
      'ofwpwwbbbbwwpwfo',
      '.ofwwwwbbwwwwfo.',
      '..oofwwwwwwfoo..'] },
    raccoon: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.oo..........oo.',
      'owEo........oEwo',
      'owEfo.oooo.ofEwo',
      '.offfoffffofffo.',
      'offwwffffffwwffo',
      'ofkkkkffffkkkkfo',
      'okkkkkkffkkkkkko',
      'ofkkkkwwwwkkkkfo',
      'offfwwwnnwwwfffo',
      '.offwwwwwwwwffo.',
      '..oowwwwwwwwoo..'] },
    // ── Dinoffice ── (m = mouth, i = teeth / horns)
    trex: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '................',
      '...oooooooooo...',
      '..offqffffqffo..',
      '.offffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offnffffffffnffo',
      'ofmimimimimimifo',
      '.offwwwwwwwwffo.'] },
    triceratops: { liftAt: 5, face: 'oEoffffffffffoEo', eyes: [3, 11], noOval: true, rows: [
      '.oooooooooooooo.',
      'oEqEiEEEEEEiEqEo',
      'oEEEiEEqqEEiEEEo',
      'oEEoiooooooioEEo',
      'oEofiffffffifoEo',
      'oEoffffffffffoEo',
      '.ooffffffffffoo.',
      '..offffffffffo..',
      '..ofwwwiiwwwfo..',
      '..owwwwnnwwwwo..',
      '...oowwwwwwoo...'] },
    stegosaurus: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], hatDrop: 2, rows: [
      '.......oo.......',
      '...o..oEEo..o...',
      '..oEo.oEEo.oEo..',
      '..oEEooEEooEEo..',
      '.oooooooooooooo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offpffwwwwffpffo',
      '.offwwwwwwwwffo.',
      '..oowwowwowwoo..'] },
    brachiosaurus: { liftAt: 2, face: '..offffffffffo..', eyes: [4, 10], eyeDy: -3, hatDy: -2, neck: { at: 8, n: 3 }, rows: [
      '.....oooooo.....',
      '....offqqffo....',
      '..ooffffffffoo..',
      '.offffffffffffo.',
      '.offffffffffffo.',
      '.ofpffwwwwffpfo.',
      '..owwwwnnwwwwo..',
      '...oowwwwwwoo...',
      '.....offffo.....',
      '.....offffo.....',
      '....offffffo....'] },
    pterodactyl: { liftAt: 4, face: 'oEEoffffffffoEEo', eyes: [5, 9], rows: [
      '.......oo.......',
      '......oEEo......',
      '......oEEo......',
      '.o..oooooooo..o.',
      'oEo.offffffo.oEo',
      'oEEoffffffffoEEo',
      'oEEoffffffffoEEo',
      'oEEoffffffffoEEo',
      'oEEEoobbbbooEEEo',
      '.oEEEobbbboEEEo.',
      '..ooooobbooooo..'] },
    raptor: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '......o..o......',
      '.....oqooqo.....',
      '...ooqqffqqoo...',
      '..offqffffqffo..',
      '.offqffffffqffo.',
      'offqffffffffqffo',
      'offffffffffffffo',
      'offffffffffffffo',
      '.offfwwwwwwfffo.',
      '.ofwmimimimiwfo.',
      '..oowwwwwwwwoo..'] },
    // ── Aquaffice ──
    octopus: { liftAt: 3, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '....oooooooo....',
      '..ooffffffffoo..',
      '.offfqffffqfffo.',
      'offffffffffffffo',
      'offqfffffffffqfo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpffffnnffffpfo',
      'offffffffffffffo',
      'ofofofoffofofofo'] },
    fish: { liftAt: 4, face: 'ofqwqffffffqwqfo', eyes: [5, 9], noOval: true, rows: [
      '.......oo.......',
      '......oEEo......',
      '.....oEEEEo.....',
      '..ooffffffffoo..',
      '.oqwqffffffqwqo.',
      'ofqwqffffffqwqfo',
      'ofqwqffffffqwqfo',
      'ofqwqffffffqwqfo',
      'ofqwqffnnffqwqfo',
      '.oqwqffffffqwqo.',
      '..ooffffffffoo..'] },
    shark: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], noOval: true, rows: [
      '.......oo.......',
      '......offo......',
      '.....offffo.....',
      '..oooffffffooo..',
      '.offffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'oqffffffffffffqo',
      'oqwwwwwwwwwwwwqo',
      '.owmimimimimiwo.',
      '..oowwwwwwwwoo..'] },
    crab: { liftAt: 7, face: '.offffffffffffo.', eyes: [5, 9], eyeDy: -1, noHat: true, noOval: true, rows: [
      '.ooo........ooo.',
      'offfo......offfo',
      'of..o......o..fo',
      'offfo......offfo',
      '.ofo.oo..oo.ofo.',
      '.ofooffooffoofo.',
      '..ooffffffffoo..',
      '.offffffffffffo.',
      'ofpffffffffffpfo',
      '.offfffmmfffffo.',
      '..oooooooooooo..'] },
    jellyfish: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], noClothes: true, rows: [
      '....oooooooo....',
      '..ooiiffffffoo..',
      '.oiiffffffffffo.',
      '.oifffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpffffmmffffpfo',
      'oqqqqqqqqqqqqqqo',
      '.oqo.oqooqo.oqo.'],
      body: [
      '..q..q.qq.q..q..',
      '..q.q..qq..q.q..',
      '...q.q.qq.q.q...',
      '..q..q.qq.q..q..',
      '..q.q..qq..q.q..'] },
    seal: { liftAt: 4, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '................',
      '....oooooooo....',
      '..ooffffffffoo..',
      '.offffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpfwwwnnwwwfpfo',
      '.offwqwwwwqwffo.',
      '..oofwwwwwwfoo..'] },
    turtle: { liftAt: 6, face: '..offffffffffo..', eyes: [3, 11], hatDrop: 1, rows: [
      '...oooooooooo...',
      '..oEEqEEEEqEEo..',
      '.oEqqEEqqEEqqEo.',
      'oEEooooooooooEEo',
      'oEoffffffffffoEo',
      'oooffffffffffooo',
      '..offffffffffo..',
      '..offffffffffo..',
      '..ofpfwwwwfpfo..',
      '...offwmmwffo...',
      '....oooffooo....'] },
    whale: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.....i.ii.i.....',
      '......iiii......',
      '.......ii.......',
      '...oooooooooo...',
      '.offffffffffffo.',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpffffffffffpfo',
      'owwqwwqwwqwwqwwo',
      '.owqwwqwwqwwqwo.'] },
    pufferfish: { liftAt: 4, face: '.offffffffffffo.', eyes: [3, 11], rows: [
      '.o.....oo.....o.',
      '..o.oooooooo.o..',
      '...offffffffo...',
      'o.offqffffqffo.o',
      '.offffffffffffo.',
      'ooffffffffffffoo',
      '.offffffffffffo.',
      'ooffffffffffffoo',
      '.ofpwwwnnwwwpfo.',
      'o.owwwwwwwwwwo.o',
      '..o.oooooooo.o..'] },
  };
  // Face markings for dogs: brows (Shiba dots), blaze (white stripe down the middle), spots (Dalmatian)
  function marked(rows, mark, faceRow) {
    const set = (r, c, ch) => { if (rows[r] && 'fE'.includes(rows[r][c])) rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1); };
    if (mark === 'brows') { set(4, 4, 'q'); set(4, 11, 'q'); }
    if (mark === 'blaze') for (let r = 1; r <= 7; r++) { set(r, 7, 'q'); set(r, 8, 'q'); }
    if (mark === 'spots') for (const [r, c] of [[2, 10], [4, 4], [6, 12]]) set(r, c, 'q');
    if (mark === 'blaze' && faceRow) faceRow = faceRow.slice(0, 7) + 'qq' + faceRow.slice(9);
    return { rows, faceRow };
  }
  // Head rows for any animal. compact = the 16×11 status-bar head (no lift, no tall ears). Returns {rows, top}:
  // rows[top] is head row 0, so drawing at y - top keeps row 0 at y.
  function headRows(lk, compact) {
    if (lk.head === 'cat') {
      if (compact) return { rows: (lk.fold ? FOLD.concat(CAT.slice(3)) : CAT).slice(0, 11), top: 0 };
      return { rows: catRows(lk).slice(0, -5), top: catTop(lk) };
    }
    const H = HEADS[lk.head];
    let { rows, faceRow } = marked(H.rows.slice(), lk.fur.mark, H.face);
    if (compact) return { rows, top: 0 };
    const lift = lk.lift || 0;
    rows = rows.slice(0, H.liftAt).concat(Array(lift).fill(faceRow), rows.slice(H.liftAt));
    let top = lift;
    if (H.neck) { const at = H.neck.at + (H.liftAt <= H.neck.at ? lift : 0); rows = rows.slice(0, at).concat(Array(H.neck.n).fill(rows[at]), rows.slice(at)); top += H.neck.n; }
    if (H.tall) { rows = rows.slice(0, H.tall.at).concat(Array(H.tall.n).fill(rows[H.tall.at]), rows.slice(H.tall.at)); top += H.tall.n; }
    return { rows, top };
  }

  // ── Sea animals keep their own bodies (no shirt-and-legs torso under a fish head): tentacles, fins and flukes, a crab's
  //    shell and side legs, a turtle's shell, flippers, a penguin's wings and orange feet. A small tie stays in the middle
  //    (its colour tells the program: Claude Code / agy / …). `limbs: false` = the roamer draws no separate arms or legs.
  const SEA_BODY = {"octopus": ["..offffttffffo..", ".offoffttffoffo.", "offoofoffofooffo", "ofo.ofo..ofo.ofo", ".o...o....o...o."], "fish": ["...offfttfffo...", "oEEoffffffffoEEo", ".oEoqwffffwqoEo.", "..o.offffffo.o..", "...oEEEooEEEo..."], "shark": ["..offwwttwwffo..", "offoffwwwwffoffo", "ofo.ofwwwwfo.ofo", ".o...offffo...o.", "..offo.oo.offo.."], "crab": ["o.offffttffffo.o", ".oofwwwwwwwwfoo.", "o.ofwwwwwwwwfo.o", ".oo.offffffo.oo.", "o...oo....oo...o"], "whale": [".offfwwttwwfffo.", "offfwqwwwwqwfffo", "offfwwwwwwwwfffo", ".offfwwwwwwfffo.", "..offo....offo.."], "pufferfish": ["o.offwwttwwffo.o", ".offwwwwwwwwffo.", "ooffwwwwwwwwffoo", "..offwwwwwwffo..", ".o.oooqooqooo.o."], "turtle": [".oqqqqqttqqqqqo.", "offqEqwwwwqEqffo", "offqqEwwwwEqqffo", ".oooqqwwwwqqooo.", "..off.oooo.ffo.."], "seal": ["..offfwttwfffo..", ".offffwwwwffffo.", "offoffwwwwffoffo", "oqo.offffffo.oqo", "....oqqooqqo...."], "penguin": ["..offwwttwwffo..", ".offwwwwwwwwffo.", "offowwwwwwwwoffo", "ofo.owwwwwwo.ofo", "....obbo.obbo..."]};
  // Dinosaurs the same way: pale belly, short arms and thick legs (T-rex, raptor), four stout feet (triceratops, stegosaurus
  // with its plates, brachiosaurus), folded wings (pterodactyl).
  const DINO_BODY = {"trex": ["..offwwttwwffo..", ".offfwwwwwwfffo.", "ofoofwwwwwwfoofo", ".o.offfwwfffo.o.", "...offo..offo..."], "raptor": ["..offwwttwwffo..", "ofoffwwwwwwffofo", ".oooffwwwwffooo.", "...offfwwfffo...", "..ooffo..offoo.."], "triceratops": [".offfwwttwwfffo.", "offffwwwwwwffffo", "offffwwwwwwffffo", "offoofwwwwfooffo", ".oo..oo..oo..oo."], "stegosaurus": ["oEoffwwttwwffoEo", ".offfwwwwwwfffo.", "oEoffwwwwwwffoEo", ".offoffwwffoffo.", ".oo..oo..oo..oo."], "brachiosaurus": ["...offfttfffo...", ".offfffwwfffffo.", "offffffwwffffffo", "offfoffffffofffo", ".oo..oo..oo..oo."], "pterodactyl": [".oEoffwttwffoEo.", "oEEoffwwwwffoEEo", "oEoofwwwwwwfooEo", ".o..offwwffo..o.", "....ofo..ofo...."]};
  for (const [B, land] of [[SEA_BODY, false], [DINO_BODY, true]]) for (const k in B) if (HEADS[k]) Object.assign(HEADS[k], { body: B[k], limbs: false, noClothes: true, land });
  if (HEADS.jellyfish) HEADS.jellyfish.limbs = false;
  // Walking: two extra frames of the same body. Octopus and crab step with alternating arms / legs; the others lift
  // one foot at a time (the bottom row loses its left or right half). bodyPhase (0 stand, 1, 2) is set by drawRoamer.
  const STEP = {
    octopus: [['..offffttffffo..', '.offoffttffoffo.', 'offoofoffofooffo', 'ofo.ofo..ofo.ofo', 'o....o....o....o'],
              ['..offffttffffo..', '.offoffttffoffo.', 'offoofoffofooffo', '.ofo.fo..of.ofo.', '..o...o..o...o..']],
    crab: [['o.offffttffffo.o', '.oofwwwwwwwwfoo.', 'o.ofwwwwwwwwfo.o', '.oo.offffffo.oo.', '.o..oo....oo..o.'],
           ['.o.offfttfffo.o.', 'o.ofwwwwwwwwfo.o', '.oofwwwwwwwwfoo.', 'o.o.offffffo.o.o', 'o...o......o...o']],
  };
  for (const k of Object.keys(DINO_BODY).concat(['penguin', 'turtle', 'fish', 'shark', 'whale'])) {
    const B = HEADS[k].body, last = B[4];
    STEP[k] = [B.slice(0, 4).concat('........' + last.slice(8)), B.slice(0, 4).concat(last.slice(0, 8) + '........')];
  }
  { const J = HEADS.jellyfish.body; if (J) STEP.jellyfish = [J, J.slice(1).concat([J[0]])]; }   // tentacles stepping
  let bodyPhase = 0;
  // A jacket cut to each of those bodies: worn open over the trunk (the widest run of each body row around the middle),
  // three pixels in from each side at the shoulders, narrowing to the hem; fins, wings and legs stay outside it.
  // Returns [[dx, row, kind]] with kind 0 = cloth, 1 = lapel / front edge, 2 = hem shadow. Built once per animal.
  const COATS = {};
  function coatOf(head) {
    if (COATS[head]) return COATS[head];
    const B = HEADS[head].body, out = [];
    [3, 3, 2].forEach((k, r) => {
      const row = B[r];
      let a = 7, b = 8;
      while (a > 0 && row[a - 1] !== '.') a--;
      while (b < 15 && row[b + 1] !== '.') b++;
      for (let i = 1; i <= k; i++) {
        if (a + i >= 6 || b - i <= 9) break;                      // keep the front open around the tie
        out.push([a + i, r, i === k ? 1 : r === 2 ? 2 : 0], [b - i, r, i === k ? 1 : r === 2 ? 2 : 0]);
      }
    });
    return (COATS[head] = out);
  }
  function drawCoat(ctx, x, y, lk) {
    const w = WEAR[lk.outfit];
    if (!w || !w.shirt || !HEADS[lk.head] || !HEADS[lk.head].body || !HEADS[lk.head].noClothes) return;
    const c = [lk.shirt, shade(lk.shirt, 1.35), shade(lk.shirt, 0.75)];
    for (const [dx, r, k] of coatOf(lk.head)) px(ctx, x + dx, y + 11 + r, c[k]);
  }
  const noLimbs = (lk) => !!HEADS[lk.head] && HEADS[lk.head].limbs === false;

  function catPal(lk) {
    const F = lk.fur;
    return { o: F.o, f: F.f, p: F.p, q: F.q, w: F.w, i: F.i, n: F.n || NOSE, E: F.E || F.f, k: F.k || F.o, m: F.m || F.o, b: F.b || NOSE, s: lk.shirt, t: lk.tie || shade(lk.shirt, 0.8) };
  }

  function drawEyes(ctx, x, y, lk, mode, desk) {
    const e = lk.fur.e, o = lk.fur.o, HD = HEADS[lk.head] || HEADS.cat;
    const [l, r] = HD.eyes;
    y += (HD.eyeDy || 0) - (desk && HD.neck ? HD.neck.n : 0);   // crab eyes on top, brachiosaurus head atop its neck
    for (const ex of [x + l, x + r]) {
      if (mode === 'blink') { px(ctx, ex, y + 7, lk.fur.k ? '#ffffff80' : o, 2, 1); continue; }
      if (mode === 'x') { px(ctx, ex, y + 6, '#c0392b'); px(ctx, ex + 1, y + 7, '#c0392b'); px(ctx, ex + 1, y + 6, '#c0392b'); px(ctx, ex, y + 7, '#c0392b'); continue; }
      if (mode === 'lookL' || mode === 'lookR') { const d = mode === 'lookL' ? -1 : 1; px(ctx, ex + d, y + 6, e, 2, 2); px(ctx, ex + d + (d > 0 ? 1 : 0), y + 6, '#ffffff'); continue; }
      if (mode === 'happy') { px(ctx, ex, y + 6, lk.fur.k ? '#ffffffa0' : o, 2, 1); px(ctx, ex - 1, y + 7, lk.fur.k ? '#ffffffa0' : o); px(ctx, ex + 2, y + 7, lk.fur.k ? '#ffffffa0' : o); continue; }
      if (mode === 'wide') { px(ctx, ex, y + 5, o, 2, 1); px(ctx, ex, y + 6, '#ffffff', 2, 2); px(ctx, ex + 1, y + 7, e); continue; }
      px(ctx, ex, y + (lk.oval ? 5 : 6), e, 2, lk.oval ? 3 : 2);   // oval eyes: one row taller
      // glint: while working the cat looks at the monitor (right)
      px(ctx, mode === 'side' ? ex + 1 : ex, y + 6, '#ffffff');
    }
  }

  // Build this cat's rows: the top (ears + forehead stripe, rows 0–4) is lifted by lk.lift and the gap filled with
  // plain face rows, so the head is taller while the eyes, muzzle and body stay where outfits expect them.
  function catRows(lk) {
    let rows = lk.fold ? FOLD.concat(CAT.slice(3)) : CAT.slice();
    const lift = lk.lift || 0;
    rows = rows.slice(0, 5).concat(Array(lift).fill('offffffffffffffo'), rows.slice(5));
    if (lk.tips && !lk.fold) rows = ['.o............o.'].concat(rows);   // taller ear tips
    if (lk.muzzle === 1) rows = rows.map((r, i) => (r === 'offffwwnnwwffffo' ? 'offfwwwnnwwwfffo' : r));   // wide muzzle
    else if (lk.muzzle === 2) rows = rows.map((r) => (r === 'offffwwnnwwffffo' ? 'offfffwnnwfffffo' : r));   // small muzzle
    return rows;
  }
  const catTop = (lk) => (lk.lift || 0) + (lk.tips && !lk.fold ? 1 : 0);
  function drawCat(ctx, x, y, lk, eyeMode) {
    const { rows, top } = headRows(lk, false);
    const step = bodyPhase && STEP[lk.head] ? STEP[lk.head][bodyPhase - 1] : null;
    drawMap(ctx, rows.concat(step || (HEADS[lk.head] && HEADS[lk.head].body) || CAT.slice(11)), catPal(lk), x, y - top);
    drawEyes(ctx, x, y, lk, eyeMode, true);
    drawCoat(ctx, x, y, lk);
    drawOutfit(ctx, x, y, lk, false, lk.lift || 0);
    if (bowlOn(lk)) drawBowl(ctx, x + 8, y + 4, 8);   // a helmet round the head only: arms, legs, fins and shell stay outside
  }
  // ── Fishbowl helmet (Aquaffice in a land city): a glass ball round the head with a water line, a highlight and a bubble.
  // cx, cy = centre, r = radius. Drawn over the head, so the glass is translucent.
  function drawBowl(ctx, cx, cy, r, t = 0) {
    const rim = '#e6f6ffd0', water = '#7fd1ff40', line = '#bfeaffb0';
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy));
      if (dy > -r * 0.35) px(ctx, cx - w + 1, cy + dy, water, 2 * w - 1, 1);           // water fills the bowl below the line
      px(ctx, cx - w, cy + dy, rim); px(ctx, cx + w, cy + dy, rim);                         // glass edge
    }
    px(ctx, cx - 3, cy - r, rim, 7, 1); px(ctx, cx - 3, cy + r, rim, 7, 1);
    const wl = Math.round(cy - r * 0.35), ww = Math.round(Math.sqrt(r * r - (r * 0.35) ** 2));
    px(ctx, cx - ww + 1, wl, line, 2 * ww - 1, 1);                                        // water line
    px(ctx, cx - r + 3, cy - r + 3, '#ffffffd8', 2, 1); px(ctx, cx - r + 2, cy - r + 4, '#ffffffd8', 1, 3);   // highlight
    const b = (t >> 1) % 4;                                                                   // a little bubble rising
    px(ctx, cx + r - 4, cy - 1 - b, '#ffffffb0'); px(ctx, cx + r - 3, cy + 3 - b, '#ffffff90');
    px(ctx, cx - 5, cy + r - 1, '#9aa4b0', 11, 1); px(ctx, cx - 6, cy + r, '#6a7480', 13, 1);  // collar
  }

  // Diving helmet: a glass dome full of air (no water line), a brass collar, and bubbles leaving the top.
  function drawDiveHelmet(ctx, cx, cy, r, t = 0) {
    const rim = '#f2e2a0e0', air = '#eafaff26';
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy));
      px(ctx, cx - w + 1, cy + dy, air, 2 * w - 1, 1);
      px(ctx, cx - w, cy + dy, rim); px(ctx, cx + w, cy + dy, rim);
    }
    px(ctx, cx - 3, cy - r, rim, 7, 1); px(ctx, cx - 3, cy + r, rim, 7, 1);
    px(ctx, cx - r + 3, cy - r + 3, '#ffffffd8', 2, 1); px(ctx, cx - r + 2, cy - r + 4, '#ffffffd8', 1, 3);   // highlight
    px(ctx, cx - 5, cy + r - 1, '#d9a441', 11, 1); px(ctx, cx - 6, cy + r, '#a8782a', 13, 1);                   // brass collar
    const b = t % 6;                                                                                              // bubbles rising from the valve
    px(ctx, cx + r - 2, cy - r - 2 - b, '#ffffffc0'); px(ctx, cx + r, cy - r - 5 - ((b + 3) % 6), '#ffffff90', 2, 2);
  }

  function drawPaw(ctx, x, y, lk) {
    const F = lk.fur;
    px(ctx, x, y, F.o, 4, 1); px(ctx, x, y + 1, F.o);
    px(ctx, x + 1, y + 1, F.paw || (F.w === '#3a3a45' ? F.f : F.w), 2, 1); px(ctx, x + 3, y + 1, F.o);
  }

  // Tail: sways out left of the chair. x offset per row. Dogs wag a shorter tail, foxes a bushy one with a white tip,
  // raccoons a ringed one; rabbits, bears and pandas show a little puff, penguins nothing.
  const TAIL = [[4, 3, 2, 2, 1, 1, 0, 0], [2, 3, 3, 2, 2, 1, 1, 0], [1, 2, 3, 3, 2, 1, 1, 0]];
  function drawTail(ctx, x, y, lk, frame) {
    const a = lk.animal, F = lk.fur;
    if (['penguin', 'crab', 'jellyfish', 'turtle', 'pterodactyl', 'seal', 'octopus'].includes(a)) return;   // the octopus's arms are its body
    if (a === 'fish' || a === 'shark' || a === 'pufferfish' || a === 'whale') {   // a tail fin flicking beside the chair
      const fy = y + 2 + (frame % 2), fin = a === 'fish' ? F.E : F.f;
      const FIN = a === 'whale' ? ['oo...oo', 'ofo.ofo', '.ofoffo', '..offo.', '...oo..'] : ['oo....', 'ofo...', 'offoo.', 'ofo...', 'oo....'];
      drawMap(ctx, FIN, { o: F.o, f: fin }, x + 1, fy);
      return;
    }
    const DINO = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'raptor'].includes(a);
    if (a === 'rabbit' || a === 'bear' || a === 'panda') {
      const c = a === 'rabbit' ? F.w : a === 'panda' ? F.E : F.f;
      px(ctx, x + 2, y + 4, F.o, 4, 4); px(ctx, x + 3, y + 3, F.o, 2, 6); px(ctx, x + 3, y + 5, c, 2, 2);
      return;
    }
    const xs = TAIL[frame % TAIL.length];
    const from = a === 'dog' ? 2 : 0;
    xs.forEach((dx, r) => {
      if (r < from) return;
      const wide = (a === 'fox' && r > 1 && r < 7) || (DINO && r > 2) ? 1 : 0;
      const fill = a === 'cat' ? (r < 2 ? F.q : F.f) : a === 'raccoon' || a === 'octopus' ? (r % 2 ? F.q : F.f) : a === 'fox' && r < 2 ? F.w : F.f;
      px(ctx, x + dx - wide, y + r, F.o); px(ctx, x + dx + 1 - wide, y + r, fill, 1 + wide * 2); px(ctx, x + dx + 2 + wide, y + r, F.o);
    });
    px(ctx, x + xs[from] - (a === 'fox' ? 0 : 0), y - 1 + from, F.o, 3, 1);
    if (a === 'stegosaurus') { px(ctx, x + xs[0] + 1, y - 2, F.E, 1, 2); px(ctx, x + xs[2] + 3, y + 1, F.E, 2, 1); }   // tail spikes
  }

  // ── Program marks 7×7: Claude = orange burst, agy (Antigravity) = four-colour arch, Codex = ">_" prompt
  const MARKS = {
    claude: { pal: { o: '#d97757', c: '#f0a184' },
      rows: ['...o...', '.o.o.o.', '..oco..', 'ooccooo', '..oco..', '.o.o.o.', '...o...'] },
    agy: { pal: { b: '#4285f4', r: '#ea4335', y: '#fbbc05', g: '#34a853' },
      rows: ['..bbr..', '.bb.rr.', '.b...r.', '.g...y.', 'gg...yy', 'g.....y', 'g.....y'] },
    // Codex = a plain terminal prompt ">_" in white (a generic glyph, not a brand logo)
    codex: { pal: { w: '#f4f4f4', g: '#9aa3b5' },
      rows: ['.......', 'w......', '.w.....', '..w....', '.w.....', 'w..ggg.', '.......'] },
    // opencode = a hollow block with a solid cursor inside (a generic glyph, not a brand logo)
    opencode: { pal: { w: '#f4f4f4', g: '#8f9a94' },
      rows: ['.......', '.wwwww.', '.w...w.', '.w.g.w.', '.w.g.w.', '.wwwww.', '.......'] },
  };

  // ── Laptop-lid logos 5×5 (on a dark lid): Claude = orange burst, agy = four-colour arch, Codex = ">_" prompt
  const LOGOS = {
    claude: { pal: { o: '#e08a68' }, rows: ['o.o.o', '.ooo.', 'ooooo', '.ooo.', 'o.o.o'] },
    agy: { pal: { b: '#4285f4', r: '#ea4335', y: '#fbbc05', g: '#34a853' }, rows: ['.bbr.', 'b...r', 'g...y', 'g...y', 'g...y'] },
    codex: { pal: { w: '#e8e8ee', g: '#9aa3b5' }, rows: ['w....', '.w...', 'w....', '..ggg', '.....'] },
    opencode: { pal: { w: '#e8e8ee', g: '#8f9a94' }, rows: ['wwwww', 'w...w', 'w.g.w', 'w.g.w', 'wwwww'] },
    npc: { pal: { w: '#f2d36b' }, rows: ['..w..', '.....', '.ww..', '..w..', '.www.'] },   // the concierge: an "i"
  };
  // App icon 9×9 for the info sheet (the laptop-lid logo on a rounded dark tile; drawn here, no brand image files).
  function drawAppIcon(ctx, kind) {
    ctx.clearRect(0, 0, 9, 9);
    const logo = LOGOS[kind]; if (!logo) return;
    px(ctx, 1, 0, '#22242f', 7, 9); px(ctx, 0, 1, '#22242f', 9, 7);
    drawMap(ctx, logo.rows, logo.pal, 2, 2);
  }
  // ── Desk cell 48×44
  const DESK_W = 48, DESK_H = 44;
  const WOOD = { top: '#c99263', edge: '#e0b07e', front: '#8a5a34', dark: '#5e3a20' };

  function drawScreen(ctx, x, y, w, h, state, frame, bg) {
    const t = frame;
    if (state === 'working') {
      px(ctx, x, y, '#0f2219', w, h);
      for (let r = 0; r < 4; r++) {
        const len = 3 + ((r * 7 + t) % (w - 4));
        px(ctx, x + 1 + (r % 2), y + 1 + r * 2, r % 3 ? '#4fe08a' : '#9cf3c0', Math.min(len, w - 3), 1);
      }
    } else if (state === 'permission') {
      const on = t % 2 === 0;
      px(ctx, x, y, on ? '#ffcf3f' : '#e0503a', w, h);
      const c = on ? '#2a1a00' : '#ffffff', mx = x + (w >> 1) - 1;
      px(ctx, mx, y + 1, c, 2, h - 4); px(ctx, mx, y + h - 2, c, 2, 1);
    } else if (state === 'error') {
      px(ctx, x, y, '#4a1010', w, h);
      const mx = x + (w >> 1) - 2, my = y + 2;
      for (let i = 0; i < 4; i++) { px(ctx, mx + i, my + i, '#ff5a4a'); px(ctx, mx + 3 - i, my + i, '#ff5a4a'); }
    } else if (state === 'away') {
      px(ctx, x, y, '#0d0f1c', w, h);
      px(ctx, x + 1 + (t % (w - 2)), y + 1 + ((t >> 1) % (h - 2)), '#7aa7ff');
    } else {
      px(ctx, x, y, '#1c2a46', w, h);
      px(ctx, x + 1, y + 1, '#5878b0', 5, 1); px(ctx, x + 1, y + 3, '#41598a', 7, 1);
      if (t % 2) px(ctx, x + 1, y + 5, '#c8d6f0', 1, 1);
      if (bg) { // a background shell is running: small progress bar
        px(ctx, x + 1, y + h - 2, '#2a3a5e', w - 2, 1);
        px(ctx, x + 1, y + h - 2, '#7fd1ff', 1 + (t % (w - 2)), 1);
      }
    }
  }

  // ── Idle behaviours at the desk ──
  // EN: An idle agent (not working, not asking, no unread report) mostly sits calmly; now and then it does a short
  //     action: shared ones (stretch, yawn, look around, sip, nod off, scratch an ear) plus one or two per animal group.
  //     Each agent has its own rhythm from a hash of its id; everything is plain px() on the existing frame tick.
  const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const IDLE_LEN = { stretch: 8, yawn: 7, look: 10, sip: 10, nod: 14, scratch: 8, groom: 10, knead: 12, wag: 12, twitch: 7, honey: 10,
    bamboo: 12, swish: 10, wash: 10, flap: 8, roar: 7, arms: 8, bubbles: 12, wave: 10, spout: 9, click: 8, puff: 9, glow: 10 };
  const IDLE_COMMON = ['stretch', 'yawn', 'look', 'sip', 'nod', 'scratch'];
  const IDLE_OWN = { cat: ['groom', 'knead'], dog: ['wag', 'wag'], rabbit: ['twitch', 'twitch'], bear: ['honey', 'honey'], panda: ['bamboo', 'bamboo'],
    fox: ['swish', 'groom'], raccoon: ['wash', 'wash'], penguin: ['flap', 'flap'], trex: ['arms', 'roar'], pterodactyl: ['flap', 'roar'],
    octopus: ['wave', 'bubbles'], whale: ['spout', 'bubbles'], crab: ['click', 'bubbles'], pufferfish: ['puff', 'bubbles'],
    jellyfish: ['glow', 'bubbles'], seal: ['flap', 'bubbles'] };
  function idleAct(a, lk, frame) {
    if (REDUCED) return null;
    const id = a.id || a.name || '', h = hash(id);
    const P = 50 + (h % 31);                            // one cycle = 15–24 s at 300 ms a frame
    const f = frame + ((h >>> 8) % P), t = f % P;
    const r = hash(id + '#idle' + Math.floor(f / P));
    if (r % 5 === 0) return null;                       // now and then a whole cycle stays calm
    const own = IDLE_OWN[lk.animal] || (DINOS.includes(lk.animal) ? ['swish', 'roar'] : ['bubbles', 'bubbles']);
    const list = IDLE_COMMON.concat(own), name = list[(r >>> 4) % list.length], len = IDLE_LEN[name];
    return t < len ? { name, t, len } : null;
  }
  function idleEye(A, t, len, eye) {
    const mid = t > 0 && t < len - 1;
    if (A === 'look') return t < 3 ? 'lookL' : t === 5 ? 'blink' : t >= 6 && t < 9 ? 'lookR' : 'open';
    if (A === 'nod') return t < 11 ? 'blink' : t < 13 ? 'wide' : 'open';
    if (A === 'puff') return mid ? 'wide' : eye;
    if (A === 'wag' || A === 'flap' || A === 'arms' || A === 'wave' || A === 'spout') return 'happy';
    if (A === 'bamboo') return t % 4 < 2 ? 'blink' : 'open';
    if (A === 'twitch' || A === 'bubbles' || A === 'click' || A === 'swish') return eye;
    return mid ? 'blink' : eye;
  }
  // Draws the action over the seated animal (cx, cy = head origin). Returns which desk paws / the desk mug it took.
  function drawIdle(ctx, A, t, len, cx, cy, lk, frame, mugC) {
    const F = lk.fur, o = F.o, HD = HEADS[lk.head] || HEADS.cat, mid = t > 0 && t < len - 1;
    const fy = cy + (HD.eyeDy || 0) - (HD.neck ? HD.neck.n : 0), paw = F.paw || (F.w === '#3a3a45' ? F.f : F.w);
    const out = { hideL: false, hideR: false, mug: false };
    const arm = (x, y0, y1) => { px(ctx, x, y0, o, 3, y1 - y0); px(ctx, x + 1, y0 + 1, F.f, 1, y1 - y0 - 1); px(ctx, x + 1, y0 + 1, paw); };
    const mouth = (w, h) => { px(ctx, cx + 8 - (w >> 1), fy + 9, '#4a1a22', w, h); px(ctx, cx + 8 - (w >> 1), fy + 8 + h, '#e8708a', w, 1); };
    const cup = (x, y, body, rim) => { px(ctx, x, y, '#2a1f1f', 5, 4); px(ctx, x + 1, y, body, 3, 3); px(ctx, x + 1, y, rim, 3, 1); px(ctx, x + 5, y + 1, '#2a1f1f', 1, 2); };
    const bubble = (x, y) => { if (y < 0) return; px(ctx, x, y, '#bfeaffc0', 2, 2); px(ctx, x, y, '#ffffff'); };
    if (A === 'stretch') {                                   // both arms up
      const top = mid ? cy : cy + 6;
      arm(cx - 2, top, cy + 13); arm(cx + 15, top, cy + 13);
      out.hideL = out.hideR = true;
    } else if (A === 'yawn') mouth(2, mid ? 3 : 2);
    else if (A === 'roar') { mouth(3, 2); for (let k = 0; k < Math.min(t, 4); k++) px(ctx, cx - 2 - k * 2, fy + 8 - (k & 1), k === 3 ? '#ffffff60' : '#e6e6e6b0', 2, 2); }
    else if (A === 'sip' || A === 'honey') {                 // mug (or honey pot) up to the mouth
      const honey = A === 'honey';
      const [x, y] = mid ? [cx + 5, fy + 9] : [cx + 1, cy + 13];
      if (honey) { px(ctx, x, y, '#5e3a20', 5, 4); px(ctx, x + 1, y + 1, '#f2c14e', 3, 3); px(ctx, x, y, '#8a5a34', 5, 1); if (mid && t % 2) px(ctx, x + 4, y + 4, '#e8a020'); }
      else cup(x, y, mugC, shade(mugC, 1.25));
      px(ctx, x - 1, y + 3, o, 4, 1); px(ctx, x, y + 4, o); px(ctx, x + 1, y + 4, paw, 2, 1); px(ctx, x + 3, y + 4, o);
      if (mid && !honey && t % 3 === 0) px(ctx, x + 2, y - 2, '#d8d8d8');
      out.hideL = out.mug = !honey;
      if (honey) out.hideL = true;
    } else if (A === 'nod') {                                // a little z drifting up
      if (t >= 3 && t <= 10) { const zx = cx + 16, zy = cy - 1 - ((t - 3) >> 1), c = '#e7e0ff'; px(ctx, zx, zy, c, 3, 1); px(ctx, zx + 1, zy + 1, c); px(ctx, zx, zy + 2, c, 3, 1); }
    } else if (A === 'scratch') {                            // a hind-paw-style scratch behind the left ear
      const w = t % 2; arm(cx - 2, cy + 2 + w, cy + 13); out.hideL = true;
      if (mid) px(ctx, cx - 4, cy + 3 + w, '#ffffff80', 1, 2);
    } else if (A === 'groom') {                              // licking a paw
      const w = t % 2; px(ctx, cx + 4, fy + 9 + w, o, 4, 1); px(ctx, cx + 4, fy + 10 + w, o); px(ctx, cx + 5, fy + 10 + w, paw, 2, 1); px(ctx, cx + 7, fy + 10 + w, o);
      px(ctx, cx + 5, fy + 11 + w, o, 2, cy + 13 - fy - 11); if (!w) px(ctx, cx + 8, fy + 9, '#e8708a');
      out.hideL = true;
    } else if (A === 'twitch') {                             // one ear flicks down and back up
      if (lk.animal === 'rabbit' && t % 3 !== 2) {
        const top = (lk.lift || 0) + (HD.tall ? HD.tall.n : 0), y0 = cy - top;
        ctx.clearRect(cx + 9, y0, 4, 3); px(ctx, cx + 11, y0 + 2, o, 4, 1); px(ctx, cx + 14, y0 + 3, o); px(ctx, cx + 11, y0 + 3, F.f, 3, 1); px(ctx, cx + 12, y0 + 3, F.i);
      }
      if (t % 2) px(ctx, cx + 7, fy + 8, F.n || NOSE, 2, 1);
    } else if (A === 'bamboo') {                             // chewing a bamboo stalk
      const s = t >> 2;
      px(ctx, cx + 1 + s, fy + 9, '#57b860', 11 - s, 1); px(ctx, cx + 1 + s, fy + 10, '#3f9b4a', 11 - s, 1);
      px(ctx, cx + 5, fy + 9, '#2f7d3a', 1, 2); px(ctx, cx + 11, fy + 7, '#8fdc8f', 3, 1); px(ctx, cx + 12, fy + 8, '#57b860', 3, 1);
      px(ctx, cx + 1, fy + 11, o, 4, 1); px(ctx, cx + 2, fy + 11, paw, 2, 1);
      out.hideL = true;
    } else if (A === 'wash') {                               // rubbing the front paws together
      const w = t % 2;
      for (const x of [cx + 4 + w, cx + 8 - w]) { px(ctx, x, cy + 12, o, 4, 1); px(ctx, x, cy + 13, o); px(ctx, x + 1, cy + 13, paw, 2, 1); px(ctx, x + 3, cy + 13, o); }
      out.hideL = out.hideR = true;
    } else if (A === 'flap') {                               // flippers / wings out to the sides
      const u = t % 2 ? 2 : 0, c = lk.animal === 'pterodactyl' ? F.E || F.f : lk.animal === 'penguin' ? F.w : F.paw || F.f, big = lk.animal === 'pterodactyl' ? 2 : 0;
      for (const [x, d] of [[cx - 3 - big, -1], [cx + 16, 1]]) { px(ctx, x, cy + 10 - u, o, 3 + big, 4); px(ctx, x + (d < 0 ? 1 : 0), cy + 11 - u, c, 2 + big, 2); }
    } else if (A === 'arms') {                               // tiny T. rex arms waving
      const u = t % 2;
      for (const x of [cx + 3, cx + 11]) { px(ctx, x, cy + 11 - u, o, 2, 3); px(ctx, x, cy + 11 - u, F.f, 1, 2); px(ctx, x + 1, cy + 10 - u, '#ffffff'); }
    } else if (A === 'bubbles') {                            // bubbles rising from the mouth
      for (let k = 0; k < 3; k++) { const by = fy + 8 - t - k * 3; if (t >= k * 2) bubble(cx + 9 + ((t + k) % 3 === 0 ? 1 : 0), by); }
    } else if (A === 'wave') {                               // one tentacle waving beside the laptop
      const XS = [0, 1, 1, 2, 2, 1, 1, 0], sh = t % 2 ? 1 : 0;
      for (let i = 0; i < 8; i++) { const xx = cx + 15 + (XS[(i + sh) % 8]), yy = cy + 13 - i; px(ctx, xx, yy, o); px(ctx, xx + 1, yy, i % 2 ? F.p : F.f); px(ctx, xx + 2, yy, o); }
      px(ctx, cx + 15 + XS[sh], cy + 5, o, 3, 1);
    } else if (A === 'spout') {                              // a tall spout of water
      const hgt = Math.min(t + 1, 5), c = F.i || '#9fd8ff';
      px(ctx, cx + 7, cy - hgt, c, 2, hgt); px(ctx, cx + 5, cy - hgt - 1, c, 6, 1);
      if (t % 2) { px(ctx, cx + 4, cy - hgt, c); px(ctx, cx + 11, cy - hgt, c); }
    } else if (A === 'click') {                              // claws snapping shut
      if (t % 2) { const y = cy - (lk.lift || 0) + 2; px(ctx, cx + 2, y, F.f, 2, 1); px(ctx, cx + 12, y, F.f, 2, 1); }
    } else if (A === 'puff') {                               // puffing up: spikes all round
      if (mid) for (let k = 0; k < 12; k++) { const g = k * Math.PI / 6; px(ctx, Math.round(cx + 7.5 + Math.cos(g) * 10), Math.round(cy + 5.5 + Math.sin(g) * 8), o); }
    } else if (A === 'glow') {                               // a soft pulse of light
      px(ctx, cx - 1, cy - 1, t % 4 < 2 ? '#fff6ff30' : '#fff6ff18', 18, 14);
    }
    return out;
  }

  // calm === false: something waits for the user (ask / report), no idle actions. out: the agent is roaming the room
  // (office.js), so the chair is empty but the laptop stays on.
  // noChair: the chair back is drawn on its own canvas behind (drawChair), so a roaming agent coming back can stand
  // between the chair and the desk (office.js depth order).
  function drawChair(ctx) {
    ctx.clearRect(0, 0, DESK_W, DESK_H);
    px(ctx, 8, 9, '#2c2f45', 20, 14); px(ctx, 9, 10, '#454a6b', 18, 12);
  }
  function drawDesk(ctx, a, lk, frame, calm, out, noChair) {
    ctx.clearRect(0, 0, DESK_W, DESK_H);
    const st = a.state;
    const seated = st !== 'away' && !out;
    const mug = a.kind === 'claude' ? '#d97757' : a.kind === 'agy' ? '#3f74d6' : '#9aa0aa';
    if (!noChair) drawChair(ctx);
    let took = { hideL: false, hideR: false, mug: false }, knead = 0;
    if (seated) {
      // a.panic (optional): frantic — hops, wide eyes, sweat drops
      const panic = !!a.panic;
      const act = st === 'idle' && !panic && calm !== false ? idleAct(a, lk, frame) : null;
      const A = act ? act.name : '', at = act ? act.t : 0;
      const hop = (st === 'permission' || panic) && frame % 2 ? -1 : 0, jit = panic ? (frame % 4 < 2 ? -1 : 1) : 0;
      const dy = A === 'stretch' && at > 0 && at < act.len - 1 ? -1 : A === 'nod' ? ((at >= 3 && at <= 5) || (at >= 8 && at <= 10) ? 1 : at === 11 ? -1 : 0) : 0;
      drawTail(ctx, 3 + jit, 13, lk, st === 'working' || panic || A === 'wag' || A === 'swish' ? frame : (frame >> 2));
      const blink = st === 'idle' && frame % 12 === 0;
      let eye = st === 'error' ? 'x' : st === 'permission' || panic ? 'wide' : st === 'working' ? 'side' : blink ? 'blink' : 'open';
      if (act) eye = idleEye(A, at, act.len, eye);
      drawCat(ctx, 10 + jit, 6 + hop + dy, lk, eye);
      if (lk.animal === 'dog' && st === 'idle' && !panic && (A === 'wag' || (!act && frame % 12 < 8))) { px(ctx, 17 + jit, 16 + hop + dy, '#e8708a', 2, 2); px(ctx, 17 + jit, 18 + hop + dy, '#b84a62', 2, 1); }   // idle dogs pant a little
      if (act) took = drawIdle(ctx, A, at, act.len, 10, 6 + dy, lk, frame, mug);
      if (A === 'knead') knead = 1 + ((at >> 1) % 2);
      if (panic) {      // sweat
        const s1 = frame % 3;
        px(ctx, 7 - (s1 === 0 ? 1 : 0), 7 + s1, '#7fd1ff', 1, 2); px(ctx, 27 + (s1 === 1 ? 1 : 0), 6 + ((s1 + 1) % 3), '#7fd1ff', 1, 2); px(ctx, 28, 11 + s1, '#bfe8ff');
      }
      if (st === 'error') { // fur standing up around the head
        for (const [dx, dy] of [[-1, 6], [16, 6], [-1, 9], [16, 9], [4, 2], [11, 2]]) px(ctx, 10 + dx, 6 + dy, lk.fur.f);
      }
    } else {
      px(ctx, 10, 20, '#454a6b', 16, 2); // empty seat cushion
    }
    // mug
    if (!took.mug) { px(ctx, 3, 18, '#2a1f1f', 5, 4); px(ctx, 4, 18, mug, 3, 3); px(ctx, 8, 19, '#2a1f1f', 1, 2); }
    if (st === 'working' && frame % 3 === 0) px(ctx, 5, 16 - (frame % 2), '#d8d8d8');
    // desk (we see its back: a plain modesty panel, no drawers — the drawers face the cat)
    px(ctx, 1, 22, WOOD.edge, 46, 1);
    px(ctx, 1, 23, WOOD.top, 46, 3);
    px(ctx, 2, 26, WOOD.front, 44, 10);
    px(ctx, 2, 26, WOOD.dark, 44, 1);
    px(ctx, 4, 28, '#7a4e2c', 40, 1);
    px(ctx, 3, 36, WOOD.dark, 3, 6); px(ctx, 42, 36, WOOD.dark, 3, 6);
    // front paws (typing on the laptop's keyboard, which is behind the lid; kneading: slow and alternating)
    if (seated) {
      const typing = st === 'working' || !!a.panic;
      const up = typing ? frame % 2 : 0;
      if (!took.hideL) drawPaw(ctx, 12, 21 - ((typing && up) || knead === 1 ? 1 : 0), lk);
      if (!took.hideR) drawPaw(ctx, 20, 21 - ((typing && !up) || knead === 2 ? 1 : 0), lk);
    }
    // laptop seen from behind, a bit to the right so most of the outfit shows: dark lid with the program's logo.
    // The screen faces the cat, so state shows as screen glow on the cat and a small LED on the lid.
    const lx = 25, ly = 14, lw = 17, lh = 9;
    if ((seated && st === 'working') || out) px(ctx, lx - 2, ly + 1, out ? '#9fd8ff22' : '#9fd8ff33', 2, 6);
    px(ctx, lx, ly, '#1d1f28', lw, lh); px(ctx, lx + 1, ly + 1, '#2b2d38', lw - 2, lh - 2); px(ctx, lx + 1, ly, '#3a3d4c', lw - 2, 1);
    px(ctx, lx - 1, ly + lh, '#4a4e5e', lw + 2, 1);
    const logo = LOGOS[a.kind];
    if (logo) drawMap(ctx, logo.rows, logo.pal, lx + 6, ly + 2);
    const led = st === 'permission' ? '#ffcf3f' : st === 'error' ? '#ff5a4a' : st === 'working' ? (frame % 2 ? '#4fe08a' : '#2f8a52') : '';
    if (led) px(ctx, lx + lw - 3, ly + lh - 2, led);
  }

  // ── Roaming sprite 28×30 (an idle agent away from its desk): the seated upper body plus legs, front view.
  // The anchor (feet on the ground / bottom on a perch) is the bottom centre: x 15, y 30. pose: walk | look | jacks |
  // stretch | yoga | squat | pushup | spin | hop | stomp | swim | sit | nap. t = frames since the pose began.
  const ROAM_W = 28, ROAM_H = 30;
  function drawRoamer(ctx, lk, pose, t, frame) {
    ctx.clearRect(0, 0, ROAM_W, ROAM_H);
    const F = lk.fur, o = F.o, swim = swims(lk), paw = F.paw || (F.w === '#3a3a45' ? F.f : F.w);
    const arm = (x, y0, y1) => { px(ctx, x, y0, o, 3, y1 - y0); px(ctx, x + 1, y0 + 1, F.f, 1, y1 - y0 - 1); px(ctx, x + 1, y0 + 1, paw); };
    const leg = (x, y, h) => { px(ctx, x, y, o, 4, h); px(ctx, x + 1, y, F.f, 2, h - 1); px(ctx, x + 1, y + h - 2, paw, 2, 1); };
    const zee = (x, y) => { const c = '#e7e0ff'; px(ctx, x, y, c, 3, 1); px(ctx, x + 1, y + 1, c); px(ctx, x, y + 2, c, 3, 1); };
    let cx = 7, cy = 9, eye = frame % 12 === 0 ? 'blink' : 'open', legs = 'stand', arms = '', tailF = frame >> 2;
    if (pose === 'spin' && (t >> 1) % 2) { ctx.save(); ctx.translate(ROAM_W, 0); ctx.scale(-1, 1); }
    if (pose === 'walk') { legs = 'walk'; tailF = frame; }
    else if (pose === 'look') eye = (t >> 2) % 3 === 0 ? 'lookL' : (t >> 2) % 3 === 1 ? 'open' : 'lookR';
    else if (pose === 'jacks') { if (t % 2) { cy -= 2; arms = 'up'; legs = 'apart'; } else arms = 'down'; eye = 'happy'; }
    else if (pose === 'stretch') { arms = 'up'; cx += (t >> 2) % 2 ? 1 : -1; eye = 'blink'; }
    else if (pose === 'yoga') { arms = 'up'; legs = 'tree'; eye = 'blink'; if (t % 9 === 4) cx += 1; }
    else if (pose === 'squat') { if (t % 4 < 2) { cy += 3; legs = 'short'; arms = 'front'; } eye = t % 4 < 2 ? 'blink' : 'open'; }
    else if (pose === 'pushup') { cy += t % 4 < 2 ? 6 : 4; legs = 'none'; arms = 'floor'; eye = 'blink'; }
    else if (pose === 'spin') { tailF = frame; cy -= t % 2; eye = 'happy'; }
    else if (pose === 'hop') { cy -= [0, 2, 4, 2][t % 4]; legs = t % 4 ? 'tuck' : 'stand'; eye = 'happy'; }
    else if (pose === 'stomp') { legs = t % 2 ? 'liftL' : 'liftR'; eye = 'wide'; cx += t % 2 ? 0 : 1; }
    else if (pose === 'sit' || pose === 'nap') { cy = 12; legs = 'dangle'; if (pose === 'nap') eye = 'blink'; }
    if (swim && legs !== 'dangle') { legs = 'none'; cy = Math.min(cy, 9) - 1 + ((frame >> 1) % 2); }
    const own = noLimbs(lk), sat = legs === 'dangle';
    if (own) { if (arms === 'floor') cy -= 3; if (!swim && !sat) cy += 4; legs = 'none'; arms = ''; }   // its own body has the fins / feet: stand it on the floor
    // The tail starts at the hip (behind the shirt hem) and hangs down to the left, so it always joins the body.
    if (own && DINOS.includes(lk.animal)) {
      // A dinosaur's tail grows out of its hip: thick where it leaves the body, tapering to a raised tip on the left.
      // (Drawn before the body, which covers the root, so the two are one shape; it never touches the floor.)
      if (lk.animal !== 'pterodactyl' && !sat) {
        const up = tailF % 2;
        drawMap(ctx, up ? ['oo......', 'offoo...', '.offfoo.', '..offffo', '...ooooo'] : ['........', 'ooooo...', 'offffoo.', '.oofffff', '...ooooo'], { o: F.o, f: F.f }, cx - 6, cy + 10);
        if (lk.animal === 'stegosaurus') { px(ctx, cx - 6, cy + 9 + (up ? 0 : 1), F.E, 1, 1); px(ctx, cx - 4, cy + 9 + (up ? 0 : 1), F.E, 1, 1); }   // tail spikes
      }
    } else if (own ? !swim && !sat && !SEA.includes(lk.animal) : legs !== 'none' && !sat) drawTail(ctx, cx - 3, cy + 12, lk, tailF);
    // legs (behind the shirt hem)
    const ly = cy + 16;
    if (legs === 'stand') { leg(cx + 3, ly, 4); leg(cx + 9, ly, 4); }
    else if (legs === 'walk') { const s = frame % 2; leg(cx + 3, ly - s, 4); leg(cx + 9, ly - 1 + s, 4); }
    else if (legs === 'apart') { leg(cx + 1, ly, 4); leg(cx + 11, ly, 4); }
    else if (legs === 'short' || legs === 'tuck') { leg(cx + 3, ly, 2); leg(cx + 9, ly, 2); }
    else if (legs === 'tree') { leg(cx + 6, ly, 4); px(ctx, cx + 9, ly + 1, o, 4, 2); px(ctx, cx + 10, ly + 1, F.f, 2, 1); }
    else if (legs === 'liftL') { leg(cx + 3, ly - 2, 3); leg(cx + 9, ly, 4); px(ctx, cx + 2, ly + 4, '#c8b89a80', 2, 1); px(ctx, cx + 13, ly + 4, '#c8b89a80', 2, 1); }
    else if (legs === 'liftR') { leg(cx + 3, ly, 4); leg(cx + 9, ly - 2, 3); }
    else if (legs === 'dangle') { px(ctx, cx + 4, ly, o, 3, 2); px(ctx, cx + 5, ly, paw); px(ctx, cx + 9, ly, o, 3, 2); px(ctx, cx + 10, ly, paw); }
    bodyPhase = pose === 'walk' && own && !swim ? 1 + (frame % 2) : 0;
    const roll = lk.animal === 'pufferfish' && pose === 'walk' && !swim;   // the pufferfish rolls along the ground
    if (roll) { ctx.save(); ctx.translate(cx + 8, cy + 8); ctx.rotate((frame % 4) * Math.PI / 2); ctx.translate(-cx - 8, -cy - 8); }
    drawCat(ctx, cx, cy, lk, eye);
    if (roll) ctx.restore();
    bodyPhase = 0;
    if (arms === 'up') { arm(cx - 2, cy, cy + 13); arm(cx + 15, cy, cy + 13); }
    else if (arms === 'down') { arm(cx - 2, cy + 10, cy + 16); arm(cx + 15, cy + 10, cy + 16); }
    else if (arms === 'front') { drawPaw(ctx, cx + 3, cy + 12, lk); drawPaw(ctx, cx + 9, cy + 12, lk); }
    else if (arms === 'floor') { arm(cx - 3, cy + 9, ROAM_H); arm(cx + 16, cy + 9, ROAM_H); }
    if (pose === 'nap' && t % 8 < 6) zee(cx + 16, cy - 2 - ((t % 8) >> 1));
    if (pose === 'swim' || (swim && pose === 'walk')) for (let k = 0; k < 2; k++) { const by = cy + 6 - ((t + k * 5) % 10); if (by >= 0) { px(ctx, cx + 17 + k, by, '#bfeaffc0', 2, 2); px(ctx, cx + 17 + k, by, '#ffffff'); } }
    if (pose === 'spin' && (t >> 1) % 2) ctx.restore();
  }

  // ── Lounge cell 48×36: a sofa with the animal's own sleeping pose, or a little aquarium for water creatures.
  // a (optional) = the agent, for a per-agent rhythm in the tank.
  const SOFA_W = 48, SOFA_H = 36;
  function drawSofa(ctx, lk, frame, a) {
    ctx.clearRect(0, 0, SOFA_W, SOFA_H);
    if (TANK.has(lk.animal)) return drawTank(ctx, lk, frame, hash((a && a.id) || lk.furKey));
    const c1 = '#7b4b8a', c2 = '#5e3669', c3 = '#9a68a8';
    px(ctx, 4, 9, c2, 40, 15); px(ctx, 5, 10, c1, 38, 13); px(ctx, 5, 10, c3, 38, 1);   // back
    px(ctx, 0, 16, c2, 5, 16); px(ctx, 1, 17, c3, 3, 14);                               // arms
    px(ctx, 43, 16, c2, 5, 16); px(ctx, 44, 17, c3, 3, 14);
    px(ctx, 5, 24, c2, 38, 8); px(ctx, 5, 25, c3, 38, 6); px(ctx, 24, 25, c2, 1, 6);    // seat, two cushions
    px(ctx, 2, 32, '#3a2230', 3, 3); px(ctx, 43, 32, '#3a2230', 3, 3);
    px(ctx, 5, 20, '#f2d36b', 9, 5); px(ctx, 6, 21, '#f7e49b', 7, 3);                   // pillow under the head
    const { M, rows, w, h } = sleepMap(lk);
    const breathe = frame % 6 < 3 ? 0 : 1;
    const x = Math.round(24 - w / 2) - (w > 30 ? 0 : 1), y = 27 - h;
    // breathing: the body (right of column hx) rises a pixel, the head stays on the pillow
    const pal = sleepPal(lk), split = M.hx;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x + split, SOFA_H); ctx.clip(); drawMap(ctx, rows, pal, x, y); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(x + split, 0, SOFA_W, SOFA_H); ctx.clip(); drawMap(ctx, rows, pal, x, y - breathe); ctx.restore();
    if (bowlOn(lk)) drawBowl(ctx, x + 6, y + 4, 7, frame);
  }
  // A small aquarium on a stand: glass, water, sand, a swaying plant, slow bubbles, and the creature drifting asleep.
  function drawTank(ctx, lk, frame, seed) {
    const L = 3, T = 6, R = 44, B = 30, glass = '#cfe9f2', water = '#3f8fc0', deep = '#2c6f9e';
    px(ctx, 2, 30, '#5e3a20', 44, 2); px(ctx, 4, 32, '#8a5a34', 40, 4); px(ctx, 4, 32, '#a8774a', 40, 1);   // stand
    px(ctx, 6, 33, '#5e3a20', 1, 2); px(ctx, 41, 33, '#5e3a20', 1, 2);
    px(ctx, L, T, '#1d2a36', R - L + 1, B - T);                                                              // frame
    px(ctx, L + 1, T + 3, water, R - L - 1, B - T - 4); px(ctx, L + 1, T + 1, '#b9dff0', R - L - 1, 2);       // water, air gap
    px(ctx, L + 1, T + 3, '#8fd0f0', R - L - 1, 1);                                                          // surface
    px(ctx, L + 1, B - 7, deep, R - L - 1, 3);
    px(ctx, L + 1, B - 4, '#e6d6a0', R - L - 1, 3); px(ctx, L + 1, B - 2, '#c8b47a', R - L - 1, 1);          // sand
    for (const sx of [8, 15, 27, 36]) px(ctx, sx, B - 4, '#f6ecc4');
    px(ctx, 33, B - 6, '#7a8088', 5, 2); px(ctx, 34, B - 7, '#9aa0aa', 3, 1);                                 // pebble
    const sway = (frame >> 3) % 2;                                                                            // plant
    for (const [kx, kh, ph] of [[6, 13, 0], [8, 9, 1], [10, 11, 0]]) {
      for (let yy = 0; yy < kh; yy++) px(ctx, kx + (((yy >> 2) + sway + ph) % 2), B - 4 - yy, yy % 3 ? '#3f9b4a' : '#57b860');
    }
    // the sleeper: swimmers drift side to side and bob slowly; bottom-dwellers lie on the sand and breathe
    const { M, rows, w, h } = sleepMap(lk);
    const span = 28 - w;
    const tri = (n, p) => { const k = (frame + seed) % (2 * p); return Math.round((k < p ? k : 2 * p - k) * n / p); };
    let x, y;
    if (M.floor) { x = Math.round(24 - w / 2) + 2; y = B - 3 - h + (frame % 8 < 4 ? 0 : 1) - 1; }
    else { x = 13 + (span > 0 ? tri(span, 60) : Math.round(span / 2)); y = T + 4 + Math.max(0, (B - 9 - T - h) >> 1) + tri(2, 10); }
    drawMap(ctx, rows, sleepPal(lk), Math.max(L + 1, x), y);
    // bubbles rising slowly: one from the sleeper, two from the plant corner
    const H = B - T - 8;
    for (const [bx, off, big] of [[x + 3, seed % H, 1], [40, (seed >>> 4) % H, 0], [41, ((seed >>> 4) + (H >> 1)) % H, 1]]) {
      const by = B - 6 - ((frame >> 1) + off) % H;
      if (by > T + 3) { px(ctx, bx + (by % 4 < 2 ? 0 : 1), by, '#d8f2ff'); if (big) px(ctx, bx + (by % 4 < 2 ? 0 : 1), by - 1, '#ffffff80'); }
    }
    // glass: a highlight down the left and a tint on top
    px(ctx, L + 2, T + 4, '#ffffff40', 1, 10); px(ctx, L + 3, T + 5, '#ffffff30', 1, 4); px(ctx, R - 2, T + 6, '#ffffff28', 1, 14);
    px(ctx, L, T, glass, R - L + 1, 1); px(ctx, L, B - 1, '#1d2a36', R - L + 1, 1);
    px(ctx, L - 1, T - 1, '#2a3440', R - L + 3, 2); px(ctx, 20, T - 3, '#2a3440', 8, 2); px(ctx, 21, T - 2, '#ffe9a8', 6, 1);   // lid and lamp
  }

  // ── Bot cabinet 24×36. News and mail bots are a printing press / mail sorter (same size)
  const CAB_W = 24, CAB_H = 36;
  function drawPress(ctx, b, frame) {
    ctx.clearRect(0, 0, CAB_W, CAB_H);
    const run = b.state === 'running', fail = b.state === 'fail';
    // paper creeping out while running
    const up = run ? (frame % 4) : 0;
    px(ctx, 6, 9 - up - (run ? 4 : 0), '#14151c', 12, 5 + up + (run ? 4 : 0));
    px(ctx, 7, 10 - up - (run ? 4 : 0), '#f7f5f2', 10, 4 + up + (run ? 4 : 0));
    for (let y = 12 - up - (run ? 4 : 0); y < 13; y += 2) px(ctx, 8, y, '#9aa0aa', 6 + ((y + frame) % 3), 1);
    px(ctx, 2, 13, '#14151c', 20, 21); const body = fail ? '#7a3434' : b.category === 'mail' ? '#8c5a3a' : '#5d6274';   // brown for the mail sorter
    px(ctx, 3, 14, body, 18, 19); px(ctx, 3, 14, shade(body, 1.25), 18, 1);
    px(ctx, 5, 13, '#14151c', 14, 2);                                  // paper slot
    px(ctx, 5, 18, '#0b0a12', 14, 7);
    if (run) { px(ctx, 6, 19, '#102a1c', 12, 5); px(ctx, 7, 20, '#4fe08a', 4 + (frame % 6), 1); px(ctx, 7, 22, '#9cf3c0', 8 - (frame % 4), 1); }
    else if (fail) { px(ctx, 6, 19, '#3a0d0d', 12, 5); for (let i = 0; i < 4; i++) { px(ctx, 10 + i, 20 + i, '#ff5a4a'); px(ctx, 13 - i, 20 + i, '#ff5a4a'); } }
    else px(ctx, 6, 19, '#151a2c', 12, 5);
    px(ctx, 6, 27, '#e0503a', 2, 2); px(ctx, 10, 27, '#3f9bff', 2, 2); px(ctx, 15, 27, run ? '#4fe08a' : '#3a3e4c', 3, 2);
    px(ctx, 4, 34, '#14151c', 4, 2); px(ctx, 16, 34, '#14151c', 4, 2);
  }
  // Other bots are server racks; the LED colour depends on the category
  const RACK_LED = { system: '#7fd1ff', data: '#4fe08a', image: '#ff7ad9', other: '#ffe14a' };
  function drawRack(ctx, b, frame) {
    ctx.clearRect(0, 0, CAB_W, CAB_H);
    const run = b.state === 'running', fail = b.state === 'fail', led = RACK_LED[b.category] || '#7fd1ff';
    px(ctx, 4, 3, '#14151c', 16, 31); px(ctx, 5, 4, fail ? '#4a2a2e' : '#2a2c3a', 14, 29); px(ctx, 5, 4, '#3a3e4c', 14, 1);
    for (let i = 0; i < 4; i++) {
      const y = 7 + i * 6;
      px(ctx, 6, y, '#0d1220', 12, 4);
      px(ctx, 7, y + 1, fail ? '#ff5a4a' : run && (frame + i) % 2 ? led : '#3a3e4c', 1, 2);
      px(ctx, 9, y + 1, fail ? '#7a3434' : run ? '#4fe08a' : '#3a3e4c', 1, 1);
      px(ctx, 12, y + 1, run ? shade(led, 0.55) : '#22304a', 5, 2);
      if (run) px(ctx, 12 + ((frame + i * 2) % 5), y + 1, led, 1, 2);
    }
    px(ctx, 5, 33, '#14151c', 3, 3); px(ctx, 16, 33, '#14151c', 3, 3);
  }
  function drawCabinet(ctx, b, frame) {
    if (b.category === 'news' || b.category === 'mail') return drawPress(ctx, b, frame);
    if (b.category !== 'game') return drawRack(ctx, b, frame);
    ctx.clearRect(0, 0, CAB_W, CAB_H);
    const body = b.state === 'fail' ? '#6b2a2a' : '#3b3550';
    px(ctx, 2, 1, '#15131f', 20, 34); px(ctx, 3, 2, body, 18, 32);
    px(ctx, 3, 2, b.state === 'running' ? '#ff7ad9' : '#6b5f8a', 18, 3);
    px(ctx, 5, 7, '#0b0a12', 14, 11);
    if (b.state === 'running') {
      px(ctx, 6, 8, '#102a1c', 12, 9);
      px(ctx, 6 + (frame % 10), 12 + ((frame >> 1) % 3), '#ffe14a', 2, 2);
      px(ctx, 6, 16, '#4fe08a', 12, 1);
    } else if (b.state === 'fail') {
      px(ctx, 6, 8, '#3a0d0d', 12, 9);
      for (let i = 0; i < 4; i++) { px(ctx, 10 + i, 10 + i, '#ff5a4a'); px(ctx, 13 - i, 10 + i, '#ff5a4a'); }
    } else {
      px(ctx, 6, 8, '#151a2c', 12, 9);
    }
    px(ctx, 3, 20, shade(body, 1.3), 18, 4);
    px(ctx, 7, 21, '#e0503a', 2, 2); px(ctx, 13, 21, '#3f9bff', 2, 2); px(ctx, 16, 22, '#ffd34a', 2, 1);
    px(ctx, 6, 28, '#15131f', 12, 1);
  }

  // ── Face for the status bar 16×11
  function drawHead(ctx, lk, noBowl) {   // noBowl: city.js draws the full fishbowl round its pedestrians itself
    ctx.clearRect(0, 0, 16, 11);
    drawMap(ctx, headRows(lk, true).rows, catPal(lk), 0, 0);
    drawEyes(ctx, 0, 0, lk, 'open');
    drawOutfit(ctx, 0, 0, lk, true);
    if (bowlOn(lk) && !noBowl) {   // the 16×11 face: a glass tint, the rim on the sides and a highlight
      px(ctx, 0, 3, '#7fd1ff38', 16, 8); px(ctx, 0, 1, '#e6f6ffd0', 1, 10); px(ctx, 15, 1, '#e6f6ffd0', 1, 10);
      px(ctx, 1, 0, '#e6f6ffd0', 14, 1); px(ctx, 1, 3, '#bfeaffb0', 14, 1); px(ctx, 2, 1, '#ffffffe0', 2, 1); px(ctx, 1, 2, '#ffffffe0', 1, 2);
    }
  }

  // ── Wall and floor patterns (data URLs)
  function tile(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d')); return c.toDataURL();
  }
  const FLOORS = {
    lobby: (g) => { px(g, 0, 0, '#ece7dc', 16, 16); px(g, 0, 0, '#d2cbbb', 8, 8); px(g, 8, 8, '#d2cbbb', 8, 8); px(g, 2, 2, '#ddd6c7', 2, 1); px(g, 11, 12, '#ddd6c7', 3, 1); },   // marble checker
    wood: (g) => { px(g, 0, 0, '#c08a55', 16, 16); px(g, 0, 7, '#a87444', 16, 1); px(g, 0, 15, '#a87444', 16, 1); px(g, 5, 0, '#a87444', 1, 7); px(g, 12, 8, '#a87444', 1, 7); px(g, 9, 3, '#c99868', 2, 1); },
    darkwood: (g) => { px(g, 0, 0, '#7d5f47', 16, 16); px(g, 0, 7, '#664c38', 16, 1); px(g, 0, 15, '#664c38', 16, 1); px(g, 4, 0, '#664c38', 1, 7); px(g, 11, 8, '#664c38', 1, 7); },
    tile: (g) => { px(g, 0, 0, '#e8e4da', 16, 16); px(g, 0, 0, '#cfc8b8', 16, 1); px(g, 0, 8, '#cfc8b8', 16, 1); px(g, 0, 0, '#cfc8b8', 1, 16); px(g, 8, 0, '#cfc8b8', 1, 16); },
    beige: (g) => { px(g, 0, 0, '#d9c7a3', 16, 16); px(g, 0, 0, '#c4b089', 16, 1); px(g, 0, 0, '#c4b089', 1, 16); },
    carpet: (g) => { px(g, 0, 0, '#5d6aa0', 16, 16); for (let i = 0; i < 16; i += 4) px(g, i + ((i >> 2) % 2) * 2, i, '#6c7ab3'); },
    purple: (g) => { px(g, 0, 0, '#8c5d8f', 16, 16); for (let i = 0; i < 16; i += 4) px(g, i, (i * 3) % 16, '#9d6ea0'); },
    server: (g) => { px(g, 0, 0, '#34424a', 16, 16); px(g, 0, 0, '#2a363d', 16, 1); px(g, 0, 0, '#2a363d', 1, 16); px(g, 8, 8, '#3d4c55', 1, 1); },
    neon: (g) => { px(g, 0, 0, '#2c2640', 16, 16); px(g, 0, 0, '#3a3254', 8, 8); px(g, 8, 8, '#3a3254', 8, 8); },
  };
  function floorURL(kind) { return tile(16, 16, FLOORS[kind] || FLOORS.wood); }

  function wallURL(color, deco, night, h = 28) {
    return tile(64, h, (g) => {
      px(g, 0, 0, color, 64, h); px(g, 0, 0, shade(color, 0.75), 64, 2); px(g, 0, h - 3, shade(color, 0.6), 64, 3);
      if (deco === 'plain') {   // wall for wall-mounted screens: panel seams, no window
        px(g, 0, 0, shade(color, 0.9), 1, h - 3); px(g, 32, 2, shade(color, 0.93), 1, h - 5);
        return;
      }
      // window
      px(g, 5, 4, '#e9e3d8', 26, 18);
      px(g, 6, 5, night ? '#1c2448' : '#8fd0f5', 24, 16);
      if (species === 'ocean') seaView(g, 6, 5, 24, 16, night);
      else if (night) { px(g, 24, 7, '#f5e9a8', 3, 3); px(g, 9, 9, '#ffffff'); px(g, 15, 6, '#ffffff'); px(g, 19, 13, '#ffffff'); }
      else { px(g, 9, 8, '#ffffff', 6, 2); px(g, 10, 7, '#ffffff', 3, 1); px(g, 22, 7, '#ffe38a', 3, 3); px(g, 6, 17, '#7cc16a', 24, 4); }
      px(g, 17, 5, '#e9e3d8', 1, 16); px(g, 6, 12, '#e9e3d8', 24, 1);
      // decoration
      const x = 38;
      if (deco === 'plant') { px(g, x + 6, 16, '#a0522d', 8, 7); px(g, x + 5, 15, '#7a3c1e', 10, 2); px(g, x + 7, 8, '#3f9b4a', 6, 7); px(g, x + 5, 10, '#57b860', 3, 4); px(g, x + 12, 9, '#57b860', 3, 4); }
      else if (deco === 'board') { px(g, x, 5, '#f4f4f4', 22, 15); px(g, x + 2, 8, '#e0503a', 8, 1); px(g, x + 2, 11, '#3f74d6', 14, 1); px(g, x + 2, 14, '#4fa860', 10, 1); }
      else if (deco === 'shelf') { px(g, x, 20, '#6b4a2e', 22, 2); [['#e0503a', 6], ['#3f74d6', 8], ['#f2c14e', 7], ['#4fa860', 8], ['#b06ad0', 6]].forEach(([c, h], i) => px(g, x + 1 + i * 4, 20 - h, c, 3, h)); }
      else if (deco === 'clock') { px(g, x + 6, 5, '#2a2a2a', 12, 12); px(g, x + 7, 6, '#ffffff', 10, 10); px(g, x + 11, 7, '#2a2a2a', 1, 5); px(g, x + 12, 11, '#2a2a2a', 3, 1); }
      else if (deco === 'poster') { px(g, x + 2, 4, '#ff7ad9', 18, 16); px(g, x + 4, 6, '#2c2640', 14, 12); px(g, x + 8, 9, '#ffe14a', 6, 6); }
      else if (deco === 'mail') { px(g, x + 1, 6, '#c0392b', 20, 14); px(g, x + 3, 9, '#f4f4f4', 16, 8); px(g, x + 3, 9, '#d8d8d8', 8, 4); px(g, x + 11, 9, '#d8d8d8', 8, 4); }
      else if (deco === 'info') { px(g, x + 3, 4, '#f4f1e6', 16, 16); px(g, x + 4, 5, '#2f6f8f', 14, 14); px(g, x + 10, 7, '#f4f1e6', 2, 2); px(g, x + 9, 10, '#f4f1e6', 3, 1); px(g, x + 10, 11, '#f4f1e6', 2, 5); px(g, x + 9, 16, '#f4f1e6', 4, 1); }   // "i" information sign
      else if (deco === 'lamp') { px(g, x + 8, 4, '#f2d36b', 8, 5); px(g, x + 11, 9, '#6b6b6b', 2, 14); }
    });
  }

  // Aquaffice: the office windows look out on the sea (blue water, light from above, bubbles, a fish, kelp and sand).
  function seaView(g, x, y, w, h, night) {
    px(g, x, y, night ? '#0c2a4c' : '#3a9ad0', w, h); px(g, x, y, night ? '#163a5e' : '#6ac0ea', w, 3); px(g, x, y, night ? '#2a5a7e' : '#bdeaff', w, 1);
    px(g, x, y + h - 2, night ? '#3a4a5e' : '#e6d6a8', w, 2);
    for (const [dx, hh] of [[2, 6], [4, 4], [w - 4, 7], [w - 6, 4]]) px(g, x + dx, y + h - 2 - hh, night ? '#1e4a3a' : '#3f9a5a', 1, hh);
    const fc = night ? '#5ff0d8' : '#ffb04a';
    px(g, x + (w >> 1) - 1, y + (h >> 1), fc, 3, 2); px(g, x + (w >> 1) - 2, y + (h >> 1), fc, 1, 1); px(g, x + (w >> 1) - 2, y + (h >> 1) + 1, fc, 1, 1);
    for (const [dx, dy] of [[w - 5, 6], [w - 4, 3], [3, 8]]) px(g, x + dx, y + dy, night ? '#9fd8ff' : '#ffffff');
  }

  // ── Wall monitor (CPU · GPU · RAM) 40×32: label and % in a 3×5 dot font, plus a bar graph.
  const FONT = {
    C: '111100100100111', P: '111101111100100', U: '101101101101111', G: '111100101101111', R: '110101110101101',
    A: '010101111101101', M: '101111111101101', N: '110101101101101', '%': '101001010100101',
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  };
  function drawText(ctx, x, y, str, color) {
    for (const ch of String(str)) {
      const g = FONT[ch];
      if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') px(ctx, x + (i % 3), y + ((i / 3) | 0), color);
      x += 4;
    }
  }
  const GAUGE_W = 40, GAUGE_H = 32, GAUGE_N = 34;   // GAUGE_N = bars in the graph
  let gaugeFrame = 'display';
  const setGaugeFrame = (v) => { gaugeFrame = v === 'frame' ? 'frame' : 'display'; };
  function drawGauge(ctx, label, pct, hist, color) {
    ctx.clearRect(0, 0, GAUGE_W, GAUGE_H);
    // Wall-mounted display (no desk stand): slim bezel, power LED, soft shadow on the wall.
    // gaugeFrame = 'display' (default) | 'frame' (wooden picture frame) — a hook for future office themes.
    if (gaugeFrame === 'frame') {
      px(ctx, 0, 0, '#5e3a20', 40, 28); px(ctx, 1, 1, '#a8774a', 38, 26); px(ctx, 2, 2, '#5e3a20', 36, 24);
    } else {
      px(ctx, 0, 0, '#0c0d12', 40, 28); px(ctx, 1, 1, '#2a2c3a', 38, 26); px(ctx, 1, 1, '#3a3d50', 38, 1);
      px(ctx, 36, 26, '#4fe08a');
    }
    px(ctx, 2, 2, '#0d1220', 36, 23);
    px(ctx, 2, 28, '#00000033', 38, 2);
    const hot = pct != null && pct >= 85;
    const c = hot ? '#ff5a4a' : color;
    drawText(ctx, 4, 4, label, color);
    const val = pct == null ? '' : Math.round(pct) + '%';
    drawText(ctx, 37 - (val.length * 4 - 1), 4, val, hot ? '#ff5a4a' : '#f4efe6');
    for (let x = 3; x < 37; x += 2) px(ctx, x, 17, '#22304a');          // 50% line
    const n = hist.length, x0 = 3 + (GAUGE_N - n);
    hist.forEach((v, i) => {
      const hh = Math.max(v > 0 ? 1 : 0, Math.round(Math.min(100, v) / 100 * 14));
      if (!hh) return;
      px(ctx, x0 + i, 24 - hh, v >= 85 ? '#ff5a4a' : c, 1, hh);
      px(ctx, x0 + i, 24 - hh, '#ffffff80', 1, 1);
    });
  }

  // ── Control-room wall: window 18×24, notice board 26×24 (badge = new items) ──
  const WIN_W = 18, WIN_H = 24, NOTE_W = 26, NOTE_H = 24;
  function drawWindow(g, night) {
    g.clearRect(0, 0, WIN_W, WIN_H);
    const fr = '#e9e3d8';
    px(g, 0, 0, fr, WIN_W, WIN_H - 2); px(g, 1, 1, night ? '#1c2448' : '#8fd0f5', WIN_W - 2, WIN_H - 4);
    if (species === 'ocean') seaView(g, 1, 1, WIN_W - 2, WIN_H - 4, night);
    else if (night) { px(g, 11, 3, '#f5e9a8', 3, 3); px(g, 4, 5, '#ffffff'); px(g, 7, 9, '#ffffff'); px(g, 13, 13, '#ffffff'); px(g, 3, 15, '#ffffff'); }
    else { px(g, 3, 5, '#ffffff', 6, 2); px(g, 4, 4, '#ffffff', 3, 1); px(g, 11, 3, '#ffe38a', 3, 3); px(g, 1, WIN_H - 8, '#7cc16a', WIN_W - 2, 5); }
    px(g, (WIN_W >> 1) - 1, 1, fr, 2, WIN_H - 4); px(g, 1, 10, fr, WIN_W - 2, 1);
    px(g, 0, WIN_H - 2, '#cfc8b8', WIN_W, 2);   // sill
  }
  function drawNoteBoard(g, n) {
    g.clearRect(0, 0, NOTE_W, NOTE_H);
    px(g, 0, 1, '#5e3a20', 26, 21); px(g, 1, 2, '#c99a62', 24, 19);
    for (const [x, y] of [[3, 17], [9, 4], [17, 18], [22, 12], [6, 11], [14, 9]]) px(g, x, y, '#b98550');
    const note = (x, y, w, h, c) => { px(g, x, y, c, w, h); px(g, x + 1, y + 2, '#00000030', w - 2, 1); if (h > 5) px(g, x + 1, y + 4, '#00000030', w - 3, 1); px(g, x + (w >> 1), y, '#e0503a'); };
    note(3, 4, 7, 8, '#f7f5f2'); note(12, 5, 6, 6, '#ffe38a'); note(19, 4, 5, 7, '#f3a7b5'); note(11, 13, 8, 5, '#7fd1ff'); note(4, 14, 5, 5, '#f7f5f2');
    if (n > 0) {   // red badge with the count
      const s = n > 99 ? '99' : String(n), w = s.length * 4 + 3;
      px(g, NOTE_W - w, 0, '#14151c', w, 9); px(g, NOTE_W - w + 1, 1, '#e0503a', w - 2, 7);
      drawText(g, NOTE_W - w + 2, 2, s, '#ffffff');
    }
  }

  // ── Wall clock 14×14 showing the real time ──
  const CLOCK_W = 14, CLOCK_H = 14;
  const DIAL = ['....oooooo....', '..oowwwwwwoo..', '.owwwwwwwwwwo.', '.owwwwwwwwwwo.', 'owwwwwwwwwwwwo', 'owwwwwwwwwwwwo', 'owwwwwwwwwwwwo',
    'owwwwwwwwwwwwo', 'owwwwwwwwwwwwo', 'owwwwwwwwwwwwo', '.owwwwwwwwwwo.', '.owwwwwwwwwwo.', '..oowwwwwwoo..', '....oooooo....'];
  function drawClock(g, date) {
    g.clearRect(0, 0, CLOCK_W, CLOCK_H);
    drawMap(g, DIAL, { o: '#14151c', w: '#f7f5f2' }, 0, 0);
    for (const [x, y] of [[6, 1], [7, 1], [12, 6], [12, 7], [6, 12], [7, 12], [1, 6], [1, 7]]) px(g, x, y, '#9aa0aa');   // 12 · 3 · 6 · 9 ticks
    const hand = (turn, len, color) => {      // turn: 0–1 (0 = 12 o'clock)
      const a = turn * Math.PI * 2;
      for (let i = 1; i <= len * 2; i++) px(g, Math.round(6.5 + Math.sin(a) * i / 2 - 0.5), Math.round(6.5 - Math.cos(a) * i / 2 - 0.5), color);
    };
    const m = date.getMinutes(), h = date.getHours() % 12;
    hand(m / 60, 5, '#3a3e4c'); hand((h + m / 60) / 12, 3, '#14151c');
    px(g, 6, 6, '#e0503a', 2, 2);
  }

  // ── Floor props: plants 16×26 (3 kinds), cat tower 28×44 ──
  const PLANT_W = 16, PLANT_H = 26, TOWER_W = 28, TOWER_H = 44;
  function drawPlant(g, v) {
    g.clearRect(0, 0, PLANT_W, PLANT_H);
    const d = '#2f7d3a', m = '#3f9b4a', l = '#57b860', hl = '#8fdc8f';
    if (v === 1) {            // snake plant
      [[4, 6], [6, 3], [8, 5], [10, 2], [12, 7]].forEach(([x, y], i) => { px(g, x, y, i % 2 ? m : l, 2, 19 - y); px(g, x, y, hl, 1, 2); px(g, x + 1, y + 3, d, 1, 15 - y); });
    } else if (v === 2) {     // cactus
      px(g, 6, 7, m, 4, 12); px(g, 7, 6, m, 2, 1); px(g, 6, 7, l, 1, 12);
      px(g, 2, 9, m, 2, 5); px(g, 2, 13, m, 4, 2); px(g, 12, 10, m, 2, 5); px(g, 10, 14, m, 4, 2);
      for (const [x, y] of [[8, 9], [8, 13], [3, 10], [13, 12]]) px(g, x, y, hl);
      px(g, 7, 4, '#ff7ad9', 2, 2);
    } else {                  // round leaves
      px(g, 4, 8, m, 8, 11); px(g, 2, 10, l, 4, 6); px(g, 10, 9, l, 4, 7); px(g, 6, 4, l, 4, 5); px(g, 5, 6, d, 2, 2); px(g, 9, 12, d, 2, 3);
      for (const [x, y] of [[7, 5], [3, 11], [11, 10], [6, 13]]) px(g, x, y, hl);
      px(g, 7, 17, d, 2, 2);
    }
    px(g, 3, 18, '#7a3c1e', 10, 2); px(g, 4, 20, '#a0522d', 8, 5); px(g, 4, 20, '#b8643a', 2, 5); px(g, 5, 25, '#7a3c1e', 6, 1);
  }
  function drawTower(g, frame) {
    g.clearRect(0, 0, TOWER_W, TOWER_H);
    const post = (x, y, h) => { px(g, x, y, '#d9c7a3', 3, h); for (let i = y + 1; i < y + h; i += 2) px(g, x, i, '#b89f74', 3, 1); };
    const deck = (x, y, w) => { px(g, x, y, '#5e3669', w, 3); px(g, x, y, '#9a68a8', w, 1); };
    post(6, 14, 27); post(19, 5, 36);
    deck(15, 3, 12); deck(1, 12, 14); deck(13, 24, 14);
    px(g, 9, 31, '#7b4b8a', 11, 10); px(g, 9, 31, '#9a68a8', 11, 1); px(g, 12, 34, '#2c2640', 5, 7); px(g, 13, 33, '#2c2640', 3, 1);   // hidey-hole
    px(g, 1, 41, '#5a4330', 26, 3); px(g, 1, 41, '#8c6b4f', 26, 1);
    const sway = frame % 8 < 4 ? 0 : 1;                                                           // dangling ball
    px(g, 3 + sway, 15, '#f4efe6', 1, 5); px(g, 2 + sway, 20, '#ff7ad9', 3, 3); px(g, 2 + sway, 20, '#ffb3ea', 1, 1);
  }

  window.Sprites = {
    look, hash, idleAct, drawRoamer, ROAM_W, ROAM_H, setSpecies, getSpecies, SPECIES, ANIMALS, DINOS, SEA, ALL_ANIMALS, SWIM, animalsFor, setCityTheme, bowlOn, swims, drawBowl, diveOn, drawDiveHelmet, DOG_KEYS, setGaugeFrame, drawDesk, drawChair, drawAppIcon, drawSofa, drawCabinet, drawHead, floorURL, wallURL, drawGauge, drawWindow, drawNoteBoard, drawPlant, drawTower, drawClock, FUR_KEYS, OUTFITS,
    DESK_W, DESK_H, SOFA_W, SOFA_H, CAB_W, CAB_H, GAUGE_W, GAUGE_H, GAUGE_N, WIN_W, WIN_H, NOTE_W, NOTE_H, CLOCK_W, CLOCK_H, PLANT_W, PLANT_H, TOWER_W, TOWER_H,
  };
})();
