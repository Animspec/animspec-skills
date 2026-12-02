#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Auto-rig a traced drawing: the bones are calculated from the shape itself. The silhouette is thinned to its skeleton;
// ends become tips, junctions become joints, the thickest point becomes the root, and the level decides how many bones
// each limb gets. Every traced point is skinned to its nearest bones, so the drawing bends instead of breaking.
//
//   autorig.mjs analyze <image>      what the picture is, what could move, flash risks, a recommendation and a better prompt
//   autorig.mjs rig     <image> <trace.mjs> <rig.json> [--level 1|2|3]   bones from the picture the trace was made from
//   autorig.mjs rigid   <rig.json> <x,y>                                 point at the grip: what it holds stays rigid (curved blades)
//   autorig.mjs show    <trace.mjs> <rig.json> <out.png>                 the trace with its bones and joints drawn over it
//   autorig.mjs pack    <trace.mjs> <rig.json> <pack-dir> [--size 640] [--bpm 100] [--beats 2]   still, draw-on and alive loop as a pack
//   autorig.mjs animate <trace.mjs> <rig.json> <out.mp4> [--draw 4] [--alive 6] [--bpm 100] [--swing 1]
//       draws the trace on (pencil, ink, colour), then brings it alive: a wave runs down each limb on the beat, tips lag
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { skeletonize, traceImage } from "./trace.mjs";
import { Pen } from "./pen.mjs";
import { timing } from "./animate.mjs";
import { writePack } from "./pack.mjs";

const SEG = { 1: Infinity, 2: 2.6, 3: 1.2 };   // a bone's length in units of the limb's thickness (1: one bone per limb)

/** The figure's silhouette: everything that isn't the background colour (sampled on the border), holes filled. */
function silhouette(img, w, { close = 0, outline = false } = {}) {
  const h = Math.round((img.height / img.width) * w), c = createCanvas(w, h), g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, n = w * h, border = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const med = [0, 1, 2].map((k) => border.map((i) => d[i * 4 + k]).sort((a, b) => a - b)[border.length >> 1]), far = (i) => Math.abs(d[i * 4] - med[0]) + Math.abs(d[i * 4 + 1] - med[1]) + Math.abs(d[i * 4 + 2] - med[2]) > 60;
  if (outline) {   // the outline wall: a cartoon figure is ringed by dark ink; flood the background from the edges and stop at the ink
    const L = (i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2], wall2 = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (L(y * w + x) < 60) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h) wall2[b * w + a] = 1; }
    const out2 = new Uint8Array(n), q = []; for (const i of border) if (!wall2[i] && !out2[i]) { out2[i] = 1; q.push(i); }
    for (let k = 0; k < q.length; k++) { const i = q[k], x = i % w, y = (i / w) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = b * w + a; if (!out2[j] && !wall2[j]) { out2[j] = 1; q.push(j); } } }
    // keep only the biggest enclosed piece (the figure), not every outlined pebble
    const m = Uint8Array.from(out2, (v) => (v ? 0 : 1)), lab = new Int32Array(n).fill(-1), sizes = []; for (let s0 = 0; s0 < n; s0++) { if (!m[s0] || lab[s0] >= 0) continue; const id = sizes.length, st2 = [s0]; lab[s0] = id; let c2 = 0; while (st2.length) { const i = st2.pop(); c2++; const x = i % w, y = (i / w) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = b * w + a; if (m[j] && lab[j] < 0) { lab[j] = id; st2.push(j); } } } sizes.push(c2); }
    const big = sizes.indexOf(Math.max(...sizes)); return { w, h, mask: Uint8Array.from(lab, (v) => (v === big ? 1 : 0)), bg: "#" + med.map((v) => v.toString(16).padStart(2, "0")).join(""), method: "outline" };
  }
  let wall = null; if (close) { wall = new Uint8Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (far(y * w + x)) for (let j = -close; j <= close; j++) for (let i = -close; i <= close; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h) wall[b * w + a] = 1; } }   // ink lines thickened so open outlines enclose the figure
  const blocked = (i) => (wall ? wall[i] : far(i)), outside = new Uint8Array(n), st = border.filter((i) => !blocked(i)); for (const i of st) outside[i] = 1;   // flood the background from the border
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = b * w + a; if (!outside[j] && !blocked(j)) { outside[j] = 1; st.push(j); } } }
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
  const stats = refine(bones, dist, w, best);
  return { root, rootThick: best, bones, w, h, ...stats };
}

