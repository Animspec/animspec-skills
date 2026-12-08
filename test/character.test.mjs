import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas"; import { drawSpec, validateAnimSpec } from "animspec";
import { drawCharacter } from "../packages/kit/src/character.mjs";
import { readPack, useParts, partLayer } from "../packages/kit/src/pack.mjs";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "char-")); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const EX = path.resolve("skills/animspec-character/examples");
test("cartoon packs: every era example builds a cutout, a draw-on and a card; a rig adds each move and its singing copy", async () => {
  for (const [n, k] of [["whistle", "whist"], ["fenwick", "fenwi"], ["dot", "dot"], ["pip", "pip"]]) {
    const p = readPack((await drawCharacter(path.join(EX, `${n}.mjs`), path.join(tmp, n), { size: 256, bpm: 120 }), path.join(tmp, n)));
    const moves = ({ whistle: ["hop", "kick", "pop"], fenwick: ["talk", "point"] }[n] ?? []).flatMap((m) => [`${k}-${m}`, `${k}-${m}-s`]);
    assert.deepEqual(Object.keys(p.parts), [`${k}-still`, ...moves, `${k}-drawon`, `${k}-card`], n);
    const still = await loadImage(path.join(p.dir, `${k}-still.png`)), c = createCanvas(256, 256), g = c.getContext("2d"); g.drawImage(still, 0, 0);
    assert.equal(g.getImageData(2, 2, 1, 1).data[3], 0, `${n}: the cutout is transparent at the corner`); assert.ok(g.getImageData(128, 128, 1, 1).data[3] > 0, `${n}: the cutout has the character`);
  }
});
test("rig: a move lasts its beats at the tempo, moves, repeats exactly, and needs a tempo", async () => {
  const p = readPack(path.join(tmp, "whistle")), hop = p.parts["whist-hop"]; assert.equal(hop.count ?? hop.cols * (hop.rows ?? 1), 12); assert.ok(Math.abs(12 / hop.fps - 1) < 1e-6, "2 beats at 120 BPM is 1 s");
  const img = await loadImage(path.join(p.dir, "whist-hop.png")), c = createCanvas(img.width, img.height), g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const cell = (i) => Buffer.from(g.getImageData((i % hop.cols) * 256, Math.floor(i / hop.cols) * 256, 256, 256).data).toString("base64"); assert.notEqual(cell(0), cell(3));
  await drawCharacter(path.join(EX, "whistle.mjs"), path.join(tmp, "whistle2"), { size: 256, bpm: 120 }); assert.equal(readPack(path.join(tmp, "whistle2")).parts["whist-hop"].sha256, hop.sha256);
  await assert.rejects(drawCharacter(path.join(EX, "whistle.mjs"), path.join(tmp, "w3")), /--bpm/);
  const bad = path.join(tmp, "bad.mjs"); fs.writeFileSync(bad, 'export const meta = { name: "X", era: "anime" }; export function draw() {}');
  await assert.rejects(drawCharacter(bad, path.join(tmp, "bad")), /era must be/);
});
test("animation: keys ease, controls carry between keys, overlap lags, and a loop wraps", async () => {
  const { sample, timing } = await import("../packages/kit/src/animate.mjs"), mv = { beats: 2, overlap: { arm: 0.5 }, keys: [{ at: 0, c: { y: 0, arm: 0 } }, { at: 1, c: { y: 10, arm: 10 } }] }, d = { y: 0, arm: 0, z: 5 };
  assert.equal(sample(mv, d, 0).y, 0); assert.equal(sample(mv, d, 1).y, 10); assert.equal(sample(mv, d, 0.5).y, 5); assert.ok(sample(mv, d, 0.25).y < 2.5, "eased: slow out");
  assert.equal(sample(mv, d, 1.5).y, 5, "wraps back toward the first key"); assert.equal(sample(mv, d, 1).arm, 5, "overlap: the arm is half a beat behind"); assert.equal(sample(mv, d, 0.7).z, 5);
  assert.deepEqual(timing(mv, 60, 12), { n: 24, fps: 12, secs: 2, beatFrames: [0, 12] });
});
test("pen groups transform their drawing; visemes follow the words", async () => {
  const { Pen, matrixOf, apply } = await import("../packages/kit/src/pen.mjs"), m = matrixOf({ origin: [10, 10], scale: [2, 0.5], translate: [5, 0] });
  assert.deepEqual(apply(m, [10, 10]), [15, 10]); assert.deepEqual(apply(m, [20, 20]), [35, 15]);
  const p = new Pen(100, 100); let at; p.group({ translate: [40, 0] }, () => { at = p.point(10, 10); p.fill("M 0 0 L 20 0 L 20 20 L 0 20 Z", "#000000"); });
  assert.deepEqual(at, [50, 10]); const g = p.render({ recipe: { paper: null } }).getContext("2d"); assert.equal(g.getImageData(50, 10, 1, 1).data[3], 255); assert.equal(g.getImageData(10, 10, 1, 1).data[3], 0);
  const { visemeAt } = await import("../packages/kit/src/track.mjs"), w = [{ t0: 1, t1: 2, text: "go" }, { t0: 2, t1: 2.5, text: "sky" }, { t0: 3, t1: 3.4, text: "hmm" }];
  assert.equal(visemeAt(w, 0.5), 0); assert.equal(visemeAt(w, 1.5), 13); assert.equal(visemeAt(w, 1.95), 0, "closes at the end of a word"); assert.equal(visemeAt(w, 2.2), 12); assert.equal(visemeAt(w, 3.1), 4); assert.equal(visemeAt(w, 2.7), 0);
});
test("cartoon in animspec: a move's grid sheet plays through partLayer and draws the character", async () => {
  const p = readPack(path.join(tmp, "whistle")), assets = useParts(p, ["whist-hop"]), dims = { width: 640, height: 360 }, img = { "whist-hop": await loadImage(path.join(p.dir, "whist-hop.png")) };
  const layer = partLayer(p, "whist-hop", { x: 0.5, y: 0.5, height: 0.9, play: true, dims }); assert.equal(layer.sheetRows, p.parts["whist-hop"].rows ?? 1);
  const v = validateAnimSpec({ background: "black", assets, layers: [layer] }); assert.deepEqual(v.errors, []); assert.deepEqual(v.dropped, []);
  const c = createCanvas(640, 360), z = new Float64Array(64); drawSpec(c.getContext("2d"), dims, { index: 3, t: 0.25, values: z, spectrum: z, amplitude: 0, energy: 0 }, v.spec, { creative: true, seed: 1, assets: img });
  const d = c.getContext("2d").getImageData(0, 0, 640, 360).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++; assert.ok(lit > 640 * 360 * 0.05, `lit ${lit}`);
});
test("a changed file is refused", async () => { const d = path.join(tmp, "pip3"); await drawCharacter(path.join(EX, "pip.mjs"), d, { size: 128 }); fs.appendFileSync(path.join(d, "pip-card.png"), "x"); assert.throws(() => readPack(d), /changed/); });
test("in animspec: a part lands centred where asked, at the height asked, and a flip mirrors it", async () => {
  const p = readPack(path.join(tmp, "pip")), assets = useParts(p, ["pip-still"]), dims = { width: 640, height: 360 }, img = { "pip-still": await loadImage(path.join(p.dir, "pip-still.png")) };
  const draw = (o) => { const v = validateAnimSpec({ background: "black", assets, layers: [partLayer(p, "pip-still", { x: 0.3, y: 0.5, height: 0.8, dims, ...o })] }); assert.deepEqual(v.errors, []);
    const c = createCanvas(640, 360), z = new Float64Array(64); drawSpec(c.getContext("2d"), dims, { index: 0, t: 0, values: z, spectrum: z, amplitude: 0, energy: 0 }, v.spec, { creative: true, seed: 1, assets: img }); return c.getContext("2d").getImageData(0, 0, 640, 360).data; };
  const box = (d) => { let x0 = 640, x1 = 0, y0 = 360, y1 = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 30) { const x = (i / 4) % 640, y = Math.floor(i / 4 / 640); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; };
  const b = box(draw({})); assert.ok(b.y1 - b.y0 <= 0.8 * 360 && b.y1 - b.y0 > 0.4 * 360, `height ${b.y1 - b.y0}`); assert.ok(Math.abs((b.y0 + b.y1) / 2 - 180) < 40, "centred on y"); assert.ok(Math.abs((b.x0 + b.x1) / 2 - 192) < 40, "centred on x");
  const f = box(draw({ flip: true })); assert.ok(Math.abs((b.x0 + b.x1) / 2 - (f.x0 + f.x1) / 2) < 20, "flip stays in place");
});

