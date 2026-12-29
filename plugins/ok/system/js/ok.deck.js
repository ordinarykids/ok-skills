// OK deck: an outline becomes slides, and the slides are played. `OKDeck.slide` is only text, so it runs
// on a server too. `OKDeck.mount` plays what is on the page. A slide is always 1600 by 900 and is scaled
// to the window, so a line breaks in the same place everywhere: on a laptop, in a hall, on paper.
//
// One drawing runs through the whole deck. It lies under the slides, moves from one slide's frame to the
// next, and turns into the next picture as it goes. Where the ground changes, it is drawn twice, in the old
// ink on one side of the edge and in the new ink on the other.
(() => {
  const W = 1600, H = 900, { min, max, round, abs, hypot, ceil, floor } = Math;
  const TEMPLATES = {
    pitch: { look: 'plain', head: 'roll', turn: 'edge', foot: true },
    readout: { look: 'plain', head: 'quiet', turn: 'edge', foot: true },
    showcase: { look: 'plain', head: 'roll', turn: 'frame', ground: 'inverse' },
    keynote: { look: 'plain', head: 'sweep', turn: 'bars' },
  };
  const TURNS = ['edge', 'rise', 'frame', 'circle', 'bars', 'tiles', 'cut', 'flip', 'drop'], FLOORS = ['flip', 'drop']; // the last two need ok.floor.js
  const GROUNDS = ['primary', 'inverse', 'accent'];
  const PICTURES = ['draw', 'image', 'mark', 'film', 'page', 'plate'];
  // Drawings with an outline of their own. They want a square, and the rest fill whatever they are given.
  const STANDS = new Set('net moire rings shift twist torus globe ribbon rose whirl arches eclipse trio petals window target stack endless tribar cube relative vaults tumble'.split(' '));

  const esc = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const curl = (text) => String(text ?? '').replace(/(\p{L})'(?=\p{L})/gu, '$1’');
  const lines = (text) => esc(curl(text)).split('\n').join('<br>');
  const list = (value) => (value === undefined || value === null || value === '' ? [] : Array.isArray(value) ? value : [value]);
  const plain = (text) => String(text ?? '').replace(/\s*\n\s*/g, ' ');

  /* What an outline can say. */

  const LAYOUTS = {
    title: 'title', section: 'title', line: 'title', text: 'title', picture: 'title', quote: 'title', number: 'title value', facts: 'title items', versus: 'title items',
    steps: 'title items', rows: 'title items', table: 'title items', chart: 'title', people: 'title items', works: 'title items', show: 'title', end: 'title', own: 'title',
  };
  const LIMITS = { facts: [2, 4], versus: [2, 2], steps: [2, 5], rows: [1, 7], table: [1, 8], people: [2, 4], works: [2, 6] };

  function check(deck) {
    const wrong = [], say = (i, text) => wrong.push(`slide ${i + 1}${deck.slides[i].title ? ` (${plain(deck.slides[i].title).slice(0, 32)})` : ''}: ${text}`);
    if (!deck || typeof deck !== 'object') return ['there is no deck'];
    if (!deck.name) wrong.push('the deck has no name');
    if (!Object.hasOwn(TEMPLATES, deck.template)) wrong.push(`template is one of ${Object.keys(TEMPLATES).join(', ')}`);
    if (deck.ground && !GROUNDS.includes(deck.ground)) wrong.push(`the ground of the deck is one of ${GROUNDS.join(', ')}`);
    if (!Array.isArray(deck.slides) || !deck.slides.length) return [...wrong, 'the deck has no slides'];
    deck.slides.forEach((s, i) => {
      if (!Object.hasOwn(LAYOUTS, s.layout)) return say(i, `no layout is called ${s.layout}. There is ${Object.keys(LAYOUTS).join(', ')}`);
      for (const key of LAYOUTS[s.layout].split(' ')) if (!list(s[key]).length) say(i, `${s.layout} needs ${key}`);
      const [least, most] = LIMITS[s.layout] ?? [], n = list(s.items).length;
      if (most && n && (n < least || n > most)) say(i, `${s.layout} takes ${least === most ? least : `${least} to ${most}`} items, and has ${n}`);
      if (s.turn && !TURNS.includes(s.turn)) say(i, `turn is one of ${TURNS.join(', ')}`);
      if (s.ground && !GROUNDS.includes(s.ground)) say(i, `ground is one of ${GROUNDS.join(', ')}`);
      const has = PICTURES.filter((kind) => s[kind]);
      if (has.length > 1) say(i, `one picture to a slide, and this has ${has.join(' and ')}`);
      if (s.layout === 'own' && !s.html && !s.slide) say(i, 'own needs html, or in the Next.js app the name of a component in slide');
      if (s.layout === 'picture' && !has.length) say(i, `picture needs one of ${PICTURES.join(', ')}`);
      if (s.layout === 'show' && !has.length) say(i, `show needs page, film, plate, image, mark or draw`);
      if (s.layout === 'chart' && !s.bars && !s.count && !s.points) say(i, 'chart needs bars, count or points');
      for (const d of drawings(s)) if (d.show && globalThis.OKGeometry && !Object.hasOwn(OKGeometry.arrangements, d.show)) say(i, `no drawing is called ${d.show}`);
      if (s.mark && globalThis.OKMarks && !Object.hasOwn(OKMarks.marks, s.mark)) say(i, `no mark is called ${s.mark}`);
      for (const each of [s, ...list(s.items).filter((v) => v && typeof v === 'object' && !Array.isArray(v))]) {
        if (each.image && !each.alt) say(i, 'the image needs alt: what it shows, in words');
        if (each !== s && typeof each.draw === 'function') say(i, 'a drawing of your own needs a slide to itself');
      }
    });
    return wrong;
  }
  const drawings = (s) => list(s.draw).map((d) => (typeof d === 'string' ? { show: d } : typeof d === 'function' ? { own: d } : d));
  const stands = (s) => drawings(s).some((d) => STANDS.has(d.show));
  const place = (s) => s.place ?? (s.draw ? (stands(s) ? 'right' : ['title', 'section', 'end'].includes(s.layout) ? 'wide' : 'right') : 'right');
  const groundOf = (deck, s) => s.ground ?? deck.ground ?? (s.layout === 'own' ? 'primary' : TEMPLATES[deck.template]?.ground ?? 'primary');
  const steps = (s) => max(s.build ? list(s.items ?? s.bars ?? s.body).length - 1 : 0, drawings(s).length - 1, s.steps ?? 0, 0);

  /* Slides, as text. */

  const head = (s, sizes, tall, { tag = 'h2', cls = '', text = s.title, under = false } = {}) => (text ? `<${tag} class="dk-head ${cls}" data-size="${sizes}" data-tall="${tall}" ${under ? 'data-under' : ''} data-key="t:${esc(plain(text))}">${lines(text)}</${tag}>` : '');
  const words = (value, cls = 'dk-body', attrs = '') => (list(value).length ? `<div class="${cls}" ${attrs}>${list(value).map((p) => `<p>${lines(p)}</p>`).join('')}</div>` : '');
  const part = (item) => (Array.isArray(item) ? { title: item[0], body: item[1], more: item.slice(2) } : typeof item === 'object' ? item : { title: item });
  const BIG = '330,300,280,260,220,190,164,140,120,104,88,76', MID = '104,92,80,70,62,54', SMALL = '76,68,60,54,48';

  let which = 0, nth = 0; // two copies of one mark on a page need ids of their own
  function picture(s, cls = '', inside = false) {
    const kind = PICTURES.find((k) => s[k]);
    if (!kind) return '';
    const label = esc(s.alt ?? (kind === 'draw' ? '' : plain(s.title))), at = s.focus ? ` style="object-position:${esc(s.focus)}"` : '';
    if (kind === 'draw' && inside) return `<div class="dk-pic dk-drawn ${cls}">${globalThis.OKGeometry ? OKGeometry.svg(drawings(s)[0].show, { width: 960, height: stands(s) ? 960 : 600, weight: 5, label, colors: { ink: 'currentColor', ground: 'var(--ok-background-primary)', accent: 'currentColor' } }).replace('<svg', `<svg preserveAspectRatio="xMidYMid ${stands(s) ? 'meet' : 'slice'}"`) : ''}</div>`; // one of several on the slide: it stays put
    if (kind === 'draw') return `<div class="dk-pic dk-draw ${cls}" data-slot ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}></div>`;
    if (kind === 'image') return `<figure class="dk-pic dk-photo ${cls}" data-key="i:${esc(s.image)}"><img src="${esc(s.image)}" alt="${label}"${at}></figure>`;
    if (kind === 'mark') return `<div class="dk-pic dk-mark ${cls}" data-key="m:${esc(s.mark)}">${globalThis.OKMarks ? OKMarks.svg(s.mark, { label: s.alt ?? s.mark, id: `s${which}-${nth++}`, construction: !!s.construction }) : ''}</div>`;
    if (kind === 'film') return `<figure class="dk-pic dk-photo ${cls}" data-key="i:${esc(s.film)}"><video src="${esc(s.film)}" ${s.poster ? `poster="${esc(s.poster)}"` : ''} aria-label="${label}" playsinline preload="metadata" ${s.sound ? '' : 'muted'} ${s.loop ? 'loop' : ''}></video></figure>`;
    if (kind === 'page') return `<div class="dk-pic dk-page ${cls}" data-page="${esc(s.page)}" data-wide="${+s.wide || 1440}" data-label="${label}"></div>`;
    return `<div class="dk-pic dk-plate ${cls}"><div class="ok-plate" id="plate-${esc(s.plate)}" data-show="${esc(s.plate)}"></div></div>`;
  }

  const odd = (n, all) => (n * ceil(all / n) - all) * 0.35 + abs(Math.log(n / ceil(all / n) / 1.35)) * 2; // full rows, in about the shape of the frame
  const bar = (value, most) => `<i class="dk-bar" style="width:${((100 * max(0, value)) / most).toFixed(2)}%"></i>`;
  function chart(s) {
    const unit = (v) => (s.unit === '%' ? `${v}%` : s.unit ? `${v} ${s.unit}` : String(v));
    if (s.bars) {
      const all = s.bars.map(part), most = s.most ?? max(...all.map((b) => +b.body));
      return `<div class="dk-bars" style="--n:${all.length}">${all.map((b, i) => `<div class="dk-barrow" ${list(s.point).includes(i + 1) ? 'data-point' : ''} data-item><span class="dk-barname">${lines(b.title)}</span><span class="dk-track">${bar(+b.body, most)}</span><b>${esc(b.more?.[0] ?? unit(b.body))}</b></div>`).join('')}</div>`;
    }
    if (s.count) {
      const [some, all] = s.count, across = s.across ?? Array.from({ length: all }, (_, n) => n + 1).reduce((best, n) => (odd(n, all) < odd(best, all) ? n : best), 1);
      return `<div class="dk-count" ${s.point ? 'data-point' : ''} role="img" aria-label="${some} of ${all}" style="--across:${across};--down:${ceil(all / across)}">${Array.from({ length: all }, (_, i) => `<i ${i < some ? 'data-on' : ''} style="--i:${i}"></i>`).join('')}</div>`;
    }
    const w = 900, h = 560, all = s.points.map(part), ys = all.map((p) => +p.body), top = s.most ?? max(...ys), low = s.least ?? min(0, ...ys), x = (i) => (all.length > 1 ? (i * w) / (all.length - 1) : w / 2), y = (v) => h - ((v - low) / (top - low || 1)) * h;
    const d = all.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(+p.body).toFixed(1)}`).join(''), points = list(s.point).length ? list(s.point) : [all.length];
    return `<div class="dk-line" role="img" aria-label="${esc(all.map((p) => `${p.title}: ${unit(p.body)}`).join(', '))}"><svg viewBox="-4 -4 ${w + 8} ${h + 8}" preserveAspectRatio="none" aria-hidden="true"><path class="dk-axis" d="M0 ${h}H${w}"/><path class="dk-stroke" pathLength="1" d="${d}"/></svg>${points.map((n) => { const p = all[n - 1], i = n - 1; return p ? `<b style="left:${((100 * x(i)) / w).toFixed(2)}%;top:${((100 * y(+p.body)) / h).toFixed(2)}%" ${i > all.length / 2 ? 'data-left' : ''} ${i && +all[i - 1].body > +p.body && i > all.length / 2 ? (y(+p.body) < h * 0.8 ? 'data-under' : 'data-high') : ''}>${esc(unit(p.body))}</b>` : ''; }).join('')}<div class="dk-xs">${all.map((p) => `<span>${esc(p.title)}</span>`).join('')}</div></div>`;
  }

  const layouts = {
    title(s) {
      const at = place(s), wide = !PICTURES.some((k) => s[k]) || at === 'wide', one = wide && !s.title.includes('\n') && s.title.length <= 22;
      const top = one ? head(s, 'fit', 330, { tag: 'h1' }) : head(s, wide ? BIG : '170,150,132,116,100,88,76', at === 'full' ? 420 : wide ? 440 : 560, { tag: 'h1' });
      const foot = `<div class="dk-under">${words(s.body, 'dk-sub')}${words(s.by, 'dk-by')}</div>`;
      return at === 'full' ? `${picture(s, 'dk-full')}<div class="dk-block">${top}${foot}</div>` : `${top}${picture(s)}${foot}`;
    },
    section: (s) => layouts.title(s),
    end: (s) => layouts.title(s),
    line(s) {
      const pic = PICTURES.some((k) => s[k]), under = list(s.body).reduce((n, p) => n + ceil(String(p).length / 40), 0), room = (most) => (under ? min(most, 690 - under * 44) : most); // what the words under it leave
      return place(s) === 'full' ? `${picture(s, 'dk-full')}<div class="dk-block">${head(s, '140,120,104,88,76,64', 420)}${words(s.body, 'dk-sub')}</div>` : `${head(s, pic ? '140,120,104,92,80,70,62,54' : BIG, room(pic ? 620 : 660), { under: under > 0 })}${picture(s)}${words(s.body, 'dk-sub')}`;
    },
    text: (s) => `${head(s, MID, 420)}${picture(s)}${words(s.body, 'dk-body', s.build ? 'data-builds' : '')}${words(s.note, 'dk-note')}`,
    picture: (s) => `${picture(s, 'dk-full')}<div class="dk-block dk-block--small">${head(s, '54,46,40,36', 130)}${words(s.body, 'dk-note')}</div>`,
    quote: (s) => `<blockquote class="dk-quote">${head(s, '120,104,92,80,70,62,54', 620, { tag: 'p', cls: 'dk-said', text: `“${s.title}”` })}<footer>${words(s.by ?? s.body, 'dk-sub')}</footer></blockquote>${picture(s)}`,
    number: (s) => `<p class="dk-value dk-num" data-size="${PICTURES.some((k) => s[k]) ? '360,320,280,240,200,170,140' : '560,500,440,390,340,300,260,220'}" data-tall="560" data-key="n:${esc(s.value)}">${esc(s.value)}</p>${head(s, SMALL, 190)}${picture(s)}${words(s.body, 'dk-sub')}`,
    facts: (s) => `${head(s, MID, 300)}<dl class="dk-cols" style="--n:${s.items.length}">${s.items.map(part).map((f) => `<div data-item><dt class="dk-num" data-size="180,160,140,120,104,90,78,66" data-tall="190">${esc(f.title)}</dt><dd>${lines(f.body)}</dd></div>`).join('')}</dl>${words(s.note, 'dk-note')}`,
    versus: (s) => `${head(s, MID, 210)}<div class="dk-cols dk-versus" style="--n:2">${s.items.map(part).map((v) => `<div data-item>${PICTURES.some((k) => v[k]) ? picture(v, '', true) : ''}<h3 data-size="70,62,54,48,42" data-tall="170">${lines(v.title)}</h3>${words(v.body, 'dk-detail')}</div>`).join('')}</div>${words(s.note, 'dk-note')}`,
    steps: (s) => `${head(s, MID, 330)}<ol class="dk-cols dk-steps" style="--n:${s.items.length}">${s.items.map(part).map((v, i) => `<li data-item><b>${i + 1}</b><h3>${lines(v.title)}</h3>${words(v.body, 'dk-detail')}</li>`).join('')}</ol>${words(s.note, 'dk-note')}`,
    rows: (s) => `${head(s, MID, 480)}<ul class="dk-rows" ${s.items.length < 5 ? 'data-few' : ''} style="--n:${s.items.length}">${s.items.map((r) => list(r)).map((r) => `<li data-item style="--c:${r.length}">${r.map((c, i) => `<span${i ? '' : ' class="dk-first"'}>${lines(c)}</span>`).join('')}</li>`).join('')}</ul>${words(s.note, 'dk-note')}`,
    table: (s) => `${head(s, SMALL, 170)}<table class="dk-table" ${s.items.length < 5 ? 'data-few' : ''} style="--n:${s.items.length + (s.columns ? 1 : 0)}">${s.columns ? `<thead><tr>${s.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${s.items.map((r, i) => `<tr data-item ${list(s.point).includes(i + 1) ? 'data-point' : ''}>${r.map((c, j) => (j ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table>${words(s.note, 'dk-note')}`,
    chart: (s) => `${head(s, '92,80,70,62,54,48', 480)}<div class="dk-chart">${chart(s)}</div>${words(s.body, 'dk-body')}${words(s.note, 'dk-note')}`,
    people: (s) => `${head(s, MID, 210)}<ul class="dk-cols dk-people" style="--n:${s.items.length}">${s.items.map(part).map((p, i) => `<li data-item>${picture({ mark: PICTURES.some((k) => p[k]) ? undefined : ['dusk', 'fold', 'trade', 'noon'][i], ...p }, '', true)}<h3>${lines(p.title)}</h3>${words(p.body, 'dk-detail')}</li>`).join('')}</ul>`,
    works: (s) => `${head(s, MID, 210)}<ul class="dk-works" data-n="${s.items.length}" ${s.items.length < 5 && s.items.every((w) => w.mark) ? 'data-even' : ''}>${s.items.map(part).map((w) => `<li data-item>${w.to ? `<a href="#${+w.to}">` : ''}${picture(w, '', true)}<h3>${lines(w.title)}</h3>${w.to ? '</a>' : ''}</li>`).join('')}</ul>`,
    show: (s) => `${head(s, '62,54,48,42', 420)}${picture(s, s.wide && s.wide < 700 ? 'dk-phone' : '')}${words(s.body, 'dk-body')}${words(s.note, 'dk-note')}`,
    own: (s) => s.html ?? '',
  };

  function slide(deck, i) {
    which = i + 1; nth = 0;
    const s = deck.slides[i], ground = groundOf(deck, s), has = PICTURES.find((k) => s[k]), t = TEMPLATES[deck.template];
    const foot = (s.foot ?? (s.source ? true : t.foot && !['title', 'picture', 'end', 'own'].includes(s.layout) && place(s) !== 'full')) ? `<div class="dk-foot"><span>${esc(deck.name)}</span><span>${esc(s.source ?? '')}</span><span>${i + 1}</span></div>` : '';
    return {
      class: `dk dk--${['section', 'end'].includes(s.layout) ? 'title' : s.layout}${ground === 'primary' ? '' : ` ok-surface-${ground}`}`,
      data: { layout: s.layout, ground, place: has ? place(s) : 'none', ...(has && { has }), ...(s.flip && { flip: '' }), ...(foot && { foot: '' }), ...(s.build && { build: '' }) },
      label: plain(s.title), html: layouts[s.layout](s) + foot, notes: list(s.notes).join('\n\n'),
    };
  }
  const attrs = (made) => `class="${made.class}" ${Object.entries(made.data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} role="group" aria-roledescription="slide" aria-label="${esc(made.label)}"`;
  const markup = (deck) => deck.slides.map((_, i) => { const made = slide(deck, i); return `<section ${attrs(made)}>${made.html}</section>`; }).join('\n');

  /* Playing. */

  const mixed = (a, b, k) => a + (b - a) * k;
  const soft = (k) => k * k * k * (10 - 15 * k + 6 * k * k); // leaves and arrives at rest
  const land = (k) => 1 - (1 - k) ** 4;
  const box = (r) => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`;

  // The part of the slide that already belongs to the next one, as a path.
  const regions = {
    cut: () => box({ x: 0, y: 0, w: W, h: H }),
    edge: (k, back) => box(back ? { x: 0, y: 0, w: W * k, h: H } : { x: W * (1 - k), y: 0, w: W * k, h: H }),
    rise: (k, back) => box(back ? { x: 0, y: 0, w: W, h: H * k } : { x: 0, y: H * (1 - k), w: W, h: H * k }),
    frame: (k, back, r) => box({ x: r.x * (1 - k), y: r.y * (1 - k), w: mixed(r.w, W, k) * min(1, k * 8), h: mixed(r.h, H, k) }),
    circle: (k, back, r) => { const x = r.x + r.w / 2, y = r.y + r.h / 2, far = mixed(min(r.w, r.h) / 2 * min(1, k * 10), hypot(max(x, W - x), max(y, H - y)), k); return far ? `M${x - far} ${y}a${far} ${far} 0 1 0 ${2 * far} 0a${far} ${far} 0 1 0 ${-2 * far} 0z` : 'M0 0z'; },
    bars: (k, back) => { const n = 12, w = W / n; let d = ''; for (let i = 0; i < n; i++) { const turn = back ? n - 1 - i : i, at = soft(min(1, max(0, (k - (turn / (n - 1)) * 0.5) / 0.5))); if (at) d += box({ x: i * w, y: i % 2 ? 0 : H * (1 - at), w: w + 0.5, h: H * at }); } return d || 'M0 0z'; },
    // Quarter circles that grow out of the corners of sixteen by nine squares until they meet.
    tiles: (k, back) => {
      const n = 100; let d = '';
      for (let row = 0; row < 9; row++) for (let col = 0; col < 16; col++) {
        const wait = ((back ? 15 - col : col) + (8 - row)) / 23, at = soft(min(1, max(0, (k - wait * 0.6) / 0.4))) * 1.4143 * n;
        if (!at) continue;
        const x = col * n, y = row * n, turn = (col + row) % 2;
        if (at >= 1.414 * n) { d += box({ x: x - 0.5, y: y - 0.5, w: n + 1, h: n + 1 }); continue; }
        const r = min(at, n), over = at > n ? Math.sqrt(at * at - n * n) : 0;
        d += turn ? `M${x} ${y}h${r}${over ? `v${over}` : ''}A${at} ${at} 0 0 1 ${x + over} ${y + r}${over ? `H${x}` : ''}z` : `M${x + n} ${y + n}h${-r}${over ? `v${-over}` : ''}A${at} ${at} 0 0 1 ${x + n - over} ${y + n - r}${over ? `H${x + n}` : ''}z`;
      }
      return d || 'M0 0z';
    },
  };

  function mount(root, deck, { at } = {}) {
    const wrong = check(deck);
    if (wrong.length) throw new Error('This deck cannot be shown:\n' + wrong.join('\n'));
    const { template, slides } = deck, how = TEMPLATES[template], calm = matchMedia('(prefers-reduced-motion: reduce)');
    const speaking = new URLSearchParams(location.search).has('speaker');
    const off = new AbortController(), hear = (what, type, run, more) => what.addEventListener(type, run, { signal: off.signal, ...more });
    const make = (tag, cls, more = {}) => Object.assign(document.createElement(tag), { className: cls }, more);
    root.classList.add('ok-deck'); root.dataset.template = template;
    let stage = root.querySelector(':scope > .dk-stage');
    if (!stage) { stage = make('div', 'dk-stage'); stage.innerHTML = markup(deck); root.replaceChildren(stage); }
    const sections = [...stage.querySelectorAll(':scope > .dk')], grounds = [0, 1].map(() => make('div', 'dk-ground', { ariaHidden: 'true' })), sheet = make('canvas', 'dk-sheet', { ariaHidden: 'true' }), pen = sheet.getContext('2d');
    stage.prepend(...grounds, sheet);
    const told = make('p', 'dk-told'); told.setAttribute('aria-live', 'polite');
    root.append(told);

    let now = -1, step = 0, scale = 1, moving = null, t = 0, last = 0, queued = 0, field = null, began = 0, black = false, partner = null;
    const near = { x: 0, y: 0, on: 0, want: 0 }, turned = new Map(); let cell = -1;
    const colours = sections.map((el) => { const css = getComputedStyle(el), v = (name) => css.getPropertyValue(name).trim(); return { ink: css.color, ground: v('--ok-background-primary'), accent: v('--ok-background-accent') === v('--ok-background-primary') ? css.color : v('--ok-background-accent'), spot: v('--ok-spot') || css.color }; });

    /* Once, when the type is ready: large type takes the largest size that fits, and keeps the lines it has. */
    function lay(el) {
      for (const each of el.querySelectorAll('[data-size]')) {
        const tall = +each.dataset.tall, broken = each.querySelector('br');
        each.style.whiteSpace = broken || each.classList.contains('dk-num') || each.dataset.size === 'fit' ? 'nowrap' : '';
        // Its rows stand a little further apart once they are cut to roll in. That matters where there are words under it.
        const grows = (px) => (each.dataset.under === undefined ? 0 : (round(each.offsetHeight / (px * 0.98)) - 1) * px * 0.12);
        const fits = (px) => { each.style.fontSize = px + 'px'; return each.scrollWidth <= each.clientWidth + 1 && each.offsetHeight + grows(px) <= tall + 1; };
        if (each.dataset.size === 'fit') {
          // The ink from margin to margin, and not the boxes the letters are in: a t leaves less beside it than an l.
          each.style.fontSize = '100px'; const css = getComputedStyle(each), pen = document.createElement('canvas').getContext('2d'), text = each.textContent.trim(); pen.font = `${css.fontWeight} 100px ${css.fontFamily}`;
          const ink = pen.measureText(text), wide = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight + (text.length - 1) * (parseFloat(css.letterSpacing) || 0);
          each.style.fontSize = min(tall / 0.92, (100 * each.clientWidth) / wide).toFixed(1) + 'px';
        } else { const sizes = each.dataset.size.split(',').map(Number); if (!sizes.some(fits)) each.dataset.over = ''; }
      }
      for (const each of el.querySelectorAll('.dk-head')) {
        if (el.matches('.dk--own')) break; // what is in it is someone else's to change
        if (each.querySelector('.dk-row')) continue;
        const all = [[]]; let top;
        for (const node of [...each.childNodes]) {
          if (node.nodeName === 'BR') { all.push([]); top = undefined; continue; }
          const marks = node.textContent.split(/\s+/).filter(Boolean).map((word) => make('i', '', { textContent: word }));
          node.replaceWith(...marks.flatMap((m, i) => (i ? [' ', m] : [m])));
          for (const m of marks) { if (top !== undefined && m.offsetTop > top + 6) all.push([]); top = m.offsetTop; all.at(-1).push(m.textContent); }
        }
        each.replaceChildren(...all.flatMap((row, i) => { const line = make('span', 'dk-row'), inner = make('span', 'dk-ink', { textContent: row.join(' ') }); line.append(inner); return i ? [' ', line] : [line]; }));
        each.style.whiteSpace = 'nowrap';
        if (globalThis.OK) for (const inner of each.querySelectorAll('.dk-ink')) OK.hang(inner);
      }
    }
    const rect = (el) => { const a = stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: (b.x - a.x) / scale, y: (b.y - a.y) / scale, w: b.width / scale, h: b.height / scale }; };

    const slotOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }); // in the slide's own size, however it is shown

    /* The drawing. */
    const shotOf = (i, k = step) => { const all = drawings(slides[i]); if (!all.length) return null; const el = sections[i].querySelector(':scope > [data-slot]'); return fitted({ ...all[min(k, all.length - 1)], i }, slotOf(el), el.classList.contains('dk-full')); };
    // A tiling is given whole square tiles: as many as go in the frame, or a few more than cover the slide.
    function fitted(a, r, full) {
      if (!a.show || OKGeometry.arrangements[a.show].kind !== 'tiles') return { ...a, r };
      const g = OKGeometry.gridOf(a.show, r.w, r.h, a.across), side = (full ? max : min)(r.w / g.cols, r.h / g.rows), w = side * g.cols, h = side * g.rows;
      return { ...a, across: min(g.cols, g.rows), r: { x: r.x + r.w - w, y: r.y, w, h } };
    }
    function figure(p, a, r, { from, mix = 1, drawn = 1, colour, live }) {
      p.save(); p.translate(r.x, r.y);
      const numbers = Object.fromEntries(Object.entries(a).filter(([k, v]) => typeof v === 'number' && k !== 'i').map(([k, v]) => [k, typeof from?.[k] === 'number' ? mixed(from[k], v, mix) : v]));
      if (a.own) { p.beginPath(); a.own(p, { width: r.w, height: r.h, t, drawn, near: live ? near : undefined, ...colour, ...numbers }); } else {
        const still = OKGeometry.arrangements[a.show].still ?? 0, spun = []; if (live) for (const [i, v] of turned) spun[i] = v.is;
        OKGeometry.paint(p, OKGeometry.frame(a.show, { width: r.w, height: r.h, weight: 2.5, t: (still + t) % 1, drawn, turns: spun, near: live && near.on > 0.004 ? near : undefined, ...numbers, ...(from && !from.own && mix < 1 && { from: from.show, fromT: ((OKGeometry.arrangements[from.show].still ?? 0) + t) % 1, mix }) }), colour);
      }
      p.restore();
    }
    // How the drawing gets from one slide to the next: it travels if there is one on both, and otherwise
    // it folds flat into the line at the foot, or opens out of it.
    function pose(p, a, b, k, colour, { live, covered } = {}) {
      if (a && b && (a.own ? a.own === b.own : !b.own)) {
        const g = soft(k), r = { x: mixed(a.r.x, b.r.x, g), y: mixed(a.r.y, b.r.y, g), w: mixed(a.r.w, b.r.w, g), h: mixed(a.r.h, b.r.h, g) };
        return figure(p, b, r, { from: a, mix: a.own || a.show !== b.show ? k : 1, colour, live });
      }
      const fold = (s, open) => { if (open <= 0.002) return; const y = s.r.y + s.r.h; p.save(); p.translate(0, y); p.scale(1, open); p.translate(0, -y); figure(p, s, s.r, { colour, drawn: 1, live }); p.restore(); };
      const says = (s) => s.own && /\bdrawn\b/.test(s.own); // it brings itself in, and takes itself out
      const part = (s, open) => { if (!says(s)) fold(s, open); else if (open > 0.002) figure(p, s, s.r, { colour, drawn: open, live }); };
      if (a) part(a, covered ? 1 : 1 - soft(min(1, k / 0.5))); // what is being covered stays as it is
      if (b) part(b, soft(max(0, (k - 0.35) / 0.65)));
    }
    function paint() {
      const ratio = min(2, (devicePixelRatio || 1) * scale), w = round(W * ratio), h = round(H * ratio);
      if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, W, H);
      if (moving?.floor) { walk(moving.floor, moving.k); return; }
      if (!moving) { if (field) figure(pen, field, field.r, { colour: colours[now], live: true, drawn: 1 }); return; }
      const { a, b, k, region, was } = moving;
      const block = was >= 0 && was !== now && sections[was].querySelector(':scope > .dk-block'); // it covers part of its drawing, and lies under the sheet now
      const keepOff = (open) => { if (block && open > 0) { const r = slotOf(block); pen.clearRect(r.x, r.y + r.h * (1 - open), r.w, r.h * open + 1); } };
      if (!region) { pose(pen, a, b, k, colours[now]); return keepOff(1 - soft(max(0, (k - 0.24) / 0.2))); } // its words have gone by then
      pose(pen, a, b, k, colours[was], { covered: true }); keepOff(1);
      pen.save(); pen.clip(new Path2D(region)); pen.clearRect(0, 0, W, H); pose(pen, a, b, k, colours[now]); pen.restore();
    }
    // A drawing in its own frame: for the overview, paper, the speaker's window and the slides file.
    function still(i, sharp = 1, k = 0) {
      const slot = sections[i].querySelector(':scope > [data-slot]'), a = drawings(slides[i]); if (!slot || !a.length) return null;
      const r = slotOf(slot), c = slot.querySelector('canvas') ?? slot.appendChild(make('canvas', 'dk-still')), p = c.getContext('2d'), keep = t;
      c.width = round(r.w * sharp); c.height = round(r.h * sharp); p.scale(sharp, sharp); t = 0;
      const f = fitted(a[min(k, a.length - 1)], { x: 0, y: 0, w: r.w, h: r.h }, slot.classList.contains('dk-full')); figure(p, f, f.r, { colour: colours[i] }); t = keep;
      return c;
    }

    /* The page as a floor. The slides stay what they are: each piece is a copy of its part of the slide, moved in the
       browser's own space, and the engine draws the holes, the sides and the edges over it from the same place. */
    const made = new Map();
    const turnTo = (a, b) => (a >= 0 && b >= 0 && b < slides.length ? slides[max(a, b)].turn : null);
    const flat = (i) => !sections[i].querySelector('[data-page], video, [data-live], .ok-plate'); // what runs by itself cannot be copied
    function prepare(a, b) {
      const turn = turnTo(a, b); if (!globalThis.OKFloor || calm.matches || speaking || !FLOORS.includes(turn) || !flat(a) || !flat(b)) return null;
      const key = `${a} ${b}`; if (made.has(key)) return made.get(key);
      const bright = (c) => { const [r, g, u] = c.startsWith('#') ? [1, 3, 5].map((n) => parseInt(c.slice(n, n + 2), 16)) : c.match(/[\d.]+/g).map(Number); return 0.3 * r + 0.59 * g + 0.11 * u; };
      const [was, will] = [colours[a], colours[b]], [ink, ground] = [was.ink, was.ground].sort((x, y) => bright(x) - bright(y)), back = a > b, way = back ? 'right' : 'left', part = { name: 'slide', at: [0, 0, 16, 9], split: [4, 3], front: { see: was.ground } };
      const floor = OKFloor.make({ seams: false, colours: { ink, ground }, seed: 5 + b, ...(turn === 'flip' ? { parts: [{ ...part, axle: back ? 180 : 0, back: { see: will.ground } }], plan: [{ at: 0.02, turn: 'slide', each: 0.075, from: way, speed: 2.6 }] }
        : { deep: 9, parts: [{ ...part, shaft: 'one' }], lift: { see: will.ground }, plan: [{ at: 0.02, drop: 'slide', each: 0.05, from: way }, { at: 0.55, rise: true, over: 0.85 }] }) });
      const it = { floor, turn, a, b, long: 0, ready: floor.ready.then(() => { // how long it takes is however long it takes to lie still
        const done = () => (turn === 'flip' ? floor.faces().every((f) => f.shut) : false); let t = turn === 'flip' ? 0.6 : 1.42; floor.at(t); while (turn === 'flip' && !done() && t < 3.4) floor.at((t += 1 / 60)); it.long = t; it.is = true; }, () => { it.failed = true; }) };
      made.set(key, it); for (const [k, old] of made) if (made.size > 3 && k !== key) { made.delete(k); if (moving?.floor !== old) old.floor.destroy(); }
      return it;
    }
    function cutUp(it, was, drawn) { // two pictures of the drawing, and a copy of each slide for every piece
      const layer = make('div', 'dk-floor', { ariaHidden: 'true', inert: true }), over = make('canvas', 'dk-over'), ratio = sheet.width / W, fresh = make('canvas'), p = fresh.getContext('2d');
      fresh.width = sheet.width; fresh.height = sheet.height; p.scale(ratio, ratio); if (drawn) figure(p, drawn, drawn.r, { colour: colours[it.b], drawn: 1 });
      const face = (i, picture, [x, y, w, h]) => {
        const el = make('div', 'dk-face'), c = make('canvas'), copy = sections[i].cloneNode(true); Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', background: colours[i].ground });
        c.width = round(w * ratio); c.height = round(h * ratio); if (picture.width) c.getContext('2d').drawImage(picture, x * ratio, y * ratio, w * ratio, h * ratio, 0, 0, c.width, c.height);
        copy.setAttribute('data-on', ''); copy.removeAttribute('aria-label'); copy.style.cssText = `left:${-x}px;top:${-y}px`; for (const e of [copy, ...copy.querySelectorAll('[id]')]) e.removeAttribute('id'); el.append(c, copy); layer.append(el); return el;
      };
      it.floor.at(0); const faces = it.floor.faces(); it.fronts = faces.map((f) => face(was, sheet, f.box)); it.backs = it.turn === 'flip' ? faces.map((f) => face(it.b, fresh, f.box)) : [face(it.b, fresh, [0, 0, W, H])];
      over.width = sheet.width; over.height = sheet.height; layer.append(over); it.layer = layer; it.pen = over.getContext('2d'); stage.append(layer);
    }
    function walk(it, k) {
      const { floor, layer, pen } = it; floor.at(k * it.long); const faces = floor.faces(), eye = floor.view(), put = (el, m, there, deep) => { el.style.zIndex = round((deep + 90) * 100); el.style.transform = `matrix3d(${m.map((v) => +v.toFixed(5)).join(', ')})`; el.style.display = there ? '' : 'none'; };
      layer.style.perspective = eye.distance + 'px'; layer.style.perspectiveOrigin = `${eye.x}px ${eye.y}px`;
      // What is nearer is painted later.
      faces.forEach((f, i) => { put(it.fronts[i], f.matrix, !f.gone, f.deep); if (it.turn === 'flip') put(it.backs[i], f.back, true, f.deep); }); if (it.turn === 'drop') put(it.backs[0], faces.lift.matrix, !faces.lift.gone, faces.lift.deep);
      pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height); floor.draw(pen, 0, 0, pen.canvas.width, pen.canvas.height);
    }

    // The new ground comes over the old slide, and the new slide shows only where its ground is.
    function cut(region) { grounds[1].style.clipPath = sections[now].style.clipPath = `path("${region}")`; }

    const alive = () => { const s = slides[now], kind = field?.show && OKGeometry.arrangements[field.show].kind; return moving || (field && !calm.matches && (s.move || (near.want && kind !== 'tiles'))) || abs(near.on - near.want) > 0.004 || [...turned.values()].some((v) => v.is !== v.want); };
    function tick(time) {
      queued = 0;
      const dt = min(0.05, (time - last) / 1000 || 0); last = time;
      near.on += (near.want - near.on) * min(1, dt * 7);
      if (field && !moving?.floor && !calm.matches && (slides[now].move || near.on > 0.01)) t = (t + (dt / (slides[now].loop ?? 18)) * (slides[now].move ? 1 : near.on)) % 1;
      for (const v of turned.values()) { v.is += (v.want - v.is) * min(1, dt * 11); if (abs(v.want - v.is) < 0.002) v.is = v.want; }
      if (moving) {
        moving.k = min(1, (time - moving.start) / moving.time);
        if (moving.turn) { moving.region = regions[moving.turn](['bars', 'tiles'].includes(moving.turn) ? moving.k : soft(moving.k), moving.back, moving.from); cut(moving.region); }
        if (moving.k >= 1) finish();
      }
      paint(); wake();
    }
    const wake = () => { if (!queued && !document.hidden && alive()) { queued = requestAnimationFrame(tick); } };
    const start = () => { last = performance.now(); wake(); };

    /* Words. Each kind of deck brings them in its own way. */
    const play = (el, frames, time, wait = 0, easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)') => el.animate(frames, { duration: time, delay: wait, easing, fill: 'backwards' });
    function enter(i, back, kept, wait) {
      const el = sections[i], fresh = (e) => !kept.has(e.closest('[data-key]'));
      const rows = [...el.querySelectorAll('.dk-head .dk-ink')].filter(fresh);
      rows.forEach((row, n) => {
        if (how.head === 'roll') play(row, [{ transform: 'translateY(112%)' }, { transform: 'none' }], 640, wait + n * 70);
        else if (how.head === 'sweep') play(row, [{ transform: `translateX(${n % 2 !== back ? '' : '-'}104%)` }, { transform: 'none' }], 820, wait + n * 60, 'cubic-bezier(0.16, 1, 0.3, 1)');
        else play(row, [{ opacity: 0 }, { opacity: 1 }], 260, wait);
      });
      const rest = [...el.querySelectorAll('.dk-sub, .dk-by, .dk-body > p, .dk-note, [data-item], .dk-value')].filter((e) => fresh(e) && !e.parentElement.closest('[data-item]'));
      rest.forEach((e, n) => { if (!e.hasAttribute('data-later')) play(e, [{ opacity: 0 }, { opacity: 1 }], 240, wait + 160 + min(n, 9) * 45, 'ease-out'); });
      for (const pic of el.querySelectorAll('.dk-photo, .dk-page')) if (fresh(pic)) play(pic, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 720, wait + 80, 'cubic-bezier(0.65, 0, 0.2, 1)');
      for (const m of el.querySelectorAll('.dk-mark')) if (fresh(m)) play(m, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 560, wait + 120);
      grow(el, wait);
    }
    function grow(el, wait) {
      for (const [n, b] of [...el.querySelectorAll('.dk-bar')].entries()) if (!b.closest('[data-later]')) play(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 800, wait + 200 + n * 60, 'cubic-bezier(0.22, 1, 0.36, 1)');
      for (const [n, u] of [...el.querySelectorAll('.dk-count i[data-on]')].entries()) play(u, [{ transform: 'scale(0)' }, { transform: 'none' }], 320, wait + 240 + n * min(60, 900 / el.querySelectorAll('.dk-count i[data-on]').length));
      const stroke = el.querySelector('.dk-stroke');
      if (stroke) play(stroke, [{ strokeDasharray: '0 1' }, { strokeDasharray: '1 1' }], 1100, wait + 200, 'cubic-bezier(0.65, 0, 0.2, 1)');
      for (const num of el.querySelectorAll('.dk-num')) if (!num.closest('[data-later]')) count(num, wait + 120);
    }
    const counting = new Map();
    function count(el, wait) {
      const full = el.dataset.full ??= el.textContent, found = full.match(/\d[\d,.]*/)?.[0].replace(/[,.]$/, ''), to = Number(found?.replaceAll(',', ''));
      if (!found || !to || (to < 10 && !found.includes('.')) || (to >= 1900 && to <= 2100 && found === full)) return; // a year does not count up
      const places = (found.split('.')[1] ?? '').length, from = performance.now() + wait, grouped = found.includes(',');
      const run = (time) => { const k = min(1, max(0, (time - from) / 900)); el.textContent = k === 1 ? full : full.replace(found, (to * land(k)).toLocaleString('en', { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: grouped })); if (k < 1) counting.set(el, requestAnimationFrame(run)); else counting.delete(el); };
      counting.set(el, requestAnimationFrame(run));
    }
    // What is on both slides goes from one place to the other. Everything else leaves, or arrives.
    function carry(a, b) {
      const kept = new Set();
      for (const to of sections[b].querySelectorAll('[data-key]')) {
        const from = [...sections[a].querySelectorAll('[data-key]')].find((e) => e.dataset.key === to.dataset.key);
        if (!from) continue;
        const p = rect(from), q = rect(to); if (!q.w || !p.w) continue;
        kept.add(to); from.style.visibility = 'hidden';
        const text = !!to.dataset.key.match(/^[tn]:/), k = text ? parseFloat(getComputedStyle(from).fontSize) / parseFloat(getComputedStyle(to).fontSize) : 0;
        play(to, [{ transformOrigin: '0 0', transform: `translate(${p.x - q.x}px, ${p.y - q.y}px) scale(${text ? k : p.w / q.w}, ${text ? k : p.h / q.h})` }, { transformOrigin: '0 0', transform: 'none' }], moving?.time ?? 900, 0, 'cubic-bezier(0.65, 0, 0.2, 1)');
      }
      return kept;
    }

    /* Going from slide to slide. */
    function finish() {
      if (!moving) return;
      const { was, floor } = moving; moving = null; floor?.layer.remove();
      for (const el of [grounds[1], sections[now]]) el.style.clipPath = '';
      if (was >= 0 && was !== now) rest(was);
      grounds[0].style.background = root.style.background = colours[now].ground; grounds[1].style.background = 'none';
      field = shotOf(now); if (floor) { paint(); soon(); }
    }
    function rest(i) { const el = sections[i]; el.removeAttribute('data-on'); el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); for (const e of el.querySelectorAll('[style*="visibility"]')) e.style.visibility = ''; for (const v of el.querySelectorAll('video')) v.pause(); }
    function settle() { // everything in flight lands
      finish(); for (const [el, id] of counting) { cancelAnimationFrame(id); el.textContent = el.dataset.full; } counting.clear();
      if (now >= 0) sections[now].getAnimations({ subtree: true }).forEach((a) => a.finish());
    }
    const hidden = (el) => [...el.querySelectorAll('[data-item], [data-builds] > p')];
    function show(i, k, tell = true) { if (slides[i].build) hidden(sections[i]).forEach((e, n) => e.toggleAttribute('data-later', n > k)); if (tell) sections[i].dispatchEvent(new CustomEvent('ok-step', { bubbles: true, detail: { index: i, step: k } })); }
    function ready(i) { // what a slide needs before it can be seen
      const el = sections[i]; if (!el) return;
      for (const p of el.querySelectorAll('[data-page]:empty')) {
        const wide = +p.dataset.wide, r = rect(p), k = r.w / wide, frame = make('iframe', '', { title: p.dataset.label });
        Object.assign(frame.style, { width: wide + 'px', height: r.h / k + 'px', transform: `scale(${k})` });
        if (deck.pages?.[p.dataset.page]) frame.srcdoc = deck.pages[p.dataset.page]; else frame.src = p.dataset.page;
        frame.addEventListener('load', () => { try { frame.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') { frame.blur(); root.focus(); } }); } catch { /* a page from elsewhere keeps its keys */ } });
        p.append(frame);
      }
      if (globalThis.OKNotation) for (const p of el.querySelectorAll('.ok-plate')) if (!p.okPlate) OKNotation.mount(p);
    }
    function go(to, { step: k = 0, instant = false } = {}) {
      to = min(slides.length - 1, max(0, to || 0)); k = k === 'last' ? steps(slides[to]) : min(k, steps(slides[to]));
      if (to === now && k === step && !instant) return;
      settle();
      const was = now, before = step, quick = instant || calm.matches;
      if (to === was) { // a step within a slide
        const a = field; step = k; show(now, k); address();
        const all = hidden(sections[now]), el = all[k];
        if (!quick && slides[now].build && k > before && el) { play(el, [{ opacity: 0 }, { opacity: 1 }], 260); grow(el, 0); }
        if (a && drawings(slides[now]).length > 1) { const b = shotOf(now, k); if (quick) field = b; else moving = { a, b, k: 0, start: performance.now(), time: 1000, was: now }; }
        if (quick) paint(); return start();
      }
      const a = was >= 0 ? field : null, back = was > to ? 1 : 0, laid = quick ? null : prepare(was, to), floor = laid?.is ? laid : null; // until it is ready the slide changes in the ordinary way
      now = to; step = k; ready(now); show(now, k);
      sections[now].setAttribute('data-on', ''); sections[now].inert = false; if (was >= 0) sections[was].inert = true;
      near.want = near.on = 0; turned.clear(); cell = -1;
      if (was < 0) grounds[0].style.background = root.style.background = colours[now].ground;
      const b = shotOf(now); if (b && !a) t = 0; // a drawing that was not there before begins at its beginning
      const other = was >= 0 && colours[was].ground !== colours[now].ground;
      const asked = slides[max(now, was)].turn, turn = quick || was < 0 ? null : (FLOORS.includes(asked) ? null : asked) ?? (other ? how.turn : null);
      const time = turn === 'cut' ? 1 : slides[now].takes ? slides[now].takes * 1000 : turn ? ({ bars: 1050, tiles: 1250 }[turn] ?? 900) : 900, clip = turn && turn !== 'cut';
      sections.forEach((el, i) => (el.style.zIndex = i === now ? 5 : i === was ? (clip ? 1 : 4) : '')); // the slide that leaves lies under the new ground, if there is one
      if (quick || turn === 'cut') { moving = { was, k: 1 }; finish(); } else if (floor) {
        cutUp(floor, was, b); moving = { a, b, k: 0, was, time: slides[max(now, was)].takes ? slides[max(now, was)].takes * 1000 : floor.long * 1000, start: performance.now(), floor };
      } else {
        const link = document.activeElement?.closest?.('.dk-works a'), pic = link && was >= 0 && sections[was].contains(link) ? link.querySelector('.dk-pic') : null;
        moving = { a, b, k: 0, was, time, start: performance.now(), back, turn: clip ? turn : null, from: pic ? rect(pic) : a?.r ?? b?.r ?? { x: W / 2, y: H / 2, w: 0, h: 0 } };
        const kept = was >= 0 ? carry(was, now) : new Set();
        if (clip) { grounds[1].style.background = colours[now].ground; cut('M0 0z'); enter(now, back, kept, time * 0.42); } else {
          if (other) { grounds[1].style.background = colours[now].ground; play(grounds[1], [{ opacity: 0 }, { opacity: 1 }], 300); }
          if (was >= 0) for (const e of sections[was].children) if (!e.hasAttribute('data-slot') && !e.classList.contains('dk-foot')) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards', easing: 'ease-in' });
          if (was >= 0) sections[was].querySelector('.dk-foot')?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
          enter(now, back, kept, was >= 0 ? 170 : 0);
        }
      }
      const film = sections[now].querySelector('video'); if (film && !speaking) { film.currentTime = 0; film.play().catch(() => {}); }
      ready(now + 1); if (!floor) soon(); address(); told.textContent = `${now + 1} of ${slides.length}. ${plain(slides[now].title)}`;
      root.dispatchEvent(new CustomEvent('ok-slide', { bubbles: true, detail: { index: now, step } }));
      paint(); start();
    }
    let later = 0; const soon = () => { clearTimeout(later); later = setTimeout(() => { if (!moving && !gone) { prepare(now, now + 1); prepare(now, now - 1); } else if (!gone) soon(); }, 60); }; // made ahead, while nothing else is moving
    const next = () => (step < steps(slides[now]) ? go(now, { step: step + 1 }) : now < slides.length - 1 && go(now + 1));
    const prev = () => (step > 0 ? go(now, { step: step - 1 }) : now > 0 && go(now - 1, { step: 'last' }));
    const say = (more) => { if (partner && !partner.closed) partner.postMessage({ okDeck: deck.name, now, step, black, ...more }, '*'); };
    const address = () => { const hash = `#${now + 1}${step ? `.${step + 1}` : ''}`; if (location.hash !== hash) history.replaceState(history.state, '', hash); say(); if (speaking) desk(); };
    const read = () => { const [, a, b] = location.hash.match(/^#(\d+)(?:\.(\d+))?/) ?? []; return a ? [a - 1, { step: b ? b - 1 : 0 }] : [0, {}]; };

    /* Every slide at once. */
    let wall = false;
    function overview(open = !wall) {
      if (speaking || open === wall) return; settle(); wall = open; if (open) sections.forEach((_, i) => still(i, 0.6)); root.toggleAttribute('data-wall', open);
      for (const [i, el] of sections.entries()) { el.inert = !open && i !== now; el.tabIndex = open ? 0 : -1; if (open) { el.style.order = i; if (slides[i].build) hidden(el).forEach((e) => e.removeAttribute('data-later')); ready(i); } else show(i, i === now ? step : 0, i === now); }
      size(); if (open) { sections[now].focus({ preventScroll: true }); sections[now].scrollIntoView({ block: 'center' }); } else { root.scrollTop = 0; paint(); start(); }
    }

    /* The window beside it, for whoever is speaking. */
    let since = 0;
    function speaker() { if (speaking) return; const url = new URL(location.href); url.searchParams.set('speaker', ''); partner = open(url.href, 'ok-speaker', 'width=1200,height=760'); }
    let panel, hours;
    function desk() {
      if (!panel) { panel = make('aside', 'dk-desk'); panel.innerHTML = '<div class="dk-clock"><b></b><span></span></div><div class="dk-said-notes" tabindex="0" aria-label="Notes"></div><p class="dk-keys">Arrow keys move both windows. R starts the clock again.</p>'; root.append(panel); since = Date.now(); hours = setInterval(clock, 500); }
      for (const [i, el] of sections.entries()) { el.toggleAttribute('data-next', i === now + 1); if (i === now || i === now + 1) { still(i, 0.7, i === now ? step : 0); ready(i); } }
      panel.querySelector('.dk-said-notes').replaceChildren(...list(slides[now].notes).flatMap((n) => String(n).split(/\n\n+/)).map((p) => make('p', '', { textContent: p })));
      clock();
    }
    const clock = () => { const s = floor((Date.now() - since) / 1000); panel.querySelector('b').textContent = `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; panel.querySelector('span').textContent = `Slide ${now + 1} of ${slides.length}${steps(slides[now]) ? `, step ${step + 1} of ${steps(slides[now]) + 1}` : ''}`; };
    hear(window, 'message', (e) => {
      if (e.data?.okDeck !== deck.name || (speaking ? e.source !== opener : e.source !== partner)) return;
      if (e.data.hello) return say();
      if (e.data.now !== now || e.data.step !== step) go(e.data.now, { step: e.data.step, instant: speaking });
      if (!speaking && e.data.black !== undefined && e.data.black !== black) dark(e.data.black);
    });
    const dark = (on = !black) => { black = on; root.toggleAttribute('data-black', on); say(); };

    /* The hand. */
    const full = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.());
    const keys = { ArrowRight: next, ArrowDown: next, PageDown: next, ' ': next, Enter: next, ArrowLeft: prev, ArrowUp: prev, PageUp: prev, Backspace: prev, Home: () => go(0), End: () => go(slides.length - 1), o: () => overview(), s: speaker, f: full, b: () => dark(), r: () => { if (speaking) { since = Date.now(); clock(); } } };
    hear(document, 'keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (wall) {
        const at = sections.indexOf(document.activeElement), across = getComputedStyle(stage).gridTemplateColumns.split(' ').length, to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + across, ArrowUp: at - across }[e.key];
        if (e.key === 'Escape' || e.key === 'o') { e.preventDefault(); overview(false); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (at >= 0) pick(at); } else if (sections[to]) { e.preventDefault(); sections[to].focus(); }
        return;
      }
      if (e.key === 'Escape' && document.activeElement !== document.body) return void document.activeElement.blur();
      if (e.target.closest?.('[data-live], input, select, textarea, [contenteditable], video') || (e.target.closest?.('a, button') && ['Enter', ' '].includes(e.key))) return;
      const run = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (run) { e.preventDefault(); if (black && run !== keys.b) dark(false); run(); }
    });
    const pick = (i) => { overview(false); go(i, { instant: true }); };
    let down = null;
    hear(stage, 'pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    hear(stage, 'click', (e) => {
      if (wall) { const i = sections.findIndex((el) => el.contains(e.target)); e.preventDefault(); return i >= 0 && pick(i); }
      const link = e.target.closest('a[href^="#"]'); if (link) { e.preventDefault(); link.focus(); return go(+link.getAttribute('href').slice(1) - 1); }
      if (e.target.closest('a, button, input, video, iframe, .ok-plate, [data-live]') || getSelection()?.toString()) return;
      const by = down ? e.clientX - down.x : 0; if (abs(by) > 30) return;
      const r = stage.getBoundingClientRect(); (e.clientX - r.left) / r.width < 0.18 ? prev() : next();
    });
    let touch = null;
    hear(stage, 'touchstart', (e) => { touch = e.touches.length === 1 && !e.target.closest('[data-live], .ok-plate, input') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    hear(stage, 'touchend', (e) => { if (!touch || wall) return; const by = e.changedTouches[0].clientX - touch.x, up = e.changedTouches[0].clientY - touch.y; touch = null; if (abs(by) > 40 && abs(by) > abs(up) * 1.5) { e.preventDefault(); by < 0 ? next() : prev(); } });
    hear(stage, 'pointermove', (e) => {
      if (!field?.show && !field?.own || moving || calm.matches || wall) return;
      const o = stage.getBoundingClientRect(), x = (e.clientX - o.left) / scale - field.r.x, y = (e.clientY - o.top) / scale - field.r.y, { w, h } = field.r, inside = x >= 0 && y >= 0 && x <= w && y <= h, u = min(w, h) / 2, kind = field.show && OKGeometry.arrangements[field.show].kind;
      Object.assign(near, { x: (x - w / 2) / u, y: (y - h / 2) / u, want: inside && kind !== 'tiles' ? 1 : 0 });
      if (inside && kind === 'tiles') { const g = OKGeometry.gridOf(field.show, w, h, field.across), c = min(g.rows - 1, floor((y / h) * g.rows)) * g.cols + min(g.cols - 1, floor((x / w) * g.cols)); if (c !== cell) { cell = c; const v = turned.get(c) ?? { is: 0, want: 0 }; v.want++; turned.set(c, v); } }
      start();
    });
    hear(root, 'pointerleave', () => { near.want = 0; start(); });
    hear(window, 'hashchange', () => { const [i, more] = read(); go(i, { ...more, instant: true }); });
    hear(document, 'visibilitychange', () => (document.hidden ? settle() : start()));

    // A few words of help, there when the pointer moves.
    const help = make('nav', 'dk-help'); help.setAttribute('aria-label', 'Slides'); let idle;
    for (const [text, run] of [['Back', prev], ['Next', next], ['All slides', () => overview()], ['Speaker', speaker], ['Full screen', full]]) help.append(make('button', '', { type: 'button', textContent: text, onclick: (e) => { e.currentTarget.blur(); run(); } }));
    if (!speaking) root.append(help);
    hear(root, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; root.dataset.awake = ''; clearTimeout(idle); idle = setTimeout(() => delete root.dataset.awake, 1800); });

    function size() {
      const w = root.clientWidth, h = root.clientHeight;
      scale = wall || speaking ? 1 : min(w / W, h / H) || 1;
      stage.style.transform = scale === 1 ? '' : `scale(${scale})`;
      if (speaking) scale = 1;
      paint();
    }
    hear(window, 'beforeprint', () => { settle(); sections.forEach((_, i) => still(i, 2, steps(slides[i]))); root.dataset.paper = ''; size(); for (const [i, el] of sections.entries()) { if (slides[i].build) hidden(el).forEach((e) => e.removeAttribute('data-later')); el.style.order = i; } });
    hear(window, 'afterprint', () => { delete root.dataset.paper; for (const i of sections.keys()) show(i, i === now ? step : 0); size(); });

    const api = {
      deck, sections, colours, go, next, prev, overview, still, settle, steps: slides.map(steps), get now() { return now; }, get step() { return step; }, get moving() { return !!moving; }, prepared: () => Promise.all([prepare(now, now + 1), prepare(now, now - 1)].map((p) => p?.ready)),
      hold(k) { if (!moving) return; cancelAnimationFrame(queued); queued = -1; moving.start = 0; moving.k = k; if (moving.turn) { moving.region = regions[moving.turn](['bars', 'tiles'].includes(moving.turn) ? k : soft(k), moving.back, moving.from); cut(moving.region); } for (const a of root.getAnimations({ subtree: true })) { a.pause(); a.currentTime = k * moving.time; } paint(); }, // part way through a change, to look at it
      destroy() {
        if (gone) return; settle(); gone = true; off.abort(); watch.disconnect(); clearInterval(hours); clearTimeout(idle); clearTimeout(later); for (const m of made.values()) m.floor.destroy(); cancelAnimationFrame(queued); queued = -1;
        for (const el of [...grounds, sheet, told, help, panel]) el?.remove(); if (now >= 0) rest(now); delete root.okDeck;
      },
    };
    root.tabIndex = -1;
    const watch = new ResizeObserver(size); let gone = false;
    api.ready = (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (gone) return api;
      size(); sections.forEach((el) => { lay(el); el.inert = true; });
      root.dataset.laid = '';
      if (speaking) { root.dataset.speaker = ''; partner = opener; size(); partner?.postMessage({ okDeck: deck.name, hello: true }, '*'); }
      watch.observe(root);
      const [i, more] = at !== undefined ? [at, {}] : read(), there = at === undefined && !!location.hash;
      go(i, { ...more, instant: speaking || there }); // a link to a slide opens on it, and the deck itself opens with its opening
      return api;
    });
    return (root.okDeck = api);
  }

  globalThis.OKDeck = { W, H, TEMPLATES, TURNS, GROUNDS, PICTURES, layouts: Object.keys(LAYOUTS), check, slide, markup, drawings, steps, regions, mount };
})();
