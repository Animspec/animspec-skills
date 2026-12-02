#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// character.mjs draw <drawing.mjs> <pack-dir> [--size 512]: a cartoon character pack from a drawing module (an era
//   rulebook in references/eras.md, drawn with the pen). Parts: a transparent cutout, an animated loop when the
//   drawing has frames, a transparent draw-on sheet, and a card on the page with the drawing's set.
// character.mjs sheet <pack-dir> <sheet.png>: the pack's model sheet, to look at before anyone uses it.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs";
import { createCanvas } from "@napi-rs/canvas";
import { ERAS, Pen, mirror, oval, shift } from "./pen.mjs";
import { gridSheet, sample, timing } from "./animate.mjs";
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
  if (mod.controls) for (const [name, move] of Object.entries(mod.moves ?? {})) {
    const { n, fps } = timing(move, bpm, m.rate ?? 12), at = (i, extra) => scaled(penFor(mod, 0, false, { ...sample(move, mod.controls, (i / n) * move.beats), ...extra }).render({ recipe: cut, pencilAlpha: 0 }), size);
    const sheet = gridSheet(Array.from({ length: n }, (_, i) => at(i)), size), sing = gridSheet(Array.from({ length: n }, (_, i) => at(i, { mouth: 1 })), size);
    parts[`${k}-${name}`] = { ...sheet, fps: +fps.toFixed(6), role: "move", anchor: [0.5, 0.5], note: `${move.beats} beats at ${bpm} BPM; loops` };
    parts[`${k}-${name}-s`] = { ...sing, fps: +fps.toFixed(6), role: "sing", anchor: [0.5, 0.5], note: `the same move with the mouth open: layer it on top with opacity bound to viseme` };
  }
  const card = penFor(mod, 0, true), nd = Math.max(4, Math.min(48, m.drawon ?? 8)), steps = nd === 8 ? [0.1, 0.25, 0.4, 0.55, 0.68, 0.8, 0.9, 1] : Array.from({ length: nd }, (_, i) => +(0.1 + 0.9 * (1 - (1 - i / (nd - 1)) ** 1.3)).toFixed(4));
  const bare = penFor(mod, 0, false); parts[`${k}-drawon`] = { ...gridSheet(steps.map((q) => scaled(bare.render({ recipe: cut, progress: q, pencilAlpha: 0.5 }), size)), size), fps: +(nd / 2).toFixed(4), role: "drawon", anchor: [0.5, 0.5], note: "transparent: pencil, then ink stroke by stroke, then colour; place it exactly where the still or loop will be, play once, then cut to it" };
  parts[`${k}-card`] = { canvas: scaled(card.render({ recipe, pencilAlpha: 0 }), size), role: "card", anchor: [0.5, 0.5], note: "the character on the era's page, with its set" };
  return writePack(dir, { kind: "character", name: m.name, style: `cartoon-${m.era}`, design: { era: m.era, drawing: file.split("/").pop(), frames: n, ...(mod.controls ? { bpm, moves: Object.keys(mod.moves ?? {}) } : {}) }, parts, notes: `${size} x ${size} cells. still, loop and drawon are transparent; card carries the ${m.era} page and set. Show with smoothing "smooth" (not pixel art).` });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === "draw" && a && b) { const arg = (f) => { const i = process.argv.indexOf(f); return i > 0 ? +process.argv[i + 1] : undefined; }, p = await drawCharacter(a, b, { size: arg("--size") ?? 512, bpm: arg("--bpm") }); console.log(JSON.stringify({ pack: b, parts: Object.keys(p.parts) }, null, 1)); }
    else if (cmd === "sheet" && a && b) { await modelSheet(readPack(a), b); console.log(b); }
    else die("usage: character.mjs draw <drawing.mjs> <pack-dir> [--size 512] [--bpm N for a rig] | sheet <pack-dir> <sheet.png>", 2);
  } catch (e) { die(e.message); }
}
