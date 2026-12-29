// Editable slides, measured from the finished ones in a browser: words stay words, rules and bars stay shapes, a
// table stays a table. Drawings, marks, images and live pages become pictures. 1600 by 900 becomes 13⅓ by 7½ inches.
import { readFileSync, writeFileSync } from 'node:fs';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { open } from './open.mjs';

const inch = (px) => +(px / 120).toFixed(4), point = (px) => +(px * 0.6).toFixed(1), ASCENT = 1.15, BELOW = 0.23; // of Arial: a line at 100%, and what is under its baseline

export async function slides(file, out, { deck }) {
  const { default: Pptx } = await import('pptxgenjs').catch(() => { throw new Error('pptxgenjs is not installed. Run npm install in the ok package folder.'); });
  const { page, close, count } = await open(file, { sharp: 2, reduced: true });
  const show = new Pptx(), said = [], flat = [], titles = []; let theme;
  show.layout = 'LAYOUT_WIDE'; show.title = deck.name; show.theme = { headFontFace: 'Arial', bodyFontFace: 'Arial' };
  try {
    theme = await page.evaluate(palette);
    for (let i = 0; i < count; i++) {
      await page.evaluate((i) => document.querySelector('.ok-deck').okDeck.go(i, { instant: true, step: 'last' }), i);
      await page.waitForTimeout(deck.slides[i].page || deck.slides[i].film ? 900 : 60);
      const found = await page.evaluate(measure), slide = show.addSlide(), s = deck.slides[i];
      slide.background = { color: found.ground };
      const own = s.layout === 'own';
      if (own) { flat.push(i + 1); slide.addImage({ data: await shot(page, null), x: 0, y: 0, w: inch(1600), h: inch(900), altText: s.alt ?? s.title }); }
      for (const p of own ? [] : found.pictures) slide.addImage({ data: p.data ?? await shot(page, p.id, p.photo), x: inch(p.x), y: inch(p.y), w: inch(p.w), h: inch(p.h), altText: p.alt || 'A drawing' });
      for (const b of own ? [] : found.shapes) {
        const at = { x: inch(b.x), y: inch(b.y), w: inch(b.w), h: inch(b.h) }, line = b.line ? { color: b.line, width: point(b.wide) } : undefined;
        if (b.points) slide.addShape('custGeom', { ...at, line, points: b.points.map(([x, y], n) => ({ x: inch(x), y: inch(y), moveTo: !n })) });
        else slide.addShape(b.kind, { ...at, ...(b.name && { objectName: b.name }), ...(b.fill && { fill: { color: b.fill } }), ...(line && { line }) });
      }
      // Margins are inches here: the library takes them so when the first is under 1.
      for (const t of own ? [] : found.tables) slide.addTable(t.rows.map((r) => r.map((c, i) => ({ text: c.text, options: { color: c.color, bold: c.bold, fontSize: point(c.size), ...(c.fill && { fill: { color: c.fill } }), align: 'left', valign: 'middle', margin: [0, i < r.length - 1 ? inch(c.gap) : 0, 0, inch(c.pad)], border: [c.rule ? { type: 'solid', pt: 0.75, color: c.rule } : { type: 'none' }, { type: 'none' }, { type: 'none' }, { type: 'none' }] } }))),
        { x: inch(t.x), y: inch(t.y), w: inch(t.w), colW: t.cols.map(inch), rowH: t.high.map(inch), fontFace: 'Arial' });
      let titled = false;
      for (const t of own ? [] : found.words) {
        const m = t.count === 1 ? 1 : t.pitch / (ASCENT * t.size), y = t.base - (m * ASCENT - BELOW) * t.size, spare = t.count === 1 ? t.w * 0.04 + 16 : t.fixed ? Math.max(0, t.ink * 1.04 + 10 - t.w) : 2, x = t.align === 'right' ? t.x - spare : t.align === 'center' ? t.x - spare / 2 : t.x;
        // One line is given room, so that it never wraps, whatever the type.
        const first = t.title && !titled; if (first) titled = true;
        slide.addText(t.rows.map((row, n) => ({ text: row, options: n ? { softBreakBefore: true } : {} })), {
          x: inch(x), y: inch(y), w: inch(t.w + spare), h: inch(t.count * m * ASCENT * t.size + t.size * 0.1), margin: 0, fontFace: t.serif ? 'Georgia' : 'Arial', fontSize: point(t.size), bold: t.bold, color: t.color, align: t.align, valign: 'top', wrap: t.title || (!t.fixed && t.count > 1), lineSpacingMultiple: +m.toFixed(3), fit: 'none', objectName: first ? 'Title' : t.name,
        });
      }
      titles.push(titled);
      const live = s.film ? '\n\nThe film plays in the web version of this deck.' : s.page || s.plate ? '\n\nThis is live in the web version of this deck.' : '';
      slide.addNotes([s.notes ?? ''].flat().join('\n\n') + live);
    }
  } finally { await close(); }
  await show.writeFile({ fileName: out });
  finish(out, titles, deck, theme);
  if (flat.length) said.push(`Slide ${flat.join(', ')} is your own layout, so it went in as one picture.`);
  if (deck.slides.some((s) => s.film || s.page || s.plate)) said.push('Films and live pages are pictures here. The notes say so.');
  said.push(`${count} slides. Type is Arial. Headlines keep their lines, and longer text may break somewhere else, so look at every slide: review.mjs <the file>.pptx`);
  return said;

  async function shot(page, id, photo) {
    const clip = id === null ? { x: 0, y: 0, width: 1600, height: 900 } : await page.evaluate((id) => {
      const el = document.querySelector(`.dk[data-on] [data-shot="${id}"]`), r = el.getBoundingClientRect();
      for (const e of el.closest('.dk').querySelectorAll('.dk-block')) e.style.visibility = 'hidden';
      return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(1600 - Math.max(0, r.x), r.width), height: Math.min(900 - Math.max(0, r.y), r.height) };
    }, id);
    const image = await page.screenshot({ clip, ...(photo ? { type: 'jpeg', quality: 90 } : { type: 'png' }) });
    if (id !== null) await page.evaluate(() => document.querySelectorAll('.dk-block').forEach((e) => (e.style.visibility = '')));
    return `image/${photo ? 'jpeg' : 'png'};base64,${image.toString('base64')}`;
  }
}

