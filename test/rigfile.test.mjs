import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { createCanvas, loadImage } from "@napi-rs/canvas"; import { drawSpec, encodeSignalTrack, validateAnimSpec } from "animspec";
import { checkRig, rigSchema, rigSheet, useRig } from "../packages/kit/src/rigfile.mjs";
import { modelSheet, partLayer, readPack, useParts, writePack } from "../packages/kit/src/pack.mjs";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rigfile-")); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const OWL = path.resolve("skills/animspec-character/examples/rigs/owl.json");
const owl = () => JSON.parse(fs.readFileSync(OWL, "utf8"));
const frame = (i = 10, amplitude = 0) => ({ index: i, t: i / 30, values: new Float64Array(8), spectrum: new Float64Array(8), amplitude, energy: amplitude });
const draw = (spec, assets, f = frame()) => { const c = createCanvas(320, 240), g = c.getContext("2d"); drawSpec(g, { width: 320, height: 240 }, f, validateAnimSpec(spec).spec, { reducedFlicker: true, creative: true, seed: 0, assets }); return g.getImageData(0, 0, 320, 240).data; };
const inked = (px) => { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] < 200 || px[i + 1] < 200 || px[i + 2] < 200) n++; return n; };

test("check: the example owl is clean; a broken rig names its problems and never throws", () => {
  assert.deepEqual(checkRig(OWL), { ok: true, problems: [], bones: 14, parts: 29, colours: 8 });
  const broken = owl(); broken.bones.push({ name: "ghost", parent: "nobody", pivot: [0, 0] }); broken.parts.push({ bone: "root", d: "M0 0 L banana" });
  const r = checkRig(broken); assert.equal(r.ok, false);
  assert.ok(r.problems.includes("rig: bone ghost skipped (parent missing or listed later)"), r.problems.join("; "));
  assert.ok(r.problems.some((p) => p.includes("path data does not parse")), r.problems.join("; "));
  assert.equal(checkRig({ format: 7 }).ok, false);
  const notJson = path.join(tmp, "nope.json"); fs.writeFileSync(notJson, "{"); assert.match(checkRig(notJson).problems[0], /^not JSON/);
  assert.equal(rigSchema().properties.format.const, 1);
});

test("sheet: renders every pose, the mouth shapes, the eyes, palette mode and flip, the same each time", async () => {
  const a = path.join(tmp, "a.png"), b = path.join(tmp, "b.png");
  assert.equal(rigSheet(OWL, a).cells, 14); rigSheet(OWL, b);
  assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), "the sheet is deterministic");
  const img = await loadImage(a), c = createCanvas(img.width, img.height), g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const cell = (k) => Buffer.from(g.getImageData((k % 8) * 220, Math.floor(k / 8) * 244, 220, 220).data).toString("base64");
  assert.equal(new Set(Array.from({ length: 14 }, (_, k) => cell(k))).size, 14, "every cell differs");
});

test("useRig: copies <id>.json and declares a rig asset that validates and draws", () => {
  const dir = path.join(tmp, "art"), assets = useRig(OWL, "owl", dir);
  assert.ok(fs.existsSync(path.join(dir, "owl.json")));
  assert.equal(assets.owl.kind, "rig"); assert.match(assets.owl.sha256, /^[0-9a-f]{64}$/);
  const spec = { background: "white", assets, layers: [{ type: "rig", rigAsset: "owl", y: 0.97, scale: 0.9, pose: "wave", drive: "none" }] };
  assert.deepEqual(validateAnimSpec(spec).errors, []);
  assert.ok(inked(draw(spec, { owl: owl() })) > 500, "the owl is drawn");
  assert.throws(() => useRig(OWL, "Owl", dir), /rig id/);
});

