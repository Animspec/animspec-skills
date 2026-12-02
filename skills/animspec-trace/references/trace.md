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
| `--lineart` | ink on paper: centre-line strokes (the drawing is drawn as lines, not coloured in) |
| `--silhouette night\|blood\|fog` | a deliberate 2-3 tone look on a mood palette; refused if the tones don't separate (under 75%) |
| `--ink tone\|dark\|none`, `--contrast 22` | which edges get ink lines (by contrast, only dark ones, or none) |
| `--width 1920` | the drawing's width (at most 1920) |

The trace refuses over 3,000 shapes. A busy picture at high detail hits it: lower the detail.

**Look at the still** (`trace.mjs animate … --still still.png`) beside the original: a face that lost its features,
an outline that swallowed a hand, or rock texture that became noise all mean another detail level or a cleaner picture.

## Draw-on

`node scripts/trace.mjs animate drawing.mjs out.mp4 [--seconds 6] [--hold 2] [--paper "#f4ecdc"] [--still still.png]`:
pencil, then ink stroke by stroke, then colour, then a hold. Line art spends most of its time inking. The video is
kept only if it passes the flash check (otherwise `<out>.unchecked.mp4`, exit 3).
