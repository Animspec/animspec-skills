#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// script.mjs check <script.md>: parse a documentary script and check its sources. Exit 1 on any problem.
// Format: "# Chapter" headings; prose; claims carry footnotes "[^id]"; quotes are lines "> text — Who[^id]";
// "[^id]: Title, publisher, year. URL" defines a source. "<!-- opinion -->" before a paragraph exempts it.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs";

/** Sentences end at . ! ? (outside a few abbreviations), keeping their footnotes. */
const split = (p) => p.replace(/\s+/g, " ").trim().split(/(?<=(?<!\b(?:Mr|Mrs|Ms|Dr|St|vs|e\.g|i\.e|U\.S|No))[.!?]["”’)]?(?:\[\^[\w-]+\])*)\s+(?=["“(]?[A-Z0-9])/).filter(Boolean);
/** A sentence states a fact worth sourcing when it has a number, a year, a quote or a superlative. */
export const looksFactual = (s) => /\d|["“][^"”]{12,}["”]|\b(first|largest|most|only|invented|founded|discovered|percent|million|billion)\b/i.test(s);

export function parseScript(text) {
  const problems = [], sources = {}, chapters = [], used = new Set(); let title = "", opinion = false, para = [];
  const body = text.replace(/^\[\^([\w-]+)\]:\s*(.+)$/gm, (_, id, def) => { if (sources[id]) problems.push(`source [^${id}] is defined twice`); sources[id] = { text: def.trim(), url: (/https?:\/\/\S+/.exec(def) ?? [])[0] }; return ""; });
  const flush = () => { if (!para.length) return; if (!chapters.length) chapters.push({ title: "", sentences: [] }); const raw = para.join(" "); para = []; const quote = raw.startsWith(">");
    for (const s of quote ? [raw.replace(/^>\s*/, "")] : split(raw)) { const refs = [...s.matchAll(/\[\^([\w-]+)\]/g)].map((m) => m[1]), clean = s.replace(/\[\^[\w-]+\]/g, "").trim(); refs.forEach((r) => used.add(r));
      const q = quote ? /^["“](.+?)["”]\s*(?:[—–-]+\s*(.+))?$/.exec(clean) : null;
      chapters.at(-1).sentences.push({ text: clean, refs, ...(quote ? { quote: true, speak: q ? q[1] : clean, ...(q?.[2] ? { who: q[2].trim() } : {}) } : {}), ...(opinion ? { opinion: true } : {}) });
      if (!refs.length && !opinion && (quote || looksFactual(clean))) problems.push(`needs a source: "${clean.slice(0, 80)}"`); }
    opinion = false; };
  for (const line of body.split("\n")) {
    if (/^title:\s*/i.test(line) && !chapters.length && !title) { title = line.replace(/^title:\s*/i, "").trim(); continue; }
    if (/^#\s/.test(line)) { flush(); chapters.push({ title: line.replace(/^#\s+/, "").trim(), sentences: [] }); continue; }
    if (/<!--\s*opinion\s*-->/.test(line)) { flush(); opinion = true; continue; }
    if (!line.trim() || /^---\s*$/.test(line)) { flush(); continue; }
    if (line.startsWith(">")) { flush(); para.push(line); flush(); continue; }
    para.push(line.trim());
  }
  flush();
  for (const id of used) if (!sources[id]) problems.push(`[^${id}] is cited but not defined`);
  for (const [id, s] of Object.entries(sources)) { if (!used.has(id)) problems.push(`source [^${id}] is defined but never cited`); if (!s.url && !/\b(1[5-9]|20)\d\d\b/.test(s.text)) problems.push(`source [^${id}] needs a link or a year to be checkable`); }
  if (!chapters.some((c) => c.sentences.length)) problems.push("the script has no sentences");
  for (const c of chapters) if (!c.sentences.length) problems.push(`chapter "${c.title}" is empty`);
  return { title, chapters, sources, problems };
}
export const sentencesOf = (s) => s.chapters.flatMap((c, ci) => c.sentences.map((x) => ({ ...x, chapter: ci })));

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd !== "check" || !file) die("usage: script.mjs check <script.md>", 2);
  const s = parseScript(fs.readFileSync(file, "utf8")), n = sentencesOf(s);
  console.log(JSON.stringify({ title: s.title, chapters: s.chapters.map((c) => `${c.title} (${c.sentences.length})`), sentences: n.length, sources: Object.keys(s.sources).length, problems: s.problems }, null, 1));
  process.exitCode = s.problems.length ? 1 : 0;
}
