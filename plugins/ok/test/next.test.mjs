// The Next.js starter is built and served for real, then used in a browser.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';

const run = promisify(execFile), root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
let dir, server, browser, base;

before(async () => {
  dir = mkdtempSync(join(root, 'test', '.next-app-')); // inside the package, so that it finds next and react
  await run('node', [join(root, 'system/tools/new.mjs'), 'next', dir, '--look', 'annual']);
  await run('node', [join(root, 'system/tools/new.mjs'), 'weight', dir]); mkdirSync(join(dir, 'app/weight'));
  writeFileSync(join(dir, 'app/weight/page.jsx'), `'use client';
import { useRef, useState } from 'react';
import { Weight } from '../../components/ok';
const heap = (t) => { t.tray(0.5); for (let i = 0; i < 5; i++) t.disc({ name: 'ball', r: 0.7, x: 3 + i * 1.2, y: 6 + i }); };
const two = (t) => { t.line(0, 1, 16, 1); t.disc({ name: 'yes', r: 1, x: 4, y: 2 }); t.disc({ name: 'no', r: 1, x: 10, y: 2 }); };
export default function Page() {
  const table = useRef(null), [many, setMany] = useState(0), [chosen, choose] = useState('none');
  return <main><h1>Weight</h1><Weight id="heap" scene={heap} label="A heap" onReady={(t) => { table.current = t; globalThis.heap = t; }} onTick={(t) => setMany(t.things.filter((x) => x.name === 'ball').length)} /><button onClick={() => table.current.disc({ name: 'ball', r: 0.5, x: 8, y: 8 })}>Drop one</button><output>{many}</output><Weight id="two" scene={two} label="Two" onPress={(thing) => choose(thing.name)} /><p id="chosen">{chosen}</p></main>;
}
`);
  const next = join(root, 'node_modules/next/dist/bin/next');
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
  if (dir) rmSync(dir, { recursive: true, force: true });
});

async function open(path, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), page = await context.newPage(), said = [], asked = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && said.push(m.text()));
  page.on('pageerror', (e) => said.push(String(e)));
  page.on('request', (r) => r.url().startsWith('http') && asked.push(new URL(r.url()).origin));
  await page.goto(base + path, { waitUntil: 'networkidle' });
  return { page, said, asked, close: () => context.close() };
}

test('has its own kit and the look it was given', () => {
  for (const file of ['ok.css', 'ok.tokens.css', 'ok.motion.js', 'ok.geometry.js', 'ok.notation.js', 'ok.marks.js']) assert.ok(existsSync(join(dir, 'public/_ok', file)), file);
  assert.match(readFileSync(join(dir, 'app/layout.jsx'), 'utf8'), /data-look="annual"/);
});

test('every page starts without a word of complaint, and asks no other server for anything', async () => {
  for (const path of ['/', '/register']) {
    const { page, said, asked, close } = await open(path);
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
    assert.deepEqual(said, [], path);
    assert.deepEqual([...new Set(asked)], [base]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' is no wider than the window');
    await close();
  }
});

test('the parts work: the carousel moves and a figure keeps its number up to date', async () => {
  const { page, close } = await open('/');
  assert.equal(await page.locator('.ok-carousel__bar').count(), 1, 'set up once');
  await page.locator('.ok-carousel__bar button').last().click();
  await page.waitForFunction(() => document.querySelector('.ok-carousel__track').scrollLeft > 50);
  const fact = page.locator('[data-fact]').first(), before = await fact.textContent();
  await page.locator('.ok-plate__grip').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await fact.textContent(), before);
  await close();
});

test('the app filters, sorts, holds a mark and keeps count of it', async () => {
  const { page, close } = await open('/register');
  const cells = page.locator('[data-mark]');
  assert.equal(await cells.count(), 40);
  await page.getByRole('searchbox').fill('echo');
  assert.equal(await cells.count(), 1);
  await cells.first().click();
  const sheet = page.getByRole('dialog');
  await sheet.waitFor();
  await sheet.getByRole('button', { name: 'Hold' }).click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.ok-sheet').hasAttribute('data-open'));
  assert.equal(await page.evaluate(() => document.activeElement.dataset.mark), 'echo', 'focus goes back to the mark');
  assert.match(await page.locator('[data-total]').textContent(), /26\.9/);
  await page.getByRole('searchbox').fill('');
  await page.getByLabel('Black', { exact: true }).check();
  const black = await cells.evaluateAll((all) => all.map((c) => +c.dataset.black));
  assert.deepEqual(black, black.toSorted((a, b) => b - a));
  await cells.nth(3).click(); // opens again after it was closed with a key
  await page.waitForFunction(() => document.querySelector('.ok-sheet').hasAttribute('data-open'));
  await close();
});

test('leaving a page leaves nothing listening that fails', async () => {
  const { page, said, close } = await open('/');
  await page.getByRole('link', { name: 'Register' }).first().click();
  await page.waitForURL('**/register');
  await page.mouse.move(300, 300); await page.mouse.wheel(0, 600); await page.waitForTimeout(200);
  await page.goBack(); await page.waitForSelector('.ok-carousel__bar');
  assert.equal(await page.locator('.ok-carousel__bar').count(), 1);
  assert.deepEqual(said, []);
  await close();
});

test('without script the words and the marks are all there', async () => {
  const { page, close } = await open('/register', { javaScriptEnabled: false });
  assert.equal(await page.locator('[data-mark] svg').count(), 40);
  await close();
});

test('a view of the app can be sent as a link, and the place you are at is marked', async () => {
  const { page, close } = await open('/register');
  await page.getByLabel('Black', { exact: true }).check();
  await page.locator('nav[aria-label="Views"] a', { hasText: 'Heavy' }).click();
  assert.match(page.url(), /view=Heavy/); assert.match(page.url(), /order=Black/);
  const link = page.url().replace(base, ''), count = await page.locator('[data-mark]').count();
  await close();
  const again = await open(link, { javaScriptEnabled: false });
  assert.equal(await again.page.locator('[data-mark]').count(), count);
  assert.ok(count < 40);
  await again.close();
});

test('things with weight fall in React, one more can be dropped, and one can be chosen', async () => {
  const { page, said, asked, close } = await open('/weight');
  await page.waitForFunction(() => globalThis.heap && !heap.busy, null, { timeout: 15000 }); assert.equal(await page.locator('output').textContent(), '5');
  await page.getByRole('button', { name: 'Drop one' }).click(); await page.waitForFunction(() => document.querySelector('output').textContent === '6');
  const two = page.locator('#two'); await two.scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.getElementById('two').okWeight?.table); const box = await two.boundingBox(); await page.mouse.click(box.x + (box.width * 10) / 16, box.y + box.height - (box.width * 2) / 16);
  await page.waitForFunction(() => document.getElementById('chosen').textContent === 'no');
  assert.equal(await page.locator('script[src="/_ok/ok.weight.js"]').count(), 1, 'the engine is fetched once for both'); assert.deepEqual(said, []); assert.deepEqual([...new Set(asked)], [base]);
  await close();
});
test('the engine is only fetched where it is used', async () => {
  const { page, close } = await open('/'); assert.equal(await page.locator('script[src*="ok.weight"]').count(), 0); await close();
});
