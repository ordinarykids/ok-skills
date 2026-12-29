# Shots

A film is one call, `OK.film({ … })`, with a list of shots counted in beats. Every frame is worked out from its number, so a film can be scrubbed, reviewed and rendered and always comes out the same. Use no clocks, no `Math.random`, and nothing remembered from the frame before. `OKDots.scatter(seed, n, w, h)` gives `n` places that are the same every time.

```js
OK.film({
  beat: 18,               // frames in a beat: 15 is 120 a minute, 18 is 100, 20 is 90, 24 is 75. For a supplied track it may be 14.6
  size: [1920, 1080],     // the shape it is made for
  sound: { key: 'D', mood: 'minor' },
  shots: [
    { name: 'flat', beats: 5, geometry: 'rule', words: { say: 'Four in|the morning.', place: 'top left' } },
    { name: 'it rises', beats: 8, geometry: { show: ['wave', 'relief'], every: 4, weight: 3 } },
    { name: 'the line', beats: 3, words: { say: 'Bread at six.', size: 'fill', place: 'middle left', by: 'cut' } },
    { name: 'the end', beats: 5, ground: 'inverse', geometry: 'arches', words: [{ say: 'Early' }, { say: 'A bakery', size: 's', place: 'bottom right' }] },
  ],
});
```

30 seconds is 50 beats of 18, or 60 of 15.

## A shot

| Key | |
| --- | --- |
| `name`, `beats` | What it is, and how long |
| `geometry`, `mark` | A flat drawing, or several in turn. Below |
| `floor` | Panels that open, turn over and fall. Below |
| `weight` | Things that fall, roll and knock into each other. Below |
| `form` | A scene of dots, by name. `'stop'` gathers every dot into the full stop of the words |
| `camera` | For a scene of dots or your own marks. Below |
| `cut` | How it arrives: `morph`, `swell`, `through`, `hard`. Left out, it is a swell when the ground changes, a morph when both sides have geometry or both have a form, and hard otherwise |
| `over` | How many beats the cut takes, before the shot starts. 1 to 2 |
| `ground` | `plain`, `inverse` or `accent`. It stays until another shot changes it |
| `words` | Below |
| `screen`, `media` | A filmed page, a clip or a photograph: `screens.md` |
| `sound`, `energy` | `sound.md` |
| `tint` | Another colour for what is lit, in this shot or on the whole film. On an `accent` ground it is already the plain colour that shows best |
| `draw(pen, info)`, `behind(pen, info)` | Your own marks on the canvas, over the dots or under them. Below |
| `tall: { camera, words }`, `wide: { … }` | What is different when the frame is upright, or on its side |

## Flat drawings

```js
{ beats: 6, geometry: 'lens' }
{ beats: 9, geometry: { show: ['rings', 'shift', 'whirl'], every: 3, weight: 3 } }
{ beats: 6, mark: { show: ['nave', 'fold', 'tide', 'weir'], every: 1 } }
```

The names, and how to choose, are in `${CLAUDE_PLUGIN_ROOT}/skills/design/references/geometry.md`. Load `ok.geometry.js` and `ok.marks.js` before `ok.film.js`, as the starter does.

| Key | |
| --- | --- |
| `show` | One name, or a list that takes turns |
| `every`, `over` | Beats each one is up, 2, and beats a turn takes, 1. Marks change at once, on the beat |
| `weight` | The line, as it would be on a frame 900 across. 2 when left out, 3 to 5 to be read on a phone |
| `draw` | Beats it takes to draw itself after a cut, 1.5. 0 to be there at once, as the film's first drawing is |
| `loop` | Beats for one whole turn of its own movement, 24. Less is faster, 0 holds it still |
| `across` | How many tiles |
| `box` | Where it goes, in parts of the frame: `[left, top, width, height]`. Left out, it takes the largest space the words leave. Fields of lines and tiles run off the edges, and shapes, buildings and marks stand clear of them |

- **Turning one into another is the best cut there is.** Lines go to lines, tiles to tiles and solids to solids, piece by piece. Between kinds, one is drawn away before the next is drawn.
- Change `weight` between shots, too: fine, then heavy.
- Marks on the beat are a drum roll. Four to eight, then stop on one, or on a word.
- It shares the frame with one line of words at the most. Give the largest line of the film a frame of its own.

## A floor

