// OK notation: drawings with their measurements on them. A plate is a figure that was worked out,
// so every number on it is true of what is drawn, however unlikely the thing itself may be.
// Flat black, white, and one spot colour for whatever was measured or constructed.
(() => {
  const { PI, sin, cos, abs, min, max, hypot, round, sqrt, acos, atan2 } = Math;
  const TAU = 2 * PI, clamp = (v, a, b) => min(b, max(a, v)), mixed = (a, b, k) => a + (b - a) * k;
  const n1 = (n) => String(round(n * 10) / 10);
  const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // _a_ is a quantity, ~1 or ~{max} goes below the line, ^2 or ^{n + 1} above it.
  function words(text, where = 'html', size = 12) {
    let out = '', down = 0;
    for (const [, quantity, low, high, plain] of text.matchAll(/_([^_]+)_|~(\{[^}]+\}|.)|\^(\{[^}]+\}|.)|([^_~^]+)/g)) {
      const inner = escape((quantity ?? low ?? high ?? plain).replace(/^\{(.+)\}$/, '$1'));
      if (where === 'html') { out += quantity ? `<i>${inner}</i>` : low ? `<sub>${inner}</sub>` : high ? `<sup>${inner}</sup>` : inner; continue; }
      const to = low ? size * 0.24 : high ? -size * 0.36 : 0, move = to - down, dy = move ? ` dy="${n1(move)}"` : '';
      down = to;
      out += quantity ? `<tspan class="ok-var"${dy}>${inner}</tspan>` : low || high ? `<tspan${dy} font-size="${n1(size * 0.92 > 11 ? size * 0.92 : 11)}">${inner}</tspan>` : dy ? `<tspan${dy}>${inner}</tspan>` : inner;
    }
    return out;
  }

  /* The pen. Everything is in pixels. Lines are of five kinds, and a kind always means the same thing. */

  const LINES = {
    edge: 'stroke="var(--ok-content-primary)" stroke-width="1.5"',
    thin: 'stroke="var(--ok-content-primary)" stroke-width="0.75"',
    hidden: 'stroke="var(--ok-content-primary)" stroke-width="0.75" stroke-dasharray="4 3"',
    spot: 'stroke="var(--ok-spot)" stroke-width="1"',
    made: 'stroke="var(--ok-spot)" stroke-width="1" stroke-dasharray="9 3 1.5 3"', // drawn to find something else
  };
  const FILLS = { ink: 'var(--ok-content-primary)', ground: 'var(--ok-background-primary)', spot: 'var(--ok-spot)' };

  function pen(width, height) {
    const small = width < 480, size = small ? 12 : 13;
    let out = '';
    const say = (text) => { out += text; };
    const p = {
      width, height, small, size,
      get text() { return out; },
      part(name, draw) { say(`<g data-part="${name}">`); draw(); say('</g>'); },
      path(d, { fill, line, evenodd } = {}) { say(`<path d="${d}" fill="${fill ? FILLS[fill] : 'none'}"${evenodd ? ' fill-rule="evenodd"' : ''}${line ? ' ' + LINES[line] : ''}/>`); },
      shape(points, options) { p.path(points.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join('') + 'z', options); },
      line(a, b, line = 'thin') { p.path(`M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`, { line }); },
      circle(c, r, options) { p.path(ring(c, r), options); },
      label([x, y], text, { at = 'middle', on = 'ground', weight } = {}) {
        const set = (more) => `<text x="${n1(x)}" y="${n1(y + size * 0.35)}" text-anchor="${at}" font-size="${size}"${weight ? ' font-weight="700"' : ''} ${more}>${words(text, 'svg', size)}</text>`;
        // First a gap in whatever is behind, then the words.
        if (on === 'ground') say(set(`data-gap fill="none" stroke="${FILLS.ground}" stroke-width="5" stroke-linejoin="round"`));
        say(set(`fill="${on === 'ink' ? FILLS.ground : FILLS.ink}"`));
      },
      // A place, with its name set off in some direction.
      point(c, name, [dx, dy] = [0, -1]) { p.circle(c, 3.2, { fill: 'ground', line: 'spot' }); p.circle(c, 1, { fill: 'spot' }); if (name) p.label([c[0] + dx * 15, c[1] + dy * 15], name); },
      // How far it is from a to b, written beside it.
      measure(a, b, off, text, { side = 1 } = {}) {
        const d = hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, nx = -uy, ny = ux, s = Math.sign(off) || 1;
        const q = (c, k) => [c[0] + nx * k, c[1] + ny * k], A = q(a, off), B = q(b, off);
        if (off) { p.line(q(a, 5 * s), q(a, off + 5 * s), 'spot'); p.line(q(b, 5 * s), q(b, off + 5 * s), 'spot'); }
        p.line(A, B, 'spot');
        for (const c of [A, B]) p.line([c[0] - (ux + nx) * 3.5, c[1] - (uy + ny) * 3.5], [c[0] + (ux + nx) * 3.5, c[1] + (uy + ny) * 3.5], 'spot'); // a stroke, as on a building plan
        if (text) { const flat = abs(ux) > 0.8, mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; p.label(flat ? [mid[0], mid[1] + 13 * side * s] : [mid[0] + 9 * Math.sign(nx || 1) * side * s, mid[1] + 13 * ny * side * s], text, { at: flat ? 'middle' : nx * side * s > 0 ? 'start' : 'end' }); }
      },
      angle(c, r, from, to, text, out = 13) {
        const a = [c[0] + r * cos(from), c[1] + r * sin(from)], b = [c[0] + r * cos(to), c[1] + r * sin(to)];
        p.path(`M${n1(a[0])} ${n1(a[1])}A${n1(r)} ${n1(r)} 0 ${abs(to - from) > PI ? 1 : 0} ${to > from ? 1 : 0} ${n1(b[0])} ${n1(b[1])}`, { line: 'spot' });
        if (text) { const m = (from + to) / 2; p.label([c[0] + (r + out) * cos(m), c[1] + (r + out) * sin(m)], text); }
      },
      // Points at something and says what it is. The line runs out level before the words.
      note(to, at, text) {
        const way = at[0] >= to[0] ? 1 : -1, list = [text].flat();
        p.circle(to, 2, { fill: 'spot' });
        p.path(`M${n1(to[0])} ${n1(to[1])}L${n1(at[0])} ${n1(at[1])}l${10 * way} 0`, { line: 'spot' });
        list.forEach((each, i) => p.label([at[0] + 15 * way, at[1] + i * (size + 4)], each, { at: way > 0 ? 'start' : 'end' }));
      },
      arrow(a, b, line = 'spot') { const t = atan2(b[1] - a[1], b[0] - a[0]), s = 9; p.line(a, [b[0] - cos(t) * s, b[1] - sin(t) * s], line); p.shape([b, [b[0] - s * cos(t - 0.3), b[1] - s * sin(t - 0.3)], [b[0] - s * cos(t + 0.3), b[1] - s * sin(t + 0.3)]], { fill: line === 'spot' ? 'spot' : 'ink' }); },
      // One of the built arrangements, with its three flat tones. Gives back where a place in it is on the plate.
      built(name, [cx, cy], unit) {
        const model = globalThis.OKGeometry.arrangements[name].model, to = ([x, y]) => [cx + x * unit, cy + y * unit];
        for (const f of model.faces) p.face(f.corners.map(to), f.tone);
        return (q) => to(model.place(q));
      },
      face(corners, tone) {
        p.shape(corners, { fill: tone === 'right' ? 'ink' : 'ground' });
        if (tone === 'left') p.hatch(corners, small ? 4 : 5);
        p.shape(corners, { line: 'edge' });
      },
      hatch(corners, gap) {
        const ys = corners.map((c) => c[1]); let d = '';
        for (let y = Math.ceil(min(...ys) / gap) * gap + 0.01; y < max(...ys); y += gap) {
          const cuts = [];
          corners.forEach(([x1, y1], i) => { const [x2, y2] = corners[(i + 1) % corners.length]; if ((y1 <= y) !== (y2 <= y)) cuts.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)); });
          cuts.sort((a, b) => a - b);
          for (let i = 0; i + 1 < cuts.length; i += 2) d += `M${n1(cuts[i])} ${n1(y)}H${n1(cuts[i + 1])}`;
        }
        if (d) p.path(d, { line: 'thin' });
      },
    };
    return p;
  }
  const ring = ([x, y], r) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0z`;

  /* Plates. `values` are what a hand can move, `measure` is the arithmetic, `facts` is how it is said,
     `draw` puts it down and gives back where the grip is. `reach` turns a place on the plate into a value. */

  const lens = (d) => 2 * acos(d / 2) - (d / 2) * sqrt(4 - d * d); // what two circles of radius 1 share
  const EVEN = (() => { let a = 0.1, b = 1; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (3 * lens(m) > TAU) a = m; else b = m; } return a; })(); // where they share as much as they keep
  const profile = (y) => 0.25 * sin(PI * y) + 0.17 * sin(3 * PI * y);
  const bary = (n) => (a, b, c) => [0, 1, 2].map((i) => [cos(TAU * i / 3 - PI / 2), sin(TAU * i / 3 - PI / 2)]).reduce((s, q, i) => [s[0] + q[0] * [a, b, c][i] / n, s[1] + q[1] * [a, b, c][i] / n], [0, 0]);
  const C = cos(PI / 6);

  const plates = {
    embrace: {
      label: 'Two equal black circles that cross. Where they cross there is nothing. The distance between their centres, the radius and the angle are marked.',
      ratio: (w) => (w < 480 ? 1.02 : 0.66),
      values: { d: { value: EVEN, min: 0.06, max: 1.94, step: 0.01, name: 'Distance between the centres', still: [EVEN, 1] } },
      measure: ({ d }) => { const shared = lens(d); return { d, angle: acos(d / 2), shared, kept: TAU - 2 * shared, all: TAU - shared }; },
      facts: (m) => ({ d: m.d.toFixed(4), angle: `${(m.angle * 180 / PI).toFixed(2)}°`, shared: m.shared.toFixed(4), kept: m.kept.toFixed(4), all: m.all.toFixed(4), part: `${(100 * m.shared / m.all).toFixed(1)}%`, same: abs(m.shared - m.kept) < 0.002 ? '=' : m.shared > m.kept ? '>' : '<' }),
      draw(p, m) {
        const r = min(p.width / (p.small ? 4.25 : 4.9), p.height / (p.small ? 2.75 : 2.62)), cx = p.width / 2, cy = p.height * (p.small ? 0.47 : 0.475), O = [[cx - m.d * r / 2, cy], [cx + m.d * r / 2, cy]], up = r * sin(m.angle), P = [cx, cy - up], Q = [cx, cy + up];
        p.part('A', () => p.path(ring(O[0], r) + ring(O[1], r), { fill: 'ink', evenodd: true }));
        p.part('S', () => p.path(`M${n1(P[0])} ${n1(P[1])}A${n1(r)} ${n1(r)} 0 ${m.d < 0 ? 1 : 0} 1 ${n1(Q[0])} ${n1(Q[1])}A${n1(r)} ${n1(r)} 0 0 1 ${n1(P[0])} ${n1(P[1])}z`, { fill: 'ground' }));
        p.line([O[0][0] - r - 16, cy], [O[1][0] + r + 16, cy], 'made');
        p.line([cx, cy - up - 16], [cx, cy + up + 16], 'made');
        p.part('r', () => { p.line(O[0], P, 'spot'); p.line(O[1], P, 'spot'); });
        p.part('angle', () => p.angle(O[0], min(r * 0.2, 26), 0, -m.angle, m.d > 0.3 ? '_θ_' : '', 11));
        p.point(P, '_P_', [0, -1.25]); p.point(Q, '_Q_', [0, 1.25]);
        p.point(O[0], '_O_~1', [-1.2, 0.9]); p.point(O[1], '_O_~2', [1.2, 0.9]);
        const foot = cy + r;
        p.part('d', () => p.measure([O[0][0], cy], [O[1][0], cy], r + (p.small ? 30 : 22), '_d_'));
        p.measure([O[0][0] - r, cy], [O[1][0] + r, cy], r + (p.small ? 60 : 56), `2_r_ + _d_ = ${(2 + m.d).toFixed(3)} _r_`);
        if (!p.small) {
          p.note([cx + (1 - m.d / 2) * r * 0.45, cy - up * 0.42], [O[1][0] + r * 1.02, cy - r * 0.92], ['_S_, shared', 'and so absent']);
          p.note([O[0][0] - r * 0.86, cy + r * 0.2], [O[0][0] - r * 1.04, cy + r * 0.72], ['_K_~1, kept']);
          p.note([O[1][0] + r * 0.86, cy + r * 0.2], [O[1][0] + r * 1.04, cy + r * 0.72], ['_K_~2, kept']);
        }
        return { at: O[1], foot };
      },
      reach: (p, x) => { const r = min(p.width / (p.small ? 4.25 : 4.9), p.height / (p.small ? 2.75 : 2.62)); return { d: (2 * (x - p.width / 2)) / r }; },
    },

    tribar: {
      label: 'A triangle of three square bars, one white, one ruled, one black. Each bar meets the next at a right angle.',
      ratio: (w) => (w < 480 ? 1.02 : 0.74),
      values: { b: { value: 1, min: 0.55, max: 1.3, step: 0.01, name: 'Thickness of the bar', still: [1] } },
      measure: ({ b }) => ({ a: 9, b, c: 9 - 6 * b, turn: 270, over: 90 }),
      facts: (m) => ({ a: m.a.toFixed(2), b: m.b.toFixed(2), c: m.c.toFixed(2), turn: '270°', over: '90°' }),
      draw(p, m) {
        const n = 9, R = min(p.width / (p.small ? 2.35 : 2.6), p.height / 1.86), cx = p.width / 2, cy = p.height * 0.585, at = bary(n), to = (a, b, c) => { const [x, y] = at(a, b, c); return [cx + x * R, cy + y * R]; }, b = m.b;
        const side = [[n - b, 0, b], [n - b, b, 0], [b, n - b, 0], [b, 2 * b, n - 3 * b], [2 * b, 2 * b, n - 4 * b], [2 * b, n - 3 * b, b]];
        const [T, X, Y] = [to(n, 0, 0), to(0, n, 0), to(0, 0, n)];
        p.shape([T, X, Y], { line: 'made' });
        ['top', 'left', 'right'].forEach((tone, i) => p.part('bar' + (i + 1), () => p.face(side.map((s) => to(...[0, 1, 2].map((k) => s[(k - i + 3) % 3]))), tone)));
        p.part('angle', () => [[T, X, Y, [1.2, -0.1], 'start'], [X, Y, T, [0.2, -1.6], 'middle'], [Y, T, X, [-0.2, -1.6], 'middle']].forEach(([c, u, v], i) => {
          const q = (d, k) => { const l = hypot(d[0] - c[0], d[1] - c[1]); return [(d[0] - c[0]) / l * k, (d[1] - c[1]) / l * k]; }, e = q(u, 15), f = q(v, 15), g = [c[0] - (e[0] + f[0]) * 0.9, c[1] - (e[1] + f[1]) * 0.9];
          p.path(`M${n1(c[0] + e[0])} ${n1(c[1] + e[1])}L${n1(c[0] + e[0] + f[0])} ${n1(c[1] + e[1] + f[1])}L${n1(c[0] + f[0])} ${n1(c[1] + f[1])}`, { line: 'spot' });
          p.label(i === 0 ? [c[0] + 12, c[1] - 6] : [g[0] * (i ? 1 : 1), c[1] + (i ? -20 : 0)], `_${'ABC'[i]}_ = 90°`, { at: ['start', 'middle', 'middle'][i] });
        }));
        p.part('a', () => p.measure(Y, X, 24, `_a_ = ${m.a.toFixed(2)}`));
        const h = [to(n - 4 * b, 2 * b, 2 * b), to(2 * b, n - 4 * b, 2 * b), to(2 * b, 2 * b, n - 4 * b)];
        if (hypot(h[1][0] - h[2][0], h[1][1] - h[2][1]) > 74) p.part('c', () => p.measure(h[2], h[1], -14, `_c_ = ${m.c.toFixed(2)}`));
        if (!p.small) p.part('b', () => { const u = to(n * 0.62, 0, n * 0.38), v = to(n * 0.62 - b, b, n * 0.38); p.note([(u[0] * 0.5 + v[0] * 0.5), (u[1] + v[1]) / 2], [cx - R * 0.72, cy - R * 0.52], [`_b_ = ${m.b.toFixed(2)}`]); });
        return { at: h[0] };
      },
      reach: (p, x, y) => { const R = min(p.width / (p.small ? 2.35 : 2.6), p.height / 1.86), up = (p.height * 0.585 - y) / R; return { b: (9 * (1 - up)) / 6 }; }, // the top of the hole
    },

    ascent: {
      label: 'A square of fourteen steps, each higher than the last. The fourteenth leads up to the first.',
      ratio: (w) => (w < 480 ? 0.92 : 0.68),
      values: { k: { value: 9, min: 0, max: 42, step: 1, name: 'Steps climbed' } },
      measure: ({ k }) => ({ k, steps: 14, rise: 2 / 14, gain: 2, climbed: (k * 2) / 14, circuits: Math.floor(k / 14), on: (round(k) % 14) + 1 }),
      facts: (m) => ({ k: String(m.k), steps: '14', rise: m.rise.toFixed(4), gain: m.gain.toFixed(4), climbed: m.climbed.toFixed(4), circuits: String(m.circuits), on: String(m.on), above: '0.0000' }),
      draw(p, m) {
        const unit = min(p.width / (p.small ? 2.1 : 2.75), p.height / 1.62), mid = [p.width / 2, p.height * 0.52], put = p.built('endless', mid, unit), sides = [[-1, 0, 3], [0, -1, 2], [1, 0, 5], [0, 1, 4]], at = [];
        let x = 0, y = 0, n = 0;
        for (const [dx, dy, count] of sides) for (let i = 0; i < count; i++) { at.push([x + 0.5, y + 0.5, n * m.rise]); x += dx; y += dy; n++; }
        const now = at[m.on - 1];
        p.part('steps', () => at.forEach((q, i) => { if (i !== m.on - 1) p.label(put(q), String(i + 1), { on: 'none' }); }));
        const c = put(now); p.part('k', () => { p.circle(c, p.small ? 9 : 11, { fill: 'spot' }); p.label(c, String(m.on), { on: 'ink' }); });
        if (!p.small) {
          const [e, f] = [put([0, 1, -1.5]), put([1, 1, -1.5])];
          p.part('h', () => { const s = put([-2, 1, 3 * m.rise]), t = put([-2, 1, 2 * m.rise]); p.note([s[0], (s[1] + t[1]) / 2], [mid[0] - unit * 0.98, mid[1] + unit * 0.5], [`_h_ = ${m.rise.toFixed(4)} _u_`]); });
          p.part('join', () => p.note(put([1, 0.5, 0.02]), [mid[0] + unit * 0.42, mid[1] + unit * 0.62], ['14 leads up to 1,', '1 leads up to 2']));
          p.part('u', () => p.measure(e, f, 20, '_u_ = 1', { side: 1 }));
        }
        return { at: c };
      },
      reach: (p, x, y, v) => { // the nearest step, the short way round
        const unit = min(p.width / (p.small ? 2.1 : 2.75), p.height / 1.62), path = globalThis.OKGeometry.arrangements.endless.model.path, near = path.map(([a, b]) => hypot(p.width / 2 + a * unit - x, p.height * 0.52 + b * unit - y)), i = near.indexOf(min(...near)), way = ((i - (v.k % 14) + 21) % 14) - 7;
        return { k: v.k + way };
      },
    },

    column: {
      label: 'Black columns with white gaps between them. Turned upside down, a gap is a column.',
      ratio: (w) => (w < 480 ? 1.05 : 0.6),
      values: { y: { value: 0.32, min: -0.98, max: 0.98, step: 0.02, name: 'Height of the section' } },
      measure: ({ y }) => ({ y, solid: 0.5 + profile(y), gap: 0.5 - profile(y) }),
      facts: (m) => ({ y: (1 - m.y).toFixed(2), solid: m.solid.toFixed(3), gap: m.gap.toFixed(3), sum: '1.000' }),
      draw(p, m) {
        const count = p.small ? 3 : 5, top = 34, tall = p.height - top - 62, left = p.small ? 26 : 64, wide = p.width - left - (p.small ? 26 : 150), w = wide / count, Y = (y) => top + ((y + 1) / 2) * tall, half = (y) => (0.25 + profile(y) / 2) * w;
        const ys = Array.from({ length: 101 }, (_, i) => -1 + i / 50), X = (i) => left + (i + 0.5) * w;
        p.part('column', () => { for (let i = 0; i < count; i++) p.shape([...ys.map((y) => [X(i) + half(y), Y(y)]), ...ys.toReversed().map((y) => [X(i) - half(y), Y(y)])], { fill: 'ink' }); });
        for (let i = 0; i < count; i++) p.line([X(i), top - 12], [X(i), top + tall + 12], 'made');
        const h = half(m.y), y = Y(m.y), i = p.small ? 0 : 1;
        p.line([left - (p.small ? 14 : 30), y], [left + wide + (p.small ? 0 : 24), y], 'spot');
        p.point([X(i) - h, y]); p.point([X(i) + h, y]); p.point([X(i + 1) - h, y]);
        const base = top + tall;
        for (const x of [X(i) - h, X(i) + h, X(i + 1) - h]) p.line([x, y], [x, base + 26], 'spot');
        p.part('solid', () => p.measure([X(i) - h, base], [X(i) + h, base], 22, p.small ? '_s_' : m.solid.toFixed(3)));
        p.part('gap', () => p.measure([X(i) + h, base], [X(i + 1) - h, base], 22, p.small ? '_g_' : m.gap.toFixed(3)));
        if (!p.small) { p.label([left + wide + 30, y], '_s_ + _g_ = 1.000', { at: 'start' }); p.label([X(3), top - 22], '_K_'); p.label([X(3.5), top - 22], '_K_′'); }
        return { at: [left + wide - (p.small ? 0 : w * 0) + (p.small ? 8 : 12), y] };
      },
      reach: (p, x, y) => ({ y: ((y - 34) / (p.height - 96)) * 2 - 1 }),
    },

    gravity: {
      label: 'A room whose floor, left wall and right wall each carry a flight of steps. Three arrows show which way is down for each. Beside it the arrows are laid end to end and close.',
      ratio: (w) => (w < 480 ? 1.58 : 0.62),
      values: {},
      measure: () => { const g = [[0, 1], [C, -0.5], [-C, -0.5]]; return { g, sum: g.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]) }; },
      facts: () => ({ sum: '0' }),
      draw(p, m) {
        const unit = p.small ? p.width / 2.05 : min(p.width / 3.6, p.height / 2.02), mid = p.small ? [p.width / 2, unit * 1.02] : [p.width * 0.35, p.height * 0.5];
        const put = p.built('relative', mid, unit), o = p.small ? [p.width * 0.5, unit * 2.62] : [p.width * 0.8, p.height * 0.5], s = p.small ? 82 : min(130, p.width * 0.12);
        const feet = [put([6, 2.4, 0]), put([2.4, 0, 6]), put([0, 6, 2.4])];
        p.part('g', () => feet.forEach((f, i) => { const g = m.g[i], from = [f[0] - g[0] * unit * 0.34, f[1] - g[1] * unit * 0.34]; p.circle(from, 13, { fill: 'ground' }); p.arrow(from, f); p.label(from, `_g_~${i + 1}`); }));
        const t = [[-0.5 * C, -0.5], [-0.5 * C, 0.5], [0.5 * C, 0]].map(([x, y]) => [o[0] + x * s * 1, o[1] + y * s]);
        p.part('sum', () => { for (let i = 0; i < 3; i++) p.arrow(t[i], t[(i + 1) % 3]); p.label([t[0][0] - 14, o[1]], '_g_~1', { at: 'end' }); p.label([o[0] + s * 0.12, o[1] + s * 0.45], '_g_~2', { at: 'start' }); p.label([o[0] + s * 0.12, o[1] - s * 0.45], '_g_~3', { at: 'start' }); p.label([o[0], o[1] + s * 0.5 + 30], '_g_~1 + _g_~2 + _g_~3 = 0'); });
        return {};
      },
    },

    cube: {
      label: 'The frame of a cube. At one crossing the near edge passes in front of the far one. At the other the far edge passes in front of the near one.',
      ratio: (w) => (w < 480 ? 1.08 : 0.7),
      values: {},
      measure: () => ({}), facts: () => ({}),
      draw(p) {
        const unit = min(p.width / (p.small ? 2.2 : 3.4), p.height / 2.16), mid = [p.width / 2, p.height / 2], put = p.built('cube', mid, unit), P = put([4.62, 0.31, 0.31 + 4]), w = 0.62, q = put([w, w, 4.0]), low = put([w, w, 1.2]);
        void P;
        p.part('P', () => { p.circle(q, unit * 0.2, { line: 'spot' }); p.circle(low, unit * 0.2, { line: 'spot' }); });
        if (p.small) { p.label([q[0] + unit * 0.3, q[1]], '_P_', { at: 'start' }); p.label([low[0] + unit * 0.3, low[1]], '_Q_', { at: 'start' }); }
        else { p.note([q[0] + unit * 0.2, q[1]], [mid[0] + unit * 1.0, mid[1] - unit * 0.74], ['_P_, the far corner,', 'which is in front']); p.note([low[0] - unit * 0.2, low[1]], [mid[0] - unit * 1.0, mid[1] + unit * 0.74], ['_Q_, the near corner,', 'which is behind it']); }
        return {};
      },
    },
  };

  const known = (name) => plates[name] ?? (() => { throw new Error(`There is no plate called ${name}. There are: ${Object.keys(plates).join(', ')}`); })();
  const start = (def, values = {}) => Object.fromEntries(Object.entries(def.values).map(([k, v]) => [k, clamp(values[k] ?? v.value, v.min, v.max)]));
  const measure = (name, values) => known(name).measure(start(known(name), values));
  const facts = (name, values) => known(name).facts(measure(name, values));
  function lay(name, { width = 720, values } = {}) {
    const def = known(name), v = start(def, values), height = round(width * def.ratio(width)), p = pen(width, height), more = def.draw(p, def.measure(v)) ?? {};
    return { ...more, v, p, svg: `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(def.label)}" xmlns="http://www.w3.org/2000/svg">${p.text}</svg>` };
  }
  const svg = (name, options) => lay(name, options).svg;

  // On a page: drawn again for the width it has, so that its words never shrink. If something in it can
  // be moved there is a grip, and everything on the page that quotes a number from it keeps up.
  function mount(el, { show = el.dataset.show, values } = {}) {
    const def = known(show), [key] = Object.keys(def.values), about = def.values[key], id = el.id;
    let v = start(def, values ?? Object.fromEntries(Object.keys(def.values).filter((k) => el.dataset[k]).map((k) => [k, +el.dataset[k]]))), laid, wide = 0;
    const stage = document.createElement('div');
    el.replaceChildren(stage);
    let grip;
    if (key) {
      grip = Object.assign(document.createElement('input'), { type: 'range', min: about.min, max: about.max, step: 'any', className: 'ok-plate__grip' });
      grip.setAttribute('aria-label', about.name);
      el.append(grip);
    }
    const tell = () => {
      const said = def.facts(def.measure(v));
      for (const out of document.querySelectorAll(`[data-fact^="${id}."]`)) { const text = said[out.dataset.fact.slice(id.length + 1)]; if (text !== undefined && out.textContent !== text) out.textContent = text; }
      if (grip) { grip.value = v[key]; grip.setAttribute('aria-valuetext', said[key]); }
    };
    const draw = () => {
      if (!wide) return;
      laid = lay(show, { width: wide, values: v });
      stage.innerHTML = laid.svg;
      if (grip && laid.at) grip.style.translate = `${laid.at[0] - 22}px ${laid.at[1] - 22}px`;
      tell();
      if (el.dataset.lit) light(el.dataset.lit, true);
    };
    const set = (to, soft) => {
      let next = clamp(to, about.min, about.max);
      if (about.step === 1) next = round(next);
      const rest = soft && about.still?.find((s) => abs(s - next) < (about.max - about.min) * 0.008); // it settles where something is exactly so
      if (rest !== undefined && rest !== false) next = rest;
      if (next === v[key]) return;
      v = { ...v, [key]: next };
      draw();
      el.dispatchEvent(new CustomEvent('ok-plate', { bubbles: true, detail: { values: v, facts: def.facts(def.measure(v)) } }));
    };
    const light = (part, on) => { if (on) el.dataset.lit = part; else delete el.dataset.lit; for (const g of stage.querySelectorAll('[data-part]')) g.toggleAttribute('data-lit', on && part.split(' ').includes(g.dataset.part)); };
    if (grip) {
      grip.addEventListener('keydown', (e) => { const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (way) { e.preventDefault(); set(v[key] + way * about.step * (e.shiftKey ? 10 : 1)); } });
      grip.addEventListener('input', () => set(+grip.value));
      grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.focus({ focusVisible: false }); grip.setPointerCapture(e.pointerId); el.dataset.held = ''; });
      grip.addEventListener('pointermove', (e) => { if (!('held' in el.dataset)) return; const r = stage.getBoundingClientRect(); set(def.reach(laid.p, e.clientX - r.left, e.clientY - r.top, v)[key], true); });
      for (const type of ['pointerup', 'pointercancel']) grip.addEventListener(type, () => delete el.dataset.held);
    }
    for (const type of ['pointerover', 'focusin', 'pointerout', 'focusout']) document.addEventListener(type, function on(e) { if (!el.isConnected) return document.removeEventListener(type, on); const word = e.target.closest?.('[data-part]'); if (word && !el.contains(word) && word.dataset.part.startsWith(id + '.')) light(word.dataset.part.slice(id.length + 1), /over|in$/.test(type)); });
    new ResizeObserver(() => { const w = round(el.clientWidth); if (w && w !== wide) { wide = w; draw(); } }).observe(el);
    wide = round(el.clientWidth);
    draw();
    return (el.okPlate = { set: (to) => set(to), get values() { return v; }, draw });
  }

  globalThis.OKNotation = { words, plates, measure, facts, svg, mount, pen };
})();
