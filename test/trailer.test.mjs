import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { CONSOLES, applyPalette, bigText, shotsOf, makeTrailer, renderTrailer } from "../packages/kit/src/trailer.mjs";
import { Stage } from "../packages/kit/src/tiles-lib.mjs";

const EX = path.resolve("skills/animspec-game-trailer/examples");
test("trailer palettes: Game Boy has four greens, Genesis 3 bits a channel, SNES 5, DOS the 16 EGA colours", () => {
  const st = new Stage(64, 1); for (let x = 0; x < 64; x++) st.set(x, 0, "#" + [x * 4, 255 - x * 4, (x * 37) % 256].map((v) => v.toString(16).padStart(2, "0")).join(""));
  const cols = (rule) => { const s = st.clone(); applyPalette(s, rule); return new Set(Array.from({ length: 64 }, (_, x) => s.get(x, 0))); };
  assert.ok([...cols("dmg")].every((c) => ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"].includes(c)));
  const L9 = new Set(Array.from({ length: 8 }, (_, k) => Math.round((k * 255) / 7))); for (const c of cols("rgb9")) for (const i of [1, 3, 5]) assert.ok(L9.has(parseInt(c.slice(i, i + 2), 16)), c);
  assert.ok(cols("ega").size <= 16); assert.ok(cols("rgb15").size > cols("rgb9").size - 1);
  assert.deepEqual(Object.keys(CONSOLES), ["gameboy", "genesis", "snes", "dos"]);
});

test("trailer timing: shots tile the beats; big text is centred; existing games are refused", async () => {
  const { shots, beats } = shotsOf({ shots: [{ logo: "A", beats: 4 }, { card: ["B"], beats: 2 }] }); assert.equal(beats, 6); assert.deepEqual(shots.map((s) => [s.a, s.b]), [[0, 4], [4, 6]]);
  const st = new Stage(100, 20), w = bigText(st, "AB", 50, 2, 2, "#ffffff"); assert.equal(w, 22); let minX = 100, maxX = 0; for (let x = 0; x < 100; x++) for (let y = 0; y < 20; y++) if (st.get(x, y) === "#ffffff") { minX = Math.min(minX, x); maxX = Math.max(maxX, x); } assert.ok(Math.abs((minX + maxX) / 2 - 50) <= 2);
  await assert.rejects(makeTrailer({ title: "SUPER MARIO RUN", shots: [{ logo: "X", beats: 4 }] }), /original games only/);
  assert.throws(() => shotsOf({ shots: [{ logo: "X" }] }), /beats > 0/);
});

test("trailer render: the example as a Game Boy draft, on the beat, flash-checked, loudness finished; finals need a direction", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "trailer-")), cfg = JSON.parse(fs.readFileSync(path.join(EX, "trailer.json"), "utf8"));
  cfg.console = "gameboy"; cfg.shots = cfg.shots.slice(0, 2).concat([{ press: "PRESS START", beats: 4 }]); cfg.shots[1].view = [48, 72]; cfg.shots[1].beats = 4; cfg.shots[0].beats = 4;
  const f = path.join(EX, "t-test.json"); fs.writeFileSync(f, JSON.stringify(cfg));
  try {
    const r = await renderTrailer(f, path.join(d, "gb.mp4"), { draft: true, stills: [1.5] });
    assert.equal(r.pass, true); assert.equal(r.frames, 180); assert.equal(r.seconds, 6); assert.deepEqual(r.scale, { kx: 3, ky: 3 }); assert.ok(Math.abs(r.loudness.lufs + 14) < 1.5, JSON.stringify(r.loudness));
    assert.ok(fs.existsSync(path.join(d, "gb-beat1.5.png")));
    await assert.rejects(renderTrailer(f, path.join(d, "final.mp4")), /no creative direction/);
  } finally { fs.rmSync(f, { force: true }); }
});
