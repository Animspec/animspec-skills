#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// analyze.mjs <audio> <timing.json> [--bpm n]: local beats, tempo and sections.
import { pathToFileURL } from "node:url";
import { SR, bandAnalyser, checkTiming, decodePcm, die, sha256, writeJson } from "./lib.mjs";

const HOP = 256, WIN = 1024, RATE = SR / HOP;
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function onsetEnvelope(pcm) {
  const analyse = bandAnalyser(WIN, 24), n = Math.ceil(pcm.length / HOP), flux = new Float64Array(n);
  let prev = null;
  for (let i = 0; i < n; i++) {
    const cur = analyse(pcm, i * HOP).map((v) => Math.log10(v + 1e-8)); // floor near -80 dB
    if (prev) for (let b = 0; b < cur.length; b++) flux[i] += Math.max(0, cur[b] - prev[b]) / cur.length;
    prev = cur;
  }
  const r = Math.round(0.4 * RATE), out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(0, flux[i] - mean(flux.subarray(Math.max(0, i - r), i + r + 1)));
  return out;
}

function tempo(env) {
  const energy = env.reduce((s, v) => s + v * v, 0) || 1, N = env.length;
  const acf = (lag) => { let s = 0; for (let i = lag; i < N; i++) s += env[i] * env[i - lag]; return (s / energy) * (N / Math.max(1, N - lag)); };
  const wide = (lag) => Math.max(acf(lag - 1), acf(lag), acf(lag + 1));
  const lags = [];
  for (let lag = Math.floor((60 / 210) * RATE); lag <= Math.ceil((60 / 55) * RATE); lag++) {
    const raw = wide(lag), comb = (raw + wide(2 * lag) + wide(3 * lag)) / 3;
    lags.push({ lag, raw, bpm: (60 * RATE) / lag, score: comb * Math.exp(-0.5 * Math.log2((60 * RATE) / lag / 120) ** 2) });
  }
  const best = lags.reduce((a, b) => (b.score > a.score ? b : a));
  const near = (bpm) => lags.filter((l) => Math.abs(l.bpm / bpm - 1) < 0.04).reduce((m, l) => Math.max(m, l.raw), 0);
  const alternatives = [best.bpm / 2, best.bpm * 2].filter((b) => b > 55 && b < 210 && near(b) > 0.6 * best.raw);
  return { bpm: best.bpm, clarity: best.raw, alternatives };
}

function trackBeats(env, bpm) {
  const period = (60 * RATE) / bpm, N = env.length, sd = Math.sqrt(mean(env.map((v) => v * v))) || 1;
  const score = new Float64Array(N), back = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) {
    let best = 0;
    for (let j = Math.max(0, Math.round(i - 1.6 * period)); j <= i - 0.6 * period; j++) {
      const s = score[j] - 100 * Math.log((i - j) / period) ** 2;
      if (s > best) { best = s; back[i] = j; }
    }
    score[i] = env[i] / sd + best;
  }
  let i = N - 1;
  for (let k = Math.max(0, Math.floor(N - period)); k < N; k++) if (score[k] > score[i]) i = k;
  const beats = [];
  for (; i >= 0; i = back[i]) beats.unshift(i);
  // Drop leading and trailing beats the tracker extrapolated past the music.
  const peak = (b) => Math.max(...env.subarray(Math.max(0, b - 3), b + 4));
  const floor = 0.15 * ([...beats].map(peak).sort((a, b) => a - b)[beats.length >> 1] || 0);
  while (beats.length && peak(beats[0]) < floor) beats.shift();
  while (beats.length && peak(beats.at(-1)) < floor) beats.pop();
  return { beats, peak };
}

function slope(b) { // robust enough for a steady tempo; seconds per beat
  const n = b.length, mx = (n - 1) / 2, my = mean(b);
  let num = 0, den = 0;
  b.forEach((y, x) => { num += (x - mx) * (y - my); den += (x - mx) ** 2; });
  return num / den;
}