/** Clean up the bones: (1) a joint closer to the previous one than 0.8x the local thickness is noise from a busy edge
 *  (fringe, hair, foliage): it is merged away and its children re-attached; (2) a long, very slender, straight run of evenly
 *  thick bones at the end of a limb is a held prop (a blade, a staff): it becomes one bone marked rigid, so it never bends.
 *  Short tip stubs join their parent, and branches that barely stick out of the body (bumps on the outline) are dropped. */
function refine(bones, dist, w, rootThick) {
  const th = (p) => Math.max(1, dist[Math.round(p[1]) * w + Math.round(p[0])] || 1), len = (b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
  const drop = (i) => { bones.splice(i, 1); for (const c of bones) if (c.parent > i) c.parent--; };   // parents always come before children
  let merged = 0;
  for (;;) { const i = bones.findIndex((b, k) => bones.some((c) => c.parent === k) && len(b) < 0.8 * th(b.b)); if (i < 0) break;
    const b = bones[i]; for (const c of bones) if (c.parent === i) { c.parent = b.parent; c.a = b.a; } drop(i); merged++; }
  // a stub at a tip (shorter than 1.5x the thickness, the only child of its parent) is the rounded end of a limb: extend the parent instead
  for (;;) { const i = bones.findIndex((b, k) => b.parent >= 0 && !bones.some((c) => c.parent === k) && bones.filter((c) => c.parent === b.parent).length === 1 && len(b) < 1.5 * th(b.a)); if (i < 0) break;
    bones[bones[i].parent].b = bones[i].b; drop(i); merged++; }
  // a branch that barely sticks out past the body where it starts is a bump on the outline (fringe, a jagged edge), not a limb:
  // the tip's distance from the branch point minus the body's radius there is under 0.35x that radius. Drop the whole branch.
  for (;;) { let hit = -1;
    for (let t = bones.length - 1; t >= 0 && hit < 0; t--) { if (bones.some((c) => c.parent === t)) continue;
      let s0 = t; while (bones[s0].parent >= 0 && bones.filter((c) => c.parent === bones[s0].parent).length === 1) s0 = bones[s0].parent;
      const J = bones[s0].a, rJ = th(J), tip = bones[t].b; if (Math.hypot(tip[0] - J[0], tip[1] - J[1]) - rJ < 0.35 * rJ && bones.length > 1) hit = t; }
    if (hit < 0) break;
    let i = hit; const run = [i]; while (bones[i].parent >= 0 && bones.filter((c) => c.parent === bones[i].parent).length === 1) { i = bones[i].parent; run.push(i); }
    for (const j of run.sort((x, y) => y - x)) drop(j); merged += run.length; }
  const kids = () => bones.map((_, i) => bones.filter((c) => c.parent === i).length), dir = (b) => Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]);
  let rigid = 0, k = kids();
  for (let t = bones.length - 1; t >= 0; t--) { if (k[t] !== 0 || bones[t].rigid) continue;
    const run = [t]; let cur = t;
    // walk back toward the body while the line stays straight AND as thin as the tip: the grip (a thicker hand or arm) ends the prop
    const mid = (b) => th([(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2]), tipTh = mid(bones[t]);
    while (bones[cur].parent >= 0) { const pi = bones[cur].parent, turn = Math.abs(((dir(bones[cur]) - dir(bones[pi]) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (k[pi] !== 1 || turn > (12 * Math.PI) / 180 || mid(bones[pi]) > tipTh * 1.6 + 1) break; run.unshift(pi); cur = pi; }
    const A = bones[run[0]].a, B = bones[t].b, L = Math.hypot(B[0] - A[0], B[1] - A[1]), sm = [];
    for (let i = 2; i <= 10; i++) sm.push(th([A[0] + ((B[0] - A[0]) * i) / 12, A[1] + ((B[1] - A[1]) * i) / 12]));
    const m = sm.reduce((x, y) => x + y, 0) / sm.length, cv = Math.sqrt(sm.reduce((x, y) => x + (y - m) ** 2, 0) / sm.length) / m;
    if (!(L >= 2 * rootThick && L / m >= 16 && m <= 0.3 * rootThick && cv < 0.35)) continue;
    const head = bones[run[0]]; head.b = B; head.rigid = true; head.chain = bones[t].chain; rigid++;
    for (const i of run.slice(1).sort((x, y) => y - x)) drop(i);
    k = kids(); t = bones.length;   // indices shifted: scan again from the end (rigid bones are skipped)
  }
  bones.forEach((b) => { b.depth = b.parent >= 0 ? bones[b.parent].depth + 1 : 0; });
  return { merged, rigid };
}

/** Mark a held prop rigid by hand (a curved blade, a bow: shape alone can't tell them from a scarf or a tail, which should
 *  flutter). Point at the GRIP: the joint nearest the point is found, and every bone that grows out of it (and everything
 *  beyond them) is marked, so a wide blade whose skeleton split into two edges stays one piece. A tip point marks its bone. */
export function markRigid(rig, pt) {
  if (!rig.bones.length) throw new Error("this rig has no bones");
  const joints = rig.bones.flatMap((b) => [b.a, b.b]), J = joints.reduce((p, q) => (Math.hypot(q[0] - pt[0], q[1] - pt[1]) < Math.hypot(p[0] - pt[0], p[1] - pt[1]) ? q : p));
  const at = (q) => Math.hypot(q[0] - J[0], q[1] - J[1]) < 0.5, mark = new Set(rig.bones.map((b, i) => (at(b.a) ? i : -1)).filter((i) => i >= 0));
  if (!mark.size) rig.bones.forEach((b, i) => { if (at(b.b)) mark.add(i); });   // a tip: its own bone
  if (mark.size === rig.bones.filter((b) => b.parent < 0).length && rig.bones.every((b, i) => b.parent >= 0 || mark.has(i))) throw new Error("that is the root: point at the hand that holds the prop");
  rig.bones.forEach((b, i) => { if (mark.has(b.parent)) mark.add(i); });   // parents come before children
  for (const i of mark) rig.bones[i].rigid = true; rig.rigid = rig.bones.filter((b) => b.rigid).length; return { joint: J, marked: mark.size };
}

/** Rig data for a trace: bones scaled to the trace's coordinates. */
export async function rigImage(image, trace, { level = 2, work = 320 } = {}) {
  const img = await loadImage(image); let sil = silhouette(img, work); const edge = (q) => { let e = 0; for (let x = 0; x < q.w; x++) e += q.mask[x] + q.mask[(q.h - 1) * q.w + x]; for (let y = 0; y < q.h; y++) e += q.mask[y * q.w] + q.mask[y * q.w + q.w - 1]; return e / (2 * (q.w + q.h)); }, cv = (m) => m.reduce((a, v) => a + v, 0) / m.length;
  if (!(cv(sil.mask) > 0.03 && cv(sil.mask) < 0.85 && edge(sil) < 0.25)) sil = silhouette(img, work, { outline: true });
  const r = bonesOf(sil, level), s = trace.meta.width / work, S = ([x, y]) => [+(x * s).toFixed(1), +(y * s).toFixed(1)];
  // which bone owns each pixel of the figure, by distance travelled INSIDE the shape (a geodesic Voronoi map): a head point
  // reaches the arm only round through the neck, so it stays with the head
  const { w, h, mask } = sil, own = new Int16Array(w * h).fill(-2), q = [], seed = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (mask[i] && own[i] === -2) { own[i] = v; q.push(i); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - r.root[0], y - r.root[1]) < r.rootThick * 0.8) seed(x, y, -1);
  r.bones.forEach((b, i) => { const n = Math.ceil(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1])); for (let k = 1; k <= n; k++) seed(b.a[0] + ((b.b[0] - b.a[0]) * k) / n, b.a[1] + ((b.b[1] - b.a[1]) * k) / n, i); });
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % w, y = (i / w) | 0; for (const [a2, b2] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (a2 < 0 || b2 < 0 || a2 >= w || b2 >= h) continue; const j = b2 * w + a2; if (mask[j] && own[j] === -2) { own[j] = own[i]; q.push(j); } } }
  let rle = "", run = 0, cur = own[0]; for (let i = 1; i <= own.length; i++) { if (i < own.length && own[i] === cur) { run++; continue; } rle += `${cur + 2}:${run + 1},`; cur = own[i]; run = 0; }
  return { level, bg: sil.bg, root: S(r.root), thick: +(r.rootThick * s).toFixed(1), bones: r.bones.map((b) => ({ a: S(b.a), b: S(b.b), parent: b.parent, depth: b.depth, chain: b.chain, ...(b.rigid ? { rigid: true } : {}) })), merged: r.merged, rigid: r.rigid, map: { w, h, scale: s, rle } };
}

