// Starts a page from a template, with its own copy of the OK system, its kit, beside it in _ok/.
//   node new.mjs film DIR --look ink     a new page. A kit that is already there is left as it is
//   node new.mjs next DIR --look plain    a Next.js app: a page, an app screen, and the parts as React components
//   node new.mjs deck DIR --template keynote    a slide deck: deck.html, and deck.js, the outline you write
//   node new.mjs floor DIR               adds the floor, ok.floor.js, to a kit that is there: panels that turn over and open
//   node new.mjs weight DIR              adds weight, ok.weight.js, to a kit that is there: flat things that fall and roll
//   node new.mjs update DIR              brings the kit in DIR up to date. Every page there may look different after it
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BUILT_IN, loadLook, lookToCss, validateLook } from '../lib/look.mjs';

const system = join(dirname(fileURLToPath(import.meta.url)), '..');
const skills = join(system, '..', 'skills');
const KINDS = ['prototype', 'landing', 'board', 'motion-study', 'film', 'next', 'deck'];
const DECKS = ['pitch', 'readout', 'showcase', 'keynote'];
const SHARED = ['dist/ok.tokens.css', 'css/ok.css', 'js/ok.motion.js', 'js/ok.dots.js', 'js/ok.forms.js', 'js/ok.geometry.js', 'js/ok.notation.js', 'js/ok.marks.js'];
const FILM = ['css/ok.film.css', 'js/ok.film.js'], DECK = ['css/ok.deck.css', 'js/ok.deck.js'], ENGINES = { floor: 'js/ok.floor.js', weight: 'js/ok.weight.js' }; // only where they are used

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { look: { type: 'string' }, name: { type: 'string' }, template: { type: 'string' } },
});
const stop = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};
const [kind, dir] = positionals;
if (!kind || !dir) stop(`usage: new.mjs <${KINDS.join('|')}> <dir> [--look <name or path.json>] [--name <name>] [--template <pitch|readout|showcase|keynote>]\n       new.mjs floor <dir>\n       new.mjs weight <dir>\n       new.mjs update <dir>`, 2);
const app = kind === 'next' || (['update', ...Object.keys(ENGINES)].includes(kind) && existsSync(join(dir, 'public', '_ok')));
const kit = app ? join(dir, 'public', '_ok') : join(dir, '_ok');
const inKit = (file) => join(kit, file.split('/').pop());
const older = (files) => files.filter((file) => existsSync(inKit(file)) && !readFileSync(inKit(file)).equals(readFileSync(join(system, file))));
if (Object.hasOwn(ENGINES, kind)) {
  const engine = ENGINES[kind], tag = `<script src="_ok/ok.${kind}.js"></script>`;
  if (!existsSync(inKit(SHARED[0]))) stop(`There is no kit in ${dir}. Start a page there first.`);
  copyFileSync(join(system, engine), inKit(engine));
  // Before whatever plays it. A page of any other kind loads it after its own scripts.
  const pages = app ? [] : readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => join(dir, f)), done = []; // in a Next.js app the Floor or Weight part loads it when it is needed
  for (const page of pages) {
    const text = readFileSync(page, 'utf8'); if (text.includes(`ok.${kind}.js`)) continue;
    const next = text.replace(/<script src="_ok\/ok\.(film|deck)\.js"><\/script>/, `${tag}\n$&`);
    const put = next !== text ? next : text.replace(/(<script src="_ok\/ok\.[\w]+\.js"><\/script>\n)(?![\s\S]*<script src="_ok)/, `$1${tag}\n`);
    if (put !== text) { writeFileSync(page, put); done.push(page); }
  }
  console.log(`${inKit(engine)}${done.length ? `\nLoaded in ${done.join(', ')}` : ''}`);
  process.exit();
}
if (kind === 'update') {
  if (!existsSync(inKit(SHARED[0]))) stop(`There is no kit in ${dir}.`);
  // A kit made before a part existed is given it, because the other files may use it.
  const changed = [...older([...SHARED, ...FILM, ...DECK, ...Object.values(ENGINES)]), ...SHARED.filter((file) => !existsSync(inKit(file)))];
  for (const file of changed) copyFileSync(join(system, file), inKit(file));
  if (existsSync(join(kit, 'look.json'))) writeFileSync(join(kit, 'look.css'), lookToCss(loadLook(join(kit, 'look.json'))));
  console.log(changed.length ? `Updated ${changed.map((file) => file.split('/').pop()).join(', ')}. Look at every page in ${dir} again.` : `${kit} is up to date.`);
  process.exit();
}
if (!KINDS.includes(kind)) stop(`Unknown page: ${kind}. Choose ${KINDS.join(', ')}.`);
const film = kind === 'film', deck = kind === 'deck';
if (values.template && !deck) stop('--template is for a deck.');
if (deck && !DECKS.includes(values.template ??= 'pitch')) stop(`Unknown template: ${values.template}. Choose ${DECKS.join(', ')}.`);
values.look ??= 'plain'; // one look for everything, so that a page, a deck and a film of one project belong together
const called = deck ? values.name : undefined; if (deck) values.name = 'deck'; // a deck's name is said on its slides. Its files are always deck.html and deck.js
values.name ??= film ? 'film' : deck ? 'deck' : 'index';
if (!/^[\w-]+$/.test(values.name)) stop(`A name can hold letters, digits, hyphens and underscores: ${values.name}`);

// Everything is checked before anything is written.
let look;
try {
  look = loadLook(values.look);
} catch (error) {
  stop(error.message);
}
const problems = validateLook(look);
if (problems.length) stop(problems.join('\n'));
const own = !BUILT_IN.includes(values.look);
if (own && BUILT_IN.includes(look.name)) stop(`${look.name} is the name of a built-in look. Give this one its own name.`);

const page = app ? join(dir, 'package.json') : join(dir, values.name + '.html');
const outline = join(dir, values.name + '.js');
if (deck && (existsSync(outline) || existsSync(page))) stop(`A deck already exists in ${dir}. Choose another folder.`);
if (existsSync(page)) stop(`${page} already exists. Choose another folder, or another name with --name.`);
if (own && existsSync(join(kit, 'look.json'))) {
  const there = loadLook(join(kit, 'look.json'));
  if (JSON.stringify(there) !== JSON.stringify(look)) stop(`${dir} already uses the look ${there.name}${there.name === look.name ? ', with other values' : ''}. Put this page in another folder.`);
}
const parts = [...SHARED, ...(film ? FILM : deck ? DECK : [])], behind = older(parts);
if (behind.length) stop(`${kit} is an older copy, or was changed by hand: ${behind.map((file) => file.split('/').pop()).join(', ')}. The pages there depend on it. Put this page in another folder, or run "new.mjs update ${dir}" first and look at them again.`);

mkdirSync(kit, { recursive: true });
for (const file of parts) copyFileSync(join(system, file), inKit(file));
if (app) {
  cpSync(join(skills, 'design', 'templates', 'next'), dir, { recursive: true });
  renameSync(join(dir, 'gitignore'), join(dir, '.gitignore'));
  const layout = join(dir, 'app', 'layout.jsx');
  let text = readFileSync(layout, 'utf8').replace(/data-look="[\w-]+"/, `data-look="${look.name}"`);
  if (own) {
    writeFileSync(join(kit, 'look.css'), lookToCss(look));
    writeFileSync(join(kit, 'look.json'), JSON.stringify(look, null, 2) + '\n');
    text = text.replace("import '../public/_ok/ok.css';", "import '../public/_ok/look.css';\n$&");
  }
  writeFileSync(layout, text);
  console.log(`${dir}\nThen, in that folder: npm install, npm run dev`);
  process.exit();
}
let html = readFileSync(deck ? join(skills, 'presentation/templates/page.html') : join(skills, film ? 'sizzle' : 'design', 'templates', kind + '.html'), 'utf8').replace(/data-look="[\w-]+"/, `data-look="${look.name}"`);
if (own) {
  writeFileSync(join(kit, 'look.css'), lookToCss(look));
  writeFileSync(join(kit, 'look.json'), JSON.stringify(look, null, 2) + '\n');
  html = html.replace('<link rel="stylesheet" href="_ok/ok.css">', '<link rel="stylesheet" href="_ok/look.css">\n$&');
}
const swatches = Object.fromEntries([...lookToCss(look).matchAll(/(--ok-[\w-]+): (#[a-fA-F0-9]{6});/g)].map(([,key,color])=>[key,color]));
html = html.replace(/data-value="([^"]+)">(?=<\/span>)/g,(match,key)=>match+(swatches[key] ?? ''));
if (deck) {
  writeFileSync(outline, readFileSync(join(skills, 'presentation/templates', values.template + '.js'), 'utf8').replace(/^  name: '.*',$/m, (line) => (called ? `  name: ${JSON.stringify(called)},` : line)));
  console.log(outline);
}
writeFileSync(page, html);
console.log(page);
