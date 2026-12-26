#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// face.mjs: a face builder. A face is picked from named parts and drawn with the pen, front view, in manga or pop style.
//   face.mjs parts                                          list the parts
//   face.mjs draw "<face>" <out.png> [--style manga|pop] [--size N] [--plain] [--yaw -90..90]
//   face.mjs turnaround <out.png> [--style manga|pop]       the sample faces at yaw 0, 40, 90, -40, -90
//   face.mjs sheet <out.png> [--style manga|pop]            twelve sample faces on one sheet
// "<face>" is plain words, comma separated, e.g. "round, spiky hair, large eyes, angry, glasses, hair #c0392b".
// The same words always draw the same face. Print screens (screentone, Ben-Day dots) need animspec 0.18.0 or later
// (vocabulary 33); on older versions the shading is flat and a note says so. Heads turn (yaw): one head model, each
// part placed by its height and its place around the head (animspec-character, references/head-model.md), so the
// front, three-quarter and side views are the same face. Look at the turnaround sheet before using a turned face.
import { spawn } from "node:child_process"; import { ffprobeSync } from "./ff.mjs";
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, getPrimitive, resolveFontFamily, sanitizeLayer, validateAnimSpec, VOCABULARY_VERSION } from "animspec";
import { Pen, oval, mirror, flatten } from "./pen.mjs";
import { checkFlash } from "./check-flash.mjs";
import { visemeAt } from "./track.mjs";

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
/** Mouth shapes for speech. "rest" keeps the expression's own mouth. */
export const MOUTHS = ["rest", "closed", "small", "a", "e", "i", "o", "u"];
/** animspec's 15 visemes (0 silence, 1 PP, 2 FF, 3 TH, 4 DD, 5 kk, 6 CH, 7 SS, 8 nn, 9 RR, 10 aa, 11 E, 12 ih, 13 oh,
 *  14 ou) to a mouth shape. */
export const VISEME_MOUTH = ["rest", "closed", "small", "small", "small", "small", "e", "e", "small", "o", "a", "e", "i", "o", "u"];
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

/** Everything needed to draw a face: paths and sizes. f.yaw (degrees, -90..90; + turns to the viewer's right)
 *  turns the head; 0 is the front view. */
export function faceGeometry(f) {
  const front = frontGeometry(f), yaw = Math.max(-90, Math.min(90, f.yaw ?? 0));
  return yaw ? turnGeometry(front, f, yaw) : { ...front, yaw: 0, F: (d) => d, M: (d) => d, nose: true, ear: null, cap: null };
}
function frontGeometry(f) {
  const s = SHAPE[f.shape], L = 500 - s.hw, R = 500 + s.hw, k = s.hw / 228;
  const contourLine = `M ${L} 430 C ${L} ${s.jy} ${500 - s.jw} ${s.cy - 12} 500 ${s.cy} C ${500 + s.jw} ${s.cy - 12} ${R} ${s.jy} ${R} 430`;
  const h = HAIR[f.hair], w = (d) => (d ? widen(d, k) : null);
  const e = EYE[f.eyes], lid = LID[f.expression], blink = Math.min(1, Math.max(0, f.blink ?? 0)), eh = Math.max(2, Math.round(e.eh * lid * (1 - blink)));
  return {
    k, L, R, cy: s.cy, contourLine, contour: `${contourLine} C ${R} 240 ${L} 240 ${L} 430 Z`,
    neck: `M 438 ${s.cy - 80} L 438 900 L 562 900 L 562 ${s.cy - 80} Z`,
    body: "M 236 1000 C 256 918 376 884 440 874 L 560 874 C 624 884 744 918 764 1000 Z",
    neckShadow: `M 430 ${s.cy - 60} C 470 ${s.cy} 530 ${s.cy} 570 ${s.cy - 60} L 570 860 L 430 860 Z`,
    hair: { back: w(h.back), backLine: w(h.backLine), front: w(h.front), lines: h.lines.map(w), edge: w(h.edge), strands: h.strands.map(w), shadow: h.shadow, shine: h.shine },
    foreheadShadow: widen("M 262 440 C 330 500 670 500 738 440 L 738 380 L 262 380 Z", k),
    eye: { x: [398, 602], y: 548, ew: e.ew, eh, open: e.eh * lid, closed: eh <= 6, ir: Math.round(e.ir * (f.expression === "surprised" ? 0.8 : 1)), vis: [true, true], cx: [398, 602], sx: [1, 1] },
    mouthY: s.cy - 100,
  };
}

