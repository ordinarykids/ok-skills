import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';
import '../system/js/ok.dots.js';
import '../system/js/ok.forms.js';

const { solids, form, between, COUNT } = globalThis.OKDots;
const { lathe, tube, ring, ribbon, disc, sheet, ball, block } = solids;
const one = {
  lathe: () => lathe({ profile: [[-100, 0], [-100, 40], [100, 60], [100, 0]] }),
  twisted: () => lathe({ profile: [[-100, 40], [100, 40]], section: (a) => 0.6 + 0.4 * Math.abs(Math.cos(a)), twist: 2 }),
  tube: () => tube({ path: [[0, -200, 0], [0, 0, 0], [150, 0, 0]], radius: 20 }),
  ring: () => ring({ radius: 100, tube: 20 }),
  ribbon: () => ribbon({ path: (s) => [200 * Math.cos(s * 9), 200 * Math.sin(s * 9), 0], width: 80 }),
  disc: () => disc({ outer: 300, inner: 40, edge: (a) => 20 * Math.sin(a * 12) }),
  sheet: () => sheet({ width: 400, height: 200, lift: (x) => x / 10 }),
  ball: () => ball({ radius: 120 }),
  block: () => block({ width: 100, height: 200, depth: 30 }),
};
const extent = (points, k) => Math.max(...points.map((p) => Math.abs(p[k])));

// A failed deepEqual of 4,608 points takes minutes to describe, so say how far apart they are instead.
const same = (a, b, name = 'points') => {
  assert.equal(a.length, b.length, name);
  const far = Math.max(...a.map((p, i) => Math.hypot(...p.map((n, c) => n - b[i][c]))));
  assert.ok(far < 1e-9, `${name}: a dot is ${far} away`);
};

test('every solid places every dot, the same way each time', () => {
  for (const [name, make] of Object.entries(one)) {
    const points = form({ parts: [make()] }).points(30);
    assert.equal(points.length, COUNT, name);
    assert.ok(points.flat().every(Number.isFinite), `${name} has a dot nowhere`);
    assert.ok(points.filter((p) => p[2] > 0).length > COUNT * 0.94, `${name} leaves dots unused`);
    same(points, form({ parts: [make()] }).points(30), name);
  }
});

test('parts share the dots by area, so spacing is even across a form', () => {
  // The square is four times the area of the strip. Give each its own weight to tell them apart.
  const points = form({ parts: [sheet({ width: 200, height: 200, weight: 1 }), sheet({ width: 200, height: 50, at: [0, 300, 0], weight: 1.5 })], hold: { yaw: 0, pitch: 0, swing: 0 } }).points(0);
  const small = Math.min(...points.map((p) => p[2]).filter(Boolean));
  const first = points.filter((p) => p[2] && p[2] < small * 1.2).length;
  assert.ok(Math.abs(first / COUNT - 0.8) < 0.03, `${first} of ${COUNT}`);
});

test('any size of subject fills the frame and stays inside it', () => {
  for (const s of [0.02, 1, 40]) {
    const f = form({ parts: [tube({ path: [[0, -400 * s, 0], [90 * s, 380 * s, 60 * s]], radius: 14 * s })], hold: { roll: 20 } });
    let w = 0, h = 0;
    for (let i = 0; i < 240; i += 15) { w = Math.max(w, extent(f.points(i), 0)); h = Math.max(h, extent(f.points(i), 1)); }
    assert.ok(w <= 450 && h <= 385, `${w} by ${h} at size ${s}`);
    assert.ok(h > 320, `only ${h} high at size ${s}`);
  }
});

