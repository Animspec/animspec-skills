import test from "node:test";
import { execFileSync } from "node:child_process";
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

test("trace --lineart: ink splits from paper at Otsu's cut, keeps thin lines, and the pen draws centre-line strokes gradually", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "trace-la-")), src = path.join(d, "ink.png"), c = createCanvas(600, 400), g = c.getContext("2d");
  g.fillStyle = "#fbfbf8"; g.fillRect(0, 0, 600, 400); g.strokeStyle = "#181818"; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(40, 40 + i * 60); g.bezierCurveTo(200, 10 + i * 60, 400, 90 + i * 60, 560, 40 + i * 60); g.stroke(); }
  g.beginPath(); g.moveTo(300, 20); g.lineTo(300, 380); g.stroke(); fs.writeFileSync(src, c.toBuffer("image/png"));   // one connected figure of thin lines
  const data = await traceImage(src, { detail: 3, width: 600, lineart: true });
  assert.equal(data.colours.length, 2); assert.ok(data.regions.some((r) => r.inkFill), "the lines become ink");
  const f = path.join(d, "la.mjs"); fs.writeFileSync(f, moduleSource(data, { name: "Lines" })); const m = await import(pathToFileURL(f).href), p = new Pen(m.meta.width, m.meta.height); m.draw(p);
  assert.ok(m.data.strokes.length >= 5, `centre-line strokes: ${m.data.strokes.length}`); assert.ok(p.ops.filter((o) => o.kind === "stroke").length >= 5, "the pen draws the lines as strokes"); assert.equal(m.meta.inkEnd, 0.85);
  const dark = (q) => { const im = p.render({ progress: q, paper: "#fbfbf8", inkEnd: 0.85 }).getContext("2d").getImageData(0, 0, m.meta.width, m.meta.height).data; let n = 0; for (let i = 0; i < im.length; i += 4) if (im[i] < 100) n++; return n; };
  const a = dark(0.15), b = dark(0.45), z = dark(1); assert.ok(a > 0 && a < b && b < z, `${a} < ${b} < ${z}`);
});

import { rigImage, pose, motion, deformPath, weights, analyze, markRigid } from "../packages/kit/src/autorig.mjs";
test("autorig: bones come from the shape itself; more levels mean more joints; points bend with their own limb", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "rig-")), src = path.join(d, "x.png"), c = createCanvas(600, 600), g = c.getContext("2d");
  g.fillStyle = "#f7f3e8"; g.fillRect(0, 0, 600, 600); g.strokeStyle = "#c8783c"; g.lineCap = "round"; g.lineWidth = 70;   // a plus sign: four limbs from a centre
  g.beginPath(); g.moveTo(300, 60); g.lineTo(300, 540); g.moveTo(60, 300); g.lineTo(540, 300); g.stroke(); fs.writeFileSync(src, c.toBuffer("image/png"));
  const data = await traceImage(src, { colours: 2, detail: 2, width: 600 }), f = path.join(d, "x.mjs"); fs.writeFileSync(f, moduleSource(data)); const mod = await import(pathToFileURL(f).href);
  const r1 = await rigImage(src, mod, { level: 1, work: 200 }), r3 = await rigImage(src, mod, { level: 3, work: 200 });
  const limbs = (r) => new Set(r.bones.filter((b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) > 40).map((b) => b.chain)).size;
  assert.ok(limbs(r1) >= 4, `${limbs(r1)} limbs`); assert.ok(r3.bones.length > r1.bones.length, `${r3.bones.length} > ${r1.bones.length}`);
  assert.ok(Math.hypot(r1.root[0] - 300, r1.root[1] - 300) < 30, `root at the centre: ${r1.root}`); assert.ok(r1.map?.rle);
  const tip = [300, 80], w = weights(r1, tip); assert.ok(w.every(([b]) => b >= 0), "a tip belongs to a limb, not the root");
  const P = pose(r1, motion(r1, 0.5, { beats: 2 }).angles), moved = deformPath("M 300 80 L 300 300", r1, P).split(" ").map(Number);
  const an = await analyze(src); assert.equal(an.mode.use, "trace", JSON.stringify(an.mode)); assert.ok(an.fidelity.retention >= 0.6); assert.ok(an.figure && an.figure.limbs.length >= 4);
  assert.ok(Math.hypot(moved[1] - 300, moved[2] - 80) > 5, "the tip moves"); assert.ok(Math.hypot(moved[4] - 300, moved[5] - 300) < 8, "the centre stays (near the root)");
});

