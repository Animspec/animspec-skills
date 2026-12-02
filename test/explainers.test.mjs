import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { parseCSV, dataOf, fmt, validate as vCharts } from "../packages/kit/src/charts.mjs";
import { compile, ncube, sortSteps, pendulumAt, niceStep, validate as vMath } from "../packages/kit/src/mathviz.mjs";
import { validate as vLessons } from "../packages/kit/src/lessons.mjs";
import { parseScript, toDialogue } from "../packages/kit/src/script.mjs";
import { renderCollage, THEMES } from "../packages/kit/src/collage.mjs";

const script = { sources: { w: { text: '"A table", Example Office, 2026. https://example.org' } } };
test("charts: CSV with quotes, numbers as the data has them, and every number needs a source", () => {
  assert.deepEqual(parseCSV('name,value\n"Smith, J",3\r\n"say ""hi""",4.5\n'), [{ name: "Smith, J", value: "3" }, { name: 'say "hi"', value: "4.5" }]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "chart-")); fs.writeFileSync(path.join(d, "x.csv"), "year,tonnes\n2019,\"1,200\"\n2020,950\n");
  assert.deepEqual(dataOf({ data: "x.csv" }, d), [{ label: "2019", value: 1200 }, { label: "2020", value: 950 }]);
  assert.equal(fmt(8000000000), "8,000,000,000"); assert.equal(fmt(-12.5, { decimals: 1, unit: "%" }), "−12.5%"); assert.equal(fmt(3, { prefix: "$", unit: "bn" }), "$3 bn");
  assert.throws(() => vCharts([{ chart: "bar", data: [["a", 1]] }], { script }), /needs a source/);
  assert.throws(() => vCharts([{ chart: "bar", data: [["a", 1]], source: "nope" }], { script }), /not a footnote/);
  assert.throws(() => vCharts([{ chart: "bar", data: [["a", 1]], source: "w", min: 5 }], { script }), /bars start at zero/);
  assert.throws(() => vCharts([{ chart: "pie", data: [["a", -1]], source: "w" }], { script }), /negative/);
  assert.throws(() => vCharts([{ stat: 5 }], { script }), /needs a source/); vCharts([{ stat: 5, source: "w" }, { chart: "line", data: [["1", 2], ["2", 3]], source: "w", min: 1 }], { script });
});

test("math: a safe expression language, exact cubes, every sort sorts, the pendulum keeps time", () => {
  assert.ok(Math.abs(compile("2sin(x)^2 - x/2")({ x: 1 }) - (2 * Math.sin(1) ** 2 - 0.5)) < 1e-12); assert.equal(compile("2^3^2")({ x: 0 }), 512); assert.equal(compile("-x^2")({ x: 3 }), -9);
  for (const bad of ["process.exit()", "x; 1", "constructor", "x[0]"]) assert.throws(() => compile(bad), /unknown name|unexpected|expected/, bad);
  for (const n of [3, 4, 5, 6]) { const c = ncube(n); assert.equal(c.V.length, 2 ** n); assert.equal(c.E.length, n * 2 ** (n - 1)); }
  const vals = [7, 3, 9, 1, 6, 2, 8, 4, 5, 3]; for (const k of ["bubble", "insertion", "selection", "merge"]) assert.deepEqual(sortSteps(k, vals).at(-1).a, [...vals].sort((a, b) => a - b), k);
  const T = 2 * Math.PI * Math.sqrt(1 / 9.81); assert.ok(Math.abs(pendulumAt(T, { length: 1, angle: 4 }) * (180 / Math.PI) - 4) < 0.05, "small swings: one period returns to the start");
  assert.ok(pendulumAt(T, { length: 1, angle: 80 }) * (180 / Math.PI) < 79, "large swings run slower than the small-angle period");
  assert.deepEqual([70, 3, 1000].map(niceStep), [10, 0.5, 200]);
  assert.throws(() => vMath([{ ncube: 7 }]), /3 to 6/); assert.throws(() => vMath([{ ncube: 3, plane: "xw" }]), /4 dimensions/); vMath([{ ncube: 3 }]); assert.throws(() => vMath([{ plot: "sin(y)" }]), /unknown name "y"/);
});

test("lessons: quizzes need options and a real answer; a pause in the script becomes silence before the next line", () => {
  assert.throws(() => vLessons([{ quiz: "Q", options: ["a"], answer: 0 }]), /2 to 4 options/); assert.throws(() => vLessons([{ quiz: "Q", options: ["a", "b"], answer: 2 }]), /index of the right option/);
  assert.throws(() => vLessons([{ steps: ["a"], upTo: 2 }]), /upTo/); assert.throws(() => vLessons([{ word: "x" }]), /meaning/);
  const s = parseScript('title: T\nspeaker a: kokoro af_heart name "A"\nspeaker b: kokoro am_puck name "B"\n\n# One\n\nA: Which is it?\n\n<!-- pause 4 -->\nB: This one!\n');
  assert.deepEqual(s.problems, []); const d = toDialogue(s); assert.ok(/A: Which is it\?\n\(pause 4\)\nB: This one!/.test(d), d);
});

test("explainer render: a chart, a quiz and a tesseract in one draft, each theme known, flash-checked", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "explain-")), at = (f) => path.join(d, f);
  fs.writeFileSync(at("script.md"), 'title: Mixed\n\n# One\n\nThe count rose in 2020.[^w]\n\nWhich is bigger?\n\nHere is a tesseract.\n\n[^w]: "A table", Example Office, 2026. https://example.org\n');
  fs.writeFileSync(at("timing.json"), JSON.stringify({ duration: 7, words: [{ t0: 0.5, t1: 2, text: "The count rose in 2020." }, { t0: 2.3, t1: 4, text: "Which is bigger?" }, { t0: 4.3, t1: 5.5, text: "Here is a tesseract." }], sections: [{ label: "One", start: 0 }] }));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=200:duration=7", at("voice.wav")]);
  fs.writeFileSync(at("shots.json"), JSON.stringify({ theme: "paper", shots: [{ chart: "bar", data: [["2019", 3], ["2020", 5]], highlight: "2020", source: "w" }, { quiz: "Which is bigger?", options: ["3", "5"], answer: 1 }, { ncube: 4 }] }));
  const r = await renderCollage({ scriptFile: at("script.md"), timingFile: at("timing.json"), shotsFile: at("shots.json"), voice: at("voice.wav"), out: at("x.mp4"), draft: true });
  assert.equal(r.pass, true, JSON.stringify(r.hits)); assert.equal(r.frames, 210); assert.ok(r.credits.some((l) => l.includes("Example Office")));
  assert.deepEqual(Object.keys(THEMES), ["mystery", "paper", "chalk", "blueprint"]);
  fs.writeFileSync(at("shots.json"), JSON.stringify({ shots: [{ chart: "bar", data: [["a", 1]] }, { card: ["x"] }, { card: ["y"] }] }));
  await assert.rejects(renderCollage({ scriptFile: at("script.md"), timingFile: at("timing.json"), shotsFile: at("shots.json"), voice: at("voice.wav"), out: at("y.mp4"), draft: true }), /needs a source/);
});
