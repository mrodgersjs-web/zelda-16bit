/* objects.js - large world props & architecture drawn as layered pixel art */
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
  function pxEllipse(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      c.fillRect((cx - w) | 0, (cy + dy) | 0, 2 * w + 1, 1);
    }
  }
  function poly(c, pts, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fill();
  }
  const G = '#1c522e', G2 = '#2e8044', G3 = '#49a55c', G4 = '#7acb70', G5 = '#a8e08d';
  const W = '#96653c', Wd = '#593720', Wl = '#c68d59', Wh = '#e2b27e';

  // leaf crown helper (crisp pixel blobs + highlights)
  function crown(c, cx, cy, R, pal) {
    pal = pal || [G, G2, G3, G4];
    pxCircle(c, cx, cy, R, pal[0]);
    pxCircle(c, cx - 2, cy - 2, R - 2, pal[1]);
    pxCircle(c, cx - 4, cy - 5, R - 4, pal[2]);
    pxCircle(c, cx - 5, cy - 7, Math.max(2, R - 6), pal[3]);
    pxCircle(c, cx + R - 6, cy + 3, Math.max(2, R - 6), pal[1]);
    pxCircle(c, cx - R + 4, cy + 5, Math.max(2, R - 5), pal[1]);
    pxCircle(c, cx + 3, cy + 1, 2, pal[2]);
  }

  const OS = {}; // object specs: fn(c, w, h), w, h, hx, hy, hw, hh (hitbox rel to canvas top-left), soft (draw shadow), ysort
  const objCache = {};
  Art.defineObject = function (name, spec) { OS[name] = spec; };
  Art.object = function (name) {
    if (objCache[name]) return objCache[name];
    const spec = OS[name]; if (!spec) return Art.object('bush');
    const cv = document.createElement('canvas'); cv.width = spec.w; cv.height = spec.h;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    spec.fn(c, spec.w, spec.h);
    const o = { canvas: cv, w: spec.w, h: spec.h, hx: spec.hx !== undefined ? spec.hx : 0, hy: spec.hy !== undefined ? spec.hy : spec.h - 12, hw: spec.hw || spec.w, hh: spec.hh || 12, soft: spec.soft !== false, kind: spec.kind || 'prop' };
    objCache[name] = o; return o;
  };

  // ---- TREES ----
  function drawBroad(leavesPal, trunkCol, w, h) {
    return (c) => {
      const cx = w >> 1;
      // shadowed trunk
      A(c, cx - 4, h - 16, 8, 15, Wd); A(c, cx - 3, h - 16, 6, 15, trunkCol || W); A(c, cx - 3, h - 16, 2, 15, Wl);
      A(c, cx - 7, h - 3, 14, 3, Wd); A(c, cx - 5, h - 3, 5, 2, trunkCol || W); A(c, cx + 2, h - 2, 4, 1, Wd);
      A(c, cx - 1, h - 12, 2, 3, Wd);
      // canopy (behind top of trunk)
      const topR = Math.min(cx - 1, 13);
      crown(c, cx, 16, topR, leavesPal);
      crown(c, cx - 7, 14, topR - 4, leavesPal);
      crown(c, cx + 6, 13, topR - 5, leavesPal);
      crown(c, cx, 23, topR - 2, leavesPal);
      // leaf dither
      c.fillStyle = leavesPal[3];
      for (let i = 0; i < 12; i++) { const x = (cx - topR + ((i * 7) % (2 * topR - 4))), y = 4 + ((i * 5) % 14); c.fillRect(x, y, 1, 1); }
      c.fillStyle = leavesPal[0];
      for (let i = 0; i < 10; i++) { const x = (cx - topR + ((i * 9) % (2 * topR - 2))), y = 20 + ((i * 3) % 8); c.fillRect(x, y, 1, 1); }
    };
  }
  const PAL_GREEN = [G, G2, G3, G4];
  const PAL_DEEP = ['#154a2a', '#226437', '#2f8044', '#4fa55e'];
  const PAL_AUT = ['#5a2f1d', '#9c4623', '#d2702d', '#f0a04b'];
  const PAL_PINE = ['#103a2c', '#1b563e', '#2a7350', '#41916a'];
  Art.defineObject('treeA', { w: 34, h: 46, hx: 10, hy: 36, hw: 14, hh: 10, fn: drawBroad(PAL_GREEN, W, 34, 46) });
  Art.defineObject('treeB', { w: 30, h: 42, hx: 8, hy: 32, hw: 14, hh: 10, fn: drawBroad(PAL_GREEN, W, 30, 42) });
  Art.defineObject('treeC', { w: 26, h: 38, hx: 6, hy: 28, hw: 14, hh: 10, fn: drawBroad(PAL_DEEP, W, 26, 38) });
  Art.defineObject('treeAut', { w: 32, h: 44, hx: 9, hy: 34, hw: 14, hh: 10, fn: drawBroad(PAL_AUT, W, 32, 44) });
  Art.defineObject('oak', { w: 40, h: 54, hx: 12, hy: 42, hw: 16, hh: 12, fn: (c, w, h) => {
    const cx = w >> 1;
    A(c, cx - 6, h - 22, 12, 22, Wd); A(c, cx - 5, h - 22, 10, 22, W); A(c, cx - 5, h - 22, 3, 22, Wl);
    A(c, cx - 6, h - 22, 10, 1, Wd); A(c, cx - 2, h - 30, 4, 10, Wd);
    A(c, cx - 10, h - 3, 20, 3, Wd); A(c, cx - 8, h - 3, 7, 2, W); A(c, cx + 2, h - 2, 6, 1, Wd);
    crown(c, cx, 18, 17, PAL_GREEN); crown(c, cx - 10, 16, 10, PAL_GREEN); crown(c, cx + 9, 15, 10, PAL_GREEN);
    crown(c, cx, 27, 13, PAL_GREEN);
    c.fillStyle = G4; for (let i = 0; i < 18; i++) c.fillRect(cx - 14 + ((i * 7) % 28), 5 + ((i * 4) % 14), 1, 1);
  } });
  function needleTier(c, cx, y, half, col, colHi) {
    for (let dy = 0; dy < 9; dy++) {
      const w = Math.max(1, Math.round((half) * (dy + 1) / 9));
      A(c, cx - w, y + dy, 2 * w + 1, 1, col);
      A(c, cx - w, y + dy, Math.max(1, Math.floor(w * 0.6)), 1, colHi);
    }
  }
  Art.defineObject('pine', { w: 26, h: 44, hx: 8, hy: 34, hw: 10, hh: 10, fn: (c, w, h) => {
    const cx = w >> 1;
    A(c, cx - 2, h - 9, 4, 9, Wd); A(c, cx - 1, h - 9, 2, 8, W);
    for (let i = 0; i < 4; i++) needleTier(c, cx + (i % 2 ? 1 : -1), 2 + i * 8, 6 + i * 2, PAL_PINE[1], PAL_PINE[2]);
    c.fillStyle = PAL_PINE[3]; c.fillRect(cx - 3, 4, 2, 2); c.fillRect(cx - 6, 14, 3, 2); c.fillRect(cx - 8, 24, 3, 2);
    c.fillStyle = PAL_PINE[0]; c.fillRect(cx + 4, 6, 2, 2); c.fillRect(cx + 7, 16, 2, 2);
  } });
  Art.defineObject('snowPine', { w: 26, h: 46, hx: 8, hy: 36, hw: 10, hh: 10, fn: (c, w, h) => {
    const cx = w >> 1;
    A(c, cx - 2, h - 9, 4, 9, Wd); A(c, cx - 1, h - 9, 2, 8, W);
    for (let i = 0; i < 4; i++) {
      needleTier(c, cx + (i % 2 ? 1 : -1), 2 + i * 8, 6 + i * 2, PAL_PINE[1], PAL_PINE[2]);
      A(c, cx - 5 - i, 4 + i * 8, 7 + i, 2, '#f2f9ff'); A(c, cx - 2 - i, 3 + i * 8, 4 + i, 1, '#ffffff'); A(c, cx + 2 + i, 3 + i * 8, 3, 1, '#d8eaf8');
    }
  } });
  Art.defineObject('deadTree', { w: 30, h: 40, hx: 10, hy: 30, hw: 10, hh: 10, fn: (c, w, h) => {
    const cx = w >> 1, B = '#4b4347', Bl = '#807478', Bd = '#302a2e';
    A(c, cx - 2, 12, 5, h - 12, Bd); A(c, cx - 1, 12, 3, h - 12, B); A(c, cx - 1, 12, 1, h - 12, Bl);
    A(c, cx - 6, h - 2, 12, 2, Bd); A(c, cx - 4, h - 2, 5, 1, B);
    // twisting branches
    A(c, cx + 2, 16, 8, 2, B); A(c, cx + 8, 12, 2, 4, B); A(c, cx + 9, 8, 2, 5, Bl);
    A(c, cx - 6, 20, 6, 2, B); A(c, cx - 8, 14, 2, 7, B); A(c, cx - 10, 11, 2, 4, Bl);
    A(c, cx + 1, 6, 2, 9, Bd); A(c, cx, 4, 4, 2, B); A(c, cx - 3, 8, 3, 1, B);
    A(c, cx - 2, 26, 4, 2, Bd); A(c, cx + 2, 22, 4, 1, Bd);
  } });
  Art.defineObject('palm', { w: 32, h: 48, hx: 10, hy: 38, hw: 12, hh: 10, soft: false, fn: (c, w, h) => {
    const cx = w >> 1;
    for (let y = 10; y < h; y++) { const off = Math.round(Math.sin((y - 10) / 12) * 3); A(c, cx - 2 + off, y, 4, 1, y % 4 === 0 ? Wl : W); A(c, cx + 1 + off, y, 1, 1, Wd); }
    const topX = cx - 3 + Math.round(Math.sin(1.2) * 3), topY = 10;
    const fr = [[-13, -2], [-9, -7], [-2, -9], [7, -8], [12, -3], [-11, 3], [10, 4], [-3, -11]];
    for (const [dx, dy] of fr) {
      for (let i = 0; i < 9; i++) { const x = topX + Math.round(dx * i / 9) - Math.round(dy * i * i / 110), y = topY + Math.round(dy * i / 9) + Math.round(i * i / 10 * (dy >= 0 ? -1 : 1) * 0.5); A(c, x, y, 2, 2, i > 5 ? G3 : G2); if (i % 3 === 0) A(c, x, y, 1, 1, G4); }
    }
    A(c, topX, topY, 4, 4, '#8a6a3f'); A(c, topX, topY, 2, 2, '#c9a25b');
  } });

  // ---- SMALL PROPS ----
  Art.defineObject('bush', { w: 20, h: 16, hx: 3, hy: 6, hw: 14, hh: 10, fn: (c, w, h) => {
    pxCircle(c, 10, 9, 8, PAL_DEEP[0]); pxCircle(c, 9, 8, 7, PAL_GREEN[1]); pxCircle(c, 7, 6, 4, PAL_GREEN[2]); pxCircle(c, 6, 5, 2, PAL_GREEN[3]);
    c.fillStyle = PAL_GREEN[3]; c.fillRect(14, 8, 1, 1); c.fillRect(12, 11, 2, 1); c.fillRect(4, 11, 1, 1);
  } });
  Art.defineObject('bushFlower', { w: 22, h: 18, hx: 3, hy: 8, hw: 16, hh: 10, fn: (c, w, h) => {
    pxCircle(c, 11, 10, 8, PAL_DEEP[0]); pxCircle(c, 10, 9, 7, PAL_GREEN[1]); pxCircle(c, 8, 7, 4, PAL_GREEN[2]); pxCircle(c, 7, 6, 2, PAL_GREEN[3]);
    for (const [x, y] of [[5, 6], [13, 7], [10, 12]]) { A(c, x, y, 2, 2, '#ff9fb0'); A(c, x, y, 1, 1, '#ffd9e2'); A(c, x + 1, y + 1, 1, 1, '#e0576f'); }
  } });
  Art.defineObject('rockS', { w: 16, h: 12, hx: 1, hy: 3, hw: 14, hh: 9, fn: (c, w, h) => {
    A(c, 2, 2, 12, 7, '#6d665f'); A(c, 3, 1, 9, 2, '#978c82'); A(c, 4, 2, 5, 2, '#b9ad9f'); A(c, 2, 8, 12, 2, '#4a4540'); A(c, 10, 4, 3, 3, '#544e48');
  } });
  Art.defineObject('rockL', { w: 24, h: 20, hx: 1, hy: 6, hw: 22, hh: 13, fn: (c, w, h) => {
    A(c, 2, 5, 20, 13, '#6d665f'); A(c, 3, 2, 16, 5, '#91857a'); A(c, 4, 2, 10, 2, '#bca998'); A(c, 2, 15, 20, 3, '#48433d'); A(c, 14, 7, 4, 6, '#544d47');
    A(c, 6, 10, 3, 2, '#857a6f'); A(c, 17, 3, 4, 2, '#a59887');
  } });
  Art.defineObject('cactus', { w: 20, h: 30, hx: 5, hy: 18, hw: 10, hh: 11, fn: (c, w, h) => {
    A(c, 8, 4, 5, 25, '#2c6c3c'); A(c, 8, 4, 2, 25, '#4d9a5b'); A(c, 11, 4, 2, 25, '#1f5230'); A(c, 8, 4, 5, 1, '#6cb879');
    A(c, 2, 12, 5, 5, '#2c6c3c'); A(c, 3, 8, 3, 6, '#3d8350'); A(c, 3, 8, 1, 6, '#5fb06c');
    A(c, 13, 16, 5, 5, '#2c6c3c'); A(c, 14, 11, 3, 7, '#3d8350'); A(c, 16, 11, 1, 7, '#1f5230');
    A(c, 10, 2, 2, 2, '#ff8fb0'); A(c, 9, 3, 1, 1, '#ffc2d4');
    c.fillStyle = '#d9e6a8'; c.fillRect(7, 8, 1, 1); c.fillRect(7, 14, 1, 1); c.fillRect(13, 9, 1, 1); c.fillRect(13, 20, 1, 1); c.fillRect(2, 13, 1, 1); c.fillRect(17, 17, 1, 1);
  } });
  Art.defineObject('cactusFlower', { w: 20, h: 30, hx: 5, hy: 18, hw: 10, hh: 11, fn: (c, w, h) => {
    Art.object('cactus').canvas && 0;
    A(c, 8, 38, 0, 0, '#000');
  } });
  Art.defineObject('mushroom', { w: 16, h: 16, hx: 4, hy: 8, hw: 8, hh: 7, soft: false, fn: (c, w, h) => {
    A(c, 7, 8, 3, 7, '#e6dcc8'); A(c, 8, 8, 1, 7, '#b7a98d');
    pxEllipse(c, 8, 6, 6, 4, '#5b2f85'); pxEllipse(c, 7, 5, 4, 3, '#8d4fc4'); A(c, 5, 3, 2, 2, '#d9a6f7'); A(c, 11, 5, 2, 2, '#f5d5ff'); A(c, 9, 7, 1, 1, '#8d4fc4');
  } });
  Art.defineObject('lilypad', { w: 16, h: 12, hx: 0, hy: 0, hw: 0, hh: 0, soft: false, kind: 'decor', fn: (c, w, h) => {
    pxEllipse(c, 8, 7, 6, 4, '#2c7a48'); pxEllipse(c, 7, 6, 4, 3, '#49a55c'); A(c, 10, 7, 4, 2, '#2c7a48');
    A(c, 5, 4, 3, 2, '#ffd9e2'); A(c, 7, 5, 1, 1, '#f0b23a');
  } });
  Art.defineObject('sign', { w: 18, h: 18, hx: 3, hy: 10, hw: 12, hh: 7, fn: (c, w, h) => {
    A(c, 8, 8, 3, 10, Wd); A(c, 9, 8, 1, 10, W);
    A(c, 1, 2, 16, 8, Wd); A(c, 2, 3, 14, 6, '#c99a5e'); A(c, 2, 3, 14, 1, '#e8c389');
    A(c, 4, 5, 6, 1, '#6d4526'); A(c, 4, 7, 9, 1, '#8a5c36'); A(c, 12, 5, 2, 1, '#6d4526');
  } });
  Art.defineObject('lamp', { w: 12, h: 28, hx: 3, hy: 20, hw: 6, hh: 7, fn: (c, w, h) => {
    A(c, 5, 6, 2, 22, '#3f4353'); A(c, 4, 26, 4, 2, '#2a2d3a'); A(c, 5, 6, 1, 22, '#5c6175');
    A(c, 3, 0, 6, 6, '#3f4353'); A(c, 4, 1, 4, 4, '#ffe27a'); A(c, 5, 2, 2, 2, '#fff8d4');
    A(c, 2, 4, 8, 1, '#9aa2b8');
  } });
  Art.defineObject('barrel', { w: 14, h: 18, hx: 1, hy: 6, hw: 12, hh: 11, fn: (c, w, h) => {
    A(c, 1, 3, 12, 14, Wd); A(c, 2, 3, 10, 14, W); A(c, 3, 3, 3, 14, Wl); A(c, 1, 6, 12, 2, '#9aa2b8'); A(c, 1, 12, 12, 2, '#9aa2b8'); A(c, 2, 2, 10, 2, '#c99a5e');
  } });
  Art.defineObject('pot', { w: 12, h: 14, hx: 1, hy: 4, hw: 10, hh: 9, fn: (c, w, h) => {
    pxEllipse(c, 6, 8, 5, 5, '#7d4a2c'); pxEllipse(c, 5, 7, 4, 4, '#b5734a'); pxCircle(c, 4, 6, 2, '#d99364');
    A(c, 2, 2, 8, 2, '#5e3822'); A(c, 3, 2, 6, 1, '#e0b58a'); A(c, 4, 3, 4, 1, '#2f1b10');
  } });
  Art.defineObject('hay', { w: 22, h: 16, hx: 1, hy: 5, hw: 20, hh: 10, fn: (c, w, h) => {
    A(c, 1, 4, 20, 11, '#b98d3a'); A(c, 2, 3, 18, 4, '#dfb352'); A(c, 2, 10, 18, 4, '#9c742c');
    for (let x = 3; x < 20; x += 4) A(c, x, 4, 1, 10, '#d2a344');
    A(c, 1, 8, 20, 1, '#7d5c22'); A(c, 7, 1, 8, 1, '#e9c66a');
  } });
  Art.defineObject('tent', { w: 48, h: 44, hx: 4, hy: 26, hw: 40, hh: 16, fn: (c, w, h) => {
    poly(c, [[24, 2], [46, 40], [2, 40]], '#b3543a'); poly(c, [[24, 2], [14, 40], [2, 40]], '#d9744f'); poly(c, [[24, 2], [24, 40], [14, 40]], '#96412e');
    A(c, 24, 2, 1, 40, '#6d2c1f'); A(c, 18, 22, 12, 18, '#2b1720'); A(c, 20, 24, 8, 16, '#4f2731'); A(c, 23, 18, 2, 4, '#f1c368');
    for (let i = 0; i < 5; i++) A(c, 26 + i * 4, 8 + i * 6, 1, 4, '#f1c368');
  } });
  Art.defineObject('statueBroken', { w: 22, h: 24, hx: 2, hy: 10, hw: 18, hh: 13, fn: (c, w, h) => {
    A(c, 3, 16, 16, 7, '#73757f'); A(c, 4, 12, 11, 6, '#8b8e99'); A(c, 5, 12, 6, 2, '#b3b7c3'); A(c, 14, 14, 4, 3, '#5a5c67'); A(c, 8, 10, 4, 3, '#9a9da9');
  } });
  Art.defineObject('grassTuft', { w: 12, h: 10, hx: 0, hy: 0, hw: 0, hh: 0, soft: false, kind: 'decor', fn: (c) => {
    A(c, 2, 4, 1, 5, '#6fc25a'); A(c, 4, 2, 1, 7, '#8ade6c'); A(c, 6, 4, 1, 5, '#5fb352'); A(c, 8, 3, 1, 6, '#77c962');
  } });
  // ---- TOMBSTONES / GRAVEYARD ----
  Art.defineObject('tombA', { w: 16, h: 20, hx: 3, hy: 9, hw: 10, hh: 11, fn: (c) => {
    pxCircle(c, 8, 8, 6, '#5c616c'); A(c, 2, 8, 12, 11, '#5c616c'); A(c, 3, 7, 10, 11, '#868c99'); A(c, 4, 3, 5, 3, '#b6bcc9');
    A(c, 5, 9, 6, 1, '#4a4f5a'); A(c, 7, 10, 2, 5, '#4a4f5a'); A(c, 6, 12, 4, 1, '#4a4f5a'); A(c, 1, 19, 14, 1, '#3a3f48'); A(c, 11, 13, 2, 4, '#4a9a5c');
  } });
  Art.defineObject('tombB', { w: 16, h: 24, hx: 4, hy: 13, hw: 8, hh: 10, fn: (c) => {
    A(c, 6, 4, 4, 19, '#5c616c'); A(c, 7, 2, 2, 20, '#868c99'); A(c, 2, 8, 12, 4, '#5c616c'); A(c, 3, 8, 10, 2, '#868c99'); A(c, 7, 5, 1, 18, '#b6bcc9');
    A(c, 3, 23, 10, 1, '#3a3f48'); A(c, 5, 13, 4, 4, '#4a4f5a');
  } });
  Art.defineObject('tombC', { w: 14, h: 28, hx: 3, hy: 16, hw: 8, hh: 11, fn: (c) => {
    A(c, 4, 6, 6, 19, '#5c616c'); A(c, 5, 4, 4, 2, '#868c99'); A(c, 6, 2, 2, 2, '#b6bcc9'); A(c, 5, 7, 2, 16, '#868c99');
    A(c, 7, 9, 2, 1, '#3f4450'); A(c, 6, 11, 3, 1, '#3f4450'); A(c, 6, 15, 2, 4, '#3f4450'); A(c, 2, 26, 10, 2, '#3a3f48');
  } });

  // ---- COLUMNS / STATUES ----
  Art.defineObject('pillar', { w: 14, h: 42, hx: 2, hy: 20, hw: 10, hh: 21, fn: (c) => {
    A(c, 3, 6, 8, 30, '#767a86'); A(c, 3, 6, 2, 30, '#a6aab7'); A(c, 9, 6, 2, 30, '#5a5e6a'); A(c, 5, 6, 1, 30, '#8f93a0'); A(c, 7, 6, 1, 30, '#606470');
    A(c, 1, 2, 12, 4, '#8f93a0'); A(c, 1, 2, 12, 1, '#c2c6d1'); A(c, 1, 36, 12, 4, '#6c707c'); A(c, 2, 40, 10, 2, '#545861');
    A(c, 5, 12, 3, 2, '#3f8353'); A(c, 8, 22, 2, 4, '#4a975c'); A(c, 5, 28, 2, 1, '#4a975c');
  } });
  Art.defineObject('pillarBroken', { w: 14, h: 24, hx: 2, hy: 12, hw: 10, hh: 12, fn: (c) => {
    A(c, 3, 8, 8, 13, '#767a86'); A(c, 3, 8, 2, 13, '#a6aab7'); A(c, 9, 8, 2, 13, '#5a5e6a');
    poly(c, [[3, 8], [5, 3], [8, 6], [11, 4], [11, 8]], '#8f93a0'); A(c, 2, 20, 10, 3, '#5a5e6a'); A(c, 5, 11, 2, 6, '#4a975c');
  } });
  Art.defineObject('statue', { w: 28, h: 44, hx: 3, hy: 24, hw: 22, hh: 19, fn: (c) => {
    A(c, 2, 37, 24, 7, '#6c707c'); A(c, 3, 37, 22, 2, '#9ea2ae'); A(c, 4, 34, 20, 3, '#7c808c');
    A(c, 9, 14, 10, 20, '#7c808c'); A(c, 9, 14, 3, 20, '#a8acb8'); A(c, 16, 14, 3, 20, '#5a5e6a');
    poly(c, [[8, 16], [14, 4], [20, 16]], '#6c707c'); poly(c, [[10, 15], [14, 6], [14, 15]], '#8e929e');
    A(c, 12, 18, 4, 3, '#2f3440'); A(c, 13, 19, 1, 1, '#3fd2ff'); A(c, 14, 19, 1, 1, '#3fd2ff');
    A(c, 5, 22, 5, 12, '#8a8e9a'); A(c, 18, 22, 5, 12, '#6c707c'); A(c, 5, 22, 5, 2, '#b8bcc8');
    A(c, 13, 26, 2, 8, '#4a4e5a'); A(c, 8, 30, 12, 4, '#5a5e6a'); A(c, 6, 31, 2, 2, '#3fd2ff'); A(c, 20, 31, 2, 2, '#3fd2ff');
    c.fillStyle = '#3f8353'; c.fillRect(5, 34, 3, 3); c.fillRect(21, 40, 2, 2);
  } });
  Art.defineObject('dstatue', { w: 28, h: 48, hx: 3, hy: 28, hw: 22, hh: 20, fn: (c) => {
    A(c, 2, 40, 24, 8, '#2c3050'); A(c, 3, 40, 22, 2, '#555c8e'); A(c, 5, 36, 18, 4, '#3a4068');
    A(c, 9, 16, 10, 21, '#474d78'); A(c, 9, 16, 3, 21, '#7d85b6'); A(c, 16, 16, 3, 21, '#2a2f55');
    poly(c, [[7, 18], [14, 3], [21, 18]], '#3a3f66'); poly(c, [[9, 17], [14, 5], [14, 17]], '#5a6190'); A(c, 10, 6, 2, 6, '#9aa3d4'); A(c, 18, 6, 2, 6, '#6b73a2');
    A(c, 12, 20, 5, 3, '#121523'); A(c, 13, 21, 2, 1, '#ff6b3d'); A(c, 15, 21, 1, 1, '#ffb347');
    A(c, 4, 24, 6, 13, '#5c6391'); A(c, 18, 24, 6, 13, '#3d436b'); A(c, 4, 24, 6, 2, '#8b93c4'); A(c, 18, 24, 6, 2, '#8b93c4');
    A(c, 13, 28, 2, 9, '#232849'); A(c, 8, 32, 12, 4, '#3a4068'); A(c, 6, 33, 2, 2, '#ff6b3d'); A(c, 20, 33, 2, 2, '#ff6b3d');
  } });

  // ---- ARCH (DUNGEON PORTAL) ----
  Art.defineObject('arch', { w: 84, h: 76, hx: 4, hy: 52, hw: 76, hh: 22, fn: (c) => {
    A(c, 2, 16, 16, 58, '#5f6270'); A(c, 2, 16, 4, 58, '#a0a4b2'); A(c, 14, 16, 4, 58, '#3f4250'); A(c, 2, 16, 16, 3, '#9a9eac');
    A(c, 66, 16, 16, 58, '#5f6270'); A(c, 66, 16, 4, 58, '#a0a4b2'); A(c, 78, 16, 4, 58, '#3f4250'); A(c, 66, 16, 16, 3, '#9a9eac');
    for (let y = 24; y < 72; y += 12) { A(c, 2, y, 16, 1, '#3f4250'); A(c, 66, y, 16, 1, '#3f4250'); }
    poly(c, [[18, 30], [30, 8], [54, 8], [66, 30]], '#6b6e7d');
    poly(c, [[22, 30], [34, 14], [50, 14], [62, 30]], '#5a5d6b');
    A(c, 30, 8, 24, 2, '#a7abb9'); A(c, 33, 10, 18, 1, '#c4c8d5');
    pxCircle(c, 42, 24, 8, '#3e6f66'); pxCircle(c, 42, 24, 6, '#5fa596'); pxCircle(c, 42, 24, 3, '#2c4f4a');
    A(c, 40, 22, 4, 2, '#9fe6d2'); A(c, 41, 21, 2, 4, '#9fe6d2'); A(c, 41, 22, 2, 2, '#33ffc8');
    A(c, 22, 30, 40, 40, '#141830'); A(c, 24, 32, 36, 36, '#1d2342'); A(c, 26, 36, 32, 30, '#2a3358');
    for (let i = 0; i < 6; i++) A(c, 28 + i * 5, 44 + i * 2, 3, 1, '#5d6fa8');
    A(c, 30, 46, 4, 1, '#a7c9f0'); A(c, 46, 52, 5, 1, '#7fb0e6'); A(c, 34, 58, 3, 1, '#9cc7f2');
    A(c, 18, 69, 48, 7, '#4f5260'); A(c, 18, 69, 48, 2, '#8a8e9c'); A(c, 22, 72, 40, 4, '#3c3f4c'); A(c, 22, 72, 40, 1, '#6f7381'); A(c, 18, 74, 48, 2, '#2a2d38');
    c.fillStyle = '#3f8353'; c.fillRect(4, 18, 6, 3); c.fillRect(8, 24, 3, 8); c.fillRect(68, 16, 5, 2); c.fillRect(76, 28, 3, 9); c.fillRect(24, 30, 4, 2);
    c.fillStyle = '#6cc46b'; c.fillRect(5, 18, 2, 1); c.fillRect(69, 16, 2, 1);
  } });
  // ---- TREEHOUSES ----
  Art.defineObject('treehouse', { w: 64, h: 88, hx: 22, hy: 70, hw: 20, hh: 14, fn: (c) => {
    pxCircle(c, 14, 20, 12, PAL_DEEP[0]); pxCircle(c, 50, 18, 12, PAL_DEEP[0]); pxCircle(c, 32, 6, 14, PAL_DEEP[0]);
    pxCircle(c, 12, 18, 9, PAL_GREEN[1]); pxCircle(c, 52, 16, 9, PAL_GREEN[1]); pxCircle(c, 30, 5, 10, PAL_GREEN[2]); pxCircle(c, 26, 3, 5, PAL_GREEN[3]);
    c.fillStyle = PAL_GREEN[3]; c.fillRect(6, 16, 2, 2); c.fillRect(50, 13, 3, 2); c.fillRect(40, 4, 2, 2);
    A(c, 24, 44, 16, 42, Wd); A(c, 25, 44, 14, 42, W); A(c, 25, 44, 5, 42, Wl); A(c, 35, 44, 4, 42, '#744a2c');
    for (let y = 52; y < 84; y += 7) A(c, 28 + (y % 3), y, 4, 1, Wd);
    A(c, 16, 82, 32, 6, Wd); A(c, 18, 82, 12, 3, W); A(c, 36, 84, 12, 4, '#4a2d18');
    A(c, 27, 64, 12, 18, '#3a2416'); c.fillStyle = '#7a4e2a'; c.beginPath(); c.moveTo(29, 82); c.lineTo(29, 68); c.quadraticCurveTo(33, 64, 37, 68); c.lineTo(37, 82); c.closePath(); c.fill();
    A(c, 31, 65, 4, 2, '#95663c'); A(c, 31, 70, 4, 1, Wl); A(c, 36, 74, 2, 2, '#f1c368'); A(c, 27, 63, 12, 2, '#593720');
    A(c, 4, 42, 56, 5, Wd); A(c, 5, 42, 54, 2, Wl); A(c, 8, 46, 4, 6, Wd); A(c, 52, 46, 4, 6, Wd); A(c, 28, 47, 8, 3, Wd);
    A(c, 8, 22, 48, 20, Wd); A(c, 9, 22, 46, 19, W); A(c, 9, 22, 46, 3, Wl);
    for (let x = 15; x < 55; x += 8) A(c, x, 25, 1, 16, Wd);
    A(c, 9, 28, 46, 1, '#744a2c'); A(c, 9, 36, 46, 1, '#744a2c');
    for (const wx of [13, 39]) {
      A(c, wx - 1, 25, 14, 12, Wd); A(c, wx, 26, 12, 10, '#ffd96e'); A(c, wx, 26, 12, 3, '#fff3b8'); A(c, wx + 5, 26, 2, 10, Wd); A(c, wx, 30, 12, 1, Wd); A(c, wx + 1, 31, 4, 2, '#fff8d4');
    }
    poly(c, [[4, 26], [12, 12], [52, 12], [60, 26]], '#8a5b33'); poly(c, [[5, 25], [13, 13], [30, 13], [30, 25]], '#b27a46'); poly(c, [[8, 25], [16, 16], [28, 16], [28, 25]], '#d9a366');
    for (let x = 6; x < 60; x += 4) A(c, x, 24, 3, 2, '#6d4526');
    A(c, 12, 11, 42, 3, '#e2b97c'); A(c, 18, 10, 12, 1, '#f0cd98');
    A(c, 47, 4, 8, 10, '#6c707c'); A(c, 47, 4, 2, 10, '#9ea2ae'); A(c, 46, 3, 10, 2, '#4a4e5a'); A(c, 48, 0, 4, 3, '#c4c8d5');
    A(c, 54, 44, 2, 42, Wd); A(c, 58, 44, 2, 42, Wd); for (let y = 47; y < 86; y += 6) A(c, 54, y, 6, 2, Wl);
    A(c, 6, 40, 1, 5, Wd); A(c, 4, 44, 5, 7, '#593720'); A(c, 5, 45, 3, 5, '#ffe27a'); A(c, 6, 46, 1, 2, '#fff8d4');
    c.fillStyle = '#3f9450'; c.fillRect(10, 20, 3, 4); c.fillRect(52, 21, 3, 3); c.fillRect(24, 8, 2, 3);
    c.fillStyle = '#6cc46b'; c.fillRect(11, 20, 1, 2);
  } });
  Art.defineObject('treehouseB', { w: 58, h: 78, hx: 20, hy: 62, hw: 18, hh: 13, fn: (c) => {
    pxCircle(c, 12, 16, 11, PAL_DEEP[0]); pxCircle(c, 46, 15, 11, PAL_DEEP[0]); pxCircle(c, 29, 5, 13, PAL_DEEP[0]);
    pxCircle(c, 10, 14, 8, PAL_GREEN[1]); pxCircle(c, 48, 13, 8, PAL_GREEN[1]); pxCircle(c, 27, 4, 9, PAL_GREEN[2]); pxCircle(c, 23, 3, 4, PAL_GREEN[3]);
    A(c, 23, 38, 12, 38, Wd); A(c, 24, 38, 10, 38, W); A(c, 24, 38, 4, 38, Wl); A(c, 34, 38, 2, 38, '#744a2c');
    A(c, 15, 72, 28, 6, Wd); A(c, 17, 72, 10, 3, W); A(c, 34, 74, 10, 4, '#4a2d18');
    A(c, 26, 58, 10, 16, '#3a2416'); A(c, 27, 61, 8, 13, '#7a4e2a'); A(c, 27, 60, 8, 2, '#95663c'); A(c, 34, 66, 2, 2, '#f1c368');
    A(c, 5, 38, 48, 4, Wd); A(c, 6, 38, 46, 2, Wl); A(c, 8, 41, 3, 5, Wd); A(c, 47, 41, 3, 5, Wd);
    A(c, 9, 20, 40, 18, Wd); A(c, 10, 20, 38, 17, '#a9724a'); A(c, 10, 20, 38, 3, '#c98c58'); for (let x = 16; x < 48; x += 7) A(c, x, 23, 1, 14, '#6d4526');
    A(c, 22, 24, 12, 10, Wd); A(c, 23, 25, 10, 8, '#ffd96e'); A(c, 23, 25, 10, 2, '#fff3b8'); A(c, 27, 25, 2, 8, Wd);
    A(c, 36, 25, 8, 8, Wd); A(c, 37, 26, 6, 6, '#8fa3d0'); A(c, 39, 27, 2, 4, '#d9ecff');
    poly(c, [[4, 24], [11, 10], [48, 10], [54, 24]], '#7a4f2c'); poly(c, [[5, 23], [12, 11], [28, 11], [28, 23]], '#a06a3d'); poly(c, [[8, 23], [15, 14], [26, 14], [26, 23]], '#c98c58');
    for (let x = 6; x < 54; x += 4) A(c, x, 22, 3, 2, '#5c3a22'); A(c, 11, 9, 38, 2, '#d9a366');
    A(c, 42, 2, 7, 8, '#6c707c'); A(c, 42, 2, 2, 8, '#9ea2ae');
    A(c, 48, 40, 2, 36, Wd); A(c, 52, 40, 2, 36, Wd); for (let y = 43; y < 76; y += 6) A(c, 48, y, 6, 2, Wl);
  } });
  // ---- COTTAGES ----
  function cottage(style) {
    return (c, w, h) => {
      const wb = style === 1 ? '#e2cfa8' : style === 2 ? '#b9a98c' : '#d6b894';
      A(c, 6, 26, w - 12, 28, Wd); A(c, 7, 26, w - 14, 27, wb); A(c, 7, 26, w - 14, 3, '#f3e2c2');
      for (const x of [7, 15, w - 16, w - 8]) A(c, x, 26, 2, 27, '#6d4526');
      A(c, 7, 30, w - 14, 2, '#6d4526'); A(c, 7, 46, w - 14, 2, '#6d4526');
      A(c, 5, 50, w - 10, 8, '#7c7f8c'); A(c, 5, 50, w - 10, 2, '#a4a8b5');
      for (let x = 8; x < w - 8; x += 9) A(c, x, 53, 1, 5, '#555866'); A(c, 7, 48, w - 14, 1, '#555866');
      poly(c, [[0, 28], [9, 8], [w - 9, 8], [w, 28]], '#7d4e2a'); poly(c, [[1, 27], [10, 9], [w / 2, 9], [w / 2, 27]], '#a36a3a'); poly(c, [[4, 27], [12, 12], [w / 2 - 3, 12], [w / 2 - 3, 27]], '#cf9553');
      for (let x = 3; x < w - 3; x += 4) A(c, x, 26, 3, 2, '#5e3920');
      A(c, 9, 7, w - 18, 3, '#e2b97c'); A(c, 14, 6, 10, 1, '#f2d3a0');
      A(c, w - 16, 0, 9, 11, '#6c707c'); A(c, w - 16, 0, 3, 11, '#9ea2ae'); A(c, w - 17, 0, 11, 2, '#4a4e5a'); A(c, w - 14, 0, 5, 2, '#d7dbe2');
      const wx = style === 2 ? w - 22 : 10;
      A(c, wx - 1, 33, 14, 12, '#5c3a22'); A(c, wx, 34, 12, 10, '#ffd96e'); A(c, wx, 34, 12, 3, '#fff3b8'); A(c, wx + 5, 34, 2, 10, '#6d4526'); A(c, wx, 38, 12, 1, '#6d4526');
      A(c, wx - 1, 45, 14, 2, '#8a5b33'); A(c, wx, 46, 3, 2, '#ff9fb0'); A(c, wx + 5, 46, 3, 2, '#ffe86b');
      const dx = style === 2 ? 14 : w - 26;
      A(c, dx - 1, 36, 12, 16, '#3a2416'); A(c, dx, 38, 10, 14, '#8a5a30'); A(c, dx, 38, 10, 2, '#b07844'); A(c, dx + 7, 45, 2, 2, '#f1c368'); A(c, dx - 2, 52, 14, 2, '#8f929b');
      c.fillStyle = '#3f9450'; c.fillRect(7, 30, 3, 4); c.fillRect(w - 10, 29, 3, 4); c.fillStyle = '#6cc46b'; c.fillRect(8, 30, 1, 2);
    };
  }
  Art.defineObject('cottageA', { w: 48, h: 58, hx: 4, hy: 40, hw: 40, hh: 17, fn: cottage(1) });
  Art.defineObject('cottageB', { w: 44, h: 54, hx: 4, hy: 38, hw: 36, hh: 15, fn: cottage(2) });
  Art.defineObject('cottageC', { w: 50, h: 60, hx: 4, hy: 42, hw: 42, hh: 17, fn: cottage(3) });
  Art.defineObject('shop', { w: 56, h: 64, hx: 4, hy: 44, hw: 48, hh: 19, fn: (c) => {
    A(c, 6, 26, 44, 32, Wd); A(c, 7, 26, 42, 31, '#c9b28f'); A(c, 7, 26, 42, 3, '#e8d5b2');
    for (const x of [7, 20, 34, 45]) A(c, x, 26, 2, 31, '#6d4526');
    A(c, 4, 54, 48, 9, '#7c7f8c'); A(c, 4, 54, 48, 2, '#a4a8b5');
    poly(c, [[0, 28], [10, 6], [46, 6], [56, 28]], '#7d4e2a'); poly(c, [[1, 27], [11, 7], [28, 7], [28, 27]], '#a36a3a'); poly(c, [[4, 27], [13, 10], [26, 10], [26, 27]], '#cf9553');
    A(c, 10, 5, 36, 3, '#e2b97c');
    // striped awning
    for (let i = 0; i < 8; i++) A(c, 6 + i * 6, 30, 6, 7, i % 2 ? '#e8d5b2' : '#b33b3b');
    for (let i = 0; i < 8; i++) A(c, 6 + i * 6, 36 + (i % 2), 6, 2, i % 2 ? '#f3e2c8' : '#8f2c2c');
    // display window + goods
    A(c, 10, 40, 24, 12, '#4a2e1a'); A(c, 11, 41, 22, 10, '#ffe08a'); A(c, 13, 45, 5, 5, '#3fd47c'); A(c, 19, 44, 5, 6, '#ff7a5a'); A(c, 26, 46, 5, 4, '#7fb0e6');
    // door
    A(c, 38, 38, 12, 18, '#3a2416'); A(c, 39, 40, 10, 16, '#8a5a30'); A(c, 39, 40, 10, 2, '#b07844'); A(c, 46, 47, 2, 2, '#f1c368');
    // hanging sign
    A(c, 3, 30, 1, 6, '#3a2416'); A(c, 1, 36, 7, 8, '#6d4526'); A(c, 2, 37, 5, 6, '#e8b83a'); A(c, 3, 38, 3, 4, '#1c2140');
  } });
  Art.defineObject('well', { w: 28, h: 34, hx: 2, hy: 18, hw: 24, hh: 16, fn: (c) => {
    pxEllipse(c, 14, 26, 12, 7, '#5c6068'); pxEllipse(c, 14, 25, 10, 5, '#8c909b'); A(c, 6, 23, 16, 6, '#20335a'); A(c, 8, 24, 12, 4, '#3f7fb5'); A(c, 10, 25, 4, 1, '#9fe2ff');
    for (let x = 3; x < 26; x += 5) A(c, x, 25, 1, 8, '#4a4e58');
    A(c, 4, 8, 3, 20, Wd); A(c, 4, 8, 1, 20, Wl); A(c, 21, 8, 3, 20, Wd); A(c, 22, 8, 1, 20, Wl);
    poly(c, [[2, 10], [14, 2], [26, 10]], '#7d4e2a'); poly(c, [[3, 9], [14, 3], [14, 9]], '#a36a3a');
    A(c, 11, 9, 6, 3, Wd); A(c, 13, 7, 2, 9, '#d9a366'); A(c, 11, 22, 6, 5, '#6d4526'); A(c, 12, 23, 4, 4, '#c99a5e');
  } });
  Art.defineObject('windmill', { w: 40, h: 68, hx: 8, hy: 50, hw: 24, hh: 17, fn: (c) => {
    A(c, 12, 22, 16, 42, '#b7ab97'); A(c, 12, 22, 4, 42, '#e0d6c3'); A(c, 24, 22, 4, 42, '#8e8371');
    for (let y = 28; y < 64; y += 7) A(c, 12, y, 16, 1, '#8e8371');
    poly(c, [[8, 24], [20, 6], [32, 24]], '#8a5b33'); poly(c, [[9, 23], [20, 7], [20, 23]], '#b27a46');
    A(c, 12, 64, 16, 4, '#6c707c'); A(c, 12, 64, 16, 1, '#9ea2ae');
    A(c, 17, 52, 7, 12, '#3a2416'); A(c, 18, 54, 5, 10, '#8a5a30'); A(c, 22, 58, 1, 2, '#f1c368');
    A(c, 14, 34, 5, 6, '#3a2416'); A(c, 15, 35, 3, 4, '#ffd96e');
    pxCircle(c, 20, 18, 4, '#3a2416'); pxCircle(c, 20, 18, 2, '#e8b83a');
  } });
  Art.defineObject('fenceH', { w: 16, h: 12, hx: 0, hy: 4, hw: 16, hh: 8, fn: (c) => {
    A(c, 3, 1, 2, 10, Wd); A(c, 3, 1, 1, 10, Wl); A(c, 11, 1, 2, 10, Wd); A(c, 11, 1, 1, 10, Wl);
    A(c, 0, 4, 16, 2, W); A(c, 0, 4, 16, 1, Wl); A(c, 0, 8, 16, 2, Wd); A(c, 2, 8, 12, 1, W);
  } });
  Art.defineObject('fenceV', { w: 8, h: 16, hx: 1, hy: 0, hw: 6, hh: 16, fn: (c) => {
    A(c, 2, 0, 2, 16, Wd); A(c, 3, 0, 1, 16, Wl); A(c, 2, 4, 2, 8, '#a86a3a'); A(c, 0, 6, 8, 6, 'rgba(0,0,0,0)');
  } });
  Art.defineObject('stall', { w: 46, h: 42, hx: 2, hy: 26, hw: 42, hh: 15, fn: (c) => {
    A(c, 4, 20, 4, 20, Wd); A(c, 38, 20, 4, 20, Wd); A(c, 5, 12, 3, 10, Wl); A(c, 39, 12, 3, 10, Wl);
    for (let i = 0; i < 7; i++) A(c, 3 + i * 6, 4, 6, 10, i % 2 ? '#e8d5b2' : '#2b6a9e');
    for (let i = 0; i < 7; i++) A(c, 3 + i * 6, 13, 6, 2, i % 2 ? '#c9b08a' : '#1c4d78');
    A(c, 3, 2, 42, 3, '#6d4526'); A(c, 3, 2, 42, 1, Wl);
    A(c, 6, 26, 34, 12, Wd); A(c, 7, 27, 32, 10, '#c99a5e'); A(c, 7, 27, 32, 2, '#e8c389');
    for (let i = 0; i < 5; i++) { A(c, 9 + i * 6, 29, 4, 4, ['#d94a4a', '#3fd47c', '#f0c451', '#c68bff', '#ff8a5a'][i]); A(c, 10 + i * 6, 30, 1, 1, '#ffffff'); }
  } });
  Art.defineObject('castleGate', { w: 116, h: 84, hx: 2, hy: 56, hw: 112, hh: 27, fn: (c) => {
    const stone = '#8a8d9c', dk = '#565a69', hi = '#b8bccb', sh = '#656978';
    for (const tx of [0, 88]) {
      A(c, tx + 2, 16, 26, 66, stone); A(c, tx + 2, 16, 5, 66, hi); A(c, tx + 23, 16, 5, 66, sh);
      for (let y = 24; y < 82; y += 10) { A(c, tx + 2, y, 26, 1, dk); A(c, tx + 10 + ((y / 10) % 2) * 7, y - 9, 1, 9, dk); }
      // battlements
      for (let i = 0; i < 4; i++) A(c, tx + 2 + i * 7, 12, 4, 5, stone);
      for (let i = 0; i < 4; i++) A(c, tx + 2 + i * 7, 12, 2, 3, hi);
      // spire roof
      poly(c, [[tx + 0, 12], [tx + 15, 0], [tx + 30, 12]], '#2b4d86'); poly(c, [[tx + 1, 11], [tx + 15, 1], [tx + 15, 11]], '#3f6aac');
      A(c, tx + 14, 0, 3, 4, '#e8b83a'); A(c, tx + 15, -2, 1, 3, '#fff0a8');
      // window slits
      A(c, tx + 12, 34, 4, 10, '#232741'); A(c, tx + 13, 35, 2, 8, '#ffd96e'); A(c, tx + 13, 38, 2, 1, '#8a6a2a');
      A(c, tx + 13, 62, 3, 8, '#232741'); A(c, tx + 14, 63, 1, 6, '#ffd96e');
    }
    // central wall
    A(c, 28, 30, 60, 52, stone); A(c, 28, 30, 60, 4, hi); A(c, 28, 72, 60, 10, sh);
    for (let y = 40; y < 82; y += 10) A(c, 28, y, 60, 1, dk);
    for (let i = 0; i < 8; i++) A(c, 28 + i * 7 + 2, 24, 4, 7, stone);
    for (let i = 0; i < 8; i++) A(c, 28 + i * 7 + 2, 24, 2, 3, hi);
    // banners
    for (const bx of [33, 75]) {
      A(c, bx, 32, 10, 24, '#1f4f9e'); A(c, bx, 32, 10, 2, '#2f6fc4'); A(c, bx, 32, 2, 24, '#3f7fd4'); A(c, bx + 8, 32, 2, 24, '#163a7a');
      poly(c, [[bx, 56], [bx + 5, 60], [bx + 10, 56]], '#163a7a');
      poly(c, [[bx + 5, 39], [bx + 8, 47], [bx + 2, 47]], '#e8b83a'); A(c, bx + 4, 42, 2, 2, '#fff3b0');
    }
    // gate arch
    A(c, 43, 40, 30, 42, '#4a4e5d');
    c.fillStyle = '#232741'; c.beginPath(); c.moveTo(48, 82); c.lineTo(48, 54); c.quadraticCurveTo(58, 40, 68, 54); c.lineTo(68, 82); c.closePath(); c.fill();
    c.fillStyle = '#2f3653'; c.beginPath(); c.moveTo(50, 82); c.lineTo(50, 56); c.quadraticCurveTo(58, 45, 66, 56); c.lineTo(66, 82); c.closePath(); c.fill();
    // portcullis bars
    for (let x = 51; x < 67; x += 4) A(c, x, 56, 1, 26, '#8c909b');
    A(c, 50, 68, 16, 1, '#8c909b'); A(c, 50, 78, 16, 1, '#5a5e6b');
    // arch outline highlights
    c.strokeStyle = '#c4c8d6'; c.lineWidth = 2; c.beginPath(); c.moveTo(47, 82); c.lineTo(47, 54); c.quadraticCurveTo(58, 38, 69, 54); c.lineTo(69, 82); c.stroke();
    A(c, 56, 44, 4, 6, '#e8b83a'); A(c, 57, 46, 2, 3, '#fff0a8');
    // steps at gate
    A(c, 40, 80, 36, 4, '#5c606f'); A(c, 40, 80, 36, 1, '#999dac');
    c.fillStyle = '#3f8353'; c.fillRect(3, 70, 3, 5); c.fillRect(90, 76, 4, 3); c.fillRect(36, 32, 2, 4);
  } });

  Art.defineObject('churchRuin', { w: 72, h: 82, hx: 4, hy: 56, hw: 64, hh: 25, fn: (c) => {
    const st = '#6a6d7d', dk = '#414455', hi = '#9a9eb2', sh = '#525566';
    // nave
    A(c, 8, 34, 52, 46, st); A(c, 8, 34, 6, 46, hi); A(c, 54, 34, 6, 46, sh);
    for (let y = 42; y < 80; y += 9) A(c, 8, y, 52, 1, dk);
    // broken gable roof (left intact, right collapsed)
    poly(c, [[2, 34], [8, 26], [36, 4], [58, 26], [66, 34]], st); poly(c, [[6, 31], [36, 6], [36, 31]], '#7d8194'); poly(c, [[36, 6], [60, 26], [60, 31], [36, 31]], '#5c6072');
    A(c, 22, 18, 14, 2, hi); A(c, 28, 10, 5, 6, '#3f4354'); A(c, 48, 20, 8, 3, '#414455');
    // rose window
    pxCircle(c, 36, 38, 10, '#232741'); pxCircle(c, 36, 38, 8, '#7a4f9a');
    c.fillStyle = '#d9b0e6'; c.fillRect(34, 30, 4, 16); c.fillRect(28, 36, 16, 4); c.fillStyle = '#ffd96e'; c.fillRect(34, 36, 4, 4);
    pxCircle(c, 36, 38, 10, '#4a4e5e'); pxCircle(c, 36, 38, 9, '#232741');
    pxCircle(c, 36, 38, 8, '#7a4f9a'); A(c, 34, 31, 4, 14, '#c9a2e0'); A(c, 30, 36, 12, 4, '#c9a2e0'); A(c, 34, 35, 4, 4, '#ffe27a');
    c.fillStyle = '#232741'; c.fillRect(34, 30, 1, 16); c.fillRect(36, 30, 1, 16); c.fillRect(28, 38, 16, 1);
    // arched door
    A(c, 28, 54, 16, 26, '#232741'); c.fillStyle = '#3f4354'; c.beginPath(); c.moveTo(29, 80); c.lineTo(29, 60); c.quadraticCurveTo(36, 50, 43, 60); c.lineTo(43, 80); c.closePath(); c.fill();
    A(c, 31, 58, 10, 2, '#5c6072'); A(c, 35, 62, 2, 8, '#2c2f3d');
    // small lancet windows
    A(c, 13, 46, 5, 12, '#232741'); A(c, 14, 47, 3, 10, '#5f6fae'); A(c, 50, 46, 5, 12, '#232741'); A(c, 51, 47, 3, 10, '#3f4c78');
    A(c, 4, 78, 64, 4, '#4a4d5a'); A(c, 4, 78, 64, 1, '#7d8192');
    // ivy + moss
    c.fillStyle = '#3f8353'; c.fillRect(9, 40, 4, 7); c.fillRect(12, 47, 3, 8); c.fillRect(55, 36, 3, 10); c.fillRect(60, 50, 4, 6); c.fillRect(20, 70, 4, 5);
    c.fillStyle = '#6cc46b'; c.fillRect(10, 40, 2, 2); c.fillRect(56, 36, 1, 3);
  } });

  Art.defineObject('ruinsArch', { w: 46, h: 46, hx: 4, hy: 30, hw: 38, hh: 15, fn: (c) => {
    const st = '#b08a55', dk = '#7c5b35', hi = '#d9b47c', sh = '#93703f';
    A(c, 3, 12, 11, 32, st); A(c, 3, 12, 3, 32, hi); A(c, 11, 12, 3, 32, sh); A(c, 3, 12, 11, 3, hi);
    A(c, 32, 16, 11, 28, st); A(c, 32, 16, 3, 28, hi); A(c, 40, 16, 3, 28, sh); A(c, 32, 16, 11, 3, hi);
    poly(c, [[14, 16], [24, 4], [32, 12]], st); poly(c, [[16, 14], [24, 6], [24, 14]], hi); A(c, 24, 6, 8, 2, dk);
    A(c, 14, 18, 18, 3, '#2a1c26'); A(c, 16, 21, 14, 2, '#4a3040');
    for (let y = 22; y < 44; y += 8) { A(c, 3, y, 11, 1, dk); A(c, 32, y, 11, 1, dk); }
    c.fillStyle = '#3f8353'; c.fillRect(4, 30, 4, 4); c.fillRect(37, 40, 3, 4); c.fillStyle = '#6cc46b'; c.fillRect(5, 30, 1, 2);
    A(c, 1, 44, 44, 2, dk);
  } });

  Art.defineObject('bigTree', { w: 96, h: 108, hx: 20, hy: 78, hw: 56, hh: 26, fn: (c) => {
    // giant ancient tree with hollow doorway
    pxCircle(c, 22, 22, 20, PAL_DEEP[0]); pxCircle(c, 74, 20, 20, PAL_DEEP[0]); pxCircle(c, 48, 8, 26, PAL_DEEP[0]);
    pxCircle(c, 20, 18, 15, PAL_GREEN[1]); pxCircle(c, 76, 16, 15, PAL_GREEN[1]); pxCircle(c, 46, 6, 19, PAL_GREEN[2]);
    pxCircle(c, 36, 4, 10, PAL_GREEN[3]); pxCircle(c, 66, 12, 8, PAL_GREEN[3]);
    c.fillStyle = PAL_GREEN[3]; for (let i = 0; i < 16; i++) c.fillRect(12 + ((i * 11) % 70), 3 + ((i * 7) % 24), 2, 2);
    // trunk
    A(c, 28, 40, 40, 62, Wd); A(c, 30, 40, 36, 62, '#7c5231'); A(c, 30, 40, 10, 62, '#a57345'); A(c, 58, 40, 8, 62, '#593720');
    for (let y = 48; y < 100; y += 9) { A(c, 38 + (y % 4), y, 6, 2, Wd); A(c, 52, y + 3, 4, 2, '#593720'); }
    // roots
    A(c, 14, 98, 68, 8, Wd); A(c, 18, 98, 24, 4, '#7c5231'); A(c, 54, 100, 26, 6, '#4a2d18');
    // hollow doorway (arch)
    c.fillStyle = '#241830'; c.beginPath(); c.moveTo(36, 100); c.lineTo(36, 76); c.quadraticCurveTo(48, 62, 60, 76); c.lineTo(60, 100); c.closePath(); c.fill();
    c.fillStyle = '#3a2b4d'; c.beginPath(); c.moveTo(39, 100); c.lineTo(39, 78); c.quadraticCurveTo(48, 67, 57, 78); c.lineTo(57, 100); c.closePath(); c.fill();
    A(c, 43, 82, 10, 16, '#1d2438');
    c.strokeStyle = Wl; c.lineWidth = 3; c.beginPath(); c.moveTo(35, 100); c.lineTo(35, 76); c.quadraticCurveTo(48, 60, 61, 76); c.lineTo(61, 100); c.stroke();
    // runes
    c.fillStyle = '#5ff0d0'; c.fillRect(31, 74, 2, 5); c.fillRect(31, 82, 2, 3); c.fillRect(63, 74, 2, 5); c.fillRect(63, 84, 2, 4);
    // hanging vines
    c.fillStyle = '#2e8044'; c.fillRect(16, 28, 2, 16); c.fillRect(30, 24, 2, 12); c.fillRect(64, 26, 2, 18); c.fillRect(80, 30, 2, 12);
    c.fillStyle = '#6cc46b'; c.fillRect(16, 28, 1, 4); c.fillRect(64, 26, 1, 5);
  } });

  Art.defineObject('crystal', { w: 28, h: 44, hx: 4, hy: 30, hw: 20, hh: 13, fn: (c) => {
    poly(c, [[14, 2], [26, 14], [24, 38], [14, 44], [4, 38], [2, 14]], '#7f6fd6');
    poly(c, [[14, 2], [14, 26], [2, 14]], '#a99cf4'); poly(c, [[14, 2], [26, 14], [14, 24]], '#5c4cae');
    poly(c, [[2, 14], [14, 26], [4, 38]], '#6c5cc4'); poly(c, [[26, 14], [14, 26], [24, 38]], '#463a86');
    poly(c, [[4, 38], [14, 26], [14, 44]], '#8d7ee2'); poly(c, [[24, 38], [14, 26], [14, 44]], '#5a4bb0');
    A(c, 8, 12, 2, 10, '#d9d2ff'); A(c, 10, 8, 2, 6, '#f4f0ff');
    // sleeping princess silhouette inside
    A(c, 13, 20, 3, 8, '#f2c6b0'); A(c, 12, 22, 5, 2, '#e8d2a6'); A(c, 13, 28, 3, 6, '#f4f0ff'); A(c, 12, 31, 5, 3, '#fff7cc');
    A(c, 14, 24, 1, 1, '#6b4b3a'); A(c, 14, 20, 2, 2, '#e9c65c');
  } });

  Art.defineObject('chestClosed', { w: 20, h: 18, hx: 1, hy: 8, hw: 18, hh: 9, fn: (c) => {
    A(c, 1, 6, 18, 12, '#3f2616'); A(c, 2, 7, 16, 4, '#a2603a'); A(c, 2, 11, 16, 6, '#84472a'); A(c, 2, 7, 16, 1, '#d99a66');
    A(c, 4, 6, 2, 12, '#e8b83a'); A(c, 14, 6, 2, 12, '#e8b83a'); A(c, 8, 6, 4, 3, '#f0cd6c'); A(c, 9, 9, 2, 3, '#5c3a22'); A(c, 9, 10, 2, 1, '#fff0a8');
    A(c, 1, 17, 18, 1, '#2a180d'); A(c, 1, 6, 18, 1, '#2a180d');
  } });
  Art.defineObject('chestOpen', { w: 20, h: 24, hx: 1, hy: 10, hw: 18, hh: 13, fn: (c) => {
    A(c, 1, 10, 18, 12, '#3f2616'); A(c, 2, 11, 16, 10, '#84472a'); A(c, 2, 11, 16, 6, '#f2d27a'); A(c, 4, 12, 12, 4, '#fff7c4');
    A(c, 4, 10, 2, 12, '#e8b83a'); A(c, 14, 10, 2, 12, '#e8b83a'); A(c, 1, 12, 18, 1, '#f0cd6c');
    poly(c, [[2, 10], [3, 1], [17, 1], [18, 10]], '#a2603a'); poly(c, [[3, 9], [4, 2], [16, 2], [17, 9]], '#c47a4a'); A(c, 4, 2, 12, 2, '#e29f6c'); A(c, 8, 4, 4, 3, '#f0cd6c');
    A(c, 1, 22, 18, 1, '#2a180d'); c.fillStyle = 'rgba(255,244,180,0.35)'; c.beginPath(); c.moveTo(4, 10); c.lineTo(10, -2); c.lineTo(16, 10); c.closePath(); c.fill();
  } });
  Art.defineObject('torch', { w: 10, h: 22, hx: 3, hy: 14, hw: 4, hh: 8, soft: false, fn: (c) => {
    A(c, 4, 10, 2, 12, '#3a3c4c'); A(c, 4, 10, 1, 12, '#6c7190'); A(c, 3, 16, 4, 2, '#555a72'); A(c, 2, 20, 6, 2, '#2a2c3a');
    A(c, 3, 6, 4, 5, '#70452a'); A(c, 3, 6, 2, 5, '#a86a3f'); A(c, 4, 4, 2, 3, '#3f2818'); A(c, 4, 6, 2, 4, '#ff9a2c'); A(c, 4, 4, 2, 2, '#ffd95a');
  } });
  Art.defineObject('brazier', { w: 16, h: 18, hx: 2, hy: 8, hw: 12, hh: 10, soft: false, fn: (c) => {
    A(c, 3, 10, 2, 8, '#3a3c4c'); A(c, 11, 10, 2, 8, '#3a3c4c'); A(c, 1, 16, 14, 2, '#2a2c3a');
    pxEllipse(c, 8, 9, 6, 5, '#555a72'); pxEllipse(c, 8, 8, 5, 3, '#7c82a0'); A(c, 3, 7, 10, 2, '#ff8a24'); A(c, 5, 6, 6, 2, '#ffd24a'); A(c, 6, 4, 4, 3, '#ffb347'); A(c, 7, 3, 2, 2, '#ffe98d');
  } });
  Art.defineObject('dockPost', { w: 10, h: 18, hx: 2, hy: 8, hw: 6, hh: 10, fn: (c) => { A(c, 3, 2, 4, 16, Wd); A(c, 3, 2, 2, 16, W); A(c, 4, 0, 2, 3, '#d9a366'); A(c, 2, 10, 6, 2, '#c99a5e'); } });
  Art.defineObject('boat', { w: 44, h: 22, hx: 3, hy: 10, hw: 38, hh: 11, fn: (c) => {
    poly(c, [[2, 8], [42, 8], [36, 20], [8, 20]], '#8a5b33'); poly(c, [[3, 9], [41, 9], [38, 14], [6, 14]], '#b27a46'); A(c, 12, 12, 20, 2, '#d9a366');
    A(c, 4, 10, 2, 4, '#5c3a22'); A(c, 38, 10, 2, 4, '#5c3a22'); A(c, 20, 5, 4, 4, '#5c3a22'); A(c, 18, 2, 8, 2, '#7a4e2a');
  } });
  Art.defineObject('sandbags', { w: 28, h: 16, hx: 1, hy: 6, hw: 26, hh: 10, fn: (c) => {
    for (let i = 0; i < 3; i++) { pxEllipse(c, 5 + i * 9, 10, 5, 4, '#8f7448'); pxEllipse(c, 4 + i * 9, 9, 3, 2, '#c9a866'); }
    A(c, 4, 6, 20, 3, '#e0bf7c');
  } });
})();
