import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(import.meta.dirname, '..'), dir = mkdtempSync(join(tmpdir(), 'ok-deck-'));
let browser, errors = [];
mkdirSync(join(dir, '_ok'));
for (const f of ['dist/ok.tokens.css', 'css/ok.css', 'css/ok.deck.css', 'js/ok.motion.js', 'js/ok.geometry.js', 'js/ok.notation.js', 'js/ok.marks.js', 'js/ok.deck.js']) copyFileSync(join(root, 'system', f), join(dir, '_ok', f.split('/').pop()));
const html = readFileSync(join(root, 'skills/presentation/templates/page.html'), 'utf8');
let made = 0;
function write(slides, more = {}) {
  const name = `d${++made}`;
  writeFileSync(join(dir, name + '.js'), 'globalThis.deck = ' + JSON.stringify({ name: 'Test', template: 'pitch', slides: slides.map((s) => ({ notes: 'said', ...s })), ...more }));
  writeFileSync(join(dir, name + '.html'), html.replace('src="deck.js"', `src="${name}.js"`));
  return join(dir, name + '.html');
}
async function show(slides, { more, hash = '', reduced = 'no-preference', size = { width: 1600, height: 900 } } = {}) {
  const page = await browser.newPage({ viewport: size, reducedMotion: reduced });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL(write(slides, more)).href + hash);
  await page.waitForFunction(() => document.querySelector('main').okDeck?.now >= 0);
  return page;
}
const now = (page) => page.evaluate(() => { const d = document.querySelector('main').okDeck; return [d.now, d.step]; });
const quick = (page, i, step) => page.evaluate(([i, step]) => document.querySelector('main').okDeck.go(i, { instant: true, step }), [i, step]);
const hold = (page, i, k) => page.evaluate(([i, k]) => { const d = document.querySelector('main').okDeck; d.go(i - 1, { instant: true, step: 'last' }); d.go(i); d.hold(k); }, [i, k]);
const three = [{ layout: 'line', title: 'One' }, { layout: 'line', title: 'Two' }, { layout: 'line', title: 'Three' }];

before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser.close(); assert.deepEqual(errors, []); });

await import(pathToFileURL(join(root, 'system/js/ok.geometry.js')).href);
await import(pathToFileURL(join(root, 'system/js/ok.marks.js')).href);
await import(pathToFileURL(join(root, 'system/js/ok.deck.js')).href);
const { OKDeck } = globalThis;
const deck = (...slides) => ({ name: 'A', template: 'pitch', slides });