test('back: 0 hides the far side of a solid thing, and turning brings it round', () => {
  const still = { yaw: 0, pitch: 0, swing: 0 };
  for (const [name, make] of [['ball', (o) => ball({ radius: 100, ...o })], ['lathe', (o) => lathe({ profile: [[-100, 60], [100, 60]], ...o })], ['tube', (o) => tube({ path: [[0, -200, 0], [0, 200, 0]], radius: 40, ...o })], ['block', (o) => block({ width: 200, height: 200, depth: 200, ...o })]]) {
    const all = form({ parts: [make({})], hold: still }).points(0);
    const front = form({ parts: [make({ back: 0 })], hold: still }).points(0);
    const seen = front.filter((p) => p[2] > 0).length / COUNT;
    assert.ok(name === 'block' ? seen > 0.12 && seen < 0.4 : seen > 0.28 && seen < 0.5, `${name} shows ${seen}`);
    assert.ok(front.filter((p, i) => p[2] > 0 && Math.abs(p[2] - all[i][2]) < 1e-9).length > COUNT * (name === 'block' ? 0.12 : 0.27), `${name}: the near side changed`);
  }
  const f = form({ parts: [ball({ radius: 100, back: 0, spin: [0, 1, 0] })], hold: still });
  const [now, later] = [f.points(0), f.points(120)];
  assert.ok(now.filter((p, i) => !p[2] && later[i][2] > 0).length > COUNT * 0.28, 'the far side never comes round');
});

test('marks on a surface can be read on a large solid', () => {
  const points = form({ parts: [ball({ radius: 200, back: 0, weight: (s) => (s < 0.5 ? 1.4 : 0.7) })], hold: { yaw: 0, pitch: 0, swing: 0 } }).points(0);
  const biggest = (up) => Math.max(...points.filter((p) => (up ? p[1] < -40 : p[1] > 40)).map((p) => p[2]));
  assert.ok(biggest(true) / biggest(false) > 1.8, `${biggest(true)} against ${biggest(false)}`);
});

test('a loop closes without a jump', () => {
  const f = form({ parts: [disc({ outer: 300, spin: [0, 0, 1] })], move: ([x, y, z], t) => [x, y, z + 20 * Math.sin(t + x / 50)] });
  same(f.points(240), f.points(0));
  const [a, b] = [f.points(239.99), f.points(0)];
  assert.ok(a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 1));
  assert.throws(() => form({ parts: [disc({ outer: 10, spin: [0, 0, 0.5] })] }), /whole turns/);
});

test('between starts at one form and ends at the other', () => {
  const [a, b] = [form('open-dot').points(12), form({ parts: [one.ball()] }).points(12)];
  same(between(a, b, 0), a);
  same(between(a, b, 1), b);
  const half = between(a, b, 0.5);
  assert.equal(half.length, COUNT);
  assert.ok(half.filter((p, i) => p[0] !== a[i][0] && p[0] !== b[i][0]).length > COUNT * 0.9);
});

test('smooth runs a curve through every point it is given', () => {
  const path = [[-300, 0, 0], [-100, -200, 0], [100, 200, 0], [300, 0, 0]];
  const still = { yaw: 0, pitch: 0, swing: 0 };
  const line = (smooth) => tube({ path, radius: 1, smooth }).lay(3000).map(([x, y]) => [x, y]);
  const sharpest = (points) => {
    const rows = points.filter((_, i) => i % 5 === 0), ways = rows.slice(1).map(([x, y], i) => Math.atan2(y - rows[i][1], x - rows[i][0]));
    return Math.max(...ways.slice(1).map((a, i) => Math.abs(Math.atan2(Math.sin(a - ways[i]), Math.cos(a - ways[i])))));
  };
  for (const [x, y] of path) assert.ok(Math.min(...line(true).map((p) => Math.hypot(p[0] - x, p[1] - y))) < 4, `misses ${x}, ${y}`);
  assert.ok(sharpest(line(false)) > 1 && sharpest(line(true)) < 0.3, `turns by ${sharpest(line(true))} at once`);
  for (const make of [ribbon, tube]) assert.equal(form({ parts: [make({ path, smooth: true })], hold: still }).points(0).length, COUNT);
  assert.equal(form({ parts: [lathe({ profile: [[-100, 0], [0, 80], [100, 0]], smooth: true })] }).points(0).length, COUNT);
});

test('swing: 0 holds a form completely still', () => {
  const f = form({ parts: [ball({ radius: 100 })], hold: { yaw: 10, pitch: -10, swing: 0 } });
  same(f.points(60), f.points(0));
});

