// A deck exported as a Next.js app is built and served for real, then used in a browser.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';

const run = promisify(execFile), root = resolve(import.meta.dirname, '..'), env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
let home, dir, server, browser, base;
before(async () => {
  home = mkdtempSync(join(root, 'test', '.next-app-')); dir = join(home, 'talk'); // inside the package, so that it finds next and react
  const deck = join(home, 'deck'), next = join(root, 'node_modules/next/dist/bin/next');
  await run('node', [join(root, 'system/tools/new.mjs'), 'deck', deck, '--template', 'pitch']);
  writeFileSync(join(deck, 'live.html'), '<!doctype html><title>x</title><button onclick="this.textContent=\'done\'">Press</button>');
  writeFileSync(join(deck, 'deck.js'), readFileSync(join(deck, 'deck.js'), 'utf8').replace(/  \],\n\};\s*$/, `    { layout: 'own', slide: 'Meter', title: 'A slide in React', steps: 2, notes: 'x' },\n    { layout: 'show', title: 'Live', page: 'live.html', notes: 'x' },\n  ],\n};\n`));
  await run('node', [join(root, 'skills/presentation/export.mjs'), 'next', join(deck, 'deck.html'), dir]);
  const own = join(dir, 'app/slides.jsx');
  writeFileSync(own, readFileSync(own, 'utf8').replace('export const slides = {};', `import { useState } from 'react';\nfunction Meter() { const step = useStep(), [n, set] = useState(0); return <div data-live=""><h2 className="dk-head" style={{ fontSize: 160 }}>Step {step}</h2><button id="more" onClick={() => set(n + 1)}>{n}</button></div>; }\nexport const slides = { Meter };`));
  await run('node', [next, 'build'], { cwd: dir, env });
  const port = await new Promise((done) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => done(port)); }); });
  base = `http://localhost:${port}`;
  server = spawn('node', [next, 'start', '-p', port], { cwd: dir, env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((done) => server.stdout.on('data', (d) => /Ready/.test(d) && done()));
  browser = await chromium.launch({ channel: 'chrome' });
}, { timeout: 120000 });
after(async () => {
  await browser?.close();
  if (server) { const gone = new Promise((done) => server.once('exit', done)); server.kill(); await gone; }
  if (home) rmSync(home, { recursive: true, force: true });
});
async function open(path = '/', options = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, ...options }), page = await context.newPage(), said = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && said.push(m.text())); page.on('pageerror', (e) => said.push(String(e)));
  await page.goto(base + path, { waitUntil: 'networkidle' });
  if (options.javaScriptEnabled !== false) await page.waitForFunction(() => document.querySelector('main').okDeck?.now >= 0);
  return { page, said, close: () => context.close() };
}
test('it plays, says nothing in the console, and has the name of the deck', async () => {
  const { page, said, close } = await open();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.querySelector('main').okDeck.now), 1);
  assert.equal(await page.title(), 'Slow Post'); assert.deepEqual(said, []);
  await close();
});
test('a slide of your own is React: it knows its step and keeps its state', async () => {
  const { page, said, close } = await open('/#11');
  assert.equal(await page.locator('.dk[data-on] h2').textContent(), 'Step 0');
  await page.locator('#more').click(); await page.locator('#more').click();
  await page.keyboard.press('Escape'); await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.dk[data-on] h2').textContent === 'Step 1');
  assert.equal(await page.locator('#more').textContent(), '2'); assert.deepEqual(said, []);
  await close();
});
test('a live page on a slide can be used', async () => {
  const { page, close } = await open('/#12');
  await page.frameLocator('iframe').getByText('Press').click();
  assert.equal(await page.frameLocator('iframe').locator('button').textContent(), 'done');
  await close();
});
test('without script every slide can still be read', async () => {
  const { page, close } = await open('/', { javaScriptEnabled: false });
  assert.equal(await page.locator('.dk').count(), 12); assert.ok(await page.getByText('We read a letter faster').isVisible());
  await close();
});
