import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openFixture } from './helpers/page.mjs';
import { source } from '../system/tools/build-floor.mjs';

const open = async (more) => {
  const errors = [], { page, close } = await openFixture('floor.html', { width: 800, height: 450, ...more });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (r) => { if (/^https?:/.test(r.url())) errors.push('asked for ' + r.url()); });
  return { page, close, errors };
};
let one; const shared = async () => (one ??= await open());
after(() => one?.close());

test('the engine in js/ is the one in src/, with its licences', async () => {
  const built = readFileSync(new URL('../system/js/ok.floor.js', import.meta.url), 'utf8');
  assert.ok(built === await source(), 'run npm run build');
  assert.match(built.slice(0, 1500), /three\.js.*MIT/is); assert.match(built.slice(0, 1500), /rapier.*Apache/is);
});
test('at rest it is a flat page, and says so in the same ink', async () => {
  const { page, errors } = await shared();
  const got = await page.evaluate(async () => { const f = floor('plain'), a = await see(f, 0); pen.clearRect(0, 0, 800, 450); f.flat(pen, 0, 0, 800, 450); return { by: apart(a, pen.getImageData(0, 0, 800, 450).data), out: f.state().out, ink: [...a].filter((v, i) => i % 4 === 0 && v < 40).length }; });
  assert.ok(got.by < 4, `three dimensions differ from two by ${got.by}`); assert.equal(got.out, 0); assert.ok(got.ink > 5000);
  assert.deepEqual(errors, []);
});
test('a panel turns over, reads the right way round, and lies flat again', async () => {
  const { page } = await shared();
  const got = await page.evaluate(async () => {
    const f = floor('turned'), before = await see(f, 0), during = await see(f, 0.5), after = await see(f, 3), as = await see(floor('already'), 0);
    return { moved: apart(before, during), same: apart(after, as), shut: f.state().parts.one };
  });
  assert.ok(got.moved > 8); assert.ok(got.same < 1.5, `its back differs from the same thing printed on a front by ${got.same}`); assert.deepEqual(got.shut, { turned: 1, shut: true });
});
test('any moment can be asked for, in any order, and is always the same', async () => {
  const { page } = await shared();
  const got = await page.evaluate(async () => {
    const f = floor('plain'), g = floor('plain'), a = await see(f, 2), early = await see(f, 1.3), again = await see(f, 2), other = await see(g, 2);
    return [apart(a, again), apart(a, other), apart(a, early) > 3];
  });
  assert.deepEqual(got, [0, 0, true]);
});
test('things come up through what is open, and fall back in', async () => {
  const { page } = await shared();
  const got = await page.evaluate(async () => { const f = floor('plain'); await f.ready; f.at(2.2); const mid = f.state(); f.at(3.6); return { mid, end: f.state().parts['doors 1'], letters: mid.letters }; });
  assert.ok(got.mid.out > 60, `${got.mid.out} out`); assert.ok(got.mid.high > 1.5); assert.equal(got.letters, 5); assert.deepEqual(got.end, { turned: 0, shut: true });
});
test('there is no grey: every part is ink, ground or the one colour', async () => {
  const { page } = await shared();
  const grey = await page.evaluate(async () => {
    const f = floor('plain'), d = await see(f, 2.1); let grey = 0; const w = 800, at = (x, y) => d[(y * w + x) * 4];
    for (let y = 2; y < 447; y++) for (let x = 2; x < 797; x++) { let all = true; for (let j = -2; j <= 2 && all; j++) for (let i = -2; i <= 2 && all; i++) { const v = at(x + i, y + j), g = d[((y + j) * w + x + i) * 4 + 1]; if (v < 60 || v > 195 || Math.abs(v - g) > 40) all = false; } if (all) grey++; }
    return grey / (w * 450);
  });
  assert.ok(grey < 0.002, `${(grey * 100).toFixed(2)}% is flat grey`);
});
test('one page in pieces: no seams at rest, and one picture on the other side', async () => {
  const { page } = await shared();
  const got = await page.evaluate(async () => {
    const f = floor('page'), a = await see(f, 0); pen.clearRect(0, 0, 800, 450); f.flat(pen, 0, 0, 800, 450); const flat = pen.getImageData(0, 0, 800, 450).data;
    const end = await see(f, 3), as = await see(OKFloor.make({ colours: { ink: '#000000', ground: '#ffffff' }, seams: false, parts: [{ name: 'page', at: [0, 0, 16, 9], front: { say: 'Other|side', on: 'ink' } }] }), 0);
    f.at(0.5); const faces = f.faces(); return { rest: apart(a, flat), end: apart(end, as), faces: faces.length, first: faces[0], last: faces.at(-1) };
  });
  assert.ok(got.rest < 4, `seams show at rest: ${got.rest}`); assert.ok(got.end < 1, `the far side is not one picture: ${got.end}`);
  assert.equal(got.faces, 12); assert.deepEqual(got.first.box, [0, 0, 400, 300]); assert.equal(got.first.matrix.length, 16);
  assert.ok(got.first.matrix[5] < got.last.matrix[5] - 0.2, 'the left goes first');
});
test('the page can fall away, and the next one comes up from below', async () => {
  const { page } = await shared();
  const got = await page.evaluate(async () => {
    const f = floor('drop'), mid = await see(f, 0.6), end = await see(f, 2.4), as = await see(OKFloor.make({ colours: { ink: '#000000', ground: '#ffffff' }, seams: false, parts: [{ name: 'page', at: [0, 0, 16, 9], front: 'Next' }] }), 0);
    let dark = 0; for (let i = 0; i < mid.length; i += 4) if (mid[i] < 60) dark++; return { dark: dark / (mid.length / 4), end: apart(end, as) };
  });
  assert.ok(got.dark > 0.2, `only ${got.dark} of it is a hole`); assert.ok(got.end < 1, `it did not arrive: ${got.end}`);
});
test('lines of type start on the same edge, whatever their first letter', async () => {
  const { page } = await shared();
  const off = await page.evaluate(async () => {
    const f = OKFloor.make({ colours: { ink: '#000000', ground: '#ffffff' }, parts: [{ name: 'a', at: [0, 0, 16, 9], front: { say: 'Left on|the train', size: 47, place: 'middle left' } }] }); await f.ready;
    const c = document.createElement('canvas'); c.width = 3200; c.height = 1800; const p = c.getContext('2d', { willReadFrequently: true }); f.flat(p, 0, 0, 3200, 1800); const d = p.getImageData(0, 0, 3200, 1800).data;
    const first = (from, to) => { let x = 1e9; for (let y = from; y < to; y++) for (let i = 12; i < 600; i++) if (d[(y * 3200 + i) * 4] < 90) { x = Math.min(x, i); break; } return x; };
    return first(820, 890) - first(915, 980);
  });
  assert.ok(Math.abs(off) <= 1.5, `they are ${off} pixels apart at 3200 wide`);
});
test('what is wrong is said in words', async () => {
  const { page } = await shared();
  const said = (more) => page.evaluate((more) => { try { floor('turned', more); return 'nothing'; } catch (e) { return e.message; } }, more);
  assert.match(await said({ parts: [] }), /needs parts/);
  assert.match(await said({ plan: [{ at: 1, turn: 'two' }] }), /no part is called two\. There is one/);
  assert.match(await said({ plan: [{ at: 1, spin: 'one' }] }), /does nothing\. Choose .*turn/);
  assert.match(await said({ plan: [{ turn: 'one' }] }), /needs at/);
  assert.match(await said({ parts: [{ name: 'one', at: [0, 0, 20, 3] }] }), /one goes off the page/);
  assert.match(await said({ parts: [{ name: 'one', at: [0, 0, 4, 3] }, { name: 'b', at: [3, 0, 4, 3] }], plan: [] }), /b lies over one/);
  assert.match(await said({ parts: [{ name: 'one', at: [0, 0, 4, 3], lid: true, under: 'horse' }], plan: [] }), /no shape is called horse/);
  assert.match(await said({ parts: [{ name: 'one', at: [0, 0, 4, 3], front: { say: 'Night', loose: 'day' } }], plan: [] }), /day is not in "Night"/);
});
test('on a page it can be pressed and reached from the keyboard, and it stops when nothing moves', async () => {
  const { page, close, errors } = await open();
  await page.evaluate(() => { globalThis.live = OKFloor.mount(canvas, { ...scenes.turned, plan: undefined, parts: [{ ...scenes.turned.parts[0], label: 'Turn the floor over' }], colours: { ink: '#000000', ground: '#ffffff' } }); return live.ready; });
  await page.waitForFunction(() => !live.running); assert.equal(await page.evaluate(() => live.state().parts.one.turned), 0);
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Turn the floor over'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => live.state().parts.one.turned === 1 && live.state().parts.one.shut); await page.mouse.click(700, 420); await page.mouse.move(790, 440);
  await page.mouse.click(300, 60); await page.waitForFunction(() => live.state().parts.one.turned % 2 === 0 && live.state().parts.one.shut);
  await page.mouse.move(790, 445); await page.waitForFunction(() => !live.running);
  assert.deepEqual(errors, []); await close();
});
test('a part in pieces has one button, which opens all of them; and it can be paused', async () => {
  const { page, close } = await open();
  const got = await page.evaluate(async () => {
    const c = document.body.appendChild(document.createElement('canvas')); c.style.cssText = 'display:block;width:600px'; const heard = []; c.addEventListener('ok-floor', (e) => heard.push([e.detail.name, e.detail.side]));
    const f = OKFloor.mount(c, { parts: [{ name: 'doors', at: [0, 0, 8, 9], split: [2, 2], lid: true, under: 'round', label: 'Open the doors' }, { name: 'line', at: [8, 0, 8, 9], front: 'A', back: 'B' }], plan: [{ at: 0.5, turn: 'line' }], loop: 2 }); await f.ready;
    const was = f.playing; f.pause(); const paused = f.playing; const pads = [...document.querySelectorAll('button')].filter((b) => b.textContent === 'Open the doors'); pads[0]?.click(); await new Promise((r) => setTimeout(r, 700));
    const open = Object.entries(f.state().parts).filter(([k, v]) => k.startsWith('doors') && !v.shut).length; f.play(); return { was, paused, again: f.playing, pads: pads.length, open, heard };
  });
  assert.deepEqual(got, { was: true, paused: false, again: true, pads: 1, open: 4, heard: [['doors', 'open']] }); await close();
});
test('with reduced motion a panel is simply on its other side, and a plan does not play', async () => {
  const { page, close } = await open({ reducedMotion: true });
  const got = await page.evaluate(async () => { const live = OKFloor.mount(canvas, { ...scenes.turned, parts: [{ ...scenes.turned.parts[0], label: 'Turn' }], colours: { ink: '#000000', ground: '#ffffff' } }); await live.ready; await new Promise((r) => setTimeout(r, 400)); const before = live.state().parts.one.turned; document.querySelector('button').click(); return [before, live.state().parts.one]; });
  assert.deepEqual(got, [0, { turned: 1, shut: true }]); await close();
});
test('where there is no third dimension to be had, the flat page is drawn', async () => {
  const { page, close, errors } = await open();
  const got = await page.evaluate(async () => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : was.call(this, kind, ...a); }; const f = floor('turned'), ok = await f.ready.then(() => true, () => false); f.draw(pen, 0, 0, 800, 450); return [ok, [...pen.getImageData(0, 0, 800, 450).data].some((v, i) => i % 4 === 0 && v < 40)]; });
  assert.deepEqual(got, [false, true]); assert.deepEqual(errors, []); await close();
});