test("rig timing: every whole beat lands on a drawing (4 beats at 100 BPM: 28 drawings, beats on 0, 7, 14, 21)", async () => {
  const { timing } = await import("../packages/kit/src/animate.mjs"), t = timing({ beats: 4, keys: [] }, 100, 12);
  assert.equal(t.n, 28); assert.deepEqual(t.beatFrames, [0, 7, 14, 21]); assert.ok(Math.abs(t.n / t.fps - 2.4) < 1e-9, "still lasts exactly its beats");
  for (const bpm of [60, 71, 100, 128, 174]) for (const beats of [1, 2, 3, 4]) { const u = timing({ beats, keys: [] }, bpm, 12); assert.equal(u.beatFrames.length, beats, `${beats} beats at ${bpm}`); }
});

test("rig angles: listed angle controls take the short way round; unlisted long jumps are reported", async () => {
  const { sample, angleJumps } = await import("../packages/kit/src/animate.mjs"), mv = { beats: 2, linear: ["armL"], keys: [{ at: 0, c: { armL: -165 } }, { at: 1, c: { armL: 120 } }] };
  const mid = sample(mv, { armL: 0 }, 0.5, { angles: ["armL"] }).armL, plain = sample(mv, { armL: 0 }, 0.5).armL;
  assert.ok(Math.abs((((mid % 360) + 360) % 360) - 157.5) < 1e-6, `short way: ${mid}`); assert.ok(Math.abs(plain - -22.5) < 1e-6, "unlisted: plain numbers, through 0");
  const j = angleJumps({ ring: mv }); assert.equal(j.length, 2); assert.deepEqual([j[0].control, j[0].from, j[0].to], ["armL", -165, 120]); assert.equal(angleJumps({ ring: mv }, ["armL"]).length, 0);
});

