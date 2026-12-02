// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: the sprite kit. Palettes and ramps, small drawing helpers, beat-timed loops,
// sheet and pack export, and a ground-anchored placement for video specs.
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Pixels, LIMIT } from "./pixels.mjs";
import { PAL, RAMPS } from "./art.mjs";
import { writePack, partLayer } from "./pack.mjs";
import { writeJson } from "./lib.mjs";

export { Pixels };
export const SIZES = [16, 32, 64];
/** { w, h } of a sprite: meta.size is one number (a square) or [width, height]. */
export const dimsOf = (meta) => (Array.isArray(meta.size) ? { w: meta.size[0], h: meta.size[1] } : { w: meta.size, h: meta.size });                 // canvas sides that suit a sprite; 64 is the grid limit
export const DIGITS = "123456789ABCDEF";           // palette slots a Pixels cell can name; "." is transparent

// ---------- colour ----------
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; }
function hsl2rgb([h, s, l]) { h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }

/** A ramp of n colours, darkest first, around a base colour. Shadows slide toward blue-violet and lights toward
 *  warm yellow (hue shift), so a ramp stays colourful instead of just greying. base lands in the middle. */
export function ramp(base, n = 3, { shift = 18, spread = 0.16 } = {}) {
  const [h, s, l] = rgb2hsl(hex2rgb(base)), mid = (n - 1) / 2, out = [];
  const toward = (from, target, amt) => { const d = ((target - from + 540) % 360) - 180; return from + Math.sign(d) * Math.min(Math.abs(d), amt); };   // along the short way round the hue wheel
  for (let i = 0; i < n; i++) {
    const d = (i - mid) / Math.max(1, mid), hh = d >= 0 ? toward(h, 55, d * shift) : toward(h, 265, -d * shift);    // lights lean toward yellow, shadows toward blue-violet
    out.push(rgb2hex(hsl2rgb([hh, Math.min(1, s * (1 - 0.18 * Math.abs(d)) + (d < 0 ? 0.05 : 0)), Math.max(0.04, Math.min(0.95, l + d * spread))])));
  }
  return out;
}

/** Snap a colour to the 15-bit (RGB555) grid a 16-bit console stores: 5 bits a channel, expanded back the way the hardware does
 *  ((n << 3) | (n >> 2)), so 32 levels per channel from #000000 to #ffffff. */
export const snap555 = (hx) => rgb2hex(hex2rgb(hx).map((v) => { const n = Math.round((v * 31) / 255); return (n << 3) | (n >> 2); }));
export const isRgb555 = (hx) => snap555(hx) === hx.toLowerCase();

/** The sprite's palette. Pass an object of name -> "#hex" (one colour) or name -> [hexes] (a ramp, dark to light).
 *  Slots are handed out in order as digits 1-9, A-F: at most 15 colours, "." is transparent.
 *  { era: "snes" } snaps every colour to RGB555 first. Keep ink first so slot 1 is the outline.
 *  Returns { colors: [hex...], c: { name: "digit" | ["digit"...] }, ramps: { name: [hex...] }, groups: { digit: [ramp digits] }, era }. */
