# Sending it out

| | Keeps | Loses |
| --- | --- | --- |
| **One file** `export.mjs one` | Everything, notes included. No network needed | Nothing. A film inside it makes it large |
| **Next.js** `export.mjs next` | Everything, and any slide can be a React component | |
| **Slides** `export.mjs slides` | Words, bars, lines, circles and tables stay editable. Each headline is the slide's title. Notes, and what each picture shows in words | Movement. Type becomes Arial, and Georgia for a serif. Headlines keep their lines, and longer text may break somewhere else. Headlines look heavier: Arial has no medium, and bold is the nearest. Drawings, films and live pages become pictures. An `own` slide becomes one picture |
| **Video** `export.mjs video` | Every slide, step, change and moving drawing, at 30 frames a second, with quiet music made in code. A film on a slide plays | The notes. The sound of a film on a slide. A live page stands still: film it being used with `plate.mjs` in OK sizzle, or give the slide a `film` |

## Presenting

Arrows, space or a click move on. O shows all slides. S opens the notes, the next slide and a clock in a window to keep on your own screen, and both windows move together. F is full screen, B is black, R starts the clock again. A link ending in `#7` opens at slide seven. On a phone, swipe.

## Next.js

In the new folder: `npm install`, then `npm run dev`. The outline is a copy, in `app/deck.js`. **The deck stays the master**: change `deck.js` beside `deck.html`, and make the app again in a new folder, so that the slides and the video say the same. Only when somebody goes on building in the app is its copy the master, and then the other forms no longer follow it. Say so when you hand it over. A slide of your own is a component in `app/slides.jsx`, used with `{ layout: 'own', slide: 'Meter', title, steps: 2, notes }`. `useStep()` says which step it is at. Run `npm run build` once before handing it over. Put it on the internet only when asked, and then say that the notes are on it.

## Google Slides

Google Slides opens a PowerPoint file and turns it into its own.

1. Make the file: `export.mjs slides deck.html <project>.pptx`.
2. **Putting it in someone's Drive is theirs to say yes to.** If the ask was for Google Slides in Drive, that is the yes. Otherwise hand over the file and offer.
3. With a Google Drive connection that can upload a file and convert it, upload it as `application/vnd.openxmlformats-officedocument.presentationml.presentation` and let Drive convert it. If the file is too big to send that way, or there is no such connection, say so and give the two steps: put the file in Drive, then Open with, Google Slides.
4. Change nobody's access. A new file is private, and the link you give works for its owner.
5. **Look at it.** If the connection can show a slide as a picture, look at the title, a slide with a table, one with a chart and one with a drawing. Compare the number of slides, and read the notes of one. Say which you looked at.

To change a deck that is already in Google Slides, change that one, only where asked, and leave everything else as you found it.

**Look at every slide of the PowerPoint file** before it goes anywhere: `review.mjs <file>.pptx` draws them all on one sheet, on a Mac, without PowerPoint. What goes wrong is a word alone on the last line of a paragraph. Say it shorter in `deck.js`, or break the line there with `\n`, and make the file again. The Mac's full preview puts shapes from one slide on another, which is the previewer's own mistake and not the file's.

## Video

The deck plays by itself, so nobody is there to explain it. Read the slides without their notes. What does not stand alone needs a `body`, or has to go.

1. `export.mjs video deck.html --sheet` prints when each slide begins, how long it stays, and which go by before they can be read. It draws both sides of every change in `video.jpg`. Look at the first frame: it is what people see before they press play. It is two thirds of a second in, so a drawing of your own has to be mostly there by `drawn` 0.6.
2. A slide stays as long as it takes to read it, but not under 3 seconds or over 11, a little more with steps, and as long as its film. One with more to read than that is named: say less, or give it `stay: 14`, in seconds, steps included. `--seconds 60` makes the whole come to a minute. Then every slide gives up the same share, and those that have become too short to read are named. Ten slides of headlines are about a minute and a quarter. With a sentence under each, they are nearer two.
3. Make it. It takes about as long as it lasts. `--size 1280x720` is quicker, and `--small` is for sending in a message.

`sound: { music: 'pulse' }` on the deck gives it a beat. `'still'` is the default and `'none'` leaves the changes alone to be heard. `--silent` leaves all of it out, and `--audio track.wav` puts a supplied track in place of the music. For a voice, record it against the times that were printed, and set `stay` to fit.

A deck is 16 by 9, and so is its video. Laying it out again for a phone is a film: OK sizzle.

## Notes

Notes are in all of these but the video. Before a deck goes to anyone outside, read them as that person would. Take out the names of people who took part in research, anything that says who they are, and where the recordings are kept, unless they agreed to it. A number for each person ("P7") is enough.
