#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-audio: one audio plan (a cue sheet), provider-neutral. The caller decides where each sound comes from (Suno, Kokoro,
// another TTS, a recording, a library, the built-in chip synth); this checks the plan, mixes it, finishes loudness, writes the
// credits and word timings, and puts the result under a picture.
//
//   audio.mjs speech  <audio-plan.json> [cue-id]              preview written and spoken dialogue as JSON without rendering
//   audio.mjs todo    <audio-plan.json>                       what each cue still needs, grouped by provider
//   audio.mjs check   <audio-plan.json>                       every cue has a file and its rights paperwork (exit 1 on errors)
//   audio.mjs mix     <audio-plan.json> <mix.wav>             place voice, music and SFX; duck music under voice; trim to duration
//   audio.mjs finish  <mix.wav> <final.wav> [--lufs -14] [--tp -1]   two-pass loudness to target, then re-measure the result
//   audio.mjs measure <file>                                  integrated loudness, true peak, range of any audio or video file
//   audio.mjs mux     <video.mp4> <final.wav> <out.mp4> [--lufs -14] [--tp -1]   picture + finished audio, then re-measured (exit 1 off target)
//   audio.mjs credits <audio-plan.json> [credits.md]          the attribution list for the description, from each cue's licence
//   audio.mjs words   <audio-plan.json> <timing.json>         word timings for captions and visemes, from <file>.words.json or estimated
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { ffmpegSync, ffmpegRun, ffprobeSync } from "./ff.mjs";
import { fileURLToPath } from "node:url";

import { speechReader, speechPreview, captionTokens } from "./pronunciation.mjs";

export const LAYERS = ["voice", "music", "sfx"];
export const PROVIDERS = ["suno", "kokoro", "tts", "recording", "library", "synth", "other"];
const OWN = new Set(["kokoro", "tts", "recording", "synth"]);   // output the caller made: no licence paperwork, but say who made it

export const readPlan = (file) => { const p = JSON.parse(fs.readFileSync(file, "utf8")); p.dir = path.dirname(path.resolve(file)); return p; };
/** Start time of a cue in seconds: `at` (seconds) or `beat` (needs plan.bpm, with plan.offset = seconds of beat 0). */
export function cueStart(plan, c) { if (c.at !== undefined) return c.at; if (c.beat !== undefined) { if (!plan.bpm) throw new Error(`cue ${c.id}: "beat" needs plan.bpm`); return (plan.offset ?? 0) + (c.beat * 60) / plan.bpm; } return 0; }
/** The provider of a cue: its own source.provider, else its speaker's (voice cues). */
export const providerOf = (plan, c) => c.source?.provider ?? plan.speakers?.[c.speaker]?.provider;
const probe = (f) => { try { return Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim()); } catch { return NaN; } };
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");

