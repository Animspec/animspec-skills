// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// 16-bit art from formulas: shading, tiles, lettering and a stage that counts animspec's layers.
// Pattern digits 1-9 and A-F index a palette of up to 15 role names (animspec 0.13.0+).
import { GLYPHS as G } from "./font.mjs";

/** A palette: role name -> colour, at most 15, in digit order. */
export const PAL = { ink: "#12080c", b1: "#4a2c2c", b2: "#7c5440", b3: "#b08860", b4: "#dcc090", b5: "#f8ecc8", s1: "#1c1c2c", s2: "#44445c", s3: "#9090b0", r1: "#400810", r2: "#881018", r3: "#d02020", r4: "#f87858", sh: "#28141c", wh: "#ffffff" };
/** Materials as ramps of digits, dark to light, into PAL. */
export const RAMPS = { bone: "E23456", steel: "1789F", blood: "ABCD", pit: "11", wood: "1E23", night: "1778", glow: "BCD6" };
export const blank = (w, h, c = ".") => Array.from({ length: h }, () => Array(w).fill(c));
export const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
/** Light a height field from the upper left, quantise to each material's ramp, ink the edges. f(x, y) -> {h, m} or null, in art units; S cells per unit. */
export function shade(f, W, H, S = 1, ox = 0, oy = 0, o = {}) {
  const RAMP = o.ramps ?? RAMPS;
  const g = []; for (let y = -1; y <= H; y++) { g.push([]); for (let x = -1; x <= W; x++) g.at(-1).push(f((x + 0.5) / S + ox, (y + 0.5) / S + oy)); }
  const at = (x, y) => g[y + 1]?.[x + 1] ?? null, out = [];
  for (let y = 0; y < H; y++) { out.push([]); for (let x = 0; x < W; x++) { const c = at(x, y); if (!c) { out[y].push("."); continue; }
    const n = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => at(x + a, y + b)), hh = n.map((q) => (q ? q.h : c.h - 3 / S)), r = RAMP[c.m], cl = (v) => Math.max(-2, Math.min(2, v * S));
    let l = 0.58 + 0.1 * (cl(c.h - hh[0]) + cl(hh[1] - c.h)) * 0.8 + 0.1 * (cl(c.h - hh[2]) + cl(hh[3] - c.h)) * 1.15 + (c.l ?? 0) - (o.fall ?? 0.003) * (y / S + oy - 24) - 0.0015 * (x / S + ox - 32);
    const k = r.length - 1, q = l * k, e = q - Math.floor(q), d = c.m !== "pit" && e > 0.44 && e < 0.56 && (x + y) & 1 ? 0.12 : 0; let v = r[Math.max(0, Math.min(k, Math.round(q + d)))];
    if (o.ink !== false && n.some((t) => !t)) v = "1"; else if (c.m !== "blood" && c.m !== "pit" && Math.max(...hh) > c.h + 2.6) v = "E"; out[y].push(v); } }
  return out;
}
/** Split art into grids of at most 64 x 64 cells: [{x, y, p}], offsets in cells. */
export const tiles = (p) => { const out = []; for (let y = 0; y < p.length; y += 64) for (let x = 0; x < p[0].length; x += 64) out.push({ x, y, p: p.slice(y, y + 64).map((r) => r.slice(x, x + 64)) }); return out; };
/** Bevelled lettering with an outline. Kinds: bone, blood (digits into PAL). Scale with the grid, in whole steps. */
export function word(s, kind = "bone") { const t = s.toUpperCase().replace(/[^A-Z'’?-]/g, " ").trim(), W = t.length * 6 + 3, p = blank(W, 11), top = kind === "blood" ? "D" : "F", mid = kind === "blood" ? "C" : "6", low = kind === "blood" ? "B" : "4", on = []; [...t].forEach((ch, i) => { const g = G[ch]; if (g) for (let c = 0; c < 5; c++) { const b = parseInt(g.slice(c * 2, c * 2 + 2), 16); for (let r = 0; r < 7; r++) if ((b >> r) & 1) on.push([i * 6 + c + 1, r + 1, r]); } }); for (const [x, y] of on) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) if (p[y + b]?.[x + a] === ".") p[y + b][x + a] = "1"; for (const [x, y, r] of on) p[y][x] = r < 2 ? top : r < 5 ? mid : low; return p; }
