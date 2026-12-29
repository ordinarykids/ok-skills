import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tool = new URL('../skills/sizzle/review.mjs', import.meta.url).pathname;
const system = new URL('../system/', import.meta.url).href;
const fixture = readFileSync(new URL('./fixtures/film.html', import.meta.url), 'utf8').replaceAll('../../system/', system);
const review = (name, ...args) => {
  const file = join(mkdtempSync(join(tmpdir(), 'ok-review-')), 'film.html');
  writeFileSync(file, fixture.replace("?? 'main'", `?? '${name}'`));
  return spawnSync('node', [tool, file, ...args], { encoding: 'utf8' });
};

test('a sound film is listed shot by shot and passes', () => {
  const r = review('fair');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /6\.0 seconds.*3 shots/);
  assert.match(r.stdout, /2\.0\s+hoop\s+morph.*Turning\./);
  assert.match(r.stdout, /-1[5-7]\.\d LUFS/);
});

test('what a person watching would trip over is named, with the time it happens', () => {
  const { stdout, status } = review('poor');
  assert.equal(status, 1);
  assert.match(stdout, /0\.\d s.*Far too many words.*needs/);
  assert.match(stdout, /[12]\.\d–5\.5 s.*nothing moves/i);
  assert.match(stdout, /5\.\d–7\.5 s.*nothing to see/i);
  assert.match(stdout, /no sound/i);
  assert.match(stdout, /hard cut/i);
});

test('what is still on its way out counts as something to see', () => {
  const { stdout } = review('late'), empty = stdout.match(/(\d\.\d)–(\d\.\d) s\s+There is nothing to see/);
  assert.ok(!empty || +empty[1] >= 2.0, stdout);
});

test('a hard cut from one form to another, or to another ground, is not a fault', () => {
  const r = review('strikes');
  assert.equal(r.status, 0, r.stdout);
});

test('a frame that depends on what came before it is caught', () => {
  assert.match(review('loose').stdout, /different when it is reached another way/);
});

test('a page that is not a film is refused', () => {
  const r = review('none');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not a film/);
});

test('cutting to type alone, and back, is not a fault', () => {
  const r = review('typed');
  assert.equal(r.status, 0, r.stdout);
});

test('a film of flat drawings has something to see, and it moves', () => {
  const r = review('flat');
  assert.equal(r.status, 0, r.stdout);
});

test('a film that opens on an empty frame is caught, and one that opens on its picture is not', () => {
  assert.match(review('blank').stdout, /first frame is empty/);
  assert.doesNotMatch(review('flat').stdout, /first frame is empty/);
});

test('what a film draws for itself is seen, and is seen to move', () => {
  const good = review('handmade');
  assert.equal(good.status, 0, good.stdout);
  const { stdout } = review('handmadeAndStill');
  assert.match(stdout, /0\.[01]–3\.5 s\s+Nothing moves/);
  assert.match(stdout, /3\.5–6\.0 s\s+There is nothing to see/);
});

test('words printed on a floor are read too, and a film may not end on a panel that is still turning', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ok-review-')), page = (plan) => { const file = join(dir, 'film.html'); writeFileSync(file, `<!doctype html><html><head><title>x</title><link rel="stylesheet" href="${system}dist/ok.tokens.css"><link rel="stylesheet" href="${system}css/ok.css"><link rel="stylesheet" href="${system}css/ok.film.css">${['motion', 'dots', 'forms', 'geometry', 'marks', 'floor', 'film'].map((n) => `<script src="${system}js/ok.${n}.js"></script>`).join('')}</head><body><script>OK.film({ bpm: 120, shots: [{ beats: 12, floor: { lift: 'Sold', parts: [{ name: 'a', at: [0, 0, 16, 9], front: 'Left on|the train', back: 'Kept for ninety days and then sold' }], plan: ${plan} } }] })</script></body></html>`); return spawnSync('node', [tool, file], { encoding: 'utf8' }); };
  const fine = page("[{ at: 3, turn: 'a' }]"); assert.match(fine.stdout, /Left on the train \/ Kept for ninety days and then sold/, fine.stderr); assert.doesNotMatch(fine.stdout, /needs|still turning/, fine.stdout + fine.stderr);
  const late = page("[{ at: 11.4, turn: 'a' }]"); assert.match(late.stdout, /still turning/);
  assert.match(page("[{ at: 0.2, turn: 'a' }, { at: 2.6, turn: 'a' }]").stdout, /"Kept for ninety days and then sold" is up for .* needs/);
  assert.match(page("[{ at: 4, drop: 'a' }, { at: 5, rise: true }]").stdout, /Left on the train \/ Sold/, 'what comes up from below is read as well');
});
test('a film may not end while something falls, and words that something lies on are named', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ok-review-')), page = (scene, words) => { const file = join(dir, 'film.html'); writeFileSync(file, `<!doctype html><html data-look="plain"><head><title>x</title><link rel="stylesheet" href="${system}dist/ok.tokens.css"><link rel="stylesheet" href="${system}css/ok.css"><link rel="stylesheet" href="${system}css/ok.film.css">${['dots', 'forms', 'geometry', 'marks', 'motion', 'weight', 'film'].map((n) => `<script src="${system}js/ok.${n}.js"></script>`).join('')}</head><body><script>OK.film({ shots: [{ beats: 6, weight: ${scene}, words: ${words} }] })</script></body></html>`); return spawnSync('node', [tool, file], { encoding: 'utf8' }).stdout; };
  const bad = page("(t) => { t.line(0, 1, 16, 1); t.slab({ name: 'box', w: 7, h: 3, x: 4, y: 2.5 }); t.at(5, () => t.disc({ name: 'ball', r: 1, x: 12, y: 9 })); }", "{ say: 'Under a box', place: 'bottom left', in: 0, by: 'cut' }");
  assert.match(bad, /ends while "ball" is still moving/); assert.match(bad, /"Under a box" is under "box"/);
  const good = page("(t) => { t.line(0, 1, 16, 1); t.at(1, () => t.disc({ name: 'ball', r: 1, x: 12, y: 9 })); }", "{ say: 'All clear', place: 'top left', in: 0.5 }"); assert.doesNotMatch(good, /still moving|is under/);
  assert.doesNotMatch(page("(t) => { t.line(-90, 1, 90, 1); t.slab({ name: 'stays', w: 2, h: 2, x: 4, y: 2 }); t.disc({ name: 'gone', r: 1, x: 12, y: 2, vx: 14 }); }", "'All clear'"), /still moving/, 'what rolls on out of sight does not matter');
});
