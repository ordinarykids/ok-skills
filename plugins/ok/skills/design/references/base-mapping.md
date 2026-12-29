# Where the values come from

OK takes its structure and most of its scale from Uber's open-source Base Web code (MIT licence). Everything about character comes from Jason's Hey Dude work. Values were read from the Base source on 2026-12-21.

| OK | Value | From Base |
| --- | --- | --- |
| `--ok-space-1` `-2` `-3` `-4` | 4, 8, 12, 16px | `scale100` `scale300` `scale500` `scale600` |
| `--ok-space-5` `-6` `-8` `-10` | 20, 24, 32, 40px | `scale700` `scale800` `scale900` `scale1000` |
| `--ok-space-12` `-16` `-24` `-32` | 48, 64, 96, 128px | `scale1200` `scale1600` `scale2400` `scale3200` |
| `--ok-dur-1` to `-5` | 100, 200, 300, 500, 800ms | `timing100` `timing200` `timing300` `timing500` `timing800` |
| `--ok-ease-out` | `0.2, 0.8, 0.4, 1` | `easeOutCurve`, also Hey Dude's own arrive curve |
| `--ok-ease-in` | `0.8, 0.2, 0.6, 1` | `easeInCurve` |
| `--ok-ease-in-out` | `0.4, 0, 0.2, 1` | `easeInOutCurve` |
| `--ok-ease-decelerate` | `0.22, 1, 0.36, 1` | `easeDecelerate` |
| Type sizes, `display-m` down | 52 to 12px | Display, Heading, Label and Paragraph sizes |
| Breakpoints | 600 and 1136px | `medium`, `large` |
| Role names | `backgroundPrimary` and so on | Core semantic tokens |

## Where OK departs from Base, and why

- **Pill actions.** Base buttons have an 8px radius. Hey Dude's are 40px pills.
- **Lighter headings.** Base sets headings at 700. OK uses 400 and 500, and lets size and space do the work.
- **Helvetica Neue.** Uber's own typefaces are proprietary and must not be used.
- **Tight tracking and leading.** From Hey Dude. Base sets neither this tight.
- **`display-l` scales with the window.** Base stops at 96px.
- **Three added roles.** `backgroundAccent`, `contentOnAccent` and `focus`.

## Sources

- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/shared/animation.ts
- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/shared/sizing.ts
- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/shared/typography.ts
- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/shared/borders.ts
- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/shared/breakpoints.ts
- https://raw.githubusercontent.com/uber/baseweb/main/src/themes/light-theme/color-semantic-tokens.ts
