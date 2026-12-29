import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { chromium } from 'playwright-core';

const tool = new URL('../skills/sizzle/plate.mjs', import.meta.url).pathname;
const page = new URL('./fixtures/screen.html', import.meta.url).pathname;
const system = new URL('../system/', import.meta.url).href;
const fresh = () => mkdtempSync(join(tmpdir(), 'ok-plate-'));
const plan = (dir, more) => { const file = join(dir, 'plan.json'); writeFileSync(file, JSON.stringify({ page, size: '640x480', scale: 1, ...more })); return file; };
const film = (dir, name, more) => spawnSync('node', [tool, plan(dir, more), join(dir, name)], { encoding: 'utf8' });
const read = (dir, name) => { const box = vm.createContext({}); vm.runInContext(readFileSync(join(dir, name, 'plate.js'), 'utf8'), box); return box.OKPlates[name]; };
const STEPS = { mark: ['#box', '#n'], steps: [{ wait: 0.3 }, { tap: 'Go' }, { wait: 0.8 }, { type: 'Ada', into: 'Name' }, { wait: 0.3 }, { scroll: '#low', for: 0.6 }] };
const where = (plate, name, frame) => plate.boxes[name].findLast(([at]) => at <= frame).slice(1);

test('a screen is filmed being used, in even time, with its pointer and its boxes', () => {
  const dir = fresh(), r = film(dir, 'one', STEPS);
  assert.equal(r.status, 0, r.stderr);
  const plate = read(dir, 'one');
  assert.deepEqual([...plate.size], [640, 480]);
  const [tap] = plate.taps;
  const [x, y] = plate.pointer[tap.at];
  assert.ok(x > 300 && x < 460 && y > 60 && y < 116, `tapped at ${x},${y}`);
  assert.ok(Math.hypot(plate.pointer[tap.at - 6][0] - x, plate.pointer[tap.at - 6][1] - y) > 1, 'the pointer travels there');
  // The box takes 0.4 s, 12 frames, to go 300 pixels, evenly.
  const xs = Array.from({ length: 16 }, (_, i) => where(plate, '#box', tap.at + i)[0]);
  assert.equal(xs[0], 20); assert.equal(xs.at(-1), 320);
  const steps = xs.slice(1).map((v, i) => v - xs[i]).filter((v) => v > 0);
  assert.ok(steps.length >= 11 && steps.length <= 13 && steps.every((v) => v < 31), steps.join(' '));
  assert.ok(where(plate, '#low', plate.frames.length - 1)?.[1] < 480, 'scrolled into view');
  assert.ok(readdirSync(join(dir, 'one')).filter((f) => f.endsWith('.jpg')).length === plate.images);
});

test('filming twice gives the same pictures', () => {
  const dir = fresh(), hash = (name) => { const h = createHash('sha256'); for (const f of readdirSync(join(dir, name)).sort()) if (f.endsWith('.jpg')) h.update(readFileSync(join(dir, name, f))); return h.digest('hex'); };
  for (const name of ['one', 'two']) assert.equal(film(dir, name, STEPS).status, 0);
  assert.equal(hash('one'), hash('two'));
});

test('a tap can be asked for at an exact time, so it lands on the beat', () => {
  const dir = fresh(), r = film(dir, 'one', { steps: [{ tap: 'Go', at: 1.5 }, { tap: 'Go', at: 2 }] });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual([...read(dir, 'one').taps].map((t) => t.at), [45, 60]);
  assert.match(film(dir, 'two', { steps: [{ wait: 1 }, { tap: 'Go', at: 1.1 }] }).stderr, /Step 2.*1\.\d+ seconds/s);
});

test('a slider is dragged, and follows the pointer', () => {
  const dir = fresh(), r = film(dir, 'one', { mark: ['#box'], steps: [{ drag: '#gauge', by: [100, 0], for: 0.6 }, { wait: 0.1 }] });
  assert.equal(r.status, 0, r.stderr);
  const plate = read(dir, 'one'), end = plate.frames.length - 1, high = Array.from({ length: end + 1 }, (_, i) => where(plate, '#box', i)[3]);
  assert.equal(high[0], 60);
  assert.ok(high[end] > 48 && high[end] < 64, `${high[end]}`); // from its handle at 0, a third of the way along
  assert.ok(Math.min(...high) < 30, 'it does not jump when it is taken hold of');
  assert.ok(new Set(high).size > 8, 'it moves little by little');
  assert.equal(plate.pointer[end - 6][2], 1);
});

