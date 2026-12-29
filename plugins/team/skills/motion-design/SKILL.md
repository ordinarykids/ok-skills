---
name: motion-design
description: How this team specifies and builds motion. Use for UI transitions, micro-interactions, animated explainers and short video.
---

# Motion design

Edit this file to hold your own taste and tools. The agent follows whatever is written here.

## First decide which kind

| Kind | Deliverable | Default tool |
| --- | --- | --- |
| In-product motion | A motion spec in `design.md`, built by the front-end engineer | The animation approach the repo already uses, otherwise CSS transitions |
| Standalone animation | A file that plays on its own | Whatever the brief names. If it names nothing, ask the lead. |
| Video | A rendered file plus its source | Whatever the brief names. If it names nothing, ask the lead. |

## Motion spec format

One row per animated element:

| Element | Trigger | Property | From → To | Duration | Easing | Delay |
| --- | --- | --- | --- | --- | --- | --- |

Then one line on purpose for each: what does this movement tell the person?

## Standards

- Every animation has a job: show where something came from, confirm an action, direct attention or cover a wait. If it has none, cut it.
- Interface motion is short. Start around 150 to 300 ms for transitions and go longer only for large moves across the screen.
- Ease out for things entering, ease in for things leaving. Avoid linear except for continuous loops.
- Animate transform and opacity. Avoid animating layout properties.
- Always specify the reduced-motion version. Usually a fade or an instant change.
- Stagger groups by a small fixed step, and cap the total so long lists do not crawl.
- For video: write the script and a shot list first, get the lead's approval, then build.
