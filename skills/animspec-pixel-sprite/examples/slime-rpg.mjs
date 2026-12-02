// An original jelly enemy for the field screen: 16 x 16, drawn at high resolution like Mote. Loops: idle bounce, hurt, melt.
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp } from "../scripts/sprite-lib.mjs";
export const meta = {
  name: "Jelly (rpg 16x16)", id: "jellyrpg", size: [16, 16], bpm: 100, era: "snes",
  notes: "original enemy; faces the viewer; hurt flashes cream for one drawing",
  hires: { scale: 24, aa: true, exclude: ["shade"], protect: ["cream", "glint"], minCluster: 2 },
  palette: palette({ ink: "#1a1024", jelly: ramp("#c25ab0", 4, { shift: 30, spread: 0.12 }), cream: "#f4f0dc", glint: ramp("#f0c040", 2, { shift: 18, spread: 0.12 }), shade: "#2c2848" }, { era: "snes" }),
};
export const loops = { idle: { beats: 2, fpb: 3 }, hurt: { beats: 1, fpb: 3, hit: 0 }, melt: { beats: 2, fpb: 3 } };
const SQ = {
  idle: [[12, 8.5], [12.6, 8], [13.4, 7], [12.4, 8.4], [11.4, 9.6], [11.8, 9]],
  hurt: [[15, 5.5], [9.5, 11], [12.5, 8]],
  melt: [[12.5, 7.5], [13.5, 6], [14.5, 4.2], [15, 2.8], [15.4, 1.8], [15.6, 1.1]],
};
const lin = (g, x0, y0, x1, y1, st) => { const r = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => r.addColorStop(o, c)); return r; };
export function drawHi(g, { loop, frame, col }) {
  const [w, h] = SQ[loop][frame], j = col.jelly, b = 14.6, x = 8, tilt = loop === "hurt" && frame === 1 ? 0 : 0;
  g.beginPath(); g.moveTo(x - w / 2, b); g.bezierCurveTo(x - w / 2 - 0.4, b - h * 0.55, x - w / 4, b - h, x, b - h); g.bezierCurveTo(x + w / 4, b - h, x + w / 2 + 0.4, b - h * 0.55, x + w / 2, b); g.bezierCurveTo(x + w / 4, b + 0.5, x - w / 4, b + 0.5, x - w / 2, b); g.closePath();
  g.fillStyle = lin(g, x - w / 2, b - h, x + w / 2, b, [[0, j[3]], [0.4, j[2]], [0.75, j[1]], [1, j[0]]]); g.fill();
}
export function post(px, { loop, frame, c }) {
  const [w, h] = SQ[loop][frame], b = 14, top = Math.round(b - h), cx = 8;
  if (h > 4.5) {
    const ey = Math.round(b - h * 0.5);
    if (loop === "hurt" && frame === 0) { px.set(cx - 3, ey, c.ink); px.set(cx - 2, ey + 1, c.ink); px.set(cx - 3, ey + 2, c.ink); px.set(cx + 3, ey, c.ink); px.set(cx + 2, ey + 1, c.ink); px.set(cx + 3, ey + 2, c.ink); }
    else { px.rect(cx - 3, ey, 2, 2, c.cream); px.rect(cx + 1, ey, 2, 2, c.cream); px.set(cx - 2, ey + 1, c.ink); px.set(cx + 1, ey + 1, c.ink); }
    px.set(cx - Math.round(w / 3), top + 2, c.cream); px.set(cx - Math.round(w / 3) + 1, top + 1, c.cream);
  }
  px.paint((sx, sy) => (sy === 15 && sx >= cx - Math.round(w / 2) - 1 && sx <= cx + Math.round(w / 2) + 1 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
