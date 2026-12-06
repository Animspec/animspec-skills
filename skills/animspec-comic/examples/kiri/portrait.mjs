// Render Kiri's face as a manga panel and a pop-art panel.
//   node examples/kiri/portrait.mjs <out-dir>
// Needs animspec 0.18.0 or later (the `halftone` and `burst` primitives and `profile: "pop"`, spec 033).
// The pen draws the face; animspec draws the backgrounds and the print screens, each cut to a shape of the face.
import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, validateAnimSpec, VOCABULARY_VERSION } from "animspec";
import { Pen } from "../../scripts/pen.mjs";
import { SHAPES, EYES, features, drawFills, drawInk } from "./kiri.mjs";

const S = 1000;
if (VOCABULARY_VERSION < 33) { console.error(`portrait.mjs needs animspec 0.18.0 or later (vocabulary 33; this is ${VOCABULARY_VERSION})`); process.exit(2); }
const z = Float64Array.from({ length: 64 }, () => 0.5);
const FRAME = { index: 0, t: 0, values: z, spectrum: z, amplitude: 0.5, energy: 0.5 };

function spec(s) {
  const c = createCanvas(S, S), v = validateAnimSpec(s);
  if (v.errors.length) throw new Error(v.errors.join("; "));
  drawSpec(c.getContext("2d"), { width: S, height: S }, FRAME, v.spec, { reducedFlicker: true, creative: true, seed: 7 });
  return c;
}
function pen(fn) {
  const p = new Pen(S, S, { seed: 7, ink: "#111111" });
  fn(p);
  return p.render({ recipe: { paper: null, grain: false, wobble: 0, vignette: 0 } });
}
const shape = (d) => pen((p) => p.fill(d, "#000000"));
/** Lay `screen` (a canvas) onto `g`, cut to the `add` shapes, then trimmed by `within` and `minus`. */
function cut(g, screen, { add, within = [], minus = [] }) {
  const m = createCanvas(S, S), mg = m.getContext("2d");
  for (const d of add) mg.drawImage(shape(d), 0, 0);
  mg.globalCompositeOperation = "destination-in"; for (const d of within) mg.drawImage(shape(d), 0, 0);
  mg.globalCompositeOperation = "destination-out"; for (const d of minus) mg.drawImage(shape(d), 0, 0);
  const sg = screen.getContext("2d"); sg.globalCompositeOperation = "destination-in"; sg.drawImage(m, 0, 0);
  g.drawImage(screen, 0, 0);
}

function portrait(style) {
  const manga = style === "manga";
  const out = spec(manga
    ? { background: "white", layers: [{ type: "speed-lines", mode: "focus", y: 0.5, inner: 0.42, drive: "none" }] }
    : { profile: "pop", background: "white", layers: [{ type: "halftone", colors: "cyan,yellow", level: 0.42, cell: 0.03, drive: "none" }, { type: "burst", y: 0.52, size: 1.25, spikes: 24, jag: 0.22, fill: "yellow", drive: "none" }] });
  const g = out.getContext("2d");
  g.drawImage(pen((p) => drawFills(p, style)), 0, 0);
  const under = [SHAPES.face, SHAPES.neck, SHAPES.body];
  if (manga) {
    const tone = (layer) => spec({ background: "white", layers: [{ type: "halftone", drive: "none", ...layer }] });
    cut(g, tone({ mode: "screen-dots", cell: 0.009, level: 0.42 }), { add: [SHAPES.hairBack], minus: under });
    cut(g, tone({ mode: "screen-dots", cell: 0.009, level: 0.42 }), { add: [SHAPES.bangs] });
    cut(g, tone({ mode: "screen-dots", cell: 0.008, level: 0.22 }), { add: [SHAPES.foreheadShadow], within: [SHAPES.face], minus: [SHAPES.bangs] });
    cut(g, tone({ mode: "screen-lines", cell: 0.008, angle: 45, level: 0.35 }), { add: [SHAPES.neckShadow, SHAPES.body] });
  } else {
    const pop = (layers) => spec({ profile: "pop", background: "white", layers });
    cut(g, pop([{ type: "halftone", colors: "red", cell: 0.012, level: 0.22, drive: "none" }]), { add: [SHAPES.face, SHAPES.neck], minus: [SHAPES.body, ...features(style)] });
    cut(g, pop([{ type: "halftone", colors: "red", cell: 0.012, level: 0.5, drive: "none" }]), { add: [SHAPES.foreheadShadow], within: [SHAPES.face], minus: [SHAPES.bangs, ...features(style)] });
    const hairTone = [{ type: "dither", colors: "yellow", drive: "none" }, { type: "halftone", mode: "tone", colors: "blue", cell: 0.012, level: 0.6, direction: "vertical", drive: "none" }];
    cut(g, pop(hairTone), { add: [SHAPES.hairBack], minus: under });
    cut(g, pop(hairTone), { add: [SHAPES.bangs] });
  }
  g.drawImage(pen((p) => drawInk(p, style)), 0, 0);
  // Catchlights on top of the eyes; manga adds a second one and a shine band on the hair.
  g.fillStyle = "#ffffff";
  for (const x of EYES.x) {
    g.beginPath(); g.arc(x - 6, 534, manga ? 14 : 9, 0, Math.PI * 2); g.fill();
    if (manga) { g.beginPath(); g.arc(x + 14, 574, 6, 0, Math.PI * 2); g.fill(); }
  }
  if (manga) {
    g.strokeStyle = "#ffffff"; g.lineCap = "round"; g.lineWidth = 9;
    for (let k = 0; k < 7; k++) { const a = Math.PI * (1.18 + k * 0.095); g.beginPath(); g.ellipse(500, 470, 226, 238, 0, a, a + Math.PI * 0.06); g.stroke(); }
  }
  return out;
}

const dir = process.argv[2];
if (!dir) { console.error("usage: node examples/kiri/portrait.mjs <out-dir>"); process.exit(2); }
fs.mkdirSync(dir, { recursive: true });
for (const style of ["manga", "pop"]) {
  const file = path.join(dir, `kiri-${style}.png`);
  fs.writeFileSync(file, await portrait(style).encode("png"));
  console.log(file);
}