import { newStory, promptFor, fixesFrom } from "../packages/kit/src/story.mjs";
test("story: one character bible across scene prompts; refusals refine the prompt; existing characters are refused", () => {
  const s = newStory({ idea: "A fox knight guards a lighthouse", character: "a small red fox knight with a long green scarf", scenes: ["standing guard", "waving at a ship"], style: "flat" });
  assert.deepEqual(s.scenes.map((x) => [x.method, x.status]), [["character", "to build"], ["character", "to build"]]);   // simple actions route to our own skills first
  const p1 = promptFor(s, 1), p2 = promptFor(s, 2);
  for (const p of [p1, p2]) { assert.match(p, /long green scarf/); assert.match(p, /bold, clean, dark outlines/); assert.match(p, /not in the style of any named artist/); }
  assert.doesNotMatch(p1, /exactly the same as in the earlier pictures/); assert.match(p2, /exactly the same as in the earlier pictures/);
  s.scenes[0].tries.push({ fixes: fixesFrom({ fidelity: { retention: 0.3 }, figure: null, flashRisk: true }) });
  assert.match(promptFor(s, 1), /from the last attempt: use only flat colours.*plain, empty, light background.*no glow/);
  assert.throws(() => newStory({ idea: "Pikachu at the beach", character: "x", scenes: ["y"] }), /existing character/);
  assert.throws(() => newStory({ idea: "x", character: "y", scenes: [] }), /at least one/);
});

import { route } from "../packages/kit/src/story.mjs";
test("story routes each scene to the skill that can make it; without an image generator nothing needs a picture", () => {
  assert.equal(route("an 8-bit title card").method, "pixel");
  assert.equal(route("a map of the ship's route").method, "diagram");
  assert.equal(route("a crowd cheers").method, "stickman");
  assert.equal(route("the fox waves hello").method, "character");
  assert.equal(route("a detailed stone lighthouse on a cliff").method, "trace");
  const np = route("a detailed stone lighthouse on a cliff", { pictures: false }); assert.equal(np.method, "character"); assert.ok(!np.alternatives.includes("trace"));
  const s = newStory({ idea: "x", character: "a fox", scenes: ["the fox waves", "a detailed castle"], pictures: false }); assert.deepEqual(s.scenes.map((x) => [x.method, x.status]), [["character", "to build"], ["character", "to build"]]);
});

import { addFeedback } from "../packages/kit/src/story.mjs";
test("story feedback is sized: small and medium reopen the scene, large is recorded as a capability gap", () => {
  const s = newStory({ idea: "x", character: "a fox", scenes: ["the fox waves", "the fox bows"] }); s.scenes.forEach((x) => (x.status = "done"));
  assert.equal(addFeedback(s, 1, "slower wave", "small").status, "open"); assert.equal(s.scenes[0].status, "revising"); assert.equal(s.scenes[1].status, "done");
  assert.equal(addFeedback(s, "all", "the fox should walk across", "large").status, "gap"); assert.equal(s.scenes[1].status, "done");
  addFeedback(s, "all", "a warmer palette", "medium"); assert.deepEqual(s.scenes.map((x) => x.status), ["revising", "revising"]);
  assert.throws(() => addFeedback(s, 9, "x", "small"), /no scene/); assert.throws(() => addFeedback(s, 1, "x", "huge"), /size/);
});

import { tonesOf } from "../packages/kit/src/trace.mjs";
test("trace --silhouette: brightness in 2-3 tones on a mood palette, refused when the tones don't separate", async () => {
  assert.deepEqual(tonesOf(Float32Array.from([...Array(500).fill(20), ...Array(500).fill(230)]), 2).cuts.length, 1);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "sil-")), ok = path.join(d, "ok.png"), flat = path.join(d, "flat.png");
  let c = createCanvas(400, 300), g = c.getContext("2d"); g.fillStyle = "#e8e4da"; g.fillRect(0, 0, 400, 300); g.fillStyle = "#1a2030"; g.fillRect(150, 60, 100, 240); g.fillStyle = "#6a7488"; g.fillRect(0, 220, 400, 80); fs.writeFileSync(ok, c.toBuffer("image/png"));
  const data = await traceImage(ok, { detail: 2, width: 400, silhouette: "night" }); assert.equal(data.silhouette, true); assert.deepEqual(data.colours, ["#0b1020", "#2e3a52", "#d8d2c2"]); assert.ok(data.separation >= 0.75);
  c = createCanvas(400, 300); g = c.getContext("2d"); for (let x = 0; x < 400; x++) { g.fillStyle = `rgb(${100 + (x % 7)},${100 + (x % 5)},${100 + (x % 3)})`; g.fillRect(x, 0, 1, 300); } fs.writeFileSync(flat, c.toBuffer("image/png"));
  await assert.rejects(traceImage(flat, { detail: 2, width: 400, silhouette: "night" }), /tones separate only/);
});

