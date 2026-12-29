# Dots in space

A crowd of dots that turns in depth and pours from one shape into another. It belongs to **film** and to **motion studies**, for scale, crowds, terrain, water, orbits and measurements: things that are many, or moving, or too large to see. On pages, use flat geometry instead (`geometry.md`), and use dots only as a pattern.

Build abstract bodies: fields, waves, rings, spheres, clouds, waveforms. A person, a tool, a cup or a house made of dots looks like a toy, so photograph it, show the real screen, or find what it does and draw that.

One set of 4,608 dots makes every form. You describe a body as a few solids. The kit spreads the dots evenly over them, makes near dots larger and far dots smaller, and fits the form to its frame, so sizes only have to be right relative to each other.

## The recipe

1. **Name what it does.** What is there a great many of, or what moves, in this subject? A voice rising and falling, a tide, traffic slowing, two orbits, a room filling up.
2. **Give it one body.** One sheet, ring, sphere, cloud or line, and one movement. Two at the most.
3. **Choose how it is held.** Something with depth is turned about 30 degrees and tipped slightly. A measurement, such as a waveform or a level, faces you (`hold: { yaw: 0, pitch: 0, swing: 0 }`), so its lengths stay true.
4. **Look at it alone, at full size, with the words covered.** Build it in the page itself and hide the rest for the picture:

   ```bash
   node ${CLAUDE_PLUGIN_ROOT}/system/tools/shot.mjs index.html --out shots --widths 1440 --do "document.querySelector('.words').style.visibility = 'hidden'" --do "field.show('swell')"
   ```

   Someone who has not read the brief should say what it is doing: rising, thinning, passing. If they could not, change `hold` first, then the movement, then the body.
5. **Tie it to what the person is doing** (below).

```html
<canvas id="form" data-ok-moment role="img" aria-label="A field that swells and passes" style="width: 100%; aspect-ratio: 23 / 20"></canvas>
<button class="ok-link" data-ok-play="#form">Pause</button>
```

```js
// After ok.dots.js, ok.forms.js and ok.motion.js, in that order, in <head>.
const { sheet, ring } = OKDots.solids, { sin } = Math;
const field = OK.form(document.querySelector('#form'), {
  forms: {
    start: 'open-dot',                       // a study by name, or your own:
    swell: {
      parts: [sheet({ width: 760, height: 420 })],
      hold: { yaw: 28, pitch: -58, swing: 10 },
      move: ([x, y, z], t) => [x, y, z + 46 * sin(x / 90 + t) + 22 * sin(y / 60 - t)],   // t goes round once in a loop
    },
  },
  show: 'swell',
});
```

## Solids

`x` goes right, `y` goes **down**, `z` comes towards you.

| Solid | Takes | Good for |
| --- | --- | --- |
| `lathe` | `profile: [[y, radius], …]` from top to bottom. `section: (angle, s) => factor`, `twist: turns` | Cups, bottles, bulbs, lamps, wheels, drill bits. Start and end at radius 0 to close it. |
| `tube` | `path: [[x, y, z], …]` or `(s) => [x, y, z]`, `radius` (a number or `(s) => n`), `flat`, `closed` | Handles, cables, frames, limbs, stems |
| `ring` | `radius`, `tube`, `from`, `to` in degrees (0 is right, 90 is down) | Handles, bands, jaws, wheels |
| `ribbon` | `path`, `width`, `across: [0, 0, 1]` | Tape, film, a road, a signature |
| `sheet` | `width`, `height`, `lift: (x, y) => z` | Pages, sails, fields, water |
| `disc` | `outer`, `inner`, `edge: (angle) => extra radius` | Records, plates, blades, coins, orbits |
| `ball` | `radius`, `squash` | Planets, fruit, beans, bulbs |
| `block` | `width`, `height`, `depth` | Books, phones, boxes, rooms |
| `line` | `path`, `closed`, `gap` | A single line of dots, `gap` apart (8 when left out): a wire, a route, a horizon |
| `cloud` | `points: [[x, y, z], …]`, `gap` | Dots exactly where you put them, every one: windows, stars, letters on a sign |

