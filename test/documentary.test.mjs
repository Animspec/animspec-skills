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
  assert.ok(t.sections[1].start > t.words[4 - 1].t1 && t.sections[1].start < t.words[4].t0);
  fs.rmSync(d, { recursive: true });
});
test("align recovers sentence times from pauses in a reading", { skip: !mac && "needs macOS say" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "doc-")), out = path.join(d, "n.wav"), truth = narrate(S, out, { rate: 210 });
  const got = align(decodePcm(out), S);
  got.words.forEach((w, i) => { assert.ok(Math.abs(w.t0 - truth.words[i].t0) < 0.12 && Math.abs(w.t1 - truth.words[i].t1) < 0.12, `${i}: ${w.t0}-${w.t1} vs ${truth.words[i].t0}-${truth.words[i].t1}`); });
  assert.equal(got.sections.length, 2); assert.ok(Math.abs(got.sections[1].start - truth.sections[1].start) < 0.8);
  assert.throws(() => align(new Float32Array(SR * 2).fill(0.3), S), /pauses/);
  fs.rmSync(d, { recursive: true });
});
test("pauses ignore a short breath", () => { const p = new Float32Array(SR * 2).map((_, i) => (i > SR * 0.9 && i < SR * 0.96 ? 0 : 0.3 * Math.sin(i / 7))); assert.equal(pauses(p).length, 0); });