/** Problems with a plan: { errors, warns, todo }. final: every file must exist (false = a planning pass: missing files are to-dos). */
export function checkPlan(plan, { final = true } = {}) {
  const errors = [], warns = [], todo = [], ids = new Set();
  let read;
  try { read = speechReader(plan); } catch (err) { errors.push(err.message); }
  if (plan.format !== "animspec-audio/1") errors.push(`format must be "animspec-audio/1"`);
  if (!(plan.duration > 0)) errors.push("duration (seconds of the picture) is required");
  if (!plan.rights) errors.push(`rights: say who holds the rights to use every source here (e.g. "user's own Suno account; library tracks licensed as listed")`);
  for (const [n, s] of Object.entries(plan.speakers ?? {})) if (!PROVIDERS.includes(s.provider)) errors.push(`speaker ${n}: provider "${s.provider}" is not one of ${PROVIDERS.join(", ")}`);
  for (const c of plan.cues ?? []) {
    const where = `cue ${c.id ?? "?"}`;
    if (!c.id || ids.has(c.id)) errors.push(`${where}: needs a unique id`); ids.add(c.id);
    if (!LAYERS.includes(c.layer)) errors.push(`${where}: layer must be ${LAYERS.join(", ")}`);
    let t0; try { t0 = cueStart(plan, c); } catch (e) { errors.push(e.message); continue; }
    if (t0 < 0 || t0 >= plan.duration) errors.push(`${where}: starts at ${t0.toFixed(2)}s, outside 0..${plan.duration}s`);
    const prov = providerOf(plan, c); if (!PROVIDERS.includes(prov)) { errors.push(`${where}: no provider (set source.provider, or a speaker with one): ${PROVIDERS.join(", ")}`); continue; }
    if (c.layer === "voice" && !c.text && prov !== "recording") warns.push(`${where}: a voice cue without text has no captions or word timing`);
    let spoken = c.text;
    if (c.layer === "voice" && read) {
      try { spoken = read(c); } catch (err) { errors.push(err.message); }
    }
    const lic = c.source?.licence;
    if (prov === "library") { if (!lic?.name || !lic?.url) errors.push(`${where}: a library track needs source.licence { name, url } (the track page)`); if (!lic?.proof) errors.push(`${where}: save the licence proof (page, receipt or terms) in the project and set source.licence.proof`); else if (!fs.existsSync(path.join(plan.dir, lic.proof))) errors.push(`${where}: licence proof ${lic.proof} is missing`); if (/CC[- ]?BY/i.test(lic?.name ?? "") && !lic?.credit) errors.push(`${where}: ${lic.name} needs source.licence.credit (the attribution line)`); }
    if (prov === "suno" && !c.source?.id) warns.push(`${where}: record the Suno clip id in source.id so the track can be traced`);
    if (prov === "other" && !lic) warns.push(`${where}: say where this came from and on what terms (source.licence)`);
    if (!c.file) { todo.push({ id: c.id, layer: c.layer, provider: prov, need: describe(plan, c, spoken) }); if (final) errors.push(`${where}: no file yet`); continue; }
    const f = path.join(plan.dir, c.file);
    if (!fs.existsSync(f)) { todo.push({ id: c.id, layer: c.layer, provider: prov, need: describe(plan, c, spoken), file: c.file }); if (final) errors.push(`${where}: ${c.file} does not exist`); continue; }
    if (c.layer === "voice" && spoken !== c.text && !fs.existsSync(f + ".words.json"))
      warns.push(where + ": verify the existing recording against the spoken preview");
    if (c.layer === "voice" && ["kokoro", "tts"].includes(prov) && fs.existsSync(f + ".words.json")) {
      try {
        const side = JSON.parse(fs.readFileSync(f + ".words.json", "utf8"));
        if (typeof side.spoken === "string" && side.spoken !== spoken)
          errors.push(where + ": pronunciation changed since synthesis. Regenerate this cue and its word timings.");
        else if (spoken !== c.text && side.spoken === undefined)
          warns.push(where + ": verify the existing recording against the spoken preview");
      } catch { errors.push(where + ": unreadable word timings"); }
    }
    const d = probe(f); if (!(d > 0)) errors.push(`${where}: ${c.file} is not readable audio`); else if (t0 + d > plan.duration + 0.05 && c.layer !== "music") warns.push(`${where}: runs ${(t0 + d - plan.duration).toFixed(2)}s past the end; it will be cut`);
    if (OWN.has(prov) || prov === "suno") { /* made by the caller or their account: fine */ }
  }
  return { errors, warns, todo };
}
function describe(plan, c, spoken) {
  const at = (() => { try { return `${cueStart(plan, c).toFixed(2)}s${c.beat !== undefined ? ` (beat ${c.beat})` : ""}`; } catch { return "?"; } })();
  if (c.layer === "voice") { const sp = plan.speakers?.[c.speaker] ?? {}; return `${c.speaker ?? "voice"}${sp.voice ? ` (${sp.voice})` : ""} at ${at}: "${spoken ?? ""}"`; }
  return `${c.layer} at ${at}: ${c.brief ?? c.source?.detail ?? "(add a brief)"}`;
}

/** Build and run the ffmpeg mix. Each cue: gain (dB), fadeIn/fadeOut (s), trim (s, cut length), trimStart (s skipped at the
 *  start), pan (-1 left .. 1 right), loop (music: repeat to the end).
 *  Music cues with duck: true are side-chain compressed by the voice bus. Output: 48 kHz stereo WAV of exactly plan.duration. */
