# Trace and analyze

## Analyze

`node scripts/autorig.mjs analyze picture.png` prints JSON:

| Field | Means |
|---|---|
| `mode.use` | `trace` (a figure that can come alive), `trace (whole picture)` (it draws on but nothing separates to move) or `refuse` |
| `fidelity.retention` | how much of the picture's edge detail a quick trace keeps (0-1). Under 0.55: refused |
| `kind`, `flatness` | what the picture looks like (line art, flat colour, shaded) and how flat its colour is |
| `separatedBy` | how the figure came off the background: its colour, closing gaps in line art, or the outline wall |
| `figure` | the limbs found on its skeleton, when there is a figure |
| `flashRisk` | large dark areas that could flash when they move (only a dark picture is flagged) |
| `recommend` | detail and rig level to use |
| `ideas` | idle motions that suit it (sway, flutter of a scarf, a breathing body) |
| `betterPrompt` | for a refusal: the prompt for a line-art or flat-colour version that would pass |

**Why 55%.** The trace reduces a picture to flat regions and ink. Shaded illustration, painting and photographs lose
their look when flattened; below about half the edge detail, the result reads as a poor copy. Line art (about 0.6+)
and flat cartoons (about 0.7) keep it. The bar is fixed: tune the picture, not the bar.

## Trace

`node scripts/trace.mjs trace <image> <drawing.mjs> [options]` writes a pen drawing module (`meta`, `data`, `draw`).

| Option | Does |
|---|---|
| `--detail 1-4` | how fine the regions are (1 bold, 4 fine). Higher means more shapes and a slower draw-on |
| `--colours 8` | colours in the flat-colour trace |
| `--lineart` | ink on paper, for sketches and inked drawings: centre-line strokes. One width per stroke (its average thickness), then always `taper: [0.06, 0.1]`, `wobble: 0.3` and one ink colour |
| `--silhouette night\|blood\|fog` | a deliberate 2-3 tone look on a mood palette; refused if the tones don't separate (under 75%) |
| `--ink tone\|dark\|none`, `--contrast 22` | which edges get ink lines (by contrast, only dark ones, or none) |
| `--width 1920` | the drawing's width (at most 1920) |

The trace refuses over 3,000 shapes. A busy picture at high detail hits it: lower the detail.

`--lineart` keeps a filled silhouette of the ink and, for the draw-on, a stroke along each centre line. That stroke's
width is the line's average thickness in the picture, floored at 1.2 px when drawn. Taper, swell and colour along the
source line are not kept: every stroke uses `taper: [0.06, 0.1]`, `wobble: 0.3` and the darkest ink colour. Line art
also sets `inkEnd: 0.85`, so most of the draw-on is inking. For hero art, redraw the key lines with `p.stroke`.

`--width` defaults to 1920 and the height follows the source, so a small crop is scaled up. A crop of about 700 px
traced at that default became a 1920-wide drawing, and a 6 s draw-on (`--seconds 6`) at detail 3–4 took about
100–125 s. Pass `--width` near the source width. Detail 4 is the finest the trace allows, and it is the slow one.

**Look at the still** (`trace.mjs animate … --still still.png`) beside the original before anything else. The trace
copies the picture, including a bad face or a broken outline: a far eye on the cheek is still a far eye on the cheek.
If the source was wrong, fix the picture or redraw it with the pen; the trace will not correct anatomy. A face that
lost its features, an outline that swallowed a hand, or rock texture that became noise means another detail level or
a cleaner picture.

## Draw-on

`node scripts/trace.mjs animate drawing.mjs out.mp4 [--seconds 6] [--hold 2] [--paper "#f4ecdc"] [--still still.png]`:
pencil, then ink stroke by stroke, then colour, then a hold. Line art spends most of its time inking. The video is
kept only if it passes the flash check (otherwise `<out>.unchecked.mp4`, exit 3).
