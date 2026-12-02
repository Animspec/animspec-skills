import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { RATE, bed, sfx, wav, SFX } from "../packages/kit/src/chip.mjs";
import { checkPlan, cueStart, mixPlan, finish, measure, credits, words } from "../packages/kit/src/audio.mjs";

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), "audiotest-"));
const put = (d, f, buf) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), wav(buf)); };

test("chip: a bed is exactly bars x 4 beats, presets make sound, and the WAV header is right", () => {
  const b = bed({ bpm: 100, bars: 4 }); assert.equal(b.length, Math.round(9.6 * RATE));
  for (const n of Object.keys(SFX)) assert.ok(sfx(n).some((v) => Math.abs(v) > 0.05), n);
  const w = wav(new Float32Array(10)); assert.equal(w.toString("ascii", 0, 4), "RIFF"); assert.equal(w.readUInt32LE(24), RATE); assert.equal(w.length, 64);
  assert.deepEqual(bed({ bpm: 120, bars: 1, seed: 3 }), bed({ bpm: 120, bars: 1, seed: 3 }));
  assert.throws(() => sfx("nope"), /no preset/);
});

test("check: rights, beats, providers and library paperwork", () => {
  const d = dir(), base = { format: "animspec-audio/1", duration: 5, dir: d, rights: "ours" };
  assert.match(checkPlan({ ...base, rights: undefined, cues: [] }).errors.join(), /rights/);
  assert.match(checkPlan({ ...base, cues: [{ id: "a", layer: "sfx", beat: 1, source: { provider: "synth" } }] }, { final: false }).errors.join(), /needs plan.bpm/);
  assert.equal(cueStart({ bpm: 120, offset: 0.5 }, { beat: 2 }), 1.5);
  const lib = { id: "m", layer: "music", at: 0, file: "m.wav", source: { provider: "library", licence: { name: "CC-BY 4.0", url: "https://x" } } };
  put(d, "m.wav", bed({ bpm: 120, bars: 1 }));
  const e = checkPlan({ ...base, cues: [lib] }).errors.join("\n"); assert.match(e, /licence proof/); assert.match(e, /credit/);
  fs.writeFileSync(path.join(d, "proof.html"), "terms"); lib.source.licence = { ...lib.source.licence, proof: "proof.html", credit: "Track by Someone (CC-BY 4.0)" };
  assert.deepEqual(checkPlan({ ...base, cues: [lib] }).errors, []);
  const todo = checkPlan({ ...base, speakers: { n: { provider: "kokoro", voice: "af_heart" } }, cues: [{ id: "v", layer: "voice", at: 1, speaker: "n", text: "Hi.", file: "v.wav" }] }, { final: false }).todo;
  assert.equal(todo[0].provider, "kokoro"); assert.match(todo[0].need, /af_heart.*Hi\./);
  assert.match(credits({ ...base, cues: [lib] }), /Track by Someone/);
});

test("mix places cues, ducks music under voice, and is exactly the picture's length; finish hits the target", () => {
  const d = dir(); put(d, "bed.wav", bed({ bpm: 120, bars: 4 })); put(d, "hit.wav", sfx("hit"));
  const voice = new Float32Array(RATE); for (let i = 0; i < RATE; i++) voice[i] = 0.4 * Math.sin((2 * Math.PI * 220 * i) / RATE); put(d, "v.wav", voice);
  fs.writeFileSync(path.join(d, "v.wav.words.json"), JSON.stringify({ words: [{ t0: 0.1, t1: 0.5, text: "hello" }, { t0: 0.5, t1: 0.9, text: "there" }] }));
  const plan = { format: "animspec-audio/1", duration: 6, bpm: 120, rights: "ours", dir: d, speakers: { n: { provider: "tts" } }, cues: [
    { id: "bed", layer: "music", beat: 0, file: "bed.wav", gain: -6, duck: true, source: { provider: "synth" } },
    { id: "v", layer: "voice", at: 2, speaker: "n", text: "hello there", file: "v.wav" },
    { id: "hit", layer: "sfx", beat: 2, file: "hit.wav", source: { provider: "synth" } }] };
  assert.deepEqual(checkPlan(plan).errors, []);
  const m = mixPlan(plan, path.join(d, "mix.wav")); assert.equal(m.cues.length, 3);
  const bytes = fs.statSync(path.join(d, "mix.wav")).size; assert.ok(Math.abs((bytes - 44) / (48000 * 4) - 6) < 0.01, `${bytes}`);
  const r = finish(path.join(d, "mix.wav"), path.join(d, "final.wav"), { lufs: -16, tp: -1.5 }); assert.equal(r.ok, true, JSON.stringify(r.after));
  assert.ok(Math.abs(measure(path.join(d, "final.wav")).lufs + 16) <= 1);
  const w = words(plan); assert.deepEqual(w.words.map((x) => [x.t0, x.text]), [[2.1, "hello"], [2.5, "there"]]);
  delete plan.cues[1].file; plan.cues[1].file = "v.wav"; fs.rmSync(path.join(d, "v.wav.words.json")); const est = words(plan);
  assert.equal(est.words.length, 2); assert.ok(est.words.every((x) => x.estimated && x.t0 >= 2 && x.t1 <= 3.01)); assert.match(est.notes[0], /estimated/);
});

import { parseScript, scriptToPlan, layout, captions } from "../packages/kit/src/dialogue.mjs";
test("dialogue: a script becomes ordered voice cues; layout times turns from the audio; captions carry names", () => {
  const s = parseScript(`title: T\nspeaker a: kokoro af_heart 1.0 pan -0.3 name "Ann"\nspeaker b: tts x\n---\nA: Hello there, friend.\n(pause 0.5)\nB (quick): Hi.\nA (over): Yes.\n`);
  assert.deepEqual(s.lines.map((l) => [l.speaker, l.pause, l.quick, l.over]), [["a", 0, false, false], ["b", 0.5, true, false], ["a", 0, false, true]]);
  assert.throws(() => parseScript("---\nZ: hi"), /not declared/); assert.throws(() => parseScript("speaker a: kokoro v\n---\nA (loud): hi"), /unknown direction/);
  const d = dir(), plan = { ...scriptToPlan(s), dir: d, rights: "ours" }, tone = (sec) => { const b = new Float32Array(Math.round(RATE * (sec + 0.6))); for (let i = Math.round(RATE * 0.3); i < Math.round(RATE * (0.3 + sec)); i++) b[i] = 0.3 * Math.sin((2 * Math.PI * 200 * i) / RATE); return b; };
  plan.cues.forEach((c, i) => put(d, c.file, tone([1.0, 0.5, 0.4][i])));
  const r = layout(plan), [g1, g2, g3] = r.segments;
  assert.ok(Math.abs(g1.t0 - 0.6) < 0.05, `first line starts after the head: ${g1.t0}`);
  assert.ok(Math.abs(g2.t0 - g1.t1 - 0.6) < 0.06, `pause 0.5 + quick 0.1: ${g2.t0 - g1.t1}`);
  assert.ok(g3.t0 < g2.t1, "an (over) line starts before the previous one ends");
  assert.equal(plan.cues[0].pan, -0.3); assert.ok(plan.duration > g3.t1);
  const srt = captions(r.segments), vtt = captions(r.segments, true);
  assert.match(srt, /^1\n00:00:00,6\d\d --> .*\nAnn: Hello there, friend\./); assert.match(vtt, /^WEBVTT[\s\S]*<v B>Hi\./);
});
