---
name: sizzle
description: Use when asked for a video, sizzle reel, teaser, launch or brand film, product demo video, animated story, title sequence or social clip, from a description, a mood board, a design, a prototype or supplied footage. Also when an existing OK film needs changing, another shape or another length. A deck that should play as a video, slide by slide, is OK presentation.
---

# OK sizzle

A reel is a short film with one idea. One thing is on screen from the first frame to the last, and it keeps turning into the next thing: a line bends, closes into a ring, becomes a wall, and lies flat again under the name. Type is large and does half the work. Pictures are flat and exact: line work, solid shapes, marks, real screens. The sound follows what happens.

`${CLAUDE_PLUGIN_ROOT}` is the ok package. If you see it unfilled, it is two folders above this file's own folder.

**Before anything else, read `${CLAUDE_PLUGIN_ROOT}/system/SYSTEM.md`.** It holds the craft rules, the looks and the roles. Then look at the worked film as a contact sheet: `examples/flat-things.jpg`. It is in the Annual look, so its red is Plain's blue in yours.

## 1. Read the ask

**If they want a deck to play as a video**, with the same slides, that is `export.mjs video` in OK presentation, and not a film of its own.

**If there is an OK film already and it should be shorter, another shape, another colour or put right, go to "Changing a film" below.**

Work in `ok/<project>/reel/`, or the folder you were given, and then everything goes in that one folder. Never write inside the package. Read `ok/<project>/brief.md` if it exists, and look in `ok/<project>/design/` for screens. Open every image, clip, design and link that came with the ask.

Settle these, in writing. Decide what the ask leaves open and say so at the end.

| | If the ask does not say |
| --- | --- |
| **Who** watches it, and what they do next | The one person most likely to |
| **Length** | 30 seconds. 15 for social, 60 only when asked |
| **Shape** | 1920×1080. 1080×1920 if it is for a phone, a story or a feed. Make one shape, and others when asked |
| **Look** | From the brand, the board, or the page and deck the project already has. Otherwise **plain**. Another only when the ask names or describes it: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/looks.md` |
| **What it is made of** | Words and flat drawings, and marks if it is about an identity. A product: the same, with its real screens. If there are none, show none and make none up: film what the product changes. Supplied photographs and clips only where they were given |

A mood board or a brand becomes a look file first: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/looks.md`.

Then write `look.md` in the project folder, in six lines: the look and its file; three adjectives; what each colour is for in this film (the ground, the ink, the one accent, the ground at the turn); the line (fine and dense, or few and heavy); the pace; and what this film never does. From a mood board, say which picture gave you each.

## 2. Find the idea

Read `references/idea.md`. Write `storyboard.md` in the project folder:

1. **The idea**, in one sentence: *"One ___ carries the film. It is ___, then ___, then ___."*
2. **The picture people will remember**, in one line.
3. **Every word** that appears on screen, in order. 25 words or fewer for 30 seconds.
4. **The shots**, as a table: name, beats, what is seen, how it turns into the next, what is heard.

Write three ideas that differ in what carries the film, and take the one that could only be about this subject.

## 3. Build the things

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs film ok/<project>/reel --look <name or path.json>
```

If you were given a folder, use it in place of `ok/<project>/reel`. This makes `film.html`, with the system beside it in `_ok/`. Replace everything in it.

Choose the drawings first, or a floor if things in this film open, turn over or fall (`floor` in `references/shots.md`), or things with weight if they drop, pour, balance or knock each other over (`weight`, same place), from `${CLAUDE_PLUGIN_ROOT}/skills/design/references/geometry.md`: `geometry` and `mark` in `references/shots.md`. Take them from one kind, so that each can turn into the next. Reach for a scene of dots only for something that is many, or deep, or moving through space. Put them in `film.html` as its shots, without words yet, and look at one full-size frame of each:

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/render.mjs film.html try-1.png --frame 45,160,300
```

Each fills its frame, or stands in it with room on every side, and could be a page in a good book. Someone should be able to say what it is doing.

**When the subject has a shape of its own that no arrangement has** (a level that rises, a route, a curve), draw that one thing yourself, flat, with `draw` in `references/shots.md`, and let it carry the whole film: every shot shows it, and each cut keeps it in the same place. This is often the better film.

A person, a vehicle, a tool or a building to live in is filmed or photographed, or shown by what it does.

If the film shows a page, film the page being used: `references/screens.md`.

## 4. Show the storyboard, then build the film

Lay out every shot roughly with `references/shots.md`: its drawing, its beats, its words. Then make a sheet:

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/render.mjs film.html sheet-1.jpg --sheet
```

Show this sheet with the idea in one sentence, and ask whether this is the film. Wait for the answer. When the person said to go straight through, or nobody is there to answer, carry on.

Then build it: camera, cuts, what moves inside each shot. Then the sound, with `references/sound.md`: it is made from the film itself, so a first score is already there.

## 5. Look at it, and fix it

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/review.mjs film.html
```

