/* sprites.js - shaded Link sprites, enemies, boss, NPCs, princess (100% original pixel art) */
(function () {
  const Z16 = window.Z16, Art = Z16.Art;
  const A = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
  function pxCircle(c, cx, cy, r, col) {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      c.fillRect((cx - w) | 0, (cy + dy) | 0, 2 * w + 1, 1);
    }
  }
  function pxOval(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      c.fillRect((cx - w) | 0, (cy + dy) | 0, 2 * w + 1, 1);
    }
  }

  // --------------------------- LINK ---------------------------
  const LP = {
    k: '#131b2b', g: '#2e9650', G: '#63d06e', d: '#1c6a39', y: '#e9c15c',
    h: '#b97a42', H: '#f2c670', s: '#f4cfa8', S: '#c9956e', e: '#1a2434',
    b: '#7a4b2a', B: '#b37645', v: '#472c18'
  };
  const LINK_DOWN_TOP = [
    ".....kGGk.......", "....kGGGggk.....", "...kGGggggdk....", "..kGGggggggdk...", ".kGgggggggggdk..", ".kkkkkkkkkkkkkk.",
    "...kHHHHHhhhk...", "..kHHhhhHhhhhk..", "..khhhssssshhk..", "..kSseesseeShk..", "..kSsssssssShk..", "...kSsssssSk....",
    "..kkkdggggdkk...", ".kGgggggggggdk..", ".kggyyyggyyyggk.", ".kgggggggggggk..", "..kgggggggdk....", "..kggggggggdk..."
  ];
  const LINK_UP_TOP = [
    ".....kGGk.......", "....kGGGggk.....", "...kGGggggdk....", "..kGGggggggdk...", ".kGgggggggggdk..", ".kkkkkkkkkkkkkk.",
    "..kHHHHHHHHHhk..", "..kHHhhhhhhhHk..", "..kHhhhhhhhhhk..", "...kHHhhhhhhk...", "...kHhhhhhhhk...", "..kkkdggggdkk...",
    ".kGgggggggggdk..", ".kgUUgggggUUgk..", ".kgUcUgggUcUgk..", "..kgUUggUUgk....", "..kggggggggk....", "...kggggggg....."
  ];
  const LINK_SIDE_TOP = [
    "....kGGk........", "...kGGGggk......", "...kGggggdk.....", "..kGGgggggdk....", "..kGggggggdk....", "..kkkkkkkkkkk...",
    "...kHHHHHhhk....", "...kHHhhhHhk....", "...khhhssssssk..", "...khssssseesk..", "...khSssssssSk..", "....kSsssssk....",
    "...kkdggggdk....", "...kGgggggk.....", "...kggyyggk.....", "...kgggggk......", "...kggggggk.....", "...kggggggdk....", "...kggggggk....."
  ];
  const LEGS = {
    idle: [
      ["...kggggggk.....", "...kgdk.kgdk....", "...kbBk.kbBk....", "...kbBk.kbBk....", "...kvvk.kvvk....", "...kkkk.kkkk...."],
      ["....kgdkgdk.....", "....kbBkbBk.....", "....kbBkbBk.....", "....kvvkvvk.....", "....kkkkkkk....."]
    ],
    A: [
      ["...kggggggk.....", "..kgdk..kgdk....", "..kbBk..kbBk....", "..kbBk...kbk....", "..kvvk...kvk....", "..kkkk...kkk...."],
      ["...kgdkgdk......", "...kbBkbBk......", "..kbBk.kbBk.....", "..kvvk.kvvk.....", "..kkkk.kkkk....."]
    ],
    B: [
      ["...kggggggk.....", "...kgdk..kgdk...", "...kbBk..kbBk...", "...kbk..kbBk....", "...kvk..kvvk....", "...kkk..kkkk...."],
      ["....kgdkgdk.....", "....kbBkbBk.....", ".....kbBkbbk....", ".....kvvkvvk....", ".....kkkkkkk....."]
    ]
  };
  const LINK_FRAMES = { down: {}, up: {}, right: {}, left: {} };
  function mkLinkSprite(dir, fr) {
    const legIdx = dir === 'right' || dir === 'left' ? 1 : 0;
    const legs = LEGS[fr][legIdx];
    const top = dir === 'down' ? LINK_DOWN_TOP : dir === 'up' ? LINK_UP_TOP : LINK_SIDE_TOP;
    let rows = top.concat(legs);
    if (rows.length < 24) rows = rows.concat(new Array(24 - rows.length).fill('................'));
    rows = rows.slice(0, 24);
    return Z16.spriteFromMap(rows, LP);
  }
  for (const fr of ['idle', 'A', 'B']) {
    LINK_FRAMES.down[fr] = mkLinkSprite('down', fr);
    LINK_FRAMES.up[fr] = mkLinkSprite('up', fr);
    const r = mkLinkSprite('right', fr);
    LINK_FRAMES.right[fr] = r;
    LINK_FRAMES.left[fr] = Z16.mirrorCanvas(r);
  }
  Art.LINK_FRAMES = LINK_FRAMES;

  // mini shield (6x8)
  Art.shieldMini = (function () {
    const c = document.createElement('canvas'); c.width = 6; c.height = 8; const x = c.getContext('2d');
    A(x, 1, 0, 4, 7, '#3f66a8'); A(x, 0, 1, 6, 5, '#365a98'); A(x, 2, 7, 2, 1, '#284a80');
    A(x, 1, 0, 4, 1, '#95b9e8'); A(x, 0, 1, 1, 5, '#7fa6dc'); A(x, 2, 2, 2, 4, '#f0c451'); A(x, 1, 3, 4, 1, '#f0c451'); A(x, 2, 2, 2, 1, '#fff0a8');
    return c;
  })();

  Art.dropIcon = function (kind) {
    const icons = Art.icons;
    if (kind === 'heart') return icons.heartFull();
    if (kind === 'rupee') return icons.rupee();
    if (kind === 'bomb') return icons.bomb();
    if (kind === 'arrow') return icons.arrow();
    if (kind === 'key') return icons.key();
    return icons.rupee();
  };
  // --------------------------- ENEMIES (procedural shaded pixel art) ---------------------------
  const ENEMY = {};
  function enemySprite(name, w, h, frames, draw) {
    ENEMY[name] = [];
    for (let f = 0; f < frames; f++) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      draw(c, f, w, h);
      ENEMY[name].push(cv);
    }
  }
  Art.enemy = function (name, frame) { const arr = ENEMY[name] || ENEMY.slime; return arr[frame % arr.length]; };
  Art.ENEMY = ENEMY;

  enemySprite('spitter', 18, 18, 2, (c, f) => {
    const by = f ? 1 : 0;
    pxOval(c, 9, 11 + by, 8, 6, '#20121c');
    pxOval(c, 9, 10 + by, 7, 5, '#c8473f');
    pxOval(c, 8, 8 + by, 5, 3, '#e8664f');
    pxCircle(c, 6, 6 + by, 2, '#ff9a7a');
    A(c, 11, 9 + by, 4, 3, '#a63234'); A(c, 13, 8 + by, 2, 1, '#20121c'); A(c, 14, 10 + by, 2, 2, '#20121c');
    A(c, 4, 8 + by, 3, 2, '#ffffff'); A(c, 5, 8 + by, 2, 2, '#11131c'); A(c, 4, 8 + by, 1, 1, '#ffffff');
    A(c, 9, 8 + by, 3, 2, '#ffffff'); A(c, 10, 8 + by, 2, 2, '#11131c'); A(c, 9, 8 + by, 1, 1, '#ffffff');
    A(c, 3, 11 + by, 2, 1, '#8a2b2c'); A(c, 13, 12 + by, 2, 1, '#8a2b2c');
    A(c, 1, 16 + by, 5, 2, '#6e3b28'); A(c, 12, 16 + by, 5, 2, '#6e3b28'); A(c, 2, 17 + by, 3, 1, '#a85c3c'); A(c, 13, 17 + by, 3, 1, '#a85c3c');
    A(c, 6, 15 + by, 6, 2, '#a63234');
  });

  enemySprite('spearGuard', 22, 26, 2, (c, f) => {
    const by = f ? 1 : 0;
    A(c, 18, 2 + by, 2, 18, '#5b3a22'); A(c, 18, 2 + by, 1, 18, '#a06a3d'); A(c, 19, 0, 3, 4, '#cfd8e6'); A(c, 19, 0, 1, 4, '#ffffff'); A(c, 18, 4 + by, 4, 2, '#c94a4a');
    A(c, 5, 22, 5, 4, '#3e2a22'); A(c, 12, 22, 5, 4, '#3e2a22'); A(c, 5, 24, 5, 2, '#5c4030'); A(c, 12, 24, 5, 2, '#5c4030');
    pxOval(c, 11, 17 + by, 7, 6, '#21141c'); pxOval(c, 11, 16 + by, 6, 5, '#6f4b3b'); pxOval(c, 10, 14 + by, 4, 3, '#8f614b');
    A(c, 7, 13 + by, 8, 5, '#3e4a63'); A(c, 8, 14 + by, 3, 3, '#5f6f8e'); A(c, 11, 14 + by, 3, 3, '#e9c15c');
    pxOval(c, 11, 7 + by, 7, 5, '#21141c'); pxOval(c, 11, 7 + by, 6, 4, '#7c5642'); pxOval(c, 10, 6 + by, 4, 2, '#a07056');
    A(c, 12, 9 + by, 5, 3, '#c98863'); A(c, 15, 9 + by, 2, 2, '#3a2a22'); A(c, 13, 10 + by, 2, 1, '#3a2a22');
    A(c, 15, 7 + by, 2, 3, '#f4f0e0'); A(c, 6, 8 + by, 2, 3, '#2a1a1a');
    A(c, 8, 5 + by, 3, 2, '#ff5a4a'); A(c, 12, 5 + by, 3, 2, '#ff5a4a'); A(c, 9, 5 + by, 1, 1, '#ffe27a'); A(c, 13, 5 + by, 1, 1, '#ffe27a');
    A(c, 6, 3 + by, 11, 3, '#5e6273'); A(c, 7, 2 + by, 9, 1, '#8c909b'); A(c, 9, 1 + by, 5, 1, '#c94a4a'); A(c, 6, 4 + by, 2, 1, '#8c909b');
    A(c, 1, 12 + by, 5, 9, '#21141c'); A(c, 2, 13 + by, 3, 7, '#8a5a30'); A(c, 3, 15 + by, 1, 3, '#e9c15c');
  });

  enemySprite('boneKnight', 20, 26, 2, (c, f) => {
    const by = f ? 1 : 0;
    for (let i = 0; i < 10; i++) { A(c, 15 + Math.min(3, i / 4 | 0), 12 - i + by, 2, 2, i < 2 ? '#e8eef8' : '#9aa6b8'); }
    A(c, 12, 11 + by, 5, 2, '#4a3430');
    A(c, 6, 21, 3, 5, '#d9d3c2'); A(c, 11, 21, 3, 5, '#d9d3c2'); A(c, 5, 24, 5, 2, '#b3ac99'); A(c, 10, 24, 5, 2, '#b3ac99');
    A(c, 6, 13 + by, 8, 8, '#1e1826'); A(c, 7, 13 + by, 6, 8, '#d9d3c2'); A(c, 7, 13 + by, 2, 8, '#f2ede0');
    for (let y = 15; y < 21; y += 2) A(c, 6, y + by, 8, 1, '#6d6658');
    A(c, 4, 13 + by, 3, 8, '#d9d3c2'); A(c, 13, 13 + by, 3, 8, '#c9c2b0'); A(c, 3, 19 + by, 5, 2, '#e8e2d2');
    pxOval(c, 10, 7 + by, 5, 5, '#2a2436'); pxOval(c, 10, 7 + by, 4, 4, '#e6dfcd'); pxOval(c, 9, 6 + by, 3, 2, '#fbf7ec');
    A(c, 7, 7 + by, 2, 2, '#1b1626'); A(c, 11, 7 + by, 2, 2, '#1b1626'); A(c, 7, 8 + by, 1, 1, '#ff5a4a'); A(c, 11, 8 + by, 1, 1, '#ff5a4a');
    A(c, 9, 10 + by, 2, 2, '#3a3444'); A(c, 8, 11 + by, 1, 1, '#e6dfcd'); A(c, 11, 11 + by, 1, 1, '#e6dfcd');
    pxCircle(c, 4, 16 + by, 4, '#2a2436'); pxCircle(c, 4, 16 + by, 3, '#7a5a36'); pxCircle(c, 4, 16 + by, 1, '#e9c15c');
  });

  enemySprite('bat', 16, 14, 2, (c, f) => {
    pxOval(c, 8, 7, 3, 3, '#231827'); pxOval(c, 8, 7, 2, 2, '#6b4290'); A(c, 7, 5, 2, 2, '#b07ad9'); A(c, 6, 10, 2, 2, '#6b4290'); A(c, 9, 10, 2, 2, '#6b4290');
    A(c, 6, 6, 1, 1, '#ff4a5a'); A(c, 10, 6, 1, 1, '#ff4a5a'); A(c, 7, 7, 2, 1, '#f7ecd0');
    if (f === 0) {
      A(c, 1, 2, 4, 2, '#4f2d6e'); A(c, 2, 4, 4, 2, '#3a1f52'); A(c, 11, 2, 4, 2, '#4f2d6e'); A(c, 10, 4, 4, 2, '#3a1f52');
      A(c, 1, 2, 2, 1, '#8a55b5'); A(c, 13, 2, 2, 1, '#8a55b5');
    } else {
      A(c, 1, 6, 4, 2, '#4f2d6e'); A(c, 2, 8, 4, 2, '#3a1f52'); A(c, 11, 6, 4, 2, '#4f2d6e'); A(c, 10, 8, 4, 2, '#3a1f52');
      A(c, 1, 6, 2, 1, '#8a55b5'); A(c, 13, 6, 2, 1, '#8a55b5');
    }
  });

  enemySprite('slime', 16, 14, 2, (c, f) => {
    const sq = f ? 0 : 1;
    pxOval(c, 8, 11, 6, 5 - sq, '#16343a'); pxOval(c, 8, 10, 5, 4 - sq, '#2f8f96'); pxOval(c, 7, 9, 3, 2, '#4fc1c9');
    A(c, 5, 8, 2, 2, '#c6f7f7'); A(c, 5, 9, 1, 1, '#ffffff');
    A(c, 6, 10, 2, 2, '#162c2e'); A(c, 10, 10, 2, 2, '#162c2e'); A(c, 6, 10, 1, 1, '#9ff3f3'); A(c, 10, 10, 1, 1, '#9ff3f3');
    A(c, 8, 11, 2, 1, '#0e5a62');
  });

  enemySprite('hopper', 18, 16, 2, (c, f) => {
    const by = f ? 2 : 0;
    pxOval(c, 9, 8 + by, 6, 5, '#331a12'); pxOval(c, 9, 7 + by, 5, 4, '#d2702d'); pxOval(c, 8, 6 + by, 3, 2, '#f09a4b');
    A(c, 5, 5 + by, 2, 2, '#fff0d0'); A(c, 11, 5 + by, 2, 2, '#fff0d0'); A(c, 6, 6 + by, 1, 1, '#20120c'); A(c, 12, 6 + by, 1, 1, '#20120c');
    A(c, 7, 9 + by, 4, 1, '#7a2f14');
    A(c, 1, 12 + by, 5, 2, '#d2702d'); A(c, 12, 12 + by, 5, 2, '#d2702d'); A(c, 2, 14 + by, 4, 1, '#7a2f14'); A(c, 12, 14 + by, 4, 1, '#7a2f14');
    A(c, 0, 10 + by, 2, 2, '#f09a4b'); A(c, 16, 10 + by, 2, 2, '#f09a4b');
  });
  // --------------------------- BOSS: GLOOM OAK (Verdant Colossus) ---------------------------
  Art.boss = [];
  for (let f = 0; f < 2; f++) {
    const cv = document.createElement('canvas'); cv.width = 84; cv.height = 92;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    // leafy crown
    pxCircle(c, 20, 14, 14, '#144a2a'); pxCircle(c, 64, 14, 14, '#144a2a'); pxCircle(c, 42, 8, 18, '#144a2a');
    pxCircle(c, 20, 12, 11, '#226539'); pxCircle(c, 64, 12, 11, '#226539'); pxCircle(c, 42, 6, 14, '#2f8047');
    pxCircle(c, 34, 4, 8, '#4aa55d'); pxCircle(c, 56, 8, 7, '#4aa55d');
    c.fillStyle = '#7acb70'; for (let i = 0; i < 22; i++) c.fillRect(10 + ((i * 13) % 66), 2 + ((i * 7) % 22), 2, 2);
    // arms (gnarled branches)
    A(c, 2, 38, 22, 15, '#3a2416'); A(c, 5, 40, 18, 11, '#6b4526'); A(c, 8, 42, 12, 4, '#96653c');
    A(c, 60, 38, 22, 15, '#3a2416'); A(c, 61, 40, 18, 11, '#6b4526'); A(c, 64, 42, 12, 4, '#96653c');
    A(c, 1, 50, 10, 8, '#3a2416'); A(c, 73, 50, 10, 8, '#3a2416'); A(c, 2, 52, 6, 4, '#6b4526'); A(c, 76, 52, 6, 4, '#6b4526');
    // claws
    A(c, 1, 58, 4, 7, '#d9c9a8'); A(c, 6, 58, 4, 9, '#c4b28c'); A(c, 74, 58, 4, 9, '#c4b28c'); A(c, 79, 58, 4, 7, '#d9c9a8');
    // trunk body
    A(c, 20, 26, 44, 62, '#3a2416'); A(c, 22, 26, 40, 62, '#7a4f2c'); A(c, 22, 26, 12, 62, '#a87346'); A(c, 56, 26, 8, 62, '#593720');
    for (let y = 34; y < 86; y += 9) { A(c, 30 + (y % 5), y, 6, 2, '#5c3a22'); A(c, 46, y + 4, 5, 2, '#96653c'); }
    // roots
    A(c, 8, 84, 68, 8, '#2f1d10'); A(c, 12, 84, 22, 4, '#5c3a22'); A(c, 52, 86, 24, 6, '#41281a');
    // glowing runes
    c.fillStyle = '#43e8c2'; c.fillRect(26, 60, 2, 5); c.fillRect(26, 68, 2, 3); c.fillRect(59, 58, 2, 4); c.fillRect(59, 68, 2, 6);
    c.fillStyle = '#a6fff0'; c.fillRect(26, 60, 1, 2);
    // brow ridge
    A(c, 26, 34, 34, 6, '#4a2f1c'); A(c, 28, 34, 30, 2, '#9c6e45');
    if (f === 1) {
      // OPEN glowing weak-point eye
      pxOval(c, 43, 48, 13, 10, '#2a1c13'); pxOval(c, 43, 48, 11, 8, '#ffb02e'); pxOval(c, 43, 48, 8, 6, '#ffe66e');
      pxOval(c, 43, 48, 3, 6, '#2a1408'); pxOval(c, 43, 48, 2, 5, '#1a0a04');
      A(c, 38, 41, 5, 3, '#fffbe0'); A(c, 49, 42, 3, 2, '#fff2b0');
      c.fillStyle = 'rgba(255,190,60,0.35)'; c.fillRect(24, 20, 38, 14); c.fillRect(28, 62, 30, 8);
    } else {
      // closed eyelid
      pxOval(c, 43, 48, 12, 7, '#2a1c13'); pxOval(c, 43, 48, 10, 5, '#5c3a22'); A(c, 33, 47, 20, 2, '#24140c');
      A(c, 35, 43, 16, 2, '#96653c');
    }
    // jagged mouth
    A(c, 30, 62, 28, 10, '#1d0f09'); A(c, 32, 64, 24, 6, '#3f1a14');
    for (let i = 0; i < 6; i++) { A(c, 32 + i * 4, 62, 2, 4, '#e0d4b4'); A(c, 34 + i * 4, 70, 2, 4, '#c9b992'); }
    A(c, 40, 68, 8, 3, '#7a1f24');
    // moss patches
    c.fillStyle = '#3f8353'; c.fillRect(24, 30, 8, 4); c.fillRect(54, 74, 6, 4); c.fillRect(30, 80, 8, 2);
    c.fillStyle = '#6cc46b'; c.fillRect(25, 30, 3, 2);
    // small glowing growths on crown
    c.fillStyle = '#ffd95a'; c.fillRect(12, 18, 2, 2); c.fillRect(70, 12, 2, 2); c.fillRect(50, 3, 2, 2);
    Art.boss.push(cv);
  }

  // --------------------------- NPCs ---------------------------
  const NPC = {};
  function npcSprite(name, w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    draw(c, w, h); NPC[name] = cv; return cv;
  }
  npcSprite('elder', 16, 26, (c) => {
    A(c, 4, 8, 8, 18, '#3a2a4a'); A(c, 5, 8, 6, 18, '#6b4f86'); A(c, 5, 8, 2, 18, '#9370b8'); A(c, 9, 12, 3, 14, '#4c3766');
    A(c, 6, 2, 4, 7, '#f0d6b8'); A(c, 7, 1, 2, 3, '#e8dfd0'); A(c, 4, 3, 8, 2, '#e8dfd0');
    A(c, 6, 5, 1, 1, '#1c2434'); A(c, 9, 5, 1, 1, '#1c2434');
    pxOval(c, 8, 9, 4, 4, '#f4f0e6'); pxOval(c, 8, 10, 3, 3, '#ffffff'); A(c, 7, 12, 1, 4, '#d9d3c4'); A(c, 9, 12, 1, 4, '#d9d3c4');
    A(c, 1, 6, 2, 20, '#8a5b33'); A(c, 1, 6, 1, 20, '#c68d59'); pxCircle(c, 2, 4, 3, '#e8b83a'); pxCircle(c, 2, 4, 2, '#5ff0d0'); A(c, 1, 3, 1, 1, '#ffffff');
    A(c, 5, 24, 6, 2, '#2a2040');
  });
  npcSprite('villager', 16, 24, (c) => {
    A(c, 4, 9, 8, 12, '#1e568c'); A(c, 5, 9, 6, 12, '#2f7fba'); A(c, 5, 9, 2, 12, '#5badd8'); A(c, 10, 11, 2, 10, '#1b4a77');
    A(c, 6, 4, 4, 5, '#f4cfa8'); A(c, 5, 2, 6, 4, '#d9c08a'); A(c, 4, 5, 8, 2, '#bda773');
    A(c, 6, 6, 1, 1, '#1c2434'); A(c, 9, 6, 1, 1, '#1c2434'); A(c, 7, 8, 2, 1, '#c9956e');
    A(c, 6, 9, 4, 3, '#f0ead8'); A(c, 5, 21, 6, 2, '#3a2a20'); A(c, 3, 13, 2, 6, '#f4cfa8'); A(c, 11, 13, 2, 6, '#f4cfa8');
  });
  npcSprite('woman', 16, 24, (c) => {
    A(c, 5, 14, 6, 9, '#8a3f62'); A(c, 6, 14, 4, 9, '#c25a86'); A(c, 5, 9, 6, 6, '#c25a86'); A(c, 5, 9, 6, 2, '#e08fb5');
    A(c, 6, 4, 4, 5, '#f4cfa8'); A(c, 7, 2, 2, 3, '#b97a42'); A(c, 4, 4, 8, 2, '#b97a42'); A(c, 6, 6, 1, 1, '#1c2434'); A(c, 9, 6, 1, 1, '#1c2434');
    A(c, 5, 10, 6, 4, '#f0ead8'); A(c, 3, 12, 2, 8, '#f4cfa8'); A(c, 11, 12, 2, 8, '#f4cfa8'); A(c, 5, 23, 6, 1, '#5a2740');
  });
  npcSprite('merchant', 16, 24, (c) => {
    A(c, 4, 9, 8, 12, '#7a2f3a'); A(c, 5, 9, 6, 12, '#a8434f'); A(c, 5, 9, 2, 12, '#d2626f');
    A(c, 5, 4, 6, 5, '#e2b07a'); A(c, 6, 2, 4, 3, '#f0c860'); A(c, 4, 4, 8, 2, '#b88a3a');
    A(c, 6, 6, 1, 1, '#1c2434'); A(c, 9, 6, 1, 1, '#1c2434'); A(c, 6, 8, 4, 1, '#5a3a22');
    A(c, 3, 12, 2, 6, '#e2b07a'); A(c, 11, 12, 2, 6, '#e2b07a'); A(c, 5, 21, 6, 2, '#3a2416'); A(c, 7, 11, 2, 3, '#f0c451');
  });
  npcSprite('princess', 18, 28, (c) => {
    // long golden hair
    A(c, 3, 4, 12, 16, '#8f5a2c'); A(c, 4, 3, 10, 14, '#d9a342'); A(c, 5, 2, 8, 7, '#f6cf6e'); A(c, 3, 16, 3, 7, '#c08c3a'); A(c, 12, 16, 3, 7, '#c08c3a');
    // face
    A(c, 6, 6, 6, 6, '#f6d6b6'); A(c, 7, 8, 2, 2, '#2f6fb8'); A(c, 8, 9, 1, 1, '#ffffff'); A(c, 11, 8, 2, 2, '#2f6fb8'); A(c, 12, 9, 1, 1, '#ffffff'); A(c, 9, 11, 2, 1, '#d96b7a'); A(c, 8, 10, 1, 1, '#c9956e');
    // crown
    A(c, 5, 1, 8, 3, '#e8b83a'); A(c, 6, 0, 2, 2, '#ffe98d'); A(c, 8, 0, 2, 1, '#ffe98d'); A(c, 10, 0, 2, 2, '#ffe98d'); A(c, 8, 2, 2, 1, '#3fd2ff');
    // dress
    A(c, 5, 12, 8, 4, '#c93f6f'); A(c, 4, 16, 10, 7, '#e85a8f'); A(c, 5, 16, 3, 7, '#ff9fc2'); A(c, 7, 13, 4, 3, '#ffe6f2');
    A(c, 3, 14, 3, 4, '#f6d6b6'); A(c, 12, 14, 3, 4, '#f6d6b6'); A(c, 4, 22, 10, 2, '#ffe6f2'); A(c, 4, 24, 10, 3, '#e85a8f'); A(c, 4, 26, 10, 2, '#f2f6ff');
    pxCircle(c, 9, 15, 2, '#3fd2ff'); A(c, 8, 14, 2, 2, '#bff4ff');
  });
  Art.npc = function (name) { return NPC[name] || NPC.villager; };
  Art.Princess = NPC.princess;
})();
