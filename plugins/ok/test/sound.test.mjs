import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compose, loudness, RATE, tempo, wav } from '../skills/sizzle/sound.mjs';

const shot = (name, start, beats, more = {}) => ({ name, start, end: start + beats * 18, cut: start ? 'morph' : null, over: start ? 27 : 0, energy: null, cues: [], ...more });
const score = (more = {}) => ({
  fps: 30, beat: 18, frames: 18 * 24, sound: {},
  shots: [shot('a', 0, 4), shot('b', 72, 8, { cut: 'through', over: 18 }), shot('c', 216, 8, { cut: 'swell', over: 18 }), shot('d', 360, 4, { cut: 'hard' })],
  words: [{ at: 80, lines: 2 }],
  ...more,
});
const only = (cue, more = {}) => score({ sound: { music: 'none', cuts: false, words: false }, words: [], shots: [shot('a', 0, 24, { cues: [cue] })], ...more });
const db = (x) => 20 * Math.log10(x || 1e-9);
const rms = ([l, r], from, to) => { let sum = 0; for (let i = from; i < to; i++) sum += l[i] * l[i] + r[i] * r[i]; return Math.sqrt(sum / (2 * (to - from))); };
const starts = ([l, r]) => l.findIndex((x, i) => Math.abs(x) + Math.abs(r[i]) > 0.01) / RATE;

test('sound lasts exactly as long as the film, and is the same every time', () => {
  const [a, b] = [compose(score()), compose(score())];
  assert.equal(a[0].length, Math.round((18 * 24 * RATE) / 30));
  assert.ok(a[0].every((x, i) => x === b[0][i]) && a[1].every((x, i) => x === b[1][i]));
  assert.ok(a[0].every(Number.isFinite));
});

test('it is as loud as a film for the web should be, never clips, and ends quiet', () => {
  const made = compose(score());
  const loud = loudness(made), peak = db(made[0].reduce((m, x, i) => Math.max(m, Math.abs(x), Math.abs(made[1][i])), 0));
  assert.ok(Math.abs(loud + 16) < 1, `${loud} LUFS`);
  assert.ok(peak <= -1, `${peak} dB`);
  assert.ok(db(rms(made, made[0].length - 1200, made[0].length)) < -45);
});

test('loudness agrees with ffmpeg', () => {
  const made = compose(score()), file = join(mkdtempSync(join(tmpdir(), 'ok-')), 'a.wav');
  wav(file, made);
  const said = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  assert.ok(Math.abs(Number(said.match(/Summary:[\s\S]*?I:\s+(-?[\d.]+) LUFS/)[1]) - loudness(made)) < 0.6);
});

test('music follows energy: air, then a pulse, then drums', () => {
  const at = (energy) => compose(score({ sound: { cuts: false, words: false, level: false }, words: [], shots: [shot('a', 0, 24, { energy })] }));
  const [none, soft, full] = [0, 1, 3].map((e) => rms(at(e), RATE * 4, RATE * 10));
  assert.ok(soft > none * 1.3, `${none} ${soft}`);
  assert.ok(full > soft * 1.5, `${soft} ${full}`);
});

test('the music can be full without a drum', () => {
  const made = (more) => compose(score({ sound: { cuts: false, words: false, level: false, ...more }, words: [], shots: [shot('a', 0, 24, { energy: 3 })] }));
  const jump = (x) => { const s = (beat) => Math.round(beat * 0.6 * RATE); return rms(x, s(8), s(8) + 1200) / rms(x, s(8) - 1400, s(8) - 200); }; // a hit on the beat
  const [drums, none] = [made({}), made({ drums: false })];
  assert.ok(jump(drums) > 2 && jump(none) < jump(drums) / 1.5, `${jump(drums)} ${jump(none)}`);
  assert.ok(rms(none, RATE * 4, RATE * 10) > 1.3 * rms(compose(score({ sound: { cuts: false, words: false, level: false }, words: [], shots: [shot('a', 0, 24, { energy: 0 })] })), RATE * 4, RATE * 10));
});

test('a sound asked for on a beat starts on that beat', () => {
  for (const play of ['switch', 'tap', 'thud', 'bell', 'pluck']) {
    const made = compose(only({ play, at: 90 }));
    assert.ok(Math.abs(starts(made) - 3) < 0.012, `${play} starts at ${starts(made)}`);
  }
});

