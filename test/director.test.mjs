import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { PRIMITIVES } from "animspec";
import { GROUPS, capabilityMap, treatmentSkeleton, checkTreatment, boardForSections, linkProject, installedSkills } from "../packages/kit/src/director.mjs";
import { parseTreatment, productionFrom, checkProduction, checkPreproduction } from "../packages/kit/src/preprod.mjs";
import { checkDirection } from "../packages/kit/src/render.mjs";

const CLI = path.resolve("packages/kit/src/director.mjs");
const treatment = (o = {}) => `# Treatment: Ember Road

runtime: 60

## Questions

- What does the song mean to you?

## The user's answer

> It's about leaving home and finding your people. Warm, a bit wistful, like an old RPG. I love 16-bit maps. Never grim.

## Directions

### A. Lantern quest
groups: ${o.a ?? "performers, places, the song made visible"}
skills: animspec-pixel-sprite, animspec-music-video
A pixel traveller crosses a map while the chorus lights the sky.

### B. Paper road
groups: ${o.b ?? "comic language, words, performers"}
skills: animspec-comic
A motion comic, one page per verse.

### C. Star chart
groups: ${o.c ?? "abstract space, the song made visible, atmosphere"}
skills: animspec-music-video
The song as constellations that join up on the beat.

## The user's pick

> ${o.pick ?? "A, with the constellations from C in the chorus."}

## Concept

A traveller leaves a village at dusk and follows a lantern.

## Director's statement

Every section passes the lantern on.

## Visual direction

motif: a paper lantern
colour: #e8a33d

## Sections

| section | from | to | moment | skill | method |
|---|---|---|---|---|---|
| intro | 0 | 20 | piano intro, the village at dusk | animspec-pixel-sprite | pixel |
| chorus | ${o.chorusFrom ?? 20} | 0:45 | "we carry the light" | animspec-music-video | shot |
| outro | 45 | 60 | the lantern goes out | animspec-pixel-sprite | pixel |
`;
const board = (o = {}) => `# Storyboard

runtime: 60

| # | length | what we see | who | sound / line | method | section |
|---|---|---|---|---|---|---|
| 1 | 12s | the village at dusk | - | piano | pixel | intro |
| 2 | 8s | the traveller lifts the lantern | - | piano | pixel | intro |
| 3 | 25s | constellations join on the beat | - | chorus | shot | ${o.chorus ?? "chorus"} |
| 4 | 15s | the lantern goes out | - | outro | pixel | outro |

## The user's answer

> Yes, that's the film.
`;

test("map: every primitive in exactly one group, skills found and grouped", () => {
  const m = capabilityMap({ skills: [path.resolve("skills")] }), all = Object.values(m.groups).flatMap((g) => g.primitives);
  assert.deepEqual(Object.keys(m.groups), GROUPS);
  assert.equal(all.length, PRIMITIVES.length); assert.equal(new Set(all).size, PRIMITIVES.length);
  const names = m.skills.map((s) => s.name);
  for (const s of ["animspec-music-video", "animspec-pixel-sprite", "animspec-game-trailer", "animspec-character", "animspec-comic"]) assert.ok(names.includes(s), s);
  assert.ok(m.groups.performers.skills.includes("animspec-character")); assert.ok(m.groups["comic language"].skills.includes("animspec-comic"));
  assert.ok(Object.values(m.groups).every((g) => g.primitives.length + g.kit.length > 0));
});