// ---- turning: one head model at any yaw (animspec-character references/head-model.md) ------------------------------
// Each row of the head (a height y on the page) is an ellipse section: its half width is the front view's, its depth
// in front (face, with the nose and chin on it) and behind (the skull) is a profile curve. A feature keeps its height
// and its place around its row; the yaw turns the row. At yaw 0 every path is exactly the front view's.
const segInterp = (keys) => (y) => {
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (y <= keys[i][0]) {
    const [y0, v0] = keys[i - 1], [y1, v1] = keys[i], u = (y - y0) / (y1 - y0 || 1);
    return v0 + (v1 - v0) * (1 - Math.cos(Math.PI * u)) / 2;
  }
  return keys[keys.length - 1][1];
};
const bez = (P, t) => { const v = 1 - t; return [0, 1].map((k) => v ** 3 * P[0][k] + 3 * v * v * t * P[1][k] + 3 * v * t * t * P[2][k] + t ** 3 * P[3][k]); };
const models = new Map();
function headModel(f) {
  const key = f.shape;
  if (models.has(key)) return models.get(key);
  const s = SHAPE[f.shape], hw = s.hw, R = 500 + hw, top = SKULL_TOP, cy = s.cy, ey = 548, my = cy - 100;
  // half width by height, sampled from the front contour (the dome, then the jaw to the chin)
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    pts.push(bez([[R, 430], [R, 240], [1000 - R, 240], [1000 - R, 430]], i / 400));   // right half of the dome
    pts.push(bez([[500, cy], [500 + s.jw, cy - 12], [R, s.jy], [R, 430]], i / 200));
  }
  const tab = pts.map(([x, y]) => [y, x - 500]).filter(([y]) => y >= top - 1).sort((a, b) => a[0] - b[0]);
  const widthAt = (y) => {
    if (y < top || y > cy) return 0;
    let lo = 0, hi = tab.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][0] < y) lo = m; else hi = m; }
    const [y0, w0] = tab[lo], [y1, w1] = tab[hi];
    return Math.max(0, w0 + (w1 - w0) * ((y - y0) / (y1 - y0 || 1)));
  };
  const dome = (y, peak, mid) => (y <= top ? 0 : peak * Math.sqrt(Math.max(0, 1 - ((mid - y) / (mid - top)) ** 2)));
  const faceKeys = segInterp([[430, 0.93], [ey - 45, 0.96], [ey, 0.88], [my - 40, 0.92], [my, 0.93], [my + 30, 0.87], [cy - 38, 0.9], [cy - 10, 0.76], [cy, 0.6]]);
  const zfBase = (y) => hw * (y < 430 ? dome(y, 0.93, 430) : faceKeys(y));
  const zf = (y) => zfBase(y) + hw * 0.16 * Math.exp(-(((y - (my - 62)) / 22) ** 2));   // the nose on the profile
  const backKeys = segInterp([[450, 1.05], [ey + 40, 1.0], [my, 0.8], [cy, 0.55]]);
  const zb = (y) => hw * (y < 450 ? dome(y, 1.05, 450) : backKeys(y));
  const m = { hw, top, cy, ey, my, widthAt, zfBase, zf, zb };
  models.set(key, m);
  return m;
}
/** Each path point mapped by fn(x, y) → [x, y]. Paths are absolute M L C Q Z, so every number pair is a point. */
const mapPath = (d, fn) => d.replace(pairs, (_, x, y) => { const [a, b] = fn(+x, +y); return `${Math.round(a * 10) / 10} ${Math.round(b * 10) / 10}`; });
/** How far each row of a path reaches from the centre line (for hair, which is wider than the head). */
function reachOf(d) {
  const rows = new Map();
  for (const sp of flatten(d, 32)) for (const [x, y] of sp.pts) { const k = Math.round(y / 8); rows.set(k, Math.max(rows.get(k) ?? 0, Math.abs(x - 500))); }
  return (y) => Math.max(rows.get(Math.round(y / 8)) ?? 0, rows.get(Math.round(y / 8) - 1) ?? 0, rows.get(Math.round(y / 8) + 1) ?? 0);
}

