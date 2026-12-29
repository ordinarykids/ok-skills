// Watches a film through and says what a person would trip over: words gone too soon, a frame with nothing in it,
// a stretch where nothing moves, cuts that nothing carries across, and sound that is missing, clipped or dead.
//   node review.mjs film.html [--size 1080x1920]
// It cannot tell whether the film is any good. That still takes looking.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { RATE, compose, loudness } from './sound.mjs';

const stop = (message) => { throw Object.assign(new Error(message), { plain: true }); };
const STEP = 2; // frames between looks

// Runs in the page. Steps through the whole film and keeps a few numbers for each look.
async function watch(step) {
  const { frames, size: _ } = okStudy, [W, H] = [innerWidth, innerHeight], unit = Math.sqrt(W * H) / 1440, looks = [];
  let last;
  for (let n = 0; n < frames; n += step) {
    await okStudy.seek(n);
    const p = okStudy.picture();
    const seen = p.dots.filter(([x, y, r]) => r > 0.35 && x > 0 && x < W && y > 0 && y < H);
    const going = (p.leaving ?? []).filter(([x, y, r]) => r > 0.35 && x > 0 && x < W && y > 0 && y < H).length;
    let moved = 0, count = 0;
    if (last && last.shot === p.shot && last.dots.length === p.dots.length) for (let i = 0; i < p.dots.length; i += 5) {
      const [a, b] = [last.dots[i], p.dots[i]];
      if (Math.max(a[2], b[2]) < 0.35) continue;
      count++; moved += Math.hypot(a[0] - b[0], a[1] - b[1]) + Math.abs(a[2] - b[2]);
    }
    const said = JSON.stringify(p.words.map((w) => [w.text, w.shown.toFixed(3), w.top.toFixed(1)]));
    const scene = JSON.stringify([p.swell?.r ?? 0, p.screen?.image, p.screen?.scale, p.leaving?.length ?? 0, p.flat?.show]);
    const across = (axis) => { const all = seen.map((d) => d[axis]).sort((a, b) => a - b); return all.length ? all[Math.floor(all.length * 0.95)] - all[Math.floor(all.length * 0.05)] : 0; };
    looks.push({
      n, shot: p.shot, panels: p.panels ?? [], falling: p.falling ?? [], dots: seen.length, going, wide: across(0) / W, high: across(1) / H, screen: Boolean(p.screen || p.media || p.flat), swell: Boolean(p.swell),
      moving: !last || last.shot !== p.shot || p.media || p.flat?.moves || said !== last.said || scene !== last.scene || (count > 0 && moved / count / unit > 0.03 * step),
      words: p.words.map(({ text, say, home, shown, size, left, right, top, bottom, under }) => ({ under, key: `${home} ${say.includes('*') ? text : say}`, text, shown, size, left: left / W, right: right / W, top: top / H, bottom: bottom / H })),
    });
    last = { shot: p.shot, dots: p.dots, said, scene };
  }
  return looks;
}