test("character check: the era examples pass their own rules; a hose drawing with tapered lines and hue is flagged", async () => {
  const { checkDrawing } = await import("../packages/kit/src/character.mjs");
  for (const n of ["whistle", "fenwick", "dot", "pip"]) { const r = await checkDrawing(path.join(EX, `${n}.mjs`), { bpm: 100 }); assert.deepEqual(r.problems, [], n); assert.deepEqual(r.warnings.filter((w) => !w.startsWith("pass --bpm")), [], `${n}: ${r.warnings.join("; ")}`); assert.ok(r.look.length); }
  const bad = path.join(tmp, "badhose.mjs"); fs.writeFileSync(bad, `export const meta = { name: "Bad", era: "hose", recipe: { sparkle: 1 } };
export function draw(p) { p.fill("M 400 400 L 600 400 L 600 600 Z", "#e03030"); p.stroke("M 400 400 L 600 600", 6, { taper: [0.2, 0.2], wobble: 0.5 }); p.fill("M 0 0 L 9 0 L 9 9 Z", "#000000", null, { shade: true }); }`);
  const r = await checkDrawing(bad); assert.ok(r.problems.some((x) => /recipe.sparkle/.test(x)));
  for (const rule of ["Line (no taper", "Colour (no hue)", "Shading (none)"]) assert.ok(r.warnings.some((w) => w.startsWith(rule)), `${rule}: ${r.warnings.join("; ")}`);
});

test("pen highlights: cel drops light fills unless recipe.highlights keeps them; shadows stay hard", async () => {
  const { Pen } = await import("../packages/kit/src/pen.mjs"), px = (recipe) => { const p = new Pen(100, 100); p.fill("M 20 20 L 80 20 L 80 80 L 20 80 Z", "#ff0000", null, { light: true }); return [...p.render({ recipe: { grain: false, paper: "#000000", ...recipe } }).getContext("2d").getImageData(50, 50, 1, 1).data.slice(0, 3)]; };
  assert.deepEqual(px({ shading: "cel" }), [0, 0, 0]); assert.deepEqual(px({ shading: "cel", highlights: "hard" }), [255, 0, 0]);
});

