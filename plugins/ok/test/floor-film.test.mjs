import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const open = async (size = {}) => { const { page, close } = await openFixture('floor-film.html', { width: 1920, height: 1080, ...size }); await page.evaluate(() => okStudy.bare()); return { page, close }; };
const shoot = async (page, n) => { await page.evaluate((n) => okStudy.seek(n), n); return page.screenshot(); };
const inked = (page) => page.evaluate(() => { const c = document.querySelector('[data-on="on"] canvas'), p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, clear = 0; for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 255) clear++; else if (p[i] < 60) n++; } return [n / (p.length / 4), clear / (p.length / 4)]; });

test('a floor is a shot: it is there on the first frame, moves in beats, and is the same however it is reached', async () => {
  const { page, close } = await open();
  await page.evaluate(() => okStudy.seek(0)); const [first, clear] = await inked(page);
  assert.ok(first > 0.02, 'the floor is there at once'); assert.ok(clear < 0.001, 'it covers the frame');
  assert.deepEqual(await page.evaluate(async () => { await okStudy.seek(14); const a = film.shots[0].floor.state().parts.one.turned; await okStudy.seek(55); return [a, film.shots[0].floor.state().parts.one.turned > 0.9]; }), [0, true], 'the plan is in beats');
  const once = await shoot(page, 40); await shoot(page, 100); await shoot(page, 0);
  assert.ok(once.equals(await shoot(page, 40)));
  await close();
});
test('it takes the colours of the shot, and has its own arrangement in a tall film', async () => {
  const { page, close } = await open();
  await page.evaluate(() => okStudy.seek(80)); assert.ok((await inked(page))[0] > 0.5, 'on an inverse ground it is mostly ink');
  await page.setViewportSize({ width: 1080, height: 1920 }); await page.evaluate(() => okStudy.bare());
  assert.deepEqual(await page.evaluate(async () => { await okStudy.seek(0); return film.shots[0].floor.grid; }), [9, 16]);
  assert.deepEqual(await page.evaluate(async () => { await okStudy.seek(80); const f = film.shots[1].floor; return [f.grid, f.frame.map((v) => Math.round(v))]; }), [[16, 9], [16, 28]], 'without one, the same floor lies in the middle');
  await close();
});
test('what moves can be heard, and mistakes are said in words', async () => {
  const { page, close } = await open();
  const cues = await page.evaluate(() => okStudy.score.shots.map((s) => [s.own, s.cues.map((c) => [c.play, c.at])]));
  assert.equal(cues[0][0], true); assert.ok(cues[0][1].some(([play, at]) => play === 'thud' && at >= 15 && at < 60), 'a panel lands with a knock');
  const says = (shot) => page.evaluate((shot) => { try { OK.film({ shots: [{ beats: 4, ...shot }] }); return 'nothing'; } catch (e) { return e.message; } }, shot);
  assert.match(await says({ floor: {} }), /Shot 1: .*needs parts/); assert.match(await says({ floor: { parts: [{ at: [0, 0, 4, 4] }] }, form: 'ring' }), /a shot is one of/);
  await close();
});