test("treatment: the questions come first, three different directions, the pick, motif and colour, sections end to end", () => {
  assert.deepEqual(parseTreatment(treatment()).problems, []);
  const skel = parseTreatment(treatmentSkeleton({ title: "X", runtime: 60 })).problems.join("\n");
  for (const m of [/The user's answer/, /The user's pick/, /motif/, /colour/, /groups:/]) assert.match(skel, m);
  const noAnswers = parseTreatment(treatment().replace(/^> It's about.*$/m, "")).problems.join();
  assert.match(noAnswers, /Ask before proposing anything/);
  const narrow = parseTreatment(treatment({ a: "performers", b: "performers, places", c: "places" })).problems.join();
  assert.match(narrow, /only 2 group\(s\)/);
  assert.match(parseTreatment(treatment({ b: "performers, places, the song made visible" })).problems.join(), /draw on the same groups/);
  assert.match(parseTreatment(treatment({ a: "performers, dance" })).problems.join(), /"dance" is not a group/);
  assert.match(parseTreatment(treatment({ chorusFrom: 25 })).problems.join(), /sections run end to end/);
  assert.match(parseTreatment(treatment({ pick: "" })).problems.join(), /The user's pick/);
  assert.match(parseTreatment(treatment().replace("a paper lantern", "Pikachu")).problems.join(), /original/);
  const t = checkTreatment(treatment(), { skills: installedSkills([path.resolve("skills")]) }); assert.deepEqual(t.problems, []);
  assert.match(checkTreatment(treatment().replace("| animspec-music-video | shot |", "| animspec-ballet | shot |"), { skills: installedSkills([path.resolve("skills")]) }).problems.join(), /animspec-ballet is not installed/);
});

test("production: two skills' projects pass one check, with the same digests; a changed plan or stray shot fails", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "director-")), tf = path.join(dir, "treatment.md"), bf = path.join(dir, "storyboard.md"), pf = path.join(dir, "production.json");
  fs.writeFileSync(tf, treatment()); fs.writeFileSync(bf, board());
  const prod = productionFrom(tf, pf, { storyboard: bf }); fs.writeFileSync(pf, JSON.stringify(prod));
  assert.deepEqual(prod.sections.map((c) => [c.id, c.from, c.to, c.skill, c.project]), [["intro", 0, 20, "animspec-pixel-sprite", "intro/project.json"], ["chorus", 20, 45, "animspec-music-video", "chorus/project.json"], ["outro", 45, 60, "animspec-pixel-sprite", "outro/project.json"]]);
  assert.equal(prod.motif, "a paper lantern"); assert.equal(prod.colour, "#e8a33d");
  // one project per section, built by different skills: no direction.md, bible.md or storyboard.md of their own
  const sky = linkProject(path.join(dir, "chorus", "project.json"), pf, "chorus"), map = linkProject(path.join(dir, "intro", "project.json"), pf, "intro");
  assert.equal(sky.skill, "animspec-music-video"); assert.equal(map.skill, "animspec-pixel-sprite");
  const gate = (sec) => { const pj = path.join(dir, sec, "project.json"), p = JSON.parse(fs.readFileSync(pj, "utf8")), at = (f) => path.resolve(path.dirname(pj), f); return { direction: checkDirection(p, at), pre: checkPreproduction(p, at) }; };
  const a = gate("chorus"), b = gate("intro");
  assert.equal(a.direction, a.pre.treatmentSha256); assert.equal(a.pre.section, "chorus"); assert.equal(b.pre.section, "intro");
  for (const k of ["productionSha256", "treatmentSha256", "storyboardSha256"]) assert.equal(a.pre[k], b.pre[k], k);
  // the trailer and comic gates take the production from their own configs the same way
  assert.equal(checkDirection({ direction: undefined, production: "production.json", section: "outro" }, (f) => path.resolve(dir, f)), a.direction);
  const at = (f) => path.resolve(dir, f);
  assert.throws(() => checkPreproduction({ production: "production.json", section: "bridge" }, at), /section "bridge" is not in the production/);
  fs.writeFileSync(bf, board({ chorus: "bridge" }));
  assert.throws(() => checkProduction({ production: "production.json" }, at), /section "bridge" is not one of intro, chorus, outro/);
  fs.writeFileSync(bf, board()); fs.writeFileSync(tf, treatment().replace("follows a lantern", "follows two lanterns"));
  assert.throws(() => checkProduction({ production: "production.json" }, at), /changed after the handoff/);
  fs.writeFileSync(tf, treatment()); assert.ok(checkProduction({ production: "production.json" }, at).storyboardSha256);
  // a storyboard that names someone needs a bible in the production
  fs.writeFileSync(bf, board().replace("| the traveller lifts the lantern | - |", "| the traveller lifts the lantern | Wren |"));
  assert.throws(() => checkProduction({ production: "production.json" }, at), /needs a character bible/);
});

