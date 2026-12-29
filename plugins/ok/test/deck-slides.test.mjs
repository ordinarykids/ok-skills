// The editable slides, read back from the file.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { before, test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';

const root = resolve(import.meta.dirname, '..'), node = (...args) => spawnSync(process.execPath, args, { encoding: 'utf8' });
const outline = { name: 'Out', template: 'pitch', slides: [
  { layout: 'title', title: 'Two lines\nof title', body: 'A & B', by: 'Me', draw: 'rings', alt: 'Rings', notes: 'First, "quoted".' },
  { layout: 'chart', title: 'Bars', bars: [['a', 1], ['b', 3], ['c', 2]], point: 2, notes: 'n' },
  { layout: 'chart', title: 'Line', points: [['a', 1], ['b', 3], ['c', 2]], notes: 'n' },
  { layout: 'chart', title: 'Count', count: [3, 5], notes: 'n' },
  { layout: 'table', title: 'Table', columns: ['x', 'y'], items: [['1', '2'], ['3', '4']], point: 1, notes: 'n' },
  { layout: 'steps', title: 'Built', items: [['A', 'first'], ['B', 'second'], ['C', 'third']], build: true, ground: 'accent', notes: 'n' },
  { layout: 'versus', title: 'Marks', items: [{ title: 'l', mark: 'noon' }, { title: 'r', mark: 'dusk' }], notes: 'n' },
  { layout: 'versus', title: 'Marks again', items: [{ title: 'l', mark: 'fold' }, { title: 'r', mark: 'trade' }], notes: 'n' },
  { layout: 'own', title: 'Mine', html: '<h2 class="dk-head">Hand made</h2>', notes: 'n' },
  { layout: 'quote', title: 'Light', by: 'x', notes: 'n' },
] };
let files, said, dir;
const xml = (n) => strFromU8(files[`ppt/slides/slide${n}.xml`]), all = (n, find) => [...xml(n).matchAll(find)];
before(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'ok-slides-')), 'd');
  node(join(root, 'system/tools/new.mjs'), 'deck', dir);
  writeFileSync(join(dir, 'deck.js'), 'globalThis.deck = ' + JSON.stringify(outline));
  said = node(join(root, 'skills/presentation/export.mjs'), 'slides', join(dir, 'deck.html'), join(dir, 'out.pptx'));
  assert.equal(said.status, 0, said.stderr);
  files = unzipSync(readFileSync(join(dir, 'out.pptx')));
});
test('every slide is there, with its notes', () => {
  assert.equal(Object.keys(files).filter((f) => /slides\/slide\d+\.xml$/.test(f)).length, outline.slides.length);
  assert.match(strFromU8(files['ppt/notesSlides/notesSlide1.xml']), /First, &quot;quoted&quot;\./);
});
test('words can be edited, and the heading is the title of its slide', () => {
  assert.match(xml(1), /<p:ph type="title"\/>[\s\S]*Two lines[\s\S]*of title/); assert.match(xml(1), /A &amp; B/);
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 10]) assert.equal(all(n, /<p:ph type="title"\/>/g).length, 1, `slide ${n}`);
  assert.doesNotMatch(xml(10).match(/type="title"[\s\S]*?<\/p:sp>/)[0], / b="1"/);
});
test('a heading in Arial is no wider than it was, so it keeps clear of what is beside it', async () => {
  const { chromium } = await import('playwright-core'), browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); await page.goto('file://' + join(dir, 'deck.html') + '#2'); await page.waitForTimeout(300);
    const size = +xml(2).match(/type="title"[\s\S]*?sz="(\d+)"/)[1] / 60; // points of 1/100, and 0.6 points to a pixel
    const { ink, arial } = await page.evaluate((size) => {
      const el = document.querySelector('.dk[data-on] .dk-head'), pen = document.createElement('canvas').getContext('2d'), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(); let l = 1e9, r = 0;
      for (let n; (n = walk.nextNode());) { range.selectNodeContents(n); const b = range.getBoundingClientRect(); l = Math.min(l, b.left); r = Math.max(r, b.right); }
      pen.font = `700 ${size}px Arial`; return { ink: r - l, arial: pen.measureText(el.textContent.trim()).width };
    }, size);
    assert.ok(arial <= ink + 2, `${arial.toFixed(0)} against ${ink.toFixed(0)}`);
  } finally { await browser.close(); }
});
test('OK research reads the words and the notes back', () => {
  const read = node(join(root, 'skills/research/read.mjs'), join(dir, 'out.pptx')).stdout;
  assert.equal(read.match(/^Notes .+$/gm)?.length, outline.slides.length); assert.match(read, /First, "quoted"\./); assert.match(read, /Two lines/);
});
test('bars, circles and lines are shapes, and a table is a table', () => {
  const widths = all(2, /<a:ext cx="(\d+)" cy="(\d+)"\/><\/a:xfrm><a:prstGeom prst="rect">[\s\S]*?<\/a:prstGeom><a:solidFill>/g).map((m) => +m[1]);
  assert.equal(widths.length, 3); assert.ok(Math.abs(widths[0] / widths[1] - 1 / 3) < 0.01);
  assert.equal(all(3, /<a:custGeom>/g).length, 1); assert.equal(all(3, /<a:lnTo>/g).length, 2);
  assert.equal(all(4, /prst="ellipse"/g).length, 5);
  assert.equal(all(5, /<a:tr /g).length, 3); assert.equal(all(5, /<p:pic>/g).length, 0);
  const cells = all(5, /<a:tcPr marL="(\d+)" marR="(\d+)"/g).map((m) => [+m[1], +m[2]]); assert.equal(cells.length, 6);
  assert.deepEqual([...new Set(cells.map(([l]) => Math.round(l / 7620)))].sort((a, b) => a - b), [0, 16], 'the marked row is set in by 16 pixels, and no more');
  assert.ok(cells.every(([, r], i) => r === (i % 2 ? 0 : 182880)), 'columns keep their distance: ' + cells);
});
test('a slide that builds is whole, and on its own ground', () => {
  assert.match(xml(6), /third/); assert.match(xml(6), /<p:bg>[\s\S]*?srgbClr val="276EF1"/);
});
test('it can be edited as slides are: one paragraph to a heading that wraps, a page number that counts, circles in one group', () => {
  const title = xml(1).match(/type="title"[\s\S]*?<\/p:sp>/)[0];
  assert.equal([...title.matchAll(/<a:p>/g)].length, 1); assert.match(title, /<a:br/); assert.match(title, /wrap="square"/);
  assert.match(xml(2), /<a:fld [^>]*type="slidenum"/);
  const group = xml(4).match(/<p:grpSp>[\s\S]*<\/p:grpSp>/)[0];
  assert.equal([...group.matchAll(/prst="ellipse"/g)].length, 5); assert.match(group, /descr="3 of 5"/);
});
test('the colours to pick from are the look\'s own, and nobody else is named as its author', () => {
  const theme = strFromU8(files['ppt/theme/theme1.xml']);
  assert.match(theme, /<a:accent1><a:srgbClr val="276EF1"\/>/); assert.doesNotMatch(theme, /4472C4|ED7D31/i);
  assert.doesNotMatch(strFromU8(files['docProps/core.xml']) + strFromU8(files['docProps/app.xml']), /PptxGenJS/i);
});
test('pictures say what they show, and each is of its own slide', () => {
  assert.match(xml(1), /descr="Rings"/);
  const media = (n) => [...strFromU8(files[`ppt/slides/_rels/slide${n}.xml.rels`]).matchAll(/media\/([^"]+)"/g)].map((m) => Buffer.from(files['ppt/media/' + m[1]]).toString('base64'));
  const [a, b] = media(7), [c, d] = media(8); assert.equal(new Set([a, b, c, d]).size, 4);
  assert.equal(media(9).length, 1); assert.match(said.stdout, /Slide 9 is your own layout/);
});
test('nothing lies outside the slide, and no two shapes share an id', () => {
  const ids = [];
  outline.slides.forEach((_, i) => {
    for (const [, x, y, w, h] of all(i + 1, /<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)) assert.ok(+x >= -90000 && +y >= -90000 && +x + +w <= 12192000 + 250000 && +y + +h <= 6858000 + 90000, `slide ${i + 1}: ${[x, y, w, h]}`);
    ids.push(...all(i + 1, /<p:cNvPr id="(\d+)"/g).map((m) => m[1]).filter((id) => id !== '1'));
  });
  assert.equal(new Set(ids).size, ids.length);
});
