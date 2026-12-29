/* ui.js - title screen, file select, pause/inventory, Mode-7 world map, ending, game over */
(function () {
  const Z16 = window.Z16, Art = Z16.Art, World = Z16.World, Audio = Z16.Audio, Input = Z16.Input;
  const W = Z16.W, H = Z16.H, HUD_H = Z16.HUD_H;
  const UI = (Z16.UI = {});
  UI.state = 'title'; UI.sel = 0; UI.t = 0; UI.titleT = 0; UI.prevState = 'play';
  UI.set = function (s) {
    UI.state = s; UI.t = 0;
    if (s === 'title') { UI.titleT = 0; Audio.playMusic('title'); Audio.setAmbient('none'); }
    if (s === 'file') Audio.playMusic('title');
    if (s === 'ending') { Audio.playMusic('ending'); Audio.setAmbient('meadow'); }
    if (s === 'gameover') Audio.stopMusic();
  };

  function gradientText(ctx, str, cx, y, scale, cols, outline, shadow, alpha) {
    str = String(str).toUpperCase();
    const spacing = 1, adv = (5 + spacing) * scale;
    const w = str.length * adv - spacing * scale, h = 7 * scale;
    const x0 = Math.round(cx - w / 2), yy = Math.round(y);
    ctx.save(); if (alpha !== undefined) ctx.globalAlpha = alpha;
    if (shadow) Z16.drawText(ctx, str, x0 + scale, yy + scale, { scale, color: shadow, spacing });
    if (outline) Z16.drawText(ctx, str, x0, yy, { scale, color: outline, outline, spacing });
    if (w <= 0) { ctx.restore(); return w; }
    const tc = document.createElement('canvas'); tc.width = w + 2; tc.height = h + 2;
    const tx = tc.getContext('2d');
    Z16.drawText(tx, str, 1, 1, { scale, color: '#ffffff', spacing });
    tx.globalCompositeOperation = 'source-in';
    const gr = tx.createLinearGradient(0, 1, 0, 1 + h);
    gr.addColorStop(0, cols[0]); gr.addColorStop(0.35, cols[1]); gr.addColorStop(0.62, cols[1]); gr.addColorStop(0.66, cols[2]); gr.addColorStop(1, cols[3]);
    tx.fillStyle = gr; tx.fillRect(0, 0, tc.width, tc.height);
    tx.globalCompositeOperation = 'source-atop';
    tx.fillStyle = 'rgba(255,255,255,0.35)'; tx.fillRect(0, 1, tc.width, Math.max(1, scale));
    ctx.drawImage(tc, x0 - 1, yy - 1);
    ctx.restore();
    return w;
  }
  UI.gradientText = gradientText;

  function drawCloudSoft(ctx, cx, cy, s, col, colSh, alpha) {
    ctx.save(); ctx.globalAlpha = alpha === undefined ? 0.85 : alpha;
    ctx.fillStyle = colSh;
    ctx.beginPath(); ctx.ellipse(cx - 10 * s, cy + 2, 14 * s, 6 * s, 0, 0, 7); ctx.ellipse(cx + 6 * s, cy + 2, 18 * s, 7 * s, 0, 0, 7); ctx.ellipse(cx + 22 * s, cy + 3, 11 * s, 5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(cx - 14 * s, cy - 2, 10 * s, 6 * s, 0, 0, 7); ctx.ellipse(cx - 1 * s, cy - 7 * s, 13 * s, 8 * s, 0, 0, 7); ctx.ellipse(cx + 13 * s, cy - 3 * s, 11 * s, 6 * s, 0, 0, 7); ctx.fill();
    ctx.fillRect(cx - 16 * s, cy - 1 * s, 34 * s, 4 * s);
    ctx.restore();
  }

  // ---------- title scene strips (built once) ----------
  let titleStrips = null;
  function buildTitleStrips() {
    if (titleStrips) return titleStrips;
    const rnd = Z16.rng(424242);
    const mw = 640, mh = 74; const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh; const m = mc.getContext('2d');
    const m2w = 560, m2h = 88; const m2c = document.createElement('canvas'); m2c.width = m2w; m2c.height = m2h; const m2 = m2c.getContext('2d');
    m.fillStyle = '#3a366e'; m.beginPath(); m.moveTo(0, mh);
    let x = 0; const peaks = [];
    while (x < mw) { const w = 70 + rnd() * 80, pk = 12 + rnd() * 36; peaks.push([x, w, pk]); m.lineTo(x, mh - 10); m.lineTo(x + w * 0.45, mh - pk); m.lineTo(x + w * 0.55, mh - pk + 4); m.lineTo(x + w, mh - 10); x += w; }
    m.lineTo(mw, mh); m.closePath(); m.fill();
    for (const [px, w, pk] of peaks) {
      m.fillStyle = '#8c7fd0'; m.beginPath(); m.moveTo(px + w * 0.45, mh - pk); m.lineTo(px + w * 0.55, mh - pk + 4); m.lineTo(px + w * 0.62, mh - pk + 16); m.lineTo(px + w * 0.45, mh - pk + 13); m.closePath(); m.fill();
      m.fillStyle = '#e8c9e8'; m.beginPath(); m.moveTo(px + w * 0.45, mh - pk); m.lineTo(px + w * 0.5, mh - pk + 5); m.lineTo(px + w * 0.43, mh - pk + 8); m.closePath(); m.fill();
    }
    m2.fillStyle = '#221c44'; m2.beginPath(); m2.moveTo(0, m2h);
    let x2 = 0; m2.lineTo(0, 62);
    while (x2 < m2w) { const w = 90 + rnd() * 70, top = 42 + rnd() * 16; m2.quadraticCurveTo(x2 + w * 0.5, top, x2 + w, 58 + rnd() * 8); x2 += w; }
    m2.lineTo(m2w, m2h); m2.closePath(); m2.fill();
    const cx = 300, by = 54;
    m2.fillStyle = '#151232'; m2.beginPath(); m2.moveTo(cx - 64, 64); m2.quadraticCurveTo(cx, by - 14, cx + 64, 64); m2.fill();
    const tower = function (tx, tw, th) { m2.fillRect(tx, by - th, tw, th + 14); m2.beginPath(); m2.moveTo(tx - 3, by - th); m2.lineTo(tx + tw / 2, by - th - 12); m2.lineTo(tx + tw + 3, by - th); m2.closePath(); m2.fill(); };
    tower(cx - 22, 10, 34); tower(cx + 12, 10, 34); tower(cx - 5, 12, 46); m2.fillRect(cx - 30, by - 14, 36, 22); m2.fillRect(cx + 6, by - 14, 36, 22);
    m2.fillStyle = '#ffd95a'; m2.fillRect(cx - 2, by - 38, 2, 3); m2.fillRect(cx + 1, by - 38, 2, 3); m2.fillRect(cx - 19, by - 26, 2, 2); m2.fillRect(cx + 16, by - 26, 2, 2); m2.fillRect(cx - 16, by - 8, 2, 3); m2.fillRect(cx + 18, by - 8, 2, 3);
    m2.fillStyle = '#ff8a4a'; m2.fillRect(cx - 1, by - 50, 1, 4);
    m2.fillStyle = '#2f4f9e'; m2.fillRect(cx - 26, by - 12, 3, 9); m2.fillRect(cx + 24, by - 12, 3, 9);
    for (let i = 0; i < 26; i++) {
      const tx = i * 24 + rnd() * 12, ty = 62 + rnd() * 6;
      m2.beginPath(); m2.moveTo(tx, ty + 12); m2.lineTo(tx + 6, ty - 4 - rnd() * 5); m2.lineTo(tx + 12, ty + 12); m2.closePath(); m2.fill();
    }
    titleStrips = { mountains: mc, mtHeight: mh, near: m2c, nearHeight: m2h };
    return titleStrips;
  }

  // sword + crest emblem (cached)
  let crestCanvas = null;
  function buildCrest() {
    if (crestCanvas) return crestCanvas;
    const cw = 132, ch = 118; const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const cx = cw / 2;
    const A = function (x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); };
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const bx = cx + side * (26 + i * 9), by = 55 - i * 2, len = 22 - i * 3;
        c.fillStyle = i % 2 ? '#c99128' : '#e8b83a';
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + side * len, by - 8 - i * 2); c.lineTo(bx + side * len * 0.8, by + 6 - i * 2); c.closePath(); c.fill();
        c.fillStyle = '#fff0a8'; c.fillRect(bx + side * 2, by - 1, 3, 1);
      }
    }
    A(cx - 30, 32, 60, 66, '#1b2454'); A(cx - 28, 34, 56, 62, '#2d8a52'); A(cx - 26, 36, 4, 58, '#5fbf6c'); A(cx - 24, 34, 52, 3, '#8ade6c');
    A(cx - 32, 30, 64, 4, '#fff0a8'); A(cx - 32, 30, 4, 62, '#e8b83a'); A(cx + 28, 30, 4, 62, '#c99128'); A(cx - 26, 92, 52, 4, '#e8b83a'); A(cx - 18, 96, 36, 4, '#c99128'); A(cx - 10, 100, 20, 4, '#b27a20');
    const tri = function (ox, oy, s, col) { c.fillStyle = col; c.beginPath(); c.moveTo(ox, oy - s); c.lineTo(ox + s, oy + s); c.lineTo(ox - s, oy + s); c.closePath(); c.fill(); };
    tri(cx, 48, 10, '#ffe98d'); tri(cx - 11, 70, 10, '#ffd95a'); tri(cx + 11, 70, 10, '#ffc23a');
    tri(cx, 56, 5, '#2d8a52'); tri(cx - 9, 70, 4, '#375aa0'); tri(cx + 9, 70, 4, '#375aa0');
    A(cx - 1, 40, 2, 4, '#fffbe0');
    const bladeTop = 8, bladeBot = 76;
    for (let y = bladeTop; y < bladeBot; y++) {
      A(cx - 4, y, 1, 1, '#f6f9ff'); A(cx - 3, y, 2, 1, '#dbe6f4'); A(cx - 1, y, 2, 1, '#b7c8dc'); A(cx + 1, y, 2, 1, '#9bb0c8'); A(cx + 3, y, 1, 1, '#7589a3');
    }
    A(cx - 4, bladeTop, 9, 2, '#ffffff'); A(cx - 1, bladeTop, 2, 10, '#ffffff');
    for (let i = 0; i < 5; i++) A(cx - 4 + i, bladeBot + i, 9 - i * 2, 1, '#dbe6f4');
    A(cx - 18, 80, 36, 4, '#c99128'); A(cx - 18, 80, 36, 2, '#ffd95a'); A(cx - 18, 80, 2, 4, '#fff0a8'); A(cx + 16, 80, 2, 4, '#9a6a1e');
    A(cx - 6, 84, 12, 3, '#8a5a1e');
    A(cx - 4, 84, 8, 20, '#3a2416'); A(cx - 2, 84, 4, 20, '#6b4526'); for (let y = 88; y < 104; y += 4) A(cx - 4, y, 8, 2, '#e8b83a');
    A(cx - 6, 104, 12, 5, '#c99128'); A(cx - 6, 104, 12, 2, '#ffd95a'); A(cx - 1, 106, 2, 2, '#3fd2ff');
    A(cx - 1, 18, 2, 4, '#ffffff'); A(cx - 4, 22, 1, 1, '#ffffff'); A(cx + 2, 26, 1, 1, '#ffffff');
    crestCanvas = cv; return cv;
  }

  UI.renderTitle = function (ctx) {
    const t = UI.titleT;
    const sky = ctx.createLinearGradient(0, 0, 0, 190);
    sky.addColorStop(0, '#0b1446'); sky.addColorStop(0.32, '#27307a'); sky.addColorStop(0.55, '#6a4a8e'); sky.addColorStop(0.72, '#c85d6e'); sky.addColorStop(0.86, '#f29a5a'); sky.addColorStop(1, '#ffd487');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 252);
    for (let i = 0; i < 46; i++) {
      const sx = (i * 71 + 13) % 448, sy = (i * 37) % 96;
      const tw = 0.3 + 0.6 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
      ctx.fillStyle = 'rgba(255,248,220,' + tw.toFixed(2) + ')'; ctx.fillRect(sx, sy, (i % 4 === 0) ? 2 : 1, 1);
    }
    ctx.fillStyle = 'rgba(255,220,150,0.18)'; ctx.beginPath(); ctx.arc(338, 138, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(338, 138, 21, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff8de'; ctx.beginPath(); ctx.arc(334, 133, 11, 0, 7); ctx.fill();
    const clouds = [[40, 44, 1.3], [150, 76, 0.9], [250, 30, 1.0], [360, 62, 1.15], [448, 92, 0.8], [510, 22, 0.7]];
    for (const cl of clouds) {
      const cxp = ((cl[0] + t * (5 + cl[2] * 3)) % 560) - 56;
      drawCloudSoft(ctx, cxp, cl[1] + Math.sin(t * 0.4 + cl[0]) * 2, cl[2], '#f0a9b8', '#7a5a9a', 0.72);
    }
    const st = buildTitleStrips();
    ctx.drawImage(st.mountains, -Math.round((t * 2.5) % 190), 92);
    ctx.drawImage(st.near, Math.round(4 + Math.sin(t * 0.2) * 6) - 20, 118);
    const hz = ctx.createLinearGradient(0, 140, 0, 190);
    hz.addColorStop(0, 'rgba(255,210,150,0)'); hz.addColorStop(0.5, 'rgba(255,196,130,0.28)'); hz.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = hz; ctx.fillRect(0, 140, W, 50);
    ctx.fillStyle = '#1a2233';
    for (let x = 0; x < W; x += 4) { const y = 208 + Math.sin(x * 0.045 + 0.6) * 10 + Math.sin(x * 0.11) * 3; ctx.fillRect(x, y, 4, 252 - y); }
    ctx.fillStyle = '#131a2c';
    for (let i = 0; i < 16; i++) {
      const tx = i * 30 + ((i * 13) % 17), ty = 202 + Math.sin(tx * 0.045 + 0.6) * 9;
      ctx.beginPath(); ctx.moveTo(tx - 7, ty + 12); ctx.lineTo(tx + 5, ty - 12 - (i % 3) * 4); ctx.lineTo(tx + 17, ty + 12); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(354, 196); ctx.scale(1.3, 1.3); ctx.drawImage(Art.LINK_FRAMES.right.idle, 0, 0); ctx.restore();
    for (let i = 0; i < 26; i++) {
      const px = (i * 53 + Math.sin(t * 0.7 + i * 2) * 14 + t * 9) % 448, py = 252 - ((i * 41 + t * (14 + (i % 5) * 5)) % 205);
      const a = 0.3 + 0.5 * Math.abs(Math.sin(t * 1.9 + i));
      ctx.fillStyle = 'rgba(255,232,150,' + a.toFixed(2) + ')'; ctx.fillRect(px | 0, py | 0, 2, 2);
    }
    const crest = buildCrest();
    const dropIn = Math.min(1, t / 0.85); const ease = 1 - Math.pow(1 - dropIn, 3);
    const crestY = 4 + (1 - ease) * -40;
    ctx.save();
    if (t < 1.0) { ctx.fillStyle = 'rgba(255,240,170,' + (0.35 * (1 - dropIn)).toFixed(2) + ')'; ctx.fillRect(224 - 66, 0, 132, 118); }
    ctx.drawImage(crest, 224 - 66, Math.round(crestY));
    ctx.restore();
    const shx = ((t * 60) % 300) - 40;
    if (shx > 170 && shx < 290) { ctx.fillStyle = 'rgba(255,255,255,0.26)'; ctx.beginPath(); ctx.moveTo(shx, 6); ctx.lineTo(shx + 12, 6); ctx.lineTo(shx - 8, 106); ctx.lineTo(shx - 20, 106); ctx.closePath(); ctx.fill(); }
    const logoY = 124;
    const gcols = ['#fff6c8', '#f6cf66', '#e0a93a', '#9b6a1f'];
    gradientText(ctx, 'THE LEGEND OF', 224, logoY, 1, gcols, '#231238', '#120a26');
    gradientText(ctx, 'ZELDA', 224, logoY + 14, 3, gcols, '#231238', '#120a26');
    for (let i = 0; i < 3; i++) { const fx = 224 - 80 + ((t * 90 + i * 55) % 170); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(fx | 0, logoY + 20 + i * 5, 2, 2); }
    const ry = logoY + 46;
    ctx.fillStyle = '#1b1233cc'; ctx.fillRect(118, ry, 212, 16);
    ctx.fillStyle = '#e8b83a'; ctx.fillRect(118, ry, 212, 1); ctx.fillRect(118, ry + 15, 212, 1);
    ctx.fillStyle = '#fff0a8'; ctx.fillRect(118, ry, 10, 2); ctx.fillRect(320, ry, 10, 2); ctx.fillRect(118, ry + 14, 10, 2); ctx.fillRect(320, ry + 14, 10, 2);
    Z16.drawText(ctx, '16-BIT EDITION', 224, ry + 4, { align: 'center', color: '#ffe98d', shadow: '#1b1233' });
    Z16.drawText(ctx, 'A CLEAN-ROOM TRIBUTE TO THE GOLDEN ERA', 224, ry + 20, { align: 'center', color: '#cfe3ff', shadow: '#0b1446', alpha: 0.85 });
    const blink = 0.62 + 0.38 * Math.abs(Math.sin(t * 2.6));
    gradientText(ctx, 'PRESS START', 224, 208, 2, ['#fffbe6', '#ffd95a', '#e0a93a', '#a06a1e'], '#231238', '#08061a', blink);
    Z16.drawText(ctx, 'TAP ANYWHERE TO BEGIN', 224, 233, { align: 'center', color: '#cfe3ff', shadow: '#0b1446', alpha: 0.8 });
    const vg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 300);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,20,0.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  // ---------- FILE SELECT ----------
  UI.fileRects = function () { return [0, 1, 2].map(function (i) { return { x: 28 + i * 134, y: 74, w: 124, h: 136 }; }); };
  UI.handleFileTap = function (x, y) {
    const rects = UI.fileRects();
    for (let i = 0; i < 3; i++) { const r = rects[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { UI.sel = i; UI.confirmStart(); return true; } }
    return false;
  };
  UI.confirmStart = function () {
    Audio.sfx('menuSel');
    Z16.Game.startSlot(UI.sel);
    Z16.setState('play');
  };
  UI.renderFileSelect = function (ctx) {
    const t = UI.t;
    const sky = ctx.createLinearGradient(0, 0, 0, 252);
    sky.addColorStop(0, '#0a1236'); sky.addColorStop(0.5, '#26346e'); sky.addColorStop(1, '#1a2444');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 252);
    const st = buildTitleStrips();
    ctx.save(); ctx.globalAlpha = 0.5; ctx.drawImage(st.mountains, -60 - Math.round((t * 2) % 120), 150); ctx.drawImage(st.near, -40, 176); ctx.restore();
    ctx.fillStyle = 'rgba(6,10,26,0.45)'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i++) { const a = 0.2 + 0.4 * Math.abs(Math.sin(t * 1.6 + i)); ctx.fillStyle = 'rgba(255,232,150,' + a.toFixed(2) + ')'; ctx.fillRect((i * 67 + t * 6) % 448 | 0, (i * 43 + 20) % 70 | 0, 1, 1); }
    gradientText(ctx, 'SELECT YOUR QUEST', 224, 24, 2, ['#fff6c8', '#f6cf66', '#e0a93a', '#9b6a1f'], '#231238', '#08061a');
    Z16.drawText(ctx, '2 TAPS TO PLAY. PROGRESS SAVES AUTOMATICALLY.', 224, 48, { align: 'center', color: '#cfe3ff', shadow: '#0b1446', alpha: 0.9 });
    const slots = Z16.Game.loadAll();
    const rects = UI.fileRects();
    for (let i = 0; i < 3; i++) {
      const r = rects[i], s = slots[i], sel = UI.sel === i;
      ctx.fillStyle = sel ? 'rgba(28,42,94,0.96)' : 'rgba(12,20,48,0.92)'; Z16.rrect(ctx, r.x, r.y, r.w, r.h, 6, ctx.fillStyle);
      ctx.strokeStyle = sel ? '#ffe98d' : '#8f7536'; ctx.lineWidth = sel ? 2.5 : 1.5;
      Z16.rrectPath(ctx, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6); ctx.stroke();
      if (sel) { ctx.strokeStyle = 'rgba(255,246,200,0.55)'; ctx.lineWidth = 1; Z16.rrectPath(ctx, r.x + 4.5, r.y + 4.5, r.w - 9, r.h - 9, 4); ctx.stroke(); ctx.fillStyle = '#ffe98d'; ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 - 6, r.y - 8); ctx.lineTo(r.x + r.w / 2 + 6, r.y - 8); ctx.lineTo(r.x + r.w / 2, r.y - 1); ctx.closePath(); ctx.fill(); }
      Z16.drawText(ctx, 'QUEST ' + (i + 1), r.x + r.w / 2, r.y + 9, { align: 'center', color: '#e9c15c', shadow: '#070c1e' });
      ctx.fillStyle = '#3f4c7d'; ctx.fillRect(r.x + 14, r.y + 20, r.w - 28, 1);
      if (s) {
        gradientText(ctx, 'LINK', r.x + r.w / 2, r.y + 28, 2, ['#f6f9ff', '#dbe6f4', '#a9bcd6', '#7589a3'], '#0b1230', '#070c1e');
        const hearts = Math.min(6, Math.ceil((s.maxHp || 6) / 2)), hp = s.hp !== undefined ? s.hp : 6;
        for (let k = 0; k < hearts; k++) { const m = hp >= (k + 1) * 2 ? 'heartFull' : hp === k * 2 + 1 ? 'heartHalf' : 'heartEmpty'; ctx.drawImage(Art.icons[m](), r.x + 14 + k * 13, r.y + 52); }
        Z16.drawText(ctx, 'RUPEES ' + Z16.pad(s.rupees || 0, 3), r.x + 14, r.y + 68, { color: '#cfe3ff', shadow: '#070c1e' });
        Z16.drawText(ctx, 'MAP ' + Object.keys(s.explored || {}).length + '/18', r.x + 14, r.y + 80, { color: '#cfe3ff', shadow: '#070c1e' });
        const mm = Math.floor((s.playTime || 0) / 60), ss = (s.playTime || 0) % 60;
        Z16.drawText(ctx, 'TIME ' + Z16.pad(mm, 2) + ':' + Z16.pad(ss, 2), r.x + 14, r.y + 92, { color: '#cfe3ff', shadow: '#070c1e' });
        if (s.bossDefeated) Z16.drawText(ctx, 'GLOOM OAK FELLED', r.x + 14, r.y + 104, { color: '#9ff0c6', shadow: '#070c1e' });
        else if (s.mode === 'dungeon') Z16.drawText(ctx, 'IN THE HOLLOW', r.x + 14, r.y + 104, { color: '#ffcf8a', shadow: '#070c1e' });
        Z16.drawText(ctx, 'CONTINUE', r.x + r.w / 2, r.y + 118, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
      } else {
        gradientText(ctx, 'LINK', r.x + r.w / 2, r.y + 28, 2, ['#f6f9ff', '#dbe6f4', '#a9bcd6', '#7589a3'], '#0b1230', '#070c1e');
        for (let k = 0; k < 3; k++) ctx.drawImage(Art.icons.heartEmpty(), r.x + 14 + k * 13, r.y + 52);
        Z16.drawText(ctx, 'A FRESH JOURNEY', r.x + r.w / 2, r.y + 74, { align: 'center', color: '#cfe3ff', shadow: '#070c1e' });
        Z16.drawText(ctx, 'THE GLOOM OAK AWAITS', r.x + r.w / 2, r.y + 88, { align: 'center', color: '#9db2d6', shadow: '#070c1e' });
        Z16.drawText(ctx, 'NEW QUEST', r.x + r.w / 2, r.y + 108, { align: 'center', color: '#9ff0c6', shadow: '#070c1e' });
        if (sel && Math.floor(t * 3) % 2 === 0) Z16.drawText(ctx, 'START', r.x + r.w / 2, r.y + 119, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
      }
    }
    Z16.drawText(ctx, 'ARROWS: CHOOSE · START OR A: BEGIN · TAP A CARD TO PLAY', 224, 232, { align: 'center', color: '#cfe3ff', shadow: '#0b1446', alpha: 0.85 });
    const vg = ctx.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 300);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,20,0.45)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  // ---------- PAUSE / INVENTORY ----------
  UI.resume = function () { Audio.sfx('menu'); Z16.setState('play'); };
  UI.renderPause = function (ctx) {
    const G = Z16.Game.get(), p = G.player, t = UI.t;
    ctx.fillStyle = 'rgba(6,10,28,0.80)'; ctx.fillRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(16,28,70,0.55)'); bg.addColorStop(1, 'rgba(6,10,28,0.35)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    gradientText(ctx, 'PAUSED', 224, 6, 2, ['#fff6c8', '#f6cf66', '#e0a93a', '#9b6a1f'], '#231238', '#08061a');
    // left panel: inventory
    const lx = 14, ly = 32, lw = 206, lh = 198;
    Z16.rrect(ctx, lx + 1, ly + 1, lw - 2, lh - 2, 6, '#0c1434'); ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.5; Z16.rrectPath(ctx, lx + 0.5, ly + 0.5, lw - 1, lh - 1, 6); ctx.stroke();
    Z16.drawText(ctx, 'INVENTORY', lx + lw / 2, ly + 8, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
    ctx.fillStyle = '#c99a3e'; ctx.fillRect(lx + 10, ly + 18, lw - 20, 1);
    const hearts = Math.ceil(p.maxHp / 2);
    for (let i = 0; i < hearts; i++) { const m = p.hp >= (i + 1) * 2 ? 'heartFull' : p.hp === i * 2 + 1 ? 'heartHalf' : 'heartEmpty'; ctx.drawImage(Art.icons[m](), lx + 12 + i * 14, ly + 24); }
    Z16.drawText(ctx, p.hp + '/' + p.maxHp + ' HALVES', lx + lw - 12, ly + 28, { align: 'right', color: '#cfe3ff', shadow: '#070c1e' });
    const rows = [
      ['sword', 'SWORD', p.spinT >= 0 ? 'SPIN READY: HOLD A' : 'HERO\'S BLADE'],
      ['shield', 'SHIELD', 'BLOCKS STONES'],
      ['bow', 'BOW', p.hasBow ? ('ARROWS ' + p.arrows) : 'NOT FOUND'],
      ['bomb', 'BOMBS', Z16.pad(p.bombs, 2) + ' · HOLD B'],
      ['key', 'SMALL KEYS', Z16.pad(p.keys, 1)],
      ['key', 'BIG KEY', p.bigKey ? 'FOUND' : 'NOT FOUND'],
      ['rupee', 'RUPEES', Z16.pad(p.rupees, 3)]
    ];
    for (let i = 0; i < rows.length; i++) {
      const ry = ly + 44 + i * 21;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)'; ctx.fillRect(lx + 8, ry - 2, lw - 16, 19);
      ctx.drawImage(Art.icons[rows[i][0]](), lx + 12, ry - 1);
      Z16.drawText(ctx, rows[i][1], lx + 36, ry + 1, { color: '#f6f1de', shadow: '#070c1e' });
      Z16.drawText(ctx, rows[i][2], lx + lw - 12, ry + 1, { align: 'right', color: i === 1 ? '#9db2d6' : (i === 2 && !p.hasBow) || (i === 3 && !p.bombs) || (i === 5 && !p.bigKey) ? '#8a93b0' : '#cfe3ff', shadow: '#070c1e' });
    }
    // right panel: map
    const rx = 228, ry0 = 32, rw = 206, rh = 198;
    Z16.rrect(ctx, rx + 1, ry0 + 1, rw - 2, rh - 2, 6, '#0c1434'); ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.5; Z16.rrectPath(ctx, rx + 0.5, ry0 + 0.5, rw - 1, rh - 1, 6); ctx.stroke();
    if (G.mode === 'overworld') {
      const s = Z16.Game.getScreen();
      Z16.drawText(ctx, 'WORLD MAP', rx + rw / 2, ry0 + 8, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
      ctx.fillStyle = '#c99a3e'; ctx.fillRect(rx + 10, ry0 + 18, rw - 20, 1);
      const cw = 31, ch = 27, ox = rx + 10, oy = ry0 + 24;
      for (let cy = 0; cy < World.SY; cy++) for (let cx = 0; cx < World.SX; cx++) {
        const sc = World.getScreen(cx, cy); const seen = !!G.explored[cx + ',' + cy];
        const col = (World.BIOMES[sc.biome] && World.BIOMES[sc.biome].color) || '#577';
        ctx.fillStyle = seen ? col : '#182142'; ctx.fillRect(ox + cx * cw, oy + cy * ch, cw - 1, ch - 1);
        ctx.fillStyle = seen ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(ox + cx * cw, oy + cy * ch, cw - 1, 2);
        if (seen) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(ox + cx * cw + 2, oy + cy * ch + ch - 5, cw - 5, 3); }
        if (cx === G.cx && cy === G.cy) { ctx.strokeStyle = '#ffe98d'; ctx.lineWidth = 2; ctx.strokeRect(ox + cx * cw - 0.5, oy + cy * ch - 0.5, cw, ch); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(ox + cx * cw + cw / 2, oy + cy * ch + ch / 2 + 4); ctx.lineTo(ox + cx * cw + cw / 2 - 5, oy + cy * ch + ch / 2 - 3); ctx.lineTo(ox + cx * cw + cw / 2 + 5, oy + cy * ch + ch / 2 - 3); ctx.closePath(); ctx.fill(); }
      }
      Z16.drawText(ctx, s.name, rx + rw / 2, ry0 + 108, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
      Z16.drawText(ctx, 'EXPLORED ' + Object.keys(G.explored).length + ' / 18 SCREENS', rx + rw / 2, ry0 + 122, { align: 'center', color: '#cfe3ff', shadow: '#070c1e' });
      Z16.drawText(ctx, 'THE ANCIENT GROVE LIES SOUTH-EAST.', rx + rw / 2, ry0 + 136, { align: 'center', color: '#9db2d6', shadow: '#070c1e' });
      Z16.drawText(ctx, 'SELECT: MODE-7 MAP', rx + rw / 2, ry0 + 156, { align: 'center', color: '#9ff0c6', shadow: '#070c1e' });
    } else {
      const room = Z16.Game.getRoom();
      Z16.drawText(ctx, 'GLOOMROOT HOLLOW', rx + rw / 2, ry0 + 8, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
      ctx.fillStyle = '#c99a3e'; ctx.fillRect(rx + 10, ry0 + 18, rw - 20, 1);
      const cw = 44, ch = 30, ox = rx + 15, oy = ry0 + 28;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        let id = null; for (const k in World.DUNGEON_ROOMS) { const g = World.DUNGEON_ROOMS[k].grid; if (g[0] === c && g[1] === r) { id = k; break; } }
        if (!id) continue;
        const seen = !!G.dungeonExplored[id];
        ctx.fillStyle = seen ? (id === 'bossroom' ? '#7a3050' : '#3f4c7d') : '#141b38'; ctx.fillRect(ox + c * cw, oy + r * ch, cw - 2, ch - 2);
        ctx.fillStyle = seen ? '#ff6b6b' : '#445070'; ctx.fillRect(ox + c * cw + 3, oy + r * ch + 3, 5, 5);
        if (G.roomsCleared[id] && seen) { ctx.fillStyle = '#7acb70'; ctx.fillRect(ox + c * cw + cw - 6, oy + r * ch + ch - 6, 3, 3); }
        if (G.chestsKeySeen && seen) {}
        if (c === room.grid[0] && r === room.grid[1]) { ctx.strokeStyle = '#ffe98d'; ctx.lineWidth = 2; ctx.strokeRect(ox + c * cw - 1, oy + r * ch - 1, cw - 1, ch - 1); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(ox + c * cw + cw / 2 - 1, oy + r * ch + ch / 2 + 4); ctx.lineTo(ox + c * cw + cw / 2 - 6, oy + r * ch + ch / 2 - 3); ctx.lineTo(ox + c * cw + cw / 2 + 4, oy + r * ch + ch / 2 - 3); ctx.closePath(); ctx.fill(); }
      }
      Z16.drawText(ctx, 'ROOMS VISITED ' + Object.keys(G.dungeonExplored).length + ' / 9', rx + rw / 2, ry0 + 130, { align: 'center', color: '#cfe3ff', shadow: '#070c1e' });
      Z16.drawText(ctx, 'SMALL KEYS ' + p.keys + ' · BIG KEY ' + (p.bigKey ? 'YES' : 'NO'), rx + rw / 2, ry0 + 144, { align: 'center', color: '#cfe3ff', shadow: '#070c1e' });
      Z16.drawText(ctx, 'GOLD DOOR: BIG KEY. IRON DOOR: SMALL KEY.', rx + rw / 2, ry0 + 160, { align: 'center', color: '#9db2d6', shadow: '#070c1e' });
    }
    Z16.drawText(ctx, 'START: RESUME  ·  B: ATTACK  ·  A: SWORD / HOLD A: SPIN', 224, 236, { align: 'center', color: '#cfe3ff', shadow: '#0b1446', alpha: 0.9 });
    Z16.drawText(ctx, 'WEAPONS: TAP B = ARROW (WITH BOW)  ·  HOLD B = BOMB', 224, 246, { align: 'center', color: '#9db2d6', shadow: '#0b1446', alpha: 0.85 });
  };

  // ---------- MODE-7 WORLD MAP ----------
  let m7tex = null, m7data = null, m7img = null, m7sky = null;
  function buildMap7() {
    if (m7tex) return;
    const TW = 336, TH = 132, CW = 54, CH = 40;
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const c = cv.getContext('2d');
    c.fillStyle = '#0d3a66'; c.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(120,200,255,0.16)'; c.fillRect((i * 53) % TW, (i * 29) % TH, 9, 1); }
    c.strokeStyle = '#e8b83a'; c.lineWidth = 2; c.strokeRect(3.5, 3.5, TW - 7, TH - 7);
    for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 6; cx++) {
      const sc = World.getScreen(cx, cy); if (!sc) continue;
      const x = 6 + cx * CW + 2, y = 6 + cy * CH + 2;
      const base = (World.BIOMES[sc.biome] && World.BIOMES[sc.biome].color) || '#4a9a40';
      c.fillStyle = base; c.fillRect(x, y, CW - 5, CH - 3);
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x, y, CW - 5, 3);
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, y + CH - 7, CW - 5, 4);
      // biome mini landmarks
      const b = sc.biome, mx = x + CW / 2 - 3, my = y + CH / 2 - 2;
      if (b === 'forest' || b === 'grove') { c.fillStyle = '#1c522e'; c.beginPath(); c.arc(mx - 6, my, 5, 0, 7); c.arc(mx + 7, my - 1, 5, 0, 7); c.fill(); c.fillStyle = '#49a55c'; c.fillRect(mx - 4, my - 3, 3, 2); c.fillRect(mx, my + 1, 8, 2); }
      else if (b === 'castle') { c.fillStyle = '#5a5f8e'; c.fillRect(x + 10, y + 6, 34, 22); c.fillRect(x + 14, y + 2, 8, 10); c.fillRect(x + 32, y + 2, 8, 10); c.fillStyle = '#2b4d86'; c.fillRect(x + 16, y, 3, 3); c.fillRect(x + 34, y, 3, 3); c.fillStyle = '#ffd95a'; c.fillRect(x + 25, y + 16, 4, 5); }
      else if (b === 'field' || b === 'farm' || b === 'village') { c.fillStyle = 'rgba(255,235,120,0.7)'; c.fillRect(x + 8, y + 12, 3, 3); c.fillRect(x + 24, y + 20, 3, 3); c.fillRect(x + 36, y + 10, 3, 3); c.fillStyle = '#b5834e'; c.fillRect(x + 6, y + 20, 30, 3); }
      else if (b === 'lake' || b === 'river' || b === 'coast') { c.fillStyle = 'rgba(190,235,255,0.55)'; c.fillRect(x + 8, y + 14, 12, 2); c.fillRect(x + 24, y + 24, 14, 2); c.fillRect(x + 18, y + 9, 6, 2); }
      else if (b === 'snow' || b === 'mountain' || b === 'canyon') { c.fillStyle = '#f2f9ff'; c.beginPath(); c.moveTo(x + 14, y + 26); c.lineTo(x + 24, y + 6); c.lineTo(x + 36, y + 26); c.closePath(); c.fill(); c.fillStyle = '#8fa3c8'; c.beginPath(); c.moveTo(x + 24, y + 6); c.lineTo(x + 36, y + 26); c.lineTo(x + 28, y + 26); c.closePath(); c.fill(); }
      else if (b === 'desert' || b === 'quarry') { c.fillStyle = '#b0713f'; c.fillRect(x + 10, y + 16, 12, 8); c.fillRect(x + 24, y + 10, 8, 14); c.fillStyle = '#e8c67f'; c.fillRect(x + 12, y + 14, 6, 2); }
      else if (b === 'volcano') { c.fillStyle = '#3d2b3c'; c.beginPath(); c.moveTo(x + 8, y + 28); c.lineTo(x + 24, y + 4); c.lineTo(x + 42, y + 28); c.closePath(); c.fill(); c.fillStyle = '#ff7a1a'; c.fillRect(x + 23, y + 6, 2, 8); c.fillRect(x + 20, y + 18, 3, 4); }
      else if (b === 'graveyard') { c.fillStyle = '#8a8f9c'; c.fillRect(x + 10, y + 14, 4, 9); c.fillRect(x + 22, y + 10, 4, 13); c.fillRect(x + 34, y + 16, 4, 7); c.fillStyle = '#2f4444'; c.fillRect(x + 16, y + 8, 2, 12); }
      else { c.fillStyle = '#2e8044'; c.fillRect(x + 10, y + 12, 10, 4); c.fillRect(x + 24, y + 18, 10, 4); }
    }
    m7tex = cv;
    m7data = c.getImageData(0, 0, TW, TH).data;
    m7img = c.createImageData(448, 252);
    m7sky = new Uint8Array(252 * 3);
    for (let y = 0; y < 252; y++) {
      const f = Math.min(1, y / 120);
      m7sky[y * 3] = Math.round(10 + f * 60); m7sky[y * 3 + 1] = Math.round(18 + f * 70); m7sky[y * 3 + 2] = Math.round(56 + f * 110);
    }
  }
  UI.renderMap7 = function (ctx) {
    buildMap7();
    const t = UI.t, TW = 336, TH = 132;
    const horizon = 82, Z = 1 + 0.07 * Math.sin(t * 0.7);
    const F = 92 * Z, K = 82 * Z, camX = 168, camY = 172;
    const rot = Math.sin(t * 0.26) * 0.24, cos = Math.cos(rot), sin = Math.sin(rot);
    const d = m7img.data, tex = m7data, sky = m7sky;
    let i = 0;
    const fogR = 34, fogG = 52, fogB = 106;
    for (let y = 0; y < 252; y++) {
      if (y < horizon + 2) {
        const r = sky[y * 3], g = sky[y * 3 + 1], b = sky[y * 3 + 2];
        for (let x = 0; x < 448; x++) { d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = 255; }
      } else {
        const dy = y - horizon, depth = F / dy, f = depth * K;
        const shade = Z16.clamp(1.08 - depth * 0.30, 0.50, 1.05);
        const fog = Z16.clamp((depth - 0.9) * 0.16, 0, 0.62);
        for (let x = 0; x < 448; x++) {
          const wx = (x - 224) * depth;
          const tx = Math.round(camX + f * sin + wx * cos);
          const ty = Math.round(camY - f * cos + wx * sin);
          let r, g, b;
          if (tx >= 0 && tx < TW && ty >= 0 && ty < TH) { const k = (ty * TW + tx) * 4; r = tex[k] * shade; g = tex[k + 1] * shade; b = tex[k + 2] * shade; }
          else { r = 18 * shade; g = 58 * shade; b = 106 * shade; }
          r = r + (fogR - r) * fog; g = g + (fogG - g) * fog; b = b + (fogB - b) * fog;
          d[i++] = r | 0; d[i++] = g | 0; d[i++] = b | 0; d[i++] = 255;
        }
      }
    }
    ctx.putImageData(m7img, 0, 0);
    // highlight veil band above horizon
    const hz = ctx.createLinearGradient(0, horizon - 22, 0, horizon + 4);
    hz.addColorStop(0, 'rgba(255,170,110,0)'); hz.addColorStop(0.7, 'rgba(255,170,110,0.34)'); hz.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = hz; ctx.fillRect(0, horizon - 22, W, 26);
    // stars
    for (let k = 0; k < 28; k++) { const sx = (k * 71 + 11) % 448, sy = (k * 23) % 74; const a = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.4 + k)); ctx.fillStyle = 'rgba(255,240,210,' + a.toFixed(2) + ')'; ctx.fillRect(sx, sy, 1, 1); }
    gradientText(ctx, 'WORLD MAP', 224, 14, 2, ['#fff6c8', '#f6cf66', '#e0a93a', '#9b6a1f'], '#231238', '#08061a');
    const G = Z16.Game.get();
    const nExpl = G ? Object.keys(G.explored).length : 0;
    Z16.drawText(ctx, 'EXPLORED ' + nExpl + ' / 18  ·  MODE-7', 224, 40, { align: 'center', color: '#cfe3ff', outline: '#0a1024' });
    Z16.drawText(ctx, 'SELECT / START: RETURN', 224, 240, { align: 'center', color: '#ffe98d', outline: '#0a1024' });
    const vg = ctx.createRadialGradient(W / 2, 170, 150, W / 2, 170, 330);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,20,0.4)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  // ---------- ENDING ----------
  UI.renderEnding = function (ctx) {
    const t = UI.t, G = Z16.Game.get();
    const sky = ctx.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, '#101a4a'); sky.addColorStop(0.35, '#3a3a86'); sky.addColorStop(0.65, '#d66a78'); sky.addColorStop(0.85, '#f9b05f'); sky.addColorStop(1, '#ffe1a0');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 252);
    for (let i = 0; i < 40; i++) { const sx = (i * 71 + 7) % 448, sy = (i * 29) % 80; ctx.fillStyle = 'rgba(255,248,220,' + (0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + i))).toFixed(2) + ')'; ctx.fillRect(sx, sy, 1, 1); }
    // sunrise rays
    ctx.save(); ctx.translate(224, 150);
    for (let k = 0; k < 12; k++) { ctx.rotate(Math.PI / 12 + Math.sin(t * 0.4) * 0.05); ctx.fillStyle = 'rgba(255,225,150,0.12)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(40, -320); ctx.lineTo(60, -320); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,225,150,0.3)'; ctx.beginPath(); ctx.arc(224, 150, 44, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(224, 150, 26, 0, 7); ctx.fill();
    // hills
    ctx.fillStyle = '#21313a';
    for (let x = 0; x < W; x += 4) { const y = 196 + Math.sin(x * 0.04 + 0.4) * 9 + Math.sin(x * 0.1) * 3; ctx.fillRect(x, y, 4, 252 - y); }
    ctx.fillStyle = '#182830'; for (let i = 0; i < 12; i++) { const tx = i * 40 + 10, ty = 192 + Math.sin(tx * 0.04 + 0.4) * 8; ctx.beginPath(); ctx.moveTo(tx - 6, ty + 10); ctx.lineTo(tx + 4, ty - 10); ctx.lineTo(tx + 14, ty + 10); ctx.closePath(); ctx.fill(); }
    // crest
    ctx.drawImage(buildCrest(), 224 - 66, -6);
    // hero & princess on the ridge (scaled 2x)
    const lx = 168, ly = 172;
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(lx, ly); ctx.scale(2, 2); ctx.drawImage(Art.LINK_FRAMES.right.idle, 0, 0); ctx.restore();
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(lx + 46, ly - 8); ctx.scale(2, 2); ctx.drawImage(Art.Princess, 0, 0); ctx.restore();
    // text
    gradientText(ctx, 'THE GLOOM IS LIFTED', 224, 106, 2, ['#fff6c8', '#f6cf66', '#e0a93a', '#9b6a1f'], '#1a1233', '#0a0618');
    Z16.drawText(ctx, 'PRINCESS ZELDA IS FREE. THE FOREST SINGS AGAIN.', 224, 130, { align: 'center', color: '#f6f1de', outline: '#0a1024' });
    const m = Math.floor((G ? G.playTime : 0) / 60), s = Math.floor((G ? G.playTime : 0) % 60);
    const stats = 'TIME ' + Z16.pad(m, 2) + ':' + Z16.pad(s, 2) + '  ·  RUPEES ' + Z16.pad(G ? G.player.rupees : 0, 3) + '  ·  MAP ' + (G ? Object.keys(G.explored).length : 0) + '/18';
    Z16.drawText(ctx, stats, 224, 148, { align: 'center', color: '#ffe98d', outline: '#0a1024' });
    gradientText(ctx, 'THE END', 224, 172, 3, ['#fffbe6', '#ffd95a', '#e0a93a', '#a06a1e'], '#231238', '#08061a');
    Z16.drawText(ctx, 'THANK YOU FOR PLAYING THE 16-BIT EDITION', 224, 208, { align: 'center', color: '#cfe3ff', outline: '#0a1024' });
    Z16.drawText(ctx, 'A 100% CLEAN-ROOM ORIGINAL TRIBUTE', 224, 220, { align: 'center', color: '#9db2d6', outline: '#0a1024' });
    if (Math.floor(t * 2.4) % 2 === 0) Z16.drawText(ctx, 'PRESS START TO RETURN TO TITLE', 224, 238, { align: 'center', color: '#ffe98d', outline: '#0a1024' });
    const vg = ctx.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 310);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,20,0.35)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  // ---------- GAME OVER ----------
  UI.renderGameOver = function (ctx) {
    const t = UI.t;
    const g = ctx.createLinearGradient(0, 0, 0, 252);
    g.addColorStop(0, '#160a20'); g.addColorStop(0.6, '#3a1428'); g.addColorStop(1, '#120818');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 252);
    for (let i = 0; i < 20; i++) { const x = (i * 47 + t * 12) % 448, y = (i * 31 + t * 20) % 252; ctx.fillStyle = 'rgba(255,90,110,' + (0.12 + 0.2 * Math.abs(Math.sin(t + i))).toFixed(2) + ')'; ctx.fillRect(x | 0, y | 0, 2, 2); }
    gradientText(ctx, 'THE GLOOM TAKES YOU...', 224, 84, 2, ['#ffd6b0', '#f29a5a', '#c85d6e', '#6a2a4a'], '#120818', '#080410');
    for (let i = 0; i < 3; i++) ctx.drawImage(Art.icons.heartEmpty(), 200 + i * 16, 116);
    const blink = 0.55 + 0.45 * Math.abs(Math.sin(t * 3));
    Z16.drawText(ctx, t < 1.4 ? 'THE FOREST WAITS FOR YOUR RETURN...' : 'TAP OR PRESS START TO RISE AGAIN', 224, 154, { align: 'center', color: '#ffe98d', outline: '#120818', alpha: blink });
    Z16.drawText(ctx, 'YOUR QUEST PROGRESS IS SAVED', 224, 206, { align: 'center', color: '#9db2d6', outline: '#120818' });
  };

  UI.respawn = function () {
    const G = Z16.Game.get(); if (!G) return;
    const p = G.player; p.hp = p.maxHp; p.invuln = 1.2;
    G.boss = null; G.enemies = []; G.projectiles = []; G.bombs = [];
    Z16.Game.enterOverworld(1, 1, Z16.World.START.x, Z16.World.START.y, true);
    G.fadeIn = 0.5; Audio.sfx('unlock'); Z16.setState('play');
  };

  // ---------- per-state input handling ----------
  UI.update = function (dt) {
    UI.t += dt;
    if (UI.state === 'title') UI.titleT += dt;
    const st = UI.state;
    if (st === 'title') {
      if (Input.pressed.start || Input.pressed.a || Input.pressed.b || Input.pressed.select) { Audio.sfx('menuSel'); Z16.setState('file'); }
    } else if (st === 'file') {
      if (Input.pressed.left) { UI.sel = (UI.sel + 2) % 3; Audio.sfx('menu'); }
      if (Input.pressed.right) { UI.sel = (UI.sel + 1) % 3; Audio.sfx('menu'); }
      if (Input.pressed.start || Input.pressed.a || Input.pressed.b) UI.confirmStart();
    } else if (st === 'pause') {
      if (Input.pressed.start) UI.resume();
      else if (Input.pressed.select) { UI.prevState = 'pause'; Z16.setState('map7'); Audio.sfx('menuSel'); }
    } else if (st === 'map7') {
      if (Input.pressed.start || Input.pressed.select || Input.pressed.a || Input.pressed.b) { Audio.sfx('menu'); Z16.setState(UI.prevState || 'play'); }
    } else if (st === 'ending') {
      if (Input.pressed.start || Input.pressed.a || Input.pressed.b) { Audio.sfx('menuSel'); Z16.setState('title'); }
    } else if (st === 'gameover') {
      if (UI.t > 2.2 || Input.pressed.start || Input.pressed.a) UI.respawn();
    }
  };
})();