export function palette(def, { era } = {}) {
  const colors = [], c = {}, ramps = {}, groups = {}, fix = era && ERAS[era]?.snap ? snap555 : (h) => h;
  if (era && !ERAS[era]) throw new Error(`unknown era "${era}": ${Object.keys(ERAS).join(", ")}`);
  for (const [name, v] of Object.entries(def)) {
    const list = (Array.isArray(v) ? v : [v]).map((hx) => { if (!/^#[0-9a-fA-F]{6}$/.test(hx)) throw new Error(`palette ${name}: "${hx}" is not #rrggbb`); return fix(hx.toLowerCase()); });
    const ids = list.map((hx) => { let i = colors.indexOf(hx); if (i < 0) i = colors.push(hx) - 1; return i; });
    c[name] = Array.isArray(v) ? ids.map((i) => DIGITS[i]) : DIGITS[ids[0]];
    if (Array.isArray(v) && list.length > 1) { ramps[name] = list; for (const i of ids) groups[DIGITS[i]] = ids.map((j) => DIGITS[j]); }
  }
  if (colors.length > DIGITS.length) throw new Error(`palette has ${colors.length} colours; a sprite may use ${DIGITS.length}. Merge near-duplicates.`);
  return { colors, c, ramps, groups, ...(era ? { era } : {}) };
}
/** The kit's own 16-bit palette (art.mjs PAL, 15 colours) as a sprite palette snapped to RGB555, with art.mjs's RAMPS as its
 *  ramps. Use it when you draw with art.mjs's shade(): its digits then mean the same colours. Names: ink, b1-b5, s1-s3, r1-r4, sh, wh. */
export function artPalette({ era = "snes" } = {}) {
  const fix = ERAS[era]?.snap ? snap555 : (h) => h, names = Object.keys(PAL), colors = names.map((n) => fix(PAL[n])), c = Object.fromEntries(names.map((n, i) => [n, DIGITS[i]])), ramps = {}, groups = {};
  for (const [r, ds] of Object.entries(RAMPS)) if (new Set(ds).size > 1) { ramps[r] = [...ds].map((d) => colors[DIGITS.indexOf(d)]); for (const d of ds) groups[d] = [...ds]; }
  return { colors, c, ramps, groups, era };
}

// ---------- eras ----------
/** Era rulebooks the checker enforces (references/eras.md has the prose). */
export const ERAS = {
  snes: {
    label: "SNES-style: 4 bits a pixel, 15 colours + transparent, RGB555",
    snap: 555, maxColours: 15, tile: 8, maxSide: 64, objSizes: [[8, 8], [16, 16], [32, 32], [64, 64], [16, 32], [32, 64]], hueShiftMin: 8, ditherMax: 0.03, pillowMax: 0.6, thinMax: 0.12,
  },
};
/** Problems with a sprite module's meta under its era, before anything is drawn. */
export function eraProblems(meta) {
  const era = ERAS[meta.era], out = []; if (!meta.era) return out; if (!era) return [`unknown era "${meta.era}": ${Object.keys(ERAS).join(", ")}`];
  const cols = meta.palette.colors; if (cols.length > era.maxColours) out.push(`${cols.length} colours; ${meta.era} allows ${era.maxColours} plus transparent`);
  const off = cols.filter((h) => era.snap && !isRgb555(h)); if (off.length) out.push(`not on the RGB555 grid: ${off.join(", ")}; build the palette with palette({...}, { era: "${meta.era}" })`);
  const { w, h } = dimsOf(meta); if (w % era.tile || h % era.tile || w > era.maxSide || h > era.maxSide || w < 8 || h < 8) out.push(`size ${w}x${h}; ${meta.era} sprites are built from ${era.tile}x${era.tile} tiles, at most ${era.maxSide} a side`);
  if (cols[0] === "#000000") out.push("ink (slot 1) is pure black; use a dark tinted colour for a coloured outline");
  return out;
}

// ---------- drawing helpers (all take a Pixels and write palette digits) ----------
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = { linear: (t) => t, in: (t) => t * t, out: (t) => 1 - (1 - t) ** 2, inout: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), snap: (t) => (t < 1 ? 0 : 1) };
/** Key values over a loop: track(t, [[0, 0], [0.5, 3], [1, 0]], "inout"). t is 0..1; the result is not rounded. */
export function track(t, keys, e = "inout") {
  const f = ease[e] ?? e; t = clamp(t, 0, 1);
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return lerp(v0, v1, f(t1 === t0 ? 1 : (t - t0) / (t1 - t0))); }
  return keys.at(-1)[1];
}
/** Fill a shape: inside(x, y) decides, colour(x, y) names the digit. Pixel centres are sampled at +0.5. */
export function fill(px, inside, colour) { for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (inside(x + 0.5, y + 0.5)) px.set(x, y, typeof colour === "function" ? colour(x + 0.5, y + 0.5) : colour); return px; }
/** An ellipse shaded from a ramp (dark to light) with light from the upper left: bands, not gradients. */
export function ball(px, cx, cy, rx, ry, rampDigits, { light = [-0.55, -0.7], bias = 0 } = {}) {
  const r = Array.isArray(rampDigits) ? rampDigits : [rampDigits];
  return fill(px, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, (x, y) => { const nx = (x - cx) / rx, ny = (y - cy) / ry, v = clamp(0.5 + (nx * light[0] + ny * light[1]) * 0.5 + bias); return r[Math.min(r.length - 1, Math.floor(v * r.length))]; });
}
/** A rectangle, shaded left-to-right light to dark (or flat). */
export function slab(px, x, y, w, h, rampDigits, { dir = "x" } = {}) {
  const r = Array.isArray(rampDigits) ? rampDigits : [rampDigits];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = dir === "y" ? j / Math.max(1, h - 1) : i / Math.max(1, w - 1); px.set(x + i, y + j, r[Math.min(r.length - 1, Math.floor((1 - v) * r.length))]); } return px;
}
/** A one-pixel-wide line (Bresenham). A pen wider than 1 draws a square brush. */
export function line(px, x0, y0, x1, y1, c, pen = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (;;) { px.rect(x0, y0, pen, pen, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  return px;
}
/** A filled polygon from [[x, y], ...]. */
export function poly(px, pts, colour) {
  const inside = (x, y) => { let k = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) k = !k; } return k; };
  return fill(px, inside, colour);
}
/** Selective outline: every empty cell touching a drawn cell (not diagonally) becomes ink. Call it last, once.
 *  diag: true also fills diagonal neighbours (a heavier, rounder outline). */
