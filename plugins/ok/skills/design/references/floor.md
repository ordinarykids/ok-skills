# The floor

A page that is flat, and is also a floor. Panels lift, turn over and drop away. There is a shaft under them with things in it. It is a real three-dimensional scene with weight (Three.js draws it, Rapier drops things), and it is still pure ink on a ground: depth is lines ruled down a side, never a shade.

It looks like print until it moves. That is the point of it, so most of the page stays shut, most of the time.

## Choose the smallest one that does it

| | For | Costs |
| --- | --- | --- |
| **A flip** `data-ok="flip"` | One card with something on its back | Nothing |
| **A hatch** `data-ok="hatch"` | A small door in the page with words under it. A set of them opens one at a time | Nothing |
| **A floor** `OKFloor.mount` | The first view of a page: panels, holes, letters that stand up, things that spill | 5 MB, and a graphics chip |
| **`turn: 'flip'` or `'drop'`** in a deck | One or two changes, where the argument turns | 5 MB in the deck |
| **A `floor` shot** in a film | What carries the film, or its turn | Nothing for whoever watches |

One floor to a view. It is the expressive moment, so nothing else in that view has one.

**It earns its place when the subject has an underside:** what is behind, what is hidden, what comes due, before and after, question and answer, a set where one is different. When nothing is under it, use `geometry.md`.

## In a page

```html
<article class="ok-flip" data-ok="flip" style="min-height: 320px">
  <div class="ok-flip__side"><h3>Front</h3><button class="ok-link" type="button" data-flip>Turn it over</button></div>
  <div class="ok-flip__side ok-surface-inverse"><h3>Back</h3><button class="ok-link" type="button" data-flip>Turn it back</button></div>
</article>

<div data-hatches style="display: grid; grid-template-columns: repeat(3, 1fr)">
  <div class="ok-hatch" data-ok="hatch" style="aspect-ratio: 1.5"><button type="button">Roof</button><div class="ok-hatch__under">Laid in 2011. Good for five more years.</div></div>
</div>
```

Both sides of a flip stay in the page, and only the one that is up can be reached. A hatch closes with Escape or a second press. `data-open` starts one open, which shows people what the rest do: open one in every set. Put the name on the underside too, because the lid takes it away.

## A floor

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs floor <dir>
```

This puts `ok.floor.js` in the kit and its script in every page there. In a Next.js app it only adds the file, and the `Floor` part loads it when it is needed: `react.md`.

```html
<canvas id="floor" style="display: block; width: 100%; aspect-ratio: 16 / 9" role="img" aria-label="What it shows, in a sentence"></canvas>
<script>
  OKFloor.mount(document.getElementById('floor'), {
    colours: { ink: '#000', ground: '#fff', accent: '#e1140a', spot: '#e1140a' }, type: { face: 'Helvetica Neue, Helvetica, Arial, sans-serif' },
    parts: [
      { name: 'line', at: [0, 0, 11, 9], front: 'The house|keeps its|own record', back: { say: 'It looks|after itself', on: 'ink' } },
      { name: 'doors', at: [11, 0, 5, 9], split: [3, 5], lid: true, under: ['cross', { post: 'R', tall: 0.8 }, 'balls', { loose: 'round', balls: 6 }, { post: 'W', on: 'accent' }] },
    ],
    plan: [{ at: 1.2, open: 'doors', for: 2, each: 0.07 }, { at: 3, turn: 'line' }, { at: 8, turn: 'line' }],
    loop: 14,
  });
