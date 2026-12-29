# Micro-interactions

Lots of small ones, one large one. The small ones answer a hand: under 200 ms, on the thing being touched. The large one is the expressive moment, and there is one per view.

`ok.motion.js` runs by itself. It loads in `<head>`, after whichever of `ok.geometry.js`, `ok.notation.js` and `ok.marks.js` the page uses, with no `defer`. Without it, and with reduced motion on, everything is already in its final state, so never write a hidden state of your own in CSS.

## Already there

You get these by using the components. Add nothing.

| | What it does |
| --- | --- |
| Press | Buttons give slightly, 100 ms |
| Pill fill | A secondary button fills with ink on hover |
| Underline draw | `.ok-link` and navigation underlines grow from the left |
| Row reveal | A quiet fill, and the chevron moves 4px |
| Toggle, check, radio | The mark moves or fills |
| Focus ring | 2px, 3px away, on everything |
| Sheet and modal | 300 ms. Can be reversed at any point. |
| Skeleton to content | Cross-fades when `aria-busy` clears |
| Fold | Opens to its own height, and the plus closes to a minus |
| Tile | The picture grows a little inside its frame, and the heading is underlined |
| Carousel, compare, stepper, menu | Dragged, thrown, stepped and closed as people expect, keyboard included |

## To add, when they earn it

| | Markup or call | Earns its place when | Reduced motion |
| --- | --- | --- | --- |
| Line roll | `<h1 data-ok="roll"><span>Line one</span> <span>line two</span></h1>` | The words are the point of the view. Use on the one display heading. With no spans it splits where the text wraps. | Set at once |
| Staggered arrive | `<div data-ok="arrive">…</div>` | A list or a group of three to ten that belongs together. Once per page, not on every section. | Shown at once |
| Number tick | `<span data-ok="tick" data-to="1200">1,200</span>` | The number is the news. Write the finished text; `£4.5m` keeps its symbols. | Finished number |
| Tab indicator | `data-ok="tabs"` on `.ok-tabs` | Always, on tabs. Also gives arrow keys and panels. | Jumps |
| Toast | `OK.toast('Loan saved')` | Something finished and nothing on screen shows it. | No rise |
| Fitted line | `<h1 class="ok-fit" data-ok="fit">One line</h1>` | A short line should be as wide as its column at every size. | The same |
| Letters | `data-ok="fit letters"` | A name at the foot, a title someone will run a pointer along. One on a page. | Hold still |
| Geometry | `<canvas data-ok="geometry" data-show="lens">`, see `geometry.md` | The large picture, and tiles. It draws itself once, rests, and answers the pointer. | Drawn at once, and still |
| Turn one into another | `const field = OK.geometry(canvas)`, `field.show('rings')` | A choice, a row or a step changes the picture. | Changes at once |
| Measured figure | `<div class="ok-plate" id="fig1" data-ok="plate" data-show="embrace">` and `data-fact="fig1.shared"` | The text quotes a number. Moving the drawing rewrites it. | The same |
| Mark | `<div data-ok="mark" data-show="nave" data-construction>` | Showing how a mark was found. | Already drawn |
| Flip | `data-ok="flip"` on `.ok-flip`, see `floor.md` | A thing with two sides: a question and its answer, before and after. | Changes at once |
| Hatch | `data-ok="hatch"` on `.ok-hatch`, see `floor.md` | A set of things, each with a line or two underneath. | Changes at once |
| Follow | `data-ok="follow"` | Three to five passages that each need the picture. | Changes at once |
| Compare | `data-ok="compare"` | Two states of the same thing, in the same place. | The same |
| Frames | `data-ok="frames" data-frames="a.jpg b.jpg c.jpg"` on `.ok-media` | One thing in many states, from supplied pictures. `data-frames-for="#id"` on a range moves it. | The same |
| Dots in space | `OK.form(canvas, { forms, show })`, see `forms.md` | A film or a study that needs depth and a crowd of points. | Holds still |
| Row of choices | `data-ok="picks"` on `.ok-picks` | Three to six choices that change something in view. Sends `ok-pick`. | The mark jumps |
| Word swap | `OK.swap(line, 'Friday.')` | A choice changes the one word that matters. Leave a quarter of a line clear below it. While something is dragged, set the text directly. | Set at once |
| Pause | `<button class="ok-link" data-ok-play="#field">Pause</button>` | Always, beside a form, a study, a floor or a table of falling things that plays for more than five seconds. Where Pause would mean something else, such as sound, start the form with `playing: false` so it moves only when used. | Reads Play |
| Scroll depth | `data-ok="depth"`, then use `var(--ok-progress)` (0 to 1) in CSS | One element should drift as it passes. Move it under 40px. | Fixed at 0.5 |

Mark the expressive moment with `data-ok-moment`. If a page has more than one screenful of ideas, give each section `data-view="Name"`; each view gets at most one moment. Most views should have none.

After adding markup from script, call `OK.init(container)`. To replay something, put back a fresh copy of its markup and call `OK.init` again.

## The large one

The expressive moment is the headline in motion, one large arrangement or figure that answers what the person does, a floor whose panels open, or things with weight. `geometry.md` is how to choose a picture, `floor.md` says when the page itself should move, and `weight.md` when things should fall.

- **It behaves like the subject.** Things that overlap, repeat, bend, accumulate or go missing. Someone could say what it is *doing* with the words covered.
- **It answers the hand.** Pointing at a row, moving a slider or changing a setting changes the picture, and the one word that matters rolls over with it. The person can always see that they did it.
- **It has a rest.** It arrives, does its one thing, and stops. Reading can start within a second.
- **Everything else holds still.** The navigation, the action and the hairlines do not move at all.

Interactions people remember are usually small and exact: a number in a sentence that follows a circle being dragged, a grid that sorts itself while you watch, a tile that turns by one quarter under the pointer. Give the page three or four of those, each on something that was going to be there anyway.