function turnGeometry(g, f, yaw) {
  if (yaw < 0) {   // faces are symmetric: turning left is turning right, mirrored
    const t = turnGeometry(g, f, -yaw), mr = (d) => (d ? mirror(d, 500) : d), sw = (a) => [a[1], a[0]];
    return {
      ...t, yaw, contour: mr(t.contour), contourLine: mr(t.contourLine), foreheadShadow: mr(t.foreheadShadow),
      F: (d) => mr(t.F(mr(d))), M: (d) => mr(t.M(mr(d))),
      ear: t.ear && { fill: mr(t.ear.fill), line: mr(t.ear.line) }, cap: t.cap && { region: mr(t.cap.region) },
      hair: { ...t.hair, back: mr(t.hair.back), backLine: mr(t.hair.backLine), edge: mr(t.hair.edge), side: mr(t.hair.side), strands: t.hair.strands.map(mr) },
      eye: { ...t.eye, vis: sw(t.eye.vis), cx: sw(t.eye.cx).map((x) => 1000 - x), sx: sw(t.eye.sx) },
    };
  }
  const H = headModel(f), r = (yaw * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), hw = H.hw, pad = 0.07 * hw;
  const clampY = (y) => Math.min(Math.max(y, H.top), H.cy);
  // a point at (x, y) on a row ellipse of half width W and depth D in front, turned by the yaw
  const turn = (x, y, W, D) => { const X = x - 500, u = Math.max(-1, Math.min(1, X / (W || 1))), Z = D * Math.sqrt(1 - u * u); return [500 + X * c + Z * s, y]; };
  const onFace = (x, y) => turn(x, y, Math.max(H.widthAt(y), Math.abs(x - 500)), H.zfBase(clampY(y)));
  const facing = (x, y) => {   // how squarely a point on the face looks at the viewer, -1..1
    const W = Math.max(H.widthAt(y), 1), D = H.zfBase(clampY(y)), X = x - 500, u = Math.max(-1, Math.min(1, X / W)), Z = D * Math.sqrt(1 - u * u);
    const nx = X / (W * W), nz = Z / (D * D), n = Math.hypot(nx, nz) || 1;
    return (-nx * s + nz * c) / n;
  };
  const F = (d) => mapPath(d, onFace);
  const P = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`, poly = (pts, close) => `M ${pts.map(P).join(" L ")}${close ? " Z" : ""}`;
  // the head outline: each row's extent turned, the face's depth on the right, the skull's on the left
  const right = [], left = [];
  for (let y = H.top; y <= H.cy + 0.01; y += 4) {
    const a = H.widthAt(y) * c;
    right.push([500 + Math.hypot(a, H.zf(y) * s), y]);
    left.push([500 - Math.hypot(a, H.zb(y) * s), y]);
  }
  const contour = poly([...right, ...[...left].reverse()], true);
  // hair: its volume row by row (wider than the head, deeper at the back), drawn behind the head
  const h = g.hair, shapes = [h.front, h.back].filter(Boolean), reachF = reachOf(h.front), reachB = h.back ? reachOf(h.back) : reachF;
  const ys = shapes.flatMap((d) => flatten(d, 32).flatMap((sp) => sp.pts.map((q) => q[1])));
  const hairTop = Math.min(...ys), backBottom = Math.max(...flatten(h.back ?? h.front, 32).flatMap((sp) => sp.pts.map((q) => q[1])));
  const fringe = flatten(h.edge, 32).flatMap((sp) => sp.pts), fringeLow = Math.max(...fringe.map((q) => q[1]));
  const rows = [];
  // short hair still covers the back of the skull down to the nape (below the ear), not just the crown
  const nape = g.mouthY + 20, hairEnd = Math.max(backBottom, nape);
  for (let y = hairTop; y <= hairEnd + 0.01; y += 6) rows.push([y, Math.max(reachF(y), reachB(y), y <= H.cy ? H.widthAt(y) : 0)]);
  const sm = rows.map(([y], i) => { const w = rows.slice(Math.max(0, i - 3), i + 4); return [y, w.reduce((a, q) => a + q[1], 0) / w.length]; });   // smooth the steps
  const vr = [], vl = [];
  for (const [y, R] of sm) {
    if (R <= 0) continue;
    // the crown is about as deep as it is wide; lower down the hair lies on the skull (front and back fade in turn)
    const fade = (a, b) => Math.min(1, Math.max(0, (b - y) / (b - a)));
    const Df = y <= fringeLow ? Math.max(H.zfBase(clampY(y)) + pad, 0.95 * R * fade(400, fringeLow)) : 0;
    const Db = Math.max(H.zb(clampY(y)) + pad, 0.98 * R * fade(430, 560));
    vr.push([500 + Math.hypot(R * c, Df * s), y]); vl.push([500 - Math.hypot(R * c, Db * s), y]);
  }
  let outline = [...vr, ...[...vl].reverse()];
  if (f.hair === "spiky") {   // spikes stand out from the crown and the back, as the front view's do
    // resample the smoothed outline every 28 units; above the hairline every other point is a spike tip, out along
    // the outline's normal, so the crown reads as triangles from every side
    const resample = (pts, step) => {
      const out = [pts[0]];
      for (let i = 1, carry = 0; i < pts.length; i++) {
        const [a0, b0] = pts[i - 1], [a1, b1] = pts[i], L = Math.hypot(a1 - a0, b1 - b0);
        for (let t = step - carry; t <= L; t += step) out.push([a0 + ((a1 - a0) * t) / L, b0 + ((b1 - b0) * t) / L]);
        carry = (carry + L) % step;
      }
      return out;
    };
    const fine = resample(outline, 6), nf = fine.length;
    const smooth = fine.map((_, i) => { let sx = 0, sy = 0; for (let k = -8; k <= 8; k++) { const q = fine[(i + k + nf) % nf]; sx += q[0]; sy += q[1]; } return [sx / 17, sy / 17]; });
    const coarse = resample(smooth, 28), nc = coarse.length;
    outline = coarse.map((q, i) => {
      if (q[1] > 470 || i % 2 === 0) return q;
      const pv = coarse[(i - 1 + nc) % nc], nx = coarse[(i + 1) % nc], tx = nx[0] - pv[0], ty = nx[1] - pv[1], l = Math.hypot(tx, ty) || 1;
      let nrm = [ty / l, -tx / l];
      if (nrm[0] * (q[0] - 500) + nrm[1] * (q[1] - 520) < 0) nrm = [-nrm[0], -nrm[1]];
      return [q[0] + nrm[0] * 46, q[1] + nrm[1] * 46];
    });
  }
  const volume = poly(outline, true);
  // the hairline: the fringe across the face (turned with it), then down the side of the head to the back hair's end
  const hairY = Math.max(H.top, Math.min(1000, hairEnd));
  let fr = fringe.map(([x, y]) => onFaceHair(x, y));
  if (yaw > 50) fr = fr.map((_, i) => { const w = fr.slice(Math.max(0, i - 4), i + 5); return [w.reduce((a, q) => a + q[0], 0) / w.length, w.reduce((a, q) => a + q[1], 0) / w.length]; });   // a zigzag fringe folds up seen side-on
  function onFaceHair(x, y) { return turn(x, y, Math.max(reachF(y), H.widthAt(y), Math.abs(x - 500)), H.zfBase(clampY(y)) + pad); }
  if (fr[0][0] < fr[fr.length - 1][0]) fr.reverse();   // from the face side across to the side of the head
  const sideX = (y) => 500 - H.widthAt(y) * c, temple = fr[fr.length - 1];
  // down the side of the head, curving back behind the ear, to the jaw or the back hair's end
  const sideLine = [];
  for (let y = temple[1]; y <= Math.min(hairY, H.cy); y += 8) sideLine.push([Math.min(temple[0], sideX(y)) - 0.32 * s * (y - temple[1]), y]);
  if (sideLine.length && hairY > H.cy) sideLine.push([sideLine[sideLine.length - 1][0], hairY]);
  const region = poly([[1100, -100], [1100, fr[0][1]], ...fr, ...sideLine, [-100, hairY], [-100, -100]], true);
  // the outline is inked where the hair doesn't cover it: the face side, the chin, and the nape below the back hair
  const lineL = left.filter(([, y]) => y >= Math.max(430, hairY)), lineR = right.filter(([, y]) => y >= 430);
  const contourLine = poly([...lineL, ...[...lineR].reverse()].length ? [...lineL, ...[...lineR].reverse()] : lineR, false);
  // the near ear, on the side of the head, once it has turned enough to show
  const ey = (g.eye.y + g.mouthY - 40) / 2, ex = sideX(ey) + 0.1 * hw * s, ew = 8 + 22 * s;
  const ear = yaw >= 15 ? { fill: oval(ex, ey, ew, 50), line: `M ${ex + ew * 0.2} ${ey - 30} C ${ex - ew * 0.7} ${ey - 26} ${ex - ew * 0.6} ${ey + 22} ${ex + ew * 0.1} ${ey + 28}` } : null;
  // eyes: each keeps its place on the eye line; the far one narrows and hides once it turns away
  const e = g.eye, vis = e.x.map((x) => facing(x, e.y) > 0.12), cx = e.x.map((x) => onFace(x, e.y)[0]);
  const sx = e.x.map((x) => Math.abs(onFace(x + e.ew, e.y)[0] - onFace(x - e.ew, e.y)[0]) / (2 * e.ew));
  // the mouth shortens with the turn but keeps a readable width, its near corner on the outline
  const mw = Math.max(0.35, c), mx = onFace(500, g.mouthY)[0] - 56 * mw * s * s;
  const M = (d) => mapPath(d, (x, y) => [mx + (x - 500) * mw, y]);
  const hairPt = (x, y) => turn(x, y, Math.max(reachF(y), H.widthAt(y), Math.abs(x - 500)), y < H.top + 40 ? Math.max(0.95 * reachF(y), H.zfBase(clampY(y)) + pad) : H.zfBase(clampY(y)) + pad);
  const strands = yaw > 60 ? [] : h.strands.filter((d) => +d.match(pairs)[0].split(/\s+/)[1] <= 500).map((d) => mapPath(d, hairPt));
  return {
    ...g, yaw, contour, contourLine, F, M, facing, nose: yaw <= 65, ear, cap: { region },
    hair: { ...h, back: volume, backLine: volume, front: null, lines: [], edge: poly(fr, false), side: sideLine.length > 1 ? poly(sideLine.filter(([, y]) => y <= H.cy), false) : null, strands, shine: false },
    foreheadShadow: yaw < 30 ? F(g.foreheadShadow) : null,   // past three-quarter the fringe's shadow would band the side of the head
    eye: { ...e, vis, cx, sx },
  };
}

function mouth(f, g) {
  const y = g.mouthY;
  if (f.mouth && f.mouth !== "rest") return {
    closed: { line: `M 462 ${y + 4} C 484 ${y + 8} 516 ${y + 8} 538 ${y + 4}` },
    small: { shape: oval(500, y + 6, 22, 9) },
    a: { shape: `M 452 ${y - 6} C 474 ${y - 12} 526 ${y - 12} 548 ${y - 6} C 554 ${y + 60} 446 ${y + 60} 452 ${y - 6} Z` },
    e: { shape: `M 446 ${y - 2} C 474 ${y - 8} 526 ${y - 8} 554 ${y - 2} C 540 ${y + 22} 460 ${y + 22} 446 ${y - 2} Z` },
    i: { shape: `M 450 ${y - 6} C 476 ${y + 2} 524 ${y + 2} 550 ${y - 6} C 540 ${y + 24} 460 ${y + 24} 450 ${y - 6} Z` },
    o: { shape: oval(500, y + 10, 26, 32) },
    u: { shape: oval(500, y + 6, 13, 15) },
  }[f.mouth];
  return {
    neutral: { line: `M 466 ${y} C 488 ${y + 8} 512 ${y + 8} 534 ${y}`, lips: `M 442 ${y} C 470 ${y - 16} 488 ${y - 10} 500 ${y - 2} C 512 ${y - 10} 530 ${y - 16} 558 ${y} C 532 ${y + 40} 468 ${y + 40} 442 ${y} Z` },
    happy: { shape: `M 438 ${y - 10} C 470 ${y + 4} 530 ${y + 4} 562 ${y - 10} C 552 ${y + 50} 448 ${y + 50} 438 ${y - 10} Z` },
    angry: { line: `M 452 ${y + 14} C 476 ${y - 8} 524 ${y - 8} 548 ${y + 14}` },
    surprised: { shape: oval(500, y + 6, 22, 28) },
  }[f.expression];
}

/** Where the fringe ends above the eye, or -Infinity with no fringe there. */
function fringeAbove(g) {
  if (!g.hair.edge) return -Infinity;
  const pts = flatten(g.hair.edge, 32).flatMap((sp) => sp.pts).filter(([x]) => Math.abs(x - 398) < 60);
  return pts.length ? Math.max(...pts.map((q) => q[1])) : -Infinity;
}
function brows(f, g) {
  // above the eye; if the fringe would hide them, just below its edge (never closer than 14 to the lash line)
  const base = g.eye.y - g.eye.eh - 30, lowest = g.eye.y - g.eye.eh - 14, fr = fringeAbove(g);
  return browPaths(f, fr + 22 > base ? Math.min(fr + 22, lowest) : base);
}
function browPaths(f, by) {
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
  if (f.bust !== false) { p.fill(g.neck, c.skin); p.fill(g.body, c.body); }
  p.fill(g.contour, c.skin);
  if (g.ear) p.fill(g.ear.fill, c.skin);
  const F = g.F, side = (x) => e.vis[x < 500 ? 0 : 1];
  if (!manga && f.extras.includes("blush")) for (const x of [352, 648]) if (side(x)) p.fill(F(oval(x, 650, 44, 22)), "#f6a0a8");
  for (const [i, x] of (e.closed ? [] : e.x).entries()) {
    if (!e.vis[i]) continue;
    const white = F(oval(x, e.y, e.ew, e.eh)), ix = x + (x < 500 ? 6 : -6);
    p.fill(white, "#ffffff");
    p.fill(F(oval(ix, e.y + 4, e.ir, e.ir * 1.2)), c.iris, white);
    p.fill(F(oval(ix, e.y + 6, e.ir * 0.47, e.ir * 0.6)), INK, white);
  }
  const m = mouth(f, g);
  if (!manga && m.lips) p.fill(g.M(m.lips), POP.lips);
  if (m.shape) p.fill(g.M(m.shape), c.mouth);
  if (f.extras.includes("freckles")) for (const [x, y] of [[420, 640], [440, 662], [400, 664], [580, 640], [560, 662], [600, 664]]) if (side(x)) p.fill(F(oval(x, y, 5, 5)), manga ? INK : "#b0522c");
  if (g.cap) p.fill(g.contour, c.hair, g.cap.region);   // turned: the hair over the skull, above the hairline
  else p.fill(g.hair.front, c.hair);
  return g;
}

/** Ink lines over everything (anime line weights for manga; heavier for pop). */
export function drawInk(p, f, style) {
  const g = faceGeometry(f), manga = style === "manga", e = g.eye, [ex] = e.x, w = (a, b) => (manga ? a : b);
  const flat = { wobble: 0 };
  if (f.bust !== false) {
    p.stroke(g.body, w(10, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
    for (const x of [438, 562]) p.stroke(`M ${x} ${g.cy - 40} L ${x} 880`, w(6, 10), { taper: [0, 0.3], ...flat });
  }
  p.stroke(g.contourLine, w(11, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
  if (g.ear) { p.stroke(g.ear.fill, w(8, 12), { taper: [0, 0], wobble: 0.3 }); p.stroke(g.ear.line, w(5, 8), { taper: [0.2, 0.4], ...flat }); }
  const F = g.F, pair = (d) => both(d).filter((_, i) => e.vis[i]).map(F);
  for (const d of g.hair.lines) p.stroke(d, w(10, 16), { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] });
  p.stroke(g.hair.edge, w(8, 12), { taper: [0.05, 0.05], wobble: 0.3 });
  if (g.hair.side) p.stroke(g.hair.side, w(8, 12), { taper: [0.05, 0.05], wobble: 0.3 });
  for (const d of g.hair.strands) p.stroke(d, w(6, 8), { taper: [0.15, 0.85], wobble: 0.3 });
  // brows still under the fringe (no room below it) are drawn over the hair, with a thin skin-coloured edge
  const browW = w(f.expression === "angry" ? 10 : 8, f.expression === "angry" ? 22 : 18), overHair = fringeAbove(g) + 22 > g.eye.y - g.eye.eh - 14;
  for (const d of brows(f, g).filter((_, i) => e.vis[i]).map(F)) {
    if (overHair) p.stroke(d, browW + 10, { taper: [0.3, 0.6], ...flat, color: style === "manga" ? "#ffffff" : f.colours.skin ?? POP.skin });
    p.stroke(d, browW, { taper: [0.3, 0.6], ...flat });
  }
  // eyes: an upper lash with a flick at the outer corner, a lower lid, the iris ring
  const top = e.eh + 9;
  if (e.closed) {   // a shut eye: one lash curve, bowed down, with the flick at the outer corner
    for (const d of pair(`M ${ex - e.ew} ${e.y - 6} C ${ex - e.ew + 26} ${e.y + 12} ${ex + e.ew - 24} ${e.y + 12} ${ex + e.ew} ${e.y - 6}`)) p.stroke(d, w(14, 16), { taper: [0.1, 0.4], ...flat });
    for (const d of pair(`M ${ex - e.ew} ${e.y - 6} L ${ex - e.ew - 18} ${e.y - 16}`)) p.stroke(d, w(8, 12), { taper: [0, 0.9], ...flat });
  } else {
  for (const d of pair(`M ${ex - e.ew} ${e.y - 4} C ${ex - e.ew + 24} ${e.y - top} ${ex + e.ew - 22} ${e.y - top - 2} ${ex + e.ew} ${e.y - 10}`)) p.stroke(d, w(16, 18), { taper: [0.05, 0.5], ...flat });
  for (const d of pair(`M ${ex - e.ew} ${e.y - 4} L ${ex - e.ew - 18} ${e.y - 20}`)) p.stroke(d, w(8, 12), { taper: [0, 0.9], ...flat });
  if (!manga) for (const i of [0, 1, 2]) for (const d of pair(`M ${ex - e.ew + 10 + i * 18} ${e.y - e.eh - 2 - i * 3} L ${ex - e.ew + 2 + i * 18} ${e.y - e.eh - 26 - i * 3}`)) p.stroke(d, 6, { taper: [0, 0.9], ...flat });
  for (const d of pair(`M ${ex - e.ew + 14} ${e.y + e.eh - 6} C ${ex - 10} ${e.y + e.eh + 6} ${ex + 20} ${e.y + e.eh + 6} ${ex + e.ew - 10} ${e.y + e.eh - 10}`)) p.stroke(d, 4.5, { taper: [0.35, 0.35], ...flat });
  }
  // nose and mouth
  if (!g.nose) { /* in profile the nose is the bump on the outline */ }
  else if (manga) p.stroke(F(`M 506 ${g.mouthY - 92} L 494 ${g.mouthY - 68}`), 4.5, { taper: [0.2, 0.2], ...flat });
  else p.stroke(F(`M 500 ${g.mouthY - 128} C 490 ${g.mouthY - 92} 482 ${g.mouthY - 68} 500 ${g.mouthY - 56} C 512 ${g.mouthY - 50} 524 ${g.mouthY - 56} 530 ${g.mouthY - 64}`), 8, { taper: [0.2, 0.3], ...flat });
  const m = mouth(f, g);
  if (m.shape) p.stroke(g.M(m.shape), w(5, 8), { taper: [0, 0], ...flat });
  else if (!manga && m.lips) { p.stroke(g.M(m.lips), 8, { taper: [0, 0], ...flat }); p.stroke(g.M(`M 446 ${g.mouthY + 2} C 470 ${g.mouthY + 12} 530 ${g.mouthY + 12} 554 ${g.mouthY + 2}`), 5, { taper: [0.2, 0.2], ...flat }); }
  else p.stroke(g.M(m.line), w(5, 9), { taper: [0.3, 0.3], ...flat });
  if (manga && f.extras.includes("blush")) for (const i of [0, 1, 2]) for (const d of pair(`M ${352 + i * 16} 640 L ${340 + i * 16} 660`)) p.stroke(d, 4, { taper: [0.3, 0.3], ...flat });
  if (f.extras.includes("glasses")) {
    const rw = e.ew + 20, rh = Math.max(e.eh, 34) + 20;
    for (const [i, x] of e.x.entries()) if (e.vis[i]) p.stroke(F(oval(x, e.y, rw, rh)), w(6, 9), { taper: [0, 0], ...flat });
    p.stroke(F(`M ${ex + rw} ${e.y - 6} Q 500 ${e.y - 22} ${1000 - ex - rw} ${e.y - 6}`), w(6, 9), { taper: [0, 0], ...flat });
    for (const d of pair(`M ${ex - rw} ${e.y - 8} L ${g.L + 6} ${e.y - 18}`)) p.stroke(d, w(6, 9), { taper: [0, 0], ...flat });
  }
  return g;
}

/** The print screens for a style: each a halftone layer, its ink, and the shapes it is cut to. */
export function faceScreens(f, style) {
  const g = faceGeometry(f), bust = f.bust !== false, under = bust ? [g.contour, g.neck, g.body] : [g.contour], hair = [], m = mouth(f, g);
  const features = [...(g.eye.closed ? [] : g.eye.x.filter((_, i) => g.eye.vis[i]).map((x) => g.F(oval(x, g.eye.y, g.eye.ew, g.eye.eh)))), ...(m.shape ? [g.M(m.shape)] : []), ...(style === "pop" && m.lips ? [g.M(m.lips)] : [])];
  if (style === "manga") {
    const dots = (level, cell = 0.009) => ({ mode: "screen-dots", cell, level }), ink = INK;
    if (g.hair.back) hair.push({ layer: dots(0.42), ink, add: [g.hair.back], minus: under });
    const cap = g.cap ? { add: [g.contour], within: [g.cap.region] } : { add: [g.hair.front] }, capShape = g.cap ? g.cap.region : g.hair.front;
    hair.push({ layer: dots(0.42), ink, ...cap });
    if (g.hair.shadow && g.foreheadShadow) hair.push({ layer: dots(0.22, 0.008), ink, add: [g.foreheadShadow], within: [g.contour], minus: [capShape] });
    if (bust) hair.push({ layer: { mode: "screen-lines", cell: 0.008, angle: 45, level: 0.35 }, ink, add: [g.neckShadow, g.body] });
    return hair;
  }
  const hairDots = f.colours.hair ? INK : POP.hairDots, hairLevel = f.colours.hair ? 0.25 : 0.6;
  hair.push({ layer: { colors: "ink", cell: 0.012, level: 0.22 }, ink: POP.dots, add: bust ? [g.contour, g.neck] : [g.contour], minus: [...(bust ? [g.body] : []), ...features, ...(g.cap ? [g.cap.region] : [])] });
  const capP = g.cap ? { add: [g.contour], within: [g.cap.region] } : { add: [g.hair.front] }, capShapeP = g.cap ? g.cap.region : g.hair.front;
  if (g.hair.shadow && g.foreheadShadow) hair.push({ layer: { colors: "ink", cell: 0.012, level: 0.5 }, ink: POP.dots, add: [g.foreheadShadow], within: [g.contour], minus: [capShapeP, ...features] });
  if (g.hair.back) hair.push({ layer: { mode: "tone", colors: "ink", cell: 0.012, level: hairLevel, direction: "vertical" }, ink: hairDots, add: [g.hair.back], minus: under });
  hair.push({ layer: { mode: "tone", colors: "ink", cell: 0.012, level: hairLevel, direction: "vertical" }, ink: hairDots, ...capP });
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

/** The face itself (fills, screens, ink, catchlights) onto a 1000 x 1000 context. */
function paintFace(g, f, style, seed, screens) {
  const manga = style === "manga";
  g.drawImage(penCanvas((p) => drawFills(p, f, style, { screens }), seed), 0, 0);
  if (screens) for (const sc of faceScreens(f, style)) g.drawImage(screenCanvas(sc, seed), 0, 0);
  const geo = faceGeometry(f);
  g.drawImage(penCanvas((p) => drawInk(p, f, style), seed), 0, 0);
  // catchlights on top; manga adds a second one and a shine band on round hair
  g.fillStyle = "#ffffff";
  g.fillStyle = "#ffffff";
  for (const [i, x] of (geo.eye.eh >= 12 ? geo.eye.cx : []).entries()) {
    if (!geo.eye.vis[i]) continue;
    const r = geo.eye.ir * (manga ? 0.36 : 0.3), k = Math.min(1, geo.eye.sx[i]);
    g.beginPath(); g.ellipse(x - 6 * k, geo.eye.y - Math.min(14, geo.eye.eh * 0.4), r * k, r, 0, 0, Math.PI * 2); g.fill();
    if (manga && geo.eye.eh >= 30) { g.beginPath(); g.ellipse(x + 14 * k, geo.eye.y + geo.eye.eh * 0.45, r * 0.42 * k, r * 0.42, 0, 0, Math.PI * 2); g.fill(); }
  }
  if (manga && geo.hair.shine && Math.abs(geo.yaw) < 20) {
    g.strokeStyle = "#ffffff"; g.lineCap = "round"; g.lineWidth = 9;
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.18 + i * 0.095); g.beginPath(); g.ellipse(500, 470, 226 * geo.k, 238, 0, a, a + Math.PI * 0.06); g.stroke(); }
  }
  return geo;
}

/** Skull top on the page: the head contour's highest point (hair goes above it). */
export const SKULL_TOP = 288;

/**
 * A head alone, for a body to wear: no neck or shoulders, on a transparent 1000 x 1000 canvas.
 * Returns { canvas, face, chin, skull, hw }: the chin and skull top y and the half width, in page units.
 */
export function drawHead(input, { style = "manga", seed = 7, screens = HAS_SCREENS, state = {}, yaw = 0 } = {}) {
  if (!FACE_STYLES.includes(style)) throw new Error(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`);
  const { face: base } = typeof input === "string" ? parseFace(input) : normalizeFace(input);
  if (state.mouth != null && !MOUTHS.includes(state.mouth)) throw new Error(`unknown mouth "${state.mouth}" (known: ${MOUTHS.join(", ")})`);
  if (state.expression != null && !FACE_PARTS.expression.includes(state.expression)) throw new Error(`unknown expression "${state.expression}"`);
  const f = { ...base, ...(state.expression ? { expression: state.expression } : {}), mouth: state.mouth ?? "rest", blink: state.blink ?? 0, bust: false, yaw };
  const canvas = createCanvas(S, S), geo = paintFace(canvas.getContext("2d"), f, style, seed, screens);
  return { canvas, face: base, chin: geo.cy, skull: SKULL_TOP, hw: 500 - geo.L };
}

