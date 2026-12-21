#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Retro game trailers and attract modes for ORIGINAL games: a title that drops in, gameplay scenes, cards, a versus
// screen and PRESS START, cut on the beat, in a console's look (its resolution, pixel shape and palette rule), with a
// chip-synth bed and stings on the cuts.
//
//   node trailer.mjs render <trailer.json> <out.mp4> [--draft] [--stills 1.5,9]
//       a final render (not --draft) needs "direction": "direction.md" quoting the user's answer
//
// trailer.json (paths relative to it):
//   { "title": "SHADOW MATCH", "console": "snes" | "gameboy" | "genesis" | "dos", "bpm": 120,
//     "music": { "mood": "bright", "key": "C" }  or  { "file": "music.wav" },
//     "shots": [
//       { "logo": "SHADOW MATCH", "sub": "A PUZZLE ADVENTURE", "beats": 8 },
//       { "scene": "scenes/level.mjs", "from": 0, "caption": "100 PUZZLES", "hud": true, "view": [48, 80], "beats": 8 },
//       { "card": ["1-2 PLAYERS", "COMING SOON"], "beats": 4 },
//       { "versus": ["OCULA", "PELL"], "beats": 4 },
//       { "press": "PRESS START", "beats": 8 } ] }
// A shot may set "sfx" (a chip preset on its cut; default "select", "none" for silence). A scene is a pixel-sprite scene
// module (export const scene = { w, h, frame(f, beat) -> Stage }); write it at the console's size (a smaller one is
// centred; a larger one is cropped, centred or at "view": [x, y], the scene pixel at the screen's top-left). The
// console's palette rule is applied to every frame, so any scene takes its look.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawn } from "node:child_process"; import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { Stage } from "./tiles-lib.mjs";
import { parScale } from "./sprite-lib.mjs";
import { GLYPHS } from "./font.mjs";
import { RATE, bed, sfx, wav } from "./chip.mjs";
import { twinkle } from "./fx.mjs";
import { checkFlash } from "./check-flash.mjs";
import { finish, measure } from "./audio.mjs";
import { checkDirection } from "./render.mjs";
import { checkPreproduction } from "./preprod.mjs";

const EGA = ["#000000", "#0000aa", "#00aa00", "#00aaaa", "#aa0000", "#aa00aa", "#aa5500", "#aaaaaa", "#555555", "#5555ff", "#55ff55", "#55ffff", "#ff5555", "#ff55ff", "#ffff55", "#ffffff"].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const DMG = [[0x0f, 0x38, 0x0f], [0x30, 0x62, 0x30], [0x8b, 0xac, 0x0f], [0x9b, 0xbc, 0x0f]];
/** Consoles: picture size, pixel shape (W:H of one pixel), palette rule, and the trailer's own UI colours. */
export const CONSOLES = {
  gameboy: { w: 160, h: 144, par: "1:1", palette: "dmg", ui: { bg: "#0f380f", ink: "#9bbc0f", accent: "#8bac0f", dim: "#306230" } },
  genesis: { w: 320, h: 224, par: "1:1", palette: "rgb9", ui: { bg: "#000024", ink: "#ffffff", accent: "#ffdb00", dim: "#4848b6" } },
  snes: { w: 256, h: 224, par: "8:7", palette: "rgb15", ui: { bg: "#100828", ink: "#f8f8f8", accent: "#f8c018", dim: "#6050a8" } },
  dos: { w: 320, h: 200, par: "5:6", palette: "ega", ui: { bg: "#0000aa", ink: "#ffffff", accent: "#ffff55", dim: "#55ffff" } },
};
/** The console's palette rule, in place: Game Boy maps brightness to 4 greens; Genesis keeps 3 bits a channel; SNES 5
 *  bits a channel; DOS the nearest of the 16 EGA colours. */
