import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { parseBrief, titleOf, defaultDirection, explainerLines, MASCOT, QUICK_SKILLS, quick } from "../packages/kit/src/quick.mjs";
import { checkRig } from "../packages/kit/src/rigfile.mjs";
import { renderProject } from "../packages/kit/src/render.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "quick-")); test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const BRIEF = "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot";
const kokoro = [process.env.KOKORO_PYTHON].filter(Boolean).find((p) => spawnSync(p, ["-c", "import kokoro, soundfile"]).status === 0)
  ?? (spawnSync("python3", ["-c", "import kokoro, soundfile"]).status === 0 ? "python3" : undefined);

test("quick: the one-line brief gives length, format, mascot and topic", () => {
  const b = parseBrief(BRIEF);
  assert.equal(b.seconds, 15); assert.equal(b.format, "9:16"); assert.equal(b.mascot, true); assert.equal(b.topic, "what a JSON spec is");
  assert.equal(parseBrief("a 30 second horizontal music video about rain").format, "16:9");
  assert.equal(titleOf("what a JSON spec is"), "What a JSON Spec is");
  assert.throws(() => parseBrief("   "), /one-line brief/);
  assert.deepEqual(QUICK_SKILLS, ["music-video", "documentary", "slides", "podcast"]);
});

test("quick: the default direction quotes nobody, so it can never pass the final gate", () => {
  const d = defaultDirection({ skill: "documentary", ...parseBrief(BRIEF), voice: "af_heart", music: "none", mascot: true });
  assert.doesNotMatch(d, /^>/m); assert.match(d, /QUICK DRAFT/); assert.match(d, /Kokoro af_heart/);
  assert.ok(explainerLines("what a JSON spec is").every((l) => !/\d{2,}/.test(l)), "draft narration invents no numbers");
});

test("quick: the mascot is a clean rig file (animspec 1.1.0)", () => {
  const f = path.join(tmp, "pip.json"); fs.writeFileSync(f, JSON.stringify(MASCOT));
  const c = checkRig(f); assert.equal(c.ok, true, c.problems.join("; "));
});

test("quick: music-video draft from a brief, labelled, flash-checked, and its final is refused", async () => {
  const out = path.join(tmp, "mv");
  const r = await quick("music-video", BRIEF, out);
  assert.equal(r.ok, true); assert.equal(r.flash.pass, true);
  assert.ok(fs.existsSync(path.join(out, "draft.mp4"))); assert.ok(fs.existsSync(path.join(out, "contact-sheet.png")));
  const m = JSON.parse(fs.readFileSync(path.join(out, "draft.mp4.manifest.json"), "utf8"));
  assert.equal(m.quick, true); assert.equal(m.draft, true); assert.match(m.label, /QUICK DRAFT/);
  const p = JSON.parse(fs.readFileSync(path.join(out, r.project), "utf8"));
  assert.equal(p.quick, true); for (const k of ["direction", "storyboard", "bible"]) assert.equal(p[k], undefined);
  assert.ok(p.assets, "the mascot rig is declared as an asset");
  await assert.rejects(renderProject(path.join(out, r.project), path.join(out, "final.mp4")), /quick-mode draft.*direction\.md.*storyboard/s);
  assert.equal(fs.existsSync(path.join(out, "final.mp4")), false);
  // pointing the final at the default direction doesn't get it through either: it quotes nobody, and there is no storyboard
  fs.writeFileSync(path.join(out, "build", "direction.md"), fs.readFileSync(path.join(out, "direction.default.md")));
  fs.writeFileSync(path.join(out, r.project), JSON.stringify({ ...p, direction: "direction.md" }));
  await assert.rejects(renderProject(path.join(out, r.project), path.join(out, "final.mp4")), /user's own words/);
  await assert.rejects(quick("music-video", BRIEF, out), /isn't empty/);
  await assert.rejects(quick("lesson", BRIEF, path.join(tmp, "x")), /quick mode is for/);
  await assert.rejects(quick("music-video", BRIEF, path.join(tmp, "y"), { music: "suno" }), /chip or none/);
});

test("quick: documentary, slides and podcast drafts speak with Kokoro", { skip: !kokoro && "needs Kokoro (set KOKORO_PYTHON)" }, async () => {
  for (const skill of ["documentary", "slides", "podcast"]) {
    const out = path.join(tmp, skill), r = await quick(skill, BRIEF, out, { kokoro });
    assert.equal(r.ok, true, skill); assert.equal(r.flash.pass, true, skill);
    const m = JSON.parse(fs.readFileSync(path.join(out, "draft.mp4.manifest.json"), "utf8"));
    assert.equal(m.quick, true); assert.match(m.voice, /Kokoro/);
    await assert.rejects(renderProject(path.join(out, r.project), path.join(out, "final.mp4")), /direction/);
  }
});
