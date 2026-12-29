import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../system/js/ok.geometry.js';
import '../system/js/ok.notation.js';
import '../system/js/ok.marks.js';
import { openFixture } from './helpers/page.mjs';

const N = globalThis.OKNotation, M = globalThis.OKMarks;
const near = (a, b, by = 1e-3) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('notation is written once and set for a page or a drawing', () => {
  assert.equal(N.words('_a_~1^2 = 2'), '<i>a</i><sub>1</sub><sup>2</sup> = 2');
  assert.equal(N.words('_R_~{max} < 3'), '<i>R</i><sub>max</sub> &lt; 3');
  assert.match(N.words('_a_~1', 'svg'), /<tspan class="ok-var">a<\/tspan><tspan dy="[\d.]+" font-size="[\d.]+">1<\/tspan>/);
});

test('every plate draws at any width, the same each time, with nothing undefined', () => {
  for (const name of Object.keys(N.plates)) for (const width of [320, 700, 1200]) {
    const one = N.svg(name, { width }), two = N.svg(name, { width });
    assert.equal(one, two);
    assert.doesNotMatch(one, /NaN|undefined|Infinity/, `${name} at ${width}`);
    assert.match(one, /role="img" aria-label="[^"]{20,}"/);
  }
});

test('the two circles: what they share is measured, not made up', () => {
  for (const d of [0.2, 0.53, 1.4]) {
    const { shared, kept } = N.measure('embrace', { d }), n = 1200; let both = 0, one = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -2 + (4 * (i + 0.5)) / n, y = -1 + (2 * (j + 0.5)) / n, a = Math.hypot(x + d / 2, y) < 1, b = Math.hypot(x - d / 2, y) < 1; if (a && b) both++; else if (a || b) one++; }
    near(shared, both * 8 / n / n, 0.01); near(kept, one * 8 / n / n, 0.01);
  }
  const even = N.measure('embrace'); near(even.shared, even.kept, 1e-5); // where it starts, they are equal
});

test('the stairs: every step is a rise, and the drawing still closes', () => {
  const m = N.measure('ascent'), s = 14;
  assert.equal(m.steps, s);
  near(m.rise * s, m.gain); near(m.gain, 2);
  const { place } = globalThis.OKGeometry.arrangements.endless.model, a = place([0, 0, 0]), b = place([2, 2, m.gain]);
  near(a[0], b[0]); near(a[1], b[1]);
});

test('the column and the gap add up to one at every height, and are the same shape', () => {
  for (const y of [-0.9, -0.31, 0, 0.4, 0.77]) { const m = N.measure('column', { y }); near(m.solid + m.gap, 1); near(m.solid, N.measure('column', { y: -y }).gap); }
});

test('three ways down come to nothing', () => { const { sum } = N.measure('gravity'); near(sum[0], 0); near(sum[1], 0); });

test('there are at least thirty-six marks, and each has its construction', () => {
  const names = Object.keys(M.marks);
  assert.ok(names.length >= 36, String(names.length));
  for (const name of names) { assert.doesNotMatch(M.svg(name) + M.svg(name, { construction: true, id: 'x' }), /NaN|undefined/, name); assert.match(M.svg(name, { construction: true }), /data-part="construction"/); }
});

const over = (page) => page.evaluate(() => {
  const out = [];
  for (const svg of document.querySelectorAll('.ok-plate svg')) {
    const f = svg.getBoundingClientRect(), all = [...svg.querySelectorAll('text:not([data-gap])')].map((t) => ({ t: t.textContent, r: t.getBoundingClientRect(), size: parseFloat(getComputedStyle(t).fontSize) * f.width / svg.viewBox.baseVal.width })), id = svg.closest('.ok-plate').id;
    all.forEach((a, i) => {
      if (a.size < 10.9) out.push(`${id}: "${a.t}" is ${a.size}px`);
      if (a.r.left < f.left - 1 || a.r.right > f.right + 1 || a.r.top < f.top - 1 || a.r.bottom > f.bottom + 1) out.push(`${id}: "${a.t}" leaves the frame`);
      all.slice(i + 1).forEach((b) => { const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (w > 1 && h > 3) out.push(`${id}: "${a.t}" on "${b.t}"`); });
    });
  }
  return out;
});
for (const width of [1100, 390]) test(`at ${width} no label touches another, leaves its plate or gets too small`, async () => {
  const { page, close } = await openFixture('notation.html', { width, height: 900, reducedMotion: true });
  assert.deepEqual(await over(page), []);
  await close();
});

test('a word in the text lights its part of the figure', async () => {
  const { page, close } = await openFixture('notation.html', {});
  await page.hover('#word');
  assert.equal(await page.evaluate(() => document.querySelector('#embrace [data-part="S"]').hasAttribute('data-lit')), true);
  await page.mouse.move(0, 0);
  assert.equal(await page.evaluate(() => document.querySelector('#embrace [data-lit]')), null);
  await close();
});

test('a figure can be moved by hand and by key, and the text keeps up', async () => {
  const { page, close } = await openFixture('notation.html', {});
  const said = () => page.textContent('#said');
  assert.equal(await said(), '0.5299');
  const grip = page.locator('#embrace input[type=range]');
  await grip.focus(); await page.keyboard.press('ArrowRight');
  const keyed = +(await said()); assert.ok(keyed > 0.53, String(keyed));
  const r = await grip.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2 + 120, r.y + 10, { steps: 5 }); await page.mouse.up();
  assert.ok(+(await said()) > keyed + 0.2);
  await close();
});
