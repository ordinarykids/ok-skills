import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const open = (options) => openFixture('parts.html', options);

test('a carousel moves one at a time, says where it is, and stops at its ends', async () => {
  const { page, close } = await open();
  const [back, on] = ['Back', 'Next'].map((name) => page.locator('#slides').getByRole('button', { name }));
  assert.equal(await back.isDisabled(), true);
  assert.equal(await page.textContent('#slides [role=status]'), '1 of 5');
  await on.click(); await page.waitForTimeout(900);
  assert.equal(await page.textContent('#slides [role=status]'), '2 of 5');
  for (let i = 0; i < 5 && !(await on.isDisabled()); i++) { await on.click(); await page.waitForTimeout(700); }
  assert.equal(await on.isDisabled(), true);
  assert.equal(await back.isDisabled(), false);
  await close();
});

test('a picture made of frames follows the pointer, and a slider', async () => {
  const { page, close } = await open();
  const src = () => page.evaluate(() => [...document.querySelectorAll('#frames img')].findLast((i) => +getComputedStyle(i).opacity > 0.99).src.slice(-1));
  assert.equal(await src(), '1');
  const r = await page.locator('#frames').boundingBox();
  await page.mouse.move(r.x + r.width * 0.9, r.y + 20); await page.waitForTimeout(700);
  assert.equal(await src(), '4');
  await page.evaluate(() => { hour.value = 1; hour.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(700);
  assert.equal(await src(), '2');
  await close();
});

test('two pictures are compared with a slider that works from the keyboard', async () => {
  const { page, close } = await open();
  const cut = () => page.evaluate(() => parseFloat(getComputedStyle(compare).getPropertyValue('--at')));
  assert.equal(await cut(), 50);
  await page.locator('#compare input').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  assert.ok((await cut()) > 50);
  await close();
});

test('type that fits runs from edge to edge at any width', async () => {
  const { page, close } = await open();
  for (const width of [1440, 700, 390]) {
    await page.setViewportSize({ width, height: 800 }); await page.waitForTimeout(150);
    const [ink, box] = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(fit); return [r.getBoundingClientRect().width - parseFloat(getComputedStyle(fit).letterSpacing), fit.clientWidth]; });
    assert.ok(ink / box > 0.97 && ink / box <= 1.03, `${width}: ${ink} in ${box}`);
  }
  await close();
});

test('a menu opens, is walked with arrows, closes on Escape and gives focus back', async () => {
  const { page, close } = await open();
  const button = page.locator('#menu > button');
  assert.equal(await button.getAttribute('aria-expanded'), 'false');
  await button.click();
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Oldest');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Sort');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#menu ul').isVisible(), false);
  await close();
});

test('a stepper keeps to its limits', async () => {
  const { page, close } = await open();
  await page.click('#stepper button:last-child');
  assert.equal(await page.inputValue('#stepper input'), '3');
  assert.equal(await page.locator('#stepper button:last-child').isDisabled(), true);
  await close();
});

test('on a phone the places are behind one button', async () => {
  const { page, close } = await open({ width: 390, height: 800 });
  assert.equal(await page.locator('#places').isVisible(), false);
  await page.getByRole('button', { name: 'Menu' }).click(); await page.waitForTimeout(350);
  assert.equal(await page.locator('#places a').first().isVisible(), true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(350);
  assert.equal(await page.locator('#places').isVisible(), false);
  await close();
});

test('the picture beside a list follows what is being read', async () => {
  const { page, close } = await open();
  const shown = () => page.evaluate(() => document.querySelector('#follow [data-on]')?.alt);
  assert.equal(await shown(), '1');
  await page.evaluate(() => document.querySelectorAll('#follow li')[2].scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  assert.equal(await shown(), '3');
  await close();
});

test('without script everything is there to read', async () => {
  const { page, close } = await open({ javaScript: false, width: 390, height: 800 });
  assert.equal(await page.locator('#places a').first().isVisible(), true);
  assert.equal(await page.locator('#menu ul').isVisible(), true);
  assert.equal(await page.locator('#follow img').nth(2).isVisible(), true);
  await close();
});

test('a fitted line never pushes its column wider, and its first letter stands on the edge', async () => {
  const { page, close } = await open();
  await page.waitForTimeout(300);
  const { wide, em } = await page.evaluate(() => ({ wide: narrow.scrollWidth, em: parseFloat(getComputedStyle(narrowfit).textIndent) / parseFloat(getComputedStyle(narrowfit).fontSize) }));
  assert.ok(wide <= 301, `${wide} wide in a column of 300`);
  assert.ok(em < -0.03, `H keeps its empty space, ${em}`);
  await close();
});

test('a pulled line is hung only when it opens with a quote mark, and the paragraph after it starts afresh', async () => {
  const { page, close } = await open();
  const indent = (id) => page.evaluate((id) => parseFloat(getComputedStyle(document.getElementById(id)).textIndent), id);
  assert.equal(await indent('plainpull'), 0);
  assert.equal(await indent('after'), 0);
  assert.ok((await indent('quoted')) < 0);
  await close();
});

test('a tile answers the pointer anywhere on it, and its link can open a sheet and stay on the page', async () => {
  const { page, close } = await open();
  await page.locator('#tile').scrollIntoViewIfNeeded(); await page.waitForTimeout(1800);
  const look = () => page.evaluate(() => tilecanvas.toDataURL());
  const before = await look(), r = await page.locator('#tilecanvas').boundingBox();
  await page.mouse.move(r.x + r.width * 0.2, r.y + r.height * 0.3); await page.mouse.move(r.x + r.width * 0.25, r.y + r.height * 0.3); await page.waitForTimeout(500);
  assert.notEqual(await look(), before);
  await page.locator('#tilelink').click(); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => tilesheet.checkVisibility()), true);
  assert.doesNotMatch(page.url(), /elsewhere/);
  await close();
});

test('the last thing worth saying in a footer is not made small', async () => {
  const { page, close } = await open();
  const size = (id) => page.evaluate((id) => parseFloat(getComputedStyle(document.getElementById(id)).fontSize), id);
  assert.ok((await size('lastword')) > (await size('listname')));
  await close();
});
