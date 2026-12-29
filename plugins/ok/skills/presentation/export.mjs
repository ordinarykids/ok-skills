// The ways out of one deck.
//   node export.mjs one deck.html [talk.html]       a single file that plays anywhere, with no network
//   node export.mjs next deck.html a-new-folder     a Next.js app, where any slide can be a React component
//   node export.mjs slides deck.html [talk.pptx]    editable slides, for Google Slides, Keynote or PowerPoint
//   node export.mjs video deck.html [talk.mp4]      the deck playing by itself, with its changes and quiet music
//   node export.mjs all deck.html a-new-folder      all four, from the one outline
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { bundle } from '../../system/tools/bundle.mjs';
import { load } from './lib/outline.mjs';

const HELP = `usage: export.mjs one <deck.html> [out.html]
       export.mjs next <deck.html> <new folder>
       export.mjs slides <deck.html> [out.pptx]
       export.mjs video <deck.html> [out.mp4] [--seconds 60] [--size 1280x720] [--silent | --audio track.wav [--offset 0]] [--small] [--jobs 3]
       export.mjs video <deck.html> [new.jpg] --sheet          both sides of every change, to look at first. Without a name it is video.jpg, and is replaced
       export.mjs video <deck.html> <new.png> --frame 60       one frame
       export.mjs all <deck.html> <new folder> [the same options as video]`;
const [kind, file, ...others] = process.argv.slice(2), here = import.meta.dirname, films = ['video', 'all'].includes(kind);
const to = others[0]?.startsWith('--') ? undefined : others.shift();
const stop = (message, code = 1) => { console.error(message); process.exit(code); };
if (!['one', 'next', 'slides', 'video', 'all'].includes(kind) || !file || (['next', 'all'].includes(kind) && !to) || (!films && others.length)) stop(HELP, 2);
let made;
try { made = load(file); } catch (error) { stop(error.message); }
const { dir, html, kit, deck, outline, scripts, shown, pages, outside } = made;
const named = (ending) => resolve(kind !== 'all' && to ? to : join(dir, `${(deck.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'deck')}.${ending}`));
function whole(page) { const { html, problems } = bundle(readFileSync(join(dir, page), 'utf8'), dirname(join(dir, page))); if (problems.length) stop(`${page} cannot travel with the deck:\n${problems.join('\n')}`); return html; }

if (kind === 'one') {
  const out = named('html');
  if (out === resolve(file)) stop('Choose another name: that is the deck itself.');
  const live = pages.length ? `<script>deck.pages = ${JSON.stringify(Object.fromEntries(pages.map((p) => [p, whole(p)]))).replaceAll('<', '\\u003c')};</script>\n` : '';
  const full = html.replace('<title>Deck</title>', () => `<title>${deck.name.replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c])}</title>`)
    .replace('<main></main>', () => `<main class="ok-deck">\n<div class="dk-stage">\n${OKDeck.markup(deck)}\n</div>\n</main>`)
    .replace(`<script src="${scripts.at(-1)}"></script>\n`, (tag) => tag + live);
  const { html: done, problems } = bundle(full, dir);
  if (problems.length) stop(problems.join('\n'));
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, done);
  console.log(`${out}\n${(Buffer.byteLength(done) / 1e6).toFixed(1)} MB. The notes are in it.`);
}

if (kind === 'next') {
  const out = resolve(to);
  if (existsSync(out) && readdirSync(out).length) stop(`${out} has something in it. Choose a new folder.`);
  if (outside.length) stop(`Move these into the deck's own folder first: ${outside.join(', ')}`);
  const text = readFileSync(join(dir, outline), 'utf8');
  if (!/^\s*globalThis\.deck\s*=/m.test(text)) stop(`${outline} must set the outline with "globalThis.deck =".`);
  cpSync(join(here, 'templates/next'), out, { recursive: true });
  renameSync(join(out, 'gitignore'), join(out, '.gitignore'));
  cpSync(kit, join(out, 'public/_ok'), { recursive: true });
  writeFileSync(join(out, 'app/deck.js'), text.replace(/^(\s*)globalThis\.deck\s*=/m, '$1export default'));
  for (const each of shown) if (!/^data:/.test(each)) cpSync(join(dir, each), join(out, 'public', each), { recursive: true });
  for (const each of pages) { mkdirSync(dirname(join(out, 'public', each)), { recursive: true }); writeFileSync(join(out, 'public', each), whole(each)); }
  writeFileSync(join(out, 'app/deck.css'), (html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '').trim() + '\n');
  const layout = join(out, 'app/layout.jsx'), look = html.match(/data-look="([\w-]+)"/)?.[1] ?? 'plain', own = existsSync(join(kit, 'look.css'));
  const floor = existsSync(join(kit, 'ok.floor.js')) ? "'floor', 'deck'" : "'deck'"; // the floor is 5 MB, and comes along only where it is used
  writeFileSync(layout, readFileSync(layout, 'utf8').replace("'deck']", floor + ']').replace(/data-look="[\w-]+"/, `data-look="${look}"`).replace("import '../public/_ok/ok.css';", (line) => (own ? "import '../public/_ok/look.css';\n" : '') + line));
  const pack = join(out, 'package.json'); writeFileSync(pack, readFileSync(pack, 'utf8').replace('"ok-deck"', JSON.stringify(basename(out).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '') || 'ok-deck')));
  console.log(`${out}\nThen, in that folder: npm install, npm run dev`);
}

if (kind === 'slides') {
  const { slides } = await import('./lib/slides.mjs');
  const out = named('pptx'); mkdirSync(dirname(out), { recursive: true });
  const said = await slides(resolve(file), out, { deck, dir }).catch((error) => stop(error.message));
  console.log([out, ...said].join('\n'));
}

if (films) {
  const at = others.indexOf('--seconds'), asked = at < 0 ? undefined : Number(others.splice(at, 2)[1]);
  if (at >= 0 && !(asked > 0)) stop('--seconds is how long the whole video should be, such as --seconds 60.');
  const size = others[others.indexOf('--size') + 1], [w, h] = others.includes('--size') ? String(size).split('x').map(Number) : [16, 9];
  if (Math.abs(w / h - 16 / 9) > 0.02) stop(`A deck is 16 by 9, so its video is too: 1920x1080, 1280x720 or 3840x2160, not ${size}. For an upright or square one, make a film of its own with OK sizzle.`);
  const video = async (out) => { const { film } = await import('./lib/film.mjs'); return film(made, out, { seconds: asked, options: others }); };
  if (kind === 'video') {
    const again = others.includes('--sheet') && !to, out = again ? join(dir, 'video.jpg') : named(others.includes('--sheet') ? 'jpg' : others.includes('--frame') ? 'png' : 'mp4');
    if (again) rmSync(out, { force: true }); // like sheet.jpg, it is only there to be looked at
    console.log((await video(out).catch((error) => stop(error.message))).join('\n'));
  } else {
    const out = resolve(to), name = basename(named('x'), '.x');
    if (existsSync(out) && readdirSync(out).length) stop(`${out} has something in it. Choose a new folder.`);
    mkdirSync(out, { recursive: true });
    for (const [way, target] of [['one', `${name}.html`], ['next', 'nextjs'], ['slides', `${name}.pptx`], ['video', `${name}.mp4`]]) {
      const said = spawnSync(process.execPath, [import.meta.filename, way, resolve(file), join(out, target), ...(way === 'video' ? process.argv.slice(5) : [])], { encoding: 'utf8' });
      if (said.status !== 0) stop(`${way}: ${said.stderr.trim()}\nWhat was made before it is in ${out}.`);
      console.log(said.stdout.trim());
    }
  }
}
