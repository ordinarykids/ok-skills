# Components

The smallest correct markup for each part. All of it is styled by role, so it works in any look. The everyday parts are on the page `new.mjs board` makes, and the rest are at work in `examples/flat-things/index.html`, so open those to see them. Which to use for what content: `composition.md`.

Set a one-off value with a custom property in `style`, as shown. Change where a component sits and how wide it is, and leave its colours, type and states alone. If the page needs something that is not here, build it from the roles and the scale.

## Layout

```html
<main class="ok-wrap ok-stack" style="--gap: var(--ok-space-24); padding-block: var(--ok-space-24)">
  <section class="ok-grid">
    <div style="--span: 8">…</div>
    <div style="--span: 4; --span-narrow: 6">…</div>
  </section>
</main>
```

`.ok-stack` is a vertical rhythm, set with `--gap`. `.ok-grid` children take `--span` out of 12, and `--span-narrow` on a phone (12 if unset). None of these pass down to nested elements. `.ok-actions` is a row of buttons or controls that wraps; add `.ok-actions--end` to push it right. `.ok-rule` is a hairline.

- Do leave columns empty. Seven of twelve filled is a composition.
- Don't centre a stack of heading, text and button.

## Words

```html
<h1 class="ok-fit" data-ok="fit">Nothing sticks out</h1>
<p class="ok-lede">One or two sentences under a headline.</p>
<div class="ok-prose" data-notes>
  <p>Paragraphs run on, with an indent.</p>
  <p class="ok-note">A note, set beside the paragraph above it.</p>
  <h2>A heading inside the text</h2>
  <blockquote class="ok-pull">“A line worth stopping at, hung on its quote mark.”</blockquote>
</div>
<p class="ok-byline"><span class="ok-face" aria-hidden="true">E</span><span>Elin Dahl<br>Keeper of prints</span></p>
<p class="ok-eyebrow"><span>Until 9 March</span><span>Room 1</span></p>
<dl class="ok-facts"><div><dt>Marks in the register</dt><dd>40</dd></div>…</dl>
<div class="ok-head"><h2>Showing now</h2><a class="ok-more" href="#all">All dates</a></div>
```

`.ok-pull` on a `<blockquote>` hangs its opening quote mark; on a `<p>` it is a line lifted from the text. `.ok-prose` takes `data-set="open"` for spaced paragraphs, `data-first` for a small-caps first line, and `style="--measure: 30em"`. `.ok-columns` sets short text in two. `.ok-head` is a section's heading with one thing opposite it.

- Do keep `.ok-fit` to about four to twenty letters. Longer lines go in `.ok-display-l`.

## Pictures

```html
<figure><div class="ok-media" style="--ratio: 3 / 2; --focus: 30% 40%"><img src="room.jpg" alt="…" width="1800" height="1200" loading="lazy"></div><figcaption>Room 2, before the floor was turned over.</figcaption></figure>
<div class="ok-media" style="--ratio: 4 / 5"><canvas data-ok="geometry" data-show="arches" aria-hidden="true"></canvas></div>
<div class="ok-media" data-ok="frames" data-frames="a.jpg b.jpg c.jpg d.jpg" style="--ratio: 2 / 1"><img src="a.jpg" alt="The room at noon"></div>
<div class="ok-compare" data-ok="compare" data-label="How much is after closing" style="--ratio: 21 / 10"><img src="day.jpg" alt="By day"><img src="night.jpg" alt="By night"></div>
```

`.ok-media` holds an image, a video, a canvas or an SVG at its ratio. `.ok-bleed` takes it to both edges of the window. A range with `data-frames-for="#id"` moves frames too, and `data-by="scroll"` gives them to the scroll. `.ok-compare` also takes two canvases or two blocks.

## Tiles, wells and passages

```html
<div class="ok-mosaic">
  <article class="ok-tile"><div class="ok-media" style="--ratio: 3 / 2">…</div><p class="ok-eyebrow"><span>9 March</span></p><h3><a href="#a">A quarter of a circle, turned</a></h3><p>One line.</p></article>…
</div>
<section class="ok-well ok-surface-accent">
  <div class="ok-well__words"><h2>One idea</h2><div><p>What it means for them.</p><a class="ok-button" href="#go">Do it</a></div></div>
  <div class="ok-well__show"><canvas data-ok="geometry" data-show="petals" aria-hidden="true"></canvas></div>
</section>
<div class="ok-follow" data-ok="follow">
  <div class="ok-follow__stage"><img …><img …><img …></div>
  <ol><li><h2>…</h2><p>…</p></li><li>…</li><li>…</li></ol>
</div>
```