export function applyPalette(st, rule) {
  const d = st.d, q = (v, n) => Math.round((Math.round((v / 255) * n) * 255) / n);
  for (let o = 0; o < d.length; o += 4) { if (d[o + 3] === 0) continue; const r = d[o], g = d[o + 1], b = d[o + 2];
    if (rule === "dmg") { const t = DMG[Math.min(3, Math.floor((0.299 * r + 0.587 * g + 0.114 * b) / 64))]; d[o] = t[0]; d[o + 1] = t[1]; d[o + 2] = t[2]; }
    else if (rule === "rgb9") { d[o] = q(r, 7); d[o + 1] = q(g, 7); d[o + 2] = q(b, 7); }
    else if (rule === "rgb15") { d[o] = q(r, 31); d[o + 1] = q(g, 31); d[o + 2] = q(b, 31); }
    else if (rule === "ega") { let best = EGA[0], bd = Infinity; for (const c of EGA) { const e = (c[0] - r) ** 2 * 0.3 + (c[1] - g) ** 2 * 0.59 + (c[2] - b) ** 2 * 0.11; if (e < bd) { bd = e; best = c; } } d[o] = best[0]; d[o + 1] = best[1]; d[o + 2] = best[2]; } }
  return st;
}
/** Big blocky text from the 5 x 7 font at `s` stage pixels per font pixel, centred on cx. Returns its width. */
export function bigText(st, str, cx, y, s, hx, shadow) {
  const chars = [...str.toUpperCase()], w = chars.length * 6 * s - s, x0 = Math.round(cx - w / 2);
  const put = (ox, oy, col) => chars.forEach((ch, k) => { const g = GLYPHS[ch]; if (!g) return; for (let c = 0; c < 5; c++) { const bits = parseInt(g.slice(c * 2, c * 2 + 2), 16); for (let r = 0; r < 7; r++) if (bits & (1 << r)) st.rect(x0 + ox + (k * 6 + c) * s, y + oy + r * s, s, s, col); } });
  if (shadow) put(s > 1 ? Math.max(1, s >> 1) : 1, s > 1 ? Math.max(1, s >> 1) : 1, shadow); put(0, 0, hx); return w;
}
const textW = (s) => [...s].reduce((a, ch) => a + (ch === " " ? 4 : ".,!:".includes(ch) ? 2 : 6), 0) - 1;
const centred = (st, s, y, hx, shadow) => st.text(s, Math.round((st.w - textW(s)) / 2), y, hx, { shadow });
const R = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TAKEN = /\b(mario|luigi|zelda|link to the past|sonic|pok[eé]mon|pikachu|tetris|pac-?man|metroid|mega ?man|street fighter|mortal kombat|final fantasy|castlevania|kirby|donkey kong|doom|halo|minecraft|fortnite|nintendo|sega|sony|playstation|xbox)\b/i;

/** The shots on the beat: [{ shot, a, b }] in beats, plus the total. */
export function shotsOf(cfg) { let a = 0; const out = cfg.shots.map((shot) => { if (!(shot.beats > 0)) throw new Error("every shot needs beats > 0"); const s = { shot, a, b: a + shot.beats }; a = s.b; return s; }); return { shots: out, beats: a }; }

