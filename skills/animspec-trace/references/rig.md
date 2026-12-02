# Auto-rig: bones from the picture's own shape

`node scripts/autorig.mjs rig picture.png drawing.mjs rig.json --level 2` cuts the figure out, thins it to its
skeleton and makes bones from it.

## How the figure is found

1. **By background colour**, sampled on the picture's border.
2. **Closing gaps**, for line art whose outline has breaks.
3. **The outline wall**, for a busy background: a flood from the edges stops at dark ink; the biggest piece left is
   the figure.

## Bones

- The skeleton's thickest point is the **root** (the body); junctions and ends are joints.
- **Level** sets the joints along a limb: 1 is one bone per limb (stiff, simple), 2 a bone every 2.6 thicknesses, 3
  every 1.2 (bendy).
- **Clean-up:** joints closer than 0.8 x the local thickness merge; a stub at a tip joins its parent; a branch that
  barely sticks out of the body (a bump on a fringed or jagged edge) is dropped. `rig` prints `merged`.
- Every point of the drawing belongs to the bone that owns it through the shape (a geodesic map: a head point reaches
  an arm only round through the neck), blended with its parent near the joint.

Look at `autorig.mjs show drawing.mjs rig.json bones.png`: bones where the limbs are, the root in the body.

## Rigid props

A blade, staff or broom must not bend.

- **Straight props are found by themselves:** a long, very slender, straight, evenly thick run at the end of a limb
  becomes one bone marked rigid (drawn black on `show`).
- **Curved props** (a scimitar, a bow) look like a scarf or a tail to the shape, so mark them:
  `autorig.mjs rigid rig.json <x,y>` with the point at the **grip** (the joint where the hand holds it). Everything
  growing out of that joint becomes rigid, so a wide blade whose skeleton split into two edges stays one piece.

A rigid bone never blends with its parent and never swings on its own: the hand carries it.

## Motion

Idle only: a slow wave runs out along every limb on the beat, deeper bones lag (follow-through), legs whose chain
reaches the ground stay planted, the body breathes. The background stays still and is drawn whole.
`animate … --bpm 100 --swing 1` (swing scales the motion; it never exceeds the limits).

## Pack

`autorig.mjs pack drawing.mjs rig.json packs/name --bpm 100 --beats 2 [--size 640]` writes an animspec pack:

| Part | Is |
|---|---|
| `<k>-still` | the whole traced picture |
| `<k>-drawon` | pencil, ink, colour in 8 steps (fps 4: play once, 2 s) |
| `<k>-alive` | the idle motion, `beats` long at the tempo, with every whole beat on a frame (`beatFrames`); it loops |

The cells keep the picture's shape and are opaque (the picture carries its background): place them full frame with
`fit: "cover"`. Use a pack the same way as a character pack (`readPack`, `useParts`, `partLayer`; see
animspec-character `references/using-packs.md`).
