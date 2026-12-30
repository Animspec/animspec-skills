#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Prepare an aligned, transparent PNG grid for rehearsal and optional Forge export.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
const int = (n, max) => Number.isInteger(n) && n > 0 && n <= max;
function pair(p, w, h, label) {
  if (
    !Array.isArray(p) ||
    p.length !== 2 ||
    !p.every(Number.isFinite) ||
    p[0] < 0 ||
    p[1] < 0 ||
    p[0] > w ||
    p[1] > h
  )
    throw Error("Invalid " + label);
}
export async function preparePoses(file, dest) {
  const p = JSON.parse(readFileSync(file, "utf8"));
  const {
    columns,
    rows,
    width,
    height,
    pivot,
    frames,
    scale = 1,
    alpha = 96,
    loop = false,
    events = [],
  } = p;
  if (
    !int(columns, 128) ||
    !int(rows, 128) ||
    !int(width, 2048) ||
    !int(height, 2048) ||
    !Array.isArray(frames) ||
    !int(frames.length, 256) ||
    width * height * frames.length > 16000000 ||
    !(Number.isFinite(scale) && scale > 0 && scale <= 16) ||
    !int(alpha, 255) ||
    typeof loop !== "boolean"
  )
    throw Error("Invalid pose grid, scale or frame count");
  pair(pivot, width, height, "pivot");
  const sheet = await loadImage(readFileSync(resolve(dirname(file), p.sheet)));
  const cw = sheet.width / columns,
    ch = sheet.height / rows;
  if (cw < 1 || ch < 1) throw Error("Empty source cells");
  const poses = frames.map(({ cell, hold, anchor, pins = {} }, i) => {
    if (
      !Number.isInteger(cell) ||
      cell < 0 ||
      cell >= columns * rows ||
      !int(hold, 60000)
    )
      throw Error("Invalid cell or hold at pose " + i);
    const x = Math.round((cell % columns) * cw),
      y = Math.round(Math.floor(cell / columns) * ch);
    const w = Math.round(((cell % columns) + 1) * cw) - x,
      h = Math.round((Math.floor(cell / columns) + 1) * ch) - y;
    pair(anchor, w, h, "anchor at pose " + i);
    const g = createCanvas(w, h).getContext("2d");
    g.drawImage(sheet, x, y, w, h, 0, 0, w, h);
    const pixels = g.getImageData(0, 0, w, h);
    let l = w,
      r = -1,
      t = h,
      b = -1;
    for (let j = 0; j < w * h; j++) {
      if (pixels.data[j * 4 + 3] < alpha) {
        pixels.data[j * 4 + 3] = 0;
        continue;
      }
      const u = j % w,
        v = Math.floor(j / w);
      l = Math.min(l, u);
      r = Math.max(r, u);
      t = Math.min(t, v);
      b = Math.max(b, v);
    }
    if (r < 0) throw Error("Empty pose " + i);
    const project = ([u, v]) => [
      pivot[0] + (u - anchor[0]) * scale,
      pivot[1] + (v - anchor[1]) * scale,
    ];
    const min = project([l, t]),
      max = project([r + 1, b + 1]);
    pair(min, width, height, "bounds (cropped pose " + i + ")");
    pair(max, width, height, "bounds (cropped pose " + i + ")");
    const marks = Object.fromEntries(
      Object.entries(pins).map(([key, xy]) => {
        pair(xy, w, h, "pin " + key);
        const at = project(xy);
        pair(at, width, height, "projected pin " + key);
        return [key, at];
      }),
    );
    g.putImageData(pixels, 0, 0);
    const out = createCanvas(width, height).getContext("2d");
    out.imageSmoothingQuality = "high";
    out.drawImage(g.canvas, ...project([0, 0]), w * scale, h * scale);
    const png = out.canvas.toBuffer("image/png");
    return {
      png,
      cell,
      hold,
      pins: marks,
      bounds: [...min, ...max],
      touchesEdge: l === 0 || t === 0 || r === w - 1 || b === h - 1,
    };
  });
  const duration = poses.reduce((n, f) => n + f.hold, 0);
  if (
    !Array.isArray(events) ||
    events.some(
      (e) =>
        !/^custom:[a-zA-Z][\w-]*$/.test(e.name) ||
        !Number.isInteger(e.atMs) ||
        e.atMs < 0 ||
        e.atMs >= duration,
    )
  )
    throw Error("Use named custom: events inside the clip");
  const selection = {
    schema: "forge-frame-selection/v2",
    start: 0,
    endExclusive: poses.length,
    sourceIndices: poses.map((_, i) => i),
    sourceHashes: poses.map(({ png }) =>
      createHash("sha256").update(png).digest("hex"),
    ),
    durations_ms: poses.map((f) => f.hold),
    loopPolicy: loop ? "cycle" : "oneshot",
    events,
  };
  const report = {
    width,
    height,
    pivot,
    duration,
    events,
    frames: poses.map(({ png, ...rest }) => rest),
    review: "needs-visual-review",
  };
  const cols = Math.min(poses.length, Math.ceil(Math.sqrt(poses.length)));
  const view = createCanvas(
    cols * width,
    Math.ceil(poses.length / cols) * height,
  ).getContext("2d");
  mkdirSync(dest);
  mkdirSync(join(dest, "clean"));
  for (const [i, pose] of poses.entries()) {
    writeFileSync(
      join(dest, "clean", "clean_" + String(i).padStart(3, "0") + ".png"),
      pose.png,
    );
    view.save();
    view.translate((i % cols) * width, Math.floor(i / cols) * height);
    view.fillStyle = pose.touchesEdge ? "#501542" : "#15192b";
    view.fillRect(0, 0, width, height);
    view.drawImage(await loadImage(pose.png), 0, 0);
    view.fillStyle = "#67f4ff";
    view.fillRect(0, pivot[1] - 1, width, 1);
    for (const [u, v] of [pivot, ...Object.values(pose.pins)])
      view.fillRect(u - 2, v - 2, 4, 4);
    view.restore();
  }
  writeFileSync(join(dest, "review.png"), view.canvas.toBuffer("image/png"));
  for (const [name, data] of Object.entries({ selection, report }))
    writeFileSync(
      join(dest, name + ".json"),
      JSON.stringify(data, null, 2) + "\n",
    );
  return report;
}
export function poseAt(report, ms) {
  if (!Number.isFinite(ms) || ms < 0) throw Error("Invalid sample time");
  for (const frame of report.frames) {
    if (ms < frame.hold) return frame;
    ms -= frame.hold;
  }
  return report.frames.at(-1);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv.length !== 4)
    throw Error("Usage: node poses.mjs plan.json NEW_DIRECTORY");
  const r = await preparePoses(process.argv[2], process.argv[3]);
  console.log(
    r.frames.length,
    "poses,",
    r.duration,
    "ms, source anchor",
    r.pivot.join(","),
    "review edge contacts:",
    r.frames.flatMap((f, i) => (f.touchesEdge ? [i] : [])),
  );
}
