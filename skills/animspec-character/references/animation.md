# Animating a drawn character

Don't animate a drawn character as a flipbook (a new drawing per frame). Make it a **rig**: one drawing driven by
**controls**, with **moves** made of key poses on beats. Then any pose is just numbers, moves fit any tempo, and
parts of the character can follow the music in animspec. `examples/whistle.mjs` is the worked example.

## A rig module

```js
export const meta = { name: "Whistle", era: "hose", rate: 12 };          // rate: drawings per second (12 = "on twos")
export const controls = { hop: 0, squash: 0, lean: 0, armL: -120, armR: 40, mouth: 0.25 };   // the rest pose
export const moves = {
  hop: { beats: 2, overlap: { armL: 0.12, armR: 0.12 }, keys: [
    { at: 0,   c: { hop: 0, squash: 0.6 } },            // land: squash, on the beat
    { at: 0.2, c: { hop: 0.55, squash: -0.4 } },        // spring: stretch
    { at: 0.5, c: { hop: 1, squash: -0.1 } },           // the top
    { at: 0.82, c: { hop: 0.2, squash: -0.3 } }, ...] },
};
export function draw(p, c, { oval, shift, mirror }) { /* draw the pose that the controls c describe */ }
```

- A key changes only the controls it names; the others carry over from earlier keys. Between keys, values ease in
  and out. A move **loops**: after its last key it eases back to its first.
- `overlap` makes a control lag the body by some beats, so arms, ears, lids and tails follow through.
- Build with the song's tempo: `node scripts/character.mjs draw rig.mjs packs/x --bpm 71`. Each move becomes a grid
  sheet that lasts exactly its beats (`fps` is set to fit), with the same whole number of drawings on every beat, so
  each whole beat lands on a drawing; `draw` prints which (`beatFrames`). Keep moves to whole beats.
- `linear: ["steam"]` on a move makes those controls change at a steady rate instead of easing (a spin, a scroll).
- **Angles are plain numbers.** Keys from `-165` to `120` swing the long way, through 0 (an arm sweeping across the
  face). Either key on one side (`195` to `120`), or list the angle controls in `export const angles = ["armL",
  "armR"]`: those take the short way round. `character.mjs check` reports any jump over 180 between keys. Controls
  that are positions in page units (a foot's x, the body's x) jump that far on purpose: list them in
  `export const positions = ["bodyX", "footX"]` and the check leaves them alone.
- **A rig pack has moves, not a loop.** It gets `-still`, one sheet per move and its `-s` mouth layer, `-drawon` and
  `-card`; a flipbook drawing (`meta.frames`) gets `-loop` instead. An era's "loop in N frames" is for flipbooks; a
  rig's frame count follows the song.

## Drawing to controls

- **Squash and stretch about the feet**: put the body in `p.group({ origin: [500, 900], translate: [0, -lift],
  scale: [1 + 0.16 * c.squash, 1 - 0.16 * c.squash], rotate: c.lean }, () => …)`. Keep the volume: widen as it
  flattens.
- **Limbs that attach to a moving body**: inside the group, `p.point(x, y)` gives where a shoulder or hip lands on the
  page; draw the limb outside the group from that point to the hand or foot.
- **A part that moves on the body** (a lid, a hat, ears): a nested group with its own origin.
- **The mouth** is a control from closed (a line) to wide open. Each move's `-s` part is its mouth layer: the move at
  `mouth: 1`, or, when the move keys `mouth` itself (a talking move), that move's own mouth opened half again wider.
  A rig with no `mouth` control gets no `-s` parts. Bound to the voice, the layer opens on the words
  ([using-packs.md](using-packs.md)).

## A walk that travels

[Kelo](../examples/kelo.mjs) turns into the direction of travel, takes four steps, faces the viewer, waves, and hops.
The `greeting` move takes eight seconds at 60 BPM. Use it once in a shot.

- Key each foot in page coordinates and hold it at its contact point while the torso travels past it. Move the
  other foot through its swing, then place it at the next contact. The planted leg stays comparatively straight
  as the swing knee bends.
- Aim the head, body, and toes along the walk. Make each arm counter-swing with the opposite leg. Give the near
  and far limbs enough separation to read when they pass each other.
- **End a move that plays once with a hold.** A move loops: after its last key it eases back to its first. For a walk
  that travels, that ease slides the character (and its planted feet) back to the start. Put a last key at the
  move's final beat (`at: beats`) that repeats the end pose for every control the walk moves; `kelo.mjs` keys
  `at: 8`. `character.mjs check` sees that hold and doesn't report the jump from the last key back to the first.
- In a draft, keep both feet visible and hold the camera and floor line fixed. Step through contact, passing, and
  the next contact. Look for sliding soles, crossing silhouettes, and a stop that carries the walk's momentum.

**Prompt to reuse**

> Use the animspec-character skill and the Kelo example to animate a full-body Modern character with a custom Pen
> rig. Have them turn toward the direction of travel, take four relaxed steps, then stop and face the viewer.
> Key one fixed contact point per planted foot and move the body past it. Point both shoes along the walk,
> bend the swinging knee, and swing each arm opposite its leg. Keep the feet and floor visible. Render a short
> GIF or MP4 and inspect the contact and passing frames before sharing the clip and drawing source.

## Principles to key in

| Principle | In the keys |
|---|---|
| Anticipation | a squash or lean the other way, a third to half a beat before the action |
| The hit on the beat | the landing, the kick's full extension or the pop sits on a whole beat (`at: 0`, `at: 1`) |
| Squash and stretch | squash on landing, stretch in the air; more for bouncy eras, none for mid-century |
| Follow-through | `overlap` on arms, lids, tails, hair: 0.08 to 0.15 beats |
| Holds | repeat a pose in two keys a few tenths of a beat apart |
| Timing by era | rubber hose and Saturday morning bounce on every beat; mid-century holds poses; modern sways gently |

## Safety

A large dark shape moving fast across the middle of the frame can fail the flash check, because it changes a lot of
light to dark quickly. If it fails, shrink the move (a smaller hop), the character on screen, or the contrast of the
largest dark area. Never turn the check off. `character.mjs preview` makes the video to check: the draw-on and a move
over the set, with the character at a realistic size (`--size`, 0.6 of the frame height by default).
