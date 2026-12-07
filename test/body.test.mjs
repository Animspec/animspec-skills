import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { stickPose } from "animspec";
import { WALK_STYLES, BODY_PARTS, BODY_ACTIONS, HAS_POSES, SAMPLE_CHARACTERS, parseBody, describeBody, parseCharacter, describeCharacter, parseTimeline, bodyBones, motionAt, planMotion, drawBody, drawCharacter, tooClose, actionFace, ACTION_FACES, bodySheet, renderAct, renderScene } from "../packages/kit/src/body.mjs";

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
  assert.ok(mid.x > 0.3 && mid.x < 0.7, `halfway at ${mid.x}`);
  assert.equal(mid.face, 1);
  assert.equal(mid.turn, 1);
  assert.ok(Math.abs(end.x - 0.8) < 1e-9, `ends at ${end.x}`);
  assert.equal(end.turn, 0);
  assert.equal(motionAt(parseTimeline("0:walk>0.1"), 1, { x0: 0.6 }).face, -1);
  // across the change at t = 2, no joint jumps by more than a few degrees per frame at 24 fps
  let worst = 0;
  for (let i = 40; i < 60; i++) {
    const a = motionAt(tl, i / 24, { x0: 0.2 }).pose, b = motionAt(tl, (i + 1) / 24, { x0: 0.2 }).pose;
    worst = Math.max(worst, ...[0, 1].flatMap((k) => [Math.abs(a.A[k] - b.A[k]), Math.abs(a.E[k] - b.E[k])]));
  }
  assert.ok(worst < 25, `largest joint step ${worst.toFixed(1)}°`);
});

test("motion: walking and running feet don't skate: a foot on the ground stays put, in both builds", needs, () => {
  const W = 1280, H = 720, ground = 648, size = 518;
  for (const build of BODY_PARTS.build) for (const action of ["walk", "run"]) {
    const plan = planMotion(parseTimeline(`0:${action}>0.8, 4:idle`), { x0: 0.1, width: W, height: H, ground, size, build });
    let prev = null, worst = 0, planted = 0;
    for (let i = 0; i < 96; i++) {
      const mo = plan.at(i / 24), b = bodyBones(mo.pose, { x: mo.x * W, ground, size, face: mo.face, turn: mo.turn, gait: mo.gait, build });
      const feet = b.limbs.map((l) => l.leg[2]);
      assert.ok(Math.min(...feet.map((f) => ground - f[1])) < 0.02 * size || action === "run", `${build} ${action}: no foot on the ground at ${i}`);
      if (prev) for (const k of [0, 1]) if (Math.abs(feet[k][1] - ground) < 0.5 && Math.abs(prev[k][1] - ground) < 0.5) { worst = Math.max(worst, Math.abs(feet[k][0] - prev[k][0])); planted++; }
      prev = feet;
    }
    assert.ok(planted > 20, `${build} ${action}: only ${planted} planted frames`);
    assert.ok(worst < 0.006 * size, `${build} ${action}: a planted foot slid ${worst.toFixed(2)} px in one frame`);
    assert.ok(Math.abs(plan.at(4).x - 0.8) < 1e-9, `${build} ${action}: arrived at ${plan.at(4).x}`);
  }
});

