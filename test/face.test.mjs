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

import { MOUTHS, VISEME_MOUTH, faceTimeline, parseExpressions, blinkTimes, renderTalk } from "../packages/kit/src/face.mjs";

test("talking faces: every mouth shape and a shut eye draw differently from the resting face", () => {
  const rest = png(drawPortrait("oval, bob hair, large eyes", { size: 200, background: "plain", screens: false }));
  const seen = new Set([rest.toString("base64")]);
  for (const mouth of MOUTHS.slice(1)) {
    const b = png(drawPortrait("oval, bob hair, large eyes", { size: 200, background: "plain", screens: false, state: { mouth } })).toString("base64");
    assert.ok(!seen.has(b), `mouth ${mouth} looks like another`); seen.add(b);
  }
  assert.ok(!seen.has(png(drawPortrait("oval, bob hair, large eyes", { size: 200, background: "plain", screens: false, state: { blink: 1 } })).toString("base64")));
  assert.throws(() => drawPortrait("oval", { state: { mouth: "q" } }), /unknown mouth/);
  assert.equal(VISEME_MOUTH.length, 15);
  for (const m of VISEME_MOUTH) assert.ok(MOUTHS.includes(m));
});

test("faces: animation state works with a transparent background", () => {
  for (const style of ["manga", "pop"]) {
    const options = { style, size: 200, background: "none", screens: false };
    const rest = drawPortrait("oval, bob hair, large eyes", options);
    const talking = drawPortrait("oval, bob hair, large eyes", { ...options, state: { mouth: "a", blink: 1, expression: "happy" } });
    assert.equal(talking.canvas.getContext("2d").getImageData(0, 0, 1, 1).data[3], 0);
    assert.ok(!png(rest).equals(png(talking)));
  }
});

test("talking faces: the timeline follows words, expressions and seeded blinks", () => {
  const words = [{ t0: 0.5, t1: 0.9, text: "hello" }, { t0: 1.0, t1: 1.4, text: "moon" }];
  const f = faceTimeline({ words, expressions: parseExpressions("0:neutral, 1.2:happy"), duration: 6, fps: 24 });
  assert.equal(f.length, 144);
  assert.equal(f[0].mouth, "rest"); assert.equal(f[14].mouth, "e"); assert.equal(f[26].mouth, "o");
  assert.equal(f[10].expression, "neutral"); assert.equal(f[30].expression, "happy");
  assert.ok(f.some((x) => x.blink === 1), "no blink in six seconds");
  assert.deepEqual(blinkTimes(20, 3), blinkTimes(20, 3));
  assert.notDeepEqual(blinkTimes(20, 3), blinkTimes(20, 4));
  assert.throws(() => parseExpressions("1:smug"), /unknown expression/);
  assert.throws(() => parseExpressions("happy"), /seconds:expression/);
});

test("talking faces: renderTalk writes a checked video, drawing each state once", { skip: spawnSync("ffmpeg", ["-version"]).status !== 0 && "needs ffmpeg" }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "talk-")), out = path.join(dir, "t.mp4");
  const r = await renderTalk("round, spiky hair", out, { words: [{ t0: 0.2, t1: 0.6, text: "hi" }], size: 160, fps: 12, screens: false });
  assert.ok(r.pass); assert.ok(fs.existsSync(out));
  assert.equal(r.frames, 17); assert.ok(r.drawn < r.frames);
});
