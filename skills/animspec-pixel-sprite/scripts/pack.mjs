// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Asset packs: a folder of PNGs plus pack.json, made by the character and background skills and used by the
// video skills. Every part is an image (often a sprite sheet) with a digest, a size and an anchor.
import fs from "node:fs"; import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { sha256 } from "./lib.mjs";

export const ID = /^[a-z][a-z0-9-]{0,15}$/;
/** Write a pack. parts: { id: { canvas, cols?, rows?, count?, fps?, frames?: [names], anchor?: [x, y] in 0..1, role, note } }.
 *  A sheet is a grid of cols x rows cells read row by row; count is how many cells are used (default all).
 *  pixelArt: true marks true-pixel art, so partLayer scales it with smoothing "nearest". */
export function writePack(dir, { kind, name, style, design, parts, notes = "", pixelArt = false }) {
  fs.mkdirSync(dir, { recursive: true }); const out = {};
  for (const [id, p] of Object.entries(parts)) {
    if (!ID.test(id)) throw new Error(`part id "${id}": lowercase letters, digits and -, starting with a letter, at most 16`);
    const file = `${id}.png`, cols = p.cols ?? 1, rows = p.rows ?? 1; fs.writeFileSync(path.join(dir, file), p.canvas.toBuffer("image/png"));
    out[id] = { file, sha256: sha256(path.join(dir, file)), width: p.canvas.width, height: p.canvas.height, cols, ...(rows > 1 ? { rows } : {}), ...(p.count && p.count !== cols * rows ? { count: p.count } : {}), cellWidth: p.canvas.width / cols, cellHeight: p.canvas.height / rows, ...(p.frames ? { frames: p.frames } : {}), ...(p.fps !== undefined ? { fps: p.fps } : {}), anchor: p.anchor ?? [0.5, 1], role: p.role, ...(p.note ? { note: p.note } : {}) };
  }
  const pack = { format: "animspec-pack/1", kind, name, ...(pixelArt ? { pixelArt: true } : {}), style, design, notes, parts: out };
  fs.writeFileSync(path.join(dir, "pack.json"), JSON.stringify(pack, null, 1) + "\n"); return pack;
}
/** Read and check a pack: every file present, unchanged and the size it says. */
export function readPack(dir) {
  const pack = JSON.parse(fs.readFileSync(path.join(dir, "pack.json"), "utf8")), problems = [];
  if (pack.format !== "animspec-pack/1") problems.push(`unknown format ${pack.format}`);
  for (const [id, p] of Object.entries(pack.parts ?? {})) { const f = path.join(dir, p.file); if (!ID.test(id)) problems.push(`bad id ${id}`); if (!fs.existsSync(f)) problems.push(`${id}: ${p.file} missing`); else if (sha256(f) !== p.sha256) problems.push(`${id}: ${p.file} changed since the pack was made`); if (p.width % p.cols) problems.push(`${id}: width ${p.width} is not ${p.cols} equal cells`); if (p.height % (p.rows ?? 1)) problems.push(`${id}: height ${p.height} is not ${p.rows} equal rows`); }
  if (problems.length) throw new Error(`pack ${dir}:\n- ${problems.join("\n- ")}`);
  return { ...pack, dir };
}
/** The spec's assets entries for some parts, and a copy of their files into a project's assets folder. */
export function useParts(pack, ids, assetsDir) {
  const assets = {}; for (const id of ids) { const p = pack.parts[id]; if (!p) throw new Error(`pack ${pack.name} has no part ${id}`); assets[id] = { sha256: p.sha256, width: p.width, height: p.height }; if (assetsDir) { fs.mkdirSync(assetsDir, { recursive: true }); fs.copyFileSync(path.join(pack.dir, p.file), path.join(assetsDir, p.file)); } }
  return assets;
}
/** An image layer showing one part: its anchor at (x, y), `height` as a fraction of the frame height. frame picks
 *  a cell of a sheet (held); play: true runs the sheet at its fps. dims: the output frame size. flip: "x" (or true),
 *  "y" or "xy" mirrors the image about its centre (for y, see placeOnGround to keep it on the floor). */
