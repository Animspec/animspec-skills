// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Pose-to-pose animation for drawn characters. A character is a drawing plus controls (named numbers). A move is key
// poses placed on beats; the frames between are eased, parts can lag the body (overlap), and drawings are made at a
// drawing rate ("on twos" is 12 a second) so the move lasts exactly its beats at any tempo.
import { createCanvas } from "@napi-rs/canvas";

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
/** Controls at a beat of a move: each key holds only the controls it changes; others carry from earlier keys. */
export function sample(move, defaults, beat, { angles = [] } = {}) {
  const L = move.beats, keys = move.keys, out = { ...defaults };
  for (const name of Object.keys(defaults)) {
    const lag = move.overlap?.[name] ?? 0, b = (((beat - lag) % L) + L) % L, has = keys.filter((k) => name in k.c);
    if (!has.length) continue;
    const loop = [...has.map((k) => ({ at: k.at, v: k.c[name] })), { at: L + has[0].at, v: has[0].c[name] }], prevLoop = { at: has.at(-1).at - L, v: has.at(-1).c[name] };
    const seq = [prevLoop, ...loop]; let i = seq.findIndex((k, j) => j + 1 < seq.length && b >= k.at && b < seq[j + 1].at); if (i < 0) i = 0;
    const a = seq[i], z = seq[i + 1], u = z.at === a.at ? 0 : (b - a.at) / (z.at - a.at); const span = angles.includes(name) ? ((((z.v - a.v) % 360) + 540) % 360) - 180 : z.v - a.v;   // an angle takes the short way round
    out[name] = a.v + span * (move.linear?.includes(name) ? u : ease(u));
  }
  return out;
}
/** How many drawings a move gets, and the fps that makes them last exactly its beats. */
/** How many drawings a move gets, and the fps that makes them last exactly its beats. A move of whole beats gets the
 *  same whole number of drawings on every beat, so every beat lands on a drawing (beatFrames). */
export function timing(move, bpm, rate = 12) {
  const secs = (move.beats * 60) / bpm, whole = Number.isInteger(move.beats), per = Math.max(1, Math.round((60 / bpm) * rate)), n = Math.max(2, whole ? move.beats * per : Math.round(secs * rate));
  const beatFrames = []; for (let b = 0; b < move.beats; b++) { const f = (b * n) / move.beats; if (Number.isInteger(f)) beatFrames.push(f); }
  return { n, fps: n / secs, secs, beatFrames };
}
/** Key pairs of a move whose value jumps more than 180 between neighbours: an angle that will swing the long way round
 *  (through 0) unless the control is listed in the rig's `angles`. */
export function angleJumps(moves, angles = []) {
  const out = [];
  for (const [name, mv] of Object.entries(moves ?? {})) { const ctl = new Set(mv.keys.flatMap((k) => Object.keys(k.c)));
    for (const c of ctl) { if (angles.includes(c)) continue; const ks = mv.keys.filter((k) => c in k.c);
      // A last key at the move's final beat is a hold (a move played once): there is no ease from it back to the first.
      const loop = ks.length && ks[ks.length - 1].at >= mv.beats ? ks : [...ks, ks[0]];
      for (let i = 0; i + 1 < loop.length; i++) if (ks.length > 1 && Math.abs(loop[i + 1].c[c] - loop[i].c[c]) > 180) out.push({ move: name, control: c, from: loop[i].c[c], to: loop[i + 1].c[c], at: loop[i].at }); } }
  return out;
}
/** Cells (canvases) in a grid sheet no wider than 8192 px. With more than one cell, a transparent ring `gutter` px
 *  wide is cleared inside every cell: smooth scaling samples a little past a cell's edge, and without the ring a
 *  drawing that reaches its page edge bleeds into the frame of its neighbour. */
export function gridSheet(cells, size, { gutter = 2 } = {}) {
  const cols = Math.min(cells.length, Math.floor(8192 / size)), rows = Math.ceil(cells.length / cols);
  if (rows * size > 8192) throw new Error(`${cells.length} cells of ${size} px don't fit in 8192 x 8192: use a smaller size`);
  const c = createCanvas(cols * size, rows * size), g = c.getContext("2d");
  cells.forEach((x, i) => { const cx = (i % cols) * size, cy = Math.floor(i / cols) * size; g.drawImage(x, cx, cy);
    if (cells.length > 1 && gutter > 0) { g.clearRect(cx, cy, size, gutter); g.clearRect(cx, cy + size - gutter, size, gutter); g.clearRect(cx, cy, gutter, size); g.clearRect(cx + size - gutter, cy, gutter, size); } });
  return { canvas: c, cols, rows, count: cells.length };
}
