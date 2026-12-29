// Goes into a deck's page before anything else, when the deck is made into a video. It takes the place of the clock, so
// that time moves one frame when it is told to and never otherwise. The deck plays as it always does and does not know.
// What it puts on the page, okStudy, is what render.mjs in OK sizzle asks of a film.
(() => {
  const { events, frames, score, lead } = globalThis.okPaces, TICK = 1000 / 30;
  const pauseMedia = HTMLMediaElement.prototype.pause, ask = matchMedia, realFrame = requestAnimationFrame.bind(globalThis);
  let now = 0, ids = 0, at = -1, root;
  const asked = new Map(), films = new Map(), loaded = new WeakSet();
  let born = new WeakMap();

  performance.now = () => now;
  globalThis.requestAnimationFrame = (run) => (asked.set(++ids, run), ids);
  globalThis.cancelAnimationFrame = (id) => { asked.delete(id); };
  // The renderer asks for stillness, which is right for a live page on a slide. The deck itself is here to move.
  globalThis.matchMedia = (query) => (/prefers-reduced-motion/.test(query) ? Object.assign(new EventTarget(), { matches: /no-preference/.test(query), media: query, onchange: null }) : ask.call(globalThis, query));
  Object.defineProperty(document, 'hidden', { get: () => false });
  HTMLMediaElement.prototype.play = function () { films.set(this, now - this.currentTime * 1000); return Promise.resolve(); };
  HTMLMediaElement.prototype.pause = function () { films.delete(this); return pauseMedia.call(this); };
  document.addEventListener('load', (e) => { if (e.target.tagName === 'IFRAME') loaded.add(e.target); }, true);

  // Whatever the browser would animate by itself is held, and put where this clock says it is.
  function follow() {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) { born.set(a, now); a.pause(); }
      const gone = now - born.get(a);
      if (gone >= a.effect.getComputedTiming().endTime) { if (a.playState !== 'finished') a.finish(); } else a.currentTime = gone;
    }
  }
  function tick() {
    now += TICK;
    for (const id of [...asked.keys()]) { const run = asked.get(id); asked.delete(id); run?.(now); }
    follow();
  }
  // A film on a slide is moved to its place, and waited for.
  const arrive = (film) => new Promise((done) => {
    const gone = (now - films.get(film)) / 1000 + 0.004, to = film.loop ? gone % film.duration : Math.min(gone, film.duration - 0.02);
    if (Math.abs(film.currentTime - to) < 0.002) return done();
    film.addEventListener('seeked', done, { once: true }); film.currentTime = to;
  });
  const settled = (frame) => loaded.has(frame) || new Promise((done) => { frame.addEventListener('load', done, { once: true }); setTimeout(done, 5000); });

  async function begin() {
    root = document.querySelector('main');
    if (at >= 0) { root.okDeck.destroy(); asked.clear(); films.clear(); born = new WeakMap(); now = 0; OKDeck.mount(root, deck, { at: 0 }); }
    await root.okDeck.ready;
    root.querySelector('.dk-help')?.remove();
    follow();
    for (let i = 0; i < lead; i++) tick(); // it opens a moment in, so that the first frame, which is often shown alone, is not empty
    at = 0;
  }
  async function step() {
    at++;
    const event = events.find((e) => e.at === at);
    if (event) {
      if (!event.step) await root.okDeck.prepared?.();
      root.okDeck.go(event.slide, { step: event.step }); follow();
    }
    tick();
  }

  globalThis.okStudy = {
    fps: 30, frames, size: [1920, 1080], score,
    async bare() { if (at < 0) await begin(); await new Promise((done) => realFrame(() => realFrame(done))); },
    async seek(n) {
      if (n < at) await begin();
      while (at < n) await step();
      await Promise.all([...[...films.keys()].filter((f) => f.isConnected && f.duration).map(arrive), ...[...root.querySelectorAll('.dk[data-on] iframe')].map(settled)]);
    },
  };
})();
