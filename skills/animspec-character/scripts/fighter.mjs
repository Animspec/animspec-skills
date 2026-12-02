// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// 16-bit fighting-game characters: a skeleton posed per frame, its limbs as shaded capsules (art.mjs shade),
// a 15-colour ramp palette and a dark outline, exported as sprite sheets that animspec's image layer plays.
import { createCanvas } from "@napi-rs/canvas";
import { shade } from "./art.mjs";

export const FIGHTER = { name: "Rook", skin: "#c88858", hair: "#20202c", gi: "#e8e0d0", belt: "#c02020", band: "#c02020" };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), toHex = (v) => "#" + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
/** A 4-step ramp per material, shadows shifted cool, lights warm: 1 outline + 4 x 3 materials + 2 = 15 colours. */
export function palette(d) {
  const r = (c) => [0.42, 0.68, 1, 1.18].map((k, i) => toHex(hex(c).map((v, j) => v * k + [[-6, -4, 16], [-3, -2, 8], [0, 0, 0], [10, 8, 0]][i][j])));
  const [s, h, g] = [r(d.skin), r(d.hair), r(d.gi)];
  return { ink: "#10080c", s1: s[0], s2: s[1], s3: s[2], s4: s[3], h1: h[0], h2: h[1], h3: h[2], h4: h[3], g1: g[0], g2: g[1], g3: g[2], g4: g[3], b1: toHex(hex(d.belt).map((v) => v * 0.6)), b2: d.belt };
}
export const RAMPS = { skin: "2345", hair: "6789", gi: "ABCD", belt: "EF", pit: "11" };
const seg = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(px - ax - t * vx, py - ay - t * vy); };
const R = (a) => (a * Math.PI) / 180, at = (x, y, len, deg) => [x + Math.sin(R(deg)) * len, y + Math.cos(R(deg)) * len];
/** A pose (angles in degrees from straight down; positive swings forward, toward +x) -> a height field. */
/** build: proportions. "classic" is the 64 x 96 fighter; "heroic" is the late-90s versus look: broad shoulders,
 *  big forearms and fists, heavy boots, a smaller head. */
