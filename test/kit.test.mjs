import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, validateAnimSpec } from "animspec";
import { shade, word, tiles, PAL } from "../packages/kit/src/art.mjs";
import { Stage } from "../packages/kit/src/stage.mjs";
import { Pixels } from "../packages/kit/src/pixels.mjs";
test("every skill's scripts match the kit", () => { execFileSync(process.execPath, [new URL("../scripts/sync-skills.mjs", import.meta.url).pathname, "--check"]); });
test("shade lights from the upper left and outlines in ink", () => {
  const ball = shade((x, y) => (Math.hypot(x - 10, y - 10) < 9 ? { h: 9 - Math.hypot(x - 10, y - 10), m: "bone" } : null), 20, 20);
  assert.equal(ball[10][1], "1"); const digit = (c) => "E23456".indexOf(c);
  assert.ok(digit(ball[6][6]) > digit(ball[14][14]), `${ball[6][6]} vs ${ball[14][14]}`);
  assert.deepEqual(shade((x) => ({ h: x, m: "bone" }), 6, 2), shade((x) => ({ h: x, m: "bone" }), 6, 2));
});
test("tiles split at 64 cells and keep every cell", () => {
  const p = Array.from({ length: 100 }, (_, y) => Array.from({ length: 130 }, (_, x) => ((x + y) % 2 ? "1" : "."))), t = tiles(p);
  assert.equal(t.length, 6); assert.ok(t.every((q) => q.p.length <= 64 && q.p[0].length <= 64)); assert.equal(t.reduce((n, q) => n + q.p.length * q.p[0].length, 0), 13000);
});
test("a stage's art validates unchanged and draws its palette", () => {
  const s = new Stage(128, 72).art(Array.from({ length: 70 }, () => Array(100).fill("C")), 64, 36).say("HI", 60), spec = s.spec(), v = validateAnimSpec(spec);
  assert.deepEqual([v.errors, v.dropped], [[], []]); assert.equal(s.layers.length, 5); // 100 x 70 is 2 x 2 tiles, plus the word
  const c = createCanvas(128, 72), g = c.getContext("2d"), z = new Float64Array(8); drawSpec(g, { width: 128, height: 72 }, { index: 0, t: 0, values: z, spectrum: z, amplitude: 0, energy: 0 }, v.spec, { reducedFlicker: true, creative: true, seed: 1 });
  assert.equal([...g.getImageData(64, 30, 1, 1).data].slice(0, 3).join(), [0xd0, 0x20, 0x20].join());
  assert.throws(() => { const t = new Stage(64, 64); for (let i = 0; i < 13; i++) t.add({ type: "dots" }); }, /12 layers/);
});
test("lettering is outlined and Pixels accepts palette digits", () => { const w = word("AB"); assert.ok(w.flat().includes("1") && w.flat().includes("F")); assert.equal(String(new Pixels(3, 1).set(0, 0, "F").set(1, 0, "9")), "F9."); assert.ok(PAL.r3); });