/** A trailer: frameAt(f) returns the console-sized Stage for video frame f (palette applied). Scenes are imported. */
export async function makeTrailer(cfg, dir = ".", { fps = 30 } = {}) {
  const C = CONSOLES[cfg.console ?? "snes"]; if (!C) throw new Error(`console: ${Object.keys(CONSOLES).join(", ")}`);
  for (const t of [cfg.title, ...cfg.shots.flatMap((s) => [s.logo, s.sub, ...(s.card ?? []), ...(s.versus ?? []), s.press, s.caption])].filter(Boolean)) if (TAKEN.test(t)) throw new Error(`"${t}" names an existing game, company or console: trailers are for original games only`);
  const { shots, beats } = shotsOf(cfg), bpm = cfg.bpm ?? 120, U = { ...C.ui, ...(cfg.colours ?? {}) }, scenes = {};
  for (const s of cfg.shots) if (s.scene && !scenes[s.scene]) { const m = await import(pathToFileURL(path.resolve(dir, s.scene)).href); if (!m.scene?.frame) throw new Error(`${s.scene} must export scene { frame(f, beat) }`); scenes[s.scene] = m.scene; }
  const stars = Array.from({ length: 60 }, (_, i) => ({ x: R(i) * C.w, y: R(i + 99) * C.h, z: 1 + (i % 3) }));
  const sky = (st, t) => { st.rect(0, 0, C.w, C.h, U.bg); for (const s of stars) st.set(((s.x - t * s.z * 6) % C.w + C.w) % C.w, s.y, s.z === 3 ? U.ink : U.dim); };
  const draw = {
    logo(st, s, t) { sky(st, t); const title = s.logo ?? cfg.title ?? "", sc = Math.max(1, Math.min(4, Math.floor((C.w - 16) / (title.length * 6)))), y1 = Math.round(C.h * 0.3), k = Math.min(1, t), y = Math.round(-30 + (y1 + 30) * (1 - (1 - k) ** 3) + (k >= 1 ? 0 : 0));
      bigText(st, title, C.w / 2, y, sc, U.accent, U.dim); if (s.sub && t >= 2) centred(st, s.sub.slice(0, Math.floor((t - 2) * 16)), y1 + 9 * sc, U.ink);
      if (t >= 1) for (let i = 0; i < 3; i++) { const ph = (t * 2 + i * 0.7) % 2, r = ph < 1 ? Math.round(ph * 3) : 0; if (r) twinkle(st, Math.round(C.w * (0.2 + 0.3 * i)), Math.round(y1 - 6 + (i % 2) * (9 * sc)), r, U.ink, U.accent); } },
    scene(st, s, t, f) { const sc = scenes[s.scene], b = (s.from ?? 0) + t, ff = Math.round((b * 60 * fps) / bpm), src = sc.frame(ff, b); st.rect(0, 0, C.w, C.h, "#000000");
      const [vx, vy] = s.view ?? [(src.w - C.w) / 2, (src.h - C.h) / 2]; st.draw(src, -Math.round(vx), -Math.round(vy));   // view: the scene pixel at the screen's top-left (a larger scene is cropped there)
      if (s.hud) { st.text("1UP", 6, 5, U.ink, { shadow: "#000000" }); st.text(String(Math.floor(t * 250) * 10).padStart(6, "0"), 28, 5, U.accent, { shadow: "#000000" }); }
      if (s.caption && t >= 0.5) { const txt = s.caption.slice(0, Math.floor((t - 0.5) * 20)), w = textW(s.caption) + 12, x = Math.round((C.w - w) / 2), y = C.h - 22; st.panel(x, y, w, 14, { ink: "#000000", frame: U.ink, lit: U.ink, fill: U.bg }); st.text(txt, x + 6, y + 4, U.ink); } },
    card(st, s, t) { sky(st, t * 0.3); const lines = s.card, y0 = Math.round(C.h / 2 - lines.length * 7); lines.forEach((l, i) => { if (t < i) return; centred(st, l.slice(0, Math.floor((t - i) * 24)), y0 + i * 14, i === lines.length - 1 ? U.accent : U.ink, "#000000"); }); },
    versus(st, s, t) { st.rect(0, 0, C.w, C.h, U.bg); for (let y = 0; y < C.h; y++) st.rect(0, y, Math.round(C.w / 2 + (y - C.h / 2) * 0.3), 1, U.dim);
      // names a fifth and two thirds of the way down, each with its bar just under it; VS in the middle, between them
      const [a, b] = s.versus, k = Math.min(1, t), sz = (n) => Math.max(1, Math.min(2, Math.floor((C.w * 0.45) / (n.length * 6)))), sa = sz(a), sb = sz(b);
      const ya = Math.round(C.h * 0.18), yb = Math.round(C.h * 0.66), xa = Math.round(-80 + (C.w * 0.25 + 80) * k), xb = Math.round(C.w + 80 - (C.w * 0.25 + 80) * k);
      bigText(st, a, xa, ya, sa, U.ink, "#000000"); bigText(st, b, xb, yb, sb, U.ink, "#000000");
      const vs = t < 1.25 ? 3 : 2; if (t >= 1) bigText(st, "VS", C.w / 2, Math.round((ya + 7 * sa + 6 + yb) / 2 - 3.5 * vs), vs, U.accent, "#000000");
      if (t >= 2) { const fill = Math.min(1, (t - 2) / 1.5), bw = Math.round(C.w * 0.35); for (const [x, y] of [[Math.round(C.w * 0.08), ya + 7 * sa + 3], [Math.round(C.w * 0.57), yb + 7 * sb + 3]]) { st.rect(x, y, bw, 5, "#000000"); st.rect(x + 1, y + 1, Math.round((bw - 2) * fill), 3, U.accent); } } },
    press(st, s, t) { sky(st, t); const title = cfg.title ?? "", sc = Math.max(1, Math.min(3, Math.floor((C.w - 16) / (title.length * 6)))); bigText(st, title, C.w / 2, Math.round(C.h * 0.28), sc, U.accent, U.dim);
      if (Math.floor(t) % 2 === 0) centred(st, s.press ?? "PRESS START", Math.round(C.h * 0.66), U.ink, "#000000"); },   // on one beat, off the next: under 2 Hz at any tempo up to 240
  };
  const total = Math.round((beats * 60 * fps) / bpm);
  return { C, U, fps, bpm, beats, total, shots, frameAt(f) {
    const b = (f * bpm) / (60 * fps), cur = shots.find((x) => b >= x.a && b < x.b) ?? shots.at(-1), st = new Stage(C.w, C.h), kind = Object.keys(draw).find((k) => cur.shot[k] !== undefined);
    if (!kind) throw new Error(`a shot needs one of ${Object.keys(draw).join(", ")}`); draw[kind](st, cur.shot, b - cur.a, f); return applyPalette(st, C.palette);
  } };
}