```js
{ beats: 8, cut: 'hard', floor: {
  parts: [{ name: 'ask', at: [0, 0, 6, 9], front: 'Is this|mold?', back: { say: 'Fixed.', on: 'ink' } }, { name: 'doors', at: [6, 0, 10, 9], split: [5, 3], lid: true, under: ['cross', { post: 'R' }, 'balls'] }],
  plan: [{ at: 0.5, open: 'doors', for: 3, each: 0.13 }, { at: 5, turn: 'ask' }] } }
```

Run `new.mjs floor <folder>` once. `parts`, prints, `under` and `plan` are in `${CLAUDE_PLUGIN_ROOT}/skills/design/references/floor.md`. Here **the times in `plan` are beats of the shot**: `at`, `for`, `each` and `over`. It is worked out from the frame like everything else, and each knock is heard.

- **Cut between floors with `hard`, on the same panels.** End one shot with a print on the back, and start the next with that print on the front. Nobody sees the cut, and the panels can now do something else.
- A turn takes about two beats to come to rest. Give a line on a panel its reading time after that. `review.mjs` counts how long each lies flat, and says when the film ends on one that is still turning.
- `size` on a print is in hundredths of a cell, and a frame is 16 cells wide.
- `tall: { floor: { grid: [9, 16], parts: […] } }` lays it out again for a phone. Use the same names, and one `plan` does for both.
- A shot is a floor, or a drawing, or dots. `words` can go on top, though words on the panels are better.
- A film with a floor plays from its folder, and uses the graphics chip to render.

## Things with weight

```js
const bean = (t) => { t.line(-20, 1, 40, 1); t.disc({ name: 'bean', kind: 'half', r: 1.4, x: 11, y: t.height + 2 }); };
{ beats: 5, weight: bean, words: { say: 'One.', place: 'top left', in: 'bean lands', by: 'cut' } },
{ beats: 5, cut: 'swell', from: 'bean', ground: 'inverse', words: { say: 'Then all of it.', size: 'fill', place: 'middle left', in: 1, by: 'cut' } },
```

Run `new.mjs weight <folder>` once. How to write a scene, seven to start from, and `view`, `from`, `loud` and `across` are in `${CLAUDE_PLUGIN_ROOT}/skills/design/references/weight.md`. **The times in a scene are beats of the shot.** A physics engine works out the whole shot beforehand, so it scrubs and renders like any other, and each landing is heard.

- `in`, `out` and a sound's `at` can be a moment instead of a beat: `'bean lands'`, `'ring hits page'`.
- `from: 'bean'` grows the next ground out of that thing.
- Let everything come to rest before the film ends, and keep it off the words. `review.mjs` checks both.
- `tall: { weight: … }` is a table of its own for a phone, 9 across.

## Type as the picture

A film needs shots with no drawing at all. `size: 'fill'` with `by: 'cut'` puts one line across the whole frame on the beat, as large as its width and height allow. `swap` turns one word over and over in the same place, `count` runs a number, and `shots: 3` holds a line while the drawings change under it. Three words cut one after another, each filling the frame, is a sequence.

## Cuts

- **morph** between flat drawings: described above. Between scenes of dots: every dot travels to its place in the next form. For *this is really that*. Line the two things up, so that what carries over stays put: the lit window of one shot should sit where the lamp of the next will be, at the same size. **Parts with the same `name` on both sides turn into each other**: call one tine of a fork and one leg of a chair both `post-1`, and the tine becomes the leg, whatever else is going on. Without names, two crowded pictures pass through a cloud.
- **swell**: one dot grows until it is the new ground. For the turn, and for a change of colour. `from: [0.7, 0.4]` picks the dot, as a part of the frame. After a filmed screen it grows from the pointer, so make the last thing in that shot a tap.
- **through**: the camera goes in through a point and comes out in the next scene. For *inside*.
- **hard**: nothing carries. Once or twice in a film, on a strong beat, for a jolt. A filmed page comes up from below.

**The same form on both sides of a morph** goes on being itself: each dot stays the same dot. So one scene can run through several shots while the camera, the words and the ground change. Drive it with `frame`, the frame of the film, and it never starts again.

A film uses two or three kinds of cut. Changing the ground two to four times in 30 seconds is plenty.

## Scenes of dots

For things that are many, or deep, or moving through space: water, traffic, a crowd seen from above, an orbit, a voice. Set `forms: { … }` on the film, and `dots`: 4,608 when left out, 6,144 for a wide scene, up to 12,000. Every line and cloud has to fit inside it.

