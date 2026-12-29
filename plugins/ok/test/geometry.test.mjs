import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../system/js/ok.geometry.js';
import { openFixture } from './helpers/page.mjs';

const { arrangements, frame, svg, kinds } = globalThis.OKGeometry;
const names = Object.keys(arrangements);
const numbers = (layers) => layers.flatMap((l) => l.paths.flatMap((p) => p.points));

test('there is a good spread of every kind', () => {
  for (const kind of ['lines', 'tiles', 'solids', 'dots', 'built']) assert.ok(names.filter((n) => arrangements[n].kind === kind).length >= 4, kind);
  assert.deepEqual(Object.keys(kinds).sort(), ['built', 'dots', 'lines', 'solids', 'tiles']);
});

test('every arrangement draws at every shape of frame, and only with real numbers', () => {
  for (const name of names)
    for (const [w, h] of [[1600, 900], [390, 700], [800, 800]]) {
      const layers = frame(name, { width: w, height: h, t: 0.3 });
      const all = numbers(layers);
      assert.ok(all.length > 20, name);
      assert.ok(all.every(Number.isFinite), `${name} at ${w}`);
      for (const l of layers) assert.ok(['ink', 'ground', 'accent'].includes(l.paint) && (l.fill || l.stroke > 0), name);
    }
});

test('the same moment always draws the same', () => {
  for (const name of names) assert.equal(svg(name, { width: 400, height: 300, t: 0.7 }), svg(name, { width: 400, height: 300, t: 0.7 }));
});

test('a loop closes: the last picture is the first one', () => {
  for (const name of names) {
    const at = (t) => frame(name, { width: 400, height: 300, t }).flatMap((l) => l.paths.flatMap((p) => (p.circle ? [p.points] : Array.from({ length: p.points.length / 2 }, (_, i) => p.points.slice(2 * i, 2 * i + 2)))));
    const a = at(0), b = at(1); // a line may have moved into its neighbour's place
    assert.equal(a.length, b.length, name);
    for (let i = 0; i < b.length; i += 7) if (b[i][0] >= 0 && b[i][0] <= 400) assert.ok(a.some((p) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 1.5), `${name} at ${b[i]}`);
  }
});

test('arrangements of one kind turn into each other, item by item', () => {
  for (const [a, b] of [['wave', 'rings'], ['twist', 'rose'], ['quarters', 'scales'], ['eclipse', 'petals'], ['halftone', 'checker']]) {
    const size = { width: 600, height: 600, t: 0 };
    const at = (mix) => numbers(frame(b, { ...size, from: a, mix }));
    assert.deepEqual(at(1), numbers(frame(b, size)), `${a} to ${b} ends on ${b}`);
    assert.equal(at(0.5).length > 0, true);
    assert.notDeepEqual(at(0.4), at(0.6));
  }
});

test('nothing is drawn at the start of drawing in', () => {
  for (const name of names) {
    const none = numbers(frame(name, { width: 400, height: 300, drawn: 0 })), all = numbers(frame(name, { width: 400, height: 300, drawn: 1 }));
    assert.ok(none.length < all.length * 0.1, `${name}: ${none.length} of ${all.length}`);
  }
});

test('an svg is whole, takes its colours from the page, and says what it is', () => {
  const out = svg('rings', { width: 300, height: 200, label: 'Rings' });
  assert.match(out, /^<svg viewBox="0 0 300 200" role="img" aria-label="Rings"/);
  assert.match(out, /var\(--ok-content-primary\)/);
  assert.doesNotMatch(out, /NaN|undefined/);
});

test('an unknown name is refused in words', () => {
  assert.throws(() => frame('blob', { width: 10, height: 10 }), /blob/);
});

const ink = (page, id) => page.evaluate((id) => { const c = document.getElementById(id), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { n++; sum = (sum * 31 + i) >>> 0; } return { n, sum }; }, id);

test('on a page it draws itself in, then holds still until it is touched', async () => {
  const { page, close } = await openFixture('geometry.html');
  await page.waitForTimeout(1900);
  const a = await ink(page, 'lines');
  await page.waitForTimeout(300);
  assert.ok(a.n > 2000);
  assert.deepEqual(await ink(page, 'lines'), a);
  await page.mouse.move(150, 150);
  await page.waitForTimeout(300);
  assert.notDeepEqual(await ink(page, 'lines'), a);
  await close();
});

test('a tile turns when the pointer crosses it', async () => {
  const { page, close } = await openFixture('geometry.html');
  await page.waitForTimeout(1900);
  const a = await ink(page, 'tiles');
  await page.mouse.move(450, 40);
  await page.waitForTimeout(700);
  assert.notDeepEqual(await ink(page, 'tiles'), a);
  await close();
});

test('it becomes another arrangement, and can change its mind halfway', async () => {
  const { page, close } = await openFixture('geometry.html');
  await page.waitForTimeout(1900);
  await page.evaluate(() => { lines.okField.show('rings'); });
  await page.waitForTimeout(250);
  await page.evaluate(() => { lines.okField.show('rose'); });
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => lines.okField.showing), 'rose');
  const there = await ink(page, 'lines');
  await page.evaluate(() => { lines.okField.show('rose', { duration: 0 }); });
  assert.deepEqual(await ink(page, 'lines'), there);
  await close();
});

test('with reduced motion it is complete at once and never moves by itself', async () => {
  const { page, close } = await openFixture('geometry.html', { reducedMotion: true });
  const a = await ink(page, 'plays');
  assert.ok(a.n > 2000);
  await page.waitForTimeout(400);
  assert.deepEqual(await ink(page, 'plays'), a);
  await close();
});

test('one that plays can be paused by its button', async () => {
  const { page, close } = await openFixture('geometry.html');
  await page.waitForTimeout(1900);
  assert.equal(await page.textContent('#pause'), 'Pause');
  await page.click('#pause');
  assert.equal(await page.textContent('#pause'), 'Play');
  await page.mouse.move(5, 595);
  await page.waitForTimeout(300);
  const a = await ink(page, 'plays');
  await page.waitForTimeout(300);
  assert.deepEqual(await ink(page, 'plays'), a);
  await close();
});

test('what stands in its frame is never cut off by it', () => {
  const runsOff = ['wave', 'fan', 'relief', 'balusters']; // these are meant to
  for (const name of names.filter((n) => ['lines', 'solids', 'built'].includes(arrangements[n].kind) && !runsOff.includes(n))) for (const [w, h] of [[1500, 1000], [800, 1000]]) for (const t of [0, 0.13, 0.3, 0.5, 0.77]) {
    const points = frame(name, { width: w, height: h, t }).flatMap((l) => l.paths.filter((p) => !p.circle).flatMap((p) => p.points));
    const over = Math.max(...points.map((v, i) => (i % 2 ? Math.max(-v / h, v / h - 1) : Math.max(-v / w, v / w - 1))));
    assert.ok(over < 0.005, `${name} is ${(over * 100).toFixed(1)}% over at ${w}x${h}`);
  }
});
