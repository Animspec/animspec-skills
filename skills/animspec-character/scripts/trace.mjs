#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Trace a picture into a pen drawing, then animate it the pen's way: pencil, ink stroke by stroke, colour.
// The picture must be one the user may use this way: their own, generated for them from a prompt, or licensed for it.
// Never trace someone else's artwork or a real person's likeness without permission.
//
//   trace.mjs trace   <image> <drawing.mjs> [--colours 8] [--detail 3] [--width 1920] [--ink tone|dark|none] [--contrast 22] [--lineart] [--name N]
//       writes an ordinary pen drawing module (meta, draw): regions as fills (holes kept), outlines as ink strokes,
//       big shapes first. Edit it like any drawing; animspec-character can build it into a pack.
//   trace.mjs animate <drawing.mjs> <out.mp4> [--seconds 6] [--hold 2] [--fps 30] [--paper "#f4ecdc"] [--still out.png]
//       the draw-on as a video (kept only if check-flash passes, else <out>.unchecked.mp4 and exit 3)
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Pen } from "./pen.mjs";

const DETAIL = { 1: { work: 240, min: 120, eps: 1.6 }, 2: { work: 320, min: 60, eps: 1.3 }, 3: { work: 420, min: 36, eps: 1.1 }, 4: { work: 560, min: 20, eps: 0.9 }, 5: { work: 720, min: 12, eps: 0.75 } };
const hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Colours: k-means on a sample of pixels, seeded deterministically from evenly spaced picks sorted by brightness. */
function palette(px, n, k) {
  const step = Math.max(1, Math.floor(n / 6000)), pts = []; for (let i = 0; i < n; i += step) pts.push([px[i * 3], px[i * 3 + 1], px[i * 3 + 2]]);
  const sorted = [...pts].sort((a, b) => luma(a) - luma(b)); let cent = Array.from({ length: k }, (_, i) => [...sorted[Math.floor(((i + 0.5) / k) * sorted.length)]]);
  for (let it = 0; it < 10; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let b = 0, bd = Infinity; cent.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11; if (d < bd) { bd = d; b = j; } }); const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    cent = cent.map((c, j) => (sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c));
  }
  return cent;
}
/** Image -> { w, h, cols (palette), lab (Int16Array: colour per pixel), comp (component id per pixel) }. */
/** Otsu's threshold on a brightness histogram: the cut that best separates ink from paper. */
function otsu(lum) { const hist = new Array(256).fill(0); for (const v of lum) hist[Math.max(0, Math.min(255, v | 0))]++; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sB = 0, best = 0, cut = 128; for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = lum.length - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; cut = t; } } return cut; }
async function regionsOf(file, { colours, work, min, lineart = false }) {
  const img = await loadImage(file), w = work, h = Math.max(8, Math.round((img.height / img.width) * work)), cv = createCanvas(w, h), g = cv.getContext("2d");
  if (!lineart) g.filter = "blur(1px)"; g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, n = w * h, px = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { px[i * 3] = d[i * 4]; px[i * 3 + 1] = d[i * 4 + 1]; px[i * 3 + 2] = d[i * 4 + 2]; }
  let cols, lab = new Int16Array(n);
  if (lineart) {   // ink on paper: two tones split at Otsu's threshold, no colour quantizing and no majority filter (both eat thin lines)
    const lum = new Float32Array(n); for (let i = 0; i < n; i++) lum[i] = luma([px[i * 3], px[i * 3 + 1], px[i * 3 + 2]]); const cut = otsu(lum), acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = 0; i < n; i++) { const k = lum[i] <= cut ? 0 : 1; lab[i] = k; acc[k][0] += px[i * 3]; acc[k][1] += px[i * 3 + 1]; acc[k][2] += px[i * 3 + 2]; acc[k][3]++; }
    cols = acc.map((a) => (a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : [128, 128, 128]));
  } else {
  cols = palette(px, n, colours);
  for (let i = 0; i < n; i++) { let b = 0, bd = Infinity; cols.forEach((c, j) => { const dd = (px[i * 3] - c[0]) ** 2 * 0.3 + (px[i * 3 + 1] - c[1]) ** 2 * 0.59 + (px[i * 3 + 2] - c[2]) ** 2 * 0.11; if (dd < bd) { bd = dd; b = j; } }); lab[i] = b; }
  }
  // a majority filter takes off the speckle a quantizer leaves
  if (!lineart) for (let pass = 0; pass < 2; pass++) { const src = lab.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const cnt = new Map(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = src[(y + j) * w + x + i]; cnt.set(v, (cnt.get(v) ?? 0) + 1); } let best = src[y * w + x], bc = 0; for (const [v, c] of cnt) if (c > bc) { bc = c; best = v; } if (bc >= 5) lab[y * w + x] = best; } }
  // connected regions; ones smaller than `min` pixels join their most common neighbour
  let comp;
  for (let pass = 0; pass < 3; pass++) {
    comp = new Int32Array(n).fill(-1); const sizes = [], stack = []; let id = 0;
    for (let s = 0; s < n; s++) { if (comp[s] >= 0) continue; comp[s] = id; stack.push(s); let size = 0; while (stack.length) { const q = stack.pop(); size++; const x = q % w, y = (q / w) | 0; for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const t = ny * w + nx; if (comp[t] < 0 && lab[t] === lab[s]) { comp[t] = id; stack.push(t); } } } sizes.push(size); id++; }
    let changed = 0; const nb = new Map();
    for (let q = 0; q < n; q++) { if (sizes[comp[q]] >= min) continue; const x = q % w, y = (q / w) | 0; for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const t = ny * w + nx; if (comp[t] !== comp[q]) { const m = nb.get(comp[q]) ?? new Map(); m.set(lab[t], (m.get(lab[t]) ?? 0) + 1); nb.set(comp[q], m); } } }
    const to = new Map(); for (const [c, m] of nb) to.set(c, [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]);
    for (let q = 0; q < n; q++) if (to.has(comp[q])) { lab[q] = to.get(comp[q]); changed++; }
    if (!changed) break;
  }
  return { w, h, cols, lab, comp };
}
/** Closed boundary loops of every component (outer clockwise, holes counter-clockwise), as grid-corner points. */
function loopsOf({ w, h, comp }) {
  const edges = new Map(), key = (x, y) => y * (w + 1) + x, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -2 : comp[y * w + x]);
  const shared = new Map(), meet = (c, o) => { if (o < 0) return; let m = shared.get(c); if (!m) shared.set(c, (m = new Map())); m.set(o, (m.get(o) ?? 0) + 1); };
  const add = (c, x0, y0, x1, y1) => { let m = edges.get(c); if (!m) edges.set(c, (m = new Map())); const k = key(x0, y0); (m.get(k) ?? m.set(k, []).get(k)).push([x1, y1]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = comp[y * w + x];
    if (at(x, y - 1) !== c) { add(c, x, y, x + 1, y); meet(c, at(x, y - 1)); } if (at(x + 1, y) !== c) { add(c, x + 1, y, x + 1, y + 1); meet(c, at(x + 1, y)); } if (at(x, y + 1) !== c) { add(c, x + 1, y + 1, x, y + 1); meet(c, at(x, y + 1)); } if (at(x - 1, y) !== c) { add(c, x, y + 1, x, y); meet(c, at(x - 1, y)); } }
  const out = new Map();
  for (const [c, m] of edges) { const loops = [];
    for (const [k0, list0] of m) while (list0.length) {
      const start = [k0 % (w + 1), (k0 / (w + 1)) | 0], pts = [start]; let cur = list0.pop(), prev = start;
      while (!(cur[0] === start[0] && cur[1] === start[1])) { pts.push(cur); const list = m.get(key(...cur)); if (!list?.length) break; let pick = 0;
        if (list.length > 1) { const dx = cur[0] - prev[0], dy = cur[1] - prev[1]; pick = list.findIndex(([nx, ny]) => (nx - cur[0]) * dy - (ny - cur[1]) * dx < 0); if (pick < 0) pick = 0; }   // at a saddle, turn the same way every time
        prev = cur; cur = list.splice(pick, 1)[0]; }
      if (pts.length > 3) loops.push(pts);
    }
    out.set(c, loops);
  }
  out.shared = shared; return out;
}
function rdp(pts, eps) { if (pts.length < 3) return pts; const [a, b] = [pts[0], pts.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let mi = 0, md = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > md) { md = d; mi = i; } }
  return md > eps ? [...rdp(pts.slice(0, mi + 1), eps).slice(0, -1), ...rdp(pts.slice(mi), eps)] : [a, b]; }
