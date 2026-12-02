#!/usr/bin/env node
// A scrolling field screen at 100 BPM: Mote walks the path across a map two screens wide (rpg-wide.mjs) and the camera follows,
// then stops at the second chest, which glints. The map is built once; every frame is a 256 x 224 Stage.view() of it, at whole pixels.
//   node mote-rpg-scroll.mjs <out-prefix> [--par 8:7] [--gif]   -> <out-prefix>.mp4 (kept only if check-flash passes), .png (a still)
// Original art, written for this skill. Public domain: use it as you like.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";
import { createCanvas } from "@napi-rs/canvas";
import { drawLoops, DIGITS, parScale, track } from "../scripts/sprite-lib.mjs";
import { buildMap } from "../scripts/tiles-lib.mjs";
import { twinkle } from "../scripts/fx.mjs";
import { checkFlash } from "../scripts/check-flash.mjs";
import * as wide from "./rpg-wide.mjs"; import * as mote from "./mote-rpg.mjs";

const rest = process.argv.slice(2), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1] === undefined || rest[i + 1].startsWith("--") ? true : rest[i + 1]; };
const out = rest.find((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")); if (!out) { console.error("usage: mote-rpg-scroll.mjs <out-prefix> [--par 8:7] [--gif]"); process.exit(2); }
const par = String(flag("par", "1:1")), sc = parScale(3, par), BPM = 100, FPS = 30, BEATS = 14, W = 1280, H = 720, tag = par === "1:1" ? "" : "-8x7";
const maps = [0, 1].map((phase) => buildMap(wide.spec, { phase })), M = drawLoops(mote, BPM), mp = mote.meta.palette, hex = (n, i) => mp.colors[DIGITS.indexOf(i === undefined ? mp.c[n] : mp.c[n][i])];
const FEET = 155, STOP = 420, CHEST = [28 * 16 + 8, 8 * 16 + 6], MAPW = maps[0].stage.w;
const pick = (loop, beats, b, fpb = 3) => Math.min(loop.frames.length - 1, Math.floor((((b % beats) + beats) % beats) * fpb + 1e-6));

function frame(f) {
  const b = (f * BPM) / (FPS * 60);
  // Mote walks beats 0-10 (eased in and out at the ends), then idles; positions are map pixels
  const mx = track(b / 10, [[0, 20], [0.08, 34], [0.92, STOP - 14], [1, STOP]], "linear"), walking = b < 10, loop = walking ? M.walk : M.idle, mf = pick(loop, 2, b);
  // the camera keeps Mote a little left of centre and stops at the map edges (view() clamps); whole pixels only
  const view = maps[Math.floor(b) % 2].stage.view(Math.round(mx) - 104, 0);
  view.blit(loop.frames[mf], mp, Math.round(mx) - view.x - 7, FEET - 22);
  if (b >= 10.5) twinkle(view, CHEST[0] - view.x, CHEST[1] - view.y, [0, 1, 2, 1][Math.floor(b * 6) % 4], hex("spec"), hex("glow", 1));
  return { view, b };
}
function present(view, b) {
  const c = createCanvas(W, H), g = c.getContext("2d"), s = view.toCanvas(sc.kx, sc.ky); g.fillStyle = "#14121f"; g.fillRect(0, 0, W, H); g.drawImage(s, Math.round((W - s.width) / 2), Math.round((H - s.height) / 2));
  g.font = "15px sans-serif"; g.fillStyle = "#9a96b4"; g.fillText(`scrolling field, camera x ${view.x}/${MAPW - view.w}   ${sc.exact ? "" : "8:7 sharp bilinear   "}${BPM} BPM   beat ${b.toFixed(1)}`, 20, 22); return c;
}
fs.writeFileSync(`${out}${tag}.png`, frame(Math.round((6 * FPS * 60) / BPM)).view.toCanvas(sc.kx, sc.ky).toBuffer("image/png"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rpgscroll-")), total = Math.round((BEATS * FPS * 60) / BPM);
for (let f = 0; f < total; f++) { const { view, b } = frame(f); fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), present(view, b).toBuffer("image/png")); }
const unchecked = `${out}${tag}.unchecked.mp4`, vid = `${out}${tag}.mp4`;
execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", path.join(tmp, "f%05d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "14", unchecked]);
const r = await checkFlash(unchecked); console.log(JSON.stringify({ video: vid, seconds: total / FPS, beats: BEATS, flash: { pass: r.pass, frames: r.frames, hits: r.hits } }));
if (!r.pass) { fs.rmSync(tmp, { recursive: true }); console.error(`flash check failed; kept ${unchecked}`); process.exit(3); }
fs.renameSync(unchecked, vid);
if (flag("gif", false)) { const gif = `${out}${tag}.gif`, pal = path.join(tmp, "pal.png"), vf = "fps=15"; execFileSync("ffmpeg", ["-v", "error", "-y", "-i", vid, "-vf", `${vf},palettegen=max_colors=128:stats_mode=full`, pal]); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", vid, "-i", pal, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=none`, gif]); console.log(`wrote ${gif}`); }
fs.rmSync(tmp, { recursive: true }); console.log(`wrote ${vid}`);
