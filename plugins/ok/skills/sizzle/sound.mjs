// Sound for a film, made in code from the film's own beats, cuts and words. No recordings and nothing fetched.
//   node sound.mjs film.html NEW.wav
//   node sound.mjs track.mp3               the tempo of a track you were given, and where its first beat falls
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RATE = 48000;
const { sin, cos, exp, tan, tanh, min, max, abs, round, floor, sqrt, log10, PI } = Math;
const TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const bell = (x) => sin(PI * clamp(x)) ** 2;
const list = (x) => (Array.isArray(x) ? x : [x, x]);
const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pair = (n) => [new Float32Array(n), new Float32Array(n)];

const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
const TURNS = { minor: [0, 5, 2, 6, 3, 5, 6], major: [0, 3, 5, 4, 1, 3, 4] }; // the chord on each step, home first
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MUSIC = ['pulse', 'still', 'none'];

// The desk: everything is played onto one of three pairs of tracks. `music` steps back for the drum.
function desk(length, seed) {
  const tracks = { music: pair(length), dry: pair(length), wet: pair(length) };
  const random = seeded(seed);

  // Adds sound(t, i) for `lasts` seconds from `at` seconds. Pan goes from -1, left, to 1, right.
  function play(at, lasts, sound, { level = 1, pan = 0, wet = 0.2, on = 'dry' } = {}) {
    const from = round(at * RATE), n = round(lasts * RATE), [p, q] = list(pan), [L, R] = tracks[on], [WL, WR] = tracks.wet;
    for (let i = max(0, -from); i < n && from + i < length; i++) {
      const angle = ((mix(p, q, i / n) + 1) * PI) / 4, x = sound(i / RATE, i / n) * level * min(1, (n - i) / 200);
      const [l, r] = [x * cos(angle), x * sin(angle)];
      L[from + i] += l; R[from + i] += r; WL[from + i] += l * wet; WR[from + i] += r * wet;
    }
  }
  // Noise through a filter whose middle can move. `band` is low, band or high.
  function noise(middle, q = 1, band = 'band') {
    let [s1, s2, a1, a2, a3, k] = [0, 0, 0, 0, 0, 1 / q], n = 0;
    const next = seeded(floor(random() * 2 ** 31)), at = typeof middle === 'function' ? middle : () => middle;
    return (t, part) => {
      if (n++ % 32 === 0) { const g = tan((PI * clamp(at(part, t), 20, 18000)) / RATE); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const x = next() * 2 - 1, v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      return band === 'low' ? v2 : band === 'high' ? x - k * v1 - v2 : v1 * k;
    };
  }
  return { tracks, play, noise, random };
}

// ---- Things that can be heard. Each gets when, in seconds, and what was asked for. ----

const hits = {
  switch({ play, noise }, at, o) { // a lamp, a button, a latch
    const click = noise(2600 * o.pitch, 1.4), back = noise(1700 * o.pitch, 1.6);
    play(at, 0.03, (t) => 5 * click(t, 0) * exp(-t * 420) + 0.5 * sin(TAU * 210 * o.pitch * t) * exp(-t * 130), o);
    play(at + 0.055, 0.03, (t) => 3 * back(t, 0) * exp(-t * 420), o);
  },
  tick: ({ play, noise }, at, o) => { const n = noise(5200 * o.pitch, 2); play(at, 0.03, (t) => 1.6 * n(t, 0) * exp(-t * 300) + 0.25 * sin(TAU * 2100 * o.pitch * t) * exp(-t * 260), o); },
  tap: ({ play }, at, o) => play(at, 0.2, (t) => (0.8 * sin(TAU * 610 * o.pitch * t) + 0.4 * sin(TAU * 1490 * o.pitch * t)) * exp(-t * 48), o),
  pluck: ({ play }, at, o) => { const f = o.note ? hertz(o.note) : 440 * o.pitch; play(at, 1.1, (t) => sin(TAU * f * t + 1.6 * exp(-t * 22) * sin(TAU * f * 3 * t)) * exp(-t * 7) * min(1, t * 900), { wet: 0.5, ...o }); },
  bell: ({ play }, at, o) => { const f = o.note ? hertz(o.note) : 880 * o.pitch; play(at, 2.6, (t) => [[1, 1, 1.6], [2.76, 0.5, 3], [5.4, 0.25, 6]].reduce((sum, [n, a, d]) => sum + a * sin(TAU * f * n * t) * exp(-t * d), 0) * 0.55, { wet: 0.6, ...o }); },
  thud({ play, noise }, at, o) {
    const n = noise(900, 0.8, 'low');
    play(at, 0.55, (t) => sin(TAU * o.pitch * (46 * t + (96 / 30) * (1 - exp(-t * 30)))) * exp(-t * 7.5) + 1.2 * n(t, 0) * exp(-t * 90), { wet: 0.08, ...o });
  },
};
const FADE = 0.3;
const swell = (t, lasts) => clamp(t / FADE) * clamp((lasts - t) / FADE);
const lasting = {
  wind(d, at, o) {
    for (const side of [-0.7, 0.7]) {
      const slow = d.random() * 9, n = d.noise((_, t) => o.pitch * (430 + 190 * sin(t * 0.9 + slow) + 90 * sin(t * 2.3 + slow)), 2.2);
      d.play(at, o.lasts, (t, k) => n(t, k) * 0.9 * (0.7 + 0.3 * sin(t * 1.3 + slow)) * swell(t, o.lasts), { ...o, pan: list(o.pan).map((p) => clamp(p + side * (1 - abs(p)), -1, 1)) });
    }
  },
  breath: (d, at, o) => { const n = d.noise((_, t) => (sin(t * 1.9) > 0 ? 620 : 420) * o.pitch, 1.6); d.play(at, o.lasts, (t, k) => n(t, k) * max(0, sin(t * 1.9)) ** 2 * 0.5 * swell(t, o.lasts) + n(t, k) * max(0, -sin(t * 1.9)) ** 2 * 0.35 * swell(t, o.lasts), o); },
  rumble: (d, at, o) => { const n = d.noise(85 * o.pitch, 0.8, 'low'); d.play(at, o.lasts, (t, k) => n(t, k) * 4.5 * (0.85 + 0.15 * sin(t * 5)) * swell(t, o.lasts), o); },
  hum: (d, at, o) => d.play(at, o.lasts, (t) => (sin(TAU * 100 * o.pitch * t) + 0.5 * sin(TAU * 200 * o.pitch * t) + 0.25 * sin(TAU * 300 * o.pitch * t)) * 0.3 * swell(t, o.lasts), o),
  crackle(d, at, o) { for (let t = 0; t < o.lasts; t += 0.02 + d.random() * 0.16) hits.tick(d, at + t, { ...o, level: o.level * d.random() ** 2, pitch: o.pitch * (0.5 + d.random()) }); },
  water(d, at, o) {
    const n = d.noise((_, t) => 700 + 250 * sin(t * 2.1), 0.8);
    d.play(at, o.lasts, (t, k) => n(t, k) * 0.35 * swell(t, o.lasts), o);
    for (let t = 0.05; t < o.lasts - 0.1; t += 0.06 + d.random() * 0.3) { const f = (380 + 900 * d.random()) * o.pitch, up = 4 + 10 * d.random(); d.play(at + t, 0.09, (s) => sin(TAU * f * s * (1 + up * s)) * exp(-s * 45) * min(1, s * 600), { ...o, level: o.level * 0.45 * d.random(), pan: d.random() * 1.6 - 0.8 }); }
  },
  rails(d, at, o) { // wheels over joints, two and two
    lasting.rumble(d, at, { ...o, level: o.level * 0.8 });
    for (let t = 0; t < o.lasts; t += o.every) for (const [after, level] of [[0, 1], [0.17, 0.75]]) {
      const n = d.noise(1250 * o.pitch, 1.6), when = t + after * o.every * 1.2;
      if (when < o.lasts) d.play(at + when, 0.12, (s) => (2.6 * n(s, 0) * exp(-s * 70) + 0.7 * sin(TAU * 118 * o.pitch * s) * exp(-s * 38)) * swell(when + 0.05, o.lasts), { ...o, level: o.level * level });
    }
  },
};
// These lead up to a moment, or pass through it: `at` is the moment.
const moving = {
  whoosh(d, at, o) { const n = d.noise((k) => 260 * (9 * o.pitch) ** bell(k * 0.9), 1.1), from = o.lasts * 0.62; d.play(at - from, o.lasts, (t, k) => n(t, k) * 1.6 * bell(k < 0.62 ? (k / 0.62) * 0.5 : 0.5 + ((k - 0.62) / 0.38) * 0.5) ** 1.4, { ...o, pan: o.pan ?? [-0.7, 0.7] }); },
  rise(d, at, o) {
    const n = d.noise((k) => 220 * 26 ** k, 1.3);
    d.play(at - o.lasts, o.lasts, (t, k) => (1.5 * n(t, k) + 0.12 * sin(TAU * t * mix(180, 420, k))) * k ** 2.6, o);
  },
  drop: ({ play }, at, o) => play(at, 1.6, (t) => sin(TAU * o.pitch * (38 * t + 7 * (1 - exp(-t * 9)))) * exp(-t * 2.6) * min(1, t * 400), { wet: 0.05, ...o }),
};
const SOUNDS = { ...hits, ...lasting, ...moving };

// ---- From a film to its sound ----

const BED = -19.4; // how loud the music made here is before the last step, so a supplied track sits where it would

// `track` is a supplied piece, as two channels from the film's first frame. It takes the place of the music.
export function compose(score, track) {
  const { fps, beat, frames, shots, words, sound = {} } = score;
  const { key = 'A', mood = 'minor', music: asked = 'pulse', cuts = true, words: said = true, drums = true, level = -16, seed = 7 } = sound;
  if (!SCALES[mood]) throw new Error(`Unknown mood: ${mood}. Choose ${Object.keys(SCALES).join(', ')}.`);
  if (!KEYS.includes(key)) throw new Error(`Unknown key: ${key}. Choose ${KEYS.join(', ')}.`);
  if (!MUSIC.includes(asked)) throw new Error(`Unknown music: ${asked}. Choose ${MUSIC.join(', ')}.`);
  const music = track ? 'none' : asked;
  const length = round((frames * RATE) / fps), d = desk(length, seed), { play, noise, random, tracks } = d;
  const sec = (frame) => frame / fps, B = beat / fps, end = sec(frames);
  const root = 45 + ((KEYS.indexOf(key) - 9 + 18) % 12) - 6; // near the A below the bass clef
  const degree = (n) => root + 12 * floor(n / 7) + SCALES[mood][((n % 7) + 7) % 7];
  const near = (note, middle) => note + 12 * round((middle - note) / 12);
  const last = shots.length - 1;
  // Quiet to open, fullest two thirds of the way in, and down again for the end, unless the film says.
  const energies = shots.map((shot, i) => shot.energy ?? (last === 0 ? 1 : i === 0 ? 0 : i === last ? 1 : ((p) => (p < 0.3 ? 1 : p < 0.5 ? 2 : p < 0.88 ? 3 : 1))((shot.start + shot.end) / 2 / frames)));
  const kicks = [];
  if (track) {
    const loud = loudness(track), gain = Number.isFinite(loud) ? 10 ** ((BED - loud) / 20) : 1;
    tracks.music.forEach((side, c) => { for (let i = 0; i < min(length, track[c].length); i++) side[i] = track[c][i] * gain; });
  }

  if (music !== 'none') {
    // A chord for every shot, and another every four beats of a long one. The last shot goes home.
    const chords = [];
    shots.forEach((shot, i) => { for (let at = shot.start; at === shot.start || shot.end - at >= 2 * beat; at += 4 * beat) chords.push({ at, energy: energies[i], home: i === last || i === 0 }); });
    let turn = 0;
    chords.forEach((chord, i) => {
      const until = chords[i + 1]?.at ?? frames, step = chord.home ? 0 : TURNS[mood][++turn % 7];
      const lasts = sec(until - chord.at), at = sec(chord.at), full = chord.energy;
      const tones = [0, 2, 4, 6, 8].map((n) => near(degree(step + n), 60 + n)).sort((a, b) => a - b);
      // Held notes, brighter as the film fills up.
      tones.forEach((note, n) => [-1, 1].forEach((side) => {
        const f = hertz(note) * (1 + side * 0.0016), partials = [1, 0.42, 0.22, 0.13, 0.08, 0.05].map((a, h) => a * (0.35 + 0.22 * full) ** (h * 0.8)), off = random() * TAU;
        const hold = lasts + 0.7;
        play(at - 0.04, hold, (t) => { let x = 0; for (let h = 0; h < 6; h++) x += partials[h] * sin(TAU * f * (h + 1) * t + off * (h + 1)); return x * min(1, t / 0.35) * min(1, (hold - t) / 0.7) * (0.85 + 0.15 * sin(t * 1.7 + n)); }, { on: 'music', level: [0.014, 0.026, 0.036, 0.046][min(3, full)], pan: side * (0.25 + 0.15 * n), wet: 0.4 });
      }));
      if (full < 1) return;
      const bass = hertz(near(degree(step), 38));
      if (music === 'still' || full < 2) play(at, lasts, (t) => (sin(TAU * bass * t) + 0.25 * sin(TAU * bass * 2 * t)) * min(1, t * 40) * exp(-t * 0.7) * min(1, (lasts - t) / 0.1), { on: 'music', level: 0.13, wet: 0.05 });
      if (music === 'still') return;
      // A pattern of plucks: eighths, then sixteenths. The same shape on every chord, so it is a tune.
      const each = full >= 3 ? beat / 4 : beat / 2, shape = [0, 2, 4, 1, 3, 2, 4, 3];
      for (let n = 0; n * each < until - chord.at; n++) {
        const note = tones[shape[n % 8]] + 12, strong = n % (full >= 3 ? 4 : 2) === 0;
        play(at + sec(n * each), 0.5, (t) => sin(TAU * hertz(note) * t + 0.9 * exp(-t * 30) * sin(TAU * hertz(note) * 2 * t)) * exp(-t * (full >= 3 ? 14 : 9)) * min(1, t * 700), { on: 'music', level: (strong ? 0.13 : 0.075) * (0.85 + 0.3 * random()), pan: n % 2 ? 0.4 : -0.4, wet: 0.45 });
      }
    });
    if (music === 'pulse' && drums) for (let at = 0; at < frames; at += beat) {
      const i = shots.findIndex((s) => at >= s.start && at < s.end), shot = shots[i], full = energies[i];
      const holding = shots[i + 1]?.cut === 'swell' && at >= shot.end - shots[i + 1].over; // the drum stops for a breath before a swell
      if (full < 2 || holding) continue;
      const t0 = sec(at), step = near(degree(TURNS[mood][0]), 38);
      kicks.push(t0);
      play(t0, 0.32, (t) => sin(TAU * (47 * t + 2.5 * (1 - exp(-t * 36)))) * exp(-t * 11), { level: 0.62, wet: 0.02 });
      play(t0 + B / 2, 0.24, (t) => tanh(2 * sin(TAU * hertz(step) * t)) * exp(-t * 9) * min(1, t * 300), { on: 'music', level: 0.2, wet: 0.02 });
      for (const [after, gain] of full >= 3 ? [[0.5, 1], [0.25, 0.35], [0.75, 0.45]] : [[0.5, 0.6]]) { const n = noise(9000, 0.8, 'high'); play(t0 + after * B, 0.07, (t) => n(t, 0) * exp(-t * 70), { level: 0.075 * gain, pan: 0.25, wet: 0.1 }); }
      if (full >= 3 && round(at / beat) % 2 === 1) { const n = noise(1700, 0.9); play(t0, 0.16, (t) => n(t, 0) * exp(-t * 26), { level: 0.32, wet: 0.35 }); }
    }
  }

  const ask = (name, at, options = {}) => SOUNDS[name](d, at, { level: 0.5, pan: 0, pitch: 1, wet: 0.2, lasts: 1, every: B, ...options });
  if (cuts) for (const shot of shots.slice(1)) {
    const at = sec(shot.start), lasts = sec(shot.over);
    if (shot.cut === 'morph') { ask('whoosh', at, { lasts: max(0.5, lasts * 1.3), level: 0.2 }); ask('tap', at, { level: 0.14, pitch: 0.7, wet: 0.5 }); }
    if (shot.cut === 'through') { ask('whoosh', at, { lasts: max(0.8, lasts * 1.8), level: 0.55, pitch: 1.3 }); ask('thud', at, { level: 0.42 }); }
    if (shot.cut === 'swell') { ask('rise', at, { lasts: max(0.9, lasts * 1.6), level: 0.32 }); ask('drop', at, { level: 0.62 }); ask('bell', at, { level: 0.12, note: near(degree(0), 81) }); }
    if (shot.cut === 'hard') { ask('thud', at, { level: 0.4 }); ask('tap', at, { level: 0.2 }); }
  }
  if (said) for (const word of words) {
    for (let n = 0; n < (word.lines ?? 1); n++) ask('tick', sec(word.at + 3 * n + 3), { level: 0.13, pitch: 0.8 + 0.12 * n, pan: -0.3 });
    if (word.count) for (let at = 0; at < word.for * beat; at += beat / 4) ask('tick', sec(word.at + at), { level: 0.045, pitch: 1.3, pan: -0.3 });
  }
  for (const shot of shots) for (const { play: name, at, for: beats, level: loud = 1, ...rest } of shot.cues ?? []) {
    if (!Object.hasOwn(SOUNDS, name)) throw new Error(`Shot ${shot.name}: unknown sound: ${name}. Choose ${Object.keys(SOUNDS).sort().join(', ')}.`);
    const { every, ...how } = rest, again = every && (hits[name] || name === 'drop');
    if (every !== undefined && !(every > 0 && (again || name === 'rails'))) throw new Error(`Shot ${shot.name}: ${name} cannot have every: ${every}. It is a number of beats, for rails and for the sounds that happen once: ${[...Object.keys(hits), 'drop'].join(', ')}.`);
    const lasts = beats ? beats * B : moving[name] && !again ? 1 : max(0.2, sec(shot.end - at));
    const options = { ...how, ...(every ? { every: every * B } : {}), lasts, level: 0.5 * loud };
    if (again) for (let n = 0; n * every * B < lasts - 0.01; n++) ask(name, sec(at) + n * every * B, options);
    else ask(name, sec(at), options);
  }
  return finish(tracks, kicks, end, level);
}

// A room, the drum's space, and one even loudness.
function finish({ music, dry, wet }, kicks, end, level) {
  const n = dry[0].length, out = pair(n), duck = new Float32Array(n).fill(1);
  for (const at of kicks) for (let i = round(at * RATE), k = 0; k < 0.28 * RATE && i < n; k++, i++) duck[i] = min(duck[i], 0.45 + 0.55 * (k / (0.28 * RATE)));
  for (const side of [0, 1]) {
    const input = wet[side], lines = [1557, 1617, 1491, 1422, 1277, 1356].map((size) => ({ line: new Float32Array(size + side * 23), at: 0, low: 0 }));
    const spread = [225, 556, 441].map((size) => ({ line: new Float32Array(size + side * 23), at: 0 }));
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (const c of lines) { const y = c.line[c.at]; c.low = y * 0.72 + c.low * 0.28; c.line[c.at] = input[i] + c.low * 0.86; c.at = (c.at + 1) % c.line.length; x += y; }
      for (const a of spread) { const y = a.line[a.at], v = x + y * 0.5; a.line[a.at] = v; a.at = (a.at + 1) % a.line.length; x = y - v * 0.5; }
      out[side][i] = dry[side][i] + music[side][i] * duck[i] + x * 0.1;
    }
    // Take out anything too low to hear, and let the end fall away.
    let [seen, held] = [0, 0];
    for (let i = 0; i < n; i++) { const x = out[side][i]; held = 0.9974 * (held + x - seen); seen = x; out[side][i] = held * min(1, (n - i) / (0.45 * RATE)) ** 1.5; }
  }
  if (level === false) return out;
  // Turn it up to level, hold back the peaks, and check again, since holding back makes it quieter.
  let gain = 1, made = out;
  for (let turn = 0; turn < 4; turn++) {
    const now = loudness(made);
    if (!Number.isFinite(now)) return made;
    gain *= 10 ** ((level - now) / 20);
    made = hold(out, gain);
  }
  return made;
}
function hold([l, r], gain, top = 0.84) {
  const n = l.length, ahead = 240, need = new Float32Array(n + ahead).fill(1), out = pair(n);
  for (let i = 0; i < n; i++) { const p = max(abs(l[i]), abs(r[i])) * gain; if (p > top) need[i] = top / p; }
  for (let i = n - 1; i >= 0; i--) need[i] = min(need[i], need[i + 1] + 1 / ahead); // starts turning down before the peak
  let g = 1;
  for (let i = 0; i < n; i++) { g = min(need[i], g + (1 - g) * 0.0004); out[0][i] = clamp(l[i] * gain * g, -top, top); out[1][i] = clamp(r[i] * gain * g, -top, top); }
  return out;
}

