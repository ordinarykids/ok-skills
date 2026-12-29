import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(import.meta.dirname, '..'), dir = mkdtempSync(join(tmpdir(), 'ok-turns-')); let browser; const errors = [];
mkdirSync(join(dir, '_ok'));
for (const f of ['dist/ok.tokens.css', 'css/ok.css', 'css/ok.deck.css', 'js/ok.motion.js', 'js/ok.geometry.js', 'js/ok.notation.js', 'js/ok.marks.js', 'js/ok.deck.js', 'js/ok.floor.js']) copyFileSync(join(root, 'system', f), join(dir, '_ok', f.split('/').pop()));
const html = readFileSync(join(root, 'skills/presentation/templates/page.html'), 'utf8').replace('<script src="_ok/ok.deck.js">', '<script src="_ok/ok.floor.js"></script>\n$&');
const slides = [{ layout: 'line', title: 'One side', draw: 'rings' }, { layout: 'line', title: 'The other', ground: 'inverse', turn: 'flip' }, { layout: 'line', title: 'Far below', turn: 'drop' }];
writeFileSync(join(dir, 'deck.js'), 'globalThis.deck = ' + JSON.stringify({ name: 'Turns', template: 'pitch', slides: slides.map((s) => ({ notes: 'x', ...s })) }));
writeFileSync(join(dir, 'with.html'), html); writeFileSync(join(dir, 'without.html'), html.replace('<script src="_ok/ok.floor.js"></script>\n', ''));
const show = async (file, reduced = 'no-preference') => { const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: reduced }); page.on('pageerror', (e) => errors.push(e.message)); await page.goto(pathToFileURL(join(dir, file)).href); await page.waitForFunction(() => document.querySelector('main').okDeck?.now >= 0); await page.evaluate(() => document.querySelector('main').okDeck.prepared()); return page; };
const at = (page, from, to, k) => page.evaluate(async ([from, to, k]) => { const d = document.querySelector('main').okDeck; d.go(from, { instant: true, step: 'last' }); await d.prepared(); d.go(to); d.hold(k); const l = document.querySelector('.dk-floor'); return l && { faces: l.querySelectorAll('.dk-face').length, turned: [...l.querySelectorAll('.dk-face')].filter((f) => f.style.transform && !/^matrix3d\(1, 0, 0, 0, 0, 1,/.test(f.style.transform)).length }; }, [from, to, k]);
const apart = async (page, a, b) => page.evaluate(async (pair) => { const [p, q] = await Promise.all(pair.map(async (s) => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(800, 450).getContext('2d'); c.drawImage(i, 0, 0, 800, 450); return c.getImageData(0, 0, 800, 450).data; })); let s = 0; for (let i = 0; i < p.length; i += 4) s += Math.abs(p[i] - q[i]); return s / (p.length / 4); }, [a, b].map((x) => x.toString('base64')));
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); }); after(async () => { await browser.close(); assert.deepEqual(errors, []); });

test('a slide turns over in pieces, beginning as the old slide and ending as the new one', async () => {
  const page = await show('with.html'); await page.evaluate(async () => { const d = document.querySelector('main').okDeck; d.go(0, { instant: true }); }); const old = await page.screenshot();
  await page.evaluate(() => document.querySelector('main').okDeck.go(1, { instant: true })); const next = await page.screenshot();
  const first = await at(page, 0, 1, 0); assert.ok(first.faces >= 24); assert.ok(await apart(page, old, await page.screenshot()) < 1.5, 'it starts as the old slide');
  assert.ok((await at(page, 0, 1, 0.35)).turned > 4); const mid = await page.screenshot(); assert.ok(await apart(page, old, mid) > 8 && await apart(page, next, mid) > 8);
  await at(page, 0, 1, 1); assert.ok(await apart(page, next, await page.screenshot()) < 1.5, 'and ends as the new one');
  await page.close();
});
test('a slide falls away and the next comes up, forwards and back', async () => {
  const page = await show('with.html');
  for (const [a, b] of [[1, 2], [2, 1]]) { assert.ok((await at(page, a, b, 0.4)).turned > 6); await at(page, a, b, 1); const end = await page.screenshot(); await page.evaluate((b) => document.querySelector('main').okDeck.go(b, { instant: true }), b); assert.ok(await apart(page, end, await page.screenshot()) < 1.5); assert.equal(await page.locator('.dk-floor').count(), 0, 'and leaves nothing behind'); }
  await page.close();
});
test('what is still falling is in front of the slide that comes up from below', async () => {
  writeFileSync(join(dir, 'red.js'), 'globalThis.deck = ' + JSON.stringify({ name: 'Red', template: 'pitch', slides: [{ layout: 'line', title: 'White', notes: 'x' }, { layout: 'line', title: 'Red', ground: 'accent', turn: 'drop', notes: 'x' }] }));
  writeFileSync(join(dir, 'red.html'), html.replace('src="deck.js"', 'src="red.js"'));
  const page = await show('red.html'); await at(page, 0, 1, 0.4); const shot = (await page.screenshot()).toString('base64');
  const red = await page.evaluate(async (s) => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(1600, 900).getContext('2d'); c.drawImage(i, 0, 0);
    return [...document.querySelectorAll('.dk-floor .dk-face')].filter((f) => f.offsetWidth < 1600).map((f) => { const r = f.getBoundingClientRect(), [a, b] = c.getImageData(r.x + r.width / 2, r.y + r.height / 2, 1, 1).data; return a > 180 && b < 60; }).filter(Boolean).length; }, shot);
  assert.ok(red <= 1, `${red} of 12 pieces are covered by the slide below them`); const wide = async (k) => { await at(page, 0, 1, k); return page.evaluate(() => [...document.querySelectorAll('.dk-floor .dk-face')].at(-1).getBoundingClientRect().width); };
  const [low, up] = [await wide(0.5), await wide(1)]; assert.ok(low < 1200, `it comes up from far below, and is ${low} wide there`); assert.ok(up > 1590); await page.close();
});
test('played for real it finishes by itself; without the engine, or with less motion, the slide still changes', async () => {
  const page = await show('with.html'); await page.keyboard.press('ArrowRight'); assert.equal(await page.locator('.dk-floor').count(), 1);
  await page.waitForFunction(() => !document.querySelector('main').okDeck.moving, null, { timeout: 9000 }); assert.equal(await page.locator('.dk-floor').count(), 0); await page.close();
  for (const [file, less] of [['without.html'], ['with.html', 'reduce']]) { const p = await show(file, less); await p.keyboard.press('ArrowRight'); assert.equal(await p.locator('.dk-floor').count(), 0); assert.equal(await p.evaluate(() => document.querySelector('main').okDeck.now), 1); await p.close(); }
});
