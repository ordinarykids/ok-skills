import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const shot = (...args) =>
  new Promise((done) => execFile('node', ['system/tools/shot.mjs', ...args], (error, stdout, stderr) => done({ status: error?.code ?? 0, stdout, stderr })));
const dir = mkdtempSync(join(tmpdir(), 'ok-shot-'));
const pngSize = (path) => { const b = readFileSync(path); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('shot', { concurrency: true }, () => {
  test('shot writes one image per width', async () => {
    const r = await shot('test/fixtures/components.html', '--out', dir);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(pngSize(join(dir, 'components-1440.png'))[0], 1440);
    assert.equal(pngSize(join(dir, 'components-390.png'))[0], 390);
  });

  test('shot --at puts moments of a page that moves by itself on one sheet, and --do may wait', async () => {
    const file = join(dir, 'moves.html'); writeFileSync(file, '<!doctype html><title>x</title><style>body{margin:0;height:900px}@keyframes g{to{background:#000}}body{animation:g 1.2s steps(1,end) forwards}</style><p>x</p>');
    const r = await shot(file, '--out', dir, '--widths', '1440', '--at', '0,0.4,2'); assert.equal(r.status, 0, r.stderr); assert.equal(pngSize(join(dir, 'moves-1440-at.png'))[0], 1920);
    const w = await shot(file, '--out', dir, '--widths', '1440', '--do', 'await new Promise((r) => setTimeout(r, 50)); document.body.id = "done"'); assert.equal(w.status, 0, w.stderr);
    const f = await shot(file, '--out', dir, '--widths', '1440', '--frames', '0'); assert.equal(f.status, 1); assert.match(f.stderr, /--at/);
  });

  test('shot --size writes exactly that many pixels', async () => {
    const r = await shot('test/fixtures/components.html', '--out', dir, '--size', '1080x1350');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(pngSize(join(dir, 'components-1080x1350.png')), [1080, 1350]);
  });

  test('shot says when a page is wider than its window, and names what does it', async () => {
    const file = join(dir, 'wide.html');
    writeFileSync(file, '<!doctype html><title>x</title><style>body{margin:0}</style><p class="long" style="width:700px">x</p>');
    const r = await shot(file, '--out', dir, '--widths', '390');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /390: the page is 700 wide.*p\.long/);
  });

  test('shot takes a page of an app that is running on this machine, and no other', async () => {
    const server = createServer((_, res) => res.setHeader('content-type', 'text/html').end('<!doctype html><title>x</title><link rel="icon" href="data:,"><p>Here</p>'));
    await new Promise((done) => server.listen(0, done));
    const r = await shot(`http://localhost:${server.address().port}/week/now`, '--out', dir, '--widths', '390');
    server.close();
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dir, 'week-now-390.png')));
    assert.match((await shot('https://example.com/', '--out', dir)).stderr, /Only pages on this machine/);
  });

  test('shot --do shoots each state in turn, and --size takes several', async () => {
    const file = join(dir, 'states.html');
    writeFileSync(file, '<!doctype html><title>x</title><style>html{background:#fff}</style><button onclick="document.documentElement.style.background=\'#000\'">Go</button>');
    const r = await shot(file, '--out', dir, '--size', '300x200,200x300', '--do', 'document.querySelector("button").click()', '--do', 'document.title = "two"');
    assert.equal(r.status, 0, r.stderr);
    for (const size of ['300x200', '200x300']) for (const state of ['', '-1', '-2']) assert.deepEqual(pngSize(join(dir, `states-${size}${state}.png`)), size.split('x').map(Number));
    assert.notDeepEqual(readFileSync(join(dir, 'states-300x200.png')), readFileSync(join(dir, 'states-300x200-1.png')), 'the first step was not shot');
    const bad = await shot(file, '--out', dir, '--size', '300x200', '--do', 'nothing.here()');
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /nothing\.here\(\)/);
  });

  test('shot --frames puts the frames of a study on one sheet, and says when there is no study', async () => {
    const file = join(dir, 'study.html');
    writeFileSync(file, '<!doctype html><title>x</title><style>html{background:#fff}</style><script>okStudy = { seek(n) { document.documentElement.style.background = n ? "#000" : "#fff"; } }</script>');
    const r = await shot(file, '--out', dir, '--size', '400x300', '--frames', '0,30,60,90');
    assert.equal(r.status, 0, r.stderr);
    const [w, h] = pngSize(join(dir, 'study-400x300-frames.png'));
    assert.ok(Math.abs(w / h - (3 * 4) / (2 * 3)) < 0.1, `${w} by ${h}`); // three across, two down
    const none = await shot('test/fixtures/components.html', '--out', dir, '--size', '400x300', '--frames', '0,30');
    assert.equal(none.status, 1);
    assert.match(none.stderr, /okStudy/);
  });

  test('shot fails on a console error or a network request', async () => {
    const file = join(dir, 'broken.html');
    writeFileSync(file, '<!doctype html><title>x</title><img src="https://example.invalid/a.png"><script>console.error("boom")</script>');
    const r = await shot(file, '--out', dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /boom/);
    assert.match(r.stderr, /example\.invalid/);
  });

  test('shot names a file that is not there', async () => {
    const r = await shot(join(dir, 'gone.html'), '--out', dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no such file/i);
    assert.ok(!existsSync(join(dir, 'gone-1440.png')));
  });

  test('shot waits for the last entrance to finish', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ok-shot-'));
    const page = (seconds) => `<!doctype html><title>t</title><style>body{margin:0}div{height:100px;background:#000;opacity:0;animation:a .2s ${seconds}s forwards}@keyframes a{to{opacity:1}}i{position:absolute;left:300px;width:9px;height:9px;animation:s 1s infinite}@keyframes s{to{rotate:1turn}}</style><div></div><i></i>`;
    for (const [name, delay] of [['late', 2.2], ['soon', 0]]) writeFileSync(join(dir, name + '.html'), page(delay));
    const runs = await Promise.all(['late', 'soon'].map((name) => shot(join(dir, name + '.html'), '--out', dir, '--size', '200x120')));
    assert.deepEqual(runs.map((r) => r.status), [0, 0]);
    assert.ok(readFileSync(join(dir, 'late-200x120.png')).equals(readFileSync(join(dir, 'soon-200x120.png'))));
  });
});