// ---------- hard limits ----------
/** What the trace will and won't do. Pictures below minRetention are refused; drawings over maxShapes, wider than
 *  maxWidth or above maxDetail are refused; motion is idle sway and flutter on rig levels 1-3, never big actions. */
export const LIMITS = { minRetention: 0.55, maxShapes: 3000, maxWidth: 1920, maxDetail: 4, levels: [1, 2, 3], motion: "idle sway, breathing, flutter of loose parts; no walking, turning or new poses" };

// ---------- analysis: what could this picture become? ----------
/** Measurable facts about a picture before anything is traced: what kind of picture it is, whether a figure separates from
 *  the background, its limbs (from the skeleton), thin parts that would bend well, a flash risk, and a recommendation.
 *  The agent adds what only eyes can tell (what the figure IS, and whether the user may use it). */
export { silhouette };
export async function analyze(image, { work = 320 } = {}) {
  const img = await loadImage(image), c = createCanvas(work, Math.round((img.height / img.width) * work)), g = c.getContext("2d"), w = c.width, h = c.height, n = w * h; g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, lum = new Float32Array(n); let bright = 0, sat = 0;
  for (let i = 0; i < n; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); lum[i] = 0.2126 * r + 0.7152 * gg + 0.0722 * b; if (lum[i] > 200) bright++; sat += mx ? (mx - mn) / mx : 0; }
  const hist = new Array(16).fill(0); for (const v of lum) hist[Math.min(15, v >> 4)]++;
  const extremes = (hist[0] + hist[1] + hist[14] + hist[15]) / n, colours = new Set(); for (let i = 0; i < n; i += 3) colours.add(((d[i * 4] >> 5) << 6) | ((d[i * 4 + 1] >> 5) << 3) | (d[i * 4 + 2] >> 5));
  let flat = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; let same = true; for (const o of [4, -4, w * 4, -w * 4]) if (Math.abs(d[i] - d[i + o]) + Math.abs(d[i + 1] - d[i + o + 1]) + Math.abs(d[i + 2] - d[i + o + 2]) > 12) { same = false; break; } if (same) flat++; }
  const flatness = flat / ((w - 2) * (h - 2)), line = extremes > 0.85 && sat / n < 0.15;
  const kind = line ? "line art (ink on paper)" : flatness > 0.75 ? "flat cartoon colour" : flatness > 0.45 ? "illustration (cel-shaded colour)" : "painting or photo (continuous tone)";
  const ok = (m, lim) => { const cv = m.reduce((a, v) => a + v, 0) / n; let e = 0; for (let x = 0; x < w; x++) e += m[x] + m[(h - 1) * w + x]; for (let y = 0; y < h; y++) e += m[y * w] + m[y * w + w - 1]; return cv > 0.03 && cv < 0.85 && e / (2 * (w + h)) < lim; };
  let sil = silhouette(img, work, { close: line ? 3 : 0 }); if (!ok(sil.mask, 0.25) && !line) { const o = silhouette(img, work, { outline: true }); if (ok(o.mask, 0.35)) sil = o; }
  const { mask } = sil, meanLum = lum.reduce((a, v) => a + v, 0) / n;
  const cover = mask.reduce((a, v) => a + v, 0) / n; let edgeTouch = 0; for (let x = 0; x < w; x++) edgeTouch += mask[x] + mask[(h - 1) * w + x]; for (let y = 0; y < h; y++) edgeTouch += mask[y * w] + mask[y * w + w - 1];
  const separable = cover > 0.03 && cover < 0.85 && edgeTouch / (2 * (w + h)) < (sil.method === "outline" ? 0.35 : 0.25);
  let limbs = [], bones = 0;
  if (separable) { try { const r = bonesOf(sil, 2); bones = r.bones.length; const tips = r.bones.filter((b) => !r.bones.some((o) => o.parent === r.bones.indexOf(b)));
    for (const t of tips) { let len = 0, k = r.bones.indexOf(t), first = t; while (k >= 0) { const b = r.bones[k]; len += Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); first = b; k = b.parent; }
      const dx = t.b[0] - r.root[0], dy = t.b[1] - r.root[1], ang = (Math.atan2(dy, dx) * 180) / Math.PI, dir = ang > -135 && ang < -45 ? "up" : ang >= 45 && ang <= 135 ? "down" : Math.abs(ang) <= 45 ? "right" : "left";
      if (len > r.rootThick * 1.2) limbs.push({ dir, length: +(len / r.rootThick).toFixed(1), tip: t.b.map((v) => Math.round(v / work * 100)) }); }
    limbs.sort((a, b) => b.length - a.length); limbs = limbs.slice(0, 6); } catch { /* no figure */ } }
  // flash risk: many small, very bright shapes on a dark ground (lightning, sparks) would strobe if animated as flickers
  let brightBits = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (lum[i] > 220 && (lum[i - 1] < 120 || lum[i + 1] < 120 || lum[i - w] < 120 || lum[i + w] < 120)) brightBits++; }
  const flashRisk = meanLum < 110 && brightBits / n > 0.01;   // sparks or lightning on a dark ground; ink on white paper is not a flash risk
  const level = limbs.length >= 5 ? 3 : limbs.length >= 2 ? 2 : 1, detail = kind.startsWith("line") ? 4 : kind.startsWith("flat") ? 2 : 3;
  const ideas = [];
  if (!separable) ideas.push("animate the whole picture: draw it on (pencil, ink, colour), then a slow camera push or parallax; no rig (the figure doesn't separate from the background)");
  else { ideas.push(`draw it on, then bring it alive with an auto-rig at level ${level}`); for (const l of limbs) ideas.push(`${l.dir === "up" ? "raise or wave" : l.dir === "down" ? "step or kick" : "swing or point"} the ${l.dir}-pointing limb (${l.length}x the body's thickness long${l.length > 3 ? ": long enough to bend smoothly" : ""})`); }
  if (flashRisk) ideas.push("CAUTION: many small bright shapes on dark (lightning, sparks): keep them still or fade them slowly; flickering them would fail the flash check");
  // trace or puppet? Measure it: trace the picture small, render the trace, and compare edge detail with the original.
  // Retention = how much of the original's edge energy the trace reproduces (1 = all of it).
  const measure = async () => { const W2 = 320, data = await traceImage(image, { colours: 12, detail: kind.startsWith("line") ? 4 : 3, width: W2, lineart: kind.startsWith("line") }), H2 = data.height;
    const p = new Pen(W2, H2); if (data.base) p.fill(`M 0 0 L ${W2} 0 L ${W2} ${H2} L 0 ${H2} Z`, data.base); for (const r of data.regions) p.fill(r.d, r.fill); const tr = p.render({ progress: 1, recipe: { grain: false, wobble: 0 } });
    const o = createCanvas(W2, H2); o.getContext("2d").drawImage(img, 0, 0, W2, H2); const A = o.getContext("2d").getImageData(0, 0, W2, H2).data, B = tr.getContext("2d").getImageData(0, 0, W2, H2).data;
    const L = (D, i) => 0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2], grad = (D, x, y) => { const i = (y * W2 + x) * 4; return Math.abs(L(D, i + 4) - L(D, i - 4)) + Math.abs(L(D, i + W2 * 4) - L(D, i - W2 * 4)); };
    let ea = 0, kept = 0, err = 0; for (let y = 1; y < H2 - 1; y++) for (let x = 1; x < W2 - 1; x++) { const ga = grad(A, x, y), gb = grad(B, x, y); ea += ga; kept += Math.min(ga, gb); const i = (y * W2 + x) * 4; err += Math.abs(L(A, i) - L(B, i)); }
    return { retention: +(kept / (ea || 1)).toFixed(2), toneError: +(err / ((W2 - 2) * (H2 - 2))).toFixed(1) }; };
  const fidelity = await measure();
  // HARD LIMITS: the trace is used only where it is faithful. Below the bar the skill refuses and says what picture would
  // work, rather than hand over a muddy result.
  const accept = fidelity.retention >= LIMITS.minRetention;
  const mode = !accept ? { use: "refuse", why: `the trace keeps only ${Math.round(fidelity.retention * 100)}% of this picture's edge detail (the bar is ${Math.round(LIMITS.minRetention * 100)}%): shading, texture or small features would be lost. Use a line-art or flat-colour picture instead (see betterPrompt)` }
    : !separable ? { use: "trace (whole picture)", why: `the trace keeps ${Math.round(fidelity.retention * 100)}% of the edge detail, but no single figure separates: draw the whole picture on; no rig` }
    : { use: "trace", why: `the trace keeps ${Math.round(fidelity.retention * 100)}% of the edge detail: faithful, editable, draws itself on, then comes alive on a level-${level} rig` };
  if (!accept) { ideas.length = 0; ideas.push("nothing: this picture is outside the trace's limits (see why); a line-art or flat-colour version would work"); }
  const prompt = [(!accept || kind.startsWith("painting") || kind.startsWith("illustration")) && "flat colours with clean dark outlines (a cartoon or line-art style), not painterly or soft shading", !separable && "a single character on a plain, light, empty background", cover > 0.6 && "the whole figure in frame with space around it", limbs.length < 2 && separable && "arms and legs clearly apart from the body (an open pose: a star jump, a wave)", flashRisk && "no lightning, sparks or glow effects"].filter(Boolean);
  return { mode, fidelity, limits: LIMITS, kind, flatness: +flatness.toFixed(2), separatedBy: sil.method ?? "background colour", colours: colours.size, figure: separable ? { cover: +cover.toFixed(2), limbs, bones } : null, background: sil.bg, flashRisk, recommend: { detail, level, lineart: kind.startsWith("line"), renderSecondsPer10s: Math.round(({ 1: 60, 2: 90, 3: 150, 4: 260, 5: 360 })[detail] * (kind.startsWith("line") ? 1.4 : 1)) }, ideas, betterPrompt: prompt.length ? `For a cleaner animation, ask the image generator for: ${prompt.join("; ")}.` : "This picture already suits tracing and rigging." };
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
  return k > 0 && !b.rigid ? [[bi, 1 - k], [b.parent, k]] : [[bi, 1]];   // a rigid prop never blends: it would bend at the grip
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
  // bones pointing down (legs on the ground) shift gently; everything else (arms, scarves, tails, hair) swings
  // planted: every bone on the way from the root to a foot (a tip low in the figure) barely moves; small turns add up down a chain
  if (!rig._low) { const low = rig.bones.map((b) => b.b[1]), bottom = Math.max(...low, rig.root[1]), cut = rig.root[1] + (bottom - rig.root[1]) * 0.7;
    for (let i = rig.bones.length - 1; i >= 0; i--) { const pi = rig.bones[i].parent; if (pi >= 0) low[pi] = Math.max(low[pi], low[i]); }
    Object.defineProperty(rig, "_low", { value: low.map((y) => y > cut), enumerable: false }); }
  const plant = (b) => (rig._low[rig.bones.indexOf(b)] ? 0.05 : 1);
  // a rigid prop is carried by the bone that holds it (its own angle stays 0)
  return { angles: rig.bones.map((b) => b.rigid ? 0 : amp * plant(b) * Math.sin(ph - b.depth * 0.9 + (b.chain % 2 ? Math.PI : 0)) * (1 + 0.15 * b.depth)), root: [0, -Math.abs(Math.sin(ph)) * rig.thick * 0.12] };
}