export function outline(px, ink, { diag = false } = {}) {
  const was = px.cells.map((r) => r.slice()), on = (x, y) => y >= 0 && x >= 0 && y < px.h && x < px.w && was[y][x] !== ".";
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (was[y][x] === ".") { const n = on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || (diag && (on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1))); if (n) px.set(x, y, ink); }
  return px;
}
/** Selective (coloured) outline. Each empty cell touching a drawn cell takes the darkest colour of that cell's ramp on the lit side
 *  (up and left of the shape) and `ink` on the shadow side (down and right); cells of no ramp get ink. Needs the palette from
 *  palette(): pass meta.palette. Call it last, once, instead of outline(). */
export function selout(px, pal, ink) {
  const was = px.cells.map((r) => r.slice()), at = (x, y) => (y >= 0 && x >= 0 && y < px.h && x < px.w ? was[y][x] : ".");
  const edge = (d) => { const g = pal.groups[d]; return g && g[0] !== d ? g[0] : ink; };
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (was[y][x] === ".") {
    const r = at(x + 1, y), b = at(x, y + 1), l = at(x - 1, y), u = at(x, y - 1);
    const lit = r !== "." ? edge(r) : b !== "." ? edge(b) : null, dark = l !== "." || u !== "." ? ink : null;
    const col = lit && dark ? ink : lit ?? dark; if (col) px.set(x, y, col);
  }
  return px;
}
/** Mirror the drawn art left-right about the canvas centre (for a character who faces the other way). */
export function mirror(px) { px.cells.forEach((r) => r.reverse()); return px; }
/** A soft ground shadow: a flat ellipse of one colour, drawn under the sprite before the body. */
export const shadow = (px, cx, cy, rx, c) => fill(px, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / 1) ** 2 <= 1, c);

// ---------- timing ----------
/** Beat-timed loops. A loop lasts `beats` beats and holds `fpb` drawings per beat, so frames = beats x fpb is a whole
 *  number and fps = fpb x bpm / 60 makes the loop exactly `beats` long. A beat-aligned hit lands on a drawing. */
