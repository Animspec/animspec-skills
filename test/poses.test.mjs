import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { preparePoses, poseAt } from "../packages/kit/src/poses.mjs";
test("Pose registration preserves pivots, hand motion, timing and source art", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pose-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const g = createCanvas(32, 16).getContext("2d");
  g.fillRect(3, 4, 6, 10);
  g.fillRect(21, 4, 6, 10);
  fs.writeFileSync(path.join(dir, "art.png"), g.canvas.toBuffer("image/png"));
  const p = {
    sheet: "art.png",
    columns: 2,
    rows: 1,
    width: 24,
    height: 24,
    pivot: [10, 20],
    frames: [
      { cell: 0, hold: 100, anchor: [5, 14], pins: { hand: [8, 8] } },
      { cell: 1, hold: 180, anchor: [7, 14], pins: { hand: [12, 5] } },
    ],
    events: [{ name: "custom:tap", atMs: 100 }],
  };
  const run = (overrides) => {
    const f = path.join(dir, "plan.json");
    fs.writeFileSync(f, JSON.stringify({ ...p, ...overrides }));
    return preparePoses(f, path.join(dir, "take"));
  };
  await assert.rejects(run({ scale: 8 }), /cropped/);
  await assert.rejects(
    run({ events: [{ name: "custom:end", atMs: 280 }] }),
    /inside/,
  );
  await assert.rejects(run({ frames: [{ cell: 2, hold: 100 }] }), /cell/);
  const report = await run();
  assert.deepEqual(report.frames[0].bounds, report.frames[1].bounds);
  assert.deepEqual(poseAt(report, 99).pins.hand, [13, 14]);
  assert.deepEqual(poseAt(report, 100).pins.hand, [15, 11]);
  assert.equal(poseAt(report, 999).cell, 1);
  assert.equal(report.review, "needs-visual-review");
  const sel = JSON.parse(
    fs.readFileSync(path.join(dir, "take/selection.json")),
  );
  assert.equal(sel.sourceHashes[0], sel.sourceHashes[1]);
  assert.deepEqual(sel.durations_ms, [100, 180]);
  await assert.rejects(run(), /EEXIST/);
});
