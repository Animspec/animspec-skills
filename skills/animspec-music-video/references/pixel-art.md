# Draw your own pixels

When no primitive is the thing you want, draw it. A `grid` layer's `pattern` is a pixel canvas: one letter per
cell, rows split by `/`. No image files, exact colours, deterministic, and every frame can be a new drawing.

| Letter | Draws | Colour from |
|---|---|---|
| `.` | nothing | the background or the layer behind |
| `#` | foreground | white on black |
| `a` | accent | `accent` |
| `b` | second tone | `roles.fg2` |
| `~` | lit by the music | the song's spectrum: bass on the left, highs on the right |

**Limits.** At most 64 cells **per side**. Full screen is `64 x 36` for 16:9 and `36 x 64` for 9:16: anything
larger is cut by the validator. A grid always fills the frame. Four looks plus the background, no more. Set
`solid: true`. Cells have a thin gap, so it reads as an LED wall: lean into that, or use `image` for fine art.

**Tools**:
- `scripts/pixels.mjs`: `Pixels` (`set`, `rect`, `paint`, `stamp`, `text`), `pixelClips` and `splitClips`. It
  refuses a canvas that's too big, an unknown cell, and text that would be cut.
- `scripts/art.mjs` (0.13.0+): **16-bit art from formulas.** `shade(f, w, h, scale)` takes `f(x, y)` returning a
  height and a material, lights it from the upper left, picks colours from each material's ramp and outlines it.
  Plus `word` (bevelled lettering), `tiles` and the palette `PAL` with ramps `RAMPS`.
- `scripts/stage.mjs`: `Stage` places art in sprite pixels, splits it into 64 × 64 grids, and stops at 12 layers.

**Palette art (0.13.0+)**: `colors` names up to 15 roles; the digits `1`–`9` and `A`–`F` draw them. Draw on a
small stage (384 × 216, rendered at 1920 × 1080) so every cell is a whole number of pixels, and build large art
from several grids, as arcade boards did.

Selection: `selectDetailed("data-viz", 0.3, 0, [])`

```json
{ "background": "black", "accent": "#b00c18", "roles": { "fg2": "#8f8268" }, "sequence": [
  { "from": 0, "to": 15, "layers": [ { "type": "grid", "solid": true, "pattern": "................/...bbbbbbbbbb.../...b#a#bb#a#b.../...bbbbbbbbbb.../...b.~~~~~~.b.../...bbbbbbbbbb.../................" } ] },
  { "from": 15, "to": 30, "layers": [ { "type": "grid", "solid": true, "pattern": "................/...bbbbbbbbbb.../...ba##bba##b.../...bbbbbbbbbb.../...b.~~~~~~.b.../...b.~~~~~~.b.../...bbbbbbbbbb..." } ] }
] }
```

**Animating**
- One clip per drawing. Choose moments from the timing (beats, half beats, word starts, section edges). 64 clips a
  spec, so split into several specs; `pixelClips` and `splitClips` do this.
- A word on each timestamp: draw it into the picture. `type-reveal` would restart at every clip.
- Draw from a formula of the frame (angle, growth, amount of blood), never from a random call.
- Use `~` for one part only, such as a mouth or a sign. Next to `#` both are white, so leave a dark row between.

**Check**: silhouettes must read at phone size; text needs 6 cells a letter (10 letters at 16:9, 6 at 9:16; leave a
margin). Faces: big eyes, heavy brow, teeth. A full red or white frame may fail the flash check, and full-screen
checkered dither is a pattern risk ([safety.md](safety.md)).
