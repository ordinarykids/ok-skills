// Goes through a deck as the room would see it: writes every slide on one sheet, and names what would trip someone.
//   node review.mjs deck.html [--out sheet.jpg] [--slides 3,4] [--between 5]     --between shows six moments of the change into a slide
//   node review.mjs talk.pptx [--out sheet.jpg] [--slides 3,4]                   every slide of the PowerPoint file, to look at (on a Mac)
import { existsSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { open, sheet } from './lib/open.mjs';

const { values, positionals: [file] } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, slides: { type: 'string' }, between: { type: 'string' } } });
const stop = (message, code = 1) => { console.error(message); process.exit(code); };
if (!file) stop('usage: review.mjs <deck.html, talk.pptx or http://localhost…> [--out sheet.jpg] [--slides 3,4] [--between 5]', 2);
if (!/^http/.test(file) && !existsSync(file)) stop('no such file: ' + file);

if (/\.pptx$/i.test(file)) {
  const [{ drawn }, { chromium }] = await Promise.all([import('./lib/drawn.mjs'), import('playwright-core')]), wanted = values.slides?.split(',').map(Number), out = values.out ?? join(dirname(resolve(file)), `${basename(file, extname(file))}-slides.jpg`);
  let shots; try { shots = drawn(file).filter((_, i) => !wanted || wanted.includes(i + 1)); } catch (error) { stop(error.message); }
  const browser = await chromium.launch({ channel: 'chrome' }); await sheet(await (await browser.newContext()).newPage(), shots, out); await browser.close();
  console.log(`${out}\nThe Mac's own previewer drew these. Look for lines that break badly and words that touch.`);
  process.exit(0);
}

const { page, close, faults, count, deck } = await open(file).catch((error) => stop(error.message));
const problems = new Set(), only = values.slides?.split(',').map(Number), shots = [];
const add = (i, text) => problems.add(`slide ${i + 1}${deck[i].title ? ` (${deck[i].title.replace(/\s+/g, ' ').slice(0, 34)})` : ''}: ${text}`);

