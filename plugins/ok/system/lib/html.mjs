// Just enough HTML reading for the tools: comments, style and script blocks, and tags with attributes.
const ATTRS = `(?:"[^"]*"|'[^']*'|[^'">])*`;

export const TOKEN = new RegExp(
  `<!--[\\s\\S]*?(?:-->|$)|<(style|script)\\b(${ATTRS})>([\\s\\S]*?)</\\1\\s*>|<(/?)([a-z][^\\s>/]*)(${ATTRS})>`,
  'gi',
);

const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

export function attributes(source) {
  const found = {};
  for (const [, name, a, b, c] of source.matchAll(/([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g))
    found[name.toLowerCase()] ??= decode(a ?? b ?? c ?? '');
  return found;
}

// Every token in order: { kind: 'comment' | 'style' | 'script' | 'open' | 'close', name, attrs, body, raw }.
export function tokens(html) {
  return [...html.matchAll(TOKEN)].map(([raw, block, blockAttrs, body, slash, name, attrs]) => {
    if (raw.startsWith('<!--')) return { kind: 'comment', raw };
    if (block) return { kind: block.toLowerCase(), name: block.toLowerCase(), attrs: attributes(blockAttrs), body, raw };
    return { kind: slash ? 'close' : 'open', name: name.toLowerCase(), attrs: attributes(attrs), raw };
  });
}

export const decodeText = decode;
