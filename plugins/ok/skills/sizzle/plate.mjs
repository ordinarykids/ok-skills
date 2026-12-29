// Films a real page being used, one frame at a time, so a film can show it and move in on any control.
//   node plate.mjs plan.json NEWFOLDER      a page, following the steps in the plan
//   node plate.mjs clip.mov NEWFOLDER       a video you already have, as the same kind of plate
// The folder holds the pictures and plate.js: where the pointer was, what was tapped, and where each named thing is.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const FPS = 30;
const DOES = { wait: 'seconds', tap: 'a control, with at: seconds to land on a beat', drag: 'a thing, with to: another thing or by: [across, down], for: seconds, and at: seconds', hover: 'a control', type: 'words, with into: a field', scroll: 'to a place, with for: seconds', press: 'a key' };
const stop = (message) => { throw Object.assign(new Error(message), { plain: true }); };
const soft = (x) => ((x = Math.min(1, Math.max(0, x))), x * x * x * (10 - 15 * x + 6 * x * x));
const js = (name, plate) => `(globalThis.OKPlates ??= {})[${JSON.stringify(name)}] = ${JSON.stringify(plate)};\n`;

async function page(plan, from, dir, name) {
  const { page: address, size = '1440x900', scale = 2, look = 'light', steps, mark = [] } = plan;
  if (!address) stop('The plan needs page: the file or address of the page to film.');
  if (!Array.isArray(steps) || !steps.length) stop('The plan needs steps: what is done on the page, in order.');
  steps.forEach((step, i) => { if (!Object.keys(DOES).some((d) => Object.hasOwn(step, d))) stop(`Step ${i + 1} does nothing known: ${JSON.stringify(step)}. Choose ${Object.entries(DOES).map(([k, v]) => `${k} (${v})`).join(', ')}.`); });
  const [width, height] = size.split('x').map(Number);
  if (!(width > 0 && height > 0)) stop(`Size is two numbers, such as 1440x900: ${size}`);
  const url = /^https?:/.test(address) ? address : pathToFileURL(resolve(from, address)).href;
  if (url.startsWith('file:') && !existsSync(resolve(from, address))) stop(`There is no ${resolve(from, address)}.`);
  const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
  try {
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: look });
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.clock.install({ time: new Date('2027-01-08T19:12:00') });
    await tab.clock.pauseAt(new Date('2027-01-08T19:12:01')); // time only passes a frame at a time
    // CSS movement is held still, and moved on by hand with everything else. On every page that is opened, not only the first.
    await tab.addInitScript(() => {
      addEventListener('DOMContentLoaded', () => document.documentElement.append(Object.assign(document.createElement('style'), { textContent: '* { caret-color: transparent !important }' }))); // it blinks in its own time
      const times = new WeakMap();
      globalThis.okPlateStep = (ms) => {
        for (const a of document.getAnimations()) {
          if (!times.has(a)) { a.pause(); times.set(a, 0); a.currentTime = 0; continue; }
          const t = times.get(a) + ms, end = a.effect?.getComputedTiming().endTime ?? 0;
          times.set(a, t);
          if (t >= end) a.finish(); else a.currentTime = t;
        }
      };
    });
    await tab.goto(url, { timeout: 90000 }); // a busy computer can take a while
    await tab.evaluate(() => document.fonts.ready);
    if (errors.length) stop(`The page has a fault: ${errors[0]}`);
    const session = await tab.context().newCDPSession(tab);
    await session.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); // or the pictures come out at 1
    // When something opens another page, time stops until it is there.
    let turning = null;
    await session.send('Page.enable');
    session.on('Page.frameRequestedNavigation', ({ url: to, disposition }) => { if (disposition === 'currentTab' && to.split('#')[0] !== tab.url().split('#')[0]) turning ??= tab.waitForEvent('load', { timeout: 30000 }).catch(() => null); });
    const settle = async () => {
      await tab.evaluate(() => 0).catch(() => {}); // so that word of it has come
      if (!turning) return;
      await turning; turning = null;
      await tab.evaluate(() => document.fonts.ready);
      names.clear();
      await tab.mouse.move(x, y);
      await meet(false);
    };
    const plate = { size: [width, height], scale, fps: FPS, images: 0, frames: [], pointer: [], taps: [], keys: [], boxes: {} };
    const names = new Map(), pictures = new Map();
    let [x, y, down, time] = [width / 2, height * 0.8, 0, 0];

    const find = async (target, step, must = true) => {
      const places = /^[#.[]|^[a-z]+[#.[:>]/.test(target) ? [tab.locator(target)] : [...['button', 'link', 'tab', 'radio', 'checkbox', 'switch', 'option', 'menuitem', 'textbox', 'combobox'].map((role) => tab.getByRole(role, { name: target, exact: false })), tab.getByLabel(target), tab.getByText(target)];
      if (/^[a-z][a-z0-9]*$/.test(target)) places.push(tab.locator(target)); // h1, or main
      for (const place of places) for (let i = 0, n = Math.min(8, await place.count()); i < n; i++) if (await place.nth(i).isVisible()) return place.nth(i);
      return must ? stop(`${step}: there is nothing to see called ${target}.`) : null;
    };
    const know = async (target, step) => { if (!names.has(target)) names.set(target, await (await find(target, step)).elementHandle()); return names.get(target); };
    // One frame: let 1/30 of a second pass, then look.
    async function frame() {
      const next = Math.round(((plate.frames.length + 1) * 1000) / FPS), ms = next - time;
      time = next;
      await settle();
      await tab.clock.runFor(ms);
      await settle();
      await tab.evaluate((ms) => okPlateStep(ms), ms);
      const boxes = await tab.evaluate((all) => all.map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10); }), [...names.values()]);
      const at = plate.frames.length;
      [...names.keys()].forEach((key, i) => { const past = (plate.boxes[key] ??= []), last = past.at(-1); if (!last || last.slice(1).some((n, j) => n !== boxes[i][j])) past.push([past.length ? at : 0, ...boxes[i]]); });
      const { data } = await session.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true });
      const image = Buffer.from(data, 'base64'), key = createHash('sha1').update(image).digest('hex');
      if (!pictures.has(key)) { pictures.set(key, plate.images); writeFileSync(join(dir, String(plate.images++).padStart(4, '0') + '.jpg'), image); }
      plate.frames.push(pictures.get(key));
      plate.pointer.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, down]);
      if (errors.length) stop(`The page has a fault: ${errors[0]}`);
    }
    const hold = async (seconds) => { for (let n = Math.round(seconds * FPS); n > 0; n--) await frame(); };
    // The pointer sets off and arrives gently, a little off the straight, as a hand does.
    async function way(target, step, drag = false) {
      const box = await (await know(target, step)).boundingBox();
      if (!box) stop(`${step}: ${target} is not on the screen.`);
      // A slider is taken by its handle, wherever that is. Anything else by its middle.
      const hold = drag ? await names.get(target).evaluate((el) => {
        if (el.type !== 'range') return null;
        const [low, high] = [+(el.min || 0), +(el.max || 100)], up = getComputedStyle(el).direction === 'rtl', k = (el.value - low) / (high - low || 1), part = up ? 1 - k : k;
        const long = Math.max(el.offsetWidth, el.offsetHeight) - 16, to = (8 + long * part) / (long + 16);
        return el.offsetHeight > el.offsetWidth ? [0.5, to] : [to, 0.5];
      }) : null;
      const [c, d] = [box.x + box.width * (hold?.[0] ?? 0.5), box.y + box.height * (hold?.[1] ?? 0.5)], far = Math.hypot(c - x, d - y);
      if (d < 0 || d > height) stop(`${step}: ${target} is out of view. Scroll to it first.`);
      return { c, d, far, n: far > 2 ? Math.round(9 + Math.min(12, far / 60)) : 0 };
    }
    async function go(target, step, drag = false) {
      const { c, d, far, n } = await way(target, step, drag), [a, b] = [x, y], bow = Math.min(50, far * 0.08);
      for (let i = 1; i <= n; i++) {
        const k = soft(i / n), out = Math.sin(Math.PI * k) * bow;
        [x, y] = [a + (c - a) * k - ((d - b) / far) * out, b + (d - b) * k + ((c - a) / far) * out];
        await tab.mouse.move(x, y);
        await frame();
      }
    }

    // A marked thing may open later on. Look for it again after every step, and follow it from then.
    const meet = async (last) => { for (const target of mark) if (!names.has(target)) { const it = await find(target, 'mark', last && !plate.boxes[target]); if (it) names.set(target, await it.elementHandle()); } };
    // Waits so that the pointer reaches a thing at the time asked for. Gives the frame it is due on.
    async function due(step, target, called, rest) {
      if (step.at === undefined) return null;
      const on = Math.round(step.at * FPS), soonest = plate.frames.length + (await way(target, called, Boolean(step.drag))).n + rest;
      if (soonest > on) stop(`${called}: the pointer cannot reach ${target} by ${step.at} seconds. The soonest is ${(soonest / FPS).toFixed(2)} seconds.`);
      await hold((on - soonest) / FPS);
      return on;
    }
    await meet(false);
    for (const [i, step] of steps.entries()) {
      const called = `Step ${i + 1}`;
      if (step.wait !== undefined) await hold(step.wait);
      else if (step.hover) await go(step.hover, called);
      else if (step.drag) {
        const rest = 3, on = await due(step, step.drag, called, rest);
        await go(step.drag, called, true);
        await hold(on === null ? rest / FPS : Math.max(0, on - plate.frames.length) / FPS);
        const from = [x, y], to = step.to ? await way(step.to, called).then(({ c, d }) => [c, d]) : step.by && [x + step.by[0], y + step.by[1]];
        if (!to) stop(`${called}: drag needs to: another thing, or by: [across, down] in pixels.`);
        plate.taps.push({ at: plate.frames.length, on: step.drag });
        await tab.mouse.down(); down = 1; await frame();
        for (let i = 1, n = Math.max(2, Math.round((step.for ?? 0.8) * FPS)); i <= n; i++) {
          [x, y] = from.map((v, c) => v + (to[c] - v) * soft(i / n));
          await tab.mouse.move(x, y);
          await frame();
        }
        await hold(0.1);
        await tab.mouse.up(); down = 0; await frame();
      } else if (step.tap) {
        const rest = 3, on = await due(step, step.tap, called, rest);
        await go(step.tap, called);
        await hold(on === null ? rest / FPS : Math.max(0, on - plate.frames.length) / FPS);
        plate.taps.push({ at: plate.frames.length, on: step.tap });
        await tab.mouse.down(); down = 1; await frame(); await frame();
        await tab.mouse.up(); await frame(); await frame(); down = 0; await frame();
      } else if (step.type !== undefined) {
        if (step.into) { await go(step.into, called); plate.taps.push({ at: plate.frames.length, on: step.into }); await tab.mouse.down(); await tab.mouse.up(); await hold(0.15); }
        for (const letter of step.type) { plate.keys.push(plate.frames.length); await tab.keyboard.type(letter); await frame(); await frame(); }
      } else if (step.press) { plate.keys.push(plate.frames.length); await tab.keyboard.press(step.press); await frame(); }
      else if (step.scroll !== undefined) {
        const el = typeof step.scroll === 'string' ? await know(step.scroll, called) : null;
        const [a, b] = await tab.evaluate(([el, by, high]) => { const r = el?.getBoundingClientRect(), most = document.documentElement.scrollHeight - high; return [scrollY, Math.max(0, Math.min(most, el ? scrollY + r.top - Math.max(24, (high - r.height) / 2) : by))]; }, [el, step.scroll, height]);
        const n = Math.round((step.for ?? 0.8) * FPS);
        for (let f = 1; f <= n; f++) { await tab.evaluate((to) => scrollTo({ top: to, behavior: 'instant' }), a + (b - a) * soft(f / n)); await frame(); }
      }
      await meet(false);
    }
    await meet(true);
    writeFileSync(join(dir, 'plate.js'), js(name, plate));
    return `${plate.frames.length} frames, ${(plate.frames.length / FPS).toFixed(1)} seconds, ${plate.images} pictures. Known: ${Object.keys(plate.boxes).join(', ') || 'nothing marked'}.`;
  } finally { await browser.close(); }
}

