import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { decodeSignalTrack, encodeSignalTrack } from "animspec";
import { analyze } from "../packages/kit/src/analyze.mjs";
import { buildFrames, lines } from "../packages/kit/src/track.mjs";
import { renderProject } from "../packages/kit/src/render.mjs";
import { checkFlash } from "../packages/kit/src/check-flash.mjs";
import { convert } from "../packages/kit/src/suno-timing.mjs";
import { SR, decodePcm, sha256, writeJson } from "../packages/kit/src/lib.mjs";
import { clicks, wav } from "./synth.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "amv-")), at = (f) => path.join(tmp, f);
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const { pcm, times } = clicks(120, 10, 0.5);
wav(at("song.wav"), pcm);
const timing = { source: "local", audioSha256: sha256(at("song.wav")), ...analyze(pcm) };
writeJson(at("timing.json"), timing);
const frames = buildFrames(pcm, timing, 30), enc = encodeSignalTrack({ fps: 30, frames });
fs.writeFileSync(at("track.asft"), enc.data);
fs.writeFileSync(at("direction.md"), "# D\n\n## The user's answer\n\n> yes, B\n");
fs.writeFileSync(at("storyboard.md"), "# S\n\n| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n| 1 | 2s | dots | - | the song | shot |\n\n## The user's answer\n\n> looks right\n");
const project = (name, segs, extra = {}) => {
  const segments = segs.map(([from, to, sequence], i) => { writeJson(at(`${name}${i}.json`), { background: "black", sequence }); return { spec: `${name}${i}.json`, from, to }; });
  writeJson(at(`${name}.json`), { song: "song.wav", timing: "timing.json", track: "track.asft", width: 192, height: 108, seed: 1, direction: "direction.md", storyboard: "storyboard.md", segments, ...extra });
  return at(`${name}.json`);
};
const clip = (from, to, layers = [{ type: "dots" }]) => ({ from, to, layers });

