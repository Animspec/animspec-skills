// Mote, snes era, version 2: drawn at HIGH resolution with vector shapes and gradients, then downscaled, quantized to the
// 15-colour RGB555 palette and cleaned automatically (see references/eras.md, Recipe B). 32 x 48, a taller period proportion.
//   node ../scripts/sprite.mjs build mote-snes2.mjs packs/motesnes2 --bpm 100 && node ../scripts/sprite.mjs check packs/motesnes2
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp } from "../scripts/sprite-lib.mjs";

export const meta = {
  name: "Mote (snes 2)", id: "motesnes2", size: [32, 48], bpm: 100, era: "snes",
  notes: "snes era, hi-res pipeline: shapes drawn at 12x, quantized to 15 RGB555 colours, clusters cleaned, outline rebuilt from the silhouette. Faces right.",
  hires: { scale: 12, aa: true, exclude: ["shade"], protect: ["hand", "glow"], minCluster: 3 },
  palette: palette({
    ink: "#1a1024", cloak: ramp("#3f9c93", 4, { shift: 34, spread: 0.12 }), face: "#2a1c3a", glow: ramp("#f0a830", 2, { shift: 22, spread: 0.14 }),
    wood: ramp("#8a5a3a", 2, { shift: 14, spread: 0.12 }), boot: ramp("#5a4a78", 2, { shift: 20, spread: 0.1 }), hand: "#e0aa80", spec: "#f4f0dc", shade: "#2c2848",
  }, { era: "snes" }),
};
export const loops = {
  idle:   { beats: 2, fpb: 3 },
  walk:   { beats: 2, fpb: 3 },
  attack: { beats: 2, fpb: 3, hit: 1 },
};

const CX = 11;
const IDLE = { bob: [0, 0, 0.8, 1, 0.8, 0], sway: [0, 0.6, 1, 0.6, 0, 0], pulse: [0, 0, 0, 1, 1, 0] };
const ATTACK = { angle: [-10, -72, 48, 92, 96, 35], lean: [-1, -1.5, 0.5, 1, 1, 0], dip: [1, 1.5, 0, 1, 1, 0] };

