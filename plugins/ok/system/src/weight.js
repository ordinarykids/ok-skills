// OK weight: flat things that fall, roll, knock into each other and come to rest. A table is a flat world seen from
// the side, measured in units, with 0, 0 at the bottom left. Planck (Box2D) moves it on in equal steps, so a moment
// always comes out the same.
//   OKWeight.record(scene, seconds)    works a scene out in full. Its frames can be drawn in any order: for a film
//   OKWeight.mount(canvas, { scene })  the same scene, live, with a hand in it: for a page
import { Box, Circle, Edge, MouseJoint, Polygon, RevoluteJoint, Vec2, World } from 'planck';

const STEP = 1 / 120, FPS = 30, HEAVY = -26;
const { PI, abs, asin, cos, hypot, max, min, round, sign, sin, sqrt } = Math;
const stop = (message) => { throw new Error('weight: ' + message); };
const BODY = ['x', 'y', 'turn', 'vx', 'vy', 'spin', 'density', 'friction', 'bounce', 'calm', 'settles', 'fixed', 'bullet', 'ghost', 'level'];
const KINDS = { disc: ['full', 'half', 'ring', 'nested', 'ruled', 'open'], slab: ['full', 'half', 'ruled', 'open', 'label'] };

// How wide and tall a letter is, from the typeface itself. Where there is no canvas, a fair guess.
let pen_;
function measured(text, size, weight, face, tight) {
  pen_ ??= globalThis.document ? document.createElement('canvas').getContext('2d') : null;
  if (!pen_) return { left: 0, right: 0.56 * size * text.length, up: 0.72 * size, down: 0, wide: 0.56 * size * text.length };
  pen_.font = `${weight} 100px ${face}`; pen_.letterSpacing = `${tight * 100}px`;
  const m = pen_.measureText(text), k = size / 100;
  return { left: -m.actualBoundingBoxLeft * k, right: m.actualBoundingBoxRight * k, up: m.actualBoundingBoxAscent * k, down: m.actualBoundingBoxDescent * k, wide: m.width * k };
}

export class Table {
  // `beat` is how many seconds one of the scene's own seconds is: a film counts in beats.
  constructor(scene, { width = 16, height = 9, beat = 1, face = 'Helvetica Neue, Helvetica, Arial, sans-serif', blocks = [] } = {}) {
    if (typeof scene !== 'function') stop('a scene is a function that is given the table: (t) => { t.line(0, 0.6, 16, 0.6); t.disc({ r: 1, x: 4, y: 8 }); }');
    Object.assign(this, { width, height, tall: height > width, beat, face, things: [], hits: [], clock: 0, plan: [], watch: [], touched: new Map() });
    this.world = new World({ gravity: { x: 0, y: HEAVY }, allowSleep: true });
    this.still = this.world.createBody(); // what never moves
    this.world.on('post-solve', (contact, impulse) => this.#meet(contact, impulse));
    for (const b of blocks) this.block(...b);
    scene(this);
  }
  get time() { return this.clock / this.beat; }

  // A landing is counted once, and only if it was hard enough to hear. How hard is the speed it took off the lighter of
  // the two: the force and not the first touch, because a slab that goes over has a corner on the ground all along.
  #meet(contact, { normalImpulses }) {
    const both = [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()], moving = both.filter((o) => o.isDynamic());
    const speed = normalImpulses.reduce((sum, n) => sum + n, 0) / min(...moving.map((o) => o.getMass()));
    if (speed < 1.2) return;
    const things = both.map((o) => this.things.find((t) => t.body === o)), key = things.map((t) => (t ? this.things.indexOf(t) : 'still')).sort().join(), last = this.touched.get(key) ?? -9;
    this.touched.set(key, this.clock);
    if (this.clock - last < 0.12) return;
    const { x } = contact.getWorldManifold(null)?.points?.[0] ?? moving[0].getPosition();
    this.hits.push({ at: this.clock, speed, x, names: things.map((t) => t?.name).filter(Boolean), down: moving.length === 1 });
  }

