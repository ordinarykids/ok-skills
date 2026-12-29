# Looks

## Choosing one

If the ask or the brief names a look, a brand or a mood board, that decides it. If the project already has a page, a deck or a film, take the look that has. Otherwise it is **plain**.

The others are for when they are asked for, by name or by what the words describe:

| The ask says | Look |
| --- | --- |
| A journal, an annual, editorial, Swiss, black and white with red | **annual** |
| Loud, a poster, stop people | **lime** |
| Dark, night, a black room | **ink** |
| Airy, fine line drawing | **line** |
| Warm, paper | **paper** |

One look for the whole page. A single section can be nested in another look with `data-look`, if it is the expressive moment.

## Making one from a mood board or a brand

1. **Open every image** and look at it full size. For each, write one line: ground, ink, accent, line or photo or shape, how much is empty, what is loud.
2. **Find what repeats.** A look is what the images share. If they disagree, say which way you went.
3. **Take the three colours by measuring, not by eye.** Ground is the colour that covers most of the frame. Ink is the colour most used for lines and text: dark on a light ground, light on a dark one. Accent is the one saturated colour, usually a small area. For a PNG or JPEG:

   ```bash
   ffmpeg -v error -i board.png -f rawvideo -pix_fmt rgb24 - | python3 -c "
   import sys, collections
   d = sys.stdin.buffer.read()
   px = collections.Counter(zip(d[0::3], d[1::3], d[2::3]))
   real = [(c, n) for c, n in px.items() if n > len(d) / 3 / 20000]
   show = lambda name, key: print(name, *('#%02X%02X%02X x%d' % (*c, n) for c, n in sorted(real, key=key)[:5]))
   show('most used', lambda x: -x[1])
   show('darkest', lambda x: sum(x[0]))
   show('most colourful', lambda x: min(x[0]) - max(x[0]))"
   ```

   Photographs and video stills shift colours a little. Take the value that recurs across images. Ink is the one used most for type and drawing, which is not always the darkest.

   If the ground, the ink and the accent all come out within a few shades of a built-in look, use that look as it is and say so. If one differs, copy that look and change the one.
4. **Copy the nearest look file** to `ok/<project>/look/<name>.json`. Set `name` (lower-case, not one of the six), `label` and the three colours, then derive the rest:

   | Role | From |
   | --- | --- |
   | `backgroundPrimary`, `contentInversePrimary` | Ground |
   | `contentPrimary`, `backgroundInversePrimary`, `borderSelected`, `focus` | Ink |
   | `backgroundAccent` | Accent |
   | `contentOnAccent` | Ink or ground, whichever reads better on the accent |
   | `backgroundSecondary` | Ground, moved about 4% towards ink |
   | `borderOpaque` | Ground, moved about 15% towards ink |
   | `contentSecondary` | Ink, moved towards ground until it is just above 4.5 to 1 on both backgrounds |
   | `data` | Five colours from the board, or leave the ones there |

5. **Then the rest of its character:** `type.family` (a typeface that was supplied, or the nearest one every computer has), weights, `shape` radii, `imagery.style` (`geometry`, `type`, `dot-field` or `photo`) with a one-line `note`, `motion.character` (`quiet` or `loud`), `sound.note`. `forbid` keeps anything the board does not clearly call for.
6. **Validate** with `look.mjs validate`. A contrast failure names the pair and the ratio. Darken or lighten the text role, not the ground. If the accent cannot carry text, it is for shapes only; `contentOnAccent` still has to pass.
7. **Prove it.** Make a board in the new look: `new.mjs board <dir> --look <path.json>`. Fill the screens and the motion with the board's own subject. Put it next to the mood board and compare: would they sit on the same wall?

A supplied font goes in the page's folder with an `@font-face` in the page. A supplied logo is used as it came. Never redraw a logo, and never guess at a brand's font by name.