// Any sound file, as two channels, from `offset` seconds in.
export function decode(file, offset = 0, seconds) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(offset), '-i', file, ...(seconds ? ['-t', String(seconds)] : []), '-map', '0:a:0', '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 30 });
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - (raw.length % 8)));
  return [0, 1].map((c) => Float32Array.from({ length: all.length / 2 }, (_, i) => all[i * 2 + c]));
}

// How many frames a beat takes, and when the first one falls. Finds where the sound jumps, then the even spacing that
// meets most of the jumps. Half or double the speed fits as well, so it looks where a film's beat should be: 72 to 144 a minute.
export function tempo([l, r]) {
  const step = RATE / 200, n = floor(l.length / step), jumps = new Float64Array(n);
  let [low, mid, was] = [0, 0, [0, 0, 0]];
  for (let k = 0; k < n; k++) {
    const power = [0, 0, 0];
    for (let i = k * step; i < (k + 1) * step; i++) {
      const x = (l[i] + r[i]) / 2;
      low += (x - low) * 0.02; mid += (x - mid) * 0.25;
      power[0] += low * low; power[1] += (mid - low) ** 2; power[2] += (x - mid) ** 2;
    }
    const now = power.map((p) => log10(1e-6 + p / step));
    jumps[k] = k ? now.reduce((sum, p, i) => sum + max(0, p - was[i]), 0) : 0;
    was = now;
  }
  const even = jumps.reduce((a, b) => a + b, 0) / n;
  const meets = (period, times) => { let [a, b] = [0, 0]; for (let k = 0; k < n; k++) { const turn = (TAU * times * k) / period; a += (jumps[k] - even) * cos(turn); b += (jumps[k] - even) * sin(turn); } return [Math.hypot(a, b), Math.atan2(b, a)]; };
  const score = (beat) => { const period = (beat / 30) * 200; return (meets(period, 1)[0] + meets(period, 2)[0] + 0.5 * meets(period, 4)[0]) * exp(-0.5 * (Math.log2(beat / 17) / 0.7) ** 2); };
  let best = 0, top = -1;
  for (let beat = 12.5; beat <= 25; beat += 0.05) { const s = score(beat); if (s > top) [best, top] = [beat, s]; }
  for (const fine of [0.01, 0.002]) for (let beat = best - fine * 5, end = best + fine * 5; beat <= end; beat += fine) { const s = score(beat); if (s > top) [best, top] = [beat, s]; }
  // Where the beat falls: the place in the bar of time where the jumps are largest.
  const period = (best / 30) * 200;
  let [first, most] = [0, -1];
  for (let from = 0; from < period; from += 0.5) { let sum = 0; for (let at = from; at < n - 1; at += period) { const k = floor(at); sum += jumps[k] + (jumps[k + 1] - jumps[k]) * (at - k); } if (sum > most) [first, most] = [from, sum]; }
  return { beat: round(best * 1000) / 1000, minute: 1800 / best, first: first / 200 };
}

