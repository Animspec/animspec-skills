#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Loop tools: make, check and extend seamless loops (lofi scenes, ambient beds, idle animations).
//
//   node loop.mjs seam video <loop.mp4>                     does the last frame flow into the first?
//   node loop.mjs seam audio <loop.wav> [--bpm B]           does the end flow into the start (level, spectrum, click)?
//   node loop.mjs cut <track> <out.wav> --bpm B --bars K [--offset S | --timing timing.json]
//                                                           the whole-bar section that loops best, crossfaded at the seam
//   node loop.mjs extend <loop.mp4> <out.mp4> --to 3m [--audio loop.wav]
//                                                           repeat a checked loop to a length; flash check + loudness on the result
//
// In scene code, use cyc/wave with a whole number of repeats per loop, so every motion returns to its start on the last frame.
import fs from "node:fs"; import path from "node:path"; import { execFileSync, spawnSync } from "node:child_process"; import { pathToFileURL } from "node:url";
import { fft } from "./lib.mjs";
import { checkFlash } from "./check-flash.mjs";
import { measure } from "./audio.mjs";

/** How many times a motion with a period of about `period` frames repeats in a loop of N frames (a whole number, at least 1). */
export const loopSafe = (period, N) => Math.max(1, Math.round(N / period));
/** 0..1, repeating exactly `times` times in N frames (times is rounded, so a loop can't drift). */
export const cyc = (f, times, N) => ((((f * Math.round(times)) % N) + N) % N) / N;
/** A sine repeating exactly `times` times in N frames. */
export const wave = (f, times, N, ph = 0) => Math.sin(cyc(f, times, N) * Math.PI * 2 + ph);

const median = (a) => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0; };

/** Picture seam: the change from the last frame to the first against the loop's typical frame-to-frame change.
 *  pass when the wrap is no bigger than 2.5x the median step (or under 1 grey level for a nearly still loop). */
export function seamVideo(file, { w = 64, h = 36 } = {}) {
  const raw = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-map", "0:v:0", "-vf", `scale=${w}:${h}:flags=area`, "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 2 ** 31 - 1 }), n = Math.floor(raw.length / (w * h));
  if (n < 3) throw new Error(`${file}: need at least 3 frames for a seam check`);
  const fr = (i) => raw.subarray(i * w * h, (i + 1) * w * h), diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  const steps = []; for (let i = 1; i < n; i++) steps.push(diff(fr(i - 1), fr(i)));
  const wrap = diff(fr(n - 1), fr(0)), med = median(steps), limit = Math.max(2.5 * med, 1);
  return { frames: n, wrap: +wrap.toFixed(2), medianStep: +med.toFixed(2), ratio: +(wrap / (med || 1e-9)).toFixed(2), pass: wrap <= limit };
}

function pcm(file, { rate = 48000, ch = 1 } = {}) {
  const b = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-map", "0:a:0", "-ac", String(ch), "-ar", String(rate), "-f", "f32le", "-"], { maxBuffer: 2 ** 31 - 1 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3)));
}
const W = 2048;
function frameStats(x, at) {   // level (dB) and a normalised magnitude spectrum of the W samples starting at `at` (wrapping)
  const re = new Float64Array(W), im = new Float64Array(W); let e = 0;
  for (let i = 0; i < W; i++) { const v = x[(((at + i) % x.length) + x.length) % x.length]; e += v * v; re[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W)); }
  fft(re, im); const mag = new Float64Array(W / 2); let t = 0; for (let k = 0; k < W / 2; k++) { mag[k] = Math.hypot(re[k], im[k]); t += mag[k]; }
  if (t > 0) for (let k = 0; k < mag.length; k++) mag[k] /= t;
  return { db: 10 * Math.log10(e / W + 1e-12), mag };
}
const specDist = (a, b) => { let s = 0; for (let k = 0; k < a.mag.length; k++) s += Math.abs(a.mag[k] - b.mag[k]); return s / 2; };   // 0 same .. 1 disjoint
function jump(x, p) { const a = frameStats(x, p - W), b = frameStats(x, p); return { db: Math.abs(a.db - b.db), spec: specDist(a, b) }; }