/** A Pen of the trace with every path deformed by the pose (data from the trace module; same order as its draw()). */
function posedPen(mod, rig, P, cache) {
  const D = mod.data, p = new Pen(mod.meta.width - (mod.meta.width % 2), mod.meta.height - (mod.meta.height % 2), { seed: 7 }), def = (d) => deformPath(d, rig, P, cache);
  if (D.base) p.fill(`M 0 0 L ${mod.meta.width} 0 L ${mod.meta.width} ${mod.meta.height} L 0 ${mod.meta.height} Z`, D.base);
  // the background (big regions in the background colour) stays put, drawn WITHOUT its holes: its holes are the figure's
  // rest pose, and once the figure moves they would show through as a ghost. Small background-coloured details (buttons,
  // eye highlights) belong to the figure and move with it.
  // a region outside the figure's cut-out (or, without a map, a big background-coloured one) is background: still
  const big = D.regions[0]?.area ?? 1, inside = (pt) => { const m = rig.map; if (!m) return false; ownerMaps.get(rig) ?? owner(rig, [0, 0]); const x = Math.round(pt[0] / m.scale), y = Math.round(pt[1] / m.scale); return x >= 0 && y >= 0 && x < m.w && y < m.h && ownerMaps.get(rig)[y * m.w + x] !== -2; };
  const stillMemo = new Map(), still = (r) => { if (stillMemo.has(r)) return stillMemo.get(r); let v;
    if (rig.map) { const nums = r.outline.match(/-?\d*\.?\d+/g).map(Number), pts = []; for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]); const pick = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 24)) === 0); v = pick.filter(inside).length / pick.length < 0.5; }
    else v = rig.bg && near(r.fill, rig.bg) && r.area > big * 0.2;
    stillMemo.set(r, v); return v; };
  for (const r of D.regions) if (still(r)) p.fill(r.outline, r.fill);   // background first, whole (its holes are the figure's rest pose)
  for (const r of D.regions) if (!still(r)) p.fill(def(r.d), r.fill);
  for (const r of D.regions) if (r.ink && !still(r)) p.stroke(def(r.outline), Math.max(1.6, mod.meta.width / 900) * (r.area > big * 0.02 ? 1.4 : 1), { taper: [0.04, 0.04], wobble: 0, color: r.ink });
  return p;
}

