// Checks a page against the craft rules a machine can see. The rest is in the design skill's checklist.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { decodeText, tokens } from '../lib/html.mjs';
import { BUILT_IN, loadLook } from '../lib/look.mjs';
import { bundle } from './bundle.mjs';

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const NATIVE = new Set('button a input select textarea summary'.split(' '));
const FORBIDDEN = {
  shadow: /(?:box|text)-shadow\s*:(?!\s*(?:none|initial|unset|inherit))[^;}"]+|drop-shadow\([^;}]*/gi,
  gradient: /[a-z-]*gradient\([^;}]*/gi,
  glass: /backdrop-filter\s*:(?!\s*none)[^;}"]+/gi,
};

export function checkPage(html, { baseDir, look } = {}) {
  const problems = [];
  const report = (problem) => problems.includes(problem) || problems.push(problem);

  // Bundling first means linked stylesheets are checked too, and a page that passes can be handed over.
  const whole = bundle(html, baseDir ?? '/no-folder');
  for (const problem of whole.problems) if (baseDir || problem.startsWith('external')) report(problem);
  const all = tokens(whole.html);
  const open = all.filter((t) => t.kind === 'open');

  const root = open.find((t) => t.name === 'html')?.attrs ?? {};
  if (!root.lang) report('missing lang on <html>');
  if (!/<title\b[^>]*>\s*\S[\s\S]*?<\/title>/i.test(whole.html)) report('missing <title>');
  if (!open.some((t) => t.name === 'meta' && t.attrs.name === 'viewport')) report('missing viewport meta');
  if (!root['data-look']) report('no data-look on <html>');

  const css = [
    ...all.filter((t) => t.kind === 'style').map((t) => t.body),
    ...open.filter((t) => t.attrs.style).map((t) => t.attrs.style),
  ].map((text) => text.replace(/\/\*[\s\S]*?\*\//g, ''));
  if (!css.some((text) => text.includes('prefers-reduced-motion'))) report('no reduced-motion rule');

  look ??= BUILT_IN.includes(root['data-look']) ? loadLook(root['data-look']) : undefined;
  for (const kind of look?.forbid ?? []) {
    for (const text of css) for (const [found] of text.matchAll(FORBIDDEN[kind] ?? /$^/g)) report(`forbidden in ${look.label}: ${found.trim().slice(0, 60)}`);
    if (kind === 'gradient' && open.some((t) => /^(linear|radial)gradient$/.test(t.name))) report(`forbidden in ${look.label}: an SVG gradient`);
  }

  const words = decodeText(whole.html.replace(/<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1\s*>/gi, ''));
  const emoji = words.match(/\p{Emoji_Presentation}|\p{Emoji}\uFE0F/u);
  if (emoji) report('emoji: ' + emoji[0]);

  // Habits that give a generated page away. Words and styles of the page itself, not of the system.
  const own = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '') + open.map((t) => t.attrs.style ?? '').join(';');
  if (/text-transform\s*:\s*uppercase/i.test(own)) report('capitals: a label set in capitals. Set it in sentence case, in the weight of the text around it');
  const text = (part) => decodeText(part.replace(/<[^>]+>/g, '\u0001'));
  const page = whole.html.replace(/<!--[\s\S]*?-->|<(style|script|svg)\b[\s\S]*?<\/\1\s*>/gi, '');
  const lines = text(page).split('\u0001').map((line) => line.trim()).filter(Boolean);
  const dotted = lines.find((line) => /\S\s*[·•]\s*\S/.test(line) || /^[·•]$/.test(line));
  if (dotted) report(`dots between words: "${dotted.slice(0, 40)}". Use a column, a comma or space`);
  for (const [part] of page.matchAll(/<(a|button)\b[\s\S]*?<\/\1\s*>/gi)) if (/[→↗➔➜⟶›»]/.test(text(part))) report(`arrow on something pressed: "${text(part).replaceAll('\u0001', '').trim().slice(0, 40)}". The words are enough`);
  const dash = lines.find((line) => line.length < 60 && /\S \u2014 \S/.test(line));
  if (dash) report(`dash joining two scraps: "${dash.slice(0, 40)}". Write a sentence, or two lines`);
  if (lines.filter((line) => /^0\d$/.test(line)).length > 1) report('numbers as decoration: 01, 02. Number a thing only when people refer to it by its number, and then write 1, 2');
  const labelled = page.match(/<(\w+)\b[^>]*class="[^"]*(?:eyebrow|kicker|overline)[^"]*"[^>]*>(?:(?!<\/?(?:article|section|h\d)\b)[\s\S])*?<\/\1>\s*<h[12]\b/gi) ?? [];
  if (labelled.length > 1) report(`a label over every heading: ${labelled.length} of them. Let the heading say it. Keep a label for a date, a place or a kind`);

  for (const { name, attrs, raw } of open) {
    if (attrs.onclick === undefined && attrs['data-ok-open'] === undefined) continue;
    const reachable = attrs.role !== undefined && attrs.tabindex !== undefined;
    if (!reachable && (!NATIVE.has(name) || (name === 'a' && attrs.href === undefined))) report('not keyboard reachable: ' + raw.slice(0, 80));
  }

  // A moment outside every view (in a shared header, say) is on screen with each of them.
  const stack = [];
  const views = [];
  let shared = 0;
  for (const token of all) {
    if (token.kind === 'open') {
      const inside = stack.findLast((entry) => entry.view)?.view;
      let view;
      if (token.attrs['data-view'] !== undefined) views.push((view = { name: token.attrs['data-view'] || token.attrs.id || `view ${views.length + 1}`, moments: 0 }));
      if (token.attrs['data-ok-moment'] !== undefined) (view ?? inside) ? (view ?? inside).moments++ : shared++;
      if (!VOID.has(token.name) && !token.raw.endsWith('/>')) stack.push({ name: token.name, view });
    } else if (token.kind === 'close') {
      const at = stack.findLastIndex((entry) => entry.name === token.name);
      if (at >= 0) stack.length = at;
    }
  }
  const total = shared + views.reduce((sum, view) => sum + view.moments, 0);
  const film = /<script\b[^>]*\bsrc=["'][^"']*ok\.(film|deck)\.js["']/.test(html); // a film marks its own, and in a deck each slide is a view
  if (!total && !film) report('expressive moment: none marked. Put data-ok-moment on the one thing that should be remembered');
  if (!views.length && shared > 1) report(`expressive moment: ${shared} on this page, keep one`);
  for (const view of views) if (view.moments + shared > 1) report(`expressive moment: ${view.moments + shared} in ${view.name}, keep one`);
  return problems;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { look: { type: 'string' } } });
  const [file] = positionals;
  const stop = (message, code = 1) => {
    console.error(message);
    process.exit(code);
  };
  if (!file) stop('usage: check.mjs <file.html> [--look <path.json>]', 2);
  if (!existsSync(file)) stop('no such file: ' + file);
  const baseDir = dirname(resolve(file));
  const html = readFileSync(file, 'utf8');
  const name = tokens(html).find((t) => t.name === 'html')?.attrs['data-look'];
  let look;
  try {
    const beside = [baseDir, dirname(baseDir)].map((dir) => join(dir, '_ok', 'look.json')).find(existsSync);
    if (values.look) look = loadLook(values.look);
    else if (name && !BUILT_IN.includes(name)) {
      if (!beside) throw new Error(`Unknown look: ${name}. Pass its file with --look.`);
      look = loadLook(beside);
    }
  } catch (error) {
    stop(error.message);
  }
  const problems = checkPage(html, { baseDir, look });
  if (problems.length) stop(problems.join('\n'));
  console.log(`${file}: passes`);
}