/** Draw a face. Returns { canvas, face, notes }. background: "auto" (focus lines for manga, a starburst for pop), "plain" or "none". */
/** state: { mouth (MOUTHS), blink (0 open .. 1 shut), expression } for one frame of animation. */
export function drawPortrait(input, { style = "manga", size = S, background = "auto", seed = 7, screens = HAS_SCREENS, state = {}, yaw = 0 } = {}) {
  if (!FACE_STYLES.includes(style)) throw new Error(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`);
  const { face: base } = typeof input === "string" ? parseFace(input) : normalizeFace(input), notes = [];
  if (state.mouth != null && !MOUTHS.includes(state.mouth)) throw new Error(`unknown mouth "${state.mouth}" (known: ${MOUTHS.join(", ")})`);
  if (state.expression != null && !FACE_PARTS.expression.includes(state.expression)) throw new Error(`unknown expression "${state.expression}"`);
  const f = { ...base, ...(state.expression ? { expression: state.expression } : {}), mouth: state.mouth ?? "rest", blink: state.blink ?? 0, yaw };
  if (!screens) notes.push(`flat shading: print screens need animspec 0.18.0 or later (this is vocabulary ${VOCABULARY_VERSION})`);
  const manga = style === "manga", out = createCanvas(S, S), g = out.getContext("2d");
  if (background === "none") { /* transparent: the caller's page shows through */ }
  else if (background === "plain") { g.fillStyle = manga ? "#ffffff" : POP.paper; g.fillRect(0, 0, S, S); }
  else if (manga) g.drawImage(spec({ background: "white", layers: [{ type: "speed-lines", mode: "focus", y: 0.5, inner: 0.42, drive: "none" }] }, seed), 0, 0);
  else if (screens) g.drawImage(spec({ profile: "pop", background: "white", layers: [{ type: "halftone", colors: "cyan,yellow", level: 0.42, cell: 0.03, drive: "none" }, { type: "burst", y: 0.52, size: 1.25, spikes: 24, jag: 0.22, fill: "yellow", drive: "none" }] }, seed), 0, 0);
  else { g.fillStyle = POP.hair; g.fillRect(0, 0, S, S); }
  paintFace(g, f, style, seed, screens);
  if (size === S) return { canvas: out, face: base, notes };
  const small = createCanvas(size, size);
  small.getContext("2d").drawImage(out, 0, 0, size, size);
  return { canvas: small, face: base, notes };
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
/** The turnaround check: each face at yaw 0, 40, 90, -40, -90 in a row, to see it is the same face from every side. */
export const TURNAROUND_YAWS = [0, 40, 90, -40, -90];
export function turnaroundSheet({ style = "manga", faces = SAMPLE_FACES, tile = 220, screens = HAS_SCREENS } = {}) {
  const c = createCanvas(TURNAROUND_YAWS.length * tile, faces.length * tile), g = c.getContext("2d");
  g.fillStyle = style === "manga" ? "#ffffff" : POP.paper; g.fillRect(0, 0, c.width, c.height);
  faces.forEach((d, r) => TURNAROUND_YAWS.forEach((yaw, i) => g.drawImage(drawPortrait(d, { style, size: tile, screens, yaw, background: "plain" }).canvas, i * tile, r * tile)));
  return c;
}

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

// ---- animation -------------------------------------------------------------------------------------------------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Blink times: every 2.2-5 s, seeded, so the same face blinks the same way every render. */
export function blinkTimes(duration, seed = 7) { const r = rng(seed), out = []; for (let t = 0.8 + r() * 1.5; t < duration - 0.3; t += 2.2 + r() * 2.8) out.push(+t.toFixed(3)); return out; }
/** How shut the eyes are at t: a blink closes over 2 frames, holds 1, opens over 2 (about 0.2 s at 24 fps). */
export function blinkAt(times, t, fps = 24) {
  const d = 1 / fps;
  for (const b of times) { const k = (t - b) / d; if (k >= 0 && k < 5) return [0.5, 1, 1, 0.5, 0.2][Math.floor(k)]; }
  return 0;
}
/** expressions: [{ t, expression }] (sorted or not); the last one at or before t wins, else the face's own. */
export function expressionAt(expressions = [], t) { let e = null; for (const x of [...expressions].sort((a, b) => a.t - b.t)) if (x.t <= t) e = x.expression; return e; }
/** Each frame's state, from word timings (speech), expression changes and blinks. */
export function faceTimeline({ words = [], expressions = [], duration, fps = 24, seed = 7 }) {
  const end = duration ?? Math.max(1, ...words.map((w) => w.t1 + 0.8)), blinks = blinkTimes(end, seed), frames = [];
  for (let i = 0, n = Math.round(end * fps); i < n; i++) {
    const t = i / fps;
    frames.push({ mouth: VISEME_MOUTH[visemeAt(words, t)] ?? "rest", blink: blinkAt(blinks, t, fps), expression: expressionAt(expressions, t) });
  }
  return frames;
}
/** Parse "0:neutral, 2.5:happy" into [{ t, expression }]. */
export function parseExpressions(text = "") {
  return String(text).split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^([\d.]+)\s*:\s*(\w+)$/); if (!m) throw new Error(`expression change "${x}" should be seconds:expression`);
    if (!FACE_PARTS.expression.includes(m[2])) throw new Error(`unknown expression "${m[2]}" (known: ${FACE_PARTS.expression.join(", ")})`);
    return { t: Number(m[1]), expression: m[2] };
  });
}
/** A talking, blinking face as an MP4 (square). Frames are cached by state, so only distinct states are drawn.
 *  Kept under its name only if it passes the flash check. */
export async function renderTalk(input, out, { words = [], expressions = [], audio, style = "manga", size = 720, fps = 24, seed = 7, background = "auto" } = {}) {
  const duration = audio ? Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio]).toString()) : undefined;
  const frames = faceTimeline({ words, expressions, duration, fps, seed }), cache = new Map();
  const unchecked = out.replace(/\.mp4$/i, "") + ".unchecked.mp4", audioIn = audio ? ["-i", audio] : ["-f", "lavfi", "-t", String(frames.length / fps), "-i", "anullsrc=r=48000:cl=stereo"];
  const ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${size}x${size}`, "-r", String(fps), "-i", "-", ...audioIn, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", unchecked]);
  let err = ""; ff.stderr.on("data", (d) => (err += d));
  const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c ? no(new Error(`ffmpeg exited ${c}: ${err.slice(-300)}`)) : ok())); });
  for (const st of frames) {
    const key = `${st.expression}|${st.mouth}|${st.blink}`;
    if (!cache.has(key)) { const c = drawPortrait(input, { style, size, seed, background, state: st }).canvas; cache.set(key, Buffer.from(c.getContext("2d").getImageData(0, 0, size, size).data.buffer)); }
    if (!ff.stdin.write(cache.get(key))) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await done;
  const flash = await checkFlash(unchecked);
  if (!flash.pass) return { video: unchecked, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(unchecked, out);
  return { video: out, pass: true, frames: frames.length, seconds: +(frames.length / fps).toFixed(3), drawn: cache.size };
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
    const r = drawPortrait(face, { style, size: Number(flag("size", S)), background: rest.includes("--plain") ? "plain" : "auto", yaw: Number(flag("yaw", 0)) });
    fs.writeFileSync(out, await r.canvas.encode("png"));
    for (const n of r.notes) console.error(`note: ${n}`);
    console.log(`${out}: ${describeFace(face)} (${style})`);
    process.exit(0);
  }
  if (cmd === "turnaround") {
    const [out] = rest;
    if (!out) fail("usage: face.mjs turnaround <out.png> [--style manga|pop]", 2);
    fs.writeFileSync(out, await turnaroundSheet({ style }).encode("png"));
    console.log(out);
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
  if (cmd === "talk") {
    const [text, wordsFile, out] = rest;
    if (!text || !wordsFile || !out) fail('usage: face.mjs talk "<face>" <words.json> <out.mp4> [--audio voice.wav] [--expressions "0:neutral,2.5:happy"] [--style manga|pop] [--size 720] [--plain]', 2);
    const { face, problems } = parseFace(text);
    if (problems.length) fail(problems.join("\n       "), 2);
    const w = JSON.parse(fs.readFileSync(wordsFile, "utf8")), words = Array.isArray(w) ? w : w.words ?? [];
    let expressions; try { expressions = parseExpressions(flag("expressions", "")); } catch (e) { fail(e.message, 2); }
    const r = await renderTalk(face, out, { words, expressions, audio: flag("audio"), style, size: Number(flag("size", 720)), background: rest.includes("--plain") ? "plain" : "auto" });
    if (!r.pass) fail(`flash check failed; kept as ${r.video}: ${JSON.stringify(r.hits)}`, 3);
    console.log(`${out}: ${r.seconds} s, ${r.frames} frames (${r.drawn} distinct drawn), flash check passed`);
    process.exit(0);
  }
  fail('usage: face.mjs parts | draw "<face>" <out.png> [--style manga|pop] [--size N] [--plain] | sheet <out.png> [--style manga|pop] | talk "<face>" <words.json> <out.mp4> [--audio voice.wav] [--expressions ...]', 2);
}