export function loopTiming({ beats, fpb = 4, hit }, bpm) {
  if (!(Number.isInteger(beats) && beats >= 1)) throw new Error(`loop beats must be a whole number >= 1, got ${beats}`);
  if (!(Number.isInteger(fpb) && fpb >= 1 && fpb <= 12)) throw new Error(`frames per beat must be a whole number 1-12, got ${fpb}`);
  const frames = beats * fpb, fps = (fpb * bpm) / 60, seconds = (beats * 60) / bpm, out = { beats, fpb, frames, fps: +fps.toFixed(4), seconds: +seconds.toFixed(4) };
  if (hit !== undefined) { const f = hit * fpb; if (!Number.isInteger(f)) throw new Error(`hit at beat ${hit} is not on a drawing with ${fpb} per beat: use a hit that is a multiple of ${1 / fpb}`); out.hit = hit; out.hitFrame = f; }
  return out;
}
const durationLabel = (t) => `${t.beats} beat${t.beats > 1 ? "s" : ""} = ${t.seconds}s, ${t.frames} drawings at ${t.fps} fps`;

// ---------- build ----------
/** Draw every frame of every loop. mod = { meta: { name, size, bpm?, palette: palette() result, anchor? }, loops, draw }.
 *  draw(px, ctx) gets a blank Pixels and { loop, frame, frames, t (0..1, never reaches 1), beat (0..beats), hit, c (palette digits), meta }. */
export function drawLoops(mod, bpm) {
  const { meta, loops, draw } = mod, { w, h } = dimsOf(meta);
  if (!(Number.isInteger(w) && Number.isInteger(h) && w >= 8 && h >= 8 && w <= LIMIT && h <= LIMIT)) throw new Error(`size ${w}x${h}: each side 8-${LIMIT} (16, 32 and 64 suit a sprite)`);
  if (!draw && !mod.drawHi) throw new Error("a sprite module exports draw(px, ctx) or drawHi(g, ctx)");
  const out = {}, col = Object.fromEntries(Object.entries(meta.palette.c).map(([n, d]) => [n, Array.isArray(d) ? d.map((x) => meta.palette.colors[DIGITS.indexOf(x)]) : meta.palette.colors[DIGITS.indexOf(d)]]));
  for (const [name, spec] of Object.entries(loops)) {
    const timing = loopTiming(spec, bpm), frames = [];
    for (let f = 0; f < timing.frames; f++) {
      const ctx = { loop: name, frame: f, frames: timing.frames, t: f / timing.frames, beat: (f / timing.frames) * spec.beats, hit: timing.hitFrame, c: meta.palette.c, col, meta };
      frames.push(mod.drawHi ? drawHiFrame(mod, ctx) : (() => { const px = new Pixels(w, h); draw(px, ctx); return px; })());
    }
    out[name] = { timing, frames };
  }
  return out;
}

// ---------- high-resolution drawing, downscaled to a legal sprite ----------
/** Render one frame at high resolution: drawHi(g, ctx) draws on a canvas context scaled so that 1 unit = 1 sprite pixel (so
 *  coordinates are sprite pixels and may be fractional: curves, gradients and anti-aliasing are all welcome). Then
 *  quantizeCanvas() maps it to the palette, cleanup() removes strays and holes, selout() draws a closed outline from the
 *  silhouette, and the module's optional post(px, ctx) places pixel-exact details (eyes, sparks, the ground shadow). */