export function partLayer(pack, id, { x = 0.5, y = 0.9, height = 0.5, frame, play = false, flip, dims = { width: 1920, height: 1080 }, ...extra } = {}) {
  const p = pack.parts[id], sw = p.cellWidth, sh = p.cellHeight, contain = Math.min(dims.width / sw, dims.height / sh), k = (height * dims.height) / (sh * contain);
  const [ax, ay] = p.anchor, w = (sw * contain * k) / dims.width, h = (height * dims.height) / dims.height, cell = frame === undefined ? 0 : typeof frame === "number" ? frame : p.frames.indexOf(frame);
  if (cell < 0) throw new Error(`${id} has no frame ${frame}: ${p.frames?.join(", ")}`);
  return { type: "image", asset: id, fit: "contain", scale: +k.toFixed(6), anchor: "center", x: +(x + (0.5 - ax) * w).toFixed(6), y: +(y + (0.5 - ay) * h).toFixed(6), drive: "none", smoothing: pack.pixelArt ? "nearest" : "smooth", ...(p.cols > 1 || p.rows > 1 ? { sheetCols: p.cols, sheetRows: p.rows ?? 1, ...(p.count ? { frames: p.count } : {}), fps: play ? p.fps ?? 8 : 0, frameStart: cell } : {}), ...(flip && flip !== "none" ? { flip: flip === true ? "x" : flip } : {}), ...extra };
}
/** A model sheet: every part's every cell, labelled, on a neutral ground. */
export async function modelSheet(pack, out, { thumb = 160, ground = "#f2efe8" } = {}) {
  // a light ground with a checkerboard behind every cell: thin dark ink stays visible, and so do a cutout's edges
  const { loadImage } = await import("@napi-rs/canvas"), cells = [];
  for (const [id, p] of Object.entries(pack.parts)) { const img = await loadImage(path.join(pack.dir, p.file)); for (let i = 0; i < (p.count ?? p.cols * (p.rows ?? 1)); i++) cells.push({ img, i, p, label: `${id}${p.frames ? ` ${p.frames[i]}` : p.cols > 1 ? ` ${i}` : ""}` }); }
  const lum = (hx) => [1, 3, 5].reduce((a, i, k) => a + parseInt(hx.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0), dark = lum(ground) < 128, check = dark ? ["#3a3a44", "#45454f"] : ["#ffffff", "#dcd8d0"];
  const cols = 8, c = createCanvas(cols * (thumb + 10) + 10, Math.ceil(cells.length / cols) * (thumb + 30) + 10), g = c.getContext("2d"); g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height); g.font = "12px sans-serif";
  cells.forEach(({ img, i, p, label }, k) => { const x = 10 + (k % cols) * (thumb + 10), y = 10 + Math.floor(k / cols) * (thumb + 30), s = Math.min(thumb / p.cellWidth, thumb / p.cellHeight), w = p.cellWidth * s, h = p.cellHeight * s, x1 = x + (thumb - w) / 2;
    for (let cy = 0; cy < h; cy += 10) for (let cx = 0; cx < w; cx += 10) { g.fillStyle = check[((cx + cy) / 10) % 2]; g.fillRect(x1 + cx, y + cy, Math.min(10, w - cx), Math.min(10, h - cy)); }
    g.imageSmoothingEnabled = !pack.pixelArt; g.drawImage(img, (i % p.cols) * p.cellWidth, Math.floor(i / p.cols) * p.cellHeight, p.cellWidth, p.cellHeight, x1, y, w, h); g.fillStyle = dark ? "#ffffff" : "#1c1a20"; g.fillText(label, x, y + thumb + 16); });
  fs.writeFileSync(out, c.toBuffer("image/png"));
}
