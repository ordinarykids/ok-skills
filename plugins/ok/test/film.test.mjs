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

test('shots are counted in beats and laid end to end', async () => {
  const { page, close } = await open('main');
  const got = await page.evaluate(() => ({ fps: okStudy.fps, frames: okStudy.frames, shots: film.shots.map(({ name, start, end, cut }) => [name, start, end, cut]) }));
  await close();
  assert.equal(got.fps, 30);
  assert.equal(got.frames, 240);
  assert.deepEqual(got.shots, [['moon', 0, 60, null], ['hoop', 60, 120, 'morph'], ['sea', 120, 180, 'swell'], ['end', 180, 240, 'hard']]);
});

test('a beat need not be a whole number of frames, and the cuts stay on it to the end', async () => {
  const { page, close, errors } = await open('even');
  const starts = await page.evaluate(() => globalThis.film?.shots.map((s) => s.start));
  await close();
  assert.ok(starts, errors[0] ?? 'the film was refused');
  starts.forEach((start, i) => assert.equal(start, Math.round(i * 14.1)));
});

test('a frame is the same picture however it is reached', async () => {
  const { page, close } = await open('main');
  for (const frame of [57, 63, 112, 178, 239]) {
    const straight = await shoot(page, frame);
    for (const n of [0, 130, 239, frame - 1]) await page.evaluate((n) => okStudy.seek(n), n);
    assert.ok(straight.equals(await shoot(page, frame)), `frame ${frame} depends on what came before it`);
  }
  await close();
});

test('across a morph the camera and every dot keep moving, with no jump', async () => {
  const { page, close } = await open('main');
  const steps = await page.evaluate(() => {
    const out = [];
    let last;
    for (let n = 44; n <= 80; n++) {
      okStudy.seek(n);
      const now = film.picture();
      if (last) {
        // How far the furthest dot is from where any dot was a frame ago, and whether anything moved at all.
        const was = last.dots.filter((d) => d[2] > 0.5), is = now.dots.filter((d) => d[2] > 0.5);
        const nearest = is.filter((_, i) => i % 9 === 0).map((d) => was.reduce((m, o) => Math.min(m, Math.hypot(d[0] - o[0], d[1] - o[1])), Infinity));
        out.push({ n, yaw: Math.abs(now.camera.yaw - last.camera.yaw), far: Math.max(...nearest) });
      }
      last = now;
    }
    return out;
  });
  await close();
  assert.ok(steps.every((s) => s.far > 0.01), 'something stopped: ' + JSON.stringify(steps.filter((s) => s.far <= 0.01)));
  assert.ok(Math.max(...steps.map((s) => s.far)) < 90, 'a dot jumped ' + Math.max(...steps.map((s) => s.far)));
  assert.ok(Math.max(...steps.map((s) => s.yaw)) < 6);
});

test('a part with the same name on both sides of a morph turns into itself', async () => {
  const { page, close } = await open('named');
  const [before, after] = [await see(page, 20), await see(page, 100)], pairs = await page.evaluate(() => film.shots[1].partner);
  await close();
  assert.equal(new Set(pairs).size, pairs.length, 'every dot has its own place');
  const left = before.dots.map(([x], i) => [x, i]).filter(([x, i]) => x < 760 && before.dots[i][1] > 400 && before.dots[i][1] < 680);
  const crossed = left.filter(([, i]) => after.dots[pairs[i]][0] > 1160);
  assert.ok(left.length > 500 && crossed.length / left.length > 0.75, `${crossed.length} of ${left.length} went with their part`);
});

test('dots that are already in the right place stay there through a morph', async () => {
  const { page, close } = await open('same');
  const [a, b] = [await see(page, 60), await see(page, 40)];
  await close();
  const spread = (p) => { const xs = p.dots.filter((d) => d[2] > 0.3).map((d) => Math.hypot(d[0] - 960, d[1] - 540)); return Math.max(...xs); };
  assert.ok(Math.abs(spread(a) - spread(b)) < 4, `${spread(a)} ${spread(b)}`);
});

