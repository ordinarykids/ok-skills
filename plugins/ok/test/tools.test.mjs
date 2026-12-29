import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openFixture } from './helpers/page.mjs';
import { bundle } from '../system/tools/bundle.mjs';
import { checkPage } from '../system/tools/check.mjs';
import { loadLook } from '../system/lib/look.mjs';

const folder = () => mkdtempSync(join(tmpdir(), 'ok-tools-'));
const read = (path) => readFileSync(path, 'utf8');
const run = (tool, ...args) =>
  new Promise((done) =>
    execFile('node', ['system/tools/' + tool, ...args], (error, stdout, stderr) => done({ status: error?.code ?? 0, stdout, stderr })),
  );
const page = (body) =>
  `<!doctype html><html lang="en" data-look="paper"><head><meta name="viewport" content="width=device-width"><title>T</title>` +
  `<style>@media (prefers-reduced-motion: reduce) { * { animation: none } }</style></head><body>${body}</body></html>`;
const moment = '<h1 data-ok-moment>One</h1>';
const first = (problems, prefix) => problems.find((p) => p.startsWith(prefix));

describe('tools', { concurrency: 3 }, () => {
  for (const kind of ['prototype', 'landing', 'board', 'motion-study'])
    test(`${kind} stamps out, passes check, bundles and loads offline`, async () => {
      const dir = folder();
      assert.equal((await run('new.mjs', kind, dir, '--look', 'line')).status, 0);
      assert.match(read(`${dir}/index.html`), /<html[^>]+data-look="line"/);
      assert.deepEqual(checkPage(read(`${dir}/index.html`), { baseDir: dir }), []);
      assert.equal((await run('check.mjs', `${dir}/index.html`)).status, 0);
      assert.equal((await run('bundle.mjs', `${dir}/index.html`)).status, 0);
      const out = read(`${dir}/dist/index.html`);
      assert.doesNotMatch(out, /<link[^>]+stylesheet|<script[^>]+src=/);
      const shot = await run('shot.mjs', `${dir}/dist/index.html`, '--out', dir);
      assert.equal(shot.status, 0, shot.stderr);
    });

  test('film stamps out with its own parts, in any look, and has nothing to trip over', async () => {
    const dir = folder();
    assert.equal((await run('new.mjs', 'film', dir, '--look', 'lime')).status, 0);
    assert.match(read(`${dir}/film.html`), /<html[^>]+data-look="lime"/);
    assert.ok(existsSync(`${dir}/_ok/ok.film.js`) && existsSync(`${dir}/_ok/ok.film.css`));
    const review = await run('../../skills/sizzle/review.mjs', `${dir}/film.html`);
    assert.equal(review.status, 0, review.stdout + review.stderr);
    await run('new.mjs', 'landing', dir);
    assert.ok(existsSync(`${dir}/index.html`), 'a page and a film can share a folder');
  });

  test('every kind of piece is in one look, Plain, when none is named, and in another when it is', async () => {
    const seen = {}, look = (dir, file) => read(`${dir}/${file}.html`).match(/data-look="([\w-]+)"/)[1];
    await Promise.all([
      ...[['prototype', 'index'], ['landing', 'index'], ['board', 'index'], ['motion-study', 'index'], ['film', 'film']].map(async ([kind, file]) => { const dir = folder(); await run('new.mjs', kind, dir); seen[kind] = look(dir, file); }),
      ...['pitch', 'readout', 'showcase', 'keynote'].map(async (template) => { const dir = folder(); await run('new.mjs', 'deck', dir, '--template', template); seen[template] = look(dir, 'deck'); }),
    ]);
    assert.deepEqual([...new Set(Object.values(seen))], ['plain'], JSON.stringify(seen)); assert.equal(Object.keys(seen).length, 9);
    const dir = folder(); await run('new.mjs', 'deck', dir, '--look', 'annual'); assert.equal(look(dir, 'deck'), 'annual');
  });

  test('new refuses to overwrite', async () => {
    const dir = folder();
    await run('new.mjs', 'prototype', dir);
    writeFileSync(`${dir}/index.html`, 'mine');
    const again = await run('new.mjs', 'prototype', dir);
    assert.equal(again.status, 1);
    assert.match(again.stderr, /already exists/);
    assert.equal(read(`${dir}/index.html`), 'mine');
  });

  test('an older kit is left as it is until it is asked to change', async () => {
    const dir = folder(), look = { ...loadLook('ink'), name: 'harbour', label: 'Harbour' };
    writeFileSync(`${dir}/harbour.json`, JSON.stringify(look));
    await run('new.mjs', 'film', dir, '--look', `${dir}/harbour.json`);
    writeFileSync(`${dir}/_ok/ok.film.js`, '// older');
    const beside = await run('new.mjs', 'film', dir, '--name', 'second', '--look', `${dir}/harbour.json`);
    assert.equal(beside.status, 1);
    assert.match(beside.stderr, /older copy.*ok\.film\.js/s);
    assert.ok(!existsSync(`${dir}/second.html`));
    assert.equal(read(`${dir}/_ok/ok.film.js`), '// older');
    const update = await run('new.mjs', 'update', dir);
    assert.equal(update.status, 0, update.stderr);
    assert.match(update.stdout, /ok\.film\.js/);
    assert.equal(read(`${dir}/_ok/ok.film.js`), read('system/js/ok.film.js'));
    assert.match(read(`${dir}/_ok/look.css`), /harbour/);
    assert.match((await run('new.mjs', 'update', dir)).stdout, /up to date/);
    assert.equal((await run('new.mjs', 'update', folder())).status, 1, 'there is nothing to update');
  });

  test('new refuses a look that fails contrast', async () => {
    const dir = folder();
    const r = await run('new.mjs', 'prototype', dir, '--look', 'test/fixtures/bad-look.json');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /contrast contentSecondary/);
    assert.ok(!existsSync(`${dir}/index.html`) && !existsSync(`${dir}/_ok`));
  });

  test('new refuses a name that would leave the folder, and an unknown kind', async () => {
    const dir = folder();
    assert.equal((await run('new.mjs', 'prototype', dir, '--name', '../up')).status, 1);
    assert.equal((await run('new.mjs', 'poster', dir)).status, 1);
    assert.ok(!existsSync(`${dir}/_ok`));
  });

  test('a project look travels with the page', async () => {
    const dir = folder();
    const look = { ...loadLook('ink'), name: 'harbour', label: 'Harbour' };
    writeFileSync(`${dir}/harbour.json`, JSON.stringify(look));
    assert.equal((await run('new.mjs', 'prototype', dir, '--look', `${dir}/harbour.json`)).status, 0);
    assert.match(read(`${dir}/index.html`), /data-look="harbour"/);
    assert.equal((await run('check.mjs', `${dir}/index.html`)).status, 0);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    assert.equal(await p.evaluate(() => getComputedStyle(document.body.parentElement).backgroundColor), 'rgb(24, 24, 22)');
    await close();
    const other = { ...look, name: 'inland' };
    writeFileSync(`${dir}/inland.json`, JSON.stringify(other));
    const second = await run('new.mjs', 'board', dir, '--name', 'board', '--look', `${dir}/inland.json`);
    assert.equal(second.status, 1);
    assert.match(second.stderr, /already uses the look harbour/);
    const before = read(`${dir}/_ok/look.css`);
    writeFileSync(`${dir}/repainted.json`, JSON.stringify({ ...loadLook('lime'), name: 'harbour', label: 'Harbour' }));
    const third = await run('new.mjs', 'board', dir, '--name', 'board', '--look', `${dir}/repainted.json`);
    assert.equal(third.status, 1, 'the same name with other colours is another look');
    assert.equal(read(`${dir}/_ok/look.css`), before);
  });

  test('bundle refuses external and missing references and writes nothing', async () => {
    const dir = folder();
    const html = '<link rel="stylesheet" href="https://x.test/a.css"><script src="gone.js"></script>';
    const { problems } = bundle(html, dir);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /external reference: https:\/\/x\.test\/a\.css/);
    assert.match(problems[1], /missing file: gone\.js/);
    writeFileSync(`${dir}/index.html`, html);
    assert.equal((await run('bundle.mjs', `${dir}/index.html`)).status, 1);
    assert.ok(!existsSync(`${dir}/dist`));
  });

  test('bundle inlines styles, scripts and images, however they are referenced', () => {
    const dir = folder();
    writeFileSync(`${dir}/a.svg`, '<svg xmlns="http://www.w3.org/2000/svg"/>');
    writeFileSync(`${dir}/deep.css`, '.deep { background: url("a.svg") }');
    writeFileSync(`${dir}/a.css`, '/* url(gone.png) */ @import "deep.css"; .a { color: red }');
    writeFileSync(`${dir}/a.js`, 'const close = "</script>"; const cash = "$&$1";');
    const { html, problems } = bundle(
      '<!-- <script src="gone.js"></script> --><link href="a.css" rel="stylesheet"><script src="a.js"></script>' +
        `<img src="a.svg" srcset="a.svg 1x, a.svg 2x"><p style="background: url(a.svg)"><a href="https://x.test">Out</a><use href="#id"/>`,
      dir,
    );
    assert.deepEqual(problems, []);
    assert.match(html, /\.deep \{ background: url\("data:image\/svg\+xml;base64,/);
    assert.match(html, /const close = "<\\\/script>"; const cash = "\$&\$1";/);
    assert.equal(html.match(/data:image\/svg/g).length, 5);
    assert.match(html, /<a href="https:\/\/x\.test">/);
  });

  test('bundle names what it cannot put in one file', () => {
    const dir = folder();
    writeFileSync(`${dir}/m.js`, "import { a } from './n.js';");
    writeFileSync(`${dir}/f.html`, '');
    const { problems } = bundle('<script type="module" src="m.js"></script><iframe src="f.html"></iframe><video src="//x.test/v.mp4"></video>', dir);
    assert.deepEqual(problems, ['cannot inline: import ./n.js in m.js', 'cannot inline: <iframe src="f.html">', 'external reference: //x.test/v.mp4']);
  });

  test('check passes a sound page', () => assert.deepEqual(checkPage(page(moment)), []));

  test('check knows a film marks its own moment', () => {
    const film = page('<script src="_ok/ok.film.js"></script><script>OK.film({ shots: [] })</script>');
    assert.ok(!checkPage(film).some((p) => p.includes('expressive moment')), checkPage(film).join());
  });

  test('check catches each rule', () => {
    const bare = checkPage('<html><body></body></html>');
    assert.deepEqual(
      bare.filter((p) => p.startsWith('missing')),
      ['missing lang on <html>', 'missing <title>', 'missing viewport meta'],
    );
    assert.ok(first(bare, 'no data-look'));
    assert.ok(first(bare, 'no reduced-motion rule'));
    assert.ok(first(checkPage(page('<div style="box-shadow:0 1px 2px #000">')), 'forbidden'));
    assert.ok(first(checkPage(page('<style>p { background: linear-gradient(red, blue) }</style>')), 'forbidden'));
    assert.ok(first(checkPage(page('<style>p { backdrop-filter: blur(4px) }</style>')), 'forbidden'));
    assert.ok(first(checkPage(page('<p>Saved &#128640;</p>')), 'emoji'));
    assert.ok(first(checkPage(page('<div onclick="x()">Go</div>')), 'not keyboard reachable'));
    assert.ok(first(checkPage(page('<li data-ok-open="#s">Go</li>')), 'not keyboard reachable'));
    assert.ok(first(checkPage(page('<img src="https://x.test/a.png">')), 'external reference'));
  });

  test('check leaves alone what is allowed', () => {
    const fine = `${moment}<!-- no gradient( here, https://x.test --><style>/* box-shadow: 1px */ a { box-shadow: none }</style>
      <a href="https://x.test">Out</a><div role="button" tabindex="0" onclick="x()">Go</div><p>© 2026 → 4 × 3</p>`;
    assert.deepEqual(checkPage(page(fine)), []);
    const loose = { ...loadLook('paper'), forbid: [] };
    assert.deepEqual(checkPage(page(`${moment}<div style="box-shadow: 0 1px 2px #000"></div>`), { look: loose }), []);
  });

  test('one expressive moment for each view', () => {
    const count = (body) => first(checkPage(page(body)), 'expressive moment');
    assert.ok(count('<p>None</p>'));
    assert.ok(count('<h1 data-ok-moment></h1><h2 data-ok-moment></h2>'));
    assert.ok(!count('<section data-view><img><h1 data-ok-moment></h1></section><section data-view><h2 data-ok-moment></h2></section>'));
    assert.ok(count('<section data-view><h1 data-ok-moment></h1><div><b data-ok-moment></b></div></section>'));
    assert.ok(count('<header data-ok-moment></header><section data-view><h1 data-ok-moment></h1></section>'));
  });

  test('the habits that give a generated page away are named', () => {
    const says = (body, prefix) => first(checkPage(page(moment + body)), prefix);
    assert.ok(says('<style>.label { text-transform: uppercase; letter-spacing: .1em }</style>', 'capitals'));
    assert.ok(says('<p>Design · Build · Run</p>', 'dots between words'));
    assert.ok(says('<a href="#x">Read more →</a>', 'arrow'));
    assert.ok(!says('<p>From A → B in the formula</p>', 'arrow'), 'only on something pressed');
    assert.ok(says('<h2>Roasting — done slowly</h2>', 'dash'));
    assert.ok(!says('<p>The museum closed early that winter, and the staff — all four of them — went home by the stairs.</p>', 'dash'), 'a sentence may have one');
    assert.ok(says('<span>01</span><h3>A</h3><span>02</span><h3>B</h3>', 'numbers as decoration'));
    assert.ok(says('<p class="ok-eyebrow">About</p><h2>One</h2><p class="ok-eyebrow">Work</p><h2>Two</h2>', 'a label over every heading'));
    assert.ok(!says('<article><p class="ok-eyebrow">9 March</p><h3>One</h3></article><article><p class="ok-eyebrow">1 May</p><h3>Two</h3></article>', 'a label over every heading'), 'a date on a card is information');
  });

  test('motion study steps the same way twice', async () => {
    const dir = folder();
    await run('new.mjs', 'motion-study', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    const at = async (frame) => {
      await p.evaluate((f) => okStudy.seek(f), frame);
      return (await p.screenshot()).toString('base64');
    };
    assert.deepEqual(await p.evaluate(() => [okStudy.fps, okStudy.frames]), [30, 240]);
    const pitch = await p.evaluate(() => { const [a, b] = document.querySelectorAll('#headline > span'); return (b.offsetTop - a.offsetTop) / parseFloat(getComputedStyle(a).fontSize); });
    assert.ok(Math.abs(pitch - 1) < 0.02, `lines are ${pitch} apart`);
    const sixty = await at(60);
    const eight = await at(8);
    assert.ok(eight !== sixty);
    assert.ok((await at(60)) === sixty);
    assert.ok((await at(300)) === sixty, 'frames wrap');
    await close();
  });

  test('motion study steps one frame at a time, and its controls can be taken away', async () => {
    const dir = folder();
    await run('new.mjs', 'motion-study', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    await p.evaluate(() => okStudy.seek(0));
    await p.click('#back');
    assert.equal(await p.locator('#frame').textContent(), '239');
    await p.click('#on');
    assert.equal(await p.locator('#frame').textContent(), '0');
    assert.equal(await p.locator('#frame').getAttribute('aria-live'), 'off');
    await p.evaluate(() => okStudy.bare());
    assert.ok(!(await p.locator('.controls').isVisible()));
    await close();
  });

  test('board: a slider holds the drawing between two shapes', async () => {
    const dir = folder();
    await run('new.mjs', 'board', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    const at = (v) => p.evaluate(async (v) => { const mix = document.querySelector('#mix'); mix.value = v; mix.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 150)); return document.querySelector('#turn').toDataURL(); }, v);
    const [none, half, all] = [await at(0), await at(50), await at(100)];
    assert.equal(new Set([none, half, all]).size, 3);
    assert.equal(await at(50), half, 'it stays where it is held');
    await close();
  });

  test('board: nothing in the small screens overlaps on a phone', async () => {
    const dir = folder();
    await run('new.mjs', 'board', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`, { width: 390, height: 844 });
    const over = await p.evaluate(() => [...document.querySelectorAll('.screen > div')].flatMap((screen) => {
      const boxes = [...screen.children].map((el) => [el.textContent.trim().slice(0, 12) || el.tagName, el.getBoundingClientRect()]);
      return boxes.slice(1).flatMap(([name, b], i) => (b.top < boxes[i][1].bottom - 1 || b.height < 12 ? [`${boxes[i][0]} / ${name}`] : []));
    }));
    assert.deepEqual(over, []);
    await close();
  });

  test('prototype: pointing at a row turns the form into that thing', async () => {
    const dir = folder();
    await run('new.mjs', 'prototype', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    const first = await p.evaluate(() => field.showing);
    await p.locator('#classes .ok-row').nth(2).hover();
    await p.waitForFunction((was) => field.showing !== was, first);
    assert.equal(await p.locator('a[href="#"]').count(), 0, 'a link goes nowhere');
    await close();
  });

  test('motion study rests on its still when motion is not welcome, and plays if asked', async () => {
    const dir = folder();
    await run('new.mjs', 'motion-study', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`, { reducedMotion: true });
    const frame = () => p.locator('#frame').textContent();
    const still = await frame();
    await p.waitForTimeout(200);
    assert.equal(await frame(), still);
    assert.equal(await p.locator('#play').textContent(), 'Play');
    await p.click('#play');
    await p.waitForFunction((s) => document.querySelector('#frame').textContent !== s, still);
    await close();
  });

  test('landing: choosing changes the form, the word and the line', async () => {
    const dir = folder();
    await run('new.mjs', 'landing', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`);
    const box = async () => (await p.locator('#picks').boundingBox()).y;
    const before = await box();
    await p.locator('#picks button').nth(2).click();
    await p.waitForFunction(() => field.showing === 'pinwheel' && document.querySelector('#noun').textContent === 'corners.');
    assert.match(await p.locator('#line').textContent(), /ninety/);
    assert.equal(await box(), before, 'the row moved');
    await close();
  });

  test('prototype: an empty name is explained, a good one adds a class', async () => {
    const dir = folder();
    await run('new.mjs', 'prototype', dir);
    const { page: p, close } = await openFixture(`${dir}/index.html`, { reducedMotion: true });
    const before = await p.locator('#classes > *').count();
    await p.click('[data-ok-open="#new"]');
    await p.click('#new [type="submit"]');
    assert.equal(await p.locator('#new input').first().getAttribute('aria-invalid'), 'true');
    await p.locator('#new input').first().fill('Shading');
    await p.locator('#new input').nth(1).fill('Rosa <b>Marsh</b>');
    await p.click('#new [type="submit"]');
    assert.equal(await p.locator('#classes > *').count(), before + 1);
    assert.match(await p.locator('#classes > *').first().textContent(), /Shading[\s\S]*Rosa <b>Marsh<\/b>/);
    assert.ok(await p.locator('#new').isHidden());
    await close();
  });
});
test('the floor is added to a kit that is there, and loaded before what plays it', async () => {
  const dir = folder(), make = (...a) => run('new.mjs', ...a);
  assert.match((await make('floor', dir)).stderr, /There is no kit/);
  for (const kind of ['film', 'landing', 'next']) {
    const to = join(dir, kind); assert.equal((await make(kind, to)).status, 0); const said = await make('floor', to); assert.equal(said.status, 0, said.stderr);
    const page = readFileSync(join(to, { film: 'film.html', landing: 'index.html', next: 'app/layout.jsx' }[kind]), 'utf8');
    assert.equal(page.match(/ok\.floor\.js/g)?.length ?? 0, kind === 'next' ? 0 : 1, kind); if (kind === 'film') assert.ok(page.indexOf('ok.floor.js') < page.indexOf('ok.film.js'));
    await make('floor', to); assert.equal(readFileSync(join(to, { film: 'film.html', landing: 'index.html', next: 'app/layout.jsx' }[kind]), 'utf8'), page, 'twice is once');
  }
});
test('so is weight, and both can be there', async () => {
  const dir = folder(), make = (...a) => run('new.mjs', ...a), page = (kind) => readFileSync(join(dir, kind, { film: 'film.html', landing: 'index.html', next: 'app/layout.jsx' }[kind]), 'utf8');
  assert.match((await make('weight', dir)).stderr, /There is no kit/);
  for (const kind of ['film', 'landing', 'next']) {
    const to = join(dir, kind); await make(kind, to); assert.equal((await make('floor', to)).status, 0); const said = await make('weight', to); assert.equal(said.status, 0, said.stderr); assert.match(said.stdout, /ok\.weight\.js/);
    for (const name of ['floor', 'weight']) assert.equal(page(kind).match(new RegExp(`ok\\.${name}\\.js`, 'g'))?.length ?? 0, kind === 'next' ? 0 : 1, `${kind} ${name}`);
    if (kind === 'film') assert.ok(page(kind).indexOf('ok.weight.js') < page(kind).indexOf('ok.film.js')); const was = page(kind); await make('weight', to); assert.equal(page(kind), was, 'twice is once');
  }
  const kit = join(dir, 'film', '_ok', 'ok.weight.js'); writeFileSync(kit, 'old'); assert.match((await make('update', join(dir, 'film'))).stdout, /ok\.weight\.js/); assert.ok(readFileSync(kit, 'utf8').startsWith('/* OK weight'));
});
