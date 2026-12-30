#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-audio: two (or more) voices in conversation: podcasts, interviews, debates, a Q&A explainer, an audio drama, a
// language lesson, two characters talking in a video. A plain-text script becomes an audio plan; once each line is voiced,
// `layout` times the turns from the real audio (natural gaps, pauses, interruptions, back-channel "mm-hm"s), evens the
// voices' levels, and writes who-speaks-when for captions and for animating the speakers.
//
//   dialogue.mjs plan    <script.txt> <audio-plan.json>     script -> plan (voice cues in order, no times yet)
//   (fill the voice files: e.g. python providers/kokoro_say.py --plan audio-plan.json)
//   dialogue.mjs layout  <audio-plan.json>                  times every line from its audio; levels; dialogue.json beside the plan
//   dialogue.mjs captions <audio-plan.json> <out.srt|out.vtt>   speaker-labelled captions, one per line (VTT gets <v Name> tags)
//   then: audio.mjs check / mix / finish / mux as usual
//
// Script format (UTF-8 text):
//   title: The fourth axis
//   speaker ocula: kokoro af_bella 1.0 pan -0.25 name "Ocula"
//   speaker pell:  kokoro am_echo 0.92 pan 0.25 name "Pell"
//   music bed: music/bed.wav gain -14 synth                (optional: `intro` before the first line, `bed` looped under all, `outro`; provider word: suno library synth recording other)
//   ---
//   OCULA: Pell. Have you ever looked at a shadow and thought, that's not the whole thing?
//   PELL: Every morning.
//   (pause 1.2)                    a silence of 1.2 s before the next line
//   OCULA: ...
//   PELL (over): Mm-hm.            starts 0.4 s before the previous line ends (a back-channel or an interruption)
//   PELL (quick): ...              a tight 0.1 s gap; (slow) a 0.8 s gap
//   (header) gaps: turn 0.3 same 0.12 head 0.6 tail 1   seconds between speakers, the same speaker going on, before the first line, after the last
//   # Chapter title                a chapter starts with the next line (podcast chapters); // starts a comment
import fs from "node:fs"; import path from "node:path"; import { ffmpegRun, ffprobeSync } from "./ff.mjs"; import { fileURLToPath } from "node:url";
import { speechReader, captionTokens } from "./pronunciation.mjs";
import { readPlan, measure } from "./audio.mjs";

/** One "speaker <id>: <provider> <voice> [speed] [pan p] [name "Shown"]" line -> { id, speaker }, or null. Shared with
 *  the documentary script, which declares its voices the same way. */
