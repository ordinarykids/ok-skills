'use client';
// The moving parts of the OK system, for React. The page scripts in public/_ok do the work. What
// React needs to know, such as a choice or whether a sheet is open, stays in React.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const useDrawn = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Any part by its name: roll, arrive, fit, letters, follow, compare, frames, menu, depth.
//   <Part is="fit" as="h1" className="ok-fit">One line</Part>
// A part may rewrite what is inside it, so its content is put in once. Give it another key to start it afresh.
export function Part({ is, as: Tag = 'div', children, ...rest }) {
  const el = useRef(null);
  useDrawn(() => {
    if ('okReady' in el.current.dataset) return;
    el.current.dataset.okReady = '';
    for (const name of is.split(' ')) globalThis.OK[name](el.current);
  }, []);
  return <Tag ref={el} data-ok={is} {...rest}>{children}</Tag>;
}

// Flat geometry on a canvas: <Show name="lens" weight={2} label="What it shows" />
export function Show({ name, label, weight, across, play, moment = false, ...rest }) {
  const el = useRef(null);
  useEffect(() => {
    const drawing = globalThis.OK.geometry(el.current);
    return () => drawing?.destroy?.();
  }, [name, weight, across, play]);
  return <canvas ref={el} data-show={name} data-weight={weight} data-across={across} data-play={play} {...(moment && { 'data-ok-moment': '' })} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} {...rest} />;
}

// A measured figure. Numbers in the text follow it: <Fact of="one.shared" /> for the plate with id "one".
export function Plate({ show, id, ...rest }) {
  const el = useRef(null);
  useEffect(() => {
    if (!el.current.okPlate) globalThis.OKNotation.mount(el.current);
  }, []);
  return <div ref={el} id={id} className="ok-plate" data-show={show} {...rest} />;
}
export function Fact({ of, children = '\u2007' }) {
  return <span data-fact={of} className="ok-numeric" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: children }} />;
}

export function Carousel({ label, edge = false, children, ...rest }) {
  return (
    <Part is="carousel" className={`ok-carousel${edge ? ' ok-carousel--edge' : ''}`} aria-label={label} {...rest}>
      <div className="ok-carousel__track">{children}</div>
    </Part>
  );
}

// places={[['/', 'Week'], ['/stock', 'Stock']]} marks the one you are at. On a phone up to three places
// stay in view, and more fold behind a Menu button. `fold` decides it for you.
export function Nav({ name, home = '/', places = [], fold = places.length > 3, children }) {
  const here = usePathname(), inside = (
    <div className="ok-wrap">
      <Link className="ok-nav__mark" href={home}>{name}</Link>
      <nav aria-label="Main">
        {places.map(([href, label]) => <Link key={href} href={href} aria-current={here === href ? 'page' : undefined}>{label}</Link>)}
        {children}
      </nav>
    </div>
  );
  return fold ? <Part is="nav" as="header" className="ok-nav">{inside}</Part> : <header className="ok-nav">{inside}</header>;
}

// A row of choices under one rule. options={[{ name: 'Lens', note: 'Bends' }]}, value is the index.
export function Picks({ label, options, value, onChange, by, ...rest }) {
  const el = useRef(null), change = useRef(onChange);
  useEffect(() => { change.current = onChange; });
  useEffect(() => {
    const node = el.current, told = (e) => change.current?.(e.detail.index);
    node.addEventListener('ok-pick', told);
    if (!node.querySelector('.ok-picks__mark')) globalThis.OK.picks(node);
    return () => node.removeEventListener('ok-pick', told);
  }, []);
  return (
    <div ref={el} className="ok-picks" role="group" aria-label={label} data-by={by} style={{ '--count': options.length }} {...rest}>
      {options.map(({ name, note }, i) => <button key={name} type="button" aria-pressed={i === value}><b>{name}</b>{note && <small>{note}</small>}</button>)}
    </div>
  );
}

// Text that rolls over to its next value.
export function Swap({ children, ...rest }) {
  const el = useRef(null), text = String(children), first = useRef(text), last = useRef(text);
  useEffect(() => {
    if (text === last.current) return;
    last.current = text;
    globalThis.OK.swap(el.current, text);
  }, [text]);
  return <span ref={el} className="ok-numeric" {...rest} dangerouslySetInnerHTML={{ __html: first.current.replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c]) }} />;
}

export function Segment({ label, name, options, value, onChange }) {
  return (
    <div className="ok-segment" role="radiogroup" aria-label={label}>
      {options.map((each) => (
        <label key={each}><input type="radio" name={name} checked={each === value} onChange={() => onChange(each)} />{each}</label>
      ))}
    </div>
  );
}

export function Stepper({ label, value, min = 0, max = 99, onChange, less = 'Fewer', more = 'More' }) {
  return (
    <div className="ok-stepper">
      <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)}>{less}</button>
      <input type="number" aria-label={label} min={min} max={max} value={value} onChange={(e) => onChange(Math.min(max, Math.max(min, +e.target.value || min)))} />
      <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)}>{more}</button>
    </div>
  );
}

// Slides in when `open` is true. Escape, the veil and a data-ok-close button all call onClose.
export function Sheet({ open, onClose, label, className = 'ok-sheet', children }) {
  const el = useRef(null), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const sheet = globalThis.OK.sheet(el.current), node = el.current, told = () => close.current?.();
    node.addEventListener('ok-close', told);
    return () => { node.removeEventListener('ok-close', told); sheet.close(); };
  }, []);
  useEffect(() => { globalThis.OK.sheet(el.current)[open ? 'open' : 'close'](); }, [open]);
  return <aside ref={el} className={className} aria-label={label}>{children}</aside>;
}

