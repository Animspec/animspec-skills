// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Pose-to-pose animation for drawn characters. A character is a drawing plus controls (named numbers). A move is key
// poses placed on beats; the frames between are eased, parts can lag the body (overlap), and drawings are made at a
// drawing rate ("on twos" is 12 a second) so the move lasts exactly its beats at any tempo.
import { createCanvas } from "@napi-rs/canvas";

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
/** Controls at a beat of a move: each key holds only the controls it changes; others carry from earlier keys. */
export function sample(move, defaults, beat) {
  const L = move.beats, keys = move.keys, out = { ...defaults };
  for (const name of Object.keys(defaults)) {
    const lag = move.overlap?.[name] ?? 0, b = (((beat - lag) % L) + L) % L, has = keys.filter((k) => name in k.c);
    if (!has.length) continue;
    const loop = [...has.map((k) => ({ at: k.at, v: k.c[name] })), { at: L + has[0].at, v: has[0].c[name] }], prevLoop = { at: has.at(-1).at - L, v: has.at(-1).c[name] };
    const seq = [prevLoop, ...loop]; let i = seq.findIndex((k, j) => j + 1 < seq.length && b >= k.at && b < seq[j + 1].at); if (i < 0) i = 0;
    const a = seq[i], z = seq[i + 1], u = z.at === a.at ? 0 : (b - a.at) / (z.at - a.at); out[name] = a.v + (z.v - a.v) * (move.linear?.includes(name) ? u : ease(u));
  }
  return out;
}
/** How many drawings a move gets, and the fps that makes them last exactly its beats. */
export function timing(move, bpm, rate = 12) { const secs = (move.beats * 60) / bpm, n = Math.max(2, Math.round(secs * rate)); return { n, fps: n / secs, secs }; }
/** Cells (canvases) in a grid sheet no wider than 8192 px. */
export function gridSheet(cells, size) {
  const cols = Math.min(cells.length, Math.floor(8192 / size)), rows = Math.ceil(cells.length / cols);
  if (rows * size > 8192) throw new Error(`${cells.length} cells of ${size} px don't fit in 8192 x 8192: use a smaller size`);
  const c = createCanvas(cols * size, rows * size), g = c.getContext("2d"); cells.forEach((x, i) => g.drawImage(x, (i % cols) * size, Math.floor(i / cols) * size)); return { canvas: c, cols, rows, count: cells.length };
}
