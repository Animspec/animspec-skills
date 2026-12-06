import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { FACE_PARTS, SAMPLE_FACES, HAS_SCREENS, parseFace, normalizeFace, describeFace, drawPortrait, faceSheet } from "../packages/kit/src/face.mjs";

const CLI = new URL("../packages/kit/src/face.mjs", import.meta.url).pathname;
const png = (r) => r.canvas.toBuffer("image/png");

test("face words: every sample reads back as written, and the twelve use every part", () => {
  for (const d of SAMPLE_FACES) {
    const { face, problems } = parseFace(d);
    assert.deepEqual(problems, [], d);
    assert.equal(describeFace(face), d);
  }
  const used = SAMPLE_FACES.map((d) => parseFace(d).face);
  for (const k of ["shape", "hair", "eyes", "expression"]) for (const v of FACE_PARTS[k]) assert.ok(used.some((f) => f[k] === v), `${k} ${v} unused`);
  for (const e of FACE_PARTS.extras) assert.ok(used.some((f) => f.extras.includes(e)), `extra ${e} unused`);
});

test("face words: unknown parts and bad colours are named, defaults fill the gaps", () => {
  const { face, problems } = parseFace("triangle, curly hair, pink eyes, smug, hair red");
  assert.equal(problems.length, 5);
  assert.match(problems.join("\n"), /triangle/); assert.match(problems.join("\n"), /curly/); assert.match(problems.join("\n"), /smug/);
  assert.deepEqual({ ...face, extras: [], colours: {} }, { shape: "oval", hair: "bob", eyes: "almond", expression: "neutral", extras: [], colours: {} });
  assert.match(normalizeFace({ colours: { hair: "#12345" } }).problems[0], /#rrggbb/);
  assert.deepEqual(parseFace("glasses, glasses, Round Face, HAIR #ABCDEF").face, { shape: "round", hair: "bob", eyes: "almond", expression: "neutral", extras: ["glasses"], colours: { hair: "#abcdef" } });
});

test("faces: the same words draw the same face; a different part draws a different one", () => {
  const a = drawPortrait("round, spiky hair, large eyes, angry", { style: "pop", size: 300 });
  const b = drawPortrait("round, spiky hair, large eyes, angry", { style: "pop", size: 300 });
  const c = drawPortrait("round, spiky hair, large eyes, happy", { style: "pop", size: 300 });
  assert.equal(a.canvas.width, 300);
  assert.ok(png(a).equals(png(b)));
  assert.ok(!png(a).equals(png(c)));
  assert.equal(a.notes.length, HAS_SCREENS ? 0 : 1);
});

test("faces: every part draws in both styles", () => {
  for (const style of ["manga", "pop"]) for (const k of ["shape", "hair", "eyes", "expression", "extras"]) for (const v of FACE_PARTS[k]) {
    const r = drawPortrait(k === "extras" ? { extras: [v] } : { [k]: v }, { style, size: 120, background: "plain" });
    assert.equal(r.face[k === "extras" ? "extras" : k].toString(), v, `${style} ${k} ${v}`);
  }
  assert.throws(() => drawPortrait("oval", { style: "noir" }), /unknown style/);
});

test("faces: flat shading without screens differs from screens, when the installed animspec has them", { skip: !HAS_SCREENS && "needs animspec 0.18.0" }, () => {
  const d = "oval, bob hair, almond eyes, neutral";
  assert.ok(!png(drawPortrait(d, { size: 200 })).equals(png(drawPortrait(d, { size: 200, screens: false }))));
});

test("face sheet and command line", () => {
  const sheet = faceSheet({ tile: 100, screens: false });
  assert.deepEqual([sheet.width, sheet.height], [400, 3 * 134]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "face-")), out = path.join(dir, "f.png");
  assert.match(execFileSync("node", [CLI, "parts"], { encoding: "utf8" }), /^hair\s+bob, long, spiky, buzz$/m);
  assert.match(execFileSync("node", [CLI, "draw", "square, buzz hair, glasses", out, "--style", "pop", "--size", "200"], { encoding: "utf8" }), /square, buzz hair, almond eyes, neutral, glasses \(pop\)/);
  assert.ok(fs.statSync(out).size > 1000);
  const bad = spawnSync("node", [CLI, "draw", "oval, curly hair", out], { encoding: "utf8" });
  assert.equal(bad.status, 2); assert.match(bad.stderr, /curly/);
  assert.equal(spawnSync("node", [CLI, "draw", "oval", out, "--style", "noir"]).status, 2);
});
