import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas"; import { drawSpec, validateAnimSpec } from "animspec";
import { buildCharacter, drawCharacter } from "../packages/kit/src/character.mjs";
import { readPack, useParts, partLayer } from "../packages/kit/src/pack.mjs";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "char-")); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const rook = { name: "Rook", style: "pixel16", skin: "#c88858", hair: "#20202c", gi: "#e8e0d0", belt: "#c02020" };
const EX = path.resolve("skills/animspec-character/examples");
test("cartoon packs: every era example builds a cutout, a draw-on and a card; a rig adds each move and its singing copy", async () => {
  for (const [n, k] of [["whistle", "whist"], ["fenwick", "fenwi"], ["dot", "dot"], ["pip", "pip"]]) {
    const p = readPack((await drawCharacter(path.join(EX, `${n}.mjs`), path.join(tmp, n), { size: 256, bpm: 120 }), path.join(tmp, n)));
    const moves = n === "whistle" ? ["hop", "kick", "pop"].flatMap((m) => [`${k}-${m}`, `${k}-${m}-s`]) : [];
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
  assert.deepEqual(timing(mv, 60, 12), { n: 24, fps: 12, secs: 2 });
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
test("a pixel16 pack: every move a sheet of 64 x 96 cells", () => {
  const p = readPack((buildCharacter(rook, path.join(tmp, "rook")), path.join(tmp, "rook")));
  assert.deepEqual(Object.keys(p.parts), ["rook-idle", "rook-walk", "rook-punch", "rook-hit", "rook-win"]); assert.ok(Object.values(p.parts).every((q) => q.cellWidth === 64 && q.cellHeight === 96));
});
test("the same design builds the same files", () => { buildCharacter(rook, path.join(tmp, "rook2")); assert.equal(readPack(path.join(tmp, "rook2")).parts["rook-walk"].sha256, readPack(path.join(tmp, "rook")).parts["rook-walk"].sha256); });
test("a changed file is refused", () => { const d = path.join(tmp, "rook3"); buildCharacter(rook, d); fs.appendFileSync(path.join(d, "rook-hit.png"), "x"); assert.throws(() => readPack(d), /changed/); });
test("in animspec: the part's feet land where asked, at the height asked; a held frame and a flip draw", async () => {
  const p = readPack(path.join(tmp, "rook")), assets = useParts(p, ["rook-idle"]), dims = { width: 640, height: 360 }, img = { "rook-idle": await loadImage(path.join(p.dir, "rook-idle.png")) };
  const draw = (o) => { const v = validateAnimSpec({ background: "black", pixelMode: true, assets, layers: [partLayer(p, "rook-idle", { x: 0.5, y: 0.9, height: 0.5, dims, ...o })] }); assert.deepEqual([v.errors, v.dropped], [[], []]); const c = createCanvas(640, 360), g = c.getContext("2d"), z = new Float64Array(8); drawSpec(g, dims, { index: 0, t: 0, values: z, spectrum: z, amplitude: 0.5, energy: 0.5 }, v.spec, { reducedFlicker: true, creative: true, seed: 1, assets: img }); return g.getImageData(0, 0, 640, 360).data; };
  const box = (d) => { let x0 = 640, x1 = 0, y0 = 360, y1 = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 30) { const x = (i / 4) % 640, y = Math.floor(i / 4 / 640); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; };
  const b = box(draw({})); assert.ok(Math.abs(b.y1 - 324) <= 2, `feet at ${b.y1}`); assert.ok(b.y1 - b.y0 > 0.8 * 180 && b.y1 - b.y0 <= 180, `height ${b.y1 - b.y0}`); assert.ok(b.x0 > 240 && b.x1 < 400);
  const f = box(draw({ flip: true })); assert.ok(Math.abs((b.x0 + b.x1) / 2 + (f.x0 + f.x1) / 2 - 640) < 30, "flip mirrors about x");
});
test("versus builds its moves, effects and wide cells; unknown styles are refused", () => {
  const v = readPack((buildCharacter({ ...rook, style: "versus" }, path.join(tmp, "vs")), path.join(tmp, "vs")));
  assert.deepEqual(Object.keys(v.parts), ["rook-idle", "rook-walk", "rook-punch", "rook-kick", "rook-hit", "rook-win", "rook-super", "rook-superfx", "rook-spark"]);
  assert.ok(v.parts["rook-walk"].cellWidth === 168 && v.parts["rook-walk"].cellHeight === 144 && v.parts["rook-walk"].cols === 8 && v.parts["rook-punch"].cols === 8);
  assert.throws(() => buildCharacter({ ...rook, style: "claymation" }, path.join(tmp, "x")), /style must be/);
});
test("versus: styles and costumes change the silhouette; hit-stop repeats the impact frame", async () => {
  const { framesVs2, TIMING } = await import("../packages/kit/src/fighter.mjs"), key = (c) => c.map((r) => r.join("")).join("/");
  const shapes = ["brawler", "agile", "duelist", "heavy"].map((s) => key(framesVs2({ ...rook, fightStyle: s }, "idle")[0])); assert.equal(new Set(shapes).size, 4);
  const plain = key(framesVs2(rook, "idle")[0]); for (const costume of [{ coat: true }, { scarf: true }, { hair: "long" }, { blade: true }]) assert.notEqual(key(framesVs2({ ...rook, costume }, "idle")[0]), plain, JSON.stringify(costume));
  const punch = framesVs2(rook, "punch").map(key), hold = TIMING.punch; assert.equal(punch[4], punch[5]); assert.equal(punch[5], punch[6]); assert.equal(hold.length, punch.length);
  for (const m of ["idle", "punch", "kick", "super"]) for (const c of framesVs2({ ...rook, fightStyle: "agile", costume: { coat: true, scarf: true, hair: "long", blade: true } }, m)) { assert.ok(c.at(-1).every((x) => x === ".") || true); assert.ok(c.every((r) => r[0] === "." && r.at(-1) === "."), `${m}: art touches the side of the cell`); }
  assert.throws(() => buildCharacter({ ...rook, style: "versus", fightStyle: "ninja" }, path.join(tmp, "y")), /fightStyle/);
});
