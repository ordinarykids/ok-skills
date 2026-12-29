# OK skills

Skills for Claude Code. Give it a document and get back something to look at: a Next.js slideshow, slides for Google Slides or PowerPoint, a video, a page or a prototype. One look runs through all of it.

![A ten-slide pitch made with OK presentation](plugins/ok/skills/presentation/examples/pitch.jpg)

## Install

In a terminal:

```sh
claude plugin marketplace add ordinarykids/ok-skills
```

```sh
claude plugin install ok@ok-skills
```

Restart Claude Code, then type `/ok:make` and give it a document.

You need [Node](https://nodejs.org) 22.19 or later and Google Chrome. Video also needs [ffmpeg](https://ffmpeg.org), and reading PDFs needs `pdftotext`, which comes with Poppler. On a Mac, `brew install node ffmpeg poppler` gets all but Chrome.

## What is in it

### ok

| Type this | For example |
| --- | --- |
| `/ok:make` | Here is a report. Turn it into something I can show. This makes a slideshow in Next.js, slides for Google Slides, one file to send, and a video, all from one outline. |
| `/ok:research` | Read my deck and notes. Find groups who adjust podcast speed and show which assumptions need interviews. |
| `/ok:design` | Design the home page of a small museum, with a proper read in it. Or: mock up the booking app in Next.js. |
| `/ok:presentation` | Turn the brief into a ten-slide pitch. Or: make a readout of these findings that the team can edit in Google Slides. |
| `/ok:sizzle` | Make a 30 second film for the museum. Or: here is our page, make a reel for Instagram that shows it off. |

You can also just ask. Claude picks the skill that fits.

Everything starts in the Plain look, which is closest to Uber's Base: black, white and one blue. There are five more (Annual, Paper, Ink, Lime, Line) and a recipe for your own.

![Stills from a film made with OK sizzle](plugins/ok/skills/sizzle/examples/flat-things.jpg)

### team

A small product team: a lead, a researcher, a planner, a designer, two engineers, QA, deploy and a presenter. They pass work to each other through files. It is installed on its own:

```sh
claude plugin install team@ok-skills
```

Then type `/team:team` and a goal. It is new, and uses far more tokens than one session does.

## Get the latest version

```sh
claude plugin marketplace update ok-skills
```

```sh
claude plugin update ok@ok-skills
```

## Change it

- The skills are in [plugins/ok/skills](plugins/ok/skills). They share the look and the engines in [plugins/ok/system](plugins/ok/system), so keep the folders together.
- To run the tests: `cd plugins/ok`, then `npm ci --ignore-scripts`, then `npm test`. They take a few minutes.
- Raise `version` in `plugins/ok/.claude-plugin/plugin.json` with every change, or nobody gets it.
- Only render code that you trust. The skills open pages in Chrome on your computer.

The people, places, companies and numbers in the examples are invented.

## Licence

[MIT](LICENSE). Use it, change it and share it, for work too, as long as the copyright notice stays with it. [Code by other people](THIRD-PARTY.md) is used under its own licences.
