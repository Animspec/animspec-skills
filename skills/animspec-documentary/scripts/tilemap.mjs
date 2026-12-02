#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: build a tile map module and check it against the hardware-ish rules.
// usage: tilemap.mjs <map-module.mjs> <out-dir> [--phase 0] [--scale 3] [--par 8:7]
//   Writes still.png (native 256 x 224 scaled), tiles.png (the unique 16 x 16 tiles), map.json (tile ids per cell) and prints counts:
//   colours used per background palette (at most 15 each), RGB555, unique 8 x 8 tiles (a 4bpp layer holds 1024). Exit 1 on an error.
import fs from "node:fs"; import path from "node:path";
import { buildMap, tileset } from "./tiles-lib.mjs";

const rest = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
if (pos.length < 2) { console.error("usage: tilemap.mjs <map-module.mjs> <out-dir> [--phase 0] [--scale 3] [--par 8:7]"); process.exit(2); }
const mod = await import(path.resolve(pos[0])), spec = mod.spec; if (!spec) { console.error(`${pos[0]} must export spec`); process.exit(2); }
fs.mkdirSync(pos[1], { recursive: true });
const m = buildMap(spec, { phase: Number(flag("phase", 0)) }), [pa, pb] = String(flag("par", "1:1")).split(":").map(Number), K = Number(flag("scale", 3));
fs.writeFileSync(path.join(pos[1], "still.png"), m.stage.toCanvas((K * pa) / pb, K).toBuffer("image/png"));
fs.writeFileSync(path.join(pos[1], "tiles.png"), tileset(m.tiles, spec.palettes, m.T).toCanvas(4).toBuffer("image/png"));
fs.writeFileSync(path.join(pos[1], "map.json"), JSON.stringify({ tile: m.T, cols: m.cols, rows: m.rows, tiles: m.tiles.map((t) => ({ id: t.id, palette: t.pal, pixels: t.px.toString() })), cells: m.ids }, null, 1));
let bad = 0; const say = (s) => console.log(s);
say(`${m.cols}x${m.rows} tiles of ${m.T}px = ${m.cols * m.T}x${m.rows * m.T}; ${m.stats.unique16} unique 16x16 tiles, ${m.stats.unique8} unique 8x8 (limit 1024 per layer)`);
for (const [n, p] of Object.entries(m.stats.palettes)) { const e = p.defined > 15 || !p.rgb555; if (e) bad++; say(`  palette ${n}: ${p.defined} defined, ${p.used} used (max 15), RGB555 ${p.rgb555 ? "ok" : "NO"}${e ? "  ERROR" : ""}`); }
if (m.stats.unique8 > 1024) { bad++; say("ERROR more than 1024 unique 8x8 tiles"); }
say(bad ? `${bad} error(s)` : "ok"); process.exit(bad ? 1 : 0);
