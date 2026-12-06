#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Slides: an outline becomes a video that looks like a presented deck: a title slide, bullets that build, charts,
// stats, tables, timelines and quotes, a fade between slides and a slide number, optionally narrated from the notes.
// Each slide is an animspec clip; a slide's data reaches its primitive through the signal track's labels and coords.
//
//   node slides.mjs check  outline.md                         read it back: the slides, their kinds, what's wrong
//   node slides.mjs voices outline.md dialogue.txt            a narration script from the notes (then animspec-audio)
//   node slides.mjs build  outline.md out/ [--audio final.wav --dialogue dialogue.json] [--music bed.mp3]
//   then: node render.mjs out/project.json deck.mp4 [--draft]      the animated deck, and/or
//         node slides.mjs pdf out/ deck.pdf                      the same slides as a PDF, without animation
//
// The outline (Markdown):
//   title: Q3 Product Update        deck settings first: title, background (black|white), accent (#hex), font
//   accent: #2563eb                 (plex|jetbrains|dejavu), seconds (per slide, unnarrated), voice (narrator:
//   voice: kokoro af_heart 0.95      provider voice [speed]), direction (direction.md, needed for a final render)
//
//   # Q3 Product Update             a title slide; "> line" under it is the subtitle, "kicker: ..." the small line
//   > Engineering all-hands
//
//   ## What we shipped              a content slide: bullets by default
//   - Faster sync
//   - Offline mode
//   notes: We shipped two things.   speaker notes (narrated when the deck has a voice); may run on following lines
//
//   ## Revenue                      chart: bar|hbar with "- Label: value" rows ("*" at the end highlights one),
//   chart: bar                      unit and source lines; or stat: 73% | of users on mobile; or table: then
//   - Q1: 1.2                       "| a | b |" rows (the first is the header); or timeline: then "- 2019: Founded";
//   - Q3: 2.6 *                     or quote: "Words" | Who said them. seconds: 8 sets that slide's length.
//   unit: $M
//   source: Finance report, Q3 2026
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { pathToFileURL } from "node:url";
import { encodeSignalTrack, validateAnimSpec } from "animspec";
import { checkTiming, decodePcm, sha256, writeJson } from "./lib.mjs";
import { buildFrames } from "./track.mjs";
import { cliPath } from "./render.mjs";
import os from "node:os";

const KINDS = ["chart", "stat", "table", "timeline", "quote", "diagram"], FPS = 30, PER_SPEC = 60;
const TRANSITIONS = ["fade", "wipe", "iris", "cut"], TOPOLOGIES = ["chain", "ring", "star", "mesh"];
const num = (s) => Number(String(s).replace(/[,\s$€£%]/g, ""));

