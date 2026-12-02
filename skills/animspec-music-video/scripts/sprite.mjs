#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: build, sheet and check. Run `node sprite.mjs` for usage.
import fs from "node:fs"; import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { buildSprite, loadModule, SIZES, ERAS, isRgb555, dimsOf, renderHi, quantizeCanvas, cleanup, autoPalette, exactScale, drawLoops, DIGITS } from "./sprite-lib.mjs";
import { fileURLToPath } from "node:url";
import { readPack } from "./pack.mjs";
import { die } from "./lib.mjs";

const [cmd, ...rest] = process.argv.slice(2), args = rest.filter((a) => !a.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : (rest[i + 1]?.startsWith("--") || rest[i + 1] === undefined ? true : rest[i + 1]); };
const USAGE = `usage:
  sprite.mjs build <sprite.mjs> <pack-dir> [--bpm 100] [--grid]   draw every loop, write the sheets and pack.json
  sprite.mjs sheet <pack-dir> <out.png> [--scale N] [--par 8:7]    model sheet: every drawing, 1x strip, silhouettes, palette
  sprite.mjs check <pack-dir>                                      pixel rules: palette, seams, ground, strays, timing (exit 1 on errors)
  sprite.mjs hires <sprite.mjs> <out.png> [--loop L --frame N]     the high-resolution drawing of a drawHi sprite, before quantizing
  sprite.mjs quantize <in.png> <out.png> --size 32x48 [--colours 15]  any picture -> palette (median cut, RGB555) -> clusters cleaned
  sprite.mjs candidates <a.mjs> <b.mjs> [c.mjs] <out.png> [--scale 8]  design step: each candidate's first drawing side by side, 1x, silhouettes, and the bundled example's silhouette to compare`;

async function frames(pack, id) {
  const p = pack.parts[id], img = await loadImage(path.join(pack.dir, p.file)), c = createCanvas(p.width, p.height), g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, p.width, p.height).data, n = p.count ?? p.cols, out = [];
  for (let i = 0; i < n; i++) { const w = p.cellWidth, h = p.cellHeight, px = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((y) * p.width + i * w + x) * 4; px.push([d[o], d[o + 1], d[o + 2], d[o + 3]]); } out.push({ w, h, px }); }
  return { img, frames: out, p };
}
const hexOf = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