export function pose(loop, frame, t) {
  const p = { x: CX, top: 0, angle: 0, sway: 0, a: [0, 0], b: [0, 0], armBack: 0, sparks: false, pulse: 0 };
  if (loop === "idle") { p.top = IDLE.bob[frame]; p.sway = IDLE.sway[frame]; p.pulse = IDLE.pulse[frame]; }
  if (loop === "walk") {
    const a = t * Math.PI * 2 + Math.PI / 2, s = Math.sin(a), k = Math.cos(a);
    p.a = [3.4 * s, Math.max(0, -k) * 2.4]; p.b = [-3.4 * s, Math.max(0, k) * 2.4]; p.top = Math.abs(k) > 0.5 ? -1 : 0; p.armBack = -1.6 * s; p.angle = 6 * s; p.sway = -p.top;
  }
  if (loop === "attack") { p.angle = ATTACK.angle[frame]; p.x = CX + ATTACK.lean[frame]; p.top = ATTACK.dip[frame]; p.sparks = frame === 3 || frame === 4; p.pulse = p.sparks ? 1 : 0; p.a = [p.x > CX ? 1 : 0, 0]; p.b = [p.x < CX ? -1 : 0, 0]; }
  return p;
}
const lin = (g, x0, y0, x1, y1, stops) => { const r = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => r.addColorStop(o, c)); return r; };
const rad = (g, x0, y0, r0, x1, y1, r1, stops) => { const r = g.createRadialGradient(x0, y0, r0, x1, y1, r1); stops.forEach(([o, c]) => r.addColorStop(o, c)); return r; };
const capsule = (g, x0, y0, x1, y1, w, style) => { g.lineCap = "round"; g.lineWidth = w; g.strokeStyle = style; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

export function drawHi(g, { loop, frame, t, col, meta: mm }) {
  const p = pose(loop, frame, t), x = p.x, top = p.top, c = col.cloak, sw = p.sway;
  const at = loop === "attack", len = at ? 7.5 : 10.5, hx = x + (at ? 8 : 10 + (mm?.staffDX ?? 0)), hy = 25 + top, rd = (p.angle * Math.PI) / 180, ux = Math.sin(rd), uy = -Math.cos(rd), tip = [hx + ux * len, hy + uy * len], tail = [hx - ux * 9, hy - uy * 9];
  // boots: two rounded blocks, the front one lighter
  const boot = (fx, fy, tone) => { g.fillStyle = lin(g, 0, 42.6 - fy, 0, 45.6 - fy, [[0, col.boot[1]], [1, col.boot[0]]]); if (tone) g.fillStyle = col.boot[1]; g.beginPath(); g.roundRect(x - 2.8 + fx, 42.6 - fy, 5.6, 3.1, 1.2); g.fill(); };
  boot(-3 + p.a[0], p.a[1], 0); boot(3 + p.b[0], p.b[1], 1);
  // back arm, behind the cloak
  capsule(g, x - 3.5, 23 + top, x - 6 + p.armBack, 31 + top, 3.4, c[0]);
  // cloak: a long curved bell, lit from the upper left
  g.beginPath(); g.moveTo(x - 3.8, 19 + top); g.bezierCurveTo(x - 4.2, 29, x - 8.4 + sw * 0.5, 37, x - 7.8 + sw, 44.4); g.lineTo(x + 7.8 + sw, 44.4); g.bezierCurveTo(x + 8.4 + sw * 0.5, 37, x + 4.2, 29, x + 3.8, 19 + top); g.closePath();
  g.fillStyle = lin(g, x - 7, 21 + top, x + 8, 44, [[0, c[3]], [0.3, c[2]], [0.66, c[1]], [1, c[0]]]); g.fill();
  g.save(); g.clip(); g.fillStyle = c[0]; g.fillRect(x - 12, 41.6, 30, 4); g.restore();
  // fold lines, one tone darker than the cloth
  g.lineCap = "round"; g.lineWidth = 0.9; g.strokeStyle = c[0]; g.beginPath(); g.moveTo(x - 1.6, 27 + top); g.quadraticCurveTo(x - 2.4 + sw * 0.3, 34, x - 3 + sw * 0.8, 40.5); g.moveTo(x + 2.2, 27 + top); g.quadraticCurveTo(x + 3.4 + sw * 0.3, 34, x + 4.4 + sw * 0.8, 40.5); g.stroke();
  g.fillStyle = c[0]; g.beginPath(); g.ellipse(x + 1, 21 + top, 5.2, 2.2, 0, 0, Math.PI * 2); g.fill();   // shadow under the hood
  // hood: a ball lit from the upper left, with a back-leaning peak
  g.fillStyle = lin(g, x - 8, 8 + top, x + 6, 21 + top, [[0, c[3]], [0.4, c[2]], [0.78, c[1]], [1, c[0]]]);
  g.beginPath(); g.moveTo(x - 6.5, 12 + top); g.quadraticCurveTo(x - 8.4, 6.5 + top, x - 5.2, 3.2 + top); g.quadraticCurveTo(x - 3, 5.5 + top, x - 1.2, 7 + top); g.arc(x + 1, 14 + top, 7.2, -2.2, 3.4); g.closePath(); g.fill();
  // the dark opening
  g.fillStyle = col.face; g.beginPath(); g.ellipse(x + 4.6, 14 + top, 4.3, 4.9, 0, 0, Math.PI * 2); g.fill();
  // front arm and sleeve to the staff hand
  capsule(g, x + 3.2, 23 + top, hx - 0.8, hy, 3.4, c[1]);
  // staff: a thick wooden pole with a lit edge, and the lantern at the top
  capsule(g, tail[0], tail[1], tip[0], tip[1], 2.0, col.wood[0]); capsule(g, tail[0] - 0.5, tail[1] - 0.2, tip[0] - 0.5, tip[1] - 0.2, 0.8, col.wood[1]);
  g.fillStyle = rad(g, tip[0] - 0.5, tip[1] - 0.5, 0.2, tip[0], tip[1], 2.8, [[0, col.glow[1]], [1, col.glow[p.pulse]]]); g.beginPath(); g.arc(tip[0], tip[1], 2.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = col.hand; g.beginPath(); g.arc(hx, hy + 0.6, 1.6, 0, Math.PI * 2); g.fill();
}
// pixel-exact details placed after quantizing and outlining: eyes, the specular spark, sparks, the ground shadow
export function post(px, { loop, frame, t, c }) {
  const p = pose(loop, frame, t), x = Math.round(p.x), top = Math.round(p.top);
  px.rect(x + 4, 13 + top, 1, 2, c.glow[1]); px.rect(x + 7, 13 + top, 1, 2, c.glow[1]);
  px.set(x - 2, 9 + top, c.spec); px.set(x - 1, 8 + top, c.spec); px.set(x - 2, 10 + top, c.spec);
  if (p.sparks) { const hx = p.x + 8, hy = 25 + p.top, rd = (p.angle * Math.PI) / 180, tx = hx + Math.sin(rd) * 7.5, ty = hy - Math.cos(rd) * 7.5; for (const [dx, dy] of [[0, 3], [0, -3], [-3, 0], [2, 3], [2, -3]]) px.set(tx + dx, ty + dy, c.glow[1]); }
  px.paint((sx, sy) => (sy === 46 && sx >= x - 8 && sx <= x + 9 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
