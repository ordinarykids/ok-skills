// Looks are the only source of colour, type and shape values. See SYSTEM.md.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrast } from './contrast.mjs';

const system = join(dirname(fileURLToPath(import.meta.url)), '..');

export const BUILT_IN = ['plain', 'paper', 'ink', 'lime', 'line', 'annual'];

export const ROLES = [
  'backgroundPrimary',
  'backgroundSecondary',
  'backgroundInversePrimary',
  'backgroundAccent',
  'contentPrimary',
  'contentSecondary',
  'contentInversePrimary',
  'contentOnAccent',
  'borderOpaque',
  'borderSelected',
  'focus',
];

const SHAPE = {
  color: [...ROLES, 'data'],
  type: ['family', 'weightRegular', 'weightMedium', 'weightStrong'],
  shape: ['radiusAction', 'radiusField', 'radiusContainer', 'hairline'],
  imagery: ['style', 'note'],
  motion: ['character', 'typeEnter'],
  sound: ['note'],
};

const FLOORS = [
  ['contentPrimary', 'backgroundPrimary', 7],
  ['contentPrimary', 'backgroundSecondary', 4.5],
  ['contentSecondary', 'backgroundPrimary', 4.5],
  ['contentSecondary', 'backgroundSecondary', 4.5],
  ['contentInversePrimary', 'backgroundInversePrimary', 7],
  ['contentOnAccent', 'backgroundAccent', 4.5],
  ['borderSelected', 'backgroundPrimary', 3],
  ['focus', 'backgroundPrimary', 3],
];

const IMAGERY = ['geometry', 'type', 'dot-field', 'photo'];
const CHARACTER = ['quiet', 'loud'];
const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const kebab = (name) => name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

export const loadBase = () => readJson(join(system, 'base.json'));

export function loadLook(nameOrPath) {
  const isPath = nameOrPath.includes('/') || nameOrPath.endsWith('.json');
  const path = isPath ? nameOrPath : join(system, 'looks', nameOrPath + '.json');
  if (!existsSync(path)) throw new Error('Unknown look: ' + nameOrPath);
  return readJson(path);
}

export function validateLook(look) {
  const problems = [];
  if (!/^[a-z][a-z0-9-]*$/.test(look.name ?? ''))
    problems.push(`name must be lower-case letters, digits and hyphens: ${JSON.stringify(look.name)}`);
  if (!look.label) problems.push('missing label');
  if (!Array.isArray(look.forbid)) problems.push('missing forbid');

  for (const [section, keys] of Object.entries(SHAPE)) {
    if (!look[section]) {
      problems.push('missing ' + section);
      continue;
    }
    for (const key of keys)
      if (look[section][key] === undefined) problems.push(`missing ${section}.${key}`);
  }

  for (const section of ['type', 'shape']) {
    for (const [key, value] of Object.entries(look[section] ?? {})) {
      if (!['number', 'string'].includes(typeof value) || /[;{}<>@()\\/]/.test(String(value)))
        problems.push('Invalid CSS value in ' + section + '.' + key);
    }
  }
  const color = look.color ?? {};
  for (const role of ROLES)
    if (color[role] !== undefined && !isHex(color[role]))
      problems.push(`color.${role} is not a hex colour: ${JSON.stringify(color[role])}`);
  if (color.data !== undefined && !(Array.isArray(color.data) && color.data.length === 5 && color.data.every(isHex)))
    problems.push('color.data needs five hex colours');

  if (look.imagery?.style !== undefined && !IMAGERY.includes(look.imagery.style))
    problems.push(`imagery.style must be one of ${IMAGERY.join(', ')}`);
  if (look.motion?.character !== undefined && !CHARACTER.includes(look.motion.character))
    problems.push(`motion.character must be one of ${CHARACTER.join(', ')}`);

  for (const [front, back, floor] of FLOORS) {
    if (!isHex(color[front]) || !isHex(color[back])) continue;
    const ratio = contrast(color[front], color[back]);
    if (ratio < floor) problems.push(`contrast ${front} on ${back} is ${ratio.toFixed(2)}, needs ${floor}`);
  }
  return problems;
}

export function lookVariables(look) {
  const { color, type, shape } = look;
  return [
    ...ROLES.map((role) => [kebab(role), color[role]]),
    ...color.data.map((value, i) => [`data-${i + 1}`, value]),
    ['font', type.family],
    ['font-reading', type.reading ?? type.family],
    ['weight-regular', type.weightRegular],
    ['weight-medium', type.weightMedium],
    ['weight-strong', type.weightStrong],
    ['radius-action', shape.radiusAction],
    ['radius-field', shape.radiusField],
    ['radius-container', shape.radiusContainer],
    ['hairline', shape.hairline],
  ].map(([name, value]) => `  --ok-${name}: ${value};`);
}

export const lookToCss = (look) => `[data-look="${look.name}"] {\n${lookVariables(look).join('\n')}\n}\n`;

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, target] = process.argv.slice(2);
  if (command !== 'validate' || !target) {
    console.error('usage: look.mjs validate <name or path.json>');
    process.exit(2);
  }
  try {
    const problems = validateLook(loadLook(target));
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log(`${target}: valid`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
