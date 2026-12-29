// OK film: a film made of shots, counted in beats. Load after ok.dots.js, ok.forms.js and ok.motion.js.
// Every frame is worked out from its number alone. No clocks, no random numbers, nothing remembered from
// the frame before. That is what lets a film be scrubbed here, and rendered, and come out the same.
(() => {
  const { OKDots, OK } = globalThis;
  if (!OKDots?.form || !OK) throw new Error('Load ok.dots.js, ok.forms.js and ok.motion.js before ok.film.js');
  const { min, max, abs, hypot, sqrt, round, floor, exp, log, sin, cos, PI } = Math;
  const FPS = 30, ROLL = 17, LEAVE = 14, STAGGER = 3;
  const clamp = (x) => min(1, max(0, x));
  const ease = (x) => ((x = clamp(x)), x * x * x * (10 - 15 * x + 6 * x * x)); // slow, fast, slow
  const land = (x) => 1 - (1 - clamp(x)) ** 4; // fast, then settles
  const lift = (x) => clamp(x) ** 3; // slow, then gone
  const mix = (a, b, k) => a + (b - a) * k;
  const list = (x) => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x]);
  const make = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className, ...props });

  const CUTS = ['morph', 'swell', 'through', 'hard'];
  const GROUNDS = ['plain', 'inverse', 'accent'];
  const REST = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, z: 0, zoom: 1, far: 1100, px: 0.5, py: 0.5 };
  const SIZES = { xl: 15, l: 10.5, m: 5.6, s: 3.2, xs: 2.2, fill: 15 }; // hundredths of the frame's size
  const PLACES = ['top', 'middle', 'bottom'].flatMap((v) => ['left', 'center', 'right'].map((h) => `${v} ${h}`));
  const EASES = {
    drift: (k) => (k < 0 || k > 1 ? (k < 0 ? 0.55 * k : 1 + 0.55 * (k - 1)) : 0.55 * k + 0.45 * k * k * (3 - 2 * k)), // never quite stops
    even: (k) => k,
    still: (k) => k, // no drift of its own
    soft: ease,
    land,
    lift,
  };

  // Sorts places along a curve that keeps neighbours together, so a picture can pour into the next one.
  function along(points, w, h) {
    const side = 1024, s = side / max(w, h);
    const key = points.map(([x, y]) => {
      let [a, b, d] = [min(side - 1, max(0, floor(x * s))), min(side - 1, max(0, floor(y * s))), 0];
      for (let n = side / 2; n >= 1; n /= 2) {
        const [rx, ry] = [(a & n) > 0 ? 1 : 0, (b & n) > 0 ? 1 : 0];
        d += n * n * ((3 * rx) ^ ry);
        if (!ry) { if (rx) { a = side - 1 - a; b = side - 1 - b; } [a, b] = [b, a]; }
      }
      return d;
    });
    return points.map((_, i) => i).sort((i, j) => key[i] - key[j] || i - j);
  }

  // The same for some of the points, by where they are among themselves.
  function within(points, some) {
    const [x0, x1, y0, y1] = [0, 1].flatMap((c) => some.reduce(([a, b], i) => [min(a, points[i][c]), max(b, points[i][c])], [Infinity, -Infinity]));
    return along(some.map((i) => [((points[i][0] - x0) / (x1 - x0 || 1)) * 1000, ((points[i][1] - y0) / (y1 - y0 || 1)) * 1000]), 1000, 1000).map((n) => some[n]);
  }

  function film(options = {}) {
    const { beat = 18, forms = {}, shots: asked, size = [1920, 1080], dots: count = OKDots.COUNT, sound = {}, audio, tint, shutter = 0.6, safe } = options;
    if (!(beat >= 8 && beat <= 60)) throw new Error('beat is how many frames a beat takes, from 8 to 60. 18 is 100 beats a minute.');
    if (!Array.isArray(asked) || !asked.length) throw new Error('A film needs shots: a list of one or more.');

    // Check everything, and say what is wrong in words that can be acted on.
    const built = {};
    for (const [name, of] of Object.entries(forms)) try { built[name] = OKDots.form(of, count); } catch (e) { throw new Error(`${name}: ${e.message}`); }
    let [clock, beats] = [0, 0];
    const shots_ = [], logos = {};
    const shots = asked.map((shot, i) => {
      const called = `Shot ${i + 1}${shot.name ? ` (${shot.name})` : ''}`;
      const stop = (message) => { throw new Error(`${called}: ${message}`); };
      const length = round((beats += shot.beats) * beat) - clock;
      if (!(length > 0)) stop('needs beats, how long it lasts.');
      const flat = flatten(shot, stop, i === 0);
      if ([flat, shot.form !== undefined, shot.floor, shot.weight].filter(Boolean).length > 1) stop('a shot is one of form, geometry, mark, floor or weight. Give the other a shot of its own.');
      if (shot.floor && !globalThis.OKFloor) stop('load ok.floor.js before the film. "new.mjs floor <dir>" puts it in the kit.');
      if (shot.weight && !globalThis.OKWeight) stop('load ok.weight.js before the film. "new.mjs weight <dir>" puts it in the kit.');
      const weights = shot.weight && weighed(shot, length / FPS, stop);
      if (shot.form !== undefined && shot.form !== 'stop' && !Object.hasOwn(built, shot.form)) stop(`unknown form: ${shot.form}. Choose ${[...Object.keys(built), 'stop'].join(', ')}.`);
      const ground = shot.ground ?? (i ? asked[i - 1].ground : undefined) ?? 'plain';
      asked[i] = shot = { ...shot, ground };
      if (!GROUNDS.includes(ground)) stop(`unknown ground: ${ground}. Choose ${GROUNDS.join(', ')}.`);
      const before = asked[i - 1];
      const cut = i ? shot.cut ?? (ground !== before.ground ? 'swell' : (shot.form && before.form) || (flat?.turns && shots_.at(-1).flat?.turns) ? 'morph' : 'hard') : null;
      if (cut && !CUTS.includes(cut)) stop(`unknown cut: ${cut}. Choose ${CUTS.join(', ')}.`);
      if ((cut === 'morph' || cut === 'through') && ground !== before.ground) stop(`a ${cut} keeps its ground. To change the ground, cut with swell or hard.`);
      const turns = cut === 'morph' && flat?.turns && shots_.at(-1).flat?.turns;
      if (cut === 'morph' && !(shot.form && before.form) && !turns) stop('a morph needs a form on both sides of it, or geometry on both.');
      if (cut === 'through' && (flat || shots_.at(-1).flat)) stop('through goes into a scene of dots. Cut a flat drawing with morph, swell or hard.');
      const joined = (a, b) => (Array.isArray(a) || Array.isArray(b) ? b ?? a : { ...a, ...b }); // a list of moves is replaced whole
      const versions = [shot.wide, shot.tall].map((own) => ({ ...shot, ...own, camera: joined(shot.camera, own?.camera) })).map((each, way) => { // one for each way up
        const [camera = {}, ...later] = list(each.camera);
        for (const set of [camera, ...later]) {
          for (const key of Object.keys(set)) if (!Object.hasOwn(REST, key) && !['ease', 'place', ...(set === camera ? [] : ['at', 'over'])].includes(key)) stop(`unknown camera setting: ${key}. Choose ${['place', 'ease', ...Object.keys(REST).slice(0, 8)].join(', ')}.`);
          if (set.ease && !EASES[set.ease]) stop(`unknown ease: ${set.ease}. Choose ${Object.keys(EASES).join(', ')}.`);
        }
        const moves = later.map(({ at, over = 2, ease: how = 'soft', place, ...to }) => {
          if (!(at >= 0) || !(over > 0)) stop('each camera move after the first needs at, the beat it starts on, and may have over, how many beats it takes.');
          if (Object.values(to).some(Array.isArray)) stop('a camera move goes from where the camera is to one place. Only the first in the list can have a pair.');
          return { at: at * beat, over: over * beat, curve: EASES[how], to: { ...to, ...(place ? { px: place[0], py: place[1] } : {}) } };
        });
        const words = list(each.words).map((word) => {
          const w = typeof word === 'string' ? { say: word } : word;
          if (typeof w.say !== 'string') stop(w.logo ? 'a logo needs say: the name in it.' : 'words need something to say.');
          if (w.logo) logos[w.logo] ??= Object.assign(new Image(), { src: w.logo });
          const place = w.place ?? 'bottom left';
          if (!PLACES.includes(place)) stop(`unknown place: ${place}. Choose ${PLACES.join(', ')}.`);
          if (w.shots !== undefined && !(Number.isInteger(w.shots) && w.shots > 0 && i + w.shots <= asked.length)) stop('shots, how many shots the words stay up for, is a whole number that fits in the film.');
          if (w.size && !SIZES[w.size]) stop(`unknown size: ${w.size}. Choose ${Object.keys(SIZES).join(', ')}.`);
          return { size: 'l', by: 'line', ...w, place, from: timed(w.in ?? 0.5, weights?.[way], stop), until: w.out === undefined ? undefined : timed(w.out, weights?.[way], stop) };
        });
        return { camera, moves, words };
      });
      const screen = shot.screen && filmed(shot.screen, before, stop);
      if (shot.media !== undefined && !shot.media?.src) stop('media needs src, a picture beside the film.');
      const over = !cut || cut === 'hard' ? 0 : round((shot.over ?? (cut === 'morph' ? 1.5 : 1)) * beat);
      const start = clock;
      clock += length;
      shots_.push({ length, screen, flat });
      return { ...shot, floor: undefined, floors: shot.floor && [shot.floor, shot.tall?.floor ?? shot.floor].map((f) => laid(f, stop)), weight: undefined, weights, heard: list(shot.sound).map((cue) => ({ ...cue, at: timed(cue.at ?? 0, weights?.[size[1] > size[0] ? 1 : 0], stop) })), index: i, name: shot.name ?? shot.form ?? flat?.show[0] ?? (shot.floor && `floor ${i + 1}`) ?? (shot.weight && `weight ${i + 1}`) ?? `shot ${i + 1}`, flat, turns, start, end: clock, length, cut, over, versions, screen, energy: shot.energy ?? null };
    });
    // A floor, from ok.floor.js, with its plan in beats. It is made once its colours are known.
    function laid(floor, stop) {
      const s = (v) => (v === undefined ? {} : v), time = (v) => (v * beat) / FPS, asked = { ...floor, plan: list(floor.plan).map((a) => ({ ...a, ...Object.fromEntries(['at', 'for', 'each', 'over'].filter((k) => a[k] !== undefined).map((k) => [k, time(a[k])])) })) };
      try { OKFloor.read(asked); } catch (e) { stop(s(e).message.replace(/^floor: /, 'the floor: ')); }
      return asked;
    }
    const lay = (shot) => { // a new one for a new size
      const asked = shot.floors[tall ? 1 : 0], [gw, gh] = asked.grid ?? [16, 9], k = min(W / gw, H / gh), frame = asked.frame ?? [W / k, H / k], css = getComputedStyle(shot.el), spot = css.getPropertyValue('--ok-spot').trim(), key = [tall, ...frame, shot.ink, shot.accent, shot.groundColor].join();
      if (shot.floorKey === key) return;
      shot.floor?.destroy(); shot.floorKey = key; shot.floor = OKFloor.make({ type: { face: css.fontFamily }, ...asked, frame, colours: { ink: shot.ink, ground: shot.groundColor, accent: shot.accent, spot: spot || shot.accent, ...asked.colours } });
    };
    const walk = (shot, pen, frame) => { shot.floor.at(max(0, frame - shot.start) / FPS); shot.floor.draw(pen, 0, 0, W, H); };
    // What a floor does can be heard, a little after it starts to do it.
    const knocks = (shot) => !shot.floors || shot.floors[0].sound === false ? [] : OKFloor.read(shot.floors[size[1] > size[0] ? 1 : 0]).acts.flatMap((a, n) => {
      const at = shot.start + round(a.at * FPS), pitch = 0.8 + 0.1 * ((n * 7) % 5), soft = 1 / sqrt(max(1, OKFloor.read(shot.floors[0]).acts.length / 5));
      return ({ turn: [['whoosh', 0, 0.18], ['thud', 16, 0.5]], open: [['tap', 2, 0.35], ['thud', 6 + round((a.for ?? 1.6) * FPS), 0.3]], drop: [['whoosh', 0, 0.14], ['thud', 20, 0.45]], burst: [['drop', 0, 0.5]], stand: [['pluck', 8, 0.2]], loosen: [['tap', 14, 0.5]], rise: [['rise', 0, 0.4], ['thud', round((a.over ?? 0.8) * FPS), 0.8]] }[a.verb] ?? []).map(([play, late, level]) => ({ play, at: at + late, level: level * soft, pitch, ...(['whoosh', 'rise'].includes(play) && { for: 1 }) }));
    }).filter((c) => c.at < shot.end);
    // Things with weight, from ok.weight.js: one table for each way up. It is worked out in full when it is first needed.
    function weighed(shot, seconds, stop) {
      const native = size[1] > size[0] ? 1 : 0, plain = (w) => (typeof w === 'function' ? { scene: w } : w), face = getComputedStyle(document.documentElement).getPropertyValue('--ok-font').trim() || 'sans-serif';
      return [shot.wide, shot.tall].map((mine, way) => {
        const own = plain(mine?.weight), asked = own ?? plain(shot.weight), across = asked.across ?? ((own ? way : native) ? 9 : 16), height = across * (way === native ? size[1] / size[0] : way ? 16 / 9 : 9 / 16), from = ((asked.from ?? 0) * beat) / FPS; // how long it has been going when the shot begins
        let run;
        const of = { ...asked, across, face, from, get run() { try { return (run ??= OKWeight.record(asked.scene, from + seconds, { width: across, height, beat: beat / FPS, face })); } catch (e) { return stop(e.message.replace(/^weight: /, 'its weight: ')); } } };
        if (way === native) void of.run; // so that a mistake in it is found now
        return of;
      });
    }
    // A time in beats, as frames. In a shot with weight it may be the moment something happens: 'page lands', 'ring hits page'.
    function timed(time, weight, stop) {
      if (typeof time !== 'string') return round(time * beat);
      if (!weight) stop(`"${time}" is a moment in a shot with weight. Here, give the beat.`);
      const { run } = weight; // its own mistakes are said on their own
      try { return round((OKWeight.when(run, time, weight.from) - weight.from) * FPS); } catch (e) { return stop(e.message.replace(/^weight: /, '')); }
    }
    const frameOf = (shot, frame) => { const it = shot.weights[tall ? 1 : 0], at = max(0, frame - shot.start); return { pose: it.run.at(at + it.from * FPS), look: { w: W, h: H, width: it.across, face: it.face, view: typeof it.view === 'function' ? it.view(at / beat) : it.view } }; };
    const fall = (shot, pen, frame) => { const { pose, look } = frameOf(shot, frame); OKWeight.paint(pen, pose, { ...look, ink: shot.ink, ground: shot.groundColor, tint: shot.accent }); };
    const landings = (shot) => { const it = shot.weights?.[size[1] > size[0] ? 1 : 0]; return !it || it.sound === false ? [] : OKWeight.knocks(it.run, { from: it.from, until: it.from + (shot.end - shot.start - 1) / FPS, most: it.most, loud: it.loud, width: it.across }).map((cue) => ({ ...cue, at: shot.start + round((cue.at - it.from) * FPS) })); };
    // Which thing lies over some words, if one does. Words set to turn over where they are covered may be.
    const covered = (shot, lines, it) => {
      if (!shot.weights || getComputedStyle(it.el).mixBlendMode !== 'normal') return null;
      const { pose, look } = frameOf(shot, now), found = {}; let all = 0;
      for (const { box: b } of lines) for (let i = 0.5; i < 16; i++) for (let j = 0.5; j < 4; j++) { all++; const thing = OKWeight.over(pose, b.left + ((b.right - b.left) * i) / 16, b.top + ((b.bottom - b.top) * j) / 4, look); if (thing) found[thing.name] = (found[thing.name] ?? 0) + 1; }
      const [most] = Object.entries(found).sort((a, b) => b[1] - a[1]); return most && most[1] / all > 0.03 ? most[0] : null;
    };
    // A flat drawing: one of the arrangements in ok.geometry.js, or a mark from ok.marks.js, or several in turn.
    function flatten(shot, stop, opens) { // the first frame is the film's own picture, so what opens it is there at once
      const kind = shot.geometry !== undefined ? 'geometry' : shot.mark !== undefined ? 'mark' : null;
      if (!kind) return undefined;
      const all = kind === 'mark' ? globalThis.OKMarks?.marks : globalThis.OKGeometry?.arrangements, asked = shot[kind];
      if (!all) stop(`load ok.${kind === 'mark' ? 'marks' : 'geometry'}.js before the film.`);
      const { show, every = 2, over = 1, draw = opens ? 0 : 1.5, loop = 24, weight = 2, box, ...more } = typeof asked === 'string' || Array.isArray(asked) ? { show: asked } : asked, names = list(show);
      if (!names.length) stop(`${kind} needs show, the name of one.`);
      for (const name of names) if (!Object.hasOwn(all, name)) stop(`unknown ${kind}: ${name}. Choose ${Object.keys(all).join(', ')}.`);
      return { kind, show: names, every: every * beat, over: min(over, every) * beat, draw: draw * beat, loop: loop * beat, weight, asked: box, more, turns: kind === 'geometry' };
    }
    // A page or a clip filmed with plate.mjs. It carries on from the shot before when that shows the same one.
    function filmed(screen, before, stop) {
      const s = typeof screen === 'string' ? { plate: screen } : screen, all = globalThis.OKPlates ?? {}, plate = all[s.plate];
      if (!plate) stop(`unknown plate: ${s.plate}. ${Object.keys(all).length ? `Choose ${Object.keys(all).join(', ')}.` : 'Film one with plate.mjs, and load its plate.js before the film.'}`);
      const past = shots_.at(-1), same = before?.screen && past?.screen?.plate === plate ? past.screen : undefined;
      const from = s.from ?? (same ? same.from + (past.length / FPS) * same.speed : 0);
      const look = list(s.look ?? (same ? same.look.at(-1) : 'all')).map((l) => (typeof l === 'string' ? { on: l } : l)).map((l, i) => ({ fill: 0.5, ...l, at: round((l.at ?? 0) * beat), over: max(1, round((l.over ?? 1.25) * beat)), i }));
      for (const l of look) if (l.on !== 'all' && !plate.boxes[l.on]) stop(`the plate ${s.plate} does not know ${l.on}. It knows ${['all', ...Object.keys(plate.boxes)].join(', ')}. Add it to mark in the plan and film again.`);
      const base = document.querySelector(`script[src$="${s.plate}/plate.js"]`)?.src ?? `${s.plate}/plate.js`;
      return { plate, from, look, speed: s.speed ?? 1, bleed: Boolean(s.bleed), same: Boolean(same), pointer: s.pointer ?? 'accent', heard: s.sound !== false, folder: base.slice(0, base.lastIndexOf('/') + 1) };
    }
    const frames = clock;
    shots.forEach((shot, i) => { shot.next = shots[i + 1]; shot.before = shots[i - 1]; });

    // The stage.
    const stage = make('main', 'ok-film', { ariaLabel: document.title });
    stage.dataset.okMoment = '';
    stage.setAttribute('role', 'img');
    document.body.style.margin = 0;
    document.body.append(stage);
    for (const shot of shots) {
      shot.el = make('section', 'ok-film__shot');
      shot.el.dataset.ground = shot.ground;
      if (shot.tint ?? tint) shot.el.style.setProperty('--film-tint', shot.tint ?? tint);
      shot.canvas = make('canvas', 'ok-film__dots');
      shot.el.append(shot.canvas);
      stage.append(shot.el);
      if (shot.screen) {
        const el = make('div', 'ok-screen'), img = make('img', '', { alt: '', decoding: 'sync' }), [w, h] = shot.screen.plate.size;
        Object.assign(el.style, { width: w + 'px', height: h + 'px' });
        Object.assign(img.style, { width: w + 'px', height: h + 'px' });
        el.append(img);
        shot.el.prepend(el); // the pointer is painted over it
        Object.assign(shot.screen, { el, img });
      }
      if (shot.media) {
        shot.media.img = make('img', 'ok-film__media', { src: shot.media.src, alt: '' });
        if (shot.media.wash) { const wash = make('div', 'ok-film__wash'); wash.style.opacity = shot.media.wash; shot.el.prepend(wash); }
        shot.el.prepend(shot.media.img);
      }
    }
    let [W, H, tall, unit, bare] = [0, 0, false, 1, false];

    // The camera. A value is held for the shot, a pair is a move from one to the other, and what is left out
    // carries on from the shot before, unless the cut starts something new.
    function aim() {
      let last = REST;
      for (const shot of shots) {
        const { place, ease: how = 'drift', ...set } = shot.version.camera ?? {};
        const start = shot.cut === 'morph' ? last : REST;
        const fitted = shot.form && shot.form !== 'stop' && forms[shot.form].fit !== false;
        const own = place ?? (fitted ? beside(shot) : undefined);
        shot.room = place || !fitted ? 1 : own[2];
        if (own) Object.assign(set, { px: Array.isArray(own[0]) ? own.map((p) => p[0]) : own[0], py: Array.isArray(own[0]) ? own.map((p) => p[1]) : own[1] });
        const moves = shot.version.moves, moving = Object.values(set).some(Array.isArray);
        shot.track = Object.fromEntries(Object.keys(REST).map((key) => { const v = set[key] ?? start[key]; return [key, Array.isArray(v) ? v : [v, v]]; }));
        shot.moves = moves;
        shot.drift = moves.length && !moving && shot.form && how !== 'still' ? [fitted ? 9 : 0, 1.06] : null; // the same, on top of the moves
        if (!moves.length && !moving && shot.form && how !== 'still') { // nothing is ever quite at rest
          if (fitted) shot.track.yaw = [shot.track.yaw[0], shot.track.yaw[0] + 9];
          shot.track.zoom = [shot.track.zoom[0], shot.track.zoom[0] * 1.06];
        }
        shot.curve = EASES[how];
        last = Object.assign(Object.fromEntries(Object.entries(shot.track).map(([key, v]) => [key, v[1]])), ...moves.map((m) => m.to));
        if (shot.drift) { last.yaw += shot.drift[0]; last.zoom *= shot.drift[1]; }
      }
    }
    // The room a thing has when it shares the frame with words: where its middle goes, and how much smaller it is.
    function rooms(shot, out = min(W, H) * 0.04, heard = /^(xl|l|m|fill)$/) {
      const boxes = shot.said.filter((it) => heard.test(it.size)).flatMap((it) => it.lines.map((l) => l.box));
      if (!boxes.length) return [[out, out, W - out, H - out]];
      const [left, right, top, bottom] = [min(...boxes.map((b) => b.left)), max(...boxes.map((b) => b.right)), min(...boxes.map((b) => b.top)), max(...boxes.map((b) => b.bottom))];
      const gap = min(W, H) * 0.05;
      const all = [[right + gap, out, W - out, H - out], [out, out, left - gap, H - out], [out, out, W - out, top - gap], [out, bottom + gap, W - out, H - out]];
      return tall ? [...all.slice(2), ...all.slice(0, 2)] : all;
    }
    // Lines and patterns run off the edges of the frame. A shape that has an outside is given a margin.
    function roomFor(shot) {
      const { flat } = shot, own = flat.asked;
      if (own) return [own[0] * W, own[1] * H, own[2] * W, own[3] * H];
      const stands = flat.kind === 'mark' || flat.show.some((name) => /solid|built/.test(OKGeometry.arrangements[name].kind));
      const area = ([a, b, c, d]) => (stands ? min(c - a, d - b) : max(0, c - a) * max(0, d - b));
      const [a, b, c, d] = rooms(shot, stands ? min(W, H) * 0.06 : 0, /./).sort((p, q) => area(q) - area(p))[0];
      return [a, b, c - a, d - b];
    }
    function drawFlat(shot, pen, frame) {
      const { flat } = shot, colors = { ink: shot.ink, ground: shot.groundColor, accent: shot.accent }, f = frame - shot.start;
      const turnAt = (n) => n * flat.every, last = flat.show.length - 1, n = min(last, max(0, floor(f / flat.every)));
      const still = (name) => OKGeometry.arrangements[name].still ?? 0, when = (name, of) => (((still(name) + (of.loop ? frame / of.loop : 0)) % 1) + 1) % 1;
      pen.save();
      if (flat.kind === 'mark') {
        const [x, y, w, h] = flat.box, side = min(w, h);
        pen.translate(x + (w - side) / 2, y + (h - side) / 2);
        pen.scale(side / 120, side / 120);
        OKMarks.paint(pen, flat.show[n], colors);
        pen.restore();
        return;
      }
      // Which turn is on: from the shot before, on to the next in the list, or on to the shot after.
      let [from, to, k, a, b] = [null, flat.show[n], 1, flat, flat];
      const half = (at, over) => ease((f - at) / over + 0.5), { next, before } = shot;
      if (n && f < turnAt(n) + flat.over / 2) [from, k] = [flat.show[n - 1], half(turnAt(n), flat.over)];
      else if (n < last && f > turnAt(n + 1) - flat.over / 2) [from, to, k] = [to, flat.show[n + 1], half(turnAt(n + 1), flat.over)];
      if (shot.turns && f < shot.over / 2) [from, to, k, a, b] = [before.flat.show.at(-1), flat.show[0], half(0, shot.over), before.flat, flat];
      else if (next?.turns && f > shot.length - next.over / 2) [from, to, k, a, b] = [flat.show.at(-1), next.flat.show[0], half(shot.length, next.over), flat, next.flat];
      const [x, y, w, h] = a.box.map((v, i) => mix(v, b.box[i], k));
      const drawn = shot.turns || !flat.draw ? 1 : ease((f + (shot.cut === 'swell' ? shot.over * 0.5 : 0)) / flat.draw);
      pen.beginPath(); pen.rect(x, y, w, h); pen.clip();
      pen.translate(x, y);
      OKGeometry.paint(pen, OKGeometry.frame(to, { width: w, height: h, ...b.more, drawn, weight: mix(a.weight, b.weight, k) * unit, t: when(to, b), ...(from ? { from, fromT: when(from, a), mix: k } : {}) }), colors);
      pen.restore();
    }
    function beside(shot) {
      const [wide, high] = built[shot.form].extent().map((e) => 2 * e * unit), all = rooms(shot);
      if (all.length === 1) return [0.5, 0.5, 1];
      const [best] = all
        .map(([a, b, c, d]) => [(a + c) / 2 / W, (b + d) / 2 / H, max(0.2, min(1, (0.96 * (c - a)) / wide, (0.96 * (d - b)) / high))])
        .sort((p, q) => q[2] - p[2]);
      return best;
    }
    // Words that would land on each other while both are up go one under the other, in the order written.
    function stack(said, box) {
      const up = (it) => [it.home.start + it.from, it.until === undefined ? shots[it.home.index + (it.shots ?? 1) - 1].end : it.home.start + it.until];
      for (let j = 1; j < said.length; j++) for (let i = 0; i < j; i++) {
        const [a, b] = [box(said[i].el), box(said[j].el)], [u, v] = [up(said[i]), up(said[j])];
        if (a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top || u[1] <= v[0] || v[1] <= u[0]) continue;
        const [from] = said[i].place.split(' ');
        if (said[j].place !== said[i].place) said[j] = said[j].again(said[i].place);
        const move = (it, by) => { it.shift += by; it.el.style.transform = `translateY(${it.shift}px)`; };
        const gap = max(said[i].px, said[j].px) * 0.12 + 6 * unit, [A, B] = [said[i].el.offsetHeight + gap, said[j].el.offsetHeight + gap];
        const above = said.slice(0, j).filter((it) => it.place === said[i].place);
        if (from === 'top') move(said[j], above.reduce((sum, it) => sum + it.el.offsetHeight + gap, 0));
        else if (from === 'bottom') above.forEach((it) => move(it, -B));
        else { above.forEach((it) => move(it, -B / 2)); move(said[j], A / 2); }
        break;
      }
    }
    const trackAt = (shot, frame) => {
      const f = frame - shot.start, k = shot.curve(f / shot.length);
      let now = Object.fromEntries(Object.entries(shot.track).map(([key, [a, b]]) => [key, key === 'far' ? a * (b / a) ** k : key === 'zoom' ? shot.room * a * (b / a) ** k : mix(a, b, k)]));
      for (const { at, over, curve, to } of shot.moves) if (f > at) now = blend(now, { ...now, ...to, ...(to.zoom ? { zoom: to.zoom * shot.room } : {}) }, curve(min(1, (f - at) / over)));
      if (shot.drift) { const d = EASES.drift(f / shot.length); now.yaw += shot.drift[0] * d; now.zoom *= shot.drift[1] ** d; }
      return now;
    };
    const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, key === 'zoom' || key === 'far' ? a[key] * (b[key] / a[key]) ** k : mix(a[key], b[key], k)]));

    // What a filmed screen shows at a frame, and how the frame looks at it: across, down and scale on the stage.
    function screenAt(shot, frame) {
      const { plate, from, speed, look, same } = shot.screen, f = frame - shot.start, [w, h] = plate.size;
      const n = min(plate.frames.length - 1, max(0, round((from + (f / FPS) * speed) * plate.fps)));
      const box = (name) => plate.boxes[name].findLast(([at]) => at <= n)?.slice(1) ?? plate.boxes[name][0].slice(1);
      const out = min(W, H) * 0.075, fits = ([a, b, c, d], bw, bh) => min((c - a) / bw, (d - b) / bh);
      const room = shot.screen.bleed ? [0, 0, W, H] : rooms(shot, out).sort((p, q) => fits(q, w, h) - fits(p, w, h))[0], [a, b, c, d] = room;
      const view = ({ on, fill }) => {
        if (on === 'all' && shot.screen.bleed) { const s = max(W / w, H / h); return { s, x: (W - w * s) / 2, y: (H - h * s) / 2 }; }
        if (on === 'all') { const s = fits(room, w, h); return { s, x: (a + c) / 2 - (w / 2) * s, y: (b + d) / 2 - (h / 2) * s }; }
        const [x, y, bw, bh] = box(on), s = min(1.5 * plate.scale, (fill * (c - a)) / bw, (0.8 * (d - b)) / bh);
        // Towards the middle, but never so far that the page's edge comes in past the margin.
        const keep = (to, p, q, long) => (long * s >= q - p ? max(q - long * s, min(p, to)) : (p + q - long * s) / 2);
        return { s, x: keep((a + c) / 2 - (x + bw / 2) * s, a, c, w), y: keep((b + d) / 2 - (y + bh / 2) * s, b, d, h) };
      };
      let now = view(look[0]);
      for (const l of look.slice(1)) {
        const k = ease((f - l.at) / l.over);
        if (k <= 0) continue;
        const to = view(l), s = now.s * (to.s / now.s) ** k;
        // Scale and place move as one, about the point that stays put, so the way in is a straight line.
        const e = abs(to.s - now.s) < 1e-4 ? k : (s - now.s) / (to.s - now.s);
        now = { s, x: mix(now.x, to.x, e), y: mix(now.y, to.y, e) };
      }
      const push = 1 + 0.02 * ((f + (same ? shot.start - shot.before.start : 0)) / (3 * FPS)), [cx, cy] = shot.screen.bleed ? [W / 2, H / 2] : [(a + c) / 2, (b + d) / 2]; // it never quite stops
      now = { s: now.s * push, x: cx + (now.x - cx) * push, y: cy + (now.y - cy) * push };
      if (!same && !shot.screen.bleed && shot.cut) now.y += (1 - land(f / (ROLL * 1.3))) * (H - now.y); // comes up from below, once the ground has changed
      const point = plate.pointer[n], tap = plate.taps.findLast((t) => t.at <= n);
      return { ...now, n, image: plate.frames[n], names: () => Object.fromEntries(Object.keys(plate.boxes).map((name) => { const [x, y, bw, bh] = box(name); return [name, [now.x + (x + bw / 2) * now.s, now.y + (y + bh / 2) * now.s]]; })),
        point: point && shot.screen.pointer ? { x: now.x + point[0] * now.s, y: now.y + point[1] * now.s, r: 13 * unit * (point[2] ? 0.72 : 1), since: tap ? (n - tap.at) / plate.fps : 9 } : null };
    }

    // Every dot of a shot, in pixels on the stage: [x, y, radius, tone].
    function seen(shot, frame, camera, swellBy = 1) {
      const f = frame - shot.start;
      if (shot.form === 'stop') {
        const { x, y, r } = shot.stop ?? { x: W / 2, y: H / 2, r: unit * 9 };
        return Array.from({ length: count }, (_, i) => { const [out, turn] = [r * 0.8 * sqrt((i + 0.5) / count), i * 2.399963]; return [x + out * cos(turn), y + out * sin(turn), r * 0.2, shot.stopTone ?? 0]; });
      }
      const of = built[shot.form], k = of.fit * unit * camera.zoom;
      const [cx, cy, limit] = [camera.px * W, camera.py * H, 0.16 * min(W, H)];
      return of.view(frame, { yaw: camera.yaw, pitch: camera.pitch, roll: camera.roll, at: [camera.x, camera.y, camera.z], eye: camera.far }, { k: clamp(f / shot.length), f, beat: f / beat, frame })
        .map(([x, y, d, r, tone]) => {
          const clear = camera.far - d, lens = camera.far / max(24, clear);
          const passing = clamp((clear - 24) / 90); // a dot about to go past the lens gets out of the way
          return [cx + x * lens * k, cy + y * lens * k, r > 0 && passing > 0 ? min(limit, max(0.5 * unit, r * lens * k)) * passing * swellBy : 0, tone, undefined, undefined, d];
        });
    }

    // Where a place in a shot's scene is on the stage, and how many pixels one of its units is there. For a shot's own marks.
    const plainScene = OKDots.form({ fit: false, parts: [OKDots.solids.cloud({ points: [[0, 0, 0]] })] }, 1);
    const spotter = (shot, camera) => {
      const of = shot.form && shot.form !== 'stop' ? built[shot.form] : plainScene, k = of.fit * unit * camera.zoom;
      return (x, y, z = 0) => {
        const [X, Y, d] = of.spot([x, y, z], now, { yaw: camera.yaw, pitch: camera.pitch, roll: camera.roll, at: [camera.x, camera.y, camera.z], eye: camera.far }), lens = camera.far / max(24, camera.far - d);
        return { x: camera.px * W + X * lens * k, y: camera.py * H + Y * lens * k, scale: lens * k * of.grow };
      };
    };

    // Words.
    const block = (word, shot) => {
      const el = make('p', 'ok-say');
      el.dataset.size = word.size;
      if (word.tone) el.dataset.tone = word.tone;
      const [v, h] = word.place.split(' ');
      Object.assign(el.style, { textAlign: h, [v === 'bottom' ? 'bottom' : 'top']: v === 'middle' ? '50%' : `${word[v]}px`, [h === 'right' ? 'right' : 'left']: h === 'center' ? '50%' : `${word.edge}px` });
      const middle = [h === 'center' ? '-50%' : '0', v === 'middle' ? '-50%' : '0'];
      if (middle.some((m) => m !== '0')) el.style.translate = middle.join(' ');
      if (word.logo) { // a picture of a name: as tall as the words would be
        const line = make('span', 'ok-say__line'), roll = make('span', 'ok-say__roll'), body = make('span'), from = logos[word.logo];
        const img = make('img', '', { src: from.src, alt: word.say });
        Object.assign(img.style, { display: 'block', height: '1em', width: `${(from.naturalWidth || 1) / (from.naturalHeight || 1)}em` });
        roll.append(img, body);
        line.append(roll);
        el.append(line);
        shot.el.append(el);
        return { ...word, el, lines: [{ roll, line, body, text: '', alt: word.say }] };
      }
      const all = word.say.split('|');
      const lines = all.map((text, n) => {
        const line = make('span', 'ok-say__line'), roll = make('span', 'ok-say__roll');
        const [first, rest] = text.split('*');
        const part = { roll, texts: [] };
        if (rest !== undefined && word.swap) {
          const slot = make('span', 'ok-say__slot');
          const longest = word.swap.reduce((a, b) => (b.length > a.length ? b : a));
          part.swap = word.swap.map((w) => make('span', '', { textContent: w }));
          slot.append(make('i', '', { textContent: longest }), ...part.swap);
          roll.append(first, slot);
        } else {
          const [body, stop] = n === all.length - 1 && text.endsWith('.') ? [text.slice(0, -1), '.'] : [text, ''];
          part.text = body;
          part.body = make('span', '', { textContent: count_(word, body, 1) });
          roll.append(part.body);
          if (stop) roll.append((part.stop = make('span', '', { textContent: '.' })));
        }
        line.append(roll);
        el.append(line);
        part.line = line;
        return part;
      });
      shot.el.append(el);
      return { ...word, el, lines };
    };
    const count_ = (word, text, k) => { if (!word.count) return text; const n = round(mix(word.count[0], word.count[1], k)); return text.replace('#', word.show ? word.show(n) : n.toLocaleString('en')); };

    function layout() {
      [W, H] = bare ? [innerWidth, innerHeight] : size;
      tall = H > W;
      unit = min(W / 900, H / 840);
      Object.assign(stage.style, { width: W + 'px', height: H + 'px' });
      const room = innerHeight - (bare ? 0 : 64), fit = bare ? 1 : min(innerWidth / W, room / H);
      stage.style.transform = bare ? 'none' : `translate(${(innerWidth - W * fit) / 2}px, ${(room - H * fit) / 2}px) scale(${fit})`;
      const edge = round(min(W, H) * 0.06), clear = safe ?? (H / W > 1.7 ? { top: 0.1, bottom: 0.17 } : {}); // a phone puts its own buttons over the top and the foot of a film
      const [top, bottom] = [clear.top, clear.bottom].map((share) => max(edge, round((share || 0) * H))), whole = sqrt(W * H) / 100, base = stage.getBoundingClientRect();
      const box = (el) => { const r = el.getBoundingClientRect(); return { left: (r.left - base.left) / fit, right: (r.right - base.left) / fit, top: (r.top - base.top) / fit, bottom: (r.bottom - base.top) / fit }; };
      for (const shot of shots) {
        shot.version = shot.versions[tall ? 1 : 0];
        shot.el.querySelectorAll('.ok-say').forEach((el) => el.remove());
        const staying = shots.slice(0, shot.index).flatMap((from) => from.versions[tall ? 1 : 0].words.filter((w) => from.index + (w.shots ?? 1) > shot.index).map((w) => ({ ...w, from: w.from, home: from })));
        const said = [...staying, ...shot.version.words.map((w) => ({ ...w, home: shot }))].map((word) => {
          const beside = word.home.form && word.home.form !== 'stop' && !word.home.tall?.words;
          const set = (word) => {
            const it = block({ ...word, edge, top, bottom }, shot), size = (px) => { it.px = px; it.el.style.fontSize = px + 'px'; };
            size(SIZES[word.size] * whole * (word.scale ?? 1));
            const [wide, high] = [it.el.offsetWidth, it.el.offsetHeight], fits = min((W - 2 * edge) / wide, (H - top - bottom) / high);
            if (fits < 1 || word.size === 'fill') size(it.px * min(fits, word.size === 'fill' ? (H * 0.8) / high : fits) * 0.995);
            return Object.assign(it, { shift: 0, again: (place) => { it.el.remove(); return set({ ...word, place }); } });
          };
          // A tall frame has no room at the side of a picture, so words from the middle go under it.
          return set(tall && beside ? { ...word, place: word.place.replace('middle', 'bottom') } : word);
        });
        stack(said, box);
        shot.said = said.map((it) => {
          if (it.place.endsWith('left') && !it.logo) for (const part of it.lines) OK.hang(part.line);
          for (const part of it.lines) {
            const b = box(part.roll), pad = it.px * 0.04;
            part.box = { left: it.place.endsWith('left') ? edge : b.left, right: b.right, top: b.top + pad, bottom: b.bottom - pad };
          }
          const last = it.lines.at(-1);
          if (last.stop) {
            // Where the round full stop sits: the middle of the one the typeface draws.
            const mark = last.stop.appendChild(make('i', '', { style: 'display: inline-block; width: 0; height: 0' }));
            const [b, m, css] = [box(last.stop), box(mark), getComputedStyle(it.el)];
            mark.remove();
            const pen = (layout.pen ??= document.createElement('canvas').getContext('2d'));
            pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
            const t = pen.measureText('.');
            it.dot = { x: b.left + (t.actualBoundingBoxRight - t.actualBoundingBoxLeft) / 2, y: m.bottom - (t.actualBoundingBoxAscent - t.actualBoundingBoxDescent) / 2, r: (max(t.actualBoundingBoxRight + t.actualBoundingBoxLeft, t.actualBoundingBoxAscent) / 2) * 1.12 };
          }
          return it;
        });
        const ends = shot.said.find((it) => it.dot);
        shot.stop = ends?.dot;
        if (shot.flat) shot.flat.box = roomFor(shot);
        shot.takesStop = shot.form === 'stop' ? ends?.lines.at(-1).stop : undefined;
        shot.canvas.width = shot.canvas.height = 0;
        const css = getComputedStyle(shot.el);
        shot.ink = css.color;
        shot.lit = make('i');
        shot.el.append(shot.lit);
        shot.lit.style.color = 'var(--film-tint)';
        shot.accent = getComputedStyle(shot.lit).color;
        if (shot.ground === 'accent' && !(shot.tint ?? tint)) { // on the accent, what is lit is whichever plain colour is furthest from the ink
          const of = (role) => { shot.lit.style.color = `var(${role})`; return getComputedStyle(shot.lit).color; }, bright = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).reduce((a, b) => a + Number(b), 0);
          const far = (c) => abs(bright(c) - bright(shot.ink));
          shot.accent = [of('--ok-background-primary'), of('--ok-background-inverse-primary')].sort((a, b) => far(b) - far(a))[0];
          shot.el.style.setProperty('--film-tint', shot.accent);
        }
        shot.lit.remove();
        shot.groundColor = css.backgroundColor;
        if (shot.floors) lay(shot);
      }
      aim();
      // Which dot goes where in each morph, settled once from the two pictures at the cut.
      for (const shot of shots) {
        if (shot.cut !== 'morph' || shot.turns) continue;
        const both = [shot.before, shot].map((s) => seen(s, shot.start, blend(trackAt(shot.before, shot.start), trackAt(shot, shot.start), 0.5)));
        shot.partner = [];
        if (shot.form === shot.before.form && shot.form !== 'stop') { both[0].forEach((_, i) => (shot.partner[i] = i)); continue; } // the same thing goes on being itself
        // Parts that share a name go to each other, each dot to the same place in it. What is left over fills in the rest.
        const names = [shot.before, shot].map((s) => built[s.form]?.names ?? []), taken = new Set();
        for (const name of new Set(names[0])) {
          if (!name || !names[1].includes(name)) continue;
          const [a, b] = both.map((points, side) => within(points, names[side].flatMap((of, i) => (of === name ? [i] : []))));
          const n = min(a.length, b.length);
          for (let i = 0; i < n; i++) { const to = b[floor(((i + 0.5) * b.length) / n)]; shot.partner[a[floor(((i + 0.5) * a.length) / n)]] = to; taken.add(to); }
        }
        const [a, b] = both.map((points) => along(points, W, H)), left = b.filter((to) => !taken.has(to));
        a.filter((from) => shot.partner[from] === undefined).forEach((from, n) => (shot.partner[from] = left[n]));
      }
      for (const shot of shots) if (shot.cut === 'swell') shot.seed = seed(shot);
    }

    // The dot a swell grows from: the full stop if there is no form, else a large one near where it is asked for.
    function seed(shot) {
      const from = shot.before, at = shot.start - shot.over;
      if (from.screen?.pointer && from.screen.plate.pointer.length) return 'pointer';
      if (typeof shot.from === 'string') { if (!from.weights) throw new Error(`${shot.name}: from: '${shot.from}' is the name of something with weight in the shot before, and there is none. Give a place: from: [0.7, 0.4].`); const { pose, look } = frameOf(from, at), s = OKWeight.spot(pose, shot.from, look); if (!s) throw new Error(`${shot.name}: nothing in ${from.name} is called ${shot.from}.`); return [s.x, s.y, s.r]; } // as large as the thing is, so that it becomes the ground
      if (from.weights && shot.from) return [shot.from[0] * W, shot.from[1] * H, 0];
      if (from.form === 'stop' || (!from.form && from.stop)) return 'stop';
      if (!from.form) return null;
      const [ax, ay] = shot.from ?? [0.5, 0.5];
      let [best, score] = [null, -1];
      picture(from, at).dots.forEach(([x, y, r, tone], i) => {
        if (x < 0 || y < 0 || x > W || y > H) return;
        const s = r * (1 + 2 * tone) * exp(-(((x / W - ax) / 0.18) ** 2) - ((y / H - ay) / 0.18) ** 2);
        if (s > score) [best, score] = [i, s];
      });
      return best;
    }

    // Words at a frame, as how far each line is from rest: 1 is below, 0 is reading, -1 has gone over the top.
    function reading(shot, frame, how) {
      return shot.said.map((it) => {
        const f = frame - it.home.start, last = shots[it.home.index + (it.shots ?? 1) - 1], { next } = last;
        const n = it.lines.length;
        const leaves = next && (next.cut === 'morph' || next.cut === 'through');
        // Words that stay up belong to whichever shot is on, so that they are never drawn twice.
        const elsewhere = it.shots > 1 && (how === 'under' || how === 'over');
        const out = it.until !== undefined ? it.until - (it.by === 'cut' ? 0 : LEAVE + STAGGER * (n - 1)) : (leaves ? last.end - it.home.start - LEAVE - STAGGER * (n - 1) : Infinity); // `out` is when they have gone
        const lines = it.lines.map((part, i) => {
          const come = it.by === 'cut' ? (f >= it.from ? 1 : 0) : land((f - it.from - STAGGER * i) / ROLL);
          const go = it.by === 'cut' ? (f >= out ? 1 : 0) : lift((f - out - STAGGER * i) / LEAVE);
          const said = {};
          if (part.swap) {
            const every = (it.every ?? 2) * beat, at = min(part.swap.length - 1, max(0, floor((f - it.from) / every)));
            const turn = at ? land((f - it.from - at * every) / ROLL) : 1;
            said.slot = part.swap.map((_, j) => (j === at ? 1 - turn : j === at - 1 ? -turn : j < at ? -1 : 1));
            said.text = part.roll.firstChild.textContent + part.swap[at].textContent;
          } else {
            const time = it.count ? (it.pace === 'even' ? clamp : land)((f - it.from) / ((it.for ?? min(3, (it.home.length / beat) * 0.5)) * beat)) : 1;
            said.body = count_(it, part.text, time > 0.9995 ? 1 : time);
            said.text = part.alt ?? said.body + (part.stop ? '.' : '');
          }
          return { ...said, away: elsewhere ? 1 : go > 0 ? -go : 1 - come, box: part.box };
        });
        return { it, lines, text: lines.map((l) => l.text).join(' '), shown: min(...lines.map((l) => 1 - abs(l.away))) };
      });
    }

    // Dots give way to words that are there to be read.
    function giveWay(dots, said) {
      const boxes = said.flatMap(({ it, lines }) => lines.map((l) => ({ ...l.box, pad: max(it.px * 0.22, 14 * unit), here: clamp(1.6 * (1 - abs(l.away))) }))).filter((b) => b.here > 0);
      if (!boxes.length) return dots;
      return dots.map((p) => {
        let r = p[2];
        for (const b of boxes) {
          const away = hypot(max(b.left - p[0], 0, p[0] - b.right), max(b.top - p[1], 0, p[1] - b.bottom)) - p[2];
          if (away < b.pad) r *= 1 - b.here * (1 - clamp(away / b.pad) ** 2);
        }
        return r === p[2] ? p : [p[0], p[1], r, ...p.slice(3)];
      });
    }

    // What a shot looks like by itself at a frame, before any cut.
    function picture(shot, frame) {
      const camera = trackAt(shot, frame);
      return { camera, dots: shot.form ? seen(shot, frame, camera) : [] };
    }

    // The whole frame, from its number, with where each dot was a moment earlier: that is what makes a streak.
    function at(frame) {
      const now = moment(frame, frame);
      if (shutter) {
        const then = moment(frame - shutter, frame), limit = max(W, H) * 0.35;
        for (const set of ['dots', 'leaving']) now[set].forEach((p, i) => {
          const [x, y, r] = then[set][i];
          if (r > 0 && p[2] > 0 && hypot(p[0] - x, p[1] - y) < limit) [p[4], p[5]] = [x, y];
        });
      }
      return now;
    }
    // `frame` says where things are. `whole` says which shots and cuts are on, so that two moments either side of a cut match.
    function moment(frame, whole) {
      const shot = shots.find((s) => whole < s.end) ?? shots.at(-1);
      const { next } = shot;
      const out = { frame, shot, camera: trackAt(shot, frame), dots: [], leaving: [], swell: null, under: null };
      const joins = [shot, next].find((s) => s?.cut === 'morph' && !s.turns && abs(whole - s.start) < s.over / 2);
      const rush = [shot, next].find((s) => s?.cut === 'through' && whole >= s.start - s.over && whole < s.start + s.over / 2);
      if (joins) {
        const [a, b] = [joins.before, joins], k = (frame - joins.start) / joins.over + 0.5;
        out.camera = blend(trackAt(a, frame), trackAt(b, frame), ease(k));
        const [from, to] = [seen(a, frame, out.camera), seen(b, frame, out.camera)];
        const bow = 26 * unit;
        out.dots = from.map(([x, y, r, t, , , d], i) => {
          const [X, Y, R, T, , , D] = to[joins.partner[i]];
          const e = ease(k * 1.45 - 0.45 * ((i * 0.618034) % 1)), arc = sin(PI * e) * bow * clamp(hypot(X - x, Y - y) / (110 * unit));
          return [mix(x, X, e) + arc * sin(y * 0.006 + 1), mix(y, Y, e) + arc * cos(x * 0.006), mix(r, R, e), mix(t, T, e), undefined, undefined, mix(d ?? D ?? 0, D ?? d ?? 0, e)];
        });
        out.under = joins === next ? null : joins.before;
        out.over = joins === next ? next : null;
      } else if (rush) {
        const [a, b] = [rush.before, rush], k = (frame - rush.start + rush.over) / (rush.over * 1.5);
        const [near, far] = [trackAt(a, frame), trackAt(b, frame)];
        out.leaving = a.form ? seen(a, frame, { ...near, zoom: near.zoom * exp(lift(k) * log(9)) }, 1 - ease((k - 0.55) / 0.45)) : [];
        out.dots = b.form ? seen(b, frame, { ...far, zoom: far.zoom * mix(0.3, 1, land((k - 0.3) / 0.7)) }, ease((k - 0.3) / 0.5)) : [];
        out.over = rush === next ? next : null;
        out.under = rush === next ? null : rush.before;
      } else if (shot.form) out.dots = seen(shot, frame, out.camera);
      if (next?.cut === 'swell' && frame === whole && frame >= next.start - next.over) {
        const k = (frame - next.start + next.over + 1) / next.over;
        const [x, y, r] = next.seed === 'pointer' ? (({ x, y, r }) => [x, y, r])(screenAt(shot, frame).point) : next.seed === 'stop' ? [shot.stop?.x ?? W / 2, shot.stop?.y ?? H / 2, shot.stop?.r ?? 0] : next.seed === null ? [W / 2, H / 2, 0] : Array.isArray(next.seed) ? next.seed : out.dots[next.seed];
        const whole = max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => hypot(a - x, b - y))) * 1.02;
        out.swell = { x, y, r: r + (whole - r) * clamp(k) ** 3, shot: next, picture: picture(next, frame) };
      }
      return out;
    }

    // Puts a frame on the stage.
    function paint(shot, sets, camera) {
      const { canvas } = shot;
      if (canvas.width !== W || canvas.height !== H) [canvas.width, canvas.height] = [W, H];
      const pen = (shot.pen ??= canvas.getContext('2d'));
      pen.clearRect(0, 0, W, H);
      const info = camera && (shot.draw || shot.behind || shot.flat) && { frame: now, f: now - shot.start, k: clamp((now - shot.start) / shot.length), beat: (now - shot.start) / beat, w: W, h: H, unit, ink: shot.ink, tint: shot.accent, ground: shot.groundColor, tall, at: spotter(shot, camera) };
      const own = (how) => { if (!info || !shot[how]) return; pen.save(); shot[how](pen, info); pen.restore(); };
      if (camera && shot.flat) drawFlat(shot, pen, now);
      if (camera && shot.floors) walk(shot, pen, now);
      if (camera && shot.weights) fall(shot, pen, now);
      own('behind');
      for (const dots of sets) if (dots.length) OKDots.stamp(pen, dots.filter(([x, y, r]) => x > -r && y > -r && x < W + r && y < H + r), 1, 0, 0, shot.ink, shot.accent);
      if (shot.screen) pointer(shot, pen);
      own('draw');
    }
    // The pointer is a dot, like everything else. A tap makes it smaller and sends out one ring.
    function pointer(shot, pen) {
      const { point } = screenAt(shot, now);
      if (!point) return;
      const { x, y, r, since } = point, color = shot.screen.pointer === 'ink' ? shot.ink : shot.accent;
      const circle = (radius) => { pen.beginPath(); pen.arc(x, y, radius, 0, 2 * PI); };
      if (since < 0.5) { const k = land(since / 0.5); pen.globalAlpha = 1 - k; pen.strokeStyle = color; pen.lineWidth = 2.5 * unit; circle(r + 34 * unit * k); pen.stroke(); pen.globalAlpha = 1; }
      pen.fillStyle = shot.groundColor; circle(r + 3 * unit); pen.fill();
      pen.fillStyle = color; circle(r); pen.fill();
    }
    // Puts the right picture of a filmed screen in place. Gives a promise while the picture loads.
    function stand(shot, frame) {
      const { el, img, folder, plate } = shot.screen, { s, x, y, image } = screenAt(shot, frame);
      el.style.transform = `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) scale(${s.toFixed(5)})`;
      el.style.setProperty('--hair', `${1.5 * unit / s}px`);
      if (img.dataset.image === String(image)) return undefined;
      img.dataset.image = image;
      const src = (n) => `${folder}${String(n).padStart(4, '0')}.jpg`;
      img.src = src(image);
      for (const n of [1, 2, 3, 4]) if (image + n < plate.images) new Image().src = src(image + n);
      return img.decode().catch(() => { if (img.dataset.image === String(image)) throw new Error(`Could not load ${img.src}`); });
    }
    function show(shot, frame) {
      const { img, focus = [0.5, 0.5], zoom = [1, 1.08] } = shot.media;
      if (!img.complete || !img.naturalWidth) return img.decode().then(() => show(shot, frame));
      const [a, b] = list(zoom).length > 1 ? zoom : [list(zoom)[0], list(zoom)[0]], k = clamp((frame - shot.start) / shot.length);
      const s = max(W / img.naturalWidth, H / img.naturalHeight) * mix(a, b, k), [w, h] = [img.naturalWidth * s, img.naturalHeight * s];
      Object.assign(img.style, { width: w + 'px', height: h + 'px', transform: `translate(${-(w - W) * focus[0]}px, ${-(h - H) * focus[1]}px)` });
      return undefined;
    }
    function write(said) {
      for (const { it, lines } of said) lines.forEach((l, i) => {
        const part = it.lines[i];
        const tip = (el, away) => { el.style.transformOrigin = away > 0 ? 'left bottom' : 'left top'; el.style.transform = away ? `translateY(${(away * 118).toFixed(3)}%) rotateX(${(away * -50).toFixed(3)}deg)` : 'none'; el.style.visibility = abs(away) >= 1 ? 'hidden' : 'inherit'; };
        tip(part.roll, l.away);
        if (l.slot) part.swap.forEach((el, j) => tip(el, l.slot[j]));
        else if (part.body.textContent !== l.body) part.body.textContent = l.body;
      });
    }
    let [now, shown] = [0, null];
    function draw(frame) {
      now = frame;
      const next = at(frame), waits = [];
      const on = new Map([[next.shot, 'on']]);
      if (next.under) on.set(next.under, 'under');
      if (next.over) on.set(next.over, 'over');
      if (next.swell) on.set(next.swell.shot, 'swell');
      const said = new Map([...on].map(([shot, how]) => [shot, reading(shot, frame, how)]));
      const all = [...on].filter(([, how]) => how !== 'swell').flatMap(([shot]) => said.get(shot));
      if (next.swell) next.swell.picture.dots = giveWay(next.swell.picture.dots, said.get(next.swell.shot));
      if (next.shot.form !== 'stop') { next.dots = giveWay(next.dots, all); next.leaving = giveWay(next.leaving, all); }
      for (const shot of shots) {
        const how = on.get(shot);
        if (!how) { if (shot.el.dataset.on) { delete shot.el.dataset.on; shot.canvas.width = shot.canvas.height = 0; } continue; }
        shot.el.dataset.on = how;
        shot.el.style.zIndex = how === 'under' ? 0 : how === 'on' ? 1 : 2;
        // The one on top of a morph has no ground of its own, so whichever is lower supplies it.
        shot.el.style.background = how === 'over' || (how === 'on' && next.under) ? 'none' : '';
        shot.el.style.clipPath = how === 'swell' ? `circle(${next.swell.r.toFixed(2)}px at ${next.swell.x.toFixed(2)}px ${next.swell.y.toFixed(2)}px)` : '';
        write(said.get(shot));
        if (shot.takesStop) shot.takesStop.style.visibility = 'hidden';
        if (how === 'swell') paint(shot, [next.swell.picture.dots], next.swell.picture.camera);
        else if (how === 'on') paint(shot, [next.leaving, next.dots], next.camera);
        else paint(shot, []);
        const wait = shot.floors && !shot.floor.live() ? shot.floor.ready.then(() => { if (now === frame && shot.el.dataset.on) return draw(frame); }) : shot.screen ? stand(shot, frame) : shot.media ? show(shot, frame) : undefined;
        if (wait) waits.push(wait);
      }
      next.said = said;
      shown = next;
      return waits.length ? Promise.all(waits) : undefined;
    }

    // What is tapped and typed on a filmed screen can be heard.
    const touched = (screen, start, end) => !screen?.heard ? [] : [['tap', screen.plate.taps.map((t) => t.at), 0.7], ['tick', screen.plate.keys, 0.4]]
      .flatMap(([play, times, level]) => times.map((at) => ({ play, level, at: start + round((at / screen.plate.fps - screen.from) / screen.speed * FPS) }))).filter((cue) => cue.at >= start && cue.at < end);
    const score = {
      fps: FPS, beat, frames, sound,
      shots: shots.map((shot) => [shot, shot]).map(([{ name, start, end, cut, over, energy, ground, form, flat, media, heard, screen, versions, draw, behind }, shot]) => ({ name, own: Boolean(draw || behind || shot.floors || shot.weights), type: !form && !flat && !shot.floors && !shot.weights && !screen && !media && versions[0].words.some((w) => w.size === 'fill' || w.size === 'xl'), flat: flat?.show.join(', ') ?? null, start, end, cut, over, energy, ground, form: form ?? null, cues: [...heard.map((cue) => ({ ...cue, at: start + cue.at })), ...touched(screen, start, end), ...knocks(shot), ...landings(shot)] })),
      words: shots.flatMap((shot) => shot.versions[size[1] > size[0] ? 1 : 0].words.map((w) => ({ at: shot.start + w.from, lines: w.say.split('|').length, size: w.size, count: Boolean(w.count), for: w.for ?? min(3, (shot.length / beat) * 0.5) }))),
    };

    // The player, for looking at the film while it is being made.
    const bar = make('div', 'ok-film-controls');
    bar.innerHTML = '<button class="ok-link" type="button">Play</button><input class="ok-range" type="range" min="0" value="0" aria-label="Frame"><output class="ok-paragraph-s ok-numeric" aria-live="off"></output><div class="ok-film-ticks" aria-hidden="true"></div>';
    const [play, scrub, readout, ticks] = bar.children;
    scrub.max = frames - 1;
    for (const { start } of shots.slice(1)) ticks.append(Object.assign(make('i'), { style: `left: ${(start / (frames - 1)) * 100}%` }));
    document.body.append(bar);
    const track = audio && Object.assign(new Audio(audio), { preload: 'auto' });
    const tell = () => { scrub.value = now; readout.textContent = `${shown.shot.name}, ${now}`; };
    let running = 0;
    function halt() { cancelAnimationFrame(running); running = 0; track?.pause(); play.textContent = 'Play'; }
    function run() {
      const [from, began] = [now >= frames - 1 ? 0 : now, performance.now()];
      play.textContent = 'Pause';
      if (track) { track.currentTime = from / FPS; track.play().catch(() => {}); }
      running = requestAnimationFrame(function step(time) {
        const next = track && !track.paused ? floor(track.currentTime * FPS) : from + floor((max(0, time - began) / 1000) * FPS);
        if (next >= frames) return void (draw(frames - 1), tell(), halt());
        if (next !== now) { draw(next); tell(); }
        running = requestAnimationFrame(step);
      });
    }
    play.addEventListener('click', () => (running ? halt() : run()));
    scrub.addEventListener('input', () => { halt(); draw(Number(scrub.value)); tell(); });
    addEventListener('keydown', (e) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (e.target === scrub || e.target.closest?.('button')) return;
      if (e.key === ' ') { e.preventDefault(); running ? halt() : run(); }
      if (by) { halt(); draw(min(frames - 1, max(0, now + by * (e.shiftKey ? 10 : 1)))); tell(); }
    });

    const settle = () => { layout(); draw(now); tell(); };
    addEventListener('resize', settle);
    for (const logo of Object.values(logos)) Object.assign(logo, { onload: settle, onerror() { throw new Error(`Could not load ${logo.src}`); } });
    settle();

    const study = {
      fps: FPS,
      frames,
      size,
      score,
      picture: report,
      seek(frame) { halt(); const wait = draw(min(frames - 1, max(0, round(frame)))); tell(); return wait; },
      bare() { bare = true; bar.hidden = true; bar.style.display = 'none'; settle(); },
    };
    globalThis.okStudy = study;
    return { shots, frames, beat, score, draw, stage, picture: report };

    // The frame on the stage, in numbers, for checking.
    function report() {
        const { camera, dots, leaving, swell, shot, said } = shown;
        const words = [...said].flatMap(([, all]) => all).filter((w) => w.shown > 0).map(({ it, lines, text, shown: here }) => ({
          text, say: it.say, home: it.home.index, shown: here, size: it.size, px: it.px,
          left: min(...lines.map((l) => l.box.left)), right: max(...lines.map((l) => l.box.right)), top: min(...lines.map((l) => l.box.top)), bottom: max(...lines.map((l) => l.box.bottom)), lines: lines.map((l) => l.box), under: covered(shot, lines, it),
        }));
        const panels = (shot.floors && shot.floor?.says()) || [];
        // What still moves, where it can be seen.
        const falling = []; if (shot.weights) { const { pose, look } = frameOf(shot, now); for (const p of pose) if (p.moves && !falling.includes(p.name)) { const s = OKWeight.spot([p], p.name, look), r = hypot(p.w ?? 0, p.h ?? 0) ? s.r * 2 : s.r; if (s.x > -r && s.x < W + r && s.y > -r && s.y < H + r) falling.push(p.name); } }
        return { frame: now, shot: shot.name, panels, falling, media: Boolean(shot.media), flat: shot.flat && { show: shot.flat.show[min(shot.flat.show.length - 1, max(0, floor((now - shot.start) / shot.flat.every)))], moves: shot.flat.kind === 'geometry' && shot.flat.loop > 0, box: shot.flat.box }, ground: getComputedStyle(shot.el).getPropertyValue('--film-ground').trim(), camera, dots, leaving, words, swell: swell && { x: swell.x, y: swell.y, r: swell.r }, stop: shot.stop,
          screen: shot.screen && (({ s, x, y, image, point, names }) => ({ image, scale: s, box: { x, y, w: shot.screen.plate.size[0] * s, h: shot.screen.plate.size[1] * s }, point, sees: names() }))(screenAt(shot, now)) };
    }
  }

  OK.film = film;
})();
