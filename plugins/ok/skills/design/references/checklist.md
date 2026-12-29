# Before it goes out

Go through this with the screenshots open, at 1440 and at 390. Then look at 820 wide, and at 375 by 667, for anything that breaks in between. Answer from the picture, not from memory of the code. Anything you hesitate over is a fault: fix it, take the screenshots again, and start from the top.

**From arm's length**
- [ ] Cover the words. Is there one thing you would remember? Is it the one marked `data-ok-moment`?
- [ ] Cover that. Is what is left calm?
- [ ] Could this be for any other product? If the subject is only in the words, it is not designed yet.
- [ ] Squint. Is type the first thing you see, or a picture that fills its frame to the edge? A small picture floating in the middle is neither.
- [ ] Every picture is flat geometry, a mark, a measured figure, type, a real screen or a supplied photograph. Any drawn person, tool, house or shaded solid comes out. A floor (`floor.md`) is flat ink, starts and ends shut, and is the only expressive thing in its view. So are things with weight (`weight.md`): they come to rest, clear of the words, and a button does what the hand can. Icons stay at 24px or under.
- [ ] Is it pure ink on a plain ground? No grey wash, texture or tint that nobody asked for.

**Grid and space**
- [ ] Left edges line up from the navigation to the foot of the page.
- [ ] Text starts at the left. Nothing is centred unless it is alone on a full screen.
- [ ] Gaps between sections are at least twice the gaps inside them.
- [ ] No two sections in a row have the same division of columns.
- [ ] Tiles in a set differ in width and in picture shape. No card inside a card. Lists are rows.

**Type**
- [ ] Three or four sizes, with a large jump between the biggest and the rest.
- [ ] The largest line is at least four times the text. Long text has a measure of 60 to 70 characters.
- [ ] A small label above a heading is a date, a place, a kind or a price. Section headings stand alone. Everything is in sentence case.
- [ ] Headlines break where a voice would. No single word alone on a last line.
- [ ] Letters in the largest heading do not touch: look at rr, rn, ry, tt. Wrap the first of the pair in `<span class="ok-kern">`, or open the whole line by `0.01em` where a part rewrites its text (`letters`, `roll`, `OK.swap`).
- [ ] The left edge of large type lines up with the text under it. `data-ok="roll"` and `"fit"` see to it. For any other large line, call `OK.hang(el)`.

**Colour**
- [ ] One ground, one ink, one accent, and the accent means one thing in a view. (Twenty lit windows are one thing. A lit window and a lit button are two.)
- [ ] No value typed by hand where a role exists.
- [ ] Nothing depends on colour alone.

**Action**
- [ ] One filled button in view. You can say what it does without reading around it.
- [ ] Every control shown does something. Anything that is only drawn is taken out or made to work, places in the navigation included.
- [ ] Open each sheet: it has one filled button of its own, and nothing covers it.
- [ ] Press Tab through the page: the ring is always visible and the order makes sense.
- [ ] Empty, wrong and finished states exist for whatever the page is about.

**Motion**
- [ ] Reload and watch. One thing performs. The rest arrive and stop.
- [ ] Use it: point along the row fast, change your mind halfway, press Pause. It follows, and nothing jumps.
- [ ] `shot.mjs --reduced`: the page is complete and still looks designed.

**At 390**
- [ ] Nothing runs off the side. Nothing is squeezed to one word a line.
- [ ] The primary action is reachable without hunting.
- [ ] It was composed for this width, not only stacked.

**Figures**
- [ ] Take one number from each figure and work it out by hand. It is true of the drawing.
- [ ] Move it. The text that quotes it follows.
- [ ] Red marks only what was measured or constructed.

**Words**
- [ ] Every line passes `voice.md`. Read the headline and the button out loud.
- [ ] Nothing is claimed that the brief did not give.

**A look and feel board**
One filled button and one use of the accent hold for each example on it, not for the board.

**A motion study or a still**
Skip Action and At 390, and the filled button. In their place:
- [ ] `shot.mjs --frames` at the size it will be used, eight or nine frames from start to end. Every one would do as a still.
- [ ] The first frame follows from the last. Something is always in view, or the empty moment is meant.
- [ ] One thing moves at a time, and each movement starts because the one before it finished.
