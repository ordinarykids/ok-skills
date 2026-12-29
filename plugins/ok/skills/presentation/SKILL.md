---
name: presentation
description: Use when asked for a deck, slides, a presentation, Google Slides, a PowerPoint or Keynote file, a Next.js slideshow, a pitch, a research readout, a case study or design showcase, a talk or a keynote, from a brief, notes, findings, a design or an older deck. Also when an existing OK deck needs changing, shortening, translating to another format or another look, or playing as a video.
---

# OK presentation

A deck is one argument, said in headlines. Type is large and does most of the work. Pictures are flat and exact, and one drawing runs through the whole deck, turning into the next picture as the slides change. One outline makes every version: a page that plays, one file that plays anywhere, a Next.js app, editable slides for Google Slides, Keynote or PowerPoint, and a video.

`${CLAUDE_PLUGIN_ROOT}` is the ok package. If you see it unfilled, it is two folders above this file's own folder.

**Before anything else, read `${CLAUDE_PLUGIN_ROOT}/system/SYSTEM.md`.** It holds the craft rules and the looks. Then look at the four worked decks: `examples/pitch.jpg`, `readout.jpg`, `showcase.jpg`, `keynote.jpg`.

## 1. Read the ask

**If there is an OK deck already, go to "Changing a deck" below.**

Work in `ok/<project>/deck/`, or the folder you were given, and then everything goes in that one folder. Never write inside the package. Read `ok/<project>/brief.md` if it exists, and look in `ok/<project>/design/` and `reel/` for screens and film. Open every file that came with the ask. Word, PowerPoint and PDF files: `node ${CLAUDE_PLUGIN_ROOT}/skills/research/read.mjs <file>`.

Settle these, and say at the end what you decided.

| | If the ask does not say |
| --- | --- |
| **Who** is in the room, and what they decide or do next | The one person most likely to |
| **Which template** | From the table below |
| **Presented or read alone** | Presented: few words, the rest in the notes. Read alone: headlines that tell the story by themselves, and a sentence under each |
| **How long** | About a minute a slide. A pitch 10, a readout 12, a showcase 8, a keynote 10 to 20 |
| **What it goes out as** | The page that plays. Google Slides, PowerPoint or Keynote as well when one of them is named, or when others will edit it |
| **Look** | Plain, or the look the project already has. A brand or mood board becomes a look first: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/looks.md` |

| Template | For | Runs in this order | Moves |
| --- | --- | --- | --- |
| `pitch` | Winning a yes | What is wrong, what you saw, the idea, how it works, proof, the ask | The new slide pushes in from the edge, headlines roll |
| `readout` | A decision, from evidence | The answer and the decision, what was done, findings, what they do not show, choices, next steps | Quiet |
| `showcase` | Showing work | The whole piece, one detail at a time, using it live, before and after, who made it | A picture opens to fill the frame. Black ground |
| `keynote` | A room listening to a person | One thought a slide, in parts, with a turn near the end | Bars wipe, very large type |

## 2. Write the argument

Read `references/story.md`. Write `story.md` in the project folder: who it is for and what they do at the end, in one line; then every headline, in order, and nothing else. Read them out loud. They are the talk. If one can be taken out without the next one stumbling, take it out.

Every number, quote, name and date comes from the ask or its files. When the argument needs one that is missing, write the slide so that it stands without it, and list the gap when you hand over.

## 3. Build it

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs deck ok/<project>/deck --template pitch [--look <name or path.json>] [--name "<Name>"]
```

`--name` is what stands at the foot of every slide: the client or the talk, in words.

This makes `deck.html`, `deck.js` and the system beside them in `_ok/`. `deck.js` is the outline, filled with a finished example. Replace every slide of it, and leave `deck.html` alone except for the style block. `references/slides.md` has every layout, picture and way of moving, with what each takes.

For one change where the argument turns over or falls through, `turn: 'flip'` or `'drop'`: run `new.mjs floor ok/<project>/deck` first.

