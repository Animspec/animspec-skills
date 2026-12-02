#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// track.mjs <audio> <timing.json> <track.asft> [--fps 30]: the animspec signal track.
import fs from "node:fs";
import { encodeSignalTrack } from "animspec";
import { pathToFileURL } from "node:url";
import { SR, bandAnalyser, checkTiming, decodePcm, die, readJson, sha256 } from "./lib.mjs";

/** The mouth shape while a word is sung (15-class set: 0 silence, 4 DD, 10 aa, 11 E, 12 ih, 13 oh, 14 ou), by its
 *  first vowel; 0 between words and in the last fifth of each word, so consecutive words read as separate syllables. */
export function visemeAt(words, t) {
  let lo = 0, hi = words.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (words[mid].t0 <= t) lo = mid; else hi = mid - 1; }
  const w = words[lo]; if (!w || t < w.t0 || t >= w.t1 - Math.min(0.08, (w.t1 - w.t0) / 5)) return 0;
  const v = /[aeiouy]/i.exec(w.text)?.[0]?.toLowerCase(); return v ? { a: 10, e: 11, i: 12, y: 12, o: 13, u: 14 }[v] : 4;
}
/** Lyric lines: where the words mark them; otherwise after a 0.6 s gap or 6 words; shown until 0.4 s after its last word. */
export function lines(words = []) {
  const out = [], marked = words.some((w) => w.line);
  for (const w of words) {
    const l = out.at(-1);
    if (!l || (marked ? w.line : w.t0 - l.t1 > 0.6 || l.n >= 6)) out.push({ t0: w.t0, t1: w.t1, n: 1, text: w.text.trim() });
    else { l.t1 = w.t1; l.n++; l.text += ` ${w.text.trim()}`; }
  }
  return out;
}

export function buildFrames(pcm, timing, fps) {
  const count = Math.round(timing.duration * fps), analyse = bandAnalyser(2048, 64), db = [], rms = [];
  for (let n = 0; n < count; n++) {
    const c = Math.round(((n + 0.5) / fps) * SR), h = Math.round(SR / fps / 2);
    db.push(analyse(pcm, c).map((v) => 10 * Math.log10(v + 1e-10)));
    let s = 0; for (let i = c - h; i < c + h; i++) s += (pcm[i] ?? 0) ** 2;
    rms.push(Math.sqrt(s / (2 * h)));
  }
  let top = -100; for (const f of db) for (const v of f) top = Math.max(top, v);
  const ref = [...rms].sort((a, b) => a - b)[Math.floor(0.98 * (count - 1))] || 1;
  const clamp = (v) => Math.max(0, Math.min(1, v)), ls = lines(timing.words);
  const smooth = new Float64Array(64); let amp = 0, energy = 0, b = 0, line = 0, last = -Infinity;
  return db.map((d, n) => {
    const values = d.map((v, k) => (smooth[k] = Math.max(top > -70 ? clamp((v - top + 60) / 60) : 0, smooth[k] * 0.85)));
    const level = clamp(rms[n] / ref);
    amp += (level - amp) * (level > amp ? 0.6 : 0.2); energy += (level - energy) * 0.08;
    while (b < timing.beats.length && Math.round(timing.beats[b].t * fps) <= n) last = Math.round(timing.beats[b++].t * fps);
    const t = n / fps;
    while (line + 1 < ls.length && ls[line + 1].t0 <= t) line++;
    const l = ls[line], f = { index: n, t, values: Float64Array.from(values), spectrum: Float64Array.from(values), amplitude: clamp(amp), energy: clamp(energy), beat: last === -Infinity ? 0 : Math.exp(-(n - last) / fps / 0.12) };
    if (l && t >= l.t0 && t <= l.t1 + 0.4) f.labels = [l.text];
    if (timing.words?.length) f.viseme = visemeAt(timing.words, t);
    return f;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [audio, tf, out, ...rest] = process.argv.slice(2);
  if (!audio || !tf || !out) die("usage: track.mjs <audio> <timing.json> <track.asft> [--fps 30]", 2);
  const fps = rest[0] === "--fps" ? Number(rest[1]) : 30;
  if (!(Number.isInteger(fps) && fps >= 12 && fps <= 60)) die("--fps must be an integer from 12 to 60", 2);
  try {
    const timing = checkTiming(readJson(tf));
    if (timing.audioSha256 !== sha256(audio)) die("timing.json was made from a different audio file");
    const { data, sidecar } = encodeSignalTrack({ fps, frames: buildFrames(decodePcm(audio), timing, fps) });
    fs.writeFileSync(out, data);
    if (sidecar) fs.writeFileSync(`${out}.ndjson`, sidecar); else fs.rmSync(`${out}.ndjson`, { force: true });
    console.log(JSON.stringify({ track: out, fps, frames: Math.round(timing.duration * fps), lyrics: !!sidecar }));
  } catch (e) { die(e.message); }
}