// Runs in the page. Everything is in the slide's own pixels.
function measure() {
  const deck = document.querySelector('.ok-deck').okDeck, i = deck.now, el = deck.sections[i], pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const hex = (css) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = css; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; return a ? [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase() : null; };
  const ground = hex(deck.colours[i].ground), out = { ground, words: [], shapes: [], pictures: [], tables: [] };
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, css = (e) => getComputedStyle(e);
  const inPicture = (e) => e.closest('.dk-pic') && !e.matches('.dk-pic');

  for (const [n, p] of [...el.querySelectorAll('.dk-pic')].entries()) {
    const r = rect(p), alt = p.getAttribute('aria-label') ?? p.querySelector('[alt], [aria-label]')?.getAttribute('alt') ?? p.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '';
    if (p.matches('[data-slot]')) { out.pictures.push({ ...r, alt, data: deck.still(i, 2, deck.steps[i]).toDataURL('image/png').slice(5) }); continue; }
    p.dataset.shot = n; const x = Math.max(0, r.x), y = Math.max(0, r.y);
    out.pictures.push({ x, y, w: Math.min(1600, r.x + r.w) - x, h: Math.min(900, r.y + r.h) - y, alt, id: String(n), photo: p.matches('.dk-photo') });
  }
  for (const b of el.querySelectorAll('.dk-block')) out.shapes.push({ kind: 'rect', ...rect(b), fill: ground });
  for (const e of el.querySelectorAll('*')) {
    if (inPicture(e) || e.closest('table, svg')) continue;
    const c = css(e), r = rect(e), wide = parseFloat(c.borderTopWidth);
    if (e.matches('.dk-count i')) { out.shapes.push({ kind: 'ellipse', name: 'Count', ...r, ...(e.hasAttribute('data-on') && { fill: hex(c.backgroundColor) }), line: hex(c.borderTopColor), wide }); continue; }
    if (e.matches('.dk-bar')) { if (r.w > 0.5) out.shapes.push({ kind: 'rect', ...r, fill: hex(c.backgroundColor) }); continue; }
    if (wide && c.borderTopStyle !== 'none' && !e.matches('.dk-pic')) out.shapes.push({ kind: 'line', x: r.x, y: r.y, w: r.w, h: 0, line: hex(c.borderTopColor), wide });
  }
  for (const path of el.querySelectorAll('.dk-line path')) {
    const m = path.getScreenCTM(), at = [];
    let x = 0, y = 0; for (const [, k, a, b] of path.getAttribute('d').matchAll(/([MLHV])([-\d.]+)(?:[ ,]([-\d.]+))?/g)) { if (k === 'H') x = +a; else if (k === 'V') y = +a; else { x = +a; y = +b; } at.push([m.a * x + m.e, m.d * y + m.f]); }
    const l = Math.min(...at.map((p) => p[0])), t = Math.min(...at.map((p) => p[1])), w = Math.max(...at.map((p) => p[0])) - l, h = Math.max(...at.map((p) => p[1])) - t, c = css(path);
    if (h < 1) out.shapes.push({ kind: 'line', x: l, y: t, w, h: 0, line: hex(c.stroke), wide: parseFloat(c.strokeWidth) }); else out.shapes.push({ x: l, y: t, w, h, line: hex(c.stroke), wide: parseFloat(c.strokeWidth), points: at.map(([a, b]) => [a - l, b - t]) });
  }
  for (const t of el.querySelectorAll('table')) {
    const rows = [...t.rows];
    out.tables.push({ ...rect(t), cols: [...rows[0].cells].map((c) => rect(c).w), high: rows.map((r) => rect(r).h), rows: rows.map((r) => [...r.cells].map((c) => { const k = css(c); return { text: c.textContent, size: parseFloat(k.fontSize) * 0.97, bold: +k.fontWeight >= 500, color: hex(k.color), fill: r.hasAttribute('data-point') ? hex(k.backgroundColor) : null, pad: parseFloat(k.paddingLeft), gap: parseFloat(k.paddingRight), rule: parseFloat(k.borderTopWidth) ? hex(k.borderTopColor) : null }; })) });
  }

  // The width of the letters, not of the box they are in.
  const ink = (e) => { const range = document.createRange(), walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let l = Infinity, r = -Infinity; for (let n; (n = walk.nextNode());) { range.selectNodeContents(n); const b = range.getBoundingClientRect(); if (b.width) { l = Math.min(l, b.left); r = Math.max(r, b.right); } } return Math.max(0, r - l); };
  const words = '.dk-head, .dk-sub p, .dk-by p, .dk-body p, .dk-note p, .dk-detail p, .dk-value, dt, dd, h3, .dk-steps b, .dk-rows span, .dk-barname, .dk-barrow b, .dk-line b, .dk-xs span, .dk-foot span';
  for (const e of el.querySelectorAll(words)) {
    if (inPicture(e) || !e.textContent.trim()) continue;
    const c = css(e), size = parseFloat(c.fontSize), rows = [...e.querySelectorAll('.dk-row')], serif = /serif/.test(c.fontFamily) && !/sans-serif/.test(c.fontFamily), face = serif ? 'Georgia' : 'Arial', bold = +c.fontWeight >= 500;
    const range = document.createRange(); range.selectNodeContents(rows[0] ?? e);
    const lines = [...range.getClientRects()].filter((r) => r.width > 0), top = Math.min(...lines.map((r) => r.top));
    pen.font = `${c.fontWeight} ${size}px ${c.fontFamily}`; const base = top + pen.measureText('x').fontBoundingBoxAscent;
    const fixed = rows.length > 0 || c.whiteSpace === 'nowrap', text = rows.length ? rows.map((r) => r.textContent) : e.innerText.split('\n'), pitch = parseFloat(c.lineHeight) || size * 1.2;
    let now = size, count = text.length, box = rect(e);
    const wide = Math.max(...(rows.length ? rows.map(ink) : [box.w]));
    if (fixed) { pen.font = `${bold ? 700 : 400} 100px ${face}`; now = Math.min(size, (wide / Math.max(...text.map((l) => pen.measureText(l).width))) * 100); } else {
      // The same words in Arial, as large as they can be on no more lines.
      const keep = e.getAttribute('style'), high = e.offsetHeight; Object.assign(e.style, { fontFamily: face, letterSpacing: '0', fontWeight: bold ? 700 : 400, lineHeight: pitch + 'px', width: box.w + 'px', textWrap: 'wrap' });
      while (e.offsetHeight > high + 2 && now > size * 0.8) { now -= 0.5; e.style.fontSize = now + 'px'; }
      count = Math.max(count, Math.round((e.offsetHeight - parseFloat(css(e).paddingTop) - parseFloat(css(e).borderTopWidth)) / pitch));
      if (keep === null) e.removeAttribute('style'); else e.setAttribute('style', keep);
    }
    const ends = e.matches('.dk-barrow b, .dk-foot span:last-child, .dk-line b:is([data-left], [data-under], [data-high])') || c.textAlign === 'right' || c.textAlign === 'end';
    if (e.matches('.dk-foot span')) { range.selectNodeContents(e); const r = range.getBoundingClientRect(); box = { x: r.x, y: r.y, w: r.width, h: r.height, tight: true }; }
    out.words.push({ ink: wide, rows: text, x: box.x, w: box.tight ? box.w : Math.max(box.w, wide), base, pitch, size: now, count, bold, serif, color: hex(c.color), align: ends ? 'right' : c.textAlign === 'center' || e.matches('.dk-xs span') ? 'center' : 'left', fixed, title: e.matches('.dk-head'), name: e.matches('.dk-foot span:last-child') ? 'Page number' : e.closest('.dk-foot') ? 'Foot' : e.matches('.dk-value, dt') ? 'Number' : 'Text' });
  }
  return out;
}

