# Using a pack

`pack.json` (format `animspec-pack/1`) lists parts. Each part is one PNG, often a sprite sheet of `cols` equal cells,
with its `sha256`, `width`, `height`, `cellWidth`, `cellHeight`, `anchor` (the point placed at x, y, as fractions of
the cell; characters use the feet or the base of the bust, `[0.5, 1]`), `role` and, for sheets, named `frames`.

Parts are named `<name>-<thing>`, at most 16 characters, for example:
- anime: `ana-smil-body`, `ana-smil-eyes` (frames `open`, `half`, `closed`), `ana-smil-mouth` (`closed`, `small`, `wide`, `smile`), one set per expression (`neut`, `smil`, `surp`, `dete`, `sad`)
- pixel16: `rook-idle`, `rook-walk`, `rook-punch`, `rook-hit`, `rook-win`
- versus: the same plus `rook-kick` and `rook-spark` (a 4-frame hit spark, anchored at its centre)

In a production, with the kit's `scripts/pack.mjs`:

```js
import { readPack, useParts, partLayer } from "../path/to/skill/scripts/pack.mjs";
const ana = readPack("packs/ana");                          // refuses a changed or missing file
const assets = useParts(ana, ["ana-smil-body", "ana-smil-eyes", "ana-smil-mouth"], "art"); // copies files into art/
const dims = { width: 1920, height: 1080 };
const layers = [
  partLayer(ana, "ana-smil-body",  { x: 0.5, y: 1, height: 0.9, dims }),
  partLayer(ana, "ana-smil-eyes",  { x: 0.5, y: 1, height: 0.9, frame: "open", dims }),
  partLayer(ana, "ana-smil-mouth", { x: 0.5, y: 1, height: 0.9, frame: "small", dims }),
];
// spec: { "assets": assets, "layers": layers }; project: "assets": "art"
```

- **The three anime layers must share x, y and height**, or the face comes apart.
- **Blink**: a clip of 2–3 frames showing `half` then `closed` every few seconds. **Talk**: change the mouth frame per
  word (`small` or `wide`, `closed` between), or `play: true` to cycle it while words are sung.
- **Fighters**: `play: true` runs a move at its fps; `frame: 2` holds one cell; `flip: true` faces left. Use
  `pixelMode` and place `y` on the ground line. For a crisp look keep `height` a whole multiple of 96 / frame height.
- `partLayer` sizes by `height` (a fraction of the frame height) at the `dims` you pass: pass the size you render at.