// Loudness as broadcasters measure it (ITU-R BS.1770, at 48 kHz), in LUFS.
export function loudness(channels) {
  const step = RATE / 10, n = floor(channels[0].length / step), power = new Float64Array(n);
  for (const x of channels) {
    let [a1, a2, b1, b2, c1, c2, d1, d2] = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n * step; i++) {
      const v = x[i], y = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2;
      [a2, a1, b2, b1] = [a1, v, b1, y];
      const z = y - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2;
      [c2, c1, d2, d1] = [c1, y, d1, z];
      power[floor(i / step)] += (z * z) / step;
    }
  }
  const blocks = [];
  for (let i = 0; i + 4 <= n; i++) blocks.push((power[i] + power[i + 1] + power[i + 2] + power[i + 3]) / 4);
  const mean = (some) => some.reduce((a, b) => a + b, 0) / some.length, lufs = (p) => -0.691 + 10 * log10(p);
  const heard = blocks.filter((p) => lufs(p) > -70);
  if (!heard.length) return -Infinity;
  const gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((p) => lufs(p) > gate)));
}

export function wav(file, [l, r]) {
  const bytes = Buffer.alloc(44 + l.length * 4);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + l.length * 4, 4); bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(RATE, 24); bytes.writeUInt32LE(RATE * 4, 28); bytes.writeUInt16LE(4, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36); bytes.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; i++) { bytes.writeInt16LE(round(clamp(l[i], -1, 1) * 32767), 44 + i * 4); bytes.writeInt16LE(round(clamp(r[i], -1, 1) * 32767), 46 + i * 4); }
  writeFileSync(file, bytes);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [page, out] = process.argv.slice(2);
  if (page && !out && existsSync(page) && !/\.html?$/.test(page)) {
    const { beat, minute, first } = tempo(decode(page));
    console.log(`${minute.toFixed(1)} beats a minute. On the film: beat: ${beat}. The first beat falls at ${first.toFixed(2)} seconds: --offset ${first.toFixed(2)}.\nA track faster than 144 a minute is counted at half its speed. The first beat may not be the first of a bar.`);
    process.exit();
  }
  if (!page || !out || !existsSync(page) || existsSync(out)) { console.error('usage: sound.mjs film.html NEW.wav, or sound.mjs track.mp3 for its tempo'); process.exit(2); }
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const tab = await browser.newPage({ offline: true });
    const errors = [];
    tab.on('pageerror', (e) => errors.push(e.message));
    await tab.goto(pathToFileURL(resolve(page)).href);
    const score = await tab.evaluate(() => globalThis.okStudy?.score);
    if (!score) throw new Error(errors[0] ?? 'This page is not a film. A film is made with OK.film.');
    wav(out, compose(score));
    console.log(out);
  } catch (error) { console.error(error.message); process.exitCode = 1; } finally { await browser.close(); }
}
