import { test } from "node:test";
import assert from "node:assert/strict";
import { springAt, springStep, smoother, inertialize, steadyLag, noise1 } from "../packages/kit/src/motion-math.mjs";

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ""} ${a} vs ${b}`);

test("springs: closed form matches a fine numerical integration, critical and underdamped", () => {
  for (const opts of [{ freq: 2, damping: 1 }, { freq: 1.5, damping: 0.4 }]) {
    const w = 2 * Math.PI * opts.freq, z = opts.damping, h = 1e-5;
    let x = 1, v = -2;
    for (let i = 1; i <= 100000; i++) { const a = -w * w * x - 2 * z * w * v; v += a * h; x += v * h; }   // to t = 1 s
    near(springAt(1, -2, 1, opts), x, 2e-3, `damping ${z}`);
  }
  assert.equal(springAt(3, 1, 0), 3);
  assert.ok(springStep(0.3, { freq: 2, damping: 0.3 }) > 1, "an underdamped spring overshoots");
  near(springStep(10, { freq: 2, damping: 0.3 }), 1, 1e-6, "and settles");
});

test("inertialization: starts at the offset with its speed, ends at 0, never overshoots", () => {
  const T = 0.5, h = 1e-5;
  for (const [x0, v0] of [[30, -40], [-12, 5], [80, 0], [20, 30]]) {
    near(inertialize(x0, v0, 0, T), x0, 1e-9);
    if (v0 * x0 <= 0) near((inertialize(x0, v0, h, T) - inertialize(x0, v0, 0, T)) / h, v0, Math.abs(v0) * 0.01 + 0.1, "starting speed");
    assert.equal(inertialize(x0, v0, T, T), 0);
    for (let t = 0; t < T; t += 0.01) assert.ok(inertialize(x0, v0, t, T) * Math.sign(x0) >= -1e-9, `crossed zero at ${t}`);
  }
  near(smoother(0.25, 0.5), 0.5, 1e-12);
});

test("steady lag and noise: a slow shake follows exactly; noise is seeded, smooth and bounded", () => {
  const slow = steadyLag(0.001, { freq: 2, damping: 0.5 });
  near(slow.gain, 1, 1e-4); near(slow.lag, 0.5 / (Math.PI * 2), 1e-3, "lag ~ 2ζ/ω for slow shakes");
  assert.equal(noise1(7, 3.21), noise1(7, 3.21));
  assert.notEqual(noise1(7, 3.21), noise1(8, 3.21));
  let max = 0;
  for (let x = 0; x < 50; x += 0.01) { max = Math.max(max, Math.abs(noise1(3, x))); near(noise1(3, x + 0.001), noise1(3, x), 0.01, "smooth"); }
  assert.ok(max <= 1.05 && max > 0.3, `range ${max}`);
});