function clip(file, dir, name) {
  execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=${FPS},scale='min(2560,iw)':-2`, '-q:v', '3', '-start_number', '0', join(dir, '%04d.jpg')]);
  const images = readdirSync(dir).length;
  if (!images) stop(`${file} has no pictures in it.`);
  const size = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(dir, '0000.jpg')], { encoding: 'utf8' }).trim().split(',').map(Number);
  writeFileSync(join(dir, 'plate.js'), js(name, { size, scale: 1, fps: FPS, images, frames: Array.from({ length: images }, (_, i) => i), pointer: [], taps: [], keys: [], boxes: {} }));
  return `${images} frames, ${(images / FPS).toFixed(1)} seconds.`;
}

async function main() {
  const [from, folder] = process.argv.slice(2);
  if (!from || !folder) stop('usage: plate.mjs <plan.json or clip.mov> NEWFOLDER');
  if (!existsSync(from)) stop(`There is no ${from}.`);
  if (existsSync(folder)) stop(`${folder} is already there. Choose a new name.`);
  const out = resolve(folder), name = basename(out);
  mkdirSync(dirname(out), { recursive: true });
  const tmp = mkdtempSync(join(dirname(out), '.plate-'));
  try {
    let plan;
    if (from.endsWith('.json')) try { plan = JSON.parse(readFileSync(from, 'utf8')); } catch (e) { stop(`${from} is not a plan: ${e.message}`); }
    const said = plan ? await page(plan, dirname(resolve(from)), tmp, name) : clip(from, tmp, name);
    renameSync(tmp, out);
    console.log(`${folder}: ${said}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); } // only ever the folder made above
}
main().catch((error) => { console.error(error.plain ? error.message : error.stack); process.exitCode = 1; });
