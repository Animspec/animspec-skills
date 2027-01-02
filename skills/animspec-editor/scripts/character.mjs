#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// character.mjs draw <drawing.mjs> <pack-dir> [--size 512]: a cartoon character pack from a drawing module (an era
//   rulebook in references/eras.md, drawn with the pen). Parts: a transparent cutout, an animated loop when the
//   drawing has frames, a transparent draw-on sheet, and a card on the page with the drawing's set.
// character.mjs sheet <pack-dir> <sheet.png> [--ground #hex]: the pack's model sheet, to look at before anyone uses it.
// character.mjs check <drawing.mjs> [--bpm N]: the era rules a machine can check, angle keys, beat frames; what to eye.
// character.mjs preview <drawing.mjs> <pack-dir> <out.mp4> [--move name] [--size 0.6] [--gif]: draw-on then a move over the set,
//   the character at size x the frame height, flash-checked (kept only if it passes).
import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process"; import { ffmpegSync } from "./ff.mjs"; import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs";
import { createCanvas } from "@napi-rs/canvas";
import { ERAS, RECIPE_FIELDS, Pen, mirror, oval, shift } from "./pen.mjs";
import { angleJumps, gridSheet, sample, timing } from "./animate.mjs";
import { checkFlash } from "./check-flash.mjs";
import { loadImage } from "@napi-rs/canvas";
import { modelSheet, readPack, writePack } from "./pack.mjs";

const short = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "char";

const H = { oval, shift, mirror };
const scaled = (src, s) => { const c = createCanvas(s, s), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, s, s); return c; };
const strip = (cells, s) => { const c = createCanvas(s * cells.length, s), g = c.getContext("2d"); cells.forEach((x, i) => g.drawImage(x, i * s, 0)); return c; };
/** A pen for one frame of a drawing module, with its set when asked. */
function penFor(mod, frame, withSet, ctl) { const m = mod.meta, p = new Pen(1000, 1000, { seed: m.seed ?? 7 }), h = { ...H, frame, frames: m.frames ?? 1 };
  if (withSet && mod.set) mod.set(p, h); if (mod.controls) mod.draw(p, { ...mod.controls, ...(ctl ?? {}) }, h); else mod.draw(p, h); return p; }
/** A cartoon character pack from a drawing module (a file exporting meta { name, era, frames?, fps?, recipe? } and
 *  draw(pen, helpers), and optionally set(pen, helpers) for its backdrop). */
