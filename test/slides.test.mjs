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
  const bad = parseOutline("accent: red\n\n## X\nchart: donut\n- A: -2\n\n## Y\n" + Array.from({ length: 9 }, (_, i) => `- p${i}`).join("\n"));
  for (const m of [/accent must be/, /chart: bar, hbar, line or pie/, /negative/, /needs a source/, /9 bullets/]) assert.ok(bad.problems.some((p) => m.test(p)), `${m}: ${bad.problems.join("; ")}`);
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

test("slides: pictures become declared assets; line charts say their axis; diagrams, transitions, 9:16 and stills", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "slides2-")); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x3366aa:s=320x200:d=1", "-frames:v", "1", path.join(d, "pic.jpg")]);
  fs.writeFileSync(path.join(d, "o.md"), "title: N\nseconds: 3\ntransition: wipe\nformat: 9:16\n\n## Pic\nimage: pic.jpg\ntransition: iris\n\n## Line\nchart: line\n- A: 12\n- B: 30\nunit: t\nsource: S, 2026\n\n## Flow\ndiagram: star\n- Hub\n- A\n- B\n");
  const o = parseOutline(fs.readFileSync(path.join(d, "o.md"), "utf8")); assert.deepEqual(o.problems, []); assert.deepEqual(o.slides.map((s) => s.kind), ["bullets", "chart", "diagram"]);
  const c = slideClips(o, slideTimes(o), { "pic.jpg": "img1" }); assert.equal(c[0].clip.layers.find((l) => l.type === "image").asset, "img1");
  assert.equal(c[1].clip.transition.type, "wipe"); assert.equal(c[1].clip.transition.direction, "left"); assert.ok(c[1].clip.layers.some((l) => l.type === "type-reveal" && /axis 12 to 30 t/.test(l.text)));
  assert.deepEqual(c[2].data.labels, ["Hub", "A", "B"]); assert.deepEqual(c[2].data.coords[0], { x: 0.5, y: 0.56 });
  const r = await buildDeck(path.join(d, "o.md"), path.join(d, "b")); const p = JSON.parse(fs.readFileSync(path.join(d, "b", "project.json"), "utf8")), spec = JSON.parse(fs.readFileSync(path.join(d, "b", "specs", "slides-1.json"), "utf8"));
  assert.equal(r.slides, 3); assert.deepEqual([p.width, p.height], [1080, 1920]); assert.equal(p.assets, "assets"); assert.ok(spec.assets.img1.sha256 && fs.existsSync(path.join(d, "b", "assets", "img1.png")));
  const m = await renderProject(path.join(d, "b", "project.json"), path.join(d, "deck.mp4"), { draft: true }); assert.equal(m.delivered, true);
  const pdf = (await import("../packages/kit/src/slides.mjs")).slidesPdf(path.join(d, "b"), path.join(d, "deck.pdf")); assert.equal(pdf.pages, 3); assert.deepEqual(pdf.size, [540, 960]);
  const head = fs.readFileSync(path.join(d, "deck.pdf")); assert.equal(head.toString("latin1", 0, 8), "%PDF-1.4"); assert.equal((head.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length, 3); assert.ok(head.toString("latin1").trimEnd().endsWith("%%EOF"));
  const stills = (await import("../packages/kit/src/slides.mjs")).slideStills(path.join(d, "b"), path.join(d, "deck.mp4"), path.join(d, "h")); assert.equal(stills.length, 3); assert.ok(stills.every((f) => fs.existsSync(f)));
  assert.ok(parseOutline("transition: spin\n\n## X\ndiagram: tree\n- a\n").problems.some((x) => /transition must be/.test(x)));
});

test("slides: code slides (gutter, highlight), pie slides and burned-in captions beside the data", async () => {
  const o = parseOutline("title: C\ncaptions: true\n\n## Code\n```\nfunction f() {\n\treturn 1;\n}\n```\nhighlight: 2\nnotes: It returns one.\n\n## Pie\nchart: pie\n- A: 60 *\n- B: 40\nsource: S, 2026\nnotes: A is most.\n");
  assert.deepEqual(o.problems, []); assert.deepEqual(o.slides.map((s) => s.kind), ["code", "chart"]); assert.deepEqual(o.slides[0].code, ["function f() {", "    return 1;", "}"]); assert.equal(o.slides[0].highlight, 2);
  const c = slideClips(o, slideTimes(o)), cb = c[0].clip.layers.find((l) => l.type === "code-block"), pie = c[1].clip.layers.find((l) => l.type === "pie"), cap = c[1].clip.layers.find((l) => l.type === "caption");
  assert.equal(cb.code, "function f() {\\n    return 1;\\n}"); assert.equal(cb.highlight, 1); assert.equal(pie.highlight, 0); assert.deepEqual(c[1].data.coords.map((p) => p.y), [60, 40]);
  assert.equal(cap.labelIndex, 2, "the caption reads past the pie's two labels"); assert.equal(c[0].clip.layers.find((l) => l.type === "caption").labelIndex, 0);
  assert.ok(parseOutline("## X\n```\nopen").problems.some((p) => /never closed/.test(p)));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "slides3-")); fs.writeFileSync(path.join(d, "o.md"), "title: C\ncaptions: true\n\n## Code\n```\nlet x = 1;\n```\nnotes: One line.\n\n## Pie\nchart: pie\n- A: 60 *\n- B: 40\nsource: S, 2026\nnotes: A is most.\n");
  fs.writeFileSync(path.join(d, "dialogue.json"), JSON.stringify({ duration: 8, segments: [{ t0: 0.5, t1: 2.5, text: "One line." }, { t0: 4.5, t1: 6.5, text: "A is most." }] }));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=200:duration=8", "-ar", "48000", "-ac", "2", path.join(d, "v.wav")]);
  if (getPrimitive("code-block") && getPrimitive("pie") && "labelIndex" in getPrimitive("caption").params) {
    await buildDeck(path.join(d, "o.md"), path.join(d, "b"), { audio: path.join(d, "v.wav"), dialogue: path.join(d, "dialogue.json") });
    const m = await renderProject(path.join(d, "b", "project.json"), path.join(d, "deck.mp4"), { draft: true }); assert.equal(m.delivered, true);
  } else await assert.rejects(buildDeck(path.join(d, "o.md"), path.join(d, "b"), { audio: path.join(d, "v.wav"), dialogue: path.join(d, "dialogue.json") }), /needs animspec 0.16.0/);
});