test("walk styles: words read back; brisk steps further and faster, bouncy rises and dips more", needs, () => {
  assert.equal(parseBody("bouncy").body.walk, "bouncy");
  assert.equal(describeBody(parseBody("chibi, dress, brisk").body), "chibi, dress, sneakers, brisk");
  assert.equal(describeBody(parseBody("").body), "standard, tshirt, trousers, sneakers");
  const W = 1280, ground = 648, size = 518, plans = {};
  for (const walk of Object.keys(WALK_STYLES)) plans[walk] = planMotion(parseTimeline("0:walk>0.9"), { x0: 0.1, width: W, ground, size, walk });
  assert.ok(plans.brisk.segs[0].walkTime < plans.steady.segs[0].walkTime && plans.heavy.segs[0].walkTime > plans.steady.segs[0].walkTime);
  const bob = (walk) => { let lo = Infinity, hi = -Infinity; for (let i = 24; i < 48; i++) { const mo = plans[walk].at(i / 24), y = bodyBones(mo.pose, { x: 500, ground, size, turn: 1, gait: mo.gait }).hip[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo; };
  assert.ok(bob("bouncy") > 1.3 * bob("steady") && bob("heavy") < bob("steady"), `bob bouncy ${bob("bouncy")} steady ${bob("steady")} heavy ${bob("heavy")}`);
});

test("liveliness: a gesture winds up first; the hem trails a start; any frame is the same however it is reached", needs, () => {
  const tl = parseTimeline("0:idle, 1:point@0.95,0.4, 2.5:idle, 3:walk>0.8");
  const plan = planMotion(tl, { x0: 0.3 });
  const still = planMotion(parseTimeline("0:idle"), { x0: 0.3 });
  assert.ok(plan.at(0.88).pose.A[1] < still.at(0.88).pose.A[1] - 1, "the pointing arm draws back before it rises");
  assert.ok(plan.at(3.15).fx.hem < 0, `the hem trails behind a walk to the right (${plan.at(3.15).fx.hem})`);
  const cold = planMotion(tl, { x0: 0.3 }).at(2.7), warm = planMotion(tl, { x0: 0.3 });
  for (let i = 0; i < 80; i++) warm.at(i / 30);
  assert.deepEqual(warm.at(2.7), cold);
  assert.ok(plan.at(0.5).fx.breath !== plan.at(1.5).fx.breath, "standing characters breathe");
  const jump = planMotion(parseTimeline("0:jump"), { x0: 0.5 });
  assert.ok(jump.at(0.16).fx.squash < 0.97 && jump.at(0.5).fx.squash > 1, "squash in the crouch, stretch in the air");
});

test("turning heads: one model; yaw 0 is the front view; left mirrors right; the far eye hides and the near ear shows", async () => {
  const { faceGeometry, normalizeFace, SAMPLE_FACES, parseFace, drawPortrait, turnaroundSheet, TURNAROUND_YAWS } = await import("../packages/kit/src/face.mjs");
  const { mirror } = await import("../packages/kit/src/pen.mjs");
  for (const text of SAMPLE_FACES.slice(0, 6)) {
    const f = parseFace(text).face;
    const front = faceGeometry(f), zero = faceGeometry({ ...f, yaw: 0 });
    assert.equal(zero.contour, front.contour);
    const r40 = faceGeometry({ ...f, yaw: 40 }), l40 = faceGeometry({ ...f, yaw: -40 }), r90 = faceGeometry({ ...f, yaw: 90 });
    assert.equal(l40.contour, mirror(r40.contour, 500), text);
    assert.deepEqual(r40.eye.vis, [true, true], `${text}: both eyes at three-quarter`);
    assert.deepEqual(r90.eye.vis, [true, false], `${text}: the far eye hides in profile`);
    assert.ok(r40.eye.sx[1] < 0.75 * r40.eye.sx[0], `${text}: the far eye narrows (${r40.eye.sx})`);
    assert.ok(r90.ear && !front.ear, "the near ear shows once turned");
    assert.equal(r90.nose, false, "in profile the nose is the outline");
  }
  const a = drawPortrait(SAMPLE_FACES[0], { yaw: 90, size: 200 }).canvas.toBuffer("image/png"), b = drawPortrait(SAMPLE_FACES[0], { yaw: 90, size: 200 }).canvas.toBuffer("image/png");
  assert.ok(a.equals(b), "a turned face draws the same every time");
  const sheet = turnaroundSheet({ faces: SAMPLE_FACES.slice(0, 2), tile: 100 });
  assert.equal(sheet.width, 100 * TURNAROUND_YAWS.length);
});

test("turning bodies: a walking character turns its head to profile; standing it faces the viewer", needs, async () => {
  const { createCanvas } = await import("@napi-rs/canvas");
  const heads = new Map(), g = createCanvas(400, 400).getContext("2d"), c = parseCharacter(SAMPLE_CHARACTERS[0]);
  const plan = planMotion(parseTimeline("0:walk>0.2, 3:idle"), { x0: 0.8, width: 400, ground: 380, size: 300 });
  for (const t of [1, 4.5]) { const mo = plan.at(t); drawBody(g, c, mo.pose, { x: mo.x * 400, ground: 380, size: 300, face: mo.face, turn: mo.turn, gait: mo.gait, style: "pop", heads }); }
  const yaws = [...heads.keys()].map((k) => Number(k.split("|").pop()));
  assert.deepEqual(yaws.sort((p, q) => p - q), [-90, 0], `head yaws drawn: ${yaws}`);
});

test("outfit contrast: close top and bottom colours are noticed; a chosen top gets a default bottom that stands apart", () => {
  assert.ok(tooClose("#c0392b", "#e4202a"), "two reds blend");
  assert.ok(!tooClose("#c0392b", "#2b3a67"), "red over navy reads");
  assert.ok(!tooClose("#ffffff", "#111111"));
  const both = parseCharacter("face: oval; body: jacket, skirt, top #c0392b, bottom #d03030");
  assert.ok(both.notes.some((n) => /close in colour/.test(n)), both.notes.join("; "));
  assert.equal(parseCharacter("face: oval; body: jacket, skirt, top #c0392b, bottom #2b3a67").notes.length, 0);
});

test("action faces: a wave smiles, a punch scowls, a jump is surprised; a written expression during the action wins", () => {
  const tl = parseTimeline("0:idle, 1:wave, 2:punch, 3:jump, 4:idle");
  assert.equal(actionFace(tl, [], 0.5), null);
  assert.equal(actionFace(tl, [], 1.5), "happy");
  assert.equal(actionFace(tl, [], 2.5), "angry");
  assert.equal(actionFace(tl, [], 3.5), "surprised");
  assert.equal(actionFace(tl, [{ t: 2.2, expression: "neutral" }], 2.5), null, "the user's expression wins");
  assert.equal(actionFace(tl, [{ t: 0, expression: "neutral" }], 2.5), "angry", "an earlier mood gives way to the action's face");
  for (const e of Object.values(ACTION_FACES)) assert.ok(["neutral", "happy", "angry", "surprised"].includes(e));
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

test("scenes: several characters render in one checked video, each with its own timeline and face", { skip: (!HAS_POSES && "needs animspec 1.0.0") || (spawnSync("ffmpeg", ["-version"]).status !== 0 && "needs ffmpeg") }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scene-")), out = path.join(dir, "scene.mp4");
  const r = await renderScene([
    { character: SAMPLE_CHARACTERS[0], timeline: "0:walk>0.3, 1:wave", from: 0, words: [{ t0: 0.2, t1: 0.6, text: "hi" }] },
    { character: SAMPLE_CHARACTERS[2], timeline: "0:idle, 0.5:walk>0.7", from: 1, expressions: "0:happy" },
  ], out, { width: 240, height: 160, fps: 12, duration: 2 });
  assert.equal(r.pass, true);
  assert.equal(r.characters, 2);
  assert.equal(r.frames, 24);
  assert.ok(fs.existsSync(out));
  await assert.rejects(renderScene([], out), /at least one character/);
});

test("command line: parts lists the actions; draw refuses unknown parts with exit 2", needs, () => {
  const parts = spawnSync("node", [CLI, "parts"], { encoding: "utf8" });
  assert.equal(parts.status, 0);
  assert.match(parts.stdout, /actions\s+idle, walk, run/);
  const bad = spawnSync("node", [CLI, "draw", "body: cape", path.join(os.tmpdir(), "x.png")], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown body part "cape"/);
});
