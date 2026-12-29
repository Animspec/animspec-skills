// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// A stage in sprite pixels. Art is split into 64 x 64 grids and placed; the 12-layer limit is checked.
import { PAL, tiles, word } from "./art.mjs";
export const MAX_LAYERS = 12;
export class Stage {
  constructor(W, H, { palette = PAL, px = 5 } = {}) { Object.assign(this, { W, H, palette, px, layers: [] }); }
  add(l) { this.layers.push(l); if (this.layers.length > MAX_LAYERS) throw new Error(`more than ${MAX_LAYERS} layers`); return this; }
  /** Art (rows of cells) centred at cx, cy in sprite pixels, k pixels per cell. */
  art(p, cx, cy, k = 1, extra = {}) { const x0 = Math.round(cx - (p[0].length * k) / 2), y0 = Math.round(cy - (p.length * k) / 2); for (const t of tiles(p)) { if (t.p.every((r) => r.every((c) => c === "."))) continue; const w = t.p[0].length * k, h = t.p.length * k; this.add({ type: "grid", solid: true, gap: 0, colors: Object.keys(this.palette).join(","), pattern: t.p.map((r) => r.join("")).join("/"), x: (x0 + t.x * k + w / 2) / this.W, y: (y0 + t.y * k + h / 2) / this.H, width: w / this.W, height: h / this.H, ...extra }); } return this; }
  fade(colors, y0, y1) { return this.add({ type: "dither", colors, y0, y1, drive: "none", chunk: Math.max(1, Math.min(8, this.px)) }); }
  say(s, cy, kind = "bone", k = 3) { const w = word(s, kind); while (w[0].length * k > this.W - 8 && k > 1) k--; return this.art(w, this.W / 2, cy, k); }
  spec(extra = {}) { return { background: "black", accent: this.palette.r3 ?? Object.values(this.palette).at(-1), roles: this.palette, pixelMode: true, layers: this.layers, ...extra }; }
}