export function mixPlan(plan, out, { duck = { threshold: 0.03, ratio: 8, attack: 20, release: 350 } } = {}) {
  const cues = (plan.cues ?? []).filter((c) => c.file), inputs = [], chains = [], bus = { voice: [], music: [], sfx: [] }, ducked = [];
  cues.forEach((c, i) => {
    const t0 = cueStart(plan, c), f = path.join(plan.dir, c.file), len = probe(f), dur = Math.min(c.trim ?? Infinity, c.loop ? plan.duration - t0 : len, plan.duration - t0);
    inputs.push(...(c.loop ? ["-stream_loop", "-1", "-t", String(plan.duration)] : []), "-i", f);   // a looped input is capped at the picture length
    const ts = c.trimStart ?? 0, fx = [`aformat=sample_rates=48000:channel_layouts=stereo`, `atrim=${ts}:${(ts + dur).toFixed(4)}`, "asetpts=PTS-STARTPTS", `volume=${c.gain ?? 0}dB`];
    if (c.pan) { const p = Math.max(-1, Math.min(1, c.pan)); fx.push(`pan=stereo|c0=${(p > 0 ? 1 - p : 1).toFixed(3)}*c0|c1=${(p < 0 ? 1 + p : 1).toFixed(3)}*c1`); }   // -1 left .. 1 right
    if (c.fadeIn) fx.push(`afade=t=in:d=${c.fadeIn}`); if (c.fadeOut) fx.push(`afade=t=out:st=${Math.max(0, dur - c.fadeOut).toFixed(4)}:d=${c.fadeOut}`);
    fx.push(`adelay=${Math.round(t0 * 1000)}:all=1`, `apad=whole_dur=${plan.duration}`, `atrim=0:${plan.duration}`);   // every chain exactly the picture's length: no early end-of-stream races
    chains.push(`[${i}:a]${fx.join(",")}[c${i}]`);
    (c.layer === "music" && c.duck ? ducked : bus[c.layer]).push(`[c${i}]`);
  });
  const mixOf = (labels, name) => (labels.length ? (labels.length === 1 ? `${labels[0]}anull[${name}]` : `${labels.join("")}amix=inputs=${labels.length}:normalize=0:dropout_transition=0[${name}]`) : null);
  const g = [...chains], outs = [];
  const v = mixOf(bus.voice, "voice"); if (v) g.push(v);
  if (ducked.length) {
    g.push(mixOf(ducked, "duckin"));
    if (v) { g.push("[voice]asplit=2[voice][key]", `[duckin][key]sidechaincompress=threshold=${duck.threshold}:ratio=${duck.ratio}:attack=${duck.attack}:release=${duck.release}[ducked]`); outs.push("[ducked]"); } else outs.push("[duckin]");
  }
  if (v) outs.push("[voice]");
  const m = mixOf(bus.music, "music"); if (m) { g.push(m); outs.push("[music]"); }
  const s = mixOf(bus.sfx, "sfx"); if (s) { g.push(s); outs.push("[sfx]"); }
  if (!outs.length) throw new Error("no cue has a file yet: nothing to mix");
  // finite everywhere: each chain is padded to the picture's length above, and the output is capped (an unbounded apad left ffmpeg spinning)
  g.push(`${outs.join("")}amix=inputs=${outs.length}:normalize=0:dropout_transition=0:duration=longest,atrim=0:${plan.duration}[out]`);
  ffmpegSync(["-nostdin", "-v", "error", "-y", ...inputs, "-filter_complex", g.join(";"), "-map", "[out]", "-t", String(plan.duration), "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out], { timeout: Math.max(120000, plan.duration * 4000) });
  const manifest = { plan: plan.title ?? "", duration: plan.duration, out: path.basename(out), sha256: sha(out), cues: cues.map((c) => ({ id: c.id, layer: c.layer, at: +cueStart(plan, c).toFixed(3), file: c.file, sha256: sha(path.join(plan.dir, c.file)), provider: providerOf(plan, c) })) };
  fs.writeFileSync(out.replace(/\.wav$/, "") + ".mix.json", JSON.stringify(manifest, null, 1)); return manifest;
}

/** Integrated loudness (LUFS), true peak (dBTP) and loudness range (LU) of any file with audio. */
export function measure(file) {
  const r = ffmpegRun(["-nostdin", "-hide_banner", "-nostats", "-i", file, "-af", "loudnorm=print_format=json", "-f", "null", "-"], { encoding: "utf8" }), err = r.stderr ?? "";
  if (!err.includes("input_i")) throw new Error(`could not measure ${file}: ${err.split("\n").slice(-3).join(" ")}`);
  const j = JSON.parse(err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1));
  return { lufs: Number(j.input_i), truePeak: Number(j.input_tp), lra: Number(j.input_lra), threshold: Number(j.input_thresh), offset: Number(j.target_offset) };
}
/** Two-pass loudness normalisation to a target, then a re-measure of the written file. ok when within 1 LU and under the peak. */
export function finish(inp, out, { lufs = -14, tp = -1, lra = 11 } = {}) {
  const m = measure(inp), af = `loudnorm=I=${lufs}:TP=${tp}:LRA=${lra}:measured_I=${m.lufs}:measured_TP=${m.truePeak}:measured_LRA=${m.lra}:measured_thresh=${m.threshold}:offset=${m.offset}:linear=true,aresample=48000`;
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", inp, "-af", af, "-ar", "48000", "-c:a", "pcm_s16le", out]);
  const r = measure(out); return { before: m, after: r, target: { lufs, tp }, ok: Math.abs(r.lufs - lufs) <= 1 && r.truePeak <= tp + 0.1 };
}
/** Attribution lines from the plan: every cue whose licence carries a credit, plus a sources list. Markdown. */
export function credits(plan) {
  const lines = [], seen = new Set();
  for (const c of plan.cues ?? []) { const l = c.source?.licence; if (l?.credit && !seen.has(l.credit)) { seen.add(l.credit); lines.push(l.credit); } }
  const src = (plan.cues ?? []).map((c) => { const p = providerOf(plan, c), l = c.source?.licence; return `- ${c.id} (${c.layer}): ${p}${c.source?.detail ? `, ${c.source.detail}` : ""}${c.source?.id ? `, id ${c.source.id}` : ""}${l ? `; ${l.name}${l.url ? `, ${l.url}` : ""}` : ""}`; });
  return `# Credits\n\n## Paste into the description\n\n${lines.length ? lines.join("\n") : "(no source here requires a credit line)"}\n\n## Every source\n\n${src.join("\n")}\n\nRights: ${plan.rights ?? "(not stated)"}\n`;
}
/** Words for captions and visemes: each voice cue's <file>.words.json (from the TTS) shifted to the cue's start; otherwise an
 *  estimate that spreads the cue's text over its audible span by syllables (marked estimated). Output matches timing.json's words. */
export function words(plan) {
  const out = [], notes = [], read = speechReader(plan);
  for (const c of (plan.cues ?? []).filter((q) => q.layer === "voice" && q.file && q.text)) {
    const t0 = cueStart(plan, c), f = path.join(plan.dir, c.file), side = f + ".words.json";
    const timings = fs.existsSync(side) ? captionTokens(c, read(c), JSON.parse(fs.readFileSync(side, "utf8"))) : null;
    if (timings) { for (const w of timings) out.push({ t0: +(t0 + w.t0).toFixed(3), t1: +(t0 + w.t1).toFixed(3), text: w.text, cue: c.id }); continue; }
    const span = audible(f), ws = c.text.split(/\s+/).filter(Boolean), syl = ws.map((w) => Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length)), tot = syl.reduce((a, b) => a + b, 0); let acc = 0;
    ws.forEach((w, i) => { const a = span[0] + ((span[1] - span[0]) * acc) / tot; acc += syl[i]; const b = span[0] + ((span[1] - span[0]) * acc) / tot; out.push({ t0: +(t0 + a).toFixed(3), t1: +(t0 + b).toFixed(3), text: w, cue: c.id, estimated: true }); });
    notes.push(fs.existsSync(side) ? `${c.id}: estimated from syllables (spoken and written tokens differ)` : `${c.id}: estimated from syllables (no ${path.basename(side)})`);
  }
  return { words: out.sort((p, q) => p.t0 - q.t0), notes };
}
function audible(f) {
  const d = probe(f); let s = 0, e = d;
  try { const r = ffmpegRun(["-hide_banner", "-nostats", "-i", f, "-af", "silencedetect=n=-40dB:d=0.08", "-f", "null", "-"], { encoding: "utf8" }); if (r.status !== 0) throw r.error ?? new Error("ffmpeg failed"); const log = r.stderr; const st = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]), en = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]); if (st[0] === 0 && en[0]) s = en[0]; const last = st.at(-1); if (last > s && last > d - 1.5) e = last; } catch { /* keep the whole file */ }
  return [s, e];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  const USAGE = fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   audio.mjs")).map((l) => l.slice(3)).join("\n");
  const die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "speech" && (pos.length === 1 || pos.length === 2)) {
      console.log(JSON.stringify(speechPreview(readPlan(pos[0]), pos[1]), null, 2));
    }
    else if (cmd === "todo" && pos[0]) { const r = checkPlan(readPlan(pos[0]), { final: false }), by = {}; for (const t of r.todo) (by[t.provider] ??= []).push(t); for (const [p, ts] of Object.entries(by)) { console.log(`${p}:`); for (const t of ts) console.log(`  ${t.id.padEnd(10)} ${t.need}${t.file ? `  -> ${t.file}` : ""}`); } if (!r.todo.length) console.log("every cue has a file"); for (const e of r.errors) console.log("ERROR " + e); }
    else if (cmd === "check" && pos[0]) { const r = checkPlan(readPlan(pos[0])); for (const w of r.warns) console.log("WARN  " + w); for (const e of r.errors) console.log("ERROR " + e); console.log(r.errors.length ? `${r.errors.length} error(s)` : `ok${r.warns.length ? ` with ${r.warns.length} warning(s)` : ""}`); process.exit(r.errors.length ? 1 : 0); }
    else if (cmd === "mix" && pos.length === 2) { const plan = readPlan(pos[0]), r = checkPlan(plan); if (r.errors.length) die(r.errors.map((e) => "ERROR " + e).join("\n") + "\nfix the plan first (audio.mjs check)"); const m = mixPlan(plan, pos[1]); console.log(`wrote ${pos[1]}: ${m.cues.length} cues, ${plan.duration}s (manifest ${pos[1].replace(/\.wav$/, "")}.mix.json)`); }
    else if (cmd === "finish" && pos.length === 2) { const r = finish(pos[0], pos[1], { lufs: Number(flag("lufs", -14)), tp: Number(flag("tp", -1)) }); console.log(JSON.stringify(r)); if (!r.ok) die(`not on target: ${r.after.lufs} LUFS, ${r.after.truePeak} dBTP`, 1); }
    else if (cmd === "measure" && pos[0]) console.log(JSON.stringify(measure(pos[0])));
    else if (cmd === "mux" && pos.length === 3) {
      // the DELIVERED file is what counts: AAC encoding can lift true peak by a few tenths of a dB, so re-measure it here
      ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", pos[0], "-i", pos[1], "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", pos[2]]);
      const m = measure(pos[2]), lufs = Number(flag("lufs", -14)), tp = Number(flag("tp", -1)), ok = Math.abs(m.lufs - lufs) <= 1 && m.truePeak <= tp + 0.05;
      console.log(JSON.stringify({ out: pos[2], ...m, target: { lufs, tp }, ok }));
      if (!ok) die(`delivered file is off target (${m.lufs} LUFS, ${m.truePeak} dBTP): finish the WAV with a lower --tp (e.g. ${tp - 0.5}) and mux again`, 1);
    }
    else if (cmd === "credits" && pos[0]) { const md = credits(readPlan(pos[0])); if (pos[1]) { fs.writeFileSync(pos[1], md); console.log(`wrote ${pos[1]}`); } else console.log(md); }
    else if (cmd === "words" && pos.length === 2) { const plan = readPlan(pos[0]), r = words(plan), file = pos[1], t = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { duration: plan.duration, fps: plan.fps ?? 30 }; t.words = r.words.map(({ t0, t1, text }) => ({ t0, t1, text })); fs.writeFileSync(file, JSON.stringify(t, null, 1)); console.log(`${file}: ${r.words.length} words`); for (const n of r.notes) console.log("  " + n); }
    else die(USAGE, 2);
  } catch (e) { die(e.message); }
}
