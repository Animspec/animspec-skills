#!/usr/bin/env node
// An original SNES-style RPG field scene at 100 BPM: Mote walks the path, stops, attacks a jelly, a text box answers.
//   node mote-rpg-level.mjs <out-prefix> [--par 8:7] [--bars] [--gif]   -> <out-prefix>.mp4 (kept only if check-flash passes), .gif, .png (a still)
// Stage 256 x 224 at 3x (square pixels) or 8:7 pixels; every picture on it is a flat RGB555 palette colour. Beat b = frame / 30 * 100 / 60.
// 8:7 at 3x is 3.43 x 3 screen pixels a pixel, not whole: parScale() says so and Stage.toCanvas() draws it sharp bilinear (even columns).
// A true 8:7 stage needs a height that is a multiple of 7 (7 x 224 = 1568 rows), more than a 1080p frame holds.
// The hit flash, burst, stardust and glint come from fx.mjs: palette colours only, small, and still checked by check-flash.
// Original art and text, written for this skill. Public domain: use it as you like.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";
import { createCanvas } from "@napi-rs/canvas";
import { drawLoops, DIGITS, parScale } from "../scripts/sprite-lib.mjs";
import { hitSwap, sparks, dust, twinkle } from "../scripts/fx.mjs";
import { buildMap, Stage } from "../scripts/tiles-lib.mjs";
import { checkFlash } from "../scripts/check-flash.mjs";
import * as level from "./rpg-level.mjs"; import * as mote from "./mote-rpg.mjs"; import * as jelly from "./slime-rpg.mjs";