`.ok-mosaic` places its children 7 and 5, then 5 and 7 columns wide. A tile's picture answers the pointer anywhere on the tile. Its link can open a sheet and stay on the page: `<a href="#story" data-ok-open="#story">`. `.ok-tile--row` puts the picture at the side, `.ok-tile--inset` puts the words on it. `.ok-well--flip` swaps the sides and `.ok-well--tall` stacks them; `ok-surface-inverse` or `ok-surface-accent` gives it a ground. A follow has one picture for each list item.

## Carousel

```html
<section class="ok-carousel ok-carousel--edge" data-ok="carousel" aria-label="Posters"><div class="ok-carousel__track"><article>…</article>…</div></section>
```

The buttons, the line and the dragging add themselves. `--slide` sets the width of one; children can set their own. `--edge` runs it off the window while its first slide stands on the grid. It never moves by itself.

- Do let part of the next one show.
- Don't put anything in it that everyone needs to see.

## Flips and hatches

A card with two sides, and a small door with something under it: `floor.md`.

## Folds

```html
<div class="ok-folds"><details class="ok-fold" open><summary>Can I touch the drawings?</summary><div><p>Yes. Several only work if you do.</p></div></details>…</div>
```

## Navigation

```html
<header class="ok-nav"><div class="ok-wrap">
  <a class="ok-nav__mark" href="#top">Name</a>
  <nav aria-label="Main"><a href="#now" aria-current="page">Now</a><a href="#next">Next</a></nav>
</div></header>
```

Add `data-ok="nav"` to put the places behind a Menu button on a phone. One line of news goes above it: `<p class="ok-bar">Closed this Thursday. <a href="#visit">Opening hours</a></p>`. `.ok-crumbs` on an `<ol>` shows where a page sits. An app with five or more places takes a side instead: `<div class="ok-shell"><nav class="ok-shell__side">…</nav><main class="ok-shell__main">…</main></div>`.

- Do keep it to two to four places, in plain nouns, that exist: a section of this page or a page you made. A single screen can have its name and nothing else.
- A page longer than four screens may repeat its one action here, as a link. A shorter one leaves it on the page.

## Actions

```html
<button class="ok-button">Reserve</button>
<button class="ok-button ok-button--secondary">Compare</button>
<button class="ok-button ok-button--tertiary">Not now</button>
<a class="ok-link" href="#tools">See every tool</a>
```

`.ok-button` works on `<a>` too. Add `.ok-button--small` in tight rows. Hover, press, focus and `disabled` are done. `.ok-link` can go on a `<button>`.

- Do use one filled button per view. Everything else is secondary, tertiary or a link.
- Don't label a button with a noun or "Submit". Say what happens.

## The action at the foot

```html
<div class="ok-foot"><span><b class="ok-numeric">€72</b><br><small class="ok-secondary">Vienna, lower bed</small></span><a class="ok-button" href="#pay">Hold it</a></div>
```

The one filled button, with what it will do or cost beside it. On a phone it stays at the foot of the screen, and a toast stands clear of it. A foot taller than one row sets its height on the body: `<body style="--foot: 120px">`. On a wide page it sits where you put it. One on a page.

## A flow, step by step

```html
<main class="ok-wrap" data-ok="steps">
  <canvas …></canvas>                                   <!-- stays put while the steps change -->
  <section data-step="train"><h1>…</h1> … <a class="ok-button" href="#bed">Choose a bed</a></section>
  <section data-step="bed"><h1>…</h1> … <a class="ok-button" href="#pay">Go on</a></section>
  <section data-step="pay"><h1>…</h1> …</section>
</main>
```

One step shows at a time, and which one is in the address: `href="#bed"` goes there, the Back button comes back, and a link can open any step. The new step starts at its top, with its heading in focus. Do not give anything the `id` of a step. From script, `location.hash = 'pay'` moves on once what was typed has been checked. Listen for `ok-step` on the page: `e.detail` has `name`, `from` and `forward`. `main[data-at='bed']` styles the page for a step.

- Do keep one form through the whole flow, outside the steps, and let each step change it. That is the flow's one moment.
- Do keep what was chosen in view, and let people go back to change it without losing the rest.
- Don't let a step be opened with nothing chosen. Fall back on a sensible choice.

## Fields

