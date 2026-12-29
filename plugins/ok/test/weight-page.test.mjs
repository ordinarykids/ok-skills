// Things with weight on a page, with a hand in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const open = async (more) => {
  const errors = [], { page, close } = await openFixture('weight.html', { width: 1440, height: 900, ...more });
  page.on('pageerror', (e) => errors.push(e.message)); await page.waitForFunction(() => fall.table);
  return { page, close, errors, still: () => page.waitForFunction(() => !fall.table.busy, null, { timeout: 15000 }) };
};
// Where a thing is on the screen.
const at = (page, id, name, n = 0) => page.evaluate(([id, name, n]) => { const c = document.getElementById(id), r = c.getBoundingClientRect(), { table: t } = c.okWeight, p = t.pose().filter((p) => p.name === name)[n], u = r.width / t.width; return [r.left + p.x * u, r.bottom - p.y * u]; }, [id, name, n]);

test('things fall, come to rest clear of the words, and then nothing more is drawn', async () => {
  const { page, close, errors, still } = await open(); await still(); await page.waitForTimeout(100);
  const was = await page.evaluate(() => ({ ...count })); await page.waitForTimeout(400); assert.deepEqual(await page.evaluate(() => ({ ...count })), was, 'it rests'); assert.ok(was.drawn > 60);
  const over = await page.evaluate(() => { const h = document.querySelector('h1').getBoundingClientRect(), c = document.getElementById('fall').getBoundingClientRect(), u = c.width / fall.table.width; return fall.table.pose().filter((p) => p.name === 'ball').filter((p) => { const x = c.left + p.x * u, y = c.bottom - p.y * u; return x > h.left && x < h.right && y < h.bottom; }).length; });
  assert.equal(over, 0); assert.equal(await page.evaluate(() => fall.table.pose().filter((p) => p.name === 'ball').length), 12, 'and none are lost');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(errors, []); await close();
});
test('letters are drawn where they are: on their line at first, and on the ground once they have fallen', async () => {
  const { page, close } = await open();
  const feet = await page.evaluate(() => { const foot = (letter, seconds) => {
    const run = OKWeight.record((t) => { t.line(0, 1, 16, 1); const all = t.letters(letter, { x: 2, y: 5, size: 4, fixed: true }); t.at(0.5, () => t.free(all)); }, 3), c = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }), pen = c.getContext('2d');
    OKWeight.paint(pen, run.at(seconds * 30).filter((p) => p.shape !== 'line'), { w: 1600, h: 900, ink: '#000', ground: '#fff', tint: '#00f' });
    const { data } = pen.getImageData(0, 0, 1600, 900); let low = 0, left = 1600; for (let y = 0; y < 900; y++) for (let x = 0; x < 1600; x++) if (data[(y * 1600 + x) * 4 + 3] > 128) { low = y; left = Math.min(left, x); } return [(900 - low) / 100, left / 100];
  }; return ['L', 'o', 'g'].map((l) => [l, foot(l, 0), foot(l, 3)]); });
  for (const [letter, [stands, left], [fell]] of feet) { assert.ok(letter === 'g' ? stands < 4.6 && stands > 3.6 : Math.abs(stands - 5) < 0.1, `${letter} stands at ${stands}`); assert.ok(Math.abs(fell - 1) < 0.1, `${letter} fell to ${fell}`); assert.ok(left > 2 && left < 2.5, `${letter} starts at ${left}`); }
  await close();
});
test('a hand lifts one and lets it go', async () => {
  const { page, close, still } = await open(); await still();
  const [x, y] = await at(page, 'fall', 'ball', 3); await page.mouse.move(x, y); assert.equal(await page.evaluate(() => document.getElementById('fall').style.cursor), 'grab');
  await page.mouse.down(); await page.mouse.move(900, 200, { steps: 8 }); await page.waitForTimeout(700);
  const held = await at(page, 'fall', 'ball', 3); assert.ok(Math.hypot(held[0] - 900, held[1] - 200) < 40, `it is at ${held}`);
  await page.mouse.up(); await still(); assert.ok((await at(page, 'fall', 'ball', 3))[1] > 340, 'it fell again'); await close();
});
test('something can be added at any time, and wakes the table', async () => {
  const { page, close, still } = await open(); await still();
  await page.evaluate(() => { fall.table.slab({ name: 'box', w: 2, h: 1, x: 12, y: fall.table.height }); }); assert.equal(await page.evaluate(() => fall.table.busy), true); await still();
  assert.ok((await at(page, 'fall', 'box'))[1] > 340, 'it lies on the heap or on the line'); await close();
});
test('it can be paused and goes on, from a button', async () => {
  const { page, close } = await open(), button = page.getByRole('button'); await button.click(); assert.equal(await button.textContent(), 'Play'); await page.waitForTimeout(60);
  const was = await page.evaluate(() => fall.table.clock); await page.waitForTimeout(250); assert.equal(await page.evaluate(() => fall.table.clock), was);
  await button.click(); await page.waitForFunction((was) => fall.table.clock > was + 0.2, was); await close();
});
test('a table to choose from says what was pressed, and nothing on it is dragged', async () => {
  const { page, close } = await open(); await page.locator('#pick').scrollIntoViewIfNeeded(); await page.waitForFunction(() => pick.table && !pick.table.busy);
  for (const name of ['round', 'square']) await page.mouse.click(...await at(page, 'pick', name)); assert.deepEqual(await page.evaluate(() => pressed), ['round', 'square']);
  const [x, y] = await at(page, 'pick', 'round'); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 200, y - 200, { steps: 4 }); await page.mouse.up(); assert.deepEqual((await at(page, 'pick', 'round')).map(Math.round), [x, y].map(Math.round)); await close();
});
test('with less motion everything is where it ends up, at once', async () => {
  const { page, close } = await open({ reducedMotion: true }); await page.waitForFunction(() => !fall.table.busy, null, { timeout: 1500 });
  assert.ok(await page.evaluate(() => count.drawn) < 6, 'drawn once or twice'); assert.equal(await page.evaluate(() => fall.table.pose().filter((p) => p.name === 'ball' && !p.moves).length), 12); await close();
});
test('on a narrow page it is nine across, and it starts again when the page changes shape', async () => {
  const { page, close, still } = await open({ width: 390, height: 800 }); assert.equal(await page.evaluate(() => fall.table.width), 9); await still(); const made = await page.evaluate(() => count.made);
  await page.setViewportSize({ width: 1200, height: 800 }); await page.waitForFunction(() => fall.table.width === 16); assert.ok(await page.evaluate(() => count.made) > made); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await close();
});
test('taken away, it stops', async () => {
  const { page, close, errors } = await open(); await page.evaluate(() => { fall.destroy(); document.getElementById('fall').remove(); }); const was = await page.evaluate(() => count.drawn); await page.setViewportSize({ width: 900, height: 700 }); await page.waitForTimeout(200); assert.equal(await page.evaluate(() => count.drawn), was); assert.deepEqual(errors, []); await close();
});