/** Sound seam: level and spectrum just before the end against just after the start, and the sample step at the wrap.
 *  Each is judged against the same measure taken inside the loop: at every beat line when `bpm` is known (a loop cut on a
 *  bar line opens on an attack, and so does every beat), else at 64 even points. Limits: 1.5x the 90th percentile. */
export function seamAudio(file, { bpm } = {}) {
  const rate = 48000, x = pcm(file, { rate }); if (x.length < W * 4) throw new Error(`${file}: too short for a seam check`);
  const pts = []; if (bpm > 0) { const beat = (60 / bpm) * rate; for (let p = beat; p < x.length - W; p += beat) if (p > W) pts.push(Math.round(p)); }
  if (pts.length < 4) { pts.length = 0; for (let i = 0; i < 64; i++) pts.push(W + Math.floor(((x.length - 2 * W) * (i + 0.5)) / 64)); }
  const inside = pts.map((p) => jump(x, p)), wrap = jump(x, x.length), p90 = (a) => { const t = [...a].sort((u, v) => u - v); return t[Math.floor(t.length * 0.9)]; };
  const steps = new Float32Array(x.length - 1); for (let i = 1; i < x.length; i++) steps[i - 1] = Math.abs(x[i] - x[i - 1]);
  const p99 = [...steps].sort((p, q) => p - q)[Math.floor(steps.length * 0.99)], click = Math.abs(x[0] - x[x.length - 1]);
  const lim = { db: Math.max(1.5 * p90(inside.map((j) => j.db)), 1.5), spec: Math.max(1.5 * p90(inside.map((j) => j.spec)), 0.08), click: p99 * 1.5 + 0.01 };
  const r = { db: +wrap.db.toFixed(2), spec: +wrap.spec.toFixed(3), click: +click.toFixed(4), against: bpm > 0 && pts.length >= 4 ? `${pts.length} beat lines` : "64 even points", limits: { db: +lim.db.toFixed(2), spec: +lim.spec.toFixed(3), click: +lim.click.toFixed(4) } };
  return { ...r, pass: wrap.db <= lim.db && wrap.spec <= lim.spec && click <= lim.click };
}

function wav16(file, data, rate, ch) {   // interleaved float -> 16-bit PCM WAV
  const n = data.length, b = Buffer.alloc(44 + n * 2), s = (o, t) => b.write(t, o);
  s(0, "RIFF"); b.writeUInt32LE(36 + n * 2, 4); s(8, "WAVE"); s(12, "fmt "); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * ch * 2, 28); b.writeUInt16LE(ch * 2, 32); b.writeUInt16LE(16, 34); s(36, "data"); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(data[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(file, b);
}

/** The whole-bar section of `track` (bars long, starting on a bar line) whose end best flows back into its start: what follows
 *  its end in the song is compared with what follows its start. The seam gets an equal-power crossfade (`xfade` seconds) from
 *  the audio just past the end into the start, so the output is exactly bars x 4 beats long. */
export function cutLoop(track, out, { bpm, bars, offset = 0, xfade = 0.02, rate = 48000 } = {}) {
  if (!(bpm > 0 && bars > 0)) throw new Error("cut needs --bpm and --bars");
  const mono = pcm(track, { rate }), bar = (240 / bpm) * rate, len = Math.round(bars * bar), xf = Math.round(xfade * rate), cands = [];
  for (let i = 0; ; i++) { const s = Math.round(offset * rate + i * bar); if (s + len + Math.max(xf, W) > mono.length) break; if (s < 0) continue;
    const a = frameStats(mono, s + len), b = frameStats(mono, s); cands.push({ bar: i, start: s, score: specDist(a, b) + Math.abs(a.db - b.db) / 20 }); }
  if (!cands.length) throw new Error(`${track} is shorter than ${bars} bars at ${bpm} BPM (plus the crossfade)`);
  const best = cands.reduce((p, q) => (q.score < p.score ? q : p)), st = pcm(track, { rate, ch: 2 }), o = new Float32Array(len * 2);
  for (let i = 0; i < len; i++) for (let c = 0; c < 2; c++) {
    let v = st[(best.start + i) * 2 + c];
    if (i < xf) { const t = (i + 0.5) / xf, tail = st[(best.start + len + i) * 2 + c]; v = v * Math.sin((t * Math.PI) / 2) + tail * Math.cos((t * Math.PI) / 2); }
    o[i * 2 + c] = v;
  }
  wav16(out, o, rate, 2);
  return { out, startBar: best.bar, start: +(best.start / rate).toFixed(4), seconds: +(len / rate).toFixed(4), score: +best.score.toFixed(3), candidates: cands.length };
}

const probeDur = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim());
/** Repeat a loop video to `to` seconds without re-rendering (picture stream-copied). With `audio`, that loop is repeated
 *  under it and encoded once, with a short fade at the file's start and end. The result is flash-checked (named `out` only
 *  if it passes) and its loudness measured against `lufs` and a -1 dBTP peak (loudness.ok; normalise the loop first). */
