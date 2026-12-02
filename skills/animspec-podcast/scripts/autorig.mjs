#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Auto-rig a traced drawing: the bones are calculated from the shape itself. The silhouette is thinned to its skeleton;
// ends become tips, junctions become joints, the thickest point becomes the root, and the level decides how many bones
// each limb gets. Every traced point is skinned to its nearest bones, so the drawing bends instead of breaking.
//
//   autorig.mjs rig     <image> <trace.mjs> <rig.json> [--level 1|2|3]   bones from the picture the trace was made from
//   autorig.mjs show    <trace.mjs> <rig.json> <out.png>                 the trace with its bones and joints drawn over it
//   autorig.mjs animate <trace.mjs> <rig.json> <out.mp4> [--draw 4] [--alive 6] [--bpm 100] [--swing 1]
//       draws the trace on (pencil, ink, colour), then brings it alive: a wave runs down each limb on the beat, tips lag
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { skeletonize } from "./trace.mjs";
import { Pen } from "./pen.mjs";

const SEG = { 1: Infinity, 2: 2.6, 3: 1.2 };   // a bone's length in units of the limb's thickness (1: one bone per limb)

/** The figure's silhouette: everything that isn't the background colour (sampled on the border), holes filled. */
function silhouette(img, w) {
  const h = Math.round((img.height / img.width) * w), c = createCanvas(w, h), g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, n = w * h, border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const med = [0, 1, 2].map((k) => border.map((i) => d[i * 4 + k]).sort((a, b) => a - b)[border.length >> 1]), far = (i) => Math.abs(d[i * 4] - med[0]) + Math.abs(d[i * 4 + 1] - med[1]) + Math.abs(d[i * 4 + 2] - med[2]) > 60;
  const outside = new Uint8Array(n), st = border.filter((i) => !far(i)); for (const i of st) outside[i] = 1;   // flood the background from the border
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = b * w + a; if (!outside[j] && !far(j)) { outside[j] = 1; st.push(j); } } }
  return { w, h, mask: Uint8Array.from(outside, (v) => (v ? 0 : 1)), bg: "#" + med.map((v) => v.toString(16).padStart(2, "0")).join("") };
}

/** Bones from a silhouette: [{ a: [x, y], b: [x, y], parent, depth, chain }] plus the root, in silhouette pixels. */
export function bonesOf({ w, h, mask }, level = 2) {
  const { sk, dist } = skeletonize(mask, w, h), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && sk[y * w + x];
  const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], nb = (x, y) => N8.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => on(a, b));
  // prune spurs: an end branch shorter than the thickness where it leaves the body is noise, not a limb
  for (let pass = 0; pass < 6; pass++) { let cut = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!on(x, y) || nb(x, y).length !== 1) continue;
      const run = [[x, y]]; let [cx, cy] = [x, y], prev = null;
      for (;;) { const nx = nb(cx, cy).filter(([a, b]) => !prev || a !== prev[0] || b !== prev[1]); if (nx.length !== 1 || nb(...nx[0]).length > 2) { if (nx.length >= 1) { const [jx, jy] = nx[0]; if (run.length < dist[jy * w + jx] * 0.9) { for (const [a, b] of run) sk[b * w + a] = 0; cut++; } } break; } prev = [cx, cy]; [cx, cy] = nx[0]; run.push([cx, cy]); if (run.length > 4000) break; } }
    if (!cut) break; }
  let root = null, best = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && dist[y * w + x] > best) { best = dist[y * w + x]; root = [x, y]; }
  if (!root) throw new Error("no shape found: is the figure on a plain background?");
  // walk the skeleton tree from the root; a joint at every junction, every end, and every SEG x thickness along a limb
  const seen = new Uint8Array(w * h), bones = [], stack = [{ p: root, joint: root, parent: -1, depth: 0, run: 0, chain: -1 }]; seen[root[1] * w + root[0]] = 1; let chains = 0;
  while (stack.length) {
    // unseen neighbours that touch each other are one path (a diagonal staircase), not a fork: keep one per group, the
    // 4-connected one first; only real separate groups make a branch
    const s = stack.pop(), cand = nb(...s.p).filter(([a, b]) => !seen[b * w + a]).sort((u, v) => (Math.abs(u[0] - s.p[0]) + Math.abs(u[1] - s.p[1])) - (Math.abs(v[0] - s.p[0]) + Math.abs(v[1] - s.p[1]))), next = [];
    for (const q of cand) if (!next.some((r) => Math.abs(r[0] - q[0]) <= 1 && Math.abs(r[1] - q[1]) <= 1)) next.push(q);
    for (const [a, b] of next) seen[b * w + a] = 1;
    const atRoot = s.p === root, branching = next.length > 1 || atRoot; let { joint, parent, depth, run } = s;
    if (branching && !atRoot && (s.p[0] !== joint[0] || s.p[1] !== joint[1])) { bones.push({ a: joint, b: s.p, parent, depth, chain: s.chain }); parent = bones.length - 1; joint = s.p; depth++; run = 0; }   // a junction ends the bone that reached it
    for (const q of next) {
      const chain = branching ? chains++ : s.chain, thick = Math.max(2, dist[q[1] * w + q[0]]), end = nb(...q).filter(([a, b]) => !seen[b * w + a] && !next.some((r) => r[0] === a && r[1] === b)).length === 0;
      let j = joint, par = parent, dep = depth, r = run + 1;
      if ((end || r >= SEG[level] * thick * 2) && Math.hypot(q[0] - j[0], q[1] - j[1]) > 2) { bones.push({ a: j, b: q, parent: par, depth: dep, chain }); par = bones.length - 1; j = q; dep++; r = 0; }
      if (!end) stack.push({ p: q, joint: j, parent: par, depth: dep, run: r, chain });
    }
  }
  return { root, rootThick: best, bones, w, h };
}

