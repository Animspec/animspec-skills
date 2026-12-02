#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// sources.mjs card <script.md> <from> <to> [--voice "name (synthetic)"] [--tall]: clips for a closing sources
// card, paged so every source is readable, tiling frames [from, to). Paste them into the last spec's sequence.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs"; import { parseScript } from "./script.mjs";

export function sourcesCard(script, { from, to, voice, tall = false, perPage = tall ? 3 : 4 } = {}) {
  const used = new Set(script.chapters.flatMap((c) => c.sentences.flatMap((s) => s.refs))), list = Object.entries(script.sources).filter(([id]) => used.has(id)).map(([, s]) => s.text);
  if (voice) list.push(`Narration: ${voice}`);
  if (!(Number.isInteger(from) && Number.isInteger(to) && to - from >= 30)) throw new Error("the card needs at least 30 frames");
  const pages = []; for (let i = 0; i < list.length; i += perPage) pages.push(list.slice(i, i + perPage));
  if (!pages.length) pages.push(["No sources cited"]);
  const step = Math.floor((to - from) / pages.length);
  return pages.map((p, i) => ({ from: from + i * step, to: i === pages.length - 1 ? to : from + (i + 1) * step, ...(i ? { transition: { type: "fade", frames: 8 } } : {}), layers: [
    { type: "type-reveal", text: "SOURCES", fontSize: tall ? 56 : 44, y: 0.12, framesPerUnit: 1 },
    { type: "type-reveal", text: p.map((s) => s.replace(/\s+/g, " ")).join("\n"), mode: "line", fontSize: tall ? 30 : 28, y: 0.55, maxWidth: 0.9, framesPerUnit: 1 },
  ] }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file, a, b, ...rest] = process.argv.slice(2), opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
  if (cmd !== "card" || !file || !a || !b) die('usage: sources.mjs card <script.md> <from frame> <to frame> [--voice "Samantha (synthetic)"] [--tall]', 2);
  try { console.log(JSON.stringify(sourcesCard(parseScript(fs.readFileSync(file, "utf8")), { from: Number(a), to: Number(b), voice: opt("--voice"), tall: rest.includes("--tall") }), null, 1)); } catch (e) { die(e.message); }
}