test('every repeats a sound on the beat, for as long as it is told', () => {
  for (const play of ['tick', 'tap', 'pluck']) {
    const made = compose(only({ play, at: 90, every: 2, for: 6 }, { sound: { music: 'none', cuts: false, words: false, level: false } }));
    const near = (beat) => rms(made, Math.round((3 + beat * 0.6) * RATE), Math.round((3 + beat * 0.6 + 0.04) * RATE));
    for (const beat of [0, 2, 4]) assert.ok(near(beat) > 0.004, `${play} on beat ${beat}: ${near(beat)}`);
    assert.ok(near(4) > 8 * near(8), `${play} stops`);
  }
  assert.throws(() => compose(only({ play: 'wind', at: 0, every: 1 })), /Shot a.*wind.*every.*rails/s);
});

test('a supplied track takes the place of the music, and the film keeps its own sounds', () => {
  const n = Math.round((18 * 24 * RATE) / 30), hum = Float32Array.from({ length: n }, (_, i) => 0.02 * Math.sin((2 * Math.PI * 220 * i) / RATE)), track = [hum, hum.slice()];
  const [bare, full] = [score({ sound: { cuts: false, words: false } }), score()].map((s) => compose(s, track));
  assert.ok(Math.abs(loudness(full) + 16) < 1);
  const near = (made, t) => rms(made, Math.round((t - 0.1) * RATE), Math.round((t + 0.1) * RATE)), rest = (made) => near(made, 5);
  assert.ok(near(full, 7.2) > 1.5 * rest(full), 'the swell is heard over it');
  assert.ok(near(bare, 7.2) < 1.1 * rest(bare), 'nothing of the pulse is left');
  assert.ok(rest(full) > 0.02, 'and the track is there');
});

test('the tempo of a track is measured, and where its first beat falls', () => {
  for (const [beat, late] of [[18, 0.4], [14, 0], [21.5, 0.23]]) {
    const made = compose(score({ beat, frames: Math.round(beat * 48), sound: { cuts: false, words: false }, words: [], shots: [{ ...shot('a', 0, 1), end: Math.round(beat * 48), energy: 2 }] }));
    const gap = new Float32Array(Math.round(late * RATE)), shifted = made.map((x) => { const all = new Float32Array(gap.length + x.length); all.set(x, gap.length); return all; });
    const found = tempo(shifted), each = beat / 30, off = Math.abs(((found.first - late) / each) - Math.round((found.first - late) / each)) * each;
    assert.ok(Math.abs(found.beat - beat) < 0.06, `beat ${beat} was measured as ${found.beat}`);
    assert.ok(off < 0.035, `beat ${beat} is ${off} s out`);
  }
});

test('a sound that lasts, lasts as long as it is told, and can move across', () => {
  const made = compose(only({ play: 'wind', at: 90, for: 5, pan: [-1, 1] }));
  const s = (t) => Math.round(t * RATE);
  assert.ok(rms(made, s(3.5), s(5.5)) > 20 * rms(made, s(1), s(2.5)));
  assert.ok(rms(made, s(3.5), s(5.5)) > 20 * rms(made, s(8), s(9)));
  const side = (from, to) => { let [l, r] = [0, 0]; for (let i = s(from); i < s(to); i++) { l += made[0][i] ** 2; r += made[1][i] ** 2; } return l / r; };
  assert.ok(side(3.2, 3.8) > 2 && side(5.2, 5.8) < 0.5);
});

test('cuts and words can be heard without anyone asking', () => {
  const made = compose(score({ sound: { music: 'none' } }));
  const near = (t) => rms(made, Math.round((t - 0.15) * RATE), Math.round((t + 0.15) * RATE));
  const quiet = rms(made, Math.round(5 * RATE), Math.round(5.6 * RATE));
  for (const cut of [2.4, 7.2, 12]) assert.ok(near(cut) > 4 * quiet, `the cut at ${cut} s`);
  assert.ok(near(80 / 30 + 0.05) > 0);
});

test('mistakes name what there is to choose from', () => {
  assert.throws(() => compose(only({ play: 'kazoo', at: 0 })), /Shot a.*kazoo.*bell.*switch/s);
  assert.throws(() => compose(score({ sound: { mood: 'jazzy' } })), /jazzy.*minor.*major/s);
});

test('on its own it reads a film and writes a sound file', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'ok-')), 'film.wav');
  const page = new URL('./fixtures/film.html', import.meta.url).pathname;
  execFileSync('node', [new URL('../skills/sizzle/sound.mjs', import.meta.url).pathname, page, file]);
  const { streams: [info] } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file]));
  assert.equal(Number(info.sample_rate), RATE);
  assert.equal(info.channels, 2);
  assert.ok(Math.abs(info.duration - 8) < 0.001);
});
