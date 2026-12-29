/* fb.js - framebuffer, pixel drawing, 5x7 pixel font, RNG helpers */
(function () {
  const Z16 = (window.Z16 = window.Z16 || {});
  Z16.Input = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, select: false, vec: { x: 0, y: 0 }, pressed: { a: false, b: false, start: false, select: false } };
  Z16.W = 448; Z16.H = 252; Z16.TILE = 16; Z16.COLS = 28; Z16.ROWS = 16; Z16.HUD_H = 26;

  Z16.makeCanvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { canvas: c, ctx };
  };
  Z16.fb = Z16.makeCanvas(Z16.W, Z16.H);
  Z16.ctx = Z16.fb.ctx;

  // deterministic rng
  Z16.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  Z16.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  // ---- drawing primitives ----
  Z16.rect = function (ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); };
  Z16.px = function (ctx, x, y, col) { ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, 1, 1); };
  Z16.rrectPath = function (ctx, x, y, w, h, r) {
    x |= 0; y |= 0; w |= 0; h |= 0; r |= 0;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.lineTo(x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.lineTo(x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.lineTo(x, y + h - r); ctx.lineTo(x, y + r); ctx.closePath();
  };
  Z16.rrect = function (ctx, x, y, w, h, r, col) {
    Z16.rrectPath(ctx, x, y, w, h, r); ctx.fillStyle = col; ctx.fill();
  };
  Z16.fillRrect = function (ctx, x, y, w, h, r, col) {
    Z16.rrectPath(ctx, x, y, w, h, r); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
  };
  Z16.ditherRect = function (ctx, x, y, w, h, c1, c2, step) {
    step = step || 2;
    ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c2;
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x + ((yy - y) % step); xx < x + w; xx += step * 2) ctx.fillRect(xx, yy, 1, 1);
    }
  };
  Z16.shadowEllipse = function (ctx, cx, cy, rx, ry, alpha, col) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.32 : alpha;
    ctx.fillStyle = col || '#08140a';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // ---- 5x7 pixel font ----
  const G = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
    '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
    ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
    '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
    '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
    '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
    '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
    '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
    '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
    '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
    '~': ['.....', '.....', '.#...', '#.#.#', '...#.', '.....', '.....'],
    '·': ['.....', '.....', '.....', '..#..', '.....', '.....', '.....'],
    '•': ['.....', '.....', '.....', '..#..', '.....', '.....', '.....'],
    '#': ['.###.', '.###.', '#####', '.###.', '.###.', '#####', '.....'],
    '^': ['..#..', '.###.', '#####', '.....', '.....', '.....', '.....'],
    '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
    '|': ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..']
  };
  Z16.GLYPHS = G;
  const glyphCache = {};
  function glyphCanvas(ch, col) {
    const key = ch + '|' + col;
    if (glyphCache[key]) return glyphCache[key];
    const g = G[ch] || G['?'];
    const c = document.createElement('canvas'); c.width = 5; c.height = 7;
    const x = c.getContext('2d'); x.fillStyle = col;
    for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (g[r][q] === '#') x.fillRect(q, r, 1, 1);
    glyphCache[key] = c; return c;
  }
  Z16.textWidth = function (str, scale, spacing) {
    scale = scale || 1; spacing = spacing === undefined ? 1 : spacing;
    return str.length * (5 * scale + spacing * scale) - spacing * scale;
  };
  // opts: scale, color, shadow (color or null), outline (color or null), align ('left'|'center'|'right'), spacing, alpha
  Z16.drawText = function (ctx, str, x, y, opts) {
    opts = opts || {};
    const scale = opts.scale || 1;
    const color = opts.color || '#ffffff';
    const spacing = opts.spacing === undefined ? 1 : opts.spacing;
    const adv = (5 + spacing) * scale;
    str = String(str).toUpperCase();
    const w = Z16.textWidth(str, scale, spacing);
    let sx = x;
    if (opts.align === 'center') sx = Math.round(x - w / 2);
    else if (opts.align === 'right') sx = Math.round(x - w);
    sx = Math.round(sx); y = Math.round(y);
    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    const pass = (col, ox, oy) => {
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === ' ') continue;
        ctx.drawImage(glyphCanvas(ch, col), sx + i * adv + ox, y + oy, 5 * scale, 7 * scale);
      }
    };
    if (opts.shadow) pass(opts.shadow, scale, scale);
    if (opts.outline) {
      for (const [ox, oy] of [[-scale, 0], [scale, 0], [0, -scale], [0, scale], [-scale, -scale], [scale, scale], [-scale, scale], [scale, -scale]]) pass(opts.outline, ox, oy);
    }
    pass(color, 0, 0);
    ctx.restore();
    return w;
  };
  Z16.wrapText = function (str, maxChars) {
    const words = str.split(' '); const lines = []; let cur = '';
    for (const w of words) {
      if ((cur + (cur ? ' ' : '') + w).length > maxChars) { if (cur) lines.push(cur); cur = w; }
      else cur += (cur ? ' ' : '') + w;
    }
    if (cur) lines.push(cur); return lines;
  };
  Z16.pad = function (n, len) { return String(Math.max(0, Math.floor(n))).padStart(len, '0'); };
  Z16.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  Z16.lerp = function (a, b, t) { return a + (b - a) * t; };
  Z16.dist = function (x1, y1, x2, y2) { const dx = x1 - x2, dy = y1 - y2; return Math.sqrt(dx * dx + dy * dy); };

  // Build a sprite from a string map and palette (char -> color). '.' transparent.
  Z16.spriteFromMap = function (rows, pal, opts) {
    opts = opts || {};
    const w = rows[0].length, h = rows.length;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) {
      const ch = rows[r][q];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch]; if (!col) continue;
      x.fillStyle = col; x.fillRect(q, r, 1, 1);
    }
    return c;
  };
  Z16.mirrorCanvas = function (src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  };
})();