test('a shot with a form and no camera still drifts', async () => {
  const { page, close } = await open('quiet');
  const [a, b] = [await see(page, 10), await see(page, 25)];
  await close();
  assert.ok(Math.max(...a.dots.map((d, i) => Math.hypot(d[0] - b.dots[i][0], d[1] - b.dots[i][1]))) > 4);
});

test('swell: one dot of the old picture grows until it is the new ground', async () => {
  const { page, close } = await open('main');
  const early = await see(page, 108), late = await see(page, 119), done = await see(page, 120);
  const before = await see(page, 104);
  await close();
  assert.equal(before.swell, null);
  assert.ok(early.swell.r < 40, `starts at ${early.swell.r}`);
  assert.ok(late.swell.r > 700);
  assert.equal(done.swell, null);
  assert.notEqual(before.ground, done.ground);
});

test('through: the old picture rushes past as the new one comes up', async () => {
  const { page, close } = await open('through');
  const reach = (p, set) => Math.max(...p[set].map((d) => (d[2] > 0 ? Math.abs(d[0] - 960) : 0)));
  const [rest, mid] = [await see(page, 30), await see(page, 58)];
  const after = await see(page, 85);
  await close();
  assert.ok(reach(mid, 'leaving') > reach(rest, 'dots') * 1.6);
  assert.ok(reach(mid, 'dots') < reach(after, 'dots') * 0.95);
  assert.equal(after.leaving.length, 0);
});

test('the camera can move more than once in a shot, each on its beat, and the next shot carries on', async () => {
  const { page, close, errors } = await open('moves');
  const at = async (n) => (await see(page, n)).camera;
  const near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
  near((await at(28)).zoom, 1, 0.07);
  const [mid, there, back, cut] = [await at(45), await at(75), await at(110), await at(121)];
  assert.ok(mid.zoom > 1.4 && mid.zoom < 2.3, `${mid.zoom}`);
  near(there.zoom, 3, 0.2); near(there.x, 40, 0.01);
  near(back.zoom, 1.5, 0.12); near(back.x, 40, 0.01);
  near(cut.zoom, back.zoom, 0.1); near(cut.x, 40, 0.01);
  await close();
  assert.deepEqual(errors, []);
});

test('one scene can run on through several shots, driven by the frame of the film', async () => {
  const { page, close } = await open('onward');
  const at = async (n) => (await see(page, n)).dots.filter((d) => d[2] > 0).map((d) => d[0]);
  let last = await at(45);
  for (let n = 46; n < 76; n++) {
    const now = await at(n), steps = now.map((x, i) => x - last[i]);
    assert.ok(Math.max(...steps) - Math.min(...steps) < 0.01 && Math.abs(steps[0] - 4 * (1080 / 840)) < 0.01, `at ${n}: ${Math.min(...steps)} to ${Math.max(...steps)}`);
    last = now;
  }
  await close();
});

test('what a shot draws can stand behind the dots, and follow the camera', async () => {
  const { page, close, errors } = await open('drawn');
  await see(page, 30);
  const unit = 1080 / 840;
  const [, f, middle, right] = await page.evaluate(() => log.at(-1));
  assert.equal(f, 30);
  assert.ok(Math.hypot(middle.x - 960, middle.y - 540) < 0.01, JSON.stringify(middle));
  assert.ok(Math.abs(middle.scale - 2 * unit) < 0.01 && Math.abs(right.x - 960 - 200 * unit) < 0.01, JSON.stringify(right));
  const pixel = await page.evaluate(() => { const pen = document.querySelector('[data-on] canvas').getContext('2d'); return [[960, 540], [300, 300]].map(([x, y]) => [...pen.getImageData(x, y, 1, 1).data].slice(0, 3)); });
  assert.notDeepEqual(pixel[0], [255, 0, 0]);
  assert.deepEqual(pixel[1], [255, 0, 0]);
  // In a morph only the shot that is on draws.
  await page.evaluate(() => { log.length = 0; for (let n = 40; n < 80; n++) okStudy.seek(n); });
  const all = await page.evaluate(() => log.map(([shot, f]) => [shot, f]));
  await close();
  assert.ok(all.every(([shot, f]) => (shot ? f >= 0 : f < 60)), JSON.stringify(all.filter(([s, f]) => s && f < 0).slice(0, 3)));
  assert.deepEqual(errors, []);
});