const simplify = (loop, eps) => { let far = 0, fd = 0; for (let i = 1; i < loop.length; i++) { const d = Math.hypot(loop[i][0] - loop[0][0], loop[i][1] - loop[0][1]); if (d > fd) { fd = d; far = i; } } return [...rdp(loop.slice(0, far + 1), eps).slice(0, -1), ...rdp([...loop.slice(far), loop[0]], eps).slice(0, -1)]; };
/** A smooth closed path through simplified points: quadratic curves between edge midpoints (rounded corners). */
const smooth = (pts, s, W, H) => { const n = pts.length, P = (i) => pts[(i + n) % n], mid = (i) => [((P(i)[0] + P(i + 1)[0]) / 2) * s, ((P(i)[1] + P(i + 1)[1]) / 2) * s], f = (v) => +v.toFixed(1);
  const edge = (q) => q[0] <= 0 || q[1] <= 0 || q[0] >= W || q[1] >= H;   // a point on the picture's border keeps its sharp corner (no paper showing at the frame's corners)
  let d = `M ${f(mid(0)[0])} ${f(mid(0)[1])}`; for (let i = 1; i <= n; i++) { const c = P(i), m = mid(i); d += edge(c) ? ` L ${f(c[0] * s)} ${f(c[1] * s)} L ${f(m[0])} ${f(m[1])}` : ` Q ${f(c[0] * s)} ${f(c[1] * s)} ${f(m[0])} ${f(m[1])}`; } return d + " Z"; };
