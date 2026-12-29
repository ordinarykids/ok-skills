import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openFixture } from './helpers/page.mjs';

const CLASSES = `ok-surface-accent ok-surface-inverse ok-wrap ok-grid ok-stack ok-rule ok-button
 ok-button--secondary ok-button--tertiary ok-button--small ok-link ok-field ok-search ok-select ok-check
 ok-radio ok-toggle ok-nav ok-tabs ok-tab ok-tabs__indicator ok-table ok-list ok-row ok-row__chevron ok-tag
 ok-status ok-card ok-sheet ok-modal ok-toast ok-tooltip ok-progress ok-skeleton ok-empty`.split(/\s+/);

const css = readFileSync('system/css/ok.css', 'utf8');
let page;
before(async () => ({ page } = await openFixture('components.html')));
const style = (selector, property) =>
  page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], property);

test('ok.css uses roles only', () => {
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(css, /\brgba?\(|\bhsla?\(/);
  assert.doesNotMatch(css, /box-shadow\s*:(?!\s*none)/);
  assert.doesNotMatch(css, /gradient\(|backdrop-filter/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});

test('every contracted class exists', () => {
  for (const name of CLASSES) assert.match(css, new RegExp(`\\.${name}(?![\\w-])`), name);
});

test('every variable used is defined', () => {
  const defined = new Set(
    [...(css + readFileSync('system/dist/ok.tokens.css', 'utf8')).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]),
  );
  const missing = [...css.matchAll(/var\((--ok-[\w-]+)\)/g)].map((m) => m[1]).filter((v) => !defined.has(v));
  assert.deepEqual([...new Set(missing)], []);
});

test('button takes the look, nested looks included', async () => {
  assert.equal(await style('.ok-button', 'backgroundColor'), 'rgb(24, 24, 22)');
  assert.equal(await style('#nested .ok-button', 'backgroundColor'), 'rgb(250, 249, 246)');
  assert.equal(await style('.ok-button', 'borderTopLeftRadius'), '40px');
});

test('accent and inverse surfaces swap the roles inside them', async () => {
  assert.equal(await style('.ok-surface-accent', 'backgroundColor'), 'rgb(228, 252, 81)');
  assert.equal(await style('.ok-surface-accent .ok-button', 'color'), 'rgb(228, 252, 81)');
  assert.equal(await style('.ok-surface-inverse', 'backgroundColor'), 'rgb(24, 24, 22)');
  assert.equal(await style('.ok-surface-inverse h3', 'color'), 'rgb(250, 249, 246)');
});

for (const look of ['plain', 'paper', 'ink', 'lime', 'line', 'annual'])
  test(`no sideways scroll at 390 in ${look}`, async () => {
    const { page, close } = await openFixture('components.html', { width: 390, height: 844 });
    const over = await page.evaluate((name) => {
      document.documentElement.dataset.look = name;
      const wide = [...document.querySelectorAll('body *')]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 && !el.closest('.ok-table'))
        .map((el) => el.className || el.tagName);
      return { scroll: document.documentElement.scrollWidth - innerWidth, wide };
    }, look);
    assert.deepEqual(over, { scroll: 0, wide: [] });
    await close();
  });

test('keyboard focus shows a ring', async () => {
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return [s.outlineStyle, s.outlineWidth];
  });
  assert.deepEqual(ring, ['solid', '2px']);
});

test('targets are at least 44 high', async () => {
  const short = await page.evaluate(() =>
    [...document.querySelectorAll('.ok-button:not(.ok-button--small), .ok-tab, .ok-row, .ok-check, .ok-radio, .ok-toggle, .ok-field input, .ok-nav nav a')]
      .filter((el) => el.getBoundingClientRect().height < 44)
      .map((el) => el.className || el.tagName),
  );
  assert.deepEqual(short, []);
});

test('layout settings do not leak into nested parts', async () => {
  // main sets --gap: 64px. A stack inside it that sets nothing keeps the default.
  assert.equal(await style('main', 'rowGap'), '64px');
  assert.equal(await style('main .ok-stack .ok-stack, main .ok-card.ok-stack', 'rowGap'), '16px');
});

