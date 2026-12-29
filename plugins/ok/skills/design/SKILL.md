---
name: design
description: Use when asked to prototype a screen, app or flow, mock something up in React or Next.js, make a look and feel, design a landing page, site or editorial page, lay out content, cards, carousels or a footer, draw geometric patterns, marks or annotated figures, make a page whose panels flip, open or fall, or where things drop, pile up, tip and can be thrown with real weight, make a motion study or motion graphic, write interface or marketing copy, make a still for social or print, or turn a mood board or brand into a look. Works in the OK looks (Plain, Annual, Paper, Ink, Lime, Line) or a project's own.
---

# OK design

Type first, structure second, then what answers the hand, then the picture. Restrained enough to look like a Swiss manual, with one expressive thing in each view and many small exact ones. Pictures are pure ink on a plain ground: line work, flat shapes, marks, measured figures, or photographs that were supplied.

`${CLAUDE_PLUGIN_ROOT}` is the ok package. If you see it unfilled, it is two folders above this file's own folder.

**Before anything else, read `${CLAUDE_PLUGIN_ROOT}/system/SYSTEM.md`.** It holds the craft rules, the looks, the roles, the scale and the tools. Everything below assumes it.

## 1. Read the ask

Work in `ok/<project>/design/`, or the folder you were given. Read `ok/<project>/brief.md` if it exists. Open every image and file that came with the ask.

Settle these four, in writing, before touching a page. Decide what the ask leaves open and say so at the end; ask only when a wrong guess would waste the whole piece.

- **Who** is looking, and what they do next. One person, one thing.
- **What to make:**

  | The ask | Make | Start with |
  | --- | --- | --- |
  | A screen, a flow, an app | A working prototype, every state real | `new.mjs prototype` |
  | A React or Next.js mock-up, an app with several routes | A Next app that runs | `new.mjs next`, and `references/react.md` |
  | An article, a report, a collection, a site with a lot to read | A page of varied sections | `new.mjs landing`, and the pictures in `examples/` |
  | A landing page, a launch, a campaign | A page whose first view does the work | `new.mjs landing` |
  | A look and feel, a style, a brand direction | A board of type, colour, parts, screens and motion | `new.mjs board` |
  | A motion graphic, a title, a loop | A study that can be stepped, frame by frame | `new.mjs motion-study` |
  | A still for social or print | One full-screen view, shot at its real size | `new.mjs motion-study`, held on its still |
  | Words | `copy.md` | `references/voice.md` |
  | A mood board or brand to follow | A look file, then a board to prove it | `references/looks.md` |

- **The look.** Plain, unless the ask, the brief or a brand names another, or the project already has one: `references/looks.md`. Several of the finished examples are in other looks. Take the layout from them, and not the look.
- **The size.** For a screen in an app, it is used on a phone first and has to be right on a desktop too.

## 2. Decide the one moment

Finish this sentence: *"When the person ___, the ___ becomes ___."* It names something they do on this page, a thing on it, and what changes. For a museum of flat things: when they move the second circle, the sentence beside it recounts what the two share.

- Take it from how the subject **behaves**, not from what it looks like. A podcast app has overlap, speed and silence. A coffee roaster has time, temperature and a curve. A bank has two sides that agree.
- In a **landing page** or **study**, it is the largest thing in the first view: a line of type, or one arrangement that fills its frame to the edge.
- In a **working screen**, it belongs to the one setting, number or list that matters most. The rest is type, rows and space.
- In a **flow**, it is one thing that stays through every step and changes with each choice. Build the steps with `data-ok="steps"` in `references/components.md`.

Read `references/geometry.md` now and choose the picture, or decide that type carries it alone. When the subject has an underside (what is hidden, what comes due, a question and its answer), read `references/floor.md`: the page itself can open. When it has amounts, or one thing sets off another (what is heavier, what piles up, what tips the balance), read `references/weight.md`: things can fall, and be picked up. Then add **three or four small ones**: a number that follows, a grid that re-sorts, a tile that turns, a word that rolls over.

## 3. Compose