test("packs: a rig part is stored as <id>.json, used as a rig asset and placed as a rig layer", async () => {
  const dir = path.join(tmp, "pack"), pack = writePack(dir, { kind: "character", name: "Hoot", style: "rig file", design: "owl in a scarf", parts: { "hoot-rig": { rig: OWL, role: "the character" } } });
  const p = pack.parts["hoot-rig"];
  assert.equal(p.kind, "rig"); assert.equal(p.file, "hoot-rig.json"); assert.equal(p.bones, 14); assert.deepEqual(p.anchor, [0.5, 1]);
  const read = readPack(dir), assets = useParts(read, ["hoot-rig"], path.join(tmp, "packart"));
  assert.deepEqual(assets, { "hoot-rig": { kind: "rig", sha256: p.sha256 } });
  assert.ok(fs.existsSync(path.join(tmp, "packart", "hoot-rig.json")));
  const layer = partLayer(read, "hoot-rig", { x: 0.3, y: 0.95, height: 0.8, flip: true, pose: "talk", drive: "amplitude" });
  assert.deepEqual(layer, { type: "rig", rigAsset: "hoot-rig", x: 0.3, y: 0.95, scale: 0.8, drive: "amplitude", flip: true, pose: "talk" });
  const spec = { background: "white", assets, layers: [layer] };
  assert.deepEqual(validateAnimSpec(spec).errors, []);
  const rig = JSON.parse(fs.readFileSync(path.join(dir, "hoot-rig.json"), "utf8"));
  assert.notDeepEqual(draw(spec, { "hoot-rig": rig }, frame(10, 0)), draw(spec, { "hoot-rig": rig }, frame(10, 0.9)), "drive amplitude talks");
  assert.throws(() => partLayer(read, "hoot-rig", { frame: 2 }), /no frames/);
  assert.throws(() => partLayer(read, "hoot-rig", { flip: "y" }), /only flip "x"/);
  await modelSheet(read, path.join(tmp, "sheet.png")); assert.ok(fs.statSync(path.join(tmp, "sheet.png")).size > 1000);
});

test("packs: a broken or changed rig part is refused", () => {
  const broken = owl(); broken.parts.push({ bone: "root", d: "L1 1" });
  assert.throws(() => writePack(path.join(tmp, "bad"), { kind: "character", name: "B", style: "", design: "", parts: { "b-rig": { rig: broken, role: "x" } } }), /rig file problems/);
  const dir = path.join(tmp, "changed"); writePack(dir, { kind: "character", name: "C", style: "", design: "", parts: { "c-rig": { rig: OWL, role: "x" } } });
  fs.appendFileSync(path.join(dir, "c-rig.json"), " ");
  assert.throws(() => readPack(dir), /changed since the pack was made/);
});

test("render: animspec's CLI renders a pack's rig part from the assets folder, identically twice", () => {
  const dir = path.join(tmp, "cli"); fs.mkdirSync(dir, { recursive: true });
  const pack = readPack((writePack(path.join(dir, "pack"), { kind: "character", name: "Hoot", style: "", design: "", parts: { hoot: { rig: OWL, role: "x" } } }), path.join(dir, "pack")));
  const assets = useParts(pack, ["hoot"], dir);
  fs.writeFileSync(path.join(dir, "spec.json"), JSON.stringify({ background: "white", assets, layers: [partLayer(pack, "hoot", { y: 0.97, height: 0.9, drive: "amplitude", pose: "wave" })] }));
  fs.writeFileSync(path.join(dir, "t.asft"), encodeSignalTrack({ fps: 30, frames: Array.from({ length: 3 }, (_, i) => ({ t: i / 30, values: new Float64Array(8).fill(i / 3), spectrum: new Float64Array(8), amplitude: i / 3, energy: i / 3 })) }).data);
  const bin = path.resolve("node_modules/animspec/dist-cli/animspec.js");
  const run = () => spawnSync(process.execPath, [bin, "render", path.join(dir, "spec.json"), "--signal", path.join(dir, "t.asft"), "--width", "160", "--height", "120", "--creative", "--raw"], { maxBuffer: 1 << 26 });
  const a = run(), b = run();
  assert.equal(a.status, 0, a.stderr.toString().slice(-300));
  assert.equal(a.stdout.length, 3 * 160 * 120 * 4);
  assert.ok(a.stdout.equals(b.stdout), "repeat renders are byte-identical");
  const manifest = a.stderr.toString().trim().split("\n").map((l) => JSON.parse(l)).find((l) => l.manifest)?.manifest;
  assert.equal(manifest.assets.hoot, assets.hoot.sha256);
});
