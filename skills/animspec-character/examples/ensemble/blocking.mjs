// Pure functions: render a contact, a held cel or a replay without warming up a simulation.
import { smoother } from "../../scripts/motion-math.mjs";

/** Sample the whole stage on the same held drawing. Camera and grain can use the output frame. */
export function celTime(frame, fps = 24, hold = 2) {
  if (![frame, hold].every(Number.isSafeInteger) || frame < 0 || hold < 1 || !Number.isFinite(fps) || fps <= 0)
    throw new RangeError("expected a nonnegative frame, positive fps and a positive integer hold");
  return (frame - frame % hold) / fps;
}

/** A held prop follows a moving hand. Between release and catch it follows a ballistic arc.
 * Hand functions take absolute stage time and return {x,y} in stage units, y down.
 * The throw is sampled at release and the catch at arrival, never at the current flight time.
 */
export function toss(from, to, release, catchAt, lift) {
  if (![release, catchAt, lift].every(Number.isFinite) || catchAt <= release || lift < 0)
    throw new RangeError("a throw needs increasing times and nonnegative lift");
  const start = from(release), finish = to(catchAt);
  return (time) => {
    if (time <= release) return from(time);
    if (time >= catchAt) return to(time);
    const u = (time - release) / (catchAt - release);
    return {
      x: start.x + (finish.x - start.x) * u,
      y: start.y + (finish.y - start.y) * u - 4 * lift * u * (1 - u),
    };
  };
}

/** Blend two closed silhouettes with corresponding landmarks, same winding and start point. */
export function inbetween(a, b, progress) {
  if (a.length !== b.length || a.length < 6 || a.length % 2)
    throw new RangeError("match at least three pairs of x,y landmarks");
  const u = smoother(progress, 1);
  return a.map((x, i) => x + (b[i] - x) * u);
}
