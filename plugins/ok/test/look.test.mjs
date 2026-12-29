import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { contrast } from '../system/lib/contrast.mjs';
import { ROLES, loadBase, loadLook, validateLook, lookToCss } from '../system/lib/look.mjs';

const BUILT_IN = ['plain', 'paper', 'ink', 'lime', 'line', 'annual'];

test('contrast matches known pairs', () => {
  assert.ok(Math.abs(contrast('#181816', '#FAF9F6') - 16.89) < 0.01);
  assert.ok(Math.abs(contrast('#6B6F76', '#F3F3F3') - 4.55) < 0.01);
  assert.ok(Math.abs(contrast('#000000', '#FFFFFF') - 21) < 1e-9);
});

test('contrast does not depend on order', () => {
  assert.equal(contrast('#181816', '#FAF9F6'), contrast('#FAF9F6', '#181816'));
});

test('all four looks are valid', () => {
  for (const name of BUILT_IN) assert.deepEqual(validateLook(loadLook(name)), [], name);
});

test('paper carries the Hey Dude workspace values', () => {
  const c = loadLook('paper').color;
  assert.equal(c.backgroundPrimary, '#FAF9F6');
  assert.equal(c.contentPrimary, '#181816');
  assert.equal(c.contentSecondary, '#62625E');
  assert.equal(c.borderOpaque, '#DDDDD7');
  assert.equal(c.backgroundAccent, '#E4FC51');
});

test('there are eleven roles', () => assert.equal(ROLES.length, 11));

test('base scale carries the spec values', () => {
  const b = loadBase();
  assert.equal(b.space['4'], '16px');
  assert.equal(b.ease.out, 'cubic-bezier(0.2, 0.8, 0.4, 1)');
  assert.deepEqual(b.frames, { fps: 30, rollIn: 17, rollStagger: 3, rollOut: 16, loop: 240 });
  assert.equal(b.layout.contentMax, '1264px');
  assert.equal(Object.keys(b.type).length, 17);
});

test('a pale look is refused with the role and the ratio', () => {
  const problems = validateLook(loadLook('test/fixtures/bad-look.json'));
  assert.ok(
    problems.includes('contrast contentSecondary on backgroundPrimary is 1.87, needs 4.5'),
    problems.join('\n'),
  );
});

test('missing roles and bad colours are named', () => {
  const look = structuredClone(loadLook('paper'));
  delete look.color.contentSecondary;
  look.color.focus = 'red';
  const p = validateLook(look);
  assert.ok(p.includes('missing color.contentSecondary'));
  assert.ok(p.includes('color.focus is not a hex colour: "red"'));
});

test('a missing section is named and does not crash', () => {
  const look = structuredClone(loadLook('paper'));
  delete look.type;
  delete look.color;
  const p = validateLook(look);
  assert.ok(p.includes('missing type'));
  assert.ok(p.includes('missing color'));
});

test('no look can ask for line drawings', () => {
  const look = structuredClone(loadLook('line'));
  assert.equal(look.imagery.style, 'geometry');
  look.imagery.style = 'line-drawing';
  assert.ok(validateLook(look).some((x) => x.startsWith('imagery.style')));
});

test('unknown imagery and motion are named', () => {
  const look = structuredClone(loadLook('paper'));
  look.imagery.style = 'clipart';
  look.motion.character = 'bouncy';
  const p = validateLook(look);
  assert.ok(p.some((x) => x.startsWith('imagery.style')));
  assert.ok(p.some((x) => x.startsWith('motion.character')));
});

test('a name that would break the stylesheet is refused', () => {
  const look = structuredClone(loadLook('paper'));
  look.name = 'My "Brand"';
  assert.ok(validateLook(look).some((x) => x.startsWith('name ')));
});

test('unknown look throws', () => assert.throws(() => loadLook('nope'), /Unknown look: nope/));

test('lookToCss scopes to the look', () => {
  const css = lookToCss(loadLook('ink'));
  assert.match(css, /^\[data-look="ink"\]\s*\{/);
  assert.match(css, /--ok-background-primary:\s*#181816;/);
  assert.match(css, /--ok-data-1:\s*#EC392D;/);
  assert.match(css, /--ok-radius-action:\s*40px;/);
});

test('validate command exits 1 and prints problems', () => {
  const bad = spawnSync('node', ['system/lib/look.mjs', 'validate', 'test/fixtures/bad-look.json'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /contrast contentSecondary/);
  const good = spawnSync('node', ['system/lib/look.mjs', 'validate', 'line'], { encoding: 'utf8' });
  assert.equal(good.status, 0);
});
