#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// narrate.mjs <script.md> <narration.wav> <timing.json> [--voice Samantha] [--rate 170]
// Options: --chapter-gap s (room for a chapter card), --lead s (an opening title), --tail s (the sources card).
// A TIMING DRAFT from the macOS `say` engine, one sentence at a time, so every sentence's timing is exact. It sounds
// robotic: never deliver it. The final voice is Kokoro (animspec-audio) or a recording.
import { execFileSync } from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { pathToFileURL } from "node:url";
import { SR, checkTiming, decodePcm, die, sha256, writeJson } from "./lib.mjs";
import { parseScript, sentencesOf } from "./script.mjs";
import { wavFile } from "./wav.mjs";

export const GAP = { sentence: 0.45, chapter: 2.5, lead: 2.5, tail: 5 };

export function narrate(text, out, { voice = "Samantha", rate = 170, chapterGap = GAP.chapter, lead = GAP.lead, tail = GAP.tail } = {}) {
  if (process.platform !== "darwin") throw new Error("narrate needs macOS `say`; voice the final with Kokoro (animspec-audio) or record it and use align.mjs");
  process.stderr.write("narrate: a timing draft with the macOS `say` voice. Don't deliver it: voice the final with Kokoro (animspec-audio) or a recording.\n");
  const s = parseScript(text), all = sentencesOf(s), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "narrate-"));
  const parts = [], words = [], sections = []; let t = lead, last = -1;
  try {
    all.forEach((x, i) => {
      if (x.chapter !== last) { const after = words.length ? words.at(-1).t1 + 0.2 : 0; if (last >= 0) t += chapterGap - GAP.sentence; sections.push({ start: after, label: s.chapters[x.chapter].title || `Chapter ${x.chapter + 1}`, chapter: x.chapter }); last = x.chapter; }
      const f = path.join(tmp, `${i}.aiff`); execFileSync("say", ["-v", voice, "-r", String(rate), "-o", f, (x.speak ?? x.text).replace(/["“”]/g, "")]);
      const pcm = decodePcm(f); let a = 0, b = pcm.length; while (a < b && Math.abs(pcm[a]) < 1e-3) a++; while (b > a && Math.abs(pcm[b - 1]) < 1e-3) b--;
      parts.push({ at: t, pcm: pcm.subarray(a, b) }); words.push({ t0: +t.toFixed(3), t1: +(t + (b - a) / SR).toFixed(3), text: x.text, line: true, ...(x.refs.length ? { refs: x.refs } : {}) }); t += (b - a) / SR + GAP.sentence;
    });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const duration = +(t - GAP.sentence + tail).toFixed(3), pcm = new Float32Array(Math.round(duration * SR));
  for (const p of parts) pcm.set(p.pcm, Math.round(p.at * SR));
  wavFile(out, pcm);
  sections.forEach((c, i) => (c.end = sections[i + 1]?.start ?? duration));
  return checkTiming({ source: "narration", audioSha256: sha256(out), duration, beats: [], sections: sections.map(({ chapter, ...c }) => ({ ...c, start: +c.start.toFixed(3), end: +c.end.toFixed(3), energy: 1 })), words, warnings: [`synthetic voice (${voice}): say so in the credits`] });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [script, out, timing, ...rest] = process.argv.slice(2), opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined), num = (k) => (opt(k) === undefined ? undefined : Number(opt(k)));
  if (!script || !out?.endsWith(".wav") || !timing) die("usage: narrate.mjs <script.md> <narration.wav> <timing.json> [--voice name] [--rate wpm] [--chapter-gap s] [--lead s] [--tail s]", 2);
  try { const t = narrate(fs.readFileSync(script, "utf8"), out, { voice: opt("--voice"), rate: opt("--rate"), chapterGap: num("--chapter-gap"), lead: num("--lead"), tail: num("--tail") }); writeJson(timing, t); console.log(JSON.stringify({ duration: t.duration, chapters: t.sections.length, sentences: t.words.length }, null, 1)); } catch (e) { die(e.message); }
}