export function renderHi(mod, ctx, scale) {
  const { w, h } = dimsOf(mod.meta), cv = createCanvas(w * scale, h * scale), g = cv.getContext("2d"); g.scale(scale, scale); mod.drawHi(g, ctx); return cv;
}
export function drawHiFrame(mod, ctx) {
  const { meta } = mod, { w, h } = dimsOf(meta), o = { scale: 12, ...(meta.hires ?? {}) }, pal = meta.palette;
  const exclude = [0, ...(o.exclude ?? []).map((n) => DIGITS.indexOf(pal.c[n]))];
  let px = quantizeCanvas(renderHi(mod, ctx, o.scale), w, h, pal, { aa: o.aa ?? true, exclude, threshold: o.threshold ?? 0.5 });
  px = cleanup(px, { minCluster: o.minCluster ?? 3, protect: new Set((o.protect ?? []).flatMap((n) => [].concat(pal.c[n]))) });
  if (o.outline !== false) selout(px, pal, pal.c.ink);
  mod.post?.(px, ctx); return px;
}
const rgbDist = (a, b) => { const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; };
/** Map a high-resolution canvas to a w x h Pixels using the palette. Each output cell looks at its S x S sub-pixels:
 *  under `threshold` coverage it is transparent (alpha stays 0 or 255, never half); otherwise its colour is the palette entry
 *  nearest the cell's average (in-palette anti-aliasing: a cell straddling two tones takes the tone between them), falling
 *  back to the most common sub-pixel colour when the average is far from every palette colour (two unrelated hues).
 *  exclude: palette indices that are never chosen (ink and shadow are placed later, not sampled). */
export function quantizeCanvas(cv, w, h, pal, { threshold = 0.5, aa = true, exclude = [0], farFrom = 3000 } = {}) {
  const S = cv.width / w, d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, rgb = pal.colors.map((hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)));
  const ok = rgb.map((_, i) => i).filter((i) => !exclude.includes(i)), nearest = (c) => { let b = ok[0], bd = Infinity; for (const i of ok) { const dd = rgbDist(c, rgb[i]); if (dd < bd) { bd = dd; b = i; } } return [b, bd]; };
  const px = new Pixels(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let cover = 0, r = 0, g = 0, b = 0; const votes = new Map();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = ((y * S + j) * cv.width + x * S + i) * 4, a = d[o + 3]; if (a < 128) continue; cover++; r += d[o]; g += d[o + 1]; b += d[o + 2]; const [n] = nearest([d[o], d[o + 1], d[o + 2]]); votes.set(n, (votes.get(n) ?? 0) + 1); }
    if (cover / (S * S) < threshold) continue;
    const mode = [...votes.entries()].sort((p, q) => q[1] - p[1])[0][0], [m, md] = nearest([r / cover, g / cover, b / cover]);
    px.set(x, y, DIGITS[aa && md < farFrom ? m : mode]);
  }
  return px;
}
/** Cluster cleanup on a quantized sprite: fill one-pixel holes, then repaint every 4-connected same-colour cluster smaller than
 *  minCluster (not a `protect`ed colour) with its most common neighbouring colour, or delete it if nothing touches it (a stray). */
export function cleanup(px, { minCluster = 3, protect = new Set(), passes = 3 } = {}) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < px.w && y < px.h ? px.cells[y][x] : ".");
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (at(x, y) === ".") { const n = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].filter((c) => c !== "."); if (n.length >= 3) px.cells[y][x] = mostCommon(n); }
    const seen = Array.from({ length: px.h }, () => Array(px.w).fill(false));
    for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) {
      const c = px.cells[y][x]; if (c === "." || seen[y][x]) continue;
      const cl = [], st = [[x, y]]; seen[y][x] = true;
      while (st.length) { const [a, b] = st.pop(); cl.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = a + dx, v = b + dy; if (at(u, v) === c && !seen[v]?.[u]) { seen[v][u] = true; st.push([u, v]); } } }
      if (cl.length >= minCluster || protect.has(c)) continue;
      const nb = []; for (const [a, b] of cl) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(a + dx, b + dy); if (n !== "." && n !== c) nb.push(n); }
      for (const [a, b] of cl) px.cells[b][a] = nb.length ? mostCommon(nb) : ".";
    }
  }
  return px;
}
const mostCommon = (a) => { const m = new Map(); for (const c of a) m.set(c, (m.get(c) ?? 0) + 1); return [...m.entries()].sort((p, q) => q[1] - p[1])[0][0]; };
/** A palette from pictures, when you have no designed one: median cut over the opaque pixels of canvases, snapped to
 *  RGB555 and deduplicated. Returns { colors } (a palette() shape without ramps: no selout, no hue-shift checks). */
