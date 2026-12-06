/* sprites.js — all pixel art, drawn in code (no image files). Exposes window.Sprites.
 *
 * EN: Every agent is a cat in clothes. Fur, ear shape and shirt come from a hash of the session id, so a cat
 *     always looks the same; office.json can pick `fur` and `outfit`. Functions draw at logical-pixel size onto
 *     a 2D context; CSS scales the canvas up (image-rendering: pixelated) and office.js can smooth it with EPX.
 *     Start at look() and drawDesk(). setSpecies('dog' | 'zoo' | 'dino' | 'ocean' | 'toy') turns the cats into dogs, a mix of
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
  const SPECIES = ['cat', 'dog', 'zoo', 'dino', 'ocean', 'toy'];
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
  // Toyffice: every agent a toy from the toy box (original, generic toys: no film, TV or brand characters). Not part of the zoo mix.
  Object.assign(ZOO, {
    teddy: [{ f: '#c98a4a', p: '#d8574a', q: '#6a3c1c', w: '#f3d9ae', o: '#3a2010', i: '#f3d9ae', e: '#1a100a', n: '#3a2010', paw: '#f3d9ae' },
             { f: '#8a5a3c', p: '#e8b84a', q: '#f3e2c4', w: '#e2c49a', o: '#2a160c', i: '#e2c49a', e: '#120a06', n: '#2a160c', paw: '#e2c49a' },
             { f: '#f1e4cf', p: '#7fb0d8', q: '#a8876a', w: '#fffaf0', o: '#6a5240', i: '#f4b8c0', e: '#2a1c14', n: '#8a5a4a', paw: '#fffaf0' }],
    robot: [{ f: '#d9534a', q: '#8a2a26', w: '#f6efe0', o: '#3a1614', k: '#1e2430', m: '#3a1614', E: '#f2c14e', n: '#4fe08a', e: '#ffe14a', paw: '#b8bcc6' },
             { f: '#3fa8a0', q: '#1f6a66', w: '#f2f6ee', o: '#0f302e', k: '#162028', m: '#0f302e', E: '#f08a3a', n: '#ff5a4a', e: '#aef6ff', paw: '#c8ccd4' },
             { f: '#aab2c0', q: '#6a7284', w: '#f4f6fa', o: '#2a2e3a', k: '#20222c', m: '#2a2e3a', E: '#e0503a', n: '#ffcf3f', e: '#7fe08a', paw: '#e0503a' }],
    duck: [{ f: '#f8d23a', q: '#dba81e', w: '#fff6c0', p: '#f6a05a', b: '#f08a2a', m: '#b8501a', o: '#5a3c0c', e: '#1a1408', paw: '#f08a2a' },
            { f: '#f6a0c0', q: '#d8709a', w: '#ffe6f0', p: '#f27a9a', b: '#f6c84a', m: '#b8802a', o: '#5a2440', e: '#1c0e16', paw: '#f6c84a' },
            { f: '#8adcc0', q: '#52b094', w: '#e6fff4', p: '#f6a0a0', b: '#f08a4a', m: '#b0501a', o: '#1c4a3c', e: '#0e1c16', paw: '#f08a4a' }],
    piggybank: [{ f: '#f6a8b8', q: '#e87a94', w: '#fff0f4', p: '#f2788e', i: '#e87a94', n: '#8a3a4e', m: '#3a1a24', E: '#f2c14e', o: '#6a2c3c', e: '#2a1018', paw: '#e87a94' },
                 { f: '#a8cdf0', q: '#f6a0b0', w: '#f2f8ff', p: '#f6a0b0', i: '#7aa8d8', n: '#a04a5e', m: '#1c2a44', E: '#f2c14e', o: '#2c4468', e: '#101a2c', paw: '#7aa8d8' },
                 { f: '#f6efdf', q: '#e8846b', w: '#ffffff', p: '#f6b0a0', i: '#e0c8a0', n: '#8a4a3a', m: '#3a2a1c', E: '#d8dce4', o: '#6a5a44', e: '#2a2018', paw: '#e0c8a0' }],
    bunny: [{ f: '#cbb8e8', p: '#f6d86a', q: '#8a6ab8', w: '#fbf6ff', i: '#f6a8c0', n: '#e8708a', o: '#3e2e5a', e: '#1a1226', paw: '#fbf6ff' },
             { f: '#e6d2b0', p: '#7fc0b0', q: '#8a6a44', w: '#fffaf0', i: '#f2a8a8', n: '#d86a6a', o: '#4a3620', e: '#1c140c', paw: '#fffaf0' },
             { f: '#f4f2ee', p: '#f29aa6', q: '#a04a5e', w: '#ffffff', i: '#a8cdf0', n: '#e8708a', o: '#5a5660', e: '#1c1a22', paw: '#ffffff' }],
    sockmonkey: [{ f: '#9a8a78', p: '#7c6e5e', q: '#f4ecdc', w: '#f8f0e0', m: '#d8483a', E: '#d8483a', i: '#f4ecdc', o: '#33281e', e: '#16100c', paw: '#f4ecdc' },
                  { f: '#4a5c8a', p: '#3a4a74', q: '#f2efe6', w: '#f6f2e8', m: '#f08a3a', E: '#f2c14e', i: '#f2efe6', o: '#1a2038', e: '#0e1018', paw: '#f2efe6' },
                  { f: '#7a9a5a', p: '#62804a', q: '#fbf3dc', w: '#fbf3dc', m: '#c8404a', E: '#e88a3a', i: '#fbf3dc', o: '#22301a', e: '#10160c', paw: '#fbf3dc' }],
    // a building-block buddy: a brick head with two studs and a printed face (an original figure, one colour from head to belt)
    blocky: [{ f: '#e8503a', q: '#8a2a26', w: '#ffd0c0', p: '#ff9a8a', m: '#3a1614', b: '#3f74d6', i: '#f6e3c8', o: '#3a1614', e: '#1a100a', paw: '#f6e3c8' },
             { f: '#3f8ad8', q: '#1f4a8a', w: '#d6ecff', p: '#f6a0b0', m: '#12284a', b: '#f2c14e', i: '#f6e3c8', o: '#12284a', e: '#0c1424', paw: '#f6e3c8' },
             { f: '#5ab86a', q: '#2a6a3a', w: '#dcffe0', p: '#f6a0a0', m: '#143a1e', b: '#e8503a', i: '#f6e3c8', o: '#143a1e', e: '#0c1a10', paw: '#f6e3c8' }],
    // a little plastic toy person: a stud on its head, a printed face and shirt, clip hands
    figure: [{ f: '#f6d27a', E: '#6a3c1c', b: '#3f74d6', q: '#2b3a5a', w: '#ffffff', p: '#f29a8a', m: '#5a2a1a', i: '#f6d27a', o: '#3a2414', e: '#1a100a', paw: '#f6d27a' },
             { f: '#e9b98a', E: '#2a2a32', b: '#d8483a', q: '#4a4f63', w: '#ffffff', p: '#f29a8a', m: '#5a2a1a', i: '#e9b98a', o: '#2e1c14', e: '#1a100a', paw: '#e9b98a' },
             { f: '#b98058', E: '#e8b84a', b: '#3fa86a', q: '#6a4a2a', w: '#ffffff', p: '#e8846b', m: '#3a1a10', i: '#b98058', o: '#2a160c', e: '#120a06', paw: '#b98058' }],
  });
  const ANIMALS = ['cat', 'dog', 'rabbit', 'bear', 'panda', 'fox', 'penguin', 'raccoon'];
  const DINOS = ['trex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'pterodactyl', 'raptor'];
  const SEA = ['octopus', 'fish', 'shark', 'crab', 'jellyfish', 'seal', 'penguin', 'turtle', 'whale', 'pufferfish'];
  const TOYS = ['teddy', 'robot', 'duck', 'piggybank', 'bunny', 'sockmonkey', 'blocky', 'figure'];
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
  const animalsFor = (sp) => (sp === 'dino' ? DINOS : sp === 'ocean' ? SEA : sp === 'toy' ? TOYS : sp === 'zoo' ? ALL_ANIMALS : []);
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
    brachiosaurus: { hx: 9, rows: [
      '....................ooooooo........',
      '..................oofffffffoo......',
      '.................offfqfffqffffo....',
      '................offffffffffffffo...',
      '..ooooo........offffffqfffffffffo..',
      '.offfffoooooooooffffffffffffffffo..',
      'offoofffffffffffffffffffffffffffoo.',
      'ofwwwnfffffffffffffffffffffffffffoo',
      '.owwwwwoooooooofffwwwwwwwwwfffffffo',
      '..ooooo.......offfowwwwwwwofffooooo',
      '..............ooooooooooooooooo....'] },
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
  // Toys asleep: the teddy and the bunny lie like the bear and the rabbit; the others have their own shapes.
  Object.assign(SLEEP, {
    teddy: SLEEP.bear, bunny: SLEEP.rabbit,
    robot: { hx: 10, rows: [
      '....oEo......................',
      '.oooooooo..oooooooooooooo....',
      '.oqffffqo.oqffffffffffffqo...',
      '.ofkkkkfooofwwmwwnfffffffoEE.',
      '.ofkEEkfoffffwwwwffffffffoE.E',
      '.ofkkkkfooofffffffffffffffoEE',
      '.oqmwmwqo.oqffffffffffffqo...',
      '.oooooooo..oooPPoooooPPoo....',
      '.............oPPo...oPPo.....'] },
    duck: { hx: 9, rows: [
      '...oooo.....................',
      '..offffo....................',
      '.offwfffo..........oo.......',
      'obbfoofffo.......oofo.......',
      'obbbfffffoooooooofffo.......',
      '.oooffffffffffffffffo.......',
      '...offqqfffffffqqqffo.......',
      '...offfqqqqqqqqqffffo.......',
      '....offfffffffffffoo........',
      '.....oooooooooooooo.........'] },
    piggybank: { hx: 9, rows: [
      '..............oEEo..........',
      '....oo.....oooommoooo.......',
      '...oiio..oofffffffffoo......',
      '.ooofffoofffwwfffffffffo....',
      'oqqffoofffffwffffffffffffo..',
      'oqnffffffffffffffffffffffo.o',
      'oqqfpffffffffffqqfqqfffffoo.',
      '.ooffffffffffffqqqqqffffo...',
      '...offfffffffffffqffffo.....',
      '....offoooooooooooooffo.....',
      '....oPPo............oPPo....'] },
    blocky: { hx: 9, rows: [
      '..oo..oo....................',
      '.oooooooo..ooooooooooooo....',
      '.offwfffo.offffffffffffo....',
      '.offffffoooffffffqfffffobbo.',
      '.ofoofoofoiffffffqfffffobbbo',
      '.offffffoooffffffqfffffobbo.',
      '.offmmffo.offffffffffffo....',
      '.oooooooo..ooooooooooooo....'] },
    figure: { hx: 9, rows: [
      '...oo.......................',
      '.oooooooo..ooooooooooooo....',
      '.offwfffo.obbbbbbbbbbbbo....',
      '.offffffooobbbbbwbbbbbboqqo.',
      '.ofoofoofofbbbbbwbbbbbboqqqo',
      '.offffffooobbbbbbbbbbbboqqo.',
      '.offmmffo.obbbbbbbbbbbbo....',
      '.oooooooo..ooooooooooooo....'] },
    sockmonkey: { hx: 10, rows: [
      '.oEo.........................',
      '.oEEoooo.....................',
      '.oqqqqqqo..ooooooooooooo.....',
      'offfffffo.oqqffffffqqfffoo...',
      'offoofoofooqqffpfffqqfffffo..',
      'oiffffffioffffffffpffqqffffo.',
      '.owwwwwwoofffpfffffffqqffffo.',
      '.owmmmmwoffffffffffffqqffffo.',
      '..owwwwooooqqfffffqqfffffoo..',
      '...oooo...oPPooooooPPoooo....'] },
  });
  function sleepMap(lk) {
    const key = lk.animal === 'dog' ? (lk.head === 'dogUp' ? 'dogUp' : 'dogFlop') : lk.animal;
    const M = SLEEP[key] || SLEEP.cat;
    const rows = M.rows.slice();
    const set = (r, c, str) => { if (rows[r]) rows[r] = rows[r].slice(0, c) + str + rows[r].slice(c + str.length); };
    if (lk.fold && M.fold) M.fold.forEach(([r, str]) => (rows[r] = str));
    if (lk.fur.mark === 'spots' && M.spots) M.spots.forEach(([r, c]) => { if ('fE'.includes(rows[r]?.[c])) set(r, c, 'q'); });
    if (key === 'cat' && lk.tabby < 4 && lk.fur.q !== lk.fur.f) {   // tabby: stripes down the back and the flank, a second mark on the head
      for (const c of [12, 15, 18, 21]) for (const r of [3, 4, 5].slice(0, 2 + (c % 2))) if (rows[r][c] === 'f') set(r, c, 'q');
      for (const c of [13, 17]) for (const r of [7, 8]) if (rows[r][c] === 'f') set(r, c, 'q');
      if (rows[3][4] === 'f') set(3, 4, 'q');
    }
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
    else if (species === 'dino' || species === 'ocean' || species === 'toy') {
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
      tabby: animal === 'cat' ? (h >>> 21) % 5 : 0,   // forehead and cheek markings (tabbyRows)
      shirt: kind === 'shell' ? '#8b8f99' : SHIRTS[(h >>> 7) % SHIRTS.length],
      tie: TIE[kind] || null,
      xh: hash(id + '#xmas'), npc: kind === 'npc',   // Christmas theme costume pick (xmasOf)
    };
    // office.json `fur`: a cat coat for cats, a dog coat (shiba, beagle, …) for dogs
    if (animal === 'cat' && FUR[o.fur]) { lk.furKey = o.fur; lk.fur = FUR[o.fur]; }
    if (animal === 'dog' && DOG[o.fur]) { lk.furKey = o.fur; lk.fur = DOG[o.fur]; lk.head = DOG[o.fur].ears === 'up' ? 'dogUp' : 'dogFlop'; }
    lk.dark = !!lk.fur.dark || ['tuxedo', 'black'].includes(lk.furKey);
    if (Array.isArray(o.acc)) { const a = o.acc.filter((k) => ACC[k]); if (a.length) lk.acc = a; }   // accessories, one per slot (drawAcc)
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
  // ── Christmas theme costumes (city theme 'christmas') / 크리스마스 테마의 옷 / クリスマステーマの衣装
  // EN: Picked at draw time from the look's hash, so switching the theme off restores everyone at once. Santa hat (most),
  //     full Santa suit, reindeer antlers with a red nose, elf hat and tunic, or a striped scarf. Everyone gets one, whatever
  //     outfit is set in office.json (the costume replaces it while the theme is on); the concierge is Santa.
  // KO: 그릴 때 해시로 고르므로 테마를 끄면 바로 원래대로다. 산타 모자(가장 많음)·산타 옷·사슴뿔과 빨간 코·요정 모자와 옷·줄무늬
  //     목도리. office.json 으로 정한 옷은 그대로 두고, 모자가 없는 옷에만 산타 모자를 씌운다. 안내 직원은 산타다.
  // JA: 描く時にハッシュで選ぶので、テーマを切るとすぐ元に戻る。サンタ帽（最多）・サンタ服・トナカイの角と赤い鼻・エルフの帽子と服・
  //     しましまのマフラー。office.json で決めた服はそのままで、帽子のない服にだけサンタ帽をかぶせる。受付はサンタ。
  // More costumes (jacket colours here, hats and trimmings in drawXmas): snowman, Christmas tree, wrapped gift, candy-cane
  // beanie, angel, gingerbread, fairy lights, nutcracker, knitted jumper with earmuffs, Christmas pudding hat, Mrs Claus.
  const XMAS = {
    santa: { shirt: '#c8372d', tie: '#f7f5f2' }, elf: { shirt: '#2f8f4a', tie: '#c8372d' },
    snowman: { shirt: '#f4f6fa' }, tree: { shirt: '#2f8f4a' }, gift: { shirt: '#3f74d6', tie: '#f2c14e' },
    angel: { shirt: '#f7f5f2', tie: '#f2c14e' }, ginger: { shirt: '#b5713a' }, nutcracker: { shirt: '#c8372d', tie: '#f2c14e' },
    sweater: { shirt: '#b02a3a' }, mrs: { shirt: '#c8372d' },
  };
  const XMAS_MIX = ['hat', 'santa', 'deer', 'elf', 'scarf', 'snowman', 'tree', 'gift', 'candy', 'angel', 'ginger', 'lights',
    'nutcracker', 'sweater', 'pudding', 'mrs', 'hat', 'santa', 'deer', 'sweater', 'candy', 'hat'];
  function xmasOf(lk) {
    if (cityTheme !== 'christmas') return '';
    const noHat = (HEADS[lk.head] || {}).noHat;
    if (lk.npc) return 'santa';
    const k = XMAS_MIX[(lk.xh || 0) % XMAS_MIX.length];
    return noHat && !XMAS[k] && k !== 'candy' && k !== 'lights' ? 'scarf' : k;
  }
  function drawXmas(ctx, x, y, lk, k, headOnly, lift) {
    const HD = HEADS[lk.head] || {}, drop = (HD.hatDrop || 0) + (HD.hatDy || 0) - (lift && HD.neck ? HD.neck.n : 0);
    const P = (dx, dy, c, ww = 1, hh = 1) => px(ctx, x + dx, y + dy, c, ww, hh);
    const H = (dx, dy, c, ww = 1, hh = 1) => HD.noHat ? 0 : px(ctx, x + dx, y - lift + drop + dy, c, ww, hh);
    const red = '#d8352a', redD = '#a82820', fur = '#f7f5f2', furD = '#d9d4cc', green = '#2f9a4a', greenD = '#237a3a', gold = '#f2c14e', ink = '#14151c';
    if (k === 'hat' || k === 'santa') {   // red cap, white brim, the tip flopping right with a pompom
      H(6, -1, red, 4); H(5, 0, red, 7); H(4, 1, red, 9); H(4, 2, redD, 8); H(11, 2, red, 2); H(3, 3, fur, 10); H(3, 3, furD); H(12, 3, furD);
      H(12, 1, fur, 2, 2); H(13, 2, furD);
    } else if (k === 'deer') {            // antlers (the red nose comes from catPal)
      const a = '#9a6a3c', b = '#c89a64';
      for (const [c0, s] of [[5, -1], [10, 1]]) { H(c0, 0, a, 1, 3); H(c0 + s, -1, b); H(c0 - s, -1, a); H(c0 + s, 1, a); H(c0 + 2 * s, 0, b); }
    } else if (k === 'elf') {             // pointed green hat, red band, a bell on the tip
      H(7, -1, green, 2); H(6, 0, green, 4); H(5, 1, green, 6); H(4, 2, greenD, 8); H(3, 3, red, 10); H(9, -1, gold);
    }
    else if (k === 'snowman') {         // black top hat with a red band (the carrot nose comes from catPal)
      H(5, -2, '#23242e', 6, 4); H(5, 2, red, 6); H(3, 3, '#23242e', 10); H(6, -2, '#3a3c4a', 1, 3);
    } else if (k === 'tree') {            // a little fir on the head: baubles and a gold star
      H(7, 0, green, 2); H(6, 1, green, 4); H(5, 2, greenD, 6); H(4, 3, green, 8); H(7, -1, gold, 2); H(6, 2, red); H(9, 1, '#6fb0ff'); H(10, 3, gold); H(5, 3, red);
    } else if (k === 'gift') {            // a ribbon bow
      H(5, 1, red, 2, 2); H(9, 1, red, 2, 2); H(4, 0, red, 2); H(10, 0, red, 2); H(7, 2, redD, 2); H(6, 3, red); H(9, 3, red);
    } else if (k === 'candy') {           // candy-cane striped bobble hat
      H(7, -2, fur, 2); H(6, -1, red, 4); H(5, 0, fur, 6); H(4, 1, red, 8); H(4, 2, fur, 8); H(3, 3, red, 10);
    } else if (k === 'angel') {           // halo
      H(5, -2, '#ffe58a', 6); H(4, -1, gold); H(11, -1, gold); H(5, 0, gold, 6);
    } else if (k === 'ginger') {          // icing swirl and a holly sprig
      H(3, 3, fur, 10); H(4, 2, fur); H(6, 2, fur); H(9, 2, fur); H(11, 2, fur); H(4, 0, red, 2, 2); H(7, -1, green, 2, 3); H(10, 0, gold, 2, 2); H(4, 0, '#ff8a80'); H(7, -1, '#6fd08a'); H(10, 0, '#fff3c0');
    } else if (k === 'lights') {          // fairy lights round the forehead
      H(3, 3, '#2a3a2a', 10); H(4, 3, red); H(6, 3, gold); H(8, 3, '#6fb0ff'); H(10, 3, '#4fe08a'); H(12, 3, red);
    } else if (k === 'nutcracker') {      // tall blue shako, gold band and badge, a white plume
      H(5, -2, '#2b4a9a', 6, 4); H(7, -3, fur, 2); H(7, -1, gold, 2, 2); H(4, 2, gold, 8); H(3, 3, '#23242e', 10);
    } else if (k === 'sweater') {         // earmuffs
      H(3, 3, red, 10); H(-1, 5, fur, 2, 4); H(15, 5, fur, 2, 4); H(-1, 8, furD, 2); H(15, 8, furD, 2);
    } else if (k === 'pudding') {         // Christmas pudding: icing running down, holly on top
      const pd = '#5a3320';
      H(5, 0, pd, 6); H(4, 1, pd, 8, 2); H(4, 3, pd, 8); H(5, -1, fur, 6); H(4, 0, fur, 2); H(7, 0, fur, 2); H(10, 0, fur, 2); H(5, 1, fur); H(10, 1, fur);
      H(6, -2, green); H(9, -2, green); H(7, -2, red, 2); H(6, 2, '#3a1f12'); H(9, 3, '#3a1f12');
    } else if (k === 'mrs') {             // white mob cap with a red bow
      H(5, -2, fur, 6); H(4, -1, fur, 8); H(3, 0, fur, 10, 3); H(2, 3, furD, 12); H(3, 3, fur); H(6, 3, fur); H(9, 3, fur); H(12, 3, fur); H(7, 1, red, 2); H(6, 0, red); H(9, 0, red);
    }
    if (headOnly) return;
    if (k === 'candy') { P(3, 11, fur, 10); P(4, 11, red, 2); P(8, 11, red, 2); P(12, 11, red); P(10, 12, fur, 2, 3); P(10, 13, red, 2); }
    if (k === 'snowman') { P(3, 11, red, 10); P(4, 10, redD, 8); P(10, 12, red, 2, 3); P(10, 15, fur, 2); }
    if (k === 'pudding') { P(3, 11, red, 10); P(4, 10, redD, 8); P(6, 11, green, 2); P(10, 12, red, 2, 2); }
    if (k === 'lights') { const w = '#2a3a2a', cs = [red, gold, '#6fb0ff', '#4fe08a']; P(2, 12, w, 12); P(2, 14, w, 12); for (let i = 0; i < 4; i++) { P(3 + i * 3, 12, cs[i]); P(4 + i * 3, 14, cs[(i + 2) % 4]); } }
    if (k === 'scarf') { P(3, 11, green, 10); P(4, 10, greenD, 8); P(5, 11, red, 2); P(9, 11, red, 2); P(10, 12, green, 2, 3); P(10, 13, red, 2); P(10, 15, fur, 2); }
    if (HD.noClothes) return;
    if (k === 'santa') { P(2, 11, fur, 12); P(1, 14, ink, 14); P(7, 14, gold, 2); P(1, 15, fur, 14); }             // fur collar, belt, hem
    else if (k === 'elf') { P(2, 11, red, 5); P(9, 11, red, 5); P(4, 12, red); P(11, 12, red); P(1, 14, ink, 14); P(7, 14, gold, 2); }   // collar points, belt
    else if (k === 'snowman') { P(7, 12, ink, 2); P(7, 14, ink, 2); }                                                 // coal buttons
    else if (k === 'tree') { P(3, 12, red); P(12, 12, '#6fb0ff'); P(5, 14, '#6fb0ff'); P(10, 14, red); for (let i = 0; i < 6; i++) P(2 + i * 2, 13 + (i & 1), gold); P(7, 11, gold, 2); }   // garland and baubles
    else if (k === 'gift') { P(7, 11, gold, 2, 5); P(1, 13, gold, 14); P(6, 12, '#fff3c0'); P(9, 12, '#fff3c0'); }                 // ribbon
    else if (k === 'angel') { P(-2, 9, fur, 3, 2); P(-3, 10, fur, 3, 4); P(-1, 11, fur, 2, 3); P(-2, 14, furD, 2); P(-3, 13, furD); P(15, 9, fur, 3, 2); P(16, 10, fur, 3, 4); P(15, 11, fur, 2, 3); P(16, 14, furD, 2); P(18, 13, furD); P(1, 15, gold, 14); }   // wings, gold hem
    else if (k === 'ginger') { for (let i = 0; i < 7; i++) P(1 + i * 2, 14 + (i & 1), fur); P(7, 12, red); P(8, 13, green); P(2, 12, fur); P(13, 12, fur); }   // icing and gumdrops
    else if (k === 'nutcracker') { P(1, 11, gold, 3); P(12, 11, gold, 3); P(5, 12, gold, 6); P(5, 13, gold); P(10, 13, gold); P(5, 14, gold, 6); P(1, 15, fur, 14); }   // epaulettes and frogging
    else if (k === 'sweater') { for (let i = 0; i < 7; i++) { P(1 + i * 2, 12, fur); P(2 + i * 2, 13, fur); } P(3, 14, green); P(7, 14, green, 2); P(12, 14, green); P(1, 15, fur, 14); }   // knitted zigzag
    else if (k === 'mrs') { P(2, 11, fur, 12); P(3, 12, fur, 2); P(11, 12, fur, 2); P(7, 12, gold, 2); P(5, 12, fur, 6, 4); P(7, 13, furD, 2); P(4, 12, furD, 1, 3); P(11, 12, furD, 1, 3); }   // collar and apron
  }
  // ── Accessories (office.json `acc`: a list, one per slot) / 액세서리 / アクセサリー
  // EN: Worn on top of any outfit: something on the eyes (glasses), on the head (band, bow, hat) and round the neck.
  //     In the Christmas theme the head slot gives way to the costume's own hat.
  // KO: 어떤 옷 위에나 덧입는다: 눈(안경), 머리(머리띠·리본·모자), 목. 크리스마스 테마에서는 머리 칸을 그 옷의 모자에 양보한다.
  // JA: どの服の上にも重ねる：目（めがね）、頭（ヘアバンド・リボン・帽子）、首。クリスマステーマでは頭の枠を衣装の帽子にゆずる。
  const ACC = {
    glasses: 'eyes', round: 'eyes', shades: 'eyes', monocle: 'eyes',
    headband: 'head', ribbon: 'head', flower: 'head', hairpin: 'head', beanie: 'head', cap: 'head', tophat: 'head', party: 'head', straw: 'head', headphones: 'head',
    bowtie: 'neck', bandana: 'neck', bell: 'neck',
  };
  const ACC_KEYS = Object.keys(ACC);
  function drawAcc(ctx, x, y, lk, headOnly, lift = 0) {
    if (!lk.acc || lk.npc) return;
    const HD = HEADS[lk.head] || HEADS.cat, neck = !headOnly && HD.neck ? HD.neck.n : 0;
    const drop = (HD.hatDrop || 0) + (HD.hatDy || 0) - (lift && HD.neck ? HD.neck.n : 0);
    const P = (dx, dy, c, ww = 1, hh = 1) => px(ctx, x + dx, y + dy, c, ww, hh);
    const H = (dx, dy, c, ww = 1, hh = 1) => HD.noHat ? 0 : px(ctx, x + dx, y - lift + drop + dy, c, ww, hh);
    const ey = (HD.eyeDy || 0) - neck, [l, r] = HD.eyes || [4, 10];
    const E = (dx, dy, c, ww = 1, hh = 1) => px(ctx, x + dx, y + ey + dy, c, ww, hh);
    const ink = '#14151c', gold = '#f2c14e', red = '#e0503a', pink = '#ff7fa8', pinkD = '#d9567f', white = '#f7f5f2';
    const xmasHat = !!xmasOf(lk) && xmasOf(lk) !== 'scarf';
    for (const k of lk.acc) {
      const slot = ACC[k];
      if (slot === 'head' && xmasHat) continue;
      if (slot === 'neck' && (headOnly || xmasOf(lk))) continue;
      if (k === 'glasses' || k === 'round' || k === 'monocle') {   // at the HD setting the frames are drawn at 4× round the finished eyes (hdGlasses)
        const es = tileArt === 4 && ctx._hdE ? ctx._hdE.filter((e) => (e.x === x + l || e.x === x + r) && e.y === y + ey) : [];
        if (es.length === 2) { for (const e of es) if (k !== 'monocle' || e.x === x + r) e.gl = { k, c: k === 'glasses' ? (lk.dark ? '#c9cbd6' : ink) : gold }; continue; }
      }
      if (k === 'glasses' || k === 'round') {          // frames round both eyes and a bridge
        const c = k === 'round' ? gold : lk.dark ? '#c9cbd6' : ink;   // light frames on dark fur
        for (const ex of [l, r]) {
          E(ex, 5, c, 2); E(ex, 8, c, 2); E(ex - 1, 6, c, 1, 2); E(ex + 2, 6, c, 1, 2);
          if (k === 'glasses') { E(ex - 1, 5, c); E(ex + 2, 5, c); E(ex - 1, 8, c); E(ex + 2, 8, c); }
        }
        if (r - l > 4) E(l + 3, 6, c, r - l - 4);
      } else if (k === 'shades') {                     // dark lenses hide the eyes
        for (const ex of [l, r]) { E(ex - 1, 5, ink, 4, 3); E(ex, 8, ink, 2); E(ex - 1, 5, '#5d6274'); E(ex, 6, '#8a90a8'); }
        if (r - l > 4) E(l + 3, 5, ink, r - l - 4);
        if (ctx._hdE) ctx._hdE = ctx._hdE.filter((e) => !((e.x === x + l || e.x === x + r) && e.y === y + ey));
      } else if (k === 'monocle') {
        E(r, 5, gold, 2); E(r, 8, gold, 2); E(r - 1, 6, gold, 1, 2); E(r + 2, 6, gold, 1, 2); E(r + 2, 8, gold); E(r + 3, 9, gold, 1, 2);
      } else if (k === 'headband') { H(3, 3, pink, 10); H(4, 3, '#ffb0c8', 2); H(3, 3, pinkD); H(12, 3, pinkD); }
      else if (k === 'ribbon') { H(8, 1, pink, 2, 2); H(11, 1, pink, 2, 2); H(8, 0, pink); H(12, 0, pink); H(10, 1, pinkD, 1, 2); H(9, 3, pinkD); H(11, 3, pinkD); }
      else if (k === 'flower') { H(10, 0, white); H(9, 1, white); H(11, 1, white); H(10, 2, white); H(10, 1, gold); H(12, 2, '#4fa860'); }
      else if (k === 'hairpin') { H(9, 3, gold, 3); H(10, 2, red); H(4, 3, '#6fb0ff', 2); }
      else if (k === 'beanie') { H(7, -2, white, 2); H(5, -1, '#3f74d6', 6); H(4, 0, '#3f74d6', 8, 2); H(4, 2, '#2f5ab0', 8); H(3, 3, '#2f5ab0', 10); H(5, 3, '#3f74d6'); H(8, 3, '#3f74d6'); H(11, 3, '#3f74d6'); }
      else if (k === 'cap') { H(5, 0, red, 6); H(4, 1, red, 8, 2); H(7, 1, white, 2); H(4, 3, '#b83a28', 8); H(11, 3, '#b83a28', 4); }
      else if (k === 'tophat') { H(5, -2, '#23242e', 6, 4); H(6, -2, '#3a3c4a', 1, 3); H(5, 2, '#8a5ad0', 6); H(3, 3, '#23242e', 10); }
      else if (k === 'party') { H(7, -3, gold, 2); H(7, -2, pink, 2); H(7, -1, '#6fb0ff', 2); H(6, 0, pink, 4); H(6, 1, '#6fb0ff', 4); H(5, 2, pink, 6); H(5, 3, gold, 6); }
      else if (k === 'straw') { H(5, 0, '#e8cf8a', 6, 2); H(5, 2, '#c0392b', 6); H(2, 3, '#d9bd72', 12); H(6, 0, '#f4e2a8', 2); }
      else if (k === 'headphones') { H(3, 3, white, 10); H(-1, 5, white, 2, 4); H(15, 5, white, 2, 4); H(-1, 8, '#c9c5be', 2); H(15, 8, '#c9c5be', 2); }
      else if (k === 'bowtie') { P(5, 11, red, 2, 2); P(9, 11, red, 2, 2); P(7, 11, '#a52f24', 2); }
      else if (k === 'bandana') { P(3, 11, red, 10); P(5, 12, red, 6); P(7, 13, red, 2); P(5, 11, white); P(9, 11, white); P(7, 12, white); }
      else if (k === 'bell') { P(3, 11, red, 10); P(7, 12, gold, 2, 2); P(8, 13, ink); }
    }
  }
  function drawOutfit(ctx, x, y, lk, headOnly, lift = 0) {
    const xm = xmasOf(lk);
    if (xm) { drawXmas(ctx, x, y, lk, xm, headOnly, lift); return; }   // the costume replaces the everyday outfit while the theme is on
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
      if (compact) return { rows: tabbyRows((lk.fold ? FOLD.concat(CAT.slice(3)) : CAT).slice(0, 11), lk.tabby || 0, 3, 6), top: 0 };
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

  // Toyffice heads (same conventions as the animals above) and their own bodies: sewn, moulded or riveted, no shirt.
  Object.assign(HEADS, {
    teddy: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.ooo........ooo.',
      'offfo......offfo',
      'ofiifoooooofiifo',
      'offffffqffffpppo',
      'offfffffqfffpqpo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffwwwwwwffffo',
      'offfwwwnnwwwfffo',
      '.offwwwqqwwwffo.',
      '..oofwwwwwwfoo..'] },
    robot: { liftAt: 4, face: '.offffffffffffo.', eyes: [3, 11], noOval: true, rows: [
      '......oEEo......',
      '.......oo.......',
      '.oooooooooooooo.',
      '.oqfwwfffffffqo.',
      '.offffffffffffo.',
      '.ofkkkkkkkkkkfo.',
      'oEfkkkkkkkkkkfEo',
      'oEfkkkkkkkkkkfEo',
      '.ofkkkkkkkkkkfo.',
      '.oqfmwmwmwmwfqo.',
      '.oooooooooooooo.'] },
    duck: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.......ofo......',
      '....oooofooo....',
      '..ooffffffffoo..',
      '.offwwfffffffqo.',
      'offwfffffffffqfo',
      'offffffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpobbbbbbbbopfo',
      '.offobbmmbboffo.',
      '..ooffooooffoo..'] },
    piggybank: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '.....oEEEEo.....',
      '.oo..oEwwEo..oo.',
      'oiioommmmmmooiio',
      'oiffffffffffffio',
      '.ofwwfffffffffo.',
      'offwfffffffffffo',
      'offffffffffffffo',
      'offffffffffffffo',
      'ofpfoqqqqqqofpfo',
      '.offoqnqqnqoffo.',
      '..ooffooooffoo..'] },
    bunny: { liftAt: 5, face: 'offffffffffffffo', eyes: [3, 11], rows: [
      '..ooo...........',
      '.ofifo....ooooo.',
      '.ofifo...offfffo',
      '.ofifo...ofiooo.',
      '.offfoooooffo...',
      '.offffffffppppo.',
      'offfffffffpppppo',
      'offfffffffpppppo',
      'offffwwnnwwppqfo',
      '.offwwwwwwwwffo.',
      '..oowwowwowwoo..'] },
    sockmonkey: { liftAt: 4, face: '.offffffffffffo.', eyes: [4, 10], rows: [
      '......oEEo......',
      '....oooEEooo....',
      '..ooqqqqqqqqoo..',
      '.offpffffffpffo.',
      'ooffffffpfffffoo',
      'oioffffffffffoio',
      'oioffffffffffoio',
      'ooffffffffffffoo',
      '.offwwwwwwwwffo.',
      '.owmmmmmmmmmmwo.',
      '..oowwwwwwwwoo..'] },
  });
  HEADS.blocky = { liftAt: 5, face: '.offffffffffffo.', eyes: [4, 10], noOval: true, rows: [
      '..oooo....oooo..',
      '..offo....offo..',
      '.oooooooooooooo.',
      '.offwwfffffffqo.',
      '.offffffffffffo.',
      '.offffffffffffo.',
      '.offffffffffffo.',
      '.offffffffffffo.',
      '.ofpffffffffpfo.',
      '.offfmmmmmmfffo.',
      '.oooooooooooooo.'] };
  HEADS.figure = { liftAt: 5, face: '..offffffffffo..', eyes: [4, 10], noOval: true, rows: [
      '......oooo......',
      '......offo......',
      '...oooooooooo...',
      '..offwfffffffo..',
      '..offffffffffo..',
      '..offffffffffo..',
      '..offffffffffo..',
      '..offffffffffo..',
      '..ofpffffffpfo..',
      '..offfmmmmfffo..',
      '...oooooooooo...'] };
  const TOY_BODY = {"figure": ["...obbbttbbbo...", "..obbbbbbbbbbo..", ".obobbbwwbbbobo.", "ofo.obbbbbbo.ofo", "o.o.oqqo.oqqo.o."], "blocky": ["..offffttffffo..", ".ooffffffffffoo.", "ofoffwwffffffofo", "oioqqqqqqqqqqoio", "...obbo..obbo..."], "teddy": ["..offwwttwwffo..", ".offwwwwwwwwffo.", "offowwwqqwwwoffo", "ofo.owwwwwwo.ofo", "...offo..offo..."], "robot": ["...offfttfffoEEE", ".ooofwwmwwnfoE.E", ".ofofwmwwwwfoEEE", ".oooqffffffqo...", "....offo.offo..."], "duck": ["...offfttfffo...", ".oofwwfffffffoo.", "ofqqffffffffqqfo", "offqqqffffqqqffo", ".oooooooooooooo."], "piggybank": ["..offffttffffo..", ".offwfqqqqffffo.", "offfffffqqfffffo", ".offffffffffffo.", "..offoo..ooffo.."], "bunny": ["..offwwttwwffo..", ".offfwwwwwwfffo.", "ofoofwppppwfoofo", ".o.offwppwffo.o.", "..offfo..offfo.."], "sockmonkey": ["...offfttfffo...", ".ooqqqqqqqqqqoo.", "ofoffpfffffpfofo", "oqoqqqqqqqqqqoqo", ".o.oqqo..oqqo.o."]};
  // ── Sea animals keep their own bodies (no shirt-and-legs torso under a fish head): tentacles, fins and flukes, a crab's
  //    shell and side legs, a turtle's shell, flippers, a penguin's wings and orange feet. A small tie stays in the middle
  //    (its colour tells the program: Claude Code / agy / …). `limbs: false` = the roamer draws no separate arms or legs.
  const SEA_BODY = {"octopus": ["..offffttffffo..", ".offoffttffoffo.", "offoofoffofooffo", "ofo.ofo..ofo.ofo", ".o...o....o...o."], "fish": ["...offfttfffo...", "oEEoffffffffoEEo", ".oEoqwffffwqoEo.", "..o.offffffo.o..", "...oEEEooEEEo..."], "shark": ["..offwwttwwffo..", "offoffwwwwffoffo", "ofo.ofwwwwfo.ofo", ".o...offffo...o.", "..offo.oo.offo.."], "crab": ["o.offffttffffo.o", ".oofwwwwwwwwfoo.", "o.ofwwwwwwwwfo.o", ".oo.offffffo.oo.", "o...oo....oo...o"], "whale": [".offfwwttwwfffo.", "offfwqwwwwqwfffo", "offfwwwwwwwwfffo", ".offfwwwwwwfffo.", "..offo....offo.."], "pufferfish": ["o.offwwttwwffo.o", ".offwwwwwwwwffo.", "ooffwwwwwwwwffoo", "..offwwwwwwffo..", ".o.oooqooqooo.o."], "turtle": [".oqqqqqttqqqqqo.", "offqEqwwwwqEqffo", "offqqEwwwwEqqffo", ".oooqqwwwwqqooo.", "..off.oooo.ffo.."], "seal": ["..offfwttwfffo..", ".offffwwwwffffo.", "offoffwwwwffoffo", "oqo.offffffo.oqo", "....oqqooqqo...."], "penguin": ["..offwwttwwffo..", ".offwwwwwwwwffo.", "offowwwwwwwwoffo", "ofo.owwwwwwo.ofo", "....obbo.obbo..."]};
  // Dinosaurs the same way: pale belly, short arms and thick legs (T-rex, raptor), four stout feet (triceratops, stegosaurus
  // with its plates, brachiosaurus), folded wings (pterodactyl).
  const DINO_BODY = {"trex": ["..offwwttwwffo..", ".offfwwwwwwfffo.", "ofoofwwwwwwfoofo", ".o.offfwwfffo.o.", "...offo..offo..."], "raptor": ["..offwwttwwffo..", "ofoffwwwwwwffofo", ".oooffwwwwffooo.", "...offfwwfffo...", "..ooffo..offoo.."], "triceratops": [".offfwwttwwfffo.", "offffwwwwwwffffo", "offffwwwwwwffffo", "offoofwwwwfooffo", ".oo..oo..oo..oo."], "stegosaurus": ["oEoffwwttwwffoEo", ".offfwwwwwwfffo.", "oEoffwwwwwwffoEo", ".offoffwwffoffo.", ".oo..oo..oo..oo."], "brachiosaurus": [".ooooffttffoooo.", "offffwwwwwwffffo", "offffwwwwwwffffo", "offoofwwwwfooffo", ".oo..oo..oo..oo."], "pterodactyl": [".oEoffwttwffoEo.", "oEEoffwwwwffoEEo", "oEoofwwwwwwfooEo", ".o..offwwffo..o.", "....ofo..ofo...."]};
  for (const [B, land] of [[SEA_BODY, false], [DINO_BODY, true], [TOY_BODY, true]]) for (const k in B) if (HEADS[k]) Object.assign(HEADS[k], { body: B[k], limbs: false, noClothes: true, land });
  if (HEADS.jellyfish) HEADS.jellyfish.limbs = false;
  // Walking: two extra frames of the same body. Octopus and crab step with alternating arms / legs; the others lift
  // one foot at a time (the bottom row loses its left or right half). bodyPhase (0 stand, 1, 2) is set by drawRoamer.
  const STEP = {
    octopus: [['..offffttffffo..', '.offoffttffoffo.', 'offoofoffofooffo', 'ofo.ofo..ofo.ofo', 'o....o....o....o'],
              ['..offffttffffo..', '.offoffttffoffo.', 'offoofoffofooffo', '.ofo.fo..of.ofo.', '..o...o..o...o..']],
    crab: [['o.offffttffffo.o', '.oofwwwwwwwwfoo.', 'o.ofwwwwwwwwfo.o', '.oo.offffffo.oo.', '.o..oo....oo..o.'],
           ['.o.offfttfffo.o.', 'o.ofwwwwwwwwfo.o', '.oofwwwwwwwwfoo.', 'o.o.offffffo.o.o', 'o...o......o...o']],
  };
  for (const k of Object.keys(DINO_BODY).concat(['penguin', 'turtle', 'fish', 'shark', 'whale'], ['teddy', 'robot', 'piggybank', 'bunny', 'sockmonkey', 'blocky', 'figure'])) {   // the rubber duck has a flat bath-toy bottom: it slides
    const B = HEADS[k].body, last = B[4];
    STEP[k] = [B.slice(0, 4).concat('........' + last.slice(8)), B.slice(0, 4).concat(last.slice(0, 8) + '........')];
  }
  { const J = HEADS.jellyfish.body; if (J) STEP.jellyfish = [J, J.slice(1).concat([J[0]])]; }   // tentacles stepping
  let bodyPhase = 0, bodyTall = false;
  // Standing (drawRoamer): the same upper body with a lower body under it — hips and belly in the animal's own colour,
  // the legs or feet coming out of them — so it reads as a whole animal, not a bust on feet. Sitting, swimming and the
  // desk keep the short body above. bodyTall is set by drawRoamer; the rows are 6 to 8 (ROAM_H has room for 8).
  const STAND = {
    trex: ['..offwwttwwffo..', '.offfwwwwwwfffo.', 'ofoofwwwwwwfoofo', '.o.offwwwwffo.o.', '..offfwwwwfffo..', '..offffwwffffo..', '..offfoooofffo..', '..offfo..offfo..'],
    raptor: ['..offwwttwwffo..', 'ofoffwwwwwwffofo', '.oooffwwwwffooo.', '...offwwwwffo...', '...offwwwwffo...', '...offfwwfffo...', '...offooooffo...', '..ooffo..offoo..'],
    triceratops: ['.offfwwttwwfffo.', 'offffwwwwwwffffo', 'offffwwwwwwffffo', 'offoofwwwwfooffo', '.ooofffwwfffooo.', '.offfffwwfffffo.', '.offffooooffffo.', '.offfo....offfo.'],
    stegosaurus: ['oEoffwwttwwffoEo', '.offfwwwwwwfffo.', 'oEoffwwwwwwffoEo', '.offfwwwwwwfffo.', 'oEoffwwwwwwffoEo', '.offffwwwwffffo.', '.offffooooffffo.', '.offfo....offfo.'],
    brachiosaurus: ['.ooooffttffoooo.', 'offffwwwwwwffffo', 'offffwwwwwwffffo', 'offffwwwwwwffffo', 'offffwwwwwwffffo', '.offffwwwwffffo.', '.offffooooffffo.', '.offfo....offfo.'],   // a sauropod's barrel under the long neck: taller than ROAM_H (see ROAM_UP)
    pterodactyl: ['.oEoffwttwffoEo.', 'oEEoffwwwwffoEEo', 'oEoofwwwwwwfooEo', '.o..ofwwwwfo..o.', '....offwwffo....', '....offffffo....', '....ofoooofo....', '...oofo..ofoo...'],
    teddy: ['..offwwttwwffo..', '.offwwwwwwwwffo.', 'offowwwqqwwwoffo', 'ofo.owwwwwwo.ofo', '.o.offwwwwffo.o.', '..offffwwffffo..', '..offfoooofffo..', '..offwo..owffo..'],
    bunny: ['..offwwttwwffo..', '.offfwwwwwwfffo.', 'ofoofwppppwfoofo', '.o.offwppwffo.o.', '..offfwwwwfffo..', '..offffffffffo..', '..offfoooofffo..', '.offffo..offffo.'],
    sockmonkey: ['...offfttfffo...', '.ooqqqqqqqqqqoo.', 'ofoffpfffffpfofo', 'oqoqqqqqqqqqqoqo', '.o.offffffffo.o.', '...oqqqqqqqqo...', '...offooooffo...', '...oqqo..oqqo...'],
    robot: ['...offfttfffoEEE', '.ooofwwmwwnfoE.E', '.ofofwmwwwwfoEEE', '.oooqffffffqo...', '.....oqqqqqo....', '....offfqfffo...', '....offo.offo...', '...offfo.offfo..'],
    duck: ['...offfttfffo...', '.oofwwfffffffoo.', 'ofqqffffffffqqfo', 'offqqqffffqqqffo', 'offffffffffffffo', '.offffffffffffo.', '..oooooooooooo..'],
    piggybank: ['..offffttffffo..', '.offwfqqqqffffo.', 'offfffffqqfffffo', 'offffffffffffffo', 'offffffffffffffo', '.offffffffffffo.', '..offfoooofffo..', '..oqqqo..oqqqo..'],
    blocky: ['..offffttffffo..', '.ooffffffffffoo.', 'ofoffwwffffffofo', 'oioffffffffffoio', '...oqqqqqqqqo...', '...offfoofffo...', '...offfoofffo...', '...obbboobbbo...'],
    figure: ['...obbbttbbbo...', '..obbbbbbbbbbo..', '.obobbbwwbbbobo.', 'ofo.obbbbbbo.ofo', 'o.o.oqqqqqqo.o.o', '....oqqooqqo....', '....oqqooqqo....', '...oqqqooqqqo...'],
    penguin: ['..offwwttwwffo..', '.offwwwwwwwwffo.', 'offowwwwwwwwoffo', 'ofofwwwwwwwwfofo', '.oofwwwwwwwwfoo.', '..offwwwwwwffo..', '...offfwwfffo...', '..obbboooobbbo..'],
    seal: ['..offfwttwfffo..', '.offffwwwwffffo.', 'offoffwwwwffoffo', 'oqo.offwwffo.oqo', '....offffffo....', '.....offffo.....', '...oqqoffoqqo...', '..oqqqqooqqqqo..'],
    whale: ['.offfwwttwwfffo.', 'offfwqwwwwqwfffo', 'offfwwwwwwwwfffo', '.offfwwwwwwfffo.', '...offffffffo...', '..ooooffffoooo..', '..offffooffffo..'],   // a tail stock down to the flukes (7 rows: its fishbowl needs the headroom)
  };
  // Walking: one foot at a time leaves the floor (its half of the bottom row closes up under the leg).
  const STAND_STEP = {};
  for (const k in STAND) {
    if (k === 'duck' || k === 'seal') continue;   // a flat bath-toy bottom / hind flippers: they slide
    const B = STAND[k], n = B.length - 1, lift = (a, b) => B.slice(0, n).concat(B[n].split('').map((ch, c) => (c < a || c >= b ? ch : B[n - 1][c] !== '.' && B[n - 1][c] !== 'o' ? 'o' : '.')).join(''));
    STAND_STEP[k] = [lift(0, 8), lift(8, 16)];
  }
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
    const w = XMAS[xmasOf(lk)] || WEAR[lk.outfit];   // Christmas theme: a Santa / elf jacket
    if (!w || !w.shirt || !HEADS[lk.head] || !HEADS[lk.head].body || !HEADS[lk.head].noClothes) return;
    const c = [w.shirt, shade(w.shirt, 1.35), shade(w.shirt, 0.75)];
    for (const [dx, r, k] of coatOf(lk.head)) px(ctx, x + dx, y + 11 + r, c[k]);
  }
  const noLimbs = (lk) => !!HEADS[lk.head] && HEADS[lk.head].limbs === false;

  function catPal(lk) {
    const F = lk.fur, xm = xmasOf(lk), X = XMAS[xm], cl = X && !(HEADS[lk.head] || {}).noClothes;   // Christmas theme: suit colours, a red reindeer nose
    if (xm) return { o: F.o, f: F.f, p: F.p, q: F.q, w: F.w, i: F.i, n: xm === 'deer' ? '#ff3b30' : xm === 'snowman' ? '#ff8a2a' : F.n || NOSE, E: F.E || F.f, k: F.k || F.o, m: F.m || F.o, b: F.b || NOSE, s: cl ? X.shirt : lk.shirt, t: cl ? X.tie || shade(X.shirt, 0.8) : lk.tie || shade(lk.shirt, 0.8) };
    return { o: F.o, f: F.f, p: F.p, q: F.q, w: F.w, i: F.i, n: F.n || NOSE, E: F.E || F.f, k: F.k || F.o, m: F.m || F.o, b: F.b || NOSE, s: lk.shirt, t: lk.tie || shade(lk.shirt, 0.8) };
  }

  function drawEyes(ctx, x, y, lk, mode, desk) {
    const e = lk.fur.e, o = lk.fur.o, HD = HEADS[lk.head] || HEADS.cat;
    const [l, r] = HD.eyes;
    y += (HD.eyeDy || 0) - (desk && HD.neck ? HD.neck.n : 0);   // crab eyes on top, brachiosaurus head atop its neck
    for (const ex of [x + l, x + r]) {
      if (!lk.fur.k || N4[lk.head]) (ctx._hdE || (ctx._hdE = [])).push({ x: ex, y, mode, e, o, oval: !!lk.oval, cat: lk.head === 'cat' });   // for the HD pass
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
  // Markings in the q colour, five kinds: 0 two brow dots (the original), 1 an M, 2 three stripes with a taller middle one,
  // 3 brow dots and cheek stripes, 4 none. top = index of the row with the ear bases, eye = index of the upper eye row.
  function tabbyRows(rows, kind, top, eye) {
    const put = (r, cols, ch) => { const a = rows[r].split(''); for (const c of cols) if (a[c] === 'f' || a[c] === 'q') a[c] = ch; rows[r] = a.join(''); };
    if (kind === 1) { put(top, [6, 9], 'q'); put(top + 1, [6, 9], 'f'); put(top + 1, [7, 8], 'q'); }
    else if (kind === 2) { put(top, [7, 8], 'q'); put(top + 1, [6, 9], 'f'); put(top + 1, [5, 7, 8, 10], 'q'); }
    else if (kind === 3) { put(eye + 1, [1, 14], 'q'); put(eye + 2, [1, 2, 13, 14], 'q'); }
    else if (kind === 4) put(top + 1, [6, 9], 'f');
    return rows;
  }
  function catRows(lk) {
    let rows = lk.fold ? FOLD.concat(CAT.slice(3)) : CAT.slice();
    const lift = lk.lift || 0;
    rows = rows.slice(0, 5).concat(Array(lift).fill('offffffffffffffo'), rows.slice(5));
    if (lk.tips && !lk.fold) rows = ['.o............o.'].concat(rows);   // taller ear tips
    if (lk.muzzle === 1) rows = rows.map((r, i) => (r === 'offffwwnnwwffffo' ? 'offfwwwnnwwwfffo' : r));   // wide muzzle
    else if (lk.muzzle === 2) rows = rows.map((r) => (r === 'offffwwnnwwffffo' ? 'offfffwnnwfffffo' : r));   // small muzzle
    const t = lk.tips && !lk.fold ? 1 : 0;
    return tabbyRows(rows, lk.tabby || 0, 3 + t, 6 + lift + t);
  }
  const catTop = (lk) => (lk.lift || 0) + (lk.tips && !lk.fold ? 1 : 0);
  function drawCat(ctx, x, y, lk, eyeMode) {
    const { rows, top } = headRows(lk, false);
    const tall = bodyTall && STAND[lk.head], ST = tall ? STAND_STEP : STEP;
    const step = bodyPhase && ST[lk.head] ? ST[lk.head][bodyPhase - 1] : null;
    const all = rows.concat(step || tall || (HEADS[lk.head] && HEADS[lk.head].body) || CAT.slice(11)), pal = catPal(lk);
    drawMap(ctx, all, pal, x, y - top);
    hdNote(ctx, x, y - top, all, rows.length, pal, lk.head === 'cat' ? top + 4 : -1, lk.tabby, n4Of(lk, false, !step || !!tall, tall ? bodyPhase : 0));   // for the HD pass (hd)
    drawEyes(ctx, x, y, lk, eyeMode, true);
    drawCoat(ctx, x, y, lk);
    drawOutfit(ctx, x, y, lk, false, lk.lift || 0);
    drawAcc(ctx, x, y, lk, false, lk.lift || 0);
    if (bowlOn(lk)) bowlHD(ctx, x + 8, y + 3, 10, 0);   // a helmet round the head only: arms, legs, fins and shell stay outside
  }
  // ── Fishbowl helmet (Aquaffice in a land city): a glass ball round the head with a water line, a highlight and a bubble.
  // cx, cy = centre, r = radius. Drawn over the head, so the glass is translucent.
  // At the HD setting the picture under the glass is kept (ctx._hdB), so the HD pass can work on the bare head and put a 4× bowl back on.
  function bowlHD(ctx, cx, cy, r, t) {
    if (tileArt === 4) { const x0 = cx - r - 1, y0 = cy - r - 1, n = 2 * r + 3; try { (ctx._hdB || (ctx._hdB = [])).push({ x0, y0, w: n, h: n, cx, cy, r, t, pre: new Uint32Array(ctx.getImageData(x0, y0, n, n).data.buffer) }); } catch { /* no pixels to read */ } }
    drawBowl(ctx, cx, cy, r, t);
  }
  function drawBowl(ctx, cx, cy, r, t = 0) {
    const rim = '#e6f6ffd0', water = '#7fd1ff40', line = '#bfeaffb0';
    for (let dy = -r; dy <= r; dy++) {
      // The glass edge reaches in to the next row's edge, so the circle stays closed at any radius.
      const w = Math.round(Math.sqrt(r * r - dy * dy)), a = Math.abs(dy) + 1, wo = a > r ? -1 : Math.round(Math.sqrt(r * r - a * a)), n = Math.max(1, w - wo);
      if (dy > -r * 0.35 && 2 * (w - n) + 1 > 0) px(ctx, cx - w + n, cy + dy, water, 2 * (w - n) + 1, 1);   // water fills the bowl below the line
      if (w === 0) { px(ctx, cx, cy + dy, rim); continue; }
      px(ctx, cx - w, cy + dy, rim, n, 1); px(ctx, cx + w - n + 1, cy + dy, rim, n, 1);
    }
    const wl = Math.round(cy - r * 0.35), ww = Math.round(Math.sqrt(r * r - (r * 0.35) ** 2));
    px(ctx, cx - ww + 1, wl, line, 2 * ww - 1, 1);                                        // water line
    const hx = Math.round(r * 0.62);
    px(ctx, cx - hx, cy - hx, '#ffffffd8', 2, 1); px(ctx, cx - hx - 1, cy - hx + 1, '#ffffffd8', 1, 3);   // highlight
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
    if (['penguin', 'crab', 'jellyfish', 'turtle', 'pterodactyl', 'seal', 'octopus'].includes(a) || TOYS.includes(a)) return;   // toys: the robot's wind-up key is on its body   // the octopus's arms are its body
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

  // Standing tail (drawRoamer): it grows out of the left hip, runs out and curls up, as one outlined tube along a path.
  // x, y = the root cell at the hip. Rabbits, bears and pandas keep a round scut; dogs a short raised tail that wags.
  const RTAIL = {
    cat: [[[0, 0], [-1, 0], [-2, 0], [-3, -1], [-4, -2], [-4, -3], [-4, -4], [-3, -5], [-3, -6]],
      [[0, 0], [-1, 0], [-2, 1], [-3, 0], [-4, -1], [-5, -2], [-5, -3], [-4, -4], [-4, -5]],
      [[0, 0], [-1, 0], [-2, 0], [-3, 0], [-4, -1], [-4, -2], [-3, -3], [-3, -4], [-4, -5]]],
    dog: [[[0, 0], [-1, 0], [-2, -1], [-3, -2], [-3, -3], [-2, -4]], [[0, 0], [-1, 0], [-2, 0], [-3, -1], [-4, -2], [-4, -3]], [[0, 0], [-1, 0], [-2, -1], [-2, -2], [-3, -3], [-3, -4]]],
    sock: [[[0, 0], [-1, 0], [-2, 1], [-3, 1], [-4, 0], [-5, -1], [-5, -2], [-5, -3], [-4, -4]], [[0, 0], [-1, 0], [-2, 0], [-3, 1], [-4, 1], [-5, 0], [-5, -1], [-5, -2], [-5, -3]]],
    bush: [[[0, 0], [-1, 0], [-2, 0], [-3, -1], [-4, -2], [-4, -3], [-4, -4], [-3, -5]], [[0, 0], [-1, 0], [-2, 0], [-3, 0], [-4, -1], [-5, -2], [-5, -3], [-4, -4]], [[0, 0], [-1, 0], [-2, 0], [-3, -1], [-4, -1], [-4, -2], [-4, -3], [-4, -4]]],
  };
  // Toys standing (x, y = the top left of the body): a scut sewn on the hip (teddy, bunny), the sock monkey's long thin tail,
  // the duck's tail tuft, the piggy bank's curl. The robot keeps its wind-up key; the brick toys have none.
  const tailJoin = (a) => (DINOS.includes(a) && a !== 'pterodactyl' ? [1, 2] : a === 'sockmonkey' ? [2] : null);   // rows of the lower body the tail runs into
  function toyTail(ctx, x, y, lk, frame) {
    const a = lk.animal, F = lk.fur;
    if (a === 'teddy' || a === 'bunny') { const c = a === 'bunny' ? F.w : F.f; px(ctx, x - 1, y + 5, F.o, 4, 2); px(ctx, x, y + 4, F.o, 2, 4); px(ctx, x, y + 5, c, 2, 2); }
    else if (a === 'sockmonkey') {
      const path = RTAIL.sock[frame % RTAIL.sock.length], n = path.length;
      path.forEach(([dx, dy]) => px(ctx, x + 2 + dx - 1, y + 5 + dy - 1, F.o, 3, 3));
      path.forEach(([dx, dy], i) => px(ctx, x + 2 + dx, y + 5 + dy, i >= n - 2 ? F.m || F.q : i === n - 3 ? F.q : F.f));
    }
    else if (a === 'duck') drawMap(ctx, frame % 2 ? ['oo..', 'ofoo', '.off', '..oo'] : ['.oo.', '.ofo', '.off', '..oo'], { o: F.o, f: F.f }, x - 2, y + 1);
    else if (a === 'piggybank') drawMap(ctx, ['.ooo..', 'offfo.', 'ofofoo', '.oofff', '...ooo'], { o: F.o, f: F.q }, x - 4 - (frame % 2), y + 1);
  }
  function roamTail(ctx, x, y, lk, frame) {
    const a = lk.animal, F = lk.fur;
    if (['penguin', 'crab', 'jellyfish', 'turtle', 'pterodactyl', 'seal', 'octopus', 'fish', 'shark', 'pufferfish', 'whale'].includes(a) || TOYS.includes(a)) return drawTail(ctx, x - 4, y - 4, lk, frame);
    if (a === 'rabbit' || a === 'bear' || a === 'panda') {   // a round scut on the hip
      const c = a === 'rabbit' ? F.w : a === 'panda' ? F.E : F.f;
      px(ctx, x - 3, y - 1, F.o, 4, 4); px(ctx, x - 2, y - 2, F.o, 2, 6); px(ctx, x - 2, y, c, 2, 2); px(ctx, x - 2, y - 1, c, 2, 1);
      return;
    }
    const bush = a === 'fox' || a === 'raccoon', set = RTAIL[bush ? 'bush' : a === 'dog' ? 'dog' : 'cat'], path = set[frame % set.length], n = path.length;
    const fat = (i) => (bush && i > 1 ? 1 : 0);
    path.forEach(([dx, dy], i) => { const k = fat(i); px(ctx, x + dx - 1 - k, y + dy - 1 - k, F.o, 3 + k, 3 + k); });
    path.forEach(([dx, dy], i) => { const k = fat(i);
      const c = a === 'cat' ? (i >= n - 2 ? F.q : F.f) : a === 'raccoon' ? ((i >> 1) % 2 ? F.q : F.f) : a === 'fox' && i >= n - 2 ? F.w : F.f;
      px(ctx, x + dx - k, y + dy - k, c || F.f, 1 + k, 1 + k); });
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
    const own = IDLE_OWN[lk.animal] || (DINOS.includes(lk.animal) ? ['swish', 'roar'] : TOYS.includes(lk.animal) ? [] : ['bubbles', 'bubbles']);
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
    if (!took.mug) { px(ctx, 3, 18, '#2a1f1f', 5, 4); px(ctx, 4, 18, mug, 3, 3); px(ctx, 8, 19, '#2a1f1f', 1, 2); (ctx._hdK || (ctx._hdK = [])).push([3, 18, 6, 4]); }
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
  // Headroom: the brachiosaurus (a full body under its long neck) stands taller than ROAM_H. Feet stay on the same line,
  // so the picture is anchored to the BOTTOM of whatever canvas it is given: a ROAM_H canvas shows every other animal
  // exactly as before (and cuts a tall head off); a canvas ROAM_H + ROAM_UP high has room for it, hat and hop included.
  // roamUp(lk) = the extra rows this animal needs (0 for all but the long-necked).
  const ROAM_W = 28, ROAM_H = 30, ROAM_UP = 10;
  const roamUp = (lk) => (lk && HEADS[lk.head] && HEADS[lk.head].neck ? ROAM_UP : 0);
  const headUp = (lk) => (roamUp(lk) ? 5 : 0);   // how much higher than usual its head sits when it stands (city.js: the diving helmet)
  function drawRoamer(ctx, lk, pose, t, frame) {
    const oy = Math.max(0, ((ctx.canvas && ctx.canvas.height) || ROAM_H) - ROAM_H), FLOOR = ROAM_H + oy;   // rows of headroom above the usual box
    ctx.clearRect(0, 0, ROAM_W, FLOOR);
    const F = lk.fur, o = F.o, swim = swims(lk), paw = F.paw || (F.w === '#3a3a45' ? F.f : F.w);
    const arm = (x, y0, y1) => { px(ctx, x, y0, o, 3, y1 - y0); px(ctx, x + 1, y0 + 1, F.f, 1, y1 - y0 - 1); px(ctx, x + 1, y0 + 1, paw); };
    const leg = (x, y, h) => { px(ctx, x, y, o, 4, h); px(ctx, x + 1, y, F.f, 2, h - 1); px(ctx, x + 1, y + h - 2, paw, 2, 1); };
    const zee = (x, y) => { const c = '#e7e0ff'; px(ctx, x, y, c, 3, 1); px(ctx, x + 1, y + 1, c); px(ctx, x, y + 2, c, 3, 1); };
    let cx = 7, cy = 7, eye = frame % 12 === 0 ? 'blink' : 'open', legs = 'stand', arms = '', tailF = frame >> 2;   // cy 7: room for the hips under the shirt
    if (pose === 'spin' && (t >> 1) % 2) { ctx.save(); ctx.translate(ROAM_W, 0); ctx.scale(-1, 1); }
    if (pose === 'walk') { legs = 'walk'; tailF = frame; }
    else if (pose === 'look') eye = (t >> 2) % 3 === 0 ? 'lookL' : (t >> 2) % 3 === 1 ? 'open' : 'lookR';
    else if (pose === 'jacks') { if (t % 2) { cy -= 2; arms = 'up'; legs = 'apart'; } else arms = 'down'; eye = 'happy'; }
    else if (pose === 'stretch') { arms = 'up'; cx += (t >> 2) % 2 ? 1 : -1; eye = 'blink'; }
    else if (pose === 'yoga') { arms = 'up'; legs = 'tree'; eye = 'blink'; if (t % 9 === 4) cx += 1; }
    else if (pose === 'squat') { if (t % 4 < 2) { cy += 2; legs = 'short'; arms = 'front'; } eye = t % 4 < 2 ? 'blink' : 'open'; }
    else if (pose === 'pushup') { cy += t % 4 < 2 ? 6 : 4; legs = 'none'; arms = 'floor'; eye = 'blink'; }
    else if (pose === 'spin') { tailF = frame; cy -= t % 2; eye = 'happy'; }
    else if (pose === 'hop') { cy -= [0, 2, 4, 2][t % 4]; legs = t % 4 ? 'tuck' : 'stand'; eye = 'happy'; }
    else if (pose === 'stomp') { legs = t % 2 ? 'liftL' : 'liftR'; eye = 'wide'; cx += t % 2 ? 0 : 1; }
    else if (pose === 'sit' || pose === 'nap') { cy = 12; legs = 'dangle'; if (pose === 'nap') eye = 'blink'; }
    if (swim && legs !== 'dangle') { legs = 'none'; cy = Math.min(cy, 9) - 1 + ((frame >> 1) % 2); }
    const own = noLimbs(lk), sat = legs === 'dangle';
    const tall = own && !swim && !sat && STAND[lk.head] ? STAND[lk.head].length - 5 : 0;   // rows of lower body under its own trunk
    if (own) { if (arms === 'floor') cy -= 3; if (!swim && !sat) cy += 4 - tall; legs = 'none'; arms = ''; }   // its own body has the fins / feet: stand it on the floor
    cy += oy;
    // The tail starts at the hip (behind the shirt hem) and hangs down to the left, so it always joins the body.
    if (own && DINOS.includes(lk.animal)) {
      // A dinosaur's tail grows out of its hip: thick where it leaves the body, tapering to a raised tip on the left.
      // (Drawn before the body, which covers the root, so the two are one shape; it never touches the floor.)
      if (lk.animal !== 'pterodactyl' && !sat) {
        const up = tailF % 2, n = tall + 5, jx = tall ? STAND[lk.head][n - 3].indexOf('o') : 2, tx = Math.max(0, cx - 8 + jx), ty = cy + (tall ? 3 + n : 10);
        const T = tall ? (up ? ['oo......', 'offo....', '.offoo..', '..offfoo', '...offff', '....offf', '.....ooo'] : ['........', 'ooo.....', 'offooo..', '.oofffoo', '...offff', '....offf', '.....ooo'])   // standing: a thick root on the hip
          : up ? ['oo......', 'offoo...', '.offfoo.', '..offffo', '...ooooo'] : ['........', 'ooooo...', 'offffoo.', '.oofffff', '...ooooo'];
        drawMap(ctx, T, { o: F.o, f: F.f }, tx, ty);
        if (lk.animal === 'stegosaurus') { px(ctx, tx, ty - 1 + (up ? 0 : 1), F.E, 1, 1); px(ctx, tx + 2, ty - 1 + (up ? 0 : 1), F.E, 1, 1); }   // tail spikes
      }
    } else if (own) { if (tall && TOYS.includes(lk.animal)) toyTail(ctx, cx, cy + 11, lk, tailF); else if (!swim && !sat && !SEA.includes(lk.animal)) drawTail(ctx, cx - 3, cy + 12, lk, tailF); }
    else if (legs !== 'none' && !sat) roamTail(ctx, cx + 1, cy + 17, lk, tailF);
    // hips under the shirt hem (two rows of fur), so the legs and the tail have something to grow from
    const hips = !own && legs !== 'none' && !sat ? 3 : 0;
    if (hips) {
      px(ctx, cx + 1, cy + 16, o, 14, 2); px(ctx, cx + 2, cy + 16, F.f, 12, 2); px(ctx, cx + 2, cy + 16, shade(F.f, 0.82), 12, 1);   // under the hem
      px(ctx, cx + 2, cy + 18, o, 12, 1); px(ctx, cx + 3, cy + 18, F.f, 10, 1); px(ctx, cx + 7, cy + 19, o, 2, 1);                    // rounding in to the legs
      if (F.w && F.w !== F.f && lk.animal !== 'panda') px(ctx, cx + 6, cy + 17, F.w, 4, 2);                                             // pale belly
    }
    // legs (out of the hips)
    const ly = cy + 16 + hips;
    const lh = hips ? 3 : 4;
    if (legs === 'stand') { leg(cx + 3, ly, lh); leg(cx + 9, ly, lh); }
    else if (legs === 'walk') { const s = frame % 2; leg(cx + 3, ly - s, lh); leg(cx + 9, ly - 1 + s, lh); }
    else if (legs === 'apart') { leg(cx + 2, ly, lh); leg(cx + 10, ly, lh); }
    else if (legs === 'short' || legs === 'tuck') { leg(cx + 3, ly, 2); leg(cx + 9, ly, 2); }
    else if (legs === 'tree') { leg(cx + 6, ly, lh); px(ctx, cx + 9, ly + 1, o, 4, 2); px(ctx, cx + 10, ly + 1, F.f, 2, 1); }
    else if (legs === 'liftL') { leg(cx + 3, ly - 2, 3); leg(cx + 9, ly, lh); px(ctx, cx + 2, ly + 4, '#c8b89a80', 2, 1); px(ctx, cx + 13, ly + 4, '#c8b89a80', 2, 1); }
    else if (legs === 'liftR') { leg(cx + 3, ly, lh); leg(cx + 9, ly - 2, 3); }
    else if (legs === 'dangle') { px(ctx, cx + 4, ly, o, 3, 2); px(ctx, cx + 5, ly, paw); px(ctx, cx + 9, ly, o, 3, 2); px(ctx, cx + 10, ly, paw); }
    bodyPhase = pose === 'walk' && own && !swim ? 1 + (frame % 2) : 0;
    const roll = lk.animal === 'pufferfish' && pose === 'walk' && !swim;   // the pufferfish rolls along the ground
    if (roll) { ctx.save(); ctx.translate(cx + 8, cy + 8); ctx.rotate((frame % 4) * Math.PI / 2); ctx.translate(-cx - 8, -cy - 8); }
    bodyTall = !!tall;
    drawCat(ctx, cx, cy, lk, eye);
    if (roll) ctx.restore();
    bodyPhase = 0; bodyTall = false;
    if (tall && tailJoin(lk.animal)) STAND[lk.head].forEach((r, i) => { const j = r.indexOf('o'); if (tailJoin(lk.animal).includes(i - tall) && j >= 0 && r[j + 1] !== 'o') px(ctx, cx + j, cy + 11 + i, F.f); });   // the tail and the hip are one shape: no line between them
    // Arms grow out of the shoulders (the shirt's top corners) with a paw at the end; the right one is the left one mirrored.
    // The last column of each map is the joint: it is painted over the body's outline so arm and shoulder are one shape.
    const limbs = (rows, y) => { const pal = { o, f: F.f, p: paw }, w = rows[0].length;
      drawMap(ctx, rows, pal, cx + 2 - w, y); drawMap(ctx, rows.map((r) => r.split('').reverse().join('')), pal, cx + 14, y); };
    if (arms === 'up') limbs(['.ooo...', 'oppo...', 'oppo...', 'offo...', '.offo..', '.offo..', '..offo.', '..offff', '...offf', '....ooo'], cy + 3);   // raised in a V
    else if (arms === 'down') limbs(['..ooo', '.offf', '.offf', 'offo.', 'offo.', 'oppo.', '.oo..'], cy + 10);                                          // hanging, a little out
    else if (arms === 'front') { drawPaw(ctx, cx + 3, cy + 12, lk); drawPaw(ctx, cx + 9, cy + 12, lk); }
    else if (arms === 'floor') {                                                                                                                       // push-up: hands on the floor, elbows out when low
      const n = Math.max(3, FLOOR - (cy + 10)), low = t % 4 < 2;
      limbs(Array.from({ length: n }, (_, i) => (i === 0 ? '..ooo' : i === n - 1 ? 'oppo.' : i === 1 ? '.offf' : low && i < n - 2 ? 'offo.' : '.offo')), cy + 10);
    }
    if (pose === 'nap' && t % 8 < 6) zee(cx + 16, cy - 2 - ((t % 8) >> 1));
    if (pose === 'swim' || (swim && pose === 'walk')) for (let k = 0; k < 2; k++) { const by = cy + 6 - ((t + k * 5) % 10); if (by >= oy) { px(ctx, cx + 17 + k, by, '#bfeaffc0', 2, 2); px(ctx, cx + 17 + k, by, '#ffffff'); } }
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
    if (bowlOn(lk)) bowlHD(ctx, x + 6, y + 4, 7, frame);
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
    const hr = headRows(lk, true).rows, hp = catPal(lk);
    drawMap(ctx, hr, hp, 0, 0);
    hdNote(ctx, 0, 0, hr, hr.length, hp, lk.head === 'cat' ? 4 : -1, lk.tabby, n4Of(lk, true));
    drawEyes(ctx, 0, 0, lk, 'open');
    drawOutfit(ctx, 0, 0, lk, true);
    drawAcc(ctx, 0, 0, lk, true);
    if (bowlOn(lk) && !noBowl) {   // the 16×11 face: a glass tint, the rim on the sides and a highlight
      px(ctx, 0, 3, '#7fd1ff38', 16, 8); px(ctx, 0, 1, '#e6f6ffd0', 1, 10); px(ctx, 15, 1, '#e6f6ffd0', 1, 10);
      px(ctx, 1, 0, '#e6f6ffd0', 14, 1); px(ctx, 1, 3, '#bfeaffb0', 14, 1); px(ctx, 2, 1, '#ffffffe0', 2, 1); px(ctx, 1, 2, '#ffffffe0', 1, 2);
    }
  }

  // ── Wall and floor patterns (data URLs)
  // Wall and floor tiles follow the pixel-art setting too (2×: EPX once, 4×: twice); CSS keeps their size.
  let tileArt = 1;
  const setArt = (s) => { tileArt = s === 2 || s === 4 ? s : 1; };
  function tile(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); fn(g);
    if (tileArt === 1) return c.toDataURL();
    let px = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), cw = w, ch = h;
    for (let k = 1; k < tileArt; k *= 2) { px = epx2(px, cw, ch); cw *= 2; ch *= 2; }
    const o = document.createElement('canvas'); o.width = cw; o.height = ch;
    o.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), cw, ch), 0, 0);
    return o.toDataURL();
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
        if (cityTheme === 'christmas') xmasWall(g, deco, night);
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
      if (cityTheme === 'christmas') xmasWall(g, deco, night);
    });
  }
  // Christmas theme: every room wall gets a string of coloured lights and snow on the window sill; the lobby window a wreath.
  function xmasWall(g, deco, night) {
    const bulbs = ['#ff5a4a', '#ffd34a', '#5ab8ff', '#ff8ad9'];
    for (let x = 0; x < 64; x++) {
      const s = Math.round(2 * Math.sin(Math.PI * (x % 16) / 16));
      px(g, x, 2 + s, '#1e3a2a');
      if (x % 4 === 2) { px(g, x, 3 + s, bulbs[(x >> 2) % 4], 2, 2); px(g, x, 3 + s, '#ffffffb0'); }
    }
    if (deco === 'plain') return;
    if (species !== 'ocean') { px(g, 6, 19, '#ffffff', 24, 2); px(g, 8, 18, '#ffffff', 6, 1); px(g, 20, 18, '#ffffff', 7, 1); px(g, 6, 20, '#dfe8f6', 24, 1); }
    if (deco === 'info') {   // wreath with a red bow, hung on the window
      const G = '#2f8f4a', D = '#1f6b3a', fr = '#e9e3d8';
      px(g, 14, 8, G, 8, 6); px(g, 15, 7, G, 6, 8); px(g, 14, 11, D, 8, 3); px(g, 15, 14, D, 6, 1);
      px(g, 16, 9, night ? '#1c2448' : '#8fd0f5', 4, 4); px(g, 17, 9, fr, 1, 4); px(g, 16, 12, fr, 4, 1);
      px(g, 15, 8, '#ff5a4a'); px(g, 20, 10, '#ffd34a'); px(g, 14, 12, '#ffd34a'); px(g, 16, 13, '#d8352a', 4, 2); px(g, 15, 15, '#d8352a', 2, 2); px(g, 19, 15, '#d8352a', 2, 2);
    }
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
    if (cityTheme === 'christmas') { xmasPlant(g, v); return; }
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
  // Christmas theme: the three plants become a red poinsettia, a small Christmas tree and a pale poinsettia with a gift.
  function xmasPlant(g, v) {
    const d = '#1f6a34', m = '#2f8a44', l = '#4aa85a', gold = '#ffd34a';
    if (v === 1) {            // small Christmas tree in a red bucket
      const rows = [2, 4, 6, 8, 6, 8, 10, 12, 8, 10, 12, 14, 14];
      rows.forEach((w, i) => { const x = 8 - (w >> 1), y = 3 + i, end = i === 3 || i === 7 || i === 12; px(g, x, y, end ? d : m, w, 1); px(g, x, y, l, Math.max(1, w >> 2), 1); if (end) { px(g, x, y, '#f4f8ff'); px(g, x + w - 1, y, '#f4f8ff'); } });
      [[7, 5, '#ff5a4a'], [5, 9, gold], [10, 8, '#5ab8ff'], [8, 11, '#ff8ad9'], [4, 13, '#5ab8ff'], [11, 13, '#ff5a4a'], [7, 14, gold], [9, 6, gold], [3, 15, '#ff5a4a'], [12, 15, gold]].forEach(([x, y, c]) => px(g, x, y, c));
      px(g, 7, 0, gold, 2, 3); px(g, 6, 1, gold, 4, 1); px(g, 7, 1, '#fff3b0');                     // star
      px(g, 7, 16, '#7a4a28', 2, 2);                                                                // trunk
      px(g, 3, 18, '#a82a22', 10, 2); px(g, 4, 20, '#d8352a', 8, 5); px(g, 4, 20, '#f06a58', 2, 5); px(g, 5, 25, '#8a1f1a', 6, 1); px(g, 4, 22, '#f4f8ff', 8, 1);
      return;
    }
    const pale = v === 2, R = pale ? '#ffe9ec' : '#d8352a', Rd = pale ? '#f2a6b8' : '#a82a22', Rl = pale ? '#ffffff' : '#f06a58';
    // leaves under the bracts
    px(g, 3, 11, m, 10, 7); px(g, 1, 12, l, 3, 4); px(g, 12, 12, l, 3, 4); px(g, 2, 15, d, 12, 2); px(g, 5, 10, l, 2, 1); px(g, 10, 10, d, 2, 1);
    // one big star of bracts and a smaller one beside it
    const star = (x, y) => { px(g, x + 2, y, R, 2, 7); px(g, x, y + 2, R, 6, 3); px(g, x + 1, y + 1, R, 4, 5); px(g, x, y + 1, Rd); px(g, x + 5, y + 1, Rd); px(g, x, y + 5, Rd); px(g, x + 5, y + 5, Rd); px(g, x + 1, y + 1, Rl, 2, 1); px(g, x + 2, y, Rl, 1, 2); px(g, x + 4, y + 4, Rd, 1, 2); px(g, x + 2, y + 3, gold, 2, 1); px(g, x + 3, y + 3, '#e8a020'); };
    star(3, 3); star(8, 7); px(g, 2, 9, R, 2, 2); px(g, 2, 9, Rl); px(g, 11, 4, R, 2, 2); px(g, 12, 4, Rd);
    // pot wrapped in foil with a ribbon
    const foil = pale ? '#d8352a' : '#e8b030', fd = pale ? '#a82a22' : '#b8862a', rb = pale ? gold : '#d8352a';
    px(g, 3, 18, fd, 10, 2); px(g, 3, 18, foil, 2, 1); px(g, 6, 18, foil, 2, 1); px(g, 10, 18, foil, 2, 1); px(g, 4, 20, foil, 8, 5); px(g, 4, 20, pale ? '#f06a58' : '#ffe07a', 2, 5); px(g, 5, 25, fd, 6, 1);
    px(g, 4, 22, rb, 8, 1); px(g, 7, 21, rb, 2, 3);
    if (pale) { px(g, 12, 21, '#2f8a44', 4, 5); px(g, 12, 21, '#4aa85a', 1, 5); px(g, 13, 21, gold, 1, 5); px(g, 12, 23, gold, 4, 1); px(g, 12, 20, gold, 1, 1); px(g, 14, 20, gold, 1, 1); }   // a small gift by the pot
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
    if (cityTheme === 'christmas') {   // Christmas theme: fairy lights up the posts, snow on the decks, a wreath, a stocking, a bauble for the ball
      const L = ['#ff5a4a', '#ffd34a', '#5ab8ff', '#7be07b'], tw = (frame >> 3) % 2;
      for (let y = 16, i = 0; y < 40; y += 3, i++) px(g, 6 + (i % 2) * 2, y, (i + tw) % 2 ? L[i % 4] : shade(L[i % 4], 0.6));
      for (let y = 7, i = 0; y < 40; y += 3, i++) px(g, 19 + (i % 2) * 2, y, (i + tw) % 2 ? shade(L[(i + 2) % 4], 0.6) : L[(i + 2) % 4]);
      px(g, 16, 2, '#f4f8ff', 4, 1); px(g, 22, 2, '#f4f8ff', 5, 1); px(g, 1, 11, '#f4f8ff', 5, 1); px(g, 10, 11, '#f4f8ff', 4, 1); px(g, 14, 23, '#f4f8ff', 3, 1); px(g, 23, 23, '#f4f8ff', 4, 1); px(g, 9, 30, '#f4f8ff', 11, 1);
      px(g, 12, 31, '#2f8a44', 5, 1); px(g, 11, 32, '#2f8a44', 2, 2); px(g, 16, 32, '#2f8a44', 2, 2); px(g, 14, 31, '#d8352a'); px(g, 11, 33, '#d8352a'); px(g, 17, 33, '#d8352a');   // holly wreath over the hole
      px(g, 24, 27, '#f4f8ff', 3, 1); px(g, 24, 28, '#d8352a', 3, 4); px(g, 22, 31, '#d8352a', 5, 2); px(g, 24, 28, '#f06a58', 1, 3);   // stocking under the lower deck
      px(g, 3 + sway, 15, '#ffd34a', 1, 5); px(g, 2 + sway, 20, '#d8352a', 3, 3); px(g, 2 + sway, 20, '#f06a58', 1, 1); px(g, 3 + sway, 19, '#ffd34a');
      return;
    }
    px(g, 3 + sway, 15, '#f4efe6', 1, 5); px(g, 2 + sway, 20, '#ff7ad9', 3, 3); px(g, 2 + sway, 20, '#ffb3ea', 1, 1);
  }

  // ── HD: what the "HD" pixel-art setting adds on top of two EPX steps ──
  // EN: hd(base, w, h, faces) takes the base-resolution pixels (Uint32, one per logical pixel) and returns the 4× picture:
  //     EPX twice, big square corners rounded, a thin tinted outline and soft light from the upper left, and on every head
  //     drawn through drawCat / drawHead (they leave a note in ctx._hd) a rounder muzzle and cheeks, a nose with volume and,
  //     for cats, a mouth. Each step only touches pixels that still have the colour the head was painted with, so hats,
  //     glasses, helmets and anything drawn over a face are left alone. office.js flush() calls this at 4×.
  // KO: hd(base, w, h, faces) 는 원래 해상도 픽셀(Uint32, 논리 픽셀당 하나)을 받아 4× 그림을 돌려준다. EPX 두 번, 큰 직각 모서리 둥글리기,
  //     색이 묻은 얇은 윤곽선과 왼쪽 위에서 오는 은은한 빛, 그리고 drawCat·drawHead 로 그린 머리(ctx._hd 에 메모를 남긴다)마다 둥근 주둥이와
  //     볼, 입체감 있는 코, 고양이는 입까지. 단계마다 머리를 칠한 색이 그대로 남은 픽셀만 건드리므로 모자·안경·헬멧처럼 얼굴 위에 덧그린 것은
  //     그대로다. office.js 의 flush() 가 4× 에서 부른다.
  // JA: hd(base, w, h, faces) は元の解像度のピクセル（Uint32、論理ピクセルごとに 1 つ）を受け取り、4× の絵を返す。EPX を 2 回、大きな直角の
  //     角を丸め、色のついた細い輪郭と左上からのやわらかい光、そして drawCat・drawHead で描いた頭（ctx._hd にメモを残す）ごとに丸い口元と
  //     ほお、立体感のある鼻、猫には口も。各段階は頭を塗った色がそのまま残っているピクセルだけを触るので、帽子・めがね・ヘルメットなど顔の上に
  //     描いたものはそのまま。office.js の flush() が 4× で呼ぶ。
  const HEXC = new Map();
  function u32(hex) {
    let v = HEXC.get(hex);
    if (v === undefined) {
      const n = parseInt(hex.slice(1, 7), 16), a = hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) : 255;
      v = ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0; HEXC.set(hex, v);
    }
    return v;
  }
  const lum = (c) => (c & 255) * 0.299 + ((c >>> 8) & 255) * 0.587 + ((c >>> 16) & 255) * 0.114;
  const mixc = (c, r, g, b, k) => ((c & 0xff000000) | (((c >>> 16) & 255) + (b - ((c >>> 16) & 255)) * k) << 16 | (((c >>> 8) & 255) + (g - ((c >>> 8) & 255)) * k) << 8 | ((c & 255) + (r - (c & 255)) * k)) >>> 0;
  const mix2 = (c, d, k) => mixc(c, d & 255, (d >>> 8) & 255, (d >>> 16) & 255, k);
  const dim = (c, k) => mixc(c, (c & 255) * 0.5, ((c >>> 8) & 255) * 0.42, ((c >>> 16) & 255) * 0.55, k);   // darker and a little cooler
  function epx2(src, w, h) {
    const out = new Uint32Array(w * h * 4), W2 = w * 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = src[y * w + x], A = y > 0 ? src[(y - 1) * w + x] : P, D = y < h - 1 ? src[(y + 1) * w + x] : P;
      const C = x > 0 ? src[y * w + x - 1] : P, B = x < w - 1 ? src[y * w + x + 1] : P, o = (y * 2) * W2 + x * 2;
      out[o] = C === A && C !== D && A !== B ? A : P; out[o + 1] = A === B && A !== C && B !== D ? B : P;
      out[o + W2] = D === C && D !== B && C !== A ? C : P; out[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
    }
    return out;
  }
  // Cut a small quarter circle off every convex corner whose two sides run at least 7 px (lines 4 px thick keep their ends).
  const HD_CUT = [[0, 0], [1, 0], [0, 1], [2, 0], [0, 2], [1, 1], [3, 0], [0, 3]], HD_DIR = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  function hdRound(src, w, h) {
    const out = new Uint32Array(src), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = src[y * w + x];
      for (let d = 0; d < 4; d++) {
        const sx = HD_DIR[d][0], sy = HD_DIR[d][1], a = at(x - sx, y), b = at(x, y - sy);
        if (a === c || b === c || at(x - sx, y - sy) === c) continue;
        let ok = true;
        for (let k = 1; k <= 6 && ok; k++) if (at(x + sx * k, y) !== c || at(x, y + sy * k) !== c || at(x + sx * k, y - sy) === c || at(x - sx, y + sy * k) === c) ok = false;
        if (ok) for (let i = 0; i < HD_CUT.length; i++) out[(y + sy * HD_CUT[i][1]) * w + x + sx * HD_CUT[i][0]] = HD_CUT[i][0] > HD_CUT[i][1] ? b : a;
      }
    }
    return out;
  }
  // Outline: the row of a dark line that touches a lighter fill takes a dark tone of that fill. Shade: a soft shadow along
  // the lower and right edges, a highlight along the upper and left ones. lock = pixels a face step has already painted.
  function hdShade(src, w, h, lock) {
    const out = new Uint32Array(src), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : lock[y * w + x] ? 1 : src[y * w + x]);   // 1 = a face part: never an edge
    const edge = (n, lp) => n !== 1 && ((n >>> 24) < 41 || lum(n) < lp * 0.6 - 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = src[i];
      if ((p >>> 24) < 41 || lock[i]) continue;
      const lp = lum(p);
      let best = 0, bl = 0;
      for (let d = 0; d < 4; d++) { const n = at(x + (d === 0) - (d === 1), y + (d === 2) - (d === 3)); if (n !== 1 && (n >>> 24) > 40) { const l = lum(n); if (l > bl) { bl = l; best = n; } } }
      if (best && lp < 70 && lp < bl * 0.6 - 4) { out[i] = mixc(p, (best & 255) * 0.42, ((best >>> 8) & 255) * 0.4, ((best >>> 16) & 255) * 0.46, 0.45); continue; }
      if (lp < 28) continue;
      let sh = 0, hi = 0;
      if (edge(at(x + 1, y), lp) || edge(at(x, y + 1), lp)) sh = 1; else if (edge(at(x + 2, y), lp) || edge(at(x, y + 2), lp)) sh = 0.5;
      if (!sh) { if (edge(at(x - 1, y), lp) || edge(at(x, y - 1), lp)) hi = 1; else if (edge(at(x - 2, y), lp) || edge(at(x, y - 2), lp)) hi = 0.5; }
      if (sh) out[i] = dim(p, 0.09 * sh); else if (hi) out[i] = mixc(p, 255, 255, 245, 0.03 * hi);
    }
    return out;
  }
  // Morphological opening of a mask with a disk of radius r (two chamfer distance passes each way): rounds convex corners.
  function hdDist(m, w, h, inside) {   // distance (×3) from each pixel to the nearest pixel where (m != 0) !== inside
    const d = new Uint16Array(w * h), BIG = 60000;
    for (let i = 0; i < w * h; i++) d[i] = (m[i] !== 0) === inside ? BIG : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; let v = d[i]; if (!v) continue;
      const e = inside ? 3 : BIG;   // beyond the map counts as outside
      v = Math.min(v, (x > 0 ? d[i - 1] : inside ? 0 : BIG) + 3, (y > 0 ? d[i - w] : inside ? 0 : BIG) + 3, (x > 0 && y > 0 ? d[i - w - 1] : inside ? 0 : BIG) + 4, (x < w - 1 && y > 0 ? d[i - w + 1] : inside ? 0 : BIG) + 4);
      d[i] = v > BIG ? BIG : v; void e;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x; let v = d[i]; if (!v) continue;
      v = Math.min(v, (x < w - 1 ? d[i + 1] : inside ? 0 : BIG) + 3, (y < h - 1 ? d[i + w] : inside ? 0 : BIG) + 3, (x < w - 1 && y < h - 1 ? d[i + w + 1] : inside ? 0 : BIG) + 4, (x > 0 && y < h - 1 ? d[i + w - 1] : inside ? 0 : BIG) + 4);
      d[i] = v > BIG ? BIG : v;
    }
    return d;
  }
  function hdOpen(m, w, h, r) {
    const din = hdDist(m, w, h, true), er = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) er[i] = din[i] > r * 3 ? 1 : 0;
    const dout = hdDist(er, w, h, false), out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = m[i] && dout[i] <= r * 3 ? 1 : 0;
    return out;
  }
  const HD_HEART = ['.mmmmmm.', 'mLLmmmmm', '.mmmmdd.', '..dddd..'];
  // Shape step for one head: returns what the paint step needs, or null when the head is not really there (covered, cut off).
  function hdFaceShape(base, w, h, px, W, H, F, lock) {
    const rows = F.all, R = F.n, pal = F.pal, bw = 18, bh = rows.length + 2, x0 = F.x - 1, y0 = F.y - 1;
    const cls = new Uint32Array(bw * bh), sil = new Uint32Array(bw * bh), inn = new Uint32Array(bw * bh), nose = [];
    let seen = 0;
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < 16; c++) {
      const L = rows[r][c]; if (!L || L === '.') continue;
      const gx = F.x + c, gy = F.y + r, li = (r + 1) * bw + c + 1;
      sil[li] = 1; if (L !== 'o') inn[li] = 1;
      if (r >= R || gx < 0 || gy < 0 || gx >= w || gy >= h) continue;
      const col = pal[L]; if (typeof col !== 'string' || base[gy * w + gx] !== u32(col)) continue;
      seen++; cls[li] = L === 'n' ? 3 : L === 'w' ? 2 : L === 'o' ? 5 : 4; if (L === 'n') nose.push(li);
    }
    if (seen < 30) return null;
    // the muzzle is the light patch joined to the nose; other light patches (belly, collar) are ordinary fill
    const mz = new Uint8Array(bw * bh), st = nose.slice();
    while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - bw, i + bw]) if (cls[j] === 2 && !mz[j]) { mz[j] = 1; st.push(j); } }
    for (let i = 0; i < bw * bh; i++) if (cls[i] === 2 && !mz[i]) cls[i] = 4;
    const up = (m) => epx2(epx2(m, bw, bh), bw * 2, bh * 2), c4 = up(cls), s4 = up(sil), i4 = up(inn), w4 = bw * 4, h4 = bh * 4;
    const gi = (lx, ly) => { const gx = x0 * 4 + lx, gy = y0 * 4 + ly; return gx < 0 || gy < 0 || gx >= W || gy >= H ? -1 : gy * W + gx; };
    const O = typeof pal.o === 'string' ? u32(pal.o) : 0, fills = new Set();
    for (const k of ['f', 'p', 'q', 'w', 'E', 'i']) if (typeof pal[k] === 'string') fills.add(u32(pal[k]));
    if (F.eb >= 0 && HDT.tabby && F.tb >= 0 && F.tb < 4 && typeof pal.q === 'string' && typeof pal.f === 'string' && pal.q !== pal.f) {
      // tabby cats: the small sprite's forehead mark goes before the shading (hdTabby draws the stripes afterwards)
      const qc = u32(pal.q), fc = u32(pal.f), yT = (F.eb - 2) * 4;
      for (let ly = yT; ly < yT + 22; ly++) for (let lx = 16; lx < w4 - 16; lx++) { const g = gi(lx, ly); if (g >= 0 && px[g] === qc) px[g] = fc; }
    }
    if (O && F.eb >= 0 && HDT.oval) {
      // cats: the boxy head becomes a wide, soft oval (a superellipse from the crown to the chin) with the ears left on top;
      // what falls outside goes back to the background, and the outline is redrawn 4 px inside the new edge
      const ebY = (F.eb + 1) * 4, topY = (F.eb - 1) * 4, botY = (R + 1) * 4, cy = (topY + botY + 3) / 2, hb = (botY + 3 - topY) / 2, mid = w4 / 2;
      {   // ears a little smaller: each one is drawn again at 80 % about the middle of its base
        const K = HDT.ear, src = new Uint32Array(w4 * ebY), s0 = s4.slice(0, w4 * ebY), c0 = c4.slice(0, w4 * ebY);
        for (let i = 0; i < w4 * ebY; i++) { const g = gi(i % w4, (i / w4) | 0); src[i] = g < 0 ? 0 : px[g]; }
        for (let ly = 0; ly < ebY; ly++) for (let lx = 0; lx < w4; lx++) {
          if (lx >= 26 && lx < 46) continue;
          const li = ly * w4 + lx, g = gi(lx, ly); if (!s0[li] || g < 0) continue;
          const c = src[li]; if (c !== O && !fills.has(c)) continue;                                     // a hat or a bow over the ear stays
          const ax = lx < mid ? 15 : 56, sx = Math.round(ax + (lx - ax) / K), sy = Math.round(ebY + 1 + (ly - ebY - 1) / K), si = sy * w4 + sx;
          if (sy >= 0 && sy < ebY && sx >= 0 && sx < w4 && s0[si] && (src[si] === O || fills.has(src[si]))) { px[g] = src[si]; c4[li] = c0[si]; continue; }
          const dx = lx < mid ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && s0[ly * w4 + k]) k += dx; const q = k >= 0 && k < w4 ? src[ly * w4 + k] : 0;
          px[g] = q; s4[li] = 0; c4[li] = 0;
        }
        const so = hdOpen(s4, w4, h4, HDT.tip);                                                          // rounder ear tips: the sharp point goes, the outline is redrawn below
        for (let ly = 0; ly < ebY - 2; ly++) for (let lx = 0; lx < w4; lx++) {
          const li = ly * w4 + lx, g = gi(lx, ly); if (!s4[li] || so[li] || g < 0 || (lx >= 26 && lx < 46)) continue;
          if (px[g] !== O && !fills.has(px[g])) continue;
          const dx = lx < mid ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && s0[ly * w4 + k]) k += dx;
          px[g] = k >= 0 && k < w4 ? src[ly * w4 + k] : 0; s4[li] = 0; c4[li] = 0;
        }
      }
      const keep = new Uint8Array(w4 * h4);
      for (let ly = 0; ly < h4; ly++) for (let lx = 0; lx < w4; lx++) {
        const li = ly * w4 + lx; if (!s4[li]) continue;
        // above the ear base the head keeps its own top, only as wide as the oval is at the ear base, so they run into the cheeks without a step
        const ov = (yy) => Math.abs((lx + 0.5 - mid) / 32) ** HDT.exp + Math.abs((yy + 0.5 - cy) / hb) ** HDT.exp <= 1;
        keep[li] = ly >= botY || ov(ly) || (ly < ebY && (lx < 26 || lx >= 46) && ov(ebY)) ? 1 : 0;
      }
      const dep = hdDist(keep, w4, h4, true), fill0 = typeof pal.f === 'string' ? u32(pal.f) : 0;
      for (let ly = 0; ly < botY; ly++) for (let lx = 0; lx < w4; lx++) {
        const li = ly * w4 + lx, g = gi(lx, ly); if (g < 0 || !s4[li]) continue;
        const c = px[g], mine = c === O || fills.has(c);
        if (!keep[li]) { if (mine) { const sx = lx < mid ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && s4[ly * w4 + k]) k += sx; const q = gi(k, ly); px[g] = q < 0 ? 0 : px[q]; } }
        else if (dep[li] <= 12) { if (fills.has(c)) px[g] = O; }
        else if (c === O && ly >= ebY - 4 && c4[li] === 5 && dep[li] > 14) {   // old outline now inside the head: back to fur
          const sx = lx < mid ? 1 : -1; let k = lx, col = fill0; for (let n = 0; n < 8; n++) { k += sx; const q = gi(k, ly); if (q >= 0 && fills.has(px[q])) { col = px[q]; break; } }
          px[g] = col;
        }
      }
    } else {
    // cheeks and chin: round the silhouette of the last four head rows, then the fill inside it, so the outline keeps its width
    const cut = (R - 3) * 4, mid = w4 / 2, so = hdOpen(s4, w4, h4, 8), io = hdOpen(i4, w4, h4, 4);
    if (O) for (let ly = cut; ly < (R + 1) * 4; ly++) for (let lx = 0; lx < w4; lx++) {
      const li = ly * w4 + lx, g = gi(lx, ly); if (g < 0) continue;
      if (s4[li] && !so[li] && px[g] === O) { const sx = lx < mid ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && s4[ly * w4 + k]) k += sx; const q = gi(k, ly); px[g] = q < 0 ? 0 : px[q]; }
      else if (i4[li] && !io[li] && fills.has(px[g])) px[g] = O;
    }
    }
    if (!nose.length) return null;
    // a light patch that reaches up past the nose is a belly with a mark on it (dinosaurs), not a muzzle: leave it alone
    { const top = Math.min(...nose.map((i) => (i / bw) | 0)); for (let i = 0; i < (top - 1) * bw; i++) if (mz[i]) return null; }
    const Nc = u32(pal.n), Wc = typeof pal.w === 'string' ? u32(pal.w) : 0;
    let nx0 = 99, nx1 = -1, ny0 = 99, ny1 = -1;
    for (const i of nose) { const c = i % bw, r = (i / bw) | 0; nx0 = Math.min(nx0, c); nx1 = Math.max(nx1, c); ny0 = Math.min(ny0, r); ny1 = Math.max(ny1, r); }
    const cx = (nx0 + nx1 + 1) * 2;   // nose centre in local 4× pixels
    // muzzle → a rounded pad
    const M = new Uint8Array(w4 * h4);
    if (Wc) for (let i = 0; i < w4 * h4; i++) if (c4[i] === 2) { const g = gi(i % w4, (i / w4) | 0); if (g >= 0 && px[g] === Wc) M[i] = 1; }
    const Mo = hdOpen(M, w4, h4, 3);
    for (let ly = 0; ly < h4; ly++) for (let lx = 0; lx < w4; lx++) {
      const li = ly * w4 + lx; if (!M[li] || Mo[li]) continue;
      const sx = lx < cx ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && M[ly * w4 + k]) k += sx;
      const q = gi(k, ly), g = gi(lx, ly); if (q >= 0) px[g] = px[q];
    }
    if (HDT.mz && F.eb >= 0 && typeof pal.f === 'string') {   // cats: the top of the muzzle patch is a dome over the nose, not a wide band
      const fcol = u32(pal.f), my = ny0 * 4 + 7;
      for (let ly = 0; ly < my; ly++) for (let lx = 0; lx < w4; lx++) { const li = ly * w4 + lx; if (!Mo[li]) continue; if (((lx + 0.5 - cx) / 15) ** 2 + ((ly + 0.5 - my) / 9) ** 2 > 1) { const g = gi(lx, ly); if (g >= 0) px[g] = fcol; Mo[li] = 0; } }
    }
    // nose: cats (two cells side by side on the muzzle) get a small heart, the others a rounded blob
    const cat = nose.length === 2 && ny0 === ny1 && nx1 === nx0 + 1 && mz[nose[0] + bw] && mz[nose[1] + bw];
    const N = new Uint8Array(w4 * h4);
    for (let i = 0; i < w4 * h4; i++) if (c4[i] === 3) { const g = gi(i % w4, (i / w4) | 0); if (g >= 0 && px[g] === Nc) N[i] = 1; }
    let No = N;
    if (!cat) {
      No = hdOpen(N, w4, h4, 2);
      for (let ly = 0; ly < h4; ly++) for (let lx = 0; lx < w4; lx++) {
        const li = ly * w4 + lx; if (!N[li] || No[li]) continue;
        const sx = lx < cx ? -1 : 1; let k = lx; while (k >= 0 && k < w4 && N[ly * w4 + k]) k += sx;
        const q = gi(k, ly), g = gi(lx, ly); if (q >= 0) px[g] = px[q];
      }
    }
    for (let i = 0; i < w4 * h4; i++) if (No[i]) { const g = gi(i % w4, (i / w4) | 0); if (g >= 0) lock[g] = 1; }
    return { gi, w4, h4, M: Mo, N: No, c4, cat, X: nx0 * 4, Y: ny0 * 4, Nc, Wc, O, F };
  }
  // Tabby cats (a marking colour of their own): the two-pixel forehead mark of the small sprite becomes fine stripes at 4×,
  // two or three pointed stripes from the top of the forehead and short wedges on the cheeks. Only fur is painted, so eyes, hats and glasses stay.
  const HD_TABBY = [[[4, 8]], [[0, 9], [7, 7]], [[0, 7], [8, 9]], [[5, 6]]];   // per pattern: [x from the middle (mirrored), length] of each forehead stripe: two or three
  function hdTabby(px, j, lock) {
    const F = j.F, pal = F.pal, kind = F.tb; if (!(F.eb >= 0) || !(kind >= 0 && kind < 4) || typeof pal.q !== 'string' || pal.q === pal.f) return;
    const { gi, w4 } = j, fc = u32(pal.f), q0 = u32(pal.q), qc = Math.abs(lum(fc) - lum(q0)) > 110 ? mix2(fc, q0, 0.35) : q0, mid = w4 / 2;   // a very dark mark on pale fur is drawn softer
    const near = (c, t) => Math.abs((c & 255) - (t & 255)) + Math.abs(((c >>> 8) & 255) - ((t >>> 8) & 255)) + Math.abs(((c >>> 16) & 255) - ((t >>> 16) & 255)) < 46;
    const fur = (lx, ly) => { const g = gi(lx, ly); return g >= 0 && near(px[g], fc); };
    const yT = (F.eb - 2) * 4;
    const dot = (lx, ly) => { const g = gi(lx, ly); if (g >= 0 && !lock[g] && near(px[g], fc)) px[g] = qc; };
    // forehead: each stripe starts at the very top of the forehead and narrows to a point (4 px wide, then 2)
    for (const [x, len] of HD_TABBY[kind]) for (const s of x ? [-1, 1] : [1]) {
      const cx = mid + s * x; let y0 = yT; while (y0 < yT + 14 && !(fur(cx - 1, y0) && fur(cx, y0))) y0++; if (y0 >= yT + 14) continue;
      for (let k = 0; k < len; k++) { const lean = x ? s * Math.floor(k / 4) : 0, wide = k * 5 < len * 2; for (let d = wide ? -2 : -1; d < (wide ? 2 : 1); d++) dot(cx + d + lean, y0 + k); }
    }
    // cheeks: short wedges from the edge of the face inwards (3 px tall at the edge, a point at the tip)
    for (const dy of kind === 3 ? [-7, -2, 3] : [-5, 0]) for (const s of [-1, 1]) {
      const ly = j.Y + dy; let e = s < 0 ? 0 : w4 - 1; while (e >= 0 && e < w4 && !fur(e, ly)) e -= s; if (e < 0 || e >= w4 || Math.abs(e - mid) < 18) continue;
      for (let k = 0; k < 6; k++) { dot(e - s * k, ly); if (k < 3) { dot(e - s * k, ly - 1); dot(e - s * k, ly + 1); } else if (k < 4) dot(e - s * k, ly + 1); }
    }
  }
  function hdFacePaint(px, j, lock) {
    const { gi, w4, h4, M, N, c4, X, Y, Nc, Wc, O } = j;
    // muzzle: a rounder underside, and a soft contact shadow on the fur round it
    for (let ly = 1; ly < h4 - 4; ly++) for (let lx = 2; lx < w4 - 2; lx++) {
      const li = ly * w4 + lx, g = gi(lx, ly); if (g < 0 || lock[g]) continue;
      if (M[li]) { let d = 0; for (let k = 1; k <= 4; k++) if (!M[li + k * w4]) { d = k; break; } if (d) px[g] = dim(px[g], [0.07, 0.03, 0, 0][d - 1]); }
      else if (c4[li] === 4) { const n = M[li - 1] || M[li + 1] || M[li + w4] || M[li - w4] ? 1 : M[li - 2] || M[li + 2] || M[li - 2 * w4] ? 0.5 : 0; if (n) px[g] = dim(px[g], 0.03 * n); }
    }
    const lite = mixc(Nc, 255, 255, 255, 0.3), dark = dim(Nc, 0.24);
    if (j.cat && HDT.tabby) hdTabby(px, j, lock);
    if (j.cat && HDT.wh && j.F.eb >= 0 && typeof j.F.pal.f === 'string') {   // whiskers: two each side, from beside the muzzle out past the cheek
      const fc = u32(j.F.pal.f), wc = lum(fc) < 90 ? mixc(fc, 255, 255, 255, 0.55) : mix2(fc, O, 0.55), mid = X + 4;
      for (const s of [-1, 1]) for (const [y0, dir] of [[2, -1], [5, 1]]) for (let k = 0; k < 19; k++) {
        const lx = s < 0 ? mid - 13 - k : mid + 12 + k, ly = Y + y0 + dir * Math.floor(k / 6), g = gi(lx, ly);
        if (g >= 0 && !lock[g] && !M[ly * w4 + lx]) px[g] = wc;
      }
    }
    if (j.cat && HDT.face) {
      const set = (x, y, c, need) => { const li = (Y + y) * w4 + X + x, g = gi(X + x, Y + y); if (g >= 0 && (!need || M[li])) { px[g] = c; lock[g] = 1; } };
      const line = mix2(Wc, O, 0.42), soft = mix2(Wc, O, 0.2);
      HD_HEART.forEach((r, y) => { for (let x = 0; x < 8; x++) { const ch = r[x]; if (ch !== '.') set(x, y, ch === 'L' ? lite : ch === 'd' ? dark : Nc); else if (y) set(x, y, Wc); else { const g = gi(X + x, Y - 1); if (g >= 0 && px[g] !== Nc) set(x, y, px[g]); } } });
      for (let y = 4; y <= 6; y++) { set(3, y, line, 1); set(4, y, line, 1); }
      for (const [x, y] of [[2, 7], [1, 8], [0, 8], [-1, 8], [-2, 7]]) { set(x, y, line, 1); set(7 - x, y, line, 1); }
      for (const [x, y] of [[2, 8], [-3, 6], [-7, 3], [-9, 5], [-6, 6]]) { set(x, y, soft, 1); set(7 - x, y, soft, 1); }
      const mid2 = X + 4, pink = [255, 143, 163];                                                        // a little blush under the outer corner of each eye
      for (const s of [-1, 1]) for (let dy = 0; dy < 3; dy++) for (let dx = dy ? 0 : 1; dx < (dy ? 6 : 5); dx++) {
        const lx = s < 0 ? mid2 - 24 + dx : mid2 + 18 + dx, ly = Y + 1 + dy, li = ly * w4 + lx, g = gi(lx, ly);
        if (g >= 0 && !lock[g] && !M[li] && c4[li] === 4) px[g] = mixc(px[g], pink[0], pink[1], pink[2], dy === 1 ? 0.5 : 0.36);
      }
      return;
    }
    let first = -1;
    for (let i = 0; i < w4 * h4; i++) if (N[i]) { const g = gi(i % w4, (i / w4) | 0); if (g < 0) continue; if (first < 0) first = i; if (!N[i + w4]) px[g] = dark; }
    if (first >= 0) for (const o of [w4 + 1, w4 + 2]) if (N[first + o] && N[first + o + w4]) { const g = gi((first + o) % w4, ((first + o) / w4) | 0); if (g >= 0) px[g] = lite; }
  }
  // Eyes. drawEyes leaves a note per eye; here each one that is still visible is redrawn at 4×: a round eye with a highlight
  // (a slit pupil for cats with light eyes), a curved line for a blink, an arch for a happy eye.
  const HD_EYE = {
    blink: ['........', 'X......X', 'XX....XX', '.XXXXXX.'],
    happy: ['.....XXXXXX.....', '...XXXXXXXXXX...', '..XXX......XXX..', '.XXX........XXX.', '.XX..........XX.', '.XX..........XX.', '................', '................'],
    x: ['XX....XX', 'XXX..XXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XX....XX'],
  };
  // A round eye w × h: X eye colour, T lid line, L lighter iris, W highlight, w small second highlight; for light eyes R rim
  // and P pupil (a slit for cats).
  const HD_EYES = new Map();
  // HD cat face proportions: exp = roundness of the head (2 = ellipse, higher = boxier), ear = ear size, eg = eye growth (px each way),
  // edy / edx = eyes moved down / towards the nose (px), mz = round the top of the muzzle patch
  // oval = reshape the head into the soft oval; keep = stay with the small sprite's own eyes (only smoothed);
  // face (heart nose, mouth, blush) / tabby / cloth / wh (whiskers) = the extra 4× drawing on or off; tip = how round the ear tips are
  const HDT = { exp: 2.6, ear: 0.9, eg: 1, edy: 1, edx: 0, mz: 0, oval: 1, keep: 1, face: 0, tabby: 1, cloth: 1, wh: 1, tip: 5, n4: 1 };
  const baseEye = (w, h) => { const r = []; for (let y = 0; y < h; y++) { let t = ''; for (let x = 0; x < w; x++) { const cx = Math.min(x, w - 1 - x), cy = Math.min(y, h - 1 - y); t += cx + cy < 2 ? '.' : x >= 1 && x <= 3 && y >= 1 && y <= 3 && x + y > 2 ? 'W' : 'X'; } r.push(t); } return r; };
  function eyePat(w, h, light, slit) {
    const key = w + ',' + h + ',' + light + ',' + slit; let rows = HD_EYES.get(key); if (rows) return rows;
    const inn = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= 1.06;
    rows = [];
    for (let y = 0; y < h; y++) {
      let r = '';
      for (let x = 0; x < w; x++) {
        let c = '.';
        if (inn(x, y)) {
          c = 'X';
          if (light) {
            if (!inn(x - 1, y) || !inn(x + 1, y) || !inn(x, y - 1) || !inn(x, y + 1)) c = 'R';
            else if (slit ? (x === w / 2 - 1 || x === w / 2) && y >= 1 && y < h - 1 : ((x + 0.5 - w / 2) ** 2 + (y + 0.5 - h / 2) ** 2 <= (w / 4) ** 2 + 0.6)) c = 'P';
          }
          const rim = !inn(x - 1, y) || !inn(x + 1, y) || !inn(x, y - 1) || !inn(x, y + 1);
          if (!light) c = y === 0 ? 'T' : !rim && y >= h - 3 ? 'L' : 'X';   // a lid line on top, a lighter iris low in the eye
          const big = w >= 10;   // the bigger eye: a large sparkle up on one side, a small one low on the other
          if (big && light && rim) c = 'R';
          else if (big && light) c = (x + 0.5 - w / 2) ** 2 + (y + 0.5 - h / 2) ** 2 <= 10 ? 'P' : 'X';
          if (big ? x >= 2 && x <= 4 && y >= 1 && y <= 3 && !(x === 4 && y === 3) && (!rim || light && y > 1 && x > 2) : (x === 1 || x === 2) && (y === 2 || y === 3) && !(light && c === 'R')) c = 'W';
          else if ((big || !light) && !rim && x === w - 4 + (big ? 0 : 1) && y === h - 4) c = 'w';
        }
        r += c;
      }
      rows.push(r);
    }
    HD_EYES.set(key, rows); return rows;
  }
  const WHITE = 0xffffffff;
  const bigEye = (h) => { const r = baseEye(9, h).map((t) => t.split('')); for (const [x, y] of [[2, 1], [3, 1], [1, 2], [1, 3], [2, 2], [3, 2], [2, 3], [3, 3], [4, 2]]) r[y][x] = 'W'; r[h - 3][6] = 'w'; return r.map((t) => t.join('')); };   // heads drawn at 4×: a bigger eye with a second glint
  function hdEye(base, w, h, E, lock) {
    const e = u32(E.e), o = u32(E.o), m = E.mode, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : base[y * w + x]), RED = u32('#c0392b');
    let bx = E.x, by = E.y + 6, cw = 2, ch = 2, pat, ok = true, flip = false, grow = 0;
    const all = (x0, y0, nw, nh, a, b) => { for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const c = at(x0 + x, y0 + y); if (c !== a && c !== b) return false; } return true; };
    if (m === 'x') { ok = all(bx, by, 2, 2, RED, RED); pat = HD_EYE.x; }
    else if (m === 'blink') { by = E.y + 7; ch = 1; ok = all(bx, by, 2, 1, o, o); pat = HD_EYE.blink; }
    else if (m === 'happy') { ok = all(bx, by, 2, 1, o, o) && at(bx - 1, by + 1) === o && at(bx + 2, by + 1) === o; bx -= 1; cw = 4; pat = HD_EYE.happy; }
    else {   // open eyes
      if (m === 'lookL') bx -= 1; else if (m === 'lookR') { bx += 1; flip = true; } else if (m === 'side') flip = true;
      if (E.oval && (m === 'open' || m === 'side' || !m)) { by = E.y + 5; ch = 3; }
      ok = all(bx, by, 2, ch, e, WHITE);
      const light = m !== 'wide' && lum(e) > 105;
      if (E.cat) grow = HDT.keep ? 0 : HDT.eg;               // cats: bigger, rounder eyes with a round pupil
      pat = E.big ? bigEye(ch * 4 + 2) : HDT.keep ? baseEye(7, ch * 4 - 1) : eyePat(8 + grow * 2, ch * 4 + grow * 2, light, false);
    }
    const mv = E.cat && !HDT.keep && pat !== HD_EYE.x ? 1 : 0, small = HDT.keep && pat.length === ch * 4 - 1 && pat[0].length === 7, W = w * 4, X0 = bx * 4, Y0 = by * 4;
    const big = !!E.big && pat[0].length === 9;
    const X = big ? X0 - (E.side > 0 ? 1 : 0) : small ? X0 + (E.side > 0 ? 1 : 0) : X0 - grow + mv * HDT.edx * (E.side || 0), Y = big ? Y0 - 1 : small ? Y0 + 1 : Y0 - grow + mv * HDT.edy;   // small: the 90 % eye sits at the bottom of the old one, a pixel nearer the nose
    if (!ok || X < 2 || Y < 2 || X0 < 2 || X + pat[0].length + 2 >= W || Y + pat.length + 2 >= h * 4 || X0 + cw * 4 + 2 >= W) return null;
    for (let y = 0; y < pat.length; y++) for (let x = 0; x < pat[0].length; x++) lock[(Y + y) * W + X + x] = 1;
    for (let y = 0; y < ch * 4; y++) for (let x = 0; x < cw * 4; x++) lock[(Y0 + y) * W + X0 + x] = 1;
    return { X, Y, X0, Y0, pat, flip, e, o, m, grow, cw: cw * 4, ch: ch * 4, gl: E.gl, gx: E.x * 4, gy: E.y * 4 + 24 };
  }
  // Glasses at 4× (drawAcc marks the eyes): a frame round each finished eye, a bridge between the two, a chain on a monocle.
  function hdGlasses(out, W, H, j, all) {
    const c = u32(j.gl.c), x0 = j.gx - 3, y0 = j.gy - 3, x1 = j.gx + 10, y1 = j.gy + 10, cut = j.gl.k === 'glasses' ? 1 : 3;
    const put = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = c; };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = Math.min(x - x0, x1 - x), dy = Math.min(y - y0, y1 - y), d = dx + dy;
      if (d < cut) continue;                                             // cut corners
      if (dx === 0 || dy === 0 || (d === cut && dx > 0 && dy > 0)) put(x, y);
    }
    if (j.gl.k === 'monocle') { for (let i = 0; i < 9; i++) put(x1 + 1 + (i >> 2), y1 - 1 + i); return; }
    const o2 = all.find((q) => q !== j && q.gl && q.gy === j.gy && q.gx > j.gx);
    if (o2) for (let x = x1 + 1; x < o2.gx - 3; x++) { put(x, j.gy + 2); put(x, j.gy + 3); }
  }
  function hdEyePaint(px, W, j) {
    const { X, Y, X0, Y0, pat, e, o } = j, n = pat[0].length, line = j.m === 'blink' || j.m === 'happy';
    const C = { X: j.m === 'x' ? u32('#c0392b') : line ? o : e, W: WHITE, w: mixc(e, 255, 255, 255, 0.45), P: o, R: mix2(e, o, 0.45), T: o, L: mixc(e, 215, 170, 125, 0.3) };
    // where the square eye of the small sprite was: back to the fur beside it; then the new eye, which may sit a little lower
    for (let y = 0; y < j.ch; y++) for (let x = 0; x < j.cw; x++) px[(Y0 + y) * W + X0 + x] = line ? px[(Y0 - 1) * W + X0 + (x < j.cw / 2 ? 0 : j.cw - 1)] : px[(Y0 + y) * W + (x < j.cw / 2 ? X0 - 1 : X0 + j.cw)];
    for (let y = 0; y < pat.length; y++) for (let x = 0; x < n; x++) { const ch = pat[y][j.flip ? n - 1 - x : x]; if (ch !== '.') px[(Y + y) * W + X + x] = C[ch]; }
  }
  // Clothes at 4×: the plain shirt and tie of the small sprite get a collar, a knot and stripes on the tie, a chest pocket and
  // sleeve seams. Only pixels that still have the shirt's or the tie's colour are touched (another outfit drawn over them stays).
  function hdCloth(out, W, H, F) {
    const rows = F.all, pal = F.pal; if (typeof pal.s !== 'string' || typeof pal.t !== 'string') return;
    const S = u32(pal.s), T = u32(pal.t), r0 = F.n; if (!rows[r0] || !rows[r0].includes('t')) return;
    const near = (c, t) => Math.abs((c & 255) - (t & 255)) + Math.abs(((c >>> 8) & 255) - ((t >>> 8) & 255)) + Math.abs(((c >>> 16) & 255) - ((t >>> 16) & 255)) < 40;
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x), X0 = F.x * 4, Y0 = F.y * 4 + r0 * 4;
    const put = (x, y, c, want) => { const g = at(X0 + x, Y0 + y); if (g >= 0 && near(out[g], want)) out[g] = c; };
    const tc = rows[r0].indexOf('t'), tl = tc * 4, tr = (rows[r0].lastIndexOf('t') + 1) * 4;
    const col = mixc(S, 255, 255, 255, 0.4), edge = dim(S, 0.22), seam = dim(S, 0.14);
    for (let y = 0; y < 20; y++) for (let x = tl; x < tr; x++) {                                         // tie: a knot, then slanted stripes
      const g = at(X0 + x, Y0 + y); if (g < 0 || !near(out[g], T)) continue;
      out[g] = y < 3 ? dim(T, 0.2) : y === 3 ? mixc(T, 255, 255, 255, 0.25) : (x - tl + y) % 6 < 2 ? mixc(T, 255, 255, 255, 0.22) : out[g];
    }
    for (const s of [-1, 1]) {                                                                           // collar points either side of the knot
      const ix = s < 0 ? tl - 5 : tr + 4;
      for (let y = 0; y < 7; y++) for (let k = 0; k < 8 - y; k++) put(ix + s * k, y, k === 7 - y || y === 6 ? edge : col, S);
      const sx = s < 0 ? 13 : 50; for (let y = 5; y < 16; y++) put(sx, y, seam, S);                      // sleeve seam
    }
    for (let x = 0; x < 7; x++) { put(41 + x, 8, edge, S); put(41 + x, 13, seam, S); } for (let y = 8; y < 14; y++) { put(41, y, seam, S); put(47, y, seam, S); }   // chest pocket
  }

  // ── Heads drawn at 4× / 4× 로 직접 그린 머리 / 4× で直接描いた頭
  // EN: Instead of guessing a face from the 16-wide map, these heads are drawn on a 64-wide grid with shapes: back parts first,
  //     each `part` gets a 2-px outline, details go on top. L / T / N: extra pixels from a taller head, tall ears, a long neck.
  // KO: 폭 16 그림에서 얼굴을 추측하지 않고, 폭 64 격자에 도형으로 직접 그린다. 뒤쪽 부분부터, part 마다 2px 윤곽선, 그 위에 세부.
  // JA: 幅 16 の絵から顔を推測せず、幅 64 のマスに図形で直接描く。奥の部品から、part ごとに 2px の輪郭、その上に細部。
  function n4Kit(H) {
    const W = 64; let T = new Array(W * H).fill(''), clip = null, mir = false;
    const set = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (clip && !clip.includes(T[i] || '.')) return; T[i] = c; };
    const put = (x, y, c) => { set(x, y, c); if (mir) set(W - 1 - x, y, c); };
    const scan = (x0, y0, x1, y1, c, inside) => { for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) if (inside(x + 0.5, y + 0.5)) put(x, y, c); };
    const K = {
      el: (cx, cy, rx, ry, c, e = 2) => scan(cx - rx, cy - ry, cx + rx, cy + ry, c, (x, y) => Math.abs((x - cx) / rx) ** e + Math.abs((y - cy) / ry) ** e <= 1),
      rr: (x0, y0, x1, y1, rt, rb, c) => scan(x0, y0, x1, y1, c, (x, y) => {
        if (x < x0 || x > x1 || y < y0 || y > y1) return false;
        const r = y < y0 + rt ? rt : y > y1 - rb ? rb : 0; if (!r) return true;
        const cy = y < y0 + rt ? y0 + rt : y1 - rb, cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r; }),
      poly: (pts, c) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c, (x, y) => { let in_ = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_; }
          return in_; }); },
      ln: (x0, y0, x1, y1, c, r = 0.7) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1; for (let k = 0; k <= n; k++) { const cx = x0 + ((x1 - x0) * k) / n, cy = y0 + ((y1 - y0) * k) / n; scan(cx - r, cy - r, cx + r, cy + r, c, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r); } },
      sym: (fn) => { const m = mir; mir = true; fn(); mir = m; },
      only: (chars, fn) => { const c = clip; clip = chars; fn(); clip = c; },
      part: (fn) => { const keep = T, c = clip; T = new Array(W * H).fill(''); clip = null; fn(); const t = T; T = keep; clip = c;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (t[i]) { T[i] = t[i]; continue; }
          let near = false; for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { if (dx * dx + dy * dy > 5) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && t[yy * W + xx]) { near = true; break; } }
          if (near) T[i] = 'o'; } },
      done: () => T,
    };
    return K;
  }
  const n4Mouth = (K, y, c = 'o') => { K.ln(32, y - 2, 32, y, c, 0.7); K.sym(() => { K.ln(32, y + 0.5, 29.5, y + 1.7, c, 0.7); K.ln(29.5, y + 1.7, 27, y + 0.8, c, 0.7); }); };
  const n4Teeth = (K, x0, x1, y0, y1) => { K.only('fwq', () => K.rr(x0, y0, x1, y1, 2, 2, 'm')); for (let x = x0 + 2; x + 5 <= x1 - 1; x += 7) K.only('m', () => K.poly([[x, y0], [x + 5.2, y0], [x + 2.6, y1 - 0.4]], 'i')); };
  const n4Hl = (K, x, y, rx, ry) => K.only('f', () => K.el(x, y, rx, ry, 'l'));
  const n4Blush = (K, x, y, c = 'P') => K.sym(() => K.only('fl', () => K.el(x, y, 3.4, 2.2, c)));
  // a dinosaur's torso: short arms with claws (or none), a pale belly with scale lines and the small tie that tells the program
  // hip > 0 (standing): the trunk runs down into hips, with two thick legs and toe claws under it
  // step 1 / 2 (walking): the left / right foot is off the floor
  const n4Legs = (step, fn) => [0, 1].forEach((s) => fn(s ? (x) => 64 - x : (x) => x, step === s + 1 ? 3 : 0));
  const n4Body = (K, H, arms, x0, hip = 0, step = 0, more = null) => {   // more: extra shapes inside the trunk's outline (a neck)
    const d = hip / 12;
    if (hip) n4Legs(step, (X, up) => { const a = X(x0 + 3), b = X(x0 + 16), B = H + 18 + hip - up;
      K.part(() => K.rr(Math.min(a, b), H + 16, Math.max(a, b), B, 0, 3, 'f'));
      for (const x of [x0 + 5.2, x0 + 9.5, x0 + 13.8]) K.rr(X(x) - 0.8, B - 1.6, X(x) + 0.8, B + 2, 0, 0, 'i'); });
    if (arms) { K.sym(() => K.part(() => K.ln(11, H + 6.5, 5, H + 11.5, 'f', 2.4))); K.sym(() => { K.rr(1.6, H + 12, 3.2, H + 15, 0, 0, 'i'); K.rr(4.6, H + 13.4, 6.2, H + 16.2, 0, 0, 'i'); }); }
    K.part(() => { K.el(32, H + 8 + d * 1.5, 32 - x0, 15 + d * 1.5, 'f', 3); if (more) more(); });
    K.only('f', () => K.el(32, H + 10 + d, 12.5, 13 + d, 'w'));
    for (let y = H + 7; y < H + 20 + hip; y += 4) K.only('w', () => K.ln(23, y, 41, y, 'W', 0.5));
    K.poly([[30, H], [34, H], [33.3, H + 2.6], [30.7, H + 2.6]], 't'); K.poly([[30.7, H + 2.6], [33.3, H + 2.6], [34.4, H + 6.5], [32, H + 8.6], [29.6, H + 6.5]], 't');
  };
  const N4B = {
    // the toy person: a tapered torso with a printed shirt, straight arms ending in open clip hands, block legs
    figure: (K, A, H) => {
      K.sym(() => K.part(() => K.ln(13, H + 5, 7.5, H + 10.5, 'b', 2.3)));
      K.sym(() => K.part(() => { K.ln(3.2, H + 16, 3.2, H + 13.2, 'f', 1); K.ln(3.2, H + 13.2, 8.8, H + 13.2, 'f', 1); K.ln(8.8, H + 13.2, 8.8, H + 16, 'f', 1); }));
      K.part(() => K.poly([[18, H - 0.5], [46, H - 0.5], [50, H + 15], [14, H + 15]], 'b'));
      K.only('b', () => K.rr(27, H + 9, 37, H + 11.6, 1, 1, 'w'));
      K.poly([[30, H], [34, H], [33.3, H + 2.6], [30.7, H + 2.6]], 't'); K.poly([[30.7, H + 2.6], [33.3, H + 2.6], [34.4, H + 6], [32, H + 7.8], [29.6, H + 6]], 't');
      if (A.hip) { K.part(() => K.rr(15.5, H + 16.5, 48.5, H + 21, 0, 0, 'q'));
        n4Legs(A.step, (X, up) => K.part(() => { const B = H + 18 + A.hip - up; K.rr(Math.min(X(16.5), X(30)), H + 23, Math.max(X(16.5), X(30)), B, 0, 0, 'q'); K.rr(Math.min(X(14), X(30)), B - 3.5, Math.max(X(14), X(30)), B, 0, 0, 'q'); })); }   // standing: a hip piece over two block legs
      else K.sym(() => K.part(() => K.rr(16, H + 16.5, 30, H + 20, 0, 0, 'q')));
    },
    trex: (K, A, H) => n4Body(K, H, true, 11, A.hip, A.step),
    raptor: (K, A, H) => { K.sym(() => K.part(() => { K.ln(12, H + 6.5, 6.5, H + 10.5, 'f', 2.2); K.poly([[3.5, H + 9], [0.8, H + 17.5], [4.6, H + 15], [6, H + 19.5], [10, H + 12.5]], 'q'); })); K.sym(() => K.only('q', () => K.ln(3, H + 12, 2, H + 16, 'e', 0.5))); n4Body(K, H, false, 13, A.hip, A.step); },
    pterodactyl: (K, A, H) => {
      K.sym(() => K.part(() => K.poly([[21, H + 1], [12, 22], [4, 12], [1.5, H + 3], [5.5, H - 1], [8, H + 9], [12, H + 5], [15, H + 13], [20, H + 9]], 'E')));
      K.sym(() => K.only('E', () => { for (const [x, y] of [[2.6, H + 1], [8, H + 7], [15, H + 11]]) K.ln(4.6, 13.6, x, y, 'D', 0.55); K.ln(21, H + 1, 12.4, 22, 'f', 1.5); K.ln(12.4, 22, 4.8, 13, 'f', 1.5); }));
      K.sym(() => { K.rr(2.4, 8.6, 3.8, 11.6, 0, 0, 'i'); K.rr(5.2, 8.2, 6.6, 11.2, 0, 0, 'i'); });
      const d = (A.hip || 0) / 12;
      if (d) n4Legs(A.step, (X, up) => K.part(() => { K.ln(X(27.5), H + 22, X(27), H + 29.5 - up, 'f', 1.5); K.ln(X(27), H + 29.5 - up, X(23.5), H + 30 - up, 'f', 1.3); }));   // standing: thin legs, toes turned out
      K.part(() => K.el(32, H + 9 + d * 1.5, 10.5, 14 + d * 1.5, 'f', 2.6)); K.only('f', () => K.el(32, H + 11 + d * 1.5, 6.5, 10 + d * 1.5, 'w'));
      K.poly([[30, H + 8], [34, H + 8], [33.3, H + 10.4], [30.7, H + 10.4]], 't'); K.poly([[30.7, H + 10.4], [33.3, H + 10.4], [34.2, H + 13.6], [32, H + 15.4], [29.8, H + 13.6]], 't');
    },
    triceratops: (K, A, H) => n4Body(K, H, false, 5, A.hip, A.step), stegosaurus: (K, A, H) => n4Body(K, H, false, 6, A.hip, A.step),
    // the long neck is one shape with the trunk (no line where they meet): it rises from the shoulders up behind the head
    brachiosaurus: (K, A, H) => n4Body(K, H, false, 4, A.hip, A.step, () => K.poly([[24, 24 + A.L], [40, 24 + A.L], [40, H - 9], [44, H - 3], [20, H - 3], [24, H - 9]], 'f')),
  };
  const N4 = {
    // Toyffice
    teddy(K, { L }, H) {
      K.sym(() => K.part(() => { K.el(11, 10, 8, 8, 'f'); K.el(11, 10.5, 4.3, 4.3, 'i'); }));
      K.part(() => K.rr(2, 10, 62, H + 2, 16, 14, 'f'));
      n4Hl(K, 20, 15.5, 9, 3.2);
      K.only('fl', () => K.rr(44, 13.5, 56, 24, 2.5, 2.5, 'p'));                                        // a sewn-on patch
      for (let x = 45; x < 55; x += 4) K.ln(x, 11.8, x + 1.6, 11.8, 'q', 0.5);
      for (let y = 14.5; y < 23; y += 4) K.ln(42.2, y, 42.2, y + 1.6, 'q', 0.5);
      for (let y = 12; y < 22; y += 4) K.only('fl', () => K.ln(32, y, 32, y + 1.8, 'q', 0.5));         // the centre seam
      K.only('flp', () => K.el(32, 36.5 + L, 11.5, 7.5, 'w'));
      K.rr(27.5, 30 + L, 36.5, 34.6 + L, 2.2, 2.4, 'n'); K.rr(29, 31 + L, 31, 32 + L, 0, 0, 'h');
      n4Mouth(K, 37.5 + L);
      n4Blush(K, 9.5, 34 + L);
    },
    robot(K, { L }, H) {
      K.part(() => { K.rr(30.6, 4, 33.4, 9, 0, 0, 'q'); K.el(32, 3.4, 3.6, 3, 'E'); });               // antenna lamp
      K.sym(() => K.part(() => K.rr(0.6, 23 + L, 5, 33 + L, 1.5, 1.5, 'E')));                          // side bolts
      K.part(() => K.rr(4, 8, 60, H + 1, 5, 5, 'f'));
      K.only('f', () => K.rr(10, 10.6, 30, 12.6, 1, 1, 'l'));                                          // tin gloss
      K.sym(() => { K.el(8.6, 12.6, 1.6, 1.6, 'q'); K.el(8.6, H - 3.6, 1.6, 1.6, 'q'); });             // rivets
      K.rr(9, 18.5 + L, 55, 35.5 + L, 4.5, 4.5, 'k');                                                  // visor
      K.rr(18, 38.4 + L, 46, 42.4 + L, 1.2, 1.2, 'm');                                                 // grille
      for (let x = 20.6; x < 44; x += 4.6) K.only('m', () => K.rr(x, 39.2 + L, x + 2.2, 41.6 + L, 0, 0, 'w'));
    },
    duck(K, { L }, H) {
      K.part(() => K.poly([[28.5, 9], [31.5, 1.5], [34, 4.5], [36.5, 2.5], [37, 9]], 'f'));             // a little tuft
      K.part(() => K.rr(2, 7, 62, H + 2, 22, 15, 'f'));
      n4Hl(K, 19, 13, 8, 3.4); K.only('fl', () => K.el(11.5, 19.5, 1.8, 2.6, 'l'));                    // glossy plastic
      K.part(() => K.el(32, 36.5 + L, 15, 5.6, 'b', 2.4));                                             // a wide flat bill
      K.only('b', () => K.ln(20, 37.4 + L, 44, 37.4 + L, 'B', 0.55));
      K.sym(() => K.only('b', () => K.el(29.4, 33.8 + L, 0.8, 0.8, 'B')));
      n4Blush(K, 8, 32.5 + L, 'p');
    },
    piggybank(K, { L }, H) {
      K.part(() => K.el(32, 5.5, 6, 6, 'E')); K.only('E', () => K.el(32, 5.5, 3.4, 3.4, 'e'));         // a coin going in
      K.sym(() => K.part(() => { K.poly([[2, 18], [5, 4], [17, 10]], 'f'); K.poly([[5.5, 13.5], [7, 8], [12.5, 10.6]], 'i'); }));
      K.part(() => K.rr(2, 9, 62, H + 2, 20, 15, 'f'));
      K.rr(22, 9.6, 42, 12.2, 1.2, 1.2, 'm');                                                          // the slot
      n4Hl(K, 18, 17.5, 8, 3.2); K.only('fl', () => K.el(10.5, 23.5, 1.8, 2.6, 'l'));                  // glaze
      K.part(() => K.el(32, 36 + L, 10.5, 6.2, 'q', 2.4));                                             // snout
      K.sym(() => K.only('q', () => K.el(28.4, 36 + L, 1.5, 2.4, 'n')));
      n4Blush(K, 8.5, 33.5 + L, 'p');
    },
    bunny(K, { L }, H) {
      K.part(() => { K.rr(5, 0, 19, 24, 6.5, 3, 'f'); K.rr(9.4, 4, 14.6, 20, 2.6, 2, 'i'); });         // the upright ear
      K.part(() => { K.rr(38, 9, 48, 24, 4, 2, 'f'); K.poly([[39, 14], [43, 5.5], [59, 7], [62.5, 11.5], [58, 15.5], [47, 14.5]], 'f'); });   // the ear bent over
      K.only('f', () => K.poly([[46, 11], [47.5, 8.4], [57, 9.4], [58.6, 11.4], [56, 12.6]], 'i'));
      K.part(() => K.rr(2, 17, 62, H + 2, 18, 14, 'f'));
      n4Hl(K, 21, 21.5, 8, 2.4);
      K.only('fl', () => K.rr(38, 20 + L, 59, 36 + L, 4, 4, 'p'));                                     // a patch of other cloth over one eye
      for (let k = 0; k < 4; k++) K.ln(36.2, 22 + L + k * 3.6, 36.2, 23.6 + L + k * 3.6, 'q', 0.5);
      K.only('flp', () => K.el(32, 37.5 + L, 10.5, 6.4, 'w'));
      K.rr(29, 32 + L, 35, 35.4 + L, 2, 2.4, 'n'); K.rr(30, 32.8 + L, 31.6, 33.6 + L, 0, 0, 'h');
      n4Mouth(K, 38.4 + L);
      K.sym(() => K.only('fl', () => K.el(9, 34 + L, 3.4, 2.2, 'P')));
    },
    blocky(K, { L }, H) {
      K.sym(() => K.part(() => K.rr(9, 1, 23, 9, 2, 0, 'f')));                                         // two studs
      K.part(() => K.rr(4, 8, 60, H + 1, 6, 6, 'f'));
      K.only('f', () => K.rr(10, 10.6, 28, 12.6, 1, 1, 'l'));
      K.sym(() => K.only('f', () => K.rr(11, 2.6, 19, 3.8, 0.6, 0.6, 'l')));
      n4Blush(K, 10.5, 34 + L, 'p');
      K.ln(25, 38.6 + L, 39, 38.6 + L, 'm', 0.8); K.sym(() => K.ln(25, 38.6 + L, 23, 36.8 + L, 'm', 0.8));   // a printed smile
    },
    figure(K, { L }, H) {
      K.part(() => K.rr(24, 1, 40, 9, 2, 0, 'f'));                                                     // the stud on top
      K.part(() => K.rr(8, 8, 56, H + 1, 9, 9, 'f'));
      K.only('f', () => K.rr(14, 10.6, 28, 12.6, 1, 1, 'l')); K.only('f', () => K.rr(26.5, 2.6, 34, 3.8, 0.6, 0.6, 'l'));
      n4Blush(K, 13.5, 34 + L, 'p');
      K.ln(26, 38.4 + L, 38, 38.4 + L, 'm', 0.8); K.sym(() => K.ln(26, 38.4 + L, 24.2, 36.8 + L, 'm', 0.8));   // a printed smile
    },
    sockmonkey(K, { L }, H) {
      K.part(() => K.el(32, 4.2, 4.4, 4, 'E'));                                                        // pom-pom
      K.sym(() => K.part(() => { K.el(4.6, 24 + L, 4.4, 5.6, 'f'); K.el(4.9, 24 + L, 2.1, 3, 'i'); }));
      K.part(() => K.rr(5, 9, 59, H + 2, 20, 15, 'f'));
      K.only('f', () => K.rr(5, 8, 59, 15, 0, 0, 'q'));                                                // ribbed cuff cap
      for (let x = 17; x < 49; x += 5) K.only('q', () => K.ln(x, 10.5, x, 14.4, 'W', 0.5));
      n4Hl(K, 22, 19, 7, 2.2);
      for (const [x, y] of [[14, 21], [45, 19], [51, 27 + L], [10.5, 31 + L], [33, 21]]) K.only('fl', () => K.rr(x, y, x + 1.7, y + 1.7, 0, 0, 'd'));   // knit flecks
      K.only('fl', () => K.el(32, 38.5 + L, 20, 8.5, 'w', 2.6));                                       // the sock-toe muzzle
      K.only('w', () => K.rr(15, 37 + L, 49, 40.4 + L, 1.7, 1.7, 'm'));                                // one wide mouth band
    },
    bear(K, { L }, H) {
      K.sym(() => K.part(() => { K.el(11, 10, 8, 8, 'f'); K.el(11, 10.5, 4.3, 4.3, 'i'); }));
      K.part(() => K.rr(2, 10, 62, H + 2, 16, 14, 'f'));
      n4Hl(K, 21, 16, 10, 3.6);
      K.only('fl', () => K.el(32, 36.5 + L, 11.5, 7.5, 'w'));
      K.rr(27.5, 30 + L, 36.5, 34.6 + L, 2.2, 2.4, 'n'); K.rr(29, 31 + L, 31, 32 + L, 0, 0, 'h');
      n4Mouth(K, 37.5 + L);
      n4Blush(K, 9.5, 34 + L);
    },
    dogUp(K, { L, mark }, H) {
      K.sym(() => K.part(() => { K.poly([[2.5, 24], [4, 2.5], [9.5, 1.5], [27, 16]], 'f'); K.poly([[6, 19], [6.5, 7], [9, 6.5], [19, 15]], 'i'); }));
      K.part(() => K.rr(2, 12, 62, H + 2, 16, 14, 'f'));
      n4Hl(K, 21, 17.5, 9, 3);
      if (mark === 'blaze') K.only('fl', () => K.poly([[29, 12], [35, 12], [38, 30 + L], [26, 30 + L]], 'q'));
      if (mark === 'brows') K.sym(() => K.only('fl', () => K.el(18, 20 + L, 3.2, 2.2, 'q')));
      K.only('flq', () => { K.el(32, 41 + L, 23, 12.5, 'w'); K.sym(() => K.el(14, 36 + L, 9, 7, 'w')); });
      K.el(32, 33.5 + L, 6.2, 3.4, 'n'); K.poly([[27.5, 35], [36.5, 35], [32, 38.8]].map(([x, y]) => [x, y + L]), 'n'); K.rr(29, 32 + L, 31, 33 + L, 0, 0, 'h');
      n4Mouth(K, 41 + L);
      n4Blush(K, 8.5, 34.5 + L, 'p2');
    },
    rabbit(K, { L, T }, H) {
      const s = T + L;
      K.sym(() => K.part(() => { K.rr(14, 2, 27, 27 + T, 6.5, 2, 'f'); K.rr(19.5, 6, 24, 23 + T, 2.2, 2.2, 'i'); }));
      K.part(() => K.rr(2, 22 + T, 62, H + 2, 15, 14, 'f'));
      n4Hl(K, 21, 26.5 + T, 9, 2.6);
      K.only('fl', () => K.el(32, 38.5 + s, 14, 7.5, 'w'));
      K.el(32, 33.6 + s, 3.4, 2.4, 'n');
      n4Mouth(K, 38 + s);
      K.only('w', () => K.rr(30.4, 40 + s, 33.6, 42.6 + s, 0, 1, 'h'));
      n4Blush(K, 10, 34.5 + s, 'p');
    },
    fox(K, { L }, H) {
      K.sym(() => K.part(() => { K.poly([[2.5, 26], [2.5, 2.5], [8, 1.5], [29, 16]], 'f'); K.only('f', () => K.rr(0, 0, 64, 8, 0, 0, 'E')); K.only('f', () => K.poly([[6, 22], [6, 10.5], [20, 16.5]], 'i')); }));
      K.part(() => K.rr(2, 13, 62, H + 2, 21, 14, 'f'));
      n4Hl(K, 22, 18, 9, 2.8);
      K.only('fl', () => K.rr(0, 27 + L, 64, H, 0, 0, 'w')); K.only('w', () => K.el(32, 21 + L, 26, 12.5, 'f'));
      K.sym(() => K.only('w', () => { K.poly([[2, 29 + L], [8, 27 + L], [6, 31 + L]], 'f'); }));
      K.el(32, 34 + L, 4.2, 3, 'n'); K.rr(30, 32.6 + L, 31.6, 33.6 + L, 0, 0, 'h');
      n4Mouth(K, 39.5 + L);
    },
    trex(K, { L, body }, H) {
      K.part(() => { const b = body ? H - 1 : H + 6; K.el(32, (5 + b) / 2, 30, (b - 5) / 2, 'f', 2.9); });
      n4Hl(K, 21, 12.5, 12, 4.2);
      K.sym(() => K.only('fl', () => { K.el(22, 9.5, 3.4, 2, 'q'); K.el(12.5, 17, 2, 1.5, 'q'); K.el(28.5, 15, 1.6, 1.2, 'q'); }));
      K.sym(() => K.el(28, 31.6 + L, 1.6, 1.2, 'n'));
      K.only('fl', () => K.el(32, 42.5 + L, 22, 6.5, 'w'));
      K.ln(14, 36.6 + L, 50, 36.6 + L, 'o', 0.7); K.sym(() => K.ln(14, 36.6 + L, 10.5, 34.2 + L, 'o', 0.7));
      for (const x of [17.5, 24.5]) K.sym(() => K.only('wfl', () => K.poly([[x, 37.3 + L], [x + 4.4, 37.3 + L], [x + 2.2, 41.4 + L]], 'i')));
      n4Blush(K, 8.5, 32.5 + L);
    },
    raptor(K, { L, body }, H) {
      K.sym(() => K.part(() => K.poly([[7, 25 + L], [0.6, 28.5 + L], [5, 30.5 + L], [1, 34.5 + L], [8, 36 + L]], 'f')));
      K.sym(() => K.part(() => K.poly([[18, 16], [15, 4.5], [19.5, 2], [28.5, 15]], 'q')));
      K.part(() => K.el(32, 7.5, 4.6, 7.4, 'q'));
      K.only('q', () => { K.rr(0, 0, 64, 4.6, 0, 0, 'e'); K.ln(32, 5.5, 32, 13, 'e', 0.5); });
      K.part(() => { const b = body ? H - 1 : H + 3; K.el(32, 23 + L / 2, 29.5, 14 + L / 2, 'f', 2.3); K.rr(15, 24 + L, 49, b, 0, 9, 'f'); });
      n4Hl(K, 21, 15, 9, 3);
      K.sym(() => K.only('fl', () => { K.ln(25, 13.5, 18, 18.5, 'q', 1.4); K.ln(15.5, 15.5, 11, 20.5, 'q', 1.2); }));
      K.only('fl', () => K.el(32, 39.5 + L, 14, 6.5, 'w'));
      K.sym(() => K.el(29.2, 35 + L, 1.2, 1, 'n'));
      K.sym(() => { K.ln(32, 39.6 + L, 25, 39 + L, 'o', 0.6); K.ln(25, 39 + L, 22.5, 37.2 + L, 'o', 0.6); K.only('wf', () => K.poly([[25, 39.8 + L], [28, 39.8 + L], [26.5, 42.4 + L]], 'i')); });
      n4Blush(K, 10.5, 32.5 + L);
    },
    triceratops(K, { L, body }, H) {
      K.part(() => { K.rr(4, 5, 60, 27 + L, 15, 10, 'E'); for (const [x, y] of [[6, 13], [13, 7], [22, 4.2], [32, 3.6]]) K.sym(() => K.el(x, y, 4.6, 4.2, 'E')); });
      K.only('E', () => K.rr(11, 9.5, 53, 27 + L, 11, 8, 'e'));
      K.sym(() => K.only('Ee', () => { K.el(7.5, 14, 2.4, 2.2, 'q'); K.el(26.5, 6.2, 2.2, 1.8, 'q'); }));
      K.part(() => K.rr(10, 14, 54, body ? H - 1 : H + 2, 11, 17, 'f'));
      n4Hl(K, 24, 18, 7, 2.4);
      K.sym(() => K.part(() => K.poly([[15.5, 3], [18.5, 3], [22.5, 21], [13.5, 21]], 'i')));
      K.only('fl', () => K.el(32, 40 + L, 15, 8.5, 'w'));
      K.part(() => K.poly([[28, 36.5], [36, 36.5], [32, 29]].map(([x, y]) => [x, y + L]), 'i'));
      K.sym(() => K.el(28, 40.5 + L, 1.2, 1.2, 'n'));
      n4Blush(K, 15.5, 34.5 + L);
    },
    stegosaurus(K, { L, body }, H) {
      K.sym(() => K.part(() => { K.poly([[12, 5], [18.5, 12], [17.5, 21], [6.5, 21], [5.5, 12]], 'E'); K.poly([[12, 9], [15.5, 13], [15, 19], [9, 19], [8.5, 13]], 'e'); }));
      K.part(() => { K.poly([[32, 0.5], [41, 9], [39, 21], [25, 21], [23, 9]], 'E'); K.poly([[32, 5], [37.5, 10.5], [36, 19], [28, 19], [26.5, 10.5]], 'e'); });
      K.part(() => K.rr(2, 18, 62, body ? H - 1 : H + 2, 11, 14, 'f'));
      n4Hl(K, 20, 22, 9, 1.8);
      K.sym(() => K.only('fl', () => { K.el(26, 22.5, 1.8, 1.2, 'q'); K.el(7, 27 + L, 1.6, 1.3, 'q'); }));
      K.only('fl', () => K.el(32, 40.5 + L, 16.5, 9, 'w'));
      n4Blush(K, 14, 34.5 + L, 'p');
      K.sym(() => K.el(29, 35.5 + L, 1.1, 1.1, 'W'));
      K.sym(() => { K.ln(32, 40.6 + L, 28.5, 40 + L, 'o', 0.6); K.ln(28.5, 40 + L, 26.5, 38.6 + L, 'o', 0.6); });
    },
    brachiosaurus(K, { L, body }, H) {
      if (!body) K.part(() => K.poly([[24, 24 + L], [40, 24 + L], [40, H - 6], [44.5, H + 2], [19.5, H + 2], [24, H - 6]], 'f'));
      K.only('f', () => { K.el(28.5, 37 + L, 2, 1.5, 'q'); K.el(36, 41 + L, 2, 1.5, 'q'); K.el(30, 45 + L, 1.6, 1.3, 'q'); });
      K.part(() => K.el(32, 17 + L, 23, 14.5, 'f', 2.2));
      n4Hl(K, 23, 8 + L, 9, 2.6);
      K.only('fl', () => { K.el(32, 5.5 + L, 5, 2, 'q'); K.sym(() => K.el(21, 8 + L, 2, 1.4, 'q')); });
      K.only('fl', () => K.el(32, 27.5 + L, 16, 5, 'w'));
      n4Blush(K, 13, 23 + L, 'p');
      K.sym(() => K.el(28.5, 23.4 + L, 1.1, 1.1, 'W'));
      K.sym(() => { K.ln(32, 29 + L, 27.5, 28.4 + L, 'o', 0.6); K.ln(27.5, 28.4 + L, 25, 27 + L, 'o', 0.6); });
    },
    pterodactyl(K, { L, body }, H) {
      if (!body) { K.sym(() => K.part(() => K.poly([[2, 15], [6, 13.5], [13.5, 22], [15, H - 9], [8, H - 2], [2, H - 9]], 'E'))); K.sym(() => K.only('E', () => { K.ln(5, 18, 11, H - 7, 'D', 0.6); K.ln(4, 24, 6.5, H - 6, 'D', 0.6); })); }
      K.part(() => { K.poly([[27, 17], [29, 6], [41, 0.5], [47, 1.5], [38, 9], [38, 17]], 'E'); });
      K.only('E', () => K.ln(31, 12, 43, 2.5, 'e', 0.8));
      K.part(() => K.rr(16, 13, 48, 38 + L, 14, 11, 'f'));
      n4Hl(K, 26, 17.5, 6, 2.2);
      const bb = body ? H + 6.5 : H - 0.5;
      K.part(() => K.poly([[23.5, 32.5 + L], [40.5, 32.5 + L], [34, bb], [30, bb]], 'b'));
      K.only('b', () => { K.ln(32, 37 + L, 32, bb - 2, 'B', 0.5); K.sym(() => K.el(29.6, 34.8 + L, 0.9, 0.9, 'B')); });
      n4Blush(K, 19.5, 32 + L);
    },
    dogFlop(K, { L, mark }, H) {
      K.part(() => K.rr(6, 2, 58, H + 2, 19, 14, 'f'));
      n4Hl(K, 23, 7.5, 9, 3);
      if (mark === 'blaze') K.only('fl', () => K.poly([[29, 2], [35, 2], [38.5, 30 + L], [25.5, 30 + L]], 'q'));
      if (mark === 'spots') K.only('fl', () => { K.el(42, 10, 3, 2.4, 'q'); K.el(20, 17, 2.4, 2, 'q'); K.el(47, 30 + L, 2.6, 2.2, 'q'); });
      K.sym(() => K.part(() => K.el(8, 26 + L / 2, 6.5, 15 + L / 2, 'E', 2.4)));
      K.only('flq', () => K.el(32, 38.5 + L, 12.5, 8, 'w'));
      K.el(32, 33.5 + L, 5.6, 3.2, 'n'); K.poly([[28, 35], [36, 35], [32, 38.4]].map(([x, y]) => [x, y + L]), 'n'); K.rr(29.4, 32 + L, 31.2, 33 + L, 0, 0, 'h');
      n4Mouth(K, 40.5 + L);
    },
    panda(K, { L }, H) {
      K.sym(() => K.part(() => K.el(11, 10, 8, 8, 'E')));
      K.part(() => K.rr(2, 10, 62, H + 2, 17, 14, 'f'));
      K.sym(() => K.only('f', () => K.el(15, 27.5 + L, 7.4, 8.8, 'k')));
      K.el(32, 34.2 + L, 3.6, 2.5, 'n'); K.rr(30.2, 33 + L, 31.6, 34 + L, 0, 0, 'h');
      n4Mouth(K, 38.5 + L);
      K.sym(() => K.only('f', () => K.el(11.5, 39 + L, 3.2, 2, 'P')));
    },
    penguin(K, { L }, H) {
      K.part(() => K.rr(2, 5, 62, H + 2, 21, 14, 'f'));
      n4Hl(K, 23, 9.5, 9, 2.6);
      K.only('fl', () => { K.sym(() => K.el(20.5, 30.5 + L, 14, 14.5, 'w')); K.rr(13, 31 + L, 51, H + 2, 0, 0, 'w'); });
      K.part(() => K.poly([[25.5, 32 + L], [38.5, 32 + L], [32, 40 + L]], 'b'));
      K.only('b', () => K.ln(28, 34.4 + L, 36, 34.4 + L, 'B', 0.5));
      K.sym(() => K.only('w', () => K.el(11.5, 35.5 + L, 3.3, 2.2, 'p')));
    },
    raccoon(K, { L }, H) {
      K.sym(() => K.part(() => { K.poly([[2.5, 23], [3, 3], [9, 2], [26, 15]], 'w'); K.only('w', () => K.poly([[6.5, 19], [7, 7.5], [9.5, 7], [19, 14.5]], 'E')); }));
      K.part(() => K.rr(2, 11, 62, H + 2, 16, 14, 'f'));
      n4Hl(K, 32, 15, 10, 2.4);
      K.sym(() => K.only('fl', () => { K.el(15, 20.5 + L, 7, 3, 'w'); K.el(14.5, 28.5 + L, 11.5, 6.6, 'k'); }));
      K.only('flk', () => K.el(32, 39.5 + L, 15, 8, 'w'));
      K.el(32, 34.6 + L, 3.8, 2.7, 'n'); K.rr(30.2, 33.4 + L, 31.6, 34.4 + L, 0, 0, 'h');
      n4Mouth(K, 40 + L);
    },
    octopus(K, { L }, H) {
      K.part(() => K.rr(2, 1, 62, H + 2, 23, 5, 'f'));
      n4Hl(K, 22, 7, 11, 3.6);
      K.sym(() => K.only('fl', () => { K.el(23, 11, 2.4, 1.8, 'q'); K.el(11.5, 18, 2, 1.6, 'q'); K.el(7, 28 + L, 1.6, 1.3, 'q'); }));
      K.sym(() => K.only('fl', () => K.el(9.5, 34.5 + L, 3.4, 2.2, 'p')));
      K.el(32, 35 + L, 2.6, 2.2, 'n'); K.el(32, 35 + L, 1.1, 0.9, 'o');
      for (const x of [9, 20]) K.sym(() => K.only('f', () => K.ln(x, H - 3.5, x, H, 'd', 0.6)));
    },
    fish(K, { L }, H) {
      K.part(() => K.poly([[23, 15], [28, 4], [32, 1], [36, 4], [41, 15]], 'E'));
      K.only('E', () => { K.ln(32, 4, 32, 12, 'D', 0.5); K.sym(() => K.ln(28.5, 7, 27, 13, 'D', 0.5)); });
      K.part(() => K.rr(2, 12, 62, H + 2, 19, 12, 'f'));
      n4Hl(K, 30, 16, 8, 2.2);
      K.sym(() => K.only('fl', () => { K.rr(8, 0, 19.5, H + 2, 0, 0, 'q'); }));
      K.sym(() => K.only('q', () => K.rr(11, 0, 16.5, H + 2, 0, 0, 'w')));
      K.el(32, 35 + L, 2.8, 2, 'n'); K.el(32, 35 + L, 1.2, 0.8, 'o');
      K.sym(() => K.only('fl', () => K.el(25.5, 37.5 + L, 2.6, 1.7, 'P')));
    },
    shark(K, { L }, H) {
      K.part(() => K.poly([[22.5, 17], [29, 3], [32, 0.5], [35, 3], [41.5, 17]], 'f'));
      K.part(() => K.rr(2, 13, 62, H + 2, 18, 10, 'f'));
      n4Hl(K, 22, 18, 9, 2.6);
      K.only('fl', () => K.rr(0, 32 + L, 64, H + 2, 0, 0, 'w')); K.only('w', () => K.el(32, 28 + L, 36, 6.5, 'f'));
      K.sym(() => K.only('fl', () => { K.ln(4.5, 23 + L, 8.5, 24 + L, 'q', 0.6); K.ln(4.5, 26 + L, 8.5, 27 + L, 'q', 0.6); }));
      n4Teeth(K, 15, 49, 36.4 + L, 40.4 + L);
      K.sym(() => K.ln(15, 36.8 + L, 12.5, 35 + L, 'm', 0.7));
      K.sym(() => K.only('wfl', () => K.el(9, 33 + L, 3.2, 2, 'P')));
    },
    crab(K, { L }, H) {
      K.sym(() => K.part(() => { K.el(6, 8, 4.8, 7.4, 'f'); K.el(12.6, 9.6, 3.2, 5.6, 'f'); K.ln(9.5, 14, 11, 25, 'f', 2); }));
      K.part(() => { K.rr(2, 24, 62, H + 1, 13, 10, 'f'); K.sym(() => K.el(24, 23.5 + L, 7, 7.5, 'f')); });
      n4Hl(K, 32, 27.5, 6, 1.6);
      K.sym(() => K.only('fl', () => K.el(9, 36 + L, 3.4, 2.2, 'p')));
      n4Mouth(K, 39.5 + L, 'm');
    },
    jellyfish(K, { L }, H) {
      K.part(() => { K.rr(2, 1, 62, H - 3, 25, 4, 'f'); for (const x of [8, 20, 32, 44, 56]) K.el(x, H - 3, 5.6, 3.4, 'q'); });
      K.only('f', () => K.rr(0, H - 8.5, 64, H - 3, 0, 0, 'q'));
      K.only('f', () => { K.el(17.5, 8.5, 7, 3, 'i'); K.el(9.5, 15, 2.2, 2.6, 'i'); });
      K.sym(() => K.only('f', () => K.el(8.5, 32 + L, 3.2, 2, 'p')));
      n4Mouth(K, 31 + L, 'm');
    },
    seal(K, { L, mark }, H) {
      K.part(() => K.rr(2, 5, 62, H + 2, 22, 14, 'f'));
      n4Hl(K, 22, 10.5, 10, 3.2);
      if (mark === 'spots') K.only('fl', () => { K.el(42, 11, 2.2, 1.6, 'q'); K.el(17, 19, 2, 1.5, 'q'); K.el(51, 21, 1.8, 1.4, 'q'); });
      K.sym(() => K.only('fl', () => K.el(25, 38.5 + L, 9, 6.2, 'w')));
      K.el(32, 33.6 + L, 4, 2.8, 'n'); K.rr(30.2, 32.4 + L, 31.6, 33.4 + L, 0, 0, 'h');
      K.ln(32, 36 + L, 32, 38 + L, 'o', 0.6);
      K.sym(() => { K.el(21, 37 + L, 0.8, 0.8, 'q'); K.el(25, 39.6 + L, 0.8, 0.8, 'q'); K.el(18.6, 40 + L, 0.8, 0.8, 'q'); });
      K.sym(() => K.only('fl', () => K.el(8.5, 33.5 + L, 3.3, 2.1, 'p')));
    },
    turtle(K, { L }, H) {
      K.part(() => K.rr(2, 1, 62, 27 + L, 21, 6, 'E'));
      K.only('E', () => { K.rr(8, 5, 56, 27 + L, 16, 4, 'e'); });
      K.only('Ee', () => { K.ln(32, 2, 32, 11, 'q', 0.7); K.sym(() => { K.ln(32, 11, 21, 14.5, 'q', 0.7); K.ln(21, 14.5, 15, 5, 'q', 0.7); K.ln(21, 14.5, 12, 22, 'q', 0.7); }); });
      K.part(() => K.rr(10, 15, 54, H + 2, 13, 14, 'f'));
      n4Hl(K, 25, 19, 7, 2.2);
      K.sym(() => K.only('fl', () => K.el(17.5, 35 + L, 3.2, 2.1, 'p')));
      K.only('fl', () => K.el(32, 38.5 + L, 9.5, 5.5, 'w'));
      K.sym(() => K.el(30, 34.6 + L, 0.9, 0.9, 'd'));
      K.sym(() => { K.ln(32, 39.6 + L, 28.5, 39 + L, 'm', 0.6); K.ln(28.5, 39 + L, 26.5, 37.6 + L, 'm', 0.6); });
    },
    whale(K, { L }, H) {
      K.ln(32, 13, 32, 6.5, 'i', 1.2); K.sym(() => { K.ln(32, 6.5, 27, 2.5, 'i', 1.1); K.ln(27, 2.5, 22.5, 4.5, 'i', 1); K.el(21, 9, 1.1, 1.1, 'i'); });
      K.part(() => K.rr(2, 13, 62, H + 2, 19, 8, 'f'));
      n4Hl(K, 21, 18.5, 11, 3);
      K.only('fl', () => K.rr(0, 37 + L, 64, H + 2, 0, 0, 'w')); K.only('w', () => K.el(32, 33 + L, 37, 6, 'f'));
      for (const x of [14, 23, 32]) K.sym(() => K.only('w', () => K.ln(x, 39.5 + L, x, H, 'q', 0.5)));
      K.sym(() => K.only('fl', () => K.el(8.5, 33.5 + L, 3.3, 2.1, 'p')));
      K.sym(() => { K.ln(32, 35.6 + L, 28, 35 + L, 'o', 0.6); K.ln(28, 35 + L, 26, 33.6 + L, 'o', 0.6); });
    },
    pufferfish(K, { L }, H) {
      const m = (9 + H + 1) / 2, r = (H + 1 - 9) / 2;
      K.part(() => { K.poly([[30, 9], [32, 1], [34, 9]], 'q'); K.sym(() => { K.poly([[13, 12], [14.5, 4], [18.5, 10]], 'q'); K.poly([[1, 14], [8, 17], [5, 21]], 'q'); K.poly([[0, m], [6, m - 3], [6, m + 3]], 'q'); K.poly([[1.5, H - 5], [7.5, H - 12], [9, H - 7]], 'q'); }); });
      K.part(() => K.el(32, m, 27, r, 'f', 2.3));
      n4Hl(K, 22, 15, 9, 3);
      K.sym(() => K.only('fl', () => { K.el(22, 14.5, 2.2, 1.6, 'q'); K.el(12, 21, 1.8, 1.4, 'q'); }));
      K.only('fl', () => K.el(32, H - 1, 20, 9.5, 'w'));
      K.el(32, 35.4 + L, 3.2, 2.3, 'n'); K.el(32, 35.4 + L, 1.3, 0.8, 'o');
      K.sym(() => K.only('flw', () => K.el(12.5, 35 + L, 3.3, 2.1, 'p')));
    },
  };
  function n4Paint(out, base, w, h, F, eyes) {
    const A = F.n4, bodyFn = A.body && N4B[A.head], n = F.n, rowsN = bodyFn ? F.all.length : n, GH = rowsN * 4, W = w * 4, K = n4Kit(GH), P = F.pal, c = {};
    const A2 = { ...A, body: !!bodyFn, hip: (rowsN - n - 5) * 4 };   // hip: extra pixels of a standing lower body
    if (bodyFn) bodyFn(K, A2, n * 4);
    N4[A.head](K, A2, n * 4);
    const G = K.done();
    for (const k in P) if (P[k]) c[k] = u32(P[k]);
    const PINK = u32('#f29a9a');
    c.D = mix2(c.E || c.f, c.o, 0.28); c.B = mix2(c.b || c.n, c.o, 0.4); c.h = mix2(c.n, WHITE, 0.6); c.l = mix2(c.f, WHITE, 0.16); c.d = mix2(c.f, c.o, 0.3);
    c.e = mix2(c.E || c.f, WHITE, 0.22); c.W = mix2(c.w, c.f, 0.35); c.P = mix2(c.f, PINK, 0.55); c.p2 = c.P;
    // light from the upper left: a soft shadow band inside each lower and right edge; outlines take the colour of what they wrap
    const g = (x, y) => (x < 0 || x >= 64 || y < 0 ? '' : y >= GH ? '#' : G[y * 64 + x]), wall = (x, y) => { const v = g(x, y); return v === 'o' || v === ''; };
    const col = new Uint32Array(64 * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < 64; x++) {
      const v = G[y * 64 + x]; if (!v) continue;
      let cc = c[v] || c.o;
      if (v === 'o') { let fill = ''; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const t = g(x + dx, y + dy); if (t && t !== 'o' && t !== '#') { fill = t; break; } }
        if (fill && c[fill]) cc = mix2(c[fill], c.o, lum(c[fill]) > 150 ? 0.62 : 0.78); }
      else if (!'nmhtB'.includes(v) && (wall(x + 1, y) || wall(x + 2, y) || wall(x, y + 1) || wall(x, y + 2) || wall(x, y + 3) || wall(x + 1, y + 1) || wall(x + 2, y + 2))) cc = mix2(cc, c.o, 0.15);
      col[y * 64 + x] = cc;
    }
    const row = (cy) => F.all[cy] || '', solid = (cx, cy) => { const m = row(cy)[cx]; return !!m && m !== '.' && !!P[m]; };
    const at = (cx, cy) => { const x = Math.max(0, Math.min(w - 1, F.x + cx)), y = Math.max(0, Math.min(h - 1, F.y + cy)); return base[y * w + x]; };
    const eye = (cx, cy) => !!eyes && eyes.some((E) => F.x + cx >= E.x - 1 && F.x + cx <= E.x + 2 && F.y + cy >= E.y + 5 && F.y + cy <= E.y + 7);
    for (let cy = 0; cy < rowsN; cy++) for (let cx = 0; cx < 16; cx++) {
      const ax = F.x + cx, ay = F.y + cy; if (ax < 0 || ay < 0 || ax >= w || ay >= h) continue;
      const so = solid(cx, cy);
      if (so && at(cx, cy) !== c[row(cy)[cx]] && !eye(cx, cy)) continue;   // something is drawn over this cell (a hat, a paw, a mug): leave it
      let bg = null, edge = false;
      if (so) { const d = cx < 8 ? -1 : 1; let x = cx; while (x >= 0 && x < 16 && solid(x, cy)) x += d; bg = at(x, cy); }
      else for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (solid(cx + dx, cy + dy)) edge = true;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const k = (cy * 4 + sy) * 64 + cx * 4 + sx, i = (ay * 4 + sy) * W + ax * 4 + sx;
        if (G[k]) out[i] = col[k]; else if (so) out[i] = bg; else if (edge) out[i] = base[ay * w + ax];
      }
    }
  }
  const HD_BOWLS = new Map();
  function bowlArt(B) {   // the bowl alone, 1× and smoothed 4×
    const key = B.r + ':' + ((B.t >> 1) % 4); let v = HD_BOWLS.get(key);
    if (!v) { const c = document.createElement('canvas'); c.width = B.w; c.height = B.h; const g = c.getContext('2d'); drawBowl(g, B.cx - B.x0, B.cy - B.y0, B.r, B.t);
      const one = new Uint32Array(g.getImageData(0, 0, B.w, B.h).data.buffer); v = { one, four: epx2(epx2(one, B.w, B.h), B.w * 2, B.h * 2) }; HD_BOWLS.set(key, v); }
    return v;
  }
  const over = (d, s) => { const a = (s >>> 24) / 255; return a <= 0 ? d : mixc(d, s & 255, (s >>> 8) & 255, (s >>> 16) & 255, a); };
  const closeTo = (a, b) => Math.abs((a & 255) - (b & 255)) < 5 && Math.abs(((a >>> 8) & 255) - ((b >>> 8) & 255)) < 5 && Math.abs(((a >>> 16) & 255) - ((b >>> 16) & 255)) < 5;
  function hd(base, w, h, faces, eyes, crisp, bowls) {
    if (bowls && bowls.length) {   // take the glass off first (only where nothing was drawn over it later)
      base = base.slice();
      for (const B of bowls) { const { one } = bowlArt(B);
        for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const X = B.x0 + x, Y = B.y0 + y, k = y * B.w + x; if (X < 0 || Y < 0 || X >= w || Y >= h || !(one[k] >>> 24)) continue;
          if (closeTo(base[Y * w + X], over(B.pre[k], one[k]))) base[Y * w + X] = B.pre[k]; } }
    }
    const W = w * 4, H = h * 4, px = hdRound(epx2(epx2(base, w, h), w * 2, h * 2), W, H), lock = new Uint8Array(W * H), jobs = [], ej = [];
    if (eyes && faces && HDT.n4) for (const E of eyes) E.big = faces.some((F) => F.n4 && N4[F.n4.head] && E.x >= F.x && E.x < F.x + 16 && E.y + 6 >= F.y && E.y + 6 < F.y + F.n);
    if (eyes) for (const E of eyes) { const o2 = eyes.find((q) => q !== E && q.y === E.y && Math.abs(q.x - E.x) < 12); E.side = o2 ? Math.sign(o2.x - E.x) : 0; const j = hdEye(base, w, h, E, lock); if (j) ej.push(j); }
    const nat = (F) => HDT.n4 && F.n4 && N4[F.n4.head];
    if (faces) for (const F of faces) { if (nat(F)) continue; const j = hdFaceShape(base, w, h, px, W, H, F, lock); if (j) jobs.push(j); }
    const out = hdShade(px, W, H, lock);
    for (const j of jobs) hdFacePaint(out, j, lock);
    if (faces) for (const F of faces) if (nat(F)) n4Paint(out, base, w, h, F, eyes);
    for (const j of ej) hdEyePaint(out, W, j);
    for (const j of ej) if (j.gl) hdGlasses(out, W, H, j, ej);
    if (faces && HDT.cloth) for (const F of faces) if (!(nat(F) && F.n4.body && N4B[F.n4.head])) hdCloth(out, W, H, F);
    // small props (the desk mug) keep their square pixels: rounding turns them into a blob that reads as part of the animal
    if (crisp) for (const [x0, y0, cw, ch] of crisp) for (let y = y0 * 4; y < (y0 + ch) * 4; y++) for (let x = x0 * 4; x < (x0 + cw) * 4; x++) if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = base[(y >> 2) * w + (x >> 2)];
    if (bowls) for (const B of bowls) { const { four } = bowlArt(B), W4 = B.w * 4;
      for (let y = 0; y < B.h * 4; y++) for (let x = 0; x < W4; x++) { const X = B.x0 * 4 + x, Y = B.y0 * 4 + y, s = four[y * W4 + x]; if (X >= 0 && Y >= 0 && X < W && Y < H && s >>> 24) out[Y * W + X] = over(out[Y * W + X], s); } }
    return out;
  }
  const hdNote = (ctx, x, y, all, n, pal, eb, tb, n4) => { (ctx._hd || (ctx._hd = [])).push({ x, y, all, n, pal, eb, tb, n4 }); };
  const n4Of = (lk, compact, body, step) => { const H = HEADS[lk.head]; return !H || !H.rows ? null : { head: lk.head, mark: lk.fur.mark, body: !!body, step: step || 0, L: compact ? 0 : (lk.lift || 0) * 4, T: compact || !H.tall ? 0 : H.tall.n * 4, N: compact || !H.neck ? 0 : H.neck.n * 4 }; };   // eb: a cat's ear-base row, tb: its tabby pattern

  window.Sprites = {
    look, hash, idleAct, hd, hdTune: HDT, setArt, drawRoamer, ROAM_W, ROAM_H, ROAM_UP, roamUp, headUp, setSpecies, getSpecies, SPECIES, ANIMALS, DINOS, SEA, TOYS, ALL_ANIMALS, ACC, ACC_KEYS, SWIM, animalsFor, setCityTheme, bowlOn, swims, drawBowl, diveOn, drawDiveHelmet, DOG_KEYS, setGaugeFrame, drawDesk, drawChair, drawAppIcon, drawSofa, drawCabinet, drawHead, floorURL, wallURL, drawGauge, drawWindow, drawNoteBoard, drawPlant, drawTower, drawClock, FUR_KEYS, OUTFITS,
    DESK_W, DESK_H, SOFA_W, SOFA_H, CAB_W, CAB_H, GAUGE_W, GAUGE_H, GAUGE_N, WIN_W, WIN_H, NOTE_W, NOTE_H, CLOCK_W, CLOCK_H, PLANT_W, PLANT_H, TOWER_W, TOWER_H,
  };
})();