test('the nearer dot is in front, whichever of them is lit', async () => {
  const { page, close } = await open('order');
  const middle = async (n) => { await see(page, n); return page.evaluate(() => { const c = document.querySelector('[data-on] canvas'), [r, g, b] = c.getContext('2d').getImageData(960, 540, 1, 1).data; return g - b; }); };
  const [near, far] = [await middle(15), await middle(45)];
  await close();
  assert.ok(near < 30, `the ink one is in front: ${near}`); // white in Ink
  assert.ok(far > 80, `the lit one is in front: ${far}`); // lime
});

test('a dot that has faded out is not drawn', async () => {
  const { page, close } = await open('faint');
  const { dots } = await see(page, 20);
  await close();
  assert.equal(dots.filter((d) => d[2] > 0).length, 0);
});

test('what is lit can be seen on the accent too', async () => {
  const { page, close } = await open('lit');
  const [ink, tint] = await page.evaluate(() => { okStudy.seek(20); return [film.shots[0].ink, film.shots[0].accent].map((c) => c.match(/[\d.]+/g).slice(0, 3).reduce((a, b) => a + Number(b), 0)); });
  await close();
  assert.ok(Math.abs(ink - tint) > 300, `${ink} ${tint}`);
});

test('in a frame for a phone, words keep clear of its own buttons', async () => {
  const { page, close } = await open('main', { width: 1080, height: 1920 });
  for (const n of [40, 95]) for (const w of (await see(page, n)).words) assert.ok(w.bottom <= 1920 * 0.83 + 1 && w.top >= 1920 * 0.1 - 1, `${w.text} ${w.top} ${w.bottom}`);
  await close();
});

test('a dot in a hurry leaves a streak, a dot at rest does not', async () => {
  const { page, close } = await open('through');
  const streaks = async (n) => (await see(page, n)).dots.concat((await see(page, n)).leaving).filter((d) => d[4] !== undefined && Math.hypot(d[0] - d[4], d[1] - d[5]) > d[2] * 1.2).length;
  assert.ok(await streaks(56) > 500);
  assert.equal(await streaks(30), 0);
  await close();
});

test('lines of words set on the left start at the same place', async () => {
  const { page, close } = await open('main');
  const got = await page.evaluate(() => { // where the ink of each first letter begins
    okStudy.seek(225);
    const pen = document.createElement('canvas').getContext('2d');
    return [...document.querySelectorAll('.ok-film__shot[data-on] .ok-say__roll')].map((el) => {
      const css = getComputedStyle(el);
      pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const text = document.createRange();
      text.selectNodeContents(el);
      return text.getBoundingClientRect().left - pen.measureText(el.textContent[0]).actualBoundingBoxLeft;
    });
  });
  await close();
  assert.equal(got.length, 2);
  assert.ok(Math.abs(got[0] - got[1]) < 1.5, got.join(' '));
  assert.ok(Math.abs(got[0] - 65) < 2, got.join(' '));
});

test('words stay inside the safe edge at every shape, and dots make way for them', async () => {
  for (const [width, height] of [[1920, 1080], [1080, 1920], [1080, 1080], [1080, 1350]]) {
    const { page, close } = await open('main', { width, height });
    for (const n of [40, 95, 160, 220]) {
      const { words, dots } = await see(page, n);
      const edge = Math.min(width, height) * 0.06 - 1;
      assert.ok(words.length, `no words at ${n}`);
      for (const w of words) {
        assert.ok(w.left >= edge && w.right <= width - edge && w.top >= edge && w.bottom <= height - edge, `${width}x${height} frame ${n}: ${w.text} ${JSON.stringify(w)}`);
        const inside = dots.filter(([x, y, r]) => r > 0.3 && w.lines.some((l) => x > l.left && x < l.right && y > l.top && y < l.bottom));
        assert.equal(inside.length, 0, `${inside.length} dots behind ${w.text}`);
      }
    }
    await close();
  }
});