export async function drawCharacter(file, dir, { size = 512, bpm } = {}) {
  const mod = await import(pathToFileURL(file).href), m = mod.meta ?? {};
  if (!m.name || typeof mod.draw !== "function") throw new Error("a drawing exports meta { name, era } and draw(pen, helpers)");
  if (!ERAS[m.era]) throw new Error(`era must be ${Object.keys(ERAS).join(", ")}, not ${m.era}`);
  if (mod.controls && !(bpm >= 30 && bpm <= 300)) throw new Error("a rig's moves are timed in beats: pass --bpm (the song's tempo, 30 to 300)");
  const frames = Math.max(1, Math.min(48, m.frames ?? 1)); if (Math.max(frames, 8) * size > 8192) throw new Error(`${Math.max(frames, 8)} frames of ${size} px make a strip wider than animspec's 8192 px image limit: use --size ${Math.floor(8192 / Math.max(frames, 8))} or fewer frames`);
  const recipe = { ...ERAS[m.era], ...(m.recipe ?? {}) }, cut = { ...recipe, paper: null }, k = short(m.name), n = Math.max(1, Math.min(48, m.frames ?? 1)), parts = {};
  parts[`${k}-still`] = { canvas: scaled(penFor(mod, 0, false).render({ recipe: cut, pencilAlpha: 0 }), size), role: "cutout", anchor: [0.5, 0.5], note: "transparent: place it over any background" };
  if (n > 1) parts[`${k}-loop`] = { canvas: strip(Array.from({ length: n }, (_, f) => scaled(penFor(mod, f, false).render({ recipe: cut, pencilAlpha: 0 }), size)), size), cols: n, fps: m.fps ?? 12, role: "loop", anchor: [0.5, 0.5], note: "loops seamlessly; transparent" };
  const angles = mod.angles ?? m.angles ?? [], report = {};
  if (mod.controls) for (const [name, move] of Object.entries(mod.moves ?? {})) {
    const { n, fps, beatFrames } = timing(move, bpm, m.rate ?? 12), pose = (i) => sample(move, mod.controls, (i / n) * move.beats, { angles }), at = (ctl) => scaled(penFor(mod, 0, false, ctl).render({ recipe: cut, pencilAlpha: 0 }), size);
    const sheet = gridSheet(Array.from({ length: n }, (_, i) => at(pose(i))), size); report[name] = { beats: move.beats, frames: n, fps: +fps.toFixed(3), beatFrames };
    parts[`${k}-${name}`] = { ...sheet, fps: +fps.toFixed(6), role: "move", anchor: [0.5, 0.5], note: `${move.beats} beats at ${bpm} BPM; loops; whole beats on frames ${beatFrames.join(", ")}` };
    // the mouth layer for speech or singing: bound to the voice, it opens over the move. A move that already works its own
    // mouth gets a wider version of that mouth; a rig without a mouth control gets none
    if (!("mouth" in mod.controls)) continue;
    const keyed = move.keys.some((key) => "mouth" in key.c), sing = gridSheet(Array.from({ length: n }, (_, i) => { const c = pose(i); return at({ ...c, mouth: keyed ? Math.min(1, c.mouth + 0.5) : 1 }); }), size);
    parts[`${k}-${name}-s`] = { ...sing, fps: +fps.toFixed(6), role: "sing", anchor: [0.5, 0.5], note: keyed ? "the move with its own mouth opened wider: layer it on top with opacity bound to the voice (amplitude or viseme)" : "the move with the mouth open: layer it on top with opacity bound to the voice (amplitude or viseme)" };
  }
  const card = penFor(mod, 0, true), nd = Math.max(4, Math.min(48, m.drawon ?? 8)), steps = nd === 8 ? [0.1, 0.25, 0.4, 0.55, 0.68, 0.8, 0.9, 1] : Array.from({ length: nd }, (_, i) => +(0.1 + 0.9 * (1 - (1 - i / (nd - 1)) ** 1.3)).toFixed(4));
  const bare = penFor(mod, 0, false); parts[`${k}-drawon`] = { ...gridSheet(steps.map((q) => scaled(bare.render({ recipe: cut, progress: q, pencilAlpha: 0.5 }), size)), size), fps: +(nd / 2).toFixed(4), role: "drawon", anchor: [0.5, 0.5], note: "transparent: pencil, then ink stroke by stroke, then colour; place it exactly where the still or loop will be, play once, then cut to it" };
  parts[`${k}-card`] = { canvas: scaled(card.render({ recipe, pencilAlpha: 0 }), size), role: "card", anchor: [0.5, 0.5], note: "the character on the era's page, with its set" };
  const pack = writePack(dir, { kind: "character", name: m.name, style: `cartoon-${m.era}`, design: { era: m.era, drawing: file.split("/").pop(), frames: n, ...(mod.controls ? { bpm, moves: Object.keys(mod.moves ?? {}) } : {}) }, parts, notes: `${size} x ${size} cells. still, loop and drawon are transparent; card carries the ${m.era} page and set. Show with smoothing "smooth" (not pixel art).` });
  pack.moves = report; return pack;
}

const LOOK = { hose: ["Shapes", "Eyes (pie-cut, all looking one way)", "Face", "Limbs (hoses)", "Hands and feet", "Motion", "Avoid"], midcentury: ["Shapes", "Eyes", "Limbs", "Page (abstract set)", "Motion", "Avoid"],
  saturday: ["Shapes", "Eyes", "Face", "Page", "Motion", "Avoid"], modern: ["Shapes", "Eyes (far apart)", "Limbs", "Page", "Motion", "Avoid"] };
