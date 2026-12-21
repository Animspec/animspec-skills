# Rig files: a vector character animspec draws and moves

A rig file (animspec 1.1.0) is a character written as data: bones, SVG path parts, eye and mouth shapes, and colours
with palette roles. You draw the character; animspec draws it at render time and supplies the motion every character
shares: eight pose presets, arm, head, lean and leg angles, talking from the voice, a seeded blink, sway and
breathing. It stays sharp at any size, is one small file, and any pose is an angle you set or bind per shot, not a
move baked at one tempo.

The full format, the controls and the limits are animspec's guide:
[docs/rig-files.md](https://github.com/tosin2013/animspec/blob/main/docs/rig-files.md). This page is the workflow.

## When to use one

- **Yes**: presenters, mascots, hosts, a cast that talks or acts across many shots, dialogue (two characters facing
  each other with `flip`).
- **No, use a Pen pack**: the brief wants an era's drawn line (tapered or pencil strokes, the outline swell), a
  draw-on, or shading a flat fill can't give.
- **No, use animspec-trace or the puppet plugin**: the user starts from a picture.

## 1. Design

As for any character: two or three short concepts, the user picks (quote them in `design.md`). Then plan the rig on
paper before writing paths:

- **Rest pose**: upright, facing the viewer, arms hanging down, feet on the bottom edge of the design box. A box of
  200 × 300 suits a standing figure.
- **Bones**: `root` at the feet (no control); `body` from it with `control: "lean"` and `stretch: true`; `head`
  with `control: "head"`. Each arm on three bones (`armR` → `foreR` → `handR`, and the same on the left) with pivots
  at the shoulder, elbow and wrist. Legs hang from `root` with `legR` / `legL`. "R" is the viewer's right.
- **Sway**: ears, tufts, tails, antennas, scarf ends, hair: a bone with `sway: { deg, period, phase }` (degrees,
  seconds, radians).
- **Parts**: one closed path per shape, on its bone, with `z` for draw order. Give the body shapes one `group`, so
  their outlines merge into one silhouette; put a face or belly patch above the group with a higher `z`.
- **Slots**: the eyes as `slot: "eyes"` with states `open` and `closed`; the mouth as `slot: "mouth"` with
  `closed`, `open` and `wide`. A state can have several parts (eye whites and pupils).
- **Colours**: 5–10 names, each `{ hex, role }`. Outlines always use the `ink` colour; for a line in another
  colour, draw a thin filled shape.

## 2. Write it

Give the model the schema and the guide, then the plan:

```bash
node scripts/rigfile.mjs schema > rig-schema.json
```

Write `drawings/<name>.json`. `examples/rigs/owl.json` is a finished one (14 bones, 29 parts): a model wrote it from
animspec's guide and the schema alone, and it passed the check on the first attempt.

## 3. Check, then the sheet (stills before any render)

```bash
node scripts/rigfile.mjs check drawings/owl.json            # exit 3 and the list if anything is skipped
node scripts/rigfile.mjs sheet drawings/owl.json owl-sheet.png
```

`check` reports every bone, part or path animspec would skip. Fix them all: a skipped part is a missing piece of
the character. `sheet` draws the eight poses, the three mouth shapes, closed eyes, palette mode and a flipped
point (`examples/rigs/owl-sheet.png`). Look at it at 100%: hands clear of the face in `cheer` and `wave`, joints
hidden at the shoulders and hips, the mouth readable when open, the closed eyes reading as closed, the palette
version still a character. Show it to the user as the direction still, and change the rig file, never a render.

## 4. Pack it, and place it in a scene

A rig file goes into a pack like any part, so the video skills use it the way they use a PNG part:

```js
import { writePack, readPack, useParts, partLayer } from "./scripts/pack.mjs";
writePack("packs/owl", { kind: "character", name: "Hoot", style: "rig file", design: "owl in a knitted scarf",
  parts: { "hoot": { rig: "drawings/owl.json", role: "presenter" } } });
const owl = readPack("packs/owl");
const assets = useParts(owl, ["hoot"], "art");            // copies hoot.json into art/
const layer = partLayer(owl, "hoot", { x: 0.3, y: 0.95, height: 0.8, pose: "talk", drive: "amplitude" });
```

- `height` is the design box's height as a share of the frame; (x, y) is the box's bottom centre.
- `flip: true` mirrors it, for the right-hand character of a two-shot.
- Everything else passes through to the `rig` layer: `pose`, `armR` … `legL`, `headAngle`, `mouthOpen`,
  `eyeOpen`, `breathe`, `sway` and `bind`.
- **Talking**: `drive: "amplitude"` opens the mouth with the voice's loudness; or bind `mouthOpen` from `viseme`.
  There is no separate `-s` mouth layer.
- **Turn-taking**: a `sequence` with one clip per line, `drive: "amplitude"` only on the speaker.
- `partLayer` refuses `frame`, `play` and `flip: "y"` on a rig part: it has no frames.

The production's spec declares `assets` and its project points `"assets"` at `art/`, so the renderer finds
`hoot.json` and checks its sha256.

## Limits

- Flat fills and even outlines in the `ink` colour: no tapered or pencil strokes, no gradients, no textures.
- 32 bones, 256 parts, 4,000 path characters per part and 32,000 in all, 16 colours, 64 KiB.
- The shared controls are a biped's. Four legs, wings that fold, or a head that turns to profile need a Pen rig.
- On a transparent background animspec lifts near-white colours toward clear. Draw the character over its set in
  the same spec rather than exporting it alone on transparency.
