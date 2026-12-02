#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// look.mjs <looks.json> <sheet.png>: still frames of each proposed direction, side by side. No video, no song needed.
// Images: a spec's "assets" load from "assetsDir" (<id>.png), checked by sha256 as the renderer does.
// { "width": 1280, "height": 720, "seed": 7, "directions": [ { "name": "...", "stills": [ { "label": "...", "frame": 40, "text": "", "level": 0.7, "spec": { "layers": [...] } } ] } ] }
import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { drawSpec, validateAnimSpec } from "animspec";
import { die, readJson, sha256 } from "./lib.mjs";
const [file, out] = process.argv.slice(2);
if (!file || !out) die("usage: look.mjs <looks.json> <sheet.png>", 2);
try {
  const { width: W = 1280, height: H = 720, seed = 7, assetsDir = ".", directions } = readJson(file), problems = [];
  if (!Array.isArray(directions) || !directions.length) die("no directions");
  if (new Set(directions.map((d) => d.name)).size !== directions.length) die("direction names must differ");
  const cols = Math.max(...directions.map((d) => d.stills.length)), k = 400 / W, w = 400, h = Math.round(H * k), sheet = createCanvas(cols * (w + 10) + 10, directions.length * (h + 62) + 10), g = sheet.getContext("2d");
  g.fillStyle = "#3a3a3a"; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = "#fff";
  for (const [r, d] of directions.entries()) {
    const y = 10 + r * (h + 62);
    g.font = "bold 20px sans-serif"; g.fillText(`${String.fromCharCode(65 + r)}. ${d.name}`, 10, y + 18);
    for (const [c, s] of d.stills.entries()) {
      const v = validateAnimSpec(s.spec), at = `${d.name} / ${s.label}`;
      if (!v.valid || v.errors.length || v.dropped.length) { problems.push(`${at}: ${[...v.errors, ...v.dropped.map((x) => JSON.stringify(x))].join("; ") || "invalid"}`); continue; }
      (s.spec.layers ?? []).forEach((l, i) => { for (const [key, val] of Object.entries(l)) if (key !== "bind" && JSON.stringify(v.spec.layers[i]?.[key]) !== JSON.stringify(val)) problems.push(`${at}: ${l.type}.${key} ${JSON.stringify(val)} becomes ${JSON.stringify(v.spec.layers[i]?.[key])}`); });
      const assets = {};
      for (const [id, a] of Object.entries(v.spec.assets ?? {})) { const f = path.resolve(path.dirname(file), assetsDir, `${id}.png`); if (!fs.existsSync(f) || sha256(f) !== a.sha256) problems.push(`${at}: ${id}.png is missing or not the declared file`); else assets[id] = await loadImage(f); }
      const L = s.level ?? 0.6, n = s.frame ?? 60, values = Float64Array.from({ length: 64 }, (_, i) => Math.max(0, Math.min(1, L * (1.15 - i / 90) * (0.65 + 0.35 * Math.sin(i * 1.7 + n))))), canvas = createCanvas(W, H);
      // A stand-in signal: it shows the look, not the song.
      drawSpec(canvas.getContext("2d"), { width: W, height: H }, { index: n, t: n / 30, values, spectrum: values, amplitude: L, energy: L, beat: L, ...(s.text ? { labels: [s.text] } : {}) }, v.spec, { reducedFlicker: true, creative: true, seed, assets, ...(s.text ? { text: s.text } : {}), onLayerError: (t, e) => problems.push(`${at}: ${t} ${e}`) });
      g.drawImage(canvas, 10 + c * (w + 10), y + 26, w, h); g.font = "15px sans-serif"; g.fillText(s.label, 10 + c * (w + 10), y + h + 44);
    }
  }
  if (problems.length) die(`look not drawable:\n- ${problems.join("\n- ")}`);
  fs.writeFileSync(out, await sheet.encode("png")); console.log(out);
} catch (e) { die(e.message); }
