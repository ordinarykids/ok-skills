// A deck as a video: the same slides, words and changes, played by a clock that is stepped one frame at a time.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..'), tool = join(root, 'skills/presentation/export.mjs');
const node = (...args) => spawnSync(process.execPath, args.map(String), { encoding: 'utf8' });
const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file])).streams;
const pixel = (file, x, y, frame = 0) => [...execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `select=eq(n\\,${frame}),scale=in_range=auto:out_range=pc,format=rgb24,crop=1:1:${x}:${y}`, '-frames:v', '1', '-f', 'rawvideo', '-'])];
const near = (got, want, by = 6) => assert.ok(got.every((c, i) => Math.abs(c - want[i]) <= by), `${got} is not ${want}`);
const BLUE = [0x27, 0x6e, 0xf1], WHITE = [255, 255, 255];

function deck(slides, more = {}) {
  const at = join(mkdtempSync(join(tmpdir(), 'ok-deck-film-')), 'd');
  const said = node(join(root, 'system/tools/new.mjs'), 'deck', at, '--look', 'plain'); assert.equal(said.status, 0, said.stderr);
  writeFileSync(join(at, 'deck.js'), 'globalThis.deck = ' + JSON.stringify({ name: 'Two things', template: 'pitch', slides: slides.map((s) => ({ notes: 'said', ...s })), ...more }));
  return at;
}
const video = (at, name, ...more) => { const said = node(tool, 'video', join(at, 'deck.html'), join(at, name), ...more); assert.equal(said.status, 0, said.stderr); return { file: join(at, name), said: said.stdout }; };
const two = [{ layout: 'line', title: 'One', stay: 2 }, { layout: 'line', title: 'Two', ground: 'accent', stay: 2 }];

test('a deck becomes a video of the same slides: full size, H.264, with sound, and as long as its slides stay', () => {
  const at = deck(two), before = readdirSync(at).sort(), { file, said } = video(at, 'talk.mp4');
  const [picture, sound] = ['video', 'audio'].map((type) => probe(file).find((s) => s.codec_type === type));
  assert.deepEqual([picture.codec_name, picture.width, picture.height, picture.nb_frames, picture.r_frame_rate], ['h264', 1920, 1080, '120', '30/1']);
  assert.equal(sound.codec_name, 'aac');
  near(pixel(file, 1900, 1060, 30), WHITE); near(pixel(file, 1900, 1060, 119), BLUE);
  assert.match(said, /0:02 +2 s +Two/, 'it says when each slide begins');
  assert.deepEqual(readdirSync(at).sort(), [...before, 'talk.mp4'].sort(), 'nothing else is left in the folder');
});

test('the change between two slides is in the video, part way across', () => {
  const at = deck([two[0], { ...two[1], turn: 'edge' }]), { file } = video(at, 'talk.mp4', '--silent', '--size', '640x360');
  const row = [20, 620].map((x) => pixel(file, x, 340, 60 + 13).join());
  assert.notEqual(row[0], row[1], 'the edge is not in the frame');
  assert.equal(probe(file).length, 1);
});

test('a frame is the same however it is reached', () => {
  const at = deck([{ layout: 'number', value: '486', title: 'umbrellas', stay: 2 }, { layout: 'line', title: 'And a drawing', draw: 'lens', stay: 3 }]);
  video(at, 'a.png', '--frame', '10,70,95', '--size', '640x360'); video(at, 'b.png', '--frame', '95', '--size', '640x360'); video(at, 'c.png', '--frame', '10', '--size', '640x360');
  assert.ok(readFileSync(join(at, 'a-95.png')).equals(readFileSync(join(at, 'b.png')))); assert.ok(readFileSync(join(at, 'a-10.png')).equals(readFileSync(join(at, 'c.png'))));
  assert.ok(!readFileSync(join(at, 'a-70.png')).equals(readFileSync(join(at, 'a-95.png'))), 'nothing moves');
});