Every solid also takes `at: [x, y, z]`, `turn: [x, y, z]` in degrees, `spin: [x, y, z]` in whole turns each loop, `smooth: true` where there is a `path` or `profile` (a curve through a few points, so six points make a wave or a cup), `size` (how far across each dot is, in the form's own units; left out, it follows the space between them), `weight` (1 is normal; a number, or `(along, across, row, column) => n` to print marks on a surface), `back` `share` (more or fewer dots than its area earns; a `line` and a `cloud` have the dots they need instead), `tone` (0 is ink, 1 is the accent; a number, or a function like `weight`'s) and `name`, so that `move` can tell the parts apart.

`back` is how much of the far side shows through, from 1 to 0. Leave it at 1 for open, airy things: a ring, a cup, a coil. Set `back: 0` when the surface itself has something to read, such as craters, a label or bands, on a `ball`, `lathe`, `tube`, `ring` or `block`. A solid with `back: 0` shows its dots larger, so start its `weight` near 0.8.

A form also takes:

- `hold: { roll, yaw, pitch, swing, size }`, in degrees. Left out, they are 0, 28, −14 and 16. A negative `pitch` looks down on the thing. `swing` is how far it turns to each side, and 0 holds it still. `size` is 1 to fill the frame, less to be a smaller one of a set, more to run off the edge.
- `move: ([x, y, z, weight], t, i) => [x, y, z, weight]`, to bend every dot. `t` runs from 0 to 2π once a loop, so use it inside `sin` and `cos` with whole multiples and it closes. `i` is the dot's own number, for giving each one its own timing. A fourth argument, `{ name, part, n }`, says which solid the dot belongs to, and which dot of that solid it is.
- `fit: false`, to keep a wide scene at its own size, square on, with 0, 0 in the middle. Use it when two forms have to line up.
- `dots`, how many of the 4,608 to show. Fewer dots are drawn larger. **When the form is under 320px wide, use 1,000 to 1,800:** all of them at that size are a grey haze.

```js
wave: { // seen from the side: flat water, the back of the wave, the crest, the lip, the hollow, flat water
  parts: [ribbon({
    path: [[-470, 0, 0], [-330, 0, 0], [-215, -24, 0], [-130, -74, 0], [-62, -140, 0], [6, -176, 0], [66, -170, 0], [104, -134, 0], [106, -98, 0], [78, -112, 0], [44, -106, 0], [20, -70, 0], [26, -30, 0], [60, -6, 0], [150, 0, 0], [420, 0, 0]],
    smooth: true, width: 520,
  })],
  move: ([x, y, z], t) => [x - 0.35 * z, y * (1 - (z / 520) ** 2) + 7 * Math.sin(x / 40 + z / 60 - 2 * t) + 5 * Math.sin(x / 75 - z / 38 - t), z],
  hold: { yaw: 0, pitch: -16, swing: 0 },
},
planet: {
  parts: [ball({ radius: 150, spin: [0, 1, 0] }), disc({ outer: 290, inner: 205, turn: [78, 0, 0] })],
  hold: { roll: -18, yaw: 0, pitch: -6, swing: 8 },
},
book: {
  parts: [-1, 1].map((side) => sheet({
    width: 230, height: 320, at: [side * 115, 0, 0],
    lift: (x) => 46 * Math.sin(((side * x + 115) / 230) * Math.PI) ** 0.8,
    weight: (s, v, row) => (s > 0.12 && s < 0.88 && v > 0.12 && v < 0.88 && row % 5 < 2 ? 1.6 : 0.7), // lines of print
  })),
  hold: { roll: -10, yaw: 12, pitch: -44, swing: 14 },
},
```

Anything that drifts (steam, dust, rain, sparks) is a `sheet` with a `weight` of its own. `move` finds it by that weight, and gives each dot a life of its own by number:

```js
const DUST = OKDots.scatter(11, OKDots.COUNT, 1, 1); // the same every time
const STEAM = 0.34;
cup: {
  parts: [
    lathe({ profile: [[-60, 88], [10, 80], [56, 52], [70, 40]], smooth: true }),
    ring({ radius: 32, tube: 9, from: -100, to: 100, at: [90, -8, 0] }),
    disc({ outer: 80, turn: [90, 0, 0], at: [0, -48, 0], weight: 1.5 }), // the coffee
    sheet({ width: 100, height: 100, at: [0, -120, 0], weight: STEAM, share: 1.4 }),
  ],
  move: ([x, y, z, w], t, i) => {
    if (w !== STEAM) return [x, y, z, w];
    const [own, off] = DUST[i], up = (own + t / (2 * Math.PI)) % 1, wisp = (i % 3) - 1; // each rises once a loop
    return [wisp * 34 + 16 * Math.sin(up * 6 + wisp * 2 - t) * (0.3 + up) + (off - 0.5) * 30, -54 - up * 150, 0, STEAM * Math.sin(Math.PI * up)];
  },
  hold: { yaw: 0, pitch: -20, swing: 14 },
},
```

