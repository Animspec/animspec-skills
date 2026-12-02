import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { palette, ramp, snap555, isRgb555, eraProblems, loopTiming, quantizeCanvas, cleanup, DIGITS } from "../packages/kit/src/sprite-lib.mjs";
import { Pixels } from "../packages/kit/src/pixels.mjs";
import { buildMap, Stage, rng } from "../packages/kit/src/tiles-lib.mjs";

test("palette snaps to RGB555, stays at most 15 colours, and eraProblems flags the hardware breaks", () => {
  const p = palette({ ink: "#1a1024", cloak: ramp("#3f9c93", 4, { shift: 34, spread: 0.12 }), glow: "#f0a830" }, { era: "snes" });
  assert.ok(p.colors.length <= 15 && p.colors.every(isRgb555));
  assert.equal(snap555("#1a1024"), p.colors[0]);
  const bad = { palette: palette({ ink: "#000000", a: "#ff0000" }), size: [30, 32], era: "snes" };
  const problems = eraProblems(bad);
  assert.ok(problems.some((x) => /ink|#000000/i.test(x)));
  assert.ok(problems.some((x) => /multiple of 8|30/.test(x)));
});

test("loopTiming at 100 BPM and 3 drawings a beat is even at 30 fps", () => {
  const t = loopTiming({ beats: 2, fpb: 3, hit: 1 }, 100);
  assert.equal(t.frames, 6); assert.equal(t.fps, 5); assert.equal(t.hitFrame, 3);
  assert.equal((30 / t.fps) % 1, 0); // 6 video frames a drawing
  assert.throws(() => loopTiming({ beats: 2, fpb: 3, hit: 0.5 }, 100)); // 0.5 is between drawings
});

test("quantizeCanvas maps a cell to the nearest palette colour and cleanup fills a one-pixel hole", () => {
  const pal = palette({ ink: "#1a1024", mid: "#3f9c93", light: "#7cc4b0" }, { era: "snes" });
  const cv = createCanvas(16, 16), g = cv.getContext("2d"); g.fillStyle = pal.colors[1]; g.fillRect(0, 0, 16, 16);
  const px = quantizeCanvas(cv, 2, 2, pal, { exclude: [] });
  assert.equal(px.toString(), "22/22");
  const hole = new Pixels(3, 3); hole.rect(0, 0, 3, 3, "2"); hole.set(1, 1, ".");
  cleanup(hole, { minCluster: 3 });
  assert.equal(hole.cells[1][1], "2");
});

test("buildMap quantizes opaque tiles onto a 15-colour RGB555 palette and reuses equal tiles", () => {
  const palettes = { nature: palette({ ink: "#1a1024", grass: ramp("#5e9c4a", 4, { shift: 28, spread: 0.13 }) }, { era: "snes" }) };
  const spec = {
    tile: 16, scale: 4, seed: 1, variants: 1, palettes,
    map: ["gg", "gg"],
    legend: { g: { pal: "nature", draw: (g, c) => { g.fillStyle = c.col.grass[2]; g.fillRect(0, 0, 16, 16); } } },
  };
  const m = buildMap(spec);
  assert.equal(m.cols * m.T, 32); assert.equal(m.rows * m.T, 32);
  assert.equal(m.stats.unique16, 1);
  assert.equal(m.stats.palettes.nature.defined, palettes.nature.colors.length);
  assert.ok(m.stats.palettes.nature.used >= 1 && m.stats.palettes.nature.rgb555);
  assert.ok(m.stage instanceof Stage && m.stage.w === 32);
  const a = rng(7), b = rng(7); assert.equal(a(), b());
});
