/* art.js - 16-bit tile atlas, HUD icons, and multi-layer parallax vistas */
(function () {
  const Z16 = window.Z16, Art = (Z16.Art = {});
  const A = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

  // ------------------------------------------------------------------
  // TILE PAINTERS (16x16, procedural shaded pixel art)
  // ------------------------------------------------------------------
  const TP = {};
  const tileCache = {};
  Art.tile = function (name, v) {
    v = v || 0;
    const key = name + '#' + v;
    if (tileCache[key]) return tileCache[key];
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const rnd = Z16.rng(Z16.hash(name) + v * 977 + 13);
    const fn = TP[name] || TP.grass;
    fn(c, rnd, v);
    tileCache[key] = cv; return cv;
  };

  TP.grass = function (c, r) {
    A(c, 0, 0, 16, 16, '#4b9a40');
    for (let i = 0; i < 26; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#3a8236' : '#5db050');
    for (let i = 0; i < 5; i++) { const x = (r() * 15) | 0, y = (r() * 14) | 0; A(c, x, y, 1, 2, '#7ccb63'); A(c, x + 1, y + 1, 1, 1, '#69bb58'); }
    for (let i = 0; i < 4; i++) { const x = (r() * 14) | 0, y = (r() * 14) | 0; A(c, x, y, 2, 1, '#58ab4c'); }
  };
  TP.grassFlower = function (c, r, v) {
    TP.grass(c, r);
    const cols = [['#ffe86b', '#b98a2a'], ['#f4f7ff', '#c2d2ea'], ['#ff9fb0', '#a84a62']][v % 3];
    const spots = [[3, 4], [10, 9], [6, 12]];
    for (let i = 0; i < 2 + (v % 2); i++) {
      const sx = spots[i % 3][0], sy = spots[i % 3][1];
      A(c, sx + 1, sy + 1, 1, 1, cols[1]); A(c, sx, sy + 1, 1, 1, cols[0]); A(c, sx + 2, sy + 1, 1, 1, cols[0]); A(c, sx + 1, sy, 1, 1, cols[0]); A(c, sx + 1, sy + 2, 1, 1, cols[0]);
    }
  };
  TP.forest = function (c, r) {
    A(c, 0, 0, 16, 16, '#2e7a3c');
    for (let i = 0; i < 30; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#215c2f' : '#3f9450');
    for (let i = 0; i < 6; i++) { const x = (r() * 15) | 0, y = (r() * 13) | 0; A(c, x, y, 1, 3, '#57b35e'); A(c, x + 1, y + 1, 1, 1, '#6fc973'); }
    A(c, 0, 0, 16, 1, '#389048'); A(c, 0, 0, 1, 16, '#2a6e38');
  };
  TP.forestFlower = function (c, r, v) {
    TP.forest(c, r);
    const x = [4, 9, 6][v % 3], y = [6, 10, 12][v % 3];
    A(c, x, y - 1, 3, 3, '#f2e8d8'); A(c, x + 1, y, 1, 1, '#d9b34a');
    A(c, x + 1, y + 3, 1, 2, '#78c47b');
  };
  TP.moss = function (c, r) {
    A(c, 0, 0, 16, 16, '#245c30'); for (let i = 0; i < 24; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#1b4726' : '#358447');
    A(c, 2, 3, 3, 1, '#4c9a58'); A(c, 9, 10, 4, 1, '#4c9a58');
  };
  TP.gravegrass = function (c, r) {
    A(c, 0, 0, 16, 16, '#35594a');
    for (let i = 0; i < 28; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#2a483c' : '#42685a');
    for (let i = 0; i < 4; i++) { const x = (r() * 14) | 0, y = (r() * 13) | 0; A(c, x, y, 1, 2, '#557f6d'); }
  };
  TP.path = function (c, r) {
    A(c, 0, 0, 16, 16, '#b5834e');
    for (let i = 0; i < 30; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.45 ? '#946637' : '#d2a566');
    for (let i = 0; i < 3; i++) { const x = (r() * 12) | 0, y = (r() * 13) | 0; A(c, x, y, 2, 1, '#e2b97c'); A(c, x + 1, y + 1, 2, 1, '#7b5430'); }
    for (let i = 0; i < 6; i++) A(c, (r() * 15) | 0, (r() * 15) | 0, 1, 1, '#c0905a');
  };
  TP.pathEdge = function (c, r) {
    A(c, 0, 0, 16, 16, '#4b9a40');
    A(c, 2, 0, 12, 16, '#b5834e');
    for (let i = 0; i < 14; i++) A(c, ((r() * 12) | 0) + 2, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#946637' : '#d2a566');
    for (let y = 0; y < 16; y++) { A(c, 2, y, 1, 1, (y % 3 === 0) ? '#7a9a3f' : '#b5834e'); A(c, 13, y, 1, 1, (y % 4 === 1) ? '#7a9a3f' : '#b5834e'); }
  };
  TP.stone = function (c, r) {
    A(c, 0, 0, 16, 16, '#8c909b');
    A(c, 0, 7, 16, 1, '#5a5e6b'); A(c, 0, 15, 16, 1, '#5a5e6b');
    A(c, 3, 0, 1, 7, '#5a5e6b'); A(c, 9, 8, 1, 7, '#5a5e6b');
    for (let i = 0; i < 7; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 2, 1, '#a8adb8');
    A(c, 1, 1, 5, 1, '#b9bfc9'); A(c, 6, 9, 6, 1, '#9da2ad');
  };
  TP.cobble = function (c, r) {
    TP.stone(c, r);
    A(c, 0, 0, 1, 16, '#6e727d'); A(c, 15, 0, 1, 16, '#6e727d');
    A(c, 3, 3, 3, 3, '#a9aeba'); A(c, 9, 11, 4, 3, '#9aa0ac');
  };
  TP.flag = function (c, r) {
    A(c, 0, 0, 16, 16, '#c3b9a0');
    A(c, 0, 0, 16, 1, '#8f8671'); A(c, 0, 0, 1, 16, '#8f8671');
    A(c, 5, 2, 6, 6, '#d8cfb6'); A(c, 3, 9, 8, 5, '#d0c6aa');
    for (let i = 0; i < 5; i++) A(c, ((r() * 14) | 0) + 1, ((r() * 14) | 0) + 1, 1, 1, '#a69c85');
    A(c, 9, 3, 1, 5, '#a69c85');
  };
  TP.sand = function (c, r) {
    A(c, 0, 0, 16, 16, '#e6c882');
    for (let i = 0; i < 34; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#d9b96f' : '#f4dd9c');
    for (let i = 0; i < 3; i++) { const y = 2 + ((r() * 12) | 0), x = (r() * 9) | 0; for (let k = 0; k < 6; k++) A(c, x + k, y + ((k % 3 === 0) ? 0 : 1), 1, 1, '#f7e4ab'); }
    for (let i = 0; i < 4; i++) A(c, (r() * 15) | 0, (r() * 15) | 0, 2, 1, '#cba65e');
  };
  TP.snow = function (c, r) {
    A(c, 0, 0, 16, 16, '#e9f3fb');
    for (let i = 0; i < 22; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, r() < 0.5 ? '#c5dcf0' : '#ffffff');
    for (let i = 0; i < 4; i++) { const x = (r() * 13) | 0, y = (r() * 13) | 0; A(c, x, y, 2, 1, '#b3cfe8'); A(c, x + 1, y + 1, 1, 1, '#ffffff'); }
    A(c, 0, 0, 16, 1, '#dcebf7');
  };
  TP.ice = function (c, r) {
    A(c, 0, 0, 16, 16, '#8ed4f0');
    A(c, 0, 0, 16, 1, '#d7f2ff'); A(c, 0, 0, 1, 16, '#d7f2ff');
    const d = (r() * 8) | 0; A(c, d, 4, 6, 1, '#6ab6dd'); A(c, d + 4, 4, 1, 5, '#6ab6dd'); A(c, 3 + d, 10, 5, 1, '#f4fbff');
    A(c, 12, 12, 2, 2, '#62aed6');
  };
  TP.snowgrass = function (c, r) { A(c, 0, 0, 16, 16, '#cfe2d6'); A(c, 2, 3, 4, 3, '#e9f3fb'); A(c, 9, 9, 5, 4, '#e9f3fb'); A(c, 4, 12, 2, 1, '#8aa89a'); };
  TP.water = function (c, r) {
    A(c, 0, 0, 16, 16, '#9fc7a4');
    for (let i = 0; i < 8; i++) A(c, ((r() * 15) | 0) + 1, ((r() * 15) | 0) + 1, 2, 1, '#7fa98a');
    c.fillStyle = 'rgba(38,124,178,0.80)'; c.fillRect(0, 0, 16, 16);
    for (let x = 1; x < 15; x += 5) { A(c, x, 3, 4, 1, '#5eb1dd'); A(c, x + 2, 10, 3, 1, '#4a9ccb'); }
    A(c, 0, 0, 16, 1, '#4c9fce');
  };
  TP.water2 = function (c, r) {
    A(c, 0, 0, 16, 16, '#6f9c8f');
    c.fillStyle = 'rgba(24,86,140,0.86)'; c.fillRect(0, 0, 16, 16);
    A(c, 2, 5, 4, 1, '#3f8fc0'); A(c, 9, 11, 4, 1, '#3f8fc0');
  };
  TP.shallow = function (c, r) {
    A(c, 0, 0, 16, 16, '#c8a663');
    for (let i = 0; i < 10; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 2, 1, '#e0c587');
    c.fillStyle = 'rgba(86,178,214,0.55)'; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 5; i++) A(c, (r() * 14) | 0, (r() * 14) | 0, 3, 1, '#a6e2f4');
    A(c, 2, 3, 3, 1, '#d9f6ff'); A(c, 10, 12, 3, 1, '#d9f6ff');
  };
  TP.marsh = function (c, r) {
    A(c, 0, 0, 16, 16, '#2e4438');
    for (let i = 0; i < 12; i++) A(c, (r() * 15) | 0, (r() * 15) | 0, 3, 1, '#6b8a55');
    for (let i = 0; i < 6; i++) A(c, (r() * 13) | 0, (r() * 13) | 0, 2, 1, '#9fbb72');
    A(c, ((r() * 10) | 0) + 2, 4, 4, 1, '#c4d79a');
  };
  TP.lava = function (c, r) {
    A(c, 0, 0, 16, 16, '#271012');
    A(c, 1, 2, 5, 1, '#ff6a1a'); A(c, 5, 2, 1, 5, '#ff8d2c'); A(c, 8, 9, 6, 1, '#ff5a14'); A(c, 12, 9, 1, 4, '#ffb23c');
    A(c, 3, 12, 4, 1, '#d9430c');
    for (let i = 0; i < 6; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, '#5a2a1c');
  };
  TP.darkrock = function (c, r) {
    A(c, 0, 0, 16, 16, '#4a3a44');
    for (let i = 0; i < 16; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 2, 1, r() < 0.5 ? '#33262f' : '#65525d');
    A(c, 0, 0, 16, 1, '#725e69'); A(c, 2, 6, 6, 1, '#866f7b'); A(c, 9, 11, 5, 1, '#2c2028');
  };
  TP.rock = function (c, r, v) {
    const base = v % 2 ? '#7a6b58' : '#71675e', dk = v % 2 ? '#544536' : '#4b443d', hi = v % 2 ? '#a99680' : '#9f9488';
    A(c, 0, 0, 16, 16, base);
    for (let y = 0; y < 16; y += 4) A(c, 0, y, 16, 1, dk);
    for (let i = 0; i < 12; i++) A(c, (r() * 14) | 0, (r() * 15) | 0, 3, 1, hi);
    A(c, 0, 0, 16, 2, hi); A(c, 11, 4, 1, 6, dk); A(c, 3, 8, 1, 5, dk);
  };
  TP.cliff = function (c, r, v) {
    const base = v % 2 ? '#6d5a47' : '#5d5954', dk = v % 2 ? '#483a2c' : '#393632', hi = v % 2 ? '#9b8269' : '#8b857d', lit = v % 2 ? '#c8ab8b' : '#b6aea3';
    for (let y = 0; y < 16; y++) {
      const band = (y + v * 3) % 5;
      A(c, 0, y, 16, 1, band === 0 ? hi : band === 3 ? dk : base);
    }
    A(c, 0, 0, 16, 2, lit);
    A(c, (3 + v * 2) % 10, 3, 1, 7, dk); A(c, (8 + v * 3) % 12, 8, 1, 6, dk);
    for (let i = 0; i < 6; i++) A(c, (r() * 14) | 0, ((r() * 14) | 0) + 2, 2, 1, base);
    A(c, 0, 15, 16, 1, '#2a241e');
  };
  TP.clifftop = function (c, r) {
    A(c, 0, 0, 16, 16, '#557f42'); A(c, 2, 2, 12, 3, '#6aa552'); A(c, 3, 7, 10, 2, '#3e6333');
    A(c, 0, 12, 16, 4, '#6d5a47'); A(c, 0, 12, 16, 1, '#a08a70'); for (let x = 0; x < 16; x += 4) A(c, x + 1, 13, 2, 2, '#463a2c');
  };
  TP.treewall = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#163a25');
    const blobs = [[4, 5, 6, '#215a36'], [12, 8, 6, '#1d4f30'], [6, 12, 5, '#2a6a41'], [11, 3, 4, '#2d7548']];
    for (const b of blobs) { c.fillStyle = b[3]; c.beginPath(); c.arc(b[0] + (v % 2), b[1], b[2], 0, Math.PI * 2); c.fill(); }
    A(c, 2, 2, 3, 2, '#4b955a'); A(c, 9, 6, 3, 2, '#43965a'); A(c, 5, 11, 2, 1, '#57b46c');
    for (let i = 0; i < 5; i++) A(c, (r() * 16) | 0, (r() * 16) | 0, 1, 1, '#0f2a1a');
  };
  TP.dwall = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#3a3f63');
    A(c, 0, 7, 16, 1, '#1f2444'); A(c, 0, 15, 16, 1, '#1f2444');
    const off = v % 2 ? 8 : 4; A(c, off, 0, 1, 8, '#1f2444'); A(c, off, 8, 1, 8, '#1f2444');
    A(c, 1, 1, 5, 1, '#5d6593'); A(c, 8, 8, 5, 1, '#5d6593'); A(c, 0, 0, 16, 1, '#4a517e');
    for (let i = 0; i < 4; i++) A(c, (r() * 15) | 0, (r() * 15) | 0, 1, 1, '#33385a');
    if (v === 2) { A(c, 5, 9, 2, 2, '#3e7a68'); A(c, 12, 2, 1, 3, '#3e7a68'); }
    if (v === 3) { A(c, 2, 4, 1, 3, '#214a42'); A(c, 10, 10, 2, 1, '#214a42'); }
  };
  TP.dwall2 = function (c, r, v) { // boss room walls: deeper crimson-violet
    A(c, 0, 0, 16, 16, '#463355');
    A(c, 0, 7, 16, 1, '#261a33'); A(c, 0, 15, 16, 1, '#261a33');
    A(c, v % 2 ? 8 : 4, 0, 1, 8, '#261a33'); A(c, v % 2 ? 8 : 4, 8, 1, 8, '#261a33');
    A(c, 1, 1, 5, 1, '#6e5486'); A(c, 8, 8, 5, 1, '#6e5486'); A(c, 0, 0, 16, 1, '#5a4270');
  };
  TP.dfloor = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#555a82');
    A(c, 0, 0, 16, 1, '#272b4d'); A(c, 0, 0, 1, 16, '#272b4d');
    A(c, 1, 1, 15, 1, '#7d82ad'); A(c, 1, 1, 1, 15, '#7d82ad');
    A(c, 4, 6, 8, 5, '#4b5078'); A(c, 6, 3, 5, 1, '#6a6f9a');
    for (let i = 0; i < 3; i++) A(c, ((r() * 12) | 0) + 2, ((r() * 12) | 0) + 2, 1, 1, '#3f4469');
    if (v === 1) { A(c, 7, 7, 2, 2, '#8d92bd'); A(c, 6, 6, 4, 1, '#6a6f9a'); }
  };
  TP.dfloor2 = function (c, r, v) {
    TP.dfloor(c, r, 0);
    c.fillStyle = '#3c4168'; c.beginPath(); c.arc(8, 8, 6, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#8f94c2'; c.lineWidth = 1; c.beginPath(); c.arc(8, 8, 6, 0, Math.PI * 2); c.stroke();
    A(c, 7, 3, 2, 10, '#bcd1e0'); A(c, 3, 7, 10, 2, '#bcd1e0'); A(c, 7, 6, 2, 4, '#e6f3ff');
    A(c, 6, 7, 4, 2, '#d9e8f4');
  };
  TP.dcarpet = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#7a2036');
    A(c, 0, 0, 16, 1, '#d9a441'); A(c, 0, 0, 1, 16, '#d9a441'); A(c, 15, 0, 1, 16, '#b8862f');
    for (let y = 2; y < 15; y += 4) A(c, 2, y, 12, 1, '#8f2c45');
    for (let i = 0; i < 4; i++) A(c, ((r() * 10) | 0) + 3, ((r() * 10) | 0) + 3, 1, 1, '#a33b56');
    if (v === 1) { A(c, 7, 6, 2, 4, '#d9a441'); A(c, 6, 7, 4, 2, '#d9a441'); A(c, 7, 7, 2, 2, '#f0cd6c'); }
  };
  TP.stairs = function (c, r) {
    A(c, 0, 0, 16, 16, '#20233d');
    for (let i = 0; i < 4; i++) { A(c, 0, i * 4, 16, 2, '#4f5480'); A(c, 0, i * 4 + 2, 16, 2, '#262a48'); A(c, i * 4, 0, 2, 16, '#6c71a1'); }
    A(c, 0, 14, 16, 2, '#101223');
  };
  TP.void = function (c) { A(c, 0, 0, 16, 16, '#0a0c18'); };
  TP.bridge = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#a06a3d');
    for (let y = 0; y < 16; y += 4) { A(c, 0, y, 16, 1, '#5e3a20'); A(c, 0, y + 1, 16, 1, '#c98c58'); }
    A(c, 0, 0, 2, 16, '#5e3a20'); A(c, 14, 0, 2, 16, '#5e3a20');
    A(c, (v * 5) % 10 + 2, 3, 1, 1, '#d9c27a'); A(c, (v * 7) % 10 + 3, 10, 1, 1, '#d9c27a');
  };
  TP.dock = function (c, r, v) {
    A(c, 0, 0, 16, 16, '#9b7a4e');
    for (let y = 0; y < 16; y += 5) { A(c, 0, y, 16, 1, '#5f4626'); A(c, 0, y + 1, 16, 1, '#c4a36b'); }
    for (let x = 0; x < 16; x += 6) A(c, x + (v % 2), 2, 1, 4, '#6d5230');
  };
  TP.roof = function (c, r, v) { // thatched roof tile for big roofs
    A(c, 0, 0, 16, 16, '#8a5b33');
    for (let y = 0; y < 16; y += 3) { A(c, 0, y, 16, 1, '#5a371a'); A(c, 1, y + 1, 14, 1, '#b27a46'); A(c, 0, y + 2, 1, 1, '#d9a366'); }
  };
  TP.flow = function (c, r) { // water flow current (for waterfall/river)
    A(c, 0, 0, 16, 16, '#2f8ec4');
    for (let y = 0; y < 16; y += 3) { A(c, 1, y, 14, 1, '#a8e2f7'); A(c, 4, y + 1, 8, 1, '#6fc2e6'); }
  };
  TP.hedge = function (c, r) {
    A(c, 0, 0, 16, 16, '#1e5632');
    for (let i = 0; i < 16; i++) { c.fillStyle = '#2f7d47'; c.beginPath(); c.arc((i * 5) % 16, (i * 7) % 16, 3, 0, 7); c.fill(); }
    A(c, 2, 2, 5, 2, '#53a066'); A(c, 9, 10, 4, 2, '#4a9a5c');
  };
  TP.mud = function (c, r) {
    A(c, 0, 0, 16, 16, '#5c4a37'); A(c, 2, 3, 6, 2, '#7b664d'); A(c, 8, 9, 5, 2, '#463726'); A(c, 4, 12, 3, 1, '#8a7458');
  };
  TP.quicksand = function (c, r) {
    A(c, 0, 0, 16, 16, '#c69a55'); c.fillStyle = '#a67c42'; c.beginPath(); c.ellipse(8, 8, 6, 4, 0, 0, 7); c.fill(); A(c, 7, 7, 2, 2, '#8c6633');
  };
  TP.flowerbed = function (c, r, v) {
    TP.grass(c, r);
    const cols = ['#ffe86b', '#ff9fb0', '#c68bff', '#f4f7ff'];
    for (let i = 0; i < 4; i++) { const x = [2, 8, 5, 11][i], y = [3, 5, 10, 11][i]; A(c, x, y, 1, 1, cols[(i + v) % 4]); A(c, x + 1, y, 1, 1, cols[(i + v) % 4]); A(c, x, y + 1, 1, 1, cols[(i + v) % 4]); A(c, x + 1, y + 1, 1, 1, '#d9b34a'); }
  };
  TP.wallstone = function (c, r, v) { // castle/stone wall tile
    A(c, 0, 0, 16, 16, '#8d8f9c'); A(c, 0, 7, 16, 1, '#565a68'); A(c, 0, 15, 16, 1, '#565a68');
    A(c, v % 2 ? 10 : 4, 0, 1, 8, '#565a68'); A(c, v % 2 ? 6 : 12, 8, 1, 8, '#565a68');
    A(c, 1, 1, 4, 1, '#b9bcc8'); A(c, 8, 9, 4, 1, '#a5a8b5');
  };

  Art.TP = TP;
  // ------------------------------------------------------------------
  // HUD ICONS
  // ------------------------------------------------------------------
  const iconCache = {};
  function icon(name, w, h, fn) {
    if (iconCache[name]) return iconCache[name];
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    fn(c); iconCache[name] = cv; return cv;
  }
  const HEART_MASK = ['...##..##...', '..########..', '.##########.', '.##########.', '.##########.', '..########..', '...######...', '....####....', '.....##.....'];
  function heart(name, mode) {
    return icon(name, 12, 9, (c) => {
      for (let y = 0; y < HEART_MASK.length; y++) for (let x = 0; x < 12; x++) {
        if (HEART_MASK[y][x] !== '#') continue;
        let col;
        if (mode === 'empty') col = '#3b2a45';
        else if (mode === 'half' && x >= 6) col = '#3b2a45';
        else col = (x < 5 && y < 6) ? '#ff6d7b' : (y >= 6 && x >= 6) ? '#d9273e' : '#ff3b4a';
        c.fillStyle = col; c.fillRect(x, y, 1, 1);
      }
      // outline
      if (mode !== 'empty') {
        c.fillStyle = '#ffe2e6'; c.fillRect(2, 1, 2, 1); c.fillRect(1, 2, 1, 2);
      }
      c.strokeStyle = '#0b101c'; c.lineWidth = 1;
    });
  }
  Art.icons = {
    heartFull: () => heart('heartFull', 'full'),
    heartHalf: () => heart('heartHalf', 'half'),
    heartEmpty: () => heart('heartEmpty', 'empty'),
    rupee: () => icon('rupee', 10, 14, (c) => {
      A(c, 3, 0, 4, 2, '#7df2a8'); A(c, 1, 2, 8, 2, '#33d47c'); A(c, 1, 4, 8, 8, '#1fb866'); A(c, 2, 2, 2, 8, '#a9ffd0'); A(c, 6, 4, 3, 8, '#0f8e4c');
      A(c, 3, 12, 4, 2, '#0b7a3f'); A(c, 4, 3, 2, 6, '#66e79c'); A(c, 4, 1, 2, 1, '#e6fff2');
    }),
    bomb: () => icon('bomb', 12, 14, (c) => {
      c.fillStyle = '#14161f'; c.beginPath(); c.arc(6, 9, 4.5, 0, 7); c.fill();
      A(c, 4, 5, 2, 1, '#5b6077'); A(c, 5, 6, 1, 2, '#40445a');
      A(c, 9, 3, 2, 2, '#8f6f4a'); A(c, 10, 1, 1, 2, '#ffcf5a'); A(c, 11, 0, 1, 1, '#ffe98d');
    }),
    arrow: () => icon('arrow', 12, 12, (c) => {
      A(c, 5, 4, 2, 8, '#c9a25b'); A(c, 5, 11, 2, 1, '#ef5b5b'); A(c, 4, 5, 4, 5, '#e9e2c6');
      A(c, 5, 3, 2, 1, '#f7f3e3'); A(c, 4, 4, 1, 1, '#f7f3e3'); A(c, 7, 4, 1, 1, '#f7f3e3'); A(c, 5, 4, 2, 1, '#b9b39b');
    }),
    key: () => icon('key', 12, 14, (c) => {
      A(c, 2, 1, 6, 5, '#e0a93f'); A(c, 3, 2, 2, 2, '#6b4a1f'); A(c, 3, 6, 2, 7, '#d39b32'); A(c, 5, 9, 3, 1, '#d39b32'); A(c, 5, 12, 3, 1, '#d39b32');
      A(c, 3, 2, 1, 1, '#ffe68e'); A(c, 2, 1, 6, 1, '#f7c95e');
    }),
    sword: () => icon('sword', 16, 16, (c) => {
      for (let i = 0; i < 9; i++) { A(c, 4 + i, 11 - i, 2, 2, i < 2 ? '#f4f8ff' : '#a9bcd6'); A(c, 4 + i, 12 - i, 1, 1, '#6e86a8'); }
      A(c, 2, 11, 4, 2, '#c78f32'); A(c, 1, 13, 2, 2, '#a06e24'); A(c, 3, 10, 2, 1, '#ffd86b');
      A(c, 11, 2, 3, 1, '#ffffff');
    }),
    bow: () => icon('bow', 14, 16, (c) => {
      c.strokeStyle = '#b57636'; c.lineWidth = 2; c.beginPath(); c.arc(2, 8, 7, -1.2, 1.2); c.stroke();
      c.strokeStyle = '#e8e2cc'; c.lineWidth = 1; c.beginPath(); c.moveTo(4, 2); c.lineTo(4, 14); c.stroke();
      A(c, 5, 7, 7, 2, '#c9a25b'); A(c, 10, 6, 2, 4, '#f4f0dd');
    }),
    shield: () => icon('shield', 14, 16, (c) => {
      A(c, 2, 2, 10, 10, '#3f66a8'); A(c, 1, 4, 12, 6, '#365a98'); A(c, 3, 12, 8, 2, '#284a80'); A(c, 5, 14, 4, 1, '#1d3a68');
      A(c, 2, 2, 10, 1, '#95b9e8'); A(c, 2, 2, 1, 10, '#7fa6dc'); A(c, 6, 4, 2, 7, '#f0c451'); A(c, 4, 6, 6, 2, '#f0c451'); A(c, 6, 5, 2, 2, '#fff0a8');
    }),
    triforce: () => icon('triforce', 16, 14, (c) => {
      const tri = (ox, oy, s) => { for (let y = 0; y < s; y++) A(c, ox - y, oy + y, 1 + 2 * y, 1, '#e8b83a'); };
      c.fillStyle = '#e8b83a'; c.beginPath(); c.moveTo(8, 0); c.lineTo(16, 14); c.lineTo(0, 14); c.closePath(); c.fill();
      c.fillStyle = '#1c2140'; c.beginPath(); c.moveTo(8, 4); c.lineTo(11.5, 9.5); c.lineTo(4.5, 9.5); c.closePath(); c.fill();
      A(c, 7, 1, 2, 2, '#fff3b0'); A(c, 2, 11, 4, 1, '#f7d26b'); A(c, 10, 11, 4, 1, '#c99128');
    }),
    bossHeart: () => icon('bossHeart', 18, 14, (c) => {
      c.fillStyle = '#ff3b4a'; c.beginPath(); c.arc(5, 5, 4.5, 0, 7); c.arc(13, 5, 4.5, 0, 7); c.fill();
      c.beginPath(); c.moveTo(1, 7); c.lineTo(17, 7); c.lineTo(9, 14); c.closePath(); c.fill();
      A(c, 3, 2, 3, 2, '#ffe2e6'); A(c, 11, 2, 2, 2, '#ff8d99'); A(c, 6, 9, 2, 3, '#c41f34');
    })
  };

  // ------------------------------------------------------------------
  // MULTI-LAYER PARALLAX VISTAS (4 layers: sky, clouds, far mountains, near hills)
  // ------------------------------------------------------------------
  Art.VISTA_H = 38;
  const vistaCache = {};
  const V = {
    field:     { sky: ['#1f6fd0', '#5fb4ea', '#a7ddf7'], sun: '#fff4c2', cloud: '#ffffff', cloudSh: '#bcd9ef', far: '#5b86c4', farHi: '#8fb6e0', mid: '#6a9e8a', midHi: '#8dc1a2', near: '#4d9a52', nearHi: '#76c268', extra: 'castle' },
    lake:      { sky: ['#2c6fa8', '#74b8d8', '#f3d9a6'], sun: '#ffe7aa', cloud: '#fff7e6', cloudSh: '#b4d3de', far: '#4d6f9a', farHi: '#7e9ec2', mid: '#3f8b7c', midHi: '#6fb29c', near: '#3b8e4c', nearHi: '#66bd67', extra: 'island' },
    mountain:  { sky: ['#3468a8', '#79b2dc', '#cbe6f6'], sun: '#fff7e0', cloud: '#f5fbff', cloudSh: '#a9c8df', far: '#5e6f8c', farHi: '#a9bed6', mid: '#5c7896', midHi: '#9ab5cf', near: '#446d52', nearHi: '#6b9a70', extra: 'peaks' },
    snow:      { sky: ['#2c3c7c', '#6e7fc0', '#e9b9c6'], sun: '#ffe2d0', cloud: '#f2f0ff', cloudSh: '#9d9fd0', far: '#6b7bb0', farHi: '#e6eefc', mid: '#91a3c8', midHi: '#ffffff', near: '#a9bcd8', nearHi: '#ffffff', extra: 'peaks' },
    desert:    { sky: ['#c26a2c', '#f0a54a', '#fbe3a0'], sun: '#fff7cc', cloud: '#ffe9bd', cloudSh: '#d69652', far: '#b0713f', farHi: '#e8b071', mid: '#c98a47', midHi: '#f0bd72', near: '#d9a552', nearHi: '#f6cf80', extra: 'spires' },
    coast:     { sky: ['#1d7fb8', '#62c2e2', '#d6f2f2'], sun: '#fff8cc', cloud: '#ffffff', cloudSh: '#a8d8e8', far: '#3f87a8', farHi: '#6db0c8', mid: '#2f8ea8', midHi: '#7fd0e0', near: '#3f9a52', nearHi: '#6cc46b', extra: 'island' },
    graveyard: { sky: ['#1e2548', '#4b3d6b', '#c47a6b'], sun: '#ffd7a3', cloud: '#d8c3dd', cloudSh: '#7b6c98', far: '#3f3a5e', farHi: '#7d6f96', mid: '#3d4a52', midHi: '#64757d', near: '#2f4444', nearHi: '#526a63', extra: 'deadtrees' },
    volcano:   { sky: ['#180c1c', '#4d1a28', '#c94a1e'], sun: '#ffb347', cloud: '#6d2a33', cloudSh: '#2d0f16', far: '#3d2b3c', farHi: '#ad5a3f', mid: '#4a2f3e', midHi: '#e06b2c', near: '#39252f', nearHi: '#7a4a4d', extra: 'volcano' }
  };
  Art.getVista = function (biome) {
    if (vistaCache[biome]) return vistaCache[biome];
    const cfg = V[biome] || V.field;
    const H = Art.VISTA_H, W = 448;
    const farW = 640, nearW = 560;
    const rand = Z16.rng(Z16.hash(biome) + 99);

    // cloud sprite sheet: individual puffs drawn at runtime, no cache needed.

    // far layer (mountains / skyline)
    const far = document.createElement('canvas'); far.width = farW; far.height = H;
    const f = far.getContext('2d');
    f.fillStyle = cfg.far;
    let baseY = H - 6;
    if (cfg.extra === 'peaks') {
      // jagged high peaks
      f.beginPath(); f.moveTo(0, H); let x = 0;
      while (x < farW) { const w = 40 + rand() * 50, peak = 4 + rand() * (H - 12); f.lineTo(x, baseY); f.lineTo(x + w / 2, peak); f.lineTo(x + w, baseY); x += w; }
      f.lineTo(farW, H); f.closePath(); f.fill();
      // snow caps
      f.fillStyle = cfg.farHi; x = 0;
      while (x < farW) {
        const w = 40 + rand() * 50, peak = 4 + rand() * (H - 12);
        f.beginPath(); f.moveTo(x + w / 2 - 7, peak + 8); f.lineTo(x + w / 2, peak); f.lineTo(x + w / 2 + 7, peak + 8); f.lineTo(x + w / 2 + 2, peak + 6); f.lineTo(x + w / 2 - 2, peak + 9); f.closePath(); f.fill();
        x += w;
      }
    } else if (cfg.extra === 'spires') {
      f.beginPath(); f.moveTo(0, H);
      for (let i = 0; i < 9; i++) { const xx = 30 + i * 70 + rand() * 20, hgt = 8 + rand() * 16; f.lineTo(xx, baseY); f.lineTo(xx + 4, baseY - hgt); f.lineTo(xx + 14, baseY - hgt); f.lineTo(xx + 18, baseY); }
      f.lineTo(farW, H); f.closePath(); f.fill();
      f.fillStyle = cfg.farHi; for (let i = 0; i < 9; i++) f.fillRect(34 + i * 70, baseY - 5, 12, 5);
      // mesas
      f.fillStyle = cfg.mid; f.beginPath(); f.moveTo(0, H);
      for (let xx = 0; xx < farW; xx += 90) { const h2 = 5 + rand() * 6; f.lineTo(xx, H - h2); f.lineTo(xx + 12, H - h2); f.lineTo(xx + 20, H); }
      f.lineTo(farW, H); f.closePath(); f.fill();
    } else if (cfg.extra === 'volcano') {
      f.beginPath(); f.moveTo(0, H); f.lineTo(0, baseY);
      let x = 60; while (x < 260) { x += 30 + rand() * 20; f.lineTo(Math.min(x, 260), baseY); } 
      f.lineTo(260, 3); f.lineTo(310, 3); f.lineTo(320, baseY);
      while (x < farW) { x += 35 + rand() * 25; f.lineTo(x, baseY); }
      f.lineTo(farW, H); f.closePath(); f.fill();
      // lava veins
      f.fillStyle = cfg.farHi; f.fillRect(266, 4, 6, 3); f.fillRect(272, 6, 3, H - 8); f.fillRect(282, 10, 4, H - 10);
      f.fillStyle = '#ff7a1a'; f.fillRect(284, 12, 2, 9); f.fillRect(290, 20, 2, 7);
    } else {
      // rolling mountain ridges
      f.beginPath(); f.moveTo(0, H);
      let x = 0; f.lineTo(0, baseY);
      while (x < farW) { const w = 55 + rand() * 60, top = 6 + rand() * 14; f.quadraticCurveTo(x + w * 0.5, top, x + w, baseY); x += w; }
      f.lineTo(farW, H); f.closePath(); f.fill();
      // highlights
      f.fillStyle = cfg.farHi; x = 0;
      while (x < farW) { const w = 55 + rand() * 60, top = 6 + rand() * 14; f.beginPath(); f.moveTo(x, baseY); f.quadraticCurveTo(x + w * 0.5, top, x + w, baseY); f.quadraticCurveTo(x + w * 0.5, top + 5, x, baseY); f.fill(); x += w; }
      if (cfg.extra === 'castle') {
        // distant castle on a hill
        const cx = 320, by = baseY - 12;
        f.fillStyle = cfg.mid; f.beginPath(); f.moveTo(cx - 60, baseY); f.quadraticCurveTo(cx, by - 14, cx + 60, baseY); f.fill();
        f.fillStyle = '#5a5f8e'; f.fillRect(cx - 20, by - 12, 40, 22); f.fillRect(cx - 30, by - 20, 10, 30); f.fillRect(cx + 20, by - 20, 10, 30); f.fillRect(cx - 7, by - 30, 14, 22);
        f.fillStyle = '#8fa3d0'; f.fillRect(cx - 20, by - 12, 40, 2); f.fillRect(cx - 30, by - 20, 10, 2);
        f.fillStyle = '#e8b83a'; for (let i = -2; i <= 2; i++) f.fillRect(cx + i * 14 - 4, by - 21 + (i % 2 ? 0 : 3), 4, 3);
        f.fillStyle = '#3a4f86'; f.fillRect(cx - 25, by - 4, 3, 8); f.fillRect(cx + 22, by - 4, 3, 8);
        f.fillStyle = '#c9eaff'; f.fillRect(cx - 3, by - 27, 2, 4);
      } else if (cfg.extra === 'deadtrees') {
        f.fillStyle = cfg.mid;
        for (let i = 0; i < 6; i++) { const tx = 40 + i * 95; f.fillRect(tx, baseY - 15, 2, 12); f.fillRect(tx - 4, baseY - 14, 4, 1); f.fillRect(tx + 3, baseY - 12, 4, 1); }
      } else if (cfg.extra === 'island') {
        const ix = 365, iy = baseY;
        f.fillStyle = cfg.mid; f.beginPath(); f.moveTo(ix - 34, iy); f.quadraticCurveTo(ix - 8, iy - 16, ix, iy - 14); f.quadraticCurveTo(ix + 14, iy - 12, ix + 36, iy); f.fill();
        f.fillStyle = cfg.near; f.fillRect(ix - 4, iy - 20, 2, 8); f.fillRect(ix - 8, iy - 19, 6, 2); f.fillRect(ix + 2, iy - 18, 6, 2);
      }
    }
    // near layer (rolling hills / treeline)
    const near = document.createElement('canvas'); near.width = nearW; near.height = H;
    const n = near.getContext('2d');
    n.fillStyle = cfg.near;
    n.beginPath(); n.moveTo(0, H);
    let nx = 0; n.lineTo(0, H - 5 - rand() * 3);
    while (nx < nearW) { const w = 48 + rand() * 44, top = H - 12 - rand() * 9; n.quadraticCurveTo(nx + w * 0.5, top, nx + w, H - 5 - rand() * 3); nx += w; }
    n.lineTo(nearW, H); n.closePath(); n.fill();
    n.fillStyle = cfg.nearHi;
    for (let i = 0; i < 30; i++) { const bx = rand() * nearW, by = H - 6 - rand() * 6; n.fillRect(bx, by, 3 + rand() * 3, 1); }
    if (biome === 'field' || biome === 'lake' || biome === 'coast') {
      // treeline bumps
      n.fillStyle = cfg.nearHi;
      for (let i = 0; i < 14; i++) {
        const tx = 20 + i * 40 + rand() * 12, ty = H - 8 - rand() * 3;
        n.beginPath(); n.arc(tx, ty, 4 + rand() * 2, Math.PI, 0); n.fill();
        n.fillRect(tx - 1, ty, 2, 5);
      }
    }
    const obj = { cfg, far, near, farW, nearW, H };
    vistaCache[biome] = obj; return obj;
  };

  function drawCloud(ctx, cx, cy, s, col, sh) {
    ctx.fillStyle = sh || '#bcd9ef';
    ctx.beginPath(); ctx.arc(cx - 10 * s, cy + 2, 8 * s, 0, 7); ctx.arc(cx + 4 * s, cy + 1, 11 * s, 0, 7); ctx.arc(cx + 18 * s, cy + 3, 7 * s, 0, 7); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx - 12 * s, cy - 2, 7 * s, 0, 7); ctx.arc(cx - 1 * s, cy - 7 * s, 9 * s, 0, 7); ctx.arc(cx + 12 * s, cy - 3 * s, 8 * s, 0, 7); ctx.fill();
    ctx.fillRect(cx - 14 * s, cy - 2 * s, 30 * s, 4 * s);
  }

  Art.drawVista = function (ctx, biome, t, px, y0, h) {
    const v = Art.getVista(biome);
    const cfg = v.cfg, H = v.H;
    // sky gradient
    const g = ctx.createLinearGradient(0, y0, 0, y0 + H);
    g.addColorStop(0, cfg.sky[0]); g.addColorStop(0.55, cfg.sky[1]); g.addColorStop(1, cfg.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, y0, Z16.W, H);
    // sun / moon
    const sunX = 350 - (px - 224) * 0.02, sunY = y0 + 9;
    ctx.fillStyle = cfg.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 10, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(sunX - 2, sunY - 2, 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(sunX, sunY, 15, 0, 7); ctx.fill();
    // clouds (slow drift + parallax)
    const scale = v.farW / 448;
    const cloudArr = [[60, 8, 1.0], [180, 5, 0.75], [300, 11, 1.1], [410, 6, 0.8], [520, 9, 0.9], [640, 4, 0.7]];
    for (const [bx, by, s] of cloudArr) {
      let cx = ((bx + t * 3.5 - (px - 224) * 0.06) % 760 + 760) % 760 - 80;
      drawCloud(ctx, cx, y0 + by, s * 0.72, cfg.cloud, cfg.cloudSh);
    }
    // far layer
    const farOff = 16 + (px - 224) * 0.10;
    ctx.drawImage(v.far, Math.round(Z16.clamp(-farOff, -80, 0)), y0 + H - H);
    // near layer
    const nearOff = 8 + (px - 224) * 0.22;
    ctx.drawImage(v.near, Math.round(Z16.clamp(-nearOff, -60, 0)), y0);
    // soft haze band
    const hz = ctx.createLinearGradient(0, y0 + H - 15, 0, y0 + H);
    hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, 'rgba(255,255,255,0.22)');
    ctx.fillStyle = hz; ctx.fillRect(0, y0 + H - 15, Z16.W, 15);
  };
})();