test("the track decodes, is in range and has duration x fps frames", () => {
  const d = decodeSignalTrack(enc.data, enc.sidecar ?? undefined);
  assert.equal(d.frames.length, 300);
  for (const f of d.frames) for (const v of [f.amplitude, f.energy, f.beat, ...f.values]) assert.ok(v >= 0 && v <= 1);
  for (const b of timing.beats) assert.ok(d.frames[Math.round(b.t * 30)].beat > 0.99);
});
test("lyric lines break on gaps and length", () => {
  const w = (t0, text) => ({ t0, t1: t0 + 0.2, text });
  assert.deepEqual(lines([w(0, "a"), w(0.3, "b"), w(2, "c")]).map((l) => l.text), ["a b", "c"]);
});
test("beats land within one frame of the clicks in the muxed file", async () => {
  const p = project("sync", [[0, 300, [clip(0, 300, [{ type: "stickman", style: "bold", drive: "none", action: "idle", bind: { scale: { from: "beat", out: [0.1, 0.9] } } }])]]]);
  const m = await renderProject(p, at("sync.mp4"));
  assert.equal(m.frames, 300); assert.ok(m.delivered, JSON.stringify(m.flash.hits));
  // Picture: mean brightness per encoded frame must peak at each beat. Sound: onsets in the muxed audio.
  const px = execFileSync("ffmpeg", ["-v", "error", "-i", at("sync.mp4"), "-vf", "scale=64:36:flags=area", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 1e8 });
  const lum = Array.from({ length: 300 }, (_, n) => px.subarray(n * 2304, (n + 1) * 2304).reduce((x, y) => x + y, 0) / 2304);
  const got = analyze(decodePcm(at("sync.mp4"))).beats.map((b) => b.t);
  for (const t of times) {
    const c = Math.round(t * 30); let k = Math.max(1, c - 5);
    for (let n = k; n <= Math.min(299, c + 5); n++) if (lum[n] - lum[n - 1] > lum[k] - lum[k - 1]) k = n;
    const sound = got.reduce((x, y) => (Math.abs(y - t) < Math.abs(x - t) ? y : x), 99);
    assert.ok(lum[k] - lum[k - 1] > 1, `no visible jump near ${t}`);
    assert.ok(Math.abs(k / 30 - t) <= 1 / 30 + 0.001, `picture jumps at ${k / 30}, click at ${t}`);
    assert.ok(Math.abs(k / 30 - sound) <= 0.05, `picture ${k / 30}, sound ${sound}`);
  }
});
test("two renders give identical raw frames", async () => {
  const p = project("det", [[0, 60, [clip(0, 30), clip(30, 60, [{ type: "bars" }])]]]);
  const a = await renderProject(p, at("d1.mp4")), b = await renderProject(p, at("d2.mp4"));
  assert.equal(a.segments[0].rawSha256, b.segments[0].rawSha256);
});
test("more than 64 scenes across segments, no missing frames", async () => {
  const seq = (a, n) => Array.from({ length: n }, (_, i) => clip(a + i * 3, a + i * 3 + 3));
  const m = await renderProject(project("many", [[0, 150, seq(0, 50)], [150, 300, seq(150, 50)]], { width: 96, height: 96 }), at("many.mp4"));
  assert.equal(m.frames, 300); assert.equal(m.flash.frames, 300);
});
test("a short starts mid-song with its own audio", async () => {
  const m = await renderProject(project("short", [[120, 240, [clip(120, 240)]]], { width: 90 + 6, height: 170 }), at("short.mp4"));
  assert.equal(m.frames, 120);
  const got = analyze(decodePcm(at("short.mp4")), { bpm: 120 }).beats;
  assert.ok(got.some((b) => Math.abs(b.t - 0.5) < 0.06), JSON.stringify(got));
});
test("bad projects are refused before rendering, with every reason", async () => {
  await assert.rejects(renderProject(project("g1", [[0, 60, [clip(0, 20), clip(30, 60)]]]), at("x.mp4")), /should start at 20/);
  await assert.rejects(renderProject(project("g2", [[0, 60, [clip(0, 60, [{ type: "nope" }])]]]), at("x.mp4")), /not renderable/);
  writeJson(at("flat.json"), { layers: [{ type: "bars" }] });
  const p = project("g3", [[0, 60, [clip(0, 60)]]]), j = JSON.parse(fs.readFileSync(p)); j.segments[0].spec = "flat.json"; writeJson(p, j);
  await assert.rejects(renderProject(p, at("x.mp4")), /must be a sequence/);
});
test("a strobing video is not delivered under its output name", async () => {
  const seq = Array.from({ length: 30 }, (_, i) => clip(i * 3, i * 3 + 3, i % 2 ? [{ type: "dots" }] : [{ type: "dither", colors: "fg", drive: "none" }]));
  fs.writeFileSync(at("strobe.mp4"), "stale");
  const m = await renderProject(project("strobe", [[0, 90, seq]]), at("strobe.mp4"));
  assert.equal(m.delivered, false); assert.ok(!fs.existsSync(at("strobe.mp4"))); assert.ok(m.flash.hits.length);
});
test("the checker reads real video files", async () => {
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=white:s=160x90:r=30:d=2", "-vf", "geq=lum='if(lt(mod(T*5,1),0.5),235,16)':cb=128:cr=128", "-pix_fmt", "yuv420p", at("s.mp4")]);
  assert.equal((await checkFlash(at("s.mp4"))).pass, false);
});
test("Suno conversion keeps bars, drops unplaced words, refuses unknown shapes", () => {
  const a = { status: "complete", bpm: 100, beats: [{ time_s: 0.5, bar_position: 1 }], sections: [{ start_s: 0.2, label: "verse" }, { start_s: 5, label: "chorus" }] };
  const t = convert(a, { status: "complete", words: [{ word: "hi", start_s: 1, end_s: 1.2, success: true }, { word: "x", start_s: 2, end_s: 2, success: false }] }, 10);
  assert.deepEqual(t.sections.map((s) => [s.start, s.end]), [[0, 5], [5, 10]]); assert.equal(t.beats[0].bar, 1); assert.equal(t.words.length, 1); assert.match(t.warnings[0], /1 of 2/);
  assert.throws(() => convert({ ...a, beats: [{ position: 3 }] }, null, 10), /none of/);
  assert.throws(() => convert({ status: "processing" }, null, 10), /not complete/);
});

test("a final render needs the user's recorded answer; a draft does not", async () => {
  const p = (d) => project("dir", [[0, 30, [clip(0, 30)]]], { direction: d });
  await assert.rejects(renderProject(p(undefined), at("y.mp4")), /no creative direction/);
  for (const body of ["# D\n", "## The user's answer\n\n", "## The user's answer\n\nyes\n\n## Next\n> quote elsewhere\n"]) { fs.writeFileSync(at("bad.md"), body); await assert.rejects(renderProject(p("bad.md"), at("y.mp4")), /user's answer/); }
  assert.ok(!fs.existsSync(at("y.mp4")));
  assert.ok((await renderProject(p(undefined), at("z.mp4"), { draft: true })).delivered);
  assert.match((await renderProject(p("direction.md"), at("y.mp4"))).directionSha256, /^[0-9a-f]{64}$/);
});
test("a documentary's final render needs a sourced script; a draft does not", async () => {
  fs.writeFileSync(at("bad.script.md"), "# A\n\nIt sold 100 million copies.\n");
  const p = project("doc", [[0, 30, [clip(0, 30)]]], { direction: "direction.md", script: "bad.script.md" });
  await assert.rejects(renderProject(p, at("doc.mp4")), /unsourced[\s\S]*100 million/);
  assert.ok((await renderProject(p, at("doc-d.mp4"), { draft: true })).delivered);
  fs.writeFileSync(at("good.script.md"), "# A\n\nIt sold 100 million copies.[^s]\n\n[^s]: Report, 1999.\n");
  const q = project("doc2", [[0, 30, [clip(0, 30)]]], { direction: "direction.md", script: "good.script.md" });
  assert.match((await renderProject(q, at("doc2.mp4"))).scriptSha256, /^[0-9a-f]{64}$/);
});
test("a section of a director's production renders final with the production's one check, not its own files", async () => {
  const { productionFrom } = await import("../packages/kit/src/preprod.mjs");
  fs.writeFileSync(at("treatment.md"), `# Treatment: T\n\n## The user's answer\n\n> warm, never grim\n\n## Directions\n\n### A. Map\ngroups: performers, places\n\n### B. Sky\ngroups: the song made visible, atmosphere\n\n### C. Page\ngroups: comic language, words\n\n## The user's pick\n\n> A\n\n## Concept\n\nA walk.\n\n## Director's statement\n\nOne lantern.\n\n## Visual direction\n\nmotif: a lantern\ncolour: #e8a33d\n\n## Sections\n\n| section | from | to | moment | skill | method |\n|---|---|---|---|---|---|\n| intro | 0 | 1 | dusk | animspec-pixel-sprite | pixel |\n| sky | 1 | 2 | chorus | animspec-music-video | shot |\n`);
  fs.writeFileSync(at("prod-board.md"), "# S\n\n| # | length | what we see | who | sound / line | method | section |\n|---|---|---|---|---|---|---|\n| 1 | 1s | dusk | - | piano | pixel | intro |\n| 2 | 1s | stars | - | chorus | shot | sky |\n\n## The user's answer\n\n> yes\n");
  writeJson(at("production.json"), productionFrom(at("treatment.md"), at("production.json"), { storyboard: at("prod-board.md") }));
  const p = project("sec", [[0, 30, [clip(0, 30)]]], { direction: undefined, storyboard: undefined, production: "production.json", section: "sky" });
  const m = await renderProject(p, at("sec.mp4"));
  assert.equal(m.section, "sky"); assert.equal(m.directionSha256, m.treatmentSha256); assert.equal(m.productionSha256, sha256(at("production.json")));
  const bad = project("sec2", [[0, 30, [clip(0, 30)]]], { direction: undefined, storyboard: undefined, production: "production.json", section: "bridge" });
  await assert.rejects(renderProject(bad, at("sec2.mp4")), /section "bridge" is not in the production/);
});

test("final encode review samples cuts and withholds failures while drafts still work", async () => {
  const p = project("review", [[30, 45, [clip(30, 45)]], [45, 60, [clip(45, 60)]]], { review: "plan.json" });
  const out = at("review.mp4"), plan = at("plan.json");
  const read = () => JSON.parse(fs.readFileSync(out + ".review.json"));
  const draft = await renderProject(p, at("review-draft.mp4"), { draft: true });
  assert.equal(draft.review, undefined);
  const samples = Array.from({ length: 30 }, () => ({ states: { lamp: "on" } }));
  samples[21].states.lamp = "off";
  const rules = [{ id: "light stays on", kind: "state", a: "lamp", value: "on" }];
  writeJson(plan, { audio: false, staging: { samples, rules } });
  await assert.rejects(renderProject(p, out), /audio expected false.*light stays on first failed at frame 21/);
  assert.equal(fs.existsSync(out), false);
  assert.ok(read().samples.includes(21));
  samples[21].states.lamp = "on";
  writeJson(plan, { events: [23], staging: { samples, rules } });
  const m = await renderProject(p, out);
  const r = read();
  assert.ok(m.review.automatedPass);
  assert.equal(r.visualReview, "pending");
  assert.equal(r.videoSha256, sha256(out));
  assert.equal(r.staging.checks[0].samples, 30);
  assert.ok(r.pages.every(f => fs.statSync(f).size > 0));
  for (const n of [14, 15, 16, 22, 23, 24]) assert.ok(r.samples.includes(n));
});
