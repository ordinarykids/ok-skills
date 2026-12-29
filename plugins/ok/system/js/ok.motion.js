// OK micro-interactions. Load in <head> with a plain <script> tag, after ok.dots.js.
// Nothing on the page depends on it: without this file, or with reduced motion on,
// every element is already in its final state (see "Script states" in ok.css).
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => calm.matches;
  root.classList.add('ok-js');

  // Marks an element once any of it can be seen. No margin: something at the very foot of a page
  // could never scroll past one, and would stay hidden.
  const watcher = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries)
      if (isIntersecting) {
        watcher.unobserve(target);
        reveal(target);
      }
  });
  const plays = new WeakMap();
  function reveal(el) {
    el.dataset.okSeen = '';
    plays.get(el)?.();
  }
  function whenSeen(el, play) {
    if (play) plays.set(el, play);
    if (reduced()) reveal(el);
    else watcher.observe(el);
  }

  // Every letter has a little empty space before it. At display size that shows, so the line is
  // moved back until its ink, not its space, stands on the grid.
  let pen;
  function hang(line) {
    const { fontStyle, fontWeight, fontSize, fontFamily, textAlign, direction } = getComputedStyle(line);
    const letter = [...(line.querySelector('.ok-swap__in') ?? line).textContent.trim()][0];
    if (!letter || direction === 'rtl' || !/^(start|left|-webkit-auto)$/.test(textAlign)) return;
    pen ??= document.createElement('canvas').getContext('2d');
    pen.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    line.style.textIndent = (pen.measureText(letter).actualBoundingBoxLeft / parseFloat(fontSize)).toFixed(4) + 'em';
    line.dataset.okHung = '';
  }

  // Line roll. Each child <span> is a line. With no spans, the text is split where it wraps.
  function roll(el) {
    const original = el.innerHTML;
    const split = !el.querySelector(':scope > span') && !reduced();
    if (split) splitLines(el);
    const lines = [...el.querySelectorAll(':scope > span')];
    if (split) hang(el);
    lines.forEach((line, i) => {
      if (!split) hang(line);
      else if (i) line.style.textIndent = 0; // only the first keeps it when the text is whole again
      const inner = document.createElement('span');
      inner.className = 'ok-roll';
      inner.style.setProperty('--i', i);
      inner.append(...line.childNodes);
      line.append(inner);
    });
    whenSeen(el, () => {
      const settle = () => {
        el.dataset.okDone = '';
        if (split) el.innerHTML = original; // so it can wrap again when the window changes
      };
      setTimeout(settle, reduced() ? 0 : 700 + lines.length * 100);
    });
  }
  function splitLines(el) {
    const words = el.textContent.trim().split(/\s+/);
    const marks = words.map((word) => Object.assign(document.createElement('i'), { textContent: word, style: 'font-style: inherit' }));
    el.replaceChildren(...marks.flatMap((mark, i) => (i ? [' ', mark] : [mark])));
    const lines = [];
    let top;
    for (const mark of marks) {
      if (top === undefined || mark.offsetTop > top + 4) lines.push([]);
      top = mark.offsetTop;
      lines.at(-1).push(mark.textContent);
    }
    // The space between lines is kept so the sentence still reads as one to a screen reader.
    el.replaceChildren(...lines.flatMap((line) => [Object.assign(document.createElement('span'), { textContent: line.join(' ') }), ' ']));
  }

  function arrive(el) {
    [...el.children].forEach((child, i) => child.style.setProperty('--i', Math.min(i, 12)));
    whenSeen(el);
  }

  // The page holds the finished text ("£4.5m"). Only the number inside it counts up.
  function tick(el) {
    const finished = el.textContent;
    const found = finished.match(/\d[\d,.]*/)?.[0].replace(/[,.]$/, '');
    const to = Number(el.dataset.to ?? found?.replaceAll(',', ''));
    if (!found || Number.isNaN(to) || reduced()) return;
    const places = (String(to).split('.')[1] ?? '').length;
    const show = (n) => {
      el.textContent = finished.replace(found, n.toLocaleString('en', { minimumFractionDigits: places, maximumFractionDigits: places }));
    };
    show(0);
    whenSeen(el, () => {
      let start;
      const step = (now) => {
        start ??= now;
        const t = Math.min(1, (now - start) / 800);
        if (t === 1) el.textContent = finished;
        else {
          show(to * (1 - (1 - t) ** 5));
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });
  }

  function tabs(el) {
    const list = el.matches('[role="tablist"]') ? el : el.querySelector('[role="tablist"]');
    const all = [...list.querySelectorAll('[role="tab"]')];
    const indicator = list.querySelector('.ok-tabs__indicator');
    const current = () => all.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? all[0];
    const place = () => {
      const tab = current();
      indicator?.style.setProperty('--x', tab.offsetLeft + 'px');
      indicator?.style.setProperty('--w', tab.offsetWidth);
    };
    const select = (tab, focus) => {
      for (const each of all) {
        const on = each === tab;
        each.setAttribute('aria-selected', String(on));
        each.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(each.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      }
      if (focus) tab.focus();
      place();
    };
    list.addEventListener('click', (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (tab) select(tab);
    });
    list.addEventListener('keydown', (e) => {
      const at = all.indexOf(e.target.closest('[role="tab"]'));
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (at < 0 || to === undefined) return;
      e.preventDefault();
      select(all[(to + all.length) % all.length], true);
    });
    new ResizeObserver(place).observe(list);
    select(current());
  }

  function dots(el) {
    if (!globalThis.OKDots) throw new Error('ok.dots.js is not loaded');
    el.okDots = OKDots.mount(el, { study: el.dataset.study, interactive: true });
    labels(el);
  }
  const labels = (el) => {
    for (const button of document.querySelectorAll('[data-ok-play]'))
      if (document.querySelector(button.dataset.okPlay) === el) label(button, el.okDots);
  };
  // Lines, shapes, tiles and built space. See ok.geometry.js.
  function geometry(el, options) {
    if (!globalThis.OKGeometry) throw new Error('ok.geometry.js is not loaded');
    const { show, play, weight, across, loop, hatch } = el.dataset, given = Object.entries({ show, play, weight, across, loop, hatch }).filter(([, v]) => v !== undefined);
    el.okDots = OKGeometry.mount(el, { ...Object.fromEntries(given.map(([k, v]) => [k, v === '' || Number.isNaN(+v) ? v : +v])), ...options });
    labels(el);
    return el.okDots;
  }
  // A field that can become other things. See ok.forms.js.
  function form(el, options) {
    if (!globalThis.OKDots?.morph) throw new Error('ok.forms.js is not loaded');
    const field = OKDots.morph(el, options);
    labels(el);
    return field;
  }

  // A row of choices. Resting the pointer on one, focusing it or pressing it chooses it,
  // and the row sends `ok-pick` with the button and its index.
  function picks(row) {
    const all = [...row.querySelectorAll('button')];
    const mark = document.createElement('span');
    mark.className = 'ok-picks__mark';
    mark.setAttribute('aria-hidden', 'true');
    row.append(mark);
    const current = () => all.find((button) => button.getAttribute('aria-pressed') === 'true') ?? all[0];
    const place = () => {
      const { offsetLeft: x, offsetTop: y, offsetWidth: w } = current();
      mark.style.width = w + 'px';
      mark.style.translate = `${x}px ${y}px`;
    };
    const choose = (button) => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      for (const each of all) each.setAttribute('aria-pressed', String(each === button));
      place();
      row.dispatchEvent(new CustomEvent('ok-pick', { bubbles: true, detail: { index: all.indexOf(button), button } }));
    };
    let wait;
    const at = (e) => all.find((button) => button.contains(e.target));
    row.addEventListener('click', (e) => at(e) && choose(at(e)));
    const waits = row.dataset.by === 'press'; // for a choice that costs something
    row.addEventListener('focusin', (e) => !waits && at(e)?.matches(':focus-visible') && choose(at(e)));
    row.addEventListener('pointerover', (e) => {
      if (waits || e.pointerType !== 'mouse' || !at(e)) return;
      clearTimeout(wait);
      wait = setTimeout(choose, 90, at(e)); // a pointer on its way somewhere else chooses nothing
    });
    row.addEventListener('pointerout', () => clearTimeout(wait));
    new ResizeObserver(place).observe(row);
    place();
  }

  // Rolls one line of text into another. The old line is hidden from screen readers at once.
  function swap(el, text) {
    const line = el.closest('[data-ok-hung]');
    if (reduced()) return el.textContent = text, void (line && hang(line));
    const old = el.querySelector(':scope > .ok-swap__in') ?? Object.assign(document.createElement('span'), { textContent: el.textContent });
    const next = Object.assign(document.createElement('span'), { className: 'ok-swap__in', textContent: text });
    const from = getComputedStyle(old).transform; // part way in, if it was still arriving
    old.className = 'ok-swap__out';
    old.setAttribute('aria-hidden', 'true');
    el.classList.add('ok-swap');
    el.replaceChildren(old, next);
    if (line) hang(line);
    const how = { duration: 567, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' };
    old.animate([{ transform: from || 'none' }, { transform: 'translateY(-125%) rotateX(55deg)' }], how);
    next.animate([{ transform: 'translateY(125%) rotateX(-55deg)' }, { transform: 'none' }], how).finished.then(
      () => { if (el.lastChild === next) { el.classList.remove('ok-swap'); el.textContent = text; } },
      () => {},
    );
  }
  const label = (button, field) => (button.textContent = field.playing ? 'Pause' : 'Play');

  const depths = new Set();
  let queued = false;
  function measure() {
    queued = false;
    for (const el of depths) {
      const box = el.getBoundingClientRect();
      const progress = (innerHeight - box.top) / (innerHeight + box.height);
      el.style.setProperty('--ok-progress', Math.min(1, Math.max(0, progress)).toFixed(4));
    }
  }
  const queue = () => {
    if (!queued && depths.size) queued = requestAnimationFrame(measure) > 0;
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  function depth(el) {
    if (reduced()) return el.style.setProperty('--ok-progress', '0.5');
    depths.add(el);
    measure();
  }

  // Sheets and modals. The movement itself is a CSS transition, so it can be reversed at any point.
  const sheets = new WeakMap();
  const stack = [];
  let veil;
  const focusable = (el) =>
    [...el.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(
      (each) => !each.disabled && each.tabIndex >= 0 && each.getClientRects().length,
    );
  function sheet(el) {
    if (sheets.has(el)) return sheets.get(el);
    el.setAttribute('role', el.getAttribute('role') ?? 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.tabIndex = -1;
    let opener;
    const control = {
      open() {
        if (stack.includes(control)) return;
        opener = document.activeElement;
        veil ??= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ok-veil', onclick: () => stack.at(-1)?.close() }));
        veil.offsetWidth; // settle its starting state so it fades in
        stack.push(control);
        veil.dataset.open = '';
        el.dataset.open = '';
        root.style.overflow = 'hidden';
        (el.querySelector('[autofocus]') ?? focusable(el)[0] ?? el).focus({ preventScroll: true });
      },
      close() {
        const at = stack.indexOf(control);
        if (at < 0) return;
        stack.splice(at, 1);
        delete el.dataset.open;
        if (!stack.length) {
          delete veil.dataset.open;
          root.style.overflow = '';
        }
        opener?.focus({ preventScroll: true });
        el.dispatchEvent(new Event('ok-close'));
      },
      toggle: () => (stack.includes(control) ? control.close() : control.open()),
      el,
    };
    sheets.set(el, control);
    return control;
  }
  document.addEventListener('keydown', (e) => {
    const top = stack.at(-1);
    if (!top) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      top.close();
    }
    if (e.key !== 'Tab') return;
    const all = focusable(top.el);
    const edge = e.shiftKey ? all[0] : all.at(-1);
    if (all.length && document.activeElement !== edge && top.el.contains(document.activeElement)) return;
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0])?.focus();
  });

  let shown;
  function toast(text, { duration = 4000 } = {}) {
    shown?.remove();
    const el = document.createElement('div');
    shown = el;
    el.className = 'ok-toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
    // The live region has to exist before its text does, or it is not announced.
    requestAnimationFrame(() => {
      el.textContent = text;
      el.dataset.open = '';
    });
    setTimeout(() => {
      delete el.dataset.open;
      setTimeout(() => el.remove(), reduced() ? 0 : 250);
    }, duration);
  }

  document.addEventListener('click', (e) => {
    const target = e.target.closest?.('[data-ok-open], [data-ok-close], [data-ok-play]');
    if (!target) return;
    if (target.dataset.okOpen && target.matches('a')) e.preventDefault(); // it leads somewhere only without the script
    if (target.dataset.okOpen) sheet(document.querySelector(target.dataset.okOpen)).toggle();
    else if (target.dataset.okPlay) {
      const at = document.querySelector(target.dataset.okPlay), field = at?.okDots ?? at?.okFloor ?? at?.okWeight;
      if (!field) return;
      field.playing ? field.pause() : field.play();
      label(target, field);
    } else {
      const inside = target.closest('.ok-sheet, .ok-modal');
      if (inside) sheet(inside).close();
    }
  });

  // A flow. Shows one [data-step] at a time, and which one is the page's address: a link to #pay goes there,
  // and Back comes back. What stands outside the steps stays put while they change.
  function steps(flow) {
    const all = [...flow.querySelectorAll('[data-step]')];
    const named = () => all.find((step) => '#' + step.dataset.step === decodeURIComponent(location.hash));
    let now;
    const enter = (step) => {
      if (!step || step === now) return;
      const from = now;
      now = step;
      for (const each of all) each.hidden = each !== step;
      flow.dataset.at = step.dataset.step;
      if (!from) return;
      scrollTo({ top: 0, behavior: 'instant' });
      const title = step.querySelector('h1, h2') ?? step;
      if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
      title.focus({ preventScroll: true });
      flow.dispatchEvent(new CustomEvent('ok-step', { bubbles: true, detail: { name: step.dataset.step, from: from.dataset.step, forward: all.indexOf(step) > all.indexOf(from) } }));
    };
    hear(flow, window, 'hashchange', () => enter(location.hash ? named() : all[0]));
    enter(named() ?? all[0]);
  }

  /* Page parts */

  // Listens on the page for as long as the part is on it. A framework takes parts away without saying so.
  function hear(el, target, type, act, how) {
    const on = (e) => (el.isConnected ? act(e) : target.removeEventListener(type, on, how));
    target.addEventListener(type, on, how);
  }

  const made = (tag, more = {}, text) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(more)) el.setAttribute(k, v); if (text) el.textContent = text; return el; };
  const icon = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${d}"/></svg>`;

  // A row that is wider than the page. The browser does the scrolling and the snapping, so a finger,
  // a trackpad and the arrow keys all work by themselves. This adds buttons, a place and dragging.
  function carousel(el) {
    const track = el.querySelector('.ok-carousel__track'), all = [...track.children];
    const bar = made('div', { class: 'ok-carousel__bar' }), line = made('span', { class: 'ok-carousel__line', 'aria-hidden': 'true' }), place = made('span', { role: 'status', class: 'ok-numeric' });
    const [back, on] = [['Back', 'M15 5l-7 7 7 7'], ['Next', 'M9 5l7 7-7 7']].map(([name, d]) => { const b = made('button', { type: 'button', class: 'ok-round', 'aria-label': name }); b.innerHTML = icon(d); return b; });
    line.append(document.createElement('i'));
    bar.append(place, line, back, on);
    el.append(bar);
    el.setAttribute('role', el.getAttribute('role') ?? 'group');
    track.tabIndex = 0;
    const start = (i) => all[i].offsetLeft - all[0].offsetLeft;
    const end = () => track.scrollWidth - track.clientWidth;
    let at = 0, goal;
    const read = () => {
      const x = track.scrollLeft, last = end();
      at = x >= last - 2 && last > 0 ? all.length - 1 : all.reduce((best, _, i) => (Math.abs(start(i) - x) < Math.abs(start(best) - x) ? i : best), 0);
      const said = `${at + 1} of ${all.length}`;
      if (place.textContent !== said) place.textContent = said;
      back.disabled = x < 2;
      on.disabled = x >= last - 2;
      bar.hidden = last < 2;
      line.style.setProperty('--w', Math.min(1, track.clientWidth / track.scrollWidth));
      line.style.setProperty('--x', last > 0 ? x / last : 0);
    };
    const go = (way) => {
      const from = goal ?? track.scrollLeft, next = way > 0 ? all.findIndex((_, i) => start(i) > from + 4) : all.findLastIndex((_, i) => start(i) < from - 4);
      goal = Math.min(end(), start(next < 0 ? (way > 0 ? all.length - 1 : 0) : next));
      track.scrollTo({ left: goal, behavior: reduced() ? 'instant' : 'smooth' });
    };
    back.addEventListener('click', () => go(-1));
    on.addEventListener('click', () => go(1));
    track.addEventListener('scroll', read, { passive: true });
    track.addEventListener('scrollend', () => (goal = undefined));
    // Dragging with a mouse. A press that did not move is still a click on what is under it.
    let held;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) { held = { x: e.clientX, from: track.scrollLeft, moved: false, v: 0, last: e.clientX }; goal = undefined; } });
    hear(track, window, 'pointermove', (e) => {
      if (!held) return;
      const by = e.clientX - held.x;
      if (!held.moved && Math.abs(by) < 6) return;
      if (!held.moved) track.dataset.held = '';
      held.moved = true;
      held.v = e.clientX - held.last; held.last = e.clientX;
      track.scrollLeft = held.from - by;
    });
    hear(track, window, 'pointerup', () => {
      if (!held) return;
      const { moved, v } = held;
      held = undefined;
      if (!moved) return;
      const to = Math.max(0, Math.min(end(), track.scrollLeft - v * 9)), near = all.reduce((best, _, i) => (Math.abs(start(i) - to) < Math.abs(start(best) - to) ? i : best), 0);
      track.scrollTo({ left: Math.min(end(), start(near)), behavior: reduced() ? 'instant' : 'smooth' });
      setTimeout(() => delete track.dataset.held, 420);
      addEventListener('click', (e) => { if (track.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, once: true });
      setTimeout(() => dispatchEvent(new Event('click')), 0);
    });
    track.addEventListener('dragstart', (e) => e.preventDefault());
    new ResizeObserver(read).observe(track);
    read();
  }

  // One picture that has several states: a room through the day, a thing turned round. The pointer,
  // a slider (data-frames-for) or the scroll (data-by="scroll") moves through them.
  function frames(el) {
    const first = el.querySelector('img'), srcs = el.dataset.frames.trim().split(/\s+/), all = srcs.map((src, i) => { if (!i) return first; const img = made('img', { alt: '', 'aria-hidden': 'true', loading: 'lazy', draggable: 'false' }); img.dataset.src = src; return img; });
    let ready = false, now = -1;
    first.src = srcs[0]; first.draggable = false;
    all.slice(1).forEach((img) => el.append(img));
    const load = () => { if (ready) return; ready = true; for (const img of all) if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; } };
    const show = (k) => {
      load();
      const at = Math.max(0, Math.min(srcs.length - 1, k)), low = Math.floor(at), part = at - low;
      now = at;
      all.forEach((img, i) => (img.style.opacity = i <= low ? 1 : i === low + 1 ? part.toFixed(3) : 0));
      el.dispatchEvent(new CustomEvent('ok-frame', { bubbles: true, detail: { at, part: at / (srcs.length - 1) } }));
    };
    el.okFrames = { show, get at() { return now; } };
    all.forEach((img, i) => (img.style.opacity = i ? 0 : 1));
    now = 0;
    // What was asked for is reached softly, so that a quick hand does not make it jump.
    let want = 0, queued = 0;
    const glide = () => { queued = 0; const next = Math.abs(want - now) < 0.02 ? want : now + (want - now) * 0.18; show(next); if (next !== want) queued = requestAnimationFrame(glide); };
    const aim = (k) => { want = k; if (reduced()) show(Math.round(k)); else if (!queued) queued = requestAnimationFrame(glide); };
    el.okFrames.aim = aim;
    const by = el.dataset.by ?? 'pointer';
    if (by === 'pointer') el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); aim(Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width - 0.1) / 0.8)) * (srcs.length - 1)); });
    if (by === 'scroll' && !reduced()) { const follow = () => { const r = el.getBoundingClientRect(); aim(Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height))) * (srcs.length - 1)); }; hear(el, window, 'scroll', follow, { passive: true }); follow(); }
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); load(); } }, { rootMargin: '300px' });
    near.observe(el);
  }
  document.addEventListener('input', (e) => {
    const target = e.target.dataset?.framesFor && document.querySelector(e.target.dataset.framesFor);
    if (!target?.okFrames) return;
    const { min, max, value } = e.target, n = target.dataset.frames.trim().split(/\s+/).length;
    target.okFrames.aim(((value - (min || 0)) / ((max || 100) - (min || 0))) * (n - 1));
  });

  function compare(el) {
    const range = made('input', { type: 'range', min: 0, max: 100, value: el.dataset.at ?? 50, step: 1, 'aria-label': el.dataset.label ?? 'How much of each picture shows' });
    const set = () => el.style.setProperty('--at', range.value);
    range.addEventListener('input', set);
    el.append(made('span', { class: 'ok-compare__edge', 'aria-hidden': 'true' }), range);
    set();
  }

  // One line, as large as its column allows.
  function fit(el) {
    const set = () => {
      el.style.fontSize = '100px';
      el.style.textIndent = 0;
      const range = document.createRange();
      range.selectNodeContents(el);
      const wide = range.getBoundingClientRect().width, track = parseFloat(getComputedStyle(el).letterSpacing) || 0; // what tight spacing takes off after the last letter
      hang(el); // the ink, not the empty space beside it, reaches both edges
      const before = -(parseFloat(el.style.textIndent) || 0) * 100, last = [...el.textContent.trim()].at(-1), end = last && pen ? pen.measureText(last) : null;
      const after = end ? end.width - end.actualBoundingBoxRight : 0;
      if (wide) el.style.fontSize = ((100 * el.clientWidth) / (wide - track - before - after)).toFixed(2) + 'px';
    };
    el.dataset.okFit = '';
    el.okFit = set;
    new ResizeObserver(set).observe(el.parentElement);
    document.fonts?.ready.then(set);
    set();
  }

  // Large letters that rise to meet the pointer.
  function letters(el) {
    const text = el.textContent.trim(), all = [...text].map((c) => made('span', { 'aria-hidden': 'true' }, c === ' ' ? '\u00a0' : c));
    el.setAttribute('aria-label', text);
    if (!/^H\d$/.test(el.tagName) && !el.hasAttribute('role')) el.setAttribute('role', 'img');
    el.replaceChildren(...all);
    el.okFit?.(); // letters on their own are not kerned, so the line is a little wider
    if (reduced()) return;
    el.addEventListener('pointermove', (e) => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      for (const span of all) { const r = span.getBoundingClientRect(), d = (e.clientX - r.left - r.width / 2) / size; span.style.translate = `0 ${(-0.16 * Math.exp(-d * d * 2.6)).toFixed(3)}em`; }
    });
    el.addEventListener('pointerleave', () => { for (const span of all) span.style.translate = ''; });
  }

  // Beside a list that scrolls, a picture that stays and changes with what is being read.
  function follow(el) {
    const stage = el.querySelector('.ok-follow__stage'), all = [...stage.children], items = [...el.querySelectorAll(':scope > :not(.ok-follow__stage) > *')];
    const set = (at) => {
      all.forEach((each, i) => each.toggleAttribute('data-on', i === Math.min(at, all.length - 1)));
      items.forEach((each, i) => each.toggleAttribute('data-on', i === at));
      if (el.dataset.at !== String(at)) { el.dataset.at = at; el.dispatchEvent(new CustomEvent('ok-follow', { bubbles: true, detail: { index: at } })); }
    };
    const read = () => { const mid = innerHeight * 0.5; let best = 0, least = Infinity; items.forEach((each, i) => { const r = each.getBoundingClientRect(), d = Math.max(r.top - mid, mid - r.bottom, 0); if (d < least) [best, least] = [i, d]; }); set(best); };
    let queued = 0;
    hear(el, window, 'scroll', () => { queued ||= requestAnimationFrame(() => { queued = 0; read(); }); }, { passive: true });
    set(0);
    read();
  }

  function menu(el) {
    const button = el.querySelector(':scope > button'), list = el.querySelector(':scope > ul'), items = () => [...list.querySelectorAll('a, button')];
    const set = (open, focus) => { button.setAttribute('aria-expanded', String(open)); el.toggleAttribute('data-open', open); if (!open && focus) button.focus(); };
    set(false);
    button.addEventListener('click', () => set(!el.hasAttribute('data-open')));
    list.addEventListener('click', (e) => { const item = e.target.closest('a, button'); if (item) { el.dispatchEvent(new CustomEvent('ok-choose', { bubbles: true, detail: { index: items().indexOf(item), item } })); set(false, true); } });
    el.addEventListener('focusout', (e) => { if (e.relatedTarget && !el.contains(e.relatedTarget)) set(false); });
    hear(el, document, 'pointerdown', (e) => { if (!el.contains(e.target)) set(false); });
    el.addEventListener('keydown', (e) => {
      const all = items(), at = all.indexOf(document.activeElement);
      if (e.key === 'Escape') return set(false, true);
      const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? all.length - 1 : at - 1, Home: 0, End: all.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      set(true);
      all[(to + all.length) % all.length].focus();
    });
  }

  function stepper(el) {
    const input = el.querySelector('input'), [less, more] = el.querySelectorAll('button');
    const set = () => { less.disabled = +input.value <= +input.min; more.disabled = +input.value >= +input.max; };
    for (const [button, way] of [[less, 'stepDown'], [more, 'stepUp']]) button.addEventListener('click', () => { input[way](); set(); input.dispatchEvent(new Event('input', { bubbles: true })); });
    input.addEventListener('input', set);
    set();
  }

  // On a phone the places go behind one button.
  function nav(el) {
    const list = el.querySelector('nav'), button = made('button', { type: 'button', class: 'ok-nav__menu', 'aria-expanded': 'false' }, 'Menu');
    list.id ||= 'ok-places';
    button.setAttribute('aria-controls', list.id);
    list.before(button);
    const set = (open) => { el.toggleAttribute('data-open', open); button.setAttribute('aria-expanded', String(open)); swap(button, open ? 'Close' : 'Menu'); root.style.overflow = open ? 'hidden' : ''; };
    button.addEventListener('click', () => set(!el.hasAttribute('data-open')));
    list.addEventListener('click', (e) => e.target.closest('a') && el.hasAttribute('data-open') && set(false));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.hasAttribute('data-open')) { set(false); button.focus(); } });
    hear(el, matchMedia('(min-width: 760px)'), 'change', (e) => e.matches && el.hasAttribute('data-open') && set(false));
  }

  // Turns a card to one side. Lying still it is plain print, with nothing turned: a browser blurs type that has been.
  // Before it moves it is put back where the turn begins.
  function turn(el, over) {
    const rest = () => { if (!el.getAnimations().length) el.dataset.rest = ''; };
    if (!el.okTurns) { el.okTurns = true; for (const name of ['transitionend', 'transitioncancel']) el.addEventListener(name, (e) => e.target === el && rest()); }
    el.style.transition = 'none'; delete el.dataset.rest; void el.offsetWidth; el.style.transition = ''; el.toggleAttribute('data-over', over); requestAnimationFrame(rest);
  }
  // A card with two sides. Anything marked data-flip turns it over, and only the side that is up can be reached.
  function flip(el) {
    const sides = [...el.querySelectorAll(':scope > .ok-flip__side')], set = (over) => { turn(el, over); sides.forEach((s, i) => (s.inert = (i === 1) !== over)); };
    for (const at of [0, 1]) el.append(made('i', { class: 'ok-flip__edge', 'aria-hidden': 'true', style: `--at: ${at}` }));
    el.dataset.flips = ''; set(el.hasAttribute('data-over')); el.dataset.rest = '';
    el.addEventListener('click', (e) => { if (!e.target.closest('[data-flip]')) return; const over = !el.hasAttribute('data-over'); set(over); sides[+over].querySelector('[data-flip]')?.focus({ preventScroll: true }); el.dispatchEvent(new CustomEvent('ok-flip', { bubbles: true, detail: { over } })); });
  }
  // A lid in the page, with something under it. In a group marked data-hatches one is open at a time.
  function hatch(el) {
    const lid = el.querySelector(':scope > button'), under = el.querySelector(':scope > .ok-hatch__under');
    const set = (open) => { el.toggleAttribute('data-open', open); lid.setAttribute('aria-expanded', String(open)); under.inert = !open; };
    under.tabIndex = -1; under.id ||= 'ok-under-' + (hatch.n = (hatch.n ?? 0) + 1); lid.setAttribute('aria-controls', under.id); el.dataset.shuts = ''; set(el.hasAttribute('data-open'));
    lid.addEventListener('click', () => { const open = !el.hasAttribute('data-open'); if (open) for (const other of el.closest('[data-hatches]')?.querySelectorAll('.ok-hatch[data-open]') ?? []) other.okHatch?.(false); set(open); if (open) under.focus({ preventScroll: true }); el.dispatchEvent(new CustomEvent('ok-hatch', { bubbles: true, detail: { open } })); });
    under.addEventListener('click', (e) => { if (!e.target.closest('a, button, input, select, textarea, label') && !getSelection()?.toString()) { set(false); lid.focus({ preventScroll: true }); } });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.hasAttribute('data-open')) { e.stopPropagation(); set(false); lid.focus({ preventScroll: true }); } });
    el.okHatch = set;
  }

  const parts = { flip, hatch, roll, arrive, tick, tabs, dots, geometry: (el) => geometry(el), depth, picks, steps, carousel, frames, compare, fit, letters, follow, menu, stepper, nav, plate: (el) => globalThis.OKNotation.mount(el), mark: (el) => (el.innerHTML = globalThis.OKMarks.svg(el.dataset.show, { label: el.dataset.label, id: el.id || el.dataset.show, construction: 'construction' in el.dataset })) };
  function init(scope = document) {
    for (const el of scope.querySelectorAll('.ok-sheet, .ok-modal')) sheet(el);
    for (const el of scope.querySelectorAll('[data-ok]')) {
      if (el.dataset.okReady !== undefined) continue;
      el.dataset.okReady = '';
      try {
        for (const name of el.dataset.ok.trim().split(/\s+/)) {
          if (!parts[name]) throw new Error('Unknown interaction: ' + name);
          parts[name](el);
        }
      } catch (error) {
        reveal(el); // a part that fails is shown, never left hidden
        console.error(error.message, el);
      }
    }
  }

  globalThis.OK = { flip, turn, hatch, init, reduced, hang, roll, arrive, tick, tabs, dots, geometry, depth, picks, steps, carousel, frames, compare, fit, letters, follow, menu, stepper, nav, form, swap, sheet, toast };
  // Under React the page is not ours to change until React has taken it over: components/ok.jsx starts each part.
  if ('okWait' in root.dataset) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
