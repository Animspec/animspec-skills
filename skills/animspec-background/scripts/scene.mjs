#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: render ANY 16-bit scene (a puzzle board, a field, a side-scroller, a title screen) to a checked MP4.
// You write the scene; this does the beat clock, whole-pixel or 8:7 scaling, encoding, the flash check, stills and a GIF.
//
//   node scene.mjs <scene.mjs> <out-prefix> [--par 8:7] [--scale 3] [--size 1920x1080] [--gif] [--click] [--audio song.wav] [--stills 2,9.5] [--still-only]
//                  [--production production.json --section id]
//
// --production: this scene is one section of an animspec-director production. The production's one preproduction check
// runs first (nothing renders if it fails), and its digests and the section are printed with the result.
//
// A scene module exports `scene`:
//   export const scene = { bpm: 100, beats: 16, fps: 30, w: 256, h: 224, caption: (b) => "beat " + b.toFixed(1),
//                          frame(f, b) { const st = new Stage(256, 224); ...draw...; return st; } };
// frame(f, b) gets the video frame and the beat (a fraction: b = f x bpm / 60 / fps) and returns a Stage of w x h flat colours.
// The MP4 is kept only if check-flash passes; until then it is <out>.unchecked.mp4 and the run exits 3.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { ffmpegSync } from "./ff.mjs";
import { fileURLToPath } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { parScale } from "./sprite-lib.mjs";
import { checkFlash } from "./check-flash.mjs";

/** The video frame a beat starts on. */
export const beatFrame = (beat, bpm, fps = 30) => Math.round((beat * 60 * fps) / bpm);

/** Render a scene to `<out>.mp4` (+ `.gif`, stills). Returns { video, pass, hits, frames, seconds, scale }. */
export async function renderScene(scene, out, { par = "1:1", scale, size = scene.size ?? [1280, 720], bg = "#14121f", gif = false, click = false, audio, stills = [], stillOnly = false } = {}) {
  const { bpm, beats, fps = 30, frame, caption } = scene; if (!(bpm > 0 && beats > 0 && typeof frame === "function")) throw new Error("scene needs bpm, beats and frame(f, b)");
  const w = scene.w ?? 256, h = scene.h ?? 224, [W, H] = size, k = scale ?? scene.scale ?? Math.max(1, Math.floor(Math.min((H - 40) / h, W / (w * parScale(1, par).kx)))), sc = parScale(k, par);
  if (Math.round(w * sc.kx) > W || h * sc.ky > H) throw new Error(`a ${w}x${h} stage at ${+sc.kx.toFixed(2)}x${sc.ky} does not fit ${W}x${H}; lower --scale`);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  const tag = par === "1:1" ? "" : `-${par.replace(":", "x")}`, total = beatFrame(beats, bpm, fps), shot = (f) => { const st = frame(f, (f * bpm) / (fps * 60)); if (st.w !== w || st.h !== h) throw new Error(`frame ${f} returned a ${st.w}x${st.h} stage, not ${w}x${h}`); return st; };
  for (const b of stills) fs.writeFileSync(`${out}${tag}-beat${b}.png`, shot(beatFrame(b, bpm, fps)).toCanvas(sc.kx, sc.ky).toBuffer("image/png"));
  if (stillOnly) return { stills: stills.length, scale: sc };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "scene-")), c = createCanvas(W, H), g = c.getContext("2d");
  try {
    for (let f = 0; f < total; f++) {
      const b = (f * bpm) / (fps * 60), s = shot(f).toCanvas(sc.kx, sc.ky); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.drawImage(s, Math.round((W - s.width) / 2), Math.round((H - s.height) / 2));
      if (caption) { g.font = "15px sans-serif"; g.fillStyle = "#9a96b4"; g.fillText(String(caption(b, f)), 20, 22); }
      fs.writeFileSync(path.join(tmp, `f${String(f).padStart(5, "0")}.png`), c.toBuffer("image/png"));
    }
    const unchecked = `${out}${tag}.unchecked.mp4`, video = `${out}${tag}.mp4`, secs = total / fps, inp = ["-v", "error", "-y", "-framerate", String(fps), "-i", path.join(tmp, "f%05d.png")];
    if (audio) inp.push("-i", audio); else if (click) inp.push("-f", "lavfi", "-i", `aevalsrc=0.5*sin(2*PI*1200*t)*exp(-70*mod(t\\,${60 / bpm})):s=44100:d=${secs}`);
    ffmpegSync([...inp, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "14", ...(audio || click ? ["-c:a", "aac", "-shortest"] : []), unchecked]);
    const r = await checkFlash(unchecked);
    if (!r.pass) return { video: unchecked, pass: false, hits: r.hits, frames: r.frames, seconds: secs, scale: sc };
    fs.renameSync(unchecked, video);
    if (gif) { const pal = path.join(tmp, "pal.png"), vf = "fps=15"; ffmpegSync(["-v", "error", "-y", "-i", video, "-vf", `${vf},palettegen=max_colors=128:stats_mode=full`, pal]); ffmpegSync(["-v", "error", "-y", "-i", video, "-i", pal, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=none`, `${out}${tag}.gif`]); }
    return { video, pass: true, hits: r.hits, frames: r.frames, seconds: secs, scale: sc };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rest = process.argv.slice(2), bool = ["--gif", "--click", "--still-only"], pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && !bool.includes(rest[i - 1]))), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : bool.includes(`--${n}`) ? true : rest[i + 1]; };
  if (pos.length < 2) { console.error("usage: scene.mjs <scene.mjs> <out-prefix> [--par 8:7] [--scale 3] [--gif] [--click] [--audio song.wav] [--stills 2,9.5] [--still-only]"); process.exit(2); }
  let production;
  if (flag("production")) {
    const { checkProduction } = await import("./preprod.mjs");
    if (!flag("section")) { console.error("--production needs --section <id>"); process.exit(2); }
    try { production = checkProduction({ production: path.resolve(String(flag("production"))), section: String(flag("section")) }, (f) => path.resolve(f)); } catch (e) { console.error(e.message); process.exit(3); }
  }
  const mod = await import(path.resolve(pos[0])); if (!mod.scene) { console.error(`${pos[0]} must export scene`); process.exit(2); }
  const r = await renderScene(mod.scene, pos[1], { par: String(flag("par", "1:1")), scale: flag("scale") ? Number(flag("scale")) : undefined, ...(flag("size") ? { size: String(flag("size")).split("x").map(Number) } : {}), gif: flag("gif", false), click: flag("click", false), audio: flag("audio"), stills: String(flag("stills", "")).split(",").filter(Boolean).map(Number), stillOnly: flag("still-only", false) });
  console.log(JSON.stringify({ ...r, scale: r.scale && { kx: +r.scale.kx.toFixed(3), ky: r.scale.ky, exact: r.scale.exact }, ...(production ? { production } : {}) }));
  if (r.pass === false) { console.error(`flash check failed; kept ${r.video}`); process.exit(3); }
}