test('a button in a stack keeps its own width', async () => {
  const { button, stack } = await page.evaluate(() => ({
    button: document.querySelector('#long .ok-button').offsetWidth,
    stack: document.querySelector('#long').offsetWidth,
  }));
  assert.ok(button < stack / 2, `${button} of ${stack}`);
});

test('a skeleton can be seen on its ground', async () => {
  assert.equal(await style('.ok-skeleton', 'backgroundColor'), await style('.ok-rule', 'borderTopColor'));
});

test('a disabled button is quieter than a live one', async () => {
  assert.equal(await style('.ok-button:disabled', 'backgroundColor'), 'rgba(0, 0, 0, 0)');
});

test('small button keeps a 44 hit area', async () => {
  const hit = await page.locator('.ok-button--small').evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    const grow = (44 - b.height) / 2;
    return document.elementFromPoint(b.x + b.width / 2, b.y - grow + 1) === el;
  });
  assert.ok(hit);
});

test('reduced motion turns every transition off', async () => {
  const { page, close } = await openFixture('components.html', { reducedMotion: true });
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll('body *')].filter((el) => {
      const s = getComputedStyle(el);
      return s.animationName !== 'none' || s.transitionDuration.split(', ').some((d) => parseFloat(d) > 0);
    }).length,
  );
  assert.equal(moving, 0);
  await close();
});

test('the words in a row start on the same line as the heading above it', async () => {
  const off = await page.evaluate(() => {
    const row = document.querySelector('.ok-list .ok-row'), range = document.createRange();
    range.selectNodeContents([...row.children].find((cell) => cell.textContent.trim()));
    return range.getBoundingClientRect().left - row.closest('.ok-list').getBoundingClientRect().left;
  });
  assert.ok(Math.abs(off) < 0.5, `${off}px in`);
});

test('an upright range goes up with the up arrow and to the end when dragged to the top', async () => {
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('afterbegin', '<input class="ok-range ok-range--upright" id="up" type="range" min="1" max="5" value="2" aria-label="Cups">'));
  const input = page.locator('#up');
  const box = await input.boundingBox();
  assert.ok(box.height > box.width * 2, `${box.width} by ${box.height}`);
  await input.focus();
  await page.keyboard.press('ArrowUp');
  assert.equal(await input.inputValue(), '3');
  await page.mouse.click(box.x + box.width / 2, box.y + 4);
  assert.equal(await input.inputValue(), '5');
  await page.evaluate(() => document.querySelector('#up').remove());
});

test('the ring round a focused row stands clear of its words', async () => {
  const row = page.locator('.ok-list a.ok-row').nth(1);
  await page.locator('.ok-list a.ok-row').first().focus();
  await page.keyboard.press('Tab');
  const ring = await row.evaluate((el) => {
    const own = getComputedStyle(el), behind = getComputedStyle(el, '::before');
    return { focused: el === document.activeElement, own: own.outlineStyle, style: behind.outlineStyle, width: behind.outlineWidth, left: parseFloat(behind.left) + parseFloat(behind.outlineOffset) };
  });
  assert.ok(ring.focused);
  assert.equal(`${ring.own} ${ring.style} ${ring.width}`, 'none solid 2px');
  assert.ok(ring.left <= -8, `ring is ${ring.left}px from the words`);
});

test('a row keeps its columns on a phone, and folds up only when something in it goes', async () => {
  const { page, close } = await openFixture('components.html', { width: 390, height: 844 });
  const seen = await page.evaluate(() => {
    const list = document.body.appendChild(document.createElement('div'));
    list.innerHTML = `<div class="ok-row" style="--cols: 120px 1fr"><b>Thursday</b><span>Reserve before midnight, and collect it on the way home.</span></div>
      <div class="ok-row" style="--cols: 82px 1fr 24% 16px"><span data-narrow="hide">12</span><b>The drill</b><span>Friday</span><i>x</i></div>`;
    return [...list.children].map((row) => [...row.children].filter((el) => el.offsetWidth).map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left - row.getBoundingClientRect().left), Math.round(r.width), el.scrollWidth <= el.offsetWidth]; }));
  });
  await close();
  assert.equal(seen[0][0][1], 120);
  assert.ok(seen[0][1][0] >= 120, `${seen}`);
  assert.equal(seen[1].length, 3);
  assert.ok(seen[1][0][0] === 0 && seen[1][0][1] > 150, `${seen}`);
});
