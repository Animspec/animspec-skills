#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// character.mjs build <design.json> <pack-dir>: a character pack from a design.
// character.mjs sheet <pack-dir> <sheet.png>: its model sheet, to look at before anyone uses it.
// Styles: "anime" (modern cel bust) and "anime90" (early-90s cel bust), each in layers per expression: body, eyes
// sheet, mouth sheet; "pixel16" (a 64 x 96 16-bit fighter) and "versus" (a late-90s versus fighter in 168 x 144
// cells: a fighting style, costume pieces with follow-through, arcade timing with hit-stop baked into each sheet,
// a kick, a super with its comic-book effect, and a hit spark), one sprite sheet per move.
import fs from "node:fs"; import { pathToFileURL } from "node:url";
import { die, readJson } from "./lib.mjs";
import { bust } from "./anime.mjs";
import { bust90 } from "./anime90.mjs";
import { MOVES, MOVES_VS2, STYLES, TIMING, frames, framesVs2, palette, paletteVs, sheetPng, spark, superFx } from "./fighter.mjs";
import { modelSheet, readPack, writePack } from "./pack.mjs";

export const EXPRESSIONS = ["neutral", "smile", "surprised", "determined", "sad"];
const short = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "char";
export function buildCharacter(design, dir) {
  const k = short(design.name), parts = {};
  if (design.style === "anime" || design.style === "anime90") {
    for (const e of design.expressions ?? EXPRESSIONS) { const l = (design.style === "anime90" ? bust90 : bust)(design, e), x = e.slice(0, 4); parts[`${k}-${x}-body`] = { canvas: l.body, role: "body", anchor: [0.5, 1], note: e }; parts[`${k}-${x}-eyes`] = { canvas: l.eyes, cols: 3, frames: ["open", "half", "closed"], role: "eyes", anchor: [0.5, 1], note: e }; parts[`${k}-${x}-mouth`] = { canvas: l.mouth, cols: 4, frames: ["closed", "small", "wide", "smile"], fps: 10, role: "mouth", anchor: [0.5, 1], note: e }; }
    return writePack(dir, { kind: "character", name: design.name, style: design.style, design, parts, notes: "A bust in three layers per expression: draw body, eyes, mouth at the same place and size. Blink with eyes frames open-half-closed; talk with mouth play or frames per word." });
  }
  if (design.style === "pixel16") {
    const pal = palette(design); for (const m of Object.keys(MOVES)) parts[`${k}-${m}`] = { canvas: sheetPng(frames(design, m), pal), cols: MOVES[m], fps: m === "walk" ? 10 : m === "idle" ? 6 : 12, role: m, anchor: [0.5, 1] };
    return writePack(dir, { kind: "character", name: design.name, style: "pixel16", design, parts, notes: "64 x 96 cells facing right; flip for left. Feet at the bottom edge: place the anchor on the ground line. Show with pixelMode and smoothing nearest." });
  }
  if (design.style === "versus") {
    if (design.fightStyle && !STYLES[design.fightStyle]) throw new Error(`fightStyle must be ${Object.keys(STYLES).join(", ")}`);
    const pal = paletteVs(design); for (const m of Object.keys(TIMING)) parts[`${k}-${m}`] = { canvas: sheetPng(framesVs2(design, m), pal), cols: MOVES_VS2[m], fps: m === "walk" ? 12 : m === "idle" ? 8 : 20, role: m, anchor: [0.5, 1 - 6 / 96], note: m === "super" ? "play once at 20 fps, with the super effect" : undefined };
    parts[`${k}-superfx`] = { canvas: superFx(design), cols: 8, fps: 20, role: "effect", anchor: [0, 0.5], note: "the super's energy: anchor its left edge at the hands, facing the way the fighter faces" };
    parts[`${k}-spark`] = { canvas: spark(64), cols: 4, fps: 20, role: "effect", anchor: [0.5, 0.5], note: "a hit spark; place it where the blow lands" };
    return writePack(dir, { kind: "character", name: design.name, style: "versus", design, parts, notes: "168 x 144 cells facing right; flip for left. The feet stand 6 units above the cell's bottom edge, which the anchor accounts for. Moves play at 20 fps with hold frames and hit-stop already in the sheet. Show with pixelMode and smoothing nearest." });
  }
  throw new Error(`style must be anime, anime90, pixel16 or versus, not ${design.style}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === "build" && a && b) { const p = buildCharacter(readJson(a), b); console.log(JSON.stringify({ pack: b, parts: Object.keys(p.parts) }, null, 1)); }
    else if (cmd === "sheet" && a && b) { await modelSheet(readPack(a), b); console.log(b); }
    else die("usage: character.mjs build <design.json> <pack-dir> | sheet <pack-dir> <sheet.png>", 2);
  } catch (e) { die(e.message); }
}
