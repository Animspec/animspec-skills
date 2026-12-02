// An original SNES-style RPG field map: 16 x 14 tiles of 16 px = a 256 x 224 screen. Every tile is drawn at high resolution and
// quantized to a 15-colour RGB555 background palette; the hut and the chest are metatiles on their own palette (`struct`).
//   node ../scripts/tilemap.mjs rpg-level.mjs out-dir          (tileset, map json, still, counts)
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp } from "../scripts/sprite-lib.mjs";

const INK = "#1c1a2e", GRASS = () => ramp("#5e9c4a", 4, { shift: 28, spread: 0.13 }), PATH = () => ramp("#b89460", 2, { shift: 16, spread: 0.2 });
export const palettes = {
  // BG palette 0: the open field (15 colours: ink 1, grass 4, leaf 2, path 2, water 3, stone 3)
  nature: palette({ ink: INK, grass: GRASS(), leaf: ramp("#2f6a4a", 2, { shift: 20, spread: 0.1 }), path: PATH(), water: ramp("#3c78b8", 3, { shift: 26, spread: 0.14 }), stone: ramp("#8a86a0", 3, { shift: 20, spread: 0.14 }) }, { era: "snes" }),
  // BG palette 1: buildings and props, keeping the field colours that show around them
  struct: palette({ ink: INK, grass: GRASS(), path: PATH(), stone: ramp("#8a86a0", 4, { shift: 20, spread: 0.14 }), roof: ramp("#b4503c", 3, { shift: 20, spread: 0.12 }), gold: "#f0c040" }, { era: "snes" }),
  // BG palette 2: the text box
  ui: palette({ ink: INK, box: ramp("#26337a", 3, { shift: 14, spread: 0.1 }), edge: ramp("#7aa0e8", 2, { shift: 10, spread: 0.2 }), cream: "#f2ecd6" }, { era: "snes" }),
};

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const ell = (g, x, y, rx, ry, f) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = f; g.fill(); };
const lin = (g, x0, y0, x1, y1, stops) => { const r = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => r.addColorStop(o, c)); return r; };
const rad = (g, x0, y0, r0, x1, y1, r1, stops) => { const r = g.createRadialGradient(x0, y0, r0, x1, y1, r1); stops.forEach(([o, c]) => r.addColorStop(o, c)); return r; };

