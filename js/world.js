/* world.js - 18 hand-composed overworld screens across distinct biomes + multi-room dungeon */
(function () {
  const Z16 = window.Z16, Art = Z16.Art, W = Z16.W, H = Z16.H, T = Z16.TILE, COLS = Z16.COLS, ROWS = Z16.ROWS, HUD_H = Z16.HUD_H;
  const World = (Z16.World = {});
  const A = function (c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const SX = 6, SY = 3;
  World.SX = SX; World.SY = SY; World.VISTA_ROWS = 4; World.VISTA_Y = 64; World.VISTA_H = 38;

  const VARIANTS = { grass: 1, grassFlower: 3, forest: 1, forestFlower: 3, path: 1, pathEdge: 2, stone: 2, cobble: 2, flag: 2, cliff: 4, clifftop: 2, treewall: 3, dwall: 4, dwall2: 3, dfloor: 3, dfloor2: 1, dcarpet: 2, sand: 1, snow: 1, ice: 1, snowgrass: 1, water: 1, water2: 1, shallow: 1, marsh: 1, lava: 1, darkrock: 2, rock: 2, gravegrass: 1, moss: 1, bridge: 2, dock: 2, stairs: 1, void: 1, mud: 1, quicksand: 1, flowerbed: 3, hedge: 1, flow: 1, wallstone: 2 };
  const SOLID_TILES = { water: 1, water2: 1, marsh: 1, lava: 1, cliff: 1, darkrock: 1, rock: 1, treewall: 1, wallstone: 1, hedge: 1, quicksand: 1, void: 1 };

  function mulberry(seed) { return Z16.rng(seed); }

  function Builder(def) {
    this.def = def;
    this.tiles = new Array(COLS * ROWS).fill(def.base || 'grass');
    this.solid = new Uint8Array(COLS * ROWS);
    this.extraSolid = [];
    this.objects = [];
    this.spawns = [];
    this.npcs = [];
    this.waterList = [];
    this.lavaList = [];
    this.vistaBiome = null;
    this.vistaRows = 0;
    this.tileSol = {}; // per-cell solid flags override
    this.seed = def.seed || Z16.hash(def.name || def.id);
    this.rnd = mulberry(this.seed);
  }
  Builder.prototype.cell = function (x, y, name) { if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return; this.tiles[y * COLS + x] = name; };
  Builder.prototype.rect = function (x0, y0, x1, y1, name) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.cell(x, y, name); };
  Builder.prototype.fill = function (name) { this.tiles.fill(name); };
  Builder.prototype.path = function (pts, name, r) {
    r = r === undefined ? 1 : r;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
      for (let s = 0; s <= steps; s++) {
        const x = Math.round(ax + (bx - ax) * s / steps), y = Math.round(ay + (by - ay) * s / steps);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 0.5) this.cell(x + dx, y + dy, name);
      }
    }
  };
  Builder.prototype.ring = function (name) { // elliptical pond helper: x,y center, rx, ry
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const dx = (x - name.x) / name.rx, dy = (y - name.y) / name.ry;
      if (dx * dx + dy * dy <= 1) this.cell(x, y, name.tile || 'water');
    }
  };
  Builder.prototype.water = function (x, y, w, h, name) {
    name = name || 'water';
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { this.cell(xx, yy, name); this.waterList.push([xx, yy]); }
  };
  Builder.prototype.lava = function (x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { this.cell(xx, yy, 'lava'); this.lavaList.push([xx, yy]); }
  };
  Builder.prototype.vista = function (biome) {
    this.vistaBiome = biome; this.vistaRows = World.VISTA_ROWS;
    for (let y = 0; y < this.vistaRows; y++) for (let x = 0; x < COLS; x++) this.solid[y * COLS + x] = 1;
  };
  Builder.prototype.add = function (type, x, y, extra) {
    const obj = Object.assign({ type, x: Math.round(x), y: Math.round(y) }, extra || {});
    this.objects.push(obj); return obj;
  };
  Builder.prototype.npc = function (type, x, y, text, name) { this.npcs.push({ type, x: Math.round(x), y: Math.round(y), text, name: name || type }); };
  Builder.prototype.spawn = function (type, x, y) { this.spawns.push({ type, x: Math.round(x), y: Math.round(y) }); };
  Builder.prototype.solidRect = function (x, y, w, h) { this.extraSolid.push({ x, y, w, h }); };
  Builder.prototype.northGate = function (tx0, tx1) {
    this.gate = { tx0: tx0, tx1: tx1, x0: tx0 * T, x1: (tx1 + 1) * T, cx: (tx0 + tx1 + 1) * T / 2 };
    for (let y = 0; y < this.vistaRows; y++) for (let x = tx0; x <= tx1; x++) this.solid[y * COLS + x] = 0;
  };
  Builder.prototype.edge = function (side, tileName) {
    // frame outer edge with solid natural barrier
    const n = 1;
    if (side === 'N') for (let x = 0; x < COLS; x++) for (let y = 0; y < n; y++) { this.cell(x, y, tileName); this.solid[y * COLS + x] = 1; }
    if (side === 'S') for (let x = 0; x < COLS; x++) for (let y = ROWS - n; y < ROWS; y++) { this.cell(x, y, tileName); this.solid[y * COLS + x] = 1; }
    if (side === 'W') for (let y = 0; y < ROWS; y++) for (let x = 0; x < n; x++) { this.cell(x, y, tileName); this.solid[y * COLS + x] = 1; }
    if (side === 'E') for (let y = 0; y < ROWS; y++) for (let x = COLS - n; x < COLS; x++) { this.cell(x, y, tileName); this.solid[y * COLS + x] = 1; }
  };
  Builder.prototype.solidCells = function (x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < COLS && y < ROWS) this.solid[y * COLS + x] = 1; };

  function compile(def) {
    const b = new Builder(def);
    def.fn(b);
    // extra solid: any object collider
    const extra = b.extraSolid.slice();
    for (const o of b.objects) {
      if (o.portal) {
        extra.push({ x: o.x + 2, y: o.y + 16, w: 16, h: 60 }, { x: o.x + 66, y: o.y + 16, w: 16, h: 60 });
        b.portal = { x: o.x + 22, y: o.y + 40, w: 40, h: 40 };
        continue;
      }
      const spec = Art.object(o.type);
      if (spec.kind === 'decor' || (spec.hw === 0 && spec.hh === 0)) continue;
      extra.push({ x: o.x + spec.hx, y: o.y + spec.hy, w: spec.hw, h: spec.hh });
    }
    for (const n of b.npcs) { extra.push({ x: n.x, y: n.y + 12, w: 16, h: 12 }); }
    b.colliders = extra; b.npcList = b.npcs;
    // tile solidity
    for (let i = 0; i < COLS * ROWS; i++) if (SOLID_TILES[b.tiles[i]]) b.solid[i] = 1;
    // bake ground canvas
    const g = document.createElement('canvas'); g.width = W; g.height = ROWS * T;
    const gc = g.getContext('2d'); gc.imageSmoothingEnabled = false;
    const skipBelowY = b.vistaBiome ? World.VISTA_Y : 0;
    for (let y = 0; y < ROWS; y++) {
      const py = y * T;
      if (b.vistaBiome && py + T <= skipBelowY) continue;
      for (let x = 0; x < COLS; x++) {
        const name = b.tiles[y * COLS + x];
        const vc = VARIANTS[name] || 1;
        const v = (Z16.hash(x * 131 + y * 977 + b.seed) % vc);
        gc.drawImage(Art.tile(name, v), x * T, py);
      }
    }
    // path edge softening for non-vista: skip (tiles already detailed)
    b.ground = g;
    b.vistaY = World.VISTA_Y;
    b.vista = b.vistaBiome || null;
    return b;
  }

  const DEFS = {};
  function def(id, cx, cy, name, biome, base, music, fn, extra) {
    DEFS[id] = Object.assign({ id, cx, cy, name, biome, base, music, fn }, extra || {});
  }

  // biome metadata for map styling
  World.BIOMES = {
    snow: { color: '#cfe4f4', label: 'SNOWPEAK' }, mountain: { color: '#8a9ab0', label: 'MT. VEIL' }, graveyard: { color: '#6d6589', label: 'GRAVEYARD' },
    castle: { color: '#b9bac8', label: 'CASTLE TOWN' }, desert: { color: '#e8c67f', label: 'DUNES' }, volcano: { color: '#a04a3c', label: 'EMBER RIDGE' },
    lake: { color: '#4f93c8', label: 'MIRROR LAKE' }, forest: { color: '#3f9a4f', label: 'FOREST VILLAGE' }, field: { color: '#5aa84e', label: 'SUNLIT FIELD' },
    village: { color: '#c9b98e', label: 'HOLLOW VILLAGE' }, river: { color: '#4f93c8', label: 'WHISPER RIVER' }, canyon: { color: '#93806a', label: 'ROCKY CANYON' },
    coast: { color: '#e2cf8d', label: 'CORAL COAST' }, farm: { color: '#9cc75a', label: 'MEADOW FARM' }, grove: { color: '#2f7a3c', label: 'ANCIENT GROVE' },
    marsh: { color: '#5f7a55', label: 'MIREFEN MARSH' }, twilight: { color: '#4f5c8a', label: 'TWILIGHT WOODS' }, quarry: { color: '#b7a584', label: 'SUNKEN QUARRY' }
  };

  function P(b, type, tx, ty, extra) {
    const spec = Art.object(type);
    return b.add(type, Math.round(tx * T + 8 - spec.w / 2), Math.round((ty + 1) * T - spec.h), extra);
  }

  // ==============================================================
  // 18 OVERWORLD SCREENS (6 x 3)
  // ==============================================================

  // (0,0) Snowpeak Pass
  def('snowpass', 0, 0, 'SNOWPEAK PASS', 'snow', 'snow', 'snow', (b) => {
    b.vista('snow');
    b.rect(0, 4, 0, 15, 'cliff'); b.solidCells(0, 4, 0, 15);
    b.path([[13, 15], [13, 12], [15, 10], [19, 9], [24, 9], [27, 9]], 'snowgrass', 1);
    b.path([[5, 13], [9, 12], [13, 12]], 'snowgrass', 1);
    b.rect(2, 9, 7, 12, 'ice');
    for (let i = 0; i < 16; i++) b.rect(2 + (b.rnd() * 23 | 0), 5 + (b.rnd() * 9 | 0), 2 + (b.rnd() * 4 | 0), 0, 'snowgrass');
    P(b, 'snowPine', 12, 5); P(b, 'snowPine', 16, 5); P(b, 'snowPine', 3, 6); P(b, 'snowPine', 6, 7);
    P(b, 'snowPine', 21, 6); P(b, 'snowPine', 25, 7); P(b, 'snowPine', 23, 12); P(b, 'snowPine', 11, 13);
    P(b, 'snowPine', 8, 15); P(b, 'snowPine', 19, 14); P(b, 'snowPine', 16, 15); P(b, 'snowPine', 22, 15);
    P(b, 'rockL', 4, 14); P(b, 'rockL', 9, 8); P(b, 'rockS', 17, 13); P(b, 'rockS', 26, 12);
    P(b, 'sign', 14, 11, { text: 'SNOWPEAK PASS. EAST TO MT. VEIL, SOUTH TO THE LAKE.' });
    b.spawn('slime', 8 * 16, 9 * 16); b.spawn('slime', 20 * 16, 8 * 16); b.spawn('bat', 18 * 16, 6 * 16);
  });

  // (1,0) Mountain Pass
  def('mountain', 1, 0, 'MT. VEIL PASS', 'mountain', 'clifftop', 'mountain', (b) => {
    b.vista('mountain');
    b.path([[13, 15], [14, 12], [15, 9], [19, 8], [23, 8], [27, 8]], 'path', 1);
    b.path([[15, 9], [10, 8], [4, 7], [0, 7]], 'path', 1);
    b.rect(2, 5, 7, 7, 'cliff'); b.solidCells(2, 5, 7, 7);
    b.rect(3, 5, 4, 5, 'cliff'); b.solidCells(3, 5, 4, 5);
    b.rect(20, 11, 25, 14, 'cliff'); b.solidCells(20, 11, 25, 14);
    b.rect(21, 10, 22, 10, 'cliff'); b.solidCells(21, 10, 22, 10);
    b.rect(9, 11, 11, 13, 'cliff'); b.solidCells(9, 11, 11, 13);
    b.rect(6, 8, 7, 9, 'stairs'); b.rect(7, 10, 8, 10, 'stairs');
    b.rect(10, 6, 11, 6, 'rock'); b.solidCells(10, 6, 11, 6);
    P(b, 'pine', 14, 5); P(b, 'pine', 17, 5); P(b, 'pine', 9, 5); P(b, 'pine', 3, 11); P(b, 'pine', 5, 13);
    P(b, 'pine', 18, 13); P(b, 'pine', 24, 6); P(b, 'pine', 19, 15); P(b, 'pine', 12, 14);
    P(b, 'rockL', 15, 11); P(b, 'rockL', 6, 11); P(b, 'rockS', 17, 14); P(b, 'rockS', 25, 8);
    P(b, 'pillarBroken', 12, 9); P(b, 'pillar', 26, 9);
    P(b, 'statue', 12, 7);
    P(b, 'sign', 16, 13, { text: 'MT. VEIL PASS. WEST TO SNOWPEAK, SOUTH TO FOREST VILLAGE.' });
    b.spawn('spearGuard', 22 * 16, 9 * 16); b.spawn('hopper', 8 * 16, 10 * 16); b.spawn('hopper', 16 * 16, 12 * 16);
  });

  // (2,0) Haunted Graveyard
  def('graveyard', 2, 0, 'MISTWOOD GRAVEYARD', 'graveyard', 'gravegrass', 'graveyard', (b) => {
    b.vista('graveyard');
    b.rain = true;
    b.path([[14, 15], [14, 12], [15, 10], [20, 9], [27, 9]], 'stone', 1);
    b.path([[8, 11], [10, 11], [14, 12]], 'path', 1);
    for (let x = 5; x <= 19; x++) P(b, 'fenceH', x, 12);
    b.add('churchRuin', 30, 46);
    for (const [tx, ty, kind] of [[10, 6, 'tombA'], [12, 6, 'tombB'], [18, 6, 'tombC'], [20, 7, 'tombA'], [22, 6, 'tombC'], [9, 8, 'tombB'], [18, 8, 'tombA'], [16, 7, 'tombC'], [21, 9, 'tombB'], [24, 11, 'tombA'], [8, 10, 'tombA'], [12, 9, 'tombB'], [25, 7, 'tombC'], [3, 10, 'tombB']]) P(b, kind, tx, ty);
    P(b, 'deadTree', 3, 7); P(b, 'deadTree', 16, 5); P(b, 'deadTree', 22, 11); P(b, 'deadTree', 26, 12); P(b, 'deadTree', 11, 14); P(b, 'deadTree', 6, 14);
    P(b, 'statueBroken', 17, 11); P(b, 'rockS', 23, 13);
    P(b, 'sign', 12, 12, { text: 'MISTWOOD GRAVEYARD. THE OLD CHAPEL KEEPS ITS SECRETS.' });
    b.npc('elder', 15 * 16, 11 * 16, 'THE DEAD DO NOT REST TONIGHT. THE GLOOM HAS REACHED EVEN HERE.', 'GRAVEKEEPER');
    b.spawn('boneKnight', 10 * 16, 9 * 16); b.spawn('boneKnight', 21 * 16, 13 * 16); b.spawn('bat', 17 * 16, 6 * 16); b.spawn('bat', 22 * 16, 8 * 16);
  }, { tint: 'rgba(40,40,90,0.16)' });

  // (3,0) Castle Town
  def('castletown', 3, 0, 'HYRULE CASTLE TOWN', 'castle', 'flag', 'town', (b) => {
    b.add('castleGate', 166, 24);
    b.path([[14, 15], [14, 12], [14, 9], [14, 7]], 'cobble', 2);
    b.path([[14, 11], [21, 11]], 'cobble', 1);
    b.path([[14, 11], [7, 11]], 'cobble', 1);
    b.rect(0, 5, 1, 6, 'hedge'); b.solidCells(0, 5, 1, 6);
    b.rect(0, 12, 1, 14, 'hedge'); b.solidCells(0, 12, 1, 14);
    b.rect(26, 5, 27, 7, 'hedge'); b.solidCells(26, 5, 27, 7);
    b.rect(26, 12, 27, 14, 'hedge'); b.solidCells(26, 12, 27, 14);
    b.rect(3, 15, 9, 15, 'wallstone'); b.solidCells(3, 15, 9, 15);
    b.rect(18, 15, 25, 15, 'wallstone'); b.solidCells(18, 15, 25, 15);
    P(b, 'stall', 7, 12); P(b, 'stall', 21, 12);
    P(b, 'lamp', 4, 9); P(b, 'lamp', 10, 8); P(b, 'lamp', 18, 8); P(b, 'lamp', 24, 9); P(b, 'lamp', 11, 13); P(b, 'lamp', 17, 13);
    P(b, 'well', 13, 10);
    P(b, 'cottageB', 3, 8); P(b, 'cottageA', 24, 8);
    P(b, 'barrel', 9, 12); P(b, 'pot', 6, 12); P(b, 'barrel', 23, 12);
    P(b, 'sign', 16, 12, { text: 'CASTLE TOWN. THE ROYAL GATE STANDS BEHIND YOU.' });
    b.npc('merchant', 8 * 16, 11 * 16, 'FRESH BOMBS! FRESH ARROWS! ...FOR HEARTS AND RUBEES, OF COURSE.', 'MERCHANT');
    b.npc('woman', 15 * 16, 11 * 16, 'THE PRINCESS WAS TAKEN TO THE ANCIENT GROVE. PLEASE, BRING HER HOME.', 'TOWNSPERSON');
    b.npc('villager', 19 * 16, 13 * 16, 'THE GRAVEYARD LIES WEST. THE DUNES LIE EAST. STAY ON THE ROADS.', 'GUARD');
  });

  // (4,0) Desert Dunes
  def('desert', 4, 0, 'KORID DUNES', 'desert', 'sand', 'desert', (b) => {
    b.vista('desert');
    b.path([[0, 8], [3, 8], [6, 9], [9, 11], [13, 11], [13, 15]], 'path', 1);
    b.rect(2, 5, 6, 6, 'cliff'); b.solidCells(2, 5, 6, 6);
    b.rect(19, 11, 24, 13, 'cliff'); b.solidCells(19, 11, 24, 13);
    b.rect(21, 10, 22, 10, 'cliff'); b.solidCells(21, 10, 22, 10);
    b.rect(10, 7, 12, 8, 'quicksand'); b.solidCells(10, 7, 12, 8);
    b.add('ruinsArch', 30, 38);
    P(b, 'pillar', 4, 9); P(b, 'pillarBroken', 5, 10); P(b, 'pillar', 6, 11);
    P(b, 'cactus', 15, 7); P(b, 'cactus', 18, 9); P(b, 'cactus', 8, 12); P(b, 'cactus', 16, 13); P(b, 'cactus', 24, 7);
    P(b, 'cactus', 21, 9); P(b, 'cactus', 5, 14); P(b, 'cactus', 20, 15);
    P(b, 'tent', 16, 9);
    P(b, 'sandbags', 10, 14); P(b, 'sandbags', 22, 14);
    P(b, 'rockL', 25, 8); P(b, 'rockS', 9, 5); P(b, 'rockS', 18, 12);
    P(b, 'sign', 12, 10, { text: 'KORID DUNES. SOUTH TO THE RIVER VALLEY. BEWARE THE SANDBURROWERS.' });
    b.npc('elder', 17 * 16, 8 * 16, 'THE DUNES SWALLOW THE UNWARY. KEEP TO THE PACKED DIRT.', 'NOMAD');
    b.spawn('hopper', 6 * 16, 10 * 16); b.spawn('hopper', 18 * 16, 13 * 16); b.spawn('spitter', 24 * 16, 9 * 16); b.spawn('spitter', 12 * 16, 13 * 16);
  }, { tint: 'rgba(255,190,90,0.10)' });

  // (5,0) Ember Ridge (volcano)
  def('volcano', 5, 0, 'EMBER RIDGE', 'volcano', 'mud', 'volcano', (b) => {
    b.vista('volcano');
    b.rect(27, 4, 27, 15, 'darkrock'); b.solidCells(27, 4, 27, 15);
    b.path([[0, 9], [4, 9], [8, 6], [12, 6], [15, 9], [15, 12], [15, 15]], 'path', 1);
    b.lava(3, 10, 6, 3); b.lava(17, 5, 6, 3); b.lava(18, 12, 4, 3);
    b.rect(10, 5, 12, 6, 'darkrock'); b.solidCells(10, 5, 12, 6);
    b.rect(9, 11, 11, 13, 'darkrock'); b.solidCells(9, 11, 11, 13);
    b.rect(23, 8, 25, 10, 'darkrock'); b.solidCells(23, 8, 25, 10);
    P(b, 'pillarBroken', 6, 8); P(b, 'pillarBroken', 14, 7); P(b, 'pillar', 23, 12);
    P(b, 'rockL', 4, 14); P(b, 'rockL', 19, 9); P(b, 'rockS', 13, 14); P(b, 'rockS', 25, 5);
    P(b, 'statueBroken', 20, 11); P(b, 'deadTree', 14, 6); P(b, 'deadTree', 26, 13);
    P(b, 'sign', 13, 8, { text: 'EMBER RIDGE. EVEN FIRE FEARS THE GLOOM. TURN BACK OR RUN.' });
    b.spawn('spitter', 6 * 16, 7 * 16); b.spawn('spitter', 19 * 16, 15 * 16); b.spawn('slime', 14 * 16, 11 * 16); b.spawn('bat', 22 * 16, 6 * 16);
  }, { tint: 'rgba(255,90,30,0.10)' });

  // (0,1) Mirror Lake Shore
  def('lake', 0, 1, 'MIRROR LAKE SHORE', 'lake', 'grass', 'lake', (b) => {
    b.vista('lake');
    b.northGate(6, 7);
    b.path([[6, 5], [6, 9]], 'path', 1);
    b.rect(0, 4, 0, 15, 'cliff'); b.solidCells(0, 4, 0, 15);
    // big lake to the east
    b.water(9, 7, 19, 6, 'water');
    b.rect(9, 7, 27, 8, 'water2');
    b.rect(9, 13, 27, 23, 'shallow'); // shoreline band (walkable)
    b.rect(4, 13, 8, 14, 'sand'); b.rect(5, 8, 8, 9, 'sand'); b.rect(7, 5, 9, 5, 'sand');
    // dock & boat
    b.rect(6, 9, 10, 9, 'dock'); b.rect(6, 10, 10, 10, 'dock');
    b.rect(11, 9, 27, 9, 'bridge');
    b.add('boat', 11 * 16 + 6, 10 * 16 + 2);
    P(b, 'dockPost', 6, 10); P(b, 'dockPost', 10, 10);
    P(b, 'lilypad', 14, 9); P(b, 'lilypad', 18, 11); P(b, 'lilypad', 21, 8); P(b, 'lilypad', 16, 10); P(b, 'lilypad', 24, 10);
    b.path([[0, 10], [4, 10], [6, 9]], 'path', 1);
    b.path([[6, 10], [6, 15]], 'path', 1);
    P(b, 'treeA', 3, 13); P(b, 'treeC', 2, 6); P(b, 'treeB', 5, 15); P(b, 'bushFlower', 3, 8); P(b, 'bush', 7, 14);
    P(b, 'pine', 12, 5); P(b, 'pine', 16, 5); P(b, 'pine', 20, 5); P(b, 'pine', 24, 5);
    P(b, 'rockS', 5, 12); P(b, 'rockS', 15, 14); P(b, 'rockL', 22, 15);
    P(b, 'sign', 8, 8, { text: 'MIRROR LAKE. STILL WATERS, DEEP SECRETS. FISHING IS FREE TODAY.' });
    b.npc('woman', 6 * 16, 11 * 16, 'THE GLINT ON THE WATER IS NOT GOLD. IT IS SOMETHING OLDER.', 'LAKE KEEPER');
    b.spawn('spitter', 12 * 16, 14 * 16); b.spawn('spitter', 20 * 16, 15 * 16); b.spawn('bat', 18 * 16, 6 * 16);
    for (let x = 11; x <= 26; x += 3) b.add('lilypad', x * 16, 13 * 16 + 6);
  });

  // (1,1) FOREST VILLAGE (starting screen)
  def('forestvillage', 1, 1, 'FOREST VILLAGE', 'forest', 'forest', 'forest', (b) => {
    // dirt paths: west, east, north, south
    b.path([[0, 9], [5, 9], [9, 9], [12, 10], [13, 10]], 'path', 1);
    b.path([[13, 10], [17, 10]], 'path', 1);
    b.path([[22, 10], [27, 10]], 'path', 1);
    b.path([[13, 10], [14, 12], [14, 15]], 'path', 1);
    b.path([[13, 10], [13, 8], [14, 6], [14, 4]], 'path', 1);
    // sparkling brook + wooden bridge
    b.water(19, 4, 2, 12, 'water');
    b.rect(18, 10, 21, 10, 'bridge');
    // grass flower patches & moss
    for (const [x, y, w, h] of [[4, 11, 3, 1], [8, 5, 2, 1], [11, 13, 2, 1], [15, 8, 2, 1], [23, 8, 2, 1], [16, 14, 2, 1], [24, 13, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'grassFlower');
    for (const [x, y, w, h] of [[1, 6, 2, 2], [10, 12, 2, 1], [24, 6, 2, 2], [15, 11, 1, 1], [17, 5, 1, 1], [2, 14, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'moss');
    // treehouses & buildings
    P(b, 'treehouse', 4, 6);            // Link's treehouse
    P(b, 'treehouseB', 8, 5);
    P(b, 'treehouseB', 23, 5);
    P(b, 'shop', 16, 5);
    P(b, 'cottageA', 5, 12);
    P(b, 'cottageB', 23, 12);
    P(b, 'well', 11, 12);
    P(b, 'sign', 6, 7, { text: 'LINK\'S TREEHOUSE. HOME SWEET HOLLOW.' });
    P(b, 'sign', 12, 11, { text: 'FOREST VILLAGE. EAST TO SUNLIT FIELD, SOUTH TO MEADOW FARM.' });
    // trees around the clearing
    P(b, 'treeA', 1, 8); P(b, 'treeB', 1, 11); P(b, 'treeC', 2, 13); P(b, 'treeA', 8, 13); P(b, 'treeB', 16, 14);
    P(b, 'treeA', 25, 13); P(b, 'treeB', 26, 12); P(b, 'treeC', 25, 7); P(b, 'treeA', 1, 5); P(b, 'treeB', 11, 4);
    P(b, 'treeC', 17, 8); P(b, 'treeA', 9, 11);
    P(b, 'bushFlower', 12, 6); P(b, 'bush', 7, 10); P(b, 'bushFlower', 15, 9); P(b, 'bush', 22, 11); P(b, 'bushFlower', 3, 10);
    P(b, 'pot', 5, 10); P(b, 'barrel', 17, 5); P(b, 'hay', 24, 14); P(b, 'lamp', 12, 9); P(b, 'lamp', 15, 12);
    P(b, 'grassTuft', 7, 8); P(b, 'grassTuft', 16, 12); P(b, 'grassTuft', 24, 9); P(b, 'grassTuft', 2, 9);
    // villagers
    b.npc('villager', 11 * 16, 9 * 16, 'WELCOME TO FOREST VILLAGE, HERO! THE ANCIENT GROVE LIES SOUTH-EAST, PAST THE SUNLIT FIELD.', 'VILLAGER');
    b.npc('woman', 10 * 16, 12 * 16, 'FRESH WATER FROM THE BROOK. MIND THE CREATURES BEYOND THE MEADOW.', 'MAYOR');
    b.npc('elder', 15 * 16, 7 * 16, 'THE GLOOM OAK HAS STOLEN OUR DAWN AND TAKEN THE PRINCESS. TAKE THIS BLESSING, AND OUR HOPE.', 'ELDER');
    // outskirts creatures
    b.spawn('slime', 6 * 16, 14 * 16); b.spawn('spitter', 24 * 16, 15 * 16); b.spawn('slime', 2 * 16, 14 * 16);
  });

  // (2,1) Sunlit Field
  def('field', 2, 1, 'SUNLIT FIELD', 'field', 'grass', 'field', (b) => {
    b.vista('field');
    b.northGate(13, 14);
    b.path([[14, 15], [13, 12], [13, 9], [14, 6], [14, 4]], 'path', 1);
    b.path([[0, 8], [5, 8], [9, 9], [13, 9]], 'path', 1);
    b.path([[13, 9], [18, 10], [23, 10], [27, 10]], 'path', 1);
    for (const [x, y, w, h] of [[4, 10, 3, 1], [7, 5, 3, 1], [17, 6, 2, 1], [20, 12, 3, 1], [5, 12, 2, 1], [16, 12, 2, 1], [23, 7, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'grassFlower');
    for (const [x, y, w, h] of [[2, 6, 3, 2], [22, 5, 3, 2], [8, 12, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'moss');
    P(b, 'oak', 5, 7); P(b, 'treeA', 9, 6); P(b, 'treeB', 18, 5); P(b, 'treeA', 21, 8); P(b, 'oak', 24, 11);
    P(b, 'treeC', 3, 11); P(b, 'treeB', 8, 13); P(b, 'treeA', 19, 13); P(b, 'treeC', 25, 6);
    P(b, 'bushFlower', 11, 8); P(b, 'bush', 15, 10); P(b, 'bushFlower', 10, 13); P(b, 'bush', 22, 9); P(b, 'rockL', 7, 11); P(b, 'rockS', 16, 11);
    P(b, 'statue', 17, 9); P(b, 'pillarBroken', 20, 10); P(b, 'pillarBroken', 16, 7);
    P(b, 'fenceH', 3, 9); P(b, 'fenceH', 4, 9); P(b, 'fenceH', 5, 9);
    P(b, 'sign', 15, 11, { text: 'SUNLIT FIELD. SOUTH TO THE ANCIENT GROVE. NORTH TO THE GRAVEYARD.' });
    P(b, 'tent', 23, 14);
    b.spawn('spitter', 6 * 16, 9 * 16); b.spawn('spitter', 23 * 16, 10 * 16); b.spawn('slime', 12 * 16, 13 * 16); b.spawn('slime', 18 * 16, 8 * 16); b.spawn('hopper', 9 * 16, 11 * 16);
  });

  // (3,1) Hollow Village
  def('hollowvillage', 3, 1, 'HOLLOW VILLAGE', 'village', 'grass', 'village', (b) => {
    b.rect(0, 4, 27, 15, 'grass');
    // flagstone square in the middle
    b.rect(8, 7, 18, 13, 'flag');
    b.path([[14, 15], [14, 13]], 'cobble', 1);
    b.path([[14, 7], [14, 4]], 'cobble', 1);
    b.path([[0, 10], [8, 10]], 'path', 1);
    b.path([[18, 10], [27, 10]], 'path', 1);
    // buildings around the square
    P(b, 'cottageA', 4, 8); P(b, 'cottageC', 23, 8); P(b, 'shop', 12, 6); P(b, 'cottageB', 5, 13);
    P(b, 'windmill', 19, 6); P(b, 'well', 15, 9);
    P(b, 'fenceH', 2, 10); P(b, 'fenceH', 3, 10); P(b, 'fenceH', 4, 10);
    P(b, 'lamp', 9, 8); P(b, 'lamp', 18, 8); P(b, 'lamp', 11, 12); P(b, 'lamp', 17, 12);
    P(b, 'stall', 20, 12); P(b, 'barrel', 11, 6); P(b, 'pot', 15, 13); P(b, 'hay', 25, 13); P(b, 'barrel', 3, 12);
    P(b, 'treeA', 1, 6); P(b, 'treeB', 2, 14); P(b, 'treeC', 26, 6); P(b, 'treeA', 25, 14); P(b, 'treeB', 8, 14);
    P(b, 'flowerbed', 9, 9); P(b, 'flowerbed', 17, 9); P(b, 'bushFlower', 10, 7); P(b, 'bush', 16, 13);
    P(b, 'grassTuft', 7, 11); P(b, 'grassTuft', 20, 13); P(b, 'grassTuft', 22, 9);
    P(b, 'sign', 12, 10, { text: 'HOLLOW VILLAGE. NORTH TO CASTLE TOWN, EAST TO THE RIVER, SOUTH TO THE MARSH.' });
    b.npc('villager', 13 * 16, 11 * 16, 'THE WINDMILL TURNS EVEN WHEN THE WIND DIES. STRANGE TIMES, HERO.', 'MILLER');
    b.npc('woman', 16 * 16, 10 * 16, 'THE MARSH SOUTH IS FULL OF SLIME. KEEP YOUR BLADE READY.', 'TAVERN KEEPER');
    b.npc('merchant', 20 * 16, 11 * 16, 'ARROWS! BOMBS! AND A GOOD STORY, FREE OF CHARGE.', 'PEDDLER');
    b.spawn('slime', 4 * 16, 14 * 16); b.spawn('slime', 22 * 16, 15 * 16);
  });

  // (4,1) Whisper River Valley
  def('rivervalley', 4, 1, 'WHISPER RIVER', 'river', 'grass', 'river', (b) => {
    // river runs north-south through the valley
    b.water(11, 4, 2, 12, 'water');
    b.rect(10, 6, 13, 6, 'bridge'); b.rect(10, 9, 13, 9, 'bridge'); b.rect(10, 12, 13, 12, 'bridge');
    b.path([[0, 9], [5, 9], [10, 9]], 'path', 1);
    b.path([[13, 9], [18, 9], [23, 8], [27, 8]], 'path', 1);
    b.path([[19, 9], [19, 12], [21, 13], [21, 15]], 'path', 1);
    b.path([[13, 12], [9, 12], [6, 14], [6, 15]], 'path', 1);
    b.path([[20, 12], [20, 6], [19, 5], [19, 4]], 'path', 1);
    // rocky river banks
    b.rect(10, 7, 10, 8, 'cliff'); b.solidCells(10, 7, 10, 8);
    b.rect(13, 10, 13, 11, 'cliff'); b.solidCells(13, 10, 13, 11);
    b.rect(14, 7, 15, 8, 'cliff'); b.solidCells(14, 7, 15, 8);
    b.rect(8, 5, 9, 6, 'cliff'); b.solidCells(8, 5, 9, 6);
    for (const [x, y, w, h] of [[3, 6, 2, 1], [16, 11, 2, 1], [22, 11, 2, 1], [5, 12, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'grassFlower');
    P(b, 'pine', 3, 5); P(b, 'pine', 6, 7); P(b, 'pine', 16, 5); P(b, 'pine', 23, 5); P(b, 'pine', 25, 11);
    P(b, 'treeA', 2, 12); P(b, 'treeB', 5, 8); P(b, 'oak', 17, 13); P(b, 'treeA', 22, 14); P(b, 'treeC', 15, 7); P(b, 'treeB', 7, 11);
    P(b, 'rockL', 9, 7); P(b, 'rockL', 14, 6); P(b, 'rockS', 9, 10); P(b, 'rockS', 14, 12);
    P(b, 'pillarBroken', 16, 9); P(b, 'pillar', 18, 7);
    P(b, 'sign', 8, 8, { text: 'WHISPER RIVER. CROSS THE BRIDGES AND LISTEN TO THE WATER.' });
    b.spawn('spitter', 7 * 16, 9 * 16); b.spawn('spitter', 17 * 16, 10 * 16); b.spawn('hopper', 21 * 16, 14 * 16); b.spawn('slime', 15 * 16, 12 * 16);
  });

  // (5,1) Rocky Canyon
  def('canyon', 5, 1, 'ROCKY CANYON', 'canyon', 'clifftop', 'mountain', (b) => {
    b.vista('mountain');
    b.northGate(13, 14);
    b.rect(27, 4, 27, 15, 'cliff'); b.solidCells(27, 4, 27, 15);
    b.path([[0, 9], [4, 9], [8, 11], [12, 11], [15, 8], [19, 6], [19, 8], [15, 12], [15, 15]], 'path', 1);
    b.path([[13, 4], [13, 6], [12, 9], [12, 11]], 'path', 1);
    b.rect(2, 6, 6, 7, 'cliff'); b.solidCells(2, 6, 6, 7);
    b.rect(9, 5, 11, 6, 'cliff'); b.solidCells(9, 5, 11, 6);
    b.rect(21, 10, 25, 12, 'cliff'); b.solidCells(21, 10, 25, 12);
    b.rect(4, 12, 8, 14, 'cliff'); b.solidCells(4, 12, 8, 14);
    b.rect(11, 13, 12, 14, 'cliff'); b.solidCells(11, 13, 12, 14);
    b.rect(17, 5, 18, 6, 'rock'); b.solidCells(17, 5, 18, 6);
    b.rect(22, 7, 23, 8, 'rock'); b.solidCells(22, 7, 23, 8);
    P(b, 'rockL', 14, 7); P(b, 'rockL', 7, 10); P(b, 'rockL', 18, 13); P(b, 'rockS', 16, 10); P(b, 'rockS', 26, 13);
    P(b, 'pine', 1, 5); P(b, 'pine', 9, 9); P(b, 'pine', 25, 5); P(b, 'pine', 3, 15); P(b, 'pine', 21, 14); P(b, 'deadTree', 16, 6);
    P(b, 'pillarBroken', 13, 8); P(b, 'pillar', 24, 9); P(b, 'statue', 14, 14); P(b, 'pillarBroken', 19, 11);
    P(b, 'sign', 5, 9, { text: 'ROCKY CANYON. NORTH TO EMBER RIDGE, SOUTH TO THE SUNKEN QUARRY.' });
    b.spawn('hopper', 12 * 16, 8 * 16); b.spawn('hopper', 18 * 16, 12 * 16); b.spawn('spearGuard', 9 * 16, 12 * 16); b.spawn('bat', 16 * 16, 6 * 16);
  });

  // (0,2) Coral Coast
  def('coast', 0, 2, 'CORAL COAST', 'coast', 'sand', 'coast', (b) => {
    b.vista('coast');
    b.northGate(13, 14);
    b.rect(0, 4, 0, 15, 'cliff'); b.solidCells(0, 4, 0, 15);
    // ocean across the south
    b.water(1, 11, 26, 1, 'shallow');
    b.water(1, 12, 26, 4, 'water2');
    // tide pools
    b.rect(4, 6, 7, 7, 'shallow'); b.rect(15, 7, 18, 8, 'shallow');
    b.path([[0, 8], [5, 8], [9, 9], [13, 9], [13, 6], [13, 4]], 'path', 1);
    b.path([[13, 9], [19, 9], [24, 8], [27, 8]], 'path', 1);
    // wooden pier
    b.rect(8, 9, 9, 12, 'dock'); b.rect(7, 12, 10, 12, 'dock');
    P(b, 'dockPost', 10, 12); P(b, 'dockPost', 7, 12);
    b.add('boat', 11 * 16, 11 * 16);
    P(b, 'palm', 3, 9); P(b, 'palm', 6, 5); P(b, 'palm', 18, 6); P(b, 'palm', 22, 10); P(b, 'palm', 25, 6); P(b, 'palm', 16, 13);
    P(b, 'palm', 21, 14); P(b, 'palm', 2, 12);
    P(b, 'rockL', 4, 13); P(b, 'rockL', 14, 11); P(b, 'rockS', 12, 10); P(b, 'rockS', 20, 9); P(b, 'rockS', 26, 13);
    P(b, 'bush', 11, 6); P(b, 'bushFlower', 24, 6); P(b, 'grassTuft', 15, 5);
    P(b, 'sign', 12, 8, { text: 'CORAL COAST. THE TIDE BRINGS GIFTS, AND SOMETIMES CRABS.' });
    b.npc('woman', 12 * 16, 9 * 16, 'I SAW A GLOWING SHELL WASH ASHORE LAST NIGHT. THE SEA KNOWS THE GLOOM.', 'FISHER');
    b.spawn('hopper', 17 * 16, 10 * 16); b.spawn('hopper', 23 * 16, 12 * 16); b.spawn('slime', 10 * 16, 13 * 16); b.spawn('spitter', 15 * 16, 14 * 16);
  });

  // (1,2) Meadow Farm
  def('farm', 1, 2, 'MEADOW FARM', 'farm', 'grass', 'field', (b) => {
    b.vista('field');
    b.northGate(13, 14);
    // frame the south world edge with trees & a long fence
    for (let x = 0; x < COLS; x++) P(b, 'fenceH', x, 15);
    P(b, 'treeA', 2, 14); P(b, 'oak', 25, 14); P(b, 'treeB', 9, 14); P(b, 'treeC', 18, 14);
    // crop plots (flowerbeds / light rows) with fence borders
    for (const [x, y, w, h] of [[5, 8, 5, 2], [17, 10, 5, 2]]) {
      for (let yy = y; yy <= y + h; yy++) for (let xx = x; xx <= x + w; xx++) b.cell(xx, yy, (yy === y || yy === y + h || xx === x || xx === x + w) ? 'clifftop' : 'flowerbed');
    }
    b.path([[0, 9], [4, 9], [9, 9], [13, 9], [15, 9], [18, 9], [24, 9], [27, 9]], 'path', 1);
    b.path([[14, 4], [14, 7], [14, 9]], 'path', 1);
    b.path([[14, 9], [13, 12], [12, 14]], 'path', 1);
    // farm buildings
    P(b, 'windmill', 21, 7); P(b, 'cottageA', 5, 7); P(b, 'well', 10, 12); P(b, 'shop', 18, 7);
    P(b, 'hay', 5, 11); P(b, 'hay', 7, 12); P(b, 'hay', 19, 12); P(b, 'hay', 16, 12); P(b, 'barrel', 8, 6); P(b, 'pot', 4, 8);
    P(b, 'sign', 12, 8, { text: 'MEADOW FARM. EAST TO THE ANCIENT GROVE. THE ELDER TREE IS UNEASY.' });
    P(b, 'bushFlower', 11, 5); P(b, 'bush', 20, 6); P(b, 'treeA', 24, 5); P(b, 'treeB', 2, 6); P(b, 'treeC', 8, 13);
    P(b, 'grassTuft', 3, 12); P(b, 'grassTuft', 22, 11); P(b, 'flowerbed', 12, 5); P(b, 'flowerbed', 12, 6);
    b.npc('villager', 13 * 16, 10 * 16, 'GO EAST TO THE GROVE, HERO. THE GLOOM OAK WAITS THERE. WE WILL KEEP THE FARM SAFE.', 'FARMER');
    b.spawn('slime', 4 * 16, 11 * 16); b.spawn('slime', 20 * 16, 12 * 16); b.spawn('spitter', 24 * 16, 10 * 16);
  });

  // (2,2) Ancient Grove (dungeon entrance)
  def('grove', 2, 2, 'ANCIENT GROVE', 'grove', 'moss', 'grove', (b) => {
    // frame the south world edge with dense woodland
    b.rect(0, 15, 27, 15, 'treewall'); b.solidCells(0, 15, 27, 15);
    b.rect(2, 4, 25, 14, 'forest');
    b.path([[13, 14], [13, 11], [14, 9], [14, 7], [14, 4]], 'path', 1);
    b.path([[0, 9], [4, 9], [8, 9], [14, 9]], 'path', 1);
    b.path([[14, 9], [19, 9], [24, 9], [27, 9]], 'path', 1);
    for (const [x, y, w, h] of [[5, 6, 3, 1], [19, 6, 3, 1], [8, 12, 2, 1], [18, 12, 2, 1], [4, 11, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'forestFlower');
    for (const [x, y, w, h] of [[3, 5, 2, 1], [22, 5, 2, 1], [10, 13, 3, 1], [17, 13, 2, 1], [1, 8, 2, 1], [25, 11, 2, 2]]) b.rect(x, y, x + w - 1, y + h - 1, 'moss');
    // giant hollow trees flank the portal
    b.add('bigTree', 22, 18); b.add('bigTree', 326, 18);
    // ancient portal arch, flanked by torches
    b.add('arch', 182, 20, { portal: true });
    P(b, 'torch', 11, 7); P(b, 'torch', 16, 7);
    P(b, 'statue', 8, 8); P(b, 'statue', 19, 8);
    P(b, 'pillarBroken', 10, 10); P(b, 'pillarBroken', 17, 10);
    P(b, 'mushroom', 6, 8); P(b, 'mushroom', 21, 11); P(b, 'bushFlower', 12, 12); P(b, 'bush', 16, 12);
    P(b, 'sign', 15, 12, { text: 'THE GLOOMROOT HOLLOW. ONLY THE BRAVE DESCEND BELOW THE ROOTS.' });
    b.spawn('slime', 5 * 16, 12 * 16); b.spawn('slime', 23 * 16, 12 * 16); b.spawn('spitter', 18 * 16, 13 * 16);
  });

  // (3,2) Mirefen Marsh
  def('marsh', 3, 2, 'MIREFEN MARSH', 'marsh', 'mud', 'marsh', (b) => {
    // south world edge = open marsh water
    b.water(0, 14, 28, 2, 'marsh');
    b.rect(0, 4, 27, 13, 'mud');
    // scattered pools
    b.water(3, 6, 5, 3, 'marsh'); b.water(16, 6, 4, 2, 'marsh'); b.water(12, 11, 5, 2, 'marsh'); b.water(22, 10, 4, 3, 'marsh');
    // planks over pools
    b.rect(12, 11, 16, 12, 'bridge'); b.rect(6, 7, 8, 8, 'bridge'); b.rect(22, 11, 24, 11, 'bridge');
    b.path([[0, 9], [5, 9], [9, 9], [13, 9], [14, 6], [14, 4]], 'path', 1);
    b.path([[13, 9], [19, 9], [23, 9], [27, 9]], 'path', 1);
    b.path([[13, 9], [14, 13], [14, 14]], 'path', 1);
    for (const [x, y] of [[5, 6], [7, 7], [17, 7], [19, 8], [10, 12], [22, 12], [23, 11]]) b.add('lilypad', x * 16, y * 16 + 4);
    P(b, 'deadTree', 2, 8); P(b, 'deadTree', 10, 6); P(b, 'deadTree', 20, 7); P(b, 'deadTree', 25, 13); P(b, 'deadTree', 8, 13); P(b, 'deadTree', 17, 13);
    P(b, 'mushroom', 4, 10); P(b, 'mushroom', 11, 8); P(b, 'mushroom', 16, 10); P(b, 'mushroom', 21, 13); P(b, 'mushroom', 6, 12);
    P(b, 'bush', 3, 12); P(b, 'bushFlower', 19, 11); P(b, 'rockS', 9, 12); P(b, 'rockS', 24, 8); P(b, 'pillarBroken', 14, 10);
    P(b, 'sign', 12, 10, { text: 'MIREFEN MARSH. THE MIST HIDES TEETH. STAY ON THE PLANKS.' });
    b.spawn('slime', 9 * 16, 10 * 16); b.spawn('slime', 20 * 16, 10 * 16); b.spawn('spitter', 15 * 16, 7 * 16); b.spawn('spitter', 5 * 16, 11 * 16); b.spawn('bat', 18 * 16, 6 * 16); b.spawn('bat', 11 * 16, 13 * 16);
  }, { tint: 'rgba(40,70,60,0.14)', fog: true });

  // (4,2) Twilight Woods
  def('twilight', 4, 2, 'TWILIGHT WOODS', 'twilight', 'forest', 'twilight', (b) => {
    // frame south world edge
    b.rect(0, 15, 27, 15, 'treewall'); b.solidCells(0, 15, 27, 15);
    b.path([[0, 9], [4, 9], [8, 11], [12, 11], [13, 9], [13, 6], [15, 5], [19, 6], [22, 8], [27, 8]], 'path', 1);
    b.path([[17, 6], [19, 4]], 'path', 1);
    b.water(5, 11, 3, 2, 'water'); b.rect(4, 12, 8, 12, 'bridge');
    for (const [x, y, w, h] of [[5, 7, 3, 1], [10, 8, 2, 1], [16, 10, 3, 1], [21, 5, 2, 1], [23, 12, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'forestFlower');
    for (const [x, y, w, h] of [[2, 5, 2, 1], [24, 5, 2, 2], [10, 13, 2, 1], [17, 12, 2, 1]]) b.rect(x, y, x + w - 1, y + h - 1, 'moss');
    P(b, 'oak', 2, 7); P(b, 'treeC', 4, 6); P(b, 'treeAut', 10, 6); P(b, 'treeA', 15, 8); P(b, 'treeAut', 18, 9); P(b, 'oak', 25, 7);
    P(b, 'treeB', 3, 13); P(b, 'treeC', 11, 14); P(b, 'treeA', 20, 13); P(b, 'oak', 24, 14); P(b, 'treeAut', 6, 9); P(b, 'treeB', 22, 11);
    P(b, 'mushroom', 6, 8); P(b, 'mushroom', 9, 12); P(b, 'mushroom', 16, 6); P(b, 'mushroom', 21, 10); P(b, 'mushroom', 14, 12); P(b, 'mushroom', 3, 10);
    P(b, 'statueBroken', 16, 11); P(b, 'rockS', 19, 12); P(b, 'bush', 7, 13); P(b, 'bushFlower', 12, 7); P(b, 'sign', 14, 8, { text: 'TWILIGHT WOODS. THE GLOWING MUSHROOMS MARK THE SAFE PATH.' });
    b.spawn('bat', 7 * 16, 8 * 16); b.spawn('bat', 12 * 16, 10 * 16); b.spawn('bat', 20 * 16, 9 * 16); b.spawn('boneKnight', 16 * 16, 12 * 16); b.spawn('slime', 9 * 16, 10 * 16);
  }, { tint: 'rgba(30,30,90,0.20)', fireflies: true });

  // (5,2) Sunken Quarry
  def('quarry', 5, 2, 'SUNKEN QUARRY', 'quarry', 'clifftop', 'quarry', (b) => {
    b.vista('mountain');
    b.northGate(14, 15);
    b.rect(0, 14, 8, 15, 'cliff'); b.solidCells(0, 14, 8, 15);
    // frame east + south world edges with cliffs/water
    b.rect(27, 4, 27, 15, 'cliff'); b.solidCells(27, 4, 27, 15);
    b.rect(9, 15, 27, 15, 'cliff'); b.solidCells(9, 15, 27, 15);
    // sunken flooded quarry pool
    b.water(1, 9, 8, 5, 'water');
    b.rect(1, 9, 8, 9, 'shallow');
    b.path([[15, 4], [15, 7], [15, 9], [11, 9], [9, 11], [4, 13], [1, 13]], 'path', 1);
    b.path([[15, 9], [18, 12], [18, 14]], 'path', 1);
    b.rect(12, 5, 15, 6, 'cliff'); b.solidCells(12, 5, 15, 6);
    b.rect(21, 9, 25, 11, 'cliff'); b.solidCells(21, 9, 25, 11);
    b.add('ruinsArch', 18, 62);
    P(b, 'pillar', 2, 8); P(b, 'pillarBroken', 3, 8); P(b, 'pillarBroken', 7, 12); P(b, 'pillar', 22, 13); P(b, 'pillarBroken', 14, 11);
    P(b, 'statueBroken', 21, 7); P(b, 'statue', 11, 7); P(b, 'rockL', 5, 14); P(b, 'rockL', 24, 13); P(b, 'rockS', 16, 13); P(b, 'rockS', 13, 10);
    P(b, 'deadTree', 9, 6); P(b, 'pine', 25, 5); P(b, 'sandbags', 12, 13); P(b, 'sign', 17, 10, { text: 'SUNKEN QUARRY. THE WATER KEEPS WHAT THE MINERS LEFT.' });
    b.spawn('hopper', 15 * 16, 8 * 16); b.spawn('hopper', 20 * 16, 13 * 16); b.spawn('bat', 8 * 16, 8 * 16); b.spawn('bat', 22 * 16, 6 * 16);
  });

  // ==============================================================
  // BUILD ALL OVERWORLD SCREENS
  // ==============================================================
  const SCREENS = [];
  for (const id in DEFS) {
    const d = DEFS[id];
    const b = compile(d);
    b.id = id; b.cx = d.cx; b.cy = d.cy; b.name = d.name; b.biome = d.biome; b.music = d.music;
    b.tint = d.tint || null; b.rain = !!d.rain; b.fog = !!d.fog; b.fireflies = !!d.fireflies;
    SCREENS[d.cy * SX + d.cx] = b;
  }
  World.screens = SCREENS;
  World.getScreen = function (cx, cy) { return (cx >= 0 && cx < SX && cy >= 0 && cy < SY) ? SCREENS[cy * SX + cx] : null; };
  World.START = { cx: 1, cy: 1, x: 13 * 16 + 8, y: 10 * 16 + 10 };
  World.LAKE_SCREEN = null;
  for (const s of SCREENS) { s.spawns = s.spawns || []; s.npcs = s.npcs || []; }

  // ==============================================================
  // DUNGEON: THE GLOOMROOT HOLLOW (28 x 14 rooms below the HUD)
  // ==============================================================
  const DY0 = HUD_H; // 26
  const DROWS = 14;
  World.DY0 = DY0;
  const DROOM = {
    ent: { grid: [1, 2], floor: 'dfloor', doors: { N: { to: 'hall', type: 'open' }, W: { to: 'keyroom', type: 'open' } }, exit: true,
           enemies: [['slime', 6, 8], ['slime', 20, 9]], torches: [[3, 3], [24, 3], [3, 11], [24, 11]] },
    keyroom: { grid: [0, 2], floor: 'dfloor', doors: { E: { to: 'ent', type: 'open' } }, chests: [['key', 13, 6, 'key1']],
               enemies: [['bat', 6, 5], ['bat', 21, 8]], torches: [[4, 3], [23, 3]] },
    hall: { grid: [1, 1], floor: 'dfloor', doors: { S: { to: 'ent', type: 'open' }, N: { to: 'bigkey', type: 'open' }, E: { to: 'gauntlet', type: 'locked' }, W: { to: 'bombroom', type: 'open' } },
            enemies: [['spearGuard', 8, 6], ['spearGuard', 19, 8]], torches: [[3, 3], [24, 3], [3, 10], [24, 10]], statues: [[6, 4], [21, 4]] },
    bombroom: { grid: [0, 1], floor: 'dfloor', doors: { E: { to: 'hall', type: 'open' } }, chests: [['bombs', 13, 9, 'bombs1']],
                enemies: [['slime', 6, 5], ['slime', 20, 5]], torches: [[4, 3], [23, 3]], pots: [[8, 8], [18, 8]] },
    bigkey: { grid: [1, 0], floor: 'dfloor', doors: { S: { to: 'hall', type: 'open' }, E: { to: 'bowroom', type: 'open' } }, chests: [['bigkey', 13, 5, 'bigkey1']],
              enemies: [['boneKnight', 7, 7], ['boneKnight', 20, 7]], torches: [[3, 3], [24, 3]] },
    bowroom: { grid: [2, 0], floor: 'dfloor', doors: { W: { to: 'bigkey', type: 'open' }, S: { to: 'gauntlet', type: 'open' } }, chests: [['bow', 13, 5, 'bow1']],
               enemies: [['spitter', 20, 8]], torches: [[3, 3], [24, 3]], statues: [[7, 4]] },
    gauntlet: { grid: [2, 1], floor: 'dfloor', doors: { W: { to: 'hall', type: 'locked' }, N: { to: 'bowroom', type: 'open' }, E: { to: 'antechamber', type: 'open' } },
                enemies: [['spitter', 7, 5], ['spitter', 21, 5], ['spearGuard', 14, 8], ['slime', 9, 10]], torches: [[3, 3], [24, 3], [3, 10], [24, 10]], pots: [[5, 9], [23, 9]] },
    antechamber: { grid: [3, 1], floor: 'dfloor', doors: { W: { to: 'gauntlet', type: 'open' }, N: { to: 'bossroom', type: 'boss' } },
                   enemies: [], torches: [[4, 3], [23, 3], [4, 11], [23, 11]], statues: [[8, 5], [19, 5]] },
    bossroom: { grid: [3, 0], floor: 'dcarpet', wall: 'dwall2', doors: { S: { to: 'antechamber', type: 'boss' } }, boss: true, torches: [[2, 2], [25, 2], [2, 11], [25, 11]] }
  };
  World.DROOM = DROOM;
  World.DUNGEON_START = 'ent';

  function dungeonP(type, tx, ty, extra) {
    const spec = Art.object(type);
    return Object.assign({ type, x: Math.round(tx * 16 + 8 - spec.w / 2), y: Math.round(DY0 + (ty + 1) * 16 - spec.h) }, extra || {});
  }

  function drawDoor(gc, side, type) {
    // doorways drawn over wall opening
    if (side === 'N') {
      const x = 208, y = DY0;
      A(gc, x, y, 32, 16, '#12162a'); A(gc, x + 2, y + 2, 28, 14, '#1e2440');
      A(gc, x, y, 3, 16, '#6d7199'); A(gc, x + 29, y, 3, 16, '#6d7199'); A(gc, x, y, 32, 2, '#8f94c2');
      if (type === 'locked') { for (let bx = x + 5; bx < x + 28; bx += 5) A(gc, bx, y + 1, 2, 15, '#a5a9b8'); A(gc, x + 13, y + 6, 6, 6, type === 'boss' ? '#e8b83a' : '#d9a441'); A(gc, x + 15, y + 8, 2, 2, '#3a2416'); }
      if (type === 'boss') { A(gc, x, y, 32, 2, '#e8b83a'); A(gc, x, y, 3, 16, '#e8b83a'); A(gc, x + 29, y, 3, 16, '#e8b83a'); A(gc, x + 13, y + 5, 6, 8, '#ffe98d'); A(gc, x + 15, y + 7, 2, 3, '#7c1f4a'); }
    } else if (side === 'S') {
      const x = 208, y = DY0 + 13 * 16;
      A(gc, x, y, 32, 16, '#12162a'); A(gc, x + 2, y, 28, 14, '#1e2440');
      A(gc, x, y + 13, 3, 3, '#6d7199'); A(gc, x + 29, y + 13, 3, 3, '#6d7199'); A(gc, x, y + 14, 32, 2, '#8f94c2');
      if (type === 'locked') { for (let bx = x + 5; bx < x + 28; bx += 5) A(gc, bx, y, 2, 15, '#a5a9b8'); A(gc, x + 13, y + 4, 6, 6, '#d9a441'); A(gc, x + 15, y + 6, 2, 2, '#3a2416'); }
      if (type === 'boss') { A(gc, x, y + 14, 32, 2, '#e8b83a'); A(gc, x, y, 3, 16, '#e8b83a'); A(gc, x + 29, y, 3, 16, '#e8b83a'); A(gc, x + 13, y + 3, 6, 8, '#ffe98d'); A(gc, x + 15, y + 5, 2, 3, '#7c1f4a'); }
    } else if (side === 'W') {
      const y = DY0 + 6 * 16;
      A(gc, 0, y, 16, 32, '#12162a'); A(gc, 0, y + 2, 14, 28, '#1e2440');
      A(gc, 13, y, 3, 32, '#6d7199'); A(gc, 0, y, 16, 2, '#8f94c2'); A(gc, 0, y + 30, 16, 2, '#8f94c2');
      if (type === 'locked') { for (let by = y + 5; by < y + 28; by += 5) A(gc, 1, by, 15, 2, '#a5a9b8'); A(gc, 5, y + 13, 6, 6, '#d9a441'); A(gc, 7, y + 15, 2, 2, '#3a2416'); }
      if (type === 'boss') { A(gc, 13, y, 3, 32, '#e8b83a'); A(gc, 0, y, 16, 2, '#e8b83a'); A(gc, 0, y + 30, 16, 2, '#e8b83a'); }
    } else if (side === 'E') {
      const y = DY0 + 6 * 16;
      A(gc, 432, y, 16, 32, '#12162a'); A(gc, 434, y + 2, 14, 28, '#1e2440');
      A(gc, 432, y, 3, 32, '#6d7199'); A(gc, 432, y, 16, 2, '#8f94c2'); A(gc, 432, y + 30, 16, 2, '#8f94c2');
      if (type === 'locked') { for (let by = y + 5; by < y + 28; by += 5) A(gc, 432, by, 15, 2, '#a5a9b8'); A(gc, 437, y + 13, 6, 6, '#d9a441'); A(gc, 439, y + 15, 2, 2, '#3a2416'); }
      if (type === 'boss') { A(gc, 432, y, 3, 32, '#e8b83a'); A(gc, 432, y, 16, 2, '#e8b83a'); A(gc, 432, y + 30, 16, 2, '#e8b83a'); }
    }
  }

  const DROOM_CACHE = {};
  World.getDungeonRoom = function (id) {
    if (DROOM_CACHE[id]) return DROOM_CACHE[id];
    const defR = DROOM[id];
    const wallTile = defR.wall || 'dwall';
    const floorTile = defR.floor || 'dfloor';
    const tiles = new Array(COLS * DROWS).fill(wallTile);
    const solid = new Uint8Array(COLS * DROWS);
    const rng = Z16.rng(Z16.hash('d_' + id + '_' + 7));
    for (let y = 1; y < DROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      let t = floorTile;
      if (floorTile === 'dcarpet') t = (x >= 9 && x <= 18) ? 'dcarpet' : 'dfloor';
      if (t === 'dfloor' && ((x + y) % 7 === 0) && rng() < 0.35) t = 'dfloor2';
      tiles[y * COLS + x] = t;
    }
    // symmetrical medallions in center
    if (floorTile === 'dfloor' && !defR.boss) { tiles[7 * COLS + 13] = 'dfloor2'; tiles[7 * COLS + 14] = 'dfloor2'; }
    // doors carve walkable opening
    for (const side in defR.doors) {
      if (side === 'N') { tiles[0 * COLS + 13] = floorTile === 'dcarpet' ? 'dcarpet' : 'dfloor'; tiles[0 * COLS + 14] = tiles[0 * COLS + 13]; }
      if (side === 'S') { tiles[(DROWS - 1) * COLS + 13] = floorTile === 'dcarpet' ? 'dcarpet' : 'dfloor'; tiles[(DROWS - 1) * COLS + 14] = tiles[(DROWS - 1) * COLS + 13]; }
      if (side === 'W') { tiles[6 * COLS + 0] = 'dfloor'; tiles[7 * COLS + 0] = 'dfloor'; }
      if (side === 'E') { tiles[6 * COLS + 27] = 'dfloor'; tiles[7 * COLS + 27] = 'dfloor'; }
    }
    // exit stairs
    if (defR.exit) for (let y = 11; y <= 12; y++) for (let x = 13; x <= 14; x++) tiles[y * COLS + x] = 'stairs';
    // solid walls
    for (let y = 0; y < DROWS; y++) for (let x = 0; x < COLS; x++) {
      if (x === 0 || x === COLS - 1 || y === 0 || y === DROWS - 1) {
        if (!defR.doors || !((y === 0 && (x === 13 || x === 14) && defR.doors.N) || (y === DROWS - 1 && (x === 13 || x === 14) && defR.doors.S) || (x === 0 && (y === 6 || y === 7) && defR.doors.W) || (x === COLS - 1 && (y === 6 || y === 7) && defR.doors.E))) solid[y * COLS + x] = 1;
      }
    }
    // bake ground
    const g = document.createElement('canvas'); g.width = W; g.height = DY0 + DROWS * 16;
    const gc = g.getContext('2d'); gc.imageSmoothingEnabled = false;
    A(gc, 0, 0, W, DY0, '#0a0c18');
    for (let y = 0; y < DROWS; y++) for (let x = 0; x < COLS; x++) {
      const name = tiles[y * COLS + x];
      const vc = VARIANTS[name] || 1;
      gc.drawImage(Art.tile(name, (x + y * 3 + Z16.hash(id)) % vc), x * 16, DY0 + y * 16);
    }
    // wall top shadow
    const gr = gc.createLinearGradient(0, DY0 + 16, 0, DY0 + 34);
    gr.addColorStop(0, 'rgba(8,10,24,0.62)'); gr.addColorStop(1, 'rgba(8,10,24,0)');
    gc.fillStyle = gr; gc.fillRect(0, DY0 + 16, W, 24);
    // door graphics
    const doorRects = {};
    for (const side in defR.doors) {
      const dd = defR.doors[side];
      drawDoor(gc, side, dd.type);
      if (side === 'N') doorRects.N = { x: 204, y: DY0, w: 40, h: 14, dir: 'N', to: dd.to, lockKey: id + ':N', type: dd.type };
      if (side === 'S') doorRects.S = { x: 204, y: DY0 + (DROWS - 1) * 16, w: 40, h: 24, dir: 'S', to: dd.to, lockKey: id + ':S', type: dd.type };
      if (side === 'W') doorRects.W = { x: 0, y: DY0 + 6 * 16 - 4, w: 22, h: 40, dir: 'W', to: dd.to, lockKey: id + ':W', type: dd.type };
      if (side === 'E') doorRects.E = { x: W - 22, y: DY0 + 6 * 16 - 4, w: 22, h: 40, dir: 'E', to: dd.to, lockKey: id + ':E', type: dd.type };
    }
    const objects = [];
    for (const [tx, ty] of (defR.torches || [])) objects.push(dungeonP('torch', tx, ty, { flame: true }));
    for (const [tx, ty] of (defR.statues || [])) objects.push(dungeonP('dstatue', tx, ty));
    for (const [tx, ty] of (defR.pots || [])) objects.push(dungeonP('pot', tx, ty));
    const chests = [];
    for (const [item, tx, ty, cid] of (defR.chests || [])) {
      chests.push({ item, tx, ty, id: cid, x: Math.round(tx * 16 + 8 - 10), y: Math.round(DY0 + (ty + 1) * 16 - 18), w: 20, h: 18, collider: { x: Math.round(tx * 16 + 8 - 9), y: Math.round(DY0 + (ty + 1) * 16 - 10), w: 18, h: 10 } });
    }
    const spawns = (defR.enemies || []).map(([type, tx, ty]) => ({ type, x: tx * 16 + 8, y: DY0 + ty * 16 + 14 }));
    const exitRect = defR.exit ? { x: 208, y: DY0 + 11 * 16, w: 32, h: 32 } : null;
    const room = { id, grid: defR.grid, ground: g, tiles, solid, objects, chests, spawns, doors: defR.doors, doorRects, exitRect, boss: !!defR.boss, wall: wallTile, floor: floorTile };
    room.colliders = [];
    for (const o of objects) {
      const spec = Art.object(o.type);
      if (spec.kind === 'decor' || (spec.hw === 0 && spec.hh === 0)) continue;
      room.colliders.push({ x: o.x + spec.hx, y: o.y + spec.hy, w: spec.hw, h: spec.hh });
    }
    DROOM_CACHE[id] = room; return room;
  };

  World.DUNGEON_ROOMS = DROOM;
})();
