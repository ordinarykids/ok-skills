# Slides

`deck.js` sets `globalThis.deck = { name, template, slides: [ … ] }`. `name` stands at the foot of the slides. A slide is always 1600 by 900 and is scaled to the window, so it looks the same everywhere, on paper too. Headlines take the largest size that fits.

## Layouts

`title` and `notes` go on every slide, an `own` one too. An item is `['Title', 'Body']`, or `{ title, body, image, mark … }`.

| Layout | For | Takes |
| --- | --- | --- |
| `title` | The opening | `body`, `by` (who and when, two lines), a picture. Up to 22 characters, the title fills the width on one line. A longer one takes two, and leaves a wide picture little room. `section` and `end` do the same |
| `section` | A new part | `body`, a picture, often a `ground` |
| `line` | One thought, very large | `body`, a picture |
| `text` | A paragraph or two that has to be read | `body` (a string or several), `note`, a picture |
| `picture` | One image, to every edge | A picture, `body` as a caption |
| `quote` | What somebody said. The marks are added for you | `title` is the quote, `by`, a picture |
| `number` | One figure, enormous | `value` ("4 days"), `title` says what it is, `body`, a picture |
| `facts` | Two to four figures | `items` of `['318', 'letters posted']`, `note` |
| `versus` | Two things, side by side | Two `items`, each with a picture if it helps, `note` |
| `steps` | Something in order. It is numbered | Two to five `items`, `build` |
| `rows` | A list with columns: who, what, when | One to seven `items` of any number of strings, `note` |
| `table` | Choices compared | `columns`, one to eight `items`, `point` (the row that is recommended, from 1) |
| `chart` | A quantity | One of `bars`, `count` or `points`, below. `body`, `note` |
| `people` | Who | Two to four `items`, each with `image`, or a mark if there is none |
| `works` | A wall of pieces | Two to six `items` with a picture, and `to` (a slide number) to open one |
| `show` | The work being used, or looked at closely | A picture, `body`, `note` |
| `end` | What you want from them | `body`, `by`, a picture |
| `own` | Anything else | `html`, laid out by you in `deck.html`'s style block. In Next.js, `slide: 'Name'` of a component. It has no foot unless you set `foot: true` |

Also on any slide: `source` (where a number comes from. It stands at the foot, which the slide then has), `foot: false` to leave the foot out, `ground`, `turn`, `takes` (seconds for the change into it), `stay` (seconds it stays when the deck is made into a video. Left out, it is as long as it takes to read). `ground` on the deck itself is for every slide that does not set one.

**Charts.** `bars: [['On foot', 27], …]`, with `most` for what full width means, and `unit`. `count: [7, 10]` is seven filled of ten. `points: [['0 m', 85], …]` is a line, with `least` and `most`. `point` is the bar, or the places on the line, that the headline is about, and `point: true` colours a `count`. Bars start at nothing. Give `most` when the numbers are out of something.

## Pictures

One to a slide. Files go in the deck's folder and are named by their path from it.

| Key | Is |
| --- | --- |
| `image` | A photograph or a screen, with `alt` in words. `focus: '50% 20%'` says what to keep when it is cropped |
| `film` | A video, with `poster`. `loop`, `sound`. It plays when the slide comes |
| `page` | A live page: a prototype from OK design, in its own folder inside the deck's. People can use it. `wide: 390` shows it as a phone, 1440 if left out |
| `draw` | A drawing by name: `'rings'`, or `{ show: 'rings', weight: 3 }`. The names are in `${CLAUDE_PLUGIN_ROOT}/skills/design/references/geometry.md` |
| `mark` | A trademark by name, with `construction: true` to show how it was made. A client's own logo is an `image` |
| `plate` | A measured figure that can be moved: `embrace`, `tribar`, `ascent`, `column` |

- `place: 'full'` puts it behind everything, with the words on a plain block. `'wide'` puts it in a band under the title, on `title`, `section` and `end` only. `'right'` is beside. Left out, it is chosen for the drawing. `flip: true` puts it on the left.
- `move: true` keeps a drawing moving. `loop` inside `draw` is how many seconds it takes to go round. Give it to the first slide and the last, and let the others come to rest.
- **Drawings turn into each other** from one slide to the next. Two of one kind, such as `rings` then `whirl`, travel line by line. The same drawing on two slides moves to its new place, larger or smaller.
- A dense drawing that crosses the slide passes over the words on its way. Give both slides the same `place`, and look with `--between`.
- `draw: ['rule', 'lens', 'rings']` on one slide is one drawing for each press of the key.
- A screen is shown with `show`, at a size where the room can read it. If they cannot, crop to the part you mean.

**A drawing of your own**, when the subject has a shape that no name has: `draw: (pen, { width, height, t, drawn, near, ink, ground, accent }) => { … }` on a canvas, in the slide's own pixels. `t` goes from 0 to 1 and round again, `drawn` from 0 to 1 as it arrives. Flat, one ink, exact. It can have words beside it, and be on several slides. Say what it shows in `alt`: that is what is read aloud, and what the Google Slides version says.

- **To make it travel from one slide to the next**, write the function once and give it numbers: `draw: { own: tide, level: 0.2 }`, then `draw: { own: tide, level: 0.9 }`. They arrive in the same object as `width`, and every number that differs is counted across. Name every number on every slide, even when it is 0.
- `[data-live]` on an element of an `own` slide keeps the arrow keys and the space bar for that element while it has focus. Escape gives them back to the deck.
- A line of your own rolls in like a headline when it is `<span class="dk-row"><span class="dk-ink">…</span></span>`, and anything with `data-item` arrives in its turn.

## Grounds

`ground: 'inverse'` turns the slide over and `'accent'` puts it on the look's one colour. `'primary'` is plain, for a template that is dark. Where two slides differ, the new ground arrives as a shape, and the drawing is in the new ink on one side of the edge and the old ink on the other.

## Ways of moving

The template has one, and most slides use it. `turn` on a slide says how that slide arrives. Two or three in a deck, where something happens.

| `turn` | The new slide |
| --- | --- |
| `edge` | Comes in from the side, behind one straight edge |
| `rise` | Comes up from below |
| `frame` | Opens out of the picture on the slide before, or out of the piece that was pressed |
| `circle` | Opens from a point |
| `bars` | Comes in as bars, one after another |
| `tiles` | Comes in square by square |
| `cut` | Is there |
| `flip` | Is on the back of the old one. The slide is cut into panels, and they turn over |
| `drop` | Comes up from below, after the old one has fallen through the floor in pieces |

Where two slides stand on the same ground, `edge`, `rise`, `circle`, `bars` and `tiles` wipe the words, and the picture is drawn across underneath.

**`flip` and `drop`** need `new.mjs floor <folder>`, once, and add 5 MB. They are for the one or two places where the argument turns over. A slide with a live page, a film, a plate or `[data-live]` on either side of one changes in the template's own way instead, and so does everything on a computer that cannot draw them. Look at each with `--between`.

Everything is still under reduced motion, and in print. Words that are on both slides stay where they can: the same headline does not leave and come back.
