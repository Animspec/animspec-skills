import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { stickPose } from "animspec";
import { BODY_PARTS, BODY_ACTIONS, HAS_POSES, SAMPLE_CHARACTERS, parseBody, describeBody, parseCharacter, describeCharacter, parseTimeline, bodyBones, motionAt, drawCharacter, bodySheet, renderAct } from "../packages/kit/src/body.mjs";

const needs = { skip: !HAS_POSES && "needs animspec 1.0.0 (the pose export)" };
const CLI = new URL("../packages/kit/src/body.mjs", import.meta.url).pathname;

test("body words: every sample character reads back as written, and the samples use every part", () => {
  const used = new Set();
  for (const text of SAMPLE_CHARACTERS) {
    const c = parseCharacter(text);
    assert.deepEqual(c.problems, [], text);
    assert.equal(describeCharacter(c), text);
    for (const k of ["build", "top", "bottom", "shoes"]) used.add(c.body[k]);
  }
  for (const k of ["build", "top", "bottom", "shoes"]) for (const v of BODY_PARTS[k]) assert.ok(used.has(v), `no sample uses ${k} ${v}`);
});

test("body words: synonyms are understood, unknown parts and bad colours are reported, a dress hides the bottom", () => {
  assert.equal(parseBody("t-shirt, jeans, trainers").body.top, "tshirt");
  assert.equal(parseBody("t-shirt, jeans, trainers").body.bottom, "trousers");
  const bad = parseBody("cape, top red");
  assert.equal(bad.problems.length, 2);
  assert.match(bad.problems.join(" "), /unknown body part "cape"/);
  assert.match(bad.problems.join(" "), /top colour must be #rrggbb/);
  assert.match(parseBody("dress, shorts").notes[0], /dress covers the shorts/);
  assert.equal(describeBody(parseBody("").body), "standard, tshirt, trousers, sneakers");
  assert.match(parseCharacter("face: round; hat: tall").problems[0], /should start with face: or body:/);
});

test("timelines: entries are parsed and sorted; only walk and run travel, only aimed actions aim", needs, () => {
  assert.deepEqual(parseTimeline("3:wave, 0:walk>0.7, 4:point@0.9,0.3"), [
    { t: 0, action: "walk", to: 0.7 }, { t: 3, action: "wave" }, { t: 4, action: "point", target: [0.9, 0.3] }]);
  assert.throws(() => parseTimeline("0:fly"), /unknown action "fly"/);
  assert.throws(() => parseTimeline("0:wave>0.5"), /only walk and run/);
  assert.throws(() => parseTimeline("0:wave@0.5,0.5"), /aim/);
  assert.throws(() => parseTimeline("0:spin"), /unknown action "spin"/);   // needs turned views
  assert.throws(() => parseTimeline("walk"), /seconds:action/);
});

test("bones: standing feet are on the ground and the figure is the build's height, in both builds", needs, () => {
  for (const build of BODY_PARTS.build) {
    const b = bodyBones(stickPose("idle", 0, 90), { x: 500, ground: 900, size: 600, build });
    for (const l of b.limbs) assert.ok(Math.abs(l.leg[2][1] - 900) < 0.02 * 600, `${build}: foot at ${l.leg[2][1]}`);
    assert.ok(Math.abs(b.chin[1] - (900 - 600 + b.hh)) < 0.04 * 600, `${build}: chin at ${b.chin[1]}`);
  }
});

test("bones: a figure lying down rests on the ground; spin is refused until turned views exist", needs, () => {
  const b = bodyBones(stickPose("ko", 0.5, 90), { x: 500, ground: 900, size: 600 });
  const low = Math.max(...b.limbs.flatMap((l) => [...l.arm, ...l.leg].map((p) => p[1])), b.hip[1] + 0.15 * b.hh);
  assert.ok(low <= 900 + 1e-6 && low > 900 - 0.2 * b.hh, `lowest point ${low}`);
  assert.throws(() => bodyBones(stickPose("spin", 0.3, 90), { x: 500, ground: 900, size: 600 }), /turned views/);
});

test("bones: a waving hand stays beside the head, not over the face, in both builds", needs, () => {
  for (const build of BODY_PARTS.build) for (const t of [0, 0.15, 0.3, 0.45]) {
    const b = bodyBones(stickPose("wave", t, 90), { x: 500, ground: 900, size: 600, build }), hand = b.limbs[1].arm[2];
    const headHalf = 0.43 * b.hh;   // the widest face (round) is about 0.86 head heights across
    assert.ok(hand[1] > b.chin[1] - b.hh - 0.3 * b.hh, "the hand is near head height");
    assert.ok(Math.abs(hand[0] - b.chin[0]) > headHalf * 0.9, `${build} t=${t}: hand ${hand[0].toFixed(1)} over the face (${b.chin[0].toFixed(1)} ± ${headHalf.toFixed(1)})`);
  }
});

test("motion: a walk reaches its spot on time and faces the way it goes; pose changes blend smoothly", needs, () => {
  const tl = parseTimeline("0:walk>0.8, 2:wave");
  const mid = motionAt(tl, 1, { x0: 0.2 }), end = motionAt(tl, 2.5, { x0: 0.2 });
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9, `halfway at ${mid.x}`);
  assert.equal(mid.face, 1);
  assert.equal(end.x, 0.8);
  assert.equal(motionAt(parseTimeline("0:walk>0.1"), 1, { x0: 0.6 }).face, -1);
  // across the change at t = 2, no joint jumps by more than a few degrees per frame at 24 fps
  let worst = 0;
  for (let i = 40; i < 60; i++) {
    const a = motionAt(tl, i / 24, { x0: 0.2 }).pose, b = motionAt(tl, (i + 1) / 24, { x0: 0.2 }).pose;
    worst = Math.max(worst, ...[0, 1].flatMap((k) => [Math.abs(a.A[k] - b.A[k]), Math.abs(a.E[k] - b.E[k])]));
  }
  assert.ok(worst < 25, `largest joint step ${worst.toFixed(1)}°`);
});

