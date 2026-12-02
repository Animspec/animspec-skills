# Pixel eras

An era is a **rulebook** (what the sprite must look like) plus a **recipe** (how to draw it with this kit) plus a **checker**
(`sprite.mjs check` enforces what can be measured). Set it with `era: "snes"` in `meta` and build the palette with
`palette({...}, { era: "snes" })`. With no `era` the sprite is free-form pixel art and only the general rules apply.

Era conventions are fair game. Specific games, characters and sprites are not: invent the character, and do not trace or recolour anyone's sprite.

## `snes`: 16-bit console sprites (example: `mote-snes.mjs`)

Based on how a 16-bit console stored sprites: tiles of 4 bits a pixel, a 16-entry palette per sprite whose first entry is
transparent, and 15-bit colour (5 bits a channel).

| | Rule | Checked by `check` |
|---|---|---|
| Palette | **15 colours + transparent** per sprite: one palette for all of a character's loops | error over 15 |
| Colour depth | every colour on the **RGB555** grid: 5 bits a channel, 32 levels, expanded as `(n << 3) \| (n >> 2)`. `palette(..., { era })` snaps for you | error for any palette or sheet colour off the grid |
| Size | a **multiple of 8** each way, up to 64 (tiles are 8 x 8). Single hardware sizes are 8, 16, 32, 64 square, 16 x 32 and 32 x 64; anything else, such as **32 x 48** (a taller period proportion, 4 x 6 tiles), is a composition of several and `check` says so | error for a side not a multiple of 8 or over 64 |
| Ramps | each material is a **3 to 4 tone ramp, hue-shifted**: shadows lean blue-violet, lights lean yellow, saturation highest in the mids. Use `ramp(base, 4, { shift: 30 })` | warns when a ramp of 3+ shifts under 8 degrees |
| Outline | **selective and coloured**: ink is a dark tint (never `#000000`); on the lit side (up, left) the outline is the darkest tone of the material it touches, on the shadow side it is ink. `selout(px, meta.palette, c.ink)` | error for pure-black ink; warns when the outer edge uses fewer than 3 colours |
| Light | one source, **upper left**: lit tones on the left and top, the darkest tone on the right and bottom | warns when luminance says the light comes from the lower right |
| Dithering | little or none: flat bands, hard edges. A checker pattern is a sign you ran out of colours | warns above 3% of pixels in a checker |
| Edges | **in-palette anti-aliasing is allowed**: a pixel of an in-between tone that is already in the 15 colours smooths a curve (the hi-res pipeline does this for you). Alpha stays binary: no half-transparent pixels, no new in-between colours | error for any semi-transparent pixel; the 15-colour and RGB555 errors catch new in-between tones |
| Shading | **no pillow shading**: tone must follow one light direction, not the distance from the edge | warns when tone correlates with edge distance more than with the upper-left direction (r above 0.6); the numbers are in the info line |
| Limbs | **no 1 px limbs**: arms, legs and props 2 px or more, so shading survives | warns above 12% of pixels in strokes 1 to 3 px thick |
| Highlights | one or two **specular pixels** in the lightest colour on shiny or rounded forms (a hood, a gem, an eye) | not checked: look at the sheet |
| Shadow | a flat dark oval under the feet (a console would blend it; here it is opaque) | not checked |
| Proportion | 32 x 32 is chunky (head a third of the height); **32 x 48** is the taller period proportion (head about a third of a hooded figure, 14 px of 46), thick limbs, one readable prop | not checked |
| Motion | **3 or 6 drawings per beat** at 100 BPM (video frames per drawing 6 or 3, even), 6 drawings for a walk of 2 beats, a hit that lands on a drawing, held anticipation | warns on uneven holds at 30 fps |
| Avoid | a smoothed or scaled-in-the-art sprite, black outlines all round, more than 15 colours "because it's only a preview" | |

`build` also stops before drawing if the module's own palette breaks the era (colour count, off-grid colour, size, black ink),
so a bad palette never reaches a sheet.

### Recipe

