#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// face.mjs: a face builder. A face is picked from named parts and drawn with the pen, front view, in manga or pop style.
//   face.mjs parts                                          list the parts
//   face.mjs draw "<face>" <out.png> [--style manga|pop] [--size N] [--plain]
//   face.mjs sheet <out.png> [--style manga|pop]            twelve sample faces on one sheet
// "<face>" is plain words, comma separated, e.g. "round, spiky hair, large eyes, angry, glasses, hair #c0392b".
// The same words always draw the same face. Print screens (screentone, Ben-Day dots) need animspec 0.18.0 or later
// (vocabulary 33); on older versions the shading is flat and a note says so. Front view only: run the head-model
// turnaround (animspec-character, references/head-model.md) before drawing a face turned.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, getPrimitive, resolveFontFamily, sanitizeLayer, validateAnimSpec, VOCABULARY_VERSION } from "animspec";
import { Pen, oval, mirror } from "./pen.mjs";

export const FACE_PARTS = {
  shape: ["oval", "round", "square"],
  hair: ["bob", "long", "spiky", "buzz"],
  eyes: ["almond", "large", "narrow"],
  expression: ["neutral", "happy", "angry", "surprised"],
  extras: ["glasses", "blush", "freckles"],
  colours: ["skin", "hair", "eyes"],
};
export const FACE_STYLES = ["manga", "pop"];
export const DEFAULT_FACE = { shape: "oval", hair: "bob", eyes: "almond", expression: "neutral", extras: [], colours: {} };
/** Screens need halftone (animspec vocabulary 33). */
export const HAS_SCREENS = VOCABULARY_VERSION >= 33;
const HEX = /^#[0-9a-f]{6}$/i;
const POP = { paper: "#fff8e7", skin: "#fff8e7", hair: "#ffd400", eyes: "#1f5fd1", lips: "#e4202a", shirt: "#1f5fd1", dots: "#e4202a", hairDots: "#1f5fd1", cyan: "#00a0e0" };
const INK = "#111111";

/** Check a face given as an object; unknown values are reported and replaced by the default. */
export function normalizeFace(input = {}) {
  const problems = [], face = { ...DEFAULT_FACE, extras: [], colours: {} };
  for (const k of ["shape", "hair", "eyes", "expression"]) {
    if (input[k] == null) continue;
    if (FACE_PARTS[k].includes(input[k])) face[k] = input[k];
    else problems.push(`unknown ${k} "${input[k]}" (known: ${FACE_PARTS[k].join(", ")})`);
  }
  for (const e of input.extras ?? []) {
    if (!FACE_PARTS.extras.includes(e)) problems.push(`unknown extra "${e}" (known: ${FACE_PARTS.extras.join(", ")})`);
    else if (!face.extras.includes(e)) face.extras.push(e);
  }
  face.extras.sort();
  for (const [k, v] of Object.entries(input.colours ?? {})) {
    if (!FACE_PARTS.colours.includes(k)) problems.push(`unknown colour "${k}" (known: ${FACE_PARTS.colours.join(", ")})`);
    else if (!HEX.test(v)) problems.push(`${k} colour must be #rrggbb, not "${v}"`);
    else face.colours[k] = v.toLowerCase();
  }
  return { face, problems };
}

