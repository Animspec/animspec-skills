import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, validateAnimSpec } from "animspec";
import { Pixels, pixelClips, splitClips } from "../skills/animspec-music-video/scripts/pixels.mjs";
const spec = (pattern) => ({ background: "black", accent: "#ff0000", roles: { fg2: "#00ff00" }, sequence: [{ from: 0, to: 30, layers: [{ type: "grid", solid: true, pattern }] }] });
test("full-screen canvases validate unchanged, both ways round; larger ones are refused", () => {
  for (const [w, h] of [[64, 36], [36, 64], [64, 64]]) { const p = String(new Pixels(w, h).rect(0, 0, w, h, "b")), v = validateAnimSpec(spec(p)); assert.deepEqual(v.errors, []); assert.equal(v.spec.sequence[0].layers[0].pattern, p); }
  assert.throws(() => new Pixels(80, 45), /at most 64/); assert.throws(() => new Pixels(8, 8).set(0, 0, "x"), /unknown cell/);
});
test("each letter really draws its colour in its place", () => {
  const p = new Pixels(64, 36); p.rect(0, 0, 16, 36, "#").rect(16, 0, 16, 36, "a").rect(32, 0, 16, 36, "b");
  const c = createCanvas(1280, 720), g = c.getContext("2d"), z = new Float64Array(64);
  drawSpec(g, { width: 1280, height: 720 }, { index: 0, t: 0, values: z, spectrum: z, amplitude: 0, energy: 0 }, validateAnimSpec(spec(String(p))).spec, { reducedFlicker: true, creative: true, seed: 1 });
  const at = (x) => [...g.getImageData(x * 20 + 10, 370, 1, 1).data].slice(0, 3);
  assert.deepEqual(at(20), [255, 0, 0]); assert.deepEqual(at(40), [0, 255, 0]); assert.deepEqual(at(60), [0, 0, 0]); assert.ok(at(4).every((v) => v > 200));
});
test("text that would be cut, or has no letter, is refused", () => {
  assert.ok(String(new Pixels(64, 36).text("DISCOVER", 10)).includes("#"));
  assert.throws(() => new Pixels(36, 64).text("SUNRISE", 10), /fit/); assert.throws(() => new Pixels(64, 36).text("OK", 33), /fit/); assert.throws(() => new Pixels(64, 36).text("é", 3), /no pixel letter/);
});
test("clips tile exactly, merge equal drawings, and split at the limit", () => {
  const clips = pixelClips([10, 11, 20, 40, 59], (f) => new Pixels(4, 4).set(f < 20 ? 0 : f % 4, f >= 40 ? 1 : 0, "#"), { from: 5, to: 60 });
  assert.equal(clips[0].from, 5); assert.equal(clips.at(-1).to, 60); clips.slice(1).forEach((c, i) => assert.equal(c.from, clips[i].to)); assert.ok(clips.length < 5);
  const many = pixelClips(Array.from({ length: 200 }, (_, i) => i * 3), (f) => new Pixels(64, 8).set((f / 3) % 64, Math.floor(f / 192), "#"), { from: 0, to: 600 });
  assert.equal(splitClips(many).flat().length, many.length); assert.ok(splitClips(many).every((s) => s.length <= 64));
});
test("stamp leaves spaces alone and drawing is repeatable", () => {
  const d = () => String(new Pixels(6, 3).rect(0, 0, 6, 3, "b").stamp("a a/ # ", 1, 1)); assert.equal(d(), "bbbbbb/bababb/bb#bbb"); assert.equal(d(), d());
});
