#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// suno-timing.mjs <audio> <analysis.json> <timing.json> [alignment.json]
// Converts saved Suno connector results. No network. Refuses a shape it does not know.
import { pathToFileURL } from "node:url";
import { SR, checkTiming, decodePcm, die, readJson, sha256, writeJson } from "./lib.mjs";

const num = (o, keys, what) => {
  for (const k of keys) if (Number.isFinite(o?.[k])) return o[k];
  throw new Error(`${what}: none of ${keys.join(", ")} in ${JSON.stringify(o).slice(0, 160)}`);
};
const START = ["start_s", "start", "start_time"], END = ["end_s", "end", "end_time"];

export function convert(a, align, duration) {
  if (a.status !== "complete") throw new Error(`analysis status is "${a.status}", not complete`);
  const warnings = [], t = { duration, beats: [], sections: [], warnings };
  const inSong = (x) => x > 0 && x <= duration;
  t.beats = (a.beats ?? []).map((b) => ({ t: num(b, ["time_s", "t", "time", ...START], "beat"), ...(Number.isInteger(b.bar_position) ? { bar: b.bar_position } : {}) })).filter((b) => inSong(b.t));
  if (!t.beats.length) warnings.push("Suno returned no beats");
  if (Number.isFinite(a.bpm)) t.bpm = a.bpm;
  if (t.bpm < 90) warnings.push(`${t.bpm} BPM may be counted at half speed (${(t.bpm * 2).toFixed(1)}): ask the user; at half speed each beat listed is every second beat`);
  const ones = t.beats.flatMap((b, i) => (b.bar === 1 ? [i] : [])), odd = ones.slice(1).map((x, i) => [x - ones[i], t.beats[ones[i]].t]).filter(([n]) => n !== a.time_signature);
  if (a.time_signature && odd.length) warnings.push(`${odd.length} of ${ones.length - 1} bars are not ${a.time_signature} beats long (first at ${odd[0][1].toFixed(1)} s): check where the bars start before cutting on them`);
  const raw = (a.sections ?? []).map((s) => ({ start: num(s, START, "section"), label: String(s.label ?? "?") })).sort((x, y) => x.start - y.start).filter((s) => s.start < duration - 0.05);
  if (!raw.length) { warnings.push("Suno returned no sections"); raw.push({ start: 0, label: "A" }); }
  // Suno's section edges sit near the beat, often on the pickup: prefer the bar start when it is within
  // two thirds of a beat, else the nearest beat, unless both are over a beat away.
  const beat = t.beats.length > 1 ? (t.beats.at(-1).t - t.beats[0].t) / (t.beats.length - 1) : 0;
  const near = (list, x) => list.reduce((m, b) => (Math.abs(b.t - x) < Math.abs(m - x) ? b.t : m), Infinity);
  for (const r of raw) { const one = near(t.beats.filter((b) => b.bar === 1), r.start), any = near(t.beats, r.start); r.start = Math.abs(one - r.start) < beat * 0.67 ? one : Math.abs(any - r.start) < beat ? any : r.start; }
  for (let i = raw.length - 1; i > 0; i--) if (raw[i].start <= raw[i - 1].start) raw.splice(i, 1);
  raw[0].start = 0; // sections tile the song: each runs to the next one's start
  t.sections = raw.map((s, i) => ({ start: s.start, end: raw[i + 1]?.start ?? duration, label: s.label }));
  if (align) {
    if (align.status !== "complete") warnings.push(`no word timings: alignment status is "${align.status}"`);
    else {
      const ws = align.words ?? [], ok = ws.filter((w) => w.success !== false), out = [];
      if (ok.length < ws.length) warnings.push(`${ws.length - ok.length} of ${ws.length} words were not placed by the aligner and are left out`);
      // Suno aligns word pieces: "Pur","ple"; a space or newline in front starts a new word, and the
      // previous word's punctuation arrives stuck to the front of the next piece (".\nNo").
      // A piece can also end one word and start the next ("s, w"). Walk the characters, not the pieces.
      let cur = null, brk = true, space = true;
      for (const w of ok) {
        const t0 = num(w, START, "word"), t1 = num(w, END, "word"), raw = String(w.word ?? w.text ?? "").replace(/\[[^\]]*\]/g, "");
        for (const part of raw.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s/.test(part)) { space = true; brk ||= part.includes("\n"); continue; }
          if (space || !cur) { out.push((cur = { t0, t1, text: "", bits: [], ...(brk ? { line: true } : {}) })); space = brk = false; }
          if (/[\p{L}\p{N}]/u.test(part)) cur.t1 = t1; // punctuation alone doesn't stretch a word
          cur.bits.push({ t0, t1, part }); cur.text += part;
        }
      }
      // Fast-flow lyrics write a whole line as one hyphen chain: "Run-I'm-in-the-rain".
      let chains = 0;
      out.splice(0, out.length, ...out.flatMap(({ bits, ...w }) => {
        if ((w.text.match(/-/g) ?? []).length < 3) return [w];
        chains++;
        const parts = [];
        for (const b of bits) b.part.split("-").forEach((x, i) => { if (i || !parts.length) parts.push({ t0: b.t0, t1: b.t1, text: "" }); const c = parts.at(-1); if (!c.text) c.t0 = b.t0; c.text += x; c.t1 = b.t1; });
        const kept = parts.filter((x) => x.text);
        if (w.line && kept[0]) kept[0].line = true;
        return kept;
      }));
      if (chains) warnings.push(`${chains} hyphen-chained lines were split into words for the captions`);
      if (out.length > 1 && out[1].line && out[1].t0 - out[0].t1 > 2 && out[0].t0 < 0.1 && /^(lyrics|title|intro|verse|chorus|song)\b/i.test(out[0].text)) warnings.push(`left out "${out.shift().text}" at the start: it looks like a heading, not a sung word`);
      for (let i = 0, j; i < out.length; i = j) {
        for (j = i; j < out.length && out[j].t1 - out[j].t0 < 0.17 && (j === i || out[j].t0 - out[j - 1].t1 < 0.05); j++);
        if (j - i >= 4) warnings.push(`words from ${out[i].t0.toFixed(1)} s look rushed ("${out.slice(i, i + 4).map((w) => w.text).join(" ")}"): the aligner probably lost its place, check by ear`);
        j = Math.max(j, i + 1);
      }
      t.words = out;
      for (const s of t.sections.slice(1)) { const cut = out.find((w) => w.t0 < s.start - 0.05 && w.t1 > s.start + 0.05); if (cut) warnings.push(`the section edge at ${s.start.toFixed(2)} s splits the word "${cut.text}": cut on the next word or bar instead`); }
    }
  }
  return t;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [audio, a, out, al] = process.argv.slice(2);
  if (!audio || !a || !out) die("usage: suno-timing.mjs <audio> <analysis.json> <timing.json> [alignment.json]", 2);
  try {
    const pcm = decodePcm(audio), t = convert(readJson(a), al && readJson(al), +(pcm.length / SR).toFixed(4));
    let top = 1e-9;
    for (const s of t.sections) { let e = 0; const i0 = Math.round(s.start * SR), i1 = Math.min(pcm.length, Math.round(s.end * SR)); for (let i = i0; i < i1; i++) e += pcm[i] ** 2; s.energy = Math.sqrt(e / Math.max(1, i1 - i0)); top = Math.max(top, s.energy); }
    t.sections.forEach((s) => (s.energy = +(s.energy / top).toFixed(3)));
    writeJson(out, checkTiming({ source: "suno", audioSha256: sha256(audio), ...t }));
    console.log(JSON.stringify({ bpm: t.bpm, beats: t.beats.length, sections: t.sections.length, words: t.words?.length ?? 0, warnings: t.warnings }, null, 1));
  } catch (e) { die(e.message); }
}
