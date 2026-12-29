'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Segment, Sheet, Shuffle, Swap, toast } from '../../components/ok.jsx';
import { Mark } from '../../components/mark.jsx';
import { marks } from '../marks.js';

const HEAVY = 100 / 3; // a third of the square
const views = { All: () => true, Heavy: (m) => m.black >= HEAVY, Light: (m) => m.black < HEAVY, Held: (m, held) => held.includes(m.name) };
const orders = { Number: (a, b) => a.no - b.no, Black: (a, b) => b.black - a.black, Holder: (a, b) => a.holder.localeCompare(b.holder) };
const empty = { Held: ['Nothing is held', 'Open a mark and hold it. Its black is added to the square.'] };

// A choice worth sending to someone is kept in the address as well.
function useAddress(key, given, all) {
  const [first] = Object.keys(all), [value, set] = useState(given in all ? given : first);
  return [value, (next) => {
    set(next);
    const url = new URL(location.href);
    if (next === first) url.searchParams.delete(key); else url.searchParams.set(key, next);
    history.replaceState(null, '', url);
  }];
}

export function Register(start) {
  const [view, setView] = useAddress('view', start.view, views), [order, setOrder] = useAddress('order', start.order, orders), [words, setWords] = useState('');
  const [held, setHeld] = useState([]), [open, setOpen] = useState(false), [chosen, setChosen] = useState(marks[0]);

  const shown = useMemo(() => {
    const asked = words.trim().toLowerCase();
    return marks.filter((m) => views[view](m, held) && `${m.name} ${m.holder}`.toLowerCase().includes(asked)).toSorted(orders[order]);
  }, [view, order, words, held]);
  const total = marks.filter((m) => held.includes(m.name)).reduce((sum, m) => sum + m.black, 0);
  const side = Math.sqrt(total / 100); // of the one square that all the held black would fill
  const isHeld = held.includes(chosen.name);

  function hold() {
    setHeld(isHeld ? held.filter((name) => name !== chosen.name) : [...held, chosen.name]);
    toast(isHeld ? `${chosen.holder} has its mark back` : `Held for you, unknown to ${chosen.holder}`);
  }

  return (
    <div className="ok-shell">
      <aside className="ok-shell__side">
        <Link className="ok-nav__mark" href="/">Bureau of Marks</Link>
        <nav aria-label="Views">
          {Object.keys(views).map((name) => (
            <a key={name} href={`#${name.toLowerCase()}`} aria-current={view === name ? 'page' : undefined} onClick={(e) => { e.preventDefault(); setView(name); }}>
              <span>{name}</span><span className="ok-numeric">{marks.filter((m) => views[name](m, held)).length}</span>
            </a>
          ))}
        </nav>
        <div className="tray">
          <div className="square" aria-hidden="true"><i style={{ '--side': Math.min(1, side) }} /></div>
          <strong><Swap data-total="">{total.toFixed(1)}</Swap></strong>
          <p>{total ? `per cent of a square, held as black. Melted down it fills one ${side.toFixed(2)} wide${side > 1 ? ', which no longer fits' : ''}.` : 'per cent of a square, held as black. Hold a mark to begin.'}</p>
        </div>
      </aside>

      <main className="ok-shell__main">
        <div className="top">
          <h1>Register</h1>
          <label className="ok-search"><input type="search" placeholder="Mark or holder" aria-label="Find a mark" value={words} onChange={(e) => setWords(e.target.value)} /></label>
          <Segment label="In order of" name="order" options={Object.keys(orders)} value={order} onChange={setOrder} />
        </div>

        {total > 0 && <p className="narrow ok-numeric"><span>Held</span><span>{total.toFixed(1)}%, or one square {side.toFixed(2)} wide</span></p>}

        {shown.length ? (
          <Shuffle className="marks" order={shown.map((m) => m.name).join()}>
            {shown.map((m) => (
              <div key={m.name} data-key={m.name}>
                <button type="button" className="cell" data-mark={m.name} data-black={m.black} {...(held.includes(m.name) && { 'data-held': '' })} onClick={() => { setChosen(m); setOpen(true); }}>
                  <span className="words ok-numeric"><span>{m.no}</span><span>{m.black.toFixed(1)}%</span></span>
                  <Mark className="drawing" name={m.name} />
                  <span className="holder">{m.holder}</span>
                </button>
              </div>
            ))}
          </Shuffle>
        ) : (
          <div className="none">
            <h2 className="big">{(!words && empty[view]?.[0]) || 'No such mark'}</h2>
            <p>{(!words && empty[view]?.[1]) || 'It may have been taken so completely that it was removed.'}</p>
            <button type="button" className="ok-button" onClick={() => { setWords(''); setView('All'); }}>Show all {marks.length}</button>
          </div>
        )}
      </main>

      <Sheet open={open} onClose={() => setOpen(false)} label={`Mark ${chosen.no}`}>
        <div className="detail">
          <Mark name={chosen.name} construction id={`sheet-${chosen.name}`} label={`Mark ${chosen.no}, with its construction`} />
          <h2>{chosen.holder}</h2>
          <dl className="ok-numeric">
            <div><dt>Number</dt><dd>{chosen.no} of {marks.length}</dd></div>
            <div><dt>Black</dt><dd>{chosen.black.toFixed(1)}% of its square</dd></div>
            <div><dt>As one square</dt><dd>{Math.sqrt(chosen.black / 100).toFixed(2)} wide</dd></div>
          </dl>
          <div className="acts"><button type="button" className="ok-button" onClick={hold}>{isHeld ? 'Give back' : 'Hold'}</button><button type="button" className="ok-button ok-button--secondary" data-ok-close="">Close</button></div>
        </div>
      </Sheet>
    </div>
  );
}