/** Parse an outline into { deck, slides, problems }. */
export function parseOutline(text) {
  const deck = { background: "black", accent: "#3b82f6", font: "plex", seconds: 6 }, slides = [], problems = []; let s = null, inNotes = false, list = null, inCode = false;
  const push = (o) => { s = { kind: "bullets", items: [], rows: [], notes: "", ...o }; slides.push(s); inNotes = false; list = null; };
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+$/, ""), t = line.trim();
    if (s && /^```/.test(t)) { inCode = !inCode; if (inCode) { s.kind = "code"; s.code = []; inNotes = false; } continue; }   // a fenced block: a code slide
    if (inCode) { s.code.push(line.replace(/\t/g, "    ")); continue; }
    if (!s) { const m = /^([a-z]+):\s*(.+)$/i.exec(t); if (m && !t.startsWith("#")) { deck[m[1].toLowerCase()] = m[2].trim(); continue; } }
    if (/^#\s/.test(t)) { push({ kind: "title", title: t.slice(2).trim(), subtitle: "", kicker: "" }); continue; }
    if (/^##\s/.test(t)) { push({ title: t.replace(/^##\s+/, "").trim() }); continue; }
    if (!s) { if (t) problems.push(`"${t.slice(0, 40)}" comes before the first slide (start a slide with # or ##)`); continue; }
    if (!t) { inNotes = false; continue; }
    if (inNotes && !/^[-|>]/.test(t) && !/^[a-z]+:/i.test(t)) { s.notes += " " + t; continue; }
    const kv = /^([a-z]+):\s*(.*)$/i.exec(t);
    if (kv) { const [, k0, v] = kv, k = k0.toLowerCase(); inNotes = false;
      if (k === "notes") { s.notes = v; inNotes = true; }
      else if (k === "image") s.image = v;
      else if (k === "highlight") { const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(v); if (m) { s.highlight = Number(m[1]); s.highlightTo = m[2] ? Number(m[2]) : undefined; } else problems.push(`slide "${s.title}": highlight: a line number or a range like 3-5`); }
      else if (k === "transition") s.transition = v;
      else if (KINDS.includes(k)) { s.kind = k; list = k; if (k === "chart") s.chart = v || "bar"; if (k === "diagram") s.diagram = v || "chain"; if (k === "stat") { const [a, b] = v.split("|"); s.stat = (a ?? "").trim(); s.caption = (b ?? "").trim(); } if (k === "quote") { const [a, b] = v.split("|"); s.quote = (a ?? "").trim().replace(/^["“]|["”]$/g, ""); s.by = (b ?? "").trim(); } }
      else if (["unit", "source", "kicker", "seconds"].includes(k)) s[k] = k === "seconds" ? Number(v) : v;
      else problems.push(`slide "${s.title}": unknown line "${k}:"`);
      continue; }
    if (t.startsWith(">")) { s.subtitle = t.replace(/^>\s*/, ""); continue; }
    if (t.startsWith("|")) { const cells = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()); if (!cells.every((c) => /^:?-+:?$/.test(c))) s.rows.push(cells); continue; }
    if (/^[-*]\s/.test(t)) { const item = t.replace(/^[-*]\s+/, "");
      if (list === "chart" || list === "timeline") { const m = /^(.+?):\s*(.+?)\s*(\*)?$/.exec(item); if (!m) { problems.push(`slide "${s.title}": "${item}" should be "Label: value"`); continue; } s.rows.push({ label: m[1].trim(), value: m[2].trim(), hi: !!m[3] }); }
      else s.items.push(item);
      continue; }
    problems.push(`slide "${s.title}": can't read "${t.slice(0, 50)}"`);
  }
  if (!["black", "white"].includes(deck.background)) problems.push(`background must be black or white, not ${deck.background}`);
  if (!/^#[0-9a-f]{6}$/i.test(deck.accent)) problems.push(`accent must be a #rrggbb colour`);
  if (!["plex", "jetbrains", "dejavu"].includes(deck.font)) problems.push(`font must be plex, jetbrains or dejavu`);
  deck.transition ??= "fade"; deck.format ??= "16:9"; deck.captions = String(deck.captions ?? "false") === "true";
  if (inCode) problems.push("a code block is never closed with ```");
  if (!TRANSITIONS.includes(deck.transition)) problems.push(`transition must be ${TRANSITIONS.join(", ")}`);
  if (!["16:9", "9:16"].includes(deck.format)) problems.push(`format must be 16:9 or 9:16`);
  deck.seconds = Number(deck.seconds);
  slides.forEach((x, i) => { const tag = `slide ${i + 1} "${x.title}"`;
    if (x.kind === "bullets" && x.items.length > 8) problems.push(`${tag}: ${x.items.length} bullets; at most 8 (split the slide)`);
    if (x.kind === "bullets" && x.items.join("|").length > 600) problems.push(`${tag}: the bullets are longer than 600 characters together; shorten them`);
    if (x.transition && !TRANSITIONS.includes(x.transition)) problems.push(`${tag}: transition must be ${TRANSITIONS.join(", ")}`);
    if (x.image && !/\.(png|jpe?g|webp)$/i.test(x.image)) problems.push(`${tag}: image must be a .png, .jpg or .webp file`);
    if (x.kind === "diagram") { if (!TOPOLOGIES.includes(x.diagram)) problems.push(`${tag}: diagram: ${TOPOLOGIES.join(", ")}`); if (x.items.length < 2 || x.items.length > 8) problems.push(`${tag}: a diagram needs 2 to 8 "- step" lines`); }
    if (x.kind === "code") { if (!x.code.length || x.code.length > 24) problems.push(`${tag}: a code slide holds 1 to 24 lines`); if (x.code.join("\\n").length > 1200) problems.push(`${tag}: the code is longer than 1200 characters; shorten it`); if (x.highlight && (x.highlightTo ?? x.highlight) > x.code.length) problems.push(`${tag}: highlight is past the last line`); }
    if (x.kind === "chart") { if (!["bar", "hbar", "line", "pie"].includes(x.chart)) problems.push(`${tag}: chart: bar, hbar, line or pie`); if (!x.rows.length || x.rows.length > 12) problems.push(`${tag}: a chart needs 1 to 12 "- Label: value" rows`); if (x.rows.some((r) => !Number.isFinite(num(r.value)))) problems.push(`${tag}: every chart value must be a number`); if (x.chart !== "line" && x.rows.some((r) => num(r.value) < 0)) problems.push(`${tag}: bars and pies can't show negative values`); if (!x.source) problems.push(`${tag}: a chart needs a source: line`); }
    if (x.kind === "stat" && !/\d/.test(x.stat ?? "")) problems.push(`${tag}: stat needs a number (stat: 73% | caption)`);
    if (x.kind === "table" && (x.rows.length < 2 || x.rows.length > 8 || x.rows.some((r) => r.length !== x.rows[0].length) || x.rows[0].length > 6)) problems.push(`${tag}: a table needs a header and 1-7 rows, every row the same 1-6 columns`);
    if (x.kind === "timeline" && (x.rows.length < 2 || x.rows.length > 12)) problems.push(`${tag}: a timeline needs 2 to 12 "- When: what" rows`);
    if (x.kind === "quote" && !x.quote) problems.push(`${tag}: quote: "Words" | Who`);
    x.notes = x.notes.trim(); });
  if (!slides.length) problems.push("no slides: start one with # (title) or ## (content)");
  return { deck, slides, problems };
}

