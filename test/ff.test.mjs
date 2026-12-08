import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { ffmpegSync, ffmpegRun, ffprobeSync } from "../packages/kit/src/ff.mjs";

const KIT = path.resolve("packages/kit/src");
const running = () => { try { return execFileSync("pgrep", ["-f", "anullsrc=r=8000"], { encoding: "utf8" }).trim(); } catch { return ""; } };

test("#90 every blocking ffmpeg or ffprobe call in the kit goes through ff.mjs", () => {
  const bad = [];
  for (const f of fs.readdirSync(KIT).filter((f) => f.endsWith(".mjs") && f !== "ff.mjs")) {
    const lines = fs.readFileSync(path.join(KIT, f), "utf8").split("\n");
    lines.forEach((l, i) => { if (/(execFileSync|spawnSync|execSync)\(\s*["'`](ffmpeg|ffprobe)\b/.test(l) || /["'`-]c["'`],\s*`[^`]*\bffmpeg\b/.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(bad, [], "use ffmpegSync, ffmpegRun or ffprobeSync from ff.mjs");
});

test("#90 a never-ending ffmpeg is killed at its timeout and leaves no process behind", () => {
  const t0 = Date.now(), endless = ["-v", "error", "-re", "-f", "lavfi", "-i", "anullsrc=r=8000", "-f", "null", "-"];
  assert.throws(() => ffmpegSync(endless, { timeout: 1500 }), (e) => e.signal === "SIGKILL" || e.code === "ETIMEDOUT");
  const r = ffmpegRun(endless, { timeout: 1500 }); assert.equal(r.signal, "SIGKILL");
  assert.ok(Date.now() - t0 < 15000, "both calls ended near their timeouts");
  assert.equal(running(), "", "no ffmpeg is left running");
});

test("#90 the helpers still work: ffmpeg makes a file, ffprobe reads it, ffmpegRun returns the log", () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fftest-")), "tone.wav");
  try {
    ffmpegSync(["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=440:d=0.5", out]);
    assert.ok(Math.abs(Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out], { encoding: "utf8" })) - 0.5) < 0.05);
    const r = ffmpegRun(["-hide_banner", "-nostats", "-i", out, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    assert.equal(r.status, 0); assert.match(r.stderr, /mean_volume/);
  } finally { fs.rmSync(path.dirname(out), { recursive: true, force: true }); }
});
