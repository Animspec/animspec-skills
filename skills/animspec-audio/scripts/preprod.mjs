#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// preprod.mjs: preproduction before a final render: a character bible (the whole cast), then a storyboard, each
// approved by the user. Drafts are free; a final render refuses to start until both pass.
//
//   preprod.mjs bible new   <bible.md> --name "Pip" [--name "Moss"]...   a skeleton to fill in WITH the user
//   preprod.mjs bible check <bible.md>                                   every missing piece, named
//   preprod.mjs board new   <storyboard.md> [--runtime 60]                a skeleton shots table
//   preprod.mjs board check <storyboard.md> [--bible bible.md]
//   preprod.mjs board sheet <storyboard.md> <draft.mp4> <sheet.png>       one labelled still per shot, for approval
//   preprod.mjs board from-outline <outline.md> <storyboard.md>           a slides outline as a storyboard
//   preprod.mjs board from-shots <script.md> <shots.json> <storyboard.md> a collage/explainer as a storyboard
//   preprod.mjs board from-comic <comic.md> <storyboard.md>               a comic, one row per panel
//
// bible.md: one "## Name" block per character, each with the lines
//   who: (personality and role)   silhouette: (the shape you'd know in black)   colour: (signature colour)
//   prop: (optional)   style: (era or style)   voice: (kokoro af_heart 0.95, or recording, or none for a silent role)   never: (what to avoid)
// then "## The user's answer" with the user's own words as a > quote.
// storyboard.md: an optional "runtime: 60" line, a table | # | length | what we see | who | sound / line | method |,
// then "## The user's answer" with a > quote. "who" names bible characters (comma-separated), or "-" for nobody.
import { ffmpegSync, ffprobeSync } from "./ff.mjs";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { pathToFileURL } from "node:url";
import { KNOWN } from "./story.mjs";
import { die, readJson, sha256 } from "./lib.mjs";
import { parseFace } from "./face.mjs";

export const FIELDS = ["who", "silhouette", "colour", "prop", "style", "voice", "never", "face", "look"];
export const REQUIRED = ["who", "silhouette", "colour", "style", "voice", "never"];
export const BOARD_METHODS = ["character", "pixel", "stickman", "diagram", "trace", "comic", "slide", "chart", "card", "shot", "title"];
const SYSTEM_VOICE = /\b(say|samantha|espeak|sapi|speechsynthesis|system voice)\b/i;
// A character who never speaks: left out of the tell-apart voice rule (issue #93).
export const SILENT = /^\s*(none|no speech|no voice|silent|mute)\b/i;
const ANSWER = /^## The user's answer\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m;

/** The user's quoted words under "## The user's answer", or "" when there are none. */
export function quoted(text) {
  const said = ANSWER.exec(text)?.[1] ?? "";
  return said.split("\n").filter((l) => /^>\s*\S/.test(l)).map((l) => l.replace(/^>\s*/, "")).join(" ").trim();
}

