import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const open = async (size = {}) => { const { page, close } = await openFixture('weight-film.html', { width: 1920, height: 1080, ...size }); await page.evaluate(() => okStudy.bare()); return { page, close }; };
const shoot = async (page, n) => { await page.evaluate((n) => okStudy.seek(n), n); return page.screenshot(); };
const at = (page, n) => page.evaluate((n) => { okStudy.seek(n); const { words, falling, swell, shot } = okStudy.picture(); return { said: words.filter((w) => w.shown > 0.5).map((w) => w.text), under: words.map((w) => w.under), falling, swell, shot }; }, n);
// How much of the frame is ink, and where its middle is.
const inked = (page) => page.evaluate(() => { const c = document.querySelector('[data-on="on"] canvas'), p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let [n, x, y] = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) { n++; x += (i / 4) % c.width; y += Math.floor(i / 4 / c.width); } return { much: n / (p.length / 4), x: x / n / c.width, y: y / n / c.height }; });

test('things with weight are a shot, there on the first frame and the same however a frame is reached', async () => {
  const { page, close } = await open(); await page.evaluate(() => okStudy.seek(0));
  const first = await inked(page); assert.ok(first.much > 0.03, 'the ball is there at once'); assert.ok(first.x > 0.6 && first.x < 0.75, `${first.x}`);
  const once = await shoot(page, 12); await shoot(page, 70); await shoot(page, 0); assert.ok(once.equals(await shoot(page, 12)));
  await close();
});
test('words and sounds can wait for a landing, and the landing is heard', async () => {
  const { page, close } = await open(), cues = await page.evaluate(() => okStudy.score.shots.map((s) => [s.own, s.cues.map((c) => [c.play, c.at])])), lands = cues[0][1].find(([play]) => play === 'thud')[1];
  assert.equal(cues[0][0], true); assert.ok(lands > 14 && lands < 26, `it lands at ${lands}`); assert.ok(cues[0][1].some(([play, at]) => play === 'switch' && at === lands));
  assert.deepEqual((await at(page, lands - 1)).said, ['Before']); assert.deepEqual((await at(page, lands)).said, ['After']);
  assert.deepEqual((await at(page, lands - 3)).falling, ['ball']); assert.deepEqual((await at(page, 60)).falling, []);
  assert.ok(cues[1][1].some(([play, at]) => play !== 'switch' && at > 75 + 30 && at < 75 + 60), 'a scene in a film counts in beats');
  await close();
});
test('a thing can grow into the next ground, from where it is and as large as it is', async () => {
  const { page, close } = await open(), { swell } = await at(page, 75 - 15);
  assert.ok(Math.abs(swell.x - 0.7 * 1920) < 4, `${swell.x}`); assert.ok(Math.abs(swell.y - (1080 - 2.5 * 120)) < 6, `${swell.y}`); assert.ok(swell.r >= 1.5 * 120 && swell.r < 1.5 * 120 + 40, `${swell.r}`);
  await page.evaluate(() => okStudy.seek(80)); const near = await inked(page); await page.evaluate(() => okStudy.seek(130)); assert.ok((await inked(page)).much > near.much * 1.3, 'the view comes nearer');
  await close();
});
test('one scene runs on through a cut', async () => {
  const { page, close } = await open(), cut = 75 + 60 + 45, a = await shoot(page, cut - 1), b = await shoot(page, cut); assert.ok(a.equals(b), 'nobody sees the cut');
  const cues = await page.evaluate(() => okStudy.score.shots.slice(2).map((s) => s.cues.map((c) => c.at))); assert.ok(cues[0].length >= 1 && cues[0].every((at) => at < cut)); assert.ok(cues[1].length >= 1 && cues[1].every((at) => at > cut + 7), 'what was heard before is not heard again');
  const lands = Math.min(...cues[1]); assert.deepEqual((await at(page, lands - 1)).said, []); assert.deepEqual((await at(page, lands)).said, ['Second']); await close();
});
test('it has a table of its own in a tall film, and the ground is always at the foot', async () => {
  const { page, close } = await open(); await page.setViewportSize({ width: 1080, height: 1920 }); await page.evaluate(() => { okStudy.bare(); return okStudy.seek(60); });
  const wide = await inked(page); assert.ok(wide.y > 0.85, 'a wide table lies at the foot of a tall frame'); await page.evaluate(() => okStudy.seek(120)); assert.ok((await inked(page)).much > wide.much * 2, 'its own table is nine across, so it is larger');
  await close();
});
test('words that something lies on are found', async () => {
  const { page, close } = await open();
  const under = (style) => page.evaluate((style) => { document.querySelectorAll('.ok-film, .ok-film-controls').forEach((el) => el.remove()); document.getElementById('own')?.remove(); document.head.append(Object.assign(document.createElement('style'), { id: 'own', textContent: style })); OK.film({ shots: [{ beats: 4, weight: (t) => { t.line(0, 0.5, 16, 0.5); t.slab({ name: 'box', w: 6, h: 2, x: 3.5, y: 1.5 }); }, words: { say: 'Hidden', place: 'bottom left', in: 0, by: 'cut' } }] }); okStudy.bare(); okStudy.seek(30); return okStudy.picture().words.map((w) => w.under); }, style);
  assert.deepEqual(await under(''), ['box']); assert.deepEqual(await under('.ok-say { mix-blend-mode: difference }'), [null], 'unless they turn over there');
  await close();
});
test('mistakes are said in words', async () => {
  const { page, close } = await open(), says = (shot) => page.evaluate((shot) => { try { OK.film({ shots: [{ beats: 4, ...eval(`(${shot})`) }] }); return 'nothing'; } catch (e) { return e.message; } }, shot);
  assert.match(await says('{ weight: { parts: [] } }'), /Shot 1: its weight: a scene is a function/); assert.match(await says("{ weight: (t) => t.disc({ r: 1, x: 1, y: 1 }), form: 'ring' }"), /a shot is one of/);
  assert.match(await says("{ weight: ball, words: { say: 'A', in: 'box lands' } }"), /nothing is called box/); assert.match(await says("{ words: { say: 'A', in: 'ball lands' } }"), /is a moment in a shot with weight/); assert.match(await says("{ sound: { play: 'tap', at: 'ball lands' } }"), /is a moment in a shot with weight/);
  await page.evaluate(() => { globalThis.OKWeight = undefined; }); assert.match(await says('{ weight: ball }'), /load ok\.weight\.js before the film/);
  await close();
});
