// Turns a film into a video, one frame at a time, with its sound. Nothing is fetched and nothing is dropped.
import { spawn, execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { compose, decode, wav } from './sound.mjs';

const HELP = `usage: render.mjs film.html NEW.mp4 [--size 1080x1920] [--silent | --audio track.wav [--offset 0]] [--small] [--from 0 --to 90] [--jobs 3]
       render.mjs film.html NEW.jpg --sheet [0,60,239]   a contact sheet: every shot, and both sides of every cut
       render.mjs film.html NEW.png --frame 60           one frame at full size, or several: --frame 60,120 makes NEW-60.png and NEW-120.png`;
const stop = (message) => { throw Object.assign(new Error(message), { plain: true }); };

// Both sides of every cut, and the middle of every shot. A page with no shots gets nine even steps.
function poses({ score, frames }) {
  if (!score) return Array.from({ length: 9 }, (_, i) => Math.round((i * (frames - 1)) / 8));
  const all = score.shots.flatMap(({ start, end }, i) => [i ? start - 1 : 0, start + (i ? 1 : 0), Math.round((start + end) / 2), Math.round(start + (end - start) * 0.8)]);
  return [...new Set([...all, frames - 1])].sort((a, b) => a - b);
}

async function main() {
  // --sheet may stand alone, so give it an empty value when no list follows.
  const args = process.argv.slice(2).flatMap((a, i, all) => (a === '--sheet' && !/^\d/.test(all[i + 1] ?? '') ? ['--sheet', ''] : [a]));
  let parsed;
  const text = { type: 'string' }, flag = { type: 'boolean', default: false };
  try {
    parsed = parseArgs({ args, allowPositionals: true, options: { size: text, seconds: text, audio: text, offset: { ...text, default: '0' }, sheet: text, frame: text, from: text, to: text, silent: flag, small: flag, jobs: { ...text, default: '3' } } });
  } catch (error) { stop(`${error.message}\n${HELP}`); }
  const { positionals: [src, out], values: v } = parsed;
  if (!src || !out) stop(HELP);
  if (!existsSync(src)) stop(`There is no ${src}.`);
  const several = v.frame?.includes(',') ? v.frame.split(',') : null, named = (n) => out.replace(/\.png$/, `-${n}.png`);
  for (const file of several ? several.map(named) : [out]) if (existsSync(file)) stop(`${file} already exists. Choose a new name.`);
  const kind = v.frame !== undefined ? '.png' : v.sheet !== undefined ? '.jpg' : '.mp4';
  if (extname(out) !== kind) stop(`This makes a ${kind} file: ${out}`);
  const right = (size) => { if (!/^\d+x\d+$/.test(size) || !size.split('x').map(Number).every((n) => n >= 100 && n <= 4096 && n % 2 === 0)) stop(`Size is two even numbers from 100 to 4096, such as 1920x1080: ${size}`); return size.split('x').map(Number); };
  let [width, height] = right(v.size ?? '1920x1080'); // a film knows the size it was made for, once it is open
  if (v.audio && !existsSync(v.audio)) stop(`There is no ${v.audio}.`);
  if (v.audio && !execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=index', '-of', 'csv=p=0', resolve(v.audio)], { encoding: 'utf8' }).trim()) stop(`${v.audio} has no sound in it.`);

  mkdirSync(dirname(resolve(out)), { recursive: true });
  const tmp = mkdtempSync(join(dirname(resolve(out)), '.render-')), dest = join(tmp, 'out' + kind);
  const browser = await chromium.launch({ channel: 'chrome', args: [...(/ok\.floor\.js/.test(readFileSync(src, 'utf8')) ? ['--enable-gpu', '--ignore-gpu-blocklist'] : ['--disable-gpu']), '--force-color-profile=srgb', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  let encoder;
  try {
    const errors = [];
    const open = async () => {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', offline: true, serviceWorkers: 'block' });
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('requestfailed', (r) => errors.push(`Could not load ${r.url().slice(0, 150)}`));
      await page.route(/^https?:/, (route) => route.abort());
      await page.goto(pathToFileURL(resolve(src)).href, { timeout: 90000 }); // a busy computer can take a while
      const info = await page.evaluate(async () => {
        await document.fonts.ready;
        if (!globalThis.okStudy?.seek) return null;
        await okStudy.bare?.();
        document.querySelectorAll('.controls, [data-preview-only]').forEach((el) => { el.hidden = true; });
        return { fps: okStudy.fps, frames: okStudy.frames, size: okStudy.size, score: okStudy.score ?? null };
      });
      if (errors.length) stop([...new Set(errors)].join('\n'));
      if (!info) stop(`${src} is not a film. A film is a page made with OK.film, or one that sets okStudy.`);
      if (!v.size && info.size && info.size.join('x') !== `${width}x${height}`) {
        [width, height] = right(info.size.join('x'));
        await page.setViewportSize({ width, height });
        await page.evaluate(() => okStudy.bare?.()); // lay it out again at the new size, now
      }
      const session = await page.context().newCDPSession(page), clip = { x: 0, y: 0, width, height, scale: 1 };
      const shoot = async (n, format = 'jpeg') => {
        await page.evaluate((n) => okStudy.seek(n), n);
        const { data } = await session.send('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality: 97 } : {}), clip, optimizeForSpeed: true });
        if (errors.length) stop(`Frame ${n}: ${errors[0]}`);
        return Buffer.from(data, 'base64');
      };
      return { info, shoot };
    };
    const first = await open(), { info } = first;
    if (info.fps !== 30 || !Number.isInteger(info.frames) || info.frames < 1) stop('A film runs at 30 frames a second and has a whole number of frames.');
    const whole = v.seconds ? Math.round(Number(v.seconds) * 30) : info.frames; // --seconds stretches a loop to a length
    if (!(whole > 0)) stop(`Check --seconds: ${v.seconds}`);
    const at = (n) => Math.floor((n * info.frames) / whole);
    const within = (n, name) => { n = Number(n); if (!Number.isInteger(n) || n < 0 || n > whole) stop(`${name} is a frame from 0 to ${whole}: ${n}`); return n; };

    if (several) {
      for (const n of several) writeFileSync(join(tmp, `${n}.png`), await first.shoot(at(Math.min(whole - 1, within(n, '--frame'))), 'png'));
      for (const n of several) { copyFileSync(join(tmp, `${n}.png`), named(n)); console.log(named(n)); }
      return;
    }
    if (kind === '.png') writeFileSync(dest, await first.shoot(at(Math.min(whole - 1, within(v.frame, '--frame'))), 'png'));
    else {
      const [from, to] = [within(v.from ?? 0, '--from'), within(v.to ?? whole, '--to')];
      if (from >= to) stop(`There are no frames from ${from} to ${to}. The film has ${whole}.`);
      const sheet = kind === '.jpg' && (v.sheet ? v.sheet.split(',').map((n) => Math.min(whole - 1, within(n, '--sheet'))) : poses(info));
      const wanted = sheet || Array.from({ length: to - from }, (_, i) => from + i);
      const options = ['-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', 'pipe:0'];
      if (sheet) {
        const columns = height > width ? Math.min(8, sheet.length) : Math.min(4, sheet.length);
        options.push('-vf', `scale=${height > width ? 270 : 480}:-2,tile=${columns}x${Math.ceil(sheet.length / columns)}:padding=6:color=0x808080`, '-frames:v', '1', '-q:v', '2');
      } else {
        const seconds = wanted.length / 30;
        let track = v.audio && resolve(v.audio), offset = Number(v.offset);
        if (!(offset >= 0)) stop(`Check --offset: ${v.offset}`);
        if (!v.silent && info.score && info.score.sound !== false) { // the film's own sounds go over a supplied track
          const given = track && decode(track, offset, info.frames / 30);
          track = join(tmp, 'sound.wav');
          wav(track, compose(info.score, given));
          offset = 0;
        }
        offset += from / 30;
        if (track) options.push('-ss', String(offset), '-i', track, '-map', '0:v', '-map', '1:a:0', '-af', `apad${v.audio ? `,afade=t=out:st=${Math.max(0, seconds - 0.25)}:d=0.25` : ''}`, '-c:a', 'aac', '-b:a', '256k');
        // Colours are written the way players expect them, and marked, so a brand's yellow stays that yellow.
        options.push('-t', String(seconds), '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
          '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
          '-c:v', 'libx264', '-preset', 'fast', '-crf', v.small ? '27' : '18', '-tune', 'animation', '-movflags', '+faststart');
      }
      encoder = spawn('ffmpeg', [...options, dest], { stdio: ['pipe', 'ignore', 'pipe'] });
      let said = '';
      encoder.stderr.on('data', (d) => { said += d; });
      encoder.stdin.on('error', () => {});
      const done = once(encoder, 'close');
      // A few pages share the work. Frames are handed over in order whoever finishes first.
      const jobs = Math.max(1, Math.min(6, Number(v.jobs) || 1, Math.ceil(wanted.length / 12)));
      const pages = [first, ...(await Promise.all(Array.from({ length: jobs - 1 }, open)))];
      const ready = new Map();
      let [next, written, writing] = [0, 0, Promise.resolve()];
      const hand = () => { while (ready.has(written)) { const image = ready.get(written); ready.delete(written++); writing = writing.then(() => encoder.stdin.write(image) || Promise.race([once(encoder.stdin, 'drain'), done])); } return writing; };
      await Promise.all(pages.map(async ({ shoot }) => {
        while (next < wanted.length) { const i = next++; ready.set(i, await shoot(at(wanted[i]))); await hand(); }
      }));
      await writing;
      encoder.stdin.end();
      if ((await done)[0] !== 0) stop(`ffmpeg stopped: ${said.trim()}`);
      if (!sheet) {
        const streams = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', dest])).streams, video = streams.find((s) => s.codec_type === 'video');
        if (Number(video.nb_frames) !== wanted.length || video.width !== width || video.height !== height) stop(`The video came out as ${video.nb_frames} frames of ${video.width}x${video.height}, not ${wanted.length} of ${width}x${height}.`);
      } else {
        const name = (n) => info.score?.shots.find((s) => n < s.end)?.name ?? '';
        console.log(sheet.map((n) => `${n} ${name(n)}`.trim()).join(', '));
      }
    }
    copyFileSync(dest, out);
    console.log(out);
  } finally {
    if (encoder?.exitCode === null) encoder.kill();
    await browser.close();
    rmSync(tmp, { recursive: true, force: true }); // only ever the folder made above
  }
}
main().catch((error) => {
  console.error(error.plain ? error.message : error.stack);
  process.exitCode = 1;
});
