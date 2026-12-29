import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { openFixture } from './helpers/page.mjs';

const css = (page, selector, property) =>
  page.locator(selector).first().evaluate((el, p) => getComputedStyle(el)[p], property);
const roll = '[data-ok="roll"] > span > *';
const open = (options) => openFixture('motion.html', options);

describe('micro-interactions', { concurrency: 4 }, () => {
  test('without the script everything is visible', async () => {
    const { page, close } = await open({ javaScript: false });
    for (const s of ['[data-ok="roll"] > span', '#auto', '[data-ok="arrive"] > *', '#late > *', '#sheet', '#modal', '#p2']) {
      assert.ok(await page.locator(s).first().isVisible(), s);
      assert.equal(await css(page, s, 'opacity'), '1', s);
    }
    assert.equal(await css(page, '#sheet', 'position'), 'static');
    assert.equal(await page.locator('#tick').textContent(), '1,200');
    await close();
  });

  test('reduced motion lands in the final state at once', async () => {
    const { page, close } = await open({ reducedMotion: true });
    assert.equal(await css(page, roll, 'transform'), 'none');
    assert.equal(await css(page, '#late > *', 'opacity'), '1');
    assert.equal(await page.locator('#tick').textContent(), '1,200');
    assert.equal(await page.evaluate(() => OK.reduced()), true);
    await close();
  });

  test('line roll starts off and comes to rest', async () => {
    const { page, close } = await open();
    // Read in the same breath as it is set up, so a slow machine cannot finish the roll first.
    const start = await page.evaluate(() => {
      const old = document.querySelector('h1[data-ok="roll"]');
      const fresh = old.cloneNode();
      for (const state of ['ready', 'seen', 'done']) fresh.removeAttribute('data-ok-' + state);
      fresh.innerHTML = '<span>One line</span> <span>and another</span>';
      old.replaceWith(fresh);
      OK.init();
      return getComputedStyle(fresh.querySelector('.ok-roll')).transform;
    });
    assert.notEqual(start, 'none');
    await page.waitForFunction(() => document.querySelector('h1[data-ok="roll"]').dataset.okDone === '');
    assert.equal(await css(page, roll, 'transform'), 'none');
    await close();
  });

  test('a headline takes the same room while rolling as at rest', async () => {
    const { page, close } = await open();
    const box = () => page.evaluate(() => [...document.querySelectorAll('h1[data-ok="roll"] > span')].map((e) => e.offsetTop).concat(document.querySelector('h1').offsetHeight));
    const rolling = await box();
    await page.waitForFunction(() => document.querySelector('h1').dataset.okDone === '');
    assert.deepEqual(await box(), rolling);
    await close();
  });

  test('a button can be dressed as a link', async () => {
    const { page, close } = await open();
    const look = await page.evaluate(() => {
      const button = document.createElement('button');
      button.className = 'ok-link';
      document.querySelector('main').append(button);
      const { backgroundColor, borderTopWidth, paddingLeft } = getComputedStyle(button);
      return [backgroundColor, borderTopWidth, paddingLeft];
    });
    assert.deepEqual(look, ['rgba(0, 0, 0, 0)', '0px', '0px']);
    await close();
  });

  test('a headline with no spans is split into its own lines, then put back', async () => {
    const { page, close } = await open({ width: 390, height: 1600 });
    const text = 'A headline with no line breaks of its own, long enough to need two or three lines on any screen';
    const lines = await page.evaluate(() => {
      const fresh = document.querySelector('#auto').cloneNode();
      for (const state of ['ready', 'seen', 'done']) fresh.removeAttribute('data-ok-' + state);
      fresh.textContent = 'A headline with no line breaks of its own, long enough to need two or three lines on any screen';
      document.querySelector('#auto').replaceWith(fresh);
      OK.init();
      return fresh.querySelectorAll(':scope > span').length;
    });
    assert.ok(lines >= 3, `${lines} lines`);
    await page.waitForFunction(() => !document.querySelector('#auto > span'), null, { timeout: 4000 });
    assert.equal(await page.locator('#auto').textContent(), text);
    await close();
  });

  test('what is below the fold waits, then arrives', async () => {
    const { page, close } = await open();
    await page.waitForTimeout(500);
    assert.equal(await css(page, '#late > *', 'opacity'), '0');
    await page.locator('#late').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    assert.equal(await css(page, '#late > *', 'opacity'), '1');
    await close();
  });

  test('tick counts up to the target and keeps what surrounds the number', async () => {
    const { page, close } = await open();
    const start = await page.evaluate(() => {
      const box = document.createElement('div');
      box.innerHTML = '<b id="fresh" data-ok="tick" data-to="1200">1,200</b>';
      document.body.prepend(box);
      OK.init(box);
      return document.querySelector('#fresh').textContent; // read at once, before it can finish
    });
    assert.equal(start, '0');
    await page.waitForFunction(() => document.querySelector('#fresh').textContent === '1,200');
    await page.waitForFunction(() => document.querySelector('#tick').textContent === '1,200');
    assert.equal(await page.locator('#money').textContent(), '£4.5m');
    await close();
  });

  test('tabs follow the arrow keys, and the indicator follows the tab', async () => {
    const { page, close } = await open();
    assert.ok(await page.locator('#p2').isHidden());
    await page.locator('#t1').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#t2').getAttribute('aria-selected'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.id), 't2');
    assert.ok(await page.locator('#p2').isVisible());
    assert.ok(await page.locator('#p1').isHidden());
    await page.waitForTimeout(350);
    const gap = await page.evaluate(() => {
      const a = document.querySelector('.ok-tabs__indicator').getBoundingClientRect();
      const b = document.querySelector('#t2').getBoundingClientRect();
      return Math.abs(a.left - b.left) + Math.abs(a.width - b.width);
    });
    assert.ok(gap < 1.5, `off by ${gap}`);
    assert.equal(await css(page, '#p2', 'paddingTop'), '24px');
    await close();
  });

  test('sheet takes focus, keeps it, and gives it back', async () => {
    const { page, close } = await open();
    assert.ok(await page.locator('#sheet').isHidden());
    await page.click('#opener');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'first');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'done');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'first');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'opener');
    await page.waitForTimeout(450);
    assert.ok(await page.locator('#sheet').isHidden());
    await close();
  });

  test('a sheet reversed halfway carries on from where it is', async () => {
    const { page, close } = await open();
    const jump = await page.evaluate(async () => {
      const el = document.querySelector('#sheet');
      const x = () => el.getBoundingClientRect().left;
      const s = OK.sheet(el);
      s.open();
      await new Promise((r) => setTimeout(r, 90));
      const before = x();
      s.close();
      const after = x();
      return { before, after, width: innerWidth };
    });
    assert.ok(jump.before < jump.width - 5 && jump.before > jump.width - 480, 'it was part way');
    assert.ok(Math.abs(jump.after - jump.before) < 60, `jumped ${jump.after - jump.before}`);
    await close();
  });

  test('close buttons and the veil both close', async () => {
    const { page, close } = await open();
    await page.click('#ask');
    assert.ok(await page.locator('#modal').isVisible());
    await page.waitForTimeout(350);
    await page.click('#modal [data-ok-close]');
    await page.waitForTimeout(450);
    assert.ok(await page.locator('#modal').isHidden());
    await page.click('#opener');
    await page.waitForTimeout(350);
    await page.mouse.click(40, 500);
    await page.waitForTimeout(450);
    assert.ok(await page.locator('#sheet').isHidden());
    await close();
  });

  test('toast announces and leaves', async () => {
    const { page, close } = await open();
    await page.evaluate(() => OK.toast('Saved', { duration: 200 }));
    await page.waitForTimeout(80);
    assert.equal(await page.locator('.ok-toast[role="status"]').textContent(), 'Saved');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.ok-toast').count(), 0);
    await close();
  });

  test('a dot field can be paused from a button', async () => {
    const { page, close } = await open({ height: 1600 });
    await page.waitForFunction(() => document.querySelector('#field').okDots.frame > 2);
    await page.click('#pause');
    const frame = await page.evaluate(() => document.querySelector('#field').okDots.frame);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.querySelector('#field').okDots.frame), frame);
    assert.equal(await page.locator('#pause').textContent(), 'Play');
    await close();
  });

  test('with reduced motion a dot field waits to be asked', async () => {
    const { page, close } = await open({ height: 1600, reducedMotion: true });
    assert.equal(await page.locator('#pause').textContent(), 'Play');
    const still = await page.evaluate(() => document.querySelector('#field').okDots.frame);
    await page.click('#pause');
    assert.equal(await page.locator('#pause').textContent(), 'Pause');
    await page.waitForFunction((f) => document.querySelector('#field').okDots.frame !== f, still);
    await close();
  });

  test('depth goes from 0 to 1 as it crosses the window', async () => {
    const { page, close } = await open();
    const value = () => page.locator('#depth').evaluate((e) => Number(e.style.getPropertyValue('--ok-progress')));
    assert.equal(await value(), 0);
    await page.evaluate(() => scrollTo(0, document.querySelector('#depth').offsetTop - innerHeight / 2 + 150));
    await page.waitForTimeout(80);
    assert.ok(Math.abs((await value()) - 0.5) < 0.05, String(await value()));
    await close();
  });

  test('a part added to a page already on screen still plays from the start', async () => {
    const { page, close } = await open();
    const opacity = await page.evaluate(async () => {
      const ul = document.createElement('ul');
      ul.innerHTML = '<li>New</li>';
      document.querySelector('main').prepend(ul);
      ul.firstChild.offsetHeight; // drawn once in its finished state
      ul.dataset.ok = 'arrive';
      OK.init();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const early = Number(getComputedStyle(ul.firstChild).opacity);
      await new Promise((r) => setTimeout(r, 400));
      return { early, late: Number(getComputedStyle(ul.firstChild).opacity) };
    });
    assert.ok(opacity.early < 0.6, String(opacity.early));
    assert.equal(opacity.late, 1);
    await close();
  });

  test('one broken part does not hide the rest', async () => {
    const { page, close } = await open();
    const seen = await page.evaluate(async () => {
      const box = document.createElement('div');
      box.innerHTML = '<canvas data-ok="dots" data-study="cube"></canvas><ul data-ok="arrive"><li id="ok">Still here</li></ul>';
      document.querySelector('main').prepend(box);
      OK.init(box);
      await new Promise((r) => setTimeout(r, 500));
      return getComputedStyle(document.querySelector('#ok')).opacity;
    });
    assert.equal(seen, '1');
    await close();
  });

  test('on a phone a toast keeps clear of an open sheet\'s buttons', async () => {
    const { page, close } = await open({ width: 390, height: 844 });
    const top = () => page.evaluate(() => { OK.toast('Saved'); return document.querySelector('.ok-toast').getBoundingClientRect().top; });
    assert.ok((await top()) > 600);
    await page.evaluate(() => OK.sheet(document.querySelector('#sheet')).open());
    assert.ok((await top()) < 120, 'it covers the foot of the sheet');
    await close();
  });

  test('a flow shows one step at a time, with addresses, Back and focus', async () => {
    const { page, close } = await openFixture('steps.html', { width: 390, height: 800 });
    const shown = () => page.evaluate(() => [...document.querySelectorAll('[data-step]')].filter((el) => el.checkVisibility()).map((el) => el.dataset.step).join());
    const heard = await page.evaluateHandle(() => { const all = []; document.addEventListener('ok-step', (e) => all.push(`${e.detail.from}>${e.detail.name} ${e.detail.forward}`)); return all; });
    assert.equal(await shown(), 'train');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'BODY'); // nothing is taken on arrival
    await page.locator('#on').click();
    await page.waitForFunction(() => location.hash === '#bed' && document.activeElement.textContent === 'Choose a bed');
    assert.equal(await shown(), 'bed');
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.evaluate(() => document.querySelector('main').dataset.at), 'bed');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#late')).opacity === '1');
    await page.locator('.ok-foot a').click();
    await page.waitForFunction(() => document.activeElement.dataset.step === 'done');
    await page.goBack(); await page.goBack();
    await page.waitForFunction(() => document.activeElement.textContent === 'Choose a train');
    assert.deepEqual(await heard.jsonValue(), ['train>bed true', 'bed>done true', 'done>bed false', 'bed>train false']);
    await page.evaluate(() => { location.hash = 'nowhere'; });
    assert.equal(await shown(), 'train');
    await close();
  });

  test('without the script every step of a flow can be read', async () => {
    const { page, close } = await openFixture('steps.html', { javaScript: false });
    assert.equal(await page.locator('[data-step]:visible').count(), 3);
    await close();
  });

  test('on a phone the foot holds the action, a toast stands clear of it, and small things are large enough to touch', async () => {
    const { page, close } = await openFixture('steps.html', { width: 390, height: 800 });
    const foot = await page.locator('.ok-foot').boundingBox();
    assert.ok(Math.abs(foot.y + foot.height - 800) < 1 && foot.x === 0 && foot.width === 390, JSON.stringify(foot));
    await page.evaluate(() => OK.toast('Held for you'));
    await page.waitForFunction(() => document.querySelector('.ok-toast')?.dataset.open !== undefined);
    const toast = await page.locator('.ok-toast').evaluate((el) => el.offsetTop + el.offsetHeight);
    assert.ok(toast <= foot.y - 8, `${toast} ${foot.y}`);
    assert.ok(Number(await page.locator('.ok-toggle').evaluate((el) => getComputedStyle(el).opacity)) < 1); // cannot be used, and looks it
    await close();
  });

  test('a row of choices can wait to be pressed', async () => {
    const { page, close } = await openFixture('steps.html');
    const second = page.locator('#press button').nth(1);
    await second.hover();
    await page.waitForTimeout(250);
    assert.equal(await second.getAttribute('aria-pressed'), 'false');
    await second.click();
    assert.equal(await second.getAttribute('aria-pressed'), 'true');
    await close();
  });
});
