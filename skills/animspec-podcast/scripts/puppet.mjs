#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Puppet: the ORIGINAL picture comes alive on the auto-rig. A triangle mesh over the figure is moved by the rig's skinning
// and the picture is warped triangle by triangle; the figure is lifted off a background plate whose hole is filled
// (inpainted from its edges), so nothing shows through when the figure moves. Same rig and motion as the trace.
// Limits: it can only move what is drawn (no new views, no uncovered parts, no big actions). See analyze's per-limb range.
//
//   puppet.mjs animate <image> <rig.json> <out.mp4> [--width 1080] [--alive 6] [--bpm 90] [--swing 0.8] [--grid 18]
//   puppet.mjs plate   <image> <rig.json> <out.png>      the inpainted background (what is behind the figure)
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { pose, motion, weights } from "./autorig.mjs";

/** The figure mask at full size from the rig's ownership map (inside = owned by a bone or the root). */
function maskOf(rig, W, H) {
  const m = rig.map, own = new Int16Array(m.w * m.h); let i = 0; for (const part of m.rle.split(",")) { if (!part) continue; const [v, n] = part.split(":").map(Number); own.fill(v - 2, i, i + n); i += n; }
  const small = createCanvas(m.w, m.h), g = small.getContext("2d"), im = g.createImageData(m.w, m.h);
  for (let k = 0; k < own.length; k++) { im.data[k * 4 + 3] = own[k] !== -2 ? 255 : 0; } g.putImageData(im, 0, 0);
  const big = createCanvas(W, H), bg = big.getContext("2d"); bg.imageSmoothingEnabled = true; bg.filter = "blur(1.5px)"; bg.drawImage(small, 0, 0, W, H); return { canvas: big, own, w: m.w, h: m.h };
}
/** The background with the figure removed: masked pixels filled from their known neighbours, ring by ring (onion peel),
 *  at the map's size, then blurred and scaled up. Crude, but only seen where a limb has moved away. */
function plate(img, rig, W, H) {
  const { own, w, h } = maskOf(rig, 4, 4), c = createCanvas(w, h), g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), px = d.data;
  const known = new Uint8Array(w * h); for (let k = 0; k < known.length; k++) known[k] = own[k] === -2 ? 1 : 0;
  for (let k = 0; k < known.length; k++) if (own[k] !== -2) { const x = k % w, y = (k / w) | 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < w && b < h) known[b * w + a] = 0; } }   // grow the hole a little (from the ORIGINAL mask): the outline goes too
  let left = known.reduce((a, v) => a + (v ? 0 : 1), 0);
  while (left > 0) { const fill = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (known[k]) continue; let r = 0, gg = 0, b = 0, n = 0; for (const [a, c2] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1], [x + 1, y + 1], [x - 1, y - 1], [x + 1, y - 1], [x - 1, y + 1]]) { if (a < 0 || c2 < 0 || a >= w || c2 >= h) continue; const q = c2 * w + a; if (!known[q]) continue; r += px[q * 4]; gg += px[q * 4 + 1]; b += px[q * 4 + 2]; n++; } if (n) fill.push([k, r / n, gg / n, b / n]); }
    if (!fill.length) break; for (const [k, r, gg, b] of fill) { px[k * 4] = r; px[k * 4 + 1] = gg; px[k * 4 + 2] = b; known[k] = 1; left--; } }
  g.putImageData(d, 0, 0); const out = createCanvas(W, H), og = out.getContext("2d"); og.filter = "blur(6px)"; og.drawImage(c, 0, 0, W, H); og.filter = "none";
  // keep the real background outside the figure, sharp: draw the original through the inverse of the (soft) mask
  const fig = maskOf(rig, W, H).canvas, keep = createCanvas(W, H), kg = keep.getContext("2d"); kg.drawImage(img, 0, 0, W, H); kg.globalCompositeOperation = "destination-out"; kg.drawImage(fig, 0, 0); og.drawImage(keep, 0, 0); return out;
}
/** The figure alone (the original with the mask as alpha). */
function figureLayer(img, rig, W, H) { const c = createCanvas(W, H), g = c.getContext("2d"); g.drawImage(img, 0, 0, W, H); g.globalCompositeOperation = "destination-in"; g.drawImage(maskOf(rig, W, H).canvas, 0, 0); return c; }
/** A triangle mesh over the figure's bounding box (cells of `step` px), keeping triangles that touch the figure. */
function mesh(rig, W, H, step) {
  const m = maskOf(rig, 4, 4), inside = (x, y) => { const a = Math.min(m.w - 1, Math.max(0, Math.round((x / W) * m.w))), b = Math.min(m.h - 1, Math.max(0, Math.round((y / H) * m.h))); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = (b + j) * m.w + a + i; if (m.own[q] !== undefined && m.own[q] !== -2) return true; } return false; };
  const cols = Math.ceil(W / step), rows = Math.ceil(H / step), V = [], id = (i, j) => j * (cols + 1) + i, tris = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) V.push([Math.min(W, i * step), Math.min(H, j * step)]);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const cx = (i + 0.5) * step, cy = (j + 0.5) * step; if (!inside(cx, cy) && !inside(i * step, j * step) && !inside((i + 1) * step, (j + 1) * step)) continue; tris.push([id(i, j), id(i + 1, j), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i, j + 1)]); }
  return { V, tris };
}
/** Draw one source triangle of `src` into a destination triangle (affine map + clip, slightly enlarged against seams). */
function warpTri(g, src, s, d) {
  const [x0, y0] = s[0], [x1, y1] = s[1], [x2, y2] = s[2], [u0, v0] = d[0], [u1, v1] = d[1], [u2, v2] = d[2], den = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1); if (!den) return;
  const a = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / den, b = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / den, c = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / den, dd = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / den;
  const e = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / den, f = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / den;
  const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3, grow = (p) => { const dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy) || 1; return [p[0] + (dx / L) * 0.8, p[1] + (dy / L) * 0.8]; };
  g.save(); g.beginPath(); g.moveTo(...grow(d[0])); g.lineTo(...grow(d[1])); g.lineTo(...grow(d[2])); g.closePath(); g.clip(); g.setTransform(a, b, c, dd, e, f); g.drawImage(src, 0, 0); g.restore();
}