export function parseBible(text) {
  const cast = [], problems = [];
  const blocks = text.split(/^## /m).slice(1).map((b) => { const nl = b.indexOf("\n"); return { name: b.slice(0, nl < 0 ? b.length : nl).trim(), body: nl < 0 ? "" : b.slice(nl + 1) }; });
  for (const { name, body } of blocks) {
    if (/^the user's answer$/i.test(name)) continue;
    const c = { name };
    for (const line of body.split("\n")) { const m = /^\s*[-*]?\s*\**(\w+)\**\s*:\s*(.*)$/.exec(line); if (m && FIELDS.includes(m[1].toLowerCase()) && m[2].trim()) c[m[1].toLowerCase()] = m[2].trim(); }
    if (!c.face && c.look) { const m = /\bface\s*:\s*([^;]+)/i.exec(c.look); if (m) c.face = m[1].trim(); }   // "Look: face: ...; ..."
    cast.push(c);
  }
  if (!cast.length) problems.push('the bible has no characters: add a "## Name" block for each one');
  for (const c of cast) {
    const missing = REQUIRED.filter((k) => !c[k]);
    if (missing.length) problems.push(`${c.name}: missing ${missing.join(", ")}`);
    if (c.face) { const fp = parseFace(c.face).problems; if (fp.length) problems.push(`${c.name}: face: ${fp.join("; ")}`); }
    if (c.voice && !SILENT.test(c.voice) && SYSTEM_VOICE.test(c.voice)) problems.push(`${c.name}: voice "${c.voice}" is a system voice; use Kokoro (kokoro af_heart 0.95) or a recording`);
  }
  if (KNOWN.test(text)) problems.push(`the bible names an existing character or studio (${KNOWN.exec(text)[0]}): characters must be original`);
  const said = quoted(text);
  if (!said) problems.push('the bible needs "## The user\'s answer" with the user\'s own words as a > quote approving the cast: ask them, don\'t write it for them');
  if (cast.length > 1) {
    const same = (k, label) => { const seen = new Map(); for (const c of cast) { if (!c[k] || (k === "voice" && SILENT.test(c[k]))) continue; const v = k === "silhouette" ? c[k].toLowerCase().split(/\W+/).filter((w) => w.length > 3)[0] : c[k].toLowerCase(); if (seen.has(v)) problems.push(`${seen.get(v)} and ${c.name} share the same ${label} (${v}): make them tellable apart`); else seen.set(v, c.name); } };
    same("colour", "signature colour"); same("silhouette", "silhouette");
    if (!/\b(share|same voice)\b/i.test(said)) same("voice", "voice");
  }
  const names = cast.map((c) => c.name.toLowerCase());
  names.forEach((n, i) => { if (names.indexOf(n) !== i) problems.push(`two characters are called ${cast[i].name}`); });
  return { cast, said, problems };
}

const seconds = (s) => { const m = /^\s*(\d+(?:\.\d+)?)\s*(s|sec|seconds?|beats?|b)?\s*$/i.exec(s ?? ""); if (!m) return NaN; return /^b/i.test(m[2] ?? "") ? Number(m[1]) * 0.5 : Number(m[1]); };   // beats at 120 BPM

export function parseBoard(text, bible) {
  const shots = [], problems = [];
  const runtime = Number(/^runtime:\s*(\d+(?:\.\d+)?)/im.exec(text)?.[1] ?? NaN);
  for (const line of text.split("\n")) {
    if (!/^\s*\|/.test(line) || /^\s*\|\s*[-:]+\s*\|/.test(line)) continue;
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (/^#$/.test(cells[0]) || /^length$/i.test(cells[1] ?? "")) continue;   // the header row
    const [n, length, what, who = "-", sound = "", method = ""] = cells;
    shots.push({ n, length, seconds: seconds(length), what, who: /^[-–—]?$/.test(who) || /^(nobody|none)$/i.test(who) ? [] : who.split(/\s*,\s*/).filter(Boolean), sound, method: method.toLowerCase() });
  }
  if (!shots.length) problems.push("the storyboard has no shots: a table | # | length | what we see | who | sound / line | method |");
  const cast = new Set((bible?.cast ?? []).map((c) => c.name.toLowerCase()));
  for (const s of shots) {
    const tag = `shot ${s.n}`;
    if (!(s.seconds > 0)) problems.push(`${tag}: length "${s.length}" must be seconds (4s) or beats (8 beats)`);
    if (!s.what) problems.push(`${tag}: say what we see`);
    if (!BOARD_METHODS.includes(s.method)) problems.push(`${tag}: method "${s.method}" is not one of ${BOARD_METHODS.join(", ")}`);
    for (const w of s.who) if (!cast.has(w.toLowerCase())) problems.push(`${tag}: ${w} is not in the bible${bible ? "" : " (no bible given: a storyboard that names characters needs one)"}`);
  }
  const total = shots.reduce((a, s) => a + (s.seconds > 0 ? s.seconds : 0), 0);
  if (runtime > 0 && Math.abs(total - runtime) > runtime * 0.1) problems.push(`the shots add up to ${+total.toFixed(1)} s, not the runtime ${runtime} s (within 10%)`);
  const said = quoted(text);
  if (!said) problems.push('the storyboard needs "## The user\'s answer" with the user\'s own words as a > quote approving it: show them the sheet, then ask');
  return { shots, total, runtime, named: shots.some((s) => s.who.length), said, problems };
}

/**
 * The gate for a final render. A storyboard is always required; a bible too when the storyboard names anyone or the
 * project is a story ("story": true). Returns the files' digests for the manifest.
 */
export function checkPreproduction(p, at) {
  const fail = (m) => { throw new Error(`preproduction: ${m}\n(drafts don't need it; see references/preproduction.md)`); };
  if (!p.storyboard) fail('no storyboard: write storyboard.md with the user (node scripts/preprod.mjs board new storyboard.md), get their approval, and set "storyboard" in the project');
  const bf = p.storyboard && at(p.storyboard);
  if (!fs.existsSync(bf)) fail(`storyboard ${p.storyboard} not found`);
  let bible;
  if (p.bible) {
    const f = at(p.bible);
    if (!fs.existsSync(f)) fail(`bible ${p.bible} not found`);
    bible = parseBible(fs.readFileSync(f, "utf8"));
    if (bible.problems.length) fail(`the bible isn't ready (node scripts/preprod.mjs bible check ${p.bible}):\n- ${bible.problems.join("\n- ")}`);
  }
  const board = parseBoard(fs.readFileSync(bf, "utf8"), bible);
  if ((board.named || p.story) && !bible) fail(`${p.story ? "a story" : "the storyboard names characters, so it"} needs a character bible first: write bible.md with the user (node scripts/preprod.mjs bible new bible.md --name ...), get their approval, and set "bible" in the project`);
  if (board.problems.length) fail(`the storyboard isn't ready (node scripts/preprod.mjs board check ${p.storyboard}${p.bible ? ` --bible ${p.bible}` : ""}):\n- ${board.problems.join("\n- ")}`);
  return { storyboardSha256: sha256(bf), ...(p.bible ? { bibleSha256: sha256(at(p.bible)) } : {}) };
}

export function bibleSkeleton(names) {
  return `# Character bible\n\nThe whole cast. Fill every line WITH the user, then ask them to approve it.\n\n${names.map((n) => `## ${n}\n\n${FIELDS.map((k) => `${k}: `).join("\n")}\n`).join("\n")}\n## The user's answer\n\n`;
}

export function boardSkeleton(runtime) {
  return `# Storyboard\n\n${runtime ? `runtime: ${runtime}\n\n` : ""}| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n| 1 | 4s |  | - |  |  |\n\nMethods: ${BOARD_METHODS.join(", ")}. "who" names bible characters, or "-".\n\n## The user's answer\n\n`;
}

const table = (rows) => `| # | length | what we see | who | sound / line | method |\n|---|---|---|---|---|---|\n${rows.map((r, i) => `| ${i + 1} | ${r.length} | ${r.what.replace(/\|/g, "/")} | ${r.who || "-"} | ${(r.sound ?? "").replace(/\|/g, "/")} | ${r.method} |`).join("\n")}\n`;

export async function boardFromOutline(outlineFile) {
  const { parseOutline, slideTimes } = await import("./slides.mjs");
  const o = parseOutline(fs.readFileSync(outlineFile, "utf8"));
  if (o.problems.length) throw new Error(`fix the outline first:\n- ${o.problems.join("\n- ")}`);
  const t = slideTimes(o), rows = o.slides.map((s, i) => ({ length: `${+(t[i][1] - t[i][0]).toFixed(1)}s`, what: `${s.kind}: ${s.title}`, sound: s.notes ?? "", method: s.kind === "chart" ? "chart" : s.kind === "title" ? "title" : "slide" }));
  return `# Storyboard\n\nFrom ${path.basename(outlineFile)}: one row per slide.\n\nruntime: ${+t.at(-1)[1].toFixed(1)}\n\n${table(rows)}\n## The user's answer\n\n`;
}

export async function boardFromShots(scriptFile, shotsFile) {
  const { parseScript, sentencesOf } = await import("./script.mjs");
  const s = parseScript(fs.readFileSync(scriptFile, "utf8")), lines = sentencesOf(s), shots = readJson(shotsFile).shots ?? [];
  const rows = lines.map((x, i) => { const sh = shots[i] ?? {}; const kind = Object.keys(sh).find((k) => !["at", "zoom", "focus", "mood", "draw"].includes(k)) ?? "card"; return { length: "4s", what: `${kind}${sh[kind] && typeof sh[kind] === "string" ? `: ${sh[kind]}` : ""}`, sound: x.text, method: kind === "trace" ? "trace" : kind === "chart" || kind === "stat" ? "chart" : kind === "card" || kind === "quote" ? "card" : "shot" }; });
  return `# Storyboard\n\nFrom ${path.basename(shotsFile)}: one row per sentence (lengths are estimates; the voice sets the real timing).\n\n${table(rows)}\n## The user's answer\n\n`;
}

export async function boardFromComic(comicFile) {
  const { loadComic, storyboardRows } = await import("./comic.mjs");
  const c = loadComic(comicFile), rows = storyboardRows(c), total = rows.reduce((a, r) => a + parseFloat(r.length), 0);
  return `# Storyboard\n\nFrom ${path.basename(comicFile)}: one row per panel (lengths from reading time; voices set the real timing).\n\nruntime: ${+total.toFixed(1)}\n\n${table(rows)}\n## The user's answer\n\n`;
}

/** One labelled still per shot, at each shot's middle, from a draft render. */
export async function boardSheet(boardFile, video, out) {
  const { createCanvas, loadImage } = await import("@napi-rs/canvas");
  const board = parseBoard(fs.readFileSync(boardFile, "utf8"), { cast: [] });
  if (!board.shots.length) throw new Error("the storyboard has no shots");
  const dur = Number(ffprobeSync(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", video]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "board-")), W = 480, cols = Math.min(4, board.shots.length);
  try {
    let t0 = 0; const imgs = [];
    for (const [i, s] of board.shots.entries()) {
      const mid = Math.min(dur - 0.05, Math.max(0, t0 + (s.seconds > 0 ? s.seconds : 0) / 2)); t0 += s.seconds > 0 ? s.seconds : 0;
      const f = path.join(tmp, `${i}.png`); ffmpegSync(["-v", "error", "-y", "-ss", String(mid), "-i", video, "-frames:v", "1", "-vf", `scale=${W}:-2`, f]);
      imgs.push(await loadImage(fs.readFileSync(f)));
    }
    const H = imgs[0].height, cap = 64, rows = Math.ceil(imgs.length / cols), c = createCanvas(cols * W, rows * (H + cap)), g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
    imgs.forEach((im, i) => {
      const x = (i % cols) * W, y = Math.floor(i / cols) * (H + cap), s = board.shots[i];
      g.drawImage(im, x, y, W, H); g.fillStyle = "#111111"; g.font = "bold 18px sans-serif"; g.fillText(`${s.n}  ${s.length}  ${s.who.join(", ") || ""}`.slice(0, 48), x + 8, y + H + 24);
      g.font = "15px sans-serif"; g.fillText((s.what ?? "").slice(0, 56), x + 8, y + H + 48);
    });
    fs.writeFileSync(out, c.toBuffer("image/png"));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return { shots: board.shots.length };
}

async function main(argv) {
  const [what, cmd, ...rest] = argv, flags = {}, pos = [];
  for (let i = 0; i < rest.length; i++) { if (rest[i].startsWith("--")) { const k = rest[i].slice(2); (flags[k] ??= []).push(rest[i + 1]); i++; } else pos.push(rest[i]); }
  const report = (r) => { if (r.problems.length) { console.error(`not ready:\n- ${r.problems.join("\n- ")}`); process.exit(1); } };
  if (what === "bible" && cmd === "new" && pos[0]) { if (fs.existsSync(pos[0])) die(`${pos[0]} exists`); fs.writeFileSync(pos[0], bibleSkeleton(flags.name ?? ["Name"])); return console.log(`wrote ${pos[0]}: fill it in with the user, then ask them to approve the cast`); }
  if (what === "bible" && cmd === "check" && pos[0]) { const r = parseBible(fs.readFileSync(pos[0], "utf8")); report(r); return console.log(JSON.stringify({ ok: true, cast: r.cast.map((c) => c.name) })); }
  if (what === "board" && cmd === "new" && pos[0]) { if (fs.existsSync(pos[0])) die(`${pos[0]} exists`); fs.writeFileSync(pos[0], boardSkeleton(flags.runtime?.[0])); return console.log(`wrote ${pos[0]}`); }
  if (what === "board" && cmd === "check" && pos[0]) { const bible = flags.bible ? parseBible(fs.readFileSync(flags.bible[0], "utf8")) : undefined; if (bible?.problems.length) report(bible); const r = parseBoard(fs.readFileSync(pos[0], "utf8"), bible); if (r.named && !bible) r.problems.push("the storyboard names characters: pass --bible bible.md"); report(r); return console.log(JSON.stringify({ ok: true, shots: r.shots.length, seconds: +r.total.toFixed(1) })); }
  if (what === "board" && cmd === "sheet" && pos.length === 3) return console.log(JSON.stringify(await boardSheet(...pos)));
  if (what === "board" && cmd === "from-outline" && pos.length === 2) { fs.writeFileSync(pos[1], await boardFromOutline(pos[0])); return console.log(`wrote ${pos[1]}: show it to the user and quote their approval`); }
  if (what === "board" && cmd === "from-comic" && pos.length === 2) { fs.writeFileSync(pos[1], await boardFromComic(pos[0])); return console.log(`wrote ${pos[1]}: show it to the user and quote their approval`); }
  if (what === "board" && cmd === "from-shots" && pos.length === 3) { fs.writeFileSync(pos[2], await boardFromShots(pos[0], pos[1])); return console.log(`wrote ${pos[2]}: show it to the user and quote their approval`); }
  die("usage: preprod.mjs bible new|check ... | board new|check|sheet|from-outline|from-shots|from-comic ... (see the header)", 2);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2)).catch((e) => die(e.message));
