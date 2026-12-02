import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { traceImage, moduleSource } from "../packages/kit/src/trace.mjs";
import { Pen } from "../packages/kit/src/pen.mjs";

test("trace: a picture becomes a pen drawing with regions, holes and inked contrast edges", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "trace-")), src = path.join(d, "in.png"), c = createCanvas(400, 240), g = c.getContext("2d");
  g.fillStyle = "#2a3a8a"; g.fillRect(0, 0, 400, 240); g.fillStyle = "#e8d070"; g.beginPath(); g.arc(200, 120, 80, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a3a8a"; g.beginPath(); g.arc(200, 120, 30, 0, Math.PI * 2); g.fill(); fs.writeFileSync(src, c.toBuffer("image/png"));   // a ring: a hole inside
  const data = await traceImage(src, { colours: 2, detail: 2, width: 800 });
  assert.equal(data.width, 800); assert.equal(data.height, 480); assert.ok(data.regions.length >= 3, `${data.regions.length} regions`);
  const ring = data.regions.find((r) => /^#e/.test(r.fill) || /^#d/.test(r.fill)); assert.ok(ring, JSON.stringify(data.colours)); assert.ok((ring.d.match(/M /g) ?? []).length >= 2, "the ring keeps its hole");
  assert.ok(data.regions.some((r) => r.ink), "a high-contrast edge is inked");
  const f = path.join(d, "t.mjs"); fs.writeFileSync(f, moduleSource(data, { name: "Ring" })); const m = await import(pathToFileURL(f).href);
  const p = new Pen(m.meta.width, m.meta.height); m.draw(p); const out = p.render({ progress: 1 }).getContext("2d").getImageData(400, 240, 1, 1).data;
  assert.ok(out[2] > out[0], "the hole shows the blue behind, not the ring's yellow");
});
