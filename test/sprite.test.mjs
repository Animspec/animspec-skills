import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { palette, ramp, snap555, isRgb555, eraProblems, loopTiming, quantizeCanvas, cleanup, DIGITS } from "../packages/kit/src/sprite-lib.mjs";
import { Pixels } from "../packages/kit/src/pixels.mjs";
import { buildMap, Stage, rng } from "../packages/kit/src/tiles-lib.mjs";

test("palette snaps to RGB555, stays at most 15 colours, and eraProblems flags the hardware breaks", () => {
  const p = palette({ ink: "#1a1024", cloak: ramp("#3f9c93", 4, { shift: 34, spread: 0.12 }), glow: "#f0a830" }, { era: "snes" });
  assert.ok(p.colors.length <= 15 && p.colors.every(isRgb555));
  assert.equal(snap555("#1a1024"), p.colors[0]);
  const bad = { palette: palette({ ink: "#000000", a: "#ff0000" }), size: [30, 32], era: "snes" };
  const problems = eraProblems(bad);
  assert.ok(problems.some((x) => /ink|#000000/i.test(x)));
  assert.ok(problems.some((x) => /multiple of 8|30/.test(x)));
});

test("loopTiming at 100 BPM and 3 drawings a beat is even at 30 fps", () => {
  const t = loopTiming({ beats: 2, fpb: 3, hit: 1 }, 100);
  assert.equal(t.frames, 6); assert.equal(t.fps, 5); assert.equal(t.hitFrame, 3);
  assert.equal((30 / t.fps) % 1, 0); // 6 video frames a drawing
  assert.throws(() => loopTiming({ beats: 2, fpb: 3, hit: 0.5 }, 100)); // 0.5 is between drawings
});

test("quantizeCanvas maps a cell to the nearest palette colour and cleanup fills a one-pixel hole", () => {
  const pal = palette({ ink: "#1a1024", mid: "#3f9c93", light: "#7cc4b0" }, { era: "snes" });
  const cv = createCanvas(16, 16), g = cv.getContext("2d"); g.fillStyle = pal.colors[1]; g.fillRect(0, 0, 16, 16);
  const px = quantizeCanvas(cv, 2, 2, pal, { exclude: [] });
  assert.equal(px.toString(), "22/22");
  const hole = new Pixels(3, 3); hole.rect(0, 0, 3, 3, "2"); hole.set(1, 1, ".");
  cleanup(hole, { minCluster: 3 });
  assert.equal(hole.cells[1][1], "2");
});

test("buildMap quantizes opaque tiles onto a 15-colour RGB555 palette and reuses equal tiles", () => {
  const palettes = { nature: palette({ ink: "#1a1024", grass: ramp("#5e9c4a", 4, { shift: 28, spread: 0.13 }) }, { era: "snes" }) };
  const spec = {
    tile: 16, scale: 4, seed: 1, variants: 1, palettes,
    map: ["gg", "gg"],
    legend: { g: { pal: "nature", draw: (g, c) => { g.fillStyle = c.col.grass[2]; g.fillRect(0, 0, 16, 16); } } },
  };
  const m = buildMap(spec);
  assert.equal(m.cols * m.T, 32); assert.equal(m.rows * m.T, 32);
  assert.equal(m.stats.unique16, 1);
  assert.equal(m.stats.palettes.nature.defined, palettes.nature.colors.length);
  assert.ok(m.stats.palettes.nature.used >= 1 && m.stats.palettes.nature.rgb555);
  assert.ok(m.stage instanceof Stage && m.stage.w === 32);
  const a = rng(7), b = rng(7); assert.equal(a(), b());
});

// ---- issues #15, #17, #18, #19, #20 ----
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { parScale, exactScale, scaleCanvas, buildSprite, loadModule } from "../packages/kit/src/sprite-lib.mjs";
import { writePack, readPack } from "../packages/kit/src/pack.mjs";
import { hitSwap, flashPixels, sparks, ring, twinkle, dust, flashBudget, FX_MAX_RADIUS } from "../packages/kit/src/fx.mjs";
const tmpdir = () => fs.mkdtempSync(path.join(os.tmpdir(), "sprtest-"));
const SKILL = path.resolve("skills/animspec-pixel-sprite");

test("writePack writes pixelArt when asked, and a sprite build has it without patching (#15)", () => {
  const d = tmpdir(), cv = createCanvas(8, 8);
  assert.equal(writePack(d, { kind: "x", name: "a", style: "s", design: {}, parts: { a: { canvas: cv, role: "cutout" } }, pixelArt: true }).pixelArt, true);
  assert.equal(readPack(d).pixelArt, true);
  const e = tmpdir(); writePack(e, { kind: "x", name: "a", style: "s", design: {}, parts: { a: { canvas: cv, role: "cutout" } } });
  assert.equal("pixelArt" in JSON.parse(fs.readFileSync(path.join(e, "pack.json"), "utf8")), false);
});

test("8:7 scales: exact only at multiples of 7; a fraction is drawn with even columns (#18)", () => {
  assert.deepEqual([parScale(7, "8:7").kx, parScale(7, "8:7").exact, parScale(3, "8:7").exact, parScale(3, "1:1").exact], [8, true, false, true]);
  assert.deepEqual([exactScale(3, "8:7"), exactScale(10, "8:7"), exactScale(4, "1:1")], [7, 7, 4]);
  // 1-pixel white/black stripes at 3.43 x 3: every white column is 2-3 solid screen pixels with at most one blended pixel at each edge
  const src = createCanvas(14, 1), g = src.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 14, 1); for (let x = 0; x < 14; x += 2) { g.fillStyle = "#fff"; g.fillRect(x, 0, 1, 1); }
  const out = scaleCanvas(src, 24 / 7, 3), d = out.getContext("2d").getImageData(0, 1, out.width, 1).data, row = [...Array(out.width)].map((_, x) => (d[x * 4] > 220 ? "#" : d[x * 4] > 35 ? "+" : ".")).join("");
  assert.equal(out.width, 48); assert.ok(!/\+\+/.test(row), row); assert.ok(row.match(/#+/g).every((r) => r.length >= 2 && r.length <= 4), row);
});

test("fx helpers stay in the given colours, refuse a white flash, and cap their size (#20)", () => {
  const pal = palette({ ink: "#1a1024", body: ramp("#c25ab0", 3), cream: "#f4f0dc", white: "#ffffff" }, { era: "snes" });
  assert.throws(() => hitSwap(pal, "white"), /near white/);
  const sw = hitSwap(pal, "cream", { as: "digit" }); assert.equal(sw(pal.c.ink), undefined); assert.equal(sw(pal.c.body[1]), pal.c.cream);
  const px = new Pixels(8, 8).rect(2, 2, 4, 4, pal.c.body[0]).set(1, 1, pal.c.ink); flashPixels(px, pal, "cream");
  assert.equal(px.cells[3][3], pal.c.cream); assert.equal(px.cells[1][1], pal.c.ink);
  const big = new Pixels(64, 64), seen = new Set(); sparks(big, { cx: 32, cy: 32, t: 1, r0: 3, r1: 99, colours: ["1", "2"], core: "3" }); ring(big, 32, 32, 99, "4"); twinkle(big, 10, 10, 9, "5"); dust(big, { x: 32, y: 60, beat: 1, colours: ["6", "7", "8"] });
  big.cells.forEach((r, y) => r.forEach((c, x) => { if (c !== ".") { seen.add(c); if (["1", "2", "4"].includes(c)) assert.ok(Math.hypot(x - 32, y - 32) <= FX_MAX_RADIUS + 2.5); } }));
  assert.ok([...seen].every((c) => "1245678".includes(c)));
  assert.deepEqual(flashBudget([0, 0.6, 1.2]), { perSecond: 2, ok: true }); assert.equal(flashBudget([0, 0.3, 0.6, 0.9]).ok, false);
});

test("Stage.view is a whole-pixel window clamped to the map, and the wide map counts tiles over the whole map (#19)", async () => {
  const st = new Stage(40, 20); st.set(30, 5, "#ff0000"); const v = st.view(25.4, -3, 10, 10);
  assert.deepEqual([v.x, v.y, v.w, v.h, v.get(5, 5)], [25, 0, 10, 10, "#ff0000"]); assert.equal(st.view(99, 0, 10, 10).x, 30); assert.throws(() => st.view(0, 0, 50, 10));
  const { spec } = await import(path.join(SKILL, "examples/rpg-wide.mjs")), m = buildMap(spec);
  assert.deepEqual([m.cols, m.rows, m.stats.screens], [32, 14, 2]); assert.ok(m.stats.unique8 <= 1024, `${m.stats.unique8} unique 8x8`);
});

test("the 16x24 overworld Mote is its own drawing and passes check, with edge pixels as info under fit box (#17)", async () => {
  const d = tmpdir(), mod = await loadModule(path.join(SKILL, "examples/mote-rpg.mjs"));
  assert.equal(mod.drawHi, undefined); const { pack } = buildSprite(mod, d, { bpm: 100 }); assert.equal(pack.design.fit, "box");
  const outp = execFileSync("node", [path.resolve("packages/kit/src/sprite.mjs"), "check", d], { encoding: "utf8" });
  assert.match(outp, /meta\.fit is "box"/); assert.doesNotMatch(outp, /WARN .*canvas edge/); assert.match(outp.trim().split("\n").at(-1), /^ok/);
});

// ---- any genre from blank: font digits, Stage line/panel/draw, mode7, scene.mjs ----
import { mode7 } from "../packages/kit/src/tiles-lib.mjs";
import { renderScene, beatFrame } from "../packages/kit/src/scene.mjs";
import { GLYPHS } from "../packages/kit/src/font.mjs";

test("the font has digits and HUD marks; Stage draws lines, panels and layers", () => {
  for (const ch of "0123456789/+") assert.ok(GLYPHS[ch], ch);
  const st = new Stage(40, 20); assert.ok(st.text("LV 4/9", 1, 1, "#ffffff") > 30);
  st.line(0, 0, 9, 9, "#ff0000"); assert.equal(st.get(5, 5), "#ff0000");
  const pn = new Stage(30, 20).panel(10, 5, 12, 10, { ink: "#000000", frame: "#444444", lit: "#888888", fill: "#222222" });
  assert.deepEqual([pn.d[(5 * 30 + 10) * 4 + 3], pn.d[(5 * 30 + 11) * 4 + 3], pn.get(12, 7), pn.get(15, 10), pn.get(11, 9)], [0, 255, "#888888", "#222222", "#444444"]);
  const sky = new Stage(8, 4).rect(0, 0, 8, 4, "#0000ff"), tree = new Stage(8, 4).set(3, 2, "#00ff00"), out = new Stage(20, 4).draw(sky, 0, 0, { wrap: "x" }).draw(tree, -2, 0, { wrap: "x" });
  assert.deepEqual([out.get(19, 0), out.get(1, 2), out.get(9, 2), out.get(2, 2)], ["#0000ff", "#00ff00", "#00ff00", "#0000ff"]);
});

test("mode7 fills the rows below the horizon from the map in perspective", () => {
  const map = new Stage(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) map.set(x, y, (x + y) % 2 ? "#111111" : "#eeeeee");
  const d = new Stage(64, 48); mode7(d, map, { x: 16, y: 16, horizon: 20, height: 10 });
  assert.equal(d.d[(10 * 64 + 5) * 4 + 3], 0); assert.equal(d.d[(40 * 64 + 5) * 4 + 3], 255);
  const colours = new Set(); for (let y = 21; y < 48; y++) for (let x = 0; x < 64; x++) colours.add(d.get(x, y)); assert.deepEqual([...colours].sort(), ["#111111", "#eeeeee"]);
});

test("scene.mjs renders a scene module to a flash-checked MP4 on the beat clock", async () => {
  assert.equal(beatFrame(1, 100, 30), 18);
  const d = tmpdir(), scene = { bpm: 120, beats: 2, fps: 10, w: 64, h: 56, frame: (f, b) => new Stage(64, 56).rect(0, 0, 64, 56, "#202040").rect(8 + Math.round(b * 10), 20, 8, 8, "#f0c040") };
  const r = await renderScene(scene, path.join(d, "t"), { size: [320, 240], stills: [1] });
  assert.equal(r.pass, true); assert.ok(fs.existsSync(path.join(d, "t.mp4"))); assert.ok(fs.existsSync(path.join(d, "t-beat1.png"))); assert.equal(r.frames ?? 10, 10);
  await assert.rejects(renderScene({ ...scene, frame: () => new Stage(10, 10) }, path.join(d, "u"), { size: [320, 240] }), /not 64x56/);
});