/** A pack from a trace and its rig, for video specs: <k>-still (the whole picture), <k>-drawon (pencil, ink, colour in
 *  8 steps), <k>-alive (the idle motion as a loop of whole beats at the song's tempo: its last frame flows into its
 *  first). Cells keep the picture's shape; the picture is opaque (it carries its own background): place it full frame. */
export async function packTrace(mod, rig, dir, { name = mod.meta?.name ?? "Trace", size = 640, bpm = 100, beats = 2, rate = 12, swing = 1 } = {}) {
  const W0 = mod.meta.width - (mod.meta.width % 2), H0 = mod.meta.height - (mod.meta.height % 2), k = size / Math.max(W0, H0), cw = Math.round(W0 * k), ch = Math.round(H0 * k);
  const shrink = (c) => { const o = createCanvas(cw, ch), g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, cw, ch); return o; };
  const sheet = (cells) => { const cols = Math.min(cells.length, Math.floor(8192 / cw)), rows = Math.ceil(cells.length / cols); if (rows * ch > 8192) throw new Error(`${cells.length} cells of ${cw} x ${ch} don't fit in 8192 x 8192: use a smaller --size`);
    const c = createCanvas(cols * cw, rows * ch), g = c.getContext("2d"); cells.forEach((x, i) => g.drawImage(x, (i % cols) * cw, Math.floor(i / cols) * ch)); return { canvas: c, cols, rows, count: cells.length }; };
  const id = (String(name).toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^[^a-z]+/, "") || "trace").slice(0, 5), still = new Pen(W0, H0, { seed: 7 }); mod.draw(still);
  const steps = [0.1, 0.25, 0.4, 0.55, 0.68, 0.8, 0.9, 1], t = timing({ beats }, bpm, rate), cache = new Map(), alive = [];
  for (let i = 0; i < t.n; i++) { const m = motion(rig, (i / t.n) * beats, { beats, swing }); alive.push(shrink(posedPen(mod, rig, pose(rig, m.angles, m.root), cache).render({ progress: 1, recipe: { grain: false } }))); }
  const parts = {
    [`${id}-still`]: { canvas: shrink(still.render({ progress: 1, recipe: { grain: false } })), role: "still", anchor: [0.5, 0.5], note: "the whole traced picture" },
    [`${id}-drawon`]: { ...sheet(steps.map((q) => shrink(still.render({ progress: q, recipe: { grain: false } })))), fps: 4, role: "drawon", anchor: [0.5, 0.5], note: "pencil, ink, colour: play once (2 s at fps 4), then cut to alive" },
    [`${id}-alive`]: { ...sheet(alive), fps: +t.fps.toFixed(6), role: "move", anchor: [0.5, 0.5], note: `idle motion, ${beats} beats at ${bpm} BPM; loops; whole beats on frames ${t.beatFrames.join(", ")}` },
  };
  return writePack(dir, { kind: "trace", name, style: "trace", design: { bpm, beats, frames: t.n, beatFrames: t.beatFrames, level: rig.level }, parts, notes: `${cw} x ${ch} cells, opaque (the picture carries its background): place full frame with fit "cover". Show with smoothing "smooth".` });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, die = (m, c = 1) => { console.error(m); process.exit(c); };
  const load = async (f) => import(pathToFileURL(path.resolve(f)).href);
  try {
    if (cmd === "analyze" && pos.length === 1) { const r = await analyze(pos[0]); console.log(JSON.stringify(r, null, 1)); }
    else if (cmd === "rig" && pos.length === 3) { const mod = await load(pos[1]), rig = await rigImage(pos[0], mod, { level: Number(flag("level", 2)) }); fs.writeFileSync(pos[2], JSON.stringify(rig, null, 1)); console.log(JSON.stringify({ rig: pos[2], level: rig.level, bones: rig.bones.length, limbs: new Set(rig.bones.map((b) => b.chain)).size, merged: rig.merged, rigid: rig.rigid, root: rig.root })); }
    else if (cmd === "rigid" && pos.length === 2) { const rig = JSON.parse(fs.readFileSync(pos[0], "utf8")), m = markRigid(rig, pos[1].split(",").map(Number)); fs.writeFileSync(pos[0], JSON.stringify(rig, null, 1)); console.log(JSON.stringify({ rig: pos[0], grip: m.joint, marked: m.marked, rigid: rig.rigid })); }
    else if (cmd === "pack" && pos.length === 3) { const mod = await load(pos[0]), rig = JSON.parse(fs.readFileSync(pos[1], "utf8")), p = await packTrace(mod, rig, pos[2], { size: Number(flag("size", 640)), bpm: Number(flag("bpm", 100)), beats: Number(flag("beats", 2)), name: flag("name") ?? path.basename(path.resolve(pos[2])) }); console.log(JSON.stringify({ pack: pos[2], parts: Object.keys(p.parts), design: p.design })); }
    else if (cmd === "show" && pos.length === 3) {
      const mod = await load(pos[0]), rig = JSON.parse(fs.readFileSync(pos[1], "utf8")), p = new Pen(mod.meta.width, mod.meta.height); mod.draw(p); const c = p.render({ progress: 1 }), g = c.getContext("2d"), k = mod.meta.width / 900;
      g.globalAlpha = 0.45; g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; const hue = (i) => `hsl(${(i * 67) % 360} 80% 45%)`;
      for (const b of rig.bones) { g.strokeStyle = b.rigid ? "#111111" : hue(b.chain); g.lineWidth = (b.rigid ? 11 : 7) * k; g.lineCap = "round"; g.beginPath(); g.moveTo(...b.a); g.lineTo(...b.b); g.stroke(); }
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
    else die("usage:\n  autorig.mjs analyze <image>\n  autorig.mjs rig <image> <trace.mjs> <rig.json> [--level 1|2|3]\n  autorig.mjs rigid <rig.json> <x,y>\n  autorig.mjs pack <trace.mjs> <rig.json> <pack-dir> [--size 640] [--bpm 100] [--beats 2]\n  autorig.mjs show <trace.mjs> <rig.json> <out.png>\n  autorig.mjs animate <trace.mjs> <rig.json> <out.mp4> [--draw 4] [--alive 6] [--bpm 100] [--swing 1]", 2);
  } catch (e) { die(e.stack ?? e.message); }
}
