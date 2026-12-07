# The comic script (`comic.md`)

Plain text. A header, then pages (`# `) holding panels (`## `). Lines starting `<!--` are ignored.

## Header

| Line | Meaning |
|---|---|
| `title: The Early Rise` | Drawn across the top of page 1, and the dialogue's title |
| `bible: bible.md` | The cast. Every speaker must be in it; voices come from it |
| `storyboard: storyboard.md` | Needed for a final motion comic (`preprod.mjs board from-comic`) |
| `direction: direction.md` | Needed for a final motion comic: the user's answer, quoted |
| `accent: #e8452c` | Sound-effect fill, and the stick figure's `accent` colour |
| `paper: #fbf7ee` | The page colour; panel backgrounds are tinted from it |
| `style: manga` | How `art: face` panels are drawn: `manga` (screentone, thin ink) or `pop` (Ben-Day dots, heavy outline) |

## Pages

`# Page 1` starts a page (the text is its name in the storyboard). `layout: 2,1,2` under it sets panels per row, top
to bottom; it must add up to the page's panel count. Without it: 1 → one, 2 → two rows, 3 → 1+2, 4 → 2+2,
5 → 2+1+2, 6 → 2+2+2, 7 → 2+3+2, 8 → 3+2+3, 9 → 3+3+3. At most 9 panels a page.

## Panels

`## ` starts a panel (any text after it is a note to yourself). Then any of:

| Line | Meaning |
|---|---|
| `art: stickman <action> [x] [style] [colour]` | A stick figure. action: any animspec stickman action (idle, wave, point, present, look, dance, jump, ...). x: 0–1 across the panel (0.5). style: classic, bold, outline, chibi, pixel, joints (bold). colour: fg, accent, fg2 (fg) |
| `art: pack <dir> <part> [cell] [x] [height]` | A part from a character pack (animspec-character, pixel-sprite): `cell` of its sheet (0), standing at x (0.5), `height` of the panel (0.85) |
| `art: image <file> [contain]` | A picture (a trace, or one the user owns), cropped to fill, or whole with `contain` |
| `art: spec <spec.json> [frame]` | Any animspec spec, drawn at one frame (12) |
| `art: face <Name>[@expression] [x], ...` | Up to 3 faces from the bible (each character's `face:` line), head and shoulders on the panel's bottom edge. expression: neutral, happy, angry, surprised (the bible's). x: 0–1 (evenly spaced). Each balloon sits over its speaker, and its tail points at their mouth. The header's `style: manga` or `pop` picks the drawing (manga). See [faces.md](faces.md) |
| `art: blank` | No art: a caption-only or establishing panel |
| `bg: #2b3350` | The panel's background (default: the paper tinted with the accent) |
| `tone: flat` | No halftone (default `halftone`) |
| `say Pip: Morning!` | A speech balloon |
| `think Pip: He loves it.` | A thought balloon: scalloped, with bubbles for a tail |
| `shout Moss: TOO EARLY!` | A burst balloon, slightly larger text |
| `say Moss @0.7,0.55: ...` | Point the tail at (x, y) in the panel, 0–1, instead of the art's head |
| `caption: Three a.m.` | A narration box, top left; several stack |
| `sfx: POOF [x,y]` | Sound-effect lettering with speed lines, centred at (x, y) (0.7, 0.3); 12 letters at most |
| `seconds: 3` | A silent panel's hold in the motion comic (2.5 without voices) |

Balloons are read in the order written, so write them in the order spoken: the first sits highest, and they alternate
left and right down the panel. In the motion comic they appear in that order.
