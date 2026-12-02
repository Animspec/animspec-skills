import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { loopSafe, cyc, wave, seamVideo, seamAudio, cutLoop, extend } from "../packages/kit/src/loop.mjs";
import { bed, wav, RATE } from "../packages/kit/src/chip.mjs";

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), "looptest-"));
function video(file, n, xAt, fps = 30) {   // a 160x90 grey picture with a bright square at x = xAt(f)
  const w = 160, h = 90, buf = Buffer.alloc(w * h * n);
  for (let f = 0; f < n; f++) { const x0 = Math.round(xAt(f)); for (let y = 30; y < 60; y++) for (let x = x0; x < x0 + 30; x++) if (x >= 0 && x < w) buf[f * w * h + y * w + x] = 230; }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${w}x${h}`, "-r", String(fps), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "12", file], { input: buf });
}
const pcmWav = (file, n, fn) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = fn(i); fs.writeFileSync(file, wav(b)); };

test("loop helpers: whole repeats per loop, so the frame after the last is the first", () => {
  assert.equal(loopSafe(100, 864), 9); assert.equal(loopSafe(5000, 864), 1);
  for (const t of [1, 3, 7.4]) { assert.equal(cyc(864, t, 864), cyc(0, t, 864)); assert.ok(Math.abs(wave(864, t, 864, 0.3) - wave(0, t, 864, 0.3)) < 1e-9); }
  assert.ok(cyc(-1, 1, 10) >= 0);
});

test("seam video: a circular motion passes, a slide that jumps back fails", () => {
  const d = dir(), ok = path.join(d, "ok.mp4"), bad = path.join(d, "bad.mp4");
  video(ok, 60, (f) => 65 + 40 * Math.sin((2 * Math.PI * f) / 60)); video(bad, 60, (f) => f * 2);
  const a = seamVideo(ok), b = seamVideo(bad);
  assert.equal(a.frames, 60); assert.ok(a.pass, JSON.stringify(a)); assert.equal(b.pass, false, JSON.stringify(b)); assert.ok(b.ratio > 5);
});

test("seam audio: whole cycles pass; a level ramp and a phase click fail", () => {
  const d = dir(), n = RATE * 2, f = (p) => path.join(d, p);
  pcmWav(f("ok.wav"), n, (i) => 0.4 * Math.sin((2 * Math.PI * 440 * i) / RATE));                     // 880 whole cycles
  pcmWav(f("ramp.wav"), n, (i) => (0.05 + 0.6 * (i / n)) * Math.sin((2 * Math.PI * 440 * i) / RATE));
  pcmWav(f("click.wav"), n, (i) => 0.4 * Math.sin((2 * Math.PI * 440.25 * i) / RATE + 1.2));         // ends half a cycle off
  assert.ok(seamAudio(f("ok.wav")).pass, JSON.stringify(seamAudio(f("ok.wav"))));
  assert.equal(seamAudio(f("ramp.wav")).pass, false); assert.equal(seamAudio(f("click.wav")).pass, false);
});

test("cut: a whole-bar section on a bar line, exactly bars long, that loops cleanly", () => {
  const d = dir(), src = path.join(d, "bed.wav"), out = path.join(d, "loop.wav");
  fs.writeFileSync(src, wav(bed({ bpm: 120, bars: 8, seed: 2 })));
  const r = cutLoop(src, out, { bpm: 120, bars: 2 });
  assert.equal(r.seconds, 4); assert.equal(Math.abs((r.start / 2) - Math.round(r.start / 2)) < 1e-6, true);
  const len = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out], { encoding: "utf8" }));
  assert.ok(Math.abs(len - 4) < 0.002, String(len)); assert.ok(seamAudio(out, { bpm: 120 }).pass, JSON.stringify(seamAudio(out, { bpm: 120 })));
  const off = path.join(d, "off.wav"); fs.writeFileSync(off, wav(bed({ bpm: 120, bars: 8, seed: 2 }).slice(0, Math.round(3.3 * RATE)))); assert.equal(seamAudio(off, { bpm: 120 }).pass, false);   // cut mid-bar
  assert.throws(() => cutLoop(src, out, { bpm: 120, bars: 9 }), /shorter than 9 bars/);
});

test("extend: a 1 s loop repeated to 3 s, stream-copied, flash-checked", async () => {
  const d = dir(), v = path.join(d, "loop.mp4"), a = path.join(d, "loop.wav"), out = path.join(d, "long.mp4");
  video(v, 30, (f) => 65 + 40 * Math.sin((2 * Math.PI * f) / 30)); pcmWav(a, RATE, (i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / RATE));
  const r = await extend(v, out, { to: 3, audio: a });
  assert.equal(r.pass, true); assert.equal(r.loops, 3); assert.equal(r.frames, 90); assert.ok(Math.abs(r.seconds - 3) < 0.05); assert.ok(Number.isFinite(r.loudness.lufs));
  await assert.rejects(extend(v, out, { to: 0.5 }), /must be longer/);
});