// The look's own colours, to pick from when someone edits the slides.
function palette() {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), css = getComputedStyle(document.documentElement);
  const hex = (name) => { pen.fillStyle = '#000'; pen.fillStyle = css.getPropertyValue(name).trim(); pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const ink = hex('--ok-content-primary'), ground = hex('--ok-background-primary'), quiet = hex('--ok-content-secondary'), soft = hex('--ok-background-secondary');
  return { dk1: ink, lt1: ground, dk2: quiet, lt2: soft, accent1: hex('--ok-background-accent'), accent2: ink, accent3: quiet, accent4: hex('--ok-spot'), accent5: hex('--ok-border-opaque'), accent6: soft, hlink: ink, folHlink: quiet };
}

// What the writer of the file cannot say itself. The heading of each slide is its title, so that an outline, a
// screen reader and a contents list find it. The page number counts, and the circles of a count are one thing.
function finish(file, titles, deck, theme) {
  const files = unzipSync(readFileSync(file)), change = (name, run) => { files[name] = strToU8(run(strFromU8(files[name]))); };
  change('ppt/theme/theme1.xml', (xml) => xml.replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/, `<a:clrScheme name="OK">${Object.entries(theme).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme>`));
  change('docProps/core.xml', (xml) => xml.replace(/<dc:subject>[^<]*/, '<dc:subject>').replace(/<dc:creator>[^<]*/, '<dc:creator>').replace(/<cp:lastModifiedBy>[^<]*/, '<cp:lastModifiedBy>'));
  change('docProps/app.xml', (xml) => xml.replace(/PptxGenJS[^<]*/gi, ''));
  titles.forEach((_, i) => change(`ppt/slides/slide${i + 1}.xml`, (xml) => {
    xml = xml.replace(/(name="Page number"[\s\S]*?)<a:r>(<a:rPr[\s\S]*?<\/a:rPr>)<a:t>(\d+)<\/a:t><\/a:r>/, '$1<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">$2<a:t>$3</a:t></a:fld>');
    const each = [...xml.matchAll(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*?name="Count"[\s\S]*?<\/p:sp>/g)];
    if (!each.length) return xml;
    const at = each.map((m) => m[0].match(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/).slice(1).map(Number)), x = Math.min(...at.map((a) => a[0])), y = Math.min(...at.map((a) => a[1])), w = Math.max(...at.map((a) => a[0] + a[2])) - x, h = Math.max(...at.map((a) => a[1] + a[3])) - y;
    const from = each[0].index, to = each.at(-1).index + each.at(-1)[0].length, [some, all] = deck.slides[i].count;
    return `${xml.slice(0, from)}<p:grpSp><p:nvGrpSpPr><p:cNvPr id="0" name="Count" descr="${some} of ${all}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/><a:chOff x="${x}" y="${y}"/><a:chExt cx="${w}" cy="${h}"/></a:xfrm></p:grpSpPr>${each.map((m) => m[0]).join('')}</p:grpSp>${xml.slice(to)}`;
  }));
  let id = 1; // every shape in the file has its own
  titles.forEach((_, i) => change(`ppt/slides/slide${i + 1}.xml`, (xml) => xml.replace(/<p:cNvPr id="(\d+)" name="([^"]*)"/g, (all, old, name) => (name ? `<p:cNvPr id="${++id}" name="${name}"` : all))));
  titles.forEach((has, i) => has && change(`ppt/slides/slide${i + 1}.xml`, (xml) => xml.replace(/(<p:cNvPr id="\d+" name="Title"[^>]*?(?:\/>|>.*?<\/p:cNvPr>)<p:cNvSpPr[^>]*?(?:\/>|>.*?<\/p:cNvSpPr>))<p:nvPr\s*(?:\/>|><\/p:nvPr>)/s, '$1<p:nvPr><p:ph type="title"/></p:nvPr>')));
  for (const name of Object.keys(files).filter((n) => /slideLayouts\/slideLayout\d+\.xml$/.test(n))) change(name, (xml) => (xml.includes('type="title"') ? xml : xml.replace('</p:spTree>', '<p:sp><p:nvSpPr><p:cNvPr id="90" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="487680" y="426720"/><a:ext cx="11216640" cy="1219200"/></a:xfrm></p:spPr><p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"/><a:lstStyle><a:lvl1pPr algn="l"><a:defRPr sz="5400"/></a:lvl1pPr></a:lstStyle><a:p><a:r><a:rPr lang="en-US"/><a:t>Title</a:t></a:r></a:p></p:txBody></p:sp></p:spTree>')));
  writeFileSync(file, zipSync(files, { level: 6 }));
}
