#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Collage documentaries: a narrated episode built from a sourced script, licensed pictures traced into a few moody tones,
// and typewriter cards. You write data (shots.json); this draws, times, crossfades, credits and checks it.
//
//   node collage.mjs traces <shots.json> --img img          trace every picture the shots use, in each mood they ask for
//   node collage.mjs render <script.md> <timing.json> <shots.json> <voice.wav> <out.mp4> [--draft]
//
// The script and timing come from script.mjs (check, voices, timing). shots.json, paths relative to it:
//   { "kicker": "AN UNSOLVED MYSTERY", "traces": "trace", "licences": "img/licences.json", "mood": "night", "direction": "direction.md",
//     "palette": { "bg": "#0b1020", "ink": "#05070d", "text": "#d8d2c2", "accent": "#b3202a", "dim": "#8a93a8", "lamp": "#ffd68c" },
//     "credits": ["Narration: synthetic voice (Kokoro-82M)"], "crossfade": 0.4, "fog": true,
//     "shots": [ one per sentence, in order ] }
// A shot (the sentence's time on screen, up to the next sentence):
//   { "trace": "lighthouse", "mood": "fog", "draw": 0.85, "zoom": [1, 1.05], "focus": [0.5, 0.5], "darken": [0.15, 0.5],
//     "lamp": { "at": [0.5, 0.235] }, "circle": { "at": [0.47, 0.44], "r": 0.18, "from": 0.55 }, "stamp": { "text": "26 DEC 1900", "from": 0.4 } }
//        draw: draw the picture on over that fraction of the shot (omit: already drawn); zoom: start/end (a slow push);
//        circle and stamp: red annotations, `from` a fraction of the shot
//   { "card": ["THE BEDS UNMADE.", { "text": "STILL INSIDE.", "accent": true }], "gap": 1.4, "size": 72, "behind": { "trace": "lighthouse" } }
//        lines type out one after another; a line can be { "text", "accent", "strike": seconds, "struck": true, "typed": false };
//        "note": { "text": "FROM A BALLAD, 1912", "at": 2.6 } adds a red line below
//   { "quote": "an extra large sea", "by": ["NORTHERN LIGHTHOUSE BOARD", "INQUIRY, DECEMBER 1900"] }
// A title card plays before the first sentence, a chapter card in each chapter gap, and the sources card at the end: built
// from the script's footnotes and licences.json (artist + licence per picture), with the share-alike note when one applies.
// Joins are crossfades, never hard cuts. The MP4 is kept only if it passes the flash check; its loudness is measured.
// A final render (not --draft) refuses a script with unsourced claims and a direction.md without the user's quoted answer.
import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process"; import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { Pen } from "./pen.mjs";
import { parseScript } from "./script.mjs";
import { traceImage, moduleSource, MOODS } from "./trace.mjs";
import { checkFlash } from "./check-flash.mjs";
import { measure } from "./audio.mjs";
import { checkDirection, checkScript } from "./render.mjs";
import { checkPreproduction } from "./preprod.mjs";
import { KINDS as CHART_KINDS, validate as validateCharts } from "./charts.mjs";
import { KINDS as LESSON_KINDS, validate as validateLessons } from "./lessons.mjs";
import { KINDS as MATH_KINDS, validate as validateMath } from "./mathviz.mjs";

const PAL = { bg: "#0b1020", ink: "#05070d", text: "#d8d2c2", accent: "#b3202a", dim: "#8a93a8", lamp: "#ffd68c" };
/** Looks: bg (the page), ink (cards and the subtitle box), text, accent, dim, lamp; plus fog and vignette strength.
 *  mystery: night navy (history, unsolved cases); paper: a light page (data stories); chalk: a green board (lessons);
 *  blueprint: deep blue (math and science). A shots.json "palette" overrides any colour. */
