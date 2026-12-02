# Drawn art and images

- **16-bit art from formulas** (animspec 0.13.0+): `scripts/art.mjs` exports `shade(f, w, h, scale)` (lights a
  height field `f(x, y) -> { h, m }` from the upper left, colours it from each material's ramp, outlines it),
  `PAL` (15 colours), `RAMPS`, `word` (bevelled lettering), `tiles` and `blank`. `scripts/stage.mjs` exports `Stage`:
  `art(cells, cx, cy, k)` places art in sprite pixels (split into 64 × 64 grids), `fade`, `say`, `spec()`, and stops at
  12 layers. Draw on a 384 × 216 stage rendered at 1920 × 1080 so every cell is whole pixels.
- **Your own images** with `image`: declare each in `assets` with its sha256 and integer width and height; ids are
  lowercase letters, digits and `-`, starting with a letter, at most 16 characters. Put them in a folder and set
  `"assets": "art"` in the project. Archive images need their rights; ask.
- **Reconstructions** (a drawing of a real object, place or event) are labelled as such on screen or in narration.
