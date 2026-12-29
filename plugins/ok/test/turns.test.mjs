import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

test('a card turns over: one side at a time can be reached, by hand and by keyboard', async () => {
  const { page, close } = await openFixture('turns.html', { width: 900, height: 700 });
  const sides = () => page.evaluate(() => [...document.querySelectorAll('#card > .ok-flip__side')].map((s) => [s.inert, s.offsetHeight]));
  const [a, b] = await sides(); assert.deepEqual([a[0], b[0]], [false, true]); assert.equal(a[1], b[1], 'both sides are the same size');
  await page.click('#card [data-flip]'); assert.equal(await page.getAttribute('#card', 'data-over'), '');
  assert.deepEqual((await sides()).map((s) => s[0]), [true, false]);
  await page.waitForTimeout(900); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Back again');
  const seen = await page.evaluate(() => { const r = document.querySelector('#card').getBoundingClientRect(); return document.elementFromPoint(r.x + 30, r.y + 30).closest('.ok-flip__side').textContent.includes('Behind'); }); assert.ok(seen);
  await page.keyboard.press('Enter'); await page.waitForTimeout(900); assert.equal(await page.getAttribute('#card', 'data-over'), null);
  assert.ok(await page.evaluate(() => document.querySelectorAll('#card > .ok-flip__edge').length === 2), 'it has thickness');
  await close();
});
test('a hatch opens onto what lies under it, and closes again', async () => {
  const { page, close } = await openFixture('turns.html', { width: 900, height: 700 });
  const button = page.locator('#hatch > button'); assert.equal(await button.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.querySelector('#hatch > .ok-hatch__under').inert), true);
  await button.click(); await page.waitForTimeout(900);
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  assert.ok(await page.evaluate(() => { const r = document.querySelector('#hatch').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height * 0.7).closest('.ok-hatch__under'); }), 'what is under it can be reached');
  await page.keyboard.press('Escape'); assert.equal(await button.getAttribute('aria-expanded'), 'false');
  await page.click('#group .ok-hatch:nth-child(1) > button'); await page.click('#group .ok-hatch:nth-child(2) > button');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#group .ok-hatch')].map((h) => 'open' in h.dataset)), [false, true], 'one at a time in a group');
  await close();
});
test('without scripts everything can be read, and with less motion nothing swings', async () => {
  const off = await openFixture('turns.html', { javaScript: false });
  assert.ok(await off.page.locator('#card >> text=Behind').isVisible()); assert.ok(await off.page.locator('#hatch >> text=Under it').isVisible()); await off.close();
  const { page, close } = await openFixture('turns.html', { reducedMotion: true });
  await page.click('#hatch > button'); assert.ok(await page.evaluate(() => { const r = document.querySelector('#hatch').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height * 0.7).closest('.ok-hatch__under'); })); await close();
});

test('at rest a turned card is plain print again, exactly where it was', async () => {
  const { page, close } = await openFixture('turns.html');
  const box = () => page.evaluate(() => { const up = [...document.querySelectorAll('#card > .ok-flip__side')].find((s) => !s.inert), r = up.getBoundingClientRect(); return [r.x, r.y, r.width, getComputedStyle(up).transform, getComputedStyle(up.parentElement).transform]; });
  const flat = await box(); await page.click('#card [data-flip]'); await page.waitForTimeout(1000); assert.deepEqual(await box(), flat);
  await page.click('#card [data-over], #card .ok-flip__side:not([inert]) [data-flip]'); await page.waitForTimeout(150); assert.notEqual((await box())[4], 'none', 'it turns back, and does not jump'); await page.waitForTimeout(900); assert.deepEqual(await box(), flat); await close();
});
