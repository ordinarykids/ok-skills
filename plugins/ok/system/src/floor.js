// OK floor: a page that is also a floor, seen through a window. The camera looks straight down, and its picture is
// cut exactly to the page, so whatever lies on the page looks printed there, wherever the eye is. Only what rises
// or sinks shows depth. Three.js draws it and Rapier gives things their weight.
//   const floor = OKFloor.make({ colours, parts, plan }); await floor.ready; floor.at(seconds); floor.draw(pen, x, y, w, h)
//   OKFloor.mount(canvas, { colours, parts, plan })     plays by itself and answers a hand
// Lengths are in cells of the grid, 16 by 9 unless it says otherwise. Time goes in equal steps and chance comes from
// a seed, so a moment is always the same however it is reached.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const SLAB = 0.3, LID = 0.12, STEP = 1 / 120, RATE = 60, FALL = 24, CELL = 100;
const { PI, sin, cos, abs, min, max, round, floor: down, ceil, hypot, sqrt, log2 } = Math;
const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const PANEL = (1 << 16) | 2, THING = (2 << 16) | 7, HAND = (4 << 16) | 2; // panels meet things, things meet everything, panels never meet each other
const EDGES = { top: 0, right: 90, bottom: 180, left: 270 };
const VERBS = ['open', 'turn', 'drop', 'burst', 'stand', 'loosen', 'lean', 'rise', 'close'];

/* Solid shapes, a hundred to the cell. */
const poly = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [r * cos(turn + (i / n) * 2 * PI), r * sin(turn + (i / n) * 2 * PI)]);
const SHAPES = {
  round: poly(48, 36), square: poly(4, 44, PI / 4), three: poly(3, 42, PI / 2), cross: [[-13, -38], [13, -38], [13, -13], [38, -13], [38, 13], [13, 13], [13, 38], [-13, 38], [-13, 13], [-38, 13], [-38, -13], [-13, -13]],
  star: Array.from({ length: 16 }, (_, i) => { const a = PI / 2 + (i / 8) * PI, r = i % 2 ? 22 : 42; return [r * cos(a), r * sin(a)]; }), half: Array.from({ length: 25 }, (_, i) => [38 * cos((i / 24) * PI), 38 * sin((i / 24) * PI) - 17]), six: poly(6, 40), slab: [[-36, -13], [36, -13], [36, 13], [-36, 13]],
};

/* How things look: ink, ground and one colour. No light falls on anything. The side of a thing is ruled with lines at
   equal heights, as on a map, and the outline comes from a second picture that says which thing is where. */
const VERTEX = `
  in float aId; uniform float uId; out vec3 vL; out vec3 vN; out vec3 vW; out vec3 vNW; flat out float vId;
  void main() {
    vec4 l = vec4(position, 1.0); vec3 n = normal; vL = position; vN = normal; vId = uId;
    #ifdef USE_INSTANCING
      l = instanceMatrix * l; n = mat3(instanceMatrix) * n; vId = aId;
    #endif
    vec4 w = modelMatrix * l; vW = w.xyz; vNW = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAGMENT = `
  precision highp float; layout(location = 0) out vec4 colour; layout(location = 1) out vec4 which;
  in vec3 vL; in vec3 vN; in vec3 vW; in vec3 vNW; flat in float vId;
  uniform sampler2D uFront; uniform sampler2D uBack; uniform vec2 uSize; uniform vec2 uOff; uniform vec2 uAxis; uniform vec3 uTop; uniform float uGap; uniform vec2 uSee; uniform vec2 uTone; uniform float uOne;
  uniform vec3 uInk; uniform vec3 uGround; uniform vec3 uSpot;
  float ruled(float v, float gap, float wide) { // where lines would run together every other one is left out, so there is never any grey
    gap *= exp2(max(0.0, ceil(log2(max(fwidth(v), 1e-6) / gap * 6.5)))); float k = v / gap, d = abs(fract(k - 0.5) - 0.5), f = fwidth(k); return 1.0 - smoothstep(wide - f * 0.5, wide + f * 0.5, d); }
  vec3 mixed(float v) { return mix(uInk, uGround, v); }
  void main() {
    vec3 c = uGround; float id = vId, facing = dot(normalize(vNW), vec3(0.37, 0.61, 0.70)), a = 1.0, tone = -1.0;
    #if KIND == 0
      if (abs(vN.z) > 0.5) {
        vec2 p = vL.xy; bool front = vN.z > 0.0; if (!front) p = 2.0 * dot(p, uAxis) * uAxis - p; // the other side is printed so that it reads once it has come round
        vec2 uv = (p + uOff) / uSize + 0.5; c = front ? texture(uFront, uv).rgb : texture(uBack, uv).rgb;
        if ((front ? uSee.x : uSee.y) > 0.5) { a = 0.0; tone = front ? uTone.x : uTone.y; } // the page itself shows through here
      } else c = mixed(1.0 - ruled(vL.z, uGap, 0.16));
    #elif KIND == 1
      c = abs(vN.z) > 0.5 ? uTop : mixed(1.0 - ruled(vL.z, uGap, 0.17));
    #elif KIND == 2
      c = mixed(ruled(vW.z, uGap, 0.09)); facing = 0.0;
    #elif KIND == 3
      float h = fwidth(vL.y), v = smoothstep(-h, h, vL.y); c = mix(vId == uOne ? uSpot : uInk, uGround, v); facing = 0.0;
    #elif KIND == 4
      c = uTop;
    #else
      c = texture(uFront, vW.xy / uSize + 0.5).rgb;
    #endif
    if (tone < 0.0) tone = smoothstep(0.03, 0.2, distance(c, uInk));
    colour = vec4(c * a, a); which = vec4(fract(0.5 + id * 0.7548776662), fract(0.5 + id * 0.5698402910), tone, facing * 0.5 + 0.5);
  }`;

/* One drawing engine for the whole page, however many floors there are. */
let engine;
function start() {
  if (engine !== undefined) return engine;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return (engine = null);
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, premultipliedAlpha: true, antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(1);
  const target = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const line = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, blending: THREE.NoBlending, uniforms: { uSeen: { value: target.textures[0] }, uWhich: { value: target.textures[1] }, uPixel: { value: new THREE.Vector2() }, uWide: { value: 1 }, uInk: { value: new THREE.Color() }, uGround: { value: new THREE.Color() } },
    vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 colour; uniform sampler2D uSeen; uniform sampler2D uWhich; uniform vec2 uPixel; uniform float uWide; uniform vec3 uInk; uniform vec3 uGround;
      float apart(vec4 a, vec4 b) { return max(smoothstep(0.012, 0.05, length(a.rg - b.rg)), smoothstep(0.1, 0.2, abs(a.a - b.a))); }
      void main() {
        vec2 r = uPixel * uWide; float e = 0.0, bright = 0.0; vec4 c = texture(uSeen, vUv);
        for (int i = 0; i < 4; i++) { float t = float(i) * 0.7853982; vec2 d = vec2(cos(t), sin(t)) * r; e = max(e, apart(texture(uWhich, vUv + d), texture(uWhich, vUv - d)));
          bright = max(bright, max(texture(uWhich, vUv + d * 2.2).b, texture(uWhich, vUv - d * 2.2).b)); }
        vec3 ink = mix(uGround, uInk, smoothstep(0.1, 0.6, bright)); e = smoothstep(0.25, 0.75, e); // ink, or ground where there is only ink
        colour = vec4(mix(c.rgb, ink, e), mix(c.a, 1.0, e));
      }` });
  const over = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), line); sheet.frustumCulled = false; over.add(sheet);
  return (engine = { canvas, renderer, target, line, over, flat, w: 0, h: 0, most: renderer.capabilities.maxTextureSize });
}
const weights = RAPIER.init().then(() => true);

