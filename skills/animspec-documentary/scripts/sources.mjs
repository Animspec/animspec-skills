#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// sources.mjs card <script.md> <from> <to> [--voice "name (synthetic)"] [--tall]: clips for a closing sources
// card, paged so every source is readable, tiling frames [from, to). Paste them into the last spec's sequence.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs"; import { parseScript } from "./script.mjs";

/** Wrap text to lines of at most n characters, breaking long tokens (URLs) after a slash or every n characters. */
export function wrap(text, n) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").flatMap((w) => { const out = []; while (w.length > n) { let k = w.lastIndexOf("/", n - 1); if (k < n / 3) k = n - 1; out.push(w.slice(0, k + 1)); w = w.slice(k + 1); } return [...out, w]; });
  const lines = []; let line = ""; for (const w of words) { if (line && line.length + 1 + w.length > n) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w; } if (line) lines.push(line); return lines;
}
/** Clips for the closing card. type-reveal doesn't wrap or break lines itself, so every line is its own layer, wrapped
 *  here, and pages hold at most 9 lines (a clip has at most 12 layers). A source is never split across pages. */
export function sourcesCard(script, { from, to, voice, tall = false } = {}) {
  const used = new Set(script.chapters.flatMap((c) => c.sentences.flatMap((s) => s.refs))), list = Object.entries(script.sources).filter(([id]) => used.has(id)).map(([, s]) => s.text);
  if (voice) list.push(`Narration: ${voice}`);
  if (!(Number.isInteger(from) && Number.isInteger(to) && to - from >= 30)) throw new Error("the card needs at least 30 frames");
  const size = tall ? 30 : 28, chars = Math.floor((0.88 * (tall ? 1080 : 1920)) / (0.62 * size)), MAX = 9, pages = [];
  let page = []; for (const s of list.length ? list : ["No sources cited"]) { const lines = wrap(s, chars); if (page.length && page.length + 1 + lines.length > MAX) { pages.push(page); page = []; } page.push(...(page.length ? [""] : []), ...lines.slice(0, MAX)); }
  if (page.length) pages.push(page);
  const step = Math.floor((to - from) / pages.length), gap = (size * 1.6) / (tall ? 1920 : 1080);
  return pages.map((p, i) => ({ from: from + i * step, to: i === pages.length - 1 ? to : from + (i + 1) * step, ...(i ? { transition: { type: "fade", frames: 8 } } : {}), layers: [
    { type: "type-reveal", text: "SOURCES", fontSize: tall ? 56 : 44, y: 0.12, framesPerUnit: 1 },
    ...p.map((line, k) => ({ line, k })).filter(({ line }) => line).map(({ line, k }) => ({ type: "type-reveal", text: line, fontSize: size, y: +(0.3 + k * gap).toFixed(4), framesPerUnit: 1 })),
  ] }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file, a, b, ...rest] = process.argv.slice(2), opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : undefined);
  if (cmd !== "card" || !file || !a || !b) die('usage: sources.mjs card <script.md> <from frame> <to frame> [--voice "Samantha (synthetic)"] [--tall]', 2);
  try { console.log(JSON.stringify(sourcesCard(parseScript(fs.readFileSync(file, "utf8")), { from: Number(a), to: Number(b), voice: opt("--voice"), tall: rest.includes("--tall") }), null, 1)); } catch (e) { die(e.message); }
}
