# One head, three turns

A head in three-quarter view or profile is the same model as the front view, drawn at another yaw. It is not a new
picture, and it is not the front view mirrored.

The model is a yaw in degrees and features placed by their height and their angle around an elliptical section. Front
is yaw 0, three-quarter is yaw 35–45, profile is yaw 90. Call one function three times. Anime-style stills and shallow
moves (a blink, a small mouth, a hair drift) are this model drawn with the pen. They are not a cartoon era, they have
no rulebook, and `character.mjs` will not build them: it accepts only `hose`, `midcentury`, `saturday` and `modern`.

## Where a feature sits

The skull in plan is an ellipse, wider than it is deep. A feature keeps the height it has on the front view. Its
angle around the ellipse, and the yaw, decide where it sits across the face. The near side is the side turned toward
the viewer.

- Both eyes are on one eye line. The far eye is never on the cheek and never beside the ear.
- Eye width scales with the cosine of that eye's angle from the viewer. At yaw 35–45 the far eye is 40–60% of the
  near eye's width and sits near the outline of the face. Past about 80 degrees it is hidden. The near eye stays full.
- The ear is on the near side only, once the head has turned. It is not a pair.
- In profile the nose is a bump on the outline, not a mark floating on the cheek.
- The mouth shortens on the far side. It does not keep the front-view width.

Line weight for these strokes is in [drawing.md](drawing.md). The page is 1000 × 1000, the same page as a cartoon
drawing. Paths are absolute `M L C Q Z` only.

## Render the three before a turned head

```js
// turnaround.mjs
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { Pen, oval, shift, mirror } from "./scripts/pen.mjs";
import { drawHead } from "./drawings/hero.mjs";   // drawHead(pen, yawDegrees, helpers)

const yaws = [0, 40, 90], cell = 1000, help = { oval, shift, mirror };
const sheet = createCanvas(cell * yaws.length, cell), g = sheet.getContext("2d");
for (const [i, yaw] of yaws.entries()) {
  const p = new Pen(cell, cell, { seed: 7 });
  drawHead(p, yaw, help);
  g.drawImage(p.render({ recipe: { grain: false, wobble: 0, vignette: 0 } }), i * cell, 0);
}
fs.writeFileSync("turnaround.png", await sheet.encode("png"));
```

`drawHead` is yours. `mirror` is for a front-view pair of shoes, not for the eyes of a turned head. `character.mjs
sheet` is the pack's model sheet, not this check.

## Animate a close-up

Use a short move with named values for the eyelids, gaze, mouth, hair, and head tilt. Key their values over the shot
and use `sample(move, defaults, beat)` from `animate.mjs` to ease between keys. Draw the face again with the Pen at
each sample. Twelve drawings a second is a starting point. Put the head in a `p.group` around the neck pivot for
a tilt, and keep the glasses and face shadows in that group so they follow the head. If the head turns, update its
yaw and project the features again.

Export PNG frames, inspect the hold, blink, and mouth poses at the delivery size, and encode the clip. For a loop,
return the controls to the opening pose. Run the flash check on the encoded video.

## Still review

At the largest size the character appears, view the three stills at 100% and the eye region at about 3×. Write the
defects in `design.md`: eyes, ears, nose, the neck join, broken outlines. Fix the drawing. A still that fails does
not go into a scene, and it is not "just code art".

A turn of the head uses another yaw of this model. A tilt rotates the head in the plane of the frame.
