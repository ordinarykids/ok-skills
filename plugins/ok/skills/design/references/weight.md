# Weight

Flat things that fall, roll, knock into each other and come to rest: discs, slabs, letters, a cup, a balance. The world is seen from the side, and it is still pure ink on a ground. A physics engine (Planck, which is Box2D) works out every movement, so nothing has to be animated, and it is the same every time.

## Weight, or the floor

| | Weight | The floor, `floor.md` |
| --- | --- | --- |
| Seen | From the side, with a ground line at the foot | From above, as a printed page |
| Good for | Falling, piling up, tipping, balancing, pouring, being thrown | Opening, turning over, what lies underneath |
| Costs | 224 KB, any computer | 5 MB, and a graphics chip |

**It earns its place when the subject has amounts, or when one thing sets off another:** what is heavier, what piles up, what tips the balance, what is let go, what knocks over the next. Only have things fall if their weight says something. One table to a view, and nothing else in that view is the expressive moment.

## Put it in

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs weight <dir>
```

For a page, a film or a Next.js app that is already there. It adds `ok.weight.js` to the kit, and its script to every page and film in that folder. In a Next.js app the `Weight` part fetches it when it is needed.

## A scene

A scene is a function that is given the table, puts things on it, and says what happens later. The same one works in a film and on a page.

```js
const drop = (t) => {
  t.line(-20, 1, 40, 1);                                          // the ground: from x, y to x, y
  t.disc({ name: 'bean', r: 1.2, x: 5, y: 8, kind: 'half' });     // x and y are its middle
  t.at(2, () => t.slab({ name: 'box', w: 3, h: 2, x: 11, y: t.height + 2, turn: 0.2 }));
};
```

**Units.** The table is 16 wide and 0, 0 is its bottom left. On a frame 16 by 9 it is 9 high. On a phone it is 9 wide. Use `t.width`, `t.height` and `t.tall` for places that should follow the frame, and start what falls at `t.height + 2`, out of sight. The ground is always at the foot of the frame, so put the line at 0.5 to 1.5.

**Time.** `t.at(2, …)` is seconds on a page, and **beats in a film**. `t.after(1, …)` counts from now. `t.when('ball hits page', …)` and `t.when('ball lands', …)` wait until that happens, once: that is how one thing sets off another.

| Put on the table | |
| --- | --- |
| `t.disc({ r })` | `kind`: `full`, `open`, `half`, `ring`, `nested`, `ruled`. All but `full` and `ring` show that they turn. |
| `t.slab({ w, h })` | `kind`: `full`, `open`, `half`, `ruled`. `text: 'Rye'` makes it a label, with the words cut out of it |
| `t.letters('Heavy', { x, y, size })` | Each letter is a thing of its own, set as it would be printed. `x` is its left edge, `y` the line it stands on, `size` in units. Gives a list. `weight: 700` for bolder type |
| `t.solid({ pieces: [[[0, 0], [2, 0], [0, 2]]] })` | Any shape, made of convex pieces with up to 12 corners each, round its own 0, 0 |
| `t.line(x1, y1, x2, y2)` | Something to lie on. `hidden: true` is there and not drawn. `line.gone()` takes it away, and what lay on it falls |
| `t.tray(1)` | A ground line at that height, with a hidden wall at each side, so that nothing rolls away |
| `t.shelf(x, y, length)` | A shelf on a hinge, `hinge: 'right'` for the other end. `shelf.open()` lets go of what lies on it, `shelf.close()` |

| On any thing | |
| --- | --- |
| `name` | What a film's words and sounds call it. Give the ones that matter a name of their own |
| `tone` | `ink`, or `tint` for the one accent. `ground` for something cut out of what it lies on |
| `turn`, `vx`, `vy`, `spin` | How it starts: its angle in radians, how fast it goes in units a second, how fast it turns |
| `density` | 1. A thing of 3 pushes a thing of 1 away. Large things are heavy already |
| `friction`, `bounce` | 0.6 and 0.12. Keep `bounce` under 0.3, or it looks like rubber |
| `calm` | How soon it stops turning, 0.05. 1 to 3 for something hung or pinned, and then it slows the swing as well |
| `level: true` | It never turns: a plate on a pair of scales, a lift |
| `fixed: true` | It hangs there until `t.free(thing)` |
| `ghost: true` | It is seen, and touches nothing: a post behind a balance. Fix it or pin it, or it falls through the ground |
| `bullet: true` | For one fast thing that must not pass through another. Not for many |
| `draw: (pen, thing, { ink, ground, tint, face }) => …` | Your own flat drawing for it, round 0, 0, in units, with y going up |

| Later on | |
| --- | --- |
| `t.free(thing)`, `t.free(list)` | Lets go of what was fixed. A list from `letters` can go all at once, or one by one |
| `t.pin(thing, x, y, { limit, spring, to })` | Holds it by one point, so that it can only turn there. `limit` is how far, in radians. `spring` pulls it back to how it was, 20 for a small thing and 600 for a beam with a load, and its `calm` keeps that from swinging. `to: beam` hangs it from another thing. `stiff` makes it hard to turn. `pin.gone()` lets go |
| `t.push(thing, { vx, vy, spin })`, `t.take(thing)` | Sets it going. Takes it away |
| `thing.tone = 'tint'`, `thing.text = '12'` | How it looks may change at any time |
| `t.watch.push((t) => …)` | Looks at every step, until it gives back `true` |
| `OKWeight.chance(7)` | A function that gives numbers from 0 to 1, the same every time. Never `Math.random` |

## Scenes to start from

```js
// A pour. Many small things, one after another, over two seconds.
const pour = (t) => { const by = OKWeight.chance(3); t.tray(1); for (let i = 0; i < 80; i++) t.at(i * 0.025, () => t.disc({ r: 0.2 + by() * 0.15, x: t.width / 2 + by() - 0.5, y: t.height + 1, kind: 'full' })); };

