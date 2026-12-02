# Using a pack

`pack.json` (format `animspec-pack/1`) lists parts. Each part is one PNG, often a sprite sheet of `cols` equal cells,
with its `sha256`, `width`, `height`, `cellWidth`, `cellHeight`, `anchor` (the point placed at x, y, as fractions of
the cell: fighters use the feet, `[0.5, 1]`; cartoon parts use the centre, `[0.5, 0.5]`), `role` and, for sheets, named `frames`.

Parts are named `<name>-<thing>`, at most 16 characters, for example:
- cartoon: `whist-still` (a transparent cutout), `whist-loop` (the animated loop, transparent), `whist-drawon` (8 frames: pencil, ink, colour; transparent), `whist-card` (the character on its page with its set)
- pixel16: `rook-idle`, `rook-walk`, `rook-punch`, `rook-hit`, `rook-win`
- versus: the same plus `rook-kick` and `rook-spark` (a 4-frame hit spark, anchored at its centre)

In a production, with the kit's `scripts/pack.mjs`:

```js
import { readPack, useParts, partLayer } from "../path/to/skill/scripts/pack.mjs";
const whistle = readPack("packs/whistle");                  // refuses a changed or missing file
const assets = useParts(whistle, ["whist-loop", "whist-card"], "art"); // copies files into art/
const dims = { width: 1920, height: 1080 };
const layers = [
  { type: "dither", colors: "bg,fg2", drive: "none" },        // your own background, or the card as a set
  partLayer(whistle, "whist-loop", { x: 0.5, y: 0.55, height: 0.8, play: true, dims }),
];
// spec: { "assets": assets, "layers": layers }; project: "assets": "art"
```

- **Cartoon loops**: `play: true` runs the loop at its fps; to lock it to the music, set the loop's frames to one
  beat (or one bar) when drawing, and its fps to frames ÷ beat length. `frame: n` holds one cell.
- **Draw-on**: place `-drawon` exactly where the loop or still will be, over your set, play it once (`play: true`,
  `fps` = 8 ÷ its length in seconds), then cut to the loop: the character is sketched in place and starts moving.
- **Fighters**: `play: true` runs a move at its fps; `frame: 2` holds one cell; `flip: true` faces left. Use
  `pixelMode` and place `y` on the ground line. For a crisp look keep `height` a whole multiple of 96 / frame height.
- `partLayer` sizes by `height` (a fraction of the frame height) at the `dims` you pass: pass the size you render at.