/** The soundtrack: a chip bed (or the given file) cut to the trailer, with a sting on every cut, finished to -14 LUFS. */
export function soundtrack(cfg, tr, dir, out) {
  const secs = (tr.beats * 60) / tr.bpm, n = Math.round(secs * RATE), mix = new Float32Array(n), raw = out.replace(/\.wav$/i, "") + ".raw.wav";
  if (cfg.music?.file) { fs.copyFileSync(path.resolve(dir, cfg.music.file), raw); return finish(raw, out, { tp: -1.5 }); }
  const b = bed({ bpm: tr.bpm, bars: Math.ceil(tr.beats / 4), key: cfg.music?.key ?? "C", mood: cfg.music?.mood ?? "bright", seed: cfg.seed ?? 1 }); for (let i = 0; i < n && i < b.length; i++) mix[i] += b[i] * 0.8;
  tr.shots.forEach((s, i) => { const name = s.shot.sfx ?? (i === 0 ? "none" : s.shot.press !== undefined ? "coin" : "select"); if (name === "none") return; const fx = sfx(name), at = Math.round(((s.a * 60) / tr.bpm) * RATE); for (let j = 0; j < fx.length && at + j < n; j++) mix[at + j] += fx[j] * 0.7; });
  const fade = Math.round(RATE * 1.5); for (let i = 0; i < fade; i++) mix[n - 1 - i] *= i / fade;
  fs.writeFileSync(raw, wav(mix)); const r = finish(raw, out, { tp: -1.5 }); fs.rmSync(raw, { force: true }); return r;
}

/** Render a trailer to out.mp4 (kept only if it passes the flash check), with stills at the given beats. */
export async function renderTrailer(file, out, { draft = false, stills = [] } = {}) {
  const dir = path.dirname(path.resolve(file)), cfg = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!draft) { const at = (f) => path.resolve(dir, f); const prod = { production: cfg.production, section: cfg.section }; checkDirection({ direction: cfg.direction, ...prod }, at); checkPreproduction({ storyboard: cfg.storyboard, bible: cfg.bible, ...prod }, at); }   // a final needs the user's quoted answer and an approved storyboard (and bible); drafts don't
  const tr = await makeTrailer(cfg, dir), [W, H] = draft ? [960, 540] : cfg.size ?? [1920, 1080];
  let k = 1; while (true) { const s = parScale(k + 1, tr.C.par); if (Math.round(tr.C.w * s.kx) > W || tr.C.h * s.ky > H) break; k++; } const sc = parScale(k, tr.C.par);
  const audio = out.replace(/\.mp4$/i, "") + ".wav", snd = soundtrack(cfg, tr, dir, audio), c = createCanvas(W, H), g = c.getContext("2d");
  const frame = (f) => { const p = tr.frameAt(f).toCanvas(sc.kx, sc.ky); g.fillStyle = "#000000"; g.fillRect(0, 0, W, H); g.drawImage(p, Math.round((W - p.width) / 2), Math.round((H - p.height) / 2)); return c; };
  for (const b of stills) fs.writeFileSync(out.replace(/\.mp4$/i, "") + `-beat${b}.png`, frame(Math.round((b * 60 * tr.fps) / tr.bpm)).toBuffer("image/png"));
  const tmp = out.replace(/\.mp4$/i, "") + ".unchecked.mp4", ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(tr.fps), "-i", "-", "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", draft ? "24" : "16", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", tmp], { stdio: ["pipe", "ignore", "inherit"] });
  const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (code) => (code ? no(new Error(`ffmpeg exited ${code}`)) : ok())); });
  for (let f = 0; f < tr.total; f++) if (!ff.stdin.write(frame(f).data())) await new Promise((r) => ff.stdin.once("drain", r));
  ff.stdin.end(); await done;
  const flash = await checkFlash(tmp); if (!flash.pass) return { video: tmp, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(tmp, out); return { video: out, pass: true, console: cfg.console ?? "snes", frames: flash.frames, seconds: +((tr.beats * 60) / tr.bpm).toFixed(3), scale: { kx: +sc.kx.toFixed(3), ky: sc.ky }, shots: tr.shots.length, sound: snd.after ?? snd, loudness: measure(out) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file, out] = process.argv.slice(2), i = process.argv.indexOf("--stills");
  if (cmd !== "render" || !file || !out?.endsWith(".mp4")) { console.error("usage: trailer.mjs render <trailer.json> <out.mp4> [--draft] [--stills 1.5,9]"); process.exit(2); }
  try { const r = await renderTrailer(file, out, { draft: process.argv.includes("--draft"), stills: i > 0 ? process.argv[i + 1].split(",").map(Number) : [] }); console.log(JSON.stringify(r, null, 1)); if (!r.pass) process.exitCode = 3; }
  catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
