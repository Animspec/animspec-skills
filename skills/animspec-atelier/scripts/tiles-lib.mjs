// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: a tile-based map builder. Tiles are drawn at HIGH resolution (vector shapes, gradients), then
// quantized cell by cell to a 15-colour RGB555 background palette: the same idea as drawHi sprites, for backgrounds.
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { GLYPHS } from "./font.mjs";
import { DIGITS, quantizeCanvas, isRgb555, scaleCanvas } from "./sprite-lib.mjs";

/** A seeded random number generator (mulberry32): the same seed always gives the same tile texture. */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hexRgb = (hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));
const colourNames = (pal) => Object.fromEntries(Object.entries(pal.c).map(([n, d]) => [n, Array.isArray(d) ? d.map((x) => pal.colors[DIGITS.indexOf(x)]) : pal.colors[DIGITS.indexOf(d)]]));

/** A screen: w x h opaque pixels in an RGBA buffer. Everything drawn onto it is a flat palette colour (no blending). */
export class Stage {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  clone() { const s = new Stage(this.w, this.h); s.d.set(this.d); return s; }
  set(x, y, hx) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this; const o = (y * this.w + x) * 4, [r, g, b] = hexRgb(hx); this.d[o] = r; this.d[o + 1] = g; this.d[o + 2] = b; this.d[o + 3] = 255; return this; }
  get(x, y) { const o = (y * this.w + x) * 4; return "#" + [0, 1, 2].map((i) => this.d[o + i].toString(16).padStart(2, "0")).join(""); }
  rect(x, y, w, h, hx) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hx); return this; }
  ellipse(cx, cy, rx, ry, hx) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, hx); return this; }
  /** Draw a Pixels (digits) with its palette at x, y; "." is transparent; `swap` maps a digit to another hex (a hit flash). */
  blit(px, pal, x, y, { flip = false, swap } = {}) { px.cells.forEach((r, j) => (flip ? [...r].reverse() : r).forEach((c, i) => { if (c !== ".") this.set(x + i, y + j, swap?.(c) ?? pal.colors[DIGITS.indexOf(c)]); })); return this; }
  /** 5 x 7 capitals and digits from the kit's font (with - ? / + ') plus . , ! : (own marks); returns the pixel width drawn. `shadow` draws a 1 px drop shadow first. */
  text(str, x, y, hx, { shadow } = {}) {
    const P = { ".": [[0, 6]], ",": [[0, 6], [0, 7]], "!": [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 6]], ":": [[0, 2], [0, 4]] }, draw = (ox, oy, col) => { let cx = x + ox; for (const ch of str.toUpperCase()) { if (ch === " ") { cx += 4; continue; } if (P[ch]) { for (const [i, j] of P[ch]) this.set(cx + i, y + oy + j, col); cx += 3; continue; } const g = GLYPHS[ch]; if (!g) throw new Error(`no pixel letter for "${ch}"`); for (let c = 0; c < 5; c++) { const bits = parseInt(g.slice(c * 2, c * 2 + 2), 16); for (let r = 0; r < 7; r++) if ((bits >> r) & 1) this.set(cx + c, y + oy + r, col); } cx += 6; } return cx - x; };
    if (shadow) draw(1, 1, shadow); return draw(0, 0, hx);
  }
  /** A one-pixel line (Bresenham), for wireframes, beams and pointers. */
  line(x0, y0, x1, y1, hx) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { this.set(x0, y0, hx); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this; }
  /** A UI window, the 16-bit way: an ink outline with clipped corners, a frame colour, a lit top edge and a fill.
   *  colours: { ink, frame, lit, fill } as hex from a background palette. Text and HUD numbers go inside it with text(). */
  panel(x, y, w, h, { ink, frame, lit, fill }) { this.rect(x + 1, y, w - 2, h, ink).rect(x, y + 1, w, h - 2, ink).rect(x + 1, y + 1, w - 2, h - 2, frame).rect(x + 2, y + 2, w - 4, h - 4, fill); if (lit) this.rect(x + 2, y + 2, w - 4, 1, lit); return this; }
  /** Layering: draw another Stage's OPAQUE pixels onto this one at (x, y). A new Stage starts transparent, so draw a layer's
   *  art on its own Stage and composite back to front (sky, far hills, near trees, the play field). wrap: "x" tiles the layer
   *  horizontally, for parallax: draw layer i at x = -round(camera x speed_i). */
  draw(src, x = 0, y = 0, { wrap } = {}) {
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < src.h; j++) { const ty = y + j; if (ty < 0 || ty >= this.h) continue;
      for (let i = 0; i < (wrap === "x" ? this.w : src.w); i++) { const tx = wrap === "x" ? i : x + i; if (tx < 0 || tx >= this.w) continue; const sx = wrap === "x" ? (((i - x) % src.w) + src.w) % src.w : i, o = (j * src.w + sx) * 4; if (src.d[o + 3] !== 255) continue; const q = (ty * this.w + tx) * 4; this.d[q] = src.d[o]; this.d[q + 1] = src.d[o + 1]; this.d[q + 2] = src.d[o + 2]; this.d[q + 3] = 255; } }
    return this;
  }
  /** A canvas at kx x ky screen pixels per stage pixel: nearest neighbour for whole numbers, sharp bilinear for a fraction
   *  (an 8:7 stage whose height is not a multiple of 7; see scaleCanvas and parScale). */
  toCanvas(kx = 1, ky = kx) { const n = createCanvas(this.w, this.h); n.getContext("2d").putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return scaleCanvas(n, kx, ky); }
  /** The camera: a w x h window of this stage with its top-left at (x, y), clamped inside, at whole pixels (a scroll register
   *  holds whole pixels). Draw the map once, then view() it every frame; sprites are blitted onto the view, in screen coordinates. */
  view(x, y, w = 256, h = 224) {
    if (w > this.w || h > this.h) throw new Error(`view ${w}x${h} is larger than the ${this.w}x${this.h} map`);
    const ox = Math.max(0, Math.min(this.w - w, Math.round(x))), oy = Math.max(0, Math.min(this.h - h, Math.round(y))), s = new Stage(w, h);
    for (let j = 0; j < h; j++) s.d.set(this.d.subarray(((oy + j) * this.w + ox) * 4, ((oy + j) * this.w + ox + w) * 4), j * w * 4);
    s.x = ox; s.y = oy; return s;
  }
}

