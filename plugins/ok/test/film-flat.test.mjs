import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const open = async (film, size = {}) => {
  const errors = [];
  const { page, close } = await openFixture('film.html', { width: 1920, height: 1080, query: '?film=' + film, ...size });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluate(() => globalThis.okStudy?.bare());
  return { page, close, errors };
};
const see = (page, frame) => page.evaluate(async (n) => { await okStudy.seek(n); return film.picture(); }, frame);
const shoot = async (page, frame) => { await page.evaluate((n) => okStudy.seek(n), frame); return page.screenshot(); };

// The film is refused while the page loads, so listen before that.
const openFixtureErrors = async (film) => {
  const { page, close } = await openFixture('film.html', { query: '?film=bare' });
  const errors = [await page.evaluate((name) => { try { OK.film(films[name]); return 'nothing was said'; } catch (e) { return e.message; } }, film)];
  return { errors, close };
};

// How different two pictures of the page are, from 0 to 255.
const apart = (page, a, b) => page.evaluate(async (pair) => {
  const [p, q] = await Promise.all(pair.map(async (png) => { const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), pen = new OffscreenCanvas(480, 270).getContext('2d'); pen.drawImage(img, 0, 0, 480, 270); return pen.getImageData(0, 0, 480, 270).data; }));
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += Math.abs(p[i] - q[i]);
  return sum / (p.length / 4);
}, [a, b].map((png) => png.toString('base64')));

test('flat drawings are shots: they turn into each other, and never jump', async () => {
  const { page, close, errors } = await open('flat');
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => film.shots.map((s) => s.cut)), [null, 'morph', 'swell', 'hard']);
  const kept = new Map();
  for (const frame of [30, 88, 89, 90, 91, 100, 133, 134, 135, 136, 150]) kept.set(frame, await shoot(page, frame));
  assert.ok(await apart(page, kept.get(30), kept.get(150)) > 12, 'lines and shifted rings look different');
  for (const n of [88, 133]) { // across the cut, and across a turn inside a shot: no further than the steps either side of it
    const [before, over, after] = [await apart(page, kept.get(n), kept.get(n + 1)), await apart(page, kept.get(n + 1), kept.get(n + 2)), await apart(page, kept.get(n + 2), kept.get(n + 3))];
    assert.ok(over < 1.4 * Math.max(before, after), `a jump at ${n + 2}: ${[before, over, after]}`);
  }
  for (const [frame, was] of kept) assert.ok(was.equals(await shoot(page, frame)), `frame ${frame} depends on what came before it`);
  await close();
});

test('flat drawings take the room the words leave', async () => {
  for (const size of [{}, { width: 1080, height: 1920 }]) {
    const { page, close } = await open('flat', size);
    for (const frame of [40, 150]) {
      const { flat, words } = await see(page, frame);
      assert.ok(flat, 'the picture says where the drawing is');
      const [x, y, w, h] = flat.box;
      assert.ok(w * h > 0.3 * (size.width ?? 1920) * (size.height ?? 1080), `only ${w} by ${h}`);
      for (const b of words) assert.ok(b.right <= x || b.left >= x + w || b.bottom <= y || b.top >= y + h, `the drawing is under "${b.text}"`);
    }
    await close();
  }
});

test('marks change on the beat', async () => {
  const { page, close } = await open('flat');
  const seen = [];
  for (const frame of [240, 254, 255, 269, 270, 285, 299]) seen.push((await see(page, frame)).flat.show);
  assert.deepEqual(seen, ['nave', 'nave', 'trade', 'trade', 'fold', 'tide', 'tide']);
  await close();
});

for (const [film, says] of [['unknown', /spaghetti/], ['unmarked', /swoosh/], ['both', /one of form, geometry, mark, floor or weight/], ['rushed', /through/]])
  test(`flat drawings: ${film} is explained`, async () => {
    const { errors, close } = await openFixtureErrors(film);
    assert.match(errors.join(), says);
    await close();
  });

test('one short line that fills the frame reaches across it', async () => {
  const { page, close } = await open('typed');
  const { words: [one] } = await see(page, 200);
  await close();
  assert.ok(one.right - one.left > 0.8 * 1920, `only ${one.right - one.left} wide`);
});

test('two lines that fill the frame are each as large as they can be', async () => {
  const { page, close } = await open('typed');
  const { words: [two] } = await see(page, 80);
  await close();
  assert.ok(two.bottom - two.top > 0.6 * 1080, `only ${two.bottom - two.top} high`);
});
