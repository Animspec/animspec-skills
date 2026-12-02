// The shapes here follow a real response (2026-12-01); the words are invented.
import test from "node:test";
import assert from "node:assert/strict";
import { convert } from "../packages/kit/src/suno-timing.mjs";
import { lines } from "../packages/kit/src/track.mjs";
const w = (word, start_s, end_s = start_s + 0.3) => ({ word, start_s, end_s, success: true, p_align: 1 });
const beats = Array.from({ length: 40 }, (_, i) => ({ time_s: 0.03 + i * 0.5, bar_position: (i % 4) + 1 }));
const go = (words, sections = [{ start_s: 0, end_s: 20.2, label: "A" }]) => convert({ status: "complete", bpm: 120, beats, sections }, words && { status: "complete", words }, 20);
test("word pieces are joined, and trailing punctuation goes back to its word", () => {
  const t = go([w("\n\nPur", 2), w("ple", 2.3), w(" sky", 2.7), w(".\nNo", 4), w(" one", 4.4), w("’s", 4.7), w(" here", 5), w(".\n\nGone.\n\n", 8)]);
  assert.deepEqual(t.words.map((x) => x.text), ["Purple", "sky.", "No", "one’s", "here.", "Gone."]);
  assert.equal(t.words[0].t0, 2); assert.ok(Math.abs(t.words[0].t1 - 2.6) < 1e-6);
});
test("lyric lines follow Suno's line breaks", () => {
  const t = go([w("\nOne", 1), w(" two", 1.3), w("\nThree", 1.6), w(" four", 1.9), w(" five", 2.2)]);
  assert.deepEqual(lines(t.words).map((l) => l.text), ["One two", "Three four five"]);
});
test("a stray heading is reported and left out", () => {
  const t = go([w("Lyrics", 0), w("\n\nHello", 5)]);
  assert.deepEqual(t.words.map((x) => x.text), ["Hello"]); assert.ok(t.warnings.some((x) => /heading/.test(x)));
});
test("squeezed runs are reported, with their time", () => {
  const t = go([w("\nFine", 1), w("\nAll", 9, 9.08), w(" of", 9.08, 9.16), w(" this", 9.16, 9.24), w(" squeezed", 9.24, 9.32), w("\nNext", 12)]);
  assert.ok(t.warnings.some((x) => /9\.0/.test(x) && /rushed/.test(x)), t.warnings.join("|"));
  assert.ok(!go([w("\nFine", 1), w(" thanks", 1.4)]).warnings.length);
});
test("section edges move to the nearest beat, not to a farther bar start", () => {
  const t = go(null, [{ start_s: 0, label: "A" }, { start_s: 7.95, label: "B" }, { start_s: 12.5, label: "C" }]);
  assert.deepEqual(t.sections.map((s) => +s.start.toFixed(2)), [0, 8.03, 12.53]);
});
test("a piece can end one word and start the next; quotes and brackets stay with their word", () => {
  const t = go([w('"Go', 1), w(" th", 1.3), w("i", 1.5), w("s, w", 1.7), w("ay", 1.9), w('"\n\n"Then', 3), w(" (what", 3.4), w(")\nStop", 4), w('less"\n\n', 4.3)]);
  assert.deepEqual(t.words.map((x) => x.text), ['"Go', "this,", 'way"', '"Then', "(what)", 'Stopless"']);
  assert.deepEqual(lines(t.words).map((l) => l.text), ['"Go this, way"', '"Then (what)', 'Stopless"']);
  assert.equal(t.words[2].t0, 1.7);
});
test("a hyphen-chained line becomes words; an ordinary hyphenated word does not", () => {
  const t = go([w("\nRun", 1), w("-I", 1.2), w("'", 1.3), w("m", 1.4), w("-in", 1.5), w("-the", 1.6), w("-rain", 1.7), w("\nwell", 3), w("-known", 3.2)]);
  assert.deepEqual(t.words.map((x) => x.text), ["Run", "I'm", "in", "the", "rain", "well-known"]);
  assert.equal(t.words[1].t0, 1.2); assert.ok(t.warnings.some((x) => /hyphen/.test(x)));
});
test("inconsistent bar lengths are reported", () => {
  const mk = (bars) => convert({ status: "complete", time_signature: 4, bpm: 120, sections: [], beats: bars.map((b, i) => ({ time_s: 0.1 + i * 0.5, bar_position: b })) }, null, 20);
  assert.ok(mk([1, 2, 1, 2, 1, 2, 3, 4, 1, 2, 3, 4, 1]).warnings.some((x) => /bars/.test(x)));
  assert.ok(!mk([3, 4, 1, 2, 3, 4, 1, 2, 3, 4, 1, 2]).warnings.some((x) => /bars/.test(x)));
});
test("a slow tempo warns that it may be counted at half speed", () => {
  const at = (bpm) => convert({ status: "complete", bpm, beats, sections: [] }, null, 20).warnings.some((x) => /half/.test(x));
  assert.ok(at(70.8)); assert.ok(!at(121));
});
test("a section edge prefers the bar start when it is close, and warns when it splits a line", () => {
  const beats4 = Array.from({ length: 40 }, (_, i) => ({ time_s: 0.03 + i * 0.5, bar_position: (i % 4) + 1 }));
  const t = convert({ status: "complete", bpm: 120, beats: beats4, sections: [{ start_s: 0, label: "A" }, { start_s: 7.7, label: "B" }] }, { status: "complete", words: [w("\nOne", 7.2, 7.5), w(" two", 7.6, 8.4)] }, 20);
  assert.equal(t.sections[1].start, 8.03); // beat 4 is at 7.53; the bar starts at 8.03, 0.33 beats past Suno's edge
  assert.ok(t.warnings.some((x) => /splits/.test(x)), t.warnings.join("|"));
});