// A cup, open at the top, that holds what falls into it. Fixed, or free to be tipped over.
const cup = (t) => { const [w, h, d] = [4, 5, 0.3], bar = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]; t.line(-20, 1, 40, 1); t.solid({ name: 'cup', x: 8, y: 1, fixed: true, pieces: [bar(-w / 2, 0, w / 2, d), bar(-w / 2, 0, -w / 2 + d, h), bar(w / 2 - d, 0, w / 2, h)] }); for (let i = 0; i < 20; i++) t.at(i * 0.08, () => t.disc({ r: 0.4, x: 8 + (i % 3) * 0.4 - 0.4, y: t.height + 1 })); };

// A balance. Pinned a little above its middle, it comes back to level by itself. Whatever is heavier goes down.
const balance = (t) => { const beam = t.slab({ name: 'beam', w: 12, h: 0.3, x: 8, y: 4, calm: 2, friction: 1 }); t.pin(beam, 8, 4.5, { limit: 0.25 }); t.at(1, () => t.slab({ name: 'loaf', w: 2, h: 1.4, x: 4, y: t.height + 1 })); t.at(3, () => t.slab({ name: 'stone', w: 1.4, h: 1.4, x: 12, y: t.height + 1, density: 3 })); };

// A shop's scales. Each plate stands on an end of the beam and stays level. A spring brings the beam back when both weigh the same. A weaker one can tell a smaller difference.
const scales = (t) => {
  const [x, y, half, wide] = [t.width / 2, 2.4, t.width * 0.3, t.width * 0.14], bar = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
  t.line(-20, 1, 40, 1); t.slab({ name: 'post', w: 0.4, h: y - 1, x, y: (y + 1) / 2, fixed: true, ghost: true });
  const beam = t.slab({ name: 'beam', w: half * 2 + 0.24, h: 0.24, x, y, calm: 3, ghost: true }); t.pin(beam, x, y, { limit: 0.15, spring: 400 });
  for (const [name, side] of [['left', -1], ['right', 1]]) t.pin(t.solid({ name, level: true, x: x + side * half, y, friction: 1, pieces: [bar(-0.12, -0.12, 0.12, 1.4), bar(-wide, 1.4, wide, 1.64)] }), x + side * half, y, { to: beam });
  t.at(1, () => t.disc({ name: 'bean', r: 0.6, x: x - half, y: t.height + 1, tone: 'tint' }));
  t.at(4, () => t.slab({ name: 'packet', w: 2, h: 3, x: x + half, y: t.height + 2 }));
};

// Knocked over. The one that knocks is heavy, fast and low on bounce. It hits high, and what it hits grips the ground.
const knock = (t) => { t.line(-20, 1, 40, 1); t.slab({ name: 'page', w: 3, h: 6, x: 7.4, y: 4, density: 0.5, friction: 1.2 }); t.disc({ name: 'ring', kind: 'ring', r: 1.2, x: -3.6, y: 5, vx: 20, vy: 6, spin: -9, density: 2.5, bullet: true }); };

// A row that goes down one after another.
const row = (t) => { t.line(-20, 1, 40, 1); for (let i = 0; i < 8; i++) t.slab({ name: `page ${i + 1}`, w: 0.4, h: 3.4, x: 2.8 + i * 1.3, y: 2.7, friction: 0.4 }); t.at(1, () => t.disc({ name: 'ball', r: 0.7, x: 0, y: 5, vx: 9 })); };

