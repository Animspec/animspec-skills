import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { getPrimitive } from "animspec";
import { parseOutline, toDialogue, slideTimes, slideClips, buildDeck } from "../packages/kit/src/slides.mjs";
import { renderProject } from "../packages/kit/src/render.mjs";

const OUT = `title: T
accent: #f59e0b
seconds: 5
voice: kokoro af_heart

# Big Title
kicker: SMALL
> sub line

## Points
- one
- two
notes: Two points
that run on.

## Bars
chart: bar
- A: 10
- B: 30 *
unit: t
source: A table, 2026

## Number
stat: 94% | on time
`;
test("slides: an outline reads into kinds, data and notes; problems are named", () => {
  const o = parseOutline(OUT); assert.deepEqual(o.problems, []); assert.deepEqual(o.slides.map((s) => s.kind), ["title", "bullets", "chart", "stat"]);
  assert.equal(o.slides[0].subtitle, "sub line"); assert.equal(o.slides[0].kicker, "SMALL"); assert.deepEqual(o.slides[1].items, ["one", "two"]); assert.equal(o.slides[1].notes, "Two points that run on.");
  assert.deepEqual(o.slides[2].rows.map((r) => [r.label, r.value, r.hi]), [["A", "10", false], ["B", "30", true]]); assert.equal(o.slides[3].stat, "94%"); assert.equal(o.slides[3].caption, "on time");
  const bad = parseOutline("accent: red\n\n## X\nchart: pie\n- A: -2\n\n## Y\n" + Array.from({ length: 9 }, (_, i) => `- p${i}`).join("\n"));
  for (const m of [/accent must be/, /chart: bar or hbar/, /negative/, /needs a source/, /9 bullets/]) assert.ok(bad.problems.some((p) => m.test(p)), `${m}: ${bad.problems.join("; ")}`);
});

test("slides: narration lines map to slides; unnarrated decks use seconds; data rides in each slide's labels", () => {
  const o = parseOutline(OUT), d = toDialogue(o); assert.ok(/speaker narrator: kokoro af_heart/.test(d)); assert.equal((d.match(/^NARRATOR:/gm) ?? []).length, 1); assert.equal((d.match(/^\(pause/gm) ?? []).length, 3);
  assert.deepEqual(slideTimes(o), [[0, 4], [4, 9], [9, 14], [14, 19]]);
  const t = slideTimes(o, { duration: 20, segments: [{ t0: 5, t1: 8 }] }); assert.equal(t[0][0], 0); assert.ok(Math.abs(t[0][1] - 4.8) < 1e-9, "the title ends just before the narrated slide"); assert.ok(Math.abs(t[1][1] - 8.5) < 1e-9); assert.equal(t.at(-1)[1], 20);
  assert.throws(() => slideTimes(o, { duration: 9, segments: [] }), /0 lines but 1 slides have notes/);
  const c = slideClips(o, slideTimes(o)); assert.equal(c[0].clip.layers[0].type, "chapter-card"); assert.equal(c[1].clip.layers.find((l) => l.type === "bullet-list").items, "one|two");
  assert.deepEqual(c[2].data.labels, ["A  10 t", "B  30 t"]); assert.deepEqual(c[2].data.coords.map((p) => p.y), [10 / 30, 1]); assert.equal(c[2].clip.layers.find((l) => l.type === "data-bars").highlight, 1);
  assert.deepEqual(c[3].data.labels, ["94%", "on time"]); assert.ok(c[1].clip.transition && !c[0].clip.transition);
});

test("slides build: a deck renders through render.mjs, flash-checked; bullets need the bullet-list primitive", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "slides-")); fs.writeFileSync(path.join(d, "o.md"), OUT.replace(/## Points[\s\S]*?(?=## Bars)/, ""));
  const r = await buildDeck(path.join(d, "o.md"), path.join(d, "b")); assert.equal(r.slides, 3); assert.equal(r.seconds, 14);
  const m = await renderProject(path.join(d, "b", "project.json"), path.join(d, "deck.mp4"), { draft: true }); assert.equal(m.delivered, true); assert.equal(m.frames, 420);
  fs.writeFileSync(path.join(d, "full.md"), OUT);
  if (getPrimitive("bullet-list")) { const r2 = await buildDeck(path.join(d, "full.md"), path.join(d, "b2")); assert.equal(r2.slides, 4); }
  else await assert.rejects(buildDeck(path.join(d, "full.md"), path.join(d, "b2")), /bullet-list needs animspec 0.15.0/);
});