// Children with a data-key glide to their new places when `order` changes.
export function Shuffle({ order, children, ...rest }) {
  const el = useRef(null), places = useRef(new Map());
  useDrawn(() => {
    const before = places.current, now = new Map();
    for (const each of el.current.querySelectorAll('[data-key]')) {
      const to = { x: each.offsetLeft, y: each.offsetTop }, from = before.get(each.dataset.key);
      now.set(each.dataset.key, to);
      if (globalThis.OK.reduced() || !before.size) continue;
      const how = { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
      if (!from) each.animate([{ opacity: 0 }, { opacity: 1 }], how);
      else if (from.x !== to.x || from.y !== to.y) each.animate([{ translate: `${from.x - to.x}px ${from.y - to.y}px` }, { translate: '0 0' }], how);
    }
    places.current = now;
  }, [order]);
  return <div ref={el} {...rest}>{children}</div>;
}

// A card with two sides. `over` says which is up.
export function Flip({ over = false, front, back, className = '', inverse = true, ...rest }) {
  const el = useRef(null), [first] = useState(over), was = useRef(over); // after the first time, OK.turn says which side is up
  useLayoutEffect(() => { if (was.current === over) return; was.current = over; globalThis.OK.turn(el.current, over); }, [over]);
  return (
    <div ref={el} className={`ok-flip ${className}`} data-flips="" data-rest="" data-over={first ? '' : undefined} {...rest}>
      <div className="ok-flip__side" inert={over}>{front}</div>
      <div className={`ok-flip__side${inverse ? ' ok-surface-inverse' : ''}`} inert={!over}>{back}</div>
      <i className="ok-flip__edge" aria-hidden="true" style={{ '--at': 0 }} /><i className="ok-flip__edge" aria-hidden="true" style={{ '--at': 1 }} />
    </div>
  );
}

// The floor: panels that turn over and open, with real weight. Put it in the kit first: new.mjs floor <dir>.
//   <Floor options={wide} tall={tall} still="/floor.png" label="What it shows" />    tall takes over on a narrow window
// `still` is a picture of it lying flat, there before anything has loaded.
const engines = {};
const load = (file, name) => (engines[file] ??= globalThis[name] ? Promise.resolve() : new Promise((done, no) => document.head.append(Object.assign(document.createElement('script'), { src: `/_ok/${file}`, onload: done, onerror: no }))));
export function Floor({ options, tall, still, stillTall, label, className = '', onPress }) {
  const el = useRef(null), press = useRef(onPress), [narrow, setNarrow] = useState(null), [up, setUp] = useState(false);
  useEffect(() => { press.current = onPress; });
  useEffect(() => { const m = matchMedia('(max-width: 759px)'), set = () => setNarrow(m.matches && !!tall); set(); m.addEventListener('change', set); return () => m.removeEventListener('change', set); }, [tall]);
  useEffect(() => {
    if (narrow === null) return;
    let floor, gone = false; const canvas = el.current, told = (e) => press.current?.(e.detail); setUp(false); canvas.addEventListener('ok-floor', told);
    load('ok.floor.js', 'OKFloor').then(() => { if (gone) return; const css = getComputedStyle(canvas), v = (n) => css.getPropertyValue(n).trim(); floor = globalThis.OKFloor.mount(canvas, { type: { face: css.fontFamily }, colours: { ink: v('--ok-content-primary'), ground: v('--ok-background-primary'), accent: v('--ok-spot'), spot: v('--ok-spot') }, ...(narrow ? tall : options) }); return floor.ready.then(() => !gone && setUp(true)); }).catch(() => {});
    return () => { gone = true; canvas.removeEventListener('ok-floor', told); floor?.destroy(); };
  }, [narrow, options, tall]);
  const ratio = (o) => { const [w, h] = o?.frame ?? o?.grid ?? [16, 9]; return `${w} / ${h}`; };
  return (
    <div className={`ok-floor ${className}`} style={{ '--wide': ratio(options), '--tall': ratio(tall ?? options) }} data-up={up ? '' : undefined}>
      {still && <picture><source media="(max-width: 759px)" srcSet={stillTall ?? still} /><img src={still} alt="" /></picture>}
      <canvas ref={el} role="img" aria-label={label} />
    </div>
  );
}

// Things with weight: they fall, roll, can be picked up, and come to rest. Put it in the kit first: new.mjs weight <dir>.
//   <Weight scene={scene} label="What it shows" onReady={(table) => { … }} />    then table.disc({ … }) drops one more
// Keep `scene` outside the component, so that it is the same one each time. `avoid` is a selector: nothing falls on those.
// With `onPress` the things are for choosing, and are not picked up. React keeps what is true. This only moves things.
export function Weight({ scene, label, across, avoid, hand, className = '', onReady, onTick, onPress, ...rest }) {
  const el = useRef(null), tell = useRef({}), chooses = Boolean(onPress);
  useEffect(() => { tell.current = { onReady, onTick, onPress }; });
  useEffect(() => {
    let it, gone = false;
    load('ok.weight.js', 'OKWeight').then(() => {
      if (gone) return;
      it = globalThis.OKWeight.mount(el.current, { scene, across, avoid, hand, ready: (table) => tell.current.onReady?.(table), tick: (table) => tell.current.onTick?.(table), press: chooses ? (thing, table) => tell.current.onPress?.(thing, table) : undefined });
    }).catch((error) => console.error(error));
    return () => { gone = true; it?.destroy(); };
  }, [scene, across, avoid, hand, chooses]);
  return <canvas ref={el} role="img" aria-label={label} className={`ok-weight ${className}`} {...rest} />;
}

export const toast = (text, options) => globalThis.OK.toast(text, options);