function ground(g, c) {
  const gr = c.col.grass; g.fillStyle = gr[2]; g.fillRect(0, 0, 16, 16);
  for (let i = 0; i < 2; i++) ell(g, c.rnd() * 16, c.rnd() * 16, 2 + c.rnd() * 1.6, 1.3 + c.rnd() * 1.2, i % 2 ? gr[1] : gr[3]);
}
function tufts(px, c) {   // pixel-exact grass blades: a light pixel with a dark one under it
  const gr = c.d.grass, n = 2 + Math.floor(c.rnd() * 2);
  for (let i = 0; i < n; i++) { const x = 1 + Math.floor(c.rnd() * 13), y = 2 + Math.floor(c.rnd() * 12); px.set(x, y, gr[3]); px.set(x, y + 1, gr[1]); px.set(x + 1, y + 1, gr[1]); }
}
function path(g, c) {
  ground(g, c); const P = (dx, dy) => c.at(dx, dy) === "p", l = P(-1, 0), r = P(1, 0), t = P(0, -1), b = P(0, 1), pa = c.col.path, gr = c.col.grass;
  const x0 = l ? -4 : 2.2, x1 = r ? 20 : 13.8, y0 = t ? -4 : 2.2, y1 = b ? 20 : 13.8;
  rr(g, x0, y0, x1 - x0, y1 - y0, 4); g.fillStyle = pa[1]; g.fill(); g.lineWidth = 1.4; g.strokeStyle = pa[0]; g.stroke();
  for (const [dx, dy, cx, cy] of [[-1, -1, 0, 0], [1, -1, 16, 0], [-1, 1, 0, 16], [1, 1, 16, 16]]) if (P(dx, 0) && P(0, dy) && !P(dx, dy)) { g.beginPath(); g.arc(cx, cy, 3.4, 0, Math.PI * 2); g.fillStyle = gr[2]; g.fill(); g.lineWidth = 1.4; g.strokeStyle = pa[0]; g.stroke(); }
}
function pathPost(px, c) {
  const pa = c.d.path; for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(c.rnd() * 12), y = 2 + Math.floor(c.rnd() * 12); if (px.cells[y][x] === pa[1]) { px.set(x, y, pa[0]); if (c.rnd() < 0.4) px.set(x + 1, y, pa[0]); } }
}
function water(g, c) {
  const W = (dx, dy) => c.at(dx, dy) === "w", wa = c.col.water, gr = c.col.grass; g.fillStyle = wa[1]; g.fillRect(0, 0, 16, 16);
  if (W(-1, 0) && W(1, 0) && W(0, -1) && W(0, 1)) ell(g, 4 + c.rnd() * 8, 4 + c.rnd() * 8, 2.4 + c.rnd(), 1.1, wa[0]);
  const sh = (3 + (Math.floor(c.phase) % 2)) * 0.5;   // ripples drift by half a tile-row between the two phases
  for (let i = 0; i < 2; i++) { const x = 1 + c.rnd() * 9 + (Math.floor(c.phase) % 2) * 2.5, y = 2 + c.rnd() * 11; g.strokeStyle = wa[2]; g.lineWidth = 0.95; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - 1.3, x + 4, y); g.stroke(); }
  const bank = (rot) => { g.save(); g.translate(8, 8); g.rotate((rot * Math.PI) / 2); g.translate(-8, -8);
    const pts = []; for (let x = 0; x <= 16; x += 2) pts.push([x, 3.2 + Math.sin(x * 0.7 + c.v) * 0.8]);
    g.beginPath(); g.moveTo(0, -1); pts.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(16, -1); g.closePath(); g.fillStyle = gr[2]; g.fill();
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = 1.1; g.strokeStyle = gr[0]; g.stroke();
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + 1.7) : g.moveTo(x, y + 1.7))); g.lineWidth = 0.95; g.strokeStyle = wa[2]; g.stroke(); g.restore(); };
  if (!W(0, -1)) bank(0); if (!W(1, 0)) bank(1); if (!W(0, 1)) bank(2); if (!W(-1, 0)) bank(3);
  for (const [dx, dy, cx, cy] of [[-1, -1, 0, 0], [1, -1, 16, 0], [-1, 1, 0, 16], [1, 1, 16, 16]]) if (W(dx, 0) && W(0, dy) && !W(dx, dy)) { g.beginPath(); g.arc(cx, cy, 3.6, 0, Math.PI * 2); g.fillStyle = gr[2]; g.fill(); g.lineWidth = 1.1; g.strokeStyle = gr[0]; g.stroke(); }
}
function tree(g, c) {
  ground(g, c); const T = (dx, dy) => c.at(dx, dy) === "t", l = T(-1, 0), r = T(1, 0), t = T(0, -1), b = T(0, 1), lf = c.col.leaf, gr = c.col.grass, ink = c.col.ink, pa = c.col.path;
  const x0 = l ? -4 : 0.8, x1 = r ? 20 : 15.2, y0 = t ? -4 : 0.8, y1 = b ? 20 : 12.6;
  if (!b) { ell(g, 8, 14.6, 6, 1.6, gr[0]); g.fillStyle = pa[0]; g.fillRect(6.6, 11, 2.8, 4); g.lineWidth = 0.9; g.strokeStyle = ink; g.strokeRect(6.6, 11, 2.8, 4); }
  rr(g, x0, y0, x1 - x0, y1 - y0, 5.5); g.fillStyle = rad(g, 5, 4, 1, 9, 9, 12, [[0, lf[1]], [1, lf[0]]]); g.fill(); g.lineWidth = 1.3; g.strokeStyle = ink; g.stroke();
  for (let i = 0; i < 3; i++) ell(g, 3 + c.rnd() * 10, 3 + c.rnd() * 7, 2.2, 1.6, gr[1]);   // lit leaf clumps
  ell(g, 11 + c.rnd() * 3, 9 + c.rnd() * 2, 2.6, 1.6, lf[0]);
}
function rock(g, c) {
  ground(g, c); const st = c.col.stone, ink = c.col.ink; ell(g, 8, 13, 6.5, 1.8, c.col.grass[0]);
  g.beginPath(); g.moveTo(2.2, 12.6); g.quadraticCurveTo(1.6, 6, 6, 4); g.quadraticCurveTo(10, 2.4, 13, 6.6); g.quadraticCurveTo(14.6, 10, 13.4, 12.6); g.closePath();
  g.fillStyle = lin(g, 3, 3, 13, 13, [[0, st[2]], [0.5, st[1]], [1, st[0]]]); g.fill(); g.lineWidth = 1.2; g.strokeStyle = ink; g.stroke();
  g.strokeStyle = st[0]; g.lineWidth = 0.8; g.beginPath(); g.moveTo(7, 7); g.lineTo(8.5, 10.5); g.stroke();
}
function bush(g, c) {
  ground(g, c); const lf = c.col.leaf, gr = c.col.grass, ink = c.col.ink; ell(g, 8, 13.6, 6.8, 1.7, gr[0]);
  for (const [x, y, r] of [[5, 9.4, 4.4], [11, 9.6, 4.2], [8, 6.8, 4.8]]) { g.beginPath(); g.arc(x, y, r + 0.7, 0, Math.PI * 2); g.fillStyle = ink; g.fill(); }
  for (const [x, y, r] of [[5, 9.4, 4.4], [11, 9.6, 4.2], [8, 6.8, 4.8]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = rad(g, x - 1.4, y - 1.6, 0.4, x, y, r + 1, [[0, gr[1]], [0.55, lf[1]], [1, lf[0]]]); g.fill(); }
}
function flowers(px, c) {
  tufts(px, c); const pa = c.d.path, st = c.d.stone, gr = c.d.grass; for (let i = 0; i < 3; i++) { const x = 2 + Math.floor(c.rnd() * 11), y = 3 + Math.floor(c.rnd() * 9); px.set(x, y + 1, gr[1]); px.set(x, y, c.rnd() < 0.5 ? st[2] : pa[1]); px.set(x - 1, y, st[2]); px.set(x + 1, y, st[2]); px.set(x, y - 1, st[2]); px.set(x, y, pa[0]); }
}

// the hut: a 3 x 3 metatile, stone walls and a terracotta roof
function hut(g, c) {
  const { stone: s, roof: r, ink, gold, grass: gr } = c.col, o = (w) => { g.lineWidth = w; g.strokeStyle = ink; g.stroke(); };
  ell(g, 24, 45, 22.5, 3.2, gr[0]);
  g.fillStyle = lin(g, 0, 0, 48, 0, [[0, s[3]], [0.55, s[2]], [1, s[1]]]); g.fillRect(7, 22, 34, 22.4); g.lineWidth = 0.8; g.strokeStyle = s[1];
  for (let y = 28; y < 44; y += 5.4) { g.beginPath(); g.moveTo(7, y); g.lineTo(41, y); g.stroke(); for (let x = (y / 5.4) % 2 ? 12 : 17; x < 41; x += 10) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 5.4); g.stroke(); } }
  g.fillStyle = s[0]; g.fillRect(7, 42, 34, 2.4); g.beginPath(); g.rect(7, 22, 34, 22.4); o(1.2);
  g.fillStyle = s[2]; g.fillRect(31, 1, 6, 9); g.beginPath(); g.rect(31, 1, 6, 9); o(1); g.fillStyle = s[0]; g.fillRect(30, 0.5, 8, 2.4);
  g.beginPath(); g.moveTo(1.5, 26); g.lineTo(9, 5); g.lineTo(39, 5); g.lineTo(46.5, 26); g.closePath(); g.fillStyle = lin(g, 6, 5, 42, 26, [[0, r[2]], [0.5, r[1]], [1, r[0]]]); g.fill(); o(1.3);
  g.lineWidth = 0.9; g.strokeStyle = r[0]; for (let y = 9; y < 25; y += 3.6) { const k = (y - 5) / 21; g.beginPath(); g.moveTo(9 - k * 7.5 + 1, y); g.lineTo(39 + k * 7.5 - 1, y); g.stroke(); }
  g.fillStyle = r[2]; g.fillRect(10, 5.6, 28, 1.6); g.fillStyle = s[0]; g.fillRect(4, 26, 40, 2.4);
  g.beginPath(); g.moveTo(20, 44.4); g.lineTo(20, 35.5); g.arc(24, 35.5, 4, Math.PI, 0); g.lineTo(28, 44.4); g.closePath(); g.fillStyle = r[0]; g.fill(); o(1.1);
  g.fillStyle = gold; g.fillRect(11, 30, 6, 6); g.lineWidth = 1; g.strokeStyle = ink; g.strokeRect(11, 30, 6, 6); g.beginPath(); g.moveTo(14, 30); g.lineTo(14, 36); g.stroke();
  g.fillStyle = gold; g.fillRect(31, 30, 6, 6); g.strokeRect(31, 30, 6, 6); g.beginPath(); g.moveTo(34, 30); g.lineTo(34, 36); g.stroke();
}
function chest(g, c) {
  const { path: pa, ink, gold, grass: gr } = c.col; ell(g, 8, 14.2, 6.8, 1.7, gr[0]);
  rr(g, 2.4, 7.6, 11.2, 6.8, 1); g.fillStyle = pa[0]; g.fill(); g.lineWidth = 1.1; g.strokeStyle = ink; g.stroke();
  rr(g, 2.4, 3.6, 11.2, 5.6, 2.4); g.fillStyle = lin(g, 0, 3.6, 0, 9, [[0, pa[1]], [1, pa[0]]]); g.fill(); g.stroke();
  g.fillStyle = gold; g.fillRect(6.8, 3.9, 2.4, 10.2); g.fillRect(7, 7.4, 2, 2.6); g.lineWidth = 0.8; g.strokeStyle = ink; g.strokeRect(6.8, 3.9, 2.4, 10.2);
}