test('words roll in, hold, and leave before the next picture', async () => {
  const { page, close } = await open('main');
  const at = async (n) => (await see(page, n)).words.find((w) => w.text.startsWith('Turning'))?.shown ?? 0;
  const got = [await at(70), await at(82), await at(95), await at(107), await at(113)];
  await close();
  assert.equal(got[0], 0);
  assert.ok(got[1] > 0 && got[1] < 1);
  assert.equal(got[2], 1);
  assert.ok(got[3] < 1, 'on its way out');
  assert.equal(got[4], 0);
});

test('a film can be set differently for the other way up', async () => {
  const zoomed = async (size) => { const { page, close } = await open('wide', size); const p = await see(page, 40), own = await page.evaluate(() => okStudy.size); await close(); return [p.camera.zoom, p.words[0].text, own]; };
  const [upright, side] = [await zoomed({ width: 1080, height: 1920 }), await zoomed()];
  assert.ok(upright[0] < 0.6 && side[0] > 1.4, `${upright} ${side}`);
  assert.deepEqual([upright[1], side[1]], ['Upright.', 'On its side.']);
  assert.deepEqual(upright[2], [1080, 1920]);
});

test('a logo stands where words would, in its own shape and colours', async () => {
  const { page, close, errors } = await open('logo');
  const { words: [logo] } = await see(page, 60);
  await page.evaluate(() => okStudy.seek(60));
  const shown = await page.evaluate(() => { const r = document.querySelector('.ok-say img').getBoundingClientRect(); return [r.width / r.height, r.left, r.bottom]; });
  await close();
  assert.deepEqual(errors, []);
  assert.equal(logo.text, 'Overtone');
  assert.ok(Math.abs(shown[0] - 3) < 0.02 && shown[1] === 65 && shown[2] <= 1080 - 60 && shown[2] > 1080 - 110, `${shown}`);
});

test('words that take turns in one place are never up together', async () => {
  const { page, close } = await open('turns');
  for (let n = 15; n < 60; n++) {
    const up = (await see(page, n)).words.filter((w) => w.shown > 0.02);
    assert.ok(up.length <= 1, `frame ${n}: ${up.map((w) => w.text)}`);
  }
  await close();
});

test('a number counts to its end, and a word changes in its line', async () => {
  let { page, close } = await open('main');
  const say = async (n) => (await see(page, n)).words[0].text;
  assert.match(await say(150), /^\d+ metres$/);
  assert.equal(await say(172), '120 metres');
  await close();
  ({ page, close } = await open('swap'));
  assert.deepEqual([await say(25), await say(55), await say(88)], ['Wake up in Vienna.', 'Wake up in Venice.', 'Wake up in Berlin.']);
  await close();
});

test('words can stay up across a cut, once, and still change on their beat', async () => {
  const { page, close } = await open('held');
  for (const n of [38, 44, 45, 52, 62]) {
    const { words } = await see(page, n);
    assert.equal(words.length, 1, `${words.length} lines of words at ${n}`);
    assert.equal(words[0].text, n < 45 ? 'Wake up in Vienna.' : 'Wake up in Berlin.');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.ok-film__shot[data-on] .ok-say__roll')].filter((el) => getComputedStyle(el).visibility === 'visible').length), 2, `drawn twice at ${n}`);
  }
  assert.equal((await see(page, 89)).words.filter((w) => w.text.startsWith('Wake')).length, 0);
  await close();
});

test('a count can be shown any way, such as the time', async () => {
  const { page, close } = await open('held');
  assert.equal((await see(page, 130)).words[0].text, '00:00');
  await close();
});