test("autorig: a held straight bar becomes one rigid bone that never bends; a fringed edge merges its joint clusters", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "rigid-")), src = path.join(d, "x.png"), c = createCanvas(600, 600), g = c.getContext("2d");
  g.fillStyle = "#f7f3e8"; g.fillRect(0, 0, 600, 600); g.fillStyle = g.strokeStyle = "#3c5a8a"; g.lineCap = "round";
  g.beginPath(); g.ellipse(200, 330, 80, 130, 0, 0, 7); g.fill();                                   // a body
  g.lineWidth = 40; g.beginPath(); g.moveTo(250, 280); g.lineTo(330, 230); g.stroke();             // an arm
  g.lineWidth = 12; g.beginPath(); g.moveTo(330, 230); g.lineTo(560, 70); g.stroke();              // the blade it holds
  fs.writeFileSync(src, c.toBuffer("image/png"));
  const data = await traceImage(src, { colours: 2, detail: 2, width: 600 }), f = path.join(d, "x.mjs"); fs.writeFileSync(f, moduleSource(data)); const mod = await import(pathToFileURL(f).href);
  const r = await rigImage(src, mod, { level: 3, work: 300 }), bar = r.bones.filter((b) => b.rigid);
  assert.equal(r.rigid, 1, JSON.stringify(r.bones.map((b) => [b.a, b.b, b.rigid ?? false]))); assert.equal(bar.length, 1);
  assert.ok(Math.hypot(bar[0].b[0] - 550, bar[0].b[1] - 77) < 40, `the bar's tip: ${bar[0].b}`);
  const bi = r.bones.indexOf(bar[0]); assert.equal(motion(r, 0.7).angles[bi], 0);
  const P = pose(r, motion(r, 0.7, { swing: 1 }).angles), pts = [0.3, 0.55, 0.8].map((t) => [330 + 230 * t, 230 - 160 * t]);
  const moved = deformPath(`M ${pts.map((p) => p.join(" ")).join(" L ")}`, r, P).split(" ").filter((t) => !/[A-Z]/.test(t)).map(Number);
  const [a, b2, c2] = [0, 2, 4].map((i) => [moved[i], moved[i + 1]]), cross = (b2[0] - a[0]) * (c2[1] - a[1]) - (b2[1] - a[1]) * (c2[0] - a[0]);
  assert.ok(Math.abs(cross) / Math.hypot(c2[0] - a[0], c2[1] - a[1]) < 1.5, "points along the bar stay on a straight line when posed");
  // a fringed blob: many little spikes on its edge; the bones keep no cluster of joints closer than the limb is thick
  const c3 = createCanvas(600, 600), g3 = c3.getContext("2d"), src3 = path.join(d, "fringe.png"); g3.fillStyle = "#f7f3e8"; g3.fillRect(0, 0, 600, 600); g3.fillStyle = "#6a4a2a";
  g3.beginPath(); for (let i = 0; i <= 96; i++) { const an = (i / 96) * Math.PI * 2, rr = 170 + (i % 2 ? 16 : 0); g3.lineTo(300 + Math.cos(an) * rr, 300 + Math.sin(an) * rr); } g3.fill(); fs.writeFileSync(src3, c3.toBuffer("image/png"));
  const d3 = await traceImage(src3, { colours: 2, detail: 2, width: 600 }), f3 = path.join(d, "f.mjs"); fs.writeFileSync(f3, moduleSource(d3)); const m3 = await import(pathToFileURL(f3).href);
  const r3 = await rigImage(src3, m3, { level: 3, work: 300 }); assert.ok(r3.bones.length <= 6, `${r3.bones.length} bones on a round blob`); assert.equal(r3.rigid, 0);
});

test("autorig rigid: pointing at the grip marks every bone growing out of it, so a forked prop stays one piece", () => {
  // root -> arm -> hand joint at (100, 0); from the hand two edges of a wide blade fork out; the other arm is left alone
  const B = (a, b, parent) => ({ a, b, parent, depth: 0, chain: 0 }), rig = { root: [0, 0], thick: 10, bones: [
    B([0, 0], [100, 0], -1), B([100, 0], [160, -10], 0), B([160, -10], [220, -30], 1), B([100, 0], [160, 10], 0), B([160, 10], [220, -10], 3), B([0, 0], [-90, 0], -1)] };
  const m = markRigid(rig, [102, 3]);
  assert.deepEqual(m.joint, [100, 0]); assert.equal(m.marked, 4); assert.deepEqual(rig.bones.map((b) => !!b.rigid), [false, true, true, true, true, false]);
  assert.ok(motion(rig, 0.6).angles.slice(1, 5).every((a) => a === 0));
  assert.throws(() => markRigid({ root: [0, 0], bones: [B([0, 0], [10, 0], -1)] }, [0, 0]), /root/);
});