export const BUILDS = { classic: { torso: 9.8, chest: 10.6, arm: 4.6, fore: 3.8, fist: 4.4, thigh: 5.6, shin: 5.4, boot: 3, head: 7.6 }, heroic: { torso: 10.6, chest: 13.6, arm: 5.8, fore: 5.2, fist: 6, thigh: 6.4, shin: 6, boot: 4.6, head: 6.8 } };
export function body(d, p, b = BUILDS.classic) {
  const hip = [32 + (p.dx ?? 0), 62 + (p.dy ?? 0)], lean = p.lean ?? 0, neck = at(hip[0], hip[1], -22, -lean), head = at(neck[0], neck[1], -7, -lean);
  const limb = (o, a1, a2, l1, l2) => { const k = at(o[0], o[1], l1, a1), f = at(k[0], k[1], l2, a2); return [o, k, f]; };
  const legs = [limb(hip, p.thighB, p.shinB, 15, 15), limb(hip, p.thighF, p.shinF, 15, 15)], sh = at(hip[0], hip[1], -19, -lean), arms = [limb(sh, p.armB, p.foreB, 11, 11), limb(sh, p.armF, p.foreF, 11, 11)];
  const parts = [
    ...legs[0].slice(1).map((q, i, a) => ["gi", i ? a[0] : legs[0][0], q, i ? b.shin * 0.96 : b.thigh * 0.96]), ...arms[0].slice(1).map((q, i) => ["gi", i ? arms[0][1] : arms[0][0], q, i ? b.fore * 0.95 : b.arm * 0.95, -0.08]),
    ["gi", hip, sh, b.torso], ["gi", at(sh[0], sh[1], 2, -lean), at(sh[0], sh[1], 3, -lean), b.chest],
    ...legs[1].slice(1).map((q, i) => ["gi", i ? legs[1][1] : legs[1][0], q, i ? b.shin : b.thigh]), ["skin", neck, head, 4], ["skin", head, at(head[0], head[1], -4, -lean), b.head],
    ...arms[1].slice(1).map((q, i) => ["gi", i ? arms[1][1] : arms[1][0], q, i ? b.fore : b.arm]), ["skin", arms[1][2], at(arms[1][2][0], arms[1][2][1], 3.5, p.foreF), b.fist], ["skin", arms[0][2], at(arms[0][2][0], arms[0][2][1], 3.5, p.foreB), b.fist * 0.92, -0.1],
    ["belt", legs[0][2], [legs[0][2][0] + 5, legs[0][2][1] + 1], b.boot * 0.94, -0.1], ["belt", legs[1][2], [legs[1][2][0] + 5, legs[1][2][1] + 1], b.boot],
  ];
  const hairTop = at(head[0], head[1], -9, -lean);
  return (x, y) => { let best = null;
    parts.forEach(([m, a, b, r, l = 0], z) => { const dd = seg(x, y, a[0], a[1], b[0], b[1]); if (dd < r) { const h = z * 3 + Math.sqrt(r * r - dd * dd); if (!best || h > best.h) best = { h, m, l }; } });
    const waist = at(hip[0], hip[1], -2.5, -lean); if (best?.m === "gi" && Math.abs(y - waist[1]) < 1.4 && Math.abs(x - waist[0]) < b.torso + 1) best = { ...best, m: "belt" };
    if (Math.hypot(x - hairTop[0] + 1, (y - hairTop[1]) * 1.25) < b.head && y < head[1] - 1) best = { h: 99, m: "hair" };
    if (Math.abs(y - (head[1] - 3.2)) < 1 && Math.abs(x - head[0]) < b.head - 0.4 && best?.m === "skin") best = { h: 98, m: "belt" };
    if (best?.m === "skin" && Math.abs(y - (head[1] + 0.5)) < 0.8 && Math.abs(x - (head[0] + 3.5)) < 0.7) best = { h: best.h, m: "pit" };
    return best; };
}
const K = { idle: (i) => { const b = Math.sin((i / 4) * Math.PI * 2); return { dy: b * 0.8, lean: 6, thighB: -14, shinB: 4, thighF: 18, shinF: 4, armB: 40, foreB: 150 + b * 4, armF: 54, foreF: 160 + b * 4 }; },
  walk: (i) => { const a = (i / 6) * Math.PI * 2, s = Math.sin(a); return { dy: Math.abs(Math.cos(a)) * -1, lean: 8, thighB: -18 * s, shinB: -18 * s - (s > 0 ? 0 : 20), thighF: 18 * s, shinF: 18 * s - (s < 0 ? 0 : 20), armB: 40 + 10 * s, foreB: 150, armF: 54 - 10 * s, foreF: 160 }; },
  punch: (i) => { const k = [0, 0.6, 1, 0.4][i]; return { dx: k * 2, lean: 8 + k * 8, thighB: -16, shinB: 4, thighF: 22, shinF: 6, armB: 40, foreB: 150, armF: 54 + k * 36, foreF: 160 - k * 70 }; },
  hit: (i) => ({ dx: -2 - i, lean: -12 - i * 4, thighB: -10, shinB: 10, thighF: 20, shinF: 6, armB: -20, foreB: 30, armF: -10, foreF: 40 }),
  win: (i) => ({ dy: -i, lean: 0, thighB: -8, shinB: 0, thighF: 8, shinF: 0, armB: 20, foreB: 30, armF: 170 + i * 6, foreF: 175 + i * 6 }) };
