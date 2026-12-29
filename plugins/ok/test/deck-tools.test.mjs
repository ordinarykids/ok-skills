// What is done with a deck: starting one, reviewing it, and sending it out.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(import.meta.dirname, '..'), dir = mkdtempSync(join(tmpdir(), 'ok-deck-'));
let browser;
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

before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser.close(); });

/* The review. */
const review = (file, ...more) => spawnSync(process.execPath, [join(root, 'skills/presentation/review.mjs'), file, '--out', join(dir, 'sheet.jpg'), ...more], { encoding: 'utf8' });
test('the review names what would trip someone, and passes a sound deck', () => {
  const good = review(write([{ layout: 'title', title: 'Fine', draw: 'lens' }, { layout: 'line', title: 'Also fine' }]));
  assert.equal(good.status, 0, good.stderr);
  const bad = review(write([
    { layout: 'text', title: 'Long '.repeat(60), body: 'x' }, { layout: 'line', title: 'No notes', notes: '' }, { layout: 'line', title: 'Gone', image: 'nowhere.png', alt: 'a' },
    { layout: 'text', title: 'Wordy', body: 'word '.repeat(120) }, { layout: 'line', title: 'ONE · TWO' },
  ]));
  assert.equal(bad.status, 1);
  for (const part of [/slide 1 .*too long/, /slide 2 .*no notes/, /slide 3 .*nowhere\.png is not there/, /slide 4 .*words\. The room reads/, /slide 5 .*dots between words/]) assert.match(bad.stderr, part);
});
test('the review sees words that hide the picture, and looks at slides you laid out yourself', () => {
  const bad = review(write([
    { layout: 'line', title: 'A very long thought that goes on over the picture until there is hardly any picture left to look at', body: 'And a body under it. '.repeat(9), draw: 'lens', place: 'full' },
    { layout: 'own', title: 'Off', html: '<p style="position:absolute;left:1500px;top:100px;width:600px;font-size:40px">This runs away over the edge</p>' }, { layout: 'own', title: 'On', html: '<p style="font-size:40px">Here</p>' },
  ]));
  assert.match(bad.stderr, /slide 1 .*cover \d+% of the picture/); assert.match(bad.stderr, /slide 2 .*runs off the slide/); assert.doesNotMatch(bad.stderr, /slide 3/);
});
test('a large headline leaves room for the words under it, however long it is', () => {
  const body = 'The agents will work in a Mac account of their own. The last question will appear in mine, where they cannot see it.';
  const titles = ['I want to manage a team, not supervise', 'I want to manage a team, not supervise coding sessions', 'The last team could write about products, not make them today', 'Everything important about this particular programme happened before anybody noticed', 'Most of the people we spoke to had already stopped using it'];
  const said = review(write(titles.flatMap((title) => [{ layout: 'line', title, body }, { layout: 'line', title, body, draw: 'rings' }, { layout: 'line', title, body: 'Short.' }])));
  assert.equal(said.status, 0, said.stderr);
});
test('a drawing of your own counts as a picture', () => {
  const five = (first) => { const file = write([{ layout: 'title', title: 'A', alt: 'x' }, ...['B', 'C', 'D', 'E'].map((title) => ({ layout: 'line', title }))]), js = file.replace('.html', '.js'); writeFileSync(js, readFileSync(js, 'utf8') + `;Object.assign(deck.slides[0], ${first})`); return review(file); };
  assert.match(five('{}').stderr, /no slide has a picture/);
  const said = five('{ draw: (pen, { width, height, ink }) => { pen.fillStyle = ink; pen.fillRect(0, 0, width, height); } }');
  assert.equal(said.status, 0, said.stderr);
});
test('every slide of a PowerPoint file can be looked at, and not only the first', { skip: process.platform !== 'darwin' }, async () => {
  const file = write([{ layout: 'line', title: 'One' }, { layout: 'line', title: 'Two', ground: 'inverse' }, { layout: 'line', title: 'Three', ground: 'accent' }]), pptx = join(dir, 'all three.pptx');
  assert.equal(spawnSync(process.execPath, [join(root, 'skills/presentation/export.mjs'), 'slides', file, pptx]).status, 0);
  const said = spawnSync(process.execPath, [join(root, 'skills/presentation/review.mjs'), pptx], { encoding: 'utf8' });
  assert.equal(said.status, 0, said.stderr); const out = join(dir, 'all three-slides.jpg'); assert.match(said.stdout, /all three-slides\.jpg/);
  const page = await browser.newPage(); await page.setContent(`<img src="data:image/jpeg;base64,${readFileSync(out).toString('base64')}">`);
  const seen = await page.evaluate(async () => { const im = document.images[0]; await im.decode(); const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), x = c.getContext('2d'); x.drawImage(im, 0, 0); return [600, 1250, 1900].map((at) => [...x.getImageData(at, 180, 1, 1).data].slice(0, 3)); });
  await page.close();
  for (const [i, want] of [[255, 255, 255], [0, 0, 0], [39, 110, 241]].entries()) assert.ok(seen[i].every((v, k) => Math.abs(v - want[k]) < 24), `slide ${i + 1} is ${seen[i]}`);
});
test('a drawing that leaves itself out is not in the way of the words', () => {
  const file = write([{ layout: 'number', value: '40 min', title: 'to set up', place: 'full', draw: 'OWN', alt: 'Nothing yet' }]), js = file.replace('.html', '.js');
  writeFileSync(js, readFileSync(js, 'utf8').replace('"OWN"', '() => {}')); const said = review(file); assert.equal(said.status, 0, said.stderr);
  writeFileSync(js, readFileSync(js, 'utf8').replace('() => {}', '(pen, { width, height }) => pen.fillRect(0, 0, width, height)')); assert.match(review(file).stderr, /picture/);
});
test('a source is shown in every template, and a large number is not one shape', async () => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); await page.goto(pathToFileURL(write([{ layout: 'number', value: '486', title: 'umbrellas', source: 'The ledger' }], { template: 'keynote' })).href); await page.waitForTimeout(300);
  assert.match(await page.locator('.dk-foot').innerText(), /The ledger/);
  const tight = await page.evaluate(() => { const e = document.querySelector('.dk-num'), s = getComputedStyle(e); return parseFloat(s.letterSpacing) / parseFloat(s.fontSize); }); assert.ok(tight >= -0.035, `${tight}`); await page.close();
});
test('a table with few rows is set larger', async () => {
  const size = async (n) => { const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); await page.goto(pathToFileURL(write([{ layout: 'table', title: 'T', columns: ['a', 'b'], items: Array.from({ length: n }, () => ['x', 'y']) }])).href); await page.waitForTimeout(200); const v = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.dk-table td')).fontSize)); await page.close(); return v; };
  assert.ok(await size(3) >= 36); assert.equal(await size(7), 28);
});
test('a deck that uses the floor takes it into Next.js, and one that does not leaves it out', () => {
  const file = write([{ layout: 'line', title: 'One' }, { layout: 'line', title: 'Two', turn: 'flip' }]), out = (n) => join(dir, n), send = (to) => spawnSync(process.execPath, [join(root, 'skills/presentation/export.mjs'), 'next', file, to], { encoding: 'utf8' });
  assert.equal(send(out('bare')).status, 0); assert.doesNotMatch(readFileSync(join(out('bare'), 'app/layout.jsx'), 'utf8'), /floor/);
  const floor = join(dir, '_ok/ok.floor.js'); copyFileSync(join(root, 'system/js/ok.floor.js'), floor);
  try { assert.equal(send(out('with')).status, 0); assert.match(readFileSync(join(out('with'), 'app/layout.jsx'), 'utf8'), /'floor', 'deck'/); } finally { rmSync(floor); }
});
test('the review says plainly when there is no deck, and when the outline is wrong', () => {
  writeFileSync(join(dir, 'none.html'), '<p>hello');
  assert.match(review(join(dir, 'gone.html')).stderr, /no such file/);
  assert.match(review(write([{ layout: 'facts', title: 'A', items: [['1', 'x']] }])).stderr, /slide 1 \(A\): facts takes 2 to 4 items/);
});

