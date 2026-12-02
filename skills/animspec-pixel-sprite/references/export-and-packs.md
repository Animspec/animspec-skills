# Export: sheets, pack.json and the native grid route

## What `sprite.mjs build` writes

```
packs/mote/
  mote-idle.png     4 drawings, one row, 32 px cells  -> a 128 x 32 PNG at TRUE pixels
  mote-walk.png     8 drawings
  mote-attack.png   8 drawings
  mote-still.png    one cell, the first drawing of the first loop (a cut-out)
  pack.json         format "animspec-pack/1", kind "sprite", "pixelArt": true, digests, loops' timing
  mote-attack.grid.json ...   (only with --grid, see Route B)
```

Parts are named `<id>-<loop>` (id and loop together at most 16 characters, lowercase letters, digits and `-`).
A sheet is a single row of `cols` equal cells read left to right; `count` is how many are used.

A part in `pack.json`, as the video skills read it:

```json
"mote-attack": { "file": "mote-attack.png", "sha256": "...", "width": 256, "height": 32, "cols": 8,
  "cellWidth": 32, "cellHeight": 32, "fps": 6.6667, "anchor": [0.5, 0.96875], "role": "loop",
  "note": "attack: 2 beats = 1.2s, 8 drawings at 100 BPM; hit on drawing 4 (beat 1)" }
```

and at the top of the file: `"kind": "sprite"`, `"pixelArt": true`, `"style": "pixel-32"`, and a `design` object:
`{ size, bpm, palette: [hex...], ground, loops: { attack: { beats, fpb, frames, fps, seconds, hit, hitFrame } } }`.

## Why it works with the vector packs

It is the same `animspec-pack/1` format, so `readPack`, `useParts` and `partLayer` from `pack.mjs` (vendored here, identical
to the character skill's) work on it unchanged. What differs:

| | vector character pack | sprite pack |
|---|---|---|
| `kind` | `character` | `sprite` |
| `pixelArt` | not set | **`true`**: `partLayer` then writes `smoothing: "nearest"` |
| cell | 512 or so, smooth | 16, 32 or 64: true pixels, scaled by the renderer |
| `anchor` | `[0.5, 0.5]` (centre) | `[0.5, feet]`: the point on the ground, just under the lowest row |
| fps | frames over the move's beats (rounded) | `fpb x BPM / 60`, exact |
| parts | `-hop`, `-kick`, `-s` (mouth open), `-drawon`, `-card` | `-idle`, `-walk`, `-attack`, `-still` |

`build` passes `pixelArt: true` to the kit's `writePack(dir, { ..., pixelArt: true })`, which writes it into `pack.json`.
`sprite.mjs check` fails if it is missing: without it a video would blur the sprite. Any other pixel pack (tiles, a scene's
frames) should pass the same option.

**Sheets stay at true pixels.** Scaling is the renderer's job (`smoothing: "nearest"`): the file stays small, the digest
stable, and the same sheet works at 4x, 6x or 8x. Do not pre-scale a sheet, and don't edit a PNG by hand: the digest
in `pack.json` makes `readPack` refuse it. Rebuild instead.

## Route A: image layers (the default)

`useParts(pack, ids, "art")` copies the PNGs into the project's assets folder and returns the spec's `assets` entries;
`placeSprite` (in `sprite-lib.mjs`) returns the image layer, standing on a ground line, scaled by a whole number:

```js
const hero = readPack("packs/mote"), assets = useParts(hero, ["mote-idle", "mote-attack"], "art");
const layer = placeSprite(hero, "mote-attack", { x: 0.34, ground: 0.86, pixelsPerPixel: 8 });
// { type: "image", asset: "mote-attack", scale: ..., smoothing: "nearest", sheetCols: 8, fps: 6.6667, frames... }
```

One loop is one image layer, so a scene uses 1 to 3 layers per sprite and a whole song stays far inside the 12-layer and
64-clip limits. Start the clip on a bar and the loop starts with it: it runs from its first drawing at the clip's first frame.

## Route B: native grid layers (LED-wall pixels)

For the look of animspec's own `grid` primitive (cells with a thin gap, lit by the music), `--grid` also writes one
`<id>-<loop>.grid.json` per loop: `{ size, fps, roles, colors, patterns: [one pattern string per drawing] }`. A
pattern is the kit's `Pixels.toString()`: one character per cell, rows split by `/`, and `1`-`9`, `A`-`F` pick from `colors`.

```json
{ "type": "grid", "solid": true, "gap": 0, "colors": "p1,p2,p3,p4,p5,p6,p7,p8,p9,pa,pb,pc,pd",
  "pattern": "........../...", "x": 0.5, "y": 0.5, "width": 0.3, "height": 0.5333, "drive": "none" }
```

with the loop's `roles` copied to the spec's top-level `roles` and `"creative": true`. Cost: **one clip per drawing**, and a
spec holds at most 64 clips, so a loop of 8 drawings repeated for a few bars needs `splitClips` and several specs. Use Route B for
a short, full-screen pixel scene made with the music-video skill's pixel-art reference ([`pixels.mjs`](../scripts/pixels.mjs),
[`stage.mjs`](../scripts/stage.mjs)); use Route A for a character that appears in a long video beside vector ones. Route B
does not take `flip`: draw a mirrored frame with `mirror()` instead.

## Files that belong together

Keep `packs/<id>/` whole: PNGs, `pack.json`, and the module that drew them (`<id>.mjs`). Rebuilding from the module and
BPM is the way to change anything; a new BPM means a new build, since `fps` is part of the pack.


## Non-square sprites and pixel aspect

`build` writes `design.width` / `design.height` (a 32 x 48 sprite has both; `design.size` is the larger) and `pixelArt: true` into `pack.json`. `sheet` and `sprite-preview.mjs` take `--par 8:7`: each sprite pixel is 8 screen pixels wide and 7 tall, as on a 256 x 224 console picture. They round the scale to a multiple of 7 (`exactScale`), so every column is the same width; `parScale(k, "8:7")` tells you whether a scale is exact. Sheets stay at true pixels, drawn with `smoothing: "nearest"`.