/** Rig data for a trace: bones scaled to the trace's coordinates. */
export async function rigImage(image, trace, { level = 2, work = 320 } = {}) {
  const img = await loadImage(image), sil = silhouette(img, work), r = bonesOf(sil, level), s = trace.meta.width / work, S = ([x, y]) => [+(x * s).toFixed(1), +(y * s).toFixed(1)];
  // which bone owns each pixel of the figure, by distance travelled INSIDE the shape (a geodesic Voronoi map): a head point
  // reaches the arm only round through the neck, so it stays with the head
  const { w, h, mask } = sil, own = new Int16Array(w * h).fill(-2), q = [], seed = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (mask[i] && own[i] === -2) { own[i] = v; q.push(i); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - r.root[0], y - r.root[1]) < r.rootThick * 0.8) seed(x, y, -1);
  r.bones.forEach((b, i) => { const n = Math.ceil(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1])); for (let k = 1; k <= n; k++) seed(b.a[0] + ((b.b[0] - b.a[0]) * k) / n, b.a[1] + ((b.b[1] - b.a[1]) * k) / n, i); });
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % w, y = (i / w) | 0; for (const [a2, b2] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a2 < 0 || b2 < 0 || a2 >= w || b2 >= h) continue; const j = b2 * w + a2; if (mask[j] && own[j] === -2) { own[j] = own[i]; q.push(j); } } }
  let rle = "", run = 0, cur = own[0]; for (let i = 1; i <= own.length; i++) { if (i < own.length && own[i] === cur) { run++; continue; } rle += `${cur + 2}:${run + 1},`; cur = own[i]; run = 0; }
  return { level, bg: sil.bg, root: S(r.root), thick: +(r.rootThick * s).toFixed(1), bones: r.bones.map((b) => ({ a: S(b.a), b: S(b.b), parent: b.parent, depth: b.depth, chain: b.chain })), map: { w, h, scale: s, rle } };
}

