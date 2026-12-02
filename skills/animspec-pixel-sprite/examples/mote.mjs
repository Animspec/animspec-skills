// Mote: an original 32 x 32 hooded wanderer with a lantern staff. Idle, walk and attack at any BPM.
//   node ../scripts/sprite.mjs build mote.mjs packs/mote --bpm 100
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp, ball, poly, line, fill, outline, track } from "../scripts/sprite-lib.mjs";

export const meta = {
  name: "Mote", id: "mote", size: 32, bpm: 100,
  notes: "A small hooded wanderer: teal cloak, two amber eyes, a lantern on a staff. Faces right; flip in the video.",
  palette: palette({
    ink: "#17121f", cloak: ramp("#3f9c93", 3), face: "#241a2e", glow: ["#e8a33a", "#ffd25a"],
    wood: ["#6b4a35", "#9a6b48"], boot: ramp("#54446a", 2), hand: "#d9a67e", shade: "#2a2540",
  }),
};
export const loops = {
  idle:   { beats: 2, fpb: 2 },
  walk:   { beats: 2, fpb: 4 },
  attack: { beats: 2, fpb: 4, hit: 1 },
};

const CX = 10;                                           // body centre column; the staff has room to swing right
const IDLE_BOB = [0, 0, 1, 1];                            // breathe in on beat 1, out on beat 2
const ATTACK = {                                          // one row per drawing
  angle: [0, -35, -65, 40, 100, 108, 60, 20],             // staff angle from straight up, degrees clockwise
  lean:  [0, -1, -1, 1, 1, 1, 1, 0],                      // body shift in px
  dip:   [0, 0, 1, 0, 1, 1, 0, 0],                        // body drop in px
};

export function draw(px, { loop, frame, t, c }) {
  let bob = 0, lean = 0, angle = 0, sway = 0, footA = [0, 0], footB = [0, 0], armBack = 0, sparks = false, pulse = 0;
  if (loop === "idle") { bob = IDLE_BOB[frame]; sway = [0, 1, 1, 0][frame]; pulse = frame % 2; }
  if (loop === "walk") {
    const a = t * Math.PI * 2 + Math.PI / 2, s = Math.sin(a), k = Math.cos(a);            // one step per beat: feet apart (contact) on t = 0 and 0.5, together (passing) between
    footA = [Math.round(3.4 * s), Math.round(Math.max(0, -k) * 2)]; footB = [Math.round(-3.4 * s), Math.round(Math.max(0, k) * 2)];
    bob = Math.abs(k) > 0.7 ? -1 : 0; armBack = Math.round(-2.4 * s); angle = Math.round(5 * s); sway = -bob;
  }
  if (loop === "attack") { angle = ATTACK.angle[frame]; lean = ATTACK.lean[frame]; bob = ATTACK.dip[frame]; sparks = frame === 4 || frame === 5; footA = [lean > 0 ? 1 : 0, 0]; footB = [lean < 0 ? -1 : 0, 0]; }

  const x = CX + lean, top = bob, glow = c.glow[pulse];
  // boots (feet stay on the ground line; the lift is the only thing that moves them up)
  const boot = (fx, fy, shade) => { px.rect(x - 2 + fx, 27 - fy, 5, 3, c.boot[shade]); px.rect(x - 2 + fx, 27 - fy, 5, 1, c.boot[1]); };
  boot(-3 + footA[0], footA[1], 0); boot(3 + footB[0], footB[1], 1);
  // cloak: a shaded trapezoid, light on the left, hem swaying a pixel
  poly(px, [[x - 4, 15 + top], [x + 4, 15 + top], [x + 7 + sway, 28], [x - 7 + sway, 28]], (px_, py_) => { const u = (px_ - (x - 5)) / 12, d = py_ > 25.5 ? 1 : 0; return c.cloak[Math.max(0, Math.min(2, (u < 0.3 ? 2 : u < 0.62 ? 1 : 0) - d))]; });
  // hood: a ball with a back-leaning peak, and the dark opening with two amber eyes
  ball(px, x + 1, 10 + top, 7, 7, c.cloak);
  poly(px, [[x - 6, 7 + top], [x - 7, 3 + top], [x - 1, 4 + top]], c.cloak[1]);
  fill(px, (fx, fy) => ((fx - (x + 4)) / 4) ** 2 + ((fy - (10 + top)) / 4.2) ** 2 <= 1, c.face);
  px.rect(x + 3, 9 + top, 1, 2, glow); px.rect(x + 6, 9 + top, 1, 2, glow);
  // back arm
  px.rect(x - 6 + armBack, 17 + top, 3, 5, c.cloak[0]);
  // staff: pivots at the front hand; the lantern sits at the top
  const hx = x + 6, hy = 20 + top, rad = (angle * Math.PI) / 180, ux = Math.sin(rad), uy = -Math.cos(rad);
  const tip = [hx + ux * 9, hy + uy * 9], tail = [hx - ux * 8, hy - uy * 8];
  line(px, tail[0], tail[1], tip[0], tip[1], c.wood[0]); line(px, tail[0] - 1, tail[1], tip[0] - 1, tip[1], c.wood[1]);
  px.rect(tip[0] - 1, tip[1] - 1, 3, 3, c.glow[0]); px.set(tip[0], tip[1], glow);
  px.rect(hx - 1, hy - 1, 3, 3, c.cloak[0]); px.set(hx + 1, hy + 1, c.hand);
  if (sparks) { const [sx, sy] = tip; for (const [dx, dy] of [[0, 2], [0, -2], [-2, 0], [2, 2], [2, -2]]) px.set(sx + dx, sy + dy, c.glow[1]); }
  outline(px, c.ink);
  // ground shadow on empty cells only, under the feet
  px.paint((sx, sy) => (sy === 30 && sx >= x - 7 && sx <= x + 8 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
