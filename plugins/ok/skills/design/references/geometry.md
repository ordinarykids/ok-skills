# Geometry, marks and measured figures

The pictures of the OK system: line work, flat shapes, trademarks and figures with their working shown. Pure ink on a plain ground. It should look like a page from a Swiss journal or an old annual of trademarks, printed in one colour, and be completely serious about something slightly impossible.

Every one of them is flat, exact, and drawn from a rule. Tone comes from how close the lines are, never from grey, a gradient or a texture. Space comes from overlap and from three parallel directions, never from a vanishing point or a rendered solid. People, animals, tools and buildings to live in are photographed or left out.

## Three things to draw with

| | Is | Use it for |
| --- | --- | --- |
| **Arrangement** `ok.geometry.js` | A field of lines, tiles, solids, dots or built space that moves in a loop and answers the pointer | The large picture, covers, tiles, wells, a pattern behind nothing |
| **Mark** `ok.marks.js` | One trademark, on a square | A brand, an app icon, an avatar, a register, a set of things that need telling apart |
| **Plate** `ok.notation.js` | A figure with measurements that can be moved | Beside text that argues something |

## Arrangements

```html
<div class="ok-media" style="--ratio: 3 / 2">
  <canvas data-ok="geometry" data-show="lens" data-weight="2" role="img" aria-label="Straight lines that bend round a ball which is not there"></canvas>
</div>
```

| Kind | Names |
| --- | --- |
| Lines | `rule` `wave` `lens` `rings` `shift` `fan` `net` `twist` `torus` `globe` `ribbon` `rose` `whirl` `arches` `moire` `relief` |
| Tiles | `quarters` `scales` `leaves` `pinwheel` `checks` `doors` `mosaic` |
| Solids | `orbit` `eclipse` `trio` `petals` `blinds` `balusters` `window` `target` `stack` |
| Dots, as pattern | `halftone` `slope` `checker` `ripple` `weave` `void` |
| Built | `endless` `tribar` `cube` `relative` `vaults` `tumble` |

- `data-weight` is the line in pixels: 1 to 1.5 reads as texture, 2 to 3 as drawing. `data-across` is how many tiles. `data-play` is `touch` (left out: it draws itself, comes to rest, and answers the pointer), `on` (always moving; give it a Pause button) or `off`.
- Pointing bends lines and turns tiles. Pressing a built one moves its light, and what stood out goes in.
- From script: `const field = OK.geometry(canvas)`, then `field.show('rings')` turns one into the other, `field.mix('trio', 'petals', 0.4)` holds it between two for a slider, `field.seek(0.25)` sets its place in its loop, for a study stepped by frame. Set `canvas.dataset.okReady = ''` after calling it yourself.
- Between arrangements of one kind, every line or piece travels to its new place. So choose sets from one kind when a choice changes the picture.
- `OKGeometry.svg('petals', { width: 800, height: 600 })` gives the same drawing as an SVG, for print or a server.

**Choosing.** Take the one that behaves like the subject: things that interfere (`moire`), pass through (`eclipse`), accumulate (`stack`), repeat with a change (`quarters`), bend what is near them (`lens`), or are missing (`void`). Lines and tiles that fill a field, and all dots, suit any frame. Those with an outline of their own (`rings` `shift` `twist` `torus` `globe` `ribbon` `rose` `whirl` `arches`, the solids that stand alone and everything built) leave empty ground at the sides of a wide frame, so give them a square or a 4/5. On one page use one large arrangement and others from the same family, at two weights at most. If the subject needs its own, write one: an arrangement is a function that places point `s` of line `k`. Copy the nearest in `${CLAUDE_PLUGIN_ROOT}/system/js/ok.geometry.js` into the page's script, and draw it with a canvas pen.

## What is left out

The strongest pictures are half absent. The rule: **draw everything except the subject, and let the edges of other things find it.**

- **Figure and ground trade places.** `balusters`: are there seven columns or six gaps? Make both shapes worth looking at, then let a choice or the pointer decide which is ink.
- **Cut it out of a field.** Lines stop where the subject is, a pattern is missing in its shape. `void`, and any solid in the ground colour over a dense field.
- **Two shapes that cancel.** Where they overlap, nothing. `trio`, `eclipse`, the plate `embrace`.
- **A letter as a hole.** Fill a frame with lines and clip the word out of it at full height.

One per page, large, and in only two tones.

## Building that cannot be built

`endless`, `tribar`, `cube`, `relative`, `vaults`. Drawn along three directions with no vanishing point, so that near and far are the same size and can be joined by mistake. Give it a lot of room, let each part be perfectly ordinary, and let the text describe it as if it had been surveyed. Never explain that it is impossible.

## Marks

```html
<div data-ok="mark" data-show="nave" role="img" aria-label="Six arches, one inside the next"></div>
```

`slip dusk echo clover nave clasp fold bite pitch star coil crate rank tide ward plot swell trade key sight count bend knot mill stair noon span pipe facet crown maze boat gate three bar absent lantern hinge weir post`

They are trademarks for nobody, free to use for invented things. `data-construction` draws the circles and lines it was found from, in red. To make a new one for a real brand: start with a square of 120 and a margin of 14, use only circles, squares and straight cuts, keep every gap the same or in a plain progression, one weight, no outline. Then look at it at 16px and at 400px. A brand's own mark is used as it was supplied and never redrawn.

Show marks as an annual would: a grid with hairlines, each in the same square, a name and one plain fact underneath. A register is dense: 24 to 40 to a page.

## Plates

```html
<p>They now share <span data-fact="fig1.shared"></span>, as much as is <a href="#fig1" data-part="fig1.A">kept</a>.</p>
<figure><div class="ok-plate" id="fig1" data-ok="plate" data-show="embrace"></div><figcaption>Fig. 1. Embrace. Move the second centre.</figcaption></figure>
```

| `data-show` | Can be moved | `data-fact` |
| --- | --- | --- |
| `embrace` | The distance between two circles | `d` `angle` `shared` `kept` `all` `part` `same` |
| `tribar` | How thick the bars are | `a` `b` `c` |
| `ascent` | A step, round a staircase with no top | `k` `climbed` `circuits` `on` `rise` `gain` |
| `column` | The height at which columns and gaps are measured | `y` `solid` `gap` |
| `gravity`, `cube` | | |

Everything in the text that quotes the figure follows it while it is moved, and words with `data-part` light their part of the drawing. Listen for `ok-plate` to use the numbers elsewhere.

A figure of your own is an inline SVG with the same manners: ink for what is there, `var(--ok-spot)` for everything constructed or measured, a thin dimension line with a figure on it, quantities in italic with `class="ok-var"`, leader lines at one angle, and labels in the text face. Write its arithmetic in the page's script and put its results into both the drawing and the text, so that they cannot disagree.

## The voice of it

Rigorous about something that does not deserve it. This is for invented and playful content; for a client's real facts, keep the drawing and drop the act.

1. **State the premise once, calmly, as settled.** "The museum is on the third floor of a building with two."
2. **Then be right about everything else.** Every number on the page is worked out from the drawing and holds if a reader checks it. The premise is the only thing that is false.
3. **Report, do not joke.** Past tense, plain verbs, a measurement, a consequence. "The gaps are columns too. The contractor was paid for half of them."
4. **Use the furniture of scholarship where it does a job:** a figure number the text refers to, a table that shows the working, a footnote that qualifies, a unit. Each points at something on the page.
5. **Nobody notices.** No winking, no exclamation, no explanation, no real institution, author or citation.

It is working when someone reads two paragraphs before frowning.