test('pictures are as sharp as they are asked to be', () => {
  const dir = fresh(), r = film(dir, 'one', { scale: 2, steps: [{ wait: 0.1 }, { tap: 'Go' }, { wait: 0.2 }] });
  assert.equal(r.status, 0, r.stderr);
  const pictures = readdirSync(join(dir, 'one')).filter((f) => f.endsWith('.jpg'));
  for (const picture of [pictures[0], pictures.at(-1)]) assert.match(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(dir, 'one', picture)], { encoding: 'utf8' }).stdout, /^1280,960/);
});

test('something that opens later can be marked, by a bare tag too, and a drag can land on a beat', () => {
  const dir = fresh(), r = film(dir, 'one', { mark: ['#late', 'button'], steps: [{ tap: 'Go' }, { drag: '#gauge', by: [40, 0], at: 1.5, for: 0.3 }, { wait: 0.2 }] });
  assert.equal(r.status, 0, r.stderr);
  const plate = read(dir, 'one');
  assert.equal(plate.taps[1].at, 45);
  assert.equal(where(plate, '#late', 45)[2], 80);
  assert.equal(where(plate, 'button', 0)[0], 300);
  assert.match(film(dir, 'two', { mark: ['#never'], steps: [{ wait: 0.1 }] }).stderr, /#never/);
});

test('a tap that opens another page is followed there, the same way each time', () => {
  const dir = fresh(), steps = { size: '640x640', mark: ['#box', '#bar'], steps: [{ wait: 0.2 }, { tap: 'Next page' }, { wait: 0.6 }, { tap: 'Done' }, { wait: 0.2 }] };
  for (const name of ['one', 'two']) { const r = film(dir, name, steps); assert.equal(r.status, 0, r.stderr); }
  const [one, two] = [read(dir, 'one'), read(dir, 'two')], wide = one.boxes['#bar'].map((b) => b[3]);
  assert.ok(new Set(wide).size > 10 && wide.at(-1) === 400, `the next page moves a frame at a time: ${wide}`);
  assert.equal(where(one, '#bar', one.frames.length - 1)[1], 300, 'and is used');
  assert.equal(JSON.stringify(one), JSON.stringify(two));
});

test('it says which step went wrong and leaves nothing behind', () => {
  const dir = fresh(), r = film(dir, 'one', { steps: [{ wait: 0.1 }, { tap: 'Nowhere' }] });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Step 2.*Nowhere/s);
  assert.match(film(dir, 'one', { steps: [{ hop: 1 }] }).stderr, /Step 1.*tap.*type.*scroll/s);
  assert.deepEqual(readdirSync(dir), ['plan.json']);
  mkdirSync(join(dir, 'there'));
  assert.match(film(dir, 'there', STEPS).stderr, /already/);
});