/** The narration script for animspec-audio's dialogue tool: one line per slide with notes, a pause for each without. */
export function toDialogue({ deck, slides }) {
  if (!deck.voice) throw new Error('add a voice line first, for example "voice: kokoro af_heart 0.95"');
  const head = [`title: ${deck.title ?? slides[0]?.title ?? "Deck"}`, `speaker narrator: ${deck.voice} name "Narrator"`, "gaps: turn 0.4 same 0.9 head 1.2 tail 2.5", "---"];
  return head.concat(slides.map((s) => (s.notes ? `NARRATOR: ${s.notes.replace(/["“”]/g, "")}` : `(pause ${s.seconds || (s.kind === "title" ? 4 : deck.seconds)})`))).join("\n") + "\n";
}

/** Each slide's [t0, t1) in seconds: from the narration's lines, or fixed seconds. */
export function slideTimes({ deck, slides }, dialogue) {
  if (!dialogue) { let t = 0; return slides.map((s) => { const d = s.seconds || (s.kind === "title" ? 4 : deck.seconds); const r = [t, t + d]; t += d; return r; }); }
  const segs = dialogue.segments; let k = 0; const said = slides.map((s) => (s.notes ? segs[k++] : null));
  if (k !== segs.length) throw new Error(`the narration has ${segs.length} lines but ${k} slides have notes: voice the deck again (slides.mjs voices)`);
  const out = []; let cur = 0;
  slides.forEach((s, i) => { const seg = said[i], next = said.slice(i + 1).find(Boolean), nextIsSaid = !!said[i + 1];
    let end; if (i === slides.length - 1) end = dialogue.duration; else if (seg) end = nextIsSaid ? (seg.t1 + said[i + 1].t0) / 2 : seg.t1 + 0.5; else end = said[i + 1] ? said[i + 1].t0 - 0.2 : cur + (s.seconds || deck.seconds);
    out.push([cur, Math.max(cur + 0.5, end)]); cur = out.at(-1)[1]; void next; });
  return out;
}