export async function animate(image, rig, out, { width = 1080, alive = 6, bpm = 90, swing = 0.8, grid = 18, fps = 30 } = {}) {
  const img = await loadImage(image), W = width - (width % 2), H = Math.round((img.height / img.width) * W) - (Math.round((img.height / img.width) * W) % 2), k = W / (rig.map.w * rig.map.scale);
  const R = k === 1 ? rig : { ...rig, root: rig.root.map((v) => v * k), thick: rig.thick * k, bones: rig.bones.map((b) => ({ ...b, a: b.a.map((v) => v * k), b: b.b.map((v) => v * k) })), map: { ...rig.map, scale: rig.map.scale * k } };
  const bg = plate(img, R, W, H), fig = figureLayer(img, R, W, H), M = mesh(R, W, H, grid), Wt = M.V.map((p) => weights(R, p)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "puppet-")), c = createCanvas(W, H), g = c.getContext("2d");
  try {
    for (let f = 0; f < alive * fps; f++) {
      const beat = (f / fps) * (bpm / 60), mo = motion(R, beat, { swing: Math.min(1, f / fps) * swing }), P = pose(R, mo.angles, mo.root);
      const D = M.V.map((p, i) => { let x = 0, y = 0; for (const [b, w] of Wt[i]) { const m = b < 0 ? P.R : P.M[b]; x += w * (m[0] * p[0] + m[2] * p[1] + m[4]); y += w * (m[1] * p[0] + m[3] * p[1] + m[5]); } return [x, y]; });
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); for (const t of M.tris) warpTri(g, fig, t.map((i) => M.V[i]), t.map((i) => D[i]));
      fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), c.toBuffer("image/png"));
    }
    const unchecked = out.replace(/\.mp4$/, "") + ".unchecked.mp4"; execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-framerate", String(fps), "-i", path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", unchecked]);
    const { checkFlash } = await import("./check-flash.mjs"), r = await checkFlash(unchecked); if (!r.pass) return { pass: false, video: unchecked };
    fs.renameSync(unchecked, out); return { pass: true, video: out, seconds: alive, triangles: M.tris.length };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    const rig = pos[1] ? JSON.parse(fs.readFileSync(pos[1], "utf8")) : null;
    if (cmd === "animate" && pos.length === 3) { const r = await animate(pos[0], rig, pos[2], { width: Number(flag("width", 1080)), alive: Number(flag("alive", 6)), bpm: Number(flag("bpm", 90)), swing: Number(flag("swing", 0.8)), grid: Number(flag("grid", 18)) }); console.log(JSON.stringify(r)); if (!r.pass) die(`flash check failed; kept ${r.video}`, 3); }
    else if (cmd === "plate" && pos.length === 3) { const img = await loadImage(pos[0]), W = 1080, H = Math.round((img.height / img.width) * W); fs.writeFileSync(pos[2], plate(img, rig, W, H).toBuffer("image/png")); console.log(`wrote ${pos[2]}`); }
    else die("usage:\n  puppet.mjs animate <image> <rig.json> <out.mp4> [--width 1080] [--alive 6] [--bpm 90] [--swing 0.8] [--grid 18]\n  puppet.mjs plate <image> <rig.json> <out.png>", 2);
  } catch (e) { die(e.stack ?? e.message); }
}