```html
<label class="ok-field"><span>Name</span><input name="name" aria-describedby="name-note"><small id="name-note">As it appears on your card</small></label>
<label class="ok-field" data-invalid><span>Return date</span><input aria-invalid="true" aria-describedby="date-note"><small id="date-note">That day does not exist</small></label>
<label class="ok-field"><span>Branch</span><span class="ok-select"><select><option>North street</option></select></span></label>
<label class="ok-search"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor"/><path d="M11 11l4 4" stroke="currentColor"/></svg><input type="search" placeholder="Search tools" aria-label="Search tools"></label>
<label class="ok-check"><input type="checkbox"><span>In stock</span></label>
<label class="ok-radio"><input type="radio" name="how"><span>Collect</span></label>
<label class="ok-toggle"><input type="checkbox" role="switch"><span>Remind me</span></label>
<div class="ok-field"><span style="display: flex; justify-content: space-between"><label for="speed">Speed</label><output for="speed" class="ok-numeric">1.2×</output></span><input class="ok-range" id="speed" type="range" min="1" max="3" step="0.1" value="1.2" aria-valuetext="1.2 times"></div>
<input class="ok-range ok-range--upright" type="range" min="1" max="5" value="3" aria-label="Cups" aria-valuetext="3 cups" style="height: 240px">
```

```html
<div class="ok-segment" role="radiogroup" aria-label="Day"><label><input type="radio" name="day" checked>Friday</label><label><input type="radio" name="day">Saturday</label></div>
<div class="ok-stepper" data-ok="stepper"><button type="button">Fewer</button><input type="number" min="1" max="8" value="2" aria-label="People"><button type="button">More</button></div>
<div class="ok-menu" data-ok="menu"><button class="ok-button ok-button--secondary" type="button">Sort</button><ul><li><button type="button">Newest</button></li>…</ul></div>
<form class="ok-ask"><input type="email" placeholder="Email address" aria-label="Email address" autocomplete="email"><button type="submit">Subscribe</button></form>
```

Two to four short choices are a segment, more are a select. `.ok-ask` is one field and its button, for the foot of a page. `.ok-round` is a round button of 44px that holds one icon, with an `aria-label`.

A range shows its value in words next to its name, and says it with `aria-valuetext`, kept up to date from script. Steps can be drawn as a row of numbers under it. The upright one suits an amount that rises: more is higher.

An invalid field needs all three: `data-invalid` on the label, `aria-invalid` on the input, and the reason in `<small>`. There is no red; the words carry it.

- Do use a toggle for something that takes effect at once, and a checkbox for something that is saved with a form.
- Don't use a placeholder as the label.

## Rows, for anything people scan

```html
<div class="ok-list">
  <a class="ok-row" href="#" style="--cols: 82px 1fr 24% 15% 16px">
    <span class="ok-secondary" data-narrow="hide">T-104</span><span>Cordless drill</span><span data-narrow="hide">Rosa Marsh</span>
    <span class="ok-status" data-state="review">Due today</span><span class="ok-row__chevron" aria-hidden="true"></span>
  </a>
</div>
```

`.ok-row` can be an `<a>`, a `<button>` or a plain `<div>`. Only the first two respond to hover, and only they get a chevron. `--cols` sets the columns. On a phone the columns stay as they are, unless a child is marked `data-narrow="hide"`: that child goes, and the rest use `--cols-narrow` (`1fr auto auto` when left out, so with two children left set `--cols-narrow: 1fr auto`).

A settings row has the name and a one-line note in the first cell and the control last. The whole row is the label, so the toggle inside it is a `<span>`:

```html
<label class="ok-row" style="--cols: 1fr auto; --cols-narrow: 1fr auto">
  <span>Trim silence<br><small class="ok-paragraph-s ok-secondary">About 5 minutes in an hour</small></span>
  <span class="ok-toggle"><input type="checkbox" role="switch"></span>
</label>
```

The words in a row stand on the grid. Its fill reaches 12px past them on each side, so leave the list unclipped.

- Do use rows before cards. A list of like things is a list.
- Don't nest a button inside a row that is itself a button or link.

## Tables

```html
<div class="ok-table" tabindex="0" role="region" aria-label="Past loans"><table>
  <thead><tr><th>Tool</th><th>Returned</th></tr></thead><tbody><tr><td>Sander</td><td>15 May</td></tr></tbody>
</table></div>
```

The wrapper scrolls sideways on a phone and needs its `tabindex`, role and name. Use `.ok-numeric` on figures.

