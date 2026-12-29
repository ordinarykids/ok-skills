import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tool = new URL('../skills/sizzle/render.mjs', import.meta.url).pathname;
const film = new URL('./fixtures/film.html', import.meta.url).pathname;
const fresh = () => mkdtempSync(join(tmpdir(), 'ok-render-'));
const run = (...args) => spawnSync('node', [tool, ...args.map(String)], { encoding: 'utf8' });
const ok = (...args) => { const r = run(...args); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file])).streams;
const pixel = (file, x, y, frame = 0) => [...execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `select=eq(n\\,${frame}),scale=in_range=auto:out_range=pc,format=rgb24,crop=1:1:${x}:${y}`, '-frames:v', '1', '-f', 'rawvideo', '-'])];

test('a film comes out whole: every frame, the size asked for, H.264 and AAC, and its own sound', () => {
  const out = join(fresh(), 'a.mp4');
  ok(film, out, '--size', '640x360');
  const [video, audio] = ['video', 'audio'].map((type) => probe(out).find((s) => s.codec_type === type));
  assert.deepEqual([video.codec_name, video.width, video.height, video.nb_frames, video.r_frame_rate], ['h264', 640, 360, '240', '30/1']);
  assert.equal(audio.codec_name, 'aac');
  assert.ok(Math.abs(audio.duration - 8) < 0.05);
  const loud = spawnSync('ffmpeg', ['-hide_banner', '-i', out, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  assert.ok(Number(loud.match(/mean_volume: (-?[\d.]+)/)[1]) > -35, 'it is silent');
});

test('colours are marked and come back as they were', () => {
  const out = join(fresh(), 'a.mp4');
  ok(film, out, '--size', '640x360', '--from', 215, '--to', 220);
  const [video] = probe(out);
  assert.deepEqual([video.pix_fmt, video.color_range, video.color_space, video.color_primaries, video.nb_frames], ['yuv420p', 'tv', 'bt709', 'bt709', '5']);
  const got = pixel(out, 630, 10), want = [0xe3, 0xfe, 0x50]; // the accent of Ink fills the last shot
  assert.ok(got.every((c, i) => Math.abs(c - want[i]) <= 4), `${got} is not ${want}`);
});

test('any size comes out whole, narrow ones too', async () => {
  for (const size of ['270x480', '360x360']) {
    const out = join(fresh(), 'a.mp4');
    ok(film, out, '--size', size, '--from', 0, '--to', 3);
    assert.equal(probe(out).map((s) => `${s.width}x${s.height}`)[0], size);
  }
});

test('--silent leaves the sound out, and a given track replaces it', () => {
  const dir = fresh(), quiet = join(dir, 'q.mp4'), given = join(dir, 'g.mp4'), track = join(dir, 't.wav');
  ok(film, quiet, '--size', '320x180', '--silent', '--to', 10);
  assert.equal(probe(quiet).length, 1);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=440:duration=1', track]);
  ok(film, given, '--size', '320x180', '--audio', track, '--to', 60);
  assert.equal(probe(given).find((s) => s.codec_type === 'audio').codec_name, 'aac');
});

test('a given track stays in step when only part of the film is made', () => {
  const dir = fresh(), track = join(dir, 't.wav'), part = join(dir, 'p.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=440:duration=8', '-af', "volume='if(lt(t,4),0,1)':eval=frame", track]); // silent for 4 seconds
  const heard = (from, to) => { const file = join(dir, `${from}.mp4`); ok(film, file, '--size', '320x180', '--audio', track, '--from', from, '--to', to); return Number(spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'bandpass=f=440:w=20,volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/mean_volume: (-?[\d.]+)/)[1]); };
  assert.ok(heard(150, 165) > heard(90, 105) + 20);
});

test('one frame at full size, and a sheet of every shot with both sides of each cut', () => {
  const dir = fresh();
  ok(film, join(dir, 'f.png'), '--frame', 40, '--size', '640x360');
  assert.equal(probe(join(dir, 'f.png')).map((s) => `${s.width}x${s.height}`)[0], '640x360');
  const said = ok(film, join(dir, 's.jpg'), '--sheet', '--size', '640x360');
  assert.match(said, /moon.*hoop.*sea.*end/s);
  assert.ok(probe(join(dir, 's.jpg'))[0].height > 400);
});

test('several frames at full size come out in one go', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ok-render-')), out = join(dir, 'try.png');
  const r = spawnSync('node', ['skills/sizzle/render.mjs', 'test/fixtures/film.html', out, '--frame', '5,40', '--size', '320x180'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readdirSync(dir).sort(), ['try-40.png', 'try-5.png']);
  assert.match(r.stdout, /try-5\.png/);
});

test('it says what is wrong, and leaves nothing behind', () => {
  const dir = fresh();
  writeFileSync(join(dir, 'plain.html'), '<p>Hello</p>');
  const plain = run(join(dir, 'plain.html'), join(dir, 'a.mp4'));
  assert.notEqual(plain.status, 0);
  assert.match(plain.stderr, /not a film/);
  assert.doesNotMatch(plain.stderr, /at .*\.mjs/); // no stack
  assert.match(run(film, join(dir, 'a.mp4'), '--size', '641x360').stderr, /even/);
  assert.match(run(film, join(dir, 'a.mov')).stderr, /\.mp4/);
  assert.match(run(film, join(dir, 'a.mp4'), '--from', 900).stderr, /240/);
  assert.deepEqual(readdirSync(dir), ['plain.html']);
  assert.ok(!existsSync(join(dir, 'a.mp4')));
});

test('a film made upright comes out upright unless told otherwise', () => {
  const dir = fresh(), src = join(dir, 'film.html'), system = new URL('../system/', import.meta.url).href;
  writeFileSync(src, `<!doctype html><html lang="en" data-look="paper"><meta charset="utf-8"><title>F</title>${['dist/ok.tokens', 'css/ok', 'css/ok.film'].map((f) => `<link rel="stylesheet" href="${system}${f}.css">`).join('')}${['dots', 'forms', 'motion', 'film'].map((f) => `<script src="${system}js/ok.${f}.js"></script>`).join('')}<body><script>OK.film({ size: [360, 640], shots: [{ beats: 1, words: 'Hi' }] });</script>`);
  ok(src, join(dir, 'a.png'), '--frame', 3);
  assert.deepEqual(probe(join(dir, 'a.png')).map((s) => [s.width, s.height]), [[360, 640]]);
  ok(src, join(dir, 'b.png'), '--frame', 3, '--size', '640x360');
  assert.deepEqual(probe(join(dir, 'b.png')).map((s) => [s.width, s.height]), [[640, 360]]);
});
