#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// script.mjs check <script.md>: parse a documentary script and check its sources. Exit 1 on any problem.
// Format: "# Chapter" headings; prose; claims carry footnotes "[^id]"; quotes are lines "> text — Who[^id]";
// "[^id]: Title, publisher, year. URL" defines a source. "<!-- opinion -->" before a paragraph exempts it.
// Two or more voices: declare them before the first chapter, the same way as a dialogue script, and start a paragraph
// with the speaker's id or name and a colon. Unmarked paragraphs belong to the first speaker; quotes go to a speaker
// called "quotes" when there is one.
//   speaker host:  kokoro am_michael 1.0 pan -0.2 name "Ada"
//   speaker guest: kokoro af_heart 1.0 pan 0.2 name "Ben"
//   GUEST: Philips showed the Compact Cassette in Berlin in 1963.[^philips]
//
// script.mjs voices <script.md> <dialogue.txt> [--chapter-gap 2.5] [--lead 2.5] [--tail 5]
//   a dialogue script for animspec-audio's dialogue.mjs (one line per sentence, sources stripped, chapter pauses)
// script.mjs timing <script.md> <audio-plan.json> <final.wav> <timing.json>
//   after dialogue.mjs layout and the mix: the documentary timing.json (sentences with sources, chapters, speakers)
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { die, checkTiming, sha256, writeJson } from "./lib.mjs";
import { parseSpeaker } from "./dialogue.mjs";
import path from "node:path";

