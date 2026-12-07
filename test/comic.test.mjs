import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { parseComic, layoutPage, drawPage, loadComic, writePages, toDialogue, schedule, renderMotion, PAGE } from "../packages/kit/src/comic.mjs";
import { boardFromComic, parseBoard, parseBible } from "../packages/kit/src/preprod.mjs";

const EX = new URL("../skills/animspec-comic/examples/", import.meta.url).pathname;
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "comic-")); for (const f of ["comic.md", "bible.md"]) fs.copyFileSync(path.join(EX, f), path.join(d, f)); return d; };
const bibleText = fs.readFileSync(path.join(EX, "bible.md"), "utf8");
const probe = (f, k) => execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", `stream=${k}`, "-of", "csv=p=0", f], { encoding: "utf8" }).trim();

test("comic script: pages, panels, balloons, and every problem named", () => {
  const c = parseComic(fs.readFileSync(path.join(EX, "comic.md"), "utf8"), { bibleText });
  assert.deepEqual(c.problems, []);
  assert.equal(c.pages.length, 1); assert.equal(c.pages[0].panels.length, 4);
  assert.deepEqual(c.pages[0].panels.flatMap((p) => p.balloons.map((b) => b.kind)), ["say", "shout", "think"]);
  assert.deepEqual(c.pages[0].panels[2].balloons[0].at, [0.7, 0.55]);
  const bad = (body) => parseComic(`title: x\n\n# Page\n\n## Panel\n${body}\n`, { bibleText }).problems.join("\n");
  assert.match(bad("art: hologram"), /art "hologram"/);
  assert.match(bad("say Rex: hi"), /Rex speaks but is not in the bible/);
  assert.match(bad("say Pip: a\nsay Pip: b\nsay Pip: c\nsay Pip: d\nsay Pip: e"), /at most 4 balloons/);
  assert.match(bad(`say Pip: ${"word ".repeat(40)}`), /over 140 characters/);
  assert.match(bad("sfx: KABOOOOOOOOOOM"), /over 12 letters/);
  assert.match(bad("say Pip: hi, I'm Mickey Mouse"), /original/);
  assert.match(parseComic("# Page\nlayout: 3\n\n## A\n\n## B\n").problems.join(), /layout 3 holds 3 panels, the page has 2/);
  assert.match(parseComic("title: nothing\n").problems.join(), /no panels/);
});

test("page layout: rows of panels inside the page, gutters between", () => {
  const rects = layoutPage({ panels: Array(5).fill({}) }), m = Math.round(PAGE.width * 0.04);
  assert.equal(rects.length, 5);
  assert.deepEqual([...new Set(rects.map((r) => r.y))].length, 3, "2 + 1 + 2");
  for (const r of rects) assert.ok(r.x >= m - 1 && r.y >= m - 1 && r.x + r.w <= PAGE.width - m + 1 && r.y + r.h <= PAGE.height - m + 1);
  assert.equal(layoutPage({ panels: Array(3).fill({}), layout: [2, 1] })[2].w > layoutPage({ panels: Array(3).fill({}), layout: [2, 1] })[0].w, true);
});

test("balloons: text inside its balloon, balloon inside its panel", async () => {
  const c = loadComic(path.join(EX, "comic.md")), { panels } = await drawPage(c, 0, { dir: EX });
  let n = 0;
  for (const p of panels) for (const b of p.balloons) {
    n++; const r = p.rect, t = b.text;
    assert.ok(b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h, `${b.kind} balloon outside its panel`);
    assert.ok(t.x >= b.x && t.y >= b.y && t.x + t.w <= b.x + b.w && t.y + t.h <= b.y + b.h, `${b.kind} text outside its balloon`);
  }
  assert.equal(n, 3);
  const none = await drawPage(c, 0, { dir: EX, show: [0, 1, 2, 3].map(() => ({ balloons: 0, sfx: 0 })) });
  assert.equal(none.panels.flatMap((p) => p.balloons).length, 0, "motion reveals balloons one by one");
});