if (cmd === "build") {
  if (args.length < 2) die(USAGE, 2);
  try {
    const mod = await loadModule(args[0]), bpm = Number(flag("bpm", mod.meta.bpm ?? 100)), { pack, drawn } = buildSprite(mod, args[1], { bpm, grid: !!flag("grid", false) });
    console.log(`${pack.name}: ${dimsOf(mod.meta).w}x${dimsOf(mod.meta).h}, ${mod.meta.palette.colors.length} colours, ${bpm} BPM -> ${args[1]}`);
    for (const [n, d] of Object.entries(drawn)) { const t = d.timing; { const v = 1800 / (bpm * t.fpb), even = Math.abs(v - Math.round(v)) < 1e-6; console.log(`  ${n.padEnd(8)} ${t.beats} beat${t.beats > 1 ? "s" : " "} = ${t.seconds}s  ${String(t.frames).padStart(2)} drawings  ${t.fpb}/beat  ${t.fps} fps  (${+v.toFixed(2)} video frames each at 30 fps${even ? "" : ": uneven holds, see loops-and-timing.md"})${t.hitFrame !== undefined ? `  hit on drawing ${t.hitFrame}` : ""}`); } }
    console.log(`parts: ${Object.keys(pack.parts).join(", ")}   (pixelArt: true)`);
  } catch (e) { die(e.message); }
} else if (cmd === "sheet") {
  if (args.length < 2) die(USAGE, 2);
  const pack = readPack(args[0]), ids = Object.entries(pack.parts).filter(([, p]) => p.role === "loop").map(([id]) => id), SW = pack.design.width ?? pack.design.size, SH = pack.design.height ?? pack.design.size;
  const par = String(flag("par", "1:1")).split(":").map(Number), maxN = Math.max(...ids.map((i) => pack.parts[i].cols));
  let K = Number(flag("scale", 0)) || Math.max(2, Math.min(8, Math.floor(1500 / (maxN * (SW + 2)))));
  if (par[0] !== par[1]) K = exactScale(K, par.join(":"));         // 8:7 needs a whole number of screen pixels: 7 tall, 8 wide
  const kx = (K * par[0]) / par[1], ky = K, cw = SW * kx, ch = SH * ky, cell = cw + 8;
  const W = Math.max(maxN * cell + 20, 760), rowH = ch + 34, H = 40 + ids.length * rowH + (SH + 50) + 70, c = createCanvas(W, H), g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  g.fillStyle = "#2b2838"; g.fillRect(0, 0, W, H); g.font = "bold 15px sans-serif"; g.fillStyle = "#fff"; g.fillText(`${pack.name}  ${SW}x${SH}  ${pack.design.bpm} BPM  shown at ${kx}x${ky} screen px per pixel${par[0] !== par[1] ? ` (pixel aspect ${par.join(":")})` : ""}`, 10, 24);
  let y = 40; const loaded = {};
  for (const id of ids) {
    const f = loaded[id] = await frames(pack, id), t = pack.design.loops[id.split("-").slice(1).join("-")] ?? {};
    g.font = "12px sans-serif"; g.fillStyle = "#cfc8e8"; g.fillText(`${id}: ${f.p.cols} drawings, ${f.p.fps} fps${t.hit !== undefined ? `, hit on drawing ${t.hitFrame}` : ""}`, 10, y + 12);
    for (let i = 0; i < f.p.cols; i++) { const x = 10 + i * cell; g.fillStyle = "#3a3650"; g.fillRect(x, y + 18, cw, ch); g.drawImage(f.img, i * SW, 0, SW, SH, x, y + 18, cw, ch); if (t.hitFrame === i) { g.strokeStyle = "#ffd25a"; g.lineWidth = 2; g.strokeRect(x - 1, y + 17, cw + 2, ch + 2); } g.fillStyle = "#8f89ad"; g.fillText(String(i), x + 2, y + 18 + ch + 12); }
    y += rowH;
  }
  // true size (1x) on a light ground: halos and outlines show up here; silhouettes below
  g.fillStyle = "#e9e4d6"; g.fillRect(0, y, W, SH * 2 + 50); g.fillStyle = "#463f5c"; g.font = "12px sans-serif"; g.fillText("true size (1x) on a light ground, then silhouettes", 10, y + 14);
  const sil = createCanvas(SW, SH), sg = sil.getContext("2d"); let x = 10;
  for (const id of ids) { const f = loaded[id], o = Math.min(f.p.cols, 6); for (let i = 0; i < o; i++) g.drawImage(f.img, i * SW, 0, SW, SH, x + i * (SW + 2), y + 22, SW, SH); x += o * (SW + 2) + 12; }
  x = 10; for (const id of ids) { const f = loaded[id]; for (let i = 0; i < Math.min(f.p.cols, 6); i++) { sg.clearRect(0, 0, SW, SH); sg.drawImage(f.img, i * SW, 0, SW, SH, 0, 0, SW, SH); sg.globalCompositeOperation = "source-in"; sg.fillStyle = "#17141f"; sg.fillRect(0, 0, SW, SH); sg.globalCompositeOperation = "source-over"; g.drawImage(sil, 0, 0, SW, SH, x + i * (SW + 2), y + 26 + SH, SW, SH); } x += Math.min(f.p.cols, 6) * (SW + 2) + 12; }
  y += SH * 2 + 50;
  g.fillStyle = "#2b2838"; g.fillRect(0, y, W, 70); pack.design.palette.forEach((h, i) => { g.fillStyle = h; g.fillRect(10 + i * 66, y + 10, 62, 28); g.fillStyle = "#cfc8e8"; g.font = "10px sans-serif"; g.fillText(`${"123456789ABCDEF"[i]} ${h}`, 10 + i * 66, y + 52); });
  fs.writeFileSync(args[1], c.toBuffer("image/png")); console.log(`wrote ${args[1]}`);
} else if (cmd === "check") {
  if (!args[0]) die(USAGE, 2);
  const pack = readPack(args[0]), errors = [], warns = [], info = [], SW = pack.design.width ?? pack.design.size, SH = pack.design.height ?? pack.design.size, colours = new Set(), era = pack.design.era ? ERAS[pack.design.era] : null, eraName = pack.design.era, lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b, ring = new Set(), light = { v: 0, n: 0 }; let dithered = 0, opaque = 0;
  if (pack.design.era && !era) errors.push(`unknown era "${pack.design.era}"`);
  const shape = [], pearson = (a, b) => { const n = a.length; if (n < 8) return 0; const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let sa = 0, sb = 0, sab = 0; for (let i = 0; i < n; i++) { sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; sab += (a[i] - ma) * (b[i] - mb); } return sa && sb ? sab / Math.sqrt(sa * sb) : 0; };
  // shape analysis of one drawing: share of pixels in strokes only 1 pixel thick (plus its outline), and whether tone follows distance from the edge (pillow shading) or a direction
  const analyse = (f) => {
    const on = (x, y) => x >= 0 && y >= 0 && x < SW && y < SH && f.px[y * SW + x][3] > 0, dist = new Array(SW * SH).fill(Infinity), qu = [];
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (!on(x, y)) { dist[y * SW + x] = 0; qu.push([x, y]); }
    for (let h = 0; h < qu.length; h++) { const [x, y] = qu[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < SW && v < SH && dist[v * SW + u] === Infinity) { dist[v * SW + u] = dist[y * SW + x] + 1; qu.push([u, v]); } } }
    let n = 0, thin = 0; const d = [], l = [], dir = [];
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (on(x, y)) {
      n++; let a = 0, b = 0, c2 = 0, e = 0; while (on(x - a - 1, y)) a++; while (on(x + b + 1, y)) b++; while (on(x, y - c2 - 1)) c2++; while (on(x, y + e + 1)) e++;
      const rh = a + b + 1, rv = c2 + e + 1; if (Math.min(rh, rv) <= 3 && Math.max(rh, rv) >= 5) thin++;
      if (dist[y * SW + x] >= 2 && hexOf(f.px[y * SW + x]) !== pack.design.palette[0]) { d.push(dist[y * SW + x]); l.push(lum(f.px[y * SW + x])); dir.push(-(x / SW + y / SH)); }
    }
    return { n, thin, rEdge: pearson(d, l), rDir: pearson(dir, l) };
  };
  if (!pack.pixelArt) errors.push("pack.json has no pixelArt: true, so a video would smooth the sprite");
  if (era ? (SW % era.tile || SH % era.tile || SW > era.maxSide || SH > era.maxSide) : !(SIZES.includes(SW) && SIZES.includes(SH) || SW === SH)) (era ? errors : warns).push(`size ${SW}x${SH}${era ? ` is not a multiple of ${era.tile} up to ${era.maxSide}` : " is not 16, 32 or 64"}`);
  if (era && !era.objSizes.some(([a, b]) => a === SW && b === SH)) info.push(`size ${SW}x${SH} is not a single hardware OBJ size (8, 16, 32, 64 squares; 16x32; 32x64): a composition of several`);
  for (const [id, p] of Object.entries(pack.parts)) {
    if (p.cellWidth !== SW || p.cellHeight !== SH) { errors.push(`${id}: cell is ${p.cellWidth}x${p.cellHeight}, not ${SW}x${SH}; keep sheets at true pixels`); continue; }
    const { frames: fr } = await frames(pack, id), loopName = id.split("-").slice(1).join("-"), lt = pack.design.loops[loopName];
    const mask = fr.map((f) => f.px.map((q) => q[3] > 0)), bottoms = [], seam = [], diffs = [], edgeAt = new Map(); let dup = 0, strays = 0, edges = 0;
    fr.forEach((f, i) => {
      let any = false, bottom = -1; const side = new Set();
      f.px.forEach((q, k) => { if (q[3] === 0) return; if (q[3] !== 255) errors.push(`${id}[${i}]: semi-transparent pixel (alpha ${q[3]}); sprites are hard-edged`); colours.add(hexOf(q)); any = true; const x = k % SW, y = Math.floor(k / SW); bottom = Math.max(bottom, y); if (x === 0 || y === 0 || x === SW - 1 || y === SH - 1) { edges++; if (!edgeAt.has(i)) edgeAt.set(i, side); if (x === 0) side.add("left"); if (x === SW - 1) side.add("right"); if (y === 0) side.add("top"); if (y === SH - 1) side.add("bottom"); }
        let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < SW && y + dy < SH && f.px[(y + dy) * SW + x + dx][3]) n++; if (!n) strays++; });
      if (!any) errors.push(`${id}[${i}] is empty`); bottoms.push(bottom);
    });
    if (era) fr.forEach((f, i) => {
      if (i === 0) shape.push(analyse(f));
      const at = (x, y) => (x >= 0 && y >= 0 && x < SW && y < SH ? f.px[y * SW + x] : [0, 0, 0, 0]), same = (a, b) => a[3] && b[3] && a.slice(0, 3).join() === b.slice(0, 3).join();
      const rows = Array.from({ length: SH }, () => ({ l: [], r: [] })), cols2 = Array.from({ length: SW }, () => ({ t: [], b: [] })); let mid = 0, cnt = 0;
      for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const q = at(x, y); if (!q[3]) continue; opaque++; cnt++; mid += x;
        const L = at(x - 1, y), R = at(x + 1, y), U = at(x, y - 1), D = at(x, y + 1), same_ = (a, b) => a[3] && b[3] && a.slice(0, 3).join() === b.slice(0, 3).join();
        if (L[3] && R[3] && U[3] && D[3] && same_(L, R) && same_(U, D) && !same_(L, q) && !same_(U, q) && !same_(L, U)) dithered++;       // a checker: both axes alternate with another colour
        if (!L[3] || !R[3] || !U[3] || !D[3]) ring.add(hexOf(q)); }
      const cx = mid / Math.max(1, cnt); if (i === 0 || loopName === "idle") for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const q = at(x, y); if (!q[3] || hexOf(q) === pack.design.palette[0]) continue; const v = lum(q); (x < cx ? rows[y].l : rows[y].r).push(v); (y < SH / 2 ? cols2[x].t : cols2[x].b).push(v); }
      const m = (a) => a.reduce((s2, v) => s2 + v, 0) / a.length;
      for (const r of rows) if (r.l.length && r.r.length) { light.v += m(r.l) - m(r.r); light.n++; }
      if (loopName === "idle") for (const k of cols2) if (k.t.length && k.b.length) { light.v += m(k.t) - m(k.b); light.n++; }
    });
    const d = (a, b) => mask[a].reduce((s, m, k) => s + (m !== mask[b][k] || (m && fr[a].px[k].join() !== fr[b].px[k].join()) ? 1 : 0), 0);
    for (let i = 1; i < fr.length; i++) { const v = d(i - 1, i); diffs.push(v); if (!v) dup++; }
    const seamD = d(fr.length - 1, 0), mean = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0, big = Math.max(0, ...diffs);
    if (fr.length > 1 && seamD > Math.max(big * 1.5, 12)) warns.push(`${id}: loop seam jumps ${seamD} pixels (the biggest step inside the loop is ${big}); the last drawing should lead into the first`);
    if (dup > fr.length / 2) warns.push(`${id}: ${dup} of ${fr.length - 1} drawings repeat the one before; fewer drawings per beat would do`);
    if (strays) warns.push(`${id}: ${strays} stray pixel${strays > 1 ? "s" : ""} with no neighbour (unless it is a spark on purpose, remove it)`);
    if (edges) (pack.design.fit === "box" ? info : warns).push(`${id}: ${edges} drawn pixels touch the canvas edge (${[...edgeAt].map(([i, s]) => `drawing ${i}: ${[...s].join("+")}`).join(", ")}); ${pack.design.fit === "box" ? "meta.fit is \"box\", so that is meant" : "art may be clipped (set meta.fit: \"box\" if the art is meant to fill its box)"}`);
    const lo = Math.min(...bottoms), hi = Math.max(...bottoms);
    if (!/jump|hop|fall|fly|float|dodge/.test(loopName) && hi - lo > 1 && p.role === "loop") warns.push(`${id}: feet move ${hi - lo} rows (${lo}..${hi}); a grounded loop should keep its lowest pixel within 1 row`);
    if (lt) { const sec = fr.length / p.fps; if (Math.abs(sec - lt.beats * 60 / pack.design.bpm) > 0.002) errors.push(`${id}: ${fr.length} drawings at ${p.fps} fps last ${sec.toFixed(3)}s, not ${lt.beats} beats at ${pack.design.bpm} BPM`); if (lt.hitFrame !== undefined && lt.hitFrame >= fr.length) errors.push(`${id}: hit drawing ${lt.hitFrame} is outside the loop`); info.push(`${id}: ${fr.length} drawings, ${lt.beats} beat${lt.beats > 1 ? "s" : ""} (${(fr.length / p.fps).toFixed(3)}s), feet rows ${lo}..${hi}, seam ${seamD}px${lt.hitFrame !== undefined ? `, hit ${lt.hitFrame}` : ""}`); }
  }
  { const bpm = pack.design.bpm; for (const [n, lt] of Object.entries(pack.design.loops)) { const v = 1800 / (bpm * lt.fpb); if (Math.abs(v - Math.round(v)) > 1e-6) warns.push(`${n}: ${+v.toFixed(2)} video frames per drawing at 30 fps (uneven holds); use ${[2, 3, 4, 6, 8, 12].filter((f) => Math.abs(1800 / (bpm * f) - Math.round(1800 / (bpm * f))) < 1e-6).join(" or ") || "another number of"} drawings per beat`); } }
  if (era) {
    const eras = `${eraName}:`, cols = pack.design.palette;
    if (cols.length > era.maxColours) errors.push(`${eras} ${cols.length} palette colours; the limit is ${era.maxColours} plus transparent`);
    const off = [...new Set([...cols, ...colours])].filter((h) => era.snap && !isRgb555(h)); if (off.length) errors.push(`${eras} colours off the RGB555 grid (5 bits a channel): ${off.join(", ")}`);
    if (cols[0] === "#000000") errors.push(`${eras} ink is pure black; use a dark tinted outline colour`);
    if (ring.size < 3) warns.push(`${eras} the outer outline uses ${ring.size} colour${ring.size === 1 ? "" : "s"}; use a coloured, selective outline (selout), not one flat ink`);
    for (const [n, hs] of Object.entries(pack.design.ramps ?? {})) if (hs.length >= 3) { const hue = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 0.06) return null; return (((mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) + 360) % 360; }, a = hue(hs[0]), z = hue(hs.at(-1)); if (a !== null && z !== null) { const dh = Math.abs(((a - z + 540) % 360) - 180); if (dh < era.hueShiftMin) warns.push(`${eras} ramp "${n}" shifts hue only ${dh.toFixed(0)} degrees dark to light; hue-shift the ramp (ramp(base, n, { shift: 28 }))`); } }
    if (opaque && dithered / opaque > era.ditherMax) warns.push(`${eras} ${(100 * dithered / opaque).toFixed(1)}% of pixels sit in a checker pattern; ${eraName} sprites use little or no dithering`);
    if (shape.length) {
      const tn = shape.reduce((a, b) => a + b.n, 0), tt = shape.reduce((a, b) => a + b.thin, 0), re = shape.reduce((a, b) => a + b.rEdge, 0) / shape.length, rd = shape.reduce((a, b) => a + b.rDir, 0) / shape.length;
      if (tt / tn > era.thinMax) warns.push(`${eras} ${(100 * tt / tn).toFixed(0)}% of pixels sit in strokes only 1-3 pixels thick (limbs and props); thicker forms hold shading better`);
      if (Math.abs(re) > era.pillowMax && Math.abs(re) > Math.abs(rd)) warns.push(`${eras} pillow shading: tone follows distance from the edge (r ${re.toFixed(2)}) more than a light direction (r ${rd.toFixed(2)}); shade from the upper left instead`);
      info.push(`${eraName}: thin strokes ${(100 * tt / tn).toFixed(0)}%, tone vs edge distance r ${re.toFixed(2)}, tone vs upper-left direction r ${rd.toFixed(2)}`);
    }
    if (light.n && light.v <= 0) warns.push(`${eras} light seems to come from the lower right (score ${light.v.toFixed(0)}); light the sprite from the upper left`);
    info.push(`${eraName}: ${cols.length}/${era.maxColours} colours, RGB555 ${off.length ? "NO" : "ok"}, outline colours ${ring.size}, dither ${opaque ? (100 * dithered / opaque).toFixed(1) : 0}%, light score ${light.v.toFixed(0)}`);
  }
  if (colours.size > 15) errors.push(`${colours.size} colours in the sheets; the limit is 15 (fewer reads better)`); info.push(`${colours.size} colours used`);
  for (const l of info) console.log("  " + l); for (const w of warns) console.log("WARN  " + w); for (const e of errors) console.log("ERROR " + e);
  console.log(errors.length ? `${errors.length} error(s)` : warns.length ? `ok with ${warns.length} warning(s)` : "ok"); process.exit(errors.length ? 1 : 0);
} else if (cmd === "hires") {
  // sprite.mjs hires <sprite.mjs> <out.png> [--loop idle] [--frame 0] [--bpm 100]: the high-resolution drawing before it is quantized
  if (args.length < 2) die(USAGE, 2);
  const mod = await loadModule(args[0]); if (!mod.drawHi) die("that module draws pixels directly: it has no drawHi");
  const { loopTiming } = await import("./sprite-lib.mjs"), bpm = Number(flag("bpm", mod.meta.bpm ?? 100)), loop = String(flag("loop", Object.keys(mod.loops)[0])), fi = Number(flag("frame", 0)), tm = loopTiming(mod.loops[loop], bpm);
  const col = Object.fromEntries(Object.entries(mod.meta.palette.c).map(([n, d]) => [n, Array.isArray(d) ? d.map((x) => mod.meta.palette.colors["123456789ABCDEF".indexOf(x)]) : mod.meta.palette.colors["123456789ABCDEF".indexOf(d)]]));
  fs.writeFileSync(args[1], renderHi(mod, { loop, frame: fi, frames: tm.frames, t: fi / tm.frames, beat: (fi / tm.frames) * mod.loops[loop].beats, hit: tm.hitFrame, c: mod.meta.palette.c, col, meta: mod.meta }, Number(flag("scale", mod.meta.hires?.scale ?? 12))).toBuffer("image/png")); console.log(`wrote ${args[1]}`);
} else if (cmd === "quantize") {
  // sprite.mjs quantize <in.png> <out.png> --size 32x48 [--colours 15] [--min-cluster 3]: any high-resolution picture to a legal snes-era sprite
  if (args.length < 2) die(USAGE, 2);
  const [W2, H2] = String(flag("size", "32x32")).split("x").map(Number), img = await loadImage(args[0]), cv = createCanvas(img.width, img.height); cv.getContext("2d").drawImage(img, 0, 0);
  const pal = autoPalette([cv], Number(flag("colours", 15))), px = cleanup(quantizeCanvas(cv, W2, H2, pal, { exclude: [] }), { minCluster: Number(flag("min-cluster", 3)) }), o = createCanvas(W2, H2), g = o.getContext("2d");
  px.cells.forEach((r, y) => r.forEach((c, x) => { if (c !== ".") { g.fillStyle = pal.colors["123456789ABCDEF".indexOf(c)]; g.fillRect(x, y, 1, 1); } }));
  fs.writeFileSync(args[1], o.toBuffer("image/png")); console.log(`${W2}x${H2}, ${pal.colors.length} colours (RGB555): ${pal.colors.join(" ")} -> ${args[1]}`);
} else if (cmd === "candidates") {
  // the design step's sheet: each candidate module's first drawing, big and at 1x, its silhouette, and an example's silhouette for contrast
  if (args.length < 3) die(USAGE, 2);
  const files = args.slice(0, -1), out = args.at(-1), K = Number(flag("scale", 8)), mods = [];
  for (const f of files) { const m = await loadModule(f), d = drawLoops(m, m.meta.bpm ?? 100), first = Object.values(d)[0].frames[0]; mods.push({ name: m.meta.name, px: first, colors: m.meta.palette.colors, ...dimsOf(m.meta) }); }
  const ex = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "examples", "mote-snes2.mjs");
  if (fs.existsSync(ex)) { const m = await loadModule(ex); mods.push({ name: "example (do not resemble)", px: drawLoops(m, 100).idle.frames[0], colors: m.meta.palette.colors, ...dimsOf(m.meta), example: true }); }
  const cellW = Math.max(...mods.map((m) => m.w)) * K + 24, maxH = Math.max(...mods.map((m) => m.h)), W = cellW * mods.length + 10, H = maxH * K + maxH + 70, c = createCanvas(W, H), g = c.getContext("2d");
  g.fillStyle = "#2b2838"; g.fillRect(0, 0, W, H); g.fillStyle = "#e9e4d6"; g.fillRect(0, maxH * K + 40, W, H - maxH * K - 40);
  const paint = (m, x0, y0, k, sil) => m.px.cells.forEach((r, y) => r.forEach((d, x) => { if (d !== ".") { g.fillStyle = sil ? "#17141f" : m.colors[DIGITS.indexOf(d)] ?? "#ff00ff"; g.fillRect(x0 + x * k, y0 + y * k, k, k); } }));
  mods.forEach((m, i) => { const x = 10 + i * cellW; g.font = "bold 14px sans-serif"; g.fillStyle = m.example ? "#8f89ad" : "#ffffff"; g.fillText(`${String.fromCharCode(65 + i)}. ${m.name}  ${m.w}x${m.h}`, x, 22); if (!m.example) paint(m, x, 32, K, false); paint(m, x, maxH * K + 50, 1, false); paint(m, x + m.w + 8, maxH * K + 50, 1, true); });
  fs.writeFileSync(out, c.toBuffer("image/png")); console.log(`wrote ${out}: ${mods.filter((m) => !m.example).length} candidates${mods.some((m) => m.example) ? " + the example's silhouette" : ""}`);
} else die(USAGE, 2);