test("drawing: the same character and pose draw the same pixels; every action draws", needs, () => {
  const text = SAMPLE_CHARACTERS[0], px = (c) => c.toBuffer("image/png");
  assert.ok(px(drawCharacter(text, { action: "wave", size: 240 })).equals(px(drawCharacter(text, { action: "wave", size: 240 }))));
  for (const action of BODY_ACTIONS) drawCharacter(SAMPLE_CHARACTERS[2], { action, size: 160 });
  const sheet = bodySheet({ tile: 120 });
  assert.equal(sheet.width, 120 * 6);
  assert.equal(sheet.height, 120 * SAMPLE_CHARACTERS.length);
});

test("acting: renderAct writes a checked video of the right length, drawing each face state once", { skip: (!HAS_POSES && "needs animspec 1.0.0") || (spawnSync("ffmpeg", ["-version"]).status !== 0 && "needs ffmpeg") }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "body-")), out = path.join(dir, "act.mp4");
  const r = await renderAct(SAMPLE_CHARACTERS[3], "0:walk>0.6, 1:wave", out, { words: [{ t0: 0.2, t1: 0.6, text: "hi" }], width: 240, height: 160, fps: 12, duration: 2 });
  assert.equal(r.pass, true);
  assert.equal(r.frames, 24);
  assert.ok(r.heads < r.frames, `${r.heads} heads for ${r.frames} frames`);
  assert.ok(fs.existsSync(out));
});

test("command line: parts lists the actions; draw refuses unknown parts with exit 2", needs, () => {
  const parts = spawnSync("node", [CLI, "parts"], { encoding: "utf8" });
  assert.equal(parts.status, 0);
  assert.match(parts.stdout, /actions\s+idle, walk, run/);
  const bad = spawnSync("node", [CLI, "draw", "body: cape", path.join(os.tmpdir(), "x.png")], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown body part "cape"/);
});