export const THEMES = {
  mystery: { pal: PAL, fog: true, vignette: 0.6 },
  paper: { pal: { bg: "#f6f2e9", ink: "#e9e2d2", text: "#1c1a20", accent: "#c8402c", dim: "#8a8478", lamp: "#ffd68c" }, fog: false, vignette: 0.12 },
  chalk: { pal: { bg: "#1f3a2e", ink: "#16291f", text: "#ece8dc", accent: "#f2c14e", dim: "#9fb3a6", lamp: "#ffe8a8" }, fog: false, vignette: 0.35 },
  blueprint: { pal: { bg: "#0d2340", ink: "#081830", text: "#e8f1ff", accent: "#ffb347", dim: "#7fa3c8", lamp: "#ffe0a8" }, fog: false, vignette: 0.3 },
};
/** Every shot kind beyond trace, card and quote: charts and stats (charts.mjs), lessons (lessons.mjs), math (mathviz.mjs). */
export const KINDS = { ...CHART_KINDS, ...LESSON_KINDS, ...MATH_KINDS };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const rgba = (hx, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)).join(",")},${a})`;
const strip = (h = "") => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** The sources card's lines: facts from the script's footnotes, pictures grouped by artist and licence, extra credits,
 *  and the share-alike note when a picture is CC BY-SA (traced shots are adaptations). */
export function sourceLines(script, licences = {}, credits = []) {
  const lines = [];
  for (const s of Object.values(script.sources ?? {})) lines.push(`Facts: ${s.text.replace(/https?:\/\/\S+/g, "").replace(/[\s.,;]+$/, "").trim()}`);
  const groups = new Map(); for (const v of Object.values(licences)) { const k = `${strip(v.artist) || "Unknown"}|${v.licence}`; groups.set(k, (groups.get(k) ?? 0) + 1); }
  for (const [k, n] of groups) { const [who, lic] = k.split("|"); lines.push(`Pictures: ${who}, ${lic}${n > 1 ? ` (${n} pictures)` : ""}${/^CC/i.test(lic) ? ", traced and adapted" : ""}`); }
  lines.push(...credits);
  if (Object.values(licences).some((v) => /BY-SA/i.test(v.licence))) lines.push("Shots traced from CC BY-SA pictures are shared under the same licence");
  return lines;
}

/** The film's segments: title, one per sentence (until the next), chapter cards in the gaps, sources at the end. */
export function segmentsOf(timing, shots) {
  const S = timing.words, chapters = (timing.sections ?? []).map((s, i) => ({ ...s, n: i + 1 })), segs = [];
  if (S.length !== shots.length) throw new Error(`shots.json has ${shots.length} shots for ${S.length} sentences: one shot per sentence`);
  segs.push({ a: 0, b: S[0].t0, kind: "title" });
  S.forEach((w, i) => { const next = S[i + 1], chap = next && chapters.find((c) => c.start > w.t0 && c.start <= next.t0);
    const end = chap ? chap.start : next ? next.t0 : Math.min(timing.duration, w.t1 + 0.8); segs.push({ a: w.t0, b: end, shot: i, text: w.text, speaker: w.speaker });
    if (chap) segs.push({ a: chap.start, b: next.t0, kind: "chapter", chapter: chap }); });
  segs.push({ a: segs.at(-1).b, b: timing.duration, kind: "sources" });
  return segs.filter((s) => s.b > s.a);
}

/** A film: frameAt(time) paints a W x H canvas. Traces load from `traces` (name.mjs or name-mood.mjs). */
export async function makeFilm({ script, timing, shots: cfg, dir = ".", draft = false, fps = 30 }) {
  const TH = THEMES[cfg.theme ?? "mystery"]; if (!TH) throw new Error(`theme: ${Object.keys(THEMES).join(", ")}`);
  const W = draft ? 960 : 1920, H = draft ? 540 : 1080, u = W / 1920, P = { ...TH.pal, ...(cfg.palette ?? {}) }, shots = cfg.shots, segs = segmentsOf(timing, shots), XF = cfg.crossfade ?? 0.4, vig = cfg.vignette ?? TH.vignette, fogOn = cfg.fog ?? TH.fog;
  shots.forEach((s, i) => { if (!s.trace && !s.card && !s.quote && !Object.keys(KINDS).some((k) => s[k] !== undefined)) throw new Error(`shot ${i + 1}: needs one of trace, card, quote, ${Object.keys(KINDS).join(", ")}`); });
  for (const v of [validateCharts, validateLessons, validateMath]) v(shots, { script, dir });   // every number sourced, every expression valid: before a frame is drawn
  const licences = cfg.licences ? JSON.parse(fs.readFileSync(path.resolve(dir, cfg.licences), "utf8")) : {}, credits = sourceLines(script, licences, cfg.credits ?? []);
  const traces = {};
  async function trace(name, mood) {
    const key = `${name}${mood ? "-" + mood : ""}`; if (traces[key]) return traces[key]; const f = path.resolve(dir, cfg.traces ?? "trace", `${key}.mjs`);
    if (!fs.existsSync(f)) throw new Error(`no trace ${path.relative(dir, f)}: run collage.mjs traces first`);
    const m = await import(pathToFileURL(f).href), p = new Pen(m.meta.width - (m.meta.width % 2), m.meta.height - (m.meta.height % 2), { seed: 5 }); m.draw(p);
    return (traces[key] = { p, full: p.render({ progress: 1, recipe: { grain: true, wobble: 0.4 } }), steps: new Map() });
  }
  for (const s of shots) for (const t of [s, s.behind].filter((x) => x?.trace)) await trace(t.trace, t.mood);   // load all up front
  const drawn = (t, prog) => { if (prog >= 1) return t.full; const k = Math.round(prog * 60); if (!t.steps.has(k)) t.steps.set(k, t.p.render({ progress: k / 60, paper: P.text, recipe: { grain: true, wobble: 0.4 } })); return t.steps.get(k); };
  const cover = (g, img, zoom = 1, [fx, fy] = [0.5, 0.5]) => { const k = Math.max(W / img.width, H / img.height) * zoom, w = img.width * k, h = img.height * k; g.drawImage(img, (W - w) * fx, (H - h) * fy, w, h); };
  // typewriter: the line's place is set by its FULL width, so a centred line never shifts while it types
  function type(g, text, cx, y, size, t, { color = P.text, font = "Courier New", cps = 28, align = "center", strike = 0, typed = true } = {}) {
    g.font = `bold ${Math.round(size * u)}px "${font}"`; const full = g.measureText(text).width, x0 = align === "center" ? cx - full / 2 : cx;
    const shown = typed ? text.slice(0, Math.max(0, Math.floor(t * cps))) : text; g.fillStyle = color; g.textAlign = "left"; g.fillText(shown, x0, y);
    if (strike > 0) { g.strokeStyle = P.accent; g.lineWidth = size * u * 0.12; g.beginPath(); g.moveTo(x0 - 10 * u, y - size * u * 0.32); g.lineTo(x0 - 10 * u + (full + 20 * u) * clamp(strike), y - size * u * 0.36); g.stroke(); }
    return x0;
  }
  const FOG = Array.from({ length: 6 }, (_, i) => ({ x: (i * 397) % 1920, y: 300 + ((i * 211) % 600), r: 380 + (i % 3) * 140, v: 10 + (i % 4) * 6 }));
  const fog = (g, time) => { if (!fogOn) return; g.save(); g.filter = `blur(${Math.round(60 * u)}px)`; for (const f of FOG) { g.globalAlpha = 0.07; g.fillStyle = P.text; g.beginPath(); g.ellipse((((f.x + time * f.v) % 2720) - 400) * u, f.y * u, f.r * u, f.r * 0.35 * u, 0, 0, Math.PI * 2); g.fill(); } g.restore(); };
  const vignette = (g) => { const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(0,0,0,${vig})`); g.fillStyle = v; g.fillRect(0, 0, W, H); };
  const lamp = (g, x, y, k) => { const r = g.createRadialGradient(x, y, 0, x, y, 120 * u); r.addColorStop(0, rgba(P.lamp, 0.55 * k)); r.addColorStop(1, rgba(P.lamp, 0)); g.fillStyle = r; g.fillRect(x - 130 * u, y - 130 * u, 260 * u, 260 * u); };
  // with two or more voices, the speaker's name leads the line in the accent colour
  const names = Object.keys(script.speakers ?? {}).length > 1 ? Object.fromEntries(Object.entries(script.speakers).map(([k, v]) => [k, (v.name ?? k).toUpperCase()])) : {};
  const subtitle = (g, text, who) => { g.font = `${Math.round(34 * u)}px "Georgia"`; g.textAlign = "left"; const lead = who ? `${who}  ` : "", lw = lead ? (g.font = `bold ${Math.round(30 * u)}px "Georgia"`, g.measureText(lead).width) : 0; g.font = `${Math.round(34 * u)}px "Georgia"`; const tw = g.measureText(text).width, w = lw + tw, x0 = W / 2 - w / 2;
    g.fillStyle = rgba(P.ink, 0.6); g.fillRect(x0 - 24 * u, H - 112 * u, w + 48 * u, 56 * u); if (lead) { g.font = `bold ${Math.round(30 * u)}px "Georgia"`; g.fillStyle = P.accent; g.fillText(lead, x0, H - 72 * u); } g.font = `${Math.round(34 * u)}px "Georgia"`; g.fillStyle = P.text; g.fillText(text, x0 + lw, H - 72 * u); };
  const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };

  async function pictureShot(g, s, t, d) {
    const tr = await trace(s.trace, s.mood), z = Array.isArray(s.zoom) ? s.zoom : [s.zoom ?? 1, s.zoom ?? 1], k = clamp(t / d);
    cover(g, s.draw ? drawn(tr, ease(clamp(t / (d * s.draw)))) : tr.full, lerp(z[0], z[1], k), s.focus ?? [0.5, 0.5]);
    if (s.lamp) lamp(g, s.lamp.at[0] * W, s.lamp.at[1] * H, 0.6 + 0.4 * Math.sin(t * (s.lamp.speed ?? 1.2)));   // a slow glow, never a flicker
    if (s.darken) { fill(g, rgba(P.ink, lerp(s.darken[0], s.darken[1], k))); }
    if (s.circle) { const c = clamp((t - d * (s.circle.from ?? 0.5)) / 0.8); if (c > 0) { g.strokeStyle = P.accent; g.lineWidth = 9 * u; g.beginPath(); g.arc(s.circle.at[0] * W, s.circle.at[1] * H, (s.circle.r ?? 0.18) * H, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c); g.stroke(); } }
    if (s.stamp) type(g, s.stamp.text, 120 * u, 160 * u, 56, t - d * (s.stamp.from ?? 0.4), { color: P.accent, align: "left" });
  }
  async function cardShot(g, s, t) {
    if (s.behind) { const tr = await trace(s.behind.trace, s.behind.mood); cover(g, tr.full, s.behind.zoom ?? 1.1); fill(g, rgba(P.ink, 0.55)); } else fill(g, P.bg);
    const lines = s.card.map((l) => (typeof l === "string" ? { text: l } : l)), size = s.size ?? 64, step = size * 1.75, y0 = H / 2 - ((lines.length - 1) * step * u) / 2 + size * u * 0.35, gap = s.gap ?? 1.4;
    lines.forEach((l, i) => type(g, l.text, W / 2, y0 + i * step * u, size, l.typed === false ? 99 : t - i * gap, { color: l.accent ? P.accent : l.dim ? P.dim : P.text, typed: l.typed !== false, strike: l.struck ? 1 : l.strike !== undefined ? (t - l.strike) / 0.6 : 0 }));
    if (s.note) type(g, s.note.text, W / 2, Math.min(H - 170 * u, y0 + lines.length * step * u + 40 * u), 44, t - (s.note.at ?? 0), { color: P.accent });
  }
  function quoteShot(g, s, t) {
    fill(g, P.bg); const by = s.by ?? []; by.forEach((b, i) => type(g, b, W / 2, (420 + i * 70) * u, 50, t - i * 0.6, { color: P.dim }));
    type(g, `“${s.quote}”`, W / 2, (420 + by.length * 70 + 150) * u, 70, t - by.length * 0.6 - 0.2, { font: "Georgia" });
  }
  function card(g, t, kicker, title) { fill(g, P.ink); type(g, kicker, W / 2, 440 * u, 40, t * 2, { color: P.accent }); type(g, title.toUpperCase(), W / 2, 560 * u, 88, t, { cps: 18 }); }
  function sources(g, t) {
    fill(g, P.ink); const all = ["SOURCES AND CREDITS", "", ...credits], size = all.length > 9 ? 24 : 30, step = size * 2.3, y0 = H / 2 - ((all.length - 1) * step * u) / 2;
    all.forEach((l, i) => { g.font = `${Math.round((i ? size : 46) * u)}px "Georgia"`; g.fillStyle = i ? P.text : P.accent; g.textAlign = "center"; g.globalAlpha = clamp((t - i * 0.25) / 0.5); g.fillText(l, W / 2, y0 + i * step * u); }); g.globalAlpha = 1;
  }
  const A = createCanvas(W, H), B = createCanvas(W, H), out = createCanvas(W, H);
  async function paint(c, seg, time) {
    const g = c.getContext("2d"), t = time - seg.a, d = seg.b - seg.a; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = "none"; fill(g, P.bg);
    if (seg.kind === "title") card(g, t, cfg.kicker ?? "", script.title || "Untitled");
    else if (seg.kind === "chapter") card(g, t, `CHAPTER ${seg.chapter.n}`, seg.chapter.label);
    else if (seg.kind === "sources") sources(g, t);
    else { const s = shots[seg.shot]; if (s.trace) await pictureShot(g, s, t, d); else if (s.card) await cardShot(g, s, t); else if (s.quote) quoteShot(g, s, t);
      else { const k = Object.keys(KINDS).find((n) => s[n] !== undefined); fill(g, P.bg); await KINDS[k]({ g, W, H, u, P, t, d, time, type, fill, cover, rgba, script, dir, trace, ease, clamp, lerp }, s); } }
    fog(g, time); if (vig > 0) vignette(g); if (seg.text) subtitle(g, seg.text, names[seg.speaker]);
  }
  async function frameAt(time) {
    const i = segs.findIndex((s) => time >= s.a && time < s.b), k = i < 0 ? segs.length - 1 : i, seg = segs[k]; await paint(A, seg, time);
    const og = out.getContext("2d"); og.globalAlpha = 1; og.drawImage(A, 0, 0);
    const prev = segs[k - 1]; if (prev && time - seg.a < XF) { await paint(B, prev, time); og.globalAlpha = 1 - (time - seg.a) / XF; og.drawImage(B, 0, 0); og.globalAlpha = 1; }   // crossfade, never a hard cut
    return out;
  }
  return { W, H, fps, frames: Math.round(timing.duration * fps), segments: segs, credits, frameAt };
}

