// OK geometry: line work, solid shapes, tiles, dots and built space. Everything here is worked out
// from a name, a size and a moment, so the same call always draws the same picture, on a page,
// in a film or on a server. Drawing on the page is at the end (`mount`).
(() => {
  const { PI, sin, cos, abs, min, max, hypot, round, floor, ceil, sqrt, atan2, exp } = Math;
  const TAU = 2 * PI;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const mixed = (a, b, k) => a + (b - a) * k;
  const ease = (k) => k * k * k * (10 - 15 * k + 6 * k * k);
  const land = (k) => 1 - (1 - k) ** 4;
  const chance = (...n) => { let h = 2166136261; for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 15), 0x5bd1e995); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
  // Item i of n takes its turn: they overlap, and the last one ends at 1.
  const turn = (k, i, n, spread = 0.45) => clamp((k - (n > 1 ? i / (n - 1) : 0) * spread) / (1 - spread));

  // Every arrangement works in units: the middle is 0, 0, the shorter half of the frame is 1, y goes down.
  const box = (width, height) => { const unit = min(width, height) / 2; return { width, height, unit, A: width / 2 / unit, B: height / 2 / unit }; };

  /* Lines. Each arrangement places point s (0 to 1) of line i (k is 0 to 1 across them all). */

  const STEPS = 120;
  const seen = (x, y, z, yaw, pitch) => { // turned in space, then looked at from a little way off
    const c = cos(yaw), s = sin(yaw), x1 = x * c + z * s, z1 = z * c - x * s, cp = cos(pitch), sp = sin(pitch), y1 = y * cp - z1 * sp, z2 = z1 * cp + y * sp, far = 4.2 / (4.2 - z2);
    return [x1 * far, y1 * far, z2];
  };
  const line = (count, place, more = {}) => ({ kind: 'lines', count, place, ...more });
  const lines = {
    rule: line(40, (k, s, { A, B }) => [mixed(-A, A, s), mixed(-B, B, k) * 0.96]),
    wave: line(44, (k, s, { A, B, t }) => {
      const x = mixed(-A, A, s), y = mixed(-B, B, k), calm = sin(PI * clamp(0.06 + 0.88 * k)), hill = 0.2 * sin(x * 2.3 + TAU * t + k * 2.6) + 0.1 * sin(x * 4.9 - TAU * t + k * 4.1) + 0.3 * exp(-((x - 0.3 * A) ** 2) * 2.2 / A) * sin(PI * k);
      return [x, y * 0.98 - hill * calm];
    }),
    lens: line(52, (k, s, { A, B, t }) => { // straight lines, and a ball that is only the way they bend
      const x = mixed(-A, A, s), y = mixed(-B, B, k), cx = 0.3 * A * cos(TAU * t), cy = 0.22 * B * sin(TAU * t), d = hypot(x - cx, y - cy) / 0.66, push = d < 1 ? (1 - d * d) ** 1.4 : 0;
      return [x + (x - cx) * push * 0.75, y + (y - cy) * push * 0.75];
    }),
    rings: line(30, (k, s, { t }) => { const r = 0.05 + 0.9 * k, a = TAU * s; return [r * cos(a), r * sin(a)]; }),
    shift: line(60, (k, s, { t }) => { // two sets of half rings, one slid along the other: rings become a spiral
      const n = round(k * 59), side = n % 2 ? -1 : 1, r = 0.06 + 0.86 * (floor(n / 2) / 29), a = PI * s - PI / 2, slide = (0.86 / 29) * side * (0.5 - 0.5 * cos(TAU * t));
      return [side * r * cos(a), r * sin(a) + slide];
    }, { still: 0.5 }),
    fan: line(56, (k, s, { A, B, t }) => { const a = PI * (1 + k), r = s * hypot(2 * A, 2 * B); return [r * cos(a) + 0.18 * A * sin(TAU * t), B + r * sin(a)]; }, { fills: true }),
    net: line(64, (k, s, { t }) => { // straight lines whose edges make curves
      const q = k * 63 / 16, side = min(3, floor(q)), u = (q - side) * 16 / 15, a = side * PI / 2, p = [0.97 * (1 - u), 0], e = [0, 0.97 * u], x = mixed(p[0], e[0], s), y = mixed(p[1], e[1], s), r = a + TAU * t / 4;
      return [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)];
    }),
    twist: line(60, (k, s, { t, pull = 0.5 }) => { // only straight lines, between two rings
      const a = TAU * k * 59 / 60 + TAU * t / 6, b = a + PI * (0.35 + 0.6 * pull), y = mixed(-0.75, 0.75, s);
      return seen(mixed(cos(a), cos(b), s) * 0.64, y, mixed(sin(a), sin(b), s) * 0.64, 0, 0.34);
    }, { deep: true }),
    torus: line(60, (k, s, { t }) => { const a = TAU * k * 59 / 60 + TAU * t / 60, b = TAU * s, r = 0.62 + 0.27 * cos(b); return seen(r * cos(a), 0.27 * sin(b), r * sin(a), 0, -0.95 + 0.12 * sin(TAU * t)); }, { deep: true }),
    globe: line(24, (k, s, { t }) => { const a = PI * k * 23 / 24 + PI * t / 24, b = TAU * s; return seen(0.86 * cos(b) * cos(a), 0.86 * sin(b), 0.86 * cos(b) * sin(a), 0, 0.5); }, { deep: true }),
    ribbon: line(40, (k, s, { t }) => { // a band with a half turn in it
      const a = TAU * s, w = (k - 0.5) * 0.62, h = a / 2 + PI * t * 2; const r = 0.62 + w * cos(h);
      return seen(r * cos(a), w * sin(h), r * sin(a), 0, -0.72);
    }, { deep: true }),
    rose: line(36, (k, s, { t }) => { const a = TAU * s, r = PI * k * 35 / 36 + PI * t / 6, x = 0.92 * cos(a), y = 0.3 * sin(a); return [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)]; }),
    whirl: line(30, (k, s, { t }) => { // squares inside squares, each turned a little more
      const q = s * 4, side = min(3, floor(q)), u = q - side, c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], size = 0.93 * 0.9 ** (k * 29), r = k * 29 * (0.105 + 0.03 * sin(TAU * t));
      const x = mixed(c[side][0], c[side + 1][0], u) * size * 0.98, y = mixed(c[side][1], c[side + 1][1], u) * size * 0.98;
      return [x * cos(r) - y * sin(r), x * sin(r) + y * cos(r)];
    }),
    arches: line(28, (k, s, { t }) => { // doorways inside doorways
      const w = 0.03 + 0.74 * k, mid = -0.17, foot = 0.92 - 0.1 * (0.5 - 0.5 * cos(TAU * t)) * (1 - k), straight = foot - mid, d = s * (straight * 2 + PI * w);
      if (d < straight) return [-w, foot - d];
      if (d < straight + PI * w) { const a = PI + (d - straight) / w; return [w * cos(a), mid + w * sin(a)]; }
      return [w, mid + (d - straight - PI * w)];
    }),
    moire: line(64, (k, s, { t }) => { // two sets of rings, slightly apart. The bands are not there
      const n = round(k * 63), side = n % 2 ? 1 : -1, r = 0.03 + 0.8 * (floor(n / 2) / 31), a = TAU * s;
      return [r * cos(a) + side * (0.1 + 0.06 * cos(TAU * t)), r * sin(a)];
    }),
    relief: line(56, (k, s, { A, B, t }) => { // level lines, tilted away
      const x = mixed(-1.3, 1.3, s) * A, z = mixed(-1.5, 1.2, k), h = 0.5 * exp(-((x + 0.42 * A) ** 2 + (z + 0.2) ** 2) * 3) + 0.74 * exp(-((x - 0.3 * A) ** 2 + (z + 0.55) ** 2) * 2.4) + 0.03 * sin(4 * x + 3 * z + TAU * t);
      const p = seen(x, 0.3 - h, z, 0, -0.95); return [p[0], p[1] - 0.05, p[2]];
    }, { deep: true, fills: true }),
  };

  function drawLines(def, e, from, mix) {
    const n = max(def.count, from?.def.count ?? 0), paths = [];
    const at = (d, env, i, s) => { const c = d.count, j = n === c ? i : (i / (n - 1)) * (c - 1); return d.place(c > 1 ? j / (c - 1) : 0, s, env); };
    for (let i = 0; i < n; i++) {
      const k = from ? ease(turn(mix, i, n, 0.3)) : 1, drawn = land(turn(e.drawn, i, n, 0.6));
      if (drawn <= 0.001) continue;
      const points = [], last = max(1, round(STEPS * drawn));
      let depth = 0;
      for (let j = 0; j <= last; j++) {
        const s = (j / last) * drawn, p = at(def, e, i, s);
        let x = p[0], y = p[1], z = p[2] ?? 0;
        if (k < 1) { const q = at(from.def, from.e, i, s); x = mixed(q[0], x, k); y = mixed(q[1], y, k); z = mixed(q[2] ?? 0, z, k); }
        if (e.near) { const dx = x - e.near.x, dy = y - e.near.y, d = hypot(dx, dy) + 1e-6, push = e.near.on * 0.16 * exp(-d * d * 9); x += (dx / d) * push; y += (dy / d) * push; }
        depth += z;
        points.push(e.width / 2 + x * e.unit, e.height / 2 + y * e.unit);
      }
      paths.push({ points, open: true });
    }
    return [{ paint: 'ink', stroke: e.weight * (e.unit / 260) ** 0.35, paths }];
  }

  /* Tiles. Every shape is one outline of 48 points in a cell from -1 to 1, so any of them turns into any other. */

  const POINTS = 48;
  // walks round corners and arcs, starting from the top left, at an even pace
  const outline = (at) => Array.from({ length: POINTS }, (_, i) => at(i / POINTS));
  const polygon = (corners) => {
    const sides = corners.map((c, i) => [c, corners[(i + 1) % corners.length]]), lengths = sides.map(([a, b]) => hypot(b[0] - a[0], b[1] - a[1])), long = lengths.reduce((a, b) => a + b);
    return sharp(corners, outline((s) => { let d = s * long, i = 0; while (i < sides.length - 1 && d > lengths[i]) d -= lengths[i++]; const u = lengths[i] ? d / lengths[i] : 0; return [mixed(sides[i][0][0], sides[i][1][0], u), mixed(sides[i][0][1], sides[i][1][1], u)]; }));
  };
  // Points at an even pace step over corners, so the nearest one is moved onto each.
  function sharp(corners, points) {
    corners.forEach((c, i) => {
      const a = corners[(i + corners.length - 1) % corners.length], b = corners[(i + 1) % corners.length], turned = abs(atan2(sin(atan2(b[1] - c[1], b[0] - c[0]) - atan2(c[1] - a[1], c[0] - a[0])), cos(atan2(b[1] - c[1], b[0] - c[0]) - atan2(c[1] - a[1], c[0] - a[0]))));
      if (turned < 0.35) return;
      let best = 0; points.forEach((p, j) => { if (hypot(p[0] - c[0], p[1] - c[1]) < hypot(points[best][0] - c[0], points[best][1] - c[1])) best = j; });
      points[best] = [...c];
    });
    return points;
  }
  const arc = (cx, cy, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const q = mixed(a, b, i / n); return [cx + r * cos(q), cy + r * sin(q)]; });
  const shapes = {
    none: outline(() => [0, 0]),
    square: polygon([[-1, -1], [1, -1], [1, 1], [-1, 1]]),
    circle: polygon(arc(0, 0, 1, -0.75 * PI, 1.25 * PI, 96)),
    quarter: polygon([[-1, -1], ...arc(-1, -1, 2, 0, PI / 2)]),
    half: polygon([[-1, -1], [1, -1], ...arc(0, -1, 1, 0, PI)]),
    leaf: polygon([...arc(-1, 1, 2, -PI / 2, 0), ...arc(1, -1, 2, PI / 2, PI)]),
    triangle: polygon([[-1, -1], [1, -1], [-1, 1]]),
    bar: polygon([[-1, -1], [1, -1], [1, 0], [-1, 0]]),
    arch: polygon([[-1, 1], ...arc(0, 0, 1, PI, TAU), [1, 1]]),
    diamond: polygon([[0, -1], [1, 0], [0, 1], [-1, 0]]),
    petal: polygon([[-1, -1], ...arc(0, -1, 1, 0, PI / 2, 12), ...arc(-1, 0, 1, 0, PI / 2, 12)]),
  };
  const pickOf = (list, r) => list[min(list.length - 1, floor(r * list.length))];
  const tile = (across, cell, more = {}) => ({ kind: 'tiles', across, cell, ...more });
  const tiles = {
    quarters: tile(5, (c, r) => ({ shape: 'quarter', turn: floor(chance(c, r, 3) * 4), tone: chance(c, r, 8) < 0.08 ? 'accent' : 'ink' })),
    scales: tile(6, (c, r) => ({ shape: 'half', turn: 0, tone: 'ink' })),
    leaves: tile(5, (c, r) => ({ shape: 'leaf', turn: (c + r) % 2, tone: 'ink' })),
    pinwheel: tile(6, (c, r) => ({ shape: 'triangle', turn: [0, 1, 3, 2][(c % 2) + (r % 2) * 2], tone: 'ink' })),
    checks: tile(5, (c, r) => ({ shape: (c + r) % 2 ? 'circle' : 'square', turn: 0, tone: 'ink' })),
    doors: tile(6, (c, r) => ({ shape: 'arch', turn: r % 2 ? 2 : 0, tone: 'ink' })),
    mosaic: tile(6, (c, r) => { const q = chance(c, r, 21); return { shape: pickOf(['quarter', 'half', 'circle', 'square', 'leaf', 'none', 'quarter', 'bar'], q), turn: floor(chance(c, r, 5) * 4), tone: chance(c, r, 31) < 0.1 ? 'accent' : 'ink' }; }),
    orbit: tile(4, (c, r) => ({ shape: 'quarter', turn: [2, 3, 1, 0][(c % 2) + (r % 2) * 2], tone: 'ink' })),
  };

  const gridOf = (def, e) => {
    const across = e.across ?? def.across, size = 2 / across, cols = max(1, round(2 * e.A / size)), rows = max(1, round(2 * e.B / size));
    return { cols, rows, w: 2 * e.A / cols, h: 2 * e.B / rows };
  };
  function drawTiles(def, e, from, mix) {
    const g = gridOf(def, e), out = { ink: [], accent: [] };
    for (let r = 0; r < g.rows; r++)
      for (let c = 0; c < g.cols; c++) {
        const order = (c + r) / max(1, g.cols + g.rows - 2);
        const to = def.cell(c, r, g), was = from?.def.cell(c, r, g), k = from ? ease(turn(mix, order * 100, 101, 0.5)) : 1;
        const grown = land(turn(e.drawn, order * 100, 101, 0.6));
        if (grown <= 0.001) continue;
        const extra = e.turns?.[r * g.cols + c] ?? 0, a = (mixed(was?.turn ?? to.turn, to.turn, k) + extra) * PI / 2, cs = cos(a) * grown, sn = sin(a) * grown;
        const p1 = shapes[to.shape], p0 = shapes[was?.shape ?? to.shape], points = [];
        const x0 = -e.A + (c + 0.5) * g.w, y0 = -e.B + (r + 0.5) * g.h;
        for (let j = 0; j < POINTS; j++) {
          const x = mixed(p0[j][0], p1[j][0], k), y = mixed(p0[j][1], p1[j][1], k);
          points.push(e.width / 2 + (x0 + (x * cs - y * sn) * g.w / 2) * e.unit, e.height / 2 + (y0 + (x * sn + y * cs) * g.h / 2) * e.unit);
        }
        out[k > 0.5 ? to.tone : was.tone].push({ points });
      }
    return Object.entries(out).filter(([, paths]) => paths.length).map(([paint, paths]) => ({ paint, fill: true, paths }));
  }

  /* Solids. A few large shapes. Where two of them cross, the paint turns over: what was ground is now figure. */

  const ROUND = 96, SHAPES = 14;
  const blank = [0, 0, 0, 0, 0, 'circle']; // x, y, half width, half height, turn, shape
  const large = Object.fromEntries(Object.entries({
    circle: polygonN(arc(0, 0, 1, -0.75 * PI, 1.25 * PI, 192)), square: polygonN([[-1, -1], [1, -1], [1, 1], [-1, 1]]), half: polygonN([[-1, 0], [1, 0], ...arc(0, 0, 1, 0, PI, 60)].map(([x, y]) => [x, y])),
    lens: polygonN([...arc(-0.75, 0, 1.25, -0.9273, 0.9273, 48), ...arc(0.75, 0, 1.25, PI - 0.9273, PI + 0.9273, 48)].map(([x, y]) => [y, x * 2])),
    arch: polygonN([[-1, 1], [-1, 0], ...arc(0, 0, 1, PI, TAU, 48), [1, 0], [1, 1]]),
    // Turned like a table leg, and drawn so that the gap between two of them is the same shape upside down.
    turned: polygonN((() => { const f = (y) => 0.5 + 0.25 * sin(PI * y) + 0.13 * sin(3 * PI * y) + 0.06 * sin(5 * PI * y), ys = Array.from({ length: 81 }, (_, i) => -1 + i / 40); return [...ys.map((y) => [f(y), y]), ...ys.toReversed().map((y) => [-f(y), y])]; })()),
  }));
  function polygonN(corners) {
    const sides = corners.map((c, i) => [c, corners[(i + 1) % corners.length]]), lengths = sides.map(([a, b]) => hypot(b[0] - a[0], b[1] - a[1])), long = lengths.reduce((a, b) => a + b);
    return sharp(corners, Array.from({ length: ROUND }, (_, k) => { let d = (k / ROUND) * long, i = 0; while (i < sides.length - 1 && d > lengths[i]) d -= lengths[i++]; const u = lengths[i] ? d / lengths[i] : 0; return [mixed(sides[i][0][0], sides[i][1][0], u), mixed(sides[i][0][1], sides[i][1][1], u)]; }));
  }
  const solid = (list, more = {}) => ({ kind: 'solids', list, ...more });
  const solids = {
    eclipse: solid(({ t }) => { const d = 0.34 * cos(TAU * t); return [[-d, 0, 0.62, 0.62, 0, 'circle'], [d, 0, 0.62, 0.62, 0, 'circle']]; }, { still: 0 }),
    trio: solid(({ t }) => [0, 1, 2].map((i) => { const a = TAU * (i / 3 + t / 3) - PI / 2; return [0.34 * cos(a), 0.34 * sin(a), 0.56, 0.56, 0, 'circle']; })),
    petals: solid(({ t }) => Array.from({ length: 12 }, (_, i) => { const a = TAU * (i + t) / 12; return [0.46 * cos(a), 0.46 * sin(a), 0.46, 0.17, a, 'lens']; })),
    blinds: solid(({ t }) => Array.from({ length: 9 }, (_, i) => [0.05 * sin(TAU * (t + i / 9)), -0.8 + i * 0.2, sqrt(max(0, 0.9 ** 2 - (-0.8 + i * 0.2) ** 2)), 0.018 + 0.0092 * i, 0, 'square'])), // a circle, made only of bars
    balusters: solid(({ A, B, t }) => { const n = 2 * max(1, round(A / 0.4)) + 1, w = 2 * A / (n - 1); return Array.from({ length: n + 1 }, (_, i) => [-A + (i - 0.5 + t) * w, 0, w, B, 0, 'turned']); }),
    window: solid(({ t }) => [[0, 0, 0.62, 0.92, 0, 'arch'], [0, 0.34 - 0.42 * (0.5 - 0.5 * cos(TAU * t)), 0.4, 0.4, 0, 'circle']], { still: 0.5 }),
    target: solid(({ t }) => Array.from({ length: 7 }, (_, i) => { const r = 0.94 - i * 0.134; return [0, (0.94 - r) * 0.92 * cos(TAU * t), r, r, 0, 'circle']; })),
    stack: solid(({ t }) => [[-0.42, 0.42, 0.42, 0.42, 0, 'square'], [0.42, 0.42, 0.42, 0.42, 0, 'circle'], [0.42, -0.42, 0.42, 0.42, PI / 2 * ease(0.5 - 0.5 * cos(TAU * t)), 'square'], [-0.42, -0.42, 0.42, 0.42, 0, 'arch'], [0, 0, 0.42, 0.42, 0, 'circle']]),
  };
  function drawSolids(def, e, from, mix) {
    const to = def.list(e), was = from?.def.list(from.e) ?? to, n = max(to.length, was.length), paths = [];
    for (let i = 0; i < n; i++) {
      const b = to[i] ?? [...(was[i] ?? blank).slice(0, 2), 0, 0, 0, was[i]?.[5] ?? 'circle'], a = was[i] ?? [b[0], b[1], 0, 0, b[4], b[5]], k = from ? ease(turn(mix, i, n, 0.35)) : 1, grown = land(turn(e.drawn, i, n, 0.5));
      if (grown <= 0.001) continue;
      const [x, y, w, h, r] = [0, 1, 2, 3, 4].map((j) => mixed(a[j], b[j], k)), cs = cos(r), sn = sin(r), pa = large[a[5]], pb = large[b[5]], points = [];
      const lean = e.near ? e.near.on * 0.05 * (i - (n - 1) / 2) / max(1, n / 2) : 0, lx = lean * (e.near?.x ?? 0), ly = lean * (e.near?.y ?? 0);
      for (let j = 0; j < ROUND; j++) { const px = mixed(pa[j][0], pb[j][0], k) * w * grown, py = mixed(pa[j][1], pb[j][1], k) * h * grown; points.push(e.width / 2 + (x + lx + px * cs - py * sn) * e.unit, e.height / 2 + (y + ly + px * sn + py * cs) * e.unit); }
      paths.push({ points });
    }
    return [{ paint: 'ink', fill: true, turnsOver: true, paths }];
  }

  /* Dots, on a grid. Only their size changes: r is 0 to 1, where 1 touches its neighbours. */

  const dot = (across, size, more = {}) => ({ kind: 'dots', across, size, ...more });
  const dots = {
    halftone: dot(34, (x, y, { t }) => 0.12 + 0.88 * clamp(0.5 + 0.5 * cos(hypot(x - 0.35 * cos(TAU * t), y - 0.35 * sin(TAU * t)) * 4.2))),
    slope: dot(30, (x, y, { A, t }) => clamp(0.52 + 0.46 * (x / A) + 0.06 * sin(6 * y + TAU * t))),
    checker: dot(32, (x, y, { t }) => ((floor((x + 8) * 2) + floor((y + 8) * 2)) % 2 ? 0.94 : 0.26) + 0.05 * sin(TAU * t)),
    ripple: dot(38, (x, y, { t }) => { const d = hypot(x, y); return clamp(0.5 + 0.48 * sin(13 * d - TAU * t)) * (0.35 + 0.65 * exp(-d * d * 0.8)); }),
    weave: dot(36, (x, y, { t }) => clamp(0.5 + 0.5 * sin(5 * x + TAU * t) * sin(5 * y))),
    void: dot(36, (x, y, { t }) => { const d = hypot(x - 0.1 * cos(TAU * t), y - 0.1 * sin(TAU * t)); return d < 0.56 ? 0 : clamp(1.05 - (d - 0.56) * 0.55); }), // a circle nobody drew
  };
  function drawDots(def, e, from, mix) {
    const across = e.across ?? def.across, gap = 2 / across, cols = ceil(e.A * 2 / gap), rows = ceil(e.B * 2 / gap), paths = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * gap, y = (r - (rows - 1) / 2) * gap, order = clamp(hypot(x, y) / hypot(e.A, e.B));
        let size = def.size(x, y, e);
        if (from) size = mixed(from.def.size(x, y, from.e), size, ease(turn(mix, order * 100, 101, 0.5)));
        size *= land(turn(e.drawn, order * 100, 101, 0.6));
        if (e.near) size += e.near.on * (1.05 - size) * exp(-((x - e.near.x) ** 2 + (y - e.near.y) ** 2) * 22);
        if (size > 0.02) paths.push({ circle: true, points: [e.width / 2 + x * e.unit, e.height / 2 + y * e.unit, min(1.05, size) * gap / 2 * e.unit] });
      }
    return [{ paint: 'ink', fill: true, paths }];
  }

  /* Built space. No vanishing point, so near and far can join where they never could.
     x goes down to the right, y down to the left, z up. Each side of a thing has its own tone:
     the top is paper, one side is lines, one side is ink. */

  const C = cos(PI / 6), H = 0.5;
  const iso = ([x, y, z]) => [(x - y) * C, (x + y) * H - z];
  const face = (tone, ...corners) => ({ tone, corners: corners.map(iso) });
  const slab = (x, y, z, w, d, h, tones = ['top', 'left', 'right']) => [
    face(tones[0], [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]),
    face(tones[1], [x, y + d, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x, y + d, z]),
    face(tones[2], [x + w, y, z + h], [x + w, y + d, z + h], [x + w, y + d, z], [x + w, y, z]),
  ];
  const solidsOf = (list) => list.map((b) => ({ b, near: b[0] + b[1] + b[2] + (b[3] + b[4] + b[5]) / 2 })).sort((a, b) => a.near - b.near).flatMap(({ b }) => slab(...b));

  // Stairs that climb for ever. Going round, the plan does not close, but it misses by a step straight
  // towards the eye, and without perspective that cannot be seen.
  function endless() {
    const sides = [[-1, 0, 3], [0, -1, 2], [1, 0, 5], [0, 1, 4]], total = 14, rise = 2 / total, at = [];
    let x = 0, y = 0, n = 0;
    for (const [dx, dy, count] of sides) for (let i = 0; i < count; i++) { at.push([x, y, n * rise]); x += dx; y += dy; n++; }
    const deep = 1.5, block = ([a, b, c]) => slab(a, b, c - deep, 1, 1, deep), order = at.map((p) => ({ p, near: p[0] + p[1] + p[2] * 0.4 })).sort((a, b) => a.near - b.near);
    return { faces: [...order.flatMap(({ p }) => block(p)), ...block(at[0])], path: at.map(([a, b, c]) => iso([a + 0.5, b + 0.5, c])), rise };
  }
  // Three bars, each at a right angle to the next.
  function tribar() {
    // Counted from the three sides of a triangle nine wide, whose hole is three wide.
    const n = 9, side = [[n - 1, 0, 1], [n - 1, 1, 0], [1, n - 1, 0], [1, 2, n - 3], [2, 2, n - 4], [2, n - 3, 1]], to = [0, 1, 2].map((i) => [cos(TAU * i / 3 - PI / 2), sin(TAU * i / 3 - PI / 2)]);
    const faces = ['top', 'left', 'right'].map((tone, i) => ({ tone, corners: side.map((p) => [0, 1].map((axis) => p.reduce((a, v, j) => a + v * to[(j + i) % 3][axis], 0))) }));
    return { faces, path: null };
  }
  // A room where three different floors are down. One flight, stood on each wall in turn.
  function relative() {
    const n = 8, around = (b, i) => { let [x, y, z, w, d, h] = b; while (i--) [x, y, z, w, d, h] = [z, x, y, h, w, d]; return [x, y, z, w, d, h]; };
    const walls = [face('top', [0, 0, 0], [n, 0, 0], [n, n, 0], [0, n, 0]), face('left', [0, 0, 0], [n, 0, 0], [n, 0, n], [0, 0, n]), face('right', [0, 0, 0], [0, n, 0], [0, n, n], [0, 0, n])];
    const part = [...Array.from({ length: 7 }, (_, i) => [0.4 + i * 0.6, 5, 0, 0.6, 2, 0.45 * (i + 1)]), [4.6, 5, 0, 1.6, 2, 0.45 * 7]];
    const list = [0, 1, 2].flatMap((i) => part.map((b) => around(b, i)));
    return { faces: [...walls, ...solidsOf(list)], path: null };
  }
  // The cube whose back edge passes in front.
  function cube() {
    const n = 4, w = 0.62, bars = [];
    const span = n + w;
    for (const [a, b] of [[0, 0], [n, 0], [0, n], [n, n]]) { bars.push([0, a, b, span, w, w]); bars.push([a, 0, b, w, span, w]); bars.push([a, b, 0, w, w, span]); }
    const wrong = bars.findIndex((q) => q[0] === 0 && q[1] === 0 && q[2] === 0 && q[5] === span); // the upright at the back
    const back = bars.splice(wrong, 1)[0], faces = solidsOf(bars);
    return { faces: [...faces, ...slab(0, 0, w, w, w, n - w)], path: null };
  }
  // Vaults behind vaults, and stairs that go up between them.
  function vaults() {
    const faces = [], thick = 0.7, deep = 7.2, step = 3.3;
    const arch = (x, y, w, h) => [[x, y, 0], ...Array.from({ length: 17 }, (_, i) => { const a = PI - (PI * i) / 16; return [x, y + w / 2 + (w / 2) * cos(a), h - w / 2 + (w / 2) * sin(a)]; }), [x, y + w, 0]].map(iso);
    for (let k = 0; k < 4; k++) {
      const x = k * step, tall = 5.4;
      faces.push(...slab(x, 0, 0, thick, deep, tall));
      for (let j = 0; j < 3; j++) {
        const y = 0.45 + j * 2.25, h = [4, 4.7, 3.2][(j + k) % 3], front = arch(x + thick, y, 1.8, h);
        faces.push({ tone: 'left', corners: front }, { tone: 'top', corners: within(front, arch(x, y, 1.8, h)) });
      }
      const lane = [4.95, 0.45, 2.7, 4.95][k];
      if (k < 3) for (let i = 0; i < 6; i++) faces.push(...slab(x + thick + i * 0.3, lane, 0, 0.3, 1.8, 0.4 * (i + 1)));
    }
    return { faces, path: null };
  }
  // What two outlines without dents have in common.
  function within(a, b) {
    const area = b.reduce((n, [x, y], i) => n + x * b[(i + 1) % b.length][1] - b[(i + 1) % b.length][0] * y, 0), way = Math.sign(area);
    return b.reduce((left, p, i) => {
      const q = b[(i + 1) % b.length], side = ([x, y]) => way * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])), out = [];
      left.forEach((c, j) => { const d = left[(j + 1) % left.length], u = side(c), v = side(d); if (u >= 0) out.push(c); if ((u < 0) !== (v < 0)) out.push([mixed(c[0], d[0], u / (u - v)), mixed(c[1], d[1], u / (u - v))]); });
      return out;
    }, a);
  }
  // Blocks in a heap. Look again and they are the corners of a ceiling.
  function tumble() {
    const list = [];
    for (let a = 0; a < 5; a++) for (let b = 0; a + b < 5; b++) list.push([a, b, 4 - a - b, 1, 1, 1]);
    return { faces: solidsOf(list), path: null };
  }
  const built = Object.fromEntries(Object.entries({ endless, tribar, cube, relative, vaults, tumble }).map(([name, make]) => {
    let made;
    return [name, { kind: 'built', get model() {
      if (made) return made;
      const m = make(), all = m.faces.flatMap((f) => f.corners), [x0, x1, y0, y1] = [min(...all.map((p) => p[0])), max(...all.map((p) => p[0])), min(...all.map((p) => p[1])), max(...all.map((p) => p[1]))];
      const size = max(x1 - x0, y1 - y0) / 1.84, fit = ([x, y]) => [(x - (x0 + x1) / 2) / size, (y - (y0 + y1) / 2) / size];
      return (made = { ...m, size, place: (p) => fit(iso(p)), faces: m.faces.map((f) => ({ ...f, corners: f.corners.map(fit) })), path: m.path?.map(fit), reach: [(x1 - x0) / 2 / size, (y1 - y0) / 2 / size] });
    } }];
  }));

  // Parallel lines inside an outline, where it is not rounded: the lines are cut at its edges.
  function hatch(corners, angle, gap) {
    const c = cos(-angle), s = sin(-angle), turned = corners.map(([x, y]) => [x * c - y * s, x * s + y * c]), ys = turned.map((p) => p[1]), out = [];
    for (let y = ceil(min(...ys) / gap) * gap + gap * 0.0001; y < max(...ys); y += gap) {
      const cuts = [];
      turned.forEach(([x1, y1], i) => { const [x2, y2] = turned[(i + 1) % turned.length]; if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)); });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) out.push([[cuts[i] * c + y * s, -cuts[i] * s + y * c], [cuts[i + 1] * c + y * s, -cuts[i + 1] * s + y * c]]);
    }
    return out;
  }
  function drawBuilt(def, e) {
    const { faces, path, reach } = def.model, fit = min(1.02, 0.96 * e.A / reach[0], 0.96 * e.B / reach[1]), layers = [], n = faces.length, k = e.unit * fit;
    const put = (corners) => corners.flatMap(([x, y]) => [e.width / 2 + x * k, e.height / 2 + y * k]);
    const thin = e.weight * (e.unit / 260) ** 0.35, gap = 0.0215;
    const swap = { top: 'left', left: 'right', right: 'top' }, tones = e.light ?? 0; // which way the light comes from
    faces.forEach((f, i) => {
      if (turn(e.drawn, i, n, 0.7) <= 0.001) return;
      let tone = f.tone;
      for (let j = 0; j < tones % 3; j++) tone = swap[tone];
      const shape = [{ points: put(f.corners) }];
      layers.push({ paint: tone === 'right' ? 'ink' : 'ground', fill: true, paths: shape });
      if (tone === 'left') layers.push({ paint: 'ink', stroke: thin * 0.8, paths: hatch(f.corners, e.hatch ?? 0, gap).map((l) => ({ points: put(l), open: true })) });
      layers.push({ paint: 'ink', stroke: thin, paths: shape });
    });
    if (path && e.drawn >= 1) { // something that climbs it
      const q = e.t * path.length, i = floor(q) % path.length, u = q - floor(q), a = path[i], b = path[(i + 1) % path.length], go = ease(clamp((u - 0.25) / 0.75)), hop = sin(PI * go) * 0.05, r = 0.036;
      layers.push({ paint: 'accent', fill: true, paths: [{ circle: true, points: [e.width / 2 + mixed(a[0], b[0], go) * k, e.height / 2 + (mixed(a[1], b[1], go) - hop - r) * k, r * k] }] });
      layers.push({ paint: 'ink', stroke: thin, paths: [{ circle: true, points: layers.at(-1).paths[0].points }] });
    }
    return layers;
  }

  const arrangements = {};
  for (const set of [lines, tiles, solids, dots, built]) for (const [name, def] of Object.entries(set)) arrangements[name] = def;
  const kinds = { lines: drawLines, tiles: drawTiles, solids: drawSolids, dots: drawDots, built: drawBuilt };
  const known = (name) => (typeof name === 'object' ? name : arrangements[name]) ?? (() => { throw new Error(`There is no arrangement called ${name}. There are: ${Object.keys(arrangements).join(', ')}`); })();

  // One moment of an arrangement, as layers to paint from back to front, in pixels.
  //   t       where it is in its loop, 0 to 1            drawn   0 is an empty frame, 1 is all of it
  //   from    the arrangement it comes from, with mix 0 to 1
  function frame(name, { width, height, t = known(name).still ?? 0, drawn = 1, weight = 1.5, from, fromT = t, mix = 1, ...more }) {
    const def = known(name), size = box(width, height), e = { ...size, t, drawn, weight, ...more };
    if (from !== undefined && mix < 1) {
      const was = known(from);
      if (was.kind === def.kind && def.kind !== 'built') return kinds[def.kind](def, e, { def: was, e: { ...e, t: fromT } }, mix);
      // Different kinds: one goes, then the other comes.
      return mix < 0.45 ? kinds[was.kind](was, { ...e, t: fromT, drawn: 1 - mix / 0.45 }) : kinds[def.kind](def, { ...e, drawn: (mix - 0.45) / 0.55 });
    }
    return kinds[def.kind](def, e);
  }

  const paints = { ink: 'var(--ok-content-primary)', ground: 'var(--ok-background-primary)', accent: 'var(--ok-background-accent)' };
  const say = (n) => String(round(n * 10) / 10);
  const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function pathOf({ points, open, circle }) {
    if (circle) { const [x, y, r] = points; return `M${say(x - r)} ${say(y)}a${say(r)} ${say(r)} 0 1 0 ${say(2 * r)} 0a${say(r)} ${say(r)} 0 1 0 ${say(-2 * r)} 0z`; }
    let d = '';
    for (let i = 0; i < points.length; i += 2) d += `${i ? 'L' : 'M'}${say(points[i])} ${say(points[i + 1])}`;
    return open ? d : d + 'z';
  }
  function svg(name, options) {
    const { width, height, label, colors = paints } = options, layers = frame(name, options);
    const body = layers.map((l) => `<path d="${l.paths.map(pathOf).join('')}" ${l.fill ? `fill="${colors[l.paint]}"${l.turnsOver ? ' fill-rule="evenodd"' : ''}` : `fill="none" stroke="${colors[l.paint]}" stroke-width="${say(l.stroke)}" stroke-linejoin="round" stroke-linecap="round"`}/>`).join('');
    return `<svg viewBox="0 0 ${width} ${height}" ${label ? `role="img" aria-label="${escape(label)}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }
  function paint(pen, layers, colors) {
    pen.lineJoin = pen.lineCap = 'round';
    for (const l of layers) {
      pen.beginPath();
      for (const { points, open, circle } of l.paths) {
        if (circle) { pen.moveTo(points[0] + points[2], points[1]); pen.arc(points[0], points[1], points[2], 0, TAU); continue; }
        pen.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) pen.lineTo(points[i], points[i + 1]);
        if (!open) pen.closePath();
      }
      if (l.fill) { pen.fillStyle = colors[l.paint]; pen.fill(l.turnsOver ? 'evenodd' : 'nonzero'); }
      else { pen.strokeStyle = colors[l.paint]; pen.lineWidth = l.stroke; pen.stroke(); }
    }
  }

  /* On a page. A canvas is painted in the colours of whatever it stands on. */

  function mount(canvas, { show = 'wave', play = 'touch', weight = 1.5, loop = 14, ...more } = {}) {
    known(show);
    const pen = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    const near = { x: 0, y: 0, on: 0, want: 0 }, turns = new Map(); // tile -> { is, want }
    let now = show, was, wasT = 0, mix = 1, over = 1, drawn = calm.matches ? 1 : 0, t = known(show).still ?? 0, size, colors, last = 0, queued = 0, seen = false, playing = play === 'on' && !calm.matches, extra = more, light = 0, held = false;
    const measure = () => {
      const ratio = min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      if (canvas.width !== round(w * ratio) || canvas.height !== round(h * ratio)) { canvas.width = round(w * ratio); canvas.height = round(h * ratio); }
      size = { width: w, height: h, ratio };
      const css = getComputedStyle(canvas), at = (name) => css.getPropertyValue(name).trim();
      colors = { ink: css.color, ground: at('--ok-background-primary'), accent: at('--ok-background-accent') };
      if (colors.accent === colors.ground) colors.accent = css.color; // on an accent surface
      return true;
    };
    function draw() {
      if (!size && !measure()) return;
      const spun = []; for (const [i, v] of turns) spun[i] = v.is;
      const layers = frame(now, { ...size, t, drawn, weight, light, ...extra, turns: spun, near: near.on > 0.004 ? near : undefined, from: mix < 1 ? was : undefined, fromT: wasT, mix });
      pen.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
      pen.clearRect(0, 0, size.width, size.height);
      paint(pen, layers, colors);
    }
    const busy = () => drawn < 1 || (mix < 1 && !held) || playing || abs(near.on - near.want) > 0.004 || (play === 'touch' && near.want > 0 && known(now).kind !== 'tiles') || [...turns.values()].some((v) => v.is !== v.want);
    function step(time) {
      queued = 0;
      const dt = min(0.05, (time - last) / 1000 || 0.016); last = time;
      if (seen && drawn < 1) drawn = min(1, drawn + dt / 1.6);
      if (mix < 1 && !held) mix = min(1, mix + dt / over);
      near.on += (near.want - near.on) * min(1, dt * 7);
      if (playing || (play === 'touch' && near.on > 0.004 && known(now).kind !== 'built')) t = (t + (dt / loop) * (playing ? 1 : near.on)) % 1;
      if (play === 'touch' && known(now).kind === 'built' && near.want) t = (t + dt / loop) % 1;
      for (const v of turns.values()) { v.is += (v.want - v.is) * min(1, dt * 11); if (abs(v.want - v.is) < 0.002) v.is = v.want; }
      draw();
      wake();
    }
    const wake = () => { if (!queued && seen && busy() && !document.hidden) queued = requestAnimationFrame(step); };
    const start = () => { last = performance.now(); wake(); };
    const field = {
      get showing() { return now; },
      get playing() { return playing; },
      show(name, { duration = 1.1 } = {}) {
        known(name); held = false;
        if (name === now && mix >= 1) return void draw();
        if (mix < 1 && mix < 0.5) { if (name === was) { [now, was] = [was, now]; mix = 1 - mix; return start(); } } // turns back the way it came
        else if (mix < 1) mix = 1;
        was = mix < 1 ? was : now; wasT = t; now = name; mix = 0; over = duration;
        turns.clear();
        if (!duration || calm.matches || !seen) { mix = 1; draw(); } else start();
      },
      set(values) { extra = { ...extra, ...values }; if ('t' in values) t = values.t; if (seen || calm.matches) draw(); },
      mix(from, to, k) { known(from); known(to); [was, now, mix, drawn, wasT, t] = [from, to, clamp(k), 1, known(from).still ?? 0, known(to).still ?? 0]; held = true; draw(); }, // held between two, by a slider
      seek(value) { t = ((value % 1) + 1) % 1; drawn = 1; draw(); },
      play() { if (calm.matches) return; playing = true; start(); },
      pause() { playing = false; },
      draw: () => { size = undefined; draw(); },
      destroy() { cancelAnimationFrame(queued); queued = -1; eye.disconnect(); fit.disconnect(); off.abort(); },
    };
    const off = new AbortController(), on = (what, type, run) => what.addEventListener(type, run, { signal: off.signal, passive: true });
    const eye = new IntersectionObserver(([entry]) => { const was = seen; seen = entry.isIntersecting; if (seen) start(); else if (was && drawn < 1) { drawn = 1; draw(); } }, { threshold: 0.12 });
    const fit = new ResizeObserver(() => { size = undefined; draw(); });
    eye.observe(canvas); fit.observe(canvas);
    if (!calm.matches && play !== 'off') {
      let cell = -1;
      const over = canvas.closest('.ok-tile') ?? canvas; // the link of a tile lies over its picture
      on(over, 'pointermove', (e) => {
        const r = canvas.getBoundingClientRect(), unit = min(r.width, r.height) / 2, x = e.clientX - r.left, y = e.clientY - r.top;
        Object.assign(near, { x: (x - r.width / 2) / unit, y: (y - r.height / 2) / unit, want: known(now).kind === 'tiles' ? 0 : 1 });
        if (known(now).kind === 'tiles') {
          const g = gridOf(known(now), { ...box(r.width, r.height), across: extra.across }), at = min(g.rows - 1, floor((clamp(y / r.height)) * g.rows)) * g.cols + min(g.cols - 1, floor((x / r.width) * g.cols));
          if (at !== cell) { cell = at; const v = turns.get(at) ?? { is: 0, want: 0 }; v.want++; turns.set(at, v); }
        }
        if (known(now).kind === 'built' && play === 'touch') near.want = 1;
        start();
      });
      on(over, 'pointerleave', () => { near.want = 0; cell = -1; start(); });
      on(canvas, 'click', () => { if (known(now).kind === 'built') { light = (light + 1) % 3; draw(); } }); // the light moves, and what stood out goes in
    }
    if (play === 'scroll') {
      const follow = () => { const r = canvas.getBoundingClientRect(); if (calm.matches) return; t = clamp((innerHeight - r.top) / (innerHeight + r.height)) * 0.999; draw(); };
      on(document, 'scroll', () => requestAnimationFrame(follow)); follow();
    }
    on(document, 'visibilitychange', start);
    draw();
    return (canvas.okField = field);
  }

  globalThis.OKGeometry = { arrangements, kinds, frame, svg, paint, mount, ease, land, chance, gridOf: (name, width, height, across) => gridOf(known(name), { ...box(width, height), across }), shapes: Object.keys(shapes) };
})();
