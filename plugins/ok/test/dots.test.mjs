import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openFixture } from './helpers/page.mjs';
import '../system/js/ok.dots.js';

const { engine, studies, interference, scatter } = globalThis.OKDots;
const golden = JSON.parse(readFileSync('test/fixtures/dots-golden.json', 'utf8'));
// + 0 turns -0 into 0, which JSON cannot hold.
const sum = (points, k) => Number(points.reduce((a, p) => a + p[k], 0).toFixed(3)) + 0;

test('port matches the original', () => {
  const e = engine();
  for (const g of golden.points) {
    const p = g.study === 'interference' ? interference(g.frame, g.height) : e.points(g.study, g.frame);
    assert.deepEqual(
      { count: p.length, sx: sum(p, 0), sy: sum(p, 1), sr: sum(p, 2) },
      { count: g.count, sx: g.sx, sy: g.sy, sr: g.sr },
      `${g.study} at ${g.frame}`,
    );
  }
  for (const g of golden.rolls) assert.equal(Number(e.roll(g.frame, g.line).toFixed(6)), g.value);
});

test('four studies, each with a still', () => {
  assert.deepEqual(Object.keys(studies), ['open-dot', 'figure', 'sheets', 'passage']);
  for (const s of Object.values(studies)) assert.ok(s.name && s.description && s.cue && s.still >= 0 && s.still < 240);
});

test('same input, same output', () =>
  assert.deepEqual(engine().points('passage', 77), engine().points('passage', 77)));

test('scatter is repeatable and in bounds', () => {
  const a = scatter(7, 200, 1080, 800);
  assert.deepEqual(a, scatter(7, 200, 1080, 800));
  assert.notDeepEqual(a, scatter(8, 200, 1080, 800));
  assert.equal(a.length, 200);
  assert.ok(a.every(([x, y, r]) => x >= 0 && x <= 1080 && y >= 0 && y <= 800 && r >= 0.6 && r <= 2.4));
});

// Counts drawn pixels. Reading a canvas back makes Chrome redraw it in software from then on,
// so compare frames with picture(), never with this.
const inked = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('#dots');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });
const picture = async (page, frame) => {
  await page.evaluate((f) => h.seek(f), frame);
  return (await page.locator('#dots').screenshot()).toString('base64');
};

test('mount draws in the text colour and can be stepped', async () => {
  const { page, close } = await openFixture('dots.html');
  await page.evaluate(() => { window.h = OKDots.mount(document.querySelector('#dots'), { study: 'figure', playing: false }); });
  const first = await picture(page, 106);
  assert.equal(await page.evaluate(() => h.frame), 106);
  assert.ok((await picture(page, 10)) !== first, 'another frame looks different');
  assert.ok((await picture(page, 106)) === first, 'the same frame looks the same');
  const n = await inked(page);
  assert.ok(n > 2000, `only ${n} pixels`);
  await close();
});

test('playing advances, pausing stops', async () => {
  const { page, close } = await openFixture('dots.html');
  await page.evaluate(() => { window.h = OKDots.mount(document.querySelector('#dots'), { study: 'open-dot', frame: 0 }); });
  await page.waitForFunction(() => h.frame > 3);
  const stopped = await page.evaluate(() => { h.pause(); return h.frame; });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => h.frame), stopped);
  await close();
});

test('reduced motion shows the still and does not play', async () => {
  const { page, close } = await openFixture('dots.html', { reducedMotion: true });
  await page.evaluate(() => { window.h = OKDots.mount(document.querySelector('#dots'), { study: 'figure' }); });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => h.frame), studies.figure.still);
  assert.ok((await inked(page)) > 2000);
  await close();
});

test('an unknown study is refused by name', async () => {
  const { page, close } = await openFixture('dots.html');
  const message = await page.evaluate(() => { try { OKDots.mount(document.querySelector('#dots'), { study: 'cube' }); } catch (e) { return e.message; } });
  assert.match(message, /Unknown study: cube/);
  await close();
});