/* The ways out. */
const node = (...args) => spawnSync(process.execPath, args.map(String), { encoding: 'utf8' }), tool = join(root, 'skills/presentation/export.mjs');
const stamp = (template) => { const at = join(mkdtempSync(join(tmpdir(), 'ok-deck-')), 'd'); const said = node(join(root, 'system/tools/new.mjs'), 'deck', at, '--template', template); assert.equal(said.status, 0, said.stderr); return at; };
for (const template of ['pitch', 'readout', 'showcase', 'keynote']) test(`${template} starts as a finished deck, with nothing to trip over`, () => {
  const said = review(join(stamp(template), 'deck.html'));
  assert.equal(said.status, 0, said.stderr);
});
test('a starter never writes over a deck, and an unknown template is refused', () => {
  const at = stamp('pitch'), again = node(join(root, 'system/tools/new.mjs'), 'deck', at);
  assert.equal(again.status, 1); assert.match(again.stderr, /already exists/);
  assert.match(node(join(root, 'system/tools/new.mjs'), 'deck', at + '2', '--template', 'fancy').stderr, /Unknown template: fancy/);
});
test('one file holds the deck, its images and its live pages, and asks for nothing else', async () => {
  const at = stamp('showcase'), alone = join(mkdtempSync(join(tmpdir(), 'ok-one-')), 'talk.html');
  writeFileSync(join(at, 'dot.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>');
  writeFileSync(join(at, 'live.html'), '<!doctype html><title>x</title><img src="dot.svg"><button onclick="this.textContent=1</script>/1">Press</button>'.replace('1</script>/1', "'done'"));
  writeFileSync(join(at, 'deck.js'), `globalThis.deck = { name: 'One & all', template: 'showcase', slides: [{ layout: 'show', title: 'Live', page: 'live.html', notes: 'x' }, { layout: 'picture', title: 'Dot', image: 'dot.svg', alt: 'A dot', notes: 'x' }] };`);
  const said = node(tool, 'one', join(at, 'deck.html'), alone); assert.equal(said.status, 0, said.stderr);
  const page = await browser.newPage(), asked = []; page.on('request', (r) => /^(https?|file):/.test(r.url()) && asked.push(r.url()));
  await page.goto(pathToFileURL(alone).href); await page.waitForFunction(() => document.querySelector('main').okDeck?.now === 0);
  await page.waitForFunction(() => !document.querySelector('main').okDeck.moving);
  await page.frameLocator('iframe').getByText('Press').click(); assert.equal(await page.frameLocator('iframe').locator('button').textContent(), 'done');
  assert.equal(await page.evaluate(() => document.querySelector('.dk-photo img').naturalWidth), 8);
  assert.equal(await page.title(), 'One & all'); assert.equal(asked.length, 1, asked.join());
  await page.close();
});
test('a file that is not there, or is on the network, stops the export by name', () => {
  const at = stamp('pitch'), said = (image) => { writeFileSync(join(at, 'deck.js'), `globalThis.deck = { name: 'A', template: 'pitch', slides: [{ layout: 'picture', title: 'x', image: '${image}', alt: 'x' }] };`); return node(tool, 'one', join(at, 'deck.html')).stderr; };
  assert.match(said('gone.png'), /gone\.png is not there/); assert.match(said('https://a.example/b.png'), /is on the network/);
});
test('a deck is given its name in words, and its files keep theirs', () => {
  const at = join(dir, 'named'), said = spawnSync(process.execPath, [join(root, 'system/tools/new.mjs'), 'deck', at, '--name', "Lantern Street & Son's"], { encoding: 'utf8' });
  assert.equal(said.status, 0, said.stderr);
  const outline = readFileSync(join(at, 'deck.js'), 'utf8'), made = {}; new Function('globalThis', outline)(made);
  assert.equal(made.deck.name, "Lantern Street & Son's"); assert.match(readFileSync(join(at, 'deck.html'), 'utf8'), /src="deck\.js"/);
});