// A word that holds, and then does not.
const word = (t) => { t.line(-20, 1, 40, 1); const all = t.letters('Let go', { x: 1, y: 4.5, size: 4, fixed: true }); all.forEach((letter, i) => t.at(1 + i * 0.25, () => t.free(letter))); };
```

## In a film

```js
{ beats: 8, cut: 'hard', weight: knock, words: [{ say: 'A page.', place: 'top left', in: 0, out: 'ring hits page', by: 'cut' }, { say: 'A deck.', place: 'top left', in: 'page lands', by: 'cut' }] }
{ beats: 6, weight: { scene: pour, view: (beat) => ({ x: 8, y: 4.5, zoom: 1 + beat / 12 }), loud: 0.6 } }
```

`weight` is the scene, or `{ scene, … }`:

| | |
| --- | --- |
| `view` | What is in the middle of the frame, and how near: `{ x, y, zoom }`, or a function of the beat that gives that. Everything the frame shows is in units, so a move follows a thing exactly |
| `across` | How many units wide the frame is: 16, and 9 in an upright film |
| `from` | How many beats the scene has been going when the shot starts. One scene can run on through several shots, while the words, the view or the ground change |
| `sound: false`, `loud`, `most` | Every landing is heard by itself, harder ones louder. `loud: 0.5` softens them, `most` is how many are heard, 24 |

- **Words and sounds can wait for a moment.** `in`, `out` and a sound's `at` take a beat, or `'page lands'` (its hardest landing on something that does not move), or `'ring hits page'` (when they first meet). When the scene changes, the words still fall on it.
- **One thing can become the ground.** The next shot has `cut: 'swell', from: 'ball'`, and grows from where the ball is, as large as it is.
- **Nobody sees a `hard` cut on the same thing in the same place.** To go on with a scene, give the next shot the same one, and `from`: the beats of the shots it has run through. For another scene, start it with the ball where the last one ended.
- **Let it come to rest.** A heap needs three to five seconds. `review.mjs` says so if the film ends before it does, or if something lies on the words.
- For an upright film give it a table of its own: `tall: { weight: … }`, 9 across and 16 high. It takes the place of the wide one, view and all. Without it the wide one lies at the foot of the frame, small.

## On a page

```html
<section style="position: relative; min-height: 640px">
  <canvas id="heap" class="ok-weight ok-weight--fill" role="img" aria-label="What it shows, in a sentence"></canvas>
  <h1 class="ok-display-m" style="position: relative">Buy what you need</h1>
</section>
<script>OKWeight.mount(document.getElementById('heap'), { scene: pour, avoid: 'section h1' });</script>
```

`ok-weight` alone is 16 by 9, and 9 by 14 on a narrow page: `--wide` and `--tall` change that. With `ok-weight--fill` it lies behind the words of its section. In Next.js it is `<Weight scene={pour} avoid=".first h1" label="…" />`: `react.md`.

| `mount` | |
| --- | --- |
| `avoid` | A selector. Nothing can fall on these, or lie on them |
| `press: (thing, table) => …` | The things are for choosing from. Without it they can be picked up and thrown, unless `hand: false` |
| `ready: (table) => …`, `tick: (table) => …` | When there is a table, again after the page changes shape, and each time it is drawn |
| `across` | 16, and 9 under 760 pixels. A number, or a function of the width in pixels |

It gives back `{ table, again(), pause(), play(), destroy() }`, and it is also `canvas.okWeight`. `table.disc({ … })` drops one more at any time, and wakes it.

- **It stops by itself** when everything lies still, and it draws nothing until something wakes it. When what falls by itself goes on for more than five seconds, put a Pause beside it: `<button class="ok-link" data-ok-play="#heap">Pause</button>`.
- **A button that is held down must not move.** For a button that pours or drops as long as it is pressed, keep the lines above it the same height whatever they say, or it slides out from under the finger. Let a key hold it too, and a tap do it once.
- **What the hand can do, a button can do.** A canvas cannot be reached with a keyboard. Beside things to choose from, put the same choices as buttons, and beside things to throw, a button that drops one.
- **Let it weigh what is true.** Give each thing the `density` that makes it as heavy as what it stands for, `grams / area`, and the scales agree with the total beside them without being told to.
- **What it says is in the page as text as well.** The total, the choice, which one is heavier.
- With less motion asked for, everything is where it ends up, at once. Check it with `shot.mjs --reduced`.
- Up to 150 things on a page. Take the oldest away with `table.take(…)` when people can keep adding.

## Making it good

- **Few and large, or many and small.** One disc a third of the frame high, or eighty beans. Five middling balls look like a demonstration.
- **One falls first.** A pause. Then the rest.
- **One of them is the accent**, and it is the one the words are about.
- **Things keep their size** from shot to shot, and from the film to the page.
- A line under everything. Without a ground nothing has weight.
- Type on the page around it does not bounce. Letters may fall, once, where that is the point.

| Seen | Do this |
| --- | --- |
| It looks like a toy | Less `bounce`, fewer kinds, one accent. Make the things larger |
| It hits, and nothing falls over | Hit it higher up. More `density` on what hits, more `friction` and less `density` on what is hit |
| Something passes through something else | `bullet: true` on the fast one, or on up to 70 small ones that fall into a thin jar |
| Something heavy hops when it lands on a plate | `t.when('packet hits plate', () => t.push(packet, { vy: -5 }))`: it lands like a sack |
| It lies just off level, or rocks | `level: true` on what stands on the plate |
| A round thing rolls out of the picture | `t.tray(1)` in place of `t.line`, or less speed |
| A balance stays down on one side | It is pinned below its middle. Pin it above, `y` plus 0.3 to 0.6, or give the pin a `spring` |
| A balance is slow to make up its mind | More `spring`. If it swings to and fro, more `calm` |
| `"page lands" does not happen before the end` | Give the shot more beats, or start the fall sooner |