// ---------- skinning ----------
const segDist = (p, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L)); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy); };
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const rotAbout = (deg, [x, y]) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; };
/** Bone matrices for a pose: angles[i] in degrees about each bone's start, chained parent to child (forward kinematics). */
export function pose(rig, angles, rootMove = [0, 0]) {
  const R = [1, 0, 0, 1, rootMove[0], rootMove[1]], M = [];
  rig.bones.forEach((b, i) => { const par = b.parent >= 0 ? M[b.parent] : R; M[i] = mul(par, rotAbout(angles[i] ?? 0, b.a)); });
  return { R, M };
}
/** Skin weights for a point: the two nearest bones by inverse square distance; near the root (inside the body) the root wins. */
const ownerMaps = new WeakMap();
function owner(rig, p) {   // the bone that owns a point, from the geodesic map (searching outward a little for points on the outline)
  const m = rig.map; if (!m) return undefined; let own = ownerMaps.get(rig);
  if (!own) { own = new Int16Array(m.w * m.h); let i = 0; for (const part of m.rle.split(",")) { if (!part) continue; const [v, n] = part.split(":").map(Number); own.fill(v - 2, i, i + n); i += n; } ownerMaps.set(rig, own); }
  const x0 = Math.round(p[0] / m.scale), y0 = Math.round(p[1] / m.scale);
  for (let r = 0; r <= 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue; const v = own[y * m.w + x]; if (v !== -2) return v; }
  return undefined;
}
export function weights(rig, p) {
  // the bone that owns the point (through the shape), blended with its own parent near the joint they share
  const rd = Math.hypot(p[0] - rig.root[0], p[1] - rig.root[1]); let bi = owner(rig, p), bd;
  if (bi === undefined) { bi = -1; bd = Math.max(0.5, rd - rig.thick * 0.9); rig.bones.forEach((b, i) => { const d = segDist(p, b.a, b.b); if (d < bd) { bd = d; bi = i; } }); }
  if (bi < 0) return [[-1, 1]];
  const b = rig.bones[bi], vx = b.b[0] - b.a[0], vy = b.b[1] - b.a[1], t = Math.max(0, Math.min(1, ((p[0] - b.a[0]) * vx + (p[1] - b.a[1]) * vy) / (vx * vx + vy * vy || 1))), k = Math.max(0, 0.35 - t) / 0.35 * 0.5;
  return k > 0 ? [[bi, 1 - k], [b.parent, k]] : [[bi, 1]];
}
const near = (hx, bg) => { const a = [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)), c = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)); return Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2]) < 45; };
/** Move every coordinate pair of a path through the skinned pose. W caches weights per point. */
export function deformPath(d, rig, P, W = new Map()) {
  const tok = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi), out = []; let i = 0;
  while (i < tok.length) { const t = tok[i]; if (/[MLCQZ]/i.test(t)) { out.push(t); i++; continue; }
    const p = [+tok[i], +tok[i + 1]], key = tok[i] + "," + tok[i + 1]; let w = W.get(key); if (!w) W.set(key, (w = weights(rig, p))); let x = 0, y = 0;
    for (const [b, k] of w) { const m = b < 0 ? P.R : P.M[b]; x += k * (m[0] * p[0] + m[2] * p[1] + m[4]); y += k * (m[1] * p[0] + m[3] * p[1] + m[5]); }
    out.push(x.toFixed(1), y.toFixed(1)); i += 2; }
  return out.join(" ");
}
/** The procedural motion: a wave runs out along every limb; deeper bones lag (follow-through) and swing a little more. */
export function motion(rig, beat, { beats = 2, swing = 1 } = {}) {
  const amp = { 1: 14, 2: 9, 3: 6 }[rig.level] * swing, ph = (beat / beats) * Math.PI * 2;
  return { angles: rig.bones.map((b) => amp * Math.sin(ph - b.depth * 0.9 + (b.chain % 2 ? Math.PI : 0)) * (1 + 0.15 * b.depth)), root: [0, -Math.abs(Math.sin(ph)) * rig.thick * 0.12] };
}