/** Read a face from plain words: "round, spiky hair, large eyes, angry, glasses, skin #f2c9a0". */
export function parseFace(text = "") {
  const input = { extras: [], colours: {} }, problems = [];
  for (const raw of String(text).split(",")) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!t) continue;
    let m;
    if ((m = t.match(/^(skin|hair|eyes?) (#[0-9a-f]{6})$/))) input.colours[m[1].startsWith("eye") ? "eyes" : m[1]] = m[2];
    else if ((m = t.match(/^(\w+) hair$/))) input.hair = m[1];
    else if ((m = t.match(/^(\w+) eyes$/))) input.eyes = m[1];
    else if ((m = t.match(/^(\w+)(?: face)?$/)) && FACE_PARTS.shape.includes(m[1])) input.shape = m[1];
    else if (FACE_PARTS.expression.includes(t)) input.expression = t;
    else if (FACE_PARTS.extras.includes(t)) input.extras.push(t);
    else problems.push(`unknown face part "${raw.trim()}" (try: ${FACE_PARTS.shape.join("/")}; <${FACE_PARTS.hair.join("|")}> hair; <${FACE_PARTS.eyes.join("|")}> eyes; ${FACE_PARTS.expression.join("/")}; ${FACE_PARTS.extras.join("/")}; skin|hair|eyes #rrggbb)`);
  }
  const n = normalizeFace(input);
  return { face: n.face, problems: [...problems, ...n.problems] };
}

/** The face as plain words; parseFace(describeFace(f)) gives f back. */
export function describeFace(f) {
  return [f.shape, `${f.hair} hair`, `${f.eyes} eyes`, f.expression, ...f.extras, ...Object.entries(f.colours).map(([k, v]) => `${k} ${v}`)].join(", ");
}

// ---- geometry, on the pen's 1000 x 1000 page, centred on x = 500 -------------------------------------------------
const SHAPE = { oval: { hw: 228, jy: 640, jw: 110, cy: 832 }, round: { hw: 248, jy: 720, jw: 160, cy: 808 }, square: { hw: 236, jy: 790, jw: 80, cy: 822 } };
const EYE = { almond: { ew: 58, eh: 34, ir: 30 }, large: { ew: 66, eh: 54, ir: 40 }, narrow: { ew: 56, eh: 20, ir: 22 } };
const LID = { neutral: 1, happy: 0.85, angry: 0.75, surprised: 1.18 };
const pairs = /(-?\d*\.?\d+)\s+(-?\d*\.?\d+)/g;
const widen = (d, k) => d.replace(pairs, (_, x, y) => `${Math.round((500 + (x - 500) * k) * 10) / 10} ${y}`);
const both = (d) => [d, mirror(d, 500)];
// Hair, drawn for the oval face and widened to fit. back: behind the head; backLine: its outline, hidden where the
// head covers it; front: over the face; lines: ink on top; shadow: the forehead band in shade under bangs.
const CROWN = "M 236 486 C 206 196 378 118 500 118 C 622 118 794 196 764 486";
const BOB_EDGE = "M 742 478 Q 716 420 690 470 Q 668 380 620 452 Q 590 360 548 446 Q 520 350 470 450 Q 432 360 400 456 Q 360 370 330 470 Q 300 410 258 478";
const SPIKE_TOP = "M 246 480 L 212 330 L 286 300 L 256 188 L 368 196 L 378 92 L 470 148 L 520 66 L 572 148 L 652 98 L 642 198 L 742 188 L 714 300 L 788 330 L 754 480";
const SPIKE_EDGE = "M 754 480 L 712 470 L 668 352 L 648 448 L 590 318 L 548 440 L 496 312 L 448 440 L 404 330 L 362 458 L 318 372 L 296 482 L 246 480";
const CURTAIN = "M 742 560 C 720 420 620 300 500 236 C 380 300 280 420 258 560";
const CAP = "M 262 470 C 236 250 360 168 500 168 C 640 168 764 250 738 470";
const CAP_LINE = "M 738 470 C 720 380 640 320 500 318 C 360 320 280 380 262 470";
const HAIR = {
  bob: { back: `${CROWN} L 776 712 C 728 734 690 716 676 668 L 324 668 C 310 716 272 734 224 712 Z`, backLine: "M 324 668 C 310 716 272 734 224 712 L 236 486 M 764 486 L 776 712 C 728 734 690 716 676 668",
    front: `${CROWN} L ${BOB_EDGE.slice(2)} Z`, lines: [CROWN], edge: BOB_EDGE, shadow: true, shine: true,
    strands: ["M 500 196 C 470 240 452 300 448 420", "M 560 210 C 590 260 600 330 590 400", "M 420 220 C 392 270 380 330 386 410", "M 300 520 C 290 590 296 640 312 666", "M 700 520 C 710 590 704 640 688 666"] },
  long: { back: `${CROWN} L 792 960 L 650 960 L 610 770 L 390 770 L 350 960 L 208 960 Z`, backLine: "M 236 486 L 208 960 M 764 486 L 792 960",
    front: `${CROWN} L ${CURTAIN.slice(2)} Z`, lines: [CROWN], edge: CURTAIN, shadow: false, shine: true,
    strands: ["M 470 170 C 400 220 330 320 300 470", "M 530 170 C 600 220 670 320 700 470", "M 250 560 C 240 680 236 800 240 920", "M 750 560 C 760 680 764 800 760 920"] },
  spiky: { back: `${SPIKE_TOP} Z`, backLine: `${SPIKE_TOP} Z`, front: `${SPIKE_TOP} ${SPIKE_EDGE.replace(/^M [\d.]+ [\d.]+ /, "")} Z`, lines: [SPIKE_TOP], edge: SPIKE_EDGE, shadow: true, shine: false,
    strands: ["M 500 160 L 470 300", "M 600 200 L 610 300", "M 400 210 L 392 300"] },
  buzz: { back: null, backLine: null, front: `${CAP} ${CAP_LINE.replace(/^M [\d.]+ [\d.]+ /, "")} Z`, lines: [CAP], edge: CAP_LINE, shadow: false, shine: false, strands: [] },
};

/** Everything needed to draw a face: paths and sizes. */
export function faceGeometry(f) {
  const s = SHAPE[f.shape], L = 500 - s.hw, R = 500 + s.hw, k = s.hw / 228;
  const contourLine = `M ${L} 430 C ${L} ${s.jy} ${500 - s.jw} ${s.cy - 12} 500 ${s.cy} C ${500 + s.jw} ${s.cy - 12} ${R} ${s.jy} ${R} 430`;
  const h = HAIR[f.hair], w = (d) => (d ? widen(d, k) : null);
  const e = EYE[f.eyes], lid = LID[f.expression], eh = Math.round(e.eh * lid);
  return {
    k, L, R, cy: s.cy, contourLine, contour: `${contourLine} C ${R} 240 ${L} 240 ${L} 430 Z`,
    neck: `M 438 ${s.cy - 80} L 438 900 L 562 900 L 562 ${s.cy - 80} Z`,
    body: "M 236 1000 C 256 918 376 884 440 874 L 560 874 C 624 884 744 918 764 1000 Z",
    neckShadow: `M 430 ${s.cy - 60} C 470 ${s.cy} 530 ${s.cy} 570 ${s.cy - 60} L 570 860 L 430 860 Z`,
    hair: { back: w(h.back), backLine: w(h.backLine), front: w(h.front), lines: h.lines.map(w), edge: w(h.edge), strands: h.strands.map(w), shadow: h.shadow, shine: h.shine },
    foreheadShadow: widen("M 262 440 C 330 500 670 500 738 440 L 738 380 L 262 380 Z", k),
    eye: { x: [398, 602], y: 548, ew: e.ew, eh, ir: Math.round(e.ir * (f.expression === "surprised" ? 0.8 : 1)) },
    mouthY: s.cy - 100,
  };
}

function mouth(f, g) {
  const y = g.mouthY;
  return {
    neutral: { line: `M 466 ${y} C 488 ${y + 8} 512 ${y + 8} 534 ${y}`, lips: `M 442 ${y} C 470 ${y - 16} 488 ${y - 10} 500 ${y - 2} C 512 ${y - 10} 530 ${y - 16} 558 ${y} C 532 ${y + 40} 468 ${y + 40} 442 ${y} Z` },
    happy: { shape: `M 438 ${y - 10} C 470 ${y + 4} 530 ${y + 4} 562 ${y - 10} C 552 ${y + 50} 448 ${y + 50} 438 ${y - 10} Z` },
    angry: { line: `M 452 ${y + 14} C 476 ${y - 8} 524 ${y - 8} 548 ${y + 14}` },
    surprised: { shape: oval(500, y + 6, 22, 28) },
  }[f.expression];
}

function brows(f, g) {
  const by = g.eye.y - g.eye.eh - 30;
  const d = {
    neutral: `M 340 ${by} C 370 ${by - 14} 410 ${by - 16} 446 ${by - 6}`,
    happy: `M 338 ${by - 6} C 366 ${by - 26} 412 ${by - 28} 446 ${by - 14}`,
    angry: `M 336 ${by - 20} C 372 ${by - 14} 412 ${by - 2} 454 ${by + 16}`,
    surprised: `M 336 ${by - 12} C 364 ${by - 46} 414 ${by - 48} 448 ${by - 24}`,
  }[f.expression];
  return both(d);
}

/** Flat colour shapes, back to front, with the outlines they hide drawn in between. */
export function drawFills(p, f, style, { screens = HAS_SCREENS } = {}) {
  const g = faceGeometry(f), manga = style === "manga", e = g.eye;
  const c = manga
    ? { skin: "#ffffff", hair: screens ? "#ffffff" : "#b4b4b4", iris: f.colours.eyes ?? "#1c1424", body: screens ? "#ffffff" : "#d2d2d2", mouth: INK }
    : { skin: f.colours.skin ?? POP.skin, hair: f.colours.hair ?? POP.hair, iris: f.colours.eyes ?? POP.eyes, body: POP.shirt, mouth: POP.lips };
  if (g.hair.back) { p.fill(g.hair.back, c.hair); p.stroke(g.hair.backLine, manga ? 10 : 16, { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] }); }
  p.fill(g.neck, c.skin); p.fill(g.body, c.body); p.fill(g.contour, c.skin);
  if (!manga && f.extras.includes("blush")) for (const x of [352, 648]) p.fill(oval(x, 650, 44, 22), "#f6a0a8");
  for (const x of e.x) {
    const white = oval(x, e.y, e.ew, e.eh), ix = x + (x < 500 ? 6 : -6);
    p.fill(white, "#ffffff");
    p.fill(oval(ix, e.y + 4, e.ir, e.ir * 1.2), c.iris, white);
    p.fill(oval(ix, e.y + 6, e.ir * 0.47, e.ir * 0.6), INK, white);
  }
  const m = mouth(f, g);
  if (!manga && m.lips) p.fill(m.lips, POP.lips);
  if (m.shape) p.fill(m.shape, c.mouth);
  if (f.extras.includes("freckles")) for (const [x, y] of [[420, 640], [440, 662], [400, 664], [580, 640], [560, 662], [600, 664]]) p.fill(oval(x, y, 5, 5), manga ? INK : "#b0522c");
  p.fill(g.hair.front, c.hair);
  return g;
}

/** Ink lines over everything (anime line weights for manga; heavier for pop). */
export function drawInk(p, f, style) {
  const g = faceGeometry(f), manga = style === "manga", e = g.eye, [ex] = e.x, w = (a, b) => (manga ? a : b);
  const flat = { wobble: 0 };
  p.stroke(g.body, w(10, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
  for (const x of [438, 562]) p.stroke(`M ${x} ${g.cy - 40} L ${x} 880`, w(6, 10), { taper: [0, 0.3], ...flat });
  p.stroke(g.contourLine, w(11, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
  for (const d of g.hair.lines) p.stroke(d, w(10, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
  p.stroke(g.hair.edge, w(8, 12), { taper: [0.05, 0.05], wobble: 0.3 });
  for (const d of g.hair.strands) p.stroke(d, w(6, 8), { taper: [0.15, 0.85], wobble: 0.3 });
  for (const d of brows(f, g)) p.stroke(d, w(f.expression === "angry" ? 8 : 5, 12), { taper: [0.3, 0.6], ...flat });
  // eyes: an upper lash with a flick at the outer corner, a lower lid, the iris ring
  const top = e.eh + 9;
  for (const d of both(`M ${ex - e.ew} ${e.y - 4} C ${ex - e.ew + 24} ${e.y - top} ${ex + e.ew - 22} ${e.y - top - 2} ${ex + e.ew} ${e.y - 10}`)) p.stroke(d, w(16, 18), { taper: [0.05, 0.5], ...flat });
  for (const d of both(`M ${ex - e.ew} ${e.y - 4} L ${ex - e.ew - 18} ${e.y - 20}`)) p.stroke(d, w(8, 12), { taper: [0, 0.9], ...flat });
  if (!manga) for (const i of [0, 1, 2]) for (const d of both(`M ${ex - e.ew + 10 + i * 18} ${e.y - e.eh - 2 - i * 3} L ${ex - e.ew + 2 + i * 18} ${e.y - e.eh - 26 - i * 3}`)) p.stroke(d, 6, { taper: [0, 0.9], ...flat });
  for (const d of both(`M ${ex - e.ew + 14} ${e.y + e.eh - 6} C ${ex - 10} ${e.y + e.eh + 6} ${ex + 20} ${e.y + e.eh + 6} ${ex + e.ew - 10} ${e.y + e.eh - 10}`)) p.stroke(d, 4.5, { taper: [0.35, 0.35], ...flat });
  // nose and mouth
  if (manga) p.stroke(`M 506 ${g.mouthY - 92} L 494 ${g.mouthY - 68}`, 4.5, { taper: [0.2, 0.2], ...flat });
  else p.stroke(`M 500 ${g.mouthY - 128} C 490 ${g.mouthY - 92} 482 ${g.mouthY - 68} 500 ${g.mouthY - 56} C 512 ${g.mouthY - 50} 524 ${g.mouthY - 56} 530 ${g.mouthY - 64}`, 8, { taper: [0.2, 0.3], ...flat });
  const m = mouth(f, g);
  if (m.shape) p.stroke(m.shape, w(5, 8), { taper: [0, 0], ...flat });
  else if (!manga && m.lips) { p.stroke(m.lips, 8, { taper: [0, 0], ...flat }); p.stroke(`M 446 ${g.mouthY + 2} C 470 ${g.mouthY + 12} 530 ${g.mouthY + 12} 554 ${g.mouthY + 2}`, 5, { taper: [0.2, 0.2], ...flat }); }
  else p.stroke(m.line, w(5, 9), { taper: [0.3, 0.3], ...flat });
  if (manga && f.extras.includes("blush")) for (const i of [0, 1, 2]) for (const d of both(`M ${352 + i * 16} 640 L ${340 + i * 16} 660`)) p.stroke(d, 4, { taper: [0.3, 0.3], ...flat });
  if (f.extras.includes("glasses")) {
    const rw = e.ew + 20, rh = Math.max(e.eh, 34) + 20;
    for (const x of e.x) p.stroke(oval(x, e.y, rw, rh), w(6, 9), { taper: [0, 0], ...flat });
    p.stroke(`M ${ex + rw} ${e.y - 6} Q 500 ${e.y - 22} ${1000 - ex - rw} ${e.y - 6}`, w(6, 9), { taper: [0, 0], ...flat });
    for (const d of both(`M ${ex - rw} ${e.y - 8} L ${g.L + 6} ${e.y - 18}`)) p.stroke(d, w(6, 9), { taper: [0, 0], ...flat });
  }
  return g;
}

/** The print screens for a style: each a halftone layer, its ink, and the shapes it is cut to. */
export function faceScreens(f, style) {
  const g = faceGeometry(f), under = [g.contour, g.neck, g.body], hair = [], m = mouth(f, g);
  const features = [...g.eye.x.map((x) => oval(x, g.eye.y, g.eye.ew, g.eye.eh)), ...(m.shape ? [m.shape] : []), ...(style === "pop" && m.lips ? [m.lips] : [])];
  if (style === "manga") {
    const dots = (level, cell = 0.009) => ({ mode: "screen-dots", cell, level }), ink = INK;
    if (g.hair.back) hair.push({ layer: dots(0.42), ink, add: [g.hair.back], minus: under });
    hair.push({ layer: dots(0.42), ink, add: [g.hair.front] });
    if (g.hair.shadow) hair.push({ layer: dots(0.22, 0.008), ink, add: [g.foreheadShadow], within: [g.contour], minus: [g.hair.front] });
    hair.push({ layer: { mode: "screen-lines", cell: 0.008, angle: 45, level: 0.35 }, ink, add: [g.neckShadow, g.body] });
    return hair;
  }
  const hairDots = f.colours.hair ? INK : POP.hairDots, hairLevel = f.colours.hair ? 0.25 : 0.6;
  hair.push({ layer: { colors: "ink", cell: 0.012, level: 0.22 }, ink: POP.dots, add: [g.contour, g.neck], minus: [g.body, ...features] });
  if (g.hair.shadow) hair.push({ layer: { colors: "ink", cell: 0.012, level: 0.5 }, ink: POP.dots, add: [g.foreheadShadow], within: [g.contour], minus: [g.hair.front, ...features] });
  if (g.hair.back) hair.push({ layer: { mode: "tone", colors: "ink", cell: 0.012, level: hairLevel, direction: "vertical" }, ink: hairDots, add: [g.hair.back], minus: under });
  hair.push({ layer: { mode: "tone", colors: "ink", cell: 0.012, level: hairLevel, direction: "vertical" }, ink: hairDots, add: [g.hair.front] });
  return hair;
}

// ---- drawing ----------------------------------------------------------------------------------------------------
const S = 1000;
const z = Float64Array.from({ length: 64 }, () => 0.5);
const FRAME = { index: 0, t: 0, values: z, spectrum: z, amplitude: 0.5, energy: 0.5 };
function penCanvas(fn, seed) {
  const p = new Pen(S, S, { seed, ink: INK });
  fn(p);
  return p.render({ recipe: { paper: null, grain: false, wobble: 0, vignette: 0 } });
}
function spec(s, seed) {
  const c = createCanvas(S, S), v = validateAnimSpec(s);
  if (v.errors.length) throw new Error(v.errors.join("; "));
  drawSpec(c.getContext("2d"), { width: S, height: S }, FRAME, v.spec, { reducedFlicker: true, creative: true, seed });
  return c;
}
/** One screen on a transparent canvas, cut to its shapes. */
function screenCanvas(sc, seed) {
  const c = createCanvas(S, S), g = c.getContext("2d");
  const pal = { bg: "#ffffff", fg: sc.ink, accent: sc.ink, roles: { ink: sc.ink } };
  getPrimitive("halftone").draw(g, { width: S, height: S }, FRAME, sanitizeLayer({ type: "halftone", drive: "none", ...sc.layer }), pal, { reducedFlicker: true, seed, layerSeed: seed, creative: true });
  const m = createCanvas(S, S), mg = m.getContext("2d"), shape = (d) => penCanvas((p) => p.fill(d, "#000000"), seed);
  for (const d of sc.add) mg.drawImage(shape(d), 0, 0);
  mg.globalCompositeOperation = "destination-in"; for (const d of sc.within ?? []) mg.drawImage(shape(d), 0, 0);
  mg.globalCompositeOperation = "destination-out"; for (const d of sc.minus ?? []) mg.drawImage(shape(d), 0, 0);
  g.globalCompositeOperation = "destination-in"; g.drawImage(m, 0, 0);
  return c;
}

/** Draw a face. Returns { canvas, notes }. background: "auto" (focus lines for manga, a starburst for pop), "plain" or "none". */
export function drawPortrait(input, { style = "manga", size = S, background = "auto", seed = 7, screens = HAS_SCREENS } = {}) {
  if (!FACE_STYLES.includes(style)) throw new Error(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`);
  const { face: f } = typeof input === "string" ? parseFace(input) : normalizeFace(input), notes = [];
  if (!screens) notes.push(`flat shading: print screens need animspec 0.18.0 or later (this is vocabulary ${VOCABULARY_VERSION})`);
  const manga = style === "manga", out = createCanvas(S, S), g = out.getContext("2d");
  if (background === "none") { /* transparent: the caller's page shows through */ }
  else if (background === "plain") { g.fillStyle = manga ? "#ffffff" : POP.paper; g.fillRect(0, 0, S, S); }
  else if (manga) g.drawImage(spec({ background: "white", layers: [{ type: "speed-lines", mode: "focus", y: 0.5, inner: 0.42, drive: "none" }] }, seed), 0, 0);
  else if (screens) g.drawImage(spec({ profile: "pop", background: "white", layers: [{ type: "halftone", colors: "cyan,yellow", level: 0.42, cell: 0.03, drive: "none" }, { type: "burst", y: 0.52, size: 1.25, spikes: 24, jag: 0.22, fill: "yellow", drive: "none" }] }, seed), 0, 0);
  else { g.fillStyle = POP.hair; g.fillRect(0, 0, S, S); }
  g.drawImage(penCanvas((p) => drawFills(p, f, style, { screens }), seed), 0, 0);
  if (screens) for (const sc of faceScreens(f, style)) g.drawImage(screenCanvas(sc, seed), 0, 0);
  const geo = faceGeometry(f);
  g.drawImage(penCanvas((p) => drawInk(p, f, style), seed), 0, 0);
  // catchlights on top; manga adds a second one and a shine band on round hair
  g.fillStyle = "#ffffff";
  for (const x of geo.eye.x) {
    const r = geo.eye.ir * (manga ? 0.36 : 0.3);
    g.beginPath(); g.arc(x - 6, geo.eye.y - Math.min(14, geo.eye.eh * 0.4), r, 0, Math.PI * 2); g.fill();
    if (manga && geo.eye.eh >= 30) { g.beginPath(); g.arc(x + 14, geo.eye.y + geo.eye.eh * 0.45, r * 0.42, 0, Math.PI * 2); g.fill(); }
  }
  if (manga && geo.hair.shine) {
    g.strokeStyle = "#ffffff"; g.lineCap = "round"; g.lineWidth = 9;
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.18 + i * 0.095); g.beginPath(); g.ellipse(500, 470, 226 * geo.k, 238, 0, a, a + Math.PI * 0.06); g.stroke(); }
  }
  if (size === S) return { canvas: out, face: f, notes };
  const small = createCanvas(size, size);
  small.getContext("2d").drawImage(out, 0, 0, size, size);
  return { canvas: small, face: f, notes };
}

/** Twelve faces that between them use every part. */
export const SAMPLE_FACES = [
  "oval, bob hair, almond eyes, neutral",
  "round, spiky hair, large eyes, angry",
  "square, buzz hair, narrow eyes, happy, glasses",
  "oval, long hair, large eyes, surprised, blush",
  "round, bob hair, narrow eyes, happy, freckles",
  "square, long hair, almond eyes, angry, hair #3b2a20",
  "oval, spiky hair, narrow eyes, surprised, glasses",
  "round, buzz hair, almond eyes, neutral, skin #c98e62",
  "square, bob hair, large eyes, happy, blush, hair #c0392b",
  "oval, buzz hair, large eyes, angry, freckles",
  "round, long hair, narrow eyes, neutral, glasses, eyes #2e8b57",
  "square, spiky hair, almond eyes, surprised, hair #222222",
];

/** A labelled sheet of faces (default: SAMPLE_FACES), 4 across. */
export function faceSheet({ style = "manga", faces = SAMPLE_FACES, tile = 300, screens = HAS_SCREENS } = {}) {
  const cols = 4, rows = Math.ceil(faces.length / cols), lh = 34, c = createCanvas(cols * tile, rows * (tile + lh)), g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
  const font = resolveFontFamily("plex");
  faces.forEach((d, i) => {
    const x = (i % cols) * tile, y = Math.floor(i / cols) * (tile + lh);
    g.drawImage(drawPortrait(d, { style, size: tile, screens }).canvas, x, y);
    g.fillStyle = INK; g.font = `12px ${font}`; g.textAlign = "center";
    const words = d.split(", "), half = Math.ceil(words.length / 2);
    g.fillText(words.slice(0, half).join(", "), x + tile / 2, y + tile + 14);
    g.fillText(words.slice(half).join(", "), x + tile / 2, y + tile + 29);
  });
  return c;
}

// ---- command line -----------------------------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  const style = flag("style", "manga"), fail = (m, code = 1) => { console.error(`error: ${m}`); process.exit(code); };
  if (!FACE_STYLES.includes(style)) fail(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`, 2);
  if (cmd === "parts") { for (const [k, v] of Object.entries(FACE_PARTS)) console.log(`${k.padEnd(11)} ${v.join(", ")}`); process.exit(0); }
  if (cmd === "draw") {
    const [text, out] = rest;
    if (!text || !out) fail('usage: face.mjs draw "<face>" <out.png> [--style manga|pop] [--size N] [--plain]', 2);
    const { face, problems } = parseFace(text);
    if (problems.length) fail(problems.join("\n       "), 2);
    const r = drawPortrait(face, { style, size: Number(flag("size", S)), background: rest.includes("--plain") ? "plain" : "auto" });
    fs.writeFileSync(out, await r.canvas.encode("png"));
    for (const n of r.notes) console.error(`note: ${n}`);
    console.log(`${out}: ${describeFace(face)} (${style})`);
    process.exit(0);
  }
  if (cmd === "sheet") {
    const [out] = rest;
    if (!out) fail("usage: face.mjs sheet <out.png> [--style manga|pop]", 2);
    fs.writeFileSync(out, await faceSheet({ style }).encode("png"));
    if (!HAS_SCREENS) console.error(`note: flat shading: print screens need animspec 0.18.0 or later (this is vocabulary ${VOCABULARY_VERSION})`);
    console.log(out);
    process.exit(0);
  }
  fail('usage: face.mjs parts | draw "<face>" <out.png> [--style manga|pop] [--size N] [--plain] | sheet <out.png> [--style manga|pop]', 2);
}