export function autoPalette(canvases, n = 15, { era = "snes" } = {}) {
  const pts = []; for (const cv of canvases) { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 127) pts.push([d[i], d[i + 1], d[i + 2]]); }
  const boxes = [pts]; while (boxes.length < n) { boxes.sort((a, b) => b.length - a.length); const b = boxes.shift(); if (!b || b.length < 2) { if (b) boxes.push(b); break; }
    const rg = [0, 1, 2].map((k) => Math.max(...b.map((p) => p[k])) - Math.min(...b.map((p) => p[k]))), k = rg.indexOf(Math.max(...rg)); b.sort((p, q) => p[k] - q[k]); boxes.push(b.slice(0, b.length >> 1), b.slice(b.length >> 1)); }
  const fix = ERAS[era]?.snap ? snap555 : (x) => x, colors = [...new Set(boxes.filter((b) => b.length).map((b) => fix(rgb2hex([0, 1, 2].map((k) => b.reduce((s2, p) => s2 + p[k], 0) / b.length)))))];
  return { colors, c: {}, ramps: {}, groups: {}, era };
}
const paintCell = (g, px, x0, y0, colors, k = 1) => { for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) { const c = px.cells[y][x]; if (c === ".") continue; g.fillStyle = colors[DIGITS.indexOf(c)] ?? "#ff00ff"; g.fillRect(x0 + x * k, y0 + y * k, k, k); } };
/** One sheet canvas, frames side by side, at the native size times scale (1 = true pixels, what a pack should hold). */
export function sheetCanvas(frames, colors, scale = 1) {
  const s = frames[0].w * scale, c = createCanvas(s * frames.length, frames[0].h * scale), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  frames.forEach((px, i) => paintCell(g, px, i * s, 0, colors, scale)); return c;
}

/** Write a pack of sprite sheets: one part per loop (`<name>-<loop>`), a still, and pack.json with pixelArt: true.
 *  The sheet keeps true pixels; the video scales it with smoothing "nearest". Returns { pack, drawn }. */
export function buildSprite(mod, dir, { bpm = 100, grid = false } = {}) {
  const { meta } = mod; { const bad = eraProblems(meta); if (bad.length) throw new Error(`${meta.name} breaks the ${meta.era} rules:\n- ${bad.join("\n- ")}`); }
  const id = meta.id ?? meta.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8), drawn = drawLoops(mod, bpm), parts = {}, { w: W, h: H } = dimsOf(meta), ground = (H - (meta.groundMargin ?? 1)) / H;
  const anchor = meta.anchor ?? [0.5, ground];     // the sprite's feet: partLayer puts this point at (x, y)
  for (const [name, d] of Object.entries(drawn)) {
    const pid = `${id}-${name}`.slice(0, 16);
    parts[pid] = { canvas: sheetCanvas(d.frames, meta.palette.colors), cols: d.timing.frames, fps: d.timing.fps, anchor, role: "loop", note: `${name}: ${durationLabel(d.timing)} at ${bpm} BPM${d.timing.hit !== undefined ? `; hit on drawing ${d.timing.hitFrame} (beat ${d.timing.hit})` : ""}` };
  }
  const first = Object.values(drawn)[0].frames[0];
  parts[`${id}-still`.slice(0, 16)] = { canvas: sheetCanvas([first], meta.palette.colors), anchor, role: "cutout", note: "first drawing of the first loop, one cell" };
  const design = { size: W === H ? W : Math.max(W, H), width: W, height: H, bpm, ...(meta.era ? { era: meta.era } : {}), palette: meta.palette.colors, ramps: meta.palette.ramps ?? {}, loops: Object.fromEntries(Object.entries(drawn).map(([n, d]) => [n, d.timing])), ground, ...(meta.fit ? { fit: meta.fit } : {}), ...(meta.design ?? {}) };
  const pack = writePack(dir, { kind: "sprite", name: meta.name, pixelArt: true, style: meta.style ?? `pixel-${W}x${H}`, design, parts, notes: meta.notes ?? "" });
  if (grid) {
    const roles = Object.fromEntries(meta.palette.colors.map((h, i) => [`p${i + 1}`, h])), colors = meta.palette.colors.map((_, i) => `p${i + 1}`).join(",");
    for (const [name, d] of Object.entries(drawn)) writeJson(path.join(dir, `${id}-${name}.grid.json`), { size: meta.size, width: W, height: H, fps: d.timing.fps, roles, colors, patterns: d.frames.map(String) });
  }
  return { pack, drawn, id };
}