  // Something to do later, counted from the start, or from now.
  at(time, run) { if (typeof run !== 'function') stop('at(time, run) needs something to do.'); this.plan.push({ at: time * this.beat, run }); this.plan.sort((a, b) => a.at - b.at); this.wake?.(); return this; }
  after(time, run) { return this.at(this.time + time, run); }
  // Or as soon as something happens: 'page lands', 'ring hits page'. Once, and only from now on.
  when(said, run) { const it = moment(said), from = this.hits.length; this.watch.push(() => { if (!this.hits.slice(from).some((h) => fits(h, it))) return false; run(this); return true; }); }

  #add(thing, shapes, { x, y, turn = 0, vx = 0, vy = 0, spin = 0, density = 1, friction = 0.6, bounce = 0.12, calm = 0.05, settles = true, fixed = false, bullet = false, ghost = false, level = false }) {
    if (![x, y].every(Number.isFinite)) stop(`"${thing.name}" needs x and y, where its middle is, in units.`);
    const body = this.world.createBody({ type: fixed ? 'static' : 'dynamic', position: new Vec2(x, y), angle: turn, linearVelocity: new Vec2(vx, vy), angularVelocity: spin, angularDamping: calm, linearDamping: 0, bullet, fixedRotation: level });
    for (const shape of shapes) body.createFixture({ shape, density, friction, restitution: bounce, isSensor: ghost });
    const made = { tone: 'ink', ...thing, body, calm, settles };
    this.things.push(made); this.wake?.();
    return made;
  }
  // What a thing looks like goes one way, and how it moves the other.
  #split(what, asked, needs) {
    for (const key of needs) if (asked[key] === undefined) stop(`a ${what} needs ${needs.join(' and ')}.`);
    const moves = Object.fromEntries(Object.entries(asked).filter(([key]) => BODY.includes(key))), looks = Object.fromEntries(Object.entries(asked).filter(([key]) => !BODY.includes(key)));
    if (KINDS[what] && looks.kind && !KINDS[what].includes(looks.kind)) stop(`unknown kind of ${what}: ${looks.kind}. Choose ${KINDS[what].join(', ')}, or give it draw.`);
    return [looks, moves];
  }

  disc(asked) { const [looks, moves] = this.#split('disc', asked, ['r']); return this.#add({ shape: 'disc', kind: 'full', name: 'disc', ...looks }, [new Circle(looks.r)], moves); }
  slab(asked) { const [looks, moves] = this.#split('slab', asked, ['w', 'h']); return this.#add({ shape: 'slab', kind: looks.text ? 'label' : 'full', name: 'slab', ...looks }, [new Box(looks.w / 2, looks.h / 2)], moves); }
  // Any shape made of convex pieces, each a list of [x, y] round its own 0, 0: a cup, a letter, a wedge.
  solid(asked) { const [looks, moves] = this.#split('solid', asked, ['pieces']); return this.#add({ shape: 'solid', kind: 'full', name: 'solid', ...looks }, looks.pieces.map((p) => (p.length > 2 && p.length < 13 ? new Polygon(p.map(([x, y]) => new Vec2(x, y))) : stop('each piece of a solid is a convex shape of 3 to 12 corners.'))), moves); }

  // Type with weight: each letter is a thing of its own, set as it would be printed, with x at its left and y on its line.
  letters(text, { x, y, size, weight = 500, tight = -0.04, name = 'letters', ...rest }) {
    if (!(size > 0)) stop('letters need size, in units.');
    const all = [...text], set = [];
    all.forEach((letter, i) => {
      if (!letter.trim()) return;
      const before = measured(all.slice(0, i).join(''), size, weight, this.face, tight).wide, m = measured(letter, size, weight, this.face, 0), w = m.right - m.left, h = m.up + m.down;
      const [looks, moves] = this.#split('letter', { ...rest, x: x + before + m.left + w / 2, y: y - m.down + h / 2 }, []);
      set.push(this.#add({ shape: 'slab', kind: 'letter', name, text: letter, size, weight, w, h, from: [-m.left - w / 2, m.down - h / 2], ...looks }, [new Box(max(0.02, w * 0.48), h / 2)], moves));
    });
    return set;
  }

  // A line that things lie on. A hidden one is there and is not drawn.
  line(x1, y1, x2, y2, { hidden = false, friction = 0.8, bounce = 0.05, tone = 'ink', name = 'line' } = {}) {
    const fixture = this.still.createFixture({ shape: new Edge(new Vec2(x1, y1), new Vec2(x2, y2)), friction, restitution: bounce });
    const line = { shape: 'line', kind: 'line', name, ends: [x1, y1, x2, y2], hidden, tone, gone: () => { this.still.destroyFixture(fixture); this.#let(line); } };
    this.things.push(line);
    return line;
  }
  // Three lines that keep things in: the ground at this height, and both sides, far above the picture.
  tray(y = 0, { sides = true, ...rest } = {}) { if (sides) for (const x of [0, this.width]) this.line(x, -40, x, this.height + 200, { hidden: true, friction: 0 }); return this.line(-20, y, this.width + 20, y, rest); }

  // A part of the table that nothing can go into, such as where the words are. It is not drawn.
  block(x1, y1, x2, y2) { this.still.createFixture({ shape: new Box((x2 - x1) / 2, (y2 - y1) / 2, new Vec2((x1 + x2) / 2, (y1 + y2) / 2)), friction: 0.05, restitution: 0.05 }); }

  // A shelf on a hinge at one end. shelf.open() swings it down, and lets go of whatever lies on it.
  shelf(x, y, length, { hinge = 'left', name = 'shelf', tone = 'ink' } = {}) {
    const way = hinge === 'left' ? 1 : -1, body = this.world.createBody({ type: 'kinematic', position: new Vec2(x, y) });
    body.createFixture({ shape: new Box(length / 2, 0.05, new Vec2((way * length) / 2, -0.05)), friction: 0.5, restitution: 0.05 });
    const turnTo = (angle, rate) => { Object.assign(shelf, { want: -way * angle, rate }); this.wake?.(); };
    const shelf = { shape: 'shelf', kind: 'shelf', name, tone, body, length: way * length, want: 0, rate: 14, open: (angle = PI / 2, rate = 14) => turnTo(angle, rate), close: (rate = 8) => turnTo(0, rate) };
    this.things.push(shelf);
    return shelf;
  }

  // Holds a thing by one point, so that it can only turn there: a balance, a see-saw, a sign on a nail. `limit` is how far
  // it may turn either way, and `stiff` how hard it is to turn. `to` pins it to another thing and not to the table, as a pan
  // hangs from a beam. The two do not knock into each other. `spring` is how hard it is pulled back to how it was, as a
  // door or a shop's scales are, and its `calm` keeps that from swinging. pin.gone() lets go.
  pin(thing, x, y, { limit, stiff = 0, spring = 0, to } = {}) {
    const joint = this.world.createJoint(new RevoluteJoint({ enableLimit: limit !== undefined, lowerAngle: -(limit ?? 0), upperAngle: limit ?? 0, enableMotor: stiff > 0, maxMotorTorque: stiff, motorSpeed: 0 }, to?.body ?? this.still, thing.body, new Vec2(x, y)));
    // Its own turning is only a small part of a thing that hangs: `calm` has to slow the swing as well.
    const free = thing.body.getLinearDamping(); thing.body.setLinearDamping(max(free, thing.body.getAngularDamping()));
    const from = thing.body.getAngle(), pull = () => { if (!thing.pinned || !this.things.includes(thing)) return true; if (thing.body.isAwake()) thing.body.applyTorque(-spring * (thing.body.getAngle() - from + thing.calm * 0.25 * thing.body.getAngularVelocity()), false); };
    Object.assign(thing, { settles: false, pinned: true }); if (spring) { this.watch.push(pull); thing.body.setSleepingAllowed(false); } // or it would stop just short of where it is pulled to
    return { gone: () => { if (!thing.pinned) return; this.world.destroyJoint(joint); Object.assign(thing, { settles: true, pinned: false }); thing.body.setSleepingAllowed(true); thing.body.setLinearDamping(free); thing.body.setAwake(true); this.wake?.(); } };
  }
  free(...things) { for (const t of things.flat()) { t.body.setDynamic(); t.body.setAwake(true); } this.wake?.(); } // lets go of what was fixed
  push(thing, { vx = 0, vy = 0, spin }) { thing.body.setAwake(true); thing.body.setLinearVelocity(new Vec2(vx, vy)); if (spin !== undefined) thing.body.setAngularVelocity(spin); this.wake?.(); }

  #let(thing) { this.things = this.things.filter((t) => t !== thing); }
  take(...things) { if (!things.flat().length) return; for (const t of things.flat()) { if (this.hold?.getBodyB() === t.body) this.drop(); if (t.body && this.things.includes(t)) this.world.destroyBody(t.body); this.#let(t); } this.wake?.(); }
  // Lets go of whatever has fallen out of sight, or rolls on away from it. For a page, which may run all day.
  sweep() { this.take(this.things.filter((t) => { if (!t.body?.isDynamic() || t.pinned) return false; const { x, y } = t.body.getPosition(), v = t.body.getLinearVelocity().x, far = 3 + (t.r ?? hypot(t.w ?? 6, t.h ?? 6) / 2); return y < -14 || (x < -far && v < -0.3) || (x > this.width + far && v > 0.3); })); }

  // Everything that lies on something pinned, or on something that does.
  #riding() {
    const all = new Set(this.things.filter((t) => t.pinned && t.body?.isDynamic() && t.body.isAwake()).map((t) => t.body));
    for (const body of all) for (let c = body.getContactList(); c; c = c.next) if (c.other.isDynamic() && c.contact.isTouching()) all.add(c.other);
    return all;
  }
  step() {
    while (this.plan.length && this.plan[0].at <= this.clock + 1e-9) this.plan.shift().run(this);
    // Round things roll on for ever, and a pile of them creeps. What is nearly still, and lies on something, is held back, as it is on a real table.
    // Not what rides on something pinned, or a full jar would hold back the scales it stands on.
    const riding = this.#riding();
    for (const t of this.things) if (t.settles && t.body?.isDynamic() && t.body.isAwake()) { const slow = t.body.getLinearVelocity().length() < 0.35 && abs(t.body.getAngularVelocity()) < 1.2 && t.body.getContactList(); t.body.setLinearDamping(slow && !riding.has(t.body) ? 8 : 0); t.body.setAngularDamping(slow ? 8 : t.calm); }
    for (const t of this.things) if (t.kind === 'shelf') t.body.setAngularVelocity(max(-t.rate, min(t.rate, (t.want - t.body.getAngle()) * 22)));
    this.watch = this.watch.filter((look) => !look(this)); // each looks at every step, until it says it is done
    this.world.step(STEP, 10, 8);
    this.clock += STEP;
    // A heap that has all but stopped locks, as grains do. Without this it creeps for half a minute, too slowly to see.
    const heap = this.things.filter((t) => (t.settles || t.pinned) && t.body?.isDynamic() && t.body.isAwake());
    this.quiet = heap.length && !this.hold && heap.every((t) => t.body.getLinearVelocity().length() < 0.12 && abs(t.body.getAngularVelocity()) < (t.pinned ? 0.002 : 0.4)) ? (this.quiet ?? 0) + STEP : 0;
    if (this.quiet > 0.6) for (const t of heap) t.body.setAwake(false);
  }

  // Everything there is to draw, right now. It is a copy, so a film can go back to it after the scene has moved on.
  pose() {
    return this.things.filter((t) => !t.hidden).map(({ body, ...looks }) => {
      if (!body) return { ...looks, x: 0, y: 0, turn: 0, moves: false };
      const { x, y } = body.getPosition();
      return { ...looks, x, y, turn: body.getAngle(), moves: body.isDynamic() && body.isAwake() && (body.getLinearVelocity().length() > 0.3 || abs(body.getAngularVelocity()) > 0.3) };
    });
  }
  // Is it still going? Not while everything lies still and nothing is planned.
  get busy() { return Boolean(this.hold) || this.plan.length > 0 || this.things.some((t) => (t.body?.isDynamic() && t.body.isAwake()) || (t.kind === 'shelf' && abs(t.want - t.body.getAngle()) > 0.002)); }

  /* A hand. */
  find(x, y) { const p = new Vec2(x, y); return this.things.findLast((t) => { if (!t.body?.isDynamic()) return false; for (let f = t.body.getFixtureList(); f; f = f.getNext()) if (f.testPoint(p)) return true; return false; }) ?? null; }
  grab(x, y) {
    const best = this.find(x, y); if (!best) return null;
    this.drop(); best.body.setAwake(true);
    this.hold = this.world.createJoint(new MouseJoint({ maxForce: 900 * best.body.getMass(), frequencyHz: 5, dampingRatio: 0.9 }, this.still, best.body, new Vec2(x, y)));
    return best;
  }
  move(x, y) { this.hold?.setTarget(new Vec2(x, y)); }
  drop() { if (this.hold) this.world.destroyJoint(this.hold); this.hold = null; }
}

// Works a scene out once and keeps every frame, 30 to a second.
export function record(scene, seconds, options) {
  const table = new Table(scene, options), frames = [table.pose()], count = round(seconds * FPS), each = round(1 / FPS / STEP);
  for (let f = 0; f < count; f++) { for (let i = 0; i < each; i++) table.step(); frames.push(table.pose()); }
  return { frames, hits: table.hits, table, at: (f) => frames[max(0, min(count, round(f)))] };
}

const moment = (said) => { const [, one, what, other] = /^(.+?) (lands|hits (.+))$/.exec(said) ?? stop(`"${said}" is not a moment. Say 'page lands' or 'ring hits page', with the names of things.`); return { one, what, other }; };
const fits = (h, { one, what, other }) => (what === 'lands' ? h.down && h.names.includes(one) : one === other ? h.names.filter((n) => n === one).length > 1 : h.names.includes(one) && h.names.includes(other));
// When something happens, in seconds. 'page lands' is its hardest landing on something that does not move, and 'ring hits
// page' the first time that one meets the other. What is knocked is pressed into the ground as well, which is no landing.
export function when({ hits: all_, table }, said, from = 0) {
  const hits = all_.filter((h) => h.at >= from);
  const { one, what, other } = moment(said);
  const names = [...new Set([...table.things.map((t) => t.name), ...hits.flatMap((h) => h.names)])];
  for (const name of [one, other].filter(Boolean)) if (!names.includes(name)) stop(`nothing is called ${name}. There is ${names.join(', ') || 'nothing at all'}.`);
  const knocked = hits.filter((h) => !h.down && h.names.includes(one)), landings = hits.filter((h) => h.down && h.names.includes(one)), own = landings.filter((h) => !knocked.some((k) => abs(k.at - h.at) < 0.05));
  const all = what === 'lands' ? (own.length ? own : landings) : hits.filter((h) => fits(h, { one, what, other }));
  if (!all.length) stop(`"${said}" does not happen before the end, or is too soft to hear.`);
  return (what === 'lands' ? all.reduce((a, b) => (b.speed > a.speed ? b : a)) : all[0]).at;
}

// What there is to hear: the hardest landings, no two of them at once, softer when there are many.
export function knocks({ hits }, { from = 0, until = Infinity, most = 24, loud = 1, width = 16 } = {}) {
  const heard = [];
  for (const h of [...hits].sort((a, b) => b.speed - a.speed)) if (heard.length < most && h.at >= from && h.at < until && heard.every((o) => abs(o.at - h.at) > 0.06)) heard.push(h);
  const soft = loud / sqrt(max(1, heard.length / 9));
  return heard.sort((a, b) => a.at - b.at).map((h) => ({ play: h.speed > 5 ? 'thud' : 'tap', at: h.at, level: soft * min(1, 0.25 + h.speed / 24), pitch: 0.8 + 0.05 * ((abs(h.x) * 7) % 5), pan: max(-0.6, min(0.6, ((h.x / width) * 2 - 1) * 0.7)) }));
}

/* How things look. Lengths are in units, so the pen is turned upright first: y goes up. Every one is flat ink. */
const LINE = 0.05, REST = 0.012; // things rest a hair above what they lie on, so lines are drawn that much higher
const ring = (pen, r) => { pen.beginPath(); pen.arc(0, 0, r, 0, 2 * PI); };
const box = (pen, w, h) => { pen.beginPath(); pen.rect(-w / 2, -h / 2, w, h); };
const edge = (r) => LINE * 2 * min(1, 0.35 + r / 2); // small things have a finer line
function text(pen, words, size, weight, face, tight, place) { pen.scale(1, -1); pen.font = `${weight} ${size}px ${face}`; pen.letterSpacing = `${size * tight}px`; if (place) { pen.textAlign = 'left'; pen.textBaseline = 'alphabetic'; pen.fillText(words, place[0], -place[1]); } else { pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(words, size * tight * 0.5, size * 0.04); } }
const DRAW = {
  disc: {
    full(pen, { r }) { ring(pen, r); pen.fill(); },
    open(pen, { r }, { ground }) { const wide = edge(r); ring(pen, r - wide / 2); pen.lineWidth = wide; pen.stroke(); pen.fillStyle = ground; pen.fill(); },
    half(pen, { r }, colours) { DRAW.disc.open(pen, { r }, colours); pen.beginPath(); pen.arc(0, 0, r, 0, PI); pen.fillStyle = pen.strokeStyle; pen.fill(); },
    ring(pen, { r }) { ring(pen, r); pen.arc(0, 0, r * 0.54, 0, 2 * PI, true); pen.fill(); },
    nested(pen, { r }) { pen.beginPath(); for (let i = 0; i < 4; i++) { const out = r * (1 - i * 0.25); pen.moveTo(out, 0); pen.arc(0, 0, out, 0, 2 * PI); pen.moveTo(out - r * 0.125, 0); pen.arc(0, 0, out - r * 0.125, 0, 2 * PI, true); } pen.fill(); },
    ruled(pen, { r }) { const n = 6, band = (2 * r) / (2 * n - 1), angle = (y) => asin(max(-1, min(1, y / r))); pen.beginPath(); for (let i = 0; i < n; i++) { const [a, b] = [angle(-r + 2 * i * band), angle(-r + (2 * i + 1) * band)]; pen.moveTo(r * cos(a), r * sin(a)); pen.arc(0, 0, r, a, b); pen.arc(0, 0, r, PI - b, PI - a); pen.closePath(); } pen.fill(); },
  },
  slab: {
    full(pen, { w, h }) { box(pen, w, h); pen.fill(); },
    open(pen, { w, h }, { ground }) { const wide = edge(min(w, h) / 2); box(pen, w - wide, h - wide); pen.fillStyle = ground; pen.fill(); pen.lineWidth = wide; pen.stroke(); },
    half(pen, { w, h }, colours) { DRAW.slab.open(pen, { w, h }, colours); pen.fillStyle = pen.strokeStyle; pen.fillRect(-w / 2, 0, w, h / 2); },
    ruled(pen, { w, h }) { const n = max(2, round(h / 0.36)), band = h / (2 * n - 1); for (let i = 0; i < n; i++) pen.fillRect(-w / 2, -h / 2 + 2 * i * band, w, band); },
    label(pen, { w, h, text: words, size = h * 0.56, weight = 500 }, { ground, face }) { box(pen, w, h); pen.fill(); pen.fillStyle = ground; text(pen, words ?? '', size, weight, face, -0.03); },
    letter(pen, { text: letter, size, weight, from }, { face }) { text(pen, letter, size, weight, face, 0, from); },
  },
  solid: { full(pen, { pieces }) { pen.beginPath(); for (const p of pieces) { const area = p.reduce((sum, [x, y], n) => { const [a, b] = p[(n + 1) % p.length]; return sum + x * b - a * y; }, 0); (area > 0 ? p : p.toReversed()).forEach(([x, y], n) => pen[n ? 'lineTo' : 'moveTo'](x, y)); pen.closePath(); } pen.fill(); } }, // one path, all the same way round, so no seam shows
  line: { line(pen, { ends: [x1, y1, x2, y2] }) { pen.beginPath(); pen.moveTo(x1, y1 - LINE + REST); pen.lineTo(x2, y2 - LINE + REST); pen.lineWidth = LINE * 2 + REST * 2; pen.stroke(); } },
  shelf: { shelf(pen, { length }) { pen.fillRect(min(0, length), -LINE * 2, abs(length), LINE * 2 + REST * 2); } },
};
// Where the picture is: its middle in units, and how many pixels a unit is. The ground is at the foot of the frame, whatever its shape.
const looking = ({ w, h, width = 16, view }) => { const flat = w / width; return { unit: flat * (view?.zoom ?? 1), x: view?.x ?? width / 2, y: view?.y ?? h / flat / 2 }; };
// view: { x, y, zoom } is what is in the middle of the picture, and how near it is. 1 fits the width of the table.
export function paint(pen, pose, { w, h, width = 16, ink, ground, tint, view, face = 'sans-serif' }) {
  const at = looking({ w, h, width, view }), tones = { ink, ground, tint };
  pen.save(); pen.translate(w / 2, h / 2); pen.scale(at.unit, -at.unit); pen.translate(-at.x, -at.y);
  for (const p of pose) {
    const colour = tones[p.tone] ?? ink;
    pen.save(); pen.translate(p.x, p.y); pen.rotate(p.turn); pen.fillStyle = pen.strokeStyle = colour;
    if (p.draw) p.draw(pen, p, { ink: colour, ground, tint, face }); else (DRAW[p.shape][p.kind] ?? DRAW[p.shape].full)(pen, p, { ground, tint, face });
    pen.restore();
  }
  pen.restore();
}
// What stands at a place in the picture, in pixels, or null. For seeing that nothing lies over the words.
export function over(pose, x, y, frame) {
  const at = looking(frame), px = at.x + (x - frame.w / 2) / at.unit, py = at.y - (y - frame.h / 2) / at.unit;
  return pose.findLast((p) => {
    const [dx, dy] = [px - p.x, py - p.y], [c, s] = [cos(-p.turn), sin(-p.turn)], [u, v] = [dx * c - dy * s, dx * s + dy * c];
    if (p.shape === 'disc') return hypot(u, v) < p.r;
    if (p.shape === 'slab') return abs(u) < p.w / 2 && abs(v) < p.h / 2;
    if (p.shape === 'solid') return p.pieces.some((piece) => { const sides = piece.map(([a, b], n) => { const [c, d] = piece[(n + 1) % piece.length]; return sign((c - a) * (v - b) - (d - b) * (u - a)); }); return sides.every((k) => k >= 0) || sides.every((k) => k <= 0); });
    return false;
  }) ?? null;
}
export const spot = (pose, name, frame) => { const p = pose.findLast((each) => each.name === name); if (!p) return null; const at = looking(frame); return { x: frame.w / 2 + (p.x - at.x) * at.unit, y: frame.h / 2 - (p.y - at.y) * at.unit, r: (p.r ?? min(p.w ?? 0, p.h ?? 0) / 2) * at.unit }; };

// The same chance every time: chance(7) gives a function that gives numbers from 0 to 1.
export function chance(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* On a page. The table runs while it is in view and something on it moves, and draws nothing once it lies still.
   scene     (t) => { … }. On a page its times are seconds
   across    how many units wide it is, or (pixels) => units. 16, and 9 on a narrow page
   avoid     a selector: nothing may fall on these. They have to lie over the canvas
   hand      false for a table that nothing can be picked up from
   press     (thing, table) => … when one is pressed. A table with this is for choosing, so nothing on it can be picked up
   ready, tick     (table) => … when there is a new table, and each time it is drawn */
export function mount(canvas, { scene, across = (w) => (w < 760 ? 9 : 16), avoid, hand = true, press, ready, tick, colours = {} } = {}) {
  const pen = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)'), off = new AbortController(), listen = (on, name, act) => on.addEventListener(name, act, { signal: off.signal });
  let table, size = null, queued = 0, then = 0, owed = 0, seen = false, held = false, playing = true;

  const draw = () => {
    const css = getComputedStyle(canvas), v = (name) => css.getPropertyValue(name).trim();
    pen.clearRect(0, 0, canvas.width, canvas.height);
    paint(pen, table.pose(), { w: canvas.width, h: canvas.height, width: size.across, ink: v('--ok-content-primary'), ground: v('--ok-background-primary'), tint: v('--ok-background-accent') || v('--ok-spot'), face: css.fontFamily, ...colours });
    tick?.(table);
  };
  // With less motion asked for, everything is where it ends up, at once.
  const settle = () => { for (let i = 0; i < 2400 && table.busy; i++) table.step(); table.sweep(); draw(); };
  const run = (now) => {
    queued = 0;
    if (!seen || !playing || document.hidden || off.signal.aborted) return;
    queued = -1; // what is woken by what happens here goes on with the next frame anyway
    owed = min(owed + (then ? max(0, now - then) / 1000 : STEP), 0.05); then = now;
    while (owed >= STEP) { table.step(); owed -= STEP; }
    table.sweep(); draw();
    queued = table.busy ? requestAnimationFrame(run) : 0;
  };
  let settling = false;
  const wake = () => {
    if (!size || off.signal.aborted) return;
    if (calm.matches) { if (!settling) { settling = true; queueMicrotask(() => { if (!off.signal.aborted) settle(); settling = false; }); } return; } // once, after everything that was asked for together
    if (!queued) { then = 0; queued = requestAnimationFrame(run); }
  };

  // Where nothing may fall, in units, with some room round it. It would hold up what lands on it, so the space above it is closed too.
  const blocks = () => {
    if (!avoid) return [];
    const box = canvas.getBoundingClientRect(), { h, unit } = size;
    return [...document.querySelectorAll(avoid)].map((node) => node.getBoundingClientRect()).filter((r) => r.width && r.bottom > box.top + 1 && r.top < box.bottom - 1)
      .map((r) => [(r.left - box.left) / unit - (r.left - box.left < unit * 1.5 ? 4 : 0.3), (h - (r.bottom - box.top)) / unit - 0.25, (r.right - box.left) / unit + (box.right - r.right < unit * 1.5 ? 4 : 0.3), h / unit + 220]);
  };
  const make = () => { held = false; canvas.style.cursor = ''; table = new Table(scene, { width: size.across, height: size.h / size.unit, face: getComputedStyle(canvas).fontFamily, blocks: blocks() }); table.wake = wake; ready?.(table); draw(); wake(); };
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || off.signal.aborted) return;
    const wide = typeof across === 'function' ? across(w) : across, before = size, d = min(2, devicePixelRatio || 1);
    size = { w, h, across: wide, unit: w / wide };
    canvas.width = round(w * d); canvas.height = round(h * d);
    // A table that is only larger or smaller goes on as it was. One of another shape, or with words in another place, starts again.
    if (!before || before.across !== wide || abs(before.h / before.unit - h / size.unit) > 0.6 || (avoid && before.w !== w)) make(); else draw();
  };

  const where = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / size.unit, (r.bottom - e.clientY) / size.unit]; };
  listen(canvas, 'click', (e) => { const got = press && size && table.find(...where(e)); if (got) press(got, table); });
  listen(canvas, 'pointerdown', (e) => { if (!size || !hand || press || calm.matches || e.button || !table.grab(...where(e))) return; held = true; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; wake(); });
  listen(canvas, 'pointermove', (e) => { if (!size) return; if (held) { table.move(...where(e)); wake(); } else if (e.pointerType === 'mouse') canvas.style.cursor = (press || (hand && !calm.matches)) && table.find(...where(e)) ? (press ? 'pointer' : 'grab') : ''; });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, name, () => { if (!held) return; held = false; table.drop(); canvas.style.cursor = ''; wake(); });
  listen(document, 'visibilitychange', wake);

  const watch = new ResizeObserver(fit), sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }, { threshold: 0.2 });
  document.fonts.ready.then(() => { if (off.signal.aborted) return; fit(); watch.observe(canvas); sight.observe(canvas); });
  return (canvas.okWeight = {
    get table() { return table; }, get playing() { return playing; },
    again() { if (size) make(); }, wake,
    pause() { playing = false; }, play() { playing = true; wake(); },
    destroy() { off.abort(); watch.disconnect(); sight.disconnect(); cancelAnimationFrame(queued); delete canvas.okWeight; },
  });
}

globalThis.OKWeight = { Table, record, when, knocks, paint, over, spot, chance, mount };
