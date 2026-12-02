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
  sheet that lasts exactly its beats (`fps` is set to fit), plus a `-s` copy with the mouth open for singing.

## Drawing to controls

- **Squash and stretch about the feet**: put the body in `p.group({ origin: [500, 900], translate: [0, -lift],
  scale: [1 + 0.16 * c.squash, 1 - 0.16 * c.squash], rotate: c.lean }, () => …)`. Keep the volume: widen as it
  flattens.
- **Limbs that attach to a moving body**: inside the group, `p.point(x, y)` gives where a shoulder or hip lands on the
  page; draw the limb outside the group from that point to the hand or foot.
- **A part that moves on the body** (a lid, a hat, ears): a nested group with its own origin.
- **The mouth** is a control from closed (a line) to wide open, so the singing copy is the same drawing at `mouth: 1`.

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
largest dark area. Never turn the check off.