test('an outline is checked in words that say which slide and what to do', () => {
  assert.deepEqual(OKDeck.check(deck({ layout: 'line', title: 'Fine' })), []);
  const all = OKDeck.check(deck({ layout: 'grid', title: 'A' }, { layout: 'facts', title: 'B', items: [['1', 'x']] }, { layout: 'line' }, { layout: 'line', title: 'D', draw: 'cat' }, { layout: 'line', title: 'E', image: 'a.png' }, { layout: 'line', title: 'F', mark: 'noon', draw: 'rings' }, { layout: 'chart', title: 'G' }));
  for (const [i, part] of ['no layout is called grid', 'facts takes 2 to 4 items, and has 1', 'line needs title', 'no drawing is called cat', 'needs alt', 'one picture to a slide', 'chart needs bars'].entries()) assert.match(all[i], new RegExp(`^slide ${i + 1}.*${part}`));
  assert.match(OKDeck.check({ name: 'A', template: 'fancy', slides: [] }).join(), /template is one of pitch, readout, showcase, keynote.*no slides/);
});
test('what is written in an outline is text, never markup', () => {
  const made = OKDeck.slide(deck({ layout: 'rows', title: '<b>A & B</b>', items: [['<img src=x>', 'ok']], note: '"n"' }), 0);
  assert.doesNotMatch(made.html, /<b>A|<img/);
  assert.match(made.html, /&lt;b&gt;A &amp; B/);
});
test('every layout makes a slide without a browser', () => {
  const items = [['A', 'a'], ['B', 'b']], more = { chart: { bars: [['a', 1]] }, picture: { mark: 'noon' }, show: { mark: 'noon' }, number: { value: '4' }, own: { html: '<b>x</b>' } };
  for (const layout of OKDeck.layouts) assert.ok(OKDeck.slide(deck({ layout, title: 'T', items: layout === 'table' ? [['a', 'b']] : items, ...more[layout] }), 0).class.startsWith('dk '), layout);
});
test('arrows, space and a click go on, and the address keeps the place', async () => {
  const page = await show(three);
  await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [1, 0]);
  await page.keyboard.press('Space'); assert.deepEqual(await now(page), [2, 0]);
  await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [2, 0]);
  await page.mouse.click(60, 500); assert.deepEqual(await now(page), [1, 0]);
  await page.mouse.click(900, 700); assert.deepEqual(await now(page), [2, 0]);
  assert.equal(new URL(page.url()).hash, '#3');
  await page.reload(); await page.waitForFunction(() => document.querySelector('main').okDeck?.now === 2);
  await page.keyboard.press('Home'); assert.deepEqual(await now(page), [0, 0]);
  await page.close();
});
test('a slide that builds shows one more thing at each step, and all of them on the way back', async () => {
  const page = await show([{ layout: 'steps', title: 'Three', items: [['A', 'a'], ['B', 'b'], ['C', 'c']], build: true }, { layout: 'line', title: 'After' }]);
  const seen = () => page.evaluate(() => document.querySelectorAll('.dk[data-on] [data-item]:not([data-later])').length);
  assert.equal(await seen(), 1);
  await page.keyboard.press('ArrowRight'); assert.equal(await seen(), 2);
  assert.equal(new URL(page.url()).hash, '#1.2');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [1, 0]);
  await page.keyboard.press('ArrowLeft'); assert.deepEqual(await now(page), [0, 2]);
  await page.waitForTimeout(1100); assert.equal(await seen(), 3);
  await page.close();
});
test('the opening arrives rather than being there', async () => {
  const page = await show([{ layout: 'title', title: 'Opening', draw: 'lens' }]);
  assert.equal(await page.evaluate(() => document.querySelector('main').okDeck.moving), true);
  assert.notEqual(await page.evaluate(() => document.querySelector('.dk-ground').style.background), '');
  await page.waitForFunction(() => !document.querySelector('main').okDeck.moving);
  await page.close();
});
const ink = (page, x, y, w, h, near) => page.screenshot({ clip: { x, y, width: w, height: h } }).then((png) => page.evaluate(async ([src, near]) => {
  const i = new Image(); i.src = src; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), p = c.getContext('2d'); p.drawImage(i, 0, 0);
  const d = p.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - near[0]) + Math.abs(d[k + 1] - near[1]) + Math.abs(d[k + 2] - near[2]) < 60) n++; return n / (d.length / 4);
}, ['data:image/png;base64,' + png.toString('base64'), near]));
test('one drawing travels from slide to slide, and there is only one of it', async () => {
  const page = await show([{ layout: 'title', title: 'A', draw: 'lens' }, { layout: 'line', title: 'B', draw: 'rings' }]);
  await hold(page, 1, 0.5);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('main canvas')].filter((c) => getComputedStyle(c).display !== 'none').length), 1);
  assert.ok((await ink(page, 200, 200, 1300, 600, [0, 0, 0])) > 0.01);
  await page.close();
});
test('where the ground changes, each slide keeps to its own side and nothing of the old one shows through', async () => {
  const page = await show([{ layout: 'line', title: 'Nobody has ever seen one', ground: 'inverse' }, { layout: 'own', title: 'x', html: '<b></b>', ground: 'accent', turn: 'tiles' }], { more: { template: 'keynote' }, size: { width: 1440, height: 810 } });
  await hold(page, 1, 0.97);
  // Under the old headline, where the new slide is already whole, there is only the new ground.
  const blue = await ink(page, 60, 260, 500, 120, [39, 110, 241]);
  assert.equal(blue, 1, `${((1 - blue) * 100).toFixed(3)}% of it is something else`);
  await page.close();
});
test('a headline as wide as the slide ends on the margin, whatever its last letter is', async () => {
  const titles = ['Ada will look first', 'Judge what comes out', 'Bend something'], page = await show(titles.map((title) => ({ layout: 'section', title })));
  for (let i = 0; i < titles.length; i++) {
    await quick(page, i); await page.waitForTimeout(60);
    const [past, last] = [await ink(page, 1538, 0, 60, 300, [0, 0, 0]), await ink(page, 1531, 0, 6, 300, [0, 0, 0])];
    assert.equal(past, 0, `${titles[i]} runs past the margin`); assert.ok(last > 0, `${titles[i]} stops short of it`);
  }
  await page.close();
});
test('two paragraphs beside each other are two paragraphs', async () => {
  const page = await show([{ layout: 'versus', title: 'A', items: [{ title: 'x', body: ['First.', 'Second.'] }, ['y', 'z']] }]);
  assert.ok(await page.evaluate(() => { const [a, b] = document.querySelectorAll('.dk-versus .dk-detail p'); return b.getBoundingClientRect().top - a.getBoundingClientRect().bottom > 10; }));
  await page.close();
});
test('the drawing turns over exactly at the edge', async () => {
  const page = await show([{ layout: 'line', title: 'A', draw: 'rings' }, { layout: 'line', title: 'B', draw: 'rings', ground: 'inverse' }]);
  for (let k = 0.3; k < 0.7; k += 0.02) { await hold(page, 1, k); }
  await hold(page, 1, 0.44);
  const at = await page.evaluate(() => +document.querySelectorAll('.dk-ground')[1].style.clipPath.match(/M\s*([\d.]+)/)[1]);
  assert.ok(at > 850 && at < 1500, String(at));
  assert.ok((await ink(page, 850, 100, at - 852, 600, [0, 0, 0])) > 0.02);
  assert.ok((await ink(page, at + 2, 100, 1580 - at, 600, [255, 255, 255])) > 0.02);
  await page.close();
});
test('what is on both slides moves, and is never there twice', async () => {
  const page = await show([{ layout: 'line', title: 'The same words' }, { layout: 'text', title: 'The same words', body: 'More' }]);
  await hold(page, 1, 0.5);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.dk[data-on] .dk-head')].filter((e) => getComputedStyle(e).visibility === 'visible').length), 1);
  await quick(page, 0); await quick(page, 1); await quick(page, 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.dk[data-on] .dk-head')).visibility), 'visible');
  await page.close();
});
test('pressing on before a change has finished never leaves two slides showing', async () => {
  const page = await show([...three, { layout: 'line', title: 'Four', ground: 'accent' }, { layout: 'line', title: 'Five' }]);
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => !document.querySelector('main').okDeck.moving);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.dk[data-on]')].map((e) => [e.textContent.trim().slice(0, 4), e.style.clipPath])), [['Five', '']]);
  await page.close();
});
test('all slides at once: O opens it, a slide is picked, and the deck goes on from there', async () => {
  const page = await show([...three.slice(0, 2), { layout: 'line', title: 'Drawn', draw: 'rings' }]);
  await page.keyboard.press('o');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.dk')].filter((e) => e.getBoundingClientRect().width > 200 && getComputedStyle(e).visibility === 'visible').length), 3);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  assert.deepEqual(await now(page), [2, 0]);
  assert.equal(await page.evaluate(() => document.querySelector('main').hasAttribute('data-wall')), false);
  await page.close();
});
test('the speaker sees the notes and the next slide, and both windows move together', async () => {
  const page = await show([{ layout: 'line', title: 'One', notes: 'Say this' }, { layout: 'line', title: 'Two', notes: 'Then this' }]);
  const [beside] = await Promise.all([page.waitForEvent('popup'), page.keyboard.press('s')]);
  await beside.waitForFunction(() => document.querySelector('.dk-said-notes')?.textContent === 'Say this');
  assert.equal(await beside.evaluate(() => document.querySelectorAll('.dk:is([data-on],[data-next])').length), 2);
  await beside.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('main').okDeck.now === 1);
  await page.keyboard.press('ArrowLeft');
  await beside.waitForFunction(() => document.querySelector('.dk-said-notes').textContent === 'Say this');
  await beside.close(); await page.close();
});
test('on paper every slide is a page, whole', async () => {
  const page = await show([...three, { layout: 'steps', title: 'Built', items: [['A', 'a'], ['B', 'b']], build: true, draw: 'rings', ground: 'inverse' }]);
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  assert.equal(pdf.match(/\/Type\s*\/Page\b/g).length, 4);
  assert.match(pdf, /\/MediaBox\s*\[0 0 1200(\.\d+)? 675/);
  await page.close();
});
test('with less motion asked for, a slide is simply there', async () => {
  const page = await show([...three, { layout: 'number', title: 'x', value: '40', ground: 'accent' }], { reduced: 'reduce' });
  await quick(page, 2); await page.keyboard.press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => [document.querySelector('main').okDeck.moving, document.querySelector('.dk[data-on] .dk-value').textContent, document.querySelector('main').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length]), [false, '40', 0]);
  await page.close();
});
test('a slide is laid out the same at every window size', async () => {
  const lines = [], slides = [{ layout: 'text', title: 'The day a letter waits is the day it is thought about', body: 'A reply sent within the hour answers the last sentence.' }];
  for (const size of [{ width: 1600, height: 900 }, { width: 812, height: 375 }, { width: 390, height: 800 }]) { const page = await show(slides, { size }); lines.push(await page.evaluate(() => [...document.querySelectorAll('.dk-row')].map((e) => e.textContent))); await page.close(); }
  assert.deepEqual(lines[1], lines[0]); assert.deepEqual(lines[2], lines[0]);
});
test('a deck can be taken down and put up again on the same page', async () => {
  const page = await show(three);
  const left = await page.evaluate(async () => { const m = document.querySelector('main'); m.okDeck.destroy(); const n = m.querySelectorAll('.dk-ground, .dk-sheet, .dk-help, .dk-told').length; await OKDeck.mount(m, deck).ready; return [n, m.querySelectorAll('.dk-ground, .dk-sheet, .dk-help, .dk-told').length]; });
  assert.deepEqual(left, [0, 5]);
  await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [1, 0]);
  await page.close();
});
test('a slide of your own keeps the elements it was given', async () => {
  const page = await show([{ layout: 'own', title: 'Mine', html: '<h2 class="dk-head" id="mine">Do not take this apart</h2>' }]);
  assert.equal(await page.evaluate(() => document.querySelector('#mine').childNodes[0].nodeType), 3);
  await page.close();
});
// Found by people who had only the skill.
test('a long line with words under it and a foot stays on its slide', async () => {
  const page = await show([{ layout: 'line', title: 'Show members which tools are in', ground: 'accent', body: 'We ask you to agree £2,400 and three weeks today. The desk would scan every return.' }], { more: { template: 'readout' } });
  const { over, bottom, sub } = await page.evaluate(() => ({ over: document.querySelectorAll('[data-over]').length, bottom: document.querySelector('.dk-head').getBoundingClientRect().bottom, sub: document.querySelector('.dk-sub').getBoundingClientRect().top }));
  assert.equal(over, 0); assert.ok(bottom <= sub, `${bottom} ${sub}`);
  await page.close();
});
test('leaving a full picture, its drawing keeps off the words until they have gone', async () => {
  const page = await show([{ layout: 'line', title: 'Words here', draw: 'rule', place: 'full' }, { layout: 'line', title: 'And on', draw: 'rings' }]);
  await hold(page, 1, 0.1);
  const ink = await page.evaluate(() => { const c = document.querySelector('.dk-sheet, canvas'), b = document.querySelector('.dk-block').getBoundingClientRect(), k = c.width / 1600; const d = c.getContext('2d').getImageData((b.x + 20) * k, (b.y + 20) * k, (b.width - 40) * k, (b.height - 40) * k).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; });
  assert.equal(ink, 0);
  await page.close();
});
test('a drawing of your own is told how far it has arrived, and is not folded when it says so itself', async () => {
  const page = await show([{ layout: 'line', title: 'A' }]);
  await page.evaluate(async () => {
    const main = document.querySelector('main'); main.okDeck.destroy(); main.replaceChildren(); globalThis.seen = [];
    const own = (pen, { drawn, size }) => { seen.push([drawn, size, pen.getTransform().d / pen.getTransform().a]); };
    OKDeck.mount(main, { name: 'x', template: 'pitch', slides: [{ layout: 'line', title: 'A' }, { layout: 'line', title: 'B', draw: { own, size: 10 } }, { layout: 'line', title: 'C', draw: { own, size: 30 } }] });
    await main.okDeck.ready; main.okDeck.go(1); main.okDeck.hold(0.6);
  });
  const seen = await page.evaluate(() => seen.at(-1)); assert.ok(seen[0] > 0.05 && seen[0] < 0.95, seen.join()); assert.equal(+seen[2].toFixed(3), 1);
  const after = await page.evaluate(() => { const d = document.querySelector('main').okDeck; d.go(1, { instant: true }); d.go(2); d.hold(0.5); return seen.at(-1); });
  assert.equal(after[0], 1); assert.ok(after[1] > 12 && after[1] < 28, 'its numbers go from the one to the other');
  await page.close();
});
test('a circle opens out of the picture before it, at its size', () => {
  const r = { x: 1000, y: 200, w: 400, h: 400 }, width = (k) => 2 * +OKDeck.regions.circle(k, 0, r).match(/a([\d.]+)/)[1];
  assert.ok(width(0.12) >= 400); assert.ok(width(1) > 1600);
});
test('one of something is not counted up from none', async () => {
  const page = await show([{ layout: 'line', title: 'A' }, { layout: 'facts', title: 'B', items: [['1', 'street'], ['31', 'stalls']] }]);
  await page.evaluate(() => document.querySelector('main').okDeck.go(1));
  const said = await page.evaluate(() => new Promise((done) => setTimeout(() => done([...document.querySelectorAll('.dk[data-on] dt')].map((e) => e.textContent)), 250)));
  assert.equal(said[0], '1'); assert.notEqual(said[1], '31');
  await page.close();
});
test('the point is in the one colour, in a count and in a table as in bars', async () => {
  const page = await show([{ layout: 'chart', title: 'C', count: [2, 5], point: true }, { layout: 'table', title: 'T', columns: ['a', 'b'], items: [['1', '2'], ['3', '4']], point: 2 }]);
  const [on, off, row, want] = await page.evaluate(() => { const bg = (s) => getComputedStyle(document.querySelector(s)).backgroundColor, box = document.body.appendChild(document.createElement('i')); box.style.background = 'var(--ok-background-accent)'; return [bg('.dk-count i[data-on]'), bg('.dk-count i:not([data-on])'), bg('.dk-table tr[data-point] td'), getComputedStyle(box).backgroundColor]; });
  assert.equal(on, want); assert.notEqual(off, want); assert.equal(row, want);
  await page.close();
});
test('an apostrophe between letters is set as one', () => {
  const { html } = OKDeck.slide(deck({ layout: 'line', title: "I'm not 5'6\" tall", body: "It's in" }), 0);
  assert.match(html, /I’m/); assert.match(html, /It’s/); assert.match(html, /5'6/);
});
test('a whole deck can stand on one ground, and a slide can still say otherwise', () => {
  const d = { ...deck({ layout: 'line', title: 'A' }, { layout: 'line', title: 'B', ground: 'primary' }), ground: 'inverse' };
  assert.equal(OKDeck.slide(d, 0).data.ground, 'inverse'); assert.equal(OKDeck.slide(d, 1).data.ground, 'primary');
  assert.match(OKDeck.check({ ...d, ground: 'black' }).join(), /ground of the deck is one of/);
});
test('what is live on a slide keeps its keys and its swipes', async () => {
  const page = await show([{ layout: 'own', title: 'A', html: '<div data-live tabindex="0" id="it" style="position:absolute;inset:200px">x</div>' }, { layout: 'line', title: 'B' }]);
  await page.focus('#it'); await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [0, 0]);
  await page.evaluate(() => { const it = document.querySelector('#it'), at = (x) => [new Touch({ identifier: 1, target: it, clientX: x, clientY: 400 })]; it.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: at(900), changedTouches: at(900) })); it.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: at(300) })); });
  assert.deepEqual(await now(page), [0, 0]);
  await page.keyboard.press('Escape'); await page.keyboard.press('ArrowRight'); assert.deepEqual(await now(page), [1, 0]);
  await page.close();
});
test('a change can be given longer, and closing the overview speaks of the slide it is on and no other', async () => {
  const page = await show([three[0], { ...three[1], takes: 2 }, three[2]]);
  await page.evaluate(() => { const d = document.querySelector('main').okDeck; d.go(1); });
  await page.waitForTimeout(1200); assert.equal(await page.evaluate(() => document.querySelector('main').okDeck.moving), true);
  const heard = await page.evaluate(() => { const got = [], d = document.querySelector('main').okDeck; d.settle(); document.addEventListener('ok-step', (e) => got.push(e.detail.index)); d.overview(true); d.overview(false); return got; });
  assert.deepEqual([...new Set(heard)], [1]);
  await page.close();
});
