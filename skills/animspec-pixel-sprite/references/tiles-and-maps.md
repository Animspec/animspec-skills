# Tiles and maps: a field screen in the snes era

A 16-bit field screen is a grid of 16 x 16 tiles on a 256 x 224 picture (16 x 14 tiles), drawn with a few **background palettes** of 15
colours (the console has 8 for backgrounds and 8 for sprites; a tile picks one). The skill's builder makes it the way `drawHi` makes a
sprite: draw each tile big, then quantize it to its palette.

Files: `scripts/tiles-lib.mjs` (`buildMap`, `Stage`, `tileset`, `rng`), `scripts/tilemap.mjs` (builds a map module and checks it),
`examples/rpg-level.mjs` (the example map), `examples/mote-rpg-level.mjs` (the scene: sprites on the map, a text box, the video),
`examples/rpg-wide.mjs` and `examples/mote-rpg-scroll.mjs` (a map two screens wide and a camera that follows), and `scripts/fx.mjs`
(hit flash, sparks, rings, glints and dust in palette colours).

## A map module

```js
export const palettes = { nature: palette({ ink, grass: ramp(...), ... }, { era: "snes" }), struct: palette({...}, { era: "snes" }), ui: palette({...}) };
export const spec = {
  tile: 16, scale: 6, seed: 3, variants: 4, palettes,
  map: ["tttt...", ...],                           // one character per tile, every row the same length
  legend: { g: { pal: "nature", draw, post }, ... },  // draw(g, c): one tile at high resolution, 1 unit = 1 pixel, 0..16
  objects: [{ x: 2, y: 3, w: 3, h: 3, pal: "struct", draw, post }],   // a metatile: a hut, a chest, a signpost
};
```

`c` in `draw` has `col` (palette names to hex: `c.col.grass[2]`), `at(dx, dy)` (the tile characters around, so a path or a shoreline
draws its own edges and corners), `v` (a texture variant 0..3), `rnd()` (seeded), `phase` (animate: the water ripples move between
phases 0 and 1). `post(px, c)` places **pixel-exact** details on the quantized tile (grass blades, flowers, pebbles). An object's
`draw` gets `c.w`, `c.h` in pixels and draws from its own top-left; the tiles under it take its palette.

`node scripts/tilemap.mjs examples/rpg-level.mjs out/ [--scale 3 --par 8:7 --view x,y]` writes `still.png` (the whole map), `tiles.png`
(the unique tiles), `map.json` (a tile id for every cell), `view.png` with `--view` (the 256 x 224 window a camera there would show), and **checks**: at most 15 colours in each background palette, RGB555, at most 1024 unique 8 x 8
tiles (a 4bpp layer). Example: 204 unique 16 x 16 tiles and 723 unique 8 x 8, so it would fit one layer (flips would cut it more).

## Recipe

1. **Palettes first.** `nature`: ink 1, grass 4, leaf 2, path 2, water 3, stone 3 = 15. `struct` keeps the grass and path that show around a
   building, and swaps water and leaf for roof, stone and gold. Shared colour names across palettes keep the ground draw functions reusable.
2. **Ground that reads at a glance**: flat mid-tone grass, two or three tone patches, a few pixel blades. Paths are rounded
   rectangles that run off the tile on connected sides and stroke a darker edge on the open ones. Water draws a wobbling bank and
   a light foam line on each non-water side, and a corner blob where only the diagonal is land.
3. **Trees as one canopy shape that merges with its neighbours**, an ink outline only on open sides, a trunk on the open bottom.
4. **Props with an ink outline and a ground shadow**: rocks, bushes, the chest. Buildings are objects, a roof you can read
   (a lit left edge, shingle lines), a door, lit windows.
5. `tilemap.mjs`, look at `still.png`, fix what looks like noise rather than like ground: fewer patches, smaller dark blobs, bigger shapes.
6. **Texture variants, not unique tiles**: the seed depends on a tile's neighbours and `v`, so equal situations repeat (a real cartridge
   cannot afford 224 different tiles). Raise `variants` for more, lower it for fewer.

