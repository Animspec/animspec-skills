// A small edit a second director can verify without exporting a movie.
import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, validateAnimSpec } from "animspec";

const fps = 24, duration = 6 * fps, pulse = fps / 4;
const dims = { width: 160, height: 90 };
const indices = Array.from({ length: duration }, (_, i) => i);

function render(lastCue) {
  // Three brief rings over a continuous grid. Clip boundaries are frame indices.
  const sequence = [];
  let from = 0;
  const grid = { type: "grid", gridlines: true };
  for (const cue of [24, 60, lastCue]) {
    sequence.push({ from, to: cue, layers: [grid] });
    from = cue + pulse;
    sequence.push({ from: cue, to: from, layers: [grid, { type: "rings" }] });
  }
  sequence.push({ from, to: duration, layers: [grid] });
  const { spec, errors, dropped } = validateAnimSpec({ background: "black", sequence });
  assert.deepEqual([errors, dropped], [[], []]);
  const ctx = createCanvas(dims.width, dims.height).getContext("2d");
  const values = new Float64Array(8).fill(0.4);
  return indices.map(index => {
    const frame = { index, t: index / fps, values, spectrum: values, amplitude: 0.4, energy: 0.4 };
    drawSpec(ctx, dims, frame, spec, { creative: true, seed: 1 });
    return Buffer.from(ctx.getImageData(0, 0, dims.width, dims.height).data);
  });
}

test("cue edit: moving the final ring by half a second changes only its two six-frame windows", () => {
  const original = render(96);
  const changed = frames => indices.filter(i => !original[i].equals(frames[i]));
  assert.deepEqual(changed(render(96)), []);
  assert.deepEqual(changed(render(108)), [96, 97, 98, 99, 100, 101, 108, 109, 110, 111, 112, 113]);
});