/** A Pen of the trace with every path deformed by the pose (data from the trace module; same order as its draw()). */
function posedPen(mod, rig, P, cache) {
  const D = mod.data, p = new Pen(mod.meta.width - (mod.meta.width % 2), mod.meta.height - (mod.meta.height % 2), { seed: 7 }), def = (d) => deformPath(d, rig, P, cache);
  if (D.base) p.fill(`M 0 0 L ${mod.meta.width} 0 L ${mod.meta.width} ${mod.meta.height} L 0 ${mod.meta.height} Z`, D.base);
  // the background (big regions in the background colour) stays put, drawn WITHOUT its holes: its holes are the figure's
  // rest pose, and once the figure moves they would show through as a ghost. Small background-coloured details (buttons,
  // eye highlights) belong to the figure and move with it.
  const big = D.regions[0]?.area ?? 1, still = (r) => rig.bg && near(r.fill, rig.bg) && r.area > big * 0.2;
  for (const r of D.regions) p.fill(still(r) ? r.outline : def(r.d), r.fill);
  for (const r of D.regions) if (r.ink && !still(r)) p.stroke(def(r.outline), Math.max(1.6, mod.meta.width / 900) * (r.area > big * 0.02 ? 1.4 : 1), { taper: [0.04, 0.04], wobble: 0, color: r.ink });
  return p;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, die = (m, c = 1) => { console.error(m); process.exit(c); };
  const load = async (f) => import(pathToFileURL(path.resolve(f)).href);
  try {
    if (cmd === "rig" && pos.length === 3) { const mod = await load(pos[1]), rig = await rigImage(pos[0], mod, { level: Number(flag("level", 2)) }); fs.writeFileSync(pos[2], JSON.stringify(rig, null, 1)); console.log(JSON.stringify({ rig: pos[2], level: rig.level, bones: rig.bones.length, limbs: new Set(rig.bones.map((b) => b.chain)).size, root: rig.root })); }
    else if (cmd === "show" && pos.length === 3) {
      const mod = await load(pos[0]), rig = JSON.parse(fs.readFileSync(pos[1], "utf8")), p = new Pen(mod.meta.width, mod.meta.height); mod.draw(p); const c = p.render({ progress: 1 }), g = c.getContext("2d"), k = mod.meta.width / 900;
      g.globalAlpha = 0.45; g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; const hue = (i) => `hsl(${(i * 67) % 360} 80% 45%)`;
      for (const b of rig.bones) { g.strokeStyle = hue(b.chain); g.lineWidth = 7 * k; g.lineCap = "round"; g.beginPath(); g.moveTo(...b.a); g.lineTo(...b.b); g.stroke(); }
      for (const b of rig.bones) for (const q of [b.a, b.b]) { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(...q, 9 * k, 0, 7); g.fill(); g.lineWidth = 4 * k; g.strokeStyle = "#1c1424"; g.stroke(); }
      g.fillStyle = "#e0303a"; g.beginPath(); g.arc(...rig.root, 16 * k, 0, 7); g.fill(); g.font = `bold ${Math.round(30 * k)}px sans-serif`; g.fillStyle = "#1c1424"; g.fillText(`level ${rig.level}: ${rig.bones.length} bones, ${new Set(rig.bones.map((b) => b.chain)).size} limbs`, 20 * k, 44 * k);
      fs.writeFileSync(pos[2], c.toBuffer("image/png")); console.log(`wrote ${pos[2]}`); }
    else if (cmd === "animate" && pos.length === 3) {
      const mod = await load(pos[0]), rig = JSON.parse(fs.readFileSync(pos[1], "utf8")), fps = 30, draw = Number(flag("draw", 4)), alive = Number(flag("alive", 6)), bpm = Number(flag("bpm", 100)), swing = Number(flag("swing", 1));
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "autorig-")), still = new Pen(mod.meta.width - (mod.meta.width % 2), mod.meta.height - (mod.meta.height % 2), { seed: 7 }); mod.draw(still); const cache = new Map(); let f = 0;
      const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), save = (c) => fs.writeFileSync(path.join(tmp, `f${String(f++).padStart(5, "0")}.png`), c.toBuffer("image/png"));
      for (let i = 0; i < draw * fps; i++) save(still.render({ progress: ease(i / (draw * fps)), recipe: { grain: false } }));
      for (let i = 0; i < alive * fps; i++) { const beat = (i / fps) * (bpm / 60), m = motion(rig, beat, { swing: Math.min(1, i / fps) * swing }), P = pose(rig, m.angles, m.root); save(posedPen(mod, rig, P, cache).render({ progress: 1, recipe: { grain: false } })); }
      const out = pos[2], unchecked = out.replace(/\.mp4$/, "") + ".unchecked.mp4"; execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-framerate", String(fps), "-i", path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", unchecked]); fs.rmSync(tmp, { recursive: true, force: true });
      const { checkFlash } = await import("./check-flash.mjs"), r = await checkFlash(unchecked); if (!r.pass) die(`flash check failed; kept ${unchecked}`, 3); fs.renameSync(unchecked, out); console.log(JSON.stringify({ video: out, seconds: f / fps, pass: true })); }
    else die("usage:\n  autorig.mjs rig <image> <trace.mjs> <rig.json> [--level 1|2|3]\n  autorig.mjs show <trace.mjs> <rig.json> <out.png>\n  autorig.mjs animate <trace.mjs> <rig.json> <out.mp4> [--draw 4] [--alive 6] [--bpm 100] [--swing 1]", 2);
  } catch (e) { die(e.stack ?? e.message); }
}