/** One clip per slide, plus the labels and coords each slide's data primitive reads. */
export function slideClips({ deck, slides }, times, assetIds = {}) {
  const F = (t) => Math.round(t * FPS), n = slides.length;
  return slides.map((s, i) => {
    const from = F(times[i][0]), to = F(times[i][1]), frames = to - from, L = [], data = {};
    if (s.kind === "title") L.push({ type: "chapter-card", kicker: s.kicker ?? "", title: s.title, subtitle: s.subtitle ?? "", fadeFrames: 18, holdFrames: Math.max(30, frames), kickerSize: 34, titleSize: 120, subtitleSize: 44 });
    else {
      L.push({ type: "type-reveal", text: s.title, mode: "word", framesPerUnit: 3, fontSize: 54, x: 0.08 + 0.84 / 2, y: 0.15, align: "left", maxWidth: 0.84, emphasisStart: -1, emphasisEnd: -1 });
      const side = !!s.image && s.kind === "bullets" && s.items.length > 0;   // bullets left, picture right
      if (s.kind === "bullets" && s.items.length) L.push({ type: "bullet-list", items: s.items.join("|"), startFrame: 15, framesPerItem: Math.max(12, Math.min(90, Math.floor((frames * 0.7) / s.items.length))), x: 0.1, y: 0.3, w: side ? 0.42 : 0.8, fontSize: side ? 40 : 46, past: "keep", drive: "none" });   // steady markers: "level" would shrink the newest one on a silent deck
      if (s.image) L.push({ type: "image", asset: assetIds[s.image], fit: "contain", scale: side ? 0.42 : s.kind === "bullets" ? 0.7 : 0.4, x: side ? 0.76 : 0.5, y: side ? 0.55 : 0.56, anchor: "center", smoothing: "smooth", drive: "none" });
      if (s.kind === "diagram") { const n = s.items.length, ring = (k, m, o = 0) => ({ x: 0.5 + 0.3 * Math.cos((2 * Math.PI * (k - o)) / m - Math.PI / 2), y: 0.56 + 0.26 * Math.sin((2 * Math.PI * (k - o)) / m - Math.PI / 2) });
        const pos = s.diagram === "chain" ? s.items.map((_, k) => ({ x: 0.12 + (0.76 * k) / Math.max(1, n - 1), y: 0.56 })) : s.diagram === "star" ? s.items.map((_, k) => (k === 0 ? { x: 0.5, y: 0.56 } : ring(k, n - 1, 1))) : s.items.map((_, k) => ring(k, n));
        data.labels = [...s.items]; data.coords = pos; L.push({ type: "diagram-build", topology: s.diagram, startFrame: 12, framesPerStep: Math.max(6, Math.min(40, Math.floor((frames * 0.6) / (n * 2)))), order: "interleaved", nodeShape: "box", labelSize: 34 }); }
      if (s.kind === "chart" && s.chart === "line") { const vals = s.rows.map((r) => num(r.value)), lo = Math.min(...vals), top = Math.max(...vals), span = top - lo || 1, a = s.rows[0], z = s.rows.at(-1), un = s.unit ? " " + s.unit : "";
        data.coords = vals.map((v, k) => ({ x: k / Math.max(1, vals.length - 1), y: 0.08 + (0.84 * (v - lo)) / span })); data.labels = s.rows.map((r) => r.label);
        L.push({ type: "line-chart", points: Math.min(64, Math.max(2, vals.length)), reveal: 1, axes: true, fill: false, thickness: 4 });
        // a line chart may zoom, so it says where its axis runs
        L.push({ type: "type-reveal", text: `${a.label} ${a.value}${un}  →  ${z.label} ${z.value}${un}   (axis ${lo} to ${top}${un})`, mode: "line", framesPerUnit: 1, fontSize: 26, x: 0.5, y: 0.86, align: "center", maxWidth: 0.84 }); }
      if (s.kind === "code") L.push({ type: "code-block", code: s.code.join("\\n"), startFrame: 12, framesPerLine: Math.max(0, Math.min(12, Math.floor((frames * 0.5) / s.code.length))), highlight: s.highlight ? s.highlight - 1 : -1, highlightTo: s.highlightTo ? s.highlightTo - 1 : -1, gutter: true, fontSize: s.code.length > 14 ? 24 : 30, x: 0.08, y: 0.27, w: 0.84 });   // the validator turns real newlines into spaces: the two characters \n break the lines
      if (s.kind === "chart" && s.chart === "pie") { const hi = s.rows.findIndex((r) => r.hi); data.labels = s.rows.map((r) => r.label); data.coords = s.rows.map((r, k) => ({ x: (k + 0.5) / s.rows.length, y: num(r.value) }));
        L.push({ type: "pie", count: s.rows.length, hole: 0, startFrame: 12, sweepFrames: 36, highlight: hi, pull: 0.04, labels: true, x: 0.5, y: 0.57, size: 0.56 }); }
      if (s.kind === "chart" && s.chart !== "line" && s.chart !== "pie") { const vals = s.rows.map((r) => num(r.value)), max = Math.max(...vals, 0) || 1, hi = s.rows.findIndex((r) => r.hi);
        data.labels = s.rows.map((r) => `${r.label}  ${r.value}${s.unit ? " " + s.unit : ""}`); data.coords = vals.map((v, k) => ({ x: (k + 0.5) / vals.length, y: v / max }));
        L.push({ type: "data-bars", orientation: s.chart === "hbar" ? "horizontal" : "vertical", count: vals.length, startFrame: 12, framesPerBar: 6, growFrames: 18, highlight: hi, labels: true, values: false, x: 0.5, y: 0.58, w: 0.84, h: 0.56 }); }
      if (s.kind === "stat") { data.labels = [s.stat, s.caption ?? ""]; L.push({ type: "stat-callout", duration: 1.5, size: 0.28, position: "center", captionWidth: 0.9, decimals: (/\.(\d+)/.exec(s.stat)?.[1].length) ?? 0 }); }
      if (s.kind === "table") { data.labels = s.rows.map((r) => r.join("|")); L.push({ type: "table-reveal", cols: s.rows[0].length, rows: s.rows.length, interval: Math.max(0.2, Math.min(1.5, (frames / FPS) * 0.6 / s.rows.length)), rules: true, x: 0.08, w: 0.84, y: 0.58, h: 0.62, fontSize: s.rows[0].length <= 2 ? 36 : s.rows[0].length === 3 ? 30 : 24 }); }   // under the heading (animspec 0.17.0)
      if (s.kind === "timeline") { const xs = s.rows.map((r) => Number.parseFloat(r.label)), dated = xs.every(Number.isFinite), lo = Math.min(...xs), hiX = Math.max(...xs);
        data.labels = s.rows.map((r) => `${r.label} ${r.value}`); data.coords = s.rows.map((r, k) => ({ x: dated && hiX > lo ? 0.1 + 0.8 * ((xs[k] - lo) / (hiX - lo)) : 0.1 + (0.8 * (k + 0.5)) / s.rows.length, y: 0.5 }));   // 10-90%: end labels stay on the slide
        L.push({ type: "timeline", events: s.rows.length, progress: 0, period: Math.max(2, frames / FPS), y: 0.58, labels: true }); }
      if (s.kind === "quote") L.push({ type: "quote-card", quote: s.quote, attribution: s.by ?? "", reveal: true, framesPerUnit: 10, maxWidth: 0.75 });
      if (s.source) L.push({ type: "type-reveal", text: `Source: ${s.source}`, mode: "line", framesPerUnit: 1, fontSize: 18, x: 0.08 + 0.7 / 2, y: 0.93, align: "left", maxWidth: 0.7 });
    }
    if (deck.captions) L.push({ type: "caption", labelIndex: (data.labels ?? []).length, position: "bottom", case: "asis", box: "solid", maxLines: 2, margin: 2 });   // the spoken line rides after the slide's data labels
    L.push({ type: "type-reveal", text: `${i + 1} / ${n}`, mode: "line", framesPerUnit: 1, fontSize: 18, x: 0.94 - 0.2 / 2, y: 0.93, align: "right", maxWidth: 0.2 });   // the box is centred on x: its right edge at 0.94
    const tr = s.transition ?? deck.transition, transition = !i || tr === "cut" ? null : { type: tr, frames: tr === "fade" ? 10 : 14, ...(tr === "wipe" ? { direction: "left" } : {}) };
    return { clip: { from, to, ...(transition ? { transition } : {}), layers: L }, data, from, to };
  });
}