test('fewer dots are larger, and the rest are out of sight', () => {
  const [all, few] = [form({ parts: [ball({ radius: 100 })] }).points(0), form({ parts: [ball({ radius: 100 })], dots: 1200 }).points(0)];
  const seen = few.filter((p) => p[2] > 0).length;
  assert.equal(few.length, COUNT);
  assert.ok(seen > 1100 && seen <= 1200, `${seen} seen`);
  const typical = (points) => { const sizes = points.map((p) => p[2]).filter(Boolean).sort((a, b) => a - b); return sizes[sizes.length >> 1]; };
  assert.ok(typical(few) > typical(all) * 1.7, `${typical(all)} to ${typical(few)}`);
  assert.throws(() => form({ parts: [ball({ radius: 100 })], dots: 9000 }), /dots/);
});

test('mistakes are named', () => {
  assert.throws(() => form({}), /parts/);
  assert.throws(() => form({ parts: [] }), /parts/);
  assert.throws(() => form('cube'), /cube/);
  assert.throws(() => form({ parts: [sheet({ width: 0, height: 0 })] }), /no size/);
});

const mounted = async (options, start = {}) => {
  const f = await openFixture('forms.html', options);
  await f.page.evaluate((o) => { window.field = OK.form(document.querySelector('#form'), { forms, show: 'ring', ...o }); }, start);
  return f;
};
const picture = async (page) => (await page.locator('#form').screenshot()).toString('base64');

