---
name: ux-design
description: How this team specifies UX. Use when designing a flow, a screen or a component before it is built.
---

# UX design spec

Edit this file to hold your own taste and house rules. The agent follows whatever is written here.

## Before designing

1. Name the person and the one job they are doing on this screen.
2. List what already exists in the repo: design tokens, components, layout patterns, voice. Reuse first.
3. Find the hard part of the flow (the decision, the wait, the error) and design that first.

## What `design.md` contains

1. **Flow.** Numbered steps from entry to done, including the failure path.
2. **Screens.** For each: purpose, content in priority order, the primary action, and which existing components it uses.
3. **States.** Empty, loading, partial, error, success, and first use. Every screen gets all that apply.
4. **Copy.** The real words for headings, buttons, errors and empty states. No placeholder text.
5. **Layout.** Behaviour at phone width and desktop width. Say what reflows and what hides.
6. **Accessibility.** Focus order, keyboard path, labels, contrast, target size.
7. **Motion.** Per the motion-design skill, or "none".
8. **Decisions.** What you chose and what you rejected, one line each.

## Standards

- One primary action per screen.
- Use the repo's tokens for colour, type and spacing. Propose a new token only with a reason.
- Voice-first surfaces: specify what is said, what is shown while listening and speaking, and how the person interrupts.
- A static HTML mock is worth making when layout or hierarchy is the question. Keep it to one file with no build step.