- Do use a table when people compare across columns.
- Don't use one to lay out a page.

## Tabs

```html
<div class="ok-tabs" data-ok="tabs">
  <div role="tablist" aria-label="Loans">
    <button class="ok-tab" role="tab" id="t1" aria-controls="p1" aria-selected="true">Out now</button>
    <button class="ok-tab" role="tab" id="t2" aria-controls="p2" aria-selected="false">History</button>
    <span class="ok-tabs__indicator" aria-hidden="true"></span>
  </div>
  <div role="tabpanel" id="p1" aria-labelledby="t1">…</div>
  <div role="tabpanel" id="p2" aria-labelledby="t2">…</div>
</div>
```

- Do use them for views of one thing.
- Don't hide the page's main content behind the second tab.

## A row of choices

Three to six things that change what is shown in the same view. For places to go, use navigation; for panels of text, use tabs.

```html
<div class="ok-picks" data-ok="picks" role="group" aria-label="Choose a tool" style="--count: 3">
  <button type="button" aria-pressed="true"><b>Drill</b><small>3 in</small></button>
  <button type="button" aria-pressed="false"><b>Saw</b><small>1 in</small></button>
  <button type="button" aria-pressed="false"><b>Tape</b><small>9 in</small></button>
</div>
```

Resting the pointer, focusing or pressing chooses one. Add `data-by="press"` when choosing has a price or a consequence, so that only a press does it. On a phone they sit three to a line; `--narrow: 5` beside `--count` changes that. Listen for `ok-pick` on the row; `e.detail.index` says which. On a phone they sit three to a line, or two by two when there are four.

- Do put a fact under each name.
- Don't make a choice that changes nothing in view.

## Status and tags

```html
<span class="ok-status" data-state="done">Returned</span>
<span class="ok-tag">Garden</span>
```

States fill up as things progress: anything unlisted is an open ring, `review` is half full, `done` is full.

- Do write the status. The mark only helps the eye.
- Don't use tags as decoration above a heading.

## Containers

```html
<article class="ok-card ok-stack">…</article>
<article class="ok-card ok-surface-accent ok-stack">…</article>
<aside class="ok-sheet ok-stack" id="reserve" aria-labelledby="reserve-title"><h2 class="ok-heading-l" id="reserve-title">Reserve</h2>…<button class="ok-button ok-button--tertiary" data-ok-close>Cancel</button></aside>
<div class="ok-modal ok-stack" id="sure" aria-labelledby="sure-title">…</div>
<button class="ok-button" data-ok-open="#reserve">Reserve</button>
```

Sheets and modals go at the end of `<body>`. A sheet comes from the right, or from the bottom on a phone. Focus, Escape and the page behind are handled. From script: `OK.sheet(el).open()` and `.close()`.

- Do use a sheet for a task and a modal for one short question.
- Don't put a card inside a card, or use a grid of three equal cards to fill a section.

## Feedback

```html
<div class="ok-progress" role="progressbar" aria-label="Restock" aria-valuenow="62" style="--value: 62%"><span></span></div>
<div class="ok-load" aria-busy="true"><div class="ok-skeleton"></div><p>The content</p></div>
<div class="ok-empty"><h3 class="ok-heading-xs">Nothing on loan</h3><p class="ok-paragraph-s ok-secondary">Reserve a tool and it shows up here.</p></div>
<span class="ok-tooltip"><button class="ok-button ok-button--secondary" aria-describedby="tip">Condition</button><span role="tooltip" id="tip">Checked on return</span></span>
```

A toast is `OK.toast('Loan saved')`. Inside `.ok-load`, the skeleton shows while `aria-busy` is `true` and the content appears when it is removed.

- Do give every empty state the next step.
- Don't put anything in a tooltip that people need.

## The foot of a page

```html
<footer class="ok-footer"><div class="ok-wrap">
  <div class="ok-footer__places">
    <div>The last thing worth saying, or .ok-ask</div>
    <nav aria-labelledby="f1"><h2 id="f1">Museum</h2><ul><li><a href="#visit">Visit</a></li>…</ul></nav>
    <div><h2>Address</h2><p>…</p></div>
  </div>
  <p class="ok-fit ok-footer__name" data-ok="letters fit" aria-label="Flat Things">Flat Things</p>
  <div class="ok-footer__small"><span>An invented museum</span><a href="#top">Back to the top</a></div>
</div></footer>
```

The first block takes six columns, with a heading as large as you give it, and the others two each, so there is room for three. Every link in it goes somewhere.
