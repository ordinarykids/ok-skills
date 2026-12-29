import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTokensCss } from '../system/tools/build-css.mjs';
import { BUILT_IN, loadBase, loadLook } from '../system/lib/look.mjs';

const looks = BUILT_IN.map(loadLook);
const css = buildTokensCss(looks, loadBase());
const dir = mkdtempSync(join(tmpdir(), 'ok-css-'));

test('base variables and type classes', () => {
  assert.match(css, /--ok-space-4:\s*16px;/);
  assert.match(css, /--ok-dur-2:\s*200ms;/);
  assert.match(css, /--ok-ease-out:\s*cubic-bezier\(0\.2, 0\.8, 0\.4, 1\);/);
  assert.match(css, /--ok-ease-in-out:\s*cubic-bezier\(0\.4, 0, 0\.2, 1\);/);
  assert.match(css, /--ok-content-max:\s*1264px;/);
  assert.match(css, /\.ok-display-m\s*\{[^}]*font-size:\s*52px;[^}]*letter-spacing:\s*-0\.036em;/);
});

test('gutter narrows under 600px', () => {
  assert.match(css, /@media \(max-width: 599px\)\s*\{\s*:root\s*\{\s*--ok-gutter:\s*24px;/);
});

test('one block per look, and a page that names none is in Plain', () => {
  for (const name of BUILT_IN) assert.ok(css.includes(`[data-look="${name}"]`), name);
  assert.match(css, /:root\s*\{[^}]*--ok-background-primary:\s*#FFFFFF;[^}]*--ok-background-accent:\s*#276EF1;/);
});

test('the file on disk is current', () => {
  assert.equal(readFileSync('system/dist/ok.tokens.css', 'utf8'), css);
});

test('an invalid project look exits 1 and writes nothing', () => {
  const out = join(dir, 'bad.css');
  const r = spawnSync('node', ['system/tools/build-css.mjs', '--look', 'test/fixtures/bad-look.json', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /contrast contentSecondary/);
  assert.ok(!existsSync(out));
});

test('a valid project look writes only its own block', () => {
  const out = join(dir, 'line.css');
  const r = spawnSync('node', ['system/tools/build-css.mjs', '--look', 'system/looks/line.json', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const written = readFileSync(out, 'utf8');
  assert.match(written, /^\[data-look="line"\]/);
  assert.doesNotMatch(written, /:root|paper/);
});