test('a film shows the screen, moves in on a control, and hears the tap', async () => {
  const dir = fresh();
  assert.equal(film(dir, 'one', { ...STEPS, scale: 2 }).status, 0);
  const at = read(dir, 'one').taps[0].at;
  writeFileSync(join(dir, 'film.html'), `<!doctype html><html lang="en" data-look="paper"><meta charset="utf-8"><title>F</title>
    ${['dist/ok.tokens', 'css/ok', 'css/ok.film'].map((f) => `<link rel="stylesheet" href="${system}${f}.css">`).join('')}
    ${['dots', 'forms', 'motion', 'film'].map((f) => `<script src="${system}js/ok.${f}.js"></script>`).join('')}<script src="one/plate.js"></script>
    <body><script>film = OK.film({ beat: 15, shots: [{ name: 'a', beats: 2, words: 'Hi' }, { name: 'b', beats: 6, screen: { plate: 'one', look: [{ on: 'all' }, { on: 'Go', at: 2, fill: 0.5 }] } }] });</script>`);
  const browser = await chromium.launch({ channel: 'chrome' });
  const tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; tab.on('pageerror', (e) => errors.push(e.message));
  await tab.goto('file://' + join(dir, 'film.html'));
  const got = await tab.evaluate(async (tapped) => {
    okStudy.bare();
    const see = async (n) => { await okStudy.seek(n); const { screen } = film.picture(); return screen; };
    return { early: await see(58), late: await see(30 + 60), tap: okStudy.score.shots[1].cues.map((c) => [c.play, c.at]), image: (await see(30 + tapped)).image };
  }, at);
  const shot = async (n) => { await tab.evaluate((n) => okStudy.seek(n), n); return tab.screenshot(); };
  const straight = await shot(70); await shot(100); await shot(32);
  const again = await shot(70);
  await browser.close();
  assert.deepEqual(errors, []);
  assert.ok(got.early.box.w > 800 && got.early.box.w < 1920, JSON.stringify(got.early));
  assert.ok(got.late.scale > got.early.scale * 1.5);
  // The control comes towards the middle, as far as the page's own edge allows: no wide gap opens beside it.
  const [x, y] = got.late.sees.Go, { box } = got.late;
  assert.ok(Math.abs(x - 960) < 160 && y > 60 && y < 1020, `${x} ${y}`);
  assert.ok(box.x < 90 && box.x + box.w > 1830 && box.y < 90, JSON.stringify(box));
  assert.deepEqual(got.tap[0], ['tap', 30 + at]);
  assert.ok(got.tap.some(([play]) => play === 'tick'), 'typing is heard too');
  assert.ok(straight.equals(again));
});

test('a clip or a photograph can fill the frame, with a wash of the ground under the words', async () => {
  const dir = fresh();
  for (const [size, out] of [['320x240', 'clip.mp4'], ['900x600', 'photo.png']]) assert.equal(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc=size=${size}:rate=30:duration=1`, ...(out.endsWith('png') ? ['-frames:v', '1'] : ['-pix_fmt', 'yuv420p']), join(dir, out)]).status, 0);
  const made = spawnSync('node', [tool, join(dir, 'clip.mp4'), join(dir, 'clip')], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  assert.equal(read(dir, 'clip').frames.length, 30);
  writeFileSync(join(dir, 'film.html'), `<!doctype html><html lang="en" data-look="ink"><meta charset="utf-8"><title>F</title>
    ${['dist/ok.tokens', 'css/ok', 'css/ok.film'].map((f) => `<link rel="stylesheet" href="${system}${f}.css">`).join('')}
    ${['dots', 'forms', 'motion', 'film'].map((f) => `<script src="${system}js/ok.${f}.js"></script>`).join('')}<script src="clip/plate.js"></script>
    <body><script>film = OK.film({ beat: 15, shots: [{ beats: 2, screen: { plate: 'clip', bleed: true } }, { beats: 2, media: { src: 'photo.png', wash: 0.5 }, words: 'Hi' }] });</script>`);
  const browser = await chromium.launch({ channel: 'chrome' }), tab = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await tab.goto('file://' + join(dir, 'film.html'));
  const got = await tab.evaluate(async () => {
    okStudy.bare(); await okStudy.seek(10);
    const { box } = okStudy.picture().screen;
    await okStudy.seek(50);
    const photo = document.querySelector('.ok-film__media').getBoundingClientRect(), wash = getComputedStyle(document.querySelector('.ok-film__wash')).opacity;
    return { box, photo: [photo.left, photo.top, photo.right, photo.bottom], wash };
  });
  await browser.close();
  assert.ok(got.box.x <= 0 && got.box.y <= 0 && got.box.x + got.box.w >= 1920 && got.box.y + got.box.h >= 1080, JSON.stringify(got.box));
  assert.ok(got.photo[0] <= 0 && got.photo[1] <= 0 && got.photo[2] >= 1920 && got.photo[3] >= 1080, `${got.photo}`);
  assert.equal(got.wash, '0.5');
});