async function main() {
  let parsed;
  try { parsed = parseArgs({ allowPositionals: true, options: { size: { type: 'string' } } }); } catch (e) { stop(e.message); }
  const { positionals: [src], values: { size } } = parsed;
  if (!src) stop('usage: review.mjs film.html [--size 1080x1920]');
  if (!existsSync(src)) stop(`There is no ${src}.`);
  const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
  try {
    const desk = await browser.newPage(); // for comparing two pictures
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' }), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(resolve(src)).href, { timeout: 90000 });
    const film = await page.evaluate(async () => { await document.fonts.ready; if (!globalThis.okStudy?.picture) return null; okStudy.bare(); return { fps: okStudy.fps, frames: okStudy.frames, size: okStudy.size, score: okStudy.score }; });
    if (errors.length) stop([...new Set(errors)].join('\n'));
    if (!film) stop(`${src} is not a film made with OK.film.`);
    const [width, height] = size ? size.split('x').map(Number) : film.size;
    if (!(width > 0 && height > 0)) stop(`Size is two numbers, such as 1080x1920: ${size}`);
    await page.setViewportSize({ width, height });
    await page.evaluate(() => okStudy.bare()); // lay it out again at the new size, now
    const { fps, frames, score } = film, looks = await page.evaluate(watch, STEP), faults = [];
    const at = (n) => (n / fps).toFixed(1), say = (from, to, message) => faults.push(`  ${to === undefined ? at(from) : `${at(from)}–${at(to)}`} s  ${message}`);

    // Runs of looks where something is true, in frames.
    const runs = (is) => { const all = []; let open; for (const l of [...looks, null]) { if (l && is(l)) open ??= l.n; else if (open !== undefined) { all.push([open, l ? l.n : frames]); open = undefined; } } return all; };

    // Words: long enough to read, inside the edge, and not on top of each other.
    const lines = new Map();
    for (const l of looks) for (const w of l.words) if (w.shown > 0.5) { const e = lines.get(w.key) ?? lines.set(w.key, { ...w, from: l.n, to: l.n }).get(w.key); e.to = l.n + STEP; e.text = w.text; }
    // What is printed on a floor, for as long as it lies flat. It may stay there across a cut.
    const printed = new Map();
    for (const l of looks) for (const { text, still } of l.panels) if (text && still) { const e = printed.get(text) ?? printed.set(text, { text, from: l.n, all: 0, shots: new Set() }).get(text); e.all += STEP; e.shots.add(l.shot); }
    for (const { text, from, all } of printed.values()) { const needs = 0.4 + 0.28 * text.trim().split(/\s+/).length, has = all / fps; if (has < needs - 0.05) say(from, undefined, `"${text}" is up for ${has.toFixed(1)} s and needs ${needs.toFixed(1)}. Leave the panel lying flat for longer, or say less.`); }
    if (looks.at(-1).panels.some((p) => !p.still)) say(frames - 1, undefined, `The film ends while "${looks.at(-1).panels.find((p) => !p.still).name}" is still turning. Start it sooner, or make the shot longer.`);
    if (looks.at(-1).falling.length) say(frames - 1, undefined, `The film ends while "${looks.at(-1).falling[0]}" is still moving. Drop it sooner, or make the shot longer.`);
    for (const { text, from, to } of lines.values()) {
      const needs = 0.4 + 0.28 * text.trim().split(/\s+/).length, has = (to - from) / fps;
      if (has < needs - 0.05) say(from, undefined, `"${text}" is up for ${has.toFixed(1)} s and needs ${needs.toFixed(1)}. Hold it longer, or say less.`);
    }
    // Something with weight that lies over words, or passes over them slowly.
    for (const key of lines.keys()) for (const [a, b] of runs((l) => l.words.some((w) => w.key === key && w.shown > 0.9 && w.under))) if (b - a > 0.35 * fps) { const w = looks.find((l) => l.n === a).words.find((w) => w.key === key); say(a, b, `"${w.text}" is under "${w.under}". Move one of them, or drop it somewhere else.`); }
    const odd = new Set();
    for (const l of looks) for (const [i, w] of l.words.entries()) {
      if (w.shown < 0.95) continue;
      if (Math.min(w.left, 1 - w.right, w.top, 1 - w.bottom) < 0.03 && !odd.has(w.key)) { odd.add(w.key); say(l.n, undefined, `"${w.text}" is too near the edge.`); }
      for (const o of l.words.slice(i + 1)) if (o.shown > 0.95 && w.left < o.right && o.left < w.right && w.top < o.bottom - 0.005 && o.top < w.bottom - 0.005 && !odd.has(w.key + o.key)) { odd.add(w.key + o.key); say(l.n, undefined, `"${w.text}" and "${o.text}" are on top of each other.`); }
    }
    const shoot = async (n) => { await page.evaluate((n) => okStudy.seek(n), n); return page.screenshot(); };
    const differs = async (a, b) => !a.equals(b) && desk.evaluate(async (pair) => {
      const [p, q] = await Promise.all(pair.map(async (png) => { const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), pen = new OffscreenCanvas(img.width, img.height).getContext('2d'); pen.drawImage(img, 0, 0); return pen.getImageData(0, 0, img.width, img.height).data; }));
      let far = 0;
      for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > 24) far++;
      return far > 30; // a pixel or two may round differently
    }, [a, b].map((png) => png.toString('base64')));
    // How much of a frame is anything but its ground.
    const drawn = async (png) => desk.evaluate(async (png) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), pen = new OffscreenCanvas(img.width, img.height).getContext('2d'); pen.drawImage(img, 0, 0);
      const p = pen.getImageData(0, 0, img.width, img.height).data; let far = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - p[0]) + Math.abs(p[i + 1] - p[1]) + Math.abs(p[i + 2] - p[2]) > 60) far++;
      return far / (p.length / 4);
    }, png.toString('base64'));
    // What a shot draws for itself leaves nothing to count, so those shots are looked at.
    for (const { start, end } of score.shots.filter((s) => s.own)) {
      const EVERY = 12, here = looks.filter((l) => l.n >= start && l.n < end);
      let before;
      for (let n = start; n < end; n += EVERY) {
        const png = await shoot(n), full = await drawn(png) > 0.001;
        for (const l of here) if (l.n >= n && l.n < n + EVERY) l.screen ||= full;
        if (before && await differs(before, png)) for (const l of here) if (l.n >= n - EVERY && l.n < n) l.moving = true;
        before = png;
      }
    }

    // Pictures.
    const bare = (l) => l.dots + l.going < 5 && !l.screen && !l.swell && !l.words.some((w) => w.shown > 0.3);
    for (const [a, b] of runs(bare)) if (b - a >= 0.4 * fps) say(a, b, 'There is nothing to see.');
    for (const [a, b] of runs((l) => !l.moving && !bare(l))) if (b - a > 2.2 * fps) say(a, b, 'Nothing moves. Cut it shorter, or let the camera drift.');
    for (const { name, start, end } of score.shots) {
      const here = looks.filter((l) => l.n >= start && l.n < end);
      if (here.length && here.every((l) => !l.screen && l.dots > 4 && l.wide < 0.08 && l.high < 0.08 && !l.words.some((w) => /xl|^l$|^m$|fill/.test(w.size)))) say(start, end, `${name} is too small to make out on a phone.`);
    }
    const cuts = score.shots.slice(1), hard = cuts.filter((s, i) => s.cut === 'hard' && s.ground === score.shots[i].ground && !(s.form && score.shots[i].form) && !(s.flat && score.shots[i].flat) && !(s.own && score.shots[i].own) && !s.type && !score.shots[i].type); // to and from type alone, a hard cut is the point
    if (hard.length > 1 && hard.length > cuts.length * 0.4) say(hard[0].start, undefined, `${hard.length} of ${cuts.length} cuts are a hard cut with nothing carried across. Give both sides a form or a flat drawing, or change the ground.`);
    if (await drawn(await shoot(0)) < 0.001) say(0, undefined, 'The first frame is empty, and it is the picture people see before they press play. Have something there at once: draw: 0, or words with in: 0 and by: \'cut\'.');
    // The same frame, whichever way it is reached.
    for (const k of [0.21, 0.55, 0.83]) {
      const n = Math.round(k * frames), once = await shoot(n);
      await shoot(frames - 1); await shoot(0);
      if (await differs(once, await shoot(n))) say(n, undefined, 'This frame is different when it is reached another way. Work it out from the frame number alone: no Math.random, no Date, nothing remembered.');
    }
    // Sound.
    let heard = 'no sound';
    if (score.sound === false || !score.sound) faults.push('  It has no sound. Leave `sound` out of the film for a score that follows the cuts, unless silence was asked for.');
    else {
      const pair = compose(score), loud = loudness(pair), WINDOW = RATE / 10, quiet = [];
      let top = 0;
      for (let i = 0; i < pair[0].length; i += WINDOW) { let sum = 0; for (let j = i; j < Math.min(pair[0].length, i + WINDOW); j++) { sum += pair[0][j] ** 2; top = Math.max(top, Math.abs(pair[0][j]), Math.abs(pair[1][j])); } quiet.push(Math.sqrt(sum / WINDOW) < 0.0006); }
      heard = `${loud.toFixed(1)} LUFS, top ${(20 * Math.log10(top)).toFixed(1)} dB`;
      let open;
      [...quiet, false].forEach((q, i) => { if (q) open ??= i; else if (open !== undefined) { if (i - open > 15 && i < quiet.length) say(open * 0.1 * fps, i * 0.1 * fps, 'The sound stops.'); open = undefined; } });
      if (top > 0.99) faults.push('  The sound clips. Lower the level of the loudest cue.');
    }

    console.log(`${(frames / fps).toFixed(1)} seconds, ${score.shots.length} shots, ${width}x${height}, ${heard}\n`);
    for (const [i, { name, start, end, cut }] of score.shots.entries()) {
      const words = [...[...lines.values()].filter((w) => w.key.startsWith(`${i} `)), ...[...printed.values()].filter((w) => w.shots.has(name))].map((w) => w.text).join(' / ');
      console.log(`  ${at(start).padStart(5)}  ${name.padEnd(20)} ${(cut ?? 'opens').padEnd(8)} ${at(end - start)} s  ${words}`);
    }
    console.log(faults.length ? `\nLook again:\n${faults.join('\n')}` : '\nNothing to trip over. Now look at it: render.mjs --sheet.');
    process.exitCode = faults.length ? 1 : 0;
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error.plain ? error.message : error.stack); process.exitCode = 1; });