test('the first frame already says something', () => {
  const at = deck([{ layout: 'line', title: 'Hello there', stay: 2 }]); video(at, 'a.png', '--frame', '0', '--size', '640x360');
  const dark = execFileSync('ffmpeg', ['-v', 'error', '-i', join(at, 'a.png'), '-vf', 'format=gray', '-f', 'rawvideo', '-']).filter((v) => v < 80).length;
  assert.ok(dark > 2000, `${dark} dark pixels`);
  const drawn = deck([{ layout: 'title', title: 'Hello', draw: 'lens', stay: 2 }]); video(drawn, 'a.png', '--frame', '0,59', '--size', '640x360');
  const ink = (n) => execFileSync('ffmpeg', ['-v', 'error', '-i', join(drawn, `a-${n}.png`), '-vf', 'crop=600:150:20:160,format=gray', '-f', 'rawvideo', '-']).filter((v) => v < 160).length;
  assert.ok(ink(0) > ink(59) * 0.4, `the drawing is not there yet: ${ink(0)} of ${ink(59)}`);
});

test('nothing outstays its welcome, and a number is listed with its number', () => {
  const at = deck([{ layout: 'number', value: '4 days', title: 'for every letter' }, { layout: 'rows', title: 'All of it', items: Array.from({ length: 6 }, (_, i) => [`Row ${i}`, 'with a good many words beside it to be read by someone who is in no hurry']) }]), { said } = video(at, 'a.jpg', '--sheet');
  assert.match(said, /0:00 +[\d.]+ s +4 days for every letter/); const [m, s] = said.match(/(\d+):(\d\d) +end/).slice(1).map(Number); assert.ok(m * 60 + s <= 17, said);
});

test('a slide that turns over in panels, and one with a live page, are in the video too', () => {
  const at = deck([{ layout: 'line', title: 'One', stay: 2 }, { layout: 'line', title: 'Two', ground: 'inverse', turn: 'flip', stay: 5 }, { layout: 'show', title: 'Live', page: 'live.html', stay: 3 }]);
  writeFileSync(join(at, 'live.html'), '<!doctype html><title>x</title><body style="margin:0;background:#0c0">');
  assert.equal(node(join(root, 'system/tools/new.mjs'), 'floor', at).status, 0);
  video(at, 'a.png', '--frame', '50,68,200,290', '--size', '640x360');
  const grey = (n) => execFileSync('ffmpeg', ['-v', 'error', '-i', join(at, `a-${n}.png`), '-vf', 'scale=1:1:flags=area,format=gray', '-f', 'rawvideo', '-'])[0];
  assert.ok(grey(50) > 200 && grey(200) < 60, `${grey(50)} ${grey(200)}`); assert.ok(grey(68) > grey(200) + 15 && grey(68) < grey(50) - 15, `no panel is turning: ${grey(68)}`);
  const green = pixel(join(at, 'a-290.png'), 400, 200); assert.ok(green[1] > 180 && green[0] < 60, `${green}`);
});

test('steps come one at a time, inside the time the slide has', () => {
  const at = deck([{ layout: 'rows', title: 'Three', build: true, items: [['a', 'x'], ['b', 'x'], ['c', 'x']], stay: 6 }]), { said } = video(at, 's.png', '--frame', '10,170', '--size', '640x360');
  assert.ok(!readFileSync(join(at, 's-10.png')).equals(readFileSync(join(at, 's-170.png')))); assert.match(said, /0:06/);
});

test('a film on a slide plays in step, and the slide waits for it to end', () => {
  const at = deck([{ layout: 'line', title: 'First', stay: 2 }, { layout: 'picture', title: 'Clip', film: 'clip.mp4', alt: 'Red, then green' }]);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=320x180:r=30:d=3', '-f', 'lavfi', '-i', 'color=lime:s=320x180:r=30:d=3', '-filter_complex', '[0][1]concat=n=2', '-pix_fmt', 'yuv420p', join(at, 'clip.mp4')]);
  const { file } = video(at, 'talk.mp4', '--silent', '--size', '640x360'), frames = Number(probe(file)[0].nb_frames);
  assert.ok(frames >= 60 + 180, `${frames} frames`);
  const [r, g] = pixel(file, 400, 100, 60 + 60); assert.ok(r > 200 && g < 60, `${r} ${g}`);
  const [r2, g2] = pixel(file, 400, 100, 60 + 130); assert.ok(g2 > 200 && r2 < 60, `${r2} ${g2}`);
});

