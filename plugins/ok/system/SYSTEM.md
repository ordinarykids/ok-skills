# The OK system

What OK design, OK presentation and OK sizzle share. Type first, then structure, then what answers the hand, then the picture. Minimal and restrained, with one expressive thing in each view. Structure comes from Uber's Base. Character comes from Jason's own work: Hey Dude and First Chair.

`${CLAUDE_PLUGIN_ROOT}` is the folder of the ok package. If it reaches you unfilled, it is two folders above the skill's own folder.

## Craft rules, which always apply

1. One expressive moment per view or shot. Everything else is still or moves for under 200 ms.
2. A grid, with type aligned to it. Generous empty space. Flush left by default.
3. One clear primary action per view. One idea per slide or shot.
4. Few colours: a ground, an ink, and one accent at a time.
5. It reads without motion, sound or colour. Every motion has a reduced-motion version, a film makes sense muted, and status is given in words.
6. Everything works from the keyboard, focus is visible, and contrast is checked.
7. Nothing is fetched from the network. Fonts, logos and images are used only if the person supplied them or they were drawn for the piece.
8. Copy is short, concrete and verb-led. It names one outcome. It makes no claims about price or speed unless the brief gives them. An amount inside the sample content of a screen, such as a total in a basket, is content and has to add up.

The expressive moment is the exception to rule 1's 200 ms: a headline rolling in, a word as wide as the page, or flat geometry that turns into whatever the person points at. Pictures are line work, flat shapes, marks and measured figures in pure ink, or photographs that were supplied: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/geometry.md`. Entrances and sheets that take 200 to 300 ms and then stop are part of "everything else".

## Looks

**Everything is in Plain**, unless the ask, the brief, a brand or a mood board names something else. One project has one look: its page, its deck and its film belong together. The other looks are there to be asked for.

| Look | Character | Reach for it when |
| --- | --- | --- |
| **plain** (the default) | Black on white, one blue, square actions. True to Uber's Base. | Always, until another is asked for. |
| **annual** | Pure black and white with red for what was measured, Helvetica for everything, square corners. Its headings may go up to `--ok-weight-strong`. A Swiss journal, an annual of trademarks. | Editorial, culture, identity, anything with an argument or a wry premise. |
| **paper** | Warm paper, near-black ink, hairline rules, pill actions. Quiet. The Hey Dude ground. | When the project already lives there, or it is read for a long time. |
| **ink** | Paper, reversed. | Showing work, dark rooms, screens of screens, film. |
| **lime** | Ink on acid lime, very large type, very large shapes. Loud. | A launch, a poster, a title, a campaign page. Few words. |
| **line** | White ground, fine line work, one small colour accent, a bold end line. The airiest. | A story, a place, a physical thing. Film. |

The OK looks forbid shadows, gradients, bevels, glass, texture and shaded solids. Depth comes from overlap, scale and how close the lines are.

**The page is also a floor.** It looks printed, and now and then a part of it turns over, opens on a shaft or falls through, with real weight. It stays flat ink: the sides of things are ruled with lines. It is an expressive moment, so there is one to a view, and it starts and ends shut. When and how: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/floor.md`.

**Things can have weight.** Seen from the side, discs, slabs and letters fall, roll, pile up, tip a balance and come to rest, in a film or under the hand on a page. That is an expressive moment too, for a subject with amounts, or where one thing sets off another: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/weight.md`.

A mood board or client brand makes a new look. It can change colour, typeface, shape, imagery and logo, including things the OK looks forbid. The craft rules still apply. How to make one: `${CLAUDE_PLUGIN_ROOT}/skills/design/references/looks.md`.

## Roles

Use the role, never the value. That is what lets any page change look.

| Variable | For |
| --- | --- |
| `--ok-background-primary` | The ground |
| `--ok-background-secondary` | Hovered rows, frames, quiet blocks |
| `--ok-background-inverse-primary` | One reversed block |
| `--ok-background-accent` | The accent, for one meaning in a view |
| `--ok-content-primary` | Text, icons, filled buttons, shapes and lines |
| `--ok-content-secondary` | Supporting text |
| `--ok-content-inverse-primary` | Text on the reversed block |
| `--ok-content-on-accent` | Text on the accent |
| `--ok-border-opaque` | Hairline rules and outlines |
| `--ok-border-selected` | A selected or invalid outline |
| `--ok-spot` | What was measured or constructed in a figure, and nothing else |
| `--ok-focus` | The focus ring |
| `--ok-data-1` to `--ok-data-5` | Charts only |

`.ok-surface-accent` and `.ok-surface-inverse` turn a block over and remap the roles inside it, so the same components work there. `data-look` can also go on any section to nest one look in another.

Also set by the look: `--ok-font`, `--ok-font-reading` (long text), `--ok-weight-regular`, `--ok-weight-medium`, `--ok-weight-strong`, `--ok-radius-action`, `--ok-radius-field`, `--ok-radius-container`, `--ok-hairline`.

## Scale