test("character preview: the draw-on then a move over the set, a flash-checked MP4; the sheet sits on a light checkerboard", async () => {
  const { previewCharacter } = await import("../packages/kit/src/character.mjs"), { modelSheet } = await import("../packages/kit/src/pack.mjs"), dir = path.join(tmp, "prev");
  await drawCharacter(path.join(EX, "whistle.mjs"), dir, { size: 192, bpm: 100 });
  const r = await previewCharacter(path.join(EX, "whistle.mjs"), dir, path.join(tmp, "prev.mp4"), { move: "hop", seconds: 1.2 });
  assert.equal(r.pass, true); assert.equal(r.part, "whist-hop"); assert.ok(fs.existsSync(path.join(tmp, "prev.mp4"))); assert.equal(r.frames, Math.round((8 / 4 + 1.2) * 30));
  await assert.rejects(previewCharacter(path.join(EX, "whistle.mjs"), dir, path.join(tmp, "x.mp4"), { move: "moonwalk" }), /no part whist-moonwalk/);
  await modelSheet(readPack(dir), path.join(tmp, "sheet.png")); const img = await loadImage(path.join(tmp, "sheet.png")), c = createCanvas(img.width, img.height), g = c.getContext("2d"); g.drawImage(img, 0, 0);
  assert.deepEqual([...g.getImageData(2, 2, 1, 1).data.slice(0, 3)], [0xf2, 0xef, 0xe8], "a light ground");
});

test("#87 oval: numbers given as strings draw the same path; anything else is an error, not shards", async () => {
  const { oval } = await import("../packages/kit/src/pen.mjs");
  assert.equal(oval("10.0", "20", 5, "6"), oval(10, 20, 5, 6)); assert.match(oval(10, 20, 5, 6), /^M 10 14 C 16\.65 14 /);
  assert.throws(() => oval(10, 20, 5), /four numbers/); assert.throws(() => oval(10, "x", 5, 5), /four numbers/);
});
test("#86 angle check: a hold at the last beat has no wrap back to the first key, and positions can be named", async () => {
  const { angleJumps } = await import("../packages/kit/src/animate.mjs");
  const once = { beats: 2, keys: [{ at: 0, c: { x: 300 } }, { at: 1, c: { x: 450 } }, { at: 2, c: { x: 600 } }] };
  const looped = { beats: 2, keys: [{ at: 0, c: { x: 300 } }, { at: 1, c: { x: 450 } }, { at: 1.5, c: { x: 600 } }] };
  assert.equal(angleJumps({ once }).length, 0, "played once: the end hold is not a swing");
  assert.deepEqual(angleJumps({ looped }).map((j) => [j.from, j.to]), [[600, 300]], "a looping move still reports its wrap");
  assert.equal(angleJumps({ looped }, ["x"]).length, 0, "a control named as an angle or a position is skipped");
});
test("#85 rig sheets: a full-bleed drawing does not bleed into its neighbour's frame when scaled", async () => {
  const { gridSheet } = await import("../packages/kit/src/animate.mjs"), S = 256, cell = (fill) => { const c = createCanvas(S, S), g = c.getContext("2d"); if (fill) { g.fillStyle = "#ff0000"; g.fillRect(0, 0, S, S); } return c; };
  const sheet = gridSheet([cell(false), cell(true), cell(true), cell(true)], S); assert.equal(sheet.canvas.width, 4 * S);
  const g0 = sheet.canvas.getContext("2d"); assert.equal(g0.getImageData(S + S / 2, S / 2, 1, 1).data[3], 255, "the inside of a cell is kept");
  let worst = 0;
  for (const scale of [0.37, 0.8, 1.3, 3.7]) for (const y of [0.3, 0.5013]) {
    const v = validateAnimSpec({ background: "black", assets: { a: { sha256: "0".repeat(64), width: 4 * S, height: S } }, layers: [{ type: "image", asset: "a", fit: "contain", scale, anchor: "center", x: 0.5, y, drive: "none", smoothing: "smooth", sheetCols: 4, sheetRows: 1, fps: 0, frameStart: 0 }] });
    assert.deepEqual(v.errors, []); const c = createCanvas(640, 360), z = new Float64Array(64);
    drawSpec(c.getContext("2d"), { width: 640, height: 360 }, { index: 0, t: 0, values: z, spectrum: z, amplitude: 0, energy: 0 }, v.spec, { creative: true, seed: 1, assets: { a: sheet.canvas } });
    const d = c.getContext("2d").getImageData(0, 0, 640, 360).data; for (let i = 0; i < d.length; i += 4) worst = Math.max(worst, d[i]);
  }
  assert.equal(worst, 0, "no red from the next cell reaches the empty frame");
});
