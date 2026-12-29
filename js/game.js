/* game.js - state machine, world traversal, combat, enemies, boss, drops, HUD rendering */
(function () {
  const Z16 = window.Z16, Art = Z16.Art, World = Z16.World, Audio = Z16.Audio, Input = Z16.Input;
  const W = Z16.W, H = Z16.H, T = Z16.TILE, HUD_H = Z16.HUD_H, DY0 = World.DY0;
  const Game = (Z16.Game = {});
  Art.shadowEllipse = Z16.shadowEllipse;
  const SAVE_KEY = 'zelda16-save-v1';
  const SWING_TIME = 0.34;

  // ---------------- state ----------------
  let G = null;
  Game.get = function () { return G; };

  Game.newGame = function () {
    const st = World.START;
    G = {
      mode: 'overworld', cx: st.cx, cy: st.cy, roomId: null,
      player: { x: st.x, y: st.y, dir: 'down', animT: 0, moving: false, hp: 6, maxHp: 6,
        rupees: 0, bombs: 0, arrows: 0, keys: 0, bigKey: false, hasBow: false,
        invuln: 0, kbx: 0, kby: 0, charge: 0, atkT: 0, spinT: 0, spinHit: [], atkHit: [], bHold: 0, bCool: 0, hurtFlash: 0 },
      time: 0, playTime: 0,
      explored: {}, dungeonExplored: {}, unlocked: {}, chests: {}, roomsCleared: {},
      bossDefeated: false, boss: null, rescued: false,
      enemies: [], drops: [], projectiles: [], bombs: [], effects: [], parts: [],
      dialogue: null, banner: null, toast: null,
      transition: null, shake: 0, fadeIn: 0, ambientSpawnT: 0,
      lastAttackT: -10
    };
    Game.enterOverworld(st.cx, st.cy, st.x, st.y, true);
    return G;
  };

  Game.save = function () {
    if (!G) return;
    try {
      const slots = Game.loadAll();
      slots[Game.slot || 0] = {
        slot: (Game.slot || 0) + 1, updated: Date.now(),
        mode: G.mode, cx: G.cx, cy: G.cy, roomId: G.roomId,
        hp: G.player.hp, maxHp: G.player.maxHp, rupees: G.player.rupees, bombs: G.player.bombs, arrows: G.player.arrows,
        keys: G.player.keys, bigKey: G.player.bigKey, hasBow: G.player.hasBow,
        explored: G.explored, dungeonExplored: G.dungeonExplored, unlocked: G.unlocked, chests: G.chests, roomsCleared: G.roomsCleared,
        bossDefeated: G.bossDefeated, rescued: G.rescued, playTime: Math.round(G.playTime)
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(slots));
    } catch (e) {}
  };
  Game.loadAll = function () {
    try { const raw = localStorage.getItem(SAVE_KEY); const arr = raw ? JSON.parse(raw) : [null, null, null]; return Array.isArray(arr) ? arr : [null, null, null]; } catch (e) { return [null, null, null]; }
  };
  Game.startSlot = function (slot) {
    Game.slot = slot;
    const slots = Game.loadAll();
    const s = slots[slot];
    if (!s || s.rescued) {
      Game.newGame();
      G.slot = slot;
      Game.save();
      return;
    }
    G = {
      mode: s.mode || 'overworld', cx: s.cx !== undefined ? s.cx : 1, cy: s.cy !== undefined ? s.cy : 1, roomId: s.roomId || null,
      player: { x: World.START.x, y: World.START.y, dir: 'down', animT: 0, moving: false, hp: s.hp || 6, maxHp: s.maxHp || 6,
        rupees: s.rupees || 0, bombs: s.bombs || 0, arrows: s.arrows || 0, keys: s.keys || 0, bigKey: !!s.bigKey, hasBow: !!s.hasBow,
        invuln: 0, kbx: 0, kby: 0, charge: 0, atkT: 0, spinT: 0, spinHit: [], atkHit: [], bHold: 0, bCool: 0, hurtFlash: 0 },
      time: 0, playTime: s.playTime || 0,
      explored: s.explored || {}, dungeonExplored: s.dungeonExplored || {}, unlocked: s.unlocked || {}, chests: s.chests || {}, roomsCleared: s.roomsCleared || {},
      bossDefeated: !!s.bossDefeated, boss: null, rescued: !!s.rescued,
      enemies: [], drops: [], projectiles: [], bombs: [], effects: [], parts: [],
      dialogue: null, banner: null, toast: null, transition: null, shake: 0, fadeIn: 0.3, ambientSpawnT: 0, lastAttackT: -10
    };
    if (G.mode === 'dungeon' && G.roomId) Game.enterDungeonRoom(G.roomId, null, null, true);
    else Game.enterOverworld(G.cx, G.cy, World.START.x, World.START.y, true);
  };
  Game.slot = 0;

  Game.getScreen = function () { return World.getScreen(G.cx, G.cy); };
  Game.getRoom = function () { return G.mode === 'dungeon' ? World.getDungeonRoom(G.roomId) : null; };
  Game.ambientFor = function (s) {
    const m = { forest: 'forest', grove: 'forest', twilight: 'night', marsh: 'water', lake: 'water', river: 'water', coast: 'water',
      field: 'meadow', farm: 'meadow', mountain: 'wind', snow: 'wind', canyon: 'wind', desert: 'wind', volcano: 'none', graveyard: 'rain', castletown: 'none', village: 'meadow', hollowvillage: 'meadow', quarry: 'wind' };
    return m[s.biome] || 'none';
  };

  Game.enterOverworld = function (cx, cy, x, y, silent) {
    const s = World.getScreen(cx, cy); if (!s) return;
    G.mode = 'overworld'; G.cx = cx; G.cy = cy; G.roomId = null;
    G.enemies = []; G.drops = []; G.projectiles = []; G.bombs = []; G.effects = []; G.parts = []; G.boss = null;
    G.player.x = x; G.player.y = y;
    G.player.atkT = 0; G.player.spinT = 0; G.player.charge = 0;
    G.dialogue = null; G.toast = null; G.banner = null; G.player.npcCool = 0.6;
    G.explored[cx + ',' + cy] = 1;
    for (const sp of s.spawns) Game.spawnEnemy(sp.type, sp.x, sp.y);
    Audio.playMusic(s.music); Audio.setAmbient(Game.ambientFor(s));
    if (!silent) { G.fadeIn = 0.22; Audio.sfx('step', 0); }
    Game.save();
  };

  Game.enterDungeon = function () {
    Game.enterDungeonRoom('ent', 'N', null, true);
    G.player.x = 224; G.player.y = DY0 + 2 * 16 + 12;
    G.fadeIn = 0.4;
    Audio.sfx('door');
    Game.save();
  };

  function spawnRoomEnemies(room) {
    G.enemies = []; G.drops = []; G.projectiles = []; G.bombs = []; G.effects = [];
    if (!G.roomsCleared[room.id]) for (const sp of room.spawns) Game.spawnEnemy(sp.type, sp.x, sp.y);
    if (room.boss && !G.bossDefeated) {
      G.boss = { x: 224, y: 168, hp: 8, maxHp: 8, eyeOpen: false, cycleT: 0, state: 'idle', stateT: 0, hurtT: 0, dyingT: 0, active: true, stompTelegraph: 0, ringR: -1 };
      G.enemies = [];
    } else { G.boss = null; }
  }

  Game.enterDungeonRoom = function (roomId, fromDir, keepPos, silent) {
    const room = World.getDungeonRoom(roomId); if (!room) return;
    G.mode = 'dungeon'; G.roomId = roomId; G.dungeonExplored[roomId] = 1;
    G.dialogue = null; G.toast = null;
    spawnRoomEnemies(room);
    G.parts = [];
    Audio.playMusic(room.boss && !G.bossDefeated ? 'boss' : 'dungeon'); Audio.setAmbient('torch');
    if (!silent) { G.fadeIn = 0.2; }
    if (!keepPos) {
      if (fromDir === 'N') { G.player.x = 224; G.player.y = DY0 + 2 * 16 + 12; } // came through north door -> top of room? handled below
    }
    if (room.boss && !G.bossDefeated) { Audio.sfx('bossRoar'); G.banner = { text: 'GLOOM OAK', sub: 'GUARDIAN OF THE HOLLOW', t: 2.4 }; }
    Game.save();
  };

  // ---------------- collision ----------------
  function tileSolidAt(tx, ty, solidArr, x0, y0) {
    if (tx < 0 || ty < 0 || tx >= Z16.COLS || ty >= (G.mode === 'dungeon' ? 14 : Z16.ROWS)) return true;
    return !!solidArr[ty * Z16.COLS + tx];
  }
  function hitsRect(bb, r) { return bb.x0 < r.x + r.w && bb.x1 > r.x && bb.y0 < r.y + r.h && bb.y1 > r.y; }

  Game.collides = function (x, y) {
    const bb = { x0: x - 5, y0: y - 9, x1: x + 5, y1: y + 4 };
    if (G.mode === 'overworld') {
      if (bb.y0 < HUD_H + 2) return true;
      const s = Game.getScreen();
      const tx0 = Math.floor(bb.x0 / T), tx1 = Math.floor(bb.x1 / T), ty0 = Math.floor(bb.y0 / T), ty1 = Math.floor(bb.y1 / T);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (tileSolidAt(tx, ty, s.solid, 0, 0)) return true;
      for (const r of s.colliders) if (hitsRect(bb, r)) return true;
      for (const n of s.npcList) { const r = { x: n.x + 2, y: n.y + 12, w: 12, h: 12 }; if (hitsRect(bb, r)) return true; }
      const arch = s.portal; if (arch && !hitsRect(bb, arch.block)) { /* portal is walkable trigger */ }
      return false;
    } else {
      if (bb.y0 < DY0 + 8) return true;
      const room = Game.getRoom();
      const tx0 = Math.floor(bb.x0 / T), tx1 = Math.floor(bb.x1 / T), ty0 = Math.floor((bb.y0 - DY0) / T), ty1 = Math.floor((bb.y1 - DY0) / T);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (tileSolidAt(tx, ty, room.solid)) return true;
      for (const r of room.colliders) if (hitsRect(bb, r)) return true;
      for (const c of room.chests) { if (!G.chests[c.id] && hitsRect(bb, c.collider)) return true; }
      if (G.boss && G.boss.active && G.boss.state !== 'dying') {
        const dx = x - G.boss.x, dy = (y - 6) - G.boss.y; if (dx * dx + dy * dy < 34 * 34) return true;
      }
      if (room.boss && G.bossDefeated && !G.rescued) { const r = { x: 212, y: 168, w: 24, h: 16 }; if (hitsRect(bb, r)) return true; }
      return false;
    }
  };

  // ---------------- combat helpers ----------------
  const ENEMY_STATS = {
    slime: { hp: 2, speed: 38, dmg: 2, w: 12, h: 10 }, spitter: { hp: 2, speed: 40, dmg: 2, w: 14, h: 12 },
    spearGuard: { hp: 4, speed: 52, dmg: 2, w: 14, h: 16 }, boneKnight: { hp: 3, speed: 44, dmg: 2, w: 14, h: 18 },
    bat: { hp: 1, speed: 64, dmg: 1, w: 10, h: 8 }, hopper: { hp: 2, speed: 58, dmg: 2, w: 14, h: 10 }
  };
  const ENEMY_SIZE = { slime: [16, 14], spitter: [18, 18], spearGuard: [22, 26], boneKnight: [20, 26], bat: [16, 14], hopper: [18, 16] };
  Game.spawnEnemy = function (type, x, y) {
    const st = ENEMY_STATS[type] || ENEMY_STATS.slime;
    G.enemies.push({ type, x, y, hp: st.hp, maxHp: st.hp, speed: st.speed, dmg: st.dmg, w: st.w, h: st.h,
      t: Math.random() * 6, cd: 0.5 + Math.random() * 1.4, hurtT: 0, dead: false, flash: 0, dirx: Math.random() < 0.5 ? -1 : 1, diry: Math.random() < 0.5 ? -1 : 1, vx: 0, vy: 0, spawnT: 0.35, hopT: 0 });
  };

  Game.shake = function (amt) { G.shake = Math.max(G.shake, amt); };

  Game.addFx = function (type, x, y, opts) {
    G.effects.push(Object.assign({ type, x, y, t: 0, life: 0.5 }, opts || {}));
  };

  Game.burst = function (x, y, n, cols, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * (speed || 70);
      G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: (life || 0.45) * (0.6 + Math.random() * 0.6), t: 0, col: cols[(Math.random() * cols.length) | 0], size: Math.random() < 0.4 ? 2 : 1, g: 90 });
    }
  };

  Game.spawnDrop = function (kind, x, y) {
    G.drops.push({ kind, x, y, t: 0, z: 10, vy: -40, vx: (Math.random() - 0.5) * 30, life: 9 });
  };

  Game.dropLoot = function (x, y) {
    const p = G.player;
    const roll = Math.random();
    let kind = null;
    if (roll < 0.28) kind = 'heart';
    else if (roll < 0.72) kind = 'rupee';
    else if (roll < 0.84) kind = 'bomb';
    else if (roll < 0.93 && p.hasBow) kind = 'arrow';
    if (kind) Game.spawnDrop(kind, x, y);
  };

  Game.hurtPlayer = function (dmg, srcx, srcy) {
    const p = G.player;
    if (p.invuln > 0 || p.spinT > 0.1) return;
    p.hp -= dmg; p.invuln = 1.0; p.hurtFlash = 0.35;
    const dx = p.x - srcx, dy = p.y - srcy; const d = Math.hypot(dx, dy) || 1;
    p.kbx = (dx / d) * 130; p.kby = (dy / d) * 130;
    Audio.sfx('hurt'); Game.shake(5);
    Game.burst(p.x, p.y - 10, 8, ['#ff5b6e', '#ffb3bd', '#ffffff'], 80, 0.4);
    if (p.hp <= 0) { p.hp = 0; Game.onPlayerDeath(); }
    else if (p.hp <= 2) Audio.sfx('heart');
  };

  Game.onPlayerDeath = function () {
    Audio.sfx('enemyDie');
    G.fadeIn = 0;
    G.deadT = 2.0;
    Z16.setState('gameover');
  };

  Game.hitEnemy = function (e, dmg, fromx, fromy, heavy) {
    if (e.dead || e.hurtT > 0.15) return false;
    e.hp -= dmg; e.hurtT = 0.22; e.flash = 0.15;
    const dx = e.x - fromx, dy = e.y - fromy, d = Math.hypot(dx, dy) || 1;
    e.vx = (dx / d) * (heavy ? 210 : 150); e.vy = (dy / d) * (heavy ? 210 : 150);
    Audio.sfx(e.type === 'boneKnight' ? 'hitMetal' : 'hit');
    Game.burst(e.x, e.y - 10, 6, ['#fff6c8', '#ffd95a', '#ffffff'], 90, 0.3);
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; Audio.sfx('enemyDie');
      Game.burst(e.x, e.y - 10, 12, ['#c9d6ef', '#8d93a8', '#ffffff'], 110, 0.5);
      Game.addFx('puff', e.x, e.y - 8, { life: 0.4 });
      Game.dropLoot(e.x, e.y);
      Game.shake(2);
    }
    return true;
  };

  Game.shootArrow = function () {
    const p = G.player;
    if (!p.hasBow || p.arrows <= 0) return false;
    p.arrows--; p.bCool = 0.3;
    const dv = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[p.dir];
    G.projectiles.push({ kind: 'arrow', x: p.x + dv[0] * 10, y: p.y - 12 + dv[1] * 6, vx: dv[0] * 250, vy: dv[1] * 250, life: 1.1, dmg: 2, from: 'player' });
    Audio.sfx('bow');
    return true;
  };

  Game.placeBomb = function () {
    const p = G.player;
    if (p.bombs <= 0 || G.bombs.length >= 3) return false;
    p.bombs--;
    G.bombs.push({ x: p.x, y: p.y - 4, fuse: 1.5, t: 0 });
    Audio.sfx('placeBomb');
    return true;
  };

  Game.explode = function (x, y, radius, dmg) {
    Audio.sfx('bomb'); Game.shake(8);
    Game.addFx('boom', x, y, { life: 0.5, r: radius });
    Game.burst(x, y, 22, ['#ffd95a', '#ff8a2c', '#ff4a2c', '#fff6c8'], 180, 0.6);
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) < radius + 8) Game.hitEnemy(e, dmg, x, y, true);
    }
    if (G.boss && G.boss.active && G.boss.state !== 'dying' && Math.hypot(G.boss.x - x, G.boss.y - y) < radius + 26) Game.hitBoss(dmg, true);
    // wake nearby enemies
    for (const e of G.enemies) if (!e.dead) e.cd = Math.min(e.cd, 0.3);
  };

  // ---------------- player movement / attack / interactions ----------------
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function movePlayer(dt) {
    const p = G.player;
    // knockback
    if (Math.abs(p.kbx) > 2 || Math.abs(p.kby) > 2) {
      const nx = p.x + p.kbx * dt, ny = p.y + p.kby * dt;
      if (!Game.collides(nx, p.y)) p.x = nx;
      if (!Game.collides(p.x, ny)) p.y = ny;
      p.kbx *= Math.pow(0.02, dt); p.kby *= Math.pow(0.02, dt);
    }
    // input vector
    let mx = Input.vec.x + (Input.right ? 1 : 0) - (Input.left ? 1 : 0);
    let my = Input.vec.y + (Input.down ? 1 : 0) - (Input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    if (Math.abs(mx) < 0.05) mx = 0; if (Math.abs(my) < 0.05) my = 0;
    p.moving = (mx !== 0 || my !== 0);
    if (p.moving) {
      let speed = 98; // px/sec -> snappy classic pace
      if (p.charge >= 0.5) speed *= 0.55; else if (Input.a && p.atkT <= 0) speed *= 0.7;
      if (Math.abs(mx) > Math.abs(my)) p.dir = mx > 0 ? 'right' : 'left'; else p.dir = my > 0 ? 'down' : 'up';
      const nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
      // axis-separated sliding
      if (!Game.collides(nx, p.y)) {
        p.x = nx;
        // table sliding along walkway edges
      }
      if (!Game.collides(p.x, ny)) p.y = ny;
      p.animT += dt;
      p.stepT = (p.stepT || 0) + dt;
      if (p.stepT > 0.28) { p.stepT = 0; Audio.sfx('step', (Math.random() * 3) | 0); }
    } else { p.animT = 0; }
    if (p.dir === 'right' && p.x > W - 11 && (G.cx < World.SX - 1)) return true;
  }

  function applyBladeHits() {
    const p = G.player;
    const dv = DIRV[p.dir];
    // normal swing: front arc
    if (p.atkT > 0) {
      const front = { x: p.x + dv[0] * 20, y: p.y - 10 + dv[1] * 18 };
      for (const e of G.enemies) {
        if (e.dead || p.atkHit.indexOf(e) >= 0) continue;
        const dx = e.x - p.x, dy = (e.y - 8) - (p.y - 10); const dist = Math.hypot(dx, dy);
        const dot = (dx * dv[0] + dy * dv[1]) / (dist || 1);
        if (Math.hypot(e.x - front.x, e.y - 8 - front.y) < 28 || (dist < 38 && dot > 0.35)) {
          p.atkHit.push(e); Game.hitEnemy(e, 1, p.x, p.y);
        }
      }
      // slice enemy projectiles
      for (const pr of G.projectiles) {
        if (pr.from !== 'enemy' || pr.dead) continue;
        if (Math.hypot(pr.x - front.x, pr.y - front.y) < 24) { pr.dead = true; Audio.sfx('hitMetal'); Game.burst(pr.x, pr.y, 5, ['#ffe98d', '#ffffff'], 70, 0.3); }
      }
      if (G.boss && G.boss.active && G.boss.state !== 'dying' && G.boss.eyeOpen) {
        if (Math.hypot(p.x - G.boss.x, (p.y - 10) - (G.boss.y - 6)) < 62) Game.hitBoss(1, false);
      }
    }
    // spin attack: full circle
    if (p.spinT > 0) {
      for (const e of G.enemies) {
        if (e.dead || p.spinHit.indexOf(e) >= 0) continue;
        if (Math.hypot(e.x - p.x, e.y - 8 - (p.y - 10)) < 46) { p.spinHit.push(e); Game.hitEnemy(e, 2, p.x, p.y, true); }
      }
      for (const pr of G.projectiles) {
        if (pr.from !== 'enemy' || pr.dead) continue;
        if (Math.hypot(pr.x - p.x, pr.y - (p.y - 10)) < 42) { pr.dead = true; Audio.sfx('hitMetal'); }
      }
      if (G.boss && G.boss.active && G.boss.state !== 'dying' && G.boss.eyeOpen && Math.hypot(p.x - G.boss.x, (p.y - 10) - (G.boss.y - 6)) < 70 && !p.spinHit.boss) {
        p.spinHit.boss = true; Game.hitBoss(2, true);
      }
    }
  }

  function openChest(c) {
    const p = G.player;
    G.chests[c.id] = 1;
    Audio.sfx('chest');
    let title = '', sub = '';
    if (c.item === 'key') { p.keys++; title = 'SMALL KEY'; sub = 'IT OPENS A LOCKED DOOR.'; }
    else if (c.item === 'bombs') { p.bombs = Math.min(40, p.bombs + 12); title = 'BOMBS x12'; sub = 'PRESS B TO PLACE THEM.'; }
    else if (c.item === 'bow') { p.hasBow = true; p.arrows += 20; title = 'HERO\'S BOW'; sub = 'TAP B TO SHOOT, HOLD B FOR BOMBS.'; }
    else if (c.item === 'bigkey') { p.bigKey = true; title = 'BIG KEY'; sub = 'THE BOSS DOOR AWAITS.'; }
    G.banner = { text: title, sub, t: 2.6 };
    Game.addFx('itemGet', c.x + 10, c.y, { life: 1.2 });
    setTimeout(function () { Audio.sfx('itemGet'); }, 180);
    Game.save();
  }

  Game.tryDoor = function (rect) {
    const p = G.player;
    const key = rect.lockKey;
    if (rect.type === 'locked' && !G.unlocked[key]) {
      if (p.keys > 0) { p.keys--; G.unlocked[key] = 1; Audio.sfx('unlock'); G.toast = { text: 'THE LOCKED DOOR OPENS!', t: 1.5 }; }
      else { Audio.sfx('locked'); G.dialogue = { speaker: '', text: 'THIS DOOR IS LOCKED. A SMALL KEY IS NEEDED.', t: 0 }; return false; }
    }
    if (rect.type === 'boss' && !G.unlocked[key]) {
      if (p.bigKey) { G.unlocked[key] = 1; Audio.sfx('door'); G.toast = { text: 'THE BOSS DOOR OPENS!', t: 1.6 }; }
      else { Audio.sfx('locked'); G.dialogue = { speaker: '', text: 'THE BOSS DOOR. THE BIG KEY IS NEEDED.', t: 0 }; return false; }
    }
    Audio.sfx('door');
    const to = rect.to;
    if (rect.dir === 'N') { Game.enterDungeonRoom(to, 'N', true); p.x = 224; p.y = DY0 + 12 * 16 + 14; }
    else if (rect.dir === 'S') { Game.enterDungeonRoom(to, 'S', true); p.x = 224; p.y = DY0 + 2 * 16 + 12; }
    else if (rect.dir === 'W') { Game.enterDungeonRoom(to, 'W', true); p.x = W - 34; p.y = DY0 + 6 * 16 + 20; }
    else { Game.enterDungeonRoom(to, 'E', true); p.x = 34; p.y = DY0 + 6 * 16 + 20; }
    p.atkT = 0; p.spinT = 0; p.charge = 0; p.atkHit = []; p.spinHit = [];
    return true;
  };

  Game.tryPassExits = function () {
    const p = G.player;
    if (G.mode === 'overworld') {
      const s = Game.getScreen();
      // portal into dungeon
      if (s.portal && p.x > s.portal.x && p.x < s.portal.x + s.portal.w && p.y - 4 > s.portal.y && p.y - 8 < s.portal.y + s.portal.h) { Game.enterDungeon(); return true; }
      // screen edges
      if (p.x <= 8 && G.cx > 0) { G.enterOverworld(G.cx - 1, G.cy, W - 12, Z16.clamp(p.y, HUD_H + 16, H - 8)); Audio.sfx('step'); return true; }
      if (p.x >= W - 8 && G.cx < World.SX - 1) { G.enterOverworld(G.cx + 1, G.cy, 12, Z16.clamp(p.y, HUD_H + 16, H - 8)); Audio.sfx('step'); return true; }
      if (p.y >= H - 7 && G.cy < World.SY - 1) {
        const tgt = World.getScreen(G.cx, G.cy + 1);
        if (tgt && tgt.vista) { G.enterOverworld(G.cx, G.cy + 1, tgt.gate ? tgt.gate.cx : p.x, World.VISTA_Y + 14); }
        else G.enterOverworld(G.cx, G.cy + 1, Z16.clamp(p.x, 12, W - 12), HUD_H + 16);
        Audio.sfx('step'); return true;
      }
      if (p.y <= HUD_H + 12 && G.cy > 0) {
        const ok = s.vista ? (s.gate && p.x >= s.gate.x0 && p.x <= s.gate.x1) : true;
        if (ok) { G.enterOverworld(G.cx, G.cy - 1, Z16.clamp(p.x, 12, W - 12), H - 10); Audio.sfx('step'); return true; }
      }
      return false;
    } else {
      const room = Game.getRoom();
      // stairs exit
      if (room.exitRect && p.x > room.exitRect.x && p.x < room.exitRect.x + room.exitRect.w && p.y - 4 > room.exitRect.y && p.y - 4 < room.exitRect.y + room.exitRect.h) {
        G.player.x = 224; G.player.y = 126; G.player.atkT = 0; G.player.spinT = 0;
        G.enterOverworld(2, 2, 224, 132, true); G.fadeIn = 0.35; Audio.sfx('door'); return true;
      }
      // doors
      for (const side in room.doorRects) {
        const r = room.doorRects[side];
        if (p.x > r.x && p.x < r.x + r.w && p.y - 2 > r.y && p.y - 2 < r.y + r.h) {
          if (Game.tryDoor(r)) return true;
          break;
        }
      }
      // chests
      for (const c of room.chests) {
        if (G.chests[c.id]) continue;
        if (Math.abs(p.x - (c.x + 10)) < 20 && Math.abs(p.y - (c.y + 18)) < 16) { openChest(c); break; }
      }
      // rescued princess crystal
      if (room.boss && G.bossDefeated && !G.rescued) {
        if (Math.abs(p.x - 224) < 22 && Math.abs(p.y - 186) < 22) { G.rescued = true; Audio.playMusic('ending'); Audio.sfx('fanfare'); Z16.setState('ending'); Game.save(); return true; }
      }
      return false;
    }
  };

  function startSwing() {
    const p = G.player;
    p.atkT = SWING_TIME; p.atkHit = []; p.charge = 0; p.spinT = 0;
    Audio.sfx('sword');
  }
  function releaseSpin() {
    const p = G.player;
    p.spinT = 0.42; p.spinHit = []; p.charge = 0; p.atkT = 0;
    Audio.sfx('spin'); Game.shake(4);
    Game.burst(p.x, p.y - 10, 10, ['#a9f7ff', '#ffe98d', '#ffffff'], 110, 0.4);
  }

  function updateFx(dt) {
    for (const e of G.effects) e.t += dt;
    G.effects = G.effects.filter(function (e) { return e.t < e.life; });
    for (const q of G.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 0) * dt; if (q.ground && q.y > q.ground) { q.y = q.ground; q.vy = 0; q.vx = 0; } }
    G.parts = G.parts.filter(function (q) { return q.t < q.life; });
    // ambient motes spawn
    G.ambientSpawnT += dt;
  }

  function pickUpDrop(d) {
    const p = G.player, s = Audio.sfx; let consumed = true;
    if (d.kind === 'heart') { if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 2); s('heart'); } else consumed = false; }
    else if (d.kind === 'rupee') { p.rupees++; s('rupee'); }
    else if (d.kind === 'bomb') { if (p.bombs < 40) { p.bombs++; s('rupee'); } else consumed = false; }
    else if (d.kind === 'arrow') { if (p.arrows < 60) { p.arrows += 2; s('rupee'); } else consumed = false; }
    if (consumed) { d.taken = true; Game.burst(d.x, d.y - 4, 5, ['#ffe98d', '#ffffff'], 50, 0.3); }
  }

  function updateDrops(dt) {
    const p = G.player;
    for (const d of G.drops) {
      if (d.taken) continue;
      d.t += dt; d.life -= dt;
      d.x += d.vx * dt; d.vx *= Math.pow(0.05, dt);
      if (d.z > 0) { d.z += d.vy * dt; d.vy += 260 * dt; if (d.z <= 0) { d.z = 0; d.vy = 0; } }
      const dist = Math.hypot(d.x - p.x, d.y - (p.y - 6));
      if (d.z <= 1 && dist < 44) { const f = (44 - dist) / 44 * 150; d.x += (p.x - d.x) / (dist || 1) * f * dt; d.y += ((p.y - 6) - d.y) / (dist || 1) * f * dt; }
      if (d.z <= 3 && Math.hypot(d.x - p.x, d.y - (p.y - 6)) < 16) pickUpDrop(d);
    }
    G.drops = G.drops.filter(function (d) { return !d.taken && d.life > 0; });
  }

  function hitBurstAt(pr, col) { Game.burst(pr.x, pr.y, 4, col || ['#e8f1ff', '#c9d6ef'], 50, 0.25); }

  function updateProjectiles(dt) {
    const p = G.player;
    for (const pr of G.projectiles) {
      if (pr.dead) continue;
      pr.life -= dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.life <= 0) { pr.dead = true; continue; }
      // wall hit
      if (G.mode === 'overworld') {
        const s = Game.getScreen();
        const tx = Math.floor(pr.x / T), ty = Math.floor(pr.y / T);
        if (tx < 0 || ty < 0 || tx >= Z16.COLS || ty >= Z16.ROWS || s.solid[ty * Z16.COLS + tx]) { pr.dead = true; if (pr.kind === 'arrow') Audio.sfx('arrowHit'); hitBurstAt(pr); continue; }
      } else {
        const room = Game.getRoom();
        const ty = Math.floor((pr.y - DY0) / T), tx = Math.floor(pr.x / T);
        if (tx < 0 || ty < 0 || tx >= Z16.COLS || ty >= 14 || room.solid[ty * Z16.COLS + tx]) { pr.dead = true; if (pr.kind === 'arrow') Audio.sfx('arrowHit'); hitBurstAt(pr); continue; }
      }
      if (pr.from === 'player') {
        for (const e of G.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - pr.x, e.y - 8 - pr.y) < 16) { pr.dead = true; Game.hitEnemy(e, pr.dmg, pr.x, pr.y); Audio.sfx('arrowHit'); hitBurstAt(pr, ['#fff6c8', '#ffd95a']); break; }
        }
        if (!pr.dead && G.boss && G.boss.active && G.boss.state !== 'dying' && G.boss.eyeOpen && Math.hypot(G.boss.x - pr.x, (G.boss.y - 10) - pr.y) < 44) { pr.dead = true; Game.hitBoss(1, false); Audio.sfx('arrowHit'); }
      } else {
        // enemy projectile vs player: sword swing slices (handled in blade hits) else shield block or hit
        const dv = DIRV[p.dir];
        const toP = Math.hypot(p.x - pr.x, (p.y - 12) - pr.y);
        if (toP < 16) {
          const facingDot = (pr.vx * dv[0] + pr.vy * dv[1]) < 0; // projectile moving opposite to facing => coming from front
          if (p.atkT > 0 || p.spinT > 0) { pr.dead = true; Audio.sfx('hitMetal'); hitBurstAt(pr, ['#ffe98d', '#ffffff']); }
          else if (facingDot && toP < 15 && G.time - (p.lastBlock || -10) > 0.1) { pr.dead = true; p.lastBlock = G.time; Audio.sfx('hitMetal'); Game.burst(pr.x, pr.y, 5, ['#ffe98d', '#a9f7ff'], 60, 0.3); }
          else { pr.dead = true; Game.hurtPlayer(pr.dmg || 2, pr.x, pr.y); }
        }
      }
    }
    G.projectiles = G.projectiles.filter(function (pr) { return !pr.dead; });
  }

  function updateBombs(dt) {
    for (const b of G.bombs) {
      b.t += dt; b.fuse -= dt;
      if (b.fuse <= 0 && !b.exploded) { b.exploded = true; Game.explode(b.x, b.y - 4, 46, 2); }
    }
    G.bombs = G.bombs.filter(function (b) { return !b.exploded; });
  }

  Game.update = function (dt) {
    if (!G) return;
    dt = Math.min(dt || 0.016, 0.05);
    G.time += dt; G.playTime += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 28);
    if (G.fadeIn > 0) G.fadeIn = Math.max(0, G.fadeIn - dt * 4.5);
    if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
    if (G.toast) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }
    updateFx(dt);
    const p = G.player;
    if (G.dialogue) { G.dialogue.t += dt; const mv = Input.up || Input.down || Input.left || Input.right || Math.abs(Input.vec.x) > 0.3 || Math.abs(Input.vec.y) > 0.3; if ((Input.pressed.a || Input.pressed.b || Input.pressed.start || Input.pressed.select || mv) && G.dialogue.t > 0.08) { G.dialogue = null; p.npcCool = 1.2; Audio.sfx('menu'); } return; }
    if (Input.pressed.start) { Audio.sfx('menu'); Z16.setState('pause'); return; }
    if (Input.pressed.select) { Audio.sfx('menu'); Z16.setState(G.mode === 'overworld' ? 'map7' : 'pause'); return; }
    if (p.invuln > 0) p.invuln -= dt; if (p.hurtFlash > 0) p.hurtFlash -= dt; if (p.bCool > 0) p.bCool -= dt;
    // A: swing, hold to charge, release for spin
    if (Input.pressed.a && p.atkT <= 0 && p.spinT <= 0) startSwing();
    if (Input.a && p.atkT <= 0 && p.spinT <= 0) {
      if (p.charge < 0.5) { const c0 = p.charge; p.charge += dt; if (c0 < 0.5 && p.charge >= 0.5) { Audio.sfx('menuSel'); Game.burst(p.x, p.y - 10, 8, ['#ffe98d', '#a9f7ff'], 50, 0.35); } }
    } else if (!Input.a) {
      if (p.charge >= 0.5 && p.spinT <= 0) releaseSpin();
      p.charge = 0;
    }
    // B: tap = arrow (if bow), hold = bomb
    if (Input.pressed.b && p.bCool <= 0) {
      if (p.hasBow && p.arrows > 0) Game.shootArrow();
      else if (p.bombs > 0) Game.placeBomb();
      else Audio.sfx('locked');
    }
    if (Input.b && p.bombs > 0) {
      p.bHold += dt;
      if (p.bHold >= 0.42) { if (p.bCool <= 0) Game.placeBomb(); p.bHold = -999; }
    } else if (!Input.b) p.bHold = 0;
    if (p.atkT > 0) { p.atkT -= dt; if (p.atkT < 0) p.atkT = 0; }
    if (p.spinT > 0) { p.spinT -= dt; if (p.spinT < 0) p.spinT = 0; }
    movePlayer(dt);
    applyBladeHits();
    updateEnemies(dt);
    updateBoss(dt);
    updateProjectiles(dt);
    updateBombs(dt);
    updateDrops(dt);
    Game.tryPassExits();
  };

  // ---------------- enemy AI ----------------
  function enemyCollides(e, nx, ny) {
    const bb = { x0: nx - 6, y0: ny - 8, x1: nx + 6, y1: ny + 3 };
    if (G.mode === 'overworld') {
      if (bb.y0 < HUD_H + 2) return true;
      const s = Game.getScreen();
      const tx0 = Math.floor(bb.x0 / T), tx1 = Math.floor(bb.x1 / T), ty0 = Math.floor(bb.y0 / T), ty1 = Math.floor(bb.y1 / T);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (tileSolidAt(tx, ty, s.solid)) return true;
      for (const r of s.colliders) if (hitsRect(bb, r)) return true;
      return false;
    } else {
      if (bb.y0 < DY0 + 8) return true;
      const room = Game.getRoom();
      const tx0 = Math.floor(bb.x0 / T), tx1 = Math.floor(bb.x1 / T), ty0 = Math.floor((bb.y0 - DY0) / T), ty1 = Math.floor((bb.y1 - DY0) / T);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (tileSolidAt(tx, ty, room.solid)) return true;
      for (const r of room.colliders) if (hitsRect(bb, r)) return true;
      if (G.boss && G.boss.active) { const dx = nx - G.boss.x, dy = (ny - 6) - G.boss.y; if (dx * dx + dy * dy < 30 * 30) return true; }
      return false;
    }
  }

  function moveEnemy(e, vx, vy, dt, ghost) {
    if (ghost) {
      const miny = G.mode === 'dungeon' ? DY0 + 12 : HUD_H + 10;
      e.x = Z16.clamp(e.x + vx * dt, 10, W - 10); e.y = Z16.clamp(e.y + vy * dt, miny, H - 8);
      return;
    }
    const nx = e.x + vx * dt, ny = e.y + vy * dt;
    if (!enemyCollides(e, nx, e.y)) e.x = nx;
    if (!enemyCollides(e, e.x, ny)) e.y = ny;
  }

  function updateEnemies(dt) {
    const p = G.player;
    let anyAlive = false;
    for (const e of G.enemies) {
      if (e.dead) { e.deadT = (e.deadT || 0) + dt; continue; }
      anyAlive = true;
      e.t += dt;
      if (e.hurtT > 0) e.hurtT -= dt; if (e.flash > 0) e.flash -= dt;
      if (e.spawnT > 0) e.spawnT -= dt;
      // knockback velocity
      if (Math.abs(e.vx) > 2 || Math.abs(e.vy) > 2) {
        moveEnemy(e, e.vx, e.vy, dt, e.type === 'bat');
        e.vx *= Math.pow(0.01, dt); e.vy *= Math.pow(0.01, dt);
      }
      if (e.hurtT > 0.12) continue;
      const dx = p.x - e.x, dy = (p.y - 6) - (e.y - 6); const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      e.cd -= dt;
      if (e.type === 'bat') {
        const wob = Math.sin(e.t * 7 + e.x) * 40;
        moveEnemy(e, ux * e.speed + -uy * wob * 0.5, uy * e.speed + ux * wob * 0.5, dt, true);
        e.dirx = ux < 0 ? -1 : 1;
      } else if (e.type === 'slime' || e.type === 'hopper') {
        if (e.cd <= 0) {
          e.vx = ux * e.speed * 2.6; e.vy = uy * e.speed * 2.6; e.cd = e.type === 'hopper' ? 0.75 : 0.95;
          if (e.type === 'hopper') { e.hopT = 0.25; }
        }
      } else if (e.type === 'spitter') {
        if (e.cd <= 0 && dist < 170) {
          G.projectiles.push({ kind: 'rock', x: e.x + ux * 8, y: e.y - 10 + uy * 8, vx: ux * 88, vy: uy * 88, life: 2.6, dmg: e.dmg, from: 'enemy' });
          e.cd = 1.9 + Math.random() * 0.5; Audio.sfx('menu');
        } else if (dist > 96) {
          moveEnemy(e, ux * e.speed, uy * e.speed, dt, false);
        } else {
          moveEnemy(e, -uy * e.speed * 0.6, ux * e.speed * 0.6, dt, false);
        }
      } else if (e.type === 'spearGuard') {
        if (e.cd <= 0 && dist < 64) { e.vx = ux * e.speed * 2.8; e.vy = uy * e.speed * 2.8; e.cd = 1.25; e.lungeT = 0.3; }
        else {
          moveEnemy(e, ux * e.speed, uy * e.speed, dt, false);
        }
        if (e.lungeT > 0) e.lungeT -= dt;
      } else if (e.type === 'boneKnight') {
        if (e.swingT > 0) {
          e.swingT -= dt;
          if (e.swingT <= 0.12 && !e.swung) { e.swung = true; if (dist < 44) Game.hurtPlayer(e.dmg, e.x, e.y); Audio.sfx('sword'); }
        } else if (e.cd <= 0 && dist < 46) { e.swingT = 0.34; e.swung = false; e.cd = 1.3; }
        else moveEnemy(e, ux * e.speed, uy * e.speed, dt, false);
      }
      // contact damage
      const contact = e.type === 'bat' ? 14 : 15;
      if (dist < contact && p.invuln <= 0 && p.spinT <= 0 && e.spawnT <= 0) Game.hurtPlayer(e.dmg, e.x, e.y);
    }
    // remove dead after puff
    const before = G.enemies.length;
    G.enemies = G.enemies.filter(function (e) { return !e.dead || (e.deadT || 0) < 0.35; });
    // room cleared
    if (G.mode === 'dungeon' && anyAlive === false && G.enemies.length === 0 && !G.roomsCleared[G.roomId]) {
      if (G.roomId !== 'bossroom') { G.roomsCleared[G.roomId] = 1; }
    }
  }

  // ---------------- boss: GLOOM OAK ----------------
  Game.hitBoss = function (dmg, fromBomb) {
    const b = G.boss; if (!b || !b.active || b.state === 'dying') return;
    if (!b.eyeOpen && !fromBomb) { Audio.sfx('hitMetal'); Game.burst(b.x, b.y - 44, 5, ['#ffe98d', '#c9d6ef'], 60, 0.25); return; }
    b.hp -= dmg; b.eyeOpen = false; b.cycleT = 0; b.hurtT = 0.4;
    Audio.sfx('bossHit'); Game.shake(7);
    Game.burst(b.x + (Math.random() - 0.5) * 20, b.y - 44, 12, ['#ff5b6e', '#ffd95a', '#ffffff'], 120, 0.5);
    if (b.hp <= 0) {
      b.hp = 0; b.state = 'dying'; b.dyingT = 1.7; b.eyeOpen = false;
      Audio.sfx('bossDie'); Audio.stopMusic(); Game.shake(12);
    }
  };

  function updateBoss(dt) {
    const b = G.boss; if (!b) return;
    const p = G.player;
    if (!b.active) return;
    if (b.hurtT > 0) b.hurtT -= dt;
    if (b.state === 'dying') {
      b.dyingT -= dt; Game.shake(6);
      if (Math.random() < dt * 14) Game.burst(b.x + (Math.random() - 0.5) * 60, b.y - 20 - Math.random() * 60, 8, ['#ffd95a', '#ff8a2c', '#ffffff', '#3f9450'], 130, 0.5);
      if (Math.random() < dt * 6) Audio.sfx('bossStomp');
      if (b.dyingT <= 0) {
        b.active = false; G.bossDefeated = true; G.boss = null;
        G.enemies = [];
        G.drops.push({ kind: 'bossHeart', x: 224, y: 182, t: 0, z: 14, vy: -30, vx: 0, life: 999 });
        G.banner = { text: 'GLOOM OAK FELLED', sub: 'THE GLOOM LIFTS... FOR NOW.', t: 2.8 };
        Game.burst(224, 170, 30, ['#ffe98d', '#a9f7ff', '#ffffff', '#7acb70'], 160, 0.8);
        Audio.sfx('secret'); Game.shake(10);
        G.roomsCleared[G.roomId] = 1; Game.save();
      }
      return;
    }
    b.stateT += dt;
    b.cycleT += dt;
    if (b.state !== 'stomp') {
      if (!b.eyeOpen) { if (b.cycleT > 1.5) { b.eyeOpen = true; b.cycleT = 0; Audio.sfx('menu'); } }
      else { if (b.cycleT > 2.3) { b.eyeOpen = false; b.cycleT = 0; } }
    }
    b.cd -= dt;
    if (b.state === 'idle' && b.cd <= 0) {
      if (Math.random() < 0.58) { b.state = 'stomp'; b.stateT = 0; b.ringStarted = false; b.ringT = 0; Audio.sfx('bossRoar'); }
      else { b.state = 'shoot'; b.stateT = 0; b.shotFired = false; }
      b.cd = 2.3;
    }
    if (b.state === 'stomp') {
      if (b.stateT > 0.55 && !b.ringStarted) { b.ringStarted = true; b.ringT = 0; Audio.sfx('bossStomp'); Game.shake(9); }
      if (b.ringStarted) {
        b.ringT += dt; const r = b.ringT * 165;
        if (r > 104) { b.state = 'idle'; b.ringStarted = false; }
        else {
          const pd = Math.hypot(p.x - b.x, (p.y - 4) - (b.y - 12));
          if (Math.abs(pd - r) < 13 && p.invuln <= 0 && p.spinT <= 0) Game.hurtPlayer(2, b.x, b.y);
          // ring also shatters enemy rocks? no
        }
      }
    }
    if (b.state === 'shoot') {
      if (b.stateT > 0.3 && !b.shotFired) {
        b.shotFired = true; Audio.sfx('bossSpore');
        const ang = Math.atan2((p.y - 8) - (b.y - 48), p.x - b.x);
        for (const off of [-0.34, 0, 0.34]) {
          const a = ang + off;
          G.projectiles.push({ kind: 'spore', x: b.x, y: b.y - 48, vx: Math.cos(a) * 96, vy: Math.sin(a) * 96, life: 2.8, dmg: 2, from: 'enemy' });
        }
      }
      if (b.stateT > 0.55) b.state = 'idle';
    }
    // contact damage
    if (Math.hypot(p.x - b.x, (p.y - 6) - b.y) < 40 && p.invuln <= 0 && p.spinT <= 0) Game.hurtPlayer(2, b.x, b.y);
  }

  // ================= RENDERING: WORLD & ENTITIES =================
  function drawObject(ctx, o, t) {
    const spec = Art.object(o.type);
    if (o.type === 'torch') {
      ctx.drawImage(spec.canvas, o.x, o.y);
      const fx = o.x + 5, fy = o.y + 6, ph = Math.sin(t * 11 + o.x) * 1.5;
      ctx.fillStyle = 'rgba(255,150,40,0.30)'; ctx.beginPath(); ctx.arc(fx, fy + 2 + ph, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8a24'; ctx.fillRect(fx - 3, fy - 2 + ph, 6, 6);
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(fx - 2, fy - 4 + ph, 4, 4);
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(fx - 1, fy - 5 + ph, 2, 3);
      return;
    }
    if (o.type === 'windmill') {
      ctx.drawImage(spec.canvas, o.x, o.y);
      const hx = o.x + 20, hy = o.y + 18, ang = t * 0.9;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#5c3a22'; ctx.fillRect(2, -2, 16, 5);
        ctx.fillStyle = '#d9c08a'; ctx.fillRect(6, -5, 12, 11);
        ctx.fillStyle = '#b27a46'; ctx.fillRect(9, -1, 9, 2);
      }
      ctx.restore();
      ctx.fillStyle = '#e8b83a'; ctx.beginPath(); ctx.arc(hx, hy, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.arc(hx - 1, hy - 1, 1.6, 0, 7); ctx.fill();
      return;
    }
    ctx.drawImage(spec.canvas, o.x, o.y);
  }

  function drawWaterOverlays(ctx, tiles, rows, yOffset, t) {
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < Z16.COLS; tx++) {
      const name = tiles[ty * Z16.COLS + tx];
      if (name !== 'water' && name !== 'water2' && name !== 'shallow' && name !== 'marsh' && name !== 'lava' && name !== 'flow') continue;
      const px = tx * 16, py = yOffset + ty * 16;
      const h = Z16.hash(tx * 31 + ty * 17);
      if (name === 'lava') {
        const puls = 0.10 + 0.06 * Math.sin(t * 4 + h);
        ctx.fillStyle = 'rgba(255,110,25,' + puls.toFixed(3) + ')'; ctx.fillRect(px, py, 16, 16);
        const a = ((t * 9 + (h % 16)) % 16) | 0; ctx.fillStyle = '#ffd95a'; ctx.fillRect(px + a, py + ((h >> 3) % 12), 2, 1);
        continue;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, 16, 16); ctx.clip();
      const n = name === 'shallow' ? 2 : 3;
      for (let k = 0; k < n; k++) {
        const sx = (h + k * 7 + Math.floor(t * (name === 'marsh' ? 3 : 12) + k * 5)) % 16;
        const sy = (h >> 2) % 12 + k * 4 + Math.round(Math.sin(t * 2 + k + h) * 1);
        ctx.fillStyle = name === 'marsh' ? 'rgba(200,225,170,0.55)' : name === 'shallow' ? 'rgba(225,247,255,0.6)' : 'rgba(190,235,255,0.62)';
        ctx.fillRect(px + sx, py + sy, 3, 1);
        if (name === 'marsh') { ctx.fillStyle = 'rgba(190,235,255,0.25)'; ctx.fillRect(px + ((sx + 6) % 16), py + ((sy + 5) % 16), 2, 2); }
      }
      ctx.fillStyle = 'rgba(9,40,70,0.16)'; ctx.fillRect(px, py + (Math.floor(t * 6 + h) % 16), 16, 1);
      ctx.restore();
    }
  }

  function drawAmbient(ctx, s, t) {
    if (!s) return;
    const b = s.biome;
    if (b === 'field' || b === 'farm' || b === 'village' || b === 'lake' || b === 'coast') {
      ctx.fillStyle = 'rgba(10,30,14,0.08)';
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 190 + t * 12) % 560) - 60, cy = 96 + i * 52;
        ctx.beginPath(); ctx.ellipse(cx, cy, 64, 18, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 32, cy - 8, 42, 13, 0, 0, 7); ctx.fill();
      }
    }
    if (b === 'forest' || b === 'grove') {
      for (let i = 0; i < 4; i++) {
        const ox = ((i * 96 + t * 4) % 520) - 30;
        ctx.fillStyle = 'rgba(255,244,170,0.055)';
        ctx.beginPath(); ctx.moveTo(ox, HUD_H + 12); ctx.lineTo(ox + 34, HUD_H + 12); ctx.lineTo(ox + 88, H); ctx.lineTo(ox + 30, H); ctx.closePath(); ctx.fill();
      }
      for (let i = 0; i < 22; i++) {
        const x = (i * 37 + t * (8 + (i % 5) * 2)) % 448, y = (i * 53 + Math.sin(t * 0.9 + i) * 18 + t * 5) % 252;
        const tw = 0.35 + 0.45 * Math.abs(Math.sin(t * 2.4 + i));
        ctx.fillStyle = 'rgba(255,236,150,' + tw.toFixed(2) + ')'; ctx.fillRect(x | 0, y | 0, 2, 2);
      }
    }
    if (b === 'twilight' || b === 'marsh') {
      for (let i = 0; i < 12; i++) {
        const x = (i * 41 + Math.sin(t * 0.6 + i * 2) * 30 + t * 6) % 448, y = 80 + ((i * 29 + Math.cos(t * 0.8 + i) * 22) % 150);
        const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillStyle = 'rgba(120,255,190,' + tw.toFixed(2) + ')'; ctx.fillRect(x | 0, y | 0, 2, 2);
        ctx.fillStyle = 'rgba(120,255,190,0.16)'; ctx.fillRect((x - 1) | 0, (y - 1) | 0, 4, 4);
      }
      ctx.fillStyle = 'rgba(180,200,215,0.075)';
      for (let i = 0; i < 3; i++) { const mx = ((i * 170 + t * 7) % 560) - 60; ctx.beginPath(); ctx.ellipse(mx, 120 + i * 38, 80, 14, 0, 0, 7); ctx.fill(); }
    }
    if (b === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 46; i++) {
        const x = (i * 37 + Math.sin(t + i) * 14 + t * 9) % 448, y = (i * 53 + t * (26 + (i % 4) * 9)) % 252;
        ctx.fillRect(x | 0, y | 0, (i % 3 === 0) ? 2 : 1, (i % 3 === 0) ? 2 : 1);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    }
    if (b === 'desert') {
      ctx.fillStyle = 'rgba(255,244,200,0.30)';
      for (let i = 0; i < 16; i++) { const x = (i * 53 - t * 38 + 448 * 4) % 448, y = 90 + (i * 29) % 150; ctx.fillRect(x | 0, y | 0, 7, 1); }
    }
    if (s.rain) {
      ctx.fillStyle = 'rgba(190,215,255,0.42)';
      for (let i = 0; i < 80; i++) { const x = (i * 29 + t * 120) % 448, y = (i * 47 + t * 330) % 252; ctx.fillRect(x | 0, y | 0, 1, 6); }
      ctx.fillStyle = 'rgba(20,26,60,0.10)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    }
    if (b === 'volcano') {
      for (let i = 0; i < 26; i++) {
        const x = (i * 41 + Math.sin(t * 1.7 + i) * 16) % 448, y = 252 - ((i * 31 + t * (24 + (i % 4) * 10)) % 220);
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,220,110,0.8)' : 'rgba(255,120,40,0.7)'; ctx.fillRect(x | 0, y | 0, 1, 2);
      }
      ctx.fillStyle = 'rgba(255,90,20,0.07)'; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    }
    if (b === 'coast' || b === 'lake' || b === 'river') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 14; i++) { const x = (i * 61 + t * 22) % 448, y = HUD_H + 14 + (i * 17) % 18; ctx.fillRect(x | 0, y | 0, 3, 1); }
    }
    if (b === 'graveyard' || b === 'marsh') {
      ctx.fillStyle = 'rgba(170,185,205,0.075)';
      for (let i = 0; i < 4; i++) { const mx = ((i * 140 + t * 8) % 560) - 50; ctx.beginPath(); ctx.ellipse(mx, 110 + i * 36, 76, 13, 0, 0, 7); ctx.fill(); }
    }
  }

  function drawGateTrail(ctx, gate, t) {
    // dirt trail receding into the horizon through the vista band
    const cx = gate.cx;
    for (let y = 64; y >= 26; y--) {
      const f = (y - 26) / 38; // 0 at horizon, 1 at rim
      const half = 1 + Math.round(f * f * 5 + f * 2);
      const shade = Math.round(26 * (0.35 + 0.65 * f));
      ctx.fillStyle = 'rgb(' + (176 - shade) + ',' + (128 - (shade * 0.8 | 0)) + ',' + (76 - (shade * 0.5 | 0)) + ')';
      ctx.fillRect(cx - half, y, half * 2, 1);
      ctx.fillStyle = 'rgba(255,232,175,' + (0.08 + 0.12 * f).toFixed(2) + ')';
      ctx.fillRect(cx - Math.max(0, half - 3), y, Math.max(2, (half - 3) * 2), 1);
      if (f > 0.3) {
        ctx.fillStyle = 'rgba(52,120,60,' + (0.3 * f).toFixed(2) + ')';
        ctx.fillRect(cx - half - 1, y, 1, 1); ctx.fillRect(cx + half, y, 1, 1); ctx.fillRect(cx - half - 2, y, 1, 1); ctx.fillRect(cx + half + 1, y, 1, 1);
      }
    }
  }

  function drawPlayerSprite(ctx, p, t) {
    if (p.invuln > 0 && p.hurtFlash <= 0 && p.invuln < 0.85 && (Math.floor(t * 22) % 2 === 0)) return;
    const frames = Art.LINK_FRAMES[p.dir];
    let fr = 'idle';
    if (p.moving) { const idx = Math.floor(p.animT * 11) % 4; fr = idx === 1 ? 'A' : idx === 3 ? 'B' : 'idle'; }
    const x = Math.round(p.x - 8), y = Math.round(p.y - 24);
    ctx.drawImage(frames[fr], x, y);
    // shield carried in front / on back
    const sh = Art.shieldMini;
    if (p.spinT <= 0) {
      if (p.dir === 'down') ctx.drawImage(sh, x + 10, y + 12);
      else if (p.dir === 'up') ctx.drawImage(sh, x + 2, y + 12);
      else if (p.dir === 'right') ctx.drawImage(sh, x + 9, y + 12);
      else ctx.drawImage(sh, x + 1, y + 12);
    }
    // glow outline while charging spin
    if (p.charge >= 0.5 && Input.a) {
      ctx.strokeStyle = 'rgba(255,233,141,0.85)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 2, y - 2, 20, 28);
    }
  }

  function drawEnemySprite(ctx, e) {
    const size = ENEMY_SIZE[e.type] || [16, 16];
    const frame = Math.floor(e.t * (e.type === 'bat' ? 12 : 5)) % 2;
    const cv = Art.enemy(e.type, frame);
    const x = Math.round(e.x - size[0] / 2), y = Math.round(e.y - size[1] + 2);
    if (e.dead) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - (e.deadT || 0) / 0.35); ctx.drawImage(cv, x, y - (e.deadT || 0) * 20); ctx.restore(); return; }
    if (e.type !== 'bat') Art.shadowEllipse(ctx, e.x, e.y, 7, 3, 0.28);
    if (e.spawnT > 0.02) ctx.globalAlpha = Math.max(0.15, 1 - e.spawnT / 0.35);
    ctx.drawImage(cv, x, y);
    ctx.globalAlpha = 1;
    if (e.flash > 0) { ctx.save(); ctx.globalAlpha = 0.6; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(cv, x, y); ctx.restore(); }
    // telegraph flash for boneKnight swing
    if (e.swingT > 0.12) { ctx.fillStyle = '#ffd95a'; ctx.fillRect(x + 1, y - 4, 3, 2); }
    if (e.hp < e.maxHp) {
      const bx = Math.round(e.x - 8), by = y - 6;
      ctx.fillStyle = '#151b2c'; ctx.fillRect(bx, by, 16, 3);
      ctx.fillStyle = '#e0504a'; ctx.fillRect(bx + 1, by + 1, Math.max(1, Math.round(14 * e.hp / e.maxHp)), 1);
    }
  }

  function drawProjectile(ctx, pr, t) {
    if (pr.kind === 'arrow') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(ang);
      ctx.fillStyle = '#f2efdf'; ctx.fillRect(-7, -1, 12, 2);
      ctx.fillStyle = '#c9a25b'; ctx.fillRect(-10, -1, 4, 2);
      ctx.fillStyle = '#9fe6ff'; ctx.fillRect(4, -1, 3, 2);
      ctx.fillStyle = '#e0504a'; ctx.fillRect(-11, -2, 2, 4);
      ctx.restore();
    } else if (pr.kind === 'spore') {
      ctx.fillStyle = 'rgba(180,255,90,0.35)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#8ad13a'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#e9ff8a'; ctx.fillRect((pr.x - 1) | 0, (pr.y - 1) | 0, 2, 2);
    } else {
      // rock
      ctx.fillStyle = '#3b3a44'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a8478'; ctx.beginPath(); ctx.arc(pr.x - 1, pr.y - 1, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9c2b3'; ctx.fillRect((pr.x - 2) | 0, (pr.y - 2) | 0, 2, 1);
    }
  }

  function drawEffects(ctx, t) {
    for (const fx of G.effects) {
      const prog = fx.t / fx.life;
      if (fx.type === 'puff') {
        const a = 1 - prog;
        ctx.fillStyle = 'rgba(210,225,245,' + (a * 0.55).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(fx.x, fx.y - prog * 10, 6 + prog * 6, 0, 7); ctx.fill();
      } else if (fx.type === 'boom') {
        const r = (fx.r || 46) * Math.min(1, prog * 1.6);
        ctx.fillStyle = 'rgba(255,220,120,' + ((1 - prog) * 0.7).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + ((1 - prog) * 0.9).toFixed(2) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, r + 4, 0, 7); ctx.stroke();
      } else if (fx.type === 'itemGet') {
        ctx.fillStyle = 'rgba(255,240,170,' + ((1 - prog) * 0.5).toFixed(2) + ')';
        ctx.beginPath(); ctx.moveTo(fx.x - 18, fx.y); ctx.lineTo(fx.x, fx.y - 60); ctx.lineTo(fx.x + 18, fx.y); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawVignette(ctx) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,8,18,0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function renderOverworld(ctx) {
    const s = Game.getScreen(), p = G.player, t = G.time;
    if (s.vista) {
      Art.drawVista(ctx, s.vista, t, p.x, HUD_H, 38);
      if (s.gate) drawGateTrail(ctx, s.gate, t);
      const gr = ctx.createLinearGradient(0, 64, 0, 80);
      gr.addColorStop(0, 'rgba(8,16,12,0.44)'); gr.addColorStop(1, 'rgba(8,16,12,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 64, W, 16);
      ctx.fillStyle = '#9a7a52'; ctx.fillRect(0, 63, W, 1); ctx.fillStyle = 'rgba(255,240,200,0.4)'; ctx.fillRect(0, 64, W, 1);
    }
    ctx.drawImage(s.ground, 0, 0);
    drawWaterOverlays(ctx, s.tiles, Z16.ROWS, 0, t);
    const draws = [];
    for (const o of s.objects) { const spec = Art.object(o.type); draws.push({ y: o.y + spec.h, k: 'obj', o, spec }); }
    for (const n of s.npcList) draws.push({ y: n.y + 24, k: 'npc', n });
    for (const e of G.enemies) if (!e.dead || (e.deadT || 0) < 0.35) draws.push({ y: e.y, k: 'enemy', e });
    for (const d of G.drops) draws.push({ y: d.y, k: 'drop', d });
    draws.push({ y: p.y, k: 'player' });
    draws.sort(function (a, b) { return a.y - b.y; });
    for (const dr of draws) {
      if (dr.k === 'obj') {
        if (dr.spec.soft) Art.shadowEllipse(ctx, dr.o.x + dr.spec.w / 2, dr.y - 2, Math.max(6, dr.spec.w * 0.32), 4, 0.26);
        drawObject(ctx, dr.o, t);
      } else if (dr.k === 'npc') {
        Art.shadowEllipse(ctx, dr.n.x + 8, dr.n.y + 23, 8, 3.5, 0.28);
        ctx.drawImage(Art.npc(dr.n.type), dr.n.x, dr.n.y);
        if (Math.hypot(p.x - (dr.n.x + 8), p.y - (dr.n.y + 22)) < 46) {
          ctx.fillStyle = '#fff6c8'; ctx.fillRect(dr.n.x + 5, dr.n.y - 9, 7, 6); ctx.fillStyle = '#131b2b'; ctx.fillRect(dr.n.x + 7, dr.n.y - 8, 1, 1); ctx.fillRect(dr.n.x + 9, dr.n.y - 8, 1, 1); ctx.fillStyle = '#fff6c8'; ctx.fillRect(dr.n.x + 8, dr.n.y - 3, 2, 1);
        }
      } else if (dr.k === 'enemy') {
        drawEnemySprite(ctx, dr.e);
      } else if (dr.k === 'drop') {
        const icon = Art.dropIcon(dr.d.kind === 'bossHeart' ? 'heart' : dr.d.kind);
        Art.shadowEllipse(ctx, dr.d.x, dr.d.y, 6, 2.5, 0.2);
        ctx.drawImage(icon, Math.round(dr.d.x - icon.width / 2), Math.round(dr.d.y - 6 - dr.d.z - 4 + Math.sin(t * 6) * 1.5));
        if (dr.d.kind === 'bossHeart') { ctx.fillStyle = 'rgba(255,220,120,0.3)'; ctx.beginPath(); ctx.arc(dr.d.x, dr.d.y - 10, 14, 0, 7); ctx.fill(); }
      } else if (dr.k === 'player') {
        Art.shadowEllipse(ctx, p.x, p.y - 1, 8, 3.5, 0.32);
        drawPlayerSprite(ctx, p, t);
      }
    }
    for (const b of G.bombs) {
      ctx.drawImage(Art.icons.bomb(), Math.round(b.x - 6), Math.round(b.y - 12));
      if (Math.floor(b.fuse * 8) % 2 === 0) { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(Math.round(b.x + 4), Math.round(b.y - 13), 2, 2); }
    }
    for (const pr of G.projectiles) drawProjectile(ctx, pr, t);
    drawAttackFx(ctx, p, t);
    drawEffects(ctx, t);
    for (const q of G.parts) { ctx.globalAlpha = Math.max(0, 1 - q.t / q.life); ctx.fillStyle = q.col; ctx.fillRect(q.x | 0, q.y | 0, q.size, q.size); }
    ctx.globalAlpha = 1;
    drawAmbient(ctx, s, t);
    if (s.tint) { ctx.fillStyle = s.tint; ctx.fillRect(0, HUD_H, W, H - HUD_H); }
    drawVignette(ctx);
    if (G.fadeIn > 0) { ctx.fillStyle = 'rgba(4,6,14,' + Math.min(0.9, G.fadeIn * 2.4).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function renderDungeon(ctx) {
    const room = Game.getRoom(), p = G.player, t = G.time;
    ctx.fillStyle = '#0a0c18'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(room.ground, 0, 0);
    // torch glows
    for (const o of room.objects) {
      if (o.type !== 'torch') continue;
      const fx = o.x + 5, fy = o.y + 6, fl = 0.85 + 0.15 * Math.sin(t * 9 + o.x);
      const rg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 46 * fl);
      rg.addColorStop(0, 'rgba(255,170,80,0.30)'); rg.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(fx, fy, 46 * fl, 0, 7); ctx.fill();
    }
    // rescued princess crystal
    if (room.boss && G.bossDefeated && !G.rescued) {
      const cx = 224, cy = 166;
      const rg = ctx.createRadialGradient(cx, cy - 12, 4, cx, cy - 12, 44);
      rg.addColorStop(0, 'rgba(200,170,255,0.45)'); rg.addColorStop(1, 'rgba(160,120,255,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy - 12, 44, 0, 7); ctx.fill();
      ctx.drawImage(Art.object('crystal').canvas, 210, 142);
      for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.05; ctx.fillStyle = 'rgba(235,225,255,0.85)'; ctx.fillRect((cx + Math.cos(a) * 20) | 0, (cy - 20 + Math.sin(a) * 24) | 0, 2, 2); }
      ctx.fillStyle = '#fff6c8'; Z16.drawText(ctx, 'FREE HER', cx, cy + 28, { align: 'center', outline: '#131b2b' });
    }
    // chests
    for (const c of room.chests) {
      const opened = G.chests[c.id];
      Art.shadowEllipse(ctx, c.x + 10, c.y + 16, 9, 3.5, 0.3);
      ctx.drawImage(Art.object(opened ? 'chestOpen' : 'chestClosed').canvas, c.x, c.y - (opened ? 6 : 0));
      if (!opened) { ctx.fillStyle = 'rgba(255,233,141,' + (0.25 + 0.2 * Math.sin(t * 4 + c.x)).toFixed(2) + ')'; ctx.fillRect(c.x + 8, c.y - 4, 4, 2); }
    }
    const draws = [];
    for (const o of room.objects) { const spec = Art.object(o.type); draws.push({ y: o.y + spec.h, k: 'obj', o, spec }); }
    for (const e of G.enemies) if (!e.dead || (e.deadT || 0) < 0.35) draws.push({ y: e.y, k: 'enemy', e });
    for (const d of G.drops) draws.push({ y: d.y, k: 'drop', d });
    draws.push({ y: p.y, k: 'player' });
    draws.sort(function (a, b) { return a.y - b.y; });
    for (const dr of draws) {
      if (dr.k === 'obj') {
        if (dr.o.type === 'dstatue') {
          drawObject(ctx, dr.o, t);
          ctx.fillStyle = 'rgba(255,120,60,' + (0.5 + 0.3 * Math.sin(t * 5 + dr.o.x)).toFixed(2) + ')'; ctx.fillRect(dr.o.x + 6, dr.o.y + 33, 2, 2); ctx.fillRect(dr.o.x + 20, dr.o.y + 33, 2, 2);
        } else {
          if (dr.spec.soft) Art.shadowEllipse(ctx, dr.o.x + dr.spec.w / 2, dr.y - 2, Math.max(5, dr.spec.w * 0.3), 3.5, 0.3);
          drawObject(ctx, dr.o, t);
        }
      } else if (dr.k === 'enemy') drawEnemySprite(ctx, dr.e);
      else if (dr.k === 'drop') {
        const icon = Art.dropIcon(dr.d.kind === 'bossHeart' ? 'heart' : dr.d.kind);
        ctx.drawImage(icon, Math.round(dr.d.x - icon.width / 2), Math.round(dr.d.y - 6 - dr.d.z - 4 + Math.sin(t * 6) * 1.5));
      } else if (dr.k === 'player') { Art.shadowEllipse(ctx, p.x, p.y - 1, 8, 3.5, 0.34); drawPlayerSprite(ctx, p, t); }
    }
    // boss
    if (G.boss && G.boss.active) {
      const b = G.boss, cx = b.x - 42, cy = b.y - 90;
      const jump = (b.state === 'stomp' && !b.ringStarted) ? -Math.sin(Math.min(1, b.stateT / 0.55) * Math.PI) * 9 : 0;
      if (b.state !== 'dying') Art.shadowEllipse(ctx, b.x, b.y + 4, 40, 9, 0.4);
      const spr = Art.boss[b.eyeOpen ? 1 : 0];
      ctx.drawImage(spr, Math.round(cx), Math.round(cy + jump));
      if (b.hurtT > 0) { ctx.save(); ctx.globalAlpha = 0.55; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(spr, Math.round(cx), Math.round(cy + jump)); ctx.restore(); }
      if (b.eyeOpen) { const rg = ctx.createRadialGradient(b.x, b.y - 44, 2, b.x, b.y - 44, 26); rg.addColorStop(0, 'rgba(255,220,90,0.45)'); rg.addColorStop(1, 'rgba(255,180,40,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y - 44, 26 + Math.sin(t * 6) * 2, 0, 7); ctx.fill(); }
      if (b.state === 'stomp' && b.ringStarted) {
        const r = b.ringT * 165;
        ctx.strokeStyle = 'rgba(255,246,200,0.95)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(b.x, b.y - 10, r, r * 0.62, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,138,44,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(b.x, b.y - 10, r + 5, (r + 5) * 0.62, 0, 0, 7); ctx.stroke();
      }
      if (b.state === 'shoot' && !b.shotFired) { ctx.fillStyle = 'rgba(180,255,90,' + (0.4 + 0.3 * Math.sin(t * 20)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(b.x, b.y - 48, 10, 0, 7); ctx.fill(); }
    }
    for (const b of G.bombs) { ctx.drawImage(Art.icons.bomb(), Math.round(b.x - 6), Math.round(b.y - 12)); if (Math.floor(b.fuse * 8) % 2 === 0) { ctx.fillStyle = '#ff5a3a'; ctx.fillRect(Math.round(b.x + 4), Math.round(b.y - 13), 2, 2); } }
    for (const pr of G.projectiles) drawProjectile(ctx, pr, t);
    drawAttackFx(ctx, p, t);
    drawEffects(ctx, t);
    for (const q of G.parts) { ctx.globalAlpha = Math.max(0, 1 - q.t / q.life); ctx.fillStyle = q.col; ctx.fillRect(q.x | 0, q.y | 0, q.size, q.size); }
    ctx.globalAlpha = 1;
    // drifting dust motes
    ctx.fillStyle = 'rgba(190,175,225,0.35)';
    for (let i = 0; i < 16; i++) { const x = (i * 37 + Math.sin(t * 0.7 + i) * 18 + t * 4) % 448, y = DY0 + 20 + ((i * 41 + t * (6 + i % 3 * 4)) % 210); ctx.fillRect(x | 0, y | 0, 1, 1); }
    // dungeon darkness vignette
    const vg = ctx.createRadialGradient(W / 2, (H + DY0) / 2, 70, W / 2, (H + DY0) / 2, 290);
    vg.addColorStop(0, 'rgba(6,8,22,0)'); vg.addColorStop(1, 'rgba(6,8,22,0.45)');
    ctx.fillStyle = vg; ctx.fillRect(0, HUD_H, W, H - HUD_H);
    if (G.fadeIn > 0) { ctx.fillStyle = 'rgba(4,6,14,' + Math.min(0.9, G.fadeIn * 2.4).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  // ================= HUD, MINIMAP, OVERLAYS =================
  function panel(ctx, x, y, w, h, opts) {
    opts = opts || {};
    ctx.save();
    ctx.globalAlpha = opts.alpha === undefined ? 0.86 : opts.alpha;
    Z16.rrect(ctx, x + 1, y + 1, w - 2, h - 2, 5, opts.fill || '#0c1330');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = opts.border || '#d9a441'; ctx.lineWidth = 1.5;
    Z16.rrectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,141,0.55)'; ctx.lineWidth = 1;
    Z16.rrectPath(ctx, x + 3.5, y + 3.5, w - 7, h - 7, 3); ctx.stroke();
    // corner pip highlights
    ctx.fillStyle = '#fff0a8'; ctx.fillRect(x + 1, y + 1, 3, 1); ctx.fillRect(x + 1, y + 1, 1, 3);
    ctx.fillRect(x + w - 4, y + h - 2, 3, 1); ctx.fillRect(x + w - 2, y + h - 4, 1, 3);
    ctx.restore();
  }

  function renderHUD(ctx) {
    const p = G.player;
    // top bar
    const gr = ctx.createLinearGradient(0, 0, 0, HUD_H);
    gr.addColorStop(0, '#131d3f'); gr.addColorStop(0.55, '#0d1532'); gr.addColorStop(1, '#1b2850');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 0, W, 1);
    ctx.fillStyle = '#c99a3e'; ctx.fillRect(0, HUD_H - 2, W, 1);
    ctx.fillStyle = 'rgba(255,233,141,0.5)'; ctx.fillRect(0, HUD_H - 1, W, 1);
    // hearts
    const hearts = Math.ceil(p.maxHp / 2);
    for (let i = 0; i < hearts; i++) {
      const mode = p.hp >= (i + 1) * 2 ? 'heartFull' : p.hp === i * 2 + 1 ? 'heartHalf' : 'heartEmpty';
      ctx.drawImage(Art.icons[mode](), 7 + i * 13, 8);
    }
    // counters
    ctx.drawImage(Art.icons.rupee(), 92, 6); Z16.drawText(ctx, Z16.pad(p.rupees, 3), 104, 10, { color: '#f6f1de', shadow: '#0a1024' });
    ctx.drawImage(Art.icons.bomb(), 132, 6); Z16.drawText(ctx, Z16.pad(p.bombs, 2), 144, 10, { color: '#f6f1de', shadow: '#0a1024' });
    ctx.drawImage(Art.icons.arrow(), 164, 7); Z16.drawText(ctx, Z16.pad(p.arrows, 2), 176, 10, { color: '#f6f1de', shadow: '#0a1024' });
    ctx.drawImage(Art.icons.key(), 196, 6); Z16.drawText(ctx, Z16.pad(p.keys, 1), 208, 10, { color: '#f6f1de', shadow: '#0a1024' });
    // item slots
    const slots = [{ x: 278, label: 'B', icon: p.hasBow ? Art.icons.bow() : Art.icons.bomb() }, { x: 312, label: 'A', icon: Art.icons.sword() }];
    for (const sl of slots) {
      ctx.fillStyle = '#070c1e'; Z16.rrect(ctx, sl.x, 2, 30, 21, 3, '#070c1e');
      ctx.strokeStyle = '#c99a3e'; ctx.lineWidth = 1.5; Z16.rrectPath(ctx, sl.x + 0.5, 2.5, 29, 20, 3); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(sl.x + 3, 3, 24, 1);
      ctx.drawImage(sl.icon, sl.x + 7, 4);
      Z16.drawText(ctx, sl.label, sl.x + 23, 13, { color: '#e9c15c', shadow: '#070c1e' });
    }
    // small gold era badge
    Z16.drawText(ctx, '16-BIT', 440, 10, { align: 'right', color: '#c99a3e', shadow: '#070c1e', spacing: 0.6 });
    // boss bar
    if (G.boss && G.boss.active) {
      const b = G.boss;
      Z16.drawText(ctx, 'GLOOM OAK', 14, 224, { color: '#ffe98d', outline: '#131b2b' });
      ctx.fillStyle = '#0a1024'; ctx.fillRect(12, 234, 132, 10); ctx.fillStyle = '#3a4a7a'; ctx.fillRect(13, 235, 130, 8);
      ctx.fillStyle = '#e0504a'; ctx.fillRect(13, 235, Math.round(130 * Math.max(0, b.hp / b.maxHp)), 8);
      ctx.fillStyle = '#ff9f6a'; ctx.fillRect(13, 235, Math.round(130 * Math.max(0, b.hp / b.maxHp)), 2);
      ctx.strokeStyle = '#c99a3e'; ctx.lineWidth = 1; ctx.strokeRect(12.5, 234.5, 131, 9);
      Z16.drawText(ctx, b.eyeOpen ? 'EYE OPEN!' : 'EYE CLOSED', 77, 226, { align: 'center', color: b.eyeOpen ? '#ffe98d' : '#9db2d6', outline: '#131b2b' });
    }
    // minimap
    renderMinimap(ctx);
  }

  function renderMinimap(ctx) {
    const mx = 352, my = 180, mw = 90, mh = 65;
    panel(ctx, mx, my, mw, mh, { alpha: 0.82, fill: '#08102a', border: '#c99a3e' });
    if (G.mode === 'overworld') {
      const cw = 14, ch = 16, ox = mx + 4, oy = my + 8;
      for (let cy = 0; cy < World.SY; cy++) for (let cx = 0; cx < World.SX; cx++) {
        const sc = World.getScreen(cx, cy); const seen = !!G.explored[cx + ',' + cy];
        const col = (World.BIOMES[sc.biome] && World.BIOMES[sc.biome].color) || '#577';
        ctx.fillStyle = seen ? col : '#182142';
        ctx.fillRect(ox + cx * cw, oy + cy * ch, cw - 1, ch - 1);
        ctx.fillStyle = seen ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(ox + cx * cw, oy + cy * ch, cw - 1, 1);
      }
      // current cell highlight + arrow
      const cx = G.cx, cy = G.cy;
      ctx.strokeStyle = '#ffe98d'; ctx.lineWidth = 1.5; ctx.strokeRect(ox + cx * cw - 0.5, oy + cy * ch - 0.5, cw, ch);
      const acx = ox + cx * cw + cw / 2 - 0.5, acy = oy + cy * ch + ch / 2 - 0.5;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(acx, acy + 4); ctx.lineTo(acx - 4, acy - 3); ctx.lineTo(acx + 4, acy - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e9650'; ctx.fillRect(acx - 1, acy - 1, 2, 2);
    } else {
      const room = Game.getRoom();
      const cw = 19, ch = 16, ox = mx + 6, oy = my + 8;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        let id = null;
        for (const k in World.DUNGEON_ROOMS) { const g = World.DUNGEON_ROOMS[k].grid; if (g[0] === c && g[1] === r) { id = k; break; } }
        if (!id) continue;
        const seen = !!G.dungeonExplored[id];
        ctx.fillStyle = seen ? (id === 'bossroom' ? '#7a3050' : '#3f4c7d') : '#141b38';
        ctx.fillRect(ox + c * cw, oy + r * ch, cw - 1, ch - 1);
        ctx.fillStyle = seen ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(ox + c * cw, oy + r * ch, cw - 1, 1);
        if (G.roomsCleared[id] && seen) { ctx.fillStyle = '#7acb70'; ctx.fillRect(ox + c * cw + 2, oy + r * ch + ch - 4, 2, 2); }
      }
      const g = room.grid, acx = ox + g[0] * cw + cw / 2 - 0.5, acy = oy + g[1] * ch + ch / 2 - 0.5;
      ctx.strokeStyle = '#ffe98d'; ctx.lineWidth = 1.5; ctx.strokeRect(ox + g[0] * cw - 0.5, oy + g[1] * ch - 0.5, cw, ch);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(acx, acy + 4); ctx.lineTo(acx - 4, acy - 3); ctx.lineTo(acx + 4, acy - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e9650'; ctx.fillRect(acx - 1, acy - 1, 2, 2);
    }
  }

  function renderDialogue(ctx) {
    const d = G.dialogue; const x = 28, y = 176, w = 392, h = 64;
    panel(ctx, x, y, w, h, { alpha: 0.92, fill: '#0b1230', border: '#e0b04a' });
    if (d.speaker) Z16.drawText(ctx, d.speaker, x + 12, y + 8, { color: '#ffe98d', shadow: '#070c1e' });
    const lines = Z16.wrapText(d.text, 54);
    for (let i = 0; i < Math.min(2, lines.length); i++) Z16.drawText(ctx, lines[i], x + 12, y + 21 + i * 11, { color: '#f6f1de', shadow: '#070c1e' });
    if (lines.length > 2) Z16.drawText(ctx, lines[2], x + 12, y + 43, { color: '#f6f1de', shadow: '#070c1e' });
    if (d.t > 0.15 && Math.floor(G.time * 4) % 2 === 0) {
      ctx.fillStyle = '#ffe98d'; ctx.beginPath(); ctx.moveTo(x + w - 18, y + h - 16); ctx.lineTo(x + w - 12, y + h - 16); ctx.lineTo(x + w - 15, y + h - 10); ctx.closePath(); ctx.fill();
    }
  }

  function renderBanner(ctx) {
    const b = G.banner; const a = Math.min(1, b.t * 2.5, (b.t > 2.1 ? (b.t - 2.1) * 8 : 1));
    ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a));
    const w = 236, x = (W - w) / 2, y = 66, h = 58;
    panel(ctx, x, y, w, h, { alpha: 0.9, fill: '#0d1433', border: '#e8b83a' });
    Z16.drawText(ctx, b.text, W / 2, y + 10, { align: 'center', scale: 2, color: '#ffe98d', shadow: '#5c3a14' });
    if (b.sub) Z16.drawText(ctx, b.sub, W / 2, y + 34, { align: 'center', color: '#cfe3ff', shadow: '#070c1e' });
    ctx.restore();
  }

  function renderToast(ctx) {
    const tx = G.toast.text; const w = Z16.textWidth(tx, 1) + 24, x = (W - w) / 2, y = 146;
    panel(ctx, x, y, w, 20, { alpha: 0.86, fill: '#0b1230', border: '#c99a3e' });
    Z16.drawText(ctx, tx, W / 2, y + 7, { align: 'center', color: '#ffe98d', shadow: '#070c1e' });
  }

  Game.render = function (ctx) {
    if (!G) { ctx.fillStyle = '#0a0c18'; ctx.fillRect(0, 0, W, H); return; }
    ctx.save();
    if (G.shake > 0.3) ctx.translate(Math.round((Math.random() - 0.5) * G.shake), Math.round((Math.random() - 0.5) * G.shake));
    if (G.mode === 'overworld') renderOverworld(ctx); else renderDungeon(ctx);
    ctx.restore();
    renderHUD(ctx);
    if (G.dialogue) renderDialogue(ctx);
    if (G.banner) renderBanner(ctx);
    if (G.toast) renderToast(ctx);
  };

  // proximity interaction with NPCs and signs (auto-read with cooldown)
  Game.checkProximity = function (dt) {
    const p = G.player;
    if (G.dialogue) return;
    p.npcCool = (p.npcCool || 0) - dt;
    if (p.npcCool > 0) return;
    if (G.mode === 'overworld') {
      const s = Game.getScreen();
      for (const n of s.npcList) {
        if (Math.hypot(p.x - (n.x + 8), p.y - (n.y + 22)) < 25) { G.dialogue = { speaker: n.name ? n.name.toUpperCase() : '', text: n.text, t: 0 }; p.npcCool = 3.0; Audio.sfx('text'); return; }
      }
      for (const o of s.objects) {
        if (o.type === 'sign' && o.text && Math.abs(p.x - (o.x + 9)) < 16 && Math.abs(p.y - (o.y + 16)) < 15) { G.dialogue = { speaker: 'SIGN', text: o.text, t: 0 }; p.npcCool = 3.0; Audio.sfx('text'); return; }
      }
    }
  };

  // call from update loop end
  const _origUpdate = Game.update;
  Game.update = function (dt) {
    _origUpdate(dt);
    if (G && !G.dialogue) Game.checkProximity(dt);
  };

  // ---------------- telemetry & debug helpers ----------------
  Game.getTelemetry = function () {
    if (!G) return { hasGame: false };
    const s = Game.getScreen();
    return {
      mode: G.mode, cx: G.cx, cy: G.cy, screen: s ? s.id : null, screenName: s ? s.name : null, biome: s ? s.biome : null, roomId: G.roomId,
      player: { x: Math.round(G.player.x), y: Math.round(G.player.y), dir: G.player.dir, hp: G.player.hp, maxHp: G.player.maxHp, rupees: G.player.rupees, bombs: G.player.bombs, arrows: G.player.arrows, keys: G.player.keys, bigKey: G.player.bigKey, hasBow: G.player.hasBow, attacking: G.player.atkT > 0, spinning: G.player.spinT > 0, charging: G.player.charge },
      enemies: G.enemies.filter(function (e) { return !e.dead; }).length,
      boss: G.boss ? { hp: G.boss.hp, maxHp: G.boss.maxHp, eyeOpen: G.boss.eyeOpen, state: G.boss.state } : null,
      bossDefeated: G.bossDefeated, rescued: G.rescued,
      explored: Object.keys(G.explored).length, dungeonExplored: Object.keys(G.dungeonExplored), chests: Object.keys(G.chests),
      dialogue: G.dialogue ? { speaker: G.dialogue.speaker, text: G.dialogue.text } : null,
      playTime: Math.round(G.playTime), time: G.time
    };
  };
  Game.debugWarp = function (cx, cy, tx, ty) {
    const x = tx !== undefined ? tx * 16 + 8 : 224, y = ty !== undefined ? ty * 16 + 10 : 180;
    Game.enterOverworld(cx, cy, x, y, true); G.fadeIn = 0;
  };
  Game.debugEnterDungeon = function (roomId) {
    if (roomId) { Game.enterDungeonRoom(roomId, null, true); G.player.x = 224; G.player.y = DY0 + 8 * 16; }
    else Game.enterDungeon();
    G.fadeIn = 0;
  };
  Game.debugGive = function (o) {
    if (!G) return;
    const p = G.player;
    if (o.hasBow) p.hasBow = true; if (o.bombs !== undefined) p.bombs = o.bombs; if (o.arrows !== undefined) p.arrows = o.arrows;
    if (o.keys !== undefined) p.keys = o.keys; if (o.bigKey !== undefined) p.bigKey = o.bigKey; if (o.rupees !== undefined) p.rupees = o.rupees;
    if (o.hp !== undefined) p.hp = o.hp; if (o.maxHp !== undefined) p.maxHp = o.maxHp;
  };
  Game.debugOpenChest = function (id) { for (const r in World.DUNGEON_ROOMS) { for (const c of World.getDungeonRoom(r).chests) if (c.id === id) { openChest(c); return true; } } return false; };
  Game.debugKillEnemies = function () { for (const e of G.enemies) { e.dead = true; e.deadT = 1; } if (G.mode === 'dungeon') G.roomsCleared[G.roomId] = 1; };
  Game.debugRescueReady = function () { G.bossDefeated = true; G.boss = null; G.enemies = []; };
  Game.debugSetUnlocked = function () { for (const k in G.unlocked) G.unlocked[k] = 1; };

  // player-facing slash / spin / charge effect (hoisted; used in both renderers)
  function drawAttackFx(ctx, p, t) {
    const cx = p.x, cy = p.y - 12;
    const ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[p.dir];
    if (p.atkT > 0) {
      const prog = 1 - p.atkT / SWING_TIME;
      const sweep = -1.25 + prog * 2.5;
      const a0 = ang + sweep - 0.95, a1 = ang + sweep + 0.95;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.atkT / 0.09 + 0.25);
      ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, 25, a0, a1); ctx.stroke();
      ctx.strokeStyle = 'rgba(130,225,255,0.95)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(cx, cy, 30, a0 + 0.15, a1 - 0.1); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang + sweep);
      ctx.fillStyle = '#e8f1ff'; ctx.fillRect(12, -1, 18, 2); ctx.fillStyle = '#a9bcd6'; ctx.fillRect(12, 1, 16, 1);
      ctx.fillStyle = '#e8b83a'; ctx.fillRect(9, -2, 4, 4); ctx.restore();
    }
    if (p.spinT > 0) {
      const prog = 1 - p.spinT / 0.42;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.spinT / 0.08 + 0.3);
      for (let k = 0; k < 3; k++) {
        const a = prog * Math.PI * 5 + k * 2.1;
        ctx.strokeStyle = k === 0 ? '#fff6c8' : '#9fe6ff'; ctx.lineWidth = 4 - k * 0.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx, cy, 26 + k * 4, a, a + 2.2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(160,240,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.stroke();
      ctx.restore();
    }
    if (p.charge > 0.15 && p.atkT <= 0 && p.spinT <= 0 && Z16.Input.a) {
      const rdy = p.charge >= 0.5;
      for (let k = 0; k < (rdy ? 6 : 3); k++) {
        const a = t * 6 + k * (Math.PI * 2 / (rdy ? 6 : 3));
        ctx.fillStyle = rdy ? '#ffe98d' : '#a9f7ff';
        ctx.fillRect((cx + Math.cos(a) * 18) | 0, (cy + Math.sin(a) * 14) | 0, 2, 2);
      }
      if (rdy) { ctx.strokeStyle = 'rgba(255,233,141,' + (0.5 + 0.3 * Math.sin(t * 12)).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.stroke(); }
    }
  }
})();