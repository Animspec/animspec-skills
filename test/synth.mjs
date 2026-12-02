// Synthesised audio for tests; no third-party music.
import fs from "node:fs";
import { SR } from "../packages/kit/src/lib.mjs";
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
export function clicks(bpm, sec, offset = 0.3) {
  const pcm = new Float32Array(Math.round(sec * SR)), times = [];
  for (let t = offset; t < sec - 0.1; t += 60 / bpm) {
    times.push(t);
    for (let i = 0; i < 800; i++) pcm[Math.round(t * SR) + i] += 0.7 * Math.sin((2 * Math.PI * 1000 * i) / SR) * Math.exp(-i / 150);
  }
  return { pcm, times };
}
export function drums(bpm, sec, offset = 0.25) {
  const pcm = new Float32Array(Math.round(sec * SR)), r = rng(7), times = [];
  let k = 0;
  for (let t = offset; t < sec - 0.2; t += 30 / bpm, k++) {
    const s = Math.round(t * SR);
    for (let i = 0; i < 1000; i++) pcm[s + i] += 0.08 * r() * Math.exp(-i / 200);
    if (k % 2 === 0) {
      times.push(t);
      if (k % 4 === 0) for (let i = 0; i < 3500; i++) pcm[s + i] += 0.8 * Math.sin((2 * Math.PI * 60 * i) / SR) * Math.exp(-i / 900);
      else for (let i = 0; i < 2500; i++) pcm[s + i] += 0.5 * r() * Math.exp(-i / 500);
    }
  }
  return { pcm, times };
}
export function pad(sec, freqs = [220, 277, 330], gain = 0.15) {
  return Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => freqs.reduce((s, f) => s + gain * Math.sin((2 * Math.PI * f * i) / SR), 0) * Math.min(1, i / SR, (sec * SR - i) / SR));
}
import { wavFile } from "../packages/kit/src/wav.mjs";
export function wav(file, pcm) { return wavFile(file, pcm); }
function unusedOldWav(file, pcm) {
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  fs.writeFileSync(file, b);
}
