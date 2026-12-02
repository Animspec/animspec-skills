// Mote for an RPG field screen: the SAME drawing as mote-snes2.mjs, drawn at half size into 16 x 24 (the usual overworld character size)
// and quantized with the same palette. Shows what the hi-res pipeline buys: one drawing, any sprite size.
// Original art, written for this skill. Public domain: use it as you like.
import * as M from "./mote-snes2.mjs";
export const meta = { ...M.meta, name: "Mote (rpg 16x24)", id: "moterpg", staffDX: 3, size: [16, 24], hires: { scale: 24, aa: true, exclude: ["shade"], protect: ["hand", "glow"], minCluster: 2 } };
export const loops = M.loops;
export function drawHi(g, ctx) { g.save(); g.scale(0.5, 0.5); M.drawHi(g, ctx); g.restore(); }
export function post(px, { loop, frame, t, c }) {
  const p = M.pose(loop, frame, t), x = Math.round(p.x / 2), top = Math.round(p.top / 2);
  px.set(x + 2, 7 + top, c.glow[1]); px.set(x + 4, 7 + top, c.glow[1]);
  px.set(x - 1, 4 + top, c.spec);
  px.paint((sx, sy) => (sy === 23 && sx >= x - 4 && sx <= x + 5 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
