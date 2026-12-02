#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// align.mjs <script.md> <recording> <timing.json>: sentence and chapter times for a recorded narration.
// No speech recognition: the script's sentences are matched to the pauses in the voice, so read the script as
// written, pausing between sentences. Check the result by ear; warnings name the weak spots.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
import { SR, checkTiming, decodePcm, die, sha256, writeJson } from "./lib.mjs";
import { parseScript, sentencesOf } from "./script.mjs";

/** Pauses: runs below a level set from the recording itself, at least `min` seconds long. */
export function pauses(pcm, min = 0.16) {
  const hop = Math.round(SR * 0.01), n = Math.floor(pcm.length / hop), lv = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * hop; k < (i + 1) * hop; k++) s += pcm[k] ** 2; lv[i] = Math.sqrt(s / hop); }
  const loud = [...lv].sort((a, b) => a - b)[Math.floor(n * 0.9)] || 1e-9, th = Math.max(1e-4, loud * 0.06), out = [];
  for (let i = 0, j; i < n; i = j + 1) { for (j = i; j < n && lv[j] < th; j++); if (j > i && (j - i) * 0.01 >= min) out.push({ a: i * 0.01, b: j * 0.01 }); }
  return out;
}

export function align(pcm, text) {
  const s = parseScript(text), all = sentencesOf(s), N = all.length, dur = pcm.length / SR, ps = pauses(pcm), warnings = [];
  const inner = ps.filter((p) => p.a > 0.05 && p.b < dur - 0.05), start = ps[0]?.a <= 0.05 ? ps[0].b : 0, end = ps.at(-1)?.b >= dur - 0.05 ? ps.at(-1).a : dur;
  if (inner.length < N - 1) throw new Error(`found ${inner.length} pauses for ${N - 1} sentence breaks: read with a clear pause between sentences, or split the recording`);
  // Choose N - 1 pauses: close to where the characters say each break falls, longer pauses preferred,
  // and much longer ones at chapter breaks. Dynamic programming, in order.
  const chars = all.map((x) => x.text.length + 8), tot = chars.reduce((a, b) => a + b, 0), want = []; let acc = 0;
  for (let i = 0; i < N - 1; i++) { acc += chars[i]; want.push(start + ((end - start) * acc) / tot); }
  const P = inner.length, cost = (i, j) => { const p = inner[j], mid = (p.a + p.b) / 2, len = p.b - p.a, chap = all[i + 1].chapter !== all[i].chapter; return ((mid - want[i]) / ((end - start) / N)) ** 2 - 1.5 * Math.min(len, 1) - (chap ? 2.5 * Math.min(len, 1.5) : 0); };
  const best = Array.from({ length: N - 1 }, () => new Float64Array(P).fill(Infinity)), from = Array.from({ length: N - 1 }, () => new Int32Array(P).fill(-1));
  for (let j = 0; j < P; j++) best[0][j] = cost(0, j);
  for (let i = 1; i < N - 1; i++) { let m = Infinity, mj = -1; for (let j = 0; j < P; j++) { if (j > 0 && best[i - 1][j - 1] < m) { m = best[i - 1][j - 1]; mj = j - 1; } if (mj >= 0) { best[i][j] = m + cost(i, j); from[i][j] = mj; } } }
  let j = N > 1 ? best[N - 2].indexOf(Math.min(...best[N - 2])) : -1; const pick = [];
  for (let i = N - 2; i >= 0; i--) { pick.unshift(inner[j]); j = from[i][j]; }
  const words = all.map((x, i) => ({ t0: +(i ? pick[i - 1].b : start).toFixed(3), t1: +(i < N - 1 ? pick[i].a : end).toFixed(3), text: x.text, line: true, ...(x.refs.length ? { refs: x.refs } : {}) }));
  words.forEach((w, i) => { const sec = w.t1 - w.t0, rate = all[i].text.split(/\s+/).length / Math.max(0.1, sec); if (rate > 5 || rate < 1) warnings.push(`sentence ${i + 1} ("${all[i].text.slice(0, 40)}") lasts ${sec.toFixed(1)} s, ${rate.toFixed(1)} words a second: check its edges by ear`); });
  const sections = []; all.forEach((x, i) => { if (!i || x.chapter !== all[i - 1].chapter) sections.push({ start: i ? +((pick[i - 1].a + pick[i - 1].b) / 2).toFixed(3) : 0, label: s.chapters[x.chapter].title || `Chapter ${x.chapter + 1}`, energy: 1 }); });
  sections.forEach((c, i) => (c.end = sections[i + 1]?.start ?? +dur.toFixed(4)));
  return { duration: +dur.toFixed(4), beats: [], sections, words, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [script, audio, out] = process.argv.slice(2);
  if (!script || !audio || !out) die("usage: align.mjs <script.md> <recording> <timing.json>", 2);
  try { const t = checkTiming({ source: "narration", audioSha256: sha256(audio), ...align(decodePcm(audio), fs.readFileSync(script, "utf8")) }); writeJson(out, t); console.log(JSON.stringify({ duration: t.duration, chapters: t.sections.map((c) => `${c.label} ${c.start}`), warnings: t.warnings }, null, 1)); } catch (e) { die(e.message); }
}
