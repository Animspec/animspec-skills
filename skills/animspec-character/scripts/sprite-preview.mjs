#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: an MP4 (and optionally a GIF) preview of a sprite pack's loops, with a beat counter and the flash check.
// usage: sprite-preview.mjs <pack-dir> <out.mp4> [--loops idle,walk,attack] [--bars 1] [--scale 8] [--bg "#2b2838"] [--fps 60] [--par 8:7] [--click] [--gif out.gif]
//   Each loop plays for whole bars (default 1 bar = 4 beats, so a 2-beat loop plays twice). The MP4 is kept only if check-flash passes:
//   until then it is called <out>.unchecked.mp4, and a failure exits 3.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readPack } from "./pack.mjs";
import { checkFlash } from "./check-flash.mjs";
import { die } from "./lib.mjs";

const rest = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && !["--click"].includes(rest[i - 1]))), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1] === undefined || rest[i + 1].startsWith("--") ? true : rest[i + 1]; };
if (pos.length < 2) die("usage: sprite-preview.mjs <pack-dir> <out.mp4> [--loops idle,walk] [--bars 1] [--scale 8] [--bg #hex] [--fps 60] [--par 8:7] [--click] [--gif out.gif]", 2);
const [dir, out] = pos, pack = readPack(dir), bpm = pack.design.bpm, SW = pack.design.width ?? pack.design.size, SH = pack.design.height ?? pack.design.size, fps = Number(flag("fps", 60)), bars = Number(flag("bars", 1)), bg = flag("bg", "#2b2838");
const all = Object.entries(pack.parts).filter(([, p]) => p.role === "loop").map(([id]) => id), want = String(flag("loops", "")).split(",").filter(Boolean);
const ids = want.length ? want.map((w) => all.find((i) => i === w || i.endsWith(`-${w}`)) ?? die(`no loop "${w}"; have ${all.join(", ")}`)) : all;
const W = 1280, H = 720, par = String(flag("par", "1:1")).split(":").map(Number), beatS = 60 / bpm;
let K = Number(flag("scale", Math.min(12, Math.floor((H * 0.7) / SH)))); if (par[0] !== par[1]) K = Math.max(par[1], Math.round(K / par[1]) * par[1]);   // 8:7 pixels: 8 wide, 7 tall, whole screen pixels
const KX = (K * par[0]) / par[1];
const imgs = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadImage(path.join(dir, pack.parts[id].file))])));
// timeline: each loop plays for whole bars
const segs = ids.map((id) => { const p = pack.parts[id], beats = pack.design.loops[id.split("-").slice(1).join("-")]?.beats ?? (p.cols / p.fps) / beatS, total = Math.max(1, Math.ceil((bars * 4) / beats)) * beats; return { id, p, beats, total, secs: total * beatS }; });
const duration = segs.reduce((a, s) => a + s.secs, 0), n = Math.round(duration * fps), tmp = fs.mkdtempSync(path.join(fs.existsSync("/tmp") ? "/tmp" : ".", "sprprev-")), c = createCanvas(W, H), g = c.getContext("2d");
const ground = Math.round(H * 0.82), x0 = Math.round((W - SW * KX) / 2), y0 = ground - Math.round(SH * (pack.design.ground ?? 1) * K);
for (let f = 0; f < n; f++) {
  const t = f / fps; let s = 0, acc = 0; while (s < segs.length - 1 && t >= acc + segs[s].secs - 1e-9) acc += segs[s++].secs;
  const seg = segs[s], lt = t - acc, i = Math.floor(lt * seg.p.fps + 1e-6) % seg.p.cols, beat = Math.floor(lt / beatS + 1e-6), inBar = beat % 4;
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, ground, W, 3);
  g.imageSmoothingEnabled = false; g.drawImage(imgs[seg.id], i * SW, 0, SW, SH, x0, y0, SW * KX, SH * K);
  g.font = "bold 26px sans-serif"; g.fillStyle = "#e9e4d6"; g.fillText(`${seg.id}   drawing ${i + 1}/${seg.p.cols}   ${bpm} BPM${par[0] !== par[1] ? `   pixels ${par.join(":")}` : ""}`, 30, 44);
  for (let b = 0; b < 4; b++) { g.fillStyle = b === inBar ? "#ffd25a" : "rgba(255,255,255,0.18)"; g.fillRect(W / 2 - 74 + b * 40, H - 46, 28, 12); }
  fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), c.toBuffer("image/png"));
}
const unchecked = out.replace(/\.mp4$/, "") + ".unchecked.mp4", inp = ["-v", "error", "-y", "-framerate", String(fps), "-i", path.join(tmp, "f%05d.png")];
if (flag("click", false)) inp.push("-f", "lavfi", "-i", `aevalsrc=0.5*sin(2*PI*1200*t)*exp(-70*mod(t\\,${beatS})):s=44100:d=${duration}`);
execFileSync("ffmpeg", [...inp, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", ...(flag("click", false) ? ["-c:a", "aac", "-shortest"] : []), unchecked]);
const r = await checkFlash(unchecked);
console.log(JSON.stringify({ video: out, seconds: +duration.toFixed(2), bars, loops: segs.map((s) => `${s.id} x${s.total / s.beats}`), flash: { pass: r.pass, frames: r.frames, hits: r.hits } }));
if (!r.pass) { fs.rmSync(tmp, { recursive: true }); die(`flash check failed; kept ${unchecked}`, 3); }
fs.renameSync(unchecked, out);
if (flag("gif", false)) { const gif = String(flag("gif")), pal = path.join(tmp, "pal.png"), vf = `fps=${Math.min(30, fps)},scale=${W / 2}:-1:flags=neighbor`; execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-vf", `${vf},palettegen=max_colors=32`, pal]); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-i", pal, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=none`, gif]); console.log(`wrote ${gif}`); }
fs.rmSync(tmp, { recursive: true }); console.log(`wrote ${out}`);
