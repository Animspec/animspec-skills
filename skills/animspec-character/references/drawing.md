# Drawing a cartoon character

A character is a **drawing module**: one `.mjs` file that draws on a 1000 x 1000 page with the pen. The kit renders it
into a pack (`scripts/character.mjs draw`). Start from the example for your era in `examples/`.

```js
export const meta = { name: "Whistle", era: "hose", frames: 8, fps: 12 };   // frames > 1 makes a loop
export function set(p, h) { /* optional backdrop: drawn on the card and draw-on only, never in the cutout */ }
export function draw(p, { frame, frames, oval, shift, mirror }) {
  const sw = Math.sin((frame / frames) * Math.PI * 2);               // a loop: move parts by frame
  p.fill(oval(500, 565, 200, 175), "#1a1410");                       // shapes, back to front
  p.stroke(`M 326 600 C 260 612 ${222 + sw * 8} 560 226 486`, 16, { taper: [0, 0], wobble: 0 });
}
```

`meta` may also set `seed` (line wobble) and `recipe` (override fields of the era's recipe, below). `frames` and
`fps` make a flipbook loop; a rig (a character with controls and moves) uses `rate` instead and is timed by the song:
see [animation.md](animation.md). A character that moves
should be a **rig** instead (controls and moves on beats): see [animation.md](animation.md). Don't draw outside the
page; keep the character centred with some margin, its feet (if any) near y = 900.

## The pen

Paths are SVG-like strings using `M`, `L`, `Q`, `C` and `Z`, in page units.

| Call | Does |
|---|---|
| `p.fill(d, color, clip?, { shade, light, detail }?)` | fills a shape. `clip` is a path, or a list of paths that all clip. `shade: true` marks a shadow (soft in an airbrush recipe), `light: true` a highlight (dropped in a cel recipe) |
| `p.stroke(d, w, { taper, outline, swell, wobble, color }?)` | an ink line of width `w`. `taper: [start, end]` fractions thin the ends of an **open** path (`[0, 0]` for none); a closed path ignores taper. `outline: true` swells it on the shadow side; `swell` sets how much (0.2 to 0.6). No pressure argument |
| `p.pencil(d)` | a construction line, shown faintly only in the draw-on |
| `p.group({ origin, translate, scale, rotate }, fn)` | draws `fn`'s calls moved, scaled (a number or `[sx, sy]`) and rotated (degrees) about `origin`; groups nest |
| `p.point(x, y)` | where a point inside the current group lands on the page |
| `oval(cx, cy, rx, ry)`, `shift(d, dx, dy)`, `mirror(d, cx)` | helpers: an ellipse, a moved path, a path mirrored across x = cx |

Calls draw in order: later is on top.

## Anime line weight

On the 1000 × 1000 page (scale the widths if the head is much smaller). These are open strokes, except the contour,
which may be closed. A closed path ignores `taper`, so a lash, a lid and a hair strand stay open (no `Z`).

| Line | Weight |
|---|---|
| Outer contour | 10–14 px, `outline: true`, `swell` 0.35–0.5 |
| Inner lines | 4–5 px |
| Upper lash | 14–18 px, tapering to the inner corner, with a flick at the outer corner |
| Hair strand | 6–8 px, `taper: [0.15, 0.85]` |
| Lower lid | 4–5 px, `taper: [0.35, 0.35]` |

A clean line keeps the stroke's `wobble` at 0–0.6 and recipe `wobble` at 0. `render`'s default recipe `wobble` is 1,
and that sine still dips the width (down to 0.7 of the stroke at 1) even when the stroke's own `wobble` is 0. A rough
pass uses stroke `wobble` 2–3. Above 3 the offset is a fresh random jump at every sample, so the line goes jagged.
It is not a smooth tremor.

`outline: true` swells the side away from the light (`light` defaults to `[-0.6, -0.8]`) and thins the lit side.
Pass `swell` (0.35–0.5 for anime; 0.2–0.6 is the usual span). With `swell` set, the lit side stays at least 55%
of the width. Omit `swell` and the lit side can break down to 12%.

A stroke of **5.5 px or wider** is multiplied by recipe `outer`; under 5.5 by recipe `inner`. Every era sets both to
1, so the split is invisible until a recipe changes them. Inner lines stay at 4–5 px so they remain inner. A 6 px
"inner" line is classified as outer.

The head that wears these lines is in [head-model.md](head-model.md). Anime is not an era. `character.mjs` draws a
module only when `meta.era` is `hose`, `midcentury`, `saturday` or `modern`.

## What the pen will not do

`flatten` keeps absolute `M`, `L`, `C`, `Q` and `Z`. Anything else is silent:

- A relative command is upper-cased and read as absolute. `m 10 10 c 5 5 10 5 20 0` ends at (20, 0), not (30, 10).
  `z` is safe: close has no coordinates.
- `H`, `V`, `S`, `T` and `A` are not commands. Their letters are dropped and their numbers are skipped, so
  `M 0 0 H 50 V 20` is a single point and the stroke draws nothing.
- There is no pressure argument. The file header says width follows pressure; `stroke` does not take it. Width is
  `w`, times `outer` or `inner` as above, times the recipe's sine flutter, times `taper` on an **open** path, times
  outline swell.
- `taper: [start, end]` are fractions of the path length. `0` means that end does not taper. A closed path ignores
  taper and the closing segment is drawn. Strip the `Z` on an open edge (`d.replace(" Z", "")`).
- Swell is not a width you place along the stroke. A profile you design point by point is a fill polygon.
- `mirror` and `shift` rewrite number pairs and cannot read an exponent. `1e-7` is mangled (the `-7` is taken as
  the coordinate), and a huge result makes `flatten` subdivide until it runs out of memory. Write plain decimals.
- `character.mjs check` does not parse paths. It checks the era, recipe fields, angle keys and, with `--bpm`, beat
  frames. A bad path shows up on the sheet, or not at all.

## Techniques

- **A shadow inside a shape**: fill the shadow shape with the base shape as its `clip`.
- **A rim along one side**: fill `d + " " + shift(d, dx, dy)` clipped to `d`. The two overlap and cancel, leaving a
  crescent on the side away from the shift.
- **One outline around several overlapping shapes** (a glove's palm and fingers): stroke each at twice the line width
  first, then fill all of them on top. Only the outside of the union stays inked.
- **Strokes along an open edge**: strip the `Z` (`d.replace(" Z", "")`). A closed path's closing line is drawn too,
  and when it crosses the figure it shows as a stray line.
- **Pairs** that match in a front view (shoes, a front-view eye pair): draw one, then `mirror(d, 500)`. A turned
  head does not mirror. Place each eye from the head model ([head-model.md](head-model.md)): the far eye is
  narrower and sits near the face edge, on the same eye line, never on the cheek or beside the ear.
- **Off-register colour** (mid-century): fill `shift(d, 14, 10)`, then stroke `d`.

## Checks before you show it

Build it and look at the sheet. A stray line, a part drawn behind the wrong thing, or a broken era rule is fixed in
the module, then rebuilt.

## The recipe: what `meta.recipe` can override

Each era sets these (`ERAS` in `scripts/pen.mjs`); a drawing overrides any of them. `character.mjs check` rejects an
unknown field.

| Field | Does |
|---|---|
| `paper` | the page colour (hex). A drawing's `set()` paints over it; with no set, this is the page you see. `null` makes it transparent |
| `ink` | the line colour |
| `grain` | paper speckle, true or false |
| `wobble` | how much lines shake; it multiplies each stroke's own `wobble` (0 makes every line even) |
| `shading` | `"cel"` or `"airbrush"`: sets the defaults of the next two |
| `shadows` | `"hard"` or `"soft"`: how `shade: true` fills draw (cel: hard, airbrush: soft) |
| `highlights` | `"drop"`, `"hard"` or `"soft"`: how `light: true` fills draw (cel: dropped, airbrush: soft) |
| `soft` | blur radius for soft fills, in page pixels (default 14) |
| `outer`, `inner` | outline and inner line weight multipliers |
| `vignette` | darkened page corners, 0 to 1 |

**Highlights and the era rules.** Cel drops highlights; airbrush makes *every* shade and highlight soft, which breaks a
rule like Saturday morning's "one hard shadow". For a glossy highlight on a hard-shadow era, keep cel and add
`recipe: { highlights: "hard" }` (or `"soft"`): shadows stay hard. A soft fill is blurred inside its `clip` only, so
give every soft fill a clip, or its blur spreads past the shape (a shoe shadow that reads as a second shine).

## Helpers a drawing may import

- `scripts/font.mjs` exports `GLYPHS`, a 5 x 7 capital font (A-Z, 0-9 and `' ’ - ? / +`), for a title or a
  wordmark drawn with fills. It has no lower case and no `. _ >`: spell those out or draw them.
- The helpers passed to `draw` (`oval`, `shift`, `mirror`) are described above; `animate.mjs` is for rigs
  ([animation.md](animation.md)).

