import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { parseBible, parseBoard, checkPreproduction, bibleSkeleton, boardFromOutline, boardSheet } from "../packages/kit/src/preprod.mjs";
import { castLook, newStory } from "../packages/kit/src/story.mjs";

const char = (name, o = {}) => `## ${name}\n\n${Object.entries({ who: "a baker who hums", silhouette: "tall chef hat", colour: "orange", style: "1990s Saturday morning", voice: "kokoro af_heart 0.95", never: "no weapons", ...o }).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n`;
const ok = "## The user's answer\n\n> yes, that's the cast\n";

test("bible: one or more characters, every required line, original, approved by the user", () => {
  assert.deepEqual(parseBible(char("Pip") + ok).problems, []);
  assert.deepEqual(parseBible(char("Pip") + ok).cast.map((c) => c.name), ["Pip"]);
  assert.match(parseBible(char("Pip", { voice: "" }) + ok).problems.join(), /Pip: missing voice/);
  assert.match(parseBible(char("Pip", { voice: "macOS say Samantha" }) + ok).problems.join(), /system voice/);
  assert.match(parseBible(char("Pip", { who: "Mario's cousin" }) + ok).problems.join(), /original/);
  assert.match(parseBible(char("Pip")).problems.join(), /user's answer/);
  assert.match(parseBible(ok).problems.join(), /no characters/);
  assert.match(bibleSkeleton(["A", "B"]), /## A[\s\S]*## B[\s\S]*voice: /);
});

test("bible: a cast must be tellable apart (colour, silhouette, voice unless the user shares one)", () => {
  const two = (b, o = ok) => parseBible(char("Pip") + char("Moss", b) + o).problems.join();
  assert.equal(two({ colour: "green", silhouette: "round beanie", voice: "kokoro am_onyx 1.0" }), "");
  assert.match(two({ silhouette: "round beanie", voice: "kokoro am_onyx 1.0" }), /same signature colour/);
  assert.match(two({ colour: "green", voice: "kokoro am_onyx 1.0" }), /same silhouette/);
  assert.match(two({ colour: "green", silhouette: "round beanie" }), /same voice/);
  assert.equal(two({ colour: "green", silhouette: "round beanie" }, "## The user's answer\n\n> fine, they can share the same voice\n"), "");
});

test("bible: a silent cast passes the voice rule (issue #93); a speaking pair still needs two voices", () => {
  const cast = (a, b) => parseBible(char("Marlo", { voice: a }) + char("Hollow", { colour: "green", silhouette: "round beanie", voice: b }) + ok).problems.join();
  assert.equal(cast("none (no speech in the trailer)", "none (no speech in the trailer)"), "");
  assert.equal(cast("silent", "kokoro am_onyx 1.0"), "");
  assert.match(cast("kokoro am_onyx 1.0", "kokoro am_onyx 1.0"), /same voice/);
  assert.match(parseBible(char("Pip", { voice: "" }) + ok).problems.join(), /Pip: missing voice/);
});

test("storyboard: shots with lengths, known methods, names from the bible, the runtime, approval", () => {
  const bible = parseBible(char("Pip") + ok);
  const board = (rows, extra = "") => `runtime: 8\n${extra}\n| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n${rows}\n\n## The user's answer\n\n> go\n`;
  const r = parseBoard(board("| 1 | 4s | the bakery | Pip | humming | character |\n| 2 | 8 beats | flour cloud | - | poof | diagram |"), bible);
  assert.deepEqual(r.problems, []); assert.equal(r.total, 8); assert.equal(r.named, true);
  assert.match(parseBoard(board("| 1 | 8s | x | Moss | - | character |"), bible).problems.join(), /Moss is not in the bible/);
  assert.match(parseBoard(board("| 1 | 8s | x | - | - | magic |"), bible).problems.join(), /method "magic"/);
  assert.match(parseBoard(board("| 1 | 3s | x | - | - | shot |"), bible).problems.join(), /add up to 3 s, not the runtime 8/);
  assert.match(parseBoard("| 1 | 8s | x | - | - | shot |\n").problems.join(), /user's answer/);
});

test("the gate: a final needs an approved storyboard, and a bible when anyone is named or it's a story", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "preprod-")), at = (f) => path.join(d, f), w = (f, t) => fs.writeFileSync(at(f), t);
  const row = (who) => `| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n| 1 | 4s | the bakery | ${who} | - | character |\n\n## The user's answer\n\n> go\n`;
  assert.throws(() => checkPreproduction({}, at), /no storyboard/);
  w("plain.md", row("-")); assert.match(checkPreproduction({ storyboard: "plain.md" }, at).storyboardSha256, /^[0-9a-f]{64}$/);
  assert.throws(() => checkPreproduction({ storyboard: "plain.md", story: true }, at), /a story needs a character bible/);
  w("named.md", row("Pip")); assert.throws(() => checkPreproduction({ storyboard: "named.md" }, at), /names characters, so it needs a character bible/);
  w("bible.md", char("Pip")); assert.throws(() => checkPreproduction({ storyboard: "named.md", bible: "bible.md" }, at), /bible isn't ready[\s\S]*user's answer/);
  w("bible.md", char("Pip") + ok); assert.match(checkPreproduction({ storyboard: "named.md", bible: "bible.md" }, at).bibleSha256, /^[0-9a-f]{64}$/);
});

test("story: --bible feeds the image prompt's character from the cast's Look lines", () => {
  const text = char("Pip", { prop: "a wooden spoon" }) + ok;
  assert.equal(castLook(text), "Pip: tall chef hat, signature colour orange, a wooden spoon, 1990s Saturday morning");
  const s = newStory({ idea: "a bakery at dawn", bible: "bible.md", storyboard: "storyboard.md", bibleText: text, scenes: ["Pip waves"] });
  assert.match(s.character, /Pip: tall chef hat/); assert.equal(s.bible, "bible.md"); assert.equal(s.storyboard, "storyboard.md");
});

test("storyboard from a slides outline, and a labelled sheet from a draft", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "board-")), o = path.join(d, "outline.md");
  fs.writeFileSync(o, "title: Q3\n\n## Intro\n- one\n- two\n\n## Numbers\nstat: 42% | growth\n");
  const md = await boardFromOutline(o), r = parseBoard(md);
  assert.equal(r.shots.length, 2); assert.deepEqual(r.shots.map((s) => s.method), ["slide", "slide"]); assert.ok(r.runtime > 0 && Math.abs(r.total - r.runtime) < 0.2);
  assert.match(r.problems.join(), /user's answer/, "generated, but the user still approves it");
  const v = path.join(d, "draft.mp4"); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=320x180:d=12:r=30", "-pix_fmt", "yuv420p", v]);
  fs.writeFileSync(path.join(d, "board.md"), md); const s = await boardSheet(path.join(d, "board.md"), v, path.join(d, "sheet.png"));
  assert.equal(s.shots, 2); assert.ok(fs.statSync(path.join(d, "sheet.png")).size > 1000);
});