import { packTrace } from "../packages/kit/src/autorig.mjs";
import { filmStory, TRANSITIONS } from "../packages/kit/src/story.mjs";
test("trace pack: still, draw-on and an alive loop of whole beats, cells in the picture's shape", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tpack-")), src = path.join(d, "x.png"), c = createCanvas(600, 400), g = c.getContext("2d");
  g.fillStyle = "#f7f3e8"; g.fillRect(0, 0, 600, 400); g.strokeStyle = "#c8783c"; g.lineCap = "round"; g.lineWidth = 60; g.beginPath(); g.moveTo(300, 60); g.lineTo(300, 340); g.moveTo(120, 200); g.lineTo(480, 200); g.stroke(); fs.writeFileSync(src, c.toBuffer("image/png"));
  const data = await traceImage(src, { colours: 2, detail: 2, width: 600 }), f = path.join(d, "x.mjs"); fs.writeFileSync(f, moduleSource(data)); const mod = await import(pathToFileURL(f).href);
  const rig = await rigImage(src, mod, { level: 2, work: 200 }), p = await packTrace(mod, rig, path.join(d, "pack"), { name: "Plus", size: 300, bpm: 120, beats: 2 });
  assert.deepEqual(Object.keys(p.parts), ["plus-still", "plus-drawon", "plus-alive"]); assert.equal(p.parts["plus-alive"].cellWidth, 300); assert.ok(Math.abs(p.parts["plus-alive"].cellHeight - 200) <= 2, "the picture's shape");
  assert.equal(p.parts["plus-alive"].cols * (p.parts["plus-alive"].rows ?? 1), 12); assert.equal(p.parts["plus-alive"].fps, 12); assert.deepEqual(p.design.beatFrames, [0, 6]); assert.equal(p.parts["plus-drawon"].cols, 8);
});

test("story film: transitions (never to white), sound under the picture, named only after the flash check", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "sfilm-")), mk = (n, col) => execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${col}:s=320x180:d=2:r=30`, "-pix_fmt", "yuv420p", path.join(d, n)]);
  mk("a.mp4", "0x2e3a52"); mk("b.mp4", "0x4a5a72"); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=5", path.join(d, "s.wav")]);
  fs.writeFileSync(path.join(d, "story.json"), JSON.stringify({ idea: "x", scenes: [{ id: 1, status: "done", video: "a.mp4" }, { id: 2, status: "done", video: "b.mp4" }] }));
  await assert.rejects(filmStory(path.join(d, "story.json"), path.join(d, "film.mp4")), /no storyboard/, "the film is a final: preproduction first");
  fs.writeFileSync(path.join(d, "bible.md"), "## Fox\n\nwho: a lighthouse keeper\nsilhouette: round ears, long scarf\ncolour: red\nstyle: flat cartoon\nvoice: kokoro af_heart 0.95\nnever: no weapons\n\n## The user's answer\n\n> yes, that's her\n");
  fs.writeFileSync(path.join(d, "storyboard.md"), "| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n| 1 | 2s | the lighthouse | Fox | wind | trace |\n| 2 | 2s | she waves | Fox | - | character |\n\n## The user's answer\n\n> go\n");
  const st = JSON.parse(fs.readFileSync(path.join(d, "story.json"), "utf8")); st.storyboard = "storyboard.md";
  fs.writeFileSync(path.join(d, "story.json"), JSON.stringify(st)); await assert.rejects(filmStory(path.join(d, "story.json"), path.join(d, "film.mp4")), /needs a character bible/);
  st.bible = "bible.md"; fs.writeFileSync(path.join(d, "story.json"), JSON.stringify(st));
  const r = await filmStory(path.join(d, "story.json"), path.join(d, "film.mp4"), { cuts: { 2: "wipeleft" }, audio: path.join(d, "s.wav") });
  assert.equal(r.pass, true); assert.deepEqual(r.transitions, ["wipeleft"]); assert.ok(Math.abs(r.seconds - 3.4) < 0.01); assert.ok(Number.isFinite(r.loudness.lufs)); assert.ok(fs.existsSync(path.join(d, "film.mp4")));
  assert.ok(!TRANSITIONS.includes("fadewhite")); await assert.rejects(filmStory(path.join(d, "story.json"), path.join(d, "x.mp4"), { transition: "fadewhite" }), /transition "fadewhite"/);
});