// ---------- video helpers ----------
/** An image layer for a sprite part standing on a ground line. y is the ground (feet) as a fraction of the frame height.
 *  pixelsPerPixel: whole screen pixels per sprite pixel (crisp); it sets the on-screen height instead of `height`.
 *  Everything else is partLayer's: frame, play, flip, dims, extra layer fields (bind, opacity...). */
export function placeSprite(pack, id, { x = 0.5, ground = 0.88, pixelsPerPixel = 6, dims = { width: 1920, height: 1080 }, play = true, ...rest } = {}) {
  const p = pack.parts[id], height = (p.cellHeight * pixelsPerPixel) / dims.height;
  return partLayer(pack, id, { x, y: ground, height, play, dims, ...rest });
}

/** Where a part's feet are: the bottom of its lowest opaque pixel in cell 0, as a fraction of the cell height. Works on any pack
 *  (a vector character's cell has its feet near 0.85-0.9; a sprite's is just above 1). */
export async function feetFraction(pack, id) {
  const p = pack.parts[id], img = await loadImage(path.join(pack.dir, p.file)), c = createCanvas(p.cellWidth, p.cellHeight), g = c.getContext("2d");
  g.drawImage(img, 0, 0, p.cellWidth, p.cellHeight, 0, 0, p.cellWidth, p.cellHeight);
  const d = g.getImageData(0, 0, p.cellWidth, p.cellHeight).data;
  for (let y = p.cellHeight - 1; y >= 0; y--) for (let x = 0; x < p.cellWidth; x++) if (d[(y * p.cellWidth + x) * 4 + 3] > 16) return (y + 1) / p.cellHeight;
  return 1;
}
/** Where a part's drawing starts and ends vertically in cell 0, as fractions of the cell height: { top, feet }. */
export async function boundsOf(pack, id) {
  const p = pack.parts[id], img = await loadImage(path.join(pack.dir, p.file)), c = createCanvas(p.cellWidth, p.cellHeight), g = c.getContext("2d");
  g.drawImage(img, 0, 0, p.cellWidth, p.cellHeight, 0, 0, p.cellWidth, p.cellHeight);
  const d = g.getImageData(0, 0, p.cellWidth, p.cellHeight).data, row = (y) => { for (let x = 0; x < p.cellWidth; x++) if (d[(y * p.cellWidth + x) * 4 + 3] > 16) return true; return false; };
  let top = 0, feet = p.cellHeight; while (top < p.cellHeight - 1 && !row(top)) top++; while (feet > top + 1 && !row(feet - 1)) feet--;
  return { top: top / p.cellHeight, feet: feet / p.cellHeight };
}
/** An image layer for ANY pack part (sprite or vector) standing on a ground line, so two styles share one floor.
 *  ground: the floor as a fraction of the frame height. height: the part's cell height as a fraction of the frame height
 *  (for a sprite prefer placeSprite, which picks a whole-pixel scale). Feet are found from the pixels, not guessed.
 *  Pass drawn (instead of height) to size by the drawing itself. */
