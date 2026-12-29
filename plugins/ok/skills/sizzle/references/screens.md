# Screens, clips and photographs

## A page being used

A real page, played frame by frame, so that a film can show it and move in on any control. It works for a prototype from OK design, a bundled file from `dist/`, or any page the person has given you.

1. Write `plan.json` beside the film:

   ```json
   {
     "page": "../design/index.html",
     "size": "390x844",
     "scale": 3,
     "mark": ["#gauge", ".total"],
     "steps": [
       { "tap": "Twice a week", "at": 1.5 },
       { "wait": 1 },
       { "scroll": "#gauge", "for": 0.8 },
       { "type": "Ada", "into": "Your name" },
       { "tap": "Start on Friday", "at": 7 },
       { "wait": 0.4 }
     ]
   }
   ```

2. Film it: `node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/plate.mjs plan.json phone`. This makes a folder, `phone/`. To film it again, take the folder away first.
3. Load it before the film's own script, `<script src="phone/plate.js"></script>`, and use it: `{ name: 'the phone', beats: 14, screen: 'phone' }`.

**Steps** are `tap`, `drag` (a slider by its handle, or a sheet, with `by: [across, down]` in pixels or `to` another thing, `for`, and `at`), `hover`, `type` with `into`, `press` a key, `scroll` to a thing or a number of pixels, and `wait` in seconds. Name a control by what it says, or by a CSS selector. `mark` may name something that only opens later, or on another page: a tap on a link is followed there. `at` is when the tap or the drag lands, in seconds from the start: at 15 frames a beat, beat 7 is 3.5 seconds. Land every tap on a beat.

**Size.** Use 390x844 with `scale` 3 for a phone, 1280x800 with 2 for a desktop. A phone fills an upright frame. In a wide one, put words beside it.

**Low on the page.** `scroll` to a thing before you look at it: the film can only move in on what the phone shows.

**A page that moves by itself.** Leave a second after it opens, and after each tap, for its own entrance to finish.

**Which moments.** Choose the two or three taps that change the most to look at. The person watching has one thing to follow. Eight seconds is long.

### Looking at it

```js
screen: { plate: 'phone', look: [
  'all',
  { on: '#gauge', at: 3, over: 1.5, fill: 0.9 },      // at beat 3, move in on the gauge
  { on: 'all', at: 6 },
  { on: 'Start on Friday', at: 10, over: 2, fill: 0.7 },
] }
```

`on` is `all`, or anything in `mark` or tapped. `fill` is how much of the frame's width it takes. `over` is how long the move is, in beats. Move in after a tap, to see what it did, and come back before the next one. Arrive a beat before anything happens.

`from` starts part of the way in, in seconds. `speed` is 1. The next shot can carry on with the same plate, and picks up where this one stopped. `pointer: 'ink'` takes the colour of the words, for when the accent means something else in the film, and `pointer: false` hides it. `bleed: true` fills the frame with the page, which suits a desktop app. The page comes nearer by 2% every three seconds, so leave a little room at its edges. Taps and keys are heard by themselves.

**Into it.** From a `swell`, the page is there as the new ground arrives. For a clean change of colour first, put a beat of bare ground before it: `{ beats: 1, ground: 'inverse' }`.

**Ground.** The page needs to stand out from the film: put a light page on `inverse`, a dark one on `plain`.

**Dots on it.** A shot with a `screen` can have a `form`, `behind` and `draw` as well. The page is at the back, then `behind`, the dots, the pointer, and `draw`. To carry something off the page, draw the same thing in dots over it, cut `hard` to a shot with only the dots, and go on from there.

**Out of it.** End on a tap, and cut with a `swell`: the pointer becomes the next ground.

## A clip

`node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/plate.mjs clip.mov street`, then `screen: { plate: 'street', bleed: true, from: 2.4 }`. `bleed` fills the frame and leaves nothing round it. Its own sound is not kept.

## A photograph

`media: { src: 'photo.jpg', focus: [0.5, 0.3], zoom: [1, 1.08], wash: 0.4 }`. `focus` is the part to keep when it is cropped. `wash` lays the ground colour over it, so that words can be read. Use a photograph large and whole, for one shot, and let a morph or a swell take over from it.

Use only what the person supplied. For footage they do not have, make it from dots, or write them the prompt to run elsewhere.
