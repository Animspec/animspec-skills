import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { parseScript, sentencesOf } from "../packages/kit/src/script.mjs";
import { narrate } from "../packages/kit/src/narrate.mjs";
import { align, pauses } from "../packages/kit/src/align.mjs";
import { decodePcm, SR } from "../packages/kit/src/lib.mjs";
const S = `title: Test film

# The beginning

The tape was small. It held thirty minutes a side.[^a] People carried music everywhere.

> "It changed how we listened" — A. Person[^b]

# The end

<!-- opinion -->
It was the best format ever made.

Nobody misses the hiss.

[^a]: A source, Publisher, 1980. https://example.org/a
[^b]: An interview, 2001.
`;
test("a script parses into chapters, sentences, quotes and sources", () => {
  const s = parseScript(S), all = sentencesOf(s);
  assert.equal(s.title, "Test film"); assert.deepEqual(s.chapters.map((c) => c.title), ["The beginning", "The end"]);
  assert.deepEqual(all.map((x) => x.text), ["The tape was small.", "It held thirty minutes a side.", "People carried music everywhere.", "\"It changed how we listened\" — A. Person", "It was the best format ever made.", "Nobody misses the hiss."]);
  assert.deepEqual(all[1].refs, ["a"]); assert.ok(all[3].quote); assert.ok(all[4].opinion); assert.deepEqual(s.problems, []);
});
test("unsourced facts and quotes, broken and unused sources are all reported", () => {
  const p = parseScript("# A\n\nIt sold 100 million copies.\n\n> \"A long enough quotation here\" — Someone\n\nFine.[^x] Also.[^y]\n\n[^y]: A thing\n[^z]: Unused, 1990.\n").problems.join("\n");
  for (const m of ["needs a source: \"It sold 100", "needs a source: \"\\\"A long", "[^x] is cited but not defined", "[^y] needs a link or a year", "[^z] is defined but never cited"]) assert.ok(p.includes(m.replace(/\\"/g, '"')), m);
});
test("abbreviations and decimals don't split sentences", () => {
  assert.deepEqual(sentencesOf(parseScript("# A\n\nDr. Smith paid 4.76 dollars.[^a] Then left.\n\n[^a]: x, 2000.")).map((x) => x.text), ["Dr. Smith paid 4.76 dollars.", "Then left."]);
});
const mac = process.platform === "darwin";
test("narrate: every sentence's time is where its voice is", { skip: !mac && "needs macOS say" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "doc-")), out = path.join(d, "n.wav"), t = narrate(S, out, { rate: 200 });
  const pcm = decodePcm(out), lvl = (a, b) => { let s = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) s += pcm[i] ** 2; return Math.sqrt(s / ((b - a) * SR)); };
  assert.equal(t.words.length, 6); assert.equal(t.sections.length, 2); assert.ok(Math.abs(t.duration - pcm.length / SR) < 0.01);
  for (const w of t.words) assert.ok(lvl(w.t0, w.t1) > 0.02 && lvl(w.t1 + 0.05, w.t1 + 0.35) < 0.002, w.text);
  assert.ok(Math.abs(t.sections[1].start - t.words[3].t1 - 0.2) < 0.01 && t.words[4].t0 - t.sections[1].start > 2);
  fs.rmSync(d, { recursive: true });
});
test("align recovers sentence times from pauses in a reading", { skip: !mac && "needs macOS say" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "doc-")), out = path.join(d, "n.wav"), truth = narrate(S, out, { rate: 210 });
  const got = align(decodePcm(out), S);
  got.words.forEach((w, i) => { assert.ok(Math.abs(w.t0 - truth.words[i].t0) < 0.12 && Math.abs(w.t1 - truth.words[i].t1) < 0.12, `${i}: ${w.t0}-${w.t1} vs ${truth.words[i].t0}-${truth.words[i].t1}`); });
  assert.equal(got.sections.length, 2); assert.ok(Math.abs(got.sections[1].start - truth.sections[1].start) < 0.12, `${got.sections[1].start} vs ${truth.sections[1].start}`);
  assert.throws(() => align(new Float32Array(SR * 2).fill(0.3), S), /pauses/);
  fs.rmSync(d, { recursive: true });
});
test("pauses ignore a short breath", () => { const p = new Float32Array(SR * 2).map((_, i) => (i > SR * 0.9 && i < SR * 0.96 ? 0 : 0.3 * Math.sin(i / 7))); assert.equal(pauses(p).length, 0); });
test("a quote's spoken words leave out its attribution", () => {
  const q = sentencesOf(parseScript("# A\n\n> \"I made a block of wood\" — A. Person, 2013[^a]\n\n[^a]: x, 2013.\n"))[0];
  assert.equal(q.speak, "I made a block of wood"); assert.equal(q.who, "A. Person, 2013");
});
test("narrate leaves room for chapter cards and a closing card", { skip: process.platform !== "darwin" && "needs macOS say" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "doc-")), t = narrate(S, path.join(d, "n.wav"), { rate: 220, chapterGap: 3, lead: 2.5, tail: 5 });
  assert.ok(t.words[0].t0 >= 2.5); assert.ok(t.words[4].t0 - t.words[3].t1 >= 3); assert.ok(t.duration - t.words.at(-1).t1 >= 5); fs.rmSync(d, { recursive: true });
});
test("the sources card lists every cited source, paged to fit", async () => {
  const { sourcesCard } = await import("../packages/kit/src/sources.mjs");
  const many = "# A\n\n" + Array.from({ length: 9 }, (_, i) => `Fact ${i}.[^s${i}]`).join(" ") + "\n\n" + Array.from({ length: 9 }, (_, i) => `[^s${i}]: Source number ${i}, Publisher, 200${i}. https://example.org/${i}`).join("\n");
  const clips = sourcesCard(parseScript(many), { from: 300, to: 600, voice: "Samantha (synthetic)" });
  assert.equal(clips[0].from, 300); assert.equal(clips.at(-1).to, 600); clips.slice(1).forEach((c, i) => assert.equal(c.from, clips[i].to));
  const text = JSON.stringify(clips); for (let i = 0; i < 9; i++) assert.ok(text.includes(`Source number ${i}`)); assert.ok(text.includes("synthetic"));
  const { validateAnimSpec } = await import("animspec"); const v = validateAnimSpec({ background: "black", sequence: clips }); assert.deepEqual([v.errors, v.dropped], [[], []]);
});
test("the sources card wraps long citations into lines that fit, and pages under the layer limit", async () => {
  const { sourcesCard, wrap } = await import("../packages/kit/src/sources.mjs"), url = "https://en.wikipedia.org/wiki/" + "Very_long_article_name_".repeat(8);
  for (const line of wrap(`"A title", Wikipedia, accessed 2026. ${url}`, 60)) assert.ok(line.length <= 60, line);
  const script = { chapters: [{ sentences: [{ refs: Array.from({ length: 6 }, (_, i) => `s${i}`) }] }], sources: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`s${i}`, { text: `Source ${i}, 2020. ${url}` }])) };
  const clips = sourcesCard(script, { from: 0, to: 300 }); assert.ok(clips.length > 1, "paged"); assert.equal(clips.at(-1).to, 300);
  for (const c of clips) { assert.ok(c.layers.length <= 12); for (const l of c.layers) assert.ok(!l.text.includes("\n") && l.text.length <= 100, l.text); }
});