export async function placeOnGround(pack, id, opts = {}) { return groundLayer(pack, id, await boundsOf(pack, id), opts); }
/** placeOnGround with the part's bounds already measured (boundsOf), for building many clips without decoding images. */
export function groundLayer(pack, id, b, { x = 0.5, ground = 0.88, height = 0.4, drawn, flip, dims = { width: 1920, height: 1080 }, play = true, ...rest } = {}) {
  // drawn: the DRAWING's height (top of the head to the feet) as a fraction of the frame, so characters whose cells are padded
  // differently come out the same size. flip "y"/"xy": upside down, its head on the floor.
  const p = pack.parts[id], ay = p.anchor[1], hCell = drawn ? drawn / Math.max(0.05, b.feet - b.top) : height;
  const low = flip === "y" || flip === "xy" ? 1 - b.top : b.feet;   // the drawn bottom after a vertical flip about the cell centre
  return partLayer(pack, id, { x, y: ground - (low - ay) * hCell, height: hCell, play, dims, flip, ...rest });
}
/** Screen pixels per art pixel for a pixel aspect ("8:7": each pixel 8 wide for 7 tall, the SNES picture). k is the height in
 *  screen pixels; kx = k x 8 / 7. exact is true when both are whole numbers, so every column has the same width. */
export function parScale(k, par = "1:1") {
  const [a, b] = String(par).split(":").map(Number); if (!(a > 0 && b > 0)) throw new Error(`pixel aspect "${par}": use W:H such as 1:1 or 8:7`);
  const kx = (k * a) / b; return { kx, ky: k, exact: Number.isInteger(k) && Math.abs(kx - Math.round(kx)) < 1e-9, a, b };
}
/** The scale nearest k (at least one step) that keeps a pixel aspect exact: for 8:7 a multiple of 7 (7 tall, 8 wide). */
export function exactScale(k, par = "1:1") { const { a, b } = parScale(1, par), g = (x, y) => (y ? g(y, x % y) : x), step = b / g(a, b); return Math.max(step, Math.round(k / step) * step); }
/** Scale a true-pixel canvas by kx x ky. Whole numbers: nearest neighbour, crisp. A fraction (8:7 at a height that is not a
 *  multiple of 7): nearest up to the next whole scale, then one smooth step down ("sharp bilinear"), so columns stay an even
 *  width with at most one blended screen pixel at an edge, instead of nearest's mix of 3- and 4-pixel columns. */
export function scaleCanvas(src, kx, ky = kx) {
  const W = Math.round(src.width * kx), H = Math.round(src.height * ky), out = createCanvas(W, H), g = out.getContext("2d");
  const whole = Number.isInteger(kx) && Number.isInteger(ky);
  if (whole) { g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, W, H); return out; }
  const up = createCanvas(src.width * Math.ceil(kx), src.height * Math.ceil(ky)), ug = up.getContext("2d"); ug.imageSmoothingEnabled = false; ug.drawImage(src, 0, 0, up.width, up.height);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low"; g.drawImage(up, 0, 0, W, H); return out;   // "low" is plain bilinear: a blend reaches only the pixel at an edge
}
/** The largest whole pixelsPerPixel that keeps a sprite under a fraction of the frame height. */
export const crispScale = (size, frac, height = 1080) => Math.max(1, Math.floor((frac * height) / size));

/** Load a sprite module (a .mjs exporting meta, loops, draw). */
export async function loadModule(file) {
  const mod = await import(path.resolve(file)); for (const k of ["meta", "loops"]) if (!mod[k]) throw new Error(`${file} must export ${k}`); if (!mod.draw && !mod.drawHi) throw new Error(`${file} must export draw (pixels) or drawHi (high resolution)`);
  if (!mod.meta.palette?.colors) throw new Error(`${file}: meta.palette must come from palette({...})`);
  return mod;
}