/** Sentences end at . ! ? (outside a few abbreviations), keeping their footnotes. */
const split = (p) => p.replace(/\s+/g, " ").trim().split(/(?<=(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|e\.g|i\.e|U\.S|No))[.!?]["”’)]?(?:\[\^[\w-]+\])*)\s+(?=["“(]?[A-Z0-9])/).filter(Boolean);
/** A sentence states a fact worth sourcing when it has a number, a year, a quote or a superlative. */
export const looksFactual = (s) => /\d|["“][^"”]{12,}["”]|\b(first|largest|most|only|invented|founded|discovered|percent|million|billion)\b/i.test(s);

export function parseScript(text) {
  const problems = [], sources = {}, chapters = [], used = new Set(), speakers = {}; let title = "", opinion = false, para = [], pausing = 0;
  const who = (raw) => { const m = /^([A-Za-z][\w-]*)\s*:\s+(.*)$/.exec(raw); if (!m) return [null, raw]; const k = m[1].toLowerCase(), id = speakers[k] ? k : Object.keys(speakers).find((i) => speakers[i].name.toLowerCase() === k); return id ? [id, m[2]] : [null, raw]; };
  const body = text.replace(/^\[\^([\w-]+)\]:\s*(.+)$/gm, (_, id, def) => { if (sources[id]) problems.push(`source [^${id}] is defined twice`); sources[id] = { text: def.trim(), url: (/https?:\/\/\S+/.exec(def) ?? [])[0] }; return ""; });
  const flush = () => { if (!para.length) return; if (!chapters.length) chapters.push({ title: "", sentences: [] }); const [spk, raw] = who(para.join(" ")); para = []; const quote = raw.startsWith(">");
    const speaker = Object.keys(speakers).length ? (spk ?? (quote && speakers.quotes ? "quotes" : Object.keys(speakers)[0])) : undefined;
    for (const s of quote ? [raw.replace(/^>\s*/, "")] : split(raw)) { const refs = [...s.matchAll(/\[\^([\w-]+)\]/g)].map((m) => m[1]), clean = s.replace(/\[\^[\w-]+\]/g, "").trim(); refs.forEach((r) => used.add(r));
      const q = quote ? /^["“](.+?)["”]\s*(?:[—–-]+\s*(.+))?$/.exec(clean) : null;
      chapters.at(-1).sentences.push({ text: clean, refs, ...(quote ? { quote: true, speak: q ? q[1] : clean, ...(q?.[2] ? { who: q[2].trim() } : {}) } : {}), ...(opinion ? { opinion: true } : {}), ...(speaker ? { speaker } : {}), ...(pausing ? { pause: pausing } : {}) }); pausing = 0;
      if (!refs.length && !opinion && (quote || looksFactual(clean))) problems.push(`needs a source: "${clean.slice(0, 80)}"`); }
    opinion = false; };
  for (const line of body.split("\n")) {
    if (/^title:\s*/i.test(line) && !chapters.length && !title) { title = line.replace(/^title:\s*/i, "").trim(); continue; }
    if (!chapters.length && /^speaker\s/i.test(line)) { const sp = parseSpeaker(line.trim()); if (sp) speakers[sp.id] = sp.speaker; else problems.push(`can't read "${line.trim()}": speaker <id>: <provider> <voice> [speed] [pan p] [name "Name"]`); continue; }
    if (/^#\s/.test(line)) { flush(); chapters.push({ title: line.replace(/^#\s+/, "").trim(), sentences: [] }); continue; }
    if (/<!--\s*opinion\s*-->/.test(line)) { flush(); opinion = true; continue; }
    { const pm = /<!--\s*pause\s+(\d+(?:\.\d+)?)\s*-->/.exec(line); if (pm) { flush(); pausing = Math.min(30, Number(pm[1])); continue; } }   // silence before the next sentence (a quiz's thinking time)
    if (!line.trim() || /^---\s*$/.test(line)) { flush(); continue; }
    if (line.startsWith(">")) { flush(); para.push(line); flush(); continue; }
    para.push(line.trim());
  }
  flush();
  for (const id of used) if (!sources[id]) problems.push(`[^${id}] is cited but not defined`);
  for (const [id, s] of Object.entries(sources)) { if (!used.has(id)) problems.push(`source [^${id}] is defined but never cited`); if (!s.url && !/\b(1[5-9]|20)\d\d\b/.test(s.text)) problems.push(`source [^${id}] needs a link or a year to be checkable`); }
  if (!chapters.some((c) => c.sentences.length)) problems.push("the script has no sentences");
  for (const c of chapters) if (!c.sentences.length) problems.push(`chapter "${c.title}" is empty`);
  return { title, chapters, sources, speakers, problems };
}
export const sentencesOf = (s) => s.chapters.flatMap((c, ci) => c.sentences.map((x) => ({ ...x, chapter: ci })));

/** A dialogue script (animspec-audio's format) from a documentary script: one line per sentence, spoken text only. */
export function toDialogue(s, { chapterGap = 2.5, lead = 2.5, tail = 5 } = {}) {
  if (!Object.keys(s.speakers).length) throw new Error("declare the voices first: speaker <id>: <provider> <voice> ... before the first chapter");
  const head = [`title: ${s.title}`, ...Object.entries(s.speakers).map(([id, v]) => `speaker ${id}: ${v.provider} ${v.voice}${v.speed ? ` ${v.speed}` : ""}${v.pan !== undefined ? ` pan ${v.pan}` : ""} name "${v.name}"`), `gaps: turn 0.4 same 0.45 head ${lead} tail ${tail}`, "---"];
  const body = []; sentencesOf(s).forEach((x, i, all) => { if (i && x.chapter !== all[i - 1].chapter) body.push(`(pause ${chapterGap})`); if (x.pause) body.push(`(pause ${x.pause})`); body.push(`${x.speaker.toUpperCase()}: ${(x.speak ?? x.text).replace(/["“”]/g, "")}`); });
  return head.concat(body).join("\n") + "\n";
}
/** The documentary timing.json from the laid-out dialogue: every sentence (line: true, sources, speaker), chapters as sections. */
export function timingFromDialogue(s, dialogue, audioFile) {
  const xs = sentencesOf(s), segs = dialogue.segments; if (segs.length !== xs.length) throw new Error(`the dialogue has ${segs.length} lines but the script has ${xs.length} sentences: voice the script again (script.mjs voices)`);
  const words = xs.map((x, i) => ({ t0: segs[i].t0, t1: segs[i].t1, text: x.text, line: true, speaker: x.speaker, ...(x.refs.length ? { refs: x.refs } : {}) }));
  const starts = []; xs.forEach((x, i) => { if (!i || x.chapter !== xs[i - 1].chapter) starts.push({ i, chapter: x.chapter }); });
  const duration = dialogue.duration, sections = starts.map((c, k) => ({ start: k ? +(segs[c.i - 1].t1 + 0.2).toFixed(3) : 0, label: s.chapters[c.chapter].title || `Chapter ${c.chapter + 1}`, energy: 1 }));
  sections.forEach((c, k) => (c.end = sections[k + 1]?.start ?? duration));
  const voices = Object.values(s.speakers).map((v) => `${v.name} (${v.provider} ${v.voice})`).join(", ");
  return checkTiming({ source: "dialogue", audioSha256: sha256(audioFile), duration, beats: [], sections, words, speakers: s.speakers, warnings: [`voices: ${voices}; say in the credits which are synthetic`] });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file, ...rest] = process.argv.slice(2), opt = (k, d) => (rest.includes(k) ? Number(rest[rest.indexOf(k) + 1]) : d), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--"));
  if (cmd === "voices" && file && pos[0]) { const s = parseScript(fs.readFileSync(file, "utf8")); if (s.problems.length) die(`fix the script first:\n- ${s.problems.join("\n- ")}`); fs.writeFileSync(pos[0], toDialogue(s, { chapterGap: opt("--chapter-gap", 2.5), lead: opt("--lead", 2.5), tail: opt("--tail", 5) })); console.log(`wrote ${pos[0]}: ${sentencesOf(s).length} lines, ${Object.keys(s.speakers).length} voices; next: dialogue.mjs plan, voice it, dialogue.mjs layout`); process.exit(0); }
  if (cmd === "timing" && file && pos.length === 3) { try { const s = parseScript(fs.readFileSync(file, "utf8")), d = JSON.parse(fs.readFileSync(path.join(path.dirname(path.resolve(pos[0])), "dialogue.json"), "utf8")), t = timingFromDialogue(s, d, pos[1]); writeJson(pos[2], t); console.log(JSON.stringify({ duration: t.duration, chapters: t.sections.length, sentences: t.words.length, speakers: Object.keys(s.speakers) })); } catch (e) { die(e.message); } process.exit(0); }
  if (cmd !== "check" || !file) die("usage: script.mjs check <script.md> | voices <script.md> <dialogue.txt> | timing <script.md> <audio-plan.json> <final.wav> <timing.json>", 2);
  const s = parseScript(fs.readFileSync(file, "utf8")), n = sentencesOf(s);
  console.log(JSON.stringify({ title: s.title, ...(Object.keys(s.speakers).length ? { speakers: Object.fromEntries(Object.entries(s.speakers).map(([k, v]) => [k, sentencesOf(s).filter((x) => x.speaker === k).length])) } : {}), chapters: s.chapters.map((c) => `${c.title} (${c.sentences.length})`), sentences: n.length, sources: Object.keys(s.sources).length, problems: s.problems }, null, 1));
  process.exitCode = s.problems.length ? 1 : 0;
}
