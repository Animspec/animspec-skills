// Mote at overworld size, 16 x 24: a DEDICATED drawing, placed pixel by pixel, not mote-snes2.mjs shrunk. Halving the 32 x 48 drawing
// smears the staff, the cloak edge and the eyes (references/tiles-and-maps.md, "Overworld size"). This keeps what reads at 16 px: a
// big hood with two glowing eyes, a bell cloak, a 1-pixel staff with a 2 x 2 lantern, and the same palette and poses as Mote.
//   node ../scripts/sprite.mjs build mote-rpg.mjs packs/moterpg --bpm 100 && node ../scripts/sprite.mjs check packs/moterpg
// Original art, written for this skill. Public domain: use it as you like.
import * as M from "./mote-snes2.mjs";
import { fill, ball, line, selout } from "../scripts/sprite-lib.mjs";

// fit: "box": the art is meant to fill its 16 x 24 box, so `check` reports pixels on the canvas edge as information, not a warning.
export const meta = { ...M.meta, name: "Mote (rpg 16x24)", id: "moterpg", size: [16, 24], fit: "box", groundMargin: 2, hires: undefined,
  notes: "overworld size: a dedicated pixel drawing with the snes2 palette and poses. Faces right." };
export const loops = M.loops;

export function draw(px, { loop, frame, t, c, meta: mm }) {
  const p = M.pose(loop, frame, t), x = 7 + Math.round((p.x - 11) / 2), y = Math.max(-1, Math.min(1, Math.round(p.top))), lean = p.sway > 0.5 ? 1 : 0, cl = c.cloak;
  // boots: two 3 x 2 blocks, the back one darker; a lifted foot rises one row
  px.rect(x - 3 + Math.round(p.a[0] / 2), 19 - (p.a[1] > 1 ? 1 : 0), 3, 2, c.boot[0]); px.rect(x + 1 + Math.round(p.b[0] / 2), 19 - (p.b[1] > 1 ? 1 : 0), 3, 2, c.boot[1]);
  // cloak: a bell from row 11 to 19, lit on the left, the hem one tone darker
  fill(px, (X, Y) => Y >= 11 + y && Y <= 19 && Math.abs(X - (x + 0.5 + (lean * (Y - 11)) / 8)) <= 2.6 + (Y - 11 - y) * 0.4,
    (X, Y) => { if (Y > 18) return cl[0]; const half = 2.6 + (Y - 11 - y) * 0.4, v = (X - (x + 0.5) + half) / (2 * half); return cl[Math.max(0, Math.min(3, 3 - Math.floor(v * 3.2)))]; });
  // hood: a shaded ball with a back-leaning peak, then the dark opening, two eyes and a spark of light
  ball(px, x + 0.5, 6.5 + y, 4.8, 5, cl); px.set(x - 4, 2 + y, cl[2]).set(x - 4, 1 + y, cl[3]).set(x - 3, 1 + y, cl[2]);
  fill(px, (X, Y) => ((X - (x + 3)) / 2.4) ** 2 + ((Y - (7.5 + y)) / 2.8) ** 2 <= 1, c.face);
  px.set(x + 2, 7 + y, c.glow[1]).set(x + 4, 7 + y, c.glow[1]).set(x - 2, 4 + y, c.spec);
  // staff: one pixel of wood, held at the side; it swings on the attack. The lantern is a 2 x 2 block at the top.
  const at = loop === "attack", hand = [x + (at ? 3 : 5), 13 + y], rd = (p.angle * Math.PI) / 180, len = at ? 4 : 8;
  const tip = [Math.min(px.w - 2, hand[0] + Math.sin(rd) * len), hand[1] - Math.cos(rd) * len],   // the lantern stays inside the box
    tail = at ? [hand[0] - Math.sin(rd) * 3, hand[1] + Math.cos(rd) * 3] : [hand[0], 19];
  line(px, x + 2, 12 + y, hand[0] - 1, hand[1], cl[1]);
  line(px, tail[0], tail[1], tip[0], tip[1], c.wood[0]);
  px.rect(Math.round(tip[0]) - (at ? 0 : 1), Math.round(tip[1]) - 1, 2, 2, c.glow[p.pulse]).set(Math.round(tip[0]) - (at ? 0 : 1), Math.round(tip[1]) - 1, c.glow[1]);
  px.set(hand[0], hand[1], c.hand);
  selout(px, mm.palette, c.ink);
  if (p.sparks) for (const [dx, dy] of [[0, -2], [2, 0], [0, 2]]) px.set(Math.round(tip[0]) + dx, Math.round(tip[1]) + dy, c.glow[1]);
  px.paint((sx, sy) => (sy === 22 && sx >= x - 3 && sx <= x + 4 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