/** Build everything for render.mjs: specs (validated), timing, a signal track carrying each slide's data, project.json. */
export async function buildDeck(file, out, { audio, dialogue: dlgFile, music } = {}) {
  const o = parseOutline(fs.readFileSync(file, "utf8")); if (o.problems.length) throw new Error(`fix the outline first:\n- ${o.problems.join("\n- ")}`);
  fs.mkdirSync(out, { recursive: true }); const dlg = dlgFile ? JSON.parse(fs.readFileSync(dlgFile, "utf8")) : null, times = slideTimes(o, dlg), duration = times.at(-1)[1];
  let song = audio ? path.resolve(audio) : path.join(path.resolve(out), "deck.wav");
  if (!audio) { const args = ["-nostdin", "-v", "error", "-y"]; if (music) args.push("-stream_loop", "-1", "-i", path.resolve(music), "-af", `afade=t=in:d=1,afade=t=out:st=${Math.max(0, duration - 2)}:d=2,volume=0.6`); else args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
    execFileSync("ffmpeg", [...args, "-t", duration.toFixed(3), "-ar", "48000", "-ac", "2", song]); }
  // pictures: each becomes a PNG asset (<id>.png in assets/, as the CLI expects), declared with its sha256 and size
  const assets = {}, ids = {}, adir = path.join(out, "assets"); let n = 0;
  for (const sl of o.slides) if (sl.image && !ids[sl.image]) { const id = `img${++n}`, src = path.resolve(path.dirname(file), sl.image); if (!fs.existsSync(src)) throw new Error(`slide "${sl.title}": no image ${sl.image}`);
    fs.mkdirSync(adir, { recursive: true }); const dst = path.join(adir, `${id}.png`); execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", src, "-vf", "scale='min(1600,iw)':-2", "-frames:v", "1", dst]);
    const b = fs.readFileSync(dst); assets[id] = { sha256: sha256(dst), width: b.readUInt32BE(16), height: b.readUInt32BE(20) }; ids[sl.image] = id; }
  const cl = slideClips(o, times, ids), words = dlg ? dlg.segments.map((g) => ({ t0: g.t0, t1: g.t1, text: g.text, line: true })) : [];
  const timing = checkTiming({ source: dlg ? "dialogue" : "slides", audioSha256: sha256(song), duration, beats: [], sections: o.slides.map((s, i) => ({ start: times[i][0], end: times[i][1], label: s.title, energy: 1 })), words, warnings: [] });
  writeJson(path.join(out, "timing.json"), timing);
  const spoken = (t) => (dlg ? dlg.segments.find((g) => t >= g.t0 && t <= g.t1 + 0.4)?.text : undefined);
  const frames = buildFrames(decodePcm(song), timing, FPS).map((f) => { const sl = cl.find((c) => f.index >= c.from && f.index < c.to) ?? cl.at(-1); delete f.labels;
    const lab = [...(sl.data.labels ?? [])], line = o.deck.captions ? spoken(f.index / FPS) : undefined; if (line) lab.push(line);   // data first, then the spoken line (caption labelIndex points past the data)
    if (lab.length) f.labels = lab; if (sl.data.coords) f.coords = sl.data.coords; return f; });   // the slide's data, not caption text
  const { data, sidecar } = encodeSignalTrack({ fps: FPS, frames }); fs.writeFileSync(path.join(out, "track.asft"), data); if (sidecar) fs.writeFileSync(path.join(out, "track.asft.ndjson"), sidecar);
  fs.mkdirSync(path.join(out, "specs"), { recursive: true }); const segments = [];
  for (let i = 0; i < cl.length; i += PER_SPEC) { const part = cl.slice(i, i + PER_SPEC), spec = { background: o.deck.background, accent: o.deck.accent, font: o.deck.font, ...(n ? { assets } : {}), sequence: part.map((c) => c.clip) };
    const v = validateAnimSpec(spec), bad = [...v.errors, ...v.dropped.map((d) => (typeof d === "string" ? d : JSON.stringify(d)))], needs = [["bullet-list", "0.15.0"], ["code-block", "0.16.0"], ["pie", "0.16.0"], ["labelIndex", "0.16.0"], ["captionWidth", "0.17.0"], ["fontSize", "0.17.0"]].find(([k]) => bad.some((b) => b.includes(k)));
    if (!v.valid || bad.length) throw new Error(`slides spec is not valid${needs ? ` (${needs[0]} needs animspec ${needs[1]} or later: npm install animspec@latest)` : ""}:\n- ${bad.slice(0, 6).join("\n- ")}`);
    const f = `specs/slides-${segments.length + 1}.json`; writeJson(path.join(out, f), spec); segments.push({ spec: f, from: part[0].from, to: part.at(-1).to }); }
  // creative: true renders the deck's accent colour (without it animspec draws in monochrome)
  const dir = path.resolve(out), rel = (p) => path.relative(dir, p);
  writeJson(path.join(out, "project.json"), { song: rel(song), timing: "timing.json", track: "track.asft", width: o.deck.format === "9:16" ? 1080 : 1920, height: o.deck.format === "9:16" ? 1920 : 1080, seed: 7, creative: true, ...(n ? { assets: "assets" } : {}), ...(o.deck.direction ? { direction: rel(path.resolve(path.dirname(file), o.deck.direction)) } : {}), ...(o.deck.storyboard ? { storyboard: rel(path.resolve(path.dirname(file), o.deck.storyboard)) } : {}), ...(o.deck.bible ? { bible: rel(path.resolve(path.dirname(file), o.deck.bible)) } : {}), segments });
  return { slides: o.slides.length, seconds: +duration.toFixed(2), specs: segments.length, narrated: !!dlg, kinds: o.slides.map((s) => s.kind) };
}