Everything in `${CLAUDE_PLUGIN_ROOT}/skills/design/references/forms.md` works here. Read its solids and `hold`. Film adds:

- **`move` knows where it is in the shot**: `move: ([x, y, z, weight], t, i, { name, n, part, f, k, beat, frame })`. `f` is the frame of the shot, `beat` is `f` in beats, `k` runs from 0 to 1, `frame` is the frame of the film. `n` is which dot of its solid this is, so for a cloud it is the place in your list: keep anything else you know about each point in lists beside it. (`i` counts through the whole form.) Give back `[x, y, z]`, `[x, y, z, weight]`, or `[x, y, z, weight, tone]`. Weight 0 hides a dot. `f` runs below 0 and past the end during cuts, so hold values with `min` and `max`.
- **`name`** on any solid, so that `move` can tell them apart.
- **`tone`** on any solid, or from `move`: 0 is ink, 1 is the accent. This is how one thing in a scene is lit. Light one thing at a time.
- **`line({ path, closed, gap })`**: a single line of dots, `gap` apart. **`cloud({ points, gap })`**: a dot at each place you list, every one of them. Use a cloud for anything that has to be exact: windows, letters on a sign, a crowd, stars. They take the dots they need first, and the other solids share the rest, by size.
- **How large a dot is.** On a line or a cloud it follows `gap`: about half of it across, and more on the near side of a deep form. `size: 12` on any solid sets it outright, 12 units across, nearer or further with the camera. `weight` multiplies either.
- **`fit: false`** on the form makes a **scene**: it keeps its own size and place, square on, with 0, 0 in the middle. At `zoom` 1 a frame on its side is 1,493 units across and 840 down, an upright one is 900 by 1,600, and a square is 900 by 900. Use a scene for a street, a room, hills, and whenever two shots have to line up.

```js
street: {
  fit: false,
  parts: [
    cloud({ name: 'windows', points: windows, gap: 14, tone: (s, u, n) => (n === OURS ? 1 : 0) }),
    line({ name: 'kerb', path: [[-1600, 260, 0], [1600, 260, 0]] }),
    ball({ name: 'moon', radius: 60, at: [420, -300, -400] }),
  ],
  move: ([x, y, z, w], t, i, { name, n, beat }) => {
    if (name === 'windows') return [x, y, z, w * (beat > order[n] * 4 ? 1 : 0.25)];   // they go out one by one
    if (name === 'moon') return [x - 30 * beat, y - 12 * beat, z, w];
    return [x, y, z, w];
  },
},
```

What makes a scene read:

- **One subject, large.** It takes up half the frame's height or more. Beside it, one thing that gives scale.
- **Depth.** Something near, something far, and a camera that moves between them. A flat scene seen square on is a diagram.
- **Things keep their weight.** They speed up and slow down: `k * k * (3 - 2 * k)` for something moved, `k ** 3` for something let go, `1 - (1 - k) ** 3` for something landing. Nothing bounces.
- **Everything alive is moving a little.** Breath, water, leaves, sway: `sin(f / 14)` with a small size. A shot that holds perfectly still should mean something.
- **Solid shapes are packed clouds**: many points, closer together than the dots are wide. Set `size` to twice the space between them.
- **What is near is in front.** Lit dots and ink dots cover each other by their depth, so give the lit thing a `z` in front of what it should be seen over. Very close to the lens, leave a clear gap between them as well.

## Camera

`camera: { place: [0.5, 0.42], zoom: [1, 1.2], yaw: [-20, 10], pitch: -8, roll: 0, x: 0, y: 0, z: 0, far: 1100, ease: 'drift' }`

- One value holds. A pair (for `place`, a pair of places, `[[0.5, 0.4], [0.3, 0.5]]`) moves from the first to the second across the shot. What is left out carries on from the shot before, through a morph.
- `place` is where the middle of the form sits in the frame, and is worked out from the words when you leave it out. `x`, `y`, `z` is the point in the scene it looks at. Moving `zoom` and `yaw` together is the most useful move there is. `far` is the lens: 700 is wide and dramatic, 2000 is flat.
- `ease`: `drift` (never quite stops), `soft` (starts and stops), `land`, `lift`, `even`, `still`.
- **More than one move in a shot** is a list. The first is where it begins; each later one leaves at a beat and says only what changes. It keeps drifting a little under them.

  ```js
  camera: [
    { zoom: 3, x: 120, y: -40 },
    { at: 3, over: 2, zoom: 1, x: 0, y: 0 },            // on beat 3, back out, over 2 beats
    { at: 7, over: 1, yaw: 30, ease: 'land' },
  ]
  ```
