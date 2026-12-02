import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { sourceLines, segmentsOf, makeFilm, renderCollage, traceShots } from "../packages/kit/src/collage.mjs";
import { parseScript } from "../packages/kit/src/script.mjs";
import { wav, RATE } from "../packages/kit/src/chip.mjs";

const SCRIPT = `title: The Test Light
# One
The lamp was first lit in 1899.[^a]
It burned all night.[^a]
# Two
Nobody came.[^a]

[^a]: "A lighthouse", Example Encyclopedia, 2026. https://example.org/a
`;
const TIMING = { duration: 7, words: [{ t0: 1, t1: 2, text: "The lamp was first lit in 1899." }, { t0: 2.3, t1: 3.2, text: "It burned all night." }, { t0: 4.2, t1: 5.5, text: "Nobody came." }], sections: [{ label: "One", start: 0 }, { label: "Two", start: 3.6 }] };
const LIC = { tower: { licence: "CC BY-SA 2.0", artist: "<a href='x'>Ann Example</a>" }, cliff: { licence: "CC BY-SA 2.0", artist: "Ann Example" }, map: { licence: "Public domain", artist: "<bdi>Survey Office</bdi>" } };

test("collage sources card: facts without links, pictures grouped by artist and licence, the share-alike note", () => {
  const lines = sourceLines(parseScript(SCRIPT), LIC, ["Narration: synthetic voice"]);
  assert.ok(lines.some((l) => l.startsWith("Facts:") && l.includes("Example Encyclopedia") && !l.includes("http")), lines.join("\n"));
  assert.ok(lines.includes("Pictures: Ann Example, CC BY-SA 2.0 (2 pictures), traced and adapted"));
  assert.ok(lines.includes("Pictures: Survey Office, Public domain")); assert.ok(lines.includes("Narration: synthetic voice"));
  assert.equal(lines.at(-1), "Shots traced from CC BY-SA pictures are shared under the same licence");
  assert.ok(!sourceLines(parseScript(SCRIPT), { map: LIC.map }).some((l) => /BY-SA/.test(l)));
});

test("collage segments: title, one per sentence, a chapter card in the gap, sources at the end; one shot per sentence", () => {
  const s = segmentsOf(TIMING, [{ card: ["A"] }, { card: ["B"] }, { card: ["C"] }]);
  assert.deepEqual(s.map((x) => x.kind ?? `shot${x.shot}`), ["title", "shot0", "shot1", "chapter", "shot2", "sources"]);
  assert.equal(s[3].a, 3.6); assert.equal(s[4].a, 4.2); s.forEach((x, i) => i && assert.equal(x.a, s[i - 1].b)); assert.equal(s.at(-1).b, 7);
  assert.throws(() => segmentsOf(TIMING, [{ card: ["A"] }]), /one shot per sentence/);
});

test("collage typewriter: a centred line keeps its left edge while it types", async () => {
  const film = await makeFilm({ script: parseScript(SCRIPT), timing: TIMING, shots: { shots: [{ card: ["A CENTRED LINE THAT TYPES OUT"] }, { card: ["B"] }, { card: ["C"] }], fog: false }, draft: true });
  const left = async (time) => { const c = await film.frameAt(time), g = c.getContext("2d"), d = g.getImageData(0, 0, film.W, film.H).data; let m = film.W;
    for (let y = Math.round(film.H * 0.42); y < Math.round(film.H * 0.58); y++) for (let x = 0; x < film.W; x++) { const i = (y * film.W + x) * 4; if (d[i] > 150 && d[i + 1] > 150) { m = Math.min(m, x); break; } } return m; };
  const a = await left(1.5), b = await left(1.9); assert.ok(a < film.W / 2, `text found at ${a}`); assert.ok(Math.abs(a - b) <= 1, `left edge ${a} then ${b}`);
});

test("collage render: traces the pictures, renders a draft with the voice, passes the flash check", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "collage-")), at = (f) => path.join(d, f); fs.mkdirSync(at("img"));
  const c = createCanvas(480, 320), g = c.getContext("2d"); g.fillStyle = "#e8e4da"; g.fillRect(0, 0, 480, 320); g.fillStyle = "#1a2030"; g.fillRect(200, 60, 80, 260); g.fillStyle = "#6a7488"; g.fillRect(0, 240, 480, 80);
  fs.writeFileSync(at("img/tower.png"), c.toBuffer("image/png")); fs.writeFileSync(at("img/licences.json"), JSON.stringify({ tower: LIC.tower }));
  fs.writeFileSync(at("script.md"), SCRIPT); fs.writeFileSync(at("timing.json"), JSON.stringify(TIMING));
  const v = new Float32Array(RATE * 7); for (let i = 0; i < v.length; i++) v[i] = 0.2 * Math.sin((2 * Math.PI * 180 * i) / RATE); fs.writeFileSync(at("voice.wav"), wav(v));
  fs.writeFileSync(at("shots.json"), JSON.stringify({ kicker: "A TEST", licences: "img/licences.json", shots: [{ trace: "tower", draw: 0.8, zoom: [1, 1.05] }, { trace: "tower", mood: "fog", lamp: { at: [0.5, 0.3] } }, { card: [{ text: "NOBODY CAME.", accent: true }], behind: { trace: "tower" } }] }));
  const made = await traceShots(at("shots.json"), { img: "img", width: 480 }); assert.deepEqual(made.map((m) => m.trace).sort(), ["tower", "tower-fog"]);
  const r = await renderCollage({ scriptFile: at("script.md"), timingFile: at("timing.json"), shotsFile: at("shots.json"), voice: at("voice.wav"), out: at("ep.mp4"), draft: true });
  assert.equal(r.pass, true, JSON.stringify(r.hits)); assert.equal(r.frames, 210); assert.ok(fs.existsSync(at("ep.mp4"))); assert.equal(r.segments, 6);
  assert.ok(r.credits.includes("Pictures: Ann Example, CC BY-SA 2.0, traced and adapted")); assert.ok(Number.isFinite(r.loudness?.lufs));
  await assert.rejects(renderCollage({ scriptFile: at("script.md"), timingFile: at("timing.json"), shotsFile: at("shots.json"), voice: at("voice.wav"), out: at("final.mp4") }), /no creative direction/);
  fs.rmSync(at("trace/tower-fog.mjs")); await assert.rejects(renderCollage({ scriptFile: at("script.md"), timingFile: at("timing.json"), shotsFile: at("shots.json"), voice: at("voice.wav"), out: at("x.mp4"), draft: true }), /run collage.mjs traces first/);
});