/** A PNG of each slide as it finally stands (half a second before it ends), for a handout or a review. */
export function slideStills(buildDir, video, outDir) {
  const t = JSON.parse(fs.readFileSync(path.join(buildDir, "timing.json"), "utf8")); fs.mkdirSync(outDir, { recursive: true });
  return t.sections.map((sec, i) => { const f = path.join(outDir, `slide-${String(i + 1).padStart(2, "0")}.png`), at = Math.max(sec.start, sec.end - 0.5);
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", at.toFixed(3), "-i", video, "-frames:v", "1", f]); return f; });
}

/** A PDF of the deck without animation: each slide as it finally stands (half a second before it ends), rendered
 *  straight from the specs with the animspec CLI (no video needed), one page per slide. No dependency: the pages are
 *  JPEGs inside a minimal PDF. */
export function slidesPdf(buildDir, outPdf) {
  const dir = path.resolve(buildDir), p = JSON.parse(fs.readFileSync(path.join(dir, "project.json"), "utf8")), t = JSON.parse(fs.readFileSync(path.join(dir, p.timing), "utf8")), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "slides-pdf-")), pages = [];
  try {
    t.sections.forEach((sec, i) => {
      const f = Math.max(Math.round(sec.start * FPS), Math.round((sec.end - 0.5) * FPS)), seg = p.segments.find((s) => f >= s.from && f < s.to) ?? p.segments.at(-1), png = path.join(tmp, `p${i}`);
      execFileSync(process.execPath, [cliPath(), "render", path.join(dir, seg.spec), "--signal", path.join(dir, p.track), "--seed", String(p.seed), "--start", String(f), "--end", String(f + 1), "--width", String(p.width), "--height", String(p.height), "--strict", ...(p.creative ? ["--creative"] : []), ...(p.assets ? ["--assets", path.join(dir, p.assets)] : []), "--png", png], { stdio: ["ignore", "ignore", "pipe"] });
      const jpg = path.join(tmp, `p${i}.jpg`); execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", path.join(png, `${String(f).padStart(6, "0")}.png`), "-q:v", "2", jpg]); pages.push(fs.readFileSync(jpg));
    });
    const W = p.width * 0.5, H = p.height * 0.5, objs = [], add = (body) => { objs.push(body); return objs.length; };   // points: half the pixel size
    const catalog = add(null), pagesObj = add(null), kids = [];
    pages.forEach((jpg) => { const img = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`), jpg, Buffer.from("\nendstream")]));
      const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`, content = add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`)); });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`; objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
    const parts = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")], offs = []; let pos = parts[0].length;
    objs.forEach((o, i) => { const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(o) ? o : Buffer.from(o), Buffer.from("\nendobj\n")]); offs.push(pos); parts.push(b); pos += b.length; });
    const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
    fs.writeFileSync(outPdf, Buffer.concat([...parts, Buffer.from(xref)])); return { pdf: outPdf, pages: pages.length, size: [W, H] };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file, out] = process.argv.slice(2), flag = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    if (cmd === "check" && file) { const o = parseOutline(fs.readFileSync(file, "utf8")); console.log(JSON.stringify({ deck: o.deck, slides: o.slides.map((s) => `${s.kind}: ${s.title}${s.notes ? " (notes)" : ""}`), problems: o.problems }, null, 1)); if (o.problems.length) process.exitCode = 1; }
    else if (cmd === "voices" && file && out) { const o = parseOutline(fs.readFileSync(file, "utf8")); if (o.problems.length) throw new Error(o.problems.join("; ")); fs.writeFileSync(out, toDialogue(o)); console.log(`wrote ${out}: ${o.slides.filter((s) => s.notes).length} narrated slides; next: dialogue.mjs plan, voice it, dialogue.mjs layout, audio.mjs mix and finish`); }
    else if (cmd === "pdf" && file && out) console.log(JSON.stringify(slidesPdf(file, out), null, 1));
    else if (cmd === "stills" && file && out && process.argv[5]) console.log(JSON.stringify(slideStills(file, out, process.argv[5]), null, 1));
    else if (cmd === "build" && file && out) console.log(JSON.stringify(await buildDeck(file, out, { audio: flag("audio"), dialogue: flag("dialogue"), music: flag("music") }), null, 1));
    else { console.error("usage: slides.mjs check <outline.md> | voices <outline.md> <dialogue.txt> | build <outline.md> <out-dir> [--audio final.wav --dialogue dialogue.json] [--music bed.mp3] | stills <build-dir> <deck.mp4> <out-dir> | pdf <build-dir> <deck.pdf>"); process.exit(2); }
  } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
