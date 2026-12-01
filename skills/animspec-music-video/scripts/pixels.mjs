// Draw your own pixels with animspec's grid pattern. Import it from a project script.
// import { Pixels, pixelClips } from ".../scripts/pixels.mjs"
/** Letters a cell can be: . off, # foreground, a accent, b second tone (roles.fg2), ~ lit by the music. */
export const LIMIT = 64; // cells per side; 64 x 36 is full screen at 16:9, 36 x 64 at 9:16
const GLYPHS = { A: "7e1111117e", B: "7f49494936", C: "3e41414122", D: "7f4141221c", E: "7f49494941", F: "7f09090901", G: "3e4149497a", H: "7f0808087f", I: "00417f4100", J: "2040413f01", K: "7f08142241", L: "7f40404040", M: "7f020c027f", N: "7f0408107f", O: "3e4141413e", P: "7f09090906", Q: "3e4151215e", R: "7f09192946", S: "4649494931", T: "01017f0101", U: "3f4040403f", V: "1f2040201f", W: "3f4038403f", X: "6314081463", Y: "0708700807", Z: "6151494543", "'": "0000070000", "’": "0000070000", "?": "0201510906", 1: "00427f4000", 6: "3c4a494930", "-": "0808080808" };
export class Pixels {
  constructor(w, h) {
    if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= LIMIT && h <= LIMIT)) throw new Error(`a pixel canvas is at most ${LIMIT} x ${LIMIT} cells, got ${w} x ${h}`);
    this.w = w; this.h = h; this.cells = Array.from({ length: h }, () => Array(w).fill("."));
  }
  /** Off-canvas cells are ignored, so shapes may run off the edge. */
  set(x, y, c) { if (!/^[.#ab~]$/.test(c)) throw new Error(`unknown cell "${c}": use . # a b ~`); x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y][x] = c; return this; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  /** Draws fn(x, y) -> a cell letter, or nothing to leave the cell as it is. */
  paint(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = fn(x, y); if (c) this.set(x, y, c); } return this; }
  /** Rows of art, as strings split by /; a space leaves the cell as it is. */
  stamp(art, x, y) { art.split("/").forEach((r, j) => [...r].forEach((c, i) => { if (c !== " ") this.set(x + i, y + j, c); })); return this; }
  static width(s, k = 1) { return Math.max(0, s.length * 6 - 1) * k; }
  /** 5 x 7 capitals, centred unless x is given. Refuses text that would be cut or a character it can't draw. */
  text(s, y, c = "#", { k = 1, x, plate } = {}) {
    const t = s.toUpperCase(), w = Pixels.width(t, k), x0 = x ?? Math.round((this.w - w) / 2);
    const odd = [...t].find((ch) => ch !== " " && !GLYPHS[ch]); if (odd) throw new Error(`no pixel letter for "${odd}"`);
    if (x0 < 0 || x0 + w > this.w || y < 0 || y + 7 * k > this.h) throw new Error(`"${s}" doesn't fit: needs ${w} x ${7 * k} cells at ${x0},${y} on ${this.w} x ${this.h}`);
    if (plate) this.rect(x0 - 1, y - 1, w + 2, 7 * k + 2, plate);
    [...t].forEach((ch, i) => { const g = GLYPHS[ch]; if (g) for (let col = 0; col < 5; col++) { const bits = parseInt(g.slice(col * 2, col * 2 + 2), 16); for (let r = 0; r < 7; r++) if ((bits >> r) & 1) this.rect(x0 + (i * 6 + col) * k, y + r * k, k, k, c); } });
    return this;
  }
  toString() { return this.cells.map((r) => r.join("")).join("/"); }
}
/** Clips from moments (frames): draw(frame) returns Pixels. Equal drawings merge; moments under 3 frames apart are joined. */
export function pixelClips(moments, draw, { from, to, threshold = 0.15 } = {}) {
  const at = [from]; for (const f of [...new Set(moments)].sort((a, b) => a - b)) if (f - at.at(-1) >= 3 && to - f >= 3) at.push(f);
  const clips = [];
  at.forEach((f, i) => { const p = String(draw(f)), end = at[i + 1] ?? to; if (clips.at(-1)?.layers[0].pattern === p) clips.at(-1).to = end; else clips.push({ from: f, to: end, layers: [{ type: "grid", solid: true, pattern: p, threshold }] }); });
  return clips;
}
/** Specs hold 64 clips each: split, keeping every frame. */
export const splitClips = (clips, n = 60) => Array.from({ length: Math.ceil(clips.length / n) }, (_, i) => clips.slice(i * n, (i + 1) * n));