/** Build a tile map.
 *  spec = { map: ["tttt...", ...] (one character a tile), legend: { ch: { pal, draw(g, c), post?(px, c) } },
 *           objects?: [{ x, y, w, h, pal, draw(g, c), post?(put, c) }]   (metatiles in tile units, drawn over the ground),
 *           palettes: { name: palette() }, tile = 16, scale = 6 (hi-res pixels per pixel), seed = 1, variants = 4 (texture variants per tile situation: a tile with the same neighbours repeats, so the map reuses tiles) }
 *  draw(g, c) draws one tile on a canvas where 1 unit = 1 pixel (0..tile): c = { col (name -> "#hex" or [hexes]), v (a variant 0..variants-1 that varies by position), at(dx, dy) (the neighbouring
 *  tile characters; off the map = this tile's own), ch, cx, cy, rnd(), phase, T }. An object's draw gets c.w, c.h in pixels, drawn from its top-left.
 *  post(px, c) places pixel-exact details on the quantized tile (c.d = palette digits). Each tile takes the palette of its legend entry, or of the object on it.
 *  phase: any number, passed to draw (animated water). Returns { stage, ids, tiles, stats }. */
export function buildMap(spec, { phase = 0 } = {}) {
  const { map, legend, palettes, tile: T = 16, scale: S = 6, seed = 1, variants = 4, objects = [] } = spec, rows = map.length, cols = map[0].length, stage = new Stage(cols * T, rows * T), ids = [], uniq = new Map(), used = {};
  for (const [y, r] of map.entries()) if (r.length !== cols) throw new Error(`map row ${y} has ${r.length} tiles, row 0 has ${cols}`);
  for (let cy = 0; cy < rows; cy++) { ids.push([]); for (let cx = 0; cx < cols; cx++) {
    const ch = map[cy][cx], e = legend[ch]; if (!e) throw new Error(`no legend entry for "${ch}" at ${cx},${cy}`);
    const objs = objects.filter((o) => cx >= o.x && cx < o.x + o.w && cy >= o.y && cy < o.y + o.h), palName = objs[0]?.pal ?? e.pal, pal = palettes[palName]; if (!pal) throw new Error(`no palette "${palName}"`);
    const col = colourNames(pal), at = (dx, dy) => map[cy + dy]?.[cx + dx] ?? ch, v = (cx * 7 + cy * 13) % variants, sig = [ch, ...[[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => at(a, b))].join(""), rnd = rng(seed * 7919 + v * 104729 + [...sig].reduce((h, k) => (h * 31 + k.charCodeAt(0)) >>> 0, 7)), c = { col, d: pal.c, at, ch, cx, cy, v, rnd, phase, T, pal: palName };
    const cv = createCanvas(T * S, T * S), g = cv.getContext("2d"); g.scale(S, S); e.draw(g, c);
    for (const o of objs) { g.save(); g.translate((o.x - cx) * T, (o.y - cy) * T); o.draw(g, { ...c, w: o.w * T, h: o.h * T }); g.restore(); }
    const px = quantizeCanvas(cv, T, T, pal, { exclude: [], aa: true }); e.post?.(px, c);
    for (const o of objs) o.post?.((ox, oy, dg) => { const x = Math.round(ox - (cx - o.x) * T), y = Math.round(oy - (cy - o.y) * T); if (x >= 0 && y >= 0 && x < T && y < T) px.set(x, y, dg); }, c);
    const key = palName + "|" + px.toString(); if (!uniq.has(key)) uniq.set(key, { id: uniq.size, pal: palName, px }); ids[cy].push(uniq.get(key).id);
    (used[palName] ??= new Set()); px.cells.forEach((row, j) => row.forEach((d, i) => { if (d === ".") throw new Error(`tile ${cx},${cy} has a transparent pixel: draw an opaque ground`); used[palName].add(d); stage.set(cx * T + i, cy * T + j, pal.colors[DIGITS.indexOf(d)]); }));
  } }
  // hardware-ish counts: 8 x 8 tiles of a 4bpp layer (VRAM holds 1024 of them per layer)
  const u8 = new Set(); for (let y = 0; y < stage.h; y += 8) for (let x = 0; x < stage.w; x += 8) { let k = ""; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) k += stage.get(x + i, y + j) + ";"; u8.add(k); }
  // A map larger than one screen is scrolled with Stage.view(); every tile it can reach must be in VRAM at once (no streaming is
  // modelled), so these counts are for the WHOLE map, not the window on screen. A room transition is a second map module.
  const stats = { cells: cols * rows, screens: +((cols * T * rows * T) / (256 * 224)).toFixed(2), unique16: uniq.size, unique8: u8.size, palettes: Object.fromEntries(Object.entries(palettes).map(([n, p]) => [n, { defined: p.colors.length, used: used[n]?.size ?? 0, rgb555: p.colors.every(isRgb555) }])) };
  return { stage, ids, tiles: [...uniq.values()], stats, cols, rows, T };
}