test("director CLI: treatment check names problems (exit 3); handoff, board, check and link work end to end", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "directorcli-")), run = (...a) => spawnSync(process.execPath, [CLI, ...a], { cwd: dir, encoding: "utf8" });
  assert.equal(run("treatment", "new", "treatment.md", "--title", "Ember Road", "--runtime", "60").status, 0);
  const bad = run("treatment", "check", "treatment.md", "--skills", path.resolve("skills")); assert.equal(bad.status, 3); assert.match(bad.stderr, /The user's answer/);
  fs.writeFileSync(path.join(dir, "treatment.md"), treatment());
  assert.equal(run("treatment", "check", "treatment.md", "--skills", path.resolve("skills")).status, 0);
  assert.equal(run("board", "treatment.md", "skeleton.md").status, 0);
  assert.match(fs.readFileSync(path.join(dir, "skeleton.md"), "utf8"), /\| 1 \| 20s \| piano intro, the village at dusk \| - \|  \| pixel \| intro \|/);
  fs.writeFileSync(path.join(dir, "storyboard.md"), board());
  const h = run("handoff", "treatment.md", "production.json", "--storyboard", "storyboard.md"); assert.equal(h.status, 0, h.stderr); assert.match(h.stdout, /passes its check/);
  assert.equal(JSON.parse(run("check", "production.json").stdout).ok, true);
  assert.equal(JSON.parse(run("link", "chorus/project.json", "production.json", "chorus").stdout).skill, "animspec-music-video");
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "chorus/project.json"), "utf8")), { production: "../production.json", section: "chorus" });
  assert.match(run("map", "--skills", path.resolve("skills")).stdout, /## the song made visible/);
});

test("storyboard skeleton from sections has the section column", () => {
  const md = boardForSections(parseTreatment(treatment()).sections);
  assert.match(md, /\| # \| length \| what we see \| who \| sound \/ line \| method \| section \|/); assert.match(md, /\| 3 \| 15s \| the lantern goes out \| - \|  \| pixel \| outro \|/);
});

test("scene.mjs (pixel-sprite) runs the production's check before drawing a pixel section", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "directorscene-")), tiles = pathToFileURL(path.resolve("packages/kit/src/tiles-lib.mjs")).href;
  fs.writeFileSync(path.join(dir, "treatment.md"), treatment()); fs.writeFileSync(path.join(dir, "storyboard.md"), board());
  fs.writeFileSync(path.join(dir, "production.json"), JSON.stringify(productionFrom(path.join(dir, "treatment.md"), path.join(dir, "production.json"), { storyboard: path.join(dir, "storyboard.md") })));
  fs.writeFileSync(path.join(dir, "intro.mjs"), `import { Stage } from ${JSON.stringify(tiles)};\nexport const scene = { bpm: 120, beats: 2, fps: 10, w: 64, h: 56, frame: (f, b) => new Stage(64, 56).rect(0, 0, 64, 56, "#202040") };\n`);
  const run = (...a) => spawnSync(process.execPath, [path.resolve("packages/kit/src/scene.mjs"), "intro.mjs", ...a], { cwd: dir, encoding: "utf8" });
  const bad = run("bad", "--size", "320x240", "--production", "production.json", "--section", "bridge");
  assert.equal(bad.status, 3); assert.match(bad.stderr, /section "bridge" is not in the production/); assert.ok(!fs.existsSync(path.join(dir, "bad.mp4")));
  const ok = run("intro", "--size", "320x240", "--production", "production.json", "--section", "intro"); assert.equal(ok.status, 0, ok.stderr);
  const r = JSON.parse(ok.stdout.trim().split("\n").at(-1)); assert.equal(r.production.section, "intro"); assert.match(r.production.treatmentSha256, /^[0-9a-f]{64}$/);
});