export function parseSpeaker(line) {
  const m = line.match(/^speaker\s+([a-z][a-z0-9_-]*)\s*:\s*(\S+)\s+(\S+)(.*)$/i); if (!m) return null;
  const rest = m[4], sp = { provider: m[2], voice: m[3] }, num = rest.match(/^\s*([\d.]+)/); if (num) sp.speed = Number(num[1]);
  const pan = rest.match(/pan\s+(-?[\d.]+)/); if (pan) sp.pan = Number(pan[1]); const nm = rest.match(/name\s+"([^"]+)"/); sp.name = nm ? nm[1] : m[1][0].toUpperCase() + m[1].slice(1);
  return { id: m[1].toLowerCase(), speaker: sp };
}
/** Parse a dialogue script into { title, speakers, music, gaps, lines }. */
export function parseScript(text) {
  const out = { title: "", speakers: {}, music: {}, gaps: {}, lines: [] }; let body = false, pause = 0, chapter;
  for (const [n, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim(); if (!line || line.startsWith("//") || (!body && line.startsWith("#"))) continue;   // comments: // anywhere, # in the header
    if (!body) {
      if (line === "---") { body = true; continue; }
      let m;
      if ((m = line.match(/^title:\s*(.+)$/i))) out.title = m[1];
      else if ((m = parseSpeaker(line))) out.speakers[m.id] = m.speaker;
      else if ((m = line.match(/^gaps:\s*(.+)$/i))) for (const [, k, v] of m[1].matchAll(/(turn|same|head|tail)\s+([\d.]+)/g)) out.gaps[k] = Number(v);
      else if ((m = line.match(/^music\s+(intro|outro|bed)\s*:\s*(\S+)(.*)$/i))) { const g = m[3].match(/gain\s+(-?[\d.]+)/), f = m[3].match(/fade\s+([\d.]+)/); const pv = m[3].match(/\b(suno|library|synth|recording|other)\b/); out.music[m[1].toLowerCase()] = { file: m[2], gain: g ? Number(g[1]) : -10, fade: f ? Number(f[1]) : 1.5, provider: pv ? pv[1] : "other" }; }
      else throw new Error(`line ${n + 1}: before "---", expected title:, speaker or music, got "${line}"`);
      continue;
    }
    let m;
    if ((m = line.match(/^#{1,2}\s+(.+)$/))) { chapter = m[1].trim(); continue; }
    if ((m = line.match(/^\(pause\s+([\d.]+)\)$/i))) { pause += Number(m[1]); continue; }
    if ((m = line.match(/^([A-Za-z][A-Za-z0-9_-]*)\s*(?:\(([^)]*)\))?\s*:\s*(.+)$/))) {
      const id = m[1].toLowerCase(); if (!out.speakers[id]) throw new Error(`line ${n + 1}: speaker "${m[1]}" is not declared (speaker ${id}: provider voice ...)`);
      const how = (m[2] ?? "").toLowerCase().split(/[,\s]+/).filter(Boolean), bad = how.filter((h) => !["over", "quick", "slow"].includes(h)); if (bad.length) throw new Error(`line ${n + 1}: unknown direction (${bad.join(", ")}); use over, quick or slow`);
      out.lines.push({ speaker: id, text: m[3], pause, over: how.includes("over"), quick: how.includes("quick"), slow: how.includes("slow"), line: n + 1, ...(chapter ? { chapter } : {}) }); pause = 0; chapter = undefined; continue;
    }
    throw new Error(`line ${n + 1}: expected "NAME: words" or "(pause N)", got "${line}"`);
  }
  if (!out.lines.length) throw new Error("the script has no lines after ---");
  return out;
}

/** A plan from a script: speakers, one voice cue per line (file voice/NNN-speaker.wav, placed later by layout), music beds. */
export function scriptToPlan(s) {
  const cues = s.lines.map((l, i) => ({ id: `l${String(i + 1).padStart(3, "0")}`, layer: "voice", at: 0, speaker: l.speaker, text: l.text, file: `voice/${String(i + 1).padStart(3, "0")}-${l.speaker}.wav`,
    ...(l.chapter ? { chapter: l.chapter } : {}), turn: { pause: l.pause, ...(l.over ? { over: true } : {}), ...(l.quick ? { quick: true } : {}), ...(l.slow ? { slow: true } : {}) } }));
  for (const [k, m] of Object.entries(s.music)) cues.push({ id: k, layer: "music", at: 0, file: m.file, gain: m.gain, fadeIn: k === "intro" ? 0 : m.fade, fadeOut: m.fade, duck: true, source: { provider: m.provider } });
  return { format: "animspec-audio/1", title: s.title, duration: 1, rights: "", speakers: s.speakers, dialogue: { music: s.music, gaps: s.gaps }, cues };
}

const probe = (f) => Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim());
/** Where speech starts and ends inside a file (leading and trailing silence skipped). */
export function speechSpan(f) {
  const d = probe(f), log = ffmpegRun(["-nostdin", "-hide_banner", "-nostats", "-i", f, "-af", "silencedetect=n=-42dB:d=0.06", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "";
  const st = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, +m[1])), en = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  let s = 0, e = d; if (st.length && st[0] <= 0.01 && en.length) s = en[0]; const last = st.at(-1); if (last !== undefined && last > s && (en.length < st.length || en.at(-1) >= d - 0.02)) e = last;
  return { s, e, d };
}
/** Time every line from its audio. Gaps between speakers ~0.3 s (a natural turn), 0.12 s for the same speaker going on,
 *  `quick` 0.1, `slow` 0.8, plus any (pause); `over` starts 0.4 s before the previous line's speech ends. A small,
 *  seeded variation keeps the rhythm from sounding metronomic. Voice levels are matched (gain) to `level` LUFS. */
export function layout(plan, { level = -20, seed = 7 } = {}) {
  const read = speechReader(plan);
  const G = { turn: 0.3, same: 0.12, head: 0.6, tail: 1.0, ...(plan.dialogue?.gaps ?? {}) }, head = G.head, tail = G.tail;
  const voice = plan.cues.filter((c) => c.layer === "voice"), music = plan.dialogue?.music ?? {}; let prevEnd = null, prevSp = null, k = seed; const jitter = () => { k = (k * 9301 + 49297) % 233280; return (k / 233280 - 0.5) * 0.12; };
  const introLen = music.intro ? Math.min(probe(path.join(plan.dir, music.intro.file)), 6) : 0, segments = [];
  for (const c of voice) {
    const f = path.join(plan.dir, c.file); if (!fs.existsSync(f)) throw new Error(`${c.id}: ${c.file} is missing; voice the lines first`);
    const sp = speechSpan(f), t = c.turn ?? {}; let start;
    if (prevEnd === null) start = head + introLen * 0.6 + (t.pause ?? 0);
    else { const gap = t.over ? -0.4 : t.quick ? 0.1 : t.slow ? 0.8 : prevSp === c.speaker ? G.same : G.turn + jitter(); start = Math.max(0, prevEnd + gap + (t.pause ?? 0)); }
    c.at = +(start - sp.s).toFixed(3); if (c.at < 0) { c.trimStart = -c.at; c.at = 0; }
    const lv = (() => { try { return measure(f).lufs; } catch { return NaN; } })(); c.gain = Number.isFinite(lv) && lv > -70 ? +Math.max(-12, Math.min(12, level - lv)).toFixed(1) : 0;
    const s = plan.speakers?.[c.speaker]; if (s?.pan !== undefined) c.pan = s.pan;
    const tokens = fs.existsSync(f + ".words.json") ? captionTokens(c, read(c), JSON.parse(fs.readFileSync(f + ".words.json", "utf8"))) : null;
    const words = tokens ? tokens.map((w) => ({ t0: +(c.at + w.t0).toFixed(3), t1: +(c.at + w.t1).toFixed(3), text: w.text })) : null;
    segments.push({ id: c.id, speaker: c.speaker, name: s?.name ?? c.speaker, ...(c.chapter ? { chapter: c.chapter } : {}), t0: +(c.at + sp.s).toFixed(3), t1: +(c.at + sp.e).toFixed(3), text: c.text, ...(words ? { words } : {}), ...(t.over ? { over: true } : {}) });
    prevEnd = c.at + sp.e; prevSp = c.speaker;
  }
  const outroLen = music.outro ? probe(path.join(plan.dir, music.outro.file)) : 0;
  plan.duration = +(prevEnd + tail + (music.outro ? Math.min(outroLen, 4) : 0)).toFixed(3);
  for (const c of plan.cues.filter((q) => q.layer === "music")) { if (c.id === "outro") c.at = +(prevEnd + 0.3).toFixed(3); else c.at = 0; if (c.id === "bed") c.loop = true; }
  return { segments, duration: plan.duration };
}
/** Who holds the floor, as contiguous spans covering 0..duration: [{ t0, t1, speaker }]. The floor changes at each line's
 *  start, except for short overlapping back-channels ("mm-hm", under `backchannel` seconds), which leave it where it is.
 *  animspec has ONE viseme (and one amplitude) channel, so a scene with several talking characters shows the active
 *  speaker's mouth layer in each span and the others' closed: cut the picture into clips at these spans. */
export function speakerSpans(segments, duration, { backchannel = 1.2 } = {}) {
  const spans = [];
  for (const g of segments) {
    if (spans.length && g.over && g.t1 - g.t0 < backchannel) continue;
    if (spans.length && spans.at(-1).speaker === g.speaker) continue;
    const t0 = spans.length ? g.t0 : 0; if (spans.length) spans.at(-1).t1 = t0; spans.push({ t0, t1: duration, speaker: g.speaker });
  }
  return spans.map((x) => ({ ...x, t0: +x.t0.toFixed(3), t1: +x.t1.toFixed(3) }));
}
const stamp = (t, vtt) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60), ms = Math.round((t % 1) * 1000); return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${vtt ? "." : ","}${String(ms).padStart(3, "0")}`; };
/** Captions from dialogue.json segments: SRT with "Name: " prefixes, or WebVTT with <v Name> voice tags. Long lines split at ~84 chars. */
/** Caption-sized pieces of every line: [{ t0, t1, text, name, speaker }], long lines split at punctuation by their words. */
export function captionChunks(segments, max = 84) { const cues = []; for (const g of segments) { const parts = g.text.length > max && g.words ? splitWords(g) : [{ t0: g.t0, t1: g.t1, text: g.text }]; for (const p of parts) cues.push({ ...p, name: g.name, speaker: g.speaker }); } return cues; }
export function captions(segments, vtt = false) {
  const cues = captionChunks(segments);
  return (vtt ? "WEBVTT\n\n" : "") + cues.map((c, i) => `${vtt ? "" : `${i + 1}\n`}${stamp(c.t0, vtt)} --> ${stamp(c.t1, vtt)}\n${vtt ? `<v ${c.name}>${c.text}` : `${c.name}: ${c.text}`}\n`).join("\n");
}
function splitWords(g) {   // split the ORIGINAL text at punctuation into chunks of ~60 characters, then time each chunk by its words
  const pieces = g.text.split(/(?<=[.,!?;:])\s+/), chunks = []; let cur = "";
  for (const p of pieces) { if (cur && (cur + " " + p).length > 60) { chunks.push(cur); cur = p; } else cur = cur ? `${cur} ${p}` : p; } if (cur) chunks.push(cur);
  for (let i = chunks.length - 2; i >= 0; i--) if (chunks[i].length < 18) chunks.splice(i, 2, `${chunks[i]} ${chunks[i + 1]}`);   // no one-word captions
  const count = (t) => (t.match(/[A-Za-z0-9'’]+/g) ?? []).length; let k = 0;
  return chunks.map((text) => { const n = count(text), ws = g.words.slice(k, Math.min(g.words.length, k + Math.max(1, n))); k += n; return ws.length ? { t0: ws[0].t0, t1: ws.at(-1).t1, text } : null; }).filter(Boolean);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...pos] = process.argv.slice(2), die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "plan" && pos.length === 2) { const s = parseScript(fs.readFileSync(pos[0], "utf8")), p = scriptToPlan(s); fs.writeFileSync(pos[1], JSON.stringify(p, null, 1)); const n = {}; for (const l of s.lines) n[l.speaker] = (n[l.speaker] ?? 0) + 1; console.log(`${pos[1]}: ${s.lines.length} lines (${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(", ")}); now voice them, then dialogue.mjs layout. Set "rights" in the plan.`); }
    else if (cmd === "layout" && pos.length === 1) { const plan = readPlan(pos[0]), r = layout(plan), dir = plan.dir; delete plan.dir; fs.writeFileSync(pos[0], JSON.stringify(plan, null, 1)); fs.writeFileSync(path.join(dir, "dialogue.json"), JSON.stringify({ title: plan.title, duration: r.duration, speakers: plan.speakers, segments: r.segments }, null, 1)); console.log(`${r.segments.length} lines timed, ${r.duration}s; levels matched; wrote dialogue.json`); }
    else if (cmd === "captions" && pos.length === 2) { const plan = readPlan(pos[0]), d = JSON.parse(fs.readFileSync(path.join(plan.dir, "dialogue.json"), "utf8")); fs.writeFileSync(pos[1], captions(d.segments, pos[1].endsWith(".vtt"))); console.log(`wrote ${pos[1]}`); }
    else die("usage:\n  dialogue.mjs plan <script.txt> <audio-plan.json>\n  dialogue.mjs layout <audio-plan.json>\n  dialogue.mjs captions <audio-plan.json> <out.srt|out.vtt>", 2);
  } catch (e) { die(e.message); }
}