- **Space:** `--ok-space-1` 4, `2` 8, `3` 12, `4` 16, `5` 20, `6` 24, `8` 32, `10` 40, `12` 48, `16` 64, `24` 96, `32` 128 (px). Inside a group 8 to 16, between groups 32 to 48, between sections 96 to 128.
- **Grid:** `.ok-wrap` holds the page at 1264px with a 48px gutter (24px on a phone). `.ok-grid` is 12 columns, 24px apart.
- **Type:** `.ok-fit` with `data-ok="fit"` (as wide as its column), `.ok-display-l` (56 to 176px), `-m` 52, `-s` 44, `-xs` 36. `.ok-heading-l` 32, `-m` 28, `-s` 24, `-xs` 20. `.ok-label-l` 18, `-m` 16, `-s` 14, `-xs` 12. `.ok-paragraph-l` 18, `-m` 16, `-s` 14, `-xs` 12. Use three or four sizes on a page, and make the jump between them large.
- **Time:** `--ok-dur-1` 100ms, `2` 200, `3` 300, `4` 500, `5` 800. Ease with `--ok-ease-out` to arrive, `--ok-ease-in` to leave, `--ok-ease-in-out` to move between two places. Type, buttons and sheets never bounce. Only a panel of the floor, or a thing with weight, may knock and settle.
- **Deck:** a slide is 1600 by 900, with a margin of 64, and a headline takes the largest size that fits: `${CLAUDE_PLUGIN_ROOT}/skills/presentation/references/slides.md`.
- **Film:** 30 frames a second, counted in beats, with type sized to the frame and a safe edge of 6%: `${CLAUDE_PLUGIN_ROOT}/skills/sizzle/references/shots.md`. A headline line rolls in over 17 frames, lines 3 frames apart, and out over 16. Forms and studies loop in 240.

## Tools

Run with Node 22 or later, from any folder.

| Command | Does |
| --- | --- |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs <prototype\|landing\|board\|motion-study\|film\|deck\|next> <dir> [--look <name or path.json>] [--name <name>]` | Starts a page, with the system copied beside it in `_ok/`. `next` starts a Next.js app instead, with it in `public/_ok/`. `deck` takes `--template pitch\|readout\|showcase\|keynote`. `--name` is the name of the file, in one word, and for a deck it is what stands at the foot of every slide. Write the page's `<title>` yourself. Never overwrites, and stops if the `_ok/` there is an older copy. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs update <dir>` | Brings an older `_ok/` up to date. Look at every page in that folder again after it. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs floor <dir>` | Puts the floor in a page, a film, a deck or a Next.js app that is already there. 5 MB, so only where it is used. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/new.mjs weight <dir>` | Puts weight in a page, a film or a Next.js app that is already there. 224 KB. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/check.mjs <file.html>` | Checks the rules a machine can see. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/shot.mjs <file.html> --out <dir>` | Full-page screenshots at 1440 and 390, of a file or of an app running at `http://localhost:…`. Fails on a console error, a network request or a page that scrolls sideways. `--size 1080x1350` for a still (several with commas), `--widths 820,375` for others, `--reduced` for reduced motion, which also gives a study's still. `--do "<javascript>"` runs a step in the page and shoots what it leads to; repeat it to go on from there. `await` works in it. `--frames 0,30,60` puts frames of a study on one sheet. `--at 0,1.5,3` does that for a page that moves by itself, in seconds after it opens. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/bundle.mjs <file.html>` | One file with everything inside, in `dist/`. |
| `node ${CLAUDE_PLUGIN_ROOT}/skills/sizzle/render.mjs`, `review.mjs`, `plate.mjs` | Make a film into a video, watch it for faults, and film a page being used. For films only: `${CLAUDE_PLUGIN_ROOT}/skills/sizzle/SKILL.md`. |
| `node ${CLAUDE_PLUGIN_ROOT}/skills/presentation/review.mjs`, `export.mjs` | Go through a deck for faults, and send it out as one file, a Next.js app, editable slides or a video, or as all four. For decks only: `${CLAUDE_PLUGIN_ROOT}/skills/presentation/SKILL.md`. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/lib/look.mjs validate <name or path.json>` | Checks a look, contrast included. |
| `node ${CLAUDE_PLUGIN_ROOT}/system/tools/build-css.mjs --look <path.json> --out <dir>/_ok/look.css` | Refreshes a page after its look file changes. |

`shot.mjs` needs `npm install` to have been run once in `${CLAUDE_PLUGIN_ROOT}`, and Google Chrome.

## Where work goes

```
ok/<project>/
  brief.md              from OK research, if there is one
  look/<name>.json      a project look, if there is one
  design/  deck/  reel/ one folder for each making skill
```

`<project>` is a short lower-case name taken from the ask. If the user names a folder, use theirs.

A project look: copy the nearest file from `${CLAUDE_PLUGIN_ROOT}/system/looks/` to `ok/<project>/look/<name>.json`, change it, and validate it. Then pass its path to `new.mjs` with `--look`.