/** Render to out.mp4: raw frames piped to ffmpeg with the voice, then the flash check (kept only if it passes) and loudness. */
export async function renderCollage({ scriptFile, timingFile, shotsFile, voice, out, draft = false, onFrame }) {
  const script = parseScript(fs.readFileSync(scriptFile, "utf8")), timing = JSON.parse(fs.readFileSync(timingFile, "utf8")), cfg = JSON.parse(fs.readFileSync(shotsFile, "utf8"));
  // the documentary rules: a final render needs every claim sourced and the user's own answer on the direction (drafts don't)
  if (!draft) { const at = (f) => path.resolve(path.dirname(path.resolve(shotsFile)), f); await checkScript({ script: path.relative(path.dirname(path.resolve(shotsFile)), path.resolve(scriptFile)) }, at); const prod = { production: cfg.production, section: cfg.section }; checkDirection({ direction: cfg.direction, ...prod }, at); checkPreproduction({ storyboard: cfg.storyboard, bible: cfg.bible, ...prod }, at); }
  const film = await makeFilm({ script, timing, shots: cfg, dir: path.dirname(path.resolve(shotsFile)), draft }), unchecked = out.replace(/\.mp4$/i, "") + ".unchecked.mp4";
  const ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${film.W}x${film.H}`, "-r", String(film.fps), "-i", "-", "-i", voice, "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-crf", draft ? "26" : "18", "-preset", draft ? "veryfast" : "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", unchecked], { stdio: ["pipe", "ignore", "pipe"] });
  let err = ""; ff.stderr.on("data", (d) => (err += d)); const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c ? no(new Error(`ffmpeg exited ${c}: ${err.slice(-300)}`)) : ok())); });
  for (let f = 0; f < film.frames; f++) { const c = await film.frameAt(f / film.fps); if (!ff.stdin.write(c.data())) await new Promise((r) => ff.stdin.once("drain", r)); onFrame?.(f, film.frames); }
  ff.stdin.end(); await done;
  const flash = await checkFlash(unchecked); if (!flash.pass) return { video: unchecked, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(unchecked, out); let loudness = null; try { loudness = measure(out); } catch { /* silent */ }
  return { video: out, pass: true, frames: flash.frames, seconds: +(film.frames / film.fps).toFixed(3), segments: film.segments.length, credits: film.credits, loudness };
}

/** Trace every picture the shots use, once per mood: img/<name>.(jpg|png) -> traces/<name>.mjs (default mood) or <name>-<mood>.mjs. */
export async function traceShots(shotsFile, { img = "img", detail = 3, width = 1600 } = {}) {
  const dir = path.dirname(path.resolve(shotsFile)), cfg = JSON.parse(fs.readFileSync(shotsFile, "utf8")), out = path.resolve(dir, cfg.traces ?? "trace"), want = new Map(), made = [];
  for (const s of cfg.shots) for (const t of [s, s.behind].filter((x) => x?.trace)) want.set(`${t.trace}${t.mood ? "-" + t.mood : ""}`, { name: t.trace, mood: t.mood });
  fs.mkdirSync(out, { recursive: true });
  for (const [key, { name, mood }] of want) {
    const src = ["jpg", "jpeg", "png"].map((e) => path.resolve(dir, img, `${name}.${e}`)).find((f) => fs.existsSync(f)); if (!src) throw new Error(`no picture for "${name}" in ${img}/`);
    const m = mood ?? cfg.mood ?? "night"; if (!MOODS[m]) throw new Error(`mood "${m}": ${Object.keys(MOODS).join(", ")}`);
    const data = await traceImage(src, { silhouette: m, detail, width }); fs.writeFileSync(path.join(out, `${key}.mjs`), moduleSource(data, { name: key, source: path.basename(src) })); made.push({ trace: key, regions: Array.isArray(data.regions) ? data.regions.length : data.regions, separation: data.separation });
  }
  return made;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && rest[i - 1] !== "--draft")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  try {
    if (cmd === "traces" && pos.length === 1) console.log(JSON.stringify(await traceShots(pos[0], { img: flag("img", "img") }), null, 1));
    else if (cmd === "render" && pos.length === 5) {
      const r = await renderCollage({ scriptFile: pos[0], timingFile: pos[1], shotsFile: pos[2], voice: pos[3], out: pos[4], draft: rest.includes("--draft"), onFrame: (f, n) => { if (f % 300 === 0) process.stderr.write(`frame ${f}/${n}\n`); } });
      console.log(JSON.stringify(r, null, 1)); if (!r.pass) process.exitCode = 3;
    } else { console.error("usage: collage.mjs traces <shots.json> [--img img] | render <script.md> <timing.json> <shots.json> <voice.wav> <out.mp4> [--draft]"); process.exit(2); }
  } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