The studies, by name: `open-dot`, a hollow ring turning in depth, good for "anything" or "nothing chosen yet". `figure`, dots gathering into a face. `sheets`, two sheets rolling over each other. `passage`, all three in turn.

## Tie it to something

A form that only turns is decoration. Give it a reason to change:

| The person | The form |
| --- | --- |
| Points at, or tabs to, a choice in a row | Becomes that choice. `field.show('swell')` |
| Moves a slider, or sets several things that act on one form | Reads the settings inside `move`, then `field.seek(field.frame)` draws it again at once: light moving round a moon, a cup filling, a voice getting shorter. It goes on turning. |
| Steps between a few sizes or stages | Becomes the next. `field.show('three')` |
| Changes a setting, finishes a step | Becomes the next state |
| Scrolls | Drifts, with `data-ok="depth"` on its frame |

A row of choices is `.ok-picks`. The one word that matters can roll over with the form:

```html
<h1 class="ok-display-l" data-ok="roll"><span>Listen to</span> <span id="what">anything.</span></h1>
<div class="ok-picks" id="picks" data-ok="picks" role="group" aria-label="Choose a show" style="--count: 3">
  <button type="button" aria-pressed="true"><b>Anything</b><small>40 shows</small></button>
  <button type="button" aria-pressed="false"><b>Night trains</b><small>12 parts</small></button>
</div>
```

```js
picks.addEventListener('ok-pick', (e) => {
  field.show(names[e.detail.index]);
  OK.swap(what, words[e.detail.index]);   // a whole line of a headline, or a word at the end of one
});
```

Dots always travel from where they are. Someone who changes their mind halfway gets carried on, not started again. With reduced motion the form changes at once and holds still.

While something is being dragged, set the words directly and let them follow; `OK.swap` is for a change that happens once.

### What `OK.form` takes and gives back

`{ forms, show, playing: true, interactive: true, color, frame }`. `playing: false` holds it still until something calls `seek`, `show` or `play`, and then it needs no Pause button. `interactive: false` stops it leaning towards the pointer.

`show(name)`, `seek(frame)`, `play()`, `pause()`, `mix(a, b, k, frame)`, which stops the loop, and `frame`, `shown`, `playing`, `points` (`[x, y, radius]` from the middle of the canvas) and `scale` (pixels for each unit in `points`), to line type up with a part of the form.

All the forms of one field share one scale, set by the largest. A shorter version of a thing given as a second form is fitted to the frame and comes out the same size, so change the one form in `move`, or give the smaller one a smaller `hold.size`.

## Where it sits

It takes about half the view, with nothing over it and nothing behind it. Choose the one that suits the subject:

- **Beside** the words: a thing with a tall or round outline.
- **Below** them, the full width of the page: water, a road, a skyline of sound.
- **Above** a very short line, on a phone or a poster.
- **Running off one edge**, larger than the page: `hold.size` above 1, or a canvas wider than its column with `max-width: none` and the frame clipped. For when one part of the thing says enough.
- **Small, inside a working screen**: 200 to 320px high, beside the setting it explains, with fewer `dots`.

The canvas can be any shape. A tall form fills a narrow column and a wide one fills a short band, so give it the space the page has.

## For film and motion studies

`field.mix(from, to, k, frame)` draws one exact moment from numbers alone, so it can be stepped and rendered. It stops the loop, so on a page use it only for something that is stepped. `OKDots.ramp(frame, 60, 105)` goes from 0 to 1 between those two frames; `mix` does the easing. To loop, come back: `ramp(f, 50, 95) - ramp(f, 185, 230)`.

In `mix` the dots cross in an arc, which suits two different things. When one thing turns into another by stretching, opening or folding (a full stop that becomes a wave, a page that becomes a sail), keep neighbours together: use one `sheet`, and have `move` work out both places for each dot and go between them, driven by `t`:

```js
const F = (t / (2 * Math.PI)) * 240;                                   // the frame, inside move
const k = OKDots.ramp(F, 60, 110) - OKDots.ramp(F, 165, 205);          // out, and back
return a.map((n, c) => n + (b[c] - n) * k * k * (3 - 2 * k));          // a and b are its two places
```
