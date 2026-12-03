#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// contact-sheet.mjs <video> <sheet.png> [seconds,...]: a tile per moment (default: 12, evenly spaced).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { die } from "./lib.mjs";
const [video, out, list] = process.argv.slice(2);
if (video && !fs.existsSync(video)) die(`no such video: ${video}${fs.existsSync(video.replace(/\.mp4$/, ".unchecked.mp4")) ? " (it failed the flash check; use the .unchecked.mp4 to look at it)" : ""}`);
if (!video || !out) die("usage: contact-sheet.mjs <video> <sheet.png> [seconds,...]", 2);
try {
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration", "-of", "csv=p=0", video]));
  const times = list ? list.split(",").map(Number) : Array.from({ length: 12 }, (_, i) => ((i + 0.5) * dur) / 12);
  if (times.some((t) => !(t >= 0 && t <= dur))) die(`times must be within 0 and ${dur}`);
  times.forEach((t, i) => (times[i] = Math.min(t, dur - 0.05)));
  const imgs = [];
  for (const t of times) imgs.push(await loadImage(execFileSync("ffmpeg", ["-v", "error", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", "scale=360:360:force_original_aspect_ratio=decrease", "-f", "image2pipe", "-c:v", "png", "-"], { maxBuffer: 1e8 })));
  const cols = Math.min(4, imgs.length), w = imgs[0].width + 8, h = imgs[0].height + 26, c = createCanvas(cols * w, Math.ceil(imgs.length / cols) * h), g = c.getContext("2d");
  g.fillStyle = "#444"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = "16px sans-serif";
  imgs.forEach((im, i) => { const x = (i % cols) * w + 4, y = Math.floor(i / cols) * h; g.fillText(`${times[i].toFixed(2)} s`, x, y + 17); g.drawImage(im, x, y + 22); });
  fs.writeFileSync(out, await c.encode("png"));
  console.log(out);
} catch (e) { die(e.message); }