/** The unique 16 x 16 tiles as one sheet (8 across), true pixels, for tiles/*.png and reference. */
export function tileset(tiles, palettes, T = 16) {
  const across = 8, n = tiles.length, st = new Stage(across * T, Math.ceil(n / across) * T); st.rect(0, 0, st.w, st.h, "#ff00ff");
  tiles.forEach((t, i) => st.blit(t.px, palettes[t.pal], (i % across) * T, Math.floor(i / across) * T)); return st;
}

/** Mode 7, the SNES's rotating, scaling floor: rows from `horizon` down to the bottom of `dst` sample a flat map Stage `src` in
 *  perspective, as seen from (x, y) on the map, facing `angle` (radians, 0 = up the map), at `height` above it. Each row is one
 *  scanline at one scale, as the hardware did it with a per-line table. Pixels are sampled nearest, so colours stay in palette.
 *  wrap: true tiles the map; otherwise outside the map draws `outside` (a hex) or leaves the row transparent.
 *  far: { depth, colour }: rows farther than `depth` map pixels are drawn as one flat haze colour. Far rows squeeze many map
 *  pixels into one, so a detailed map ALIASES there and shimmers frame to frame: a flash-check failure waiting to happen.
 *  The haze band is the period fix; keep high-contrast patterns (checkers, curbs) out of the distance. */
export function mode7(dst, src, { x, y, angle = 0, height = 32, horizon = 64, fov = 1, wrap = true, outside, far } = {}) {
  const cos = Math.cos(angle), sin = Math.sin(angle), half = dst.w / 2;
  for (let row = Math.max(0, Math.ceil(horizon) + 1); row < dst.h; row++) {
    const depth = (height * dst.h) / (2 * (row - horizon));   // distance along the view for this scanline
    if (far && depth > far.depth) { for (let col = 0; col < dst.w; col++) dst.set(col, row, far.colour); continue; }
    for (let col = 0; col < dst.w; col++) {
      const side = ((col - half) / half) * depth * fov, mx = Math.floor(x + sin * depth + cos * side), my = Math.floor(y - cos * depth + sin * side);
      let u = mx, v = my; if (wrap) { u = ((u % src.w) + src.w) % src.w; v = ((v % src.h) + src.h) % src.h; } else if (u < 0 || v < 0 || u >= src.w || v >= src.h) { if (outside) dst.set(col, row, outside); continue; }
      const o = (v * src.w + u) * 4, q = (row * dst.w + col) * 4; dst.d[q] = src.d[o]; dst.d[q + 1] = src.d[o + 1]; dst.d[q + 2] = src.d[o + 2]; dst.d[q + 3] = src.d[o + 3];
    }
  }
  return dst;
}