export const spec = {
  tile: 16, scale: 6, seed: 3, palettes,
  map: [
    "tttttttttttttttt",
    "ttggggggtwwwwwtt",
    "tgggggggwwwwwwwt",
    "tgggggggwwwwwwgt",
    "tggggfggwwwwwggt",
    "tggggggggwwgggft",
    "tggpgrgggggggbgt",
    "tgggpgggfggggggt",
    "tgggpggggggcgggt",
    "pppppppppppppggt",
    "tggggggggrggggft",
    "tgbgggggggggfgtt",
    "ttttgggggfgttttt",
    "tttttttttttttttt",
  ].map((r, y) => (y === 6 || y === 7 || y === 8 ? r.split("").map((ch, x) => (x === 3 ? "p" : ch === "p" ? "g" : ch)).join("") : r)),
  legend: {
    g: { pal: "nature", draw: ground, post: tufts }, p: { pal: "nature", draw: path, post: pathPost }, w: { pal: "nature", draw: water },
    t: { pal: "nature", draw: tree }, r: { pal: "nature", draw: rock }, b: { pal: "nature", draw: bush }, f: { pal: "nature", draw: ground, post: flowers }, c: { pal: "nature", draw: ground },
  },
  objects: [
    { x: 2, y: 3, w: 3, h: 3, pal: "struct", draw: hut, post: (put, c) => { const gd = c.d.gold; put(18.5, 40, gd); put(22, 40, gd) && 0; } },
    { x: 11, y: 8, w: 1, h: 1, pal: "struct", draw: chest },
  ],
};
