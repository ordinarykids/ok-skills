// OK forms: anything, made of the same 4,608 dots. Load after ok.dots.js.
// Describe a subject as a few solids. The dots are shared between them by area, laid in even rows,
// weighted by depth and fitted to the frame. Going from one form to another moves every dot.
(() => {
  const OKDots = globalThis.OKDots;
  if (!OKDots) throw new Error('Load ok.dots.js before ok.forms.js');
  const { sin, cos, abs, min, max, round, sqrt, hypot, PI } = Math;
  const TAU = 2 * PI;
  const LOOP = 240;
  const COUNT = 4608; // the same as the studies, so any form can become any study
  const clamp = (x) => min(1, max(0, x));
  const ease = (x) => ((x = clamp(x)), x * x * x * (10 - 15 * x + 6 * x * x));
  const unit = ([x, y, z]) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Rotation about x, then y, then z. Columns first.
  function turned(x, y, z) {
    const [a, b, c, d, e, f] = [cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)];
    return [e * c, e * d * b - f * a, e * d * a + f * b, f * c, f * d * b + e * a, f * d * a - e * b, -d, c * b, c * a];
  }

  // A smooth line through a few points.
  const curve = (points) => Array.from({ length: 24 * (points.length - 1) + 1 }, (_, n) => {
    const i = min(points.length - 2, Math.floor(n / 24)), t = n / 24 - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[min(points.length - 1, max(0, i + k))]);
    return [0, 1, 2].map((k) => { const [p, q, r, s] = [a[k] ?? 0, b[k] ?? 0, c[k] ?? 0, d[k] ?? 0]; return 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t); });
  });
  // Walks a path at an even pace, whatever pace it was described at.
  function trace(path, smooth) {
    const raw = typeof path === 'function' ? Array.from({ length: 481 }, (_, i) => path(i / 480)) : smooth && path.length > 2 ? curve(path) : path;
    const at = [0];
    for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], (raw[i][2] ?? 0) - (raw[i - 1][2] ?? 0)));
    const length = at.at(-1);
    const point = (s) => {
      const d = clamp(s) * length;
      let [lo, hi] = [0, raw.length - 1];
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= d) lo = m; else hi = m; }
      const k = at[hi] > at[lo] ? (d - at[lo]) / (at[hi] - at[lo]) : 0;
      return [0, 1, 2].map((c) => (raw[lo][c] ?? 0) + ((raw[hi][c] ?? 0) - (raw[lo][c] ?? 0)) * k);
    };
    return { length, point };
  }

  // Shares `total` between rows in proportion to their size, with nothing lost to rounding.
  function share(sizes, total) {
    const all = sizes.reduce((a, b) => a + b, 0);
    let [run, given] = [0, 0];
    return sizes.map((size) => { run += size; const upTo = round((run / all) * total); const n = upTo - given; given = upTo; return n; });
  }

  // A solid is a surface area and a way to lay n dots on it. Each dot is
  // [x, y, z, how far along 0..1, how far around or across 0..1, row, column, and the way it faces, if it has an outside].
  const common = (area, lay, { at = [0, 0, 0], turn = [0, 0, 0], spin = [0, 0, 0], weight = 1, back = 1, tone = 0, name, size, share: portion = 1 } = {}, exact) => ({ area: area * portion, lay, at, turn, spin, weight, back, tone, name, size, ...exact }); // exact: { count, gap }, for a solid that says how many dots it has
  const laid = ([x, y, z, ...facing], s, u, row, column) => [x, y, z, s, u, row, column, ...facing];
  // Rows and columns with square gaps. A few dots may be left over; they are hidden, not lost.
  function grid(n, length, breadth, wrap, place) {
    const cols = max(wrap ? 5 : 2, round(sqrt((n * breadth) / length))), rows = max(2, Math.floor(n / cols));
    const out = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols && out.length < n; j++) {
      const [u, v] = [i / (rows - 1), wrap ? j / cols : j / (cols - 1)];
      out.push(laid(place(u, v, i, rows), u, v, i, j));
    }
    return out;
  }

  function tube({ path, radius = 10, flat = 1, closed = false, smooth, ...rest }) {
    const line = trace(path, smooth);
    const r = typeof radius === 'function' ? radius : () => radius;
    const mean = Array.from({ length: 21 }, (_, i) => r(i / 20)).reduce((a, b) => a + b, 0) / 21;
    const around = TAU * mean * ((1 + abs(flat)) / 2);
    return common(line.length * around, (n) => {
      let side, last, frame;
      return grid(n, line.length, around, true, (u, v, i, rows) => {
        const s = closed ? i / rows : u;
        if (last !== i) {
          last = i;
          const e = 0.002, wrap = (x) => (closed ? (x + 1) % 1 : clamp(x));
          const [a, b] = [line.point(wrap(s - e)), line.point(wrap(s + e))];
          const ahead = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
          side ??= abs(ahead[2]) > 0.95 ? [1, 0, 0] : cross(ahead, [0, 0, 1]);
          const slip = dot(side, ahead);
          side = unit([side[0] - ahead[0] * slip, side[1] - ahead[1] * slip, side[2] - ahead[2] * slip]);
          frame = [line.point(s), side, cross(side, ahead), r(s)];
        }
        const [p, across, up, size] = frame, [c, d] = [cos(v * TAU) * size, sin(v * TAU) * size * flat];
        return [...[0, 1, 2].map((k) => p[k] + across[k] * c + up[k] * d), ...[0, 1, 2].map((k) => across[k] * cos(v * TAU) + up[k] * sin(v * TAU))];
      });
    }, rest);
  }
  const ring = ({ radius = 100, tube: thick = 20, from = 0, to = 360, ...rest }) => {
    const [a, b] = [(from * PI) / 180, (to * PI) / 180];
    return tube({ path: (s) => [radius * cos(a + (b - a) * s), radius * sin(a + (b - a) * s), 0], radius: thick, closed: abs(to - from) >= 360, ...rest });
  };
  function ribbon({ path, width = 80, across = [0, 0, 1], smooth, ...rest }) {
    const line = trace(path, smooth), side = unit(across);
    return common(line.length * width, (n) => grid(n, line.length, width, false, (u, v) => line.point(u).map((p, k) => p + side[k] * (v - 0.5) * width)), rest);
  }
  const sheet = ({ width = 600, height = 300, lift = () => 0, ...rest }) =>
    common(width * height, (n) => grid(n, height, width, false, (u, v) => { const [x, y] = [(v - 0.5) * width, (u - 0.5) * height]; return [x, y, lift(x, y)]; }), rest);

  // One row of dots: a rail, an orbit, a horizon.
  function line({ path, smooth, closed = false, gap = 8, ...rest }) {
    const along = trace(path, smooth);
    return common(0, (n) => Array.from({ length: n }, (_, i) => { const s = i / (closed ? n : max(1, n - 1)); return laid(along.point(s), s, 0, i, 0); }), rest, { gap, count: max(2, round(along.length / gap) + (closed ? 0 : 1)) });
  }
  // Dots at exact places, one for each.
  const cloud = ({ points, gap = 8, ...rest }) =>
    common(0, () => points.map(([x, y, z = 0], i) => laid([x, y, z], i / max(1, points.length - 1), 0, i, 0)), rest, { gap, count: points.length });

  // Rings of dots, each holding as many as its size allows.
  function rings(n, count, size, place) {
    const out = [];
    share(Array.from({ length: count }, (_, i) => max(0.001, size(count > 1 ? i / (count - 1) : 0))), n).forEach((k, i) => {
      const s = count > 1 ? i / (count - 1) : 0;
      for (let j = 0; j < k; j++) out.push(laid(place(s, j / k), s, j / k, i, j));
    });
    return out;
  }
  function disc({ outer = 200, inner = 0, edge, ...rest }) {
    const area = PI * (outer * outer - inner * inner);
    return common(area, (n) => {
      const count = max(1, round((outer - inner) / sqrt(area / n)));
      const from = max(inner, (outer - inner) / count / 2);
      const size = (s) => from + (outer - from) * s;
      return rings(n, count, size, (s, v) => {
        const r = size(s) + (edge ? ease((size(s) - outer * 0.84) / (outer * 0.16)) * edge(v * TAU) : 0);
        return [r * cos(v * TAU), r * sin(v * TAU), 0];
      });
    }, rest);
  }
  // A profile turned about the upright axis, like a pot on a wheel. Points are [y, radius], top first.
  function lathe({ profile, section, twist = 0, smooth, ...rest }) {
    const line = trace(profile.map(([y, r]) => [r, y, 0]), smooth);
    const wind = typeof twist === 'function' ? twist : (s) => twist * s;
    const steps = Array.from({ length: 100 }, (_, i) => line.point((i + 0.5) / 100)[0]);
    const around = TAU * (steps.reduce((a, b) => a + b, 0) / 100);
    const place = (s, v) => {
      const [r, y] = line.point(s).map((n, c) => (c ? n : max(0, n))), a = v * TAU, R = r * (section ? section(a, s) : 1), turn = a + wind(s) * TAU;
      const [a1, b1] = [line.point(s - 0.01), line.point(s + 0.01)], slope = hypot(b1[0] - a1[0], b1[1] - a1[1]) || 1;
      const [out, up] = [(b1[1] - a1[1]) / slope, (a1[0] - b1[0]) / slope];
      return [R * cos(turn), y, R * sin(turn), out * cos(turn), up, out * sin(turn)];
    };
    return common(line.length * around, (n) => {
      if (section || twist) return grid(n, line.length, around, true, place); // rows that follow the twist
      const count = max(2, round(line.length / sqrt((line.length * around) / n)));
      return rings(n, count, (s) => line.point(s)[0], place);
    }, rest);
  }
  const ball = ({ radius = 100, squash = 1, ...rest }) =>
    lathe({ profile: Array.from({ length: 41 }, (_, i) => [-radius * squash * cos((i / 40) * PI), radius * sin((i / 40) * PI)]), ...rest });
  function block({ width = 100, height = 100, depth = 40, ...rest }) {
    const [w, h, d] = [width / 2, height / 2, depth / 2];
    const faces = [
      [width, height, (a, b) => [a, b, d], [0, 0, 1]], [width, height, (a, b) => [-a, b, -d], [0, 0, -1]],
      [depth, height, (a, b) => [w, b, -a], [1, 0, 0]], [depth, height, (a, b) => [-w, b, a], [-1, 0, 0]],
      [width, depth, (a, b) => [a, -h, b], [0, -1, 0]], [width, depth, (a, b) => [a, h, -b], [0, 1, 0]],
    ];
    const areas = faces.map(([a, b]) => a * b);
    return common(areas.reduce((a, b) => a + b, 0), (n) =>
      share(areas, n).flatMap((k, f) => { const [a, b, to, facing] = faces[f]; return k ? grid(k, b, a, false, (u, v) => [...to((v - 0.5) * a, (u - 0.5) * b), ...facing]) : []; }), rest);
  }

  const engine = OKDots.engine();
  const SPAN = [400, 335]; // half the width and height of the largest form
  const FAINT = 0.03, SLICES = 24; // a weight this small is nothing
  const EDGE = 50; // room around it, for dots that travel in an arc
  const STUDY = { 'open-dot': 1.24, figure: 1, sheets: 0.86, passage: 0.86 };

  function form(from, count = COUNT) {
    if (typeof from === 'string') {
      if (!Object.hasOwn(OKDots.studies, from)) throw new Error(`Unknown study: ${from}. Choose ${Object.keys(OKDots.studies).join(', ')}.`);
      const k = STUDY[from];
      const points = (frame, lean = [0, 0]) => engine.points(from, frame, lean[0]).map(([x, y, r]) => [x * k, y * k, r * k, 0]);
      // A study is already flat, so a camera can turn it like a picture but not go into it.
      const view = (frame, { yaw = 0, pitch = 0, roll = 0, at: [ax, ay, az = 0] = [0, 0, 0] } = {}) => {
        const m = turned(-pitch * (PI / 180), yaw * (PI / 180), roll * (PI / 180));
        const flat = engine.points(from, frame).map(([x, y, r]) => { const [a, b] = [x - ax, y - ay]; return [m[0] * a + m[1] * b - m[2] * az, m[3] * a + m[4] * b - m[5] * az, m[6] * a + m[7] * b - m[8] * az, r, 0]; });
        return count === COUNT ? flat : Array.from({ length: count }, (_, i) => flat[i] ?? [...flat[i % COUNT].slice(0, 3), 0, 0]);
      };
      return { still: OKDots.studies[from].still, extent: () => SPAN, fit: k, grow: 1, points, view, spot: ([x, y]) => [x, y, 0] };
    }
    const { parts, hold = {}, move, fit: fitted = true, dots: used = count } = from ?? {};
    if (!Array.isArray(parts) || !parts.length) throw new Error('A form needs parts: a list of one or more solids.');
    const total = parts.reduce((a, p) => a + p.area, 0), fixed = parts.reduce((a, p) => a + (p.count ?? 0), 0), open = parts.some((p) => p.count === undefined);
    if (!(total > 0) && (open || !fixed)) throw new Error('A form has no size. Give its solids a width, a radius or a path with length.');
    if (!Number.isInteger(used) || used < 1 || used > count) throw new Error(`dots is a whole number from 1 to ${count}.`);
    if (fixed + (open ? 1 : 0) > used) throw new Error(`Its clouds and lines need ${fixed} dots, and there are ${used} for the whole form. Give the film more dots, or use fewer places.`);
    // Clouds and lines have as many dots as they ask for. The rest are shared between the other solids, by size.
    const shares = share(parts.map((p) => p.area || (open ? 0 : 1)), count - fixed).map((n, k) => n + (parts[k].count ?? 0));
    const first = shares.map((_, k) => shares.slice(0, k).reduce((a, b) => a + b, 0)), held = [];
    const dots = [], spare = {}; // spare: dots the shape has no place for
    shares.forEach((n, k) => {
      const part = parts[k];
      if (part.spin.some((turns) => !Number.isInteger(turns))) throw new Error('spin is in whole turns, so that the loop closes.');
      const all = part.lay(part.count ?? max(1, round((n * (used - fixed)) / (count - fixed)))); // the rest wait, unseen, on top of these
      held[k] = all.length;
      for (let i = 0; i < n; i++) {
        const [x, y, z, s, u, row, column, ...facing] = all[i] ?? all[i % all.length];
        if (!all[i]) spare[dots.length] = true;
        dots.push([x, y, z, all[i] ? (typeof part.weight === 'function' ? part.weight(s, u, row, column) : part.weight) : 0, k, part.back < 1 && facing.length ? facing : undefined, typeof part.tone === 'function' ? part.tone(s, u, row, column) : part.tone]);
      }
    });
    const rest = parts.map((p) => turned(...p.turn.map((d) => (d * PI) / 180)));

    // Where every dot is in the subject's own space.
    function space(t, act = { k: 0, f: 0, beat: 0, frame: 0 }) {
      const told = move && parts.map((p, part) => ({ ...act, part, name: p.name }));
      const spun = parts.map((p) => (p.spin.some(Boolean) ? turned(...p.spin.map((turns) => turns * t)) : null));
      const by = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
      return dots.map(([x, y, z, w, k, facing, tone], i) => {
        const [s, m, at] = [spun[k], rest[k], parts[k].at];
        const place = by(m, s ? by(s, [x, y, z]) : [x, y, z]);
        const p = [place[0] + at[0], place[1] + at[1], place[2] + at[2], w];
        if (move) told[k].n = (i - first[k]) % held[k]; // which of its solid's dots this is
        const q = move ? move(p, t, i, told[k]) : p;
        return [q[0], q[1], q[2], i in spare ? 0 : q[3] ?? w, facing && by(m, s ? by(s, facing) : facing), parts[k].back, q[4] ?? tone, k];
      });
    }
    // Find the middle and the reach once, over the whole loop.
    const looks = Array.from({ length: 8 }, (_, i) => space((i / 8) * TAU, { k: i / 7, f: i * 15, beat: (i * 15) / 18, frame: i * 15 }));
    for (const look of looks) look.forEach((p, i) => {
      if (!p.slice(0, 4).every(Number.isFinite)) throw new Error(`${parts[dots[i][4]].name ?? `part ${dots[i][4] + 1}`}: move gave ${p.slice(0, 4).map((n) => (Number.isFinite(n) ? round(n) : n)).join(', ')}. It gives back [x, y, z] or [x, y, z, weight, tone], all numbers.`);
    });
    const ends = [0, 1, 2].map((c) => { let [a, b] = [Infinity, -Infinity]; for (const l of looks) for (const p of l) { a = min(a, p[c]); b = max(b, p[c]); } return [a, b]; });
    const middle = fitted ? ends.map(([a, b]) => (a + b) / 2) : [0, 0, 0];
    let reach = 0;
    for (const l of looks) for (const p of l) reach = max(reach, hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]));
    const grow = fitted ? 380 / reach : 1;

    const { roll = 0, yaw = fitted ? 28 : 0, pitch = fitted ? -14 : 0, swing = fitted ? 16 : 0, size = 1 } = hold; // a scene starts square on
    const rad = PI / 180;
    // Where every dot is from where the camera stands: right, down, and towards it. Nothing is smaller for being far yet.
    function stand(places, A, B, C, at, eye) {
      const [ca, sa, cb, sb, cr, sr] = [cos(A), sin(A), cos(B), sin(B), cos(C), sin(C)];
      return places.map(([px, py, pz, w, facing, back, tone, k]) => {
        const [x, y, z] = [(px - middle[0]) * grow - at[0], (py - middle[1]) * grow - at[1], (pz - middle[2]) * grow - at[2]];
        const X = x * ca + z * sa, Z = z * ca - x * sa, Y = y * cb - Z * sb, D = Z * cb + y * sb;
        let show = 1;
        if (facing) { // how far this dot is turned towards the eye
          const [a, b, c] = facing, f = c * ca - a * sa;
          const towards = ((a * ca + c * sa) * -X + (b * cb - f * sb) * -Y + (f * cb + b * sb) * (eye - D)) / hypot(X, Y, eye - D);
          show = back + (1 - back) * clamp(0.5 + towards / 0.08);
        }
        return [X * cr - Y * sr, Y * cr + X * sr, D, w, show, tone, k];
      });
    }
    const project = (places, t, lean) =>
      stand(places, (yaw + swing * sin(t) + lean[0] * 28) * rad, (pitch + min(4, abs(swing) / 4) * sin(t) + lean[1] * 18) * rad, roll * rad, [0, 0, 0], 1100)
        .map(([x, y, d, w, show, tone, k]) => { const near = 1100 / (1100 - d); return [x * near, y * near, d, near, w, show, tone, k]; });
    let [wide, high, deep] = [0, 0, 60];
    looks.forEach((l, i) => { for (const [x, y, d] of project(l, (i / 8) * TAU, [0, 0])) { wide = max(wide, abs(x)); high = max(high, abs(y)); deep = max(deep, abs(d)); } });
    const full = fitted ? min(SPAN[0] / wide, SPAN[1] / high) : 1, fit = full * size;
    // How wide a dot is, before the lens: from the space between dots, more when near, or exactly what was asked for.
    const gaps = parts.map((p) => (p.count === undefined ? sqrt(total / (used - fixed)) : p.gap) * grow);
    const radius = (w, d, k) => (w < FAINT ? 0 : w * (parts[k].size ? (parts[k].size / 2) * grow : gaps[k] * (0.12 + 0.3 * clamp(0.5 + d / (2 * deep)))));
    // How much room it takes when it leans as far as it can. One dot in four is enough to tell.
    const leant = [wide, high];
    looks.forEach((l, i) => { for (const to of [[-1, -1], [1, 1], [-1, 1], [1, -1]].slice((i % 2) * 2, (i % 2) * 2 + 2)) for (const [x, y] of project(l.filter((p, n) => n % 4 === 0), (i / 8) * TAU, to)) { leant[0] = max(leant[0], abs(x)); leant[1] = max(leant[1], abs(y)); } });

    return {
      still: 0,
      names: dots.map((d, i) => (i in spare ? undefined : parts[d[4]].name)), // which part each dot belongs to
      extent: (leans) => (leans ? leant : [wide, high]).map((e, c) => min(e * full, SPAN[c] * 1.12)), // at size 1
      fit,
      points(frame, lean = [0, 0]) {
        const t = ((((frame % LOOP) + LOOP) % LOOP) / LOOP) * TAU;
        const all = project(space(t, { k: 0, f: frame, beat: frame / 18, frame }), t, lean), lit = all.some((p) => p[6] > 0);
        return all.map(([x, y, d, near, w, show, tone, k]) => { const r = radius(w, d, k); return [x * fit, y * fit, r ? show * min(14, max(0.5, r * fit * near)) : 0, tone, ...(lit ? [undefined, undefined, d] : [])]; });
      },
      // For a camera: [right, down, towards you, radius, tone], before anything is smaller for being far away.
      // The camera looks at the point `at` from `eye` away. `act` is what the shot tells `move`: how far through it is, and the frame.
      view(frame, { yaw: turnBy = 0, pitch: tipBy = 0, roll: rollBy = 0, at = [0, 0, 0], eye = 1100 } = {}, act) {
        const t = ((((frame % LOOP) + LOOP) % LOOP) / LOOP) * TAU;
        const sway = hold.swing ? hold.swing * sin(t) : 0; // in a film the camera moves; a thing sways only if asked
        return stand(space(t, act), (yaw + sway + turnBy) * rad, (pitch + tipBy) * rad, (roll + rollBy) * rad, at, eye)
          .map(([x, y, d, w, show, tone, k]) => [x, y, d, show * radius(w, d, k), tone]);
      },
      // Where one place in the subject's own space is, for the same camera.
      spot(place, frame, { yaw: turnBy = 0, pitch: tipBy = 0, roll: rollBy = 0, at = [0, 0, 0], eye = 1100 } = {}) {
        const t = ((((frame % LOOP) + LOOP) % LOOP) / LOOP) * TAU, sway = hold.swing ? hold.swing * sin(t) : 0;
        return stand([[...place, 1]], (yaw + sway + turnBy) * rad, (pitch + tipBy) * rad, (roll + rollBy) * rad, at, eye)[0];
      },
      grow,
    };
  }

  // How far a frame is from one moment to another, 0 to 1. For driving mix().
  const ramp = (at, start, end) => clamp((at - start) / (end - start));

  // Part of the way from one set of points to another. Dots leave at slightly different times and travel in an arc.
  function between(a, b, k) {
    if (k <= 0) return a;
    if (k >= 1) return b;
    return a.map(([x, y, r, tone = 0], i) => {
      const e = ease(k * 1.5 - 0.5 * ((i * 0.618034) % 1)), arc = sin(PI * e) * 46;
      const [d, D] = [a[i][6] ?? b[i][6], b[i][6] ?? a[i][6]];
      return [x + (b[i][0] - x) * e + arc * sin(y * 0.012 + 1), y + (b[i][1] - y) * e + arc * cos(x * 0.012), r + (b[i][2] - r) * e, tone + ((b[i][3] ?? 0) - tone) * e, ...(d === undefined ? [] : [undefined, undefined, d + (D - d) * e])];
    });
  }

  // Paints dots [x, y, radius, tone, fromX, fromY, depth]. When some are lit and some are not, the far ones go first,
  // a slice at a time, so that whatever is nearer is in front.
  function stamp(pen, points, k, cx, cy, ink, accent) {
    const seen = points.filter((p) => p[2] >= 0.22), lit = seen.filter((p) => p[3] > 0).length;
    if (!lit || lit === seen.length || seen.some((p) => p[6] === undefined)) return layer(pen, seen, k, cx, cy, ink, accent);
    let [low, high] = [Infinity, -Infinity];
    for (const p of seen) { low = min(low, p[6]); high = max(high, p[6]); }
    const slices = Array.from({ length: SLICES }, () => []);
    for (const p of seen) slices[min(SLICES - 1, Math.floor(((p[6] - low) / (high - low || 1)) * SLICES))].push(p);
    for (const slice of slices) if (slice.length) layer(pen, slice, k, cx, cy, ink, accent);
  }
  // Ink first, then the accent, with a few steps between for dots that are changing.
  function layer(pen, points, k, cx, cy, ink, accent) {
    const tones = [[], [], [], [], []];
    for (const p of points) tones[round(clamp(p[3] ?? 0) * 4)].push(p);
    tones.forEach((dots, i) => {
      if (!dots.length) return;
      pen.fillStyle = i === 0 ? ink : i === 4 ? accent : `color-mix(in srgb, ${accent} ${i * 25}%, ${ink})`;
      pen.beginPath();
      for (const [x, y, r, , fromX, fromY] of dots) {
        const [X, Y] = [cx + x * k, cy + y * k], far = fromX === undefined ? 0 : hypot(x - fromX, y - fromY);
        if (far > r * 0.7) { // in a hurry: a streak from where it was, thinner the longer it is
          const a = Math.atan2(y - fromY, x - fromX), R = r * k * (r / (r + far * 0.12)) ** 0.5, [A, B] = [cx + fromX * k, cy + fromY * k];
          pen.moveTo(A + R * cos(a + PI / 2), B + R * sin(a + PI / 2));
          pen.arc(A, B, R, a + PI / 2, a + PI * 1.5);
          pen.arc(X, Y, R, a - PI / 2, a + PI / 2);
          pen.closePath();
        } else {
          pen.moveTo(X + r * k, Y);
          pen.arc(X, Y, r * k, 0, TAU);
        }
      }
      pen.fill();
    });
  }

  function morph(canvas, { forms, show, frame, playing = true, interactive = true, color, accent } = {}) {
    const names = Object.keys(forms ?? {});
    const built = Object.fromEntries(names.map((name) => {
      try { return [name, form(forms[name])]; } catch (error) { throw new Error(`${name}: ${error.message}`); }
    }));
    const find = (name) => { if (!Object.hasOwn(built, name)) throw new Error(`Unknown form: ${name}. Choose ${names.join(', ')}.`); return built[name]; };
    // The canvas shows as much as the largest of its forms needs, and all of them at one scale.
    const room = [0, 1].map((c) => 2 * (max(...names.map((name) => built[name].extent(interactive)[c])) + EDGE));
    const scale = () => min(canvas.clientWidth / room[0], canvas.clientHeight / room[1]);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const pen = canvas.getContext('2d');
    let shown = show ?? names[0];
    let now = frame ?? find(shown).still;
    let [on, asked, seen] = [playing, false, true];
    let [travel, request, last] = [1, 0, undefined];
    const [lean, aim] = [[0, 0], [0, 0]];
    let from, points;

    function paint(next) {
      points = next;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const density = min(2, devicePixelRatio || 1);
      if (canvas.width !== round(w * density) || canvas.height !== round(h * density)) {
        canvas.width = round(w * density);
        canvas.height = round(h * density);
      }
      const k = scale() * density, [cx, cy] = [canvas.width / 2, canvas.height / 2];
      pen.clearRect(0, 0, canvas.width, canvas.height);
      const css = getComputedStyle(canvas);
      stamp(pen, points, k, cx, cy, color ?? css.color, accent ?? (css.getPropertyValue('--ok-background-accent') || css.color));
    }
    const draw = () => { const to = find(shown).points(now, lean); paint(travel < 1 ? between(from, to, travel) : to); };
    const turning = () => on && (asked || !reduced.matches);
    const settling = () => hypot(aim[0] - lean[0], aim[1] - lean[1]) > 0.004;
    const live = () => seen && !document.hidden && (turning() || travel < 1 || settling());
    function tick(time) {
      request = 0;
      if (!live()) return (last = undefined);
      const gone = min(60, time - (last ?? time));
      last = time;
      if (turning()) now = (now + gone * 0.03) % LOOP;
      travel = min(1, travel + gone / 1050);
      for (const c of [0, 1]) lean[c] += (aim[c] - lean[c]) * (1 - Math.exp(-gone / 180)); // by time, so every screen feels the same
      draw();
      request = requestAnimationFrame(tick);
    }
    const wake = () => { if (!request && live()) request = requestAnimationFrame(tick); };

    new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(canvas);
    new ResizeObserver(draw).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    reduced.addEventListener('change', () => { if (reduced.matches) { travel = 1; aim[0] = aim[1] = lean[0] = lean[1] = 0; } draw(); wake(); });
    if (interactive) {
      addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || reduced.matches) return;
        aim[0] = (2 * e.clientX) / innerWidth - 1;
        aim[1] = (2 * e.clientY) / innerHeight - 1;
        wake();
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { aim[0] = aim[1] = 0; wake(); });
    }
    draw();
    wake();
    return (canvas.okDots = {
      // Sends every dot to another form. Can be called again at any point on the way.
      show(name) {
        find(name);
        if (name === shown) return;
        from = points;
        shown = name;
        travel = reduced.matches ? 1 : 0;
        draw();
        wake();
      },
      // One exact moment, from numbers alone: for scrubbing and for film.
      mix(a, b, k, at) { [on, travel, now] = [false, 1, at]; shown = k < 0.5 ? a : b; paint(a === b ? find(a).points(at) : between(find(a).points(at), find(b).points(at), k)); },
      seek(at) { now = ((at % LOOP) + LOOP) % LOOP; draw(); },
      play() { on = asked = true; wake(); },
      pause() { on = false; },
      get frame() { return now; },
      get playing() { return turning(); },
      get shown() { return shown; },
      get travelling() { return travel < 1; },
      get points() { return points; },
      get scale() { return scale(); }, // pixels on the page for each unit in points
    });
  }

  Object.assign(OKDots, { COUNT, solids: { lathe, tube, ring, ribbon, line, disc, sheet, ball, block, cloud }, form, between, ramp, stamp, morph });
})();