const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** Trace an image into drawing data: { width, height, regions: [{ d, fill, ink, area }] } sorted big to small. */
export async function traceImage(file, { colours = 8, detail = 3, width = 1920, ink = "tone", contrast = 22, lineart = false, darkLuma = 90 } = {}) {
  const LINE = { 1: { work: 800, min: 24, eps: 1 }, 2: { work: 1000, min: 16, eps: 0.9 }, 3: { work: 1200, min: 12, eps: 0.8 }, 4: { work: 1400, min: 8, eps: 0.7 }, 5: { work: 1600, min: 6, eps: 0.6 } };
  const D = (lineart ? LINE : DETAIL)[detail] ?? (lineart ? LINE : DETAIL)[3], R = await regionsOf(file, { colours, work: D.work, min: D.min, lineart }), s = width / R.w, loops = loopsOf(R), firstPx = new Map();
  for (let q = 0; q < R.w * R.h; q++) if (!firstPx.has(R.comp[q])) firstPx.set(R.comp[q], q);
  const regions = [];
  for (const [c, ls] of loops) {
    const simp = ls.map((l) => simplify(l, D.eps)).filter((l) => l.length >= 3), outer = simp.reduce((a, l) => (Math.abs(area(l)) > Math.abs(area(a ?? [])) ? l : a), null); if (!outer) continue;
    const col = R.cols[R.lab[firstPx.get(c)]], fill = hex(col), dark = hex(col.map((v) => v * 0.45)), a = Math.abs(area(outer)) * s * s;
    // ink a region only where it meets a clearly different tone over a real length: edges an artist would draw, not every colour band
    let edge = 0; for (const [o, len] of loops.shared.get(c) ?? []) { if (len < 6) continue; const oc = R.cols[R.lab[firstPx.get(o)]]; edge = Math.max(edge, Math.abs(luma(oc) - luma(col))); }
    const d = simp.map((l) => smooth(l, s, R.w, R.h)).join(" "), top = Math.min(...outer.map((p) => p[1])) * s;
    const xs = outer.map((p) => p[0] * s), ys = outer.map((p) => p[1] * s), box = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys)), Math.ceil(Math.max(...xs)), Math.ceil(Math.max(...ys))];
    if (lineart) regions.push({ d, outline: smooth(outer, s, R.w, R.h), fill, ink: null, inkFill: luma(col) < darkLuma, area: Math.round(a), top, box });   // ink-on-paper: dark shapes ARE the lines
    else regions.push({ d, outline: smooth(outer, s, R.w, R.h), fill, ink: ink === "none" || edge < contrast ? null : ink === "dark" ? "#1c1424" : dark, area: Math.round(a), top });
  }
  regions.sort((a, b) => (lineart && a.inkFill && b.inkFill ? a.top - b.top : b.area - a.area));   // line art inks top to bottom, like drawing down the page
  const avg = [0, 0, 0]; for (let q = 0; q < R.w * R.h; q++) { const c = R.cols[R.lab[q]]; avg[0] += c[0]; avg[1] += c[1]; avg[2] += c[2]; }
  const lightest = R.cols.reduce((a, c) => (luma(c) > luma(a) ? c : a));
  return { width, height: Math.round(R.h * s), colours: R.cols.map(hex), base: lineart ? hex(lightest) : hex(avg.map((v) => v / (R.w * R.h))), lineart, regions };
}
/** The drawing module's source: the data, and a draw(p) that fills every region, pencils the big shapes, inks the outlines. */
export function moduleSource(data, { name = "Traced picture", source = "" } = {}) {
  return `// A traced picture: an ordinary pen drawing module, made by trace.mjs from ${source || "an image"}. Edit it like any drawing.
// Fills come first (so the line art hides nothing), then ink strokes big shapes first: the pen draws it like an artist.
export const meta = { name: ${JSON.stringify(name)}, kind: "trace", width: ${data.width}, height: ${data.height} };
export const data = ${JSON.stringify({ colours: data.colours, base: data.base, lineart: !!data.lineart, regions: data.regions.map(({ d, outline, fill, ink, inkFill, area, box }) => ({ d, outline, fill, ink, ...(inkFill ? { inkFill, box } : {}), area })) })};
export function draw(p, { inkWidth = ${Math.max(1.6, data.width / 900).toFixed(2)}, pencil = 0.004, band = ${Math.round(data.height / 40)} } = {}) {
  const big = data.regions[0]?.area ?? 1;
  for (const r of data.regions) if (r.area > big * pencil) p.pencil(r.outline);
  if (data.base) p.fill("M 0 0 L " + meta.width + " 0 L " + meta.width + " " + meta.height + " L 0 " + meta.height + " Z", data.base);   // under everything: hairline seams show this, not paper
  for (const r of data.regions) if (!r.inkFill) p.fill(r.d, r.fill);
  // line art: the dark shapes draw in down the page. A big connected shape (a whole figure's linework) is cut into bands,
  // so it appears gradually instead of all at once; every piece is sorted top to bottom.
  const pieces = [];
  for (const r of data.regions) if (r.inkFill) { const [x0, y0, x1, y1] = r.box; if (y1 - y0 <= band * 1.5) { pieces.push({ y: y0, r }); continue; }
    for (let y = y0; y < y1; y += band) pieces.push({ y, r, clip: "M " + (x0 - 2) + " " + y + " L " + (x1 + 2) + " " + y + " L " + (x1 + 2) + " " + (y + band + 1) + " L " + (x0 - 2) + " " + (y + band + 1) + " Z" }); }
  pieces.sort((a, b) => a.y - b.y); for (const q of pieces) p.fill(q.r.d, q.r.fill, q.clip, { ink: true });
  for (const r of data.regions) if (r.ink) p.stroke(r.outline, inkWidth * (r.area > big * 0.02 ? 1.4 : 1), { taper: [0.04, 0.04], wobble: 0.5, color: r.ink });
}
`;
}
/** Render the draw-on to an MP4: progress eases 0 to 1 over `seconds`, then holds; checked for flashes. */
export async function animate(file, out, { seconds = 6, hold = 2, fps = 30, paper = "#f4ecdc", still } = {}) {
  const mod = await import(pathToFileURL(path.resolve(file)).href), W = mod.meta.width, H = mod.meta.height, p = new Pen(W - (W % 2), H - (H % 2), { seed: 7 }); mod.draw(p);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trace-")), total = Math.round((seconds + hold) * fps), ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), recipe = { grain: true, wobble: 0.6, vignette: 0 };
  try {
    let last; for (let f = 0; f < total; f++) { const t = Math.min(1, f / (seconds * fps)); if (t < 1 || !last) last = p.render({ paper, progress: ease(t), pencilAlpha: 0.35, recipe }); fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), last.toBuffer("image/png")); }
    if (still) fs.writeFileSync(still, last.toBuffer("image/png"));
    const unchecked = out.replace(/\.mp4$/, "") + ".unchecked.mp4"; execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-framerate", String(fps), "-i", path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", unchecked]);
    const { checkFlash } = await import("./check-flash.mjs"), r = await checkFlash(unchecked); if (!r.pass) return { pass: false, video: unchecked, hits: r.hits };
    fs.renameSync(unchecked, out); return { pass: true, video: out, frames: total, seconds: total / fps };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && rest[i - 1] !== "--lineart")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "trace" && pos.length === 2) { const data = await traceImage(pos[0], { colours: Number(flag("colours", 8)), detail: Number(flag("detail", 3)), width: Number(flag("width", 1920)), ink: flag("ink", "tone"), contrast: Number(flag("contrast", 22)), lineart: rest.includes("--lineart") }); fs.writeFileSync(pos[1], moduleSource(data, { name: flag("name", path.basename(pos[1], ".mjs")), source: path.basename(pos[0]) })); console.log(JSON.stringify({ drawing: pos[1], width: data.width, height: data.height, regions: data.regions.length, colours: data.colours, kb: Math.round(fs.statSync(pos[1]).size / 1024) })); }
    else if (cmd === "animate" && pos.length === 2) { const r = await animate(pos[0], pos[1], { seconds: Number(flag("seconds", 6)), hold: Number(flag("hold", 2)), fps: Number(flag("fps", 30)), paper: flag("paper", "#f4ecdc"), still: flag("still") }); console.log(JSON.stringify(r)); if (!r.pass) die(`flash check failed; kept ${r.video}`, 3); }
    else die("usage:\n  trace.mjs trace <image> <drawing.mjs> [--colours 8] [--detail 1-5] [--width 1920] [--ink tone|dark|none] [--name N]\n  trace.mjs animate <drawing.mjs> <out.mp4> [--seconds 6] [--hold 2] [--fps 30] [--paper #hex] [--still out.png]", 2);
  } catch (e) { die(e.stack ?? e.message); }
}