if (values.between) {
  const i = +values.between;
  if (!(i > 1 && i <= count)) stop(`--between takes a slide from 2 to ${count}`, 2);
  for (const k of [0.12, 0.28, 0.42, 0.56, 0.72, 0.9]) {
    await page.evaluate(async ([i, k]) => { const d = document.querySelector('.ok-deck').okDeck; d.go(i - 2, { instant: true, step: 'last' }); await d.prepared(); d.go(i - 1); d.hold(k); }, [i, k]);
    await page.waitForTimeout(60);
    shots.push(await page.screenshot({ type: 'jpeg', quality: 90 }));
  }
} else for (let i = 0; i < count; i++) {
  if (only && !only.includes(i + 1)) continue;
  await page.evaluate((i) => document.querySelector('.ok-deck').okDeck.go(i, { instant: true, step: 'last' }), i);
  await page.waitForTimeout(deck[i].page || deck[i].film ? 900 : 90);
  const found = await page.evaluate(() => {
    const d = document.querySelector('.ok-deck').okDeck, el = d.sections[d.now], out = [], s = d.deck.slides[d.now];
    const r = (e) => e.getBoundingClientRect(), short = (e) => `"${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}"`;
    if (s.layout === 'own') { // laid out by hand, so only what cannot be meant: words off the slide, and pictures that are not there
      const own = [...el.querySelectorAll('*')].filter((e) => !e.closest('svg, canvas, .dk-head') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && getComputedStyle(e).visibility !== 'hidden' && r(e).width > 1);
      for (const e of own) { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); if (b.left < 0 || b.right > 1600 || b.top < 0 || b.bottom > 900) out.push(`${short(e)} runs off the slide`); }
      for (const m of el.querySelectorAll('img')) if (!m.naturalWidth) out.push(`the image ${m.getAttribute('src').slice(0, 60)} is not there`);
      return { out, words: 0 };
    }
    const leaf = [...el.querySelectorAll('.dk-head, .dk-sub, .dk-by, .dk-body, .dk-note, .dk-value, dt, dd, h3, .dk-detail, .dk-rows span, .dk-barname, .dk-foot span, .dk-line b, .dk-xs span, th, td')].filter((e) => e.textContent.trim() && !e.closest('.dk-pic'));
    for (const e of el.querySelectorAll('[data-over]')) out.push(`${short(e)} is too long, even at the smallest size it may take. Cut it`);
    // Ink, not the box it is in.
    const ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); const b = [...g.getClientRects()].filter((x) => x.width > 1); return b.length ? { l: Math.min(...b.map((x) => x.left)), t: Math.min(...b.map((x) => x.top)), r: Math.max(...b.map((x) => x.right)), b: Math.max(...b.map((x) => x.bottom)) } : null; };
    const all = leaf.map((e) => { const b = ink(e), f = parseFloat(getComputedStyle(e).fontSize), trim = e.matches('.dk-head, .dk-value, dt') ? f * 0.14 : f * 0.05; return b && { e, l: b.l, r: b.r, t: b.t + trim, b: b.b - trim }; }).filter(Boolean);
    for (const { e, l, r: right, t, b } of all) if (l < 20 || right > 1590 || t < 8 || b > 896) out.push(`${short(e)} runs off the slide`);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) if (!a.e.contains(b.e) && !b.e.contains(a.e) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3) out.push(`${short(a.e)} lies over ${short(b.e)}. Say less in one of them`);
    // A drawing of your own can leave itself out, and then there is nothing to be in the way of.
    const blank = (p) => { const q = r(p), c = document.querySelector('.dk-sheet'), k = c.width / 1600; if (p.querySelector('img, video, iframe, svg, .ok-plate')) return false; const [x, y, w, h] = [q.left, q.top, q.width, q.height].map((v) => Math.round(v * k)); return w > 0 && h > 0 && !c.getContext('2d').getImageData(x, y, w, h).data.some((v, i) => i % 4 === 3 && v > 8); };
    const pics = [...el.querySelectorAll('.dk-pic')].filter((p) => !p.hasAttribute('data-slot') || !blank(p));
    for (const p of pics.filter((p) => !p.matches('.dk-full'))) { const q = r(p); if (q.height < 150 || q.width < 100) out.push('the picture has no room left. Shorten the words, or give it a slide of its own'); for (const a of all) if (Math.min(a.r, q.right) - Math.max(a.l, q.left) > 3 && Math.min(a.b, q.bottom) - Math.max(a.t, q.top) > 6) out.push(`${short(a.e)} lies over the picture`); }
    const block = el.querySelector('.dk-full ~ .dk-block'); if (block && pics.some((p) => p.matches('.dk-full'))) { const q = r(block), hides = Math.round((q.width * q.height) / 14400); if (hides > 40) out.push(`the words cover ${hides}% of the picture. Say less, or give the picture another place`); }
    for (const m of el.querySelectorAll('img')) if (!m.naturalWidth) out.push(`the image ${m.getAttribute('src').slice(0, 60)} is not there`);
    for (const v of el.querySelectorAll('video')) if (v.error || !v.readyState) out.push(`the film ${v.getAttribute('src').slice(0, 60)} does not play`);
    return { out, words: leaf.filter((e) => !e.closest('.dk-foot, table')).reduce((n, e) => n + e.textContent.trim().split(/\s+/).length, 0) };
  });
  for (const text of found.out) add(i, text);
  if (found.words > 75) add(i, `${found.words} words. The room reads it instead of listening. Move some to the notes`);
  if (!String(deck[i].notes ?? '').trim()) add(i, 'no notes. Write what is said, and where any number comes from');
  const said = [deck[i].title, deck[i].body, ...(deck[i].items ?? [])].flat(2).filter((t) => typeof t === 'string').join('\n');
  if (/\S\s*[·•]\s*\S/.test(said)) add(i, 'dots between words. Use a comma, or two lines');
  if (/\p{Emoji_Presentation}/u.test(said)) add(i, 'an emoji');
  if (/(^|\n)[A-Z][A-Z\s]{7,}($|\n)/.test(said)) add(i, 'a line in capitals. Set it in sentence case');
  shots.push(await page.screenshot({ type: 'jpeg', quality: 90 }));
}
if (!only && !values.between) {
  const shape = (s) => s.layout + (s.layout === 'chart' ? ['bars', 'count', 'points'].find((k) => s[k]) : '');
  for (let i = 2; i < count; i++) if (shape(deck[i]) === shape(deck[i - 1]) && shape(deck[i]) === shape(deck[i - 2]) && !['line', 'picture', 'own'].includes(deck[i].layout)) add(i, `the third ${deck[i].layout} in a row. Give the room a change`);
  if (count > 4 && !deck.some((s) => s.draw || s.image || s.film || s.page || s.plate || s.mark || ['chart', 'own'].includes(s.layout) || (s.items ?? []).some((v) => v.image || v.mark || v.film || v.draw))) problems.add('no slide has a picture');
}
const out = values.out ?? join(/^http/.test(file) ? '.' : dirname(resolve(file)), values.between ? `change-${values.between}.jpg` : 'sheet.jpg');
await sheet(page, shots, out);
await close();
for (const fault of faults) problems.add(fault);
console.log(out);
if (problems.size) stop([...problems].join('\n'));
console.log(values.between ? 'Follow one line of the drawing across it.' : 'Nothing to trip over. Now look at it.');
