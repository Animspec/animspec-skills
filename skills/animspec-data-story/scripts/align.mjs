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
  // Silence touching either end of the file (within the 10 ms analysis hop and a little more) is lead-in or tail.
  const edge = 0.15, inner = ps.filter((p) => p.a > edge && p.b < dur - edge), start = ps[0]?.a <= edge ? ps[0].b : 0, end = ps.at(-1)?.b >= dur - edge ? ps.at(-1).a : dur;
  if (inner.length < N - 1) throw new Error(`found ${inner.length} pauses for ${N - 1} sentence breaks: read with a clear pause between sentences, or split the recording`);
  // A chapter starts as the pause before it begins, so its card plays inside its own section.
  // Choose N - 1 pauses: close to where the characters say each break falls, longer pauses preferred,
  // and much longer ones at chapter breaks. Dynamic programming, in order.
  const chars = all.map((x) => (x.speak ?? x.text).length + 8), tot = chars.reduce((a, b) => a + b, 0), want = []; let acc = 0;
  // Where each break should fall, measured in voiced time only, so long pauses don't skew every guess.
  const gaps = inner.map((p) => [p.a, p.b]), voiced = end - start - gaps.reduce((s, [a, b]) => s + (b - a), 0);
  const atVoiced = (v) => { let t = start; for (const [a, b] of gaps) { if (t + v <= a) return t + v; v -= a - t; t = b; } return t + v; };
  for (let i = 0; i < N - 1; i++) { acc += chars[i]; want.push(atVoiced((voiced * acc) / tot)); }
  const P = inner.length, cost = (i, j) => { const p = inner[j], mid = want[i] < p.a ? p.a : want[i] > p.b ? p.b : want[i], len = p.b - p.a, chap = all[i + 1].chapter !== all[i].chapter; return ((mid - want[i]) / ((end - start) / N)) ** 2 - 1.5 * Math.min(len, 1) - (chap ? 2.5 * Math.min(len, 1.5) : 0); };
  const best = Array.from({ length: N - 1 }, () => new Float64Array(P).fill(Infinity)), from = Array.from({ length: N - 1 }, () => new Int32Array(P).fill(-1));
  for (let j = 0; j < P; j++) best[0][j] = cost(0, j);
  for (let i = 1; i < N - 1; i++) { let m = Infinity, mj = -1; for (let j = 0; j < P; j++) { if (j > 0 && best[i - 1][j - 1] < m) { m = best[i - 1][j - 1]; mj = j - 1; } if (mj >= 0) { best[i][j] = m + cost(i, j); from[i][j] = mj; } } }
  let j = N > 1 ? best[N - 2].indexOf(Math.min(...best[N - 2])) : -1; const pick = [];
  for (let i = N - 2; i >= 0; i--) { pick.unshift(inner[j]); j = from[i][j]; }
  const words = all.map((x, i) => ({ t0: +(i ? pick[i - 1].b : start).toFixed(3), t1: +(i < N - 1 ? pick[i].a : end).toFixed(3), text: x.text, line: true, ...(x.refs.length ? { refs: x.refs } : {}) }));
  words.forEach((w, i) => { const sec = w.t1 - w.t0, rate = all[i].text.split(/\s+/).length / Math.max(0.1, sec); if (rate > 5 || rate < 1) warnings.push(`sentence ${i + 1} ("${all[i].text.slice(0, 40)}") lasts ${sec.toFixed(1)} s, ${rate.toFixed(1)} words a second: check its edges by ear`); });
  const sections = []; all.forEach((x, i) => { if (!i || x.chapter !== all[i - 1].chapter) sections.push({ start: i ? +(pick[i - 1].a + 0.2).toFixed(3) : 0, label: s.chapters[x.chapter].title || `Chapter ${x.chapter + 1}`, energy: 1 }); });
  sections.forEach((c, i) => (c.end = sections[i + 1]?.start ?? +dur.toFixed(4)));
  return { duration: +dur.toFixed(4), beats: [], sections, words, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [script, audio, out] = process.argv.slice(2);
  if (!script || !audio || !out) die("usage: align.mjs <script.md> <recording> <timing.json>", 2);
  try { const t = checkTiming({ source: "narration", audioSha256: sha256(audio), ...align(decodePcm(audio), fs.readFileSync(script, "utf8")) }); writeJson(out, t); console.log(JSON.stringify({ duration: t.duration, chapters: t.sections.map((c) => `${c.label} ${c.start}`), warnings: t.warnings }, null, 1)); } catch (e) { die(e.message); }
}
