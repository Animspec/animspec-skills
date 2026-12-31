// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: small hit and effect helpers that stay inside a palette. Each one sets whole pixels in colours you
// pass (palette digits on a Pixels, palette hex on a Stage), never blends, and keeps its area small. They make a flash-safe
// effect easy, not certain: the rendered video must still pass check-flash.mjs (references/safety.md).

/** The largest radius, in sprite or stage pixels, any helper here draws. A 3x stage in a 1280 x 720 frame keeps a 24 px burst
 *  under a tenth of the frame width: big enough to read, small enough not to be a full-frame flash. */
export const FX_MAX_RADIUS = 24;
const radius = (r) => Math.min(Math.max(0, r), FX_MAX_RADIUS);
const nearWhite = (hx) => /^#[0-9a-f]{6}$/i.test(hx) && [1, 3, 5].every((i) => parseInt(hx.slice(i, i + 2), 16) >= 0xf0);

/** A hit flash for Stage.blit's `swap`: every digit except the `keep` colours (default the ink outline) is drawn as palette colour
 *  `to` (a name in pal.c). Pick a pale tint of the sprite's own accent; near-white (#f0f0f0 and up) is refused, since a white
 *  silhouette is the classic flash. Use it for ONE drawing per hit. as: "hex" for a Stage, "digit" for a Pixels. */
export function hitSwap(pal, to, { keep = ["ink"], as = "hex" } = {}) {
  const d = pal.c[to]; if (d === undefined || Array.isArray(d)) throw new Error(`hitSwap: "${to}" is not a single colour of this palette (have ${Object.keys(pal.c).join(", ")})`);
  const hx = pal.colors["123456789ABCDEF".indexOf(d)]; if (nearWhite(hx)) throw new Error(`hitSwap: ${to} ${hx} is near white; a white hit flash is the classic flash risk, use a pale tint of the sprite's accent`);
  const kept = new Set(keep.flatMap((n) => [].concat(pal.c[n] ?? []))), out = as === "digit" ? d : hx;
  return (digit) => (kept.has(digit) ? undefined : out);
}
/** Recolour a Pixels in place with hitSwap's rule (a hit drawing made inside a sprite's own loop). */
export function flashPixels(px, pal, to, opts = {}) { const sw = hitSwap(pal, to, { ...opts, as: "digit" }); px.cells.forEach((r) => r.forEach((c, i) => { if (c !== ".") { const n = sw(c); if (n) r[i] = n; } })); return px; }

/** An impact burst: n sparks on a ring that grows with t (0..1) from r0 to r1, alternating colours, each with an optional tail
 *  pixel further out. core: a colour for a 3 x 3 centre on the first third of t (the moment of contact). Returns pixels set. */
export function sparks(target, { cx, cy, t, n = 8, r0 = 3, r1 = 8, colours, tail, core, rot = 0.2 }) {
  if (!colours?.length) throw new Error("sparks: pass colours (palette digits or hex)");
  let set = 0; const r = radius(r0 + (r1 - r0) * Math.min(1, Math.max(0, t))), put = (x, y, c) => { target.set(x, y, c); set++; };
  if (core !== undefined && t < 1 / 3) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(cx + i, cy + j, core);
  for (let a = 0; a < n; a++) { const an = (a * 2 * Math.PI) / n + rot; put(cx + Math.cos(an) * r, cy + Math.sin(an) * r, colours[a % colours.length]); if (tail !== undefined) put(cx + Math.cos(an) * radius(r + 1.5), cy + Math.sin(an) * radius(r + 1.5), tail); }
  return set;
}
/** An aura as a ring outline, never a filled disc (a filled bright disc behind a dark sprite is a large luminance swing).
 *  step > 1 leaves gaps (a dashed ring). Returns pixels set. */
export function ring(target, cx, cy, r, colour, { step = 1 } = {}) {
  r = radius(r); let set = 0; const n = Math.max(8, Math.round(2 * Math.PI * r)), done = new Set();
  for (let k = 0; k < n; k += step) { const an = (k / n) * 2 * Math.PI, x = Math.round(cx + Math.cos(an) * r), y = Math.round(cy + Math.sin(an) * r), key = `${x},${y}`; if (!done.has(key)) { done.add(key); target.set(x, y, colour); set++; } }
  return set;
}
/** A plus-shaped glint of arm length r (0 draws nothing): centre and inner arms in `core`, the arm tips in `tip`. */
export function twinkle(target, cx, cy, r, core, tip = core) {
  if (r <= 0) return 0; r = Math.min(r, 4); target.set(cx, cy, core); let set = 1;
  for (let k = 1; k <= r; k++) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { target.set(cx + dx * k, cy + dy * k, k === r ? tip : core); set++; }
  return set;
}
/** Rising motes (stardust off a defeated enemy, embers): n particles start `stagger` beats apart from `start`, each lives `life`
 *  beats, rising `rise` pixels from (x, y) and spread across `spread` pixels. colours: [glint, a, b]: a and b alternate per mote,
 *  and every few frames a mote shows a glint cross. frame: the video frame (for the twinkle rhythm). Returns pixels set. */
export function dust(target, { x, y, beat, start = 0, n = 9, stagger = 0.12, life = 1.7, rise = 30, spread = 15, frame = 0, colours }) {
  if (!colours || colours.length < 3) throw new Error("dust: pass colours [glint, a, b]");
  let set = 0; const [glint, a, b] = colours;
  for (let i = 0; i < n; i++) {
    const age = (beat - (start + i * stagger)) / life; if (age < 0 || age > 1) continue;
    const px = x + ((i * 7) % spread) - Math.floor(spread / 4) + Math.sin(age * 6 + i) * 2, py = y - age * Math.min(rise, FX_MAX_RADIUS * 2) - ((i * 5) % 7);
    if ((frame + i) % 4 === 3) continue;
    target.set(px, py, i % 2 ? a : b); set++;
    if ((frame + i) % 8 < 3) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) target.set(px + dx, py + dy, glint); set += 4; }
  }
  return set;
}
/** How many full flashes a second a timeline of hit times (in seconds) makes, counting `drawings` flash drawings per hit.
 *  WCAG 2.2 allows at most 3 in any one second; this is a budget for planning, not the check. */
export function flashBudget(hits, { drawings = 1 } = {}) {
  const t = [...hits].sort((p, q) => p - q); let worst = 0;
  for (let i = 0; i < t.length; i++) { let k = i; while (k + 1 < t.length && t[k + 1] - t[i] < 1) k++; worst = Math.max(worst, (k - i + 1) * drawings); }
  return { perSecond: worst, ok: worst <= 3 };
}