Give each slide the layout its content asks for. Choose the pictures together, before placing any: two or three drawings that behave like the subject, from `${CLAUDE_PLUGIN_ROOT}/skills/design/references/geometry.md`, on the slides that carry the argument. Real photographs, screens, films and live prototypes come before any drawing. The slides between them are type alone.

Write the notes as you go: what is said out loud, and where each number comes from.

## 4. Look at it, and fix it

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/presentation/review.mjs deck.html
```

This goes through every slide at its last step, names what would trip the room, and writes `sheet.jpg`. Fix all it names. It cannot tell you whether the deck is good, so go through `references/checklist.md` with the sheet open, write down every fault, fix them all and make a new sheet, until you find nothing. It usually takes two or three.

`--slides 4,5` shows a few of them larger. `--between 5` shows six moments of the change into slide 5: look at the change into each slide with a picture.

If there is a browser to hand, open `deck.html` and go through it with the arrow keys.

## 5. Send it out

| Asked for | Do |
| --- | --- |
| To present, or to send as one file | `node ${CLAUDE_PLUGIN_ROOT}/skills/presentation/export.mjs one deck.html <project>.html` |
| Next.js, or slides that are real components | `export.mjs next deck.html <new folder>`. Start it, and look at it with `review.mjs http://localhost:3000` |
| Google Slides, PowerPoint, Keynote | `export.mjs slides deck.html <project>.pptx`, then look at every slide of it: `review.mjs <project>.pptx` |
| A video of the deck | `export.mjs video deck.html --sheet`, look at `video.jpg`, then `export.mjs video deck.html <project>.mp4`. `--seconds 60` makes the whole fit a length |
| Several of these, or all | `export.mjs all deck.html <new folder>` makes the one file, the Next.js app in `nextjs/`, the slides and the video. It takes the options of `video` |
| A PDF | Open the one file in Chrome and print it. Each slide is a page |

A film with an idea of its own, or an upright one for a phone, is OK sizzle.

`references/handover.md` says what each keeps and loses, how long slides stay in a video, how a PowerPoint file becomes a Google Slides deck in someone's Drive, and how to check it. Read it before any of these but the first.

**The notes travel inside every one of these files but the video.** If it leaves the team, take out of them what should not.

## 6. Hand it over

Show the sheet. Then, in no more than six lines: the argument in one sentence, the template and look, what you decided that the ask left open, what is missing or was invented, and the files. If they were given a deck that plays, add the keys once: arrows to move, O for all slides, S for the notes and clock in a window of their own, F for full screen.

## Changing a deck

1. **Copy the folder** to one beside it (`deck-2/`), and work in the copy. The first stays as it was. For a word or a number, change it in place.
2. Read `story.md` and `deck.js`, and look at the sheet.
3. Change the outline, one kind of change at a time:

| Asked for | Do this |
| --- | --- |
| Shorter | Take out whole slides, not a line from each. Then read the headlines again |
| Another look | Change `data-look` on `<html>` in `deck.html`. For a project look, write it with `build-css.mjs --look <path.json> --out _ok/look.css`, copy the file to `_ok/look.json`, and link `look.css` after `ok.tokens.css` |
| Another template | Change `template` in `deck.js`, then the order of the slides |
| An old deck in this style | Read it with `read.mjs`. Keep its facts, sources and order of argument. Write the headlines again. Say what you left out |
| Someone edited the Google Slides | Their copy is now the deck. Read it, and carry the changes back into `deck.js` before making anything new |

4. Go on from step 4. After an older `_ok/`, run `new.mjs update <folder>` only if you need something it does not have, and look at every slide again.

## Common mistakes

| Seen | Do this |
| --- | --- |
| A headline that names a topic: "Results", "Our approach" | Say what is true: "Half of the wait is in the drawer" |
| The same layout again and again | Let the content choose: one number, a comparison, a sequence, a quote |
| A drawing on every slide | Three slides with one, and the rest in type |
| Words on the slide that are also said | Leave the words to the voice, or the voice to the words |
| The example's rings, lens or post office turned up in another deck | Go back to step 3 |
| A list of five things under a headline | Five slides, or a `rows` with one fact each, or say it in the notes |
| The last slide says "Thank you" and nothing else | End on what you want from them |