Read `references/composition.md`. Before any markup, write the page as a list: for each section, what the content is, which pattern it takes, and its columns. Read the list back: no two neighbours alike, five to eight sections for a page that tells or sells, two or three for a screen.

Then run `new.mjs`, and replace everything in the starter: the words, the subject, the pictures, the order. The starter shows how the parts connect. Open the pictures in `${CLAUDE_PLUGIN_ROOT}/skills/design/examples/` to see how far apart finished pieces can be, and choose a layout this subject asks for that none of them has.

A motion study is one drawing, one or two lines and nothing else: skip to step 4. Any other page has:

1. **One line that owns it.** The title or its one fact, flush left, four to twelve times the size of the text.
2. **One filled button** in view. In an app on a phone it may hold the foot of the screen, where a thumb is. Everything else that can be pressed is an outline, a link or a row.
3. **Text set to be read**, in `.ok-prose`, wherever there is more than two sentences.
4. **In an app: what matters often, in view,** three to five things, as rows or fields. **What matters rarely, one step away,** behind plainly named rows that open a sheet.
5. **Space on one side,** on purpose, somewhere in every view.
6. **A foot that was designed,** if it is a page.

Use the ready-made parts for every control, and roles for every colour: ground, ink, and the accent for one meaning. A cover, an avatar or a missing photograph is geometry, a mark or a letter, in ink on the ground.

Write the words as you go, with `references/voice.md` open. All content is real: names, dates and amounts that fit together.

## 4. Make it answer

Most of it is already in the parts. Add from `references/micro-interactions.md` what the person's own actions call for: a setting that changes the picture, a number in a sentence that follows a drag, a word that rolls over, a toast when something finishes that they cannot see.

Put `data-ok-moment` on the one expressive element.

Everything drawn works. Each control changes something, each row opens something, and empty, wrong and finished states exist for whatever the page is about.

## 5. Look at it

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/check.mjs <file.html>
node ${CLAUDE_PLUGIN_ROOT}/system/tools/shot.mjs <file.html> --out <dir>
```

Open both pictures, 1440 and 390, and look at them properly. Then use the page: in the app's browser if there is one, or with `shot.mjs --do "<javascript>"`, once for each thing a person would do. Choose something quickly, change your mind halfway, open and close what opens, go through it with Tab, press Pause. `--do` runs a script, not a hand: to try a real drag, a tap or Tab without a browser, write a few lines with `playwright-core`. Look at the states you reached, and at the page with `--reduced`. For a study, look at `--frames 0,30,60,…` on one sheet.

For a Next.js app, build it, start it, and give `shot.mjs` each address.

## 6. Check it

Go through `references/checklist.md` with the pictures open. Write down every fault, fix them all, shoot it again and start the list from the top. You are done when a full pass finds nothing. Expect two or three passes; the first is never clean.

## 7. Hand it over

```bash
node ${CLAUDE_PLUGIN_ROOT}/system/tools/bundle.mjs <file.html>
```

Give the bundled file from `dist/`, which opens anywhere with nothing else. For a Next.js app, give the folder, the two commands that start it and a picture of each screen. Show it if you can. Then three lines, unless you were asked for something else:

1. The moment, and why it is that one.
2. The look, and the layout choice that shaped the page.
3. What you decided that the ask left open, or what is not real yet.

## What to read when

| File in `references/` | When |
| --- | --- |
| `composition.md` | Always, unless the piece is only words |
| `geometry.md` | Before making or choosing any picture |
| `components.md` | Before writing any markup |
| `react.md` | The piece is a React or Next.js app |
| `floor.md` | Something should flip, open, fall through or stand up out of the page |
| `weight.md` | Things should drop, roll, pile up, pour, balance or be thrown |
| `forms.md` | Only for dots in depth, in a film or a study |
| `voice.md` | Before writing any words |
| `micro-interactions.md` | At step 4, or when anything moves |
| `looks.md` | To choose a look, or to make one from a board or brand |
| `checklist.md` | At step 6, every time |
| `base-mapping.md` | Only to trace a value back to Uber's Base |