// chroma, not HSL saturation: near-white and near-black sepia neutrals read as high "saturation" but carry almost no hue
const sat = (hx) => { if (!/^#[0-9a-f]{6}$/i.test(hx ?? "")) return 0; const v = [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16) / 255); return Math.max(...v) - Math.min(...v); };
/** What can be checked by machine before you look at the sheet: the era's line, shading and colour rules, recipe fields,
 *  angle keys that swing the long way, and (with bpm) which frame of each move is a whole beat. The rest is listed under
 *  `look`: rows of the rulebook only eyes can check. */
export async function checkDrawing(file, { bpm } = {}) {
  const mod = await import(pathToFileURL(file).href), m = mod.meta ?? {}, src = fs.readFileSync(file, "utf8"), problems = [], warnings = [];
  if (!ERAS[m.era]) return { problems: [`era must be ${Object.keys(ERAS).join(", ")}, not ${m.era}`], warnings, look: [] };
  for (const f of Object.keys(m.recipe ?? {})) if (!(f in RECIPE_FIELDS)) problems.push(`meta.recipe.${f} is not a recipe field (${Object.keys(RECIPE_FIELDS).join(", ")})`);
  const R = { ...ERAS[m.era], ...(m.recipe ?? {}) }, air = R.shading === "airbrush", shadows = R.shadows ?? (air ? "soft" : "hard"), highlights = R.highlights ?? (air ? "soft" : "drop");
  const p = penFor(mod, 0, false), strokes = p.ops.filter((o) => o.kind === "stroke"), fills = p.ops.filter((o) => o.kind === "fill" && !o.ink), say = (rule, n, what) => n && warnings.push(`${rule}: ${n} ${what}`);
  if (m.era === "hose") { say("Line (no taper, no wobble)", strokes.filter((o) => o.taper?.some((t) => t) || o.wobble).length, "strokes taper or wobble: use taper: [0, 0], wobble: 0");
    say("Colour (no hue)", new Set(fills.filter((o) => sat(o.color) > 0.2).map((o) => o.color)).size, "fill colours have a hue"); }
  if (m.era === "midcentury") { say("Line (w about 3)", strokes.filter((o) => o.w < 1.5 || o.w > 6).length, "strokes are outside w 1.5-6");
    if (!/\bshift\(/.test(src)) warnings.push("Fills (printed off the line): the drawing never calls shift(d, 14, 10)");
    say("Colour (three or four muted)", Math.max(0, new Set(fills.map((o) => o.color)).size - 6), "more fill colours than a limited palette (over 6)"); }
  if (m.era === "saturday") { say("Line (outline about 10-11)", strokes.filter((o) => o.outline && o.w < 8).length, "outline strokes are thinner than 8");
    if (!fills.some((o) => o.shade)) warnings.push("Shading (one hard shadow): no fill is marked shade: true");
    if (shadows === "soft") warnings.push("Shading (one hard shadow): this recipe makes shadows soft; for a glossy highlight keep shadows hard: recipe { highlights: \"hard\" }"); }
  if (m.era === "modern") say("Line (even, w 4-6, no wobble)", strokes.filter((o) => o.wobble || o.w < 2.5 || o.w > 7).length, "strokes wobble or are far outside w 4-6 (2.5-7)");
  if (m.era !== "saturday") say("Shading (none)", fills.filter((o) => o.shade).length, "fills are marked shade: true");
  if (highlights === "drop") say("Highlights", fills.filter((o) => o.light).length, "light: true fills will not show in this recipe (set recipe.highlights to \"hard\" or \"soft\")");
  if (shadows === "soft" || highlights === "soft") say("Soft fills", fills.filter((o) => (o.shade && shadows === "soft") || (o.light && highlights === "soft")).filter((o) => !o.clip).length, "soft fills have no clip, so their blur spreads past the shape: give each a clip");
  for (const j of angleJumps(mod.moves, [...(mod.angles ?? m.angles ?? []), ...(mod.positions ?? m.positions ?? [])])) warnings.push(`Angles: move "${j.move}" keys ${j.control} from ${j.from} to ${j.to} (beat ${j.at}), which swings the long way through 0: key it as ${j.to > j.from ? j.to - 360 : j.to + 360}, or list "${j.control}" in export const angles (or in export const positions if it is a position, not an angle)`);
  const moves = {}; if (mod.controls && bpm) for (const [name, mv] of Object.entries(mod.moves ?? {})) { const t = timing(mv, bpm, m.rate ?? 12); moves[name] = { beats: mv.beats, frames: t.n, fps: +t.fps.toFixed(3), beatFrames: t.beatFrames }; if (t.beatFrames.length < Math.ceil(mv.beats)) warnings.push(`Beats: move "${name}" (${mv.beats} beats) puts only frames ${t.beatFrames.join(", ")} on a beat; use whole beats`); }
  if (mod.controls && !bpm) warnings.push("pass --bpm to see which frame of each move lands on a beat");
  return { era: m.era, problems, warnings, ...(Object.keys(moves).length ? { moves } : {}), look: LOOK[m.era] ?? [] };
}

/** A preview video of a pack: the draw-on, then a move (or the loop, or the still) over the drawing's own set on its page,
 *  checked for flashes. The MP4 is kept only if it passes. gif: also a GIF. */
export async function previewCharacter(file, packDir, out, { move, seconds = 6, gif = false, width = 1280, height = 720, fps = 30, size = 0.6 } = {}) {
  const mod = await import(pathToFileURL(file).href), m = mod.meta ?? {}, pack = readPack(packDir), k = Object.keys(pack.parts).find((id) => id.endsWith("-drawon"))?.replace(/-drawon$/, "");
  if (!k) throw new Error(`${packDir} has no draw-on part: is it a character pack?`);
  const recipe = { ...ERAS[m.era], ...(m.recipe ?? {}) }, bg = new Pen(1000, 1000, { seed: m.seed ?? 7 }); if (mod.set) mod.set(bg, { ...H, frame: 0, frames: m.frames ?? 1 });
  const page = bg.render({ recipe, pencilAlpha: 0 }), id = move ? `${k}-${move}` : pack.parts[`${k}-loop`] ? `${k}-loop` : `${k}-still`;
  if (!pack.parts[id]) throw new Error(`no part ${id} (moves: ${Object.keys(pack.parts).filter((x) => pack.parts[x].role === "move").map((x) => x.slice(k.length + 1)).join(", ") || "none"})`);
  const sheet = async (pid) => { const q = pack.parts[pid], img = await loadImage(path.join(pack.dir, q.file)), n = q.count ?? (q.cols ?? 1) * (q.rows ?? 1); return { img, q, n, cw: q.cellWidth, ch: q.cellHeight, cols: q.cols ?? 1, fps: q.fps ?? 12 }; };
  const on = await sheet(`${k}-drawon`), mv = await sheet(id), drawSecs = on.n / on.fps, total = Math.round((drawSecs + seconds) * fps);
  // the set fills the frame; the character is drawn at `size` of the frame height (on screen they are rarely full height,
  // and the flash check depends on how much of the frame a moving dark shape covers), standing near the bottom
  const c = createCanvas(width, height), g = c.getContext("2d"), side = height, x0 = (width - side) / 2, paper = recipe.paper ?? "#f4ecdc", cs = side * size, cx = (width - cs) / 2, cy = height - cs - height * 0.04;
  const cell = (s, i) => g.drawImage(s.img, (i % s.cols) * s.cw, Math.floor(i / s.cols) * s.ch, s.cw, s.ch, cx, cy, cs, cs);
  const tmp = out.replace(/\.mp4$/i, "") + ".unchecked.mp4", ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-r", String(fps), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", tmp], { stdio: ["pipe", "ignore", "inherit"] });
  const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (code) => (code ? no(new Error(`ffmpeg exited ${code}`)) : ok())); });
  for (let f = 0; f < total; f++) { const t = f / fps; g.fillStyle = paper; g.fillRect(0, 0, width, height); g.drawImage(page, x0, 0, side, side);
    if (t < drawSecs) cell(on, Math.min(on.n - 1, Math.floor(t * on.fps))); else cell(mv, mv.n > 1 ? Math.floor((t - drawSecs) * mv.fps) % mv.n : 0);
    if (!ff.stdin.write(c.data())) await new Promise((r) => ff.stdin.once("drain", r)); }
  ff.stdin.end(); await done;
  const flash = await checkFlash(tmp); if (!flash.pass) return { video: tmp, pass: false, hits: flash.hits.slice(0, 5), fix: "shrink the move, the character, or the contrast of its largest dark area; never turn the check off" };
  fs.renameSync(tmp, out); let g2 = null;
  if (gif) { g2 = out.replace(/\.mp4$/i, ".gif"); const pal = out.replace(/\.mp4$/i, ".pal.png"); ffmpegSync(["-v", "error", "-y", "-i", out, "-vf", "fps=15,scale=640:-1:flags=lanczos,palettegen=max_colors=128", pal]); ffmpegSync(["-v", "error", "-y", "-i", out, "-i", pal, "-lavfi", "fps=15,scale=640:-1:flags=lanczos[x];[x][1:v]paletteuse", g2]); fs.rmSync(pal, { force: true }); }
  return { video: out, pass: true, frames: flash.frames, seconds: +(total / fps).toFixed(2), part: id, ...(g2 ? { gif: g2 } : {}) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, a, b, c] = process.argv.slice(2), num = (f) => { const i = process.argv.indexOf(f); return i > 0 ? +process.argv[i + 1] : undefined; }, str = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    if (cmd === "draw" && a && b) { const p = await drawCharacter(a, b, { size: num("--size") ?? 512, bpm: num("--bpm") }); console.log(JSON.stringify({ pack: b, parts: Object.keys(p.parts), ...(Object.keys(p.moves ?? {}).length ? { moves: p.moves } : {}) }, null, 1)); }
    else if (cmd === "sheet" && a && b) { await modelSheet(readPack(a), b, { ground: str("--ground") }); console.log(b); }
    else if (cmd === "check" && a) { const r = await checkDrawing(a, { bpm: num("--bpm") }); console.log(JSON.stringify(r, null, 1)); if (r.problems.length) process.exitCode = 1; }
    else if (cmd === "preview" && a && b && c) { const r = await previewCharacter(a, b, c, { move: str("--move"), seconds: num("--seconds") ?? 6, size: num("--size") ?? 0.6, gif: process.argv.includes("--gif") }); console.log(JSON.stringify(r, null, 1)); if (!r.pass) process.exitCode = 3; }
    else die("usage: character.mjs draw <drawing.mjs> <pack-dir> [--size 512] [--bpm N for a rig]\n  | check <drawing.mjs> [--bpm N]\n  | sheet <pack-dir> <sheet.png> [--ground #hex]\n  | preview <drawing.mjs> <pack-dir> <out.mp4> [--move name] [--seconds 6] [--size 0.6] [--gif]", 2);
  } catch (e) { die(e.message); }
}