test('a slide with more to read stays longer, and the whole can be made to fit a length', () => {
  const words = [{ layout: 'line', title: 'Short' }, { layout: 'text', title: 'Long', body: 'There is a good deal more to read on this slide than there is on the other one, so it has to stay for longer.' }];
  const starts = (said) => said.split('\n').map((l) => l.match(/^(\d+):(\d\d)/)).filter(Boolean).map((m) => m[1] * 60 + +m[2]);
  const at = deck(words), [, second, end] = starts(video(at, 'a.jpg', '--sheet').said); assert.ok(end - second > second, `${second} ${end}`);
  const { file } = video(at, 'b.mp4', '--seconds', 20, '--silent', '--size', '320x180'); assert.equal(probe(file)[0].nb_frames, '600');
  const short = node(tool, 'video', join(at, 'deck.html'), join(at, 'c.mp4'), '--seconds', 1); assert.equal(short.status, 1); assert.match(short.stderr, /at least \d+ seconds/);
});

test('it says which slides go by before they can be read, and how long each stays', () => {
  const at = deck([{ layout: 'line', title: 'Short', stay: 3 }, { layout: 'text', title: 'Long', body: 'word '.repeat(60).trim() }, { layout: 'text', title: 'Hurried', body: 'word '.repeat(20).trim(), stay: 3 }]);
  const said = node(tool, 'video', join(at, 'deck.html'), '--sheet'); assert.equal(said.status, 0, said.stderr);
  assert.match(said.stdout, /0:00 +3 s +Short\n/); assert.match(said.stdout, /0:03 +11 s +Long +61 words need about 19 s/); assert.match(said.stdout, /3 s +Hurried +21 words need about 7 s/);
  assert.ok(existsSync(join(at, 'video.jpg')));
  const again = node(tool, 'video', join(at, 'deck.html'), '--sheet'); assert.equal(again.status, 0, 'the sheet is there to be made again: ' + again.stderr);
  writeFileSync(join(at, 'mine.jpg'), 'mine'); const kept = node(tool, 'video', join(at, 'deck.html'), join(at, 'mine.jpg'), '--sheet'); assert.equal(kept.status, 1); assert.equal(readFileSync(join(at, 'mine.jpg'), 'utf8'), 'mine');
});

test('it says what is wrong before it starts', () => {
  const at = deck(two), say = (...more) => node(tool, 'video', join(at, 'deck.html'), ...more).stderr;
  assert.match(say(join(at, 'a.mp4'), '--size', '1080x1920'), /16 by 9.*sizzle/s);
  assert.match(say(join(at, 'a.mov')), /\.mp4/);
  writeFileSync(join(at, 'here.mp4'), ''); assert.match(say(join(at, 'here.mp4')), /already exists/);
  assert.match(node(tool, 'video').stderr, /usage/);
  assert.deepEqual(readdirSync(at).filter((f) => f.startsWith('.')), []);
});

test('everything at once: a file that plays, a Next.js app, slides and a video, in one new folder', () => {
  const at = deck(two), out = join(at, 'out'), said = node(tool, 'all', join(at, 'deck.html'), out, '--size', '320x180');
  assert.equal(said.status, 0, said.stderr);
  assert.deepEqual(readdirSync(out).sort(), ['nextjs', 'two-things.html', 'two-things.mp4', 'two-things.pptx']);
  assert.ok(existsSync(join(out, 'nextjs/app/deck.js'))); assert.equal(probe(join(out, 'two-things.mp4'))[0].width, 320);
  assert.match(node(tool, 'all', join(at, 'deck.html'), out).stderr, /has something in it/);
});