describe('on a page', { concurrency: 4 }, () => {
  test('show travels to the next form and arrives exactly', async () => {
    const { page, close } = await mounted({}, { playing: false, frame: 30 });
    const start = await picture(page);
    await page.evaluate(() => field.show('saw'));
    await page.waitForFunction(() => !field.travelling);
    const end = await picture(page);
    assert.notEqual(end, start);
    await page.evaluate(() => { field.mix('ring', 'saw', 1, 30); });
    assert.ok((await picture(page)) === end, 'arrived somewhere else');
    await page.evaluate(() => { field.mix('ring', 'saw', 0.5, 30); });
    const middle = await picture(page);
    assert.ok(middle !== start && middle !== end);
    await page.evaluate(() => { field.mix('ring', 'saw', 0.2, 30); field.mix('ring', 'saw', 0.5, 30); });
    assert.ok((await picture(page)) === middle, 'the same moment looks the same');
    await close();
  });

  test('changing your mind carries on from where the dots are', async () => {
    const { page, close } = await mounted({}, { playing: false });
    const jump = await page.evaluate(async () => {
      field.show('saw');
      await new Promise((r) => setTimeout(r, 350));
      const before = field.points.map((p) => [...p]);
      field.show('wave');
      return Math.max(...field.points.map((p, i) => Math.hypot(p[0] - before[i][0], p[1] - before[i][1])));
    });
    assert.ok(jump < 1, `a dot jumped ${jump}`);
    await page.waitForFunction(() => !field.travelling);
    assert.equal(await page.evaluate(() => field.shown), 'wave');
    await close();
  });

  test('paused and at rest, it asks for nothing', async () => {
    const { page, close } = await mounted();
    await page.locator('#hold').click();
    assert.equal(await page.locator('#hold').textContent(), 'Play');
    await page.mouse.move(2, 2);
    await page.evaluate(async () => { let n; do { n = asked; await new Promise((r) => setTimeout(r, 120)); } while (n !== asked); });
    const [before, frame] = await page.evaluate(() => [asked, field.frame]);
    await page.waitForTimeout(250);
    assert.deepEqual(await page.evaluate(() => [asked, field.frame]), [before, frame]);
    await page.evaluate(() => field.show('saw')); // still answers
    await page.waitForFunction(() => field.shown === 'saw' && !field.travelling);
    await close();
  });

  test('with reduced motion it changes at once and holds still, and plays if asked', async () => {
    const { page, close } = await mounted({ reducedMotion: true });
    assert.equal(await page.locator('#hold').textContent(), 'Play');
    assert.deepEqual(await page.evaluate(() => { const f = field.frame; field.show('wave'); return [field.travelling, field.playing, field.frame === f]; }), [false, false, true]);
    await page.locator('#hold').click();
    const at = await page.evaluate(() => field.frame);
    await page.waitForFunction((f) => field.frame > f, at);
    await close();
  });

  test('a form fills its frame, whatever shape the frame is', async () => {
    const { page, close } = await mounted({}, { playing: false, interactive: false });
    const filled = (width, height, parts) => page.evaluate(([w, h, p]) => {
      const canvas = Object.assign(document.createElement('canvas'), { style: `width: ${w}px; height: ${h}px; max-width: none; display: block` });
      document.body.append(canvas);
      const { tube, sheet } = OKDots.solids;
      const one = p === 'tall' ? { parts: [tube({ path: [[0, -300, 0], [0, 300, 0]], radius: 30 })] } : { parts: [sheet({ width: 900, height: 120 })], hold: { yaw: 0, pitch: 0, swing: 0 } };
      OK.form(canvas, { forms: { one }, playing: false, interactive: false });
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      let [l, r, t, b] = [1e9, 0, 1e9, 0];
      for (let y = 0; y < canvas.height; y += 2) for (let x = 0; x < canvas.width; x += 2) if (data[(y * canvas.width + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      canvas.remove();
      return [(r - l) / canvas.width, (b - t) / canvas.height, l > 0 && t > 0];
    }, [width, height, parts]);
    const [, high, inside] = await filled(260, 600, 'tall');
    assert.ok(high > 0.78 && inside, `a tall thing in a narrow column fills ${high} of its height`);
    const [wide, , kept] = await filled(1200, 260, 'wide');
    assert.ok(wide > 0.78 && kept, `a wide thing in a short band fills ${wide} of its width`);
    await close();
  });

  test('an unknown form is refused by name', async () => {
    const { page, close } = await mounted();
    const message = await page.evaluate(() => { try { field.show('kettle'); } catch (e) { return e.message; } });
    assert.match(message, /kettle.*ring, saw, wave/);
    await close();
  });

  test('picks answer a click, a rest of the pointer and the keyboard', async () => {
    const { page, close } = await mounted({}, { playing: false });
    await page.evaluate(() => { window.got = []; document.querySelector('#picks').addEventListener('ok-pick', (e) => got.push(e.detail.index)); });
    const pressed = () => page.locator('#picks button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-pressed')).indexOf('true'));
    const button = (i) => page.locator('#picks button').nth(i);
    await button(1).click();
    assert.equal(await pressed(), 1);
    await button(2).hover();
    await page.waitForFunction(() => got.length === 2);
    assert.equal(await pressed(), 2);
    await button(2).click(); // already chosen
    await button(1).focus();
    await page.keyboard.press('Shift+Tab');
    await page.waitForFunction(() => got.length === 3);
    assert.deepEqual(await page.evaluate(() => got), [1, 2, 0]);
    // The mark sits over the chosen one.
    await page.waitForTimeout(500);
    const [mark, box] = [await page.locator('.ok-picks__mark').boundingBox(), await button(0).boundingBox()];
    assert.ok(Math.abs(mark.x - box.x) < 2, `${mark.x} and ${box.x}`);
    await close();
  });

  test('four choices sit two by two on a phone, three sit in one row', async () => {
    const { page, close } = await openFixture('forms.html', { width: 390, height: 844 });
    const rows = () => page.evaluate(() => [...document.querySelectorAll('#picks button')].map((b) => b.offsetTop).reduce((n, y, i, all) => ({ ...n, [y]: all.filter((o) => o === y).length }), {}));
    assert.deepEqual(Object.values(await rows()), [3]);
    await page.evaluate(() => document.querySelector('#picks button:last-of-type').after(document.querySelector('#picks button:last-of-type').cloneNode(true)));
    assert.deepEqual(Object.values(await rows()), [2, 2]);
    await close();
  });

  test('a passing pointer picks nothing', async () => {
    const { page, close } = await mounted({}, { playing: false });
    const picked = await page.evaluate(async () => {
      const [, a] = document.querySelectorAll('#picks button');
      let n = 0;
      document.querySelector('#picks').addEventListener('ok-pick', () => n++);
      a.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
      a.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }));
      await new Promise((r) => setTimeout(r, 250));
      return n;
    });
    assert.equal(picked, 0);
    await close();
  });

  test('swap rolls one word into another and is read as one word', async () => {
    const { page, close } = await mounted({}, { playing: false });
    const [height, during] = await page.evaluate(() => {
      const h = document.querySelector('h1'), before = h.offsetHeight;
      OK.swap(document.querySelector('#word'), 'a drill.');
      OK.swap(document.querySelector('#word'), 'a saw.');
      const copy = h.cloneNode(true);
      copy.querySelectorAll('[aria-hidden]').forEach((e) => e.remove());
      return [before === h.offsetHeight, copy.textContent.replace(/\s+/g, ' ').trim()];
    });
    assert.ok(height, 'the line changed height');
    assert.equal(during, 'Borrow a saw.');
    await page.waitForFunction(() => document.querySelector('#word').textContent === 'a saw.');
    await close();
  });

  test('choosing twice quickly leaves the second word, whichever roll ends first', async () => {
    const { page, close } = await mounted({}, { playing: false });
    const left = await page.evaluate(async () => {
      const word = document.querySelector('#word');
      OK.swap(word, 'a drill.');
      const [first] = word.querySelector('.ok-swap__in').getAnimations();
      OK.swap(word, 'a saw.');
      first.finish();
      await first.finished;
      await new Promise((r) => setTimeout(r));
      const now = word.lastElementChild?.textContent ?? word.textContent;
      for (const a of word.getAnimations({ subtree: true })) a.finish();
      await new Promise((r) => setTimeout(r, 50));
      return [now, word.textContent];
    });
    assert.deepEqual(left, ['a saw.', 'a saw.']);
    await close();
  });

  test('large letters stand on the grid line, whatever letter comes first', async () => {
    const { page, close } = await openFixture('forms.html');
    const ink = () => page.evaluate(() => {
      const pen = document.createElement('canvas').getContext('2d');
      const h = document.querySelector('h1'), edge = h.getBoundingClientRect().left, look = getComputedStyle(h);
      pen.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
      return [...h.children].map((line) => {
        const text = document.createTreeWalker(line, NodeFilter.SHOW_TEXT).nextNode(), range = document.createRange();
        range.setStart(text, 0); range.setEnd(text, 1);
        return range.getBoundingClientRect().left - pen.measureText(text.data[0]).actualBoundingBoxLeft - edge;
      });
    });
    await page.evaluate(() => { const h = document.querySelector('h1'); h.dataset.ok = 'roll'; OK.init(); });
    await page.waitForFunction(() => document.querySelector('h1').dataset.okDone === '');
    for (const off of await ink()) assert.ok(Math.abs(off) < 1, `starts ${off}px from the line`);
    await page.evaluate(() => OK.swap(document.querySelector('#word'), 'Jam.'));
    await page.waitForFunction(() => document.querySelector('#word').textContent === 'Jam.');
    for (const off of await ink()) assert.ok(Math.abs(off) < 1, `after a swap it starts ${off}px from the line`);
    await close();
  });

  test('swap with reduced motion just changes the word', async () => {
    const { page, close } = await mounted({ reducedMotion: true });
    assert.equal(await page.evaluate(() => { OK.swap(document.querySelector('#word'), 'a drill.'); return document.querySelector('#word').textContent; }), 'a drill.');
    await close();
  });
});