/* Outlines of letters, cut from the typeface the page is set in: they are followed at half the size of a pixel. */
function trace(draw, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const p = c.getContext('2d', { willReadFrequently: true }); draw(p);
  const a = p.getImageData(0, 0, w, h).data, v = (x, y) => a[(y * w + x) * 4 + 3] / 255, N = w * h, next = new Map(), at = new Map();
  const T = 0, R = 1, B = 2, L = 3, CASES = [[], [[L, B]], [[B, R]], [[L, R]], [[R, T]], [[L, T], [R, B]], [[B, T]], [[L, T]], [[T, L]], [[T, B]], [[T, R], [B, L]], [[T, R]], [[R, L]], [[R, B]], [[B, L]], []];
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const tl = v(x, y), tr = v(x + 1, y), br = v(x + 1, y + 1), bl = v(x, y + 1), k = (tl > 0.5) * 8 + (tr > 0.5) * 4 + (br > 0.5) * 2 + (bl > 0.5); if (!k || k === 15) continue;
    const cut = (m, n) => (0.5 - m) / (n - m), i = y * w + x, edge = [[i, () => [x + cut(tl, tr), y]], [N + i + 1, () => [x + 1, y + cut(tr, br)]], [i + w, () => [x + cut(bl, br), y + 1]], [N + i, () => [x, y + cut(tl, bl)]]];
    for (const [from, to] of CASES[k]) { next.set(edge[from][0], edge[to][0]); at.set(edge[from][0], edge[from][1]()); }
  }
  const loops = []; while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { loop.push(at.get(k)); const n = next.get(k); next.delete(k); k = n; } loops.push(loop); }
  const thin = (q, eps) => { if (q.length < 3) return q; const [ax, ay] = q[0], [bx, by] = q.at(-1), len = hypot(bx - ax, by - ay) || 1e-9; let far = 0, k = 0; for (let i = 1; i < q.length - 1; i++) { const d = abs((bx - ax) * (ay - q[i][1]) - (ax - q[i][0]) * (by - ay)) / len; if (d > far) { far = d; k = i; } } return far < eps ? [q[0], q.at(-1)] : [...thin(q.slice(0, k + 1), eps).slice(0, -1), ...thin(q.slice(k), eps)]; };
  return loops.filter((l) => l.length > 8).map((l) => { const m = l.length >> 1; return [...thin(l.slice(0, m + 1), 0.3).slice(0, -1), ...thin([...l.slice(m), l[0]], 0.3).slice(0, -1)]; });
}
const area = (l) => l.reduce((s, [a, b], j) => { const [c, d] = l[(j + 1) % l.length]; return s + a * d - c * b; }, 0) / 2;
const holds = (l, [x, y]) => { let is = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) is = !is; return is; };

/* Print. */
const clear = (hex) => { const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace); return c; };
const FONT = { face: '"Helvetica Neue", Helvetica, Arial, sans-serif', weight: 700, tight: -0.03 };
const setType = (p, px, type) => { p.font = `${type.weight} ${px}px ${type.face}`; p.letterSpacing = `${(px * type.tight).toFixed(2)}px`; p.textBaseline = 'alphabetic'; };
const spec = (s) => (s === undefined || s === null ? {} : typeof s === 'string' ? { say: s } : typeof s === 'function' ? { own: s } : s);
let ruler;
function lay(s, w, h, font) { // where each line of words goes, and how large it is
  const lines = s.say.split('|'), type = { ...font, ...s.type }, pad = s.pad ?? min(60, max(10, min(w, h) * 0.1)), lead = s.lead ?? 0.96, cap = 0.72;
  ruler ??= document.createElement('canvas').getContext('2d'); setType(ruler, 100, type);
  const wide = max(...lines.map((l) => ruler.measureText(l).width)) || 1, size = s.size ?? min(((w - 2 * pad) / wide) * 100, (h - 2 * pad) / (cap + (lines.length - 1) * lead));
  setType(ruler, size, type); const [v, u] = (s.place ?? 'middle left').split(' '), tall = size * (cap + (lines.length - 1) * lead);
  const top = v === 'top' ? pad : v === 'bottom' ? h - pad - tall : (h - tall) / 2, long = (l) => ruler.measureText(l).width - size * type.tight;
  return { size, type, lines: lines.map((text, i) => ({ text, x: u === 'right' ? w - pad - long(text) : u === 'center' ? (w - long(text)) / 2 : pad + ruler.measureText(text[0] ?? ' ').actualBoundingBoxLeft, y: top + size * (cap + i * lead) })) };
}

/* What was asked for, checked, and said in words when it cannot be done. */
function read(options) {
  const stop = (m) => { throw new Error(`floor: ${m}`); }, { grid = [16, 9], parts: asked, plan = [] } = options;
  if (!Array.isArray(asked) || !asked.length) stop('it needs parts, a list of one or more.');
  const frame = options.frame ?? grid, tiles = [], parts = [], shapes = (n) => { if (typeof n !== 'string' || !(Object.hasOwn(SHAPES, n) || [...n].length === 1)) stop(`no shape is called ${n}. Choose ${Object.keys(SHAPES).join(', ')}, or one letter.`); };
  for (const [i, p] of asked.entries()) {
    const name = p.name ?? `part ${i + 1}`, [x, y, w, h] = p.at ?? [];
    if (!(w > 0 && h > 0)) stop(`${name} needs at: how far from the left and the top, how wide and how tall, in cells.`);
    if (x < -1e-6 || y < -1e-6 || x + w > grid[0] + 1e-6 || y + h > grid[1] + 1e-6) stop(`${name} goes off the page, which is ${grid[0]} by ${grid[1]}.`);
    for (const q of parts) if (min(x + w, q.x + q.w) - max(x, q.x) > 1e-6 && min(y + h, q.y + q.h) - max(y, q.y) > 1e-6) stop(`${name} lies over ${q.name}.`);
    if (typeof p.lid === 'string' && !Object.hasOwn(EDGES, p.lid)) stop(`a lid hangs from top, right, bottom or left, not ${p.lid}.`);
    for (const u of list(p.under)) if (u !== 'balls' && u) { const o = typeof u === 'string' ? { loose: u } : u; if (o.loose) shapes(o.loose); if (o.post) shapes(o.post); }
    if (p.under && !p.lid) stop(`only a lid has something under it. Give ${name} lid: true.`);
    for (const s of [p.front, p.back].map(spec)) if (s.loose && s.loose !== true && !s.say?.includes(s.loose)) stop(`${s.loose} is not in "${s.say}".`);
    const [cols, rows] = p.split ?? [1, 1], part = { ...p, name, x, y, w, h, cols, rows, tiles: [] }; parts.push(part);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const n = r * cols + c, t = { part, name: cols * rows > 1 ? `${name} ${n + 1}` : name, n, x: x + (c * w) / cols, y: y + (r * h) / rows, w: w / cols, h: h / rows, axle: p.lid ? (typeof p.lid === 'string' ? EDGES[p.lid] : [0, 90, 180, 270][(n * 7 + r) % 4]) : p.axle ?? 0, under: list(p.under)[n % max(1, list(p.under).length)] };
      part.tiles.push(t); tiles.push(t);
    }
  }
  const find = (who) => (who === true ? tiles : list(who).flatMap((n) => { const p = parts.find((q) => q.name === n), t = tiles.find((q) => q.name === n); if (!p && !t) stop(`no part is called ${n}. There is ${parts.map((q) => q.name).join(', ')}.`); return p ? p.tiles : [t]; }));
  const compile = (steps) => steps.flatMap((a) => {
    const verb = VERBS.find((v) => a[v] !== undefined); if (!verb) stop(`a step of the plan does nothing. Choose ${VERBS.join(', ')}.`);
    if (!(a.at >= 0)) stop(`each step of the plan needs at, when it starts: ${verb}.`);
    if (['lean', 'rise', 'close'].includes(verb)) { if (verb === 'rise' && options.lift === undefined) stop('to rise there has to be a lift: what is printed on what comes up.'); return [{ ...a, verb }]; }
    if (verb === 'open' && find(a.open).some((t) => !t.part.lid)) stop(`only a lid opens. Turn ${list(a.open).join(', ')}, or give it lid: true.`);
    if (['stand', 'loosen'].includes(verb) && find(a[verb]).some((t) => !spec(t.part.front).loose && !spec(t.part.back).loose)) stop(`${list(a[verb]).join(', ')} has no loose letters. Give its front loose: true, or the word that comes loose.`);
    const all = find(a[verb]); if (!a.each) return [{ ...a, verb, tiles: all }];
    const [ox, oy] = Array.isArray(a.from) ? a.from : [grid[0] / 2, grid[1] / 2], far = (t) => { const cx = t.x + t.w / 2, cy = t.y + t.h / 2; return { left: cx, right: -cx, top: cy, bottom: -cy }[a.from] ?? hypot(cx - ox, cy - oy); };
    if (typeof a.from === 'string' && !/^(left|right|top|bottom|middle)$/.test(a.from)) stop(`from is left, right, top, bottom, middle or a place, not ${a.from}.`);
    const ranks = [...new Set(all.map((t) => round(far(t) * 50)))].sort((p, q) => p - q);
    return all.map((t, i) => ({ ...a, verb, tiles: [t], at: a.at + a.each * (a.from === undefined ? i : ranks.indexOf(round(far(t) * 50))) }));
  }).sort((a, b) => a.at - b.at), acts = compile(plan);
  return { grid, frame, parts, tiles, acts, compile, long: acts.length ? acts.at(-1).at + (options.tail ?? 3.5) : 0 };
}

