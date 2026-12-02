# Mixing pixel sprites with vector characters

A video can cut between, or put side by side, a **vector character** (animspec-character: smooth, hand-inked, big
cells) and a **pixel sprite** (this skill). They can share one scene because both are `animspec-pack/1` image layers.
`examples/mix-demo.mjs` builds a four-bar scene of exactly this and renders a draft; read it next to this page.

## The five rules

1. **One floor.** Both stand on the same ground line `G` (a fraction of the frame height). `placeSprite` puts the sprite's feet on
   `G`; `placeOnGround` does the same for any part by **measuring the lowest opaque pixel** of the part (a vector cell has its feet
   near 0.9 of its height, not at the bottom). Pass the same `ground` to both.
2. **Crisp pixels, smooth lines.** The sprite keeps `smoothing: "nearest"` (it comes from `pixelArt: true`); the vector part keeps
   `smooth`. Never run a sprite through a blur, a glow or a scale that is not a whole number. Pick the sprite's
   `pixelsPerPixel` as a whole number (`crispScale(size, 0.26)` gives the largest that fits a fraction of the frame height);
   **x** should be a whole screen pixel (`px / 1920`) so the cell edges land on pixels.
3. **Sizes that rhyme.** A 32 px sprite at 8x is 256 px tall, about a quarter of a 1080p frame, and a vector cell at 0.36 of the frame
   shows a body about 290 px tall. Pixels read smaller than their cell, so let the sprite be slightly smaller than the vector
   character rather than larger. At 16 px use 12 to 16x, at 64 px 4 to 5x.
4. **Cut on the bar, play on the beat.** Start every clip on a bar line. Loops restart with their clip, so each bar both
   characters begin their loops together; a vector move that lasts 2 beats and a sprite loop of 2 beats then agree for
   the whole song. Cut between a vector scene and a sprite scene at a bar; in a shared scene change moves at bars.
5. **One palette thread.** Give the sprite one colour taken from the vector character's palette (a scarf, an eye, an outline tone), and set the
   floor or background in colours that sit between the two. Don't put the vector character's outline colour on the sprite. Let each keep its own ink.

## A shared scene, in code

```js
import { readPack, useParts } from "../scripts/pack.mjs";
import { placeSprite, placeOnGround, crispScale } from "../scripts/sprite-lib.mjs";

const hero = readPack("packs/mote"), rival = readPack("packs/veld"), dims = { width: 1920, height: 1080 };
const assets = { ...useParts(hero, ["mote-walk", "mote-attack"], "art"), ...useParts(rival, ["veld-punch"], "art") };   // one art/ folder
const G = 0.86, k = crispScale(hero.design.size, 0.26, dims.height);                                                   // 8 for 32 px
const bar3 = { from: 144, to: 216, layers: [
  placeSprite(hero, "mote-attack", { x: 0.34, ground: G, pixelsPerPixel: k, dims }),
  await placeOnGround(rival, "veld-punch", { x: 0.68, ground: G, height: 0.36, dims }),
] };
```

Facing: the sprite is drawn facing right; pass `flip: true` for the other way. A vector character may face either way: look at
its sheet and flip whichever needs it so the two face each other.

Layer order is draw order: the later layer is on top. Put the one that is nearer the camera last.

## Ways to combine, from least to most risky

- **Cut:** a vector scene, then a pixel scene, at a bar line. No shared geometry; only the palette thread and the beat.
- **Side by side** (the demo): both on one floor, each doing its own loop. The easy way to show two styles.
- **Cameo:** a pixel sprite as a tiny crowd or an icon beside a large vector hero. Use the 16 px canvas.
- **Pixel overlay on a vector set:** the sprite stands on the vector character's background card (`<id>-card`). Make the set
  and the floor line agree: measure the floor from the card, then pass that `ground`.
- **Don't** blend styles inside one character (a pixel face on a vector body): the edges fight.

## Checks before delivery

- Render a still at full size and zoom: pixel edges are square, there is no fringe, the feet touch the floor.
- Check the hit lands on a beat: view the frame at `clip start + hit x beat length` (18 frames per beat at 100 BPM and 30 fps).
- The flash check on the **final video**, not the preview alone ([safety.md](safety.md)): a vector character's aura or burst
  next to a bright sprite hit can add up.
- Say plainly in the delivery which parts are pixel and which are vector, and that the sprites were drawn from code.
