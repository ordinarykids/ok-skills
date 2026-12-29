// A deck as a video: how long each slide stays, and the page the renderer is given.
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const list = (v) => (v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v]);
const flat = (v) => (v && typeof v === 'object' ? Object.entries(v).filter(([k]) => Array.isArray(v) || ['title', 'body', 'more', 'value', 'by'].includes(k)).flatMap(([, each]) => flat(each)) : v === undefined || v === null || typeof v === 'boolean' ? [] : [String(v)]);
const half = (seconds) => Math.round(seconds * 2) / 2; // a beat of the music is half a second, and every change falls on one
const LOOK = ['chart', 'table', 'picture', 'show', 'own']; // there is something to take in besides the words

// How long someone needs who sees the slide for the first time and has nobody to explain it.
function reading(s, steps) {
  const words = [s.value, s.title, s.body, s.by, s.note, s.items, s.columns, s.bars, s.html?.replace(/<(style|script|svg)[\s\S]*?<\/\1>|<[^>]+>/g, ' ')].flatMap(flat).join(' ').split(/\s+/).filter(Boolean).length;
  const seen = LOOK.includes(s.layout) || ['draw', 'image', 'mark', 'plate', 'page'].some((k) => s[k]) ? 1 : 0;
  return { words, needs: 1.2 + words / 3.4 + seen + steps * 0.8 };
}
const slow = (s) => (s.takes ? s.takes - 0.9 : ['flip', 'drop'].includes(s.turn) ? 1.6 : 0); // the change into it is longer than most

// `lasts(path)` is how long a film is. `seconds` is what the whole should come to.
export function pace(deck, { seconds, lasts = () => 0 } = {}) {
  const all = deck.slides.map((s, i) => {
    const steps = globalThis.OKDeck.steps(s), film = s.film && !s.loop ? lasts(s.film) : 0, set = Number(s.stay) > 0;
    const { words, needs } = reading(s, steps), least = half(1.5 + slow(s) + steps * 0.8);
    const stay = set ? Number(s.stay) : film ? Math.ceil((film + 1) * 2) / 2 : half(Math.min(11 + steps * 0.8, Math.max(3 + steps, needs)) + slow(s) + (i === deck.slides.length - 1 ? 1 : 0));
    return { words, needs, steps, least: set || film ? stay : Math.min(least, stay), stay, fixed: Boolean(set || film) };
  });
  const sum = (key) => all.reduce((n, s) => n + s[key], 0);
  if (seconds) {
    if (seconds < sum('least')) throw new Error(`These ${all.length} slides need at least ${Math.ceil(sum('least'))} seconds, not ${seconds}. Take out whole slides, or give it longer.`);
    // Every slide gives up, or is given, the same share. One that is as short as it can be stays so, and the rest share again.
    let open = all.filter((s) => !s.fixed), left = seconds - all.filter((s) => s.fixed).reduce((n, s) => n + s.stay, 0);
    if (!open.length && left > 0.01) throw new Error(`Every slide has its own length, and together they are ${sum('stay')} seconds. Take out a "stay", or leave out --seconds.`);
    for (let again = true; again;) {
      const share = left / open.reduce((n, s) => n + s.stay, 0), short = open.filter((s) => s.stay * share < s.least);
      again = short.length > 0 && short.length < open.length;
      for (const s of again ? short : open) { s.stay = again ? s.least : s.stay * share; if (again) left -= s.stay; }
      if (again) open = open.filter((s) => !short.includes(s));
    }
  }
  // Whole frames, counted from the start, so that nothing drifts.
  let from = 0; const events = [], slides = all.map(({ stay, steps, words, needs }, i) => {
    const start = Math.round(from * 30), end = Math.round((from += stay) * 30), first = Math.min(1.2 + slow(deck.slides[i]), stay / (steps + 1)), rest = (stay - first) / Math.max(1, steps);
    for (let k = 0; k <= steps; k++) if (i || k) events.push({ at: start + Math.round((k ? first + (k - 1) * rest : 0) * 30), slide: i, step: k });
    return { start, end, words, needs };
  });
  if (seconds) slides.at(-1).end = Math.round(seconds * 30);
  return { slides, events, frames: slides.at(-1).end };
}

const clock = (frame) => `${Math.floor(frame / 1800)}:${String(Math.floor(frame / 30) % 60).padStart(2, '0')}`;
const named = (s) => [s.layout === 'number' && s.value, s.title].filter(Boolean).join(' ').replace(/\s+/g, ' ') || s.layout;

// Makes the page, gives it to the renderer with what was asked, and takes the page away again.
export function film({ dir, html, deck }, out, { seconds, options = [] } = {}) {
  const lasts = (file) => { const said = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(dir, file)], { encoding: 'utf8' }); if (!(Number(said.stdout) > 0)) throw new Error(`${file} cannot be played.`); return Number(said.stdout); };
  const { slides, events, frames } = pace(deck, { seconds, lasts });
  const score = {
    fps: 30, beat: 15, frames, words: [], sound: deck.sound === false ? false : { music: 'still', level: -20, ...deck.sound },
    shots: slides.map(({ start, end }, i) => ({ name: named(deck.slides[i]).slice(0, 24), start, end, cut: i ? 'morph' : null, over: 27, energy: 1, type: true, cues: [] })),
  };
  const inside = (text) => text.replaceAll('</', '<\\/'), page = join(dir, `.deck-film-${process.pid}.html`);
  const before = `<script>globalThis.okPaces = ${inside(JSON.stringify({ events, frames, score, lead: 20 }))};\n${readFileSync(join(import.meta.dirname, 'film-page.js'), 'utf8')}</script>\n`;
  writeFileSync(page, html.replace(/<script\b/, () => before + '<script'));
  const away = () => rmSync(page, { force: true });
  process.once('exit', away); for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1));
  const said = spawnSync(process.execPath, [join(import.meta.dirname, '../../sizzle/render.mjs'), page, out, ...options], { encoding: 'utf8' });
  away();
  if (said.status !== 0) throw new Error((said.stderr || 'The renderer stopped.').replaceAll(page, 'the deck').trim());
  // Nobody can ask it to wait, so a slide that goes by before it can be read is named.
  const long = (s) => (s.end - s.start) / 30, note = (s) => (long(s) < s.needs * 0.8 ? `   ${s.words} words need about ${Math.round(s.needs)} s. Say less, or give it \`stay: ${Math.round(s.needs)}\`` : '');
  return [...slides.map((s, i) => `${clock(s.start)}  ${String(+long(s).toFixed(1)).padStart(4)} s  ${named(deck.slides[i])}${note(s)}`), `${clock(frames)}  end`, said.stdout.trim()];
}
