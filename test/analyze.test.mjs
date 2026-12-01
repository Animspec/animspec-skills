import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyze } from "../skills/animspec-music-video/scripts/analyze.mjs";
import { clicks, drums, pad } from "./synth.mjs";
import { SR, decodePcm } from "../skills/animspec-music-video/scripts/lib.mjs";
const hit = (truth, got) => truth.filter((t) => got.some((g) => Math.abs(g.t - t) <= 0.05)).length / truth.length;
for (const [name, make] of [["clicks", clicks], ["drums", drums]]) for (const bpm of [80, 120, 128, 174]) {
  test(`${name} ${bpm} BPM: tempo, or a reported octave ambiguity`, () => {
    const { pcm, times } = make(bpm, 30), r = analyze(pcm);
    const octave = [1, 2, 0.5].find((k) => Math.abs(r.bpm / (bpm * k) - 1) < 0.01);
    assert.ok(octave, `got ${r.bpm}`);
    if (octave !== 1) assert.ok(r.warnings.some((w) => w.includes("ambiguous")), `${r.bpm} without a warning`);
    const exact = octave === 1 ? r : analyze(pcm, { bpm });
    assert.ok(Math.abs(exact.bpm / bpm - 1) < 0.01, `exact ${exact.bpm}`);
    assert.ok(hit(times, exact.beats) >= 0.95, `recall ${hit(times, exact.beats)}`);
    assert.ok(exact.beats.length <= times.length * 1.05 + 1, "extra beats");
  });
}
test("silence and a pad give warnings, not beats", () => {
  for (const pcm of [new Float32Array(SR * 10), pad(20)]) {
    const r = analyze(pcm);
    assert.equal(r.beats.length, 0); assert.ok(r.warnings.length); assert.equal(r.bpm, undefined);
  }
});
test("finds a section change and labels the return alike", () => {
  const a = drums(120, 12).pcm, q = pad(12), pcm = new Float32Array(a.length * 2 + q.length);
  pcm.set(a, 0); pcm.set(q, a.length); pcm.set(a, a.length + q.length);
  const s = analyze(pcm).sections;
  for (const c of [12, 24]) assert.ok(s.some((x) => Math.abs(x.start - c) < 0.1), JSON.stringify(s));
  assert.equal(s[0].label, s.at(-1).label);
});

test("the demo song: the drop is on its beat, and the breakdown has no invented beats", () => {
  const f = path.join(os.tmpdir(), `amv-song-${process.pid}.wav`);
  execFileSync(process.execPath, [new URL("../examples/make-song.mjs", import.meta.url).pathname, f]);
  const r = analyze(decodePcm(f)); fs.rmSync(f);
  for (const c of [8, 24, 32, 48]) assert.ok(r.sections.some((s) => Math.abs(s.start - c) < 0.06), `${c}: ${r.sections.map((s) => s.start)}`);
  assert.equal(r.beats.filter((b) => b.t > 24.2 && b.t < 31.8).length, 0);
  assert.ok(r.warnings.some((w) => /no audible beat/.test(w)), r.warnings.join("|"));
  assert.ok(Math.abs(r.bpm - 120) < 1.2);
});
