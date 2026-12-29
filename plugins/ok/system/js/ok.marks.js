// OK marks: trademarks for nobody, each made of circles, squares and straight cuts on a square of 120.
// For an invented brand, a favicon, an avatar, or a page of them. Each keeps what it was constructed
// from, so its construction can be drawn too.
(() => {
  const { PI, sin, cos, round, sqrt, max, min } = Math, TAU = 2 * PI;
  const n = (v) => String(round(v * 100) / 100);
  const say = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('') + 'z';
  // Each piece is what it looks like, and what was drawn to find it.
  const c = (x, y, r) => ({ d: `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`, c: [x, y, r] });
  const b = (x, y, w, h) => ({ d: `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`, b: [x, y, w, h] });
  const p = (...points) => ({ d: say(points), p: points });
  const sector = (x, y, r, from, to) => ({ d: `M${n(x)} ${n(y)}L${n(x + r * cos(from))} ${n(y + r * sin(from))}A${n(r)} ${n(r)} 0 ${to - from > PI ? 1 : 0} 1 ${n(x + r * cos(to))} ${n(y + r * sin(to))}z`, c: [x, y, r] });
  const half = (x, y, r, turn = 0) => ({ d: `M${n(x - r * cos(turn))} ${n(y - r * sin(turn))}A${n(r)} ${n(r)} 0 0 1 ${n(x + r * cos(turn))} ${n(y + r * sin(turn))}z`, c: [x, y, r] });
  const arch = (x, foot, w, tall) => ({ d: `M${n(x - w)} ${n(foot)}V${n(foot - tall + w)}a${n(w)} ${n(w)} 0 0 1 ${n(2 * w)} 0V${n(foot)}z`, c: [x, foot - tall + w, w], b: [x - w, foot - tall + w, 2 * w, tall - w] });
  const ink = (...of) => ({ of }), cut = (...of) => ({ of, paint: 'ground' }), inside = (clip, ...of) => ({ of, clip }), turned = (count, make, x = 60, y = 60) => ({ of: Array.from({ length: count }, (_, i) => ({ ...make, turn: [360 * i / count, x, y] })) });
  const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));

  const marks = {
    slip: [ink(half(60, 54, 44, -PI / 2), half(60, 66, 44, PI / 2))],
    dusk: [inside(c(60, 60, 48), ...many(7, (i) => b(12, 13 + i * 14, 96, 2 + i * 1.75)))],
    echo: [inside(b(14, 14, 92, 92), ...many(6, (i) => c(14, 106, 92 - i * 15.5)))],
    clover: [ink(...[[14, 14], [60, 14], [14, 60], [60, 60]].map(([x, y], i) => { const k = 46, s = i === 0 || i === 3; return s ? { d: `M${x} ${y}h${k / 2}a${k / 2} ${k / 2} 0 0 1 ${k / 2} ${k / 2}v${k / 2}h${-k / 2}a${k / 2} ${k / 2} 0 0 1 ${-k / 2} ${-k / 2}z`, c: [x + k / 2, y + k / 2, k / 2] } : { d: `M${x + k} ${y}h${-k / 2}a${k / 2} ${k / 2} 0 0 0 ${-k / 2} ${k / 2}v${k / 2}h${k / 2}a${k / 2} ${k / 2} 0 0 0 ${k / 2} ${-k / 2}z`, c: [x + k / 2, y + k / 2, k / 2] }; }))],
    nave: [ink(...many(6, (i) => arch(60, 106, 46 - i * 8, 92 - i * 14)))],
    clasp: [{ of: [c(46, 60, 34), c(46, 60, 20), c(74, 60, 34), c(74, 60, 20)] }],
    fold: [inside(p([14, 14], [106, 14], [14, 106]), ...many(6, (i) => b(14, 14 + i * 16, 92, 8))), inside(p([106, 14], [106, 106], [14, 106]), ...many(6, (i) => b(18 + i * 16, 14, 8, 92)))],
    bite: [{ of: [c(54, 66, 42), b(60, 16, 44, 44)] }],
    pitch: [inside(p([60, 16], [110, 104], [10, 104]), ...many(8, (i) => b(10, 16 + i * 11.4, 100, 7.6)))],
    star: [ink(b(14, 14, 92, 92)), cut(c(14, 14, 46), c(106, 14, 46), c(14, 106, 46), c(106, 106, 46))],
    coil: [ink(...many(6, (i) => ({ d: `M60 ${n(60 - 48 + i * 8)}a${n(48 - i * 8)} ${n(48 - i * 8)} 0 0 1 0 ${n(96 - i * 16)}z`, c: [60, 60, 48 - i * 8] }))), { of: many(5, (i) => ({ d: `M60 ${n(20 + i * 8)}a${n(44 - i * 8)} ${n(44 - i * 8)} 0 0 0 0 ${n(88 - i * 16)}z`, c: [60, 64, 44 - i * 8] })) }],
    crate: [ink(p([60, 60], [102, 36], [102, 84], [60, 108])), inside(p([60, 60], [60, 108], [18, 84], [18, 36]), ...many(8, (i) => b(18, 34 + i * 10, 42, 5))), { of: [p([60, 12], [102, 36], [60, 60], [18, 36]), p([60, 19], [89.8, 36], [60, 53], [30.2, 36])] }],
    rank: [ink(...many(4, (i) => p([14, 34 + i * 20], [60, 10 + i * 20], [106, 34 + i * 20], [106, 45 + i * 20], [60, 21 + i * 20], [14, 45 + i * 20])))],
    tide: [ink(...many(6, (i) => c(60, 60 + i * 7.6, 48 - i * 8)))],
    ward: [ink(b(42, 12, 36, 96), b(12, 42, 30, 36), b(78, 42, 30, 36)), cut(c(60, 60, 18)), ink(c(60, 60, 9))],
    plot: [ink(b(14, 14, 44, 44), c(84, 36, 22), arch(36, 106, 22, 44), p([62, 62], [106, 62], [106, 106]))],
    swell: [ink(...many(4, (r) => many(4, (i) => (r % 2 ? half(23.5 + i * 24.4, 26 + r * 24 - 11, 12.2, PI) : half(23.5 + i * 24.4, 26 + r * 24, 12.2)))).flat())],
    trade: [ink(p(...many(6, (i) => [60 + 50 * cos(TAU * i / 6 - PI / 2), 60 + 50 * sin(TAU * i / 6 - PI / 2)]))), cut(p([56, 60], [64, 60], [64, 112], [56, 112])), cut({ ...p([56, 60], [64, 60], [64, 112], [56, 112]), turn: [120, 60, 60] }, { ...p([56, 60], [64, 60], [64, 112], [56, 112]), turn: [240, 60, 60] }, c(60, 60, 13))],
    key: [ink(c(44, 44, 32), b(44, 44, 62, 62)), cut(c(44, 44, 13)), cut(b(72, 72, 34, 8), b(72, 90, 34, 8))],
    sight: [ink({ d: 'M8 60A64 64 0 0 1 112 60A64 64 0 0 1 8 60z', c: [60, 97, 64] }), cut(c(60, 60, 21)), ink(c(60, 60, 12))],
    count: [ink(...many(25, (i) => c(20 + (i % 5) * 20, 20 + Math.floor(i / 5) * 20, 2 + ((i % 5) + Math.floor(i / 5)) * 1.02)))],
    bend: [ink({ d: 'M60 12a24 24 0 0 0 0 48V44a8 8 0 0 1 0 -16h36V12z', c: [60, 36, 24] }, { d: 'M60 108a24 24 0 0 0 0 -48v16a8 8 0 0 1 0 16H24v16z', c: [60, 84, 24] })],
    knot: [{ of: [c(44, 44, 30), c(76, 44, 30), c(44, 76, 30), c(76, 76, 30)] }],
    mill: [turned(4, p([60, 60], [60, 14], [106, 14]))],
    stair: [ink(p([14, 14], [32.4, 14], [32.4, 32.4], [50.8, 32.4], [50.8, 50.8], [69.2, 50.8], [69.2, 69.2], [87.6, 69.2], [87.6, 87.6], [106, 87.6], [106, 106], [14, 106])), ink(p([50.8, 14], [106, 14], [106, 69.2], [94, 69.2], [94, 50.8], [75.6, 50.8], [75.6, 32.4], [50.8, 32.4]))],
    noon: [turned(20, p([60, 60], [55.4, 10], [64.6, 10])), cut(c(60, 60, 25))],
    span: [ink(b(14, 14, 92, 92)), cut({ d: 'M34 12h52v12a26 26 0 0 1 -52 0z', c: [60, 24, 26] }, arch(60, 108, 26, 38))],
    pipe: [ink(...many(3, (i) => ({ d: `M${14 + i * 16} 106V${n(60 + 0)}a${n(46 - i * 16)} ${n(46 - i * 16)} 0 0 1 ${n(46 - i * 16)} ${n(-46 + i * 16)}H106v9H60a${n(37 - i * 16)} ${n(37 - i * 16)} 0 0 0 ${n(-37 + i * 16)} ${n(37 - i * 16)}V106z`, c: [60, 60, 46 - i * 16] })))],
    facet: [{ of: many(5, (i) => p([60, 10 + i * 10], [110 - i * 10, 60], [60, 110 - i * 10], [10 + i * 10, 60])) }],
    crown: [turned(10, { d: 'M60 60A30 30 0 0 1 60 11A30 30 0 0 1 60 60z', c: [77.3, 35.5, 30] })],
    maze: [ink(b(14, 14, 92, 12), b(94, 14, 12, 92), b(14, 94, 92, 12), b(14, 40, 12, 66), b(14, 40, 66, 12), b(68, 40, 12, 40), b(40, 68, 40, 12))],
    boat: [ink(half(60, 72, 46, PI), half(60, 66, 34), half(60, 26.5, 15))],
    gate: [{ of: [b(12, 12, 66, 66), b(42, 42, 66, 66)] }, ink(c(60, 60, 9))],
    three: [{ of: many(3, (i) => c(60 + 20 * cos(TAU * i / 3 - PI / 2), 64 + 20 * sin(TAU * i / 3 - PI / 2), 31)) }],
    bar: [ink(...(() => { const N = 9, side = [[8, 0, 1], [8, 1, 0], [1, 8, 0], [1, 2, 6], [2, 2, 5], [2, 6, 1]]; return [0, 1, 2].map((i) => p(...side.map((s) => { const q = [0, 1, 2].map((k) => s[(k - i + 3) % 3]); return [0, 1].map((a) => 60 + (a ? 12 : 0) + 58 * q.reduce((t, v, k) => t + (v / N) * (a ? sin : cos)(TAU * k / 3 - PI / 2), 0)); }))); })()), ...[0, 1, 2].map(() => ({ of: [], seams: true }))],
    absent: [ink(...[[34, 34, 0], [86, 34, 1], [86, 86, 2], [34, 86, 3]].map(([x, y, q]) => sector(x, y, 22, PI / 2 + q * PI / 2, TAU + q * PI / 2)))],
    lantern: [ink(...many(4, (i) => c(60, 24 + i * 24, 12)), ...many(4, (i) => c(24, 24 + i * 24, 12)).slice(1, 3), ...many(4, (i) => c(96, 24 + i * 24, 12)).slice(1, 3), b(36, 36, 48, 48))],
    hinge: [ink(sector(60, 60, 48, PI, 1.5 * PI), sector(60, 60, 48, 0, PI / 2)), ink(...many(3, (i) => ({ d: `M60 ${n(12 + i * 16)}A${n(48 - i * 16)} ${n(48 - i * 16)} 0 0 1 ${n(108 - i * 16)} 60h-8A${n(40 - i * 16)} ${n(40 - i * 16)} 0 0 0 60 ${n(20 + i * 16)}z`, c: [60, 60, 48 - i * 16] })))],
    weir: [inside(b(14, 14, 92, 92), ...many(6, (i) => p([14 + i * 16 - 46, 60], [14 + i * 16, 14], [22 + i * 16, 14], [22 + i * 16 - 46, 60])), ...many(9, (i) => p([14 + i * 16 - 46, 60], [22 + i * 16 - 46, 60], [22 + i * 16, 106], [14 + i * 16, 106])))],
    post: [ink(b(14, 14, 20, 92), c(74, 46, 32)), cut(c(74, 46, 12)), ink(b(42, 86, 64, 20))],
  };
  marks.bar.length = 1;
  marks.bar[0].seam = 1.6;

  const known = (name) => marks[name] ?? (() => { throw new Error(`There is no mark called ${name}. There are: ${Object.keys(marks).join(', ')}`); })();
  const tag = (piece, more = '') => `<path d="${piece.d}"${piece.turn ? ` transform="rotate(${piece.turn.map(n).join(' ')})"` : ''}${more}/>`;
  // `id` keeps the cut-outs of one drawing apart from another's on the same page.
  function svg(name, { label, construction = false, id = name, size } = {}) {
    const layers = known(name), colors = { ink: 'var(--ok-content-primary)', ground: 'var(--ok-background-primary)' };
    const body = layers.map((l, i) => {
      const paint = colors[l.paint ?? 'ink'], clip = l.clip && `ok-${id}-${i}`, seam = l.seam ? ` stroke="${colors.ground}" stroke-width="${l.seam}"` : '';
      // Pieces of one layer cross as on a stencil: twice is not at all. Turned pieces stay apart.
      const inner = l.of.some((q) => q.turn) || l.seam ? l.of.map((q) => tag(q, ` fill="${paint}"${seam}`)).join('') : `<path d="${l.of.map((q) => q.d).join('')}" fill="${paint}" fill-rule="evenodd"/>`;
      return clip ? `<clipPath id="${clip}">${tag(l.clip)}</clipPath><g clip-path="url(#${clip})">${inner}</g>` : inner;
    }).join('');
    let made = '';
    if (construction) {
      const spot = 'fill="none" stroke="var(--ok-spot)" stroke-width="0.35"', seen = new Set(), add = (key, d, turn) => { if (!seen.has(key)) { seen.add(key); made += `<path d="${d}" ${spot}${turn ? ` transform="rotate(${turn.map(n).join(' ')})"` : ''}/>`; } };
      const xs = new Set([14, 60, 106]), ys = new Set([14, 60, 106]);
      for (const l of layers) for (const q of [...l.of, ...(l.clip ? [l.clip] : [])]) {
        if (q.c) { const [x, y, r] = q.c; add(`c${n(x)},${n(y)},${n(r)},${q.turn?.[0] ?? 0}`, c(x, y, r).d, q.turn); if (!q.turn) { made += `<path d="M${n(x - 1.6)} ${n(y)}h3.2M${n(x)} ${n(y - 1.6)}v3.2" ${spot}/>`; } }
        if (q.b && !q.turn && xs.size < 14) { const [x, y, w, h] = q.b; xs.add(x).add(x + w); ys.add(y).add(y + h); }
        if (q.p) for (let i = 0; i < q.p.length && q.p.length < 8; i++) { const a = q.p[i], z = q.p[(i + 1) % q.p.length], long = Math.hypot(z[0] - a[0], z[1] - a[1]), u = [(z[0] - a[0]) / long * 6, (z[1] - a[1]) / long * 6]; add(`p${n(a[0])},${n(a[1])},${n(z[0])},${n(z[1])},${q.turn?.[0] ?? 0}`, `M${n(a[0] - u[0])} ${n(a[1] - u[1])}L${n(z[0] + u[0])} ${n(z[1] + u[1])}`, q.turn); }
      }
      for (const x of xs) if (x >= 0 && x <= 120) made += `<path d="M${n(x)} 2V118" ${spot} stroke-dasharray="3 1 0.6 1"/>`;
      for (const y of ys) if (y >= 0 && y <= 120) made += `<path d="M2 ${n(y)}H118" ${spot} stroke-dasharray="3 1 0.6 1"/>`;
      made = `<g data-part="construction">${made}</g>`;
    }
    return `<svg viewBox="0 0 120 120"${size ? ` width="${size}" height="${size}"` : ''} ${label ? `role="img" aria-label="${label.replace(/[&<"]/g, '')}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg"><g data-part="mark">${body}</g>${made}</svg>`;
  }
  // How much of its square a mark blackens. Counted in a browser, from the drawing itself.
  async function weigh(name, size = 200) {
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size }), pen = canvas.getContext('2d', { willReadFrequently: true }), image = new Image();
    image.src = 'data:image/svg+xml,' + encodeURIComponent(svg(name, { size }).replaceAll('var(--ok-content-primary)', '#000').replaceAll('var(--ok-background-primary)', '#fff'));
    await image.decode();
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, size, size); pen.drawImage(image, 0, 0, size, size);
    const { data } = pen.getImageData(0, 0, size, size); let dark = 0;
    for (let i = 0; i < data.length; i += 4) dark += 255 - data[i];
    return dark / 255 / size / size;
  }
  void [sqrt, max, min];
  // On a canvas, in a square of 120.
  function paint(pen, name, colors) {
    const place = (q, act) => { pen.save(); if (q.turn) { const [by, x, y] = q.turn; pen.translate(x, y); pen.rotate((by * PI) / 180); pen.translate(-x, -y); } act(); pen.restore(); };
    for (const l of known(name)) {
      pen.save();
      if (l.clip) place(l.clip, () => 0), pen.clip(new Path2D(l.clip.d));
      pen.fillStyle = colors[l.paint ?? 'ink'];
      if (l.seam || l.of.some((q) => q.turn)) for (const q of l.of) place(q, () => { pen.fill(new Path2D(q.d)); if (l.seam) { pen.strokeStyle = colors.ground; pen.lineWidth = l.seam; pen.stroke(new Path2D(q.d)); } });
      else pen.fill(new Path2D(l.of.map((q) => q.d).join('')), 'evenodd');
      pen.restore();
    }
  }
  globalThis.OKMarks = { marks, svg, paint, weigh };
})();