test('stop: every dot becomes the full stop of the line, and the next ground grows from it', async () => {
  const { page, close } = await open('stop');
  const { dots, stop } = await see(page, 100);
  assert.ok(stop.r > 4 && stop.r < 60);
  assert.ok(dots.every((d) => Math.hypot(d[0] - stop.x, d[1] - stop.y) <= stop.r + 1), 'a dot was left behind');
  const { swell } = await see(page, 109);
  assert.ok(Math.hypot(swell.x - stop.x, swell.y - stop.y) < 40, JSON.stringify([swell, stop]));
  await close();
});

test('a tall film is laid out again, not cropped', async () => {
  const wide = await open('tall'), tall = await open('tall', { width: 1080, height: 1920 });
  const [a, b] = [await see(wide.page, 50), await see(tall.page, 50)];
  await wide.close(); await tall.close();
  assert.match(a.words[0].text, /^A long line/);
  assert.equal(b.words[0].text, 'Shorter.');
  assert.ok(b.camera.zoom < a.camera.zoom);
});

test('a picture takes the room the words leave, beside them or above', async () => {
  for (const size of [{}, { width: 1080, height: 1920 }]) {
    const { page, close } = await open('beside', size);
    const { dots, words: [w] } = await see(page, 40);
    const seen = dots.filter((d) => d[2] > 0.3);
    assert.ok(seen.length > 4000, `${seen.length} dots left of 4608`);
    if (size.width) assert.ok(Math.max(...seen.map((d) => d[1])) < w.top, 'above the words');
    else assert.ok(Math.min(...seen.map((d) => d[0])) > w.right, 'beside the words');
    await close();
  }
});

test('words that would land on each other are stacked, in the order written', async () => {
  for (const [frame, size] of [[110, {}], [180, { width: 1080, height: 1920 }]]) {
    const { page, close } = await open('beside', size);
    const { words: [a, b] } = await see(page, frame);
    await close();
    assert.ok(a.bottom <= b.top + 1, JSON.stringify([a.bottom, b.top]));
    assert.ok(b.top - a.bottom < 80);
    assert.ok(Math.abs(a.left - b.left) < 1);
  }
});

test('a film with no forms and no words still runs', async () => {
  const { page, close, errors } = await open('bare');
  await see(page, 5);
  await close();
  assert.deepEqual(errors, []);
});

test('the score lists what sound has to follow', async () => {
  const { page, close } = await open('main');
  const score = await page.evaluate(() => film.score);
  await close();
  assert.equal(score.beat, 15);
  assert.deepEqual(score.shots.map((s) => s.cut), [null, 'morph', 'swell', 'hard']);
  assert.deepEqual(score.words.map((w) => w.at), [8, 75, 128, 188]);
});

test('mistakes say which shot and what to do', async () => {
  const { page, close } = await open('none');
  const said = await page.evaluate(() => {
    const attempt = (film) => { try { OK.film(film); return 'nothing'; } catch (e) { return e.message; } };
    const one = { moon: { parts: [OKDots.solids.ball({})] } };
    return [
      attempt({ shots: [] }),
      attempt({ forms: one, shots: [{ name: 'start', beats: 2, form: 'sun' }] }),
      attempt({ forms: one, shots: [{ form: 'moon' }] }),
      attempt({ forms: one, shots: [{ beats: 2, form: 'moon' }, { beats: 2, form: 'moon', cut: 'fade' }] }),
      attempt({ forms: one, shots: [{ beats: 2, form: 'moon' }, { beats: 2, form: 'moon', cut: 'morph', ground: 'accent' }] }),
      attempt({ forms: one, shots: [{ beats: 2, camera: { zom: 2 } }] }),
      attempt({ forms: one, shots: [{ beats: 2, words: { say: 'Hi', place: 'left-ish' } }] }),
    ];
  }).catch((e) => [e.message]);
  await close();
  assert.match(said[0], /shots/);
  assert.match(said[1], /start.*sun.*moon/s);
  assert.match(said[2], /Shot 1.*beats/s);
  assert.match(said[3], /Shot 2.*fade.*morph, swell, through, hard/s);
  assert.match(said[4], /Shot 2.*ground.*swell/s);
  assert.match(said[5], /zom.*zoom/s);
  assert.match(said[6], /left-ish.*bottom left/s);
});
