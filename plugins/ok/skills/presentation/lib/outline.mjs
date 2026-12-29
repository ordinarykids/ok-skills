// Reads a deck from its page: the outline, the kit it uses, and every file it shows.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import vm from 'node:vm';

export function load(file) {
  if (!file || !existsSync(file) || !statSync(file).isFile()) throw new Error('no such file: ' + file);
  const dir = dirname(resolve(file)), html = readFileSync(file, 'utf8'), kit = join(dir, '_ok');
  const src = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]).filter((s) => !s.startsWith('_ok/'));
  if (!html.includes('OKDeck.mount(') || !src.length) throw new Error('This page has no deck in it: ' + file);
  if (!existsSync(join(kit, 'ok.deck.js'))) throw new Error('There is no kit beside the deck, in ' + kit);
  for (const part of ['geometry', 'marks', 'deck']) vm.runInThisContext(readFileSync(join(kit, `ok.${part}.js`), 'utf8'), { filename: `ok.${part}.js` });
  for (const each of src) vm.runInThisContext(readFileSync(join(dir, each), 'utf8'), { filename: each });
  const deck = globalThis.deck, wrong = OKDeck.check(deck);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const shown = new Set(), pages = new Set();
  for (const s of deck.slides) for (const each of [s, ...(Array.isArray(s.items) ? s.items : [])]) { for (const key of ['image', 'film', 'poster']) if (each?.[key]) shown.add(each[key]); if (each?.page) pages.add(each.page); }
  for (const each of [...shown, ...pages]) if (!/^data:/.test(each) && (/^(https?:)?\/\//.test(each) || !existsSync(join(dir, each)))) throw new Error(/^(https?:)?\/\//.test(each) ? `${each} is on the network. Save it beside the deck.` : `${each} is not there.`);
  const outside = [...shown, ...pages].filter((each) => isAbsolute(each) || relative(dir, join(dir, each)).startsWith('..'));
  return { dir, html, kit, deck, outline: src.at(-1), scripts: src, shown: [...shown], pages: [...pages], outside };
}
