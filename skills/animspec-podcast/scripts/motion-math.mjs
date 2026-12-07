// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Closed-form motion helpers: every function here gives the value at a time directly, with no stepping, no state and
// no warm-up, so any frame can be drawn on its own. Used by body.mjs for follow-through, overshoot, momentum-keeping
// transitions, idle noise and squash.
//
// Sources: Daniel Holden, "Spring-It-On: The Game Developer's Spring-Roll-Call" (theorangeduck.com); David Bollo,
// "Inertialization: High-Performance Animation Transitions in Gears of War" (GDC 2018); Ken Perlin, "Improv" (1996).

/**
 * A damped spring let go at x0 with velocity v0, pulled towards 0: its position after t seconds. freq is the natural
 * frequency in Hz; damping 1 is critical (no overshoot), below 1 it overshoots and settles.
 */
export function springAt(x0, v0, t, { freq = 2, damping = 0.5 } = {}) {
  if (t <= 0) return x0;
  const w = 2 * Math.PI * freq, z = Math.min(1, Math.max(0, damping));
  if (z >= 1 - 1e-6) return (x0 + (v0 + w * x0) * t) * Math.exp(-w * t);
  const wd = w * Math.sqrt(1 - z * z);
  return Math.exp(-z * w * t) * (x0 * Math.cos(wd * t) + ((v0 + z * w * x0) / wd) * Math.sin(wd * t));
}

/** How far a spring has moved towards a target that jumped by 1 at time 0 (0 at the start; overshoots past 1 when
 *  damping < 1, then settles at 1). */
export const springStep = (t, opts) => 1 - springAt(1, 0, t, opts);

/** Quintic ease from 0 to 1 over duration T, with zero speed and acceleration at both ends. */
export function smoother(t, T) {
  const u = Math.min(1, Math.max(0, t / T));
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/**
 * Inertialization (Bollo): an offset x0 with velocity v0 at the moment of a change decays to 0 over T seconds along
 * a quintic, keeping the motion's momentum and never overshooting. Returns the offset t seconds after the change.
 */
export function inertialize(x0, v0, t, T) {
  if (t >= T || x0 === 0) return 0;
  if (t <= 0) return x0;
  const s = x0 < 0 ? -1 : 1;
  let x = x0 * s, v = v0 * s;
  if (v > 0) v = 0;                       // moving away from the new pose: start from rest instead
  if (v < 0) T = Math.min(T, (-5 * x) / v);   // so the curve doesn't pass zero early
  if (t >= T) return 0;
  const a = (-8 * v * T - 20 * x) / (T * T);
  const A = -(a * T * T + 6 * v * T + 12 * x) / (2 * T ** 5);
  const B = (3 * a * T * T + 16 * v * T + 30 * x) / (2 * T ** 4);
  const C = -(3 * a * T * T + 12 * v * T + 20 * x) / (2 * T ** 3);
  return s * (A * t ** 5 + B * t ** 4 + C * t ** 3 + (a / 2) * t * t + v * t + x);
}

/**
 * A spring-driven follower that a cycle shakes at frequency f (Hz) settles into the same shake, smaller or bigger and
 * later: { gain, lag } (lag in seconds). natural is the follower's own frequency in Hz.
 */
export function steadyLag(f, { freq: natural = 2, damping = 0.5 } = {}) {
  const r = f / natural, z = damping;
  const gain = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2);
  const phase = Math.atan2(2 * z * r, 1 - r * r);
  return { gain, lag: phase / (2 * Math.PI * f) };
}

/** Seeded 1D gradient noise in about -1..1, smooth in x. The same seed and x always give the same value. */
export function noise1(seed, x) {
  const i = Math.floor(x), f = x - i;
  const grad = (n) => {
    let h = (Math.imul(n | 0, 0x27d4eb2d) ^ Math.imul(seed | 0, 0x165667b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
  };
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return 2 * (grad(i) * f * (1 - u) + grad(i + 1) * (f - 1) * u);
}
