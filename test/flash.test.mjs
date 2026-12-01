import test from "node:test";
import assert from "node:assert/strict";
import { FlashScreen } from "../skills/animspec-music-video/scripts/check-flash.mjs";
const run = (colour, { sec = 3, w = 48, h = 27, fps = 30 } = {}) => {
  const s = new FlashScreen(w, h, fps);
  for (let n = 0; n < sec * fps; n++) { const b = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(colour(n, x / w, y / h), (y * w + x) * 3); s.push(b); }
  return s.hits;
};
const K = [0, 0, 0], W = [255, 255, 255], RED = [255, 0, 0];
const strobe = (hz, a, b) => (n) => (Math.floor((n * hz * 2) / 30) % 2 ? a : b);
test("steady, slow fade and a 2 Hz blink pass", () => {
  assert.deepEqual(run(() => W), []); assert.deepEqual(run((n) => Array(3).fill(Math.min(255, n * 3))), []); assert.deepEqual(run(strobe(2, K, W)), []);
});
test("3 Hz is at the limit and passes; 5 Hz fails", () => {
  assert.deepEqual(run(strobe(3, K, W)), []); assert.ok(run(strobe(5, K, W)).some((h) => h.kind === "general"));
});
test("the fastest strobe (every frame) fails", () => assert.ok(run(strobe(15, K, W)).length));
test("a red strobe fails as red", () => assert.ok(run(strobe(5, K, RED)).some((h) => h.kind === "red")));
test("red against equally bright grey is caught by colour alone", () => {
  const hits = run(strobe(5, [127, 127, 127], RED)); assert.ok(hits.some((h) => h.kind === "red")); assert.ok(!hits.some((h) => h.kind === "general"));
});
test("a small flashing area passes; a third of the screen fails, anywhere", () => {
  const box = (x0, y0, s) => (n, x, y) => (x >= x0 && x < x0 + s && y >= y0 && y < y0 + s ? strobe(5, K, W)(n) : K);
  assert.deepEqual(run(box(0.4, 0.4, 0.12)), []);
  for (const [x, y] of [[0, 0], [0.66, 0.66], [0.37, 0.4]]) assert.ok(run(box(x, y, 0.34)).length, `${x},${y}`);
});
test("a low-contrast pulse passes", () => assert.deepEqual(run(strobe(5, [100, 100, 100], [110, 110, 110])), []));
test("flashes split across cells at different frames still fail", () => assert.ok(run((n, x) => strobe(5, K, W)(n + (Math.floor(x * 48) % 3))).length));