function make(options) {
  const { grid, frame, parts, tiles, acts, compile, long } = read(options), [W, H] = frame, seams = options.seams !== false;
  const ink = options.colours?.ink ?? '#000000', ground = options.colours?.ground ?? '#ffffff', accent = options.colours?.accent ?? ink, colours = { ink, ground, accent, spot: options.colours?.spot ?? accent };
  const font = { ...FONT, ...options.type }, DEEP = options.deep ?? 3, HIGH = options.high ?? 0.8125 * max(W, H);
  const X = (x) => x - grid[0] / 2, Y = (y) => grid[1] / 2 - y;
  const light = (c) => 0.3 * clear(c).r + 0.59 * clear(c).g + 0.11 * clear(c).b, toneOf = (c) => { const a = clear(c), b = clear(ink); return min(1, max(0, (hypot(a.r - b.r, a.g - b.g, a.b - b.b) - 0.03) / 0.17)); };
  const paper = (s) => (s.see ? s.see : colours[s.on ?? 'ground'] ?? s.on), words = (s) => s.ink ?? (s.on === 'ink' ? ground : !s.on || s.on === 'ground' ? ink : abs(light(paper(s)) - light(ink)) > abs(light(paper(s)) - light(ground)) ? ink : ground);

  /* Pictures of what is printed, which are also the whole page when there is no third dimension to be had. */
  const images = new Map(); let count = 0;
  function print(s, w, h, without) {
    const c = document.createElement('canvas'), k = min(2, 4096 / (max(w, h) * CELL)); c.width = max(2, round(w * CELL * k)); c.height = max(2, round(h * CELL * k)); const p = c.getContext('2d');
    const draw = () => {
      const pw = w * CELL, ph = h * CELL, bg = paper(s), fg = words(s); p.setTransform(k, 0, 0, k, 0, 0); p.fillStyle = bg; p.fillRect(0, 0, pw, ph); p.save();
      if (s.draw) { if (!globalThis.OKGeometry) throw new Error('floor: load ok.geometry.js before ok.floor.js to print a drawing.'); const { draw: name, on, say, place, size, own, ...more } = s; OKGeometry.paint(p, OKGeometry.frame(name, { width: pw, height: ph, weight: 3, ...more }), { ink: fg, ground: bg, accent: colours.accent }); }
      if (s.mark) { if (!globalThis.OKMarks) throw new Error('floor: load ok.marks.js before ok.floor.js to print a mark.'); const side = min(pw, ph) * 0.8; p.save(); p.translate((pw - side) / 2, (ph - side) / 2); p.scale(side / 120, side / 120); OKMarks.paint(p, s.mark, { ink: fg, ground: bg, accent: colours.accent }); p.restore(); }
      const img = s.image && images.get(s.image); if (img?.naturalWidth) { const z = max(pw / img.naturalWidth, ph / img.naturalHeight), [fx, fy] = s.focus ?? [0.5, 0.5]; p.drawImage(img, (pw - img.naturalWidth * z) * fx, (ph - img.naturalHeight * z) * fy, img.naturalWidth * z, img.naturalHeight * z); }
      if (s.own) { p.fillStyle = fg; s.own(p, pw, ph, { ...colours, ink: fg, ground: bg, count, type: (px, weight = font.weight, tight = font.tight) => setType(p, px, { ...font, weight, tight }) }); }
      if (s.say) { const { size, type, lines } = lay(s, pw, ph, font); setType(p, size, type); p.fillStyle = fg; for (const l of lines) { const i = without ? l.text.indexOf(without === true ? l.text : without) : -1; if (i < 0) { p.fillText(l.text, l.x, l.y); continue; } const lost = without === true ? l.text : without, rest = l.text.slice(i + lost.length); if (i) p.fillText(l.text.slice(0, i), l.x, l.y); if (rest) p.fillText(rest, l.x + p.measureText(l.text).width - p.measureText(rest).width, l.y); } }
      p.restore(); if (t) t.needsUpdate = true;
    };
    let t; const it = { canvas: c, draw, live: !!s.counts, get texture() { if (!t) { t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; } return t; }, free: () => t?.dispose() }; draw(); return it;
  }
  const sides = parts.map((p) => ({ front: spec(p.front), back: spec(p.back) })), prints = [], printed = (s, w, h, without) => { const it = print(s, w, h, without); prints.push(it); return it; };
  for (const s of [...sides.flatMap((v) => [v.front, v.back]), spec(options.page), spec(options.lift)]) if (s.image && !images.has(s.image)) images.set(s.image, Object.assign(new Image(), { src: s.image }));
  for (const [i, p] of parts.entries()) for (const side of ['front', 'back']) { const s = sides[i][side]; p[side] = { s, whole: printed(s, p.w, p.h), ...(s.loose && { bare: printed(s, p.w, p.h, s.loose) }) }; }
  const page = options.page !== undefined && printed(spec(options.page), W, H), lift = options.lift !== undefined && printed(spec(options.lift), W, H);
  const pictures = Promise.all([...images].map(([src, img]) => img.decode().catch(() => { throw new Error(`floor: could not load ${src}`); }))).then(() => { if (images.size) for (const p of prints) p.draw(); });

  // The page with nothing open, drawn flat.
  function flat(pen, x, y, w, h) {
    const k = w / W, ox = x + ((W - grid[0]) / 2) * k, oy = y + ((H - grid[1]) / 2) * k; pen.save(); pen.fillStyle = page ? paper(spec(options.page)) : ground; pen.fillRect(x, y, w, h); if (page) pen.drawImage(page.canvas, x, y, w, h);
    pen.strokeStyle = ink; pen.lineWidth = max(0.75, (w / (W * CELL)) * 1.6);
    for (const p of parts) for (const t of p.round ? [p] : p.tiles) {
      if (p.front.s.see) { pen.clearRect(ox + t.x * k, oy + t.y * k, t.w * k, t.h * k); continue; }
      pen.save(); pen.beginPath(); if (p.round) pen.arc(ox + (p.x + p.w / 2) * k, oy + (p.y + p.h / 2) * k, (p.w / 2) * k, 0, 2 * PI); else pen.rect(ox + t.x * k, oy + t.y * k, t.w * k, t.h * k);
      pen.save(); pen.clip(); pen.drawImage(p.front.whole.canvas, ox + p.x * k, oy + p.y * k, p.w * k, p.h * k); pen.restore(); if (seams) pen.stroke(); pen.restore();
    }
    pen.restore();
  }

  let floor = null, gone = false; const api = {
    grid, frame, long, colours, flat, parts: parts.map((p) => p.name),
    at(seconds) { return floor?.at(max(0, seconds)); }, state: () => floor?.state(), faces: () => floor?.faces() ?? [], view: () => floor?.view(),
    draw(pen, x, y, w, h, sharp) { if (floor) floor.draw(pen, x, y, w, h, sharp); else flat(pen, x, y, w, h); },
    // What can be read on it now, and which parts are still on their way.
    says() { const all = floor?.state().parts, up = floor?.faces().lift; if (up && !up.gone && up.deep > -0.02) return [{ name: 'lift', text: spec(options.lift).say?.replaceAll('|', ' '), still: true }]; return !all ? [] : parts.map((p) => { const t = p.tiles.map((q) => all[q.name]), side = round(t[0].turned); return { name: p.name, text: (side % 2 ? p.back : p.front).s.say?.replaceAll('|', ' '), still: t.every((q) => (p.lid ? q.shut : abs(q.turned - side) < 0.03)) }; }); },
    live: () => floor, destroy() { gone = true; floor?.free(); floor = null; },
  };
  api.ready = Promise.all([weights, pictures, document.fonts?.ready]).then(() => { if (gone) return api; if (!start()) throw new Error('floor: this browser cannot draw in three dimensions.'); for (const p of prints) p.draw(); floor = build(); return api; });
  api.ready.catch(() => {});
  return api;

  function build() {
    const { renderer } = engine, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), eye = { x: -0.094 * W, y: -0.267 * H }, trash = [];
    let seed = options.seed ?? 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), spread = (a) => (rnd() - 0.5) * 2 * a;
    let ids = 1; const shared = { uInk: { value: clear(ink) }, uGround: { value: clear(ground) }, uSpot: { value: clear(colours.spot) } }, blank = printed({}, 0.1, 0.1).texture;
    function look(kind, more = {}) {
      const u = { uId: ids++, uFront: blank, uBack: blank, uSize: new THREE.Vector2(1, 1), uOff: new THREE.Vector2(), uAxis: new THREE.Vector2(1, 0), uTop: clear(ground), uGap: 0.075, uSee: new THREE.Vector2(), uTone: new THREE.Vector2(1, 1), uOne: -1, ...more };
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { KIND: kind }, blending: THREE.NoBlending, side: kind === 2 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), ...shared } }); trash.push(m); return m;
    }
    const add = (g, m) => { const o = new THREE.Mesh(g, m); trash.push(g); scene.add(o); return o; };
    const topOf = (on) => clear(colours[on ?? 'ground'] ?? on);

    /* What has weight. */
    const world = new RAPIER.World({ x: 0, y: 0, z: -FALL }); world.timestep = STEP;
    const still = world.createRigidBody(RAPIER.RigidBodyDesc.fixed()), ON_X = { x: sin(PI / 4), y: 0, z: 0, w: cos(PI / 4) };
    const wall = (x, y, z, a, b, c) => world.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setCollisionGroups(PANEL).setRestitution(0.4).setFriction(0.2), still);
    wall(-W / 2 - 0.5, 0, 6, 0.5, H, 12); wall(W / 2 + 0.5, 0, 6, 0.5, H, 12); wall(0, H / 2 + 0.5, 6, W, 0.5, 12); wall(0, -H / 2 - 0.5, 6, W, 0.5, 12);
    const quat = new THREE.Quaternion(), vec = new THREE.Vector3(), one = new THREE.Vector3(), mat = new THREE.Matrix4();
    const well = (cx, cy, w, h, isRound) => {
      if (isRound) { add(new THREE.CylinderGeometry(w / 2, w / 2, DEEP, 128, 1, true).rotateX(PI / 2), look(2, { uGap: 0.11 })).position.set(cx, cy, -DEEP / 2 - 0.001); return; }
      for (const [dx, dy, l, a] of [[0, h / 2, w, 0], [0, -h / 2, w, 0], [w / 2, 0, h, 1], [-w / 2, 0, h, 1]]) { add(new THREE.PlaneGeometry(l, DEEP).rotateX(PI / 2).rotateZ((a * PI) / 2), look(2, { uGap: 0.11 })).position.set(cx + dx * 0.9995, cy + dy * 0.9995, -DEEP / 2 - 0.001); wall(cx + dx, cy + dy, -DEEP / 2 - 0.5, a ? 0.02 : l / 2, a ? l / 2 : 0.02, DEEP / 2 - 0.1); }
    };

    class Panel {
      constructor(t) {
        const { part } = t, a = (-t.axle * PI) / 180; Object.assign(this, { t, name: t.name, part, turned: 0, want: 0, speed: 1, peek: 0, shut: true, door: !!part.lid, round: !!part.round, w: t.w, h: t.h, cx: X(t.x + t.w / 2), cy: Y(t.y + t.h / 2) });
        const thick = (this.thick = this.door ? LID : SLAB); this.e = new THREE.Vector3(cos(a), sin(a), 0); this.f = new THREE.Vector3(-sin(a), cos(a), 0);
        const across = abs(this.f.x) * this.w + abs(this.f.y) * this.h; this.reach = this.round ? this.w : across;
        this.pin = this.door ? new THREE.Vector3((this.f.x * across) / 2, (this.f.y * across) / 2, 0) : new THREE.Vector3(); // a lid hangs from one edge, and everything else turns on its middle
        this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(this.cx, this.cy, -thick / 2).setCanSleep(false).setAngularDamping(0.2));
        const c = this.round ? RAPIER.ColliderDesc.cylinder(thick / 2, this.w / 2).setRotation(ON_X) : RAPIER.ColliderDesc.cuboid(this.w / 2, this.h / 2, thick / 2);
        this.box = world.createCollider(c.setDensity(this.door ? 2 : 5).setCollisionGroups(PANEL).setFriction(0.55).setRestitution(0.25), this.body);
        const mass = this.box.mass(); this.inertia = (this.door ? (mass * across ** 2) / 3 : this.round ? (mass * (this.w / 2) ** 2) / 4 : (mass * across ** 2) / 12) + (mass * thick ** 2) / 12;
        this.joint = world.createImpulseJoint(RAPIER.JointData.revolute({ x: this.cx + this.pin.x, y: this.cy + this.pin.y, z: -thick / 2 }, this.pin, this.e), still, this.body, true);
        const g = this.round ? new THREE.CylinderGeometry(this.w / 2, this.w / 2, thick, 128).rotateX(PI / 2) : new THREE.BoxGeometry(this.w, this.h, thick), { front, back } = part;
        this.mesh = add(g, look(0, { uFront: front.whole.texture, uBack: back.whole.texture, uSize: new THREE.Vector2(part.w, part.h), uOff: new THREE.Vector2(this.cx - X(part.x + part.w / 2), this.cy - Y(part.y + part.h / 2)), uAxis: new THREE.Vector2(this.e.x, this.e.y), uGap: thick / 4, uSee: new THREE.Vector2(front.s.see ? 1 : 0, back.s.see ? 1 : 0), uTone: new THREE.Vector2(front.s.see ? toneOf(front.s.see) : 1, back.s.see ? toneOf(back.s.see) : 1) }));
        this.id = this.mesh.material.uniforms.uId.value; if (part.shaft !== 'one') well(this.cx, this.cy, this.w, this.h, this.round); this.letters = {}; for (const side of ['front', 'back']) if (part[side].bare) this.letters[side] = cutOut(this, part[side].s);
      }
      inside(x, y) { return this.round ? hypot(x - this.cx, y - this.cy) < this.w / 2 : abs(x - this.cx) <= this.w / 2 && abs(y - this.cy) <= this.h / 2; }
      get up() { return round(this.want) % 2 ? 'back' : 'front'; }
      loose() { if (this.shut && !this.lost) { this.shut = false; this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); } }
      turn(by, speed = 1) { this.loose(); this.want = abs(this.want + by - round(this.want + by)) < 1e-6 ? round(this.want + by) : this.want + by; this.speed = speed; opened(); } // half turns: 1 is over, 0.5 stands on its edge
      open(time = 1.6) { if (!this.door || this.hang) return; this.loose(); this.hang = 0.0001; this.time = time; this.thrown = false; opened(); }
      drop() { if (this.lost) return; this.loose(); this.lost = true; world.removeImpulseJoint(this.joint, true); this.box.setCollisionGroups(0); this.body.setGravityScale(2.4, true); this.body.setAngvel({ x: spread(1.6), y: spread(1.6), z: spread(0.5) }, true); opened(); }
      step() {
        if (this.lost) { if (this.body.translation().z < -DEEP - 2 && !this.sunk) { this.sunk = true; this.body.setEnabled(false); } return; }
        if (this.shut) { if (this.peek && !this.door) this.loose(); else return; }
        const w = this.body.angvel(), rate = w.x * this.e.x + w.y * this.e.y; let push; this.turned += rate * STEP;
        for (const [side, all] of Object.entries(this.letters)) if (all.gone && !all.some((l) => l.out) && (cos(this.turned) < -0.1) === (side === 'front')) all.gone = false; // printed again while nobody can see that side
        if (this.door) {
          if (this.hang) { this.hang += STEP; if (this.hang > this.time && !(this.post?.up > -DEEP + 0.1)) this.hang = 0; push = -2.2 * rate; }
          else { const was = this.turned - rate * STEP; push = -this.turned * 130 - 9 * rate; if (was * this.turned <= 0 || abs(this.turned) < 0.004) { if (abs(rate) < 2.4) return this.latch(0); this.turned = 0; this.body.setAngvel({ x: -0.24 * rate * this.e.x, y: -0.24 * rate * this.e.y, z: 0 }, true); return; } } // it knocks against its frame
        } else {
          const to = this.want * PI + this.peek; this.held = abs(to - this.turned) > 0.3 && abs(rate) < 0.6 ? (this.held ?? 0) + STEP : 0; const k = 34 * this.speed * (1 + 6 * this.held); // it pushes harder when something is in the way
          push = max(-90 * (1 + 4 * this.held), min(90 * (1 + 4 * this.held), (to - this.turned) * k)) - sqrt(k) * rate;
          if (this.want % 1 === 0 && !this.peek && abs(to - this.turned) < 0.008 && abs(rate) < 0.15) return this.latch(to);
        }
        push *= this.inertia * STEP; this.body.applyTorqueImpulse({ x: this.e.x * push, y: this.e.y * push, z: 0 }, true);
      }
      latch(at) { this.turned = at; this.shut = true; this.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); quat.setFromAxisAngle(this.e, at); this.body.setRotation(quat, true); this.body.setTranslation({ x: this.cx, y: this.cy, z: -this.thick / 2 }, true); }
    }
    const opened = () => { count++; };

    /* Loose things, and posts that stand under a lid and come up through it. */
    const path = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
    function solid(shape, deep, twist = 0) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, steps: twist ? 60 : 1, curveSegments: 1 }); g.translate(0, 0, -deep / 2);
      if (twist) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const a = twist * (p.getZ(i) - deep / 2), c = cos(a), s = sin(a), x = p.getX(i), y = p.getY(i); p.setXY(i, x * c - y * s, x * s + y * c); if (abs(n.getZ(i)) < 0.5) { const nx = n.getX(i), ny = n.getY(i); n.setXY(i, nx * c - ny * s, nx * s + ny * c); } } }
      return g;
    }
    // One letter at a size, in cells, about its own middle: its outline, and where that middle is from the start of its baseline.
    const cutLetters = new Map();
    function letter(ch, size, type) {
      const key = [ch, size, type.face, type.weight].join(); if (cutLetters.has(key)) return cutLetters.get(key);
      const k = 428 / size, loops = trace((q) => { q.scale(k, k); setType(q, size, type); q.fillText(ch, size * 0.15, size); }, 640, 620).map((l) => l.map(([a, b]) => [(a + 0.5) / k - size * 0.15, (b + 0.5) / k - size]));
      if (!loops.length) return null; loops.sort((a, b) => abs(area(b)) - abs(area(a))); const way = Math.sign(area(loops[0])), outer = loops.filter((l) => Math.sign(area(l)) === way), inner = loops.filter((l) => Math.sign(area(l)) !== way);
      const xs = outer.flat().map((q) => q[0]), ys = outer.flat().map((q) => q[1]), cx = (min(...xs) + max(...xs)) / 2, cy = (min(...ys) + max(...ys)) / 2, to = (l) => path(l.map(([a, b]) => [(a - cx) / CELL, (cy - b) / CELL]));
      const shape = outer.map((l) => { const s = new THREE.Shape(to(l)); for (const o of inner) if (holds(l, o[0])) s.holes.push(new THREE.Path(to(o))); return s; }), it = { shape, cx, cy }; cutLetters.set(key, it); return it;
    }
    const shapeOf = (name, w, h) => { const k = min(w, h); if (Object.hasOwn(SHAPES, name)) return new THREE.Shape(path(SHAPES[name].map(([x, y]) => [(x / 100) * k, (y / 100) * k]))); return letter(name, k * 112, font)?.shape ?? new THREE.Shape(path(SHAPES.square.map(([x, y]) => [(x / 100) * k, (y / 100) * k]))); };
    const hull = (g) => RAPIER.ColliderDesc.convexHull(new Float32Array(g.attributes.position.array)), things = [];
    class Thing {
      constructor(g, top, { gap = 0.075, density = 0.5 } = {}) {
        this.mesh = add(g, look(1, { uTop: top, uGap: gap })); this.mesh.visible = this.out = false;
        this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0, -50).setAngularDamping(0.25).setLinearDamping(0.05).setEnabled(false));
        world.createCollider(hull(g).setDensity(density).setFriction(0.5).setRestitution(0.35).setCollisionGroups(THING), this.body); things.push(this);
      }
      place(x, y, z, v = { x: 0, y: 0, z: 0 }, w = { x: 0, y: 0, z: 0 }) { meets(this); this.out = true; this.body.setEnabled(true); this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); this.body.setTranslation({ x, y, z }, true); this.body.setLinvel(v, true); this.body.setAngvel(w, true); }
      away() { this.out = false; this.body.setEnabled(false); }
    }
    const meets = (o) => { if (o.gone) { o.gone = false; o.body.collider(0).setCollisionGroups(THING); } };
    class Post {
      constructor(d, u) {
        const g = solid(shapeOf(u.post, d.w, d.h), DEEP, u.twist ?? 0); Object.assign(this, { d, up: -DEEP, rate: 0, tall: u.tall ?? 0.9 }); this.mesh = add(g, look(1, { uTop: topOf(u.on) }));
        this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(d.cx, d.cy, -DEEP * 1.5)); world.createCollider(hull(g).setCollisionGroups(PANEL).setFriction(0.4).setRestitution(0.5), this.body);
      }
      step() { const { d } = this, to = d.hang > 0.3 && d.hang < d.time - 0.45 ? this.tall : -DEEP - 0.05; this.rate += ((to - this.up) * (to > 0 ? 110 : 70) - (to > 0 ? 11 : 15) * this.rate) * STEP; this.up += this.rate * STEP; if (this.up < -DEEP) { this.up = -DEEP; this.rate = 0; } this.body.setNextKinematicTranslation({ x: d.cx, y: d.cy, z: this.up - DEEP / 2 }); }
    }

    /* Words that can stand up off the page, and come loose from it. */
    function cutOut(panel, s) {
      const { part } = panel, { size, type, lines } = lay(s, part.w * CELL, part.h * CELL, font), all = [], tall = min(0.5, max(0.1, size * 0.0024)); ruler.font = `${type.weight} ${size}px ${type.face}`; setType(ruler, size, type);
      for (const l of lines) { const lost = s.loose === true ? l.text : s.loose, from = l.text.indexOf(lost); if (from < 0) continue; for (let i = from; i < from + lost.length; i++) { const ch = l.text[i], cut = ch.trim() && letter(ch, size, type); if (!cut) continue; const x = l.x + ruler.measureText(l.text.slice(0, i + 1)).width - ruler.measureText(ch).width; const it = new Thing(solid(cut.shape, tall), clear(words(s)), { gap: tall / 8 }); it.home = [X(part.x + (x + cut.cx) / CELL), Y(part.y + (l.y + cut.cy) / CELL)]; all.push(it); } }
      all.tall = tall; all.gone = false; return all;
    }
    const raised = new Set();
    function stand(p, { free, high } = {}) { const all = p.letters[p.up]; if (!all) return; if (all.gone) { if (free) for (const r of raised) if (r.all === all) r.free = true; return; } all.gone = true; raised.add({ all, t: 0, free, high: high ?? all.tall / 2 }); all.forEach((l) => { l.place(...l.home, -all.tall / 2); l.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); }); }
    function lifting() {
      for (const r of raised) {
        r.t += STEP; const { all } = r, end = 0.42 + all.length * 0.07; all.forEach((l, i) => { const k = max(0, min(1, (r.t - i * 0.07) / 0.42)), z = -all.tall / 2 + (all.tall / 2 + r.high) * k * k * (3 - 2 * k) + 0.006; l.body.setNextKinematicTranslation({ x: l.home[0], y: l.home[1], z }); });
        if (r.free && r.t > end + 0.2) { raised.delete(r); const n = all.length; all.forEach((l, i) => { l.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); l.body.setLinvel({ x: spread(1.6) + (i - (n - 1) / 2) * 0.5, y: spread(1.4) - 0.6, z: 7 + spread(1.5) }, true); l.body.setAngvel({ x: spread(6), y: spread(6), z: spread(2) }, true); }); }
      }
    }

    const panels = tiles.map((t) => new Panel(t)); for (const p of parts) if (p.shaft === 'one') well(X(p.x + p.w / 2), Y(p.y + p.h / 2), p.w, p.h);
    for (const p of panels) { const u = p.t.under; if (!u) continue; const o = typeof u === 'string' ? (u === 'balls' ? { balls: 12 } : { loose: u }) : u; p.under = o; if (o.post) p.post = new Post(p, o); if (o.loose) p.load = new Thing(solid(shapeOf(o.loose, p.w, p.h), 0.36 * min(1, min(p.w, p.h))), topOf(o.on)); }

    /* The part of the page that does not move: everything no part covers, and the corners round a disc. */
    {
      const near = (all) => [...new Set(all.map((v) => round(v * 1e4) / 1e4))].sort((a, b) => a - b), ox = (W - grid[0]) / 2, oy = (H - grid[1]) / 2, xs = near([-ox, grid[0] + ox, ...parts.flatMap((p) => [p.x, p.x + p.w])]), ys = near([-oy, grid[1] + oy, ...parts.flatMap((p) => [p.y, p.y + p.h])]);
      const m = page ? look(5, { uId: 0, uFront: page.texture, uSize: new THREE.Vector2(W, H) }) : look(4, { uId: 0, uTop: clear(ground) });
      for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
        const free = (n) => { const cx = (xs[n] + xs[n + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; return n < xs.length - 1 && !parts.some((p) => cx > p.x && cx < p.x + p.w && cy > p.y && cy < p.y + p.h); }; if (!free(i)) continue; const from = i; while (free(i + 1)) i++;
        const [a, b, c, d] = [xs[from], xs[i + 1], ys[j], ys[j + 1]]; add(new THREE.PlaneGeometry(b - a, d - c), m).position.set(X((a + b) / 2), Y((c + d) / 2), 0); world.createCollider(RAPIER.ColliderDesc.cuboid((b - a) / 2, (d - c) / 2, SLAB / 2).setTranslation(X((a + b) / 2), Y((c + d) / 2), -SLAB / 2).setCollisionGroups(PANEL).setFriction(0.5).setRestitution(0.3), still);
      }
      for (const p of parts) if (p.round) {
        const cx = X(p.x + p.w / 2), cy = Y(p.y + p.h / 2), s = new THREE.Shape(path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + (a * p.w) / 2, cy + (b * p.h) / 2]))), hole = new THREE.Path(); hole.absarc(cx, cy, p.w / 2 - 1e-4, 0, 2 * PI, true); s.holes.push(hole);
        add(new THREE.ShapeGeometry(s, 128), m); const g = new THREE.ExtrudeGeometry(s, { depth: SLAB, bevelEnabled: false, curveSegments: 64 }).translate(0, 0, -SLAB), v = g.attributes.position; world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v.array), new Uint32Array(Array.from({ length: v.count }, (_, i) => i))).setCollisionGroups(PANEL).setFriction(0.5).setRestitution(0.3), still); g.dispose();
      }
      add(new THREE.PlaneGeometry(W * 3, H * 3), look(4, { uTop: clear(ink), uId: 0 })).position.z = -DEEP;
    }
    const plate = lift && add(new THREE.BoxGeometry(W, H, SLAB), look(0, { uFront: lift.texture, uSize: new THREE.Vector2(W, H), uGap: SLAB / 4, uSee: new THREE.Vector2(spec(options.lift).see ? 1 : 0, 0), uTone: new THREE.Vector2(spec(options.lift).see ? toneOf(spec(options.lift).see) : 1, 1) })), rising = { from: -1, over: 0.8, z: -DEEP - 1 };

    /* Balls: half ink and half ground, so that you can see them roll. One is the other colour. */
    const MANY = options.balls ?? (acts.some((a) => a.verb === 'burst') ? 520 : panels.some((p) => p.under?.balls) ? min(520, 40 + panels.reduce((n, p) => n + (p.under?.balls ?? 0), 0) * 2) : 0), R = 0.105, balls = [], pile = MANY ? new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), look(3), MANY) : null, SPECIAL = min(77, MANY - 1);
    if (pile) {
      const id = new Float32Array(MANY); for (let i = 0; i < MANY; i++) { id[i] = 1000 + i; const r = i === SPECIAL ? R * 2 : R * (0.8 + 0.5 * rnd()), body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0, -60).setLinearDamping(0.18).setAngularDamping(0.5).setEnabled(false)); world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(1).setFriction(0.45).setRestitution(0.5).setCollisionGroups(THING), body); balls.push({ body, r, out: false }); }
      pile.geometry.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 1)); pile.material.uniforms.uOne.value = 1000 + SPECIAL; pile.frustumCulled = false; scene.add(pile); trash.push(pile.geometry, pile);
    }
    let spare = 0; const toss = (x, y, z, v) => { for (let n = 0; n < MANY; n++) { spare = (spare + 1) % MANY; const b = balls[spare]; if (b.out) continue; meets(b); b.out = true; b.body.setEnabled(true); b.body.setTranslation({ x, y, z }, true); b.body.setLinvel(v, true); b.body.setAngvel({ x: spread(9), y: spread(9), z: 0 }, true); return b; } };
    const springs = new Map(); // where they are still to come up, and how many
    function gush() { for (const [p, left] of springs) { let n = left; for (let i = 0; i < 3 && n > 0; i++, n--) { const a = rnd() * 2 * PI, r = 0.34 * sqrt(rnd()); toss(p.cx + p.w * r * cos(a), p.cy + p.h * r * sin(a), -min(DEEP - 0.5, 2.2), { x: spread(2.4) - 1.8, y: spread(2.2) - 1.2, z: 12.4 + spread(2) }); } if (n > 0) springs.set(p, n); else springs.delete(p); } }
    function release(d) { if (d.load && !d.load.out) d.load.place(d.cx, d.cy, -1.2, { x: spread(0.8), y: spread(0.8), z: 13.6 + spread(1.2) }, { x: spread(2.6), y: spread(2.6), z: spread(5) }); for (let i = 0; i < (d.under.balls ?? 0); i++) toss(d.cx + spread(d.w / 4), d.cy + spread(d.h / 4), -min(DEEP - 0.6, 1.9 + (i % 6) * 0.16), { x: spread(1.1), y: spread(1.1), z: 14 + spread(1.5) }); }
    // Whatever is below the floor when it closes lets go of everything and drops, so that nothing is caught in a door.
    function close() { lean.to = 0; for (const o of [...things, ...balls]) if (o.out && o.body.translation().z < 0.35 && o.body.isDynamic()) { o.body.collider(0).setCollisionGroups(0); o.gone = true; o.body.setLinvel({ x: 0, y: 0, z: -9 }, true); } for (const p of panels) if (!p.door && !p.lost && p.want % 1) p.turn(ceil(p.want) - p.want); }

    /* The hand: something you can push things about with. */
    const hand = { x: 0, y: 0, on: false, body: world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, -80)) }; world.createCollider(RAPIER.ColliderDesc.cylinder(1.2, 0.42).setRotation(ON_X).setCollisionGroups(HAND).setFriction(0.1), hand.body);

    const lean = { is: 0, to: 0 }; let clock = 0, from = 0, nth = 0, playing = true, later = [];
    function act(a) {
      const each = (run) => a.tiles.forEach((t) => run(panels[tiles.indexOf(t)]));
      ({ open: () => each((p) => p.open(a.for)), turn: () => each((p) => p.turn(a.by ?? 1, a.speed)), drop: () => each((p) => p.drop()), burst: () => each((p) => springs.set(p, a.count ?? 160)), stand: () => each((p) => stand(p, { high: a.high })), loosen: () => each((p) => stand(p, { free: true })), lean: () => { lean.to = a.lean; }, rise: () => { rising.from = clock; rising.over = a.over ?? 0.8; }, close })[a.verb]();
    }
    const eyeAt = options.eye === undefined ? (t) => [-0.094 * W + 0.1625 * W * sin(t * 0.42) - 0.1875 * W * lean.is, -0.267 * H + 0.122 * H * cos(t * 0.31)] : typeof options.eye === 'function' ? options.eye : () => options.eye;
    [eye.x, eye.y] = eyeAt(0);
    function step() {
      if (later.length) { const now = later.filter((a) => a.at <= clock); later = later.filter((a) => a.at > clock); now.forEach(act); }
      while (playing && nth < acts.length && acts[nth].at <= clock - from + 1e-6) act(acts[nth++]);
      clock += STEP; lean.is += (lean.to - lean.is) * 3 * STEP; world.gravity = { x: -FALL * 0.62 * lean.is, y: -FALL * 0.1 * lean.is, z: -FALL };
      gush(); lifting(); for (const p of panels) { p.step(); if (p.post) p.post.step(); if (p.under && !p.post && p.hang > 0.3 && !p.thrown) { p.thrown = true; release(p); } }
      if (rising.from >= 0) { const k = min(1, (clock - rising.from) / rising.over); rising.z = -DEEP * (1 - k * k * (3 - 2 * k)); }
      hand.body.setNextKinematicTranslation(hand.on ? { x: hand.x, y: hand.y, z: 1.25 } : { x: hand.x, y: hand.y, z: 40 }); world.step();
      for (const t of things) if (t.out && t.body.translation().z < -DEEP - 0.8) t.away();
      for (const b of balls) if (b.out && b.body.translation().z < -DEEP - 0.3) { b.out = false; b.body.setEnabled(false); }
      const [ex, ey] = hand.on ? [hand.x * 0.62, hand.y * 0.7] : eyeAt(clock); eye.x += (ex - eye.x) * 2.6 * STEP; eye.y += (ey - eye.y) * 2.6 * STEP;
    }

    /* A moment, as a list of numbers. The picture is drawn from that and nothing else, so any moment can be gone back to. */
    const posts = panels.filter((p) => p.post).map((p) => p.post), LONG = 4 + panels.length * 9 + posts.length + (things.length + balls.length) * 8;
    function moment() {
      const m = new Float32Array(LONG); let i = 0; m[i++] = eye.x; m[i++] = eye.y; m[i++] = count; m[i++] = rising.z;
      for (const p of panels) { const a = p.body.translation(), r = p.body.rotation(); m.set([a.x, a.y, a.z, r.x, r.y, r.z, r.w, p.turned / PI, (p.shut ? 1 : 0) + (p.letters.front?.gone ? 2 : 0) + (p.letters.back?.gone ? 4 : 0) + (p.sunk ? 8 : 0)], i); i += 9; }
      for (const p of posts) m[i++] = p.up; for (const o of [...things, ...balls]) { if (o.out) { const a = o.body.translation(), r = o.body.rotation(); m.set([1, a.x, a.y, a.z, r.x, r.y, r.z, r.w], i); } i += 8; }
      return m;
    }
    const kept = [moment()]; let shown = kept[0], told = 0;
    function pose(m) {
      shown = m; let i = 4; if (m[2] !== told) { told = count = m[2]; for (const p of prints) if (p.live) p.draw(); }
      for (const p of panels) { const f = m[i + 8], u = p.mesh.material.uniforms; p.mesh.position.set(m[i], m[i + 1], m[i + 2]); p.mesh.quaternion.set(m[i + 3], m[i + 4], m[i + 5], m[i + 6]); p.mesh.visible = !(f & 8); u.uId.value = !seams && f & 1 ? 0 : p.id; if (p.letters.front) u.uFront.value = (f & 2 ? p.part.front.bare : p.part.front.whole).texture; if (p.letters.back) u.uBack.value = (f & 4 ? p.part.back.bare : p.part.back.whole).texture; i += 9; }
      if (plate) { plate.position.z = m[3] - SLAB / 2; plate.visible = m[3] > -DEEP; plate.material.uniforms.uId.value = !seams && m[3] === 0 ? 0 : 900; }
      for (const p of posts) { p.mesh.visible = m[i] > -DEEP + 0.02; p.mesh.position.set(p.d.cx, p.d.cy, m[i++] - DEEP / 2); }
      for (const t of things) { t.mesh.visible = !!m[i]; if (m[i]) { t.mesh.position.set(m[i + 1], m[i + 2], m[i + 3]); t.mesh.quaternion.set(m[i + 4], m[i + 5], m[i + 6], m[i + 7]); } i += 8; }
      if (pile) { balls.forEach((b, n) => { if (m[i]) mat.compose(vec.set(m[i + 1], m[i + 2], m[i + 3]), quat.set(m[i + 4], m[i + 5], m[i + 6], m[i + 7]), one.setScalar(b.r)); else mat.makeScale(0, 0, 0); pile.setMatrixAt(n, mat); i += 8; }); pile.instanceMatrix.needsUpdate = true; }
    }
    const CSS = [1, -1, 1];
    const sheetOf = (q, x, y, z) => { mat.makeRotationFromQuaternion(q); const e = [...mat.elements]; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) e[c * 4 + r] *= CSS[c] * CSS[r]; e[12] = x * CELL; e[13] = -y * CELL; e[14] = z * CELL; return e; }; // for matrix3d, in a page of a hundred to the cell

    return {
      at(t) { const n = round(t * RATE); if (kept.length <= n) { count = kept.at(-1)[2]; while (kept.length <= n) { step(); step(); kept.push(moment()); } } pose(kept[n]); },
      tick() { step(); }, show() { pose(moment()); },
      draw(pen, x, y, w, h, sharp = 3840) {
        const e = engine, z = pen.getTransform(), wide = abs(w * z.a), k = min(2, max(1, sharp / wide), e.most / wide, e.most / abs(h * z.d)), rw = max(2, round(wide * k)), rh = max(2, round(abs(h * z.d) * k)), u = e.line.uniforms;
        if (e.w !== rw || e.h !== rh) { e.w = rw; e.h = rh; renderer.setSize(rw, rh, false); e.target.setSize(rw, rh); u.uPixel.value.set(1 / rw, 1 / rh); }
        u.uWide.value = max(0.6, (rw / (W * CELL)) * 0.8); u.uInk.value.copy(shared.uInk.value); u.uGround.value.copy(shared.uGround.value);
        const n = 0.5, q = n / HIGH, ex = shown[0], ey = shown[1]; camera.position.set(ex, ey, HIGH); camera.updateMatrixWorld(); camera.projectionMatrix.makePerspective((-W / 2 - ex) * q, (W / 2 - ex) * q, (H / 2 - ey) * q, (-H / 2 - ey) * q, n, HIGH + DEEP * 3 + 10); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        renderer.setRenderTarget(e.target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.clear(); renderer.render(e.over, e.flat); pen.imageSmoothingQuality = 'high'; pen.drawImage(e.canvas, 0, 0, rw, rh, x, y, w, h);
      },
      state() { const out = { parts: {}, out: 0, high: 0, letters: 0, count: shown[2] }; let i = 4; for (const p of panels) { out.parts[p.name] = { turned: round(shown[i + 7] * 1000) / 1000 + 0, shut: !!(shown[i + 8] & 1) }; i += 9; } for (const p of posts) out.high = max(out.high, shown[i++]); const letters = new Set(panels.flatMap((p) => Object.values(p.letters).flat())); for (const t of [...things, ...balls]) { if (shown[i]) { out.out++; out.high = max(out.high, shown[i + 3]); if (letters.has(t)) out.letters++; } i += 8; } return out; },
      faces() {
        const ox = (W - grid[0]) / 2, oy = (H - grid[1]) / 2, half = new THREE.Quaternion(); let i = 4; const out = panels.map((p) => {
          const m = shown, q = new THREE.Quaternion(m[i + 3], m[i + 4], m[i + 5], m[i + 6]), n = new THREE.Vector3(0, 0, p.thick / 2).applyQuaternion(q), dx = m[i] - p.cx, dy = m[i + 1] - p.cy, z = m[i + 2], f = m[i + 8]; i += 9; half.setFromAxisAngle(p.e, PI);
          return { name: p.name, box: [(p.t.x + ox) * CELL, (p.t.y + oy) * CELL, p.w * CELL, p.h * CELL], matrix: sheetOf(q, dx + n.x, dy + n.y, z + n.z), back: sheetOf(q.clone().multiply(half), dx - n.x, dy - n.y, z - n.z), deep: z, shut: !!(f & 1), gone: !!(f & 8) };
        });
        if (plate) out.lift = { box: [0, 0, W * CELL, H * CELL], matrix: sheetOf(half.identity(), 0, 0, shown[3]), deep: shown[3], gone: !plate.visible }; return out;
      },
      view: () => ({ distance: HIGH * CELL, x: (shown[0] + W / 2) * CELL, y: (H / 2 - shown[1]) * CELL }),
      panels, hand, stand, do(a) { later.push(...compile([{ at: 0, ...a }]).map((b) => ({ ...b, at: clock + b.at }))); }, find: (x, y) => panels.find((p) => !p.lost && p.inside(x, y)),
      play(on = true) { playing = on; from = clock; nth = 0; if (on) count = 0; }, level: close,
      get over() { return clock - from; }, get busy() { return (playing && nth < acts.length) || later.length > 0 || springs.size > 0 || panels.some((p) => (!p.shut && !p.sunk)) || posts.some((p) => p.up > -DEEP) || [...raised].some((r) => r.free || r.t < 3) || [...things, ...balls].some((o) => o.out && o.body.isDynamic() && !o.body.isSleeping()); },
      free() { for (const t of trash) t.dispose(); for (const p of prints) p.free(); world.free(); },
    };
  }
}