This watches the film through and names what a person would trip over. Fix all of it. It cannot tell you whether the film is good, so go through `references/checklist.md` with the sheet open, write down every fault, fix them all, make a new sheet and start from the top, until you find nothing. It usually takes three.

Stills do not show movement. For each cut and each thing that moves, make a sheet of frames 3 apart and follow one line or dot across it: `--sheet 100,103,106,109,112,115,118,121`. A sheet of more than 24 frames is too small to judge: it prints the frames it used, so make it again in two halves. If there is a browser to hand, open `film.html` in it and play it.

## 6. Make the video

```bash
node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/render.mjs film.html <project>.mp4
```

Sound is included. Then look at the finished file itself: `ffmpeg -v error -i <project>.mp4 -vf "fps=2,scale=384:-2,tile=8x5:padding=6:color=gray" -frames:v 1 final.jpg`. That is two frames for each second, eight to a row, so 20 seconds need `8x5` and 30 need `8x8`.

| Option | For |
| --- | --- |
| `--size 1080x1920` | Another shape: the words and pictures are laid out again, not cropped. Run `review.mjs --size` and a sheet at that size first, and set `tall` or `wide` on the shots that need it |
| `--small` | A lighter file to send in a message |
| `--audio track.wav --offset 0` | A supplied track in place of the music: `references/sound.md` |
| `--silent` | No sound, when asked |
| `--jobs 3` | How many frames are drawn at once. 5 on a fast computer, 1 on a busy one |
| `--from 0 --to 90` | Part of it, to check quickly |

Rendering never overwrites, so give each version a new name. Take away your tries when you are done.

## 7. Hand it over

Show the video. Then, in no more than five lines: the idea, the look and length, what you decided that the ask left open, that the sound was made in code and measured but not heard, and the names of the film, the last `--sheet` and `film.html`.

Say plainly what was invented: names, dates, amounts and places that were not in the ask.

## Changing a film

1. **Copy the whole folder** to a new one beside it, `reel-story/` or `reel-15s/`, without its videos and sheets. Work in the copy. The first film stays exactly as it was.
2. **Keep its kit.** `_ok/` is the system as it was when the film was made, so `references/shots.md` may describe things it does not have. If you need one, run `new.mjs update` on the copy, then compare a sheet with the old one: dots may be larger or smaller, and `size` or `gap` on a solid puts that right.
3. **Read** its `storyboard.md`, and look at its sheet. Write down the idea in one sentence, the picture people remember, and the last thing seen. Those stay.
4. Change it, one kind of change at a time:

| Asked for | Do this |
| --- | --- |
| Shorter | Take out whole shots, not a little from each. First what repeats, then what the words say and the picture shows too. Every shot left keeps three beats or more. `references/idea.md` says how many shots and words suit each length. If a scene counts in `frame`, taking a shot out moves everything after it, so count from the shot's own `beat` instead. Two lines of words may share one picture |
| Another shape | Make a sheet with `--size` before changing anything. Then set `tall` or `wide` on the shots that need it. A `fit: false` scene is usually as wide as the frame it was made for, so expect to lay it out again: 900 by 1,600 units, upright |
| Another look | Change `data-look` on `<html>`. For a project look, also write it with `build-css.mjs --look <path.json> --out _ok/look.css`, copy the look file to `_ok/look.json`, and link `look.css` after `ok.tokens.css`. From dark to light everything named `inverse` turns over, so check each `tint` and each colour in `draw`. A pale accent cannot be seen as a line on white: fill a shape with it, or make it the ground |
| Another track | `references/sound.md` |

5. Go on from step 5. Say what was cut and what was redrawn, and that the first film is untouched.

## What to read when

| File in `references/` | When |
| --- | --- |
| `idea.md` | Step 2, always |
| `shots.md` | Steps 3 and 4, always |
| `screens.md` | The film shows a page, an app, a clip or a photograph |
| `sound.md` | Step 4, always |
| `checklist.md` | Step 5, on every pass |

## Common mistakes

| Seen | Do this |
| --- | --- |
| A row of shots with nothing in common | Pick the thing that carries it, and give both sides of each cut a drawing of the same kind |
| The film opens on a logo or a title | Open on the thing. The name comes last |
| Words that say what the picture shows | Cut the words, or let them say the other half |
| A new thing every two seconds | Fewer shots. Let one change take its time, then two quick ones |
| A little picture floating in the middle | Let it fill the frame, or give the frame to the words |
| Dots arranged into an object or a person | Show what it does, as lines or shapes, or film the real one |
| The example's rings, or its staircase, turned up in another film | Go back to step 2 |