function sections(pcm, duration, beats) {
  const analyse = bandAnalyser(4096, 24), step = 0.5, n = Math.max(1, Math.floor(duration / step));
  const feat = Array.from({ length: n }, (_, i) => {
    const acc = new Float64Array(24);
    for (let k = 0; k < 4; k++) analyse(pcm, Math.round((i + (k + 0.5) / 4) * step * SR)).forEach((v, b) => (acc[b] += v / 4));
    return acc.map((v) => Math.max(0, (10 * Math.log10(v + 1e-9) + 80) / 10));
  });
  const dist = (a, b) => Math.sqrt(mean(Array.from(a, (v, i) => (v - b[i]) ** 2)));
  const avg = (a, b) => { const o = new Float64Array(24); for (let i = a; i < b; i++) feat[i].forEach((v, k) => (o[k] += v / (b - a))); return o; };
  const half = 8; // 4 s each side
  const nov = Array.from({ length: n }, (_, i) => (i < half || i > n - half ? 0 : dist(avg(i - half, i), avg(i, i + half))));
  const picks = [];
  for (const i of nov.map((_, i) => i).sort((a, b) => nov[b] - nov[a])) {
    if (nov[i] < 0.5) break;
    if (picks.every((p) => Math.abs(p - i) >= 12)) picks.push(i);
  }
  // Coarse novelty is only good to about a second. Place each edge where the sound just before and
  // just after differ most (1 s each side, in 0.1 s steps), then use the nearest beat if it is close.
  const fine = (t) => {
    const bins = (a) => { const o = new Float64Array(24); for (let k = 0; k < 10; k++) analyse2(pcm, Math.round((a + (k + 0.5) / 10) * SR)).forEach((v, b) => (o[b] += Math.max(0, (10 * Math.log10(v + 1e-9) + 80) / 10) / 10)); return o; };
    return dist(bins(t - 1), bins(t));
  };
  const analyse2 = bandAnalyser(2048, 24);
  const place = (t) => {
    let best = t, top = -1;
    for (let d = -15; d <= 15; d++) { const v = fine(t + d / 10); if (v > top) { top = v; best = t + d / 10; } }
    const b = beats.reduce((m, x) => (Math.abs(x - best) < Math.abs(m - best) ? x : m), Infinity);
    return Math.abs(b - best) <= 0.2 ? b : best;
  };
  const cuts = [...new Set([0, ...picks.map((p) => place(p * step)), duration])].sort((a, b) => a - b).filter((t, i, a) => i === 0 || t - a[i - 1] > 1 || t === duration);
  const protos = [], out = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = Math.min(n - 1, Math.round(cuts[i] / step)), b = Math.max(a + 1, Math.min(n, Math.round(cuts[i + 1] / step))), f = avg(a, b);
    let k = protos.findIndex((p) => dist(p, f) < 0.4);
    if (k < 0) k = protos.push(f) - 1;
    let e = 0; const s0 = Math.round(cuts[i] * SR), s1 = Math.min(pcm.length, Math.round(cuts[i + 1] * SR));
    for (let s = s0; s < s1; s++) e += pcm[s] * pcm[s];
    out.push({ start: +cuts[i].toFixed(4), end: +cuts[i + 1].toFixed(4), label: String.fromCharCode(65 + (k % 26)), energy: Math.sqrt(e / Math.max(1, s1 - s0)) });
  }
  const top = Math.max(...out.map((s) => s.energy), 1e-9);
  out.forEach((s) => (s.energy = +(s.energy / top).toFixed(3)));
  return out;
}

export function analyze(pcm, { bpm: forced } = {}) {
  const duration = +(pcm.length / SR).toFixed(4), warnings = [];
  let peakLevel = 0;
  for (const v of pcm) peakLevel = Math.max(peakLevel, Math.abs(v));
  const base = { duration, beats: [], sections: [], warnings };
  if (peakLevel < 1e-3) {
    warnings.push("the audio is silent: no beats reported");
    base.sections = [{ start: 0, end: duration, label: "A", energy: 0 }];
    return base;
  }
  const env = onsetEnvelope(pcm), t = tempo(env), strength = Math.max(...env);
  if (!forced && (t.clarity < 0.25 || strength < 0.15)) {
    warnings.push(`no clear pulse (clarity ${t.clarity.toFixed(2)}): no beats reported; pass --bpm if you know the tempo`);
  } else {
    const { beats, peak } = trackBeats(env, forced ?? t.bpm);
    const times = beats.map((b) => (b * HOP) / SR), med = [...beats].map(peak).sort((a, b) => a - b)[beats.length >> 1] || 1;
    // The tracker keeps counting through silence and pads. Runs of 4 or more inaudible beats are dropped.
    const heard = beats.map((b) => peak(b) >= 0.1 * med), gone = new Set();
    for (let i = 0, j; i < heard.length; i = j + 1) {
      for (j = i; j < heard.length && !heard[j]; j++);
      if (j - i >= 4) { for (let k = i; k < j; k++) gone.add(k); warnings.push(`no audible beat from ${times[i].toFixed(1)} to ${times[j - 1].toFixed(1)} s: none reported there`); }
    }
    base.beats = times.map((x, i) => ({ t: +x.toFixed(4), confidence: +Math.min(1, peak(beats[i]) / med).toFixed(2) })).filter((b, i) => !gone.has(i) && b.t > 0 && b.t <= duration);
    if (times.length > 3) base.bpm = +(60 / slope(times)).toFixed(2);
    if (!forced && t.alternatives.length) warnings.push(`tempo octave is ambiguous: ${base.bpm} BPM chosen, also plausible: ${t.alternatives.map((b) => b.toFixed(1)).join(", ")}; confirm by ear, then rerun with --bpm`);
    if (t.clarity < 0.4) warnings.push(`weak pulse (clarity ${t.clarity.toFixed(2)}): check the beats by ear`);
  }
  base.sections = sections(pcm, duration, base.beats.map((b) => b.t));
  warnings.push("sections are local estimates labelled by similarity (A, B, C): rename them by ear; downbeats are not detected");
  return base;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [audio, out, ...rest] = process.argv.slice(2);
  if (!audio || !out) die("usage: analyze.mjs <audio> <timing.json> [--bpm n]", 2);
  const forced = rest[0] === "--bpm" ? Number(rest[1]) : undefined;
  if (forced !== undefined && !(forced >= 40 && forced <= 240)) die("--bpm must be 40 to 240", 2);
  try {
    const t = checkTiming({ source: "local", audioSha256: sha256(audio), ...analyze(decodePcm(audio), { bpm: forced }) });
    writeJson(out, t);
    console.log(JSON.stringify({ bpm: t.bpm, beats: t.beats.length, sections: t.sections.map((s) => `${s.label} ${s.start}-${s.end}`), warnings: t.warnings }, null, 1));
  } catch (e) { die(e.message); }
}