test("pages: one PNG per page at 1200 x 1800, and a PDF with that many pages", async () => {
  const d = copy(), out = path.join(d, "pages"), pdf = path.join(d, "comic.pdf");
  fs.appendFileSync(path.join(d, "comic.md"), "\n# Page 2\n\n## Panel\nart: stickman wave 0.5 bold accent\nsay Pip: Bread's up!\n");
  const r = await writePages(path.join(d, "comic.md"), out, { pdf });
  assert.equal(r.pages, 2);
  assert.equal(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", r.files[1]], { encoding: "utf8" }).trim(), "1200,1800");
  const raw = fs.readFileSync(pdf, "latin1");
  assert.ok(raw.startsWith("%PDF-1.4")); assert.equal(raw.match(/\/Type \/Page /g).length, 2); assert.match(raw, /\/Count 2/);
});

test("voices and timing: one dialogue line per balloon from the bible, balloons at their spoken times", () => {
  const c = loadComic(path.join(EX, "comic.md")), txt = toDialogue(c);
  assert.match(txt, /speaker pip: kokoro af_heart 0\.95 name "Pip"/); assert.match(txt, /speaker moss: kokoro am_onyx 1\.0 name "Moss"/);
  assert.deepEqual(txt.split("---\n")[1].trim().split("\n"), ["(pause 2.5)", "PIP: Morning, Moss! Ready to rise?", "MOSS: It is THREE in the MORNING.", "PIP: He loves it. He just won't say so."]);
  const dlg = { duration: 12, segments: [{ t0: 3.2, t1: 5 }, { t0: 5.6, t1: 7.4 }, { t0: 8.4, t1: 10.6 }] }, s = schedule(c, dlg);
  assert.deepEqual(s.panels.flatMap((p) => p.balloonAt), [3.2, 5.6, 8.4]);
  for (const p of s.panels) { assert.ok(p.arrive <= (p.balloonAt[0] ?? Infinity), "the panel is on screen before its line"); assert.ok(p.end > p.start); }
  assert.ok(s.duration >= 12);
  assert.throws(() => schedule(c, { segments: [{ t0: 1, t1: 2 }] }), /the voices have 1 lines, the balloons 3/);
});

test("storyboard from the comic: one row per panel, names from the bible, still needs the user's answer", async () => {
  const d = copy(), md = await boardFromComic(path.join(d, "comic.md")), r = parseBoard(md, parseBible(bibleText));
  assert.equal(r.shots.length, 4); assert.ok(r.shots.every((s) => s.method === "comic"));
  assert.ok(Math.abs(r.total - r.runtime) < 0.2); assert.equal(r.named, true);
  assert.deepEqual(r.problems.filter((p) => !/user's answer/.test(p)), []); assert.match(r.problems.join(), /user's answer/);
});

test("motion comic: a draft renders and passes the flash check; a final needs the direction and storyboard", async () => {
  const d = copy(), file = path.join(d, "comic.md"), out = path.join(d, "draft.mp4");
  const r = await renderMotion(file, out, { draft: true });
  assert.equal(r.pass, true, JSON.stringify(r.hits)); assert.equal(r.panels, 4);
  assert.equal(Number(probe(out, "nb_read_frames")), r.frames); assert.equal(probe(out, "width"), "960");
  await assert.rejects(renderMotion(file, path.join(d, "final.mp4")), /no creative direction/);
  fs.writeFileSync(path.join(d, "direction.md"), "# Direction\n\n## The user's answer\n\n> warm and silly\n");
  await assert.rejects(renderMotion(file, path.join(d, "final.mp4")), /storyboard/);
  assert.ok(!fs.existsSync(path.join(d, "final.mp4")));
});

test("comic faces: faces come from the bible, balloons sit over their speaker, bad face words are named", async () => {
  const { parseComic, drawPage, loadComic } = await import("../packages/kit/src/comic.mjs");
  const { parseBible } = await import("../packages/kit/src/preprod.mjs");
  const ex = new URL("../skills/animspec-comic/examples/faces/", import.meta.url).pathname;
  for (const st of ["manga", "pop"]) {
    const comic = loadComic(ex + `comic-${st}.md`);
    assert.equal(comic.pages[0].panels[2].art.faces.length, 2);
    assert.match(comic.pages[0].panels[2].art.faces[1].face, /spiky hair/);
    const page = await drawPage(comic, 0, { dir: ex });
    const [rook, kiri] = page.panels[2].balloons, r = page.panels[2].rect, mid = r.x + r.w / 2;
    assert.ok(rook.x + rook.w / 2 > mid, "Rook (right) has his balloon on the right");
    assert.ok(kiri.x + kiri.w / 2 < mid, "Kiri (left) has hers on the left");
  }
  const bad = parseBible("## Ana\nwho: a\nface: oval, curly hair\nsilhouette: s\ncolour: red\nstyle: s\nvoice: kokoro af_heart 1\nnever: n\n\n## The user's answer\n\n> yes\n");
  assert.ok(bad.problems.some((p) => /Ana: face: .*curly/.test(p)), bad.problems.join("; "));
  const bible = "## Ana\nwho: a\nsilhouette: s\ncolour: red\nstyle: s\nvoice: kokoro af_heart 1\nnever: n\n\n## The user's answer\n\n> yes\n";
  const c = parseComic("bible: b.md\n# P\n## Panel\nart: face Ana@smug\n", { bibleText: bible });
  assert.ok(c.problems.some((p) => /smug/.test(p)));
  assert.ok(c.problems.some((p) => /Ana has no face in the bible/.test(p)));
});
