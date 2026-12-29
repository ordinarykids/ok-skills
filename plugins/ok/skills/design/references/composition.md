# Composition

How a page is put together: type first, then structure, then what answers the hand, then the picture. Classes named here are in `components.md`.

## Type does most of the work

- **One line owns the page.** It is four to twelve times the size of the text. Set it with `.ok-display-l`, or as wide as its column with `class="ok-fit" data-ok="fit"`. It is flush left, tight, and broken where a voice would break it.
- **Then a drop.** The next size down is less than half of it. A page has three or four sizes: the line, section headings, text, notes.
- **Text is set to be read.** `.ok-prose` gives a measure of about 65 characters, open lines, old-style figures and paragraphs that run on with an indent. It is a serif in the plain look, and the page's own face in the others.
- **Weight and size say what kind of thing it is.** A label is the same face and size as the text round it, in medium. A date or a kind goes in secondary.
- **Type can be the picture.** A word cropped by the edge, a number at half the height of the screen, a name across the whole foot of the page, letters that rise to meet the pointer (`data-ok="letters"`). A page may have no other image.

## Structure

Draw the page as boxes on 12 columns before writing any of it. Then check three things.

- **Every edge is shared.** Text, pictures and rules start on the same few lines, all the way down.
- **Neighbours differ.** Each section has a different division from the one above it: 5 and 7, then 7 and 4, then full width, then a row that runs off the edge. If two in a row have the same shape, join them or change one.
- **The empty part is placed.** It is on one side, on purpose, and large enough to look like a decision.

Sections are told apart by space first (80 to 152px), then by a change of density, then by a change of ground. A hairline separates rows of one list.

## What a section can be

Choose by what the content is. The same content should not be able to swap patterns without losing something.

| The content | The section |
| --- | --- |
| An argument, a story, instructions | **Prose** on 7 columns, its heading on the 5 beside it. Notes in the margin with `data-notes`. Every 300 words or so, a heading, a pull quote or a figure. If something stays beside the text while it scrolls, keep them in its column; if not, let them cross the full width |
| Four to eight things that are not equal | **Mosaic**: `.ok-mosaic` of `.ok-tile`, in two widths and at least two picture shapes |
| One of them matters most | One large tile, and the rest as rows beside it |
| Many things alike | **Rows**, `.ok-list`. A picture only if people choose by looking |
| Things to browse in no order | **Carousel** that runs off the edge, with a line that shows how far along it is |
| One idea worth stopping for | **Feature well**: `.ok-well`, words on 5 columns, picture on 6 reaching the edge. Flip the second. Two on a page at most |
| Three to five steps, or one thing seen three ways | **Follow**: the picture stays while the text scrolls and changes it |
| Before and after, day and night | **Compare**, dragged across |
| A thing with several states | **Frames**, moved through by the pointer, a slider or the scroll |
| Something with a measurement in it | **Plate** beside the paragraph that quotes it (`geometry.md`) |
| Three to five true numbers | **Facts**: `.ok-facts`, number large, what it counts underneath |
| Days, prices, sizes | **Table** |
| What is free, by hour, seat, room or day | **Grid of time**: taken is solid, free is an outline, yours is the accent. The pattern is the picture. One Tab stop for each day, arrow keys inside it. On a phone, one day with the whole week small above it |
| Volumes, issues, seasons, a long run of anything | **Spines**: narrow upright bars side by side, as wide as each is thick, one pulled out |
| Questions people really ask | **Folds**, first one open |
| One sentence worth hearing alone | **Pull quote**: something a real person said, with a byline, or a line lifted from the text |
| A decision | A form on the page itself, showing what it comes to as it changes: a total if prices are known, otherwise dates and amounts |

A page that sells or tells uses five to eight of these. A screen in an app uses two or three.

## Small text over a heading

An eyebrow (`.ok-eyebrow`) earns its line when it says something the heading does not: a date, a place, a kind, a price, a reading time. It is in sentence case, in the text face, 14px. Two facts sit side by side with space between them, the second in secondary.

It belongs on tiles, articles and events, where each one is different. A section heading stands on its own: write the heading so that it needs no label.

## Pictures

- **Kinds.** A photograph the person supplied. Flat geometry, a mark or a plate (`geometry.md`). A real screen. Type. Pick one kind per page, two if one of them is a screen.
- **Frame.** `.ok-media` with `--ratio`. Use two or three ratios on a page: a wide (3/2 or 2/1), a tall (4/5), a square. `--focus: 30% 40%` keeps a face or a detail in view at every width.
- **Crop hard.** Closer than feels safe. Let one picture on the page touch the edge of the window with `.ok-bleed`.
- **A caption says what cannot be seen**: where, when, how large, what was left out.
- **A picture that moves answers something**: the pointer, a slider, a choice, the scroll. Mount one drawing in each frame and let it come to rest.
- `<img>` has `alt`, `width`, `height`, and `loading="lazy"` below the first view. A picture that is not there yet leaves its frame, not a jump.

When the ask needs photographs and none came with it, use geometry in the same frames, say so when you hand over, and name what each photograph should show.

## Cards

A card is for something that can be picked up: opened, bought, moved, compared. Build it as `.ok-tile`: picture, eyebrow, a heading that holds the link, one line. The whole tile is the target and the picture is what moves on hover. It has no box, no border and no fill; its picture gives it its edges.

Inside a set, let the content differ in length and the pictures in shape, and let the mosaic hold them together.

## The two ends

- **Top.** The name, two to four places, nothing else. An announcement goes in one line above it (`.ok-bar`) while it is true.
- **Foot.** `.ok-footer`: the last thing worth saying or the one field (`.ok-ask`), then two or three short lists of places that exist, an address, and the name as wide as the page. The foot is the second most designed part of a page: give it a screen of its own.

## Made by someone

These are the marks of a page that was decided, not generated. Each is something to do.

- The ground is a plain white, black, or a colour measured from the brief. The accent is used once, or is the ground.
- Labels are in sentence case and in the page's own face.
- Facts are set in columns, or joined into a sentence with commas.
- Links and buttons end at the last letter of their words.
- Headlines are one weight and one colour from first letter to last.
- Corners are square or round for a reason that is the same everywhere, and nothing casts a shadow.
- Things are numbered when people refer to them by number, starting at 1.
- One thing arrives. Everything else is there when the page is.
- The words are about this subject. Swap the name for a competitor's and the page stops making sense.

`check.mjs` finds the commonest slips by itself.
