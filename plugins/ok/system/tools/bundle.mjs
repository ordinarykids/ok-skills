// Puts a page and everything it uses into one HTML file that works with no network and no folder beside it.
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { TOKEN, attributes } from '../lib/html.mjs';

const MIME = {
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4',
};
// Links that only describe the page. A browser never fetches them.
const DESCRIBES = /^(canonical|alternate|author|license|me|next|prev|help|search)$/i;
const EMBEDS = { iframe: 'src', object: 'data', embed: 'src' };
const escape = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

export function bundle(html, baseDir) {
  const problems = [];
  const report = (problem) => problems.includes(problem) || problems.push(problem);

  // The file a reference points to, or nothing if it needs no file or cannot be used.
  function locate(url, from) {
    url = url.trim();
    if (!url || /^(#|data:|blob:|about:|javascript:)/i.test(url)) return;
    if (/^(https?:)?\/\//i.test(url)) return void report('external reference: ' + url);
    const path = /^file:/i.test(url) ? fileURLToPath(url) : resolve(from, decodeURIComponent(url.split(/[?#]/)[0]));
    if (!existsSync(path) || !statSync(path).isFile()) return void report('missing file: ' + url);
    return path;
  }
  function toData(url, from) {
    const path = locate(url, from);
    if (!path) return url;
    const type = MIME[extname(path).slice(1).toLowerCase()];
    if (!type) return report('cannot inline: ' + url), url;
    return `data:${type};base64,${readFileSync(path).toString('base64')}${url.match(/#.*$/)?.[0] ?? ''}`;
  }

  function inlineCss(css, from, seen = []) {
    return css.replace(
      /\/\*[\s\S]*?\*\/|@import\s*(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?([^;]*);?|url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))\s*\)/gi,
      (whole, _, imported, media, a, b, c) => {
        if (whole.startsWith('/*')) return whole;
        if (imported === undefined) return `url("${toData(a ?? b ?? c, from)}")`;
        const path = locate(imported, from);
        if (!path || seen.includes(path)) return '';
        const inner = inlineCss(readFileSync(path, 'utf8'), dirname(path), [...seen, path]);
        return media.trim() ? `@media ${media.trim()} {\n${inner}\n}` : inner;
      },
    );
  }
  const styleTag = (css, media) =>
    `<style${media ? ` media="${escape(media)}"` : ''}>\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;

  const last = [];
  function script(attrs, body, raw) {
    if (attrs.src === undefined) {
      if (attrs.type === 'module') for (const [,dep] of body.matchAll(/(?:^|[;\n])\s*(?:import|export)\b[^'"\n;]*?['"]([^'"]+)['"]/gm))
        report('cannot inline: import ' + dep + ' in inline module');
      return raw;
    }
    const path = locate(attrs.src, baseDir);
    if (!path) return raw;
    const code = readFileSync(path, 'utf8');
    if (attrs.type === 'module')
      for (const [, from] of code.matchAll(/^\s*(?:import|export)\b[^'"\n;]*?['"]([^'"]+)['"]/gm))
        report(`cannot inline: import ${from} in ${attrs.src}`);
    const kept = Object.entries(attrs)
      .filter(([name]) => !['src', 'defer', 'async', 'integrity', 'crossorigin'].includes(name))
      .map(([name, value]) => ` ${name}="${escape(value)}"`)
      .join('');
    const tag = `<script${kept}>\n${code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>`;
    if (attrs.defer === undefined || attrs.type === 'module') return tag;
    last.push(tag); // a deferred script runs once the page has been read, so it goes at the end
    return '';
  }

  function tag(raw, name, source) {
    const attrs = attributes(source);
    if (name === 'link') {
      const rel = attrs.rel ?? '';
      if (attrs.href === undefined || DESCRIBES.test(rel)) return raw;
      if (/\bstylesheet\b/i.test(rel)) {
        const path = locate(attrs.href, baseDir);
        return path ? styleTag(inlineCss(readFileSync(path, 'utf8'), dirname(path), [path]), attrs.media) : raw;
      }
    }
    const embed = EMBEDS[name];
    if (embed && attrs[embed] && locate(attrs[embed], baseDir)) report(`cannot inline: ${raw}`);
    if (embed) return raw;

    const swap = (attr, change) => {
      if (attrs[attr] === undefined) return;
      const next = change(attrs[attr]);
      if (next === attrs[attr]) return;
      const at = new RegExp(`(\\s${attr}\\s*=\\s*)("[^"]*"|'[^']*'|[^\\s>]+)`, 'i');
      raw = raw.replace(at, (_, start) => `${start}"${escape(next)}"`);
    };
    const data = (url) => toData(url, baseDir);
    if (name !== 'a' && name !== 'area') for (const attr of ['src', 'href', 'xlink:href', 'poster']) swap(attr, data);
    swap('srcset', (set) =>
      set.split(/(?<!;base64),\s*/).map((entry) => entry.trim().replace(/^\S+/, data)).join(', '),
    );
    swap('style', (css) => inlineCss(css, baseDir));
    return raw;
  }

  let out = html.replace(TOKEN, (raw, block, blockAttrs, body, slash, name, attrs) => {
    if (raw.startsWith('<!--') || slash) return raw;
    if (!block) return tag(raw, name.toLowerCase(), attrs);
    if (block.toLowerCase() === 'script') return script(attributes(blockAttrs), body, raw);
    return `<style${blockAttrs}>${inlineCss(body, baseDir)}</style>`;
  });
  if (last.length) {
    const at = out.toLowerCase().lastIndexOf('</body>');
    out = at < 0 ? out + last.join('\n') : out.slice(0, at) + last.join('\n') + '\n' + out.slice(at);
  }
  return { html: out, problems };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', short: 'o' } } });
  const [file] = positionals;
  if (!file || !existsSync(file)) {
    console.error(file ? 'no such file: ' + file : 'usage: bundle.mjs <file.html> [-o <out.html>]');
    process.exit(file ? 1 : 2);
  }
  const { html, problems } = bundle(readFileSync(file, 'utf8'), dirname(resolve(file)));
  if (problems.length) {
    console.error(problems.join('\n') + '\nNothing was written.');
    process.exit(1);
  }
  const out = values.out ?? join(dirname(file), 'dist', basename(file));
  if (resolve(out) === resolve(file)) {
    console.error('The output would replace the page itself. Choose another name with -o.');
    process.exit(1);
  }
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, html);
  console.log(`${out} (${Math.round(html.length / 1024)} KB)`);
}
