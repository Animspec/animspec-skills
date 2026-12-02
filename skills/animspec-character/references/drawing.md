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

`meta` may also set `seed` (line wobble) and `recipe` (override fields of the era's recipe). A character that moves
should be a **rig** instead (controls and moves on beats): see [animation.md](animation.md). Don't draw outside the
page; keep the character centred with some margin, its feet (if any) near y = 900.

## The pen

Paths are SVG-like strings using `M`, `L`, `Q`, `C` and `Z`, in page units.

| Call | Does |
|---|---|
| `p.fill(d, color, clip?, { shade, light, detail }?)` | fills a shape. `clip` is a path, or a list of paths that all clip. `shade: true` marks a shadow (soft in an airbrush recipe), `light: true` a highlight (dropped in a cel recipe) |
| `p.stroke(d, w, { taper, outline, swell, wobble, color }?)` | an ink line of width `w`. `taper: [start, end]` fractions thin the ends (`[0, 0]` for none). `outline: true` swells it on the shadow side; `swell` sets how much (0.2 to 0.6) |
| `p.pencil(d)` | a construction line, shown faintly only in the draw-on |
| `p.group({ origin, translate, scale, rotate }, fn)` | draws `fn`'s calls moved, scaled (a number or `[sx, sy]`) and rotated (degrees) about `origin`; groups nest |
| `p.point(x, y)` | where a point inside the current group lands on the page |
| `oval(cx, cy, rx, ry)`, `shift(d, dx, dy)`, `mirror(d, cx)` | helpers: an ellipse, a moved path, a path mirrored across x = cx |

Calls draw in order: later is on top.

## Techniques

- **A shadow inside a shape**: fill the shadow shape with the base shape as its `clip`.
- **A rim along one side**: fill `d + " " + shift(d, dx, dy)` clipped to `d`. The two overlap and cancel, leaving a
  crescent on the side away from the shift.
- **One outline around several overlapping shapes** (a glove's palm and fingers): stroke each at twice the line width
  first, then fill all of them on top. Only the outside of the union stays inked.
- **Strokes along an open edge**: strip the `Z` (`d.replace(" Z", "")`). A closed path's closing line is drawn too,
  and when it crosses the figure it shows as a stray line.
- **Pairs** (eyes, ears, shoes): draw one, then `mirror(d, 500)`.
- **Off-register colour** (mid-century): fill `shift(d, 14, 10)`, then stroke `d`.

## Checks before you show it

Build it and look at the sheet. A stray line, a part drawn behind the wrong thing, or a broken era rule is fixed in
the module, then rebuilt.
