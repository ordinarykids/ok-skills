// Flat things with weight: the engine by itself, with no page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Table, chance, knocks, over, paint, record, spot, when } from '../system/src/weight.js';
import { source } from '../system/tools/build-weight.mjs';

const near = (a, b, by, say) => assert.ok(Math.abs(a - b) <= by, `${say}: ${a} is not within ${by} of ${b}`);
const run = (t, seconds) => { for (let i = 0; i < seconds * 120; i++) t.step(); return t; };
const of = (t, name) => t.pose().find((p) => p.name === name);
// A pen that keeps what it was told.
const paper = () => { const did = []; return { did, pen: new Proxy({}, { get: (_, key) => (...a) => did.push([key, ...a]), set: (_, key, v) => did.push([key, v]) }) }; };

test('the engine in js/ is the one in src/, with its licence, and small', async () => {
  const built = readFileSync(new URL('../system/js/ok.weight.js', import.meta.url), 'utf8');
  assert.ok(built === await source(), 'run npm run build');
  assert.match(built.slice(0, 400), /Planck.*MIT/is); assert.ok(built.length < 300000);
});
test('a thing falls, lands once, and lies on the line', () => {
  const r = record((t) => { t.line(0, 1, 16, 1); t.disc({ name: 'ball', r: 1, x: 4, y: 8 }); }, 4);
  assert.equal(r.frames.length, 121); near(r.at(120)[1].y, 2, 0.05, 'it lies on the line'); assert.equal(r.at(120)[1].moves, false); assert.equal(r.at(8)[1].moves, true);
  near(when(r, 'ball lands'), Math.sqrt((2 * 6) / 26), 0.06, 'when is worked out from the fall');
});
test('the same scene is always the same, in whatever order its frames are asked for', () => {
  const scene = (t) => { const by = chance(5); t.tray(0.5); for (let i = 0; i < 30; i++) t.at(i * 0.05, () => t.disc({ r: 0.3 + by() * 0.4, x: 4 + by() * 8, y: 10, vx: by() - 0.5 })); };
  const a = record(scene, 3), b = record(scene, 3), last = JSON.stringify(a.at(90)); JSON.stringify(a.at(3));
  assert.equal(last, JSON.stringify(b.at(90))); assert.equal(JSON.stringify(a.at(90)), last); assert.deepEqual(a.at(999), a.at(90));
});
test('a heap of round things comes to rest, and stays in its tray', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const by = chance(seed), t = new Table((t) => { t.tray(0.5); for (let i = 0; i < 40; i++) t.at(i * 0.05, () => t.disc({ r: 0.25 + by() * 0.6, x: 3 + by() * 10, y: 11 })); });
    let took = 0; while (t.busy && took < 12) { t.step(); took += 1 / 120; }
    assert.ok(took < 12, `heap ${seed} still moves after 12 seconds`);
    for (const p of t.pose()) if (p.shape === 'disc') assert.ok(p.x > 0 && p.x < 16 && p.y > 0.5, 'nothing went through a wall');
  }
});
test('a scene can count in beats', () => {
  const at = []; record((t) => { t.at(2, () => at.push(t.time)); t.at(1, () => t.after(0.5, () => at.push(t.time))); }, 3, { beat: 0.6 });
  assert.equal(at.length, 2); near(at[0], 1.5, 0.02, 'after'); near(at[1], 2, 0.02, 'at');
});
test('a page knocked over by a ring: the first touch and the hardest landing have names', () => {
  const r = record((t) => { t.line(-9, 0.6, 30, 0.6); t.slab({ name: 'page', w: 3, h: 6, x: 9, y: 3.6, density: 0.5, friction: 1.2 }); t.disc({ name: 'ring', kind: 'ring', r: 1.2, x: -2, y: 4.6, vx: 20, vy: 6, spin: -9, density: 2.5, bullet: true }); }, 4);
  const hit = when(r, 'ring hits page'), down = when(r, 'page lands');
  assert.ok(hit > 0.2 && hit < 1, `hit at ${hit}`); assert.ok(down > hit + 0.4, `down at ${down}, after ${hit}`);
  near(Math.abs(Math.sin(r.at(119).find((p) => p.name === 'page').turn)), 1, 0.05, 'it lies on its side');
  assert.throws(() => when(r, 'deck lands'), /nothing is called deck\. There is .*page/); assert.throws(() => when(r, 'page falls'), /not a moment/); assert.throws(() => when(r, 'ring hits line and'), /nothing is called/);
});
test('a balance tips to the heavier side, comes back to level, and lets go', () => {
  const t = new Table((t) => { const beam = t.slab({ name: 'beam', w: 12, h: 0.4, x: 8, y: 4, calm: 2 }); t.pin(beam, 8, 4.6, { limit: 0.3 }); t.beam = beam; });
  run(t, 1); near(of(t, 'beam').turn, 0, 0.01, 'level');
  const box = t.slab({ name: 'left', w: 1, h: 1, x: 3.6, y: 5 }); run(t, 3); near(of(t, 'beam').turn, 0.3, 0.02, 'down on the left, as far as it may go'); assert.equal(t.busy, false, 'and at rest there');
  const other = t.slab({ name: 'right', w: 1, h: 1, x: 12.4, y: 8, density: 1.5 }); run(t, 3); near(of(t, 'beam').turn, -0.3, 0.02, 'down on the right');
  t.take(box, other); run(t, 5); near(of(t, 'beam').turn, 0, 0.04, 'level again');
  const pin = new Table((t) => { const s = t.slab({ name: 'sign', w: 2, h: 1, x: 8, y: 5 }); t.held = t.pin(s, 8, 5.4); }); run(pin, 2); near(of(pin, 'sign').y, 5, 0.05, 'it hangs'); assert.equal(pin.busy, false, 'and comes to rest');
  pin.held.gone(); run(pin, 1); assert.ok(of(pin, 'sign').y < 0, 'then it falls');
});
test('a shelf lets go, what was fixed is freed, and what lay on something taken away falls', () => {
  const t = new Table((t) => { t.line(0, 0, 16, 0); t.s = t.shelf(2, 5, 4); t.disc({ name: 'on', r: 0.5, x: 4, y: 5.6 }); t.f = t.slab({ name: 'held', w: 1, h: 1, x: 12, y: 6, fixed: true }); t.under = t.slab({ name: 'under', w: 2, h: 3, x: 9, y: 1.5 }); t.disc({ name: 'top', r: 0.4, x: 9, y: 3.5 }); });
  run(t, 3); near(of(t, 'on').y, 5.5, 0.05, 'it lies on the shelf'); assert.equal(of(t, 'held').y, 6); near(of(t, 'top').y, 3.4, 0.05, 'on top'); assert.equal(t.busy, false);
  t.s.open(); t.free(t.f); t.take(t.under); assert.equal(t.busy, true); run(t, 3);
  near(of(t, 'on').y, 0.5, 0.05, 'off the shelf'); near(of(t, 'held').y, 0.5, 0.05, 'freed'); near(of(t, 'top').y, 0.4, 0.05, 'down'); assert.equal(of(t, 'under'), undefined);
});
test('letters stand where they would be printed, and each can fall', () => {
  const t = new Table((t) => { t.line(0, 1, 16, 1); t.word = t.letters('On it', { x: 1, y: 5, size: 3, fixed: true }); });
  assert.deepEqual(t.word.map((l) => l.text), ['O', 'n', 'i', 't']); assert.ok(t.word.every((l, i, all) => !i || l.body.getPosition().x > all[i - 1].body.getPosition().x));
  run(t, 1); near(t.word[0].body.getPosition().y, 5 + 0.36 * 3, 0.01, 'held'); t.free(t.word[3]); run(t, 3); near(t.word[3].body.getPosition().y - 1, 1, 0.5, 'on the line'); near(t.word[0].body.getPosition().y, 5 + 0.36 * 3, 0.01, 'still held');
});
test('nothing can go where the words are', () => {
  const t = new Table((t) => { t.tray(0.5); for (let i = 0; i < 25; i++) t.disc({ r: 0.4, x: 1 + i * 0.6, y: 12 + (i % 3) }); }, { blocks: [[0, 4, 9, 40]] });
  run(t, 6); for (const p of t.pose()) if (p.shape === 'disc') assert.ok(p.x > 9 - 0.4 || p.y > 40 || p.y < 4, `${p.x}, ${p.y} is among the words`);
});
test('a hand picks up, carries and lets go, and taking a held thing away is safe', () => {
  const t = new Table((t) => { t.line(0, 0, 16, 0); t.disc({ name: 'ball', r: 1, x: 4, y: 1 }); }); run(t, 1);
  assert.equal(t.grab(12, 5), null); assert.equal(t.grab(4, 1).name, 'ball'); t.move(10, 6); run(t, 1.5); near(of(t, 'ball').x, 10, 0.3, 'carried'); near(of(t, 'ball').y, 6, 0.6, 'and up'); assert.equal(t.busy, true);
  t.drop(); run(t, 3); near(of(t, 'ball').y, 1, 0.05, 'let go'); t.grab(...['x', 'y'].map((k) => of(t, 'ball')[k])); t.take(t.find(of(t, 'ball').x, 1)); run(t, 0.1); assert.equal(t.hold, null);
});
test('a moment can be looked for from later on, and what is a ghost touches nothing', () => {
  const r = record((t) => { t.line(0, 0, 16, 0); t.disc({ name: 'ball', r: 1, x: 4, y: 6 }); t.at(2, () => t.disc({ name: 'ball', r: 1, x: 10, y: 6 })); t.slab({ name: 'post', w: 1, h: 4, x: 4, y: 2, fixed: true, ghost: true }); }, 4);
  assert.ok(when(r, 'ball lands') < 1); assert.ok(when(r, 'ball lands', 1.5) > 2.5); assert.ok(knocks(r, { from: 1.5 }).every((c) => c.at > 2)); near(r.at(50).find((p) => p.name === 'ball').y, 1, 0.05, 'through the post, down to the line');
});
test('one thing can set off another, and a spring brings a loaded beam back to level', () => {
  let times = 0; const r = record((t) => { t.line(0, 0, 16, 0); t.slab({ name: 'page', w: 2, h: 1, x: 4, y: 0.5 }); t.disc({ name: 'ball', r: 0.5, x: 4, y: 6 }); t.when('ball hits page', () => { times += 1; t.disc({ name: 'next', r: 0.5, x: 12, y: 3 }); }); }, 4);
  assert.equal(times, 1); assert.ok(Math.abs(when(r, 'ball hits page') - r.frames.findIndex((f) => f.some((p) => p.name === 'next')) / 30) < 0.05); assert.throws(() => new Table((t) => t.when('soon', () => 0)), /is not a moment/);
  const turn = (extra) => { const s = record((t) => { const beam = t.slab({ name: 'beam', w: 10, h: 0.3, x: 8, y: 4, calm: 3, friction: 1 }); t.pin(beam, 8, 4, { limit: 0.15, spring: 500 }); t.slab({ w: 1, h: 1, x: 4, y: 4.65, density: 6 }); t.slab({ w: 1, h: 1, x: 12, y: 4.65, density: 6 + extra }); t.at(1, () => t.push(beam, { spin: 0.5 })); }, 9); return s.at(270).find((p) => p.name === 'beam').turn; };
  assert.ok(Math.abs(turn(0)) < 0.004, `the same on both sides: ${turn(0)}`); assert.ok(turn(1.5) < -0.05, `a little more on one: ${turn(1.5)}`);
});
test('a load does not hold back the scales it lies on', () => {
  const r = record((t) => { const beam = t.slab({ name: 'beam', w: 10, h: 0.3, x: 8, y: 4, calm: 3, friction: 1 }); t.pin(beam, 8, 4, { limit: 0.16, spring: 2000 }); const [a, b] = [4, 12].map((x) => [0, 1, 2, 3].map((i) => t.slab({ w: 1.6, h: 0.8, x, y: 4.6 + i * 0.81, density: 1.5 }))); t.at(0.5, () => t.take(a[3])); t.at(1.5, () => t.take(b[3])); }, 5), turn = (f) => Math.abs(r.at(f).find((p) => p.name === 'beam').turn);
  assert.ok(turn(44) > 0.04, `it tips: ${turn(44)}`); assert.ok(turn(130) < 0.006, `level again within three seconds: ${turn(130)}`);
});
test('what falls out of sight is let go', () => { const t = run(new Table((t) => { t.disc({ r: 1, x: 8, y: 0 }); }), 2); t.sweep(); assert.equal(t.things.length, 0);
  const u = run(new Table((t) => { t.line(-90, 0, 90, 0); for (const [name, x, vx] of [['away', 14, 12], ['comes', -8, 6], ['waits', -8, 0]]) t.disc({ name, r: 1, x: x - (name === 'waits' ? 3 : 0), y: 1, vx }); }), 0.8); u.sweep(); assert.deepEqual(u.things.filter((x) => x.body).map((x) => x.name), ['comes', 'waits'], 'what rolls away out of sight goes, what comes in or waits stays'); });
