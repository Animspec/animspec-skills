# Canvas sizes and palettes

## Pick the canvas

| Size | Reads as | Room for | Use it for |
|---|---|---|---|
| **16 x 16** | an icon | a head and a colour; no hands, no prop | crowds, items, pets, tiny backups behind a hero |
| **32 x 32** | a character | a face (two eye pixels), a body line, a prop, 2 to 3 tones per material | the default; most videos |
| **64 x 64** | a hero | fingers as shapes, a face with a mouth, cloth folds, a long prop | one star per scene |

The grid-layer route (below) caps a canvas at **64 x 64**, so nothing here goes bigger. Make the canvas
roomy: leave **1 px margin** around the art and **2 rows under the feet** at 32 px for the shadow. Art that
touches the edge is clipped by a swing, and `sprite.mjs check` warns about it. A small sprite that is meant to fill its box (a 16 x 24
overworld character) sets `meta.fit: "box"`; `check` then reports edge pixels as information instead of a warning.

On screen a 32 px sprite at 6 screen pixels per pixel is 192 px tall: a good height beside a vector character
at 1080p. 16 px at 8x is 128 px; 64 px at 4x is 256 px. See [mixing-styles.md](mixing-styles.md).

## Proportion before detail

At 32 px a head is 10 to 13 px tall for a cute or chunky read, 7 to 8 for a standard one; 5 to 6 starts to read as
adult. Big heads survive small canvases because the face is the only detail you can afford. Decide:

1. **Silhouette**: fill the sprite black (the sheet shows this). If two characters have the same silhouette, change
   one. A prop, a hat, an ear or a tail is the cheapest silhouette.
2. **Feet**: the lowest row of a grounded sprite stays the same in every drawing of idle and walk, because the
   video stands the sprite on a line. Jumps may leave it.
3. **Facing**: draw facing right. Flip in the video (`flip: true`), not in the art. Keep one side-asymmetric detail
   (a satchel strap) off the face if you flip.

## The palette

At most **15 colours** (the digits 1 to 9 and A to F of a grid cell, and the limit the native pixel route has).
`.` is transparent. Fewer is better: 8 to 12 is typical for one character.

```js
palette({
  ink:   "#17121f",              // slot 1: always the darkest, used for the outline
  cloak: ramp("#3f9c93", 3),     // a ramp: three colours, dark to light
  skin:  ramp("#e0a874", 2),
  glow:  "#ffd25a",              // a single accent colour
})
// -> { colors: [...], c: { ink: "1", cloak: ["2","3","4"], skin: ["5","6"], glow: "7" } }
```

`ramp(base, n)` returns `n` colours, darkest first, with the **hue shifted**: shadows lean cool, lights lean warm. A
ramp that only changes lightness looks dead. The base colour lands in the middle.

Rules that keep a small palette working:

- **Ramps of 3** for big shapes (shadow, base, light). 2 for small ones. 4 only for the hero material.
- **One light direction** for the whole sprite: from the upper left. `ball()` uses it; do the same by hand.
- **Share ramps** between parts: the skin ramp also shades a hand, and the cloak ramp also lines the hood.
- **Accent last**: one saturated colour (eyes, a gem, a spark) the eye lands on. It is the only bright thing, so
  it is also the thing the flash check watches: keep it small. See [safety.md](safety.md).
- **Selective outline**: ink outside, never inside (inside edges are a darker ramp colour). `outline(px, c.ink)` does
  the outside. Call it once, after everything is drawn.
- **Hard edges**: no anti-aliasing and no half-transparency. `check` fails the sheet if it finds either.

## Matching a video's colours

If the video has a brand palette, pass those hexes as the base of the ramps, and keep the ink slightly tinted to the
brand's darkest colour rather than pure black. If the video also has a vector character, give the sprite **one
colour from the vector's palette** (a scarf, an eye) so they look like they were cast together.

## Drawing styles (pick one per character)

- **Shaded shapes** (what `ball`, `slab` and `poly` give you): fast, loops close by construction, soft-cartoon look.
- **Stamped rows**: `px.stamp("..11../.1221./..11..", x, y)` places rows of digits you typed. Best for faces, hands
  and props, and for any detail a formula would blur. Mix both: a shaded body, a stamped face.
- **Formula shading** (`shade()` in `art.mjs`): a function of x and y returns a material; it outlines and shades for
  you with the kit's own palette. Good when the sprite is a creature rather than a person.

## Eras

A period look (`snes`) adds rules on top of these: colour grid, outline, light, dithering, drawings per beat. See [eras.md](eras.md).
