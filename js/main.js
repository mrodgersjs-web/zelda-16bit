/* main.js - bootstrap, input, game loop, CRT WebGL2 presenter, debug/audit hooks */
(function () {
  const Z16 = window.Z16, Game = Z16.Game, UI = Z16.UI, Audio = Z16.Audio;
  const W = Z16.W, H = Z16.H;

  // ---------------- input ----------------
  const Input = Z16.Input; // created in fb.js so every module shares one object
  function press(k) { Input[k] = true; if (k === 'a' || k === 'b' || k === 'start' || k === 'select') Input.pressed[k] = true; }
  function release(k) { Input[k] = false; }

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    KeyX: 'a', KeyK: 'a', KeyZ: 'b', KeyJ: 'b', Enter: 'start', Space: 'start', KeyM: 'select', Tab: 'select', ShiftLeft: 'select', ShiftRight: 'select'
  };
  window.addEventListener('keydown', function (e) {
    const k = KEYMAP[e.code]; if (!k) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    if (e.repeat) { if (k === 'up' || k === 'down' || k === 'left' || k === 'right') Input[k] = true; return; }
    press(k);
  });
  window.addEventListener('keyup', function (e) { const k = KEYMAP[e.code]; if (k) { e.preventDefault(); release(k); } });
  window.addEventListener('blur', function () { for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select']) Input[k] = false; Input.vec.x = 0; Input.vec.y = 0; });

  // ---------------- CRT WebGL2 presenter (with 2D fallback) ----------------
  const display = document.getElementById('game-canvas');
  let gl = null, prog = null, tex = null, uCrtLoc = null, ctx2d = null, crtOn = true;
  const VS = '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID==1 ? 3.0 : -1.0, gl_VertexID==2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = '#version 300 es\nprecision mediump float;\nuniform sampler2D uTex; uniform float uCrt; out vec4 outColor;\n' +
    'vec3 sampleAt(vec2 s){ return texture(uTex, s).rgb; }\n' +
    'void main(){ vec2 fc = gl_FragCoord.xy; vec2 uv = vec2(fc.x/448.0, 1.0 - fc.y/252.0); vec2 c = uv - 0.5; float r2 = dot(c,c);\n' +
    ' vec2 d = c * (1.0 + uCrt * 0.055 * r2); vec2 s = d + 0.5;\n' +
    ' vec3 dark = vec3(0.012, 0.016, 0.036);\n' +
    ' if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) { outColor = vec4(dark, 1.0); return; }\n' +
    ' vec3 col = sampleAt(s);\n' +
    ' float scan = 0.5 + 0.5 * sin(fc.y * 3.14159265);\n' +
    ' float sl = mix(1.0, 0.68 + 0.32 * scan, uCrt);\n' +
    ' vec3 glow = (sampleAt(s + vec2(1.0/448.0, 0.0)) + sampleAt(s - vec2(1.0/448.0, 0.0)) + sampleAt(s + vec2(0.0, 1.0/252.0)) + sampleAt(s - vec2(0.0, 1.0/252.0))) * 0.25;\n' +
    ' col = col * sl + glow * (0.10 * uCrt);\n' +
    ' col *= mix(1.0, 1.0 - 0.42 * r2, uCrt);\n' +
    ' outColor = vec4(col, 1.0); }';
  function initPresenter() {
    try {
      gl = display.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false });
    } catch (e) { gl = null; }
    if (gl) {
      try {
        const vsh = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vsh, VS); gl.compileShader(vsh);
        const fsh = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fsh, FS); gl.compileShader(fsh);
        if (!gl.getShaderParameter(vsh, gl.COMPILE_STATUS) || !gl.getShaderParameter(fsh, gl.COMPILE_STATUS)) throw new Error('shader');
        prog = gl.createProgram(); gl.attachShader(prog, vsh); gl.attachShader(prog, fsh); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
        tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        uCrtLoc = gl.getUniformLocation(prog, 'uCrt');
        const uTexLoc = gl.getUniformLocation(prog, 'uTex'); gl.useProgram(prog); gl.uniform1i(uTexLoc, 0);
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, Z16.fb.canvas);
      } catch (e) { gl = null; prog = null; }
    }
    if (!gl) {
      // canvas already locked to webgl2 if context creation returned object; fallback: create backup canvas
      try { ctx2d = display.getContext('2d'); } catch (e) { ctx2d = null; }
      if (!ctx2d) {
        const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.id = 'game-canvas';
        c2.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated;';
        display.replaceWith(c2); ctx2d = c2.getContext('2d'); ctx2d.imageSmoothingEnabled = false;
      }
    }
  }
  function present() {
    if (gl && prog) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, Z16.fb.canvas);
      gl.viewport(0, 0, W, H); gl.useProgram(prog);
      gl.uniform1f(uCrtLoc, crtOn ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (ctx2d) {
      ctx2d.imageSmoothingEnabled = false;
      ctx2d.drawImage(Z16.fb.canvas, 0, 0);
    }
  }

  // ---------------- DOM input wiring ----------------
  function bindInputs() {
    // tactile joystick (8-direction analog)
    const stick = document.getElementById('stick'), knob = document.getElementById('stick-knob');
    if (stick) {
      let active = false;
      const apply = function (e) {
        const r = stick.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const max = r.width * 0.34, len = Math.hypot(dx, dy);
        if (len > max) { dx = dx / len * max; dy = dy / len * max; }
        const nx = dx / max, ny = dy / max;
        if (Math.hypot(nx, ny) < 0.22) { Input.vec.x = 0; Input.vec.y = 0; } else { Input.vec.x = nx; Input.vec.y = ny; }
        if (knob) knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      };
      const end = function () { active = false; Input.vec.x = 0; Input.vec.y = 0; if (knob) knob.style.transform = 'translate(0px,0px)'; };
      stick.addEventListener('pointerdown', function (e) { e.preventDefault(); active = true; try { stick.setPointerCapture(e.pointerId); } catch (x) {} apply(e); });
      stick.addEventListener('pointermove', function (e) { if (active) apply(e); });
      stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    }
    // action buttons
    const bindBtn = function (id, key) {
      const el = document.getElementById(id); if (!el) return;
      const dn = function (e) { e.preventDefault(); press(key); el.classList.add('down'); };
      const up = function (e) { release(key); el.classList.remove('down'); };
      el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    };
    bindBtn('btn-a', 'a'); bindBtn('btn-b', 'b'); bindBtn('btn-start', 'start'); bindBtn('btn-select', 'select');
    // canvas taps (title/file-select/map/ending)
    const wrap = document.getElementById('screen-wrap');
    if (wrap) wrap.addEventListener('pointerdown', function (e) {
      const cv = wrap.querySelector('canvas'); if (!cv) return;
      const r = cv.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width * W, fy = (e.clientY - r.top) / r.height * H;
      const st = Z16.state;
      if (st === 'title' || st === 'ending' || st === 'gameover') { Input.pressed.start = true; }
      else if (st === 'file') { UI.handleFileTap(fx, fy); }
      else if (st === 'map7') { Input.pressed.select = true; }
    });
    // topbar
    const bs = document.getElementById('btn-sound'), bc = document.getElementById('btn-crt');
    if (bs) bs.addEventListener('click', function () { const m = !Audio.isMuted(); Audio.setMuted(m); bs.classList.toggle('off', m); bs.querySelector('.lbl').textContent = m ? 'MUTED' : 'SOUND'; Audio.sfx('menu'); });
    if (bc) bc.addEventListener('click', function () { crtOn = !crtOn; bc.classList.toggle('off', !crtOn); });
  }

  // ---------------- state / loop ----------------
  Z16.state = 'title'; Z16.frameCount = 0; Z16.ready = false; Z16.errors = [];
  Z16.setState = function (s) { Z16.state = s; UI.set(s); };
  Z16.getState = function () { return Z16.state; };
  function recordError(e) {
    const msg = (e && e.message) ? e.message : String(e);
    Z16.errors.push(msg); if (Z16.errors.length > 20) Z16.errors.shift();
    if (window.console && console.error) console.error('[zelda16]', e);
  }
  let last = 0, fpsAvg = 60, fpsAcc = 0, fpsN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 1 / 60; if (dt > 0.05) dt = 0.05;
    fpsAcc += dt; fpsN++; if (fpsAcc >= 0.5) { fpsAvg = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
    const st = Z16.state;
    try { if (st === 'play') Game.update(dt); else UI.update(dt); } catch (err) { recordError(err); }
    const ctx = Z16.ctx;
    try {
      switch (st) {
        case 'title': UI.renderTitle(ctx); break;
        case 'file': UI.renderFileSelect(ctx); break;
        case 'play': Game.render(ctx); break;
        case 'pause': Game.render(ctx); UI.renderPause(ctx); break;
        case 'map7': UI.renderMap7(ctx); break;
        case 'ending': UI.renderEnding(ctx); break;
        case 'gameover': UI.renderGameOver(ctx); break;
        default: ctx.fillStyle = '#0a0c18'; ctx.fillRect(0, 0, W, H);
      }
    } catch (err) { recordError(err); ctx.fillStyle = '#0a0c18'; ctx.fillRect(0, 0, W, H); Z16.drawText(ctx, 'RENDER ERROR', 224, 120, { align: 'center', color: '#ff8a8a' }); }
    Input.pressed.a = Input.pressed.b = Input.pressed.start = Input.pressed.select = false;
    try { Audio.tick(); } catch (e) {}
    try { present(); } catch (e) { recordError(e); }
    Z16.frameCount++;
    if (!Z16.ready) Z16.ready = true;
  }

  // ---------------- debug / audit hooks ----------------
  window.__zelda16Debug = {
    isReady: function () { return Z16.ready === true; },
    getFrameCount: function () { return Z16.frameCount; },
    getState: function () { return Z16.state; },
    setState: function (s) { Z16.setState(s); },
    getAudioState: function () { return Audio.getState(); },
    getTelemetry: function () {
      return Object.assign({ state: Z16.state, frameCount: Z16.frameCount, fps: +fpsAvg.toFixed(1), errors: Z16.errors.slice(), audio: Audio.getState(), analyser: Object.assign({}, Audio.analyser.getStereo()), presenter: gl ? 'webgl2' : 'canvas2d' }, Game.getTelemetry());
    },
    warp: function (cx, cy, tx, ty) { Z16.setState('play'); Game.debugWarp(cx, cy, tx, ty); },
    dungeon: function (room) { Z16.setState('play'); Game.debugEnterDungeon(room || null); },
    give: function (o) { Game.debugGive(o); },
    killEnemies: function () { Game.debugKillEnemies(); },
    setPos: function (x, y) { const G = Game.get(); if (G) { G.player.x = x; G.player.y = y; } },
    enemyPositions: function () { const G = Game.get(); return G ? G.enemies.filter(function (e) { return !e.dead; }).map(function (e) { return { t: e.type, x: Math.round(e.x), y: Math.round(e.y), hp: e.hp }; }) : []; },
    openChest: function (id) { return Game.debugOpenChest(id); },
    rescueReady: function () { Game.debugRescueReady(); },
    setUnlocked: function () { Game.debugSetUnlocked(); },
    setCrt: function (v) { crtOn = !!v; },
    setPartUnequipped: function () {},
    hold: function (key, v) { Input[key] = !!v; if (v && (key === 'a' || key === 'b' || key === 'start' || key === 'select')) Input.pressed[key] = true; },
    press: function (key) { Input.pressed[key] = true; if (key === 'a' || key === 'b' || key === 'start' || key === 'select') Input[key] = true; },
    release: function (key) { Input[key] = false; },
    clearSave: function () { try { localStorage.removeItem('zelda16-save-v1'); } catch (e) {} },
    startSlot: function (i) { Z16.setState('play'); Game.startSlot(i); },
    spawnEnemy: function (t, x, y) { const G = Game.get(); if (G) Game.spawnEnemy(t, x, y); },
    analyser: Audio.analyser
  };
  window.__zelda16AudioAnalyser = Audio.analyser;

  // ---------------- boot ----------------
  function boot() {
    try { initPresenter(); } catch (e) { recordError(e); }
    try { bindInputs(); } catch (e) { recordError(e); }
    Z16.setState('title');
    try { Audio.playMusic('title'); } catch (e) {}
    requestAnimationFrame(function (ts) { last = ts; requestAnimationFrame(frame); });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