</script>
```

The grid is 16 by 9 cells, or `grid: [9, 14]`. **`parts`** lie edge to edge and may not overlap. `at` is `[left, top, width, height]` in cells, and halves are fine.

| On a part | |
| --- | --- |
| `name` | What `plan` calls it. Panels made by `split` answer to the same name, together |
| `split: [across, down]` | Cuts it into panels, and one print runs across all of them |
| `front`, `back` | What is printed on it. The back is there when it turns |
| `lid: true`, or `'top' 'right' 'bottom' 'left'` | It opens on that hinge. Without one it can turn, drop or lean |
| `round: true` | A round panel |
| `under` | What is in the hole, for a part with a `lid`. A list gives one to each panel of a split |
| `label` | Gives the part a button for the keyboard and for screen readers. Say what it does: "Open the roof". On a part with `split` it opens or turns all of the pieces. A pointer can press any panel, one at a time, unless `press: false` |

| A print | |
| --- | --- |
| `'one line\|another'` | Type as large as fits |
| `{ say, on, size, place, pad, type }` | `on` is `ground`, `ink`, `accent` or `spot`. `size` and `pad` are in hundredths of a cell, so `size: 74` is three quarters of a cell tall. `place: 'bottom left'`. `type: { weight: 700, tight: -0.05 }` |
| `{ draw: 'rings' }`, `{ mark: 'nave' }`, `{ image: 'room.jpg' }` | A drawing or a mark (load `ok.geometry.js` or `ok.marks.js` before it), or a supplied picture |
| `{ own: (pen, width, height, colours) => … }` | Anything flat, a hundred units to a cell |
| `{ say: 'Go on', loose: true }`, or `loose: 'on'` | Letters, all of them or the ones you name, that can `stand` up out of the floor |

| `under` | |
| --- | --- |
| `'balls'` | A handful, which jump out |
| `'round' 'square' 'three' 'cross' 'star' 'half' 'six' 'slab'` | A solid shape that is thrown up and falls back |
| `{ loose: 'round', balls: 6, on: 'accent' }` | Both, in a colour |
| `{ post: 'R', tall: 0.8, on: 'accent' }` | A letter or shape that rises on a column, and stays up until the lid shuts |

Everything but a `post` is thrown up and has fallen back within two seconds. Use posts where a hole stays open longer.

**`plan`** is a list of `{ at, <what>: '<part>' }`, in seconds. `for` is how long a lid stays open, 1.6 if left out, and `each` the time between the panels of one part. A turn is not undone by itself.

| | |
| --- | --- |
| `open` | A lid swings up, and what is under it comes out |
| `turn` | Over to the other side, about its middle. Again turns it back. `by: -1` goes the other way |
| `drop` | The panel falls down the shaft, and stays down |
| `burst` | A spring of balls comes up out of it. `count` says how many, 160 |
| `stand` | Its letters rise out of it, on columns |
| `lean: 1` | The view tips to one side, and `0` brings it back. Good for a hint |
| `rise: true` | A new page comes up from below and covers everything. `lift`, beside `parts`, is what is printed on it. `drop` every part first: through a few holes only a part of its words can be read |
| `loosen` | Its letters come free and roll |
| `close` | Everything goes back. `close: true` for all of it |

`from: 'left'`, `'right'`, `'top'`, `'bottom'` or `'middle'` says which panel of a split goes first, and `[x, y]` starts at a place, in cells. `seed` changes how things fall. `loop: 14` starts it again; leave a second or two of quiet at the end, with everything shut.

**Make a wide one and a tall one.** Type on a 16 by 9 floor cannot be read on a phone. Write a second set of `parts` on `grid: [9, 14]`, with the same names so that one `plan` does for both (unless it has a `from: [x, y]`, which is in cells). Put one canvas on the page, and start it again when the window changes:

```js
const narrow = matchMedia('(max-width: 760px)'), canvas = document.getElementById('floor');
const start = () => { canvas.okFloor?.destroy(); canvas.style.aspectRatio = narrow.matches ? '9 / 14' : '16 / 9'; OKFloor.mount(canvas, narrow.matches ? tall : wide); };
start(); narrow.addEventListener('change', start);
```

`mount` gives back what the page can drive: `canvas.okFloor.do({ turn: 'line' })`, `.press(name)`, `.pause()` and `.play()`, and it sends `ok-floor` when something is pressed. **A floor with a `loop` needs a Pause** in sight: `<button class="ok-link" data-ok-play="#floor">Pause</button>`. It rests when it is out of view, stops for reduced motion with everything flat, and draws nothing until it is ready. **What it says has to be in the page as text as well**, for anyone who cannot see it.

## Look at it moving

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/shot.mjs page.html --out shots --at 0,1.4,2.2,3.5,5,8
```

One sheet of what it looks like, that many seconds after the page opened. Choose the middle of a turn, the widest it opens, and the end, which is flat. `--do "document.getElementById('floor').okFloor.do({ open: 'doors' })"` shoots it a second later, as it answers.

## Making it good

- **Shut is the resting state.** Someone who arrives late sees a well-set page.
- **One thing first, then many.** A single knock, a pause, then the rest. The pause is what makes them look.
- **One red thing under the whole floor.** It is the one that matters.
- **Big panels carry words, small ones carry surprises.** Fewer than four words to a panel.
- **Turning is reading.** Leave two seconds after a line has come round.
- Two actions at once is the most anybody can follow, unless it is the whole floor.
- Things knock, tumble and come to rest because they have weight. Type on the page around it does not bounce.

| Seen | Do this |
| --- | --- |
| Tiny or missing words on a panel | `size` was given in pixels or as a fraction. It is in hundredths of a cell |
| The floor never stops moving | Shorter `for`, more quiet, or no `loop` |
| Holes with nothing in them | Give each a `post`, shut them sooner, or do not open them |
| It looks like a 3D demo | Too much is open at once. Shut most of it, and print larger |
| Black panels falling into black holes | Print something on them, or start from white ones |
