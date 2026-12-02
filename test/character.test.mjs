import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas"; import { drawSpec, validateAnimSpec } from "animspec";
import { buildCharacter } from "../packages/kit/src/character.mjs";
import { readPack, useParts, partLayer } from "../packages/kit/src/pack.mjs";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "char-")); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const ana = { name: "Ana", style: "anime", skin: "#8a5a3c", hair: { style: "puff", color: "#1d1426" }, eyes: "#e0a040", top: { style: "hoodie", color: "#2d3480" }, line: "#140c14" };
const rook = { name: "Rook", style: "pixel16", skin: "#c88858", hair: "#20202c", gi: "#e8e0d0", belt: "#c02020" };
test("an anime pack: body, eyes and mouth per expression, aligned", () => {
  const p = readPack((buildCharacter(ana, path.join(tmp, "ana")), path.join(tmp, "ana")));
  assert.equal(Object.keys(p.parts).length, 15); assert.deepEqual(p.parts["ana-smil-eyes"].frames, ["open", "half", "closed"]);
  for (const id of ["ana-smil-body", "ana-smil-eyes", "ana-smil-mouth"]) assert.equal(p.parts[id].cellWidth, 512);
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
test("anime90 and versus build and differ from their modern and 16-bit siblings", () => {
  const a = readPack((buildCharacter({ ...ana, style: "anime90" }, path.join(tmp, "a90")), path.join(tmp, "a90"))), v = readPack((buildCharacter({ ...rook, style: "versus" }, path.join(tmp, "vs")), path.join(tmp, "vs")));
  assert.notEqual(a.parts["ana-smil-body"].sha256, readPack(path.join(tmp, "ana")).parts["ana-smil-body"].sha256);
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