describe('for film', () => {
  const still = { yaw: 0, pitch: 0, swing: 0 };
  const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

  test('view gives places in depth, and the same picture as points once seen in perspective', () => {
    const f = form({ parts: [ball({ radius: 100 })], hold: { yaw: 20, pitch: -10, swing: 0 } });
    const flat = f.points(0), deep = f.view(0);
    assert.equal(deep.length, COUNT);
    const k = f.fit;
    for (const i of [0, 700, 2300, 4600]) {
      const [x, y, z] = deep[i], lens = 1100 / (1100 - z);
      near(x * lens * k, flat[i][0], 1e-6);
      near(y * lens * k, flat[i][1], 1e-6);
    }
  });

  test('dots a shape has no place for stay hidden, whatever move says', () => {
    const f = form({ parts: [solids.cloud({ points: [[0, 0, 0], [100, 0, 0]] })], fit: false, move: ([x, y, z]) => [x, y, z, 1] });
    assert.equal(f.view(0).filter((p) => p[3] > 0).length, 2);
  });

  test('the camera turns round a point it is looking at', () => {
    const f = form({ parts: [solids.cloud({ points: [[0, 0, 0], [100, 0, 0]] })], fit: false, hold: still });
    const at = (cam) => f.view(0, cam).filter((p) => p[3] > 0)[1];
    near(at({})[0], 100);
    near(at({ at: [100, 0, 0] })[0], 0);
    near(at({ yaw: 90 })[0], 0);
    near(Math.abs(at({ yaw: 90 })[2]), 100);
  });

  test('fit: false keeps a scene at its own size and place', () => {
    const make = (fit) => form({ parts: [sheet({ width: 100, height: 60, at: [300, -50, 0] })], fit, hold: still }).view(0).filter((p) => p[3] > 0);
    const own = make(false), fitted = make(true);
    near((Math.min(...own.map((p) => p[0])) + Math.max(...own.map((p) => p[0]))) / 2, 300, 1);
    near((Math.min(...own.map((p) => p[1])) + Math.max(...own.map((p) => p[1]))) / 2, -50, 1);
    near((Math.min(...fitted.map((p) => p[0])) + Math.max(...fitted.map((p) => p[0]))) / 2, 0, 1);
  });

  test('a scene at its own size starts square on, unless it is told how to stand', () => {
    const f = form({ parts: [solids.cloud({ points: [[100, 0, 0]] })], fit: false });
    assert.deepEqual(f.view(0).find((p) => p[3] > 0).slice(0, 3).map(Math.round), [100, 0, 0]);
  });

  test('a move that gives something other than numbers says so, and where', () => {
    assert.throws(() => form({ parts: [ball({ name: 'sun' })], move: ([x, y, z]) => [x, y + undefined, z] }), /sun.*move.*number/s);
  });

  test('a move can count in beats', () => {
    assert.doesNotThrow(() => form({ parts: [ball({ name: 'sun' })], move: ([x, y, z], t, i, { beat }) => [x, y + beat, z] }));
  });

  test('move is told which part a dot belongs to and how far the shot has gone', () => {
    const seen = new Set();
    const f = form({
      parts: [ball({ radius: 50, name: 'moon' }), sheet({ width: 200, height: 100, at: [0, 100, 0] })], fit: false, hold: still,
      move: (p, t, i, { part, name, k, f }) => { seen.add(`${part} ${name} ${k} ${f}`); return name === 'moon' ? [p[0], p[1] - 300 * k, p[2]] : p; },
    });
    seen.clear();
    const [a, b] = [0, 1].map((k) => f.view(0, {}, { k, f: k * 60 }));
    assert.deepEqual([...seen].sort(), ['0 moon 0 0', '0 moon 1 60', '1 undefined 0 0', '1 undefined 1 60']);
    near(a[10][1] - b[10][1], 300);
    near(a[COUNT - 10][1], b[COUNT - 10][1]);
  });

  test('tone gives a part, a mark or a moment the accent, and points carry it', () => {
    const f = form({ parts: [ball({ radius: 50, tone: 1 }), sheet({ width: 200, height: 100, tone: (s) => (s > 0.5 ? 1 : 0) })], hold: still });
    const tones = f.points(0).map((p) => p[3]);
    assert.equal(tones[0], 1);
    const last = tones.slice(-1500);
    assert.ok(last.includes(0) && last.includes(1));
    const g = form({ parts: [ball({ radius: 50 })], hold: still, move: ([x, y, z, w], t, i) => [x, y, z, w, i < 9 ? 1 : 0] });
    assert.equal(g.points(0).filter((p) => p[3] === 1).length, 9);
    const half = between(form({ parts: [ball({ tone: 1 })] }).points(0), form({ parts: [ball({})] }).points(0), 0.5).map((p) => p[3]);
    assert.ok(half.every((t) => t >= 0 && t <= 1) && half.some((t) => t > 0.2 && t < 0.8));
  });

  test('a cloud beside other solids keeps every one of its places, and tells move which one it is', () => {
    const points = Array.from({ length: 700 }, (_, i) => [i * 2 - 700, 300, 0]), told = new Set();
    const f = form({ parts: [solids.ball({ radius: 300 }), solids.cloud({ name: 'row', points, gap: 2 })], fit: false, hold: still, move: (p, t, i, { name, n }) => { if (name === 'row') told.add(`${n}:${p[0]}`); return p; } });
    const shown = f.view(0).filter((p) => p[3] > 0 && Math.abs(p[1] - 300) < 1e-6 && Math.abs(p[2]) < 1e-6);
    assert.ok(points.every(([x]) => shown.some((p) => Math.abs(p[0] - x) < 1e-6)), `${shown.length} of 700`);
    assert.ok(points.every(([x], n) => told.has(`${n}:${x}`)));
    assert.throws(() => form({ parts: [solids.cloud({ points: Array.from({ length: 5000 }, (_, i) => [i, 0, 0]) })], fit: false }), /5000.*dots/s);
  });

  test('gap is the space between dots and sets their size, whatever is beside them; size sets it outright', () => {
    const row = (gap, more) => solids.line({ path: [[-300, 0, 0], [300, 0, 0]], gap, ...more });
    const big = (parts) => Math.max(...form({ parts, fit: false, hold: still }).view(0).filter((p) => p[3] > 0 && Math.abs(p[1]) < 1e-6).map((p) => p[3]));
    const alone = big([row(20)]);
    assert.ok(alone > 4 && alone < 9, `${alone}`);
    assert.ok(Math.abs(big([row(20), solids.sheet({ width: 900, height: 200, at: [0, 300, 0] })]) - alone) < 0.2 * alone);
    assert.equal(big([row(20, { size: 30 })]), 15);
    assert.equal(form({ parts: [row(20)], fit: false, hold: still }).view(0).filter((p) => p[3] > 0).length, 31);
  });

  test('cloud puts dots at exact places and hides the ones left over', () => {
    const points = [[-10, 0], [10, 0], [0, 25, 5]];
    const shown = form({ parts: [solids.cloud({ points })], fit: false, hold: still }).view(0).filter((p) => p[3] > 0);
    assert.deepEqual(shown.map((p) => p.slice(0, 3).map(Math.round)), [[-10, 0, 0], [10, 0, 0], [0, 25, 5]]);
  });

  test('line is a single row of dots, evenly spaced', () => {
    const shown = form({ parts: [solids.line({ path: [[-300, 0, 0], [300, 0, 0]], gap: 6 })], fit: false, hold: still }).view(0).filter((p) => p[3] > 0);
    assert.equal(shown.length, 101);
    assert.ok(shown.every((p) => Math.abs(p[1]) < 1e-9));
    near(shown[1][0] - shown[0][0], 6, 1e-6);
  });

  test('on a page, dots with a tone are painted in the accent', async () => {
    const { page, close } = await openFixture('forms.html');
    const used = await page.evaluate(() => {
      const canvas = Object.assign(document.createElement('canvas'), { style: 'width: 300px; height: 300px' });
      document.body.append(canvas);
      const fill = CanvasRenderingContext2D.prototype.fill, colours = [];
      CanvasRenderingContext2D.prototype.fill = function (...a) { colours.push(this.fillStyle); return fill.apply(this, a); };
      const { ball } = OKDots.solids, forms = { plain: { parts: [ball({})] }, lit: { parts: [ball({}), ball({ at: [300, 0, 0], tone: 1 })] } };
      const field = OK.form(canvas, { forms, playing: false, interactive: false, accent: '#ff0000' });
      const plain = [...colours]; colours.length = 0;
      field.mix('lit', 'lit', 0, 0);
      return { plain: new Set(plain).size, lit: [...new Set(colours)] };
    });
    await close();
    assert.equal(used.plain, 1);
    assert.equal(used.lit.length, 2);
    assert.ok(used.lit.includes('#ff0000'));
  });

  test('a form can have more dots than usual, for a wide scene', () => {
    assert.equal(form({ parts: [sheet({})] }, 9216).points(0).length, 9216);
  });
});
