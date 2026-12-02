// A starter sprite: a round blob with two eyes. Copy it, rename it, redraw it.
//   node ../scripts/sprite.mjs build starter.mjs packs/blob --bpm 100
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp, ball, slab, outline, track, shadow } from "../scripts/sprite-lib.mjs";

export const meta = {
  name: "Blob", id: "blob", size: 32, bpm: 100,
  palette: palette({ ink: "#17121f", body: ramp("#5aa0d8", 3), eye: ["#f4f1e8"], pupil: "#17121f", shade: "#2a2540" }),
};
export const loops = {
  idle: { beats: 2, fpb: 2 },            // 4 drawings, one breath per two beats (a 1 px bob needs few drawings)
  hop:  { beats: 1, fpb: 4, hit: 0.5 },  // lands on drawing 2 (half a beat in)
};
export function draw(px, { loop, t, c }) {
  const bob = loop === "idle" ? track(t, [[0, 0], [0.5, 1], [1, 0]]) : track(t, [[0, 0], [0.25, -5], [0.5, 0], [0.6, 1], [1, 0]], "linear");
  const y = Math.round(24 + bob), squash = loop === "hop" && t >= 0.5 && t < 0.75 ? 2 : 0;
  shadow(px, 16, 28, 8 - Math.min(2, Math.max(0, -bob / 2)), c.shade);
  ball(px, 16, y - 3 + squash / 2, 9 + squash, 8 - squash, c.body);
  px.rect(12, y - 6, 2, 3, c.eye[0]); px.rect(18, y - 6, 2, 3, c.eye[0]); px.set(13, y - 5, c.pupil); px.set(19, y - 5, c.pupil);
  outline(px, c.ink);
}