1. **Palette first, 15 slots.** A typical budget for a 32 px character: ink 1, main material 4, secondary material 2 to 3,
   skin 1 to 2, accent 2, ground shadow 1, a specular cream 1. Write it as
   ```js
   palette({ ink: "#1a1024", cloak: ramp("#3f9c93", 4, { shift: 34, spread: 0.12 }), glow: ramp("#f0a830", 2), ... }, { era: "snes" })
   ```
   Keep ink first: slot 1 is the shadow-side outline. Ramps are dark to light; `ramp` hue-shifts and the era snaps them.
2. **Shape in flat masses**: `poly`, `ball`, `slab` and `px.rect` with a ramp. `ball(..., { light: [-0.6, -0.75] })` lights from the
   upper left. For the cloth, pick a tone from an `u` across the shape (lit left, dark right), as `mote-snes.mjs` does, instead of a gradient.
3. **Detail in one tone steps**: fold lines one tone darker than the cloth, a trim band, a specular pair of pixels.
4. **Outline last, once**: `selout(px, meta.palette, c.ink)`, then the ground shadow on empty cells.
5. **Loops**: `fpb` 3 (or 6) at 100 BPM. 6 drawings for idle, walk and attack. Walk: contact on beats 1 and 2 (drawings 0 and 3), the body one pixel higher on the drawings between. Attack: two drawings of wind-up, a smear, the **hit on the beat**, follow-through, recover.
6. `build`, `check`, `sheet`, and look: does the lit side read, is the outline colourful rather than a black ring, do the silhouettes differ?

### Recipe B: draw high, then quantize (example: `mote-snes2.mjs`, 32 x 48)

Hand-placing every pixel gets a legal sprite but a stiff one (the first Mote and `mote-snes.mjs` look alike for that reason).
Period artists drew or rendered large and reduced to the palette, then touched up. This is the same loop:
export `drawHi(g, ctx)` instead of `draw`; `g` is a canvas where **1 unit = 1 sprite pixel**, scaled `meta.hires.scale` (12) times.
Draw with vector shapes, `createLinearGradient` / `createRadialGradient` through the ramp tones (`ctx.col.cloak[0..3]` are hex),
`lineCap: "round"` capsules for limbs, `clip()` for hems and trims. The build then: downscales each cell to the nearest palette colour
(in-palette AA), **cleans** it (fills 1 px holes, repaints or deletes clusters under `minCluster`, `protect`ed colours kept), rebuilds
a **selective outline** from the silhouette, and runs `post(px, ctx)` for what must be pixel-exact (eyes, specular pixels, sparks, ground shadow).
`sprite.mjs hires <module> out.png --loop L --frame N` shows the large drawing; `sprite.mjs quantize in.png out.png --size 32x48` runs
median cut + RGB555 snap + cleanup on any picture (an image-model or hand-painted reference). Round 1 of `mote-snes2` needed two fixes the
sheet showed (a canvas-edge clip, a lantern covering the face). **Hue shift needs saturation:** RGB555 snapping and a greyish
base eat the shift, so `ramp("#8a86b0", 3, { shift: 30 })` can still warn "shifts hue only 7 degrees"; start from a more
saturated base or raise `shift` to 40. Also the checker's job is the hardware, your eyes are the rest.

### Using the kit's own 16-bit art tools

`art.mjs` ships a 15-colour palette (`PAL`) and named ramps (`RAMPS`: bone, steel, blood, wood, night, glow) for its `shade()` height-field
shader. `artPalette()` in `sprite-lib.mjs` returns exactly that palette snapped to RGB555 as a sprite palette (same digits, so `shade()`'s
output drops straight in), with `RAMPS` as the ramps. Use it for creatures and objects drawn with `shade()`; use `palette()` and `ramp()` for
characters you want in your own colours.

### What it is not

A real console hardware limit (4 palettes a sprite sheet, 8 palettes at once, sprite-per-scanline limits, mid-frame palette swaps) is
not modelled. This is the look of the era, a sprite at a time, not an emulator. Backgrounds, colour-maths transparency and Mode 7 style
effects are out of scope; the vector or LED-style scenes around the sprite follow their own skills.