export async function extend(video, out, { to, audio, fadeOut = 1.5, lufs = -14 } = {}) {
  const len = probeDur(video); if (!(to > len)) throw new Error(`--to (${to}s) must be longer than the loop (${len.toFixed(2)}s)`);
  const times = Math.ceil(to / len), unchecked = out.replace(/\.mp4$/i, "") + ".unchecked.mp4";
  const args = ["-nostdin", "-v", "error", "-y", "-stream_loop", String(times - 1), "-i", video];
  // the file's own edges get a short fade (an encoder starting mid-music at full level overshoots); the loop seams inside are untouched
  if (audio) args.push("-stream_loop", "-1", "-i", audio, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", `afade=t=in:d=0.03,afade=t=out:st=${Math.max(0, to - fadeOut)}:d=${fadeOut}`, "-c:a", "aac", "-b:a", "192k");
  else args.push("-map", "0", "-c", "copy");
  args.push("-t", String(to), unchecked);
  const r = spawnSync("ffmpeg", args, { encoding: "utf8", timeout: 600000 }); if (r.status !== 0) throw new Error(`ffmpeg: ${(r.stderr ?? "").trim().split("\n").slice(-2).join(" ")}`);
  const flash = await checkFlash(unchecked); if (!flash.pass) return { video: unchecked, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(unchecked, out); let loud = null; try { loud = measure(out); loud.ok = Math.abs(loud.lufs - lufs) <= 1 && loud.truePeak <= -1; if (!loud.ok) loud.fix = "run audio.mjs finish on the loop audio first (normalise one loop, then extend)"; } catch { /* no audio */ }
  return { video: out, pass: true, loops: times, seconds: +probeDur(out).toFixed(3), frames: flash.frames, loudness: loud };
}

const secs = (s) => { const m = /^(\d+(?:\.\d+)?)(h|m|s)?$/.exec(String(s)); if (!m) throw new Error(`length "${s}": use 180, 180s, 3m or 1h`); return Number(m[1]) * { h: 3600, m: 60, s: 1, undefined: 1 }[m[2]]; };
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  try {
    let r;
    if (cmd === "seam" && pos[0] === "video") r = seamVideo(pos[1]);
    else if (cmd === "seam" && pos[0] === "audio") r = seamAudio(pos[1], { bpm: Number(flag("bpm", 0)) });
    else if (cmd === "cut") { const tm = flag("timing"), offset = tm ? JSON.parse(fs.readFileSync(tm, "utf8")).beats?.[0]?.t ?? 0 : Number(flag("offset", 0)); r = cutLoop(pos[0], pos[1], { bpm: Number(flag("bpm")), bars: Number(flag("bars")), offset }); r.seam = seamAudio(pos[1], { bpm: Number(flag("bpm")) }); }
    else if (cmd === "extend") r = await extend(pos[0], pos[1], { to: secs(flag("to")), audio: flag("audio") });
    else { console.error("usage: loop.mjs seam video|audio <file> | cut <track> <out.wav> --bpm B --bars K [--offset S|--timing t.json] | extend <loop.mp4> <out.mp4> --to 3m [--audio loop.wav]"); process.exit(2); }
    console.log(JSON.stringify(r, null, 1)); if (r.pass === false || r.seam?.pass === false) process.exitCode = 3;
  } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
