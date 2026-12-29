/* audio.js - SPC700-inspired stereo synth, reverb/chorus, sequencer, SFX, adaptive ambience */
(function () {
  const Z16 = window.Z16, Audio = (Z16.Audio = {});
  let ctx = null, master = null, comp = null, instrBus = null, sfxBus = null, musicBus = null, reverb = null, reverbIn = null;
  let analyserL = null, analyserR = null, splitter = null;
  let noiseBuf = null, unlocked = false, muted = false, ready = false;
  let pendingTrack = null, trackName = null, track = null, step = 0, nextNoteTime = 0, stepDur = 0.125;
  let musicGain = 0.9, masterLevel = 0.88;
  let ambientName = 'none', ambientNext = 0;
  const FFT = 2048;

  // ---------- Analyser API (stable object exposed on window) ----------
  const bufL = new Float32Array(FFT), bufR = new Float32Array(FFT);
  const analyserAPI = {
    fftSize: FFT,
    initialised: false,
    last: { left: 0, right: 0, rms: 0, mono: 0, peak: 0, dbfs: -120 },
    getFloatTimeDomainData: function (out) {
      if (!analyserL || !analyserR) { for (let i = 0; i < out.length; i++) out[i] = 0; return out; }
      analyserL.getFloatTimeDomainData(bufL); analyserR.getFloatTimeDomainData(bufR);
      const n = Math.min(out.length, bufL.length);
      for (let i = 0; i < n; i++) out[i] = (bufL[i] + bufR[i]) * 0.5;
      return out;
    },
    getStereo: function () {
      if (!analyserL || !analyserR) return { left: 0, right: 0, rms: 0, peak: 0, dbfs: -120, state: ctx ? ctx.state : 'none' };
      analyserL.getFloatTimeDomainData(bufL); analyserR.getFloatTimeDomainData(bufR);
      let sL = 0, sR = 0, pk = 0;
      for (let i = 0; i < FFT; i++) {
        const l = bufL[i], r = bufR[i]; sL += l * l; sR += r * r;
        const a = Math.abs(l); if (a > pk) pk = a; const b = Math.abs(r); if (b > pk) pk = b;
      }
      const rmsL = Math.sqrt(sL / FFT), rmsR = Math.sqrt(sR / FFT), rms = Math.sqrt((sL + sR) / (2 * FFT));
      const stat = { left: +rmsL.toFixed(4), right: +rmsR.toFixed(4), rms: +rms.toFixed(4),
        peak: +pk.toFixed(4), dbfs: rms > 1e-6 ? +(20 * Math.log10(rms)).toFixed(1) : -120, state: ctx ? ctx.state : 'none' };
      analyserAPI.last = stat; return stat;
    },
    getRMS: function () { return analyserAPI.getStereo().rms; }
  };
  Audio.analyser = analyserAPI;
  window.__zelda16AudioAnalyser = analyserAPI;

  // ---------- noise & impulse responses ----------
  function makeNoise(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      }
    }
    return buf;
  }
  function makeImpulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, w = Math.random() * 2 - 1;
        lp = lp * 0.72 + w * 0.28;
        const pre = i < 0.014 * ctx.sampleRate ? 0 : Math.pow(1 - t, decay);
        d[i] = lp * pre * (ch === 0 ? 0.92 : 0.88);
      }
    }
    return buf;
  }

  Audio.init = function () {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC({ latencyHint: 'interactive' });
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      instrBus = ctx.createGain(); instrBus.gain.value = 1.0;
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.85;
      musicBus = ctx.createGain(); musicBus.gain.value = musicGain;
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.22;
      master = ctx.createGain(); master.gain.value = muted ? 0 : masterLevel;
      // reverb send/return
      reverb = ctx.createConvolver(); reverb.buffer = makeImpulse(2.2, 2.4);
      reverbIn = ctx.createGain(); reverbIn.gain.value = 1.0;
      const reverbReturn = ctx.createGain(); reverbReturn.gain.value = 0.42;
      reverbIn.connect(reverb); reverb.connect(reverbReturn); reverbReturn.connect(instrBus);
      // routing
      musicBus.connect(instrBus); sfxBus.connect(instrBus); instrBus.connect(comp); comp.connect(master);
      master.connect(ctx.destination);
      splitter = ctx.createChannelSplitter(2); master.connect(splitter);
      analyserL = ctx.createAnalyser(); analyserR = ctx.createAnalyser();
      analyserL.fftSize = FFT; analyserR.fftSize = FFT; analyserL.smoothingTimeConstant = 0; analyserR.smoothingTimeConstant = 0;
      splitter.connect(analyserL, 0); splitter.connect(analyserR, 1);
      noiseBuf = makeNoise(2.0);
      ready = true;
      if (pendingTrack) { const t = pendingTrack; pendingTrack = null; Audio.playMusic(t); }
      return true;
    } catch (e) { ctx = null; ready = false; return false; }
  };

  Audio.unlock = function () {
    try {
      if (!ctx) Audio.init();
      if (ctx && ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
      if (ctx && ctx.state === 'running') unlocked = true;
      if (ctx && ctx.state === 'suspended') { ctx.resume(); }
    } catch (e) {}
  };
  Audio.isUnlocked = function () { return !!(ctx && ctx.state === 'running'); };
  Audio.setMuted = function (m) {
    muted = !!m;
    try { if (master) master.gain.setTargetAtTime(muted ? 0 : masterLevel, ctx.currentTime, 0.03); } catch (e) {}
  };
  Audio.isMuted = function () { return muted; };
  Audio.setMasterLevel = function (v) { masterLevel = v; try { if (master && !muted) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); } catch (e) {} };
  Audio.getState = function () { return { state: ctx ? ctx.state : 'none', ready, unlocked, muted, track: trackName, ambient: ambientName, master: masterLevel, musicGain, now: ctx ? +ctx.currentTime.toFixed(2) : 0, step: step, total: track ? track.total : 0 }; };
  Audio.getContext = function () { return ctx; };

  // ---------- synth voices (SPC700-style warm instruments + stereo chorus) ----------
  function mf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function panNode(pan, dest) {
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Z16.clamp(pan || 0, -1, 1); p.connect(dest); return p; }
    const p = ctx.createGain(); p.connect(dest); return p;
  }
  function revSend(node, amt) { if (amt <= 0) return; const g = ctx.createGain(); g.gain.value = amt; node.connect(g); g.connect(reverbIn); }
  function adsr(g, t, dur, a, peak, sus, rel) {
    a = Math.max(0.003, a); dur = Math.max(dur, a + 0.02);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    const susLvl = Math.max(0.0002, peak * sus);
    g.gain.setTargetAtTime(susLvl, t + a, 0.12);
    g.gain.setValueAtTime(susLvl, t + dur);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + rel);
  }
  const VOICES = {};
  VOICES.brass = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan, dest); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(320, t); lp.frequency.linearRampToValueAtTime(Math.min(3600, 1500 + f * 2.2), t + 0.06); lp.frequency.setTargetAtTime(Math.min(1600, 700 + f), t + 0.08, 0.25);
    const g = ctx.createGain(); adsr(g, t, dur, 0.028, vol, 0.72, 0.16);
    for (const det of [-5, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.25); }
    const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = f / 2; const sg = ctx.createGain(); sg.gain.value = 0.16; sub.connect(sg); sg.connect(lp); sub.start(t); sub.stop(t + dur + 0.25);
    lp.connect(g); g.connect(out); revSend(g, 0.22);
  };
  VOICES.strings = function (f, t, dur, vol, pan, dest) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2600, 900 + f * 2.0); lp.Q.value = 0.7;
    const g = ctx.createGain(); adsr(g, t, dur, 0.14, vol, 0.85, 0.42);
    const gL = panNode((pan || 0) - 0.55, dest), gR = panNode((pan || 0) + 0.55, dest);
    const gC = panNode(pan || 0, dest);
    const mixL = ctx.createGain(); mixL.gain.value = 0.5; const mixR = ctx.createGain(); mixR.gain.value = 0.5;
    for (const det of [-9, 0, 9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.5);
    }
    lp.connect(g); g.connect(gC); g.connect(gL); g.connect(gR);
    g.connect(mixL); g.connect(mixR);
    revSend(g, 0.42);
  };
  VOICES.flute = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan, dest); const g = ctx.createGain(); adsr(g, t, dur, 0.055, vol, 0.82, 0.16);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; const g2 = ctx.createGain(); g2.gain.value = 0.28; o2.connect(g2); g2.connect(g);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2; const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, dur)); lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    o.connect(g); o.start(t); o.stop(t + dur + 0.3); o2.start(t); o2.stop(t + dur + 0.3); lfo.start(t); lfo.stop(t + dur + 0.3);
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(5200, f * 3); bp.Q.value = 2.2;
    const ng = ctx.createGain(); ng.gain.value = vol * 0.14;
    ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(t); ns.stop(t + dur + 0.2);
    g.connect(out); revSend(g, 0.3);
  };
  VOICES.harp = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan, dest); const g = ctx.createGain();
    const len = Math.min(0.9, Math.max(0.18, dur + 0.25));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(1200, t + len);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f * 2.0; o2.detune.value = 3; const g2 = ctx.createGain(); g2.gain.value = 0.16; o2.connect(g2); g2.connect(lp);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); o2.start(t); o2.stop(t + len + 0.05);
    revSend(g, 0.38);
  };
  VOICES.bell = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan, dest); const g = ctx.createGain();
    const len = Math.min(1.6, Math.max(0.35, dur + 0.5));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const parts = [[1, 1], [2.01, 0.4], [3.02, 0.22], [4.9, 0.1]];
    for (const [mul, amp] of parts) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mul; const pg = ctx.createGain(); pg.gain.value = amp; o.connect(pg); pg.connect(g); o.start(t); o.stop(t + len + 0.05); }
    g.connect(out); revSend(g, 0.5);
  };
  VOICES.choir = function (f, t, dur, vol, pan, dest) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(1500, 600 + f * 2); lp.Q.value = 0.9;
    const g = ctx.createGain(); adsr(g, t, dur, 0.22, vol, 0.88, 0.5);
    const out = panNode(pan, dest);
    for (const det of [-11, 0, 11]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.6); }
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f; const g2 = ctx.createGain(); g2.gain.value = 0.35; o2.connect(g2); g2.connect(lp); o2.start(t); o2.stop(t + dur + 0.6);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 4.8; const lg = ctx.createGain(); lg.gain.value = 5; lfo.connect(lg); lg.connect(lp.detune); lfo.start(t); lfo.stop(t + dur + 0.6);
    lp.connect(g); g.connect(out); revSend(g, 0.58);
  };
  VOICES.bass = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan || 0, dest); const g = ctx.createGain(); adsr(g, t, dur, 0.012, vol, 0.68, 0.09);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(300, Math.min(1200, 320 + f * 2)); lp.Q.value = 0.9;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f; const g2 = ctx.createGain(); g2.gain.value = 0.35; o2.connect(g2); g2.connect(lp);
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = f; const sg = ctx.createGain(); sg.gain.value = 0.4; sub.connect(sg); sg.connect(lp);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.15); o2.start(t); o2.stop(t + dur + 0.15); sub.start(t); sub.stop(t + dur + 0.15);
  };
  VOICES.organ = function (f, t, dur, vol, pan, dest) {
    const out = panNode(pan, dest); const g = ctx.createGain(); adsr(g, t, dur, 0.02, vol, 0.8, 0.12);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2400, 900 + f * 2.5);
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2; const g2 = ctx.createGain(); g2.gain.value = 0.4; o2.connect(g2); g2.connect(lp);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.2); o2.start(t); o2.stop(t + dur + 0.2); revSend(g, 0.3);
  };
  Audio.VOICES = VOICES;

  // ---------- percussion ----------
  function noiseSrc(t, dur, rate) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate || 1;
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
  }
  function dKick(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(175, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    o.connect(g); o.start(t); o.stop(t + 0.2);
    const n = noiseSrc(t, 0.03, 1.4); const ng = ctx.createGain(); ng.gain.value = vol * 0.25; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; n.connect(lp); lp.connect(ng); ng.connect(sfxBus);
  }
  function dSnare(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    const n = noiseSrc(t, 0.18, 1.0); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1850; bp.Q.value = 0.7; n.connect(bp); bp.connect(g);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(215, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08); const og = ctx.createGain(); og.gain.value = vol * 0.5; og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og); og.connect(sfxBus); o.start(t); o.stop(t + 0.12);
  }
  function dHat(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    const n = noiseSrc(t, 0.06, 1.7); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; n.connect(hp); hp.connect(g);
  }
  function dTimpani(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(78, t + 0.3); o.connect(g); o.start(t); o.stop(t + 0.65);
    const n = noiseSrc(t, 0.12, 0.8); const ng = ctx.createGain(); ng.gain.value = vol * 0.4; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; n.connect(lp); lp.connect(ng); ng.connect(sfxBus);
  }
  function dCrash(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    const n = noiseSrc(t, 0.85, 1.1); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4800; n.connect(hp); hp.connect(g);
  }
  function dShaker(t, vol) {
    const g = ctx.createGain(); g.connect(sfxBus); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    const n = noiseSrc(t, 0.08, 1.5); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 1.4; n.connect(bp); bp.connect(g);
  }
  const DRUMS = { k: dKick, s: dSnare, h: dHat, t: dTimpani, c: dCrash, x: dShaker };

  // ---------- generic SFX helpers ----------
  function sfxNoise(t, dur, ftype, freq, q, vol, pan, sweepTo, rev) {
    const n = noiseSrc(t, dur, 1.0);
    const fl = ctx.createBiquadFilter(); fl.type = ftype; fl.frequency.setValueAtTime(freq, t); if (sweepTo) fl.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); fl.Q.value = q || 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = panNode(pan || 0, sfxBus); n.connect(fl); fl.connect(g); g.connect(p); revSend(g, rev || 0.12);
  }
  function sfxTone(type, f0, f1, t, dur, vol, pan, rev, delay) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (delay || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = panNode(pan || 0, sfxBus); o.connect(g); g.connect(p); revSend(g, rev || 0.1);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function sfxNote(inst, midi, t, dur, vol, pan) { VOICES[inst](mf(midi), t, dur, vol, pan || 0, sfxBus); }

  // ---------- SFX table ----------
  const SFX = {
    menu: function (t) { sfxTone('square', 880, 880, t, 0.05, 0.18); },
    menuSel: function (t) { sfxTone('square', 660, 660, t, 0.05, 0.18); sfxTone('square', 990, 990, t + 0.06, 0.07, 0.18); },
    text: function (t) { sfxTone('triangle', 620, 620, t, 0.045, 0.12); },
    sword: function (t) { sfxNoise(t, 0.18, 'bandpass', 900, 1.2, 0.5, -0.2, 3200, 0.2); sfxTone('sawtooth', 620, 240, t, 0.14, 0.2); },
    spin: function (t) { sfxNoise(t, 0.45, 'bandpass', 700, 1.0, 0.6, 0, 2600, 0.25); sfxTone('sawtooth', 500, 900, t, 0.35, 0.18); sfxNoise(t + 0.12, 0.35, 'bandpass', 1200, 1.2, 0.4, 0.2, 3600, 0.2); },
    hit: function (t) { sfxNoise(t, 0.12, 'lowpass', 1600, 0.7, 0.6, 0, 400, 0.1); sfxTone('sine', 220, 70, t, 0.14, 0.5); },
    hitMetal: function (t) { sfxNoise(t, 0.1, 'bandpass', 2600, 3, 0.45, 0, 1200, 0.15); sfxTone('triangle', 980, 520, t, 0.2, 0.3, 0, 0.25); },
    enemyDie: function (t) { sfxNoise(t, 0.3, 'bandpass', 1400, 0.8, 0.5, 0, 300, 0.2); sfxTone('square', 520, 120, t, 0.28, 0.25); },
    hurt: function (t) { sfxTone('sawtooth', 420, 110, t, 0.32, 0.55, 0, 0.18); sfxNoise(t, 0.16, 'lowpass', 900, 0.8, 0.5, 0, 200, 0.1); },
    heart: function (t) { [76, 80, 84].forEach(function (m, i) { sfxNote('bell', m, t + i * 0.07, 0.3, 0.3); }); },
    rupee: function (t) { sfxNote('bell', 91, t, 0.2, 0.26, -0.2); sfxNote('bell', 96, t + 0.06, 0.25, 0.26, 0.2); },
    key: function (t) { sfxNote('bell', 84, t, 0.3, 0.3); sfxNote('bell', 91, t + 0.08, 0.35, 0.3); sfxNote('harp', 96, t + 0.16, 0.3, 0.22); },
    chest: function (t) { sfxNoise(t, 0.14, 'lowpass', 500, 1, 0.5, 0, 180, 0.1); sfxTone('sine', 180, 90, t, 0.16, 0.5); [72, 76, 79, 84].forEach(function (m, i) { sfxNote('bell', m, t + 0.12 + i * 0.07, 0.35, 0.28); }); },
    itemGet: function (t) { sfxTone('sine', 180, 80, t, 0.18, 0.5); [67, 72, 76, 79, 84, 88, 91].forEach(function (m, i) { sfxNote('brass', m, t + 0.1 + i * 0.11, 0.3, 0.25); }); sfxNote('bell', 96, t + 0.88, 0.6, 0.3); },
    door: function (t) { sfxNoise(t, 0.4, 'lowpass', 420, 0.7, 0.6, 0, 120, 0.2); sfxTone('triangle', 110, 60, t, 0.35, 0.4); },
    locked: function (t) { sfxNoise(t, 0.1, 'lowpass', 700, 1, 0.5); sfxNoise(t + 0.14, 0.1, 'lowpass', 600, 1, 0.45); sfxTone('square', 160, 120, t, 0.2, 0.15); },
    placeBomb: function (t) { sfxNoise(t, 0.4, 'highpass', 3000, 0.7, 0.2, 0, 6000, 0.05); sfxNote('bell', 88, t, 0.2, 0.14); },
    bomb: function (t) { sfxNoise(t, 0.7, 'lowpass', 1400, 0.6, 1.0, 0, 90, 0.3); sfxTone('sine', 160, 34, t, 0.5, 0.9, 0, 0.2); sfxNoise(t + 0.02, 0.35, 'bandpass', 500, 0.6, 0.7, 0.3, 1800, 0.2); },
    bow: function (t) { sfxNoise(t, 0.12, 'bandpass', 2200, 2.5, 0.45, 0.1, 700, 0.12); sfxTone('sawtooth', 720, 260, t, 0.1, 0.25); },
    arrowHit: function (t) { sfxNoise(t, 0.1, 'bandpass', 1800, 2, 0.4, 0, 600, 0.1); sfxTone('sine', 240, 90, t, 0.1, 0.3); },
    splash: function (t) { sfxNoise(t, 0.2, 'bandpass', 1200, 0.8, 0.35, 0, 2600, 0.15); },
    bossRoar: function (t) { sfxTone('sawtooth', 95, 55, t, 0.8, 0.75, 0, 0.35); sfxNoise(t, 0.7, 'bandpass', 260, 0.8, 0.55, 0, 800, 0.3); sfxTone('square', 150, 60, t + 0.05, 0.6, 0.25); },
    bossHit: function (t) { sfxTone('sine', 140, 45, t, 0.3, 0.7); sfxNoise(t, 0.2, 'bandpass', 900, 1.2, 0.6, 0, 300, 0.2); sfxTone('triangle', 520, 180, t, 0.18, 0.25, 0.2, 0.2); },
    bossDie: function (t) { sfxNoise(t, 1.3, 'lowpass', 2200, 0.5, 1.0, 0, 60, 0.4); sfxTone('sine', 200, 32, t, 1.0, 0.9); sfxTone('sawtooth', 300, 40, t + 0.1, 1.2, 0.35, 0, 0.3); },
    bossStomp: function (t) { sfxTone('sine', 120, 38, t, 0.4, 0.9, 0, 0.2); sfxNoise(t, 0.3, 'lowpass', 800, 0.6, 0.7, 0, 150, 0.2); },
    bossSpore: function (t) { sfxTone('sawtooth', 340, 140, t, 0.22, 0.3, 0.2, 0.2); sfxNoise(t, 0.18, 'bandpass', 1500, 1.2, 0.3, 0.2, 600, 0.15); },
    step: function (t, p) { sfxNoise(t, 0.06, 'lowpass', 360 + (p || 0) * 90, 0.9, 0.18, 0, 140, 0.04); },
    secret: function (t) { [79, 84, 88, 91, 96].forEach(function (m, i) { sfxNote('bell', m, t + i * 0.08, 0.4, 0.28); }); },
    fanfare: function (t) { [72, 72, 72, 76, 79, 84, 88, 91, 96].forEach(function (m, i) { sfxNote('brass', m, t + i * 0.16, i === 8 ? 0.9 : 0.22, 0.3); }); sfxNote('bell', 96, t + 1.2, 1.2, 0.3); },
    unlock: function (t) { sfxNoise(t, 0.15, 'lowpass', 600, 1, 0.4); sfxTone('square', 520, 880, t + 0.05, 0.12, 0.2); }
  };
  Audio.sfx = function (name, opts) {
    try {
      if (!ctx || ctx.state !== 'running' || muted) return;
      const fn = SFX[name]; if (!fn) return;
      fn(ctx.currentTime + 0.001, opts || 0);
    } catch (e) {}
  };

  // ---------- music theory helpers ----------
  const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function noteToMidi(n) {
    const m = n.match(/^([a-g])([#b]?)(-?\d)$/i); if (!m) return 60;
    return (parseInt(m[3], 10) + 1) * 12 + SEMI[m[1].toUpperCase() + (m[2] || '')];
  }
  function parseMelody(str) {
    const out = []; let step = 0;
    for (const tok of str.trim().split(/\s+/)) {
      const [nn, len] = tok.split(':'); const d = parseInt(len || '1', 10);
      if (nn !== 'r' && nn !== '-') out.push({ step: step, len: d, midi: noteToMidi(nn) });
      step += d;
    }
    return out;
  }
  function chordTones(name) {
    const m = name.match(/^([A-G][#b]?)(.*)$/); const root = SEMI[m[1]]; const suf = m[2] || '';
    let iv = [0, 4, 7];
    if (suf === 'm') iv = [0, 3, 7];
    else if (suf === '7') iv = [0, 4, 7, 10];
    else if (suf === 'm7') iv = [0, 3, 7, 10];
    else if (suf === 'dim') iv = [0, 3, 6];
    else if (suf === 'sus') iv = [0, 5, 7];
    else if (suf === 'maj7') iv = [0, 4, 7, 11];
    else if (suf === 'add9') iv = [0, 4, 7, 14];
    return iv.map(function (i) { return root + i; });
  }

  // ---------- ORIGINAL CLEAN-ROOM SCORE (12 tracks) ----------
  // chords: one chord per bar; lead: 16th-step notation by cumulative durations.
  const TRACKS = {
    title: {
      bpm: 72, chords: ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'],
      leadInst: 'flute', leadVol: 0.30, leadPan: -0.1,
      lead: 'a4:4 d5:4 f#5:4 a5:4 e5:4 c#5:4 a4:6 r:2 b4:4 d5:4 f#5:4 b5:4 g5:4 f#5:4 d5:6 r:2 a4:4 d5:4 f#5:4 a5:4 e5:4 c#5:4 a4:6 r:2 g4:4 b4:4 d5:4 g5:4 a5:4 f#5:4 e5:6 r:2',
      lead2Inst: 'strings', lead2Vol: 0.2, lead2: 'f#4:16 e4:16 d4:16 d4:16 f#4:16 e4:16 d4:16 e4:16',
      padInst: 'strings', padVol: 0.16, bassStyle: 'half', bassVol: 0.24, arpInst: 'harp', arpStyle: '8', arpVol: 0.13, drumStyle: 'none', drumVol: 0
    },
    forest: {
      bpm: 104, chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D'],
      leadInst: 'flute', leadVol: 0.28, leadPan: -0.05,
      lead: 'd5:2 g5:2 b5:4 a5:2 g5:2 d5:4 e5:2 f#5:2 a5:4 d6:2 a5:2 f#5:4 e5:2 g5:2 b5:4 a5:2 g5:2 e5:4 c5:2 e5:2 g5:4 e5:4 c5:4 d5:2 g5:2 b5:4 d6:2 b5:2 g5:4 a5:2 f#5:2 d5:4 f#5:2 a5:2 d6:4 c6:2 b5:2 g5:4 e5:2 g5:2 c6:4 a5:4 f#5:4 g5:6 r:2',
      padInst: 'strings', padVol: 0.12, bassStyle: 'half', bassVol: 0.26, arpInst: 'harp', arpStyle: '16', arpVol: 0.13, drumStyle: 'soft', drumVol: 0.22
    },
    field: {
      bpm: 126, chords: ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'],
      leadInst: 'brass', leadVol: 0.24, leadPan: -0.05,
      lead: 'd5:2 f#5:2 a5:4 d6:3 a5:1 f#5:2 a5:2 e5:2 g#5:2 b5:4 e6:2 b5:2 g#5:4 f#5:2 b5:2 d6:4 c#6:2 b5:2 f#5:4 g5:2 b5:2 d6:4 b5:4 g5:4 a5:2 d6:2 f#6:4 d6:2 a5:2 f#5:4 e5:2 a5:2 c#6:4 a5:2 e5:2 c#5:4 g5:2 b5:2 d6:4 e6:2 d6:2 b5:4 a5:4 c#6:4 d6:6 r:2',
      lead2Inst: 'strings', lead2Vol: 0.17, lead2: 'f#4:8 a4:8 e4:8 c#5:8 d4:8 f#4:8 g4:8 b4:8 f#4:8 a4:8 e4:8 a4:8 g4:8 b4:8 e4:8 a4:8',
      padInst: 'strings', padVol: 0.13, bassStyle: 'pump', bassVol: 0.28, arpInst: 'harp', arpStyle: '16', arpVol: 0.12, drumStyle: 'hero', drumVol: 0.28
    },
    village: {
      bpm: 110, chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
      leadInst: 'flute', leadVol: 0.27, leadPan: 0.06,
      lead: 'e5:2 g5:2 c6:4 g5:2 e5:2 g5:4 f5:2 a5:2 c6:4 a5:2 f5:2 a5:4 g5:2 b5:2 d6:4 b5:2 g5:2 b5:4 e6:4 c6:2 g5:2 e5:4 c5:4 a5:2 c6:2 e6:4 c6:2 a5:2 e5:4 f5:2 a5:2 c6:4 a5:2 f5:2 c5:4 g5:2 b5:2 d6:4 b5:2 g5:2 d5:4 e5:2 g5:2 c6:8 r:4',
      padInst: 'strings', padVol: 0.13, bassStyle: 'half', bassVol: 0.26, arpInst: 'harp', arpStyle: '16', arpVol: 0.14, drumStyle: 'soft', drumVol: 0.22
    },
    water: {
      bpm: 96, chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'],
      leadInst: 'flute', leadVol: 0.29, leadPan: -0.1,
      lead: 'a4:4 c5:4 f5:4 a5:4 g5:2 e5:2 g5:4 c5:4 e5:4 f5:2 a5:2 d6:4 a5:2 f5:2 d5:4 d5:2 f5:2 bb5:4 g5:4 d5:4 a4:4 c5:4 f5:4 a5:4 c6:4 a5:2 g5:2 e5:4 g5:4 bb5:2 d6:2 f6:4 d6:2 bb5:2 f5:4 c6:4 g5:4 f5:6 r:2',
      padInst: 'strings', padVol: 0.15, bassStyle: 'half', bassVol: 0.25, arpInst: 'harp', arpStyle: '16', arpVol: 0.16, drumStyle: 'none', drumVol: 0
    },
    mountain: {
      bpm: 100, chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'D'],
      leadInst: 'flute', leadVol: 0.28, leadPan: 0.05,
      lead: 'e5:4 g5:4 b5:4 e6:4 d6:2 c6:2 g5:4 c6:4 g5:4 b5:2 a5:2 g5:4 d6:4 b5:4 a5:2 f#5:2 d5:4 f#5:2 a5:2 d6:4 e5:4 g5:4 b5:4 e6:4 c6:2 b5:2 g5:4 e5:4 c5:4 a5:2 c6:2 e6:4 c6:2 a5:2 e5:4 d6:4 a5:4 b5:6 r:2',
      padInst: 'strings', padVol: 0.16, bassStyle: 'half', bassVol: 0.26, arpInst: 'harp', arpStyle: '16', arpVol: 0.12, drumStyle: 'march', drumVol: 0.22
    },
    dungeon: {
      bpm: 92, chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'],
      leadInst: 'bell', leadVol: 0.24, leadPan: -0.08,
      lead: 'd5:4 f5:2 e5:2 d5:4 a4:4 bb4:4 d5:4 f5:4 d5:4 g4:4 bb4:4 d5:4 g5:4 a4:4 c#5:4 e5:6 r:2 d5:4 f5:2 e5:2 d5:4 a4:4 bb4:4 d5:4 f5:2 e5:2 d5:4 g5:2 f5:2 d5:4 bb4:4 d5:4 a4:4 e5:4 c#5:4 a4:4',
      padInst: 'choir', padVol: 0.17, bassStyle: 'ballad', bassVol: 0.27, arpInst: 'harp', arpStyle: '8', arpVol: 0.1, drumStyle: 'dungeon', drumVol: 0.24
    },
    desert: {
      bpm: 118, chords: ['Am', 'G', 'Am', 'Em', 'Am', 'G', 'F', 'E'],
      leadInst: 'flute', leadVol: 0.28, leadPan: 0.1,
      lead: 'a4:2 c5:2 e5:2 d5:2 c5:2 b4:2 a4:4 g4:2 b4:2 d5:2 c5:2 b4:2 a4:2 g4:4 a4:2 c5:2 e5:2 g5:2 f5:2 e5:2 c5:4 e5:4 b4:2 e4:2 g4:4 b4:4 a4:2 c5:2 e5:2 d5:2 c5:2 b4:2 a4:4 g4:2 b4:2 d5:2 c5:2 b4:2 a4:2 g4:4 f4:2 a4:2 c5:2 e5:4 d5:2 c5:4 e5:4 b4:4 e4:6 r:2',
      padInst: 'strings', padVol: 0.12, bassStyle: 'pump2', bassVol: 0.27, arpInst: 'harp', arpStyle: '8', arpVol: 0.15, drumStyle: 'tribal', drumVol: 0.3
    },
    volcano: {
      bpm: 132, chords: ['Em', 'D', 'C', 'B', 'Em', 'D', 'C', 'B'],
      leadInst: 'brass', leadVol: 0.25, leadPan: -0.05,
      lead: 'e5:2 e5:2 g5:2 e5:2 b5:4 a5:2 g5:2 d5:2 d5:2 f#5:2 d5:2 a5:4 g5:2 f#5:2 c5:2 c5:2 e5:2 c5:2 g5:4 f5:2 e5:2 b4:2 b4:2 d#5:2 b4:2 f#5:4 e5:4 e6:2 d6:2 b5:2 g5:2 e5:4 g5:4 a5:2 f#5:2 d5:2 f#5:2 a5:4 d6:4 g5:2 e5:2 c5:2 e5:2 g5:4 c6:4 f#5:4 b5:4 e6:6 r:2',
      padInst: 'strings', padVol: 0.12, bassStyle: 'pump', bassVol: 0.28, arpInst: 'harp', arpStyle: '16', arpVol: 0.12, drumStyle: 'boss', drumVol: 0.27
    },
    boss: {
      bpm: 146, chords: ['Em', 'C', 'D', 'B', 'Em', 'C', 'D', 'B'],
      leadInst: 'brass', leadVol: 0.26, leadPan: 0,
      lead: 'e5:2 b4:2 e5:2 g5:2 b5:4 a5:2 g5:2 e5:2 b4:2 e5:2 g5:2 c6:4 b5:2 g5:2 d5:2 a4:2 d5:2 f#5:2 a5:4 g5:2 f#5:2 b4:2 d#5:2 f#5:2 b5:2 d#6:4 b5:4 e6:2 e6:2 b5:2 g5:2 e6:2 d6:2 b5:4 c6:2 c6:2 g5:2 e5:2 c6:2 b5:2 g5:4 d6:2 d6:2 a5:2 f#5:2 d6:2 c6:2 a5:4 b5:2 f#5:2 b5:2 d#6:2 f#6:4 r:4',
      lead2Inst: 'strings', lead2Vol: 0.16, lead2: 'e4:8 e4:8 c4:8 e4:8 d4:8 d4:8 b3:8 d#4:8 e4:8 b4:8 c4:8 e4:8 d4:8 a4:8 b3:8 f#4:8',
      padInst: 'choir', padVol: 0.13, bassStyle: 'pump', bassVol: 0.3, arpInst: 'harp', arpStyle: '16', arpVol: 0.13, drumStyle: 'boss', drumVol: 0.32
    },
    ending: {
      bpm: 96, chords: ['D', 'G', 'A', 'D', 'D', 'Bm', 'G', 'A'],
      leadInst: 'flute', leadVol: 0.29, leadPan: -0.08,
      lead: 'd5:4 f#5:4 a5:4 d6:4 b5:4 d6:2 b5:2 g5:4 b5:4 a5:4 c#6:4 e6:4 a5:4 d6:4 a5:4 d5:8 f#6:4 d6:4 a5:4 f#5:4 b5:2 d6:2 f#6:4 d6:2 b5:2 f#5:4 g5:2 b5:2 d6:4 b5:4 g5:4 a5:4 e5:4 d5:8',
      lead2Inst: 'brass', lead2Vol: 0.16, lead2: 'f#4:8 a4:8 g4:8 b4:8 a4:8 c#5:8 f#4:8 a4:8 a4:8 d5:8 b4:8 d5:8 b4:8 d5:8 e4:8 a4:8',
      padInst: 'strings', padVol: 0.16, bassStyle: 'half', bassVol: 0.25, arpInst: 'harp', arpStyle: '16', arpVol: 0.14, drumStyle: 'soft', drumVol: 0.2
    }
  };

  // ---------- track compiler: turns score + chord chart into a 16th-note event list ----------
  const BASS_PAT = {
    half: [[0, 6, 0], [8, 6, 7]], walk: [[0, 4, 0], [4, 4, 7], [8, 4, 0], [12, 4, 10]],
    pump: [[0, 2, 0], [2, 2, 0], [4, 2, 0], [8, 2, 0], [10, 2, 0], [12, 2, 0], [14, 2, 7]],
    pump2: [[0, 3, 0], [4, 3, 0], [8, 3, 7], [12, 3, 7]], ballad: [[0, 10, 0], [8, 6, 7]]
  };
  const DRUM_PAT = {
    hero: ['k.h.s.h.k.h.shh.', 'k.h.s.h.k.h.s.h.'],
    soft: ['k...h...k...h..s', 'k...h...k.h.h..s'],
    march: ['k...k.h.k...k.hs', 'k...k.h.k.h.k.hs'],
    dungeon: ['t.......k...h...', 't...h...k..h..h.'],
    boss: ['k.hks.hkk.h.s.hh', 'k.hks.h.k.hks.hs'],
    tribal: ['k..h..k.k..h.h..', 'k..h..k.k.h.h...'],
    none: []
  };
  const ARP_IDX = [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 3, 2, 1, 0];
  function compileTrack(tk) {
    const bars = tk.chords.length, total = bars * 16;
    const stepDur = 60 / tk.bpm / 4;
    const events = []; for (let i = 0; i < total; i++) events.push([]);
    const add = function (step, ev) { if (step >= 0 && step < total) events[step].push(ev); };
    // lead & counter voice
    for (const n of parseMelody(tk.lead)) add(n.step, { k: 'voice', inst: tk.leadInst, midi: n.midi, dur: n.len * stepDur * 0.92, vol: tk.leadVol, pan: tk.leadPan || 0 });
    if (tk.lead2) for (const n of parseMelody(tk.lead2)) add(n.step, { k: 'voice', inst: tk.lead2Inst, midi: n.midi, dur: n.len * stepDur * 0.94, vol: tk.lead2Vol, pan: 0.25 });
    for (let bar = 0; bar < bars; bar++) {
      const tones = chordTones(tk.chords[bar]);
      const root = tones[0];
      const barStep = bar * 16;
      // pad
      if (tk.padInst && tk.padVol) {
        tones.forEach(function (m, i) { add(barStep, { k: 'voice', inst: tk.padInst, midi: m + 12 + (i === 2 ? -12 : 0), dur: 15.5 * stepDur, vol: tk.padVol * (i === 0 ? 0.9 : 0.75), pan: i === 0 ? -0.25 : i === 1 ? 0.25 : 0 }); });
      }
      // bass
      const bp = BASS_PAT[tk.bassStyle] || BASS_PAT.half;
      for (const [st, len, off] of bp) {
        const midi = 48 + root - 12 + off; // root octave 2
        add(barStep + st, { k: 'voice', inst: 'bass', midi: Math.min(midi, 50), dur: len * stepDur * 0.9, vol: tk.bassVol, pan: 0 });
      }
      // arpeggio
      if (tk.arpInst && tk.arpVol && tk.arpStyle !== 'off') {
        const stride = tk.arpStyle === '8' ? 2 : 1;
        for (let p = 0; p < 16; p += stride) {
          const idx = ARP_IDX[(p / stride) % 8] % tones.length;
          const oct = (p % 8 === 6) ? 36 : 24; // occasional sparkle an octave higher
          add(barStep + p, { k: 'voice', inst: tk.arpInst, midi: 48 + tones[idx] + oct - 12, dur: stride * stepDur * 0.8, vol: tk.arpVol * (p % 4 === 0 ? 1.0 : 0.72), pan: (p % 2 ? 0.3 : -0.3) });
        }
      }
      // drums
      const pats = DRUM_PAT[tk.drumStyle] || DRUM_PAT.none;
      if (pats.length && tk.drumVol) {
        const pat = pats[bar % pats.length];
        for (let p = 0; p < 16; p++) {
          const ch = pat[p]; if (!ch || ch === '.') continue;
          let mul = 1;
          if (ch === 'h') mul = 0.5; else if (ch === 'x') mul = 0.45; else if (ch === 'c') mul = 0.8;
          add(barStep + p, { k: 'drum', ch: ch, vol: tk.drumVol * mul });
        }
        if ((tk.drumStyle === 'hero' || tk.drumStyle === 'boss') && bar % 4 === 0) add(barStep, { k: 'drum', ch: 'c', vol: tk.drumVol * 0.55 });
      }
    }
    return { events: events, total: total, stepDur: stepDur, bpm: tk.bpm };
  }

  const MUSIC_MAP = { title: 'title', forest: 'forest', farm: 'forest', field: 'field', town: 'village', village: 'village', water: 'water', lake: 'water', coast: 'water', river: 'water',
    snow: 'mountain', mountain: 'mountain', graveyard: 'dungeon', grove: 'dungeon', marsh: 'dungeon', twilight: 'dungeon', quarry: 'dungeon', desert: 'desert', volcano: 'volcano', boss: 'boss', ending: 'ending', meadow: 'field' };
  Audio.MUSIC_MAP = MUSIC_MAP;

  Audio.playMusic = function (name) {
    const key = MUSIC_MAP[name] || name;
    if (!TRACKS[key]) { name = 'field'; }
    const finalKey = TRACKS[key] ? key : 'field';
    if (finalKey === trackName && track) return;
    trackName = finalKey;
    if (!ctx) { pendingTrack = finalKey; return; }
    if (!ready) { pendingTrack = finalKey; return; }
    track = compileTrack(TRACKS[finalKey]);
    step = 0;
    try {
      const now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(0.0001, now);
      musicBus.gain.linearRampToValueAtTime(musicGain, now + 0.4);
    } catch (e) {}
    nextNoteTime = ctx.currentTime + 0.08;
  };
  Audio.stopMusic = function () { trackName = null; track = null; try { if (ctx) musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); } catch (e) {} };
  Audio.currentTrack = function () { return trackName; };

  // ---------- adaptive ambience (procedural foley soundscape) ----------
  Audio.setAmbient = function (name) {
    ambientName = name || 'none'; ambientNext = ctx ? ctx.currentTime + 0.3 : 0;
  };
  let lastAmb = 0;
  function ambientBirds(t) {
    const base = 1900 + Math.random() * 1200;
    for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) {
      const tt = t + i * 0.11;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(base, tt); o.frequency.linearRampToValueAtTime(base * (1.18 + Math.random() * 0.25), tt + 0.05); o.frequency.linearRampToValueAtTime(base * 0.92, tt + 0.1);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.055, tt + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.12);
      const p = panNode(Math.random() * 1.4 - 0.7, instrBus); o.connect(g); g.connect(p); revSend(g, 0.45); o.start(tt); o.stop(tt + 0.15);
    }
  }
  function ambientWater(t) {
    const n = noiseSrc(t, 1.9, 0.55); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 1.9);
    n.connect(bp); bp.connect(lp); lp.connect(g); g.connect(instrBus);
    for (let i = 0; i < 4; i++) { const tt = t + 0.15 + Math.random() * 1.4; sfxTone('sine', 900 + Math.random() * 1400, 1800 + Math.random() * 800, tt, 0.05, 0.02, Math.random() * 1.2 - 0.6, 0.5); }
  }
  function ambientWind(t) {
    const n = noiseSrc(t, 2.6, 0.4); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(240, t); bp.frequency.linearRampToValueAtTime(520, t + 1.3); bp.frequency.linearRampToValueAtTime(280, t + 2.6); bp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 2.6);
    n.connect(bp); bp.connect(g); g.connect(instrBus);
  }
  function ambientRain(t) {
    const n = noiseSrc(t, 2.0, 0.9); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.04, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 2.0);
    n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(instrBus);
  }
  function ambientTorch(t) {
    for (let i = 0; i < 3; i++) sfxNoise(t + i * 0.08 + Math.random() * 0.05, 0.05, 'bandpass', 1300 + Math.random() * 900, 1.6, 0.025, (Math.random() * 1.2 - 0.6), 0, 0.15);
  }
  function ambientCrickets(t) {
    const f = 3800 + Math.random() * 700;
    for (let i = 0; i < 4; i++) sfxTone('sine', f, f, t + i * 0.06, 0.032, 0.018, Math.random() * 1.4 - 0.7, 0.4);
  }
  function ambientEvent(name, t) {
    if (name === 'forest' || name === 'meadow') { ambientBirds(t); if (Math.random() < 0.35) ambientWind(t); }
    else if (name === 'water') { ambientWater(t); if (Math.random() < 0.3) ambientBirds(t + 0.4); }
    else if (name === 'wind') { ambientWind(t); }
    else if (name === 'rain') { ambientRain(t); if (Math.random() < 0.4) ambientWater(t + 0.3); }
    else if (name === 'torch') { ambientTorch(t); if (Math.random() < 0.25) ambientCrickets(t + 0.2); }
    else if (name === 'night') { if (Math.random() < 0.7) ambientCrickets(t); else ambientBirds(t); }
    else if (name === 'cave') { sfxTone('sine', 55, 52, t, 1.8, 0.05, 0, 0.3); }
  }

  Audio.tick = function () {
    if (!ctx || !ready || ctx.state !== 'running') return;
    const now = ctx.currentTime, horizon = now + 0.22;
    if (track) {
      if (nextNoteTime < now - 0.6) nextNoteTime = now + 0.05;
      let guard = 0;
      while (nextNoteTime < horizon && guard++ < 64) {
        const evs = track.events[step];
        if (evs && evs.length) {
          for (let i = 0; i < evs.length; i++) {
            const ev = evs[i];
            try {
              if (ev.k === 'voice') VOICES[ev.inst](mf(ev.midi), nextNoteTime, ev.dur, ev.vol, ev.pan, musicBus);
              else if (ev.k === 'drum') { const fn = DRUMS[ev.ch]; if (fn) fn(nextNoteTime, ev.vol); }
            } catch (e) {}
          }
        }
        step++; if (step >= track.total) step = 0;
        nextNoteTime += track.stepDur;
      }
    }
    if (ambientName && ambientName !== 'none' && now > ambientNext && !muted) {
      try { ambientEvent(ambientName, now + 0.02); } catch (e) {}
      ambientNext = now + (ambientName === 'torch' ? 1.2 : 2.2) + Math.random() * 1.6;
    }
  };

  // zero-friction first-gesture unlock (capture phase on every input type)
  function attachUnlock() {
    const handler = function () { Audio.unlock(); };
    try {
      ['pointerdown', 'touchstart', 'mousedown', 'click', 'keydown'].forEach(function (ev) {
        window.addEventListener(ev, handler, { capture: true, passive: true });
      });
      document.addEventListener('visibilitychange', function () {
        if (ctx && document.visibilityState === 'visible' && ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
      });
    } catch (e) {}
  }
  attachUnlock();
})();
