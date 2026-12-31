#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-audio: a small deterministic chip synth. Square, triangle, saw and noise voices with envelopes and pitch sweeps,
// written straight to WAV (48 kHz, 16-bit, mono). It is a LOCAL, licence-free source for 8/16-bit style sound effects and a
// simple chiptune bed: the "synth" provider in an audio plan. It is not a substitute for a composed score.
//
//   chip.mjs sfx <preset> <out.wav> [--pitch 0] [--seed 1]        presets: blip select turn wrong match sparkle step hit land coin door whoosh
//   chip.mjs bed <out.wav> --bpm 100 --bars 8 [--key C] [--mood calm|bright|tense] [--seed 1]
//   chip.mjs list
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";

export const RATE = 48000;
const TAU = Math.PI * 2, midi = (n) => 440 * 2 ** ((n - 69) / 12);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Add one note into buf (Float32Array) at time t (s). wave: square|triangle|saw|noise; f0 -> f1 Hz sweep; env: attack, decay to
 *  sustain, release (s); duty for square; vol 0..1; vib: { rate, depth (semitones) }. */
export function note(buf, { t = 0, dur = 0.2, wave = "square", f0 = 440, f1 = f0, duty = 0.5, vol = 0.3, a = 0.004, d = 0.05, s = 0.6, r = 0.05, vib, seed = 1 }) {
  const n0 = Math.floor(t * RATE), len = Math.floor((dur + r) * RATE), rnd = rng(seed); let ph = 0, noiseV = 0, noiseCount = 0;
  for (let i = 0; i < len && n0 + i < buf.length; i++) {
    const tt = i / RATE, k = Math.min(1, tt / dur), f = f0 * (f1 / f0) ** k * (vib ? 2 ** ((vib.depth * Math.sin(TAU * vib.rate * tt)) / 12) : 1);
    ph = (ph + f / RATE) % 1;
    let v; if (wave === "square") v = ph < duty ? 1 : -1; else if (wave === "triangle") v = 4 * Math.abs(ph - 0.5) - 1; else if (wave === "saw") v = 2 * ph - 1;
    else { const period = Math.max(1, Math.round(RATE / Math.max(50, f))); if (noiseCount-- <= 0) { noiseV = rnd() * 2 - 1; noiseCount = period / 8; } v = noiseV; }
    const env = tt < a ? tt / a : tt < a + d ? 1 - (1 - s) * ((tt - a) / d) : tt < dur ? s : s * Math.max(0, 1 - (tt - dur) / r);
    buf[n0 + i] += v * env * vol;
  }
  return buf;
}
/** 16-bit mono WAV bytes from float samples, with a soft limiter so stacked voices never clip. */
export function wav(buf) {
  const out = Buffer.alloc(44 + buf.length * 2), w = (o, s) => out.write(s, o);
  w(0, "RIFF"); out.writeUInt32LE(36 + buf.length * 2, 4); w(8, "WAVE"); w(12, "fmt "); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); w(36, "data"); out.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) out.writeInt16LE(Math.round(Math.tanh(buf[i] * 1.1) * 30000), 44 + i * 2);
  return out;
}

const P = (semis) => 2 ** (semis / 12);
/** Sound-effect presets: name -> (buf, pitch shift in semitones, seed). Each is short (under 0.8 s) and starts on its first sample. */
export const SFX = {
  blip: (b, p) => note(b, { dur: 0.05, f0: 880 * P(p), duty: 0.25, vol: 0.35, r: 0.02 }),
  select: (b, p) => { note(b, { dur: 0.05, f0: 660 * P(p), duty: 0.25, vol: 0.3 }); note(b, { t: 0.06, dur: 0.07, f0: 990 * P(p), duty: 0.25, vol: 0.3 }); return b; },
  turn: (b, p) => { note(b, { dur: 0.16, f0: 330 * P(p), f1: 660 * P(p), duty: 0.125, vol: 0.28, r: 0.06 }); note(b, { t: 0.02, dur: 0.14, wave: "triangle", f0: 165 * P(p), f1: 330 * P(p), vol: 0.3 }); return b; },
  wrong: (b, p) => { note(b, { dur: 0.12, f0: 330 * P(p), duty: 0.5, vol: 0.25 }); note(b, { t: 0.13, dur: 0.2, f0: 247 * P(p), f1: 233 * P(p), duty: 0.5, vol: 0.25 }); return b; },
  match: (b, p) => { [0, 4, 7, 12, 16].forEach((s, i) => note(b, { t: i * 0.07, dur: i === 4 ? 0.35 : 0.08, f0: midi(72 + s) * P(p), duty: 0.25, vol: 0.26, r: 0.15, vib: i === 4 ? { rate: 6, depth: 0.2 } : undefined })); note(b, { dur: 0.6, wave: "triangle", f0: midi(48) * P(p), vol: 0.3, r: 0.2 }); return b; },
  sparkle: (b, p, seed) => { const r = rng(seed); for (let i = 0; i < 6; i++) note(b, { t: i * 0.05, dur: 0.04, f0: midi(84 + Math.floor(r() * 12)) * P(p), duty: 0.125, vol: 0.15, r: 0.08 }); return b; },
  step: (b, p, seed) => note(b, { dur: 0.03, wave: "noise", f0: 2000 * P(p), vol: 0.25, r: 0.03, seed }),
  hit: (b, p, seed) => { note(b, { dur: 0.08, wave: "noise", f0: 3000 * P(p), f1: 800, vol: 0.35, r: 0.08, seed }); note(b, { dur: 0.1, f0: 220 * P(p), f1: 110 * P(p), duty: 0.5, vol: 0.25 }); return b; },
  land: (b, p, seed) => { note(b, { dur: 0.05, wave: "noise", f0: 900 * P(p), vol: 0.3, r: 0.05, seed }); note(b, { dur: 0.08, wave: "triangle", f0: 110 * P(p), f1: 70 * P(p), vol: 0.35 }); return b; },
  coin: (b, p) => { note(b, { dur: 0.06, f0: midi(83) * P(p), duty: 0.5, vol: 0.25 }); note(b, { t: 0.06, dur: 0.3, f0: midi(88) * P(p), duty: 0.5, vol: 0.25, r: 0.2 }); return b; },
  door: (b, p) => note(b, { dur: 0.3, f0: 120 * P(p), f1: 60 * P(p), duty: 0.5, vol: 0.3, r: 0.1, vib: { rate: 18, depth: 0.5 } }),
  whoosh: (b, p, seed) => note(b, { dur: 0.35, wave: "noise", f0: 400 * P(p), f1: 4000 * P(p), vol: 0.2, a: 0.15, d: 0.1, s: 0.5, r: 0.15, seed }),
};
export function sfx(name, { pitch = 0, seed = 1 } = {}) { const f = SFX[name]; if (!f) throw new Error(`no preset "${name}": ${Object.keys(SFX).join(", ")}`); return f(new Float32Array(Math.round(RATE * 1.2)), pitch, seed); }