export const MOVES = { idle: 4, walk: 6, punch: 4, hit: 2, win: 2 };
const ease = (k) => k * k * (3 - 2 * k);
/** Versus-style moves: more frames, wind-up and follow-through, a kick, a bigger stance. */
const KV = { idle: (i) => { const b = Math.sin((i / 6) * Math.PI * 2); return { dy: 1 + b * 1.2, lean: 10, thighB: -22, shinB: 12, thighF: 24, shinF: -6, armB: 50, foreB: 140 + b * 6, armF: 66, foreF: 150 + b * 6 }; },
  walk: (i) => { const a = (i / 8) * Math.PI * 2, s = Math.sin(a); return { dy: Math.abs(Math.cos(a)) * -1.5, lean: 12, thighB: -24 * s, shinB: -24 * s - (s > 0 ? 4 : 28), thighF: 24 * s, shinF: 24 * s - (s < 0 ? 4 : 28), armB: 50 + 14 * s, foreB: 140, armF: 66 - 14 * s, foreF: 150 }; },
  punch: (i) => { const k = [-0.35, 0, 0.7, 1, 0.55][i], e = ease(Math.max(0, k)); return { dx: k * 3, lean: 10 + k * 14, thighB: -26, shinB: 14, thighF: 30, shinF: -4, armB: 50 - k * 20, foreB: 140, armF: 66 + e * 26 - (k < 0 ? 30 : 0), foreF: 150 - e * 60 + (k < 0 ? 20 : 0), dxArm: e }; },
  kick: (i) => { const k = [0, 0.5, 1, 1, 0.4, 0][i]; return { dx: -k * 2, dy: -k * 2, lean: 10 - k * 22, thighB: -10, shinB: 6, thighF: 30 + k * 70, shinF: 30 + k * 66, armB: 40, foreB: 130, armF: 60 - k * 20, foreF: 140 }; },
  hit: (i) => ({ dx: -2 - i * 2, lean: -14 - i * 6, thighB: -12, shinB: 14, thighF: 22, shinF: 4, armB: -30 - i * 6, foreB: 20, armF: -16 - i * 8, foreF: 40 }),
  win: (i) => ({ dy: -i * 0.6, lean: -6, thighB: -16, shinB: 0, thighF: 16, shinF: 0, armB: 30, foreB: 40, armF: 140 + i * 4, foreF: 168 + i * 3 }) };
export const MOVES_VS = { idle: 6, walk: 8, punch: 5, kick: 6, hit: 3, win: 3 };
/** One move as cells of a W x H frame each, side by side. */
export function frames(d, move, W = 64, H = 96) { return Array.from({ length: MOVES[move] }, (_, i) => shade(body(d, K[move](i)), W, H, 1, 0, 0, { ramps: RAMPS, fall: 0.002 })); }
/** Versus style: the heroic build at 1.5 cells per unit, so a 96 x 144 sprite with the same skeleton. */
export function framesVs(d, move, S = 1.5) { return Array.from({ length: MOVES_VS[move] }, (_, i) => shade(body(d, KV[move](i), BUILDS.heroic), Math.round(64 * S), Math.round(96 * S), S, 0, 0, { ramps: RAMPS, fall: 0.0015 })); }
/** A hit spark: 4 frames of a hard-edged starburst (white core, yellow, orange, red rim). */
export function spark(size = 64) { const c = createCanvas(size * 4, size), g = c.getContext("2d"), cols = ["#ffffff", "#ffe060", "#ff9020", "#e02010"];
  for (let f = 0; f < 4; f++) { const k = [0.45, 1, 0.8, 0.5][f], cx = f * size + size / 2, cy = size / 2; cols.forEach((col, j) => { const r = (size / 2 - 2) * k * (1 - j * 0.18) * (f === 3 ? 1.1 : 1); g.fillStyle = cols[cols.length - 1 - j]; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + f * 0.2, rr = i % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); if (f < 3 || j > 1) g.fill(); }); }
  const img = g.getImageData(0, 0, c.width, size); for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 127 ? 255 : 0; g.putImageData(img, 0, 0); return c; }
/** Cells -> a PNG sprite sheet in the palette's colours (transparent where "."). */
export function sheetPng(cellsList, pal) {
  const names = Object.keys(pal), W = cellsList[0][0].length, H = cellsList[0].length, c = createCanvas(W * cellsList.length, H), g = c.getContext("2d"), img = g.createImageData(c.width, H);
  cellsList.forEach((cells, k) => cells.forEach((row, y) => row.forEach((ch, x) => { if (ch === ".") return; const [r, gg, b] = hex(pal[names[parseInt(ch, 16) - 1]]), i = (y * c.width + k * W + x) * 4; img.data.set([r, gg, b, 255], i); })));
  g.putImageData(img, 0, 0); return c;
}
