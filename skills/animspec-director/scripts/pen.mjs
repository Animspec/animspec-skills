// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Pen: vector drawing like ink on paper. Paths are SVG-like strings (M, L, C, Q, Z). A stroke is a brush line whose
// width follows pressure, tapers at its ends and, on outlines, swells on the shadow side and breaks on the lit side.
// Everything is seeded, so the same drawing comes out the same every time. A prototype for an animspec pen primitive.
import { createCanvas } from "@napi-rs/canvas";

export const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
/** Parse a path string into subpaths of flattened points. */
export function flatten(d, step = 24) {
  const t = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi), out = []; let cur = null, i = 0, p = [0, 0], start = [0, 0];
  const num = () => +t[i++];
  while (i < t.length) { const c = t[i++].toUpperCase();
    if (c === "M") { p = [num(), num()]; start = p; cur = { pts: [p], closed: false }; out.push(cur); }
    else if (c === "L") { const e = [num(), num()], o = p, n = Math.max(4, Math.ceil(Math.hypot(e[0] - o[0], e[1] - o[1]) / 40)); for (let s = 1; s <= n; s++) cur.pts.push([o[0] + ((e[0] - o[0]) * s) / n, o[1] + ((e[1] - o[1]) * s) / n]); p = e; }   // subdivided, so a tapered straight stroke has a middle to be wide in
    else if (c === "Q") { const a = [num(), num()], b = [num(), num()], o = p; for (let s = 1; s <= step; s++) { const u = s / step, v = 1 - u; cur.pts.push([v * v * o[0] + 2 * v * u * a[0] + u * u * b[0], v * v * o[1] + 2 * v * u * a[1] + u * u * b[1]]); } p = b; }
    else if (c === "C") { const a = [num(), num()], b = [num(), num()], e = [num(), num()], o = p; for (let s = 1; s <= step; s++) { const u = s / step, v = 1 - u; cur.pts.push([v ** 3 * o[0] + 3 * v * v * u * a[0] + 3 * v * u * u * b[0] + u ** 3 * e[0], v ** 3 * o[1] + 3 * v * v * u * a[1] + 3 * v * u * u * b[1] + u ** 3 * e[1]]); } p = e; }
    else if (c === "Z") { cur.closed = true; p = start; } }
  return out;
}
/** A 2D affine matrix [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f. */
const I = [1, 0, 0, 1, 0, 0], mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
/** A transform: about `origin`, scale, then rotate (degrees), then move by `translate`. */
export function matrixOf({ origin = [0, 0], translate = [0, 0], rotate = 0, scale = 1 } = {}) {
  const [sx, sy] = Array.isArray(scale) ? scale : [scale, scale], a = (rotate * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), [ox, oy] = origin;
  const m = [cos * sx, sin * sx, -sin * sy, cos * sy, 0, 0]; m[4] = ox + translate[0] - (m[0] * ox + m[2] * oy); m[5] = oy + translate[1] - (m[1] * ox + m[3] * oy); return m;
}
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const flattenM = (d, m) => { const s = flatten(d); return !m || m === I ? s : s.map((q) => ({ ...q, pts: q.pts.map((pt) => apply(m, pt)) })); };
const poly = (g, pts) => { g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.closePath(); };
export class Pen {
  constructor(W, H, { seed = 1, light = [-0.6, -0.8], ink = "#1c1424" } = {}) { this.c = createCanvas(W, H); this.g = this.c.getContext("2d"); this.seed = seed; this.light = light; this.ink = ink; this.ops = []; this.m = I; }
  /** Draw `fn` inside a transform (see matrixOf); groups nest. */
  group(t, fn) { const prev = this.m; this.m = mul(prev, matrixOf(t)); try { fn(); } finally { this.m = prev; } return this; }
  /** Where a point inside the current group lands on the page. */
  point(x, y) { return apply(this.m, [x, y]); }
  /** Fill a path (cel colour). clip: a path string, or a list of them (intersected), to clip to. */
  fill(d, color, clip, { detail = false, shade = false, light = false, ink = false } = {}) { this.ops.push({ kind: "fill", d, color, clip, detail, shade, light, ink, m: this.m }); return this; }
  /** A brush stroke. w: max width; taper: [start, end] fractions; outline: swell on the shadow side, break on the lit side. */
  stroke(d, w = 3, { taper = [0.2, 0.25], outline = false, swell, color, wobble = 0.6 } = {}) { this.ops.push({ kind: "stroke", d, w, taper, outline, swell, color, wobble, m: this.m }); return this; }
  /** A soft pencil construction line, drawn under everything. */
  pencil(d) { this.ops.push({ kind: "pencil", d, m: this.m }); return this; }
  /** Render. progress 0..1 draws it like an artist: ink lines stroke by stroke over the pencil (to 0.6), then colour
   *  washes in from the top (0.6 to 1). Hidden lines stay hidden: the line art is the drawing with fills in paper colour. */
  render({ paper = "#f4ecdc", progress = 1, pencilAlpha = 0.35, inkEnd = 0.6, recipe = {} } = {}) {
    this.recipe = { grain: true, wobble: 1, shading: "cel", soft: 14, outer: 1, inner: 1, ink: this.ink, vignette: 0, ...recipe }; paper = recipe.paper ?? paper;
    const { c } = this, done = this.#finish(this.#draw({ paper, pencilAlpha, strokes: 1, fills: true })); if (progress >= 1) return done;
    const line = this.#finish(this.#draw({ paper, pencilAlpha, strokes: Math.min(1, progress / inkEnd), fills: false })); if (progress <= inkEnd) return line;
    const out = createCanvas(c.width, c.height), g = out.getContext("2d"), y = c.height * (progress - inkEnd) / (1 - inkEnd); g.drawImage(line, 0, 0); g.save(); g.beginPath(); g.rect(0, 0, c.width, y); g.clip(); g.drawImage(done, 0, 0); g.restore(); return out;
  }
  #finish(c) { const v = this.recipe.vignette; if (!v || this.recipe.paper === null) return c; const g = c.getContext("2d"), { width: w, height: h } = c, grad = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.72);
    grad.addColorStop(0, "rgba(40,24,8,0)"); grad.addColorStop(1, `rgba(40,24,8,${v})`); g.fillStyle = grad; g.fillRect(0, 0, w, h); return c; }
  #draw({ paper, pencilAlpha, strokes, fills }) {
    const clear = this.recipe.paper === null, c = createCanvas(this.c.width, this.c.height), g = c.getContext("2d"); if (!clear) { g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height); }
    const r = rnd(this.seed); if (this.recipe.grain && !clear) for (let i = 0; i < c.width * c.height / 90; i++) { g.fillStyle = `rgba(110,90,60,${r() * 0.07})`; g.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1); }
    g.save(); g.strokeStyle = `rgba(80,120,210,${pencilAlpha})`; g.lineWidth = 1.3; for (const o of this.ops.filter((o) => o.kind === "pencil")) for (const s of flattenM(o.d, o.m)) { g.beginPath(); g.moveTo(...s.pts[0]); for (const q of s.pts) g.lineTo(q[0] + (r() - 0.5) * 1.5, q[1] + (r() - 0.5) * 1.5); if (s.closed) g.closePath(); g.stroke(); } g.restore();
    const drawn = this.ops.filter((o) => o.kind !== "pencil"), shown = strokes * drawn.filter((o) => o.kind === "stroke" || o.ink).length; let k = 0;
    drawn.forEach((o, idx) => {
      // an ink fill (a solid black shape in line art, a traced ink line) is revealed with the strokes, in order, and shows in both phases
      if (o.kind === "fill" && o.ink) { const part = shown - k; k++; if (part <= 0) return; g.save(); for (const cl of [o.clip ?? []].flat()) { g.beginPath(); for (const s3 of flattenM(cl, o.m)) { g.moveTo(...s3.pts[0]); for (const q of s3.pts.slice(1)) g.lineTo(...q); g.closePath(); } g.clip(); } g.fillStyle = o.color; g.beginPath(); for (const s2 of flattenM(o.d, o.m)) { g.moveTo(...s2.pts[0]); for (const q of s2.pts.slice(1)) g.lineTo(...q); g.closePath(); } g.fill("evenodd"); g.restore(); return; }
      if (o.kind === "fill") { if (!fills && o.detail) return; g.save(); for (const cl of [o.clip ?? []].flat()) { g.beginPath(); for (const s of flattenM(cl, o.m)) { g.moveTo(...s.pts[0]); for (const q of s.pts.slice(1)) g.lineTo(...q); g.closePath(); } g.clip(); }
        // shading sets the defaults; shadows ("hard"|"soft") and highlights ("drop"|"hard"|"soft") override each on its own
        const air = this.recipe.shading === "airbrush", sh = this.recipe.shadows ?? (air ? "soft" : "hard"), hl = this.recipe.highlights ?? (air ? "soft" : "drop");
        if (o.light && hl === "drop") { g.restore(); return; } if (fills && ((o.shade && sh === "soft") || (o.light && hl === "soft"))) g.filter = `blur(${this.recipe.soft}px)`;
        g.fillStyle = fills ? o.color : paper; if (!fills && clear) g.globalCompositeOperation = "destination-out"; g.beginPath(); for (const s of flattenM(o.d, o.m)) { g.moveTo(...s.pts[0]); for (const q of s.pts.slice(1)) g.lineTo(...q); g.closePath(); } g.fill("evenodd"); g.restore(); return; }
      const part = Math.max(0, Math.min(1, shown - k)); k++; if (part <= 0) return; for (const s of flattenM(o.d, o.m)) this.#brush(g, s, o, part, idx); });
    return c;
  }
  #brush(g, s, o, part, idx) {
    const R = this.recipe ?? { wobble: 1, outer: 1, inner: 1 }, r = rnd(this.seed * 977 + idx * 131), pts = s.closed ? [...s.pts, s.pts[0]] : s.pts, L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = L.at(-1) || 1, end = total * part, left = [], right = [], ph = r() * 6.28, f = 0.01 + r() * 0.01;
    for (let i = 0; i < pts.length && L[i] <= end; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, t = L[i] / total;
      let w = o.w * (o.w >= 5.5 ? R.outer : R.inner) * (1 - 0.15 * R.wobble + 0.15 * R.wobble * Math.sin(ph + L[i] * f));
      if (!s.closed) { const [ta, tb] = o.taper; w *= Math.min(1, ta ? t / ta : 1, tb ? (1 - t) / tb : 1) ** 0.7; }
      if (o.outline) { const dot = -(nx * this.light[0] + ny * this.light[1]); w *= o.swell == null ? Math.max(0.12, 0.5 + 0.8 * dot) : Math.max(0.55, 1 + o.swell * dot); }
      const j = (r() - 0.5) * o.wobble * R.wobble, x = pts[i][0] + nx * j, y = pts[i][1] + ny * j; left.push([x + nx * w / 2, y + ny * w / 2]); right.push([x - nx * w / 2, y - ny * w / 2]); }
    if (left.length < 2) return; g.fillStyle = o.color ?? R.ink ?? this.ink; poly(g, [...left, ...right.reverse()]); g.fill();
  }
}
/** Mirror a path string across x = cx. */
export const mirror = (d, cx) => d.replace(/(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g, (_, x, y) => `${2 * cx - +x} ${y}`);
/** Move a path string by dx, dy. */
export const shift = (d, dx, dy) => d.replace(/(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g, (_, x, y) => `${+x + dx} ${+y + dy}`);
/** An ellipse as a path string. */
export const oval = (...args) => {
  // Strings (from toFixed, say) are converted: `cx + rx` on a string would join the text and draw shards.
  const [cx, cy, rx, ry] = args.map(Number); if (args.length < 4 || ![cx, cy, rx, ry].every(Number.isFinite)) throw new Error(`oval(cx, cy, rx, ry) needs four numbers, got (${args.map((a) => JSON.stringify(a)).join(", ")})`);
  return `M ${cx} ${cy - ry} C ${cx + rx * 1.33} ${cy - ry} ${cx + rx * 1.33} ${cy + ry} ${cx} ${cy + ry} C ${cx - rx * 1.33} ${cy + ry} ${cx - rx * 1.33} ${cy - ry} ${cx} ${cy - ry} Z`;
};
/** The era render recipes. A drawing names its era and may override any field. paper: null renders a transparent cutout. */
/** Every field a drawing's meta.recipe may override, with what it does (the era sets the defaults: ERAS). */
export const RECIPE_FIELDS = {
  paper: "page colour (hex); null for a transparent page",
  ink: "line colour (hex)",
  grain: "paper grain speckle (true/false)",
  wobble: "how much lines shake (0 = none; multiplies each stroke's own wobble)",
  shading: '"cel" (hard shadows, highlights dropped) or "airbrush" (soft shadows and highlights): sets the two below',
  shadows: '"hard" or "soft": how shade: true fills are drawn (default from shading)',
  highlights: '"drop", "hard" or "soft": how light: true fills are drawn (default from shading)',
  soft: "blur radius in pixels for soft shadows and highlights (default 14)",
  outer: "outline weight multiplier", inner: "inner line weight multiplier",
  vignette: "darkened page corners, 0..1",
};
export const ERAS = {
  hose: { paper: "#efe2c4", grain: true, wobble: 0, shading: "cel", outer: 1, inner: 1, ink: "#1a1410", vignette: 0.55 },
  midcentury: { paper: "#efe6d2", grain: true, wobble: 1.4, shading: "cel", outer: 1, inner: 1, ink: "#2a2420" },
  saturday: { paper: "#2ad1c4", grain: false, wobble: 0.3, shading: "cel", outer: 1, inner: 1, ink: "#140c1c" },
  modern: { paper: "#fbe6e0", grain: false, wobble: 0, shading: "cel", outer: 1, inner: 1, ink: "#3a2a3a" },
};