const rest = process.argv.slice(2), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1] === undefined || rest[i + 1].startsWith("--") ? true : rest[i + 1]; };
const out = rest.find((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")); if (!out) { console.error("usage: mote-rpg-level.mjs <out-prefix> [--par 8:7] [--gif] [--still-only]"); process.exit(2); }
const par = String(flag("par", "1:1")), sc = parScale(3, par), K = 3, BPM = 100, FPS = 30, BEATS = 18, FRAMES = BEATS * FPS * 60 / BPM / 1, W = 1280, H = 720, tag = par === "1:1" ? "" : "-8x7";
const maps = [0, 1].map((phase) => buildMap(level.spec, { phase })), ui = level.palettes.ui, U = { ink: ui.colors[DIGITS.indexOf(ui.c.ink)], box: ui.c.box.map((d) => ui.colors[DIGITS.indexOf(d)]), edge: ui.c.edge.map((d) => ui.colors[DIGITS.indexOf(d)]), cream: ui.colors[DIGITS.indexOf(ui.c.cream)] };
const M = drawLoops(mote, BPM), J = drawLoops(jelly, BPM), mp = mote.meta.palette, jp = jelly.meta.palette, hex = (p, n, i) => p.colors[DIGITS.indexOf(i === undefined ? p.c[n] : p.c[n][i])];
const GOLD = [hex(mp, "glow", 0), hex(mp, "glow", 1)], CREAM = hex(mp, "spec"), HIT = hitSwap(jp, "cream");   // the jelly's own palest tone, ink kept
const LINES = ["The jelly fizzles out.", "Something glints in the grass..."], FEET = 154, CHEST = [184, 134], STOP = 145, SLIME_X = 160;
const pick = (loop, beats, b, fpb = 3) => Math.min(loop.frames.length - 1, Math.floor((((b % beats) + beats) % beats) * fpb + 1e-6));

function frame(f) {
  const b = (f * BPM) / (FPS * 60), st = maps[Math.floor(b) % 2].stage.clone(), at = (loop, bb, x, y, o) => { st.blit(loop.frames[bb], o.pal, Math.round(x), Math.round(y), o); };
  // Mote: walk 0-8, idle 8-10, attack 10-12 (hit on beat 11), idle after
  let mx, mf, mloop;
  if (b < 8) { mx = -6 + (STOP + 6) * (b / 8); mloop = M.walk; mf = pick(M.walk, 2, b); } else if (b < 10) { mx = STOP; mloop = M.idle; mf = pick(M.idle, 2, b - 8); } else if (b < 12) { mx = STOP; mloop = M.attack; mf = pick(M.attack, 2, b - 10); } else { mx = STOP; mloop = M.idle; mf = pick(M.idle, 2, b - 12); }
  // the jelly: idle until the hit, hurt 11-12, melt 12-14, then gone
  let jl = null, jf = 0, flash = false;
  if (b < 11) { jl = J.idle; jf = pick(J.idle, 2, b); } else if (b < 12) { jl = J.hurt; jf = pick(J.hurt, 1, b - 11); flash = jf === 0; } else if (b < 14) { jl = J.melt; jf = pick(J.melt, 2, b - 12); }
  if (jl) at(jl, jf, SLIME_X, FEET - 14, { pal: jp, swap: flash ? HIT : undefined });
  at(mloop, mf, mx, FEET - 22, { pal: mp });
  // "!" over Mote when it stops (beats 8 to 9.5)
  if (b >= 8 && b < 9.5) { const x = Math.round(mx) + 9, y = FEET - 38 - (b < 8.3 ? 1 : 0); st.rect(x - 3, y, 7, 12, U.ink); st.rect(x - 2, y + 1, 5, 10, U.cream); st.rect(x - 1, y + 2, 3, 5, U.ink); st.rect(x - 1, y + 8, 3, 2, U.ink); st.set(x + 1, y + 12, U.ink); st.set(x, y + 12, U.ink); }
  // impact burst on the hit (beat 11 for half a beat, 3 drawings)
  if (b >= 11 && b < 11.5) sparks(st, { cx: SLIME_X + 4, cy: FEET - 7, t: Math.floor((b - 11) * 6) / 2, r0: 3, r1: 8, colours: [GOLD[1], GOLD[0]], tail: GOLD[1], core: CREAM });
  // stardust rising off the melted jelly (beats 12 to 15.5), and a twinkle on the chest from 13
  if (b >= 12 && b < 15.5) dust(st, { x: SLIME_X + 4, y: FEET - 6, beat: b, start: 12, frame: f, colours: [GOLD[0], GOLD[1], CREAM] });
  if (b >= 13) twinkle(st, CHEST[0], CHEST[1], [0, 1, 2, 1][Math.floor(b * 6) % 4], CREAM, GOLD[1]);
  // text box from beat 12.5, typed one letter a frame
  if (b >= 12.5) {
    const x = 8, y = 170, w = 240, h = 46; st.rect(x + 1, y, w - 2, h, U.ink); st.rect(x, y + 1, w, h - 2, U.ink); st.rect(x + 1, y + 1, w - 2, h - 2, U.edge[1]); st.rect(x + 2, y + 2, w - 4, h - 4, U.edge[0]); st.rect(x + 3, y + 3, w - 6, h - 6, U.box[1]); st.rect(x + 3, y + 3, w - 6, 2, U.box[2]); st.rect(x + 3, y + h - 5, w - 6, 2, U.box[0]);
    let n = Math.max(0, Math.floor((b - 12.5) * ((FPS * 60) / BPM))); const total = LINES.join("").length; LINES.forEach((ln, i) => { const s = ln.slice(0, Math.max(0, Math.min(ln.length, n))); n -= ln.length; if (s) st.text(s, x + 14, y + 11 + i * 14, U.cream, { shadow: U.ink }); });
    if (Math.floor((b - 12.5) * ((FPS * 60) / BPM)) >= total && (b % 1) < 0.5) { const ax = x + w - 20, ay = y + h - 13; [5, 3, 1].forEach((n2, j) => st.rect(ax + (5 - n2) / 2, ay + j, n2, 1, U.cream)); }
  }
  return { st, b };
}
function present(st, b, caption) {
  const c = createCanvas(W, H), g = c.getContext("2d"), s = st.toCanvas(sc.kx, sc.ky); g.fillStyle = "#14121f"; g.fillRect(0, 0, W, H); g.drawImage(s, Math.round((W - s.width) / 2), Math.round((H - s.height) / 2));
  if (caption) { g.font = "15px sans-serif"; g.fillStyle = "#9a96b4"; g.fillText(`SNES-style field screen, ${par === "1:1" ? "square pixels" : `pixels ${par}${sc.exact ? "" : " (sharp bilinear)"}`}   ${BPM} BPM   beat ${b.toFixed(1)}`, 20, 22); }
  return c;
}
const still = (beat, name) => { const { st } = frame(Math.round((beat * FPS * 60) / BPM)); fs.writeFileSync(name, st.toCanvas(sc.kx, sc.ky).toBuffer("image/png")); };
if (flag("still-only", false)) { for (const bt of [2, 9, 11, 13.5, 17]) still(bt, `${out}${tag}-beat${bt}.png`); process.exit(0); }
still(13.5, `${out}${tag}.png`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rpg-")); const total = Math.round(FRAMES);
for (let f = 0; f < total; f++) { const { st, b } = frame(f); fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), present(st, b, true).toBuffer("image/png")); }
const unchecked = `${out}${tag}.unchecked.mp4`, vid = `${out}${tag}.mp4`;
execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "14", unchecked]);
const r = await checkFlash(unchecked); console.log(JSON.stringify({ video: vid, seconds: total / FPS, beats: BEATS, flash: { pass: r.pass, frames: r.frames, hits: r.hits } }));
if (!r.pass) { fs.rmSync(tmp, { recursive: true }); console.error(`flash check failed; kept ${unchecked}`); process.exit(3); }
fs.renameSync(unchecked, vid);
if (flag("gif", false)) { const gif = `${out}${tag}.gif`, pal = path.join(tmp, "pal.png"), vf = `fps=15,crop=${Math.round(256 * sc.kx)}:${224 * K}:${Math.round((W - 256 * sc.kx) / 2)}:${(H - 224 * K) / 2}`; execFileSync("ffmpeg", ["-v", "error", "-y", "-i", vid, "-vf", `${vf},palettegen=max_colors=128:stats_mode=full`, pal]); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", vid, "-i", pal, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=none`, gif]); console.log(`wrote ${gif}`); }
fs.rmSync(tmp, { recursive: true }); console.log(`wrote ${vid}`);
