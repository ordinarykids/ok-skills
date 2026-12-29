// Opens a deck in Chrome, off the network, at the size it is made in.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export async function open(file, { sharp = 1, reduced = false } = {}) {
  const { chromium } = await import('playwright-core').catch(() => { throw new Error('playwright-core is not installed. Run npm install in the ok package folder.'); });
  const served = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(file), home = served && new URL(file).origin, faults = [];
  if (/^http/.test(file) && !served) throw new Error('Only decks on this machine, http://localhost, can be opened.');
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: sharp, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  await context.route(/^https?:/, (route) => (home && new URL(route.request().url()).origin === home ? route.continue() : route.abort()));
  page.on('request', (r) => /^https?:/.test(r.url()) && new URL(r.url()).origin !== home && faults.push('asks the network for ' + r.url()));
  page.on('pageerror', (e) => faults.push('error: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && !/ERR_FILE_NOT_FOUND|404/.test(m.text()) && faults.push('error: ' + m.text()));
  await page.goto(served ? file : pathToFileURL(resolve(file)).href);
  const failed = new Promise((_, no) => { if (faults.some((f) => f.startsWith('error: '))) no(); page.once('pageerror', no); });
  try { await Promise.race([failed, page.waitForFunction(() => document.querySelector('.ok-deck')?.okDeck?.now >= 0, null, { timeout: served ? 20000 : 6000 })]); failed.catch(() => {}); } catch { await browser.close(); throw new Error(faults.length ? faults.join('\n').replace(/^error: /, '') : 'This page has no deck in it, or it did not start.'); }
  const deck = await page.evaluate(() => document.querySelector('.ok-deck').okDeck.deck.slides.map((s) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'slide' ? undefined : typeof v === 'function' ? (k === 'draw' ? 'own' : undefined) : v)))));
  return { page, faults, deck, count: deck.length, close: () => browser.close() };
}

export async function sheet(page, shots, out) {
  const across = shots.length > 2 ? 3 : shots.length, board = await page.context().newPage();
  await board.setViewportSize({ width: across * 640 + (across - 1) * 10, height: 200 });
  await board.setContent(`<style>body{margin:0;background:#8a8a8a;display:grid;grid-template-columns:repeat(${across},1fr);gap:10px}img{display:block;width:100%}</style>${shots.map((s) => `<img src="data:image/${s[0] === 0x89 ? "png" : "jpeg"};base64,${s.toString('base64')}">`).join('')}`);
  await board.waitForFunction(() => [...document.images].every((i) => i.complete));
  await board.screenshot({ path: out, fullPage: true, ...(/\.jpe?g$/.test(out) && { type: 'jpeg', quality: 86 }) });
  await board.close();
}