## Putting sprites on the map

`Stage` is a 256 x 224 buffer of flat palette colours. `stage.blit(pixels, palette, x, y, { swap })` draws a sprite from `drawLoops()` (a
hit flash is a `swap` of every digit but ink to cream); `stage.text(...)` draws the kit's 5 x 7 capitals plus `. , ! :`; `rect`, `set` and
`ellipse` draw flat shapes (the text box, an emote, sparks). Nothing blends, so nothing leaves the palettes. Sprites get their own palettes
(a sprite pair is 15 + 9 colours here).

**Overworld size (16 x 24) is its own drawing.** Shrinking a 32 x 48 `drawHi` with `g.scale(0.5, 0.5)` is legal but smears what makes the
character: a thin staff vanishes, eyes merge, cloak edges go ragged. `examples/mote-rpg.mjs` instead draws Mote **pixel by pixel** at 16 x 24
with the same palette and the same `pose()` keys: a big hood with two one-pixel eyes, a bell cloak, a one-pixel staff and a 2 x 2 lantern.
Keep the silhouette, the signature colour and the prop; drop folds, fingers and gradients. Set `meta.fit: "box"` when the art fills its box.

**Hits and effects** come from `scripts/fx.mjs`: `hitSwap(pal, "cream")` (a `blit` swap for ONE hit drawing, ink kept, near-white refused),
`sparks(...)` (a growing ring of sparks with an optional core), `ring(...)` (an aura as an outline, never a filled disc), `twinkle(...)` and
`dust(...)`. They write palette colours only, whole pixels, within `FX_MAX_RADIUS` (24 px); `flashBudget(hitTimes)` counts flashes per second
for planning. None of this replaces running `check-flash` on the render ([safety.md](safety.md)).

**Scrolling.** `buildMap` takes a map of any size; draw it once, then `stage.view(x, y)` each frame returns the 256 x 224 window (clamped to
the map, whole pixels), and you blit sprites onto the view at `mapX - view.x`. The uniqueness and palette counts are for the **whole map**:
nothing streams tiles in, so everything the camera can reach must fit VRAM at once (`rpg-wide.mjs` needed `variants: 2` to get under 1024
unique 8 x 8 tiles). A room change is a second map module and a cut. `node scripts/scene.mjs examples/mote-rpg-scroll.mjs <out> [--par 8:7]` is the worked scene (a scene module: see SKILL.md).

`examples/mote-rpg-level.mjs <out> [--par 8:7] [--gif]` plays the scene: 18 beats at 100 BPM (walk 0 to 8, stop and notice 8 to 10, attack with the hit
on beat 11, the jelly melts 12 to 14, the text types from beat 12.5), 30 fps, stage at 3x. It is a script for one scene, not a framework:
copy it and change the timeline.

**8:7.** Exact 8:7 needs a height scale that is a multiple of 7 (each pixel 8 wide, 7 tall), and 7 x 224 = 1568 rows, more than a 1080p frame.
So a full stage in a video can't be exact: at 3x it is 3.43 x 3. `parScale(3, "8:7")` reports `exact: false`, and `Stage.toCanvas` then
draws it **sharp bilinear** (nearest up to 4 x 3, one smooth step down): every column is the same width with at most one blended screen
pixel at its edge, instead of nearest's mix of 3- and 4-pixel columns. `tilemap.mjs --par 8:7` with no `--scale` uses 7, which is exact.

## Limits

Not modelled: tile streaming during a scroll, parallax layers, the 8-colour-per-tile 2bpp layers, the sprite-per-scanline limit, palette animation by the hardware.
Water is animated by two drawn phases, not by cycling a palette. Whole-map decisions (which tile where) are yours; the builder does not generate maps.