const KEYS = { C: 0, "C#": 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const MOODS = {   // chord roots (scale degrees as semitones from the key) and chord shapes, one chord a bar
  calm: { prog: [[0, "maj"], [9, "min"], [5, "maj"], [7, "maj"]], arp: [0, 1, 2, 1], lead: 0.12 },
  bright: { prog: [[0, "maj"], [7, "maj"], [9, "min"], [5, "maj"]], arp: [0, 1, 2, 3], lead: 0.14 },
  tense: { prog: [[0, "min"], [8, "maj"], [3, "maj"], [10, "maj"]], arp: [0, 2, 1, 2], lead: 0.1 },
};
const SHAPE = { maj: [0, 4, 7, 12], min: [0, 3, 7, 12] };
/** A looping chiptune bed: bass on the root (triangle), an arpeggio in 16ths (square), a soft noise hat on 8ths and a kick on 1
 *  and 3. Exactly bars x 4 beats long, so it loops and lines up with a beat-timed picture. */
export function bed({ bpm = 100, bars = 8, key = "C", mood = "calm", seed = 1 }) {
  const m = MOODS[mood]; if (!m) throw new Error(`mood: ${Object.keys(MOODS).join(", ")}`); const k = KEYS[key]; if (k === undefined) throw new Error(`key: ${Object.keys(KEYS).join(", ")}`);
  const beat = 60 / bpm, buf = new Float32Array(Math.round(bars * 4 * beat * RATE));
  for (let bar = 0; bar < bars; bar++) {
    const [root, sh] = m.prog[bar % m.prog.length], base = 48 + k + root, t0 = bar * 4 * beat;
    for (let q = 0; q < 4; q++) note(buf, { t: t0 + q * beat, dur: beat * 0.85, wave: "triangle", f0: midi(base - 12 + (q === 2 ? 7 : 0)), vol: 0.32, a: 0.005, d: 0.1, s: 0.8, r: 0.03 });
    for (let s = 0; s < 16; s++) note(buf, { t: t0 + (s * beat) / 4, dur: beat / 4 * 0.7, f0: midi(base + 12 + SHAPE[sh][m.arp[s % 4]]), duty: 0.25, vol: m.lead, a: 0.002, d: 0.04, s: 0.5, r: 0.02 });
    for (let e = 0; e < 8; e++) note(buf, { t: t0 + (e * beat) / 2, dur: 0.02, wave: "noise", f0: 6000, vol: e % 2 ? 0.05 : 0.08, r: 0.02, seed: seed + bar * 8 + e });
    for (const q of [0, 2]) note(buf, { t: t0 + q * beat, dur: 0.08, wave: "triangle", f0: 140, f1: 45, vol: 0.45, a: 0.001, d: 0.06, s: 0.3, r: 0.04 });
  }
  return buf;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  const USAGE = "usage:\n  chip.mjs sfx <preset> <out.wav> [--pitch 0] [--seed 1]\n  chip.mjs bed <out.wav> --bpm 100 --bars 8 [--key C] [--mood calm|bright|tense] [--seed 1]\n  chip.mjs list";
  try {
    if (cmd === "list") console.log(`sfx: ${Object.keys(SFX).join(" ")}\nbed moods: ${Object.keys(MOODS).join(" ")}; keys: ${Object.keys(KEYS).join(" ")}`);
    else if (cmd === "sfx" && pos.length === 2) { fs.writeFileSync(pos[1], wav(sfx(pos[0], { pitch: Number(flag("pitch", 0)), seed: Number(flag("seed", 1)) }))); console.log(`wrote ${pos[1]}`); }
    else if (cmd === "bed" && pos.length === 1) { const o = { bpm: Number(flag("bpm", 100)), bars: Number(flag("bars", 8)), key: flag("key", "C"), mood: flag("mood", "calm"), seed: Number(flag("seed", 1)) }, b = bed(o); fs.writeFileSync(pos[0], wav(b)); console.log(`wrote ${pos[0]}: ${o.bars} bars at ${o.bpm} BPM = ${(b.length / RATE).toFixed(3)}s, ${o.mood} in ${o.key}`); }
    else { console.error(USAGE); process.exit(2); }
  } catch (e) { console.error(e.message); process.exit(1); }
}