/* On a page: it plays, and answers a pointer and the keyboard. */
function mount(canvas, options) {
  if (canvas.okFloor) return canvas.okFloor; const calm = matchMedia('(prefers-reduced-motion: reduce)'), floor = make(options), pen = canvas.getContext('2d'), [W, H] = floor.frame, off = new AbortController(), on = (el, name, run, more) => el.addEventListener(name, run, { signal: off.signal, ...more });
  if (!canvas.style.aspectRatio) canvas.style.aspectRatio = `${W} / ${H}`; let queued = 0, then = 0, owed = 0, seen = true, over = null, quiet, box = [0, 0, 1, 1]; const pads = [];
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight, d = min(2, devicePixelRatio || 1); if (!w || !h) return; canvas.width = round(w * d); canvas.height = round(h * d); const k = min(canvas.width / W, canvas.height / H); box = [(canvas.width - W * k) / 2, (canvas.height - H * k) / 2, W * k, H * k]; for (const { pad, face } of pads) Object.assign(pad.style, { left: `${canvas.offsetLeft + (box[0] + (face[0] / CELL) * k) / d}px`, top: `${canvas.offsetTop + (box[1] + (face[1] / CELL) * k) / d}px`, width: `${((face[2] / CELL) * k) / d}px`, height: `${((face[3] / CELL) * k) / d}px` }); draw(); };
  const draw = () => { pen.clearRect(0, 0, canvas.width, canvas.height); floor.draw(pen, ...box, 3200); };
  const run = (now) => { const f = floor.live(); if (!f || !seen || document.hidden) return void (queued = 0); owed = min(owed + (then ? (now - then) / 1000 : 0), 0.05); then = now; while (owed >= STEP) { f.tick(); owed -= STEP; } if (options.loop && playing && f.over >= (options.loop === true ? floor.long : options.loop)) f.play(); f.show(); draw(); queued = f.busy || (options.loop && playing) ? requestAnimationFrame(run) : 0; if (!queued) api.dispatch('ok-floor-rest'); };
  const wake = () => { if (!queued && floor.live()) { then = 0; queued = requestAnimationFrame(run); } }; let playing = !!options.plan?.length && !calm.matches;
  const press = (p, side = 1) => { const f = floor.live(); if (!f || !p) return; p.peek = 0; if (calm.matches) { if (!p.door) { p.want += 1; p.latch(p.want * PI); f.show(); draw(); } } else if (p.door) p.open(options.open ?? 1.7); else if (p.letters[p.up] && !p.letters[p.up].gone) f.stand(p, { free: true }); else p.turn(side); canvas.dispatchEvent(new CustomEvent('ok-floor', { bubbles: true, detail: { name: p.part.name, tile: p.name, side: p.door ? 'open' : p.up } })); wake(); };
  // Every piece of a part, one after another, from its one button.
  const together = (name) => { const f = floor.live(); if (!f) return; const all = f.panels.filter((q) => q.part.name === name), door = !!all[0].door; if (calm.matches) { if (door) return; for (const p of all) { p.want += 1; p.latch(p.want * PI); } f.show(); draw(); } else f.do(door ? { open: name, each: 0.05, for: options.open ?? 1.7 } : { turn: name, each: 0.05 }); canvas.dispatchEvent(new CustomEvent('ok-floor', { bubbles: true, detail: { name, tile: name, side: door ? 'open' : all[0].want % 2 ? 'back' : 'front' } })); wake(); };
  const where = (e) => { const f = floor.live(), r = canvas.getBoundingClientRect(), d = canvas.width / r.width; f.hand.x = (((e.clientX - r.left) * d - box[0]) / box[2] - 0.5) * W; f.hand.y = (0.5 - ((e.clientY - r.top) * d - box[1]) / box[3]) * H; return f; };
  const push = (p, f) => (f.hand.x - p.cx) * p.f.x + (f.hand.y - p.cy) * p.f.y, leave = () => { const f = floor.live(); if (!f) return; f.hand.on = false; if (over) over.peek = 0; over = null; wake(); if (options.loop && !calm.matches) quiet = setTimeout(() => { playing = true; f.play(); wake(); }, 5000); };
  if (options.press !== false) {
    on(canvas, 'pointermove', (e) => { if (!floor.live()) return; const f = where(e); if (calm.matches) { canvas.style.cursor = f.find(f.hand.x, f.hand.y) ? 'pointer' : ''; return; } f.hand.on = e.pointerType !== 'touch'; clearTimeout(quiet); if (playing && options.loop) { playing = false; f.play(false); f.level(); } const p = f.find(f.hand.x, f.hand.y); if (over && over !== p) over.peek = 0; over = p ?? null; canvas.style.cursor = p ? 'pointer' : ''; if (p && !p.door) p.peek = -0.07 * max(-1, min(1, push(p, f) / (p.reach / 2))); wake(); }); // it gives a little under the hand
    on(canvas, 'pointerleave', leave); on(canvas, 'click', (e) => { if (!floor.live()) return; const f = where(e), p = f.find(f.hand.x, f.hand.y); press(p, p && push(p, f) > 0 ? -1 : 1); if (matchMedia('(hover: none)').matches) leave(); });
    for (const p of options.parts) if (p.label) { const pad = Object.assign(document.createElement('button'), { type: 'button', textContent: p.label }); pad.style.cssText = 'position:absolute;pointer-events:none;background:none;border:0;padding:0;margin:0;overflow:hidden;text-indent:200%;white-space:nowrap'; on(pad, 'click', () => (p.split ? together(p.name) : press(floor.live()?.panels.find((q) => q.part.name === p.name)))); pads.push({ pad, face: [(p.at[0] + (W - floor.grid[0]) / 2) * CELL, (p.at[1] + (H - floor.grid[1]) / 2) * CELL, p.at[2] * CELL, p.at[3] * CELL] }); }
    canvas.after(...pads.map((p) => p.pad));
  }
  const watch = new ResizeObserver(size), sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); on(document, 'visibilitychange', wake);
  const api = (canvas.okFloor = {
    state: floor.state, floor, get running() { return !!queued; }, get playing() { return playing; }, pause() { playing = false; clearTimeout(quiet); const f = floor.live(); if (f) { f.play(false); f.level(); wake(); } }, play() { const f = floor.live(); if (!f) return; playing = true; f.play(); wake(); }, press: (name) => press(floor.live()?.panels.find((p) => p.name === name || p.part.name === name)), do(step) { if (calm.matches) { if (step.turn) api.press(step.turn); return; } floor.live()?.do(step); wake(); },
    dispatch: (name) => canvas.dispatchEvent(new CustomEvent(name, { bubbles: true })), destroy() { off.abort(); watch.disconnect(); sight.disconnect(); cancelAnimationFrame(queued); clearTimeout(quiet); for (const { pad } of pads) pad.remove(); floor.destroy(); delete canvas.okFloor; },
  });
  size(); watch.observe(canvas); sight.observe(canvas);
  api.ready = floor.ready.then(() => { const f = floor.live(); if (!f) return api; if (!playing) f.play(false); f.show(); draw(); wake(); return api; }, () => (draw(), api));
  return api;
}

globalThis.OKFloor = { make, read, mount, shapes: Object.keys(SHAPES), verbs: VERBS };