- To put a thing off centre, move `place`. `x` and `y` move the camera instead, and near things lean away from it. In a pull back of more than about five times, hold `x` and `y` and move `place`, or the subject swings out of the frame on the way.
- Keep the direction from one shot to the next: if it was moving left, go on moving left.

## Words

A string, or `{ say, place, size, in, out, … }`, or a list of them. `|` starts a new line. A line that ends in a full stop feels finished.

| Key | |
| --- | --- |
| `place` | `top`, `middle` or `bottom`, then `left`, `center` or `right`. `bottom left` when left out |
| `size` | `xl` for the line, `l` for most, `m` for a time or a place, `s` and `xs` for the small print of the end card. They scale with the frame, and shrink to fit, up to about 90 letters on a line |
| `in`, `out` | In beats of the shot. `out` is when they have gone. Left out, they stay until the cut |
| `shots: 3` | They stay up across three shots, while the picture changes under them |
| `swap: ['Vienna.', 'Berlin.'], every: 3` | One changing word, where `*` is in `say` |
| `count: [0, 612], for: 3` | A number that counts, where `#` is in `say`. `show: (n) => …` writes it, as a time or an amount. `pace: 'even'` for a clock |
| `tone` | `quiet` or `tint` |
| `by: 'cut'` | Appear at once, without rolling |
| `logo: 'logo.svg'` | A supplied logo in place of the words, as tall as they would be, in its own colours. `say` is the name in it. For the end card |

Dots make way for words by themselves. Give the words the empty part of the frame anyway. In an upright frame, words in the middle go under the picture.

In a frame for a phone (1080×1920), words keep out of the top tenth and the bottom sixth, where an app puts its own buttons. `safe` on the film takes your own, as parts of the height: `{ top: 0.14, bottom: 0.35 }` for a paid ad on Reels or Stories, whose buttons reach higher, and `{ top: 0, bottom: 0 }` for a lobby screen or a shop window. Nothing that matters in a picture belongs there either.

Time to read: 0.4 seconds, and 0.3 for each word. `review.mjs` checks it.

## Your own marks

For the few things none of this can do: a word used as a window, a measurement drawn on a picture, a shape of the subject's own. `behind(pen, info)` paints under the dots, `draw(pen, info)` over them. `pen` is a canvas pen. `info` has `f`, `k`, `beat`, `frame`, the frame's `w` and `h`, the colours `ink`, `tint` and `ground`, `tall`, and `at(x, y, z)`: where that place in the scene is now, for this camera, as `{ x, y, scale }`, with `scale` pixels to a unit there.

```js
behind: (pen, { at, ground, ink }) => {        // a solid disc, so that the dots behind it are hidden
  const { x, y, scale } = at(0, 120);
  pen.fillStyle = ink;
  pen.beginPath(); pen.arc(x, y, 90 * scale, 0, Math.PI * 2); pen.fill();
},
```

**One drawing through the whole film.** Write it once as a function of its own number, outside the film, and call it from every shot, so that a cut never moves it:

```js
const sea = (pen, { w, h, ink }, level) => { pen.fillStyle = ink; pen.fillRect(0, h * (1 - level), w, h); };
// { beats: 6, draw: (pen, info) => sea(pen, info, 0.9 - 0.8 * info.k) }, then { beats: 4, cut: 'hard', draw: (pen, info) => sea(pen, info, 0.1), words: 'The sea|is out.' }
```

The cuts are `hard`, and nobody sees them. `sound: { cuts: false }` on the film keeps them from being heard.

**Words that change colour where a drawing covers them** (black on white, white on black): `<style>.ok-say { color: #fff; mix-blend-mode: difference }</style>` in a film that is pure black and white.

It is for flat shapes and exact lines in the colours of the film. Text on a drawing uses `pen.font` with the look's own typeface.

## Another shape

Render at any size and it is laid out again. Then look at the sheet. In an upright frame, pictures move above the words, and a wide scene usually needs `tall: { camera: { zoom, x } }` to come closer to its subject. Do not shrink a wide scene to fit: choose the part that matters.
