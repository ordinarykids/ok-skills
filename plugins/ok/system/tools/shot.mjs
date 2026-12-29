// Screenshots a page, and fails if it logs an error or asks for anything off this machine.
import { existsSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: '.' },
    widths: { type: 'string', default: '1440,390' },
    size: { type: 'string' },
    reduced: { type: 'boolean', default: false },
    do: { type: 'string', multiple: true, default: [] },
    frames: { type: 'string' },
    at: { type: 'string' },
  },
});
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};

const [file] = positionals;
if (!file) fail('usage: shot.mjs <file.html or http://localhost…> [--out dir] [--widths 1440,390] [--size WxH,WxH] [--reduced] [--do "javascript"]... [--frames 0,60,120] [--at 0,1.5,3]', 2);
const served = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(file); // an app running on this machine
if (!served && !existsSync(file)) fail('no such file: ' + file + (/^https?:/.test(file) ? '. Only pages on this machine, http://localhost, can be shot.' : ''));
const home = served ? new URL(file).origin : null;

const { chromium } = await import('playwright-core').catch(() =>
  fail('playwright-core is not installed. Run npm install in the ok package folder.'),
);
const views = values.size
  ? values.size.split(',').map((size) => size.split('x').map(Number))
  : values.widths.split(',').map((w) => [Number(w), Number(w) < 600 ? 844 : 900]);
if (views.some((view) => view.length !== 2 || view.some((n) => !(Number.isInteger(n) && n > 0)))) fail('sizes must be whole numbers, like 1440,390 or 1080x1350', 2);
const frames = values.frames?.split(',').map(Number);
if (frames?.some((n) => !Number.isInteger(n))) fail('frames must be whole numbers, like 0,60,120', 2);

const moments = values.at?.split(',').map(Number);
if (moments?.some((n) => !(n >= 0 && n <= 60))) fail('--at takes seconds after the page has opened, up to 60, like 0,1.5,3', 2);

mkdirSync(values.out, { recursive: true });
const name = served ? new URL(file).pathname.replace(/^\/|\/$/g, '').replaceAll('/', '-') || 'home' : basename(file).replace(/\.html?$/, '');
const problems = new Set();
const browser = await chromium.launch({ channel: 'chrome', args: moments ? ['--enable-gpu', '--ignore-gpu-blocklist'] : [] });
// The frames of a study side by side, three across, on one picture.
async function sheet(context, page, width, height, label) {
  if (!(await page.evaluate(() => typeof window.okStudy?.seek === 'function'))) return void problems.add(`${label}: --frames needs a motion study, a page with window.okStudy, whose frames are numbered. For a page that moves by itself, such as one with a floor, use --at with seconds: --at 0,1.5,3`);
  await page.evaluate(() => okStudy.bare?.());
  const shots = [];
  for (const n of frames) {
    await page.evaluate((frame) => okStudy.seek(frame), n);
    shots.push((await page.screenshot()).toString('base64'));
  }
  await together(context, shots, width, height, `${label}-frames`);
}
// What a page does by itself, at these seconds after it opened.
async function moving(context, page, width, height, label) {
  const shots = [], began = Date.now();
  for (const s of moments.toSorted((a, b) => a - b)) {
    await page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - began)));
    shots.push((await page.screenshot()).toString('base64'));
  }
  await together(context, shots, width, height, `${label}-at`);
}
async function together(context, shots, width, height, label) {
  const across = Math.min(3, shots.length), each = Math.min(width, 640);
  const board = await context.newPage();
  await board.setViewportSize({ width: across * each, height: Math.ceil(shots.length / across) * Math.round((each * height) / width) });
  await board.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${across},1fr)}img{display:block;width:100%}</style>` + shots.map((data) => `<img src="data:image/png;base64,${data}">`).join(''));
  const path = join(values.out, `${name}-${label}.png`);
  await board.screenshot({ path });
  console.log(path);
}
await Promise.all(views.map(async ([width, height]) => {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: values.reduced ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  if (!served) await context.setOffline(true);
  await context.route(/^https?:/, (route) => (home && new URL(route.request().url()).origin === home ? route.continue() : route.abort()));
  page.on('console', (m) => m.type() === 'error' && problems.add(`${width}: console error: ${m.text()}`));
  page.on('pageerror', (e) => problems.add(`${width}: page error: ${e.message}`));
  page.on('request', (r) => /^(file|data|blob|about):/.test(r.url()) || (home && new URL(r.url()).origin === home) || problems.add(`${width}: network request: ${r.url()}`));
  await page.goto(served ? file : pathToFileURL(resolve(file)).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (!values.size && !moments) {
    // Pass everything through the window so scroll-triggered entrances have played.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
        scrollTo(0, y);
        await new Promise((done) => setTimeout(done, 60));
      }
      scrollTo(0, 0);
    });
  }
  const settle = async () => {
    // Counting numbers are not animations the browser knows about, so they get a fixed second.
    await page.waitForTimeout(1000);
    await page.evaluate(async () => {
      const until = performance.now() + 6000;
      const ends = (a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime);
      const moving = () => document.getAnimations().some(ends) || [...document.querySelectorAll('canvas')].some((c) => c.okDots?.travelling);
      while (moving() && performance.now() < until) await new Promise((done) => setTimeout(done, 50));
    });
  };
  const label = values.size ? `${width}x${height}` : width;
  const save = async (state) => {
    const path = join(values.out, `${name}-${label}${state}.png`);
    await page.screenshot({ path, fullPage: !values.size });
    console.log(path);
  };
  if (frames) await sheet(context, page, width, height, label);
  else if (moments) await moving(context, page, width, height, label);
  else {
    await settle();
    const wide = await page.evaluate(() => {
      const all = document.documentElement.scrollWidth, room = document.documentElement.clientWidth;
      if (all <= room + 1) return null;
      const past = [...document.body.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > room + 1 && ![...el.children].some((c) => c.getBoundingClientRect().right > room + 1));
      const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].join('.')}` : '');
      return { all, past: past.slice(0, 3).map(name).join(', ') };
    });
    if (wide && !values.size) problems.add(`${label}: the page is ${wide.all} wide, so it scrolls sideways. Look at ${wide.past || 'its widest part'}`);
    await save('');
    for (const [i, step] of values.do.entries()) {
      try { await page.evaluate(/\bawait\b/.test(step) ? `(async () => { ${step} })()` : step); } catch (error) { problems.add(`${label}: --do ${step}: ${error.message}`); break; }
      await settle();
      await save(`-${i + 1}`);
    }
  }
  await context.close();
}));
await browser.close();
if (problems.size) fail([...problems].join('\n'));