test('what is heard: the hardest landings, not two at once, softer when there are many', () => {
  const pour = record((t) => { t.tray(0.5); for (let i = 0; i < 60; i++) t.at(i * 0.04, () => t.disc({ r: 0.3, x: 4 + (i % 9), y: 10 })); }, 4), one = record((t) => { t.line(0, 0, 16, 0); t.disc({ r: 1, x: 8, y: 9 }); }, 3), many = knocks(pour), [single] = knocks(one);
  assert.ok(many.length > 9 && many.length <= 24); assert.ok(many.every((c, i) => !i || c.at - many[i - 1].at > 0.059)); assert.ok(Math.max(...many.map((c) => c.level)) < single.level); assert.equal(single.play, 'thud'); assert.ok(knocks(pour, { until: 1 }).every((c) => c.at < 1));
});
test('it is drawn upright, on its own ground, and what covers a place is found', () => {
  const r = record((t) => { t.line(0, 1, 16, 1); t.disc({ name: 'ball', r: 1, x: 4, y: 2, kind: 'half' }); t.slab({ name: 'box', w: 2, h: 1, x: 10, y: 1.5, tone: 'tint' }); t.solid({ name: 'wedge', x: 13, y: 1, pieces: [[[0, 0], [2, 0], [0, 2]]] }); }, 0.1), frame = { w: 1600, h: 900 }, { pen, did } = paper();
  paint(pen, r.at(0), { ...frame, ink: '#000', ground: '#fff', tint: '#00f' });
  assert.ok(did.some(([k, x, y]) => k === 'scale' && x === 100 && y === -100)); assert.ok(did.some(([k, v]) => k === 'fillStyle' && v === '#00f')); assert.equal(did.filter(([k]) => k === 'save').length, did.filter(([k]) => k === 'restore').length);
  const at = (x, y) => over(r.at(0), x, y, frame)?.name; assert.equal(at(400, 700), 'ball'); assert.equal(at(1000, 750), 'box'); assert.equal(at(1320, 780), 'wedge'); assert.equal(at(1480, 620), undefined); assert.equal(at(700, 300), undefined);
  const s = spot(r.at(0), 'ball', frame); assert.deepEqual([s.x, s.y, s.r].map(Math.round), [400, 700, 100]);
});
test('something may be drawn by its scene', () => {
  const { pen, did } = paper(); let got; paint(pen, record((t) => { t.slab({ w: 2, h: 2, x: 8, y: 4, face: 6, draw: (p, thing, c) => { got = [thing.face, c.ink]; } }); }, 0.1).at(0), { w: 1600, h: 900, ink: '#111', ground: '#fff' }); assert.deepEqual(got, [6, '#111']); assert.ok(did.length);
});
test('mistakes are said in words', () => {
  const says = (scene) => { try { new Table(scene); return 'nothing'; } catch (e) { return e.message; } };
  assert.match(says((t) => t.disc({ x: 1, y: 1 })), /a disc needs r/); assert.match(says((t) => t.slab({ w: 1, x: 1, y: 1 })), /needs w and h/); assert.match(says((t) => t.disc({ r: 1, x: 4 })), /"disc" needs x and y/);
  assert.match(says((t) => t.disc({ r: 1, x: 1, y: 1, kind: 'page' })), /unknown kind of disc: page\. Choose full/); assert.match(says({ parts: [] }), /a scene is a function/); assert.match(says((t) => t.solid({ x: 0, y: 0, pieces: [[[0, 0], [1, 1]]] })), /3 to 12 corners/); assert.match(says((t) => t.letters('a', { x: 1, y: 1 })), /letters need size/);
});
// What the references tell people to write has to work as it stands there.
const text = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8'), doc = text('design/references/weight.md');
const scenes = (from) => [...from.matchAll(/^const (\w+) = \(t\) => \{(?:[^\n]+\};|\n[\s\S]*?\n\};)$/gm)].map(([code, name]) => [name, new Function('OKWeight', `${code}\nreturn ${name};`)({ chance })]);
for (const [name, scene] of [...scenes(doc), ...scenes(text('sizzle/references/shots.md'))]) test(`the scene "${name}" in the references works on both shapes of table, stays in sight and comes to rest`, () => {
  for (const size of [{ width: 16, height: 9 }, { width: 9, height: 16 }]) {
    const t = new Table(scene, size); let took = 0; while (t.busy && took < 14) { t.step(); t.sweep(); took += 1 / 120; } assert.ok(took < 14, `${size.width} wide: still moving after 14 seconds`);
    if (size.width === 16) assert.ok(t.pose().filter((p) => p.shape !== 'line').some((p) => p.x > 0 && p.x < 16 && p.y > 0 && p.y < 9), 'there is something to see at the end');
  }
});
test('the references name the moments that their scenes have, and every setting there is', () => {
  assert.equal(scenes(doc).length, 8); const { knock, balance, cup, scales } = Object.fromEntries(scenes(doc)), r = record(knock, 4.8, { beat: 0.6 }); assert.ok(when(r, 'ring hits page') < when(r, 'page lands'));
  const b = record(balance, 6), turn = (f) => b.at(f).find((p) => p.name === 'beam').turn; assert.ok(turn(85) > 0.2, `the loaf goes down: ${turn(85)}`); assert.ok(turn(175) < -0.2, `then the stone: ${turn(175)}`);
  const s = record(scales, 7), part = (name, f) => s.at(f).find((p) => p.name === name), level = (f) => part('beam', f).turn; assert.ok(Math.abs(level(29)) < 0.01, `level at first: ${level(29)}`); assert.ok(level(115) > 0.13, `one bean tips it: ${level(115)}`); assert.ok(level(200) < -0.13, `and a packet tips it back: ${level(200)}`);
  for (const f of [0, 60, 115, 130, 200]) assert.equal(part('left', f).turn, 0, 'a plate stays level'); near(level(180), level(205), 0.001, 'it lies still'); assert.ok(part('packet', 200).y > 4, 'the packet stands on its plate'); assert.equal(part('post', 200).turn, 0);
  assert.ok(record(cup, 5).at(150).filter((p) => p.shape === 'disc').every((p) => Math.abs(p.x - 8) < 2), 'the cup holds what falls into it');
  for (const word of ['turn', 'vx', 'vy', 'spin', 'density', 'friction', 'bounce', 'calm', 'fixed', 'bullet', 'tone', 'draw', 'view', 'across', 'loud', 'most', 'avoid', 'press', 'ready', 'tick', 'hand']) assert.match(doc, new RegExp('`' + word), word);
});
