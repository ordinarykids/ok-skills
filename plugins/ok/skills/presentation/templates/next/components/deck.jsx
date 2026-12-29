'use client';
// The deck, for React. The slides are in the page before any script has run. public/_ok/ok.deck.js plays them.
import '../public/_ok/ok.geometry.js';
import '../public/_ok/ok.marks.js';
import '../public/_ok/ok.deck.js';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import deck from '../app/deck';
import { slides } from '../app/slides';

const Step = createContext(-1);
export const useStep = () => useContext(Step);

export function Deck({ onSlide }) {
  const el = useRef(null), told = useRef(onSlide), [at, setAt] = useState({ index: 0, step: 0 });
  useEffect(() => { told.current = onSlide; });
  useEffect(() => {
    const node = el.current, hear = (e) => { setAt(e.detail); told.current?.(e.detail); };
    node.addEventListener('ok-step', hear);
    const playing = globalThis.OKDeck.mount(node, deck);
    return () => { node.removeEventListener('ok-step', hear); playing.destroy(); };
  }, []);
  return (
    <main ref={el} className="ok-deck">
      <div className="dk-stage">
        {deck.slides.map((s, i) => {
          const made = globalThis.OKDeck.slide(deck, i), Own = slides[s.slide];
          const rest = { className: made.class, role: 'group', 'aria-roledescription': 'slide', 'aria-label': made.label, suppressHydrationWarning: true, ...Object.fromEntries(Object.entries(made.data).map(([k, v]) => [`data-${k}`, v])) };
          return Own
            ? <section key={i} {...rest}><Step value={at.index === i ? at.step : -1}><Own /></Step></section>
            : <Still key={i} rest={rest} html={made.html} />;
        })}
      </div>
    </main>
  );
}

// Written once: the player rewrites what is inside, and React leaves it be.
function Still({ rest, html }) {
  const [first] = useState(html);
  return <section {...rest} dangerouslySetInnerHTML={{ __html: first }} />;
}
