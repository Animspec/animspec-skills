// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Early-90s cel anime: long faces with pointed chins, tall angular eyes with a heavy upper lid and a banded iris,
// big hair built from sharp clumps with a hard highlight band, thick lines, hard two-tone shading. Same layers as
// anime.mjs (body, eyes sheet, mouth sheet), so packs and videos use it the same way.
import { createCanvas } from "@napi-rs/canvas";

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, "0")).join("");
/** 90s cel: a deeper, purple-leaning shadow and a pale, slightly warm highlight. */
export const ramp90 = (c) => ({ dark: mix(mix(c, "#3a1850", 0.32), "#000000", 0.28), base: c, light: mix(c, "#fff8f0", 0.42) });
const P = (g, pts, close = true) => { g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.length === 6 ? g.bezierCurveTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.lineTo(...p); } if (close) g.closePath(); };
const ink = (g, d, fill, w = 5) => { if (fill) { g.fillStyle = fill; g.fill(); } g.lineJoin = "miter"; g.miterLimit = 3; g.lineCap = "round"; g.lineWidth = w; g.strokeStyle = d.line; g.stroke(); };
const W = 512;

// Hair: a back mass and a fringe of sharp clumps. Each style is clump tips: [x, y] along the hairline.
const FRINGE = {
  long: [[168, 236], [180, 170], [204, 214], [222, 156], [244, 208], [262, 150], [286, 204], [306, 160], [322, 214], [340, 176], [346, 240]],
  spiky: [[164, 220], [168, 150], [196, 196], [210, 120], [238, 186], [262, 108], [284, 182], [312, 124], [324, 196], [354, 150], [350, 226]],
  bob: [[168, 232], [178, 176], [210, 210], [232, 168], [256, 206], [280, 166], [304, 208], [330, 174], [344, 232]],
  puff: [[170, 212], [190, 172], [214, 198], [236, 164], [258, 192], [282, 162], [304, 194], [326, 170], [342, 212]],
};
function hairBack(g, d) { const h = ramp90(d.hair.color), st = d.hair.style;
  if (st === "long") { P(g, [[150, 200], [120, 300], [138, 470], [190, 420], [180, 500], [232, 440], [256, 512], [280, 440], [332, 500], [322, 420], [374, 470], [392, 300], [362, 200], [380, 80], [256, 40], [132, 80]]); ink(g, d, h.base); }
  else if (st === "puff") { const C = [[150, 196, 58], [176, 120, 62], [226, 74, 64], [286, 74, 64], [336, 120, 62], [362, 196, 58], [256, 150, 110]];
    g.fillStyle = d.line; for (const [x, y, r] of C) { g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill(); } g.fillStyle = h.base; for (const [x, y, r] of C) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.lineWidth = 4; g.strokeStyle = d.line; for (const [x, y, r] of C.slice(0, 6)) { g.beginPath(); g.arc(x, y, r * 0.62, Math.PI * 1.1, Math.PI * 1.75); g.stroke(); }
    g.fillStyle = h.light; for (const [x, y, r] of C.slice(1, 5)) { P(g, [[x - r * 0.6, y - r * 0.25], [x - r * 0.2, y - r * 0.72], [x + r * 0.1, y - r * 0.6], [x - r * 0.35, y - r * 0.2]]); g.fill(); } return; }
  else if (st === "spiky") { P(g, [[154, 230], [110, 170], [150, 150], [126, 70], [196, 96], [222, 20], [262, 80], [320, 14], [326, 88], [396, 70], [366, 150], [406, 176], [358, 232]]); ink(g, d, h.base); }
  else { P(g, [[150, 260], [140, 120], [256, 60], [372, 120], [362, 260], [330, 300], [182, 300]]); ink(g, d, h.base); }
  g.save(); g.clip(); g.fillStyle = h.dark; P(g, [[256, 0], [512, 0], [512, 512], [330, 512], [356, 300], [300, 200]]); g.fill(); g.restore(); }
function hairFront(g, d) { const h = ramp90(d.hair.color), tips = FRINGE[d.hair.style] ?? FRINGE.bob;
  if (d.hair.style === "puff") { P(g, [[176, 212], [184, 160], [216, 132], [256, 124], [296, 132], [328, 160], [336, 212], [310, 178], [256, 170], [202, 178]]); ink(g, d, h.base); g.save(); g.clip(); g.fillStyle = h.light; P(g, [[204, 150], [232, 136], [244, 146], [216, 160]]); g.fill(); g.restore(); return; }
  const top = d.hair.style === "spiky" ? 96 : 112; P(g, [[tips[0][0] - 6, top + 40], ...tips, [tips.at(-1)[0] + 6, top + 40], [330, top], [256, top - 16], [182, top]]); ink(g, d, h.base);
  g.save(); g.clip(); g.fillStyle = h.dark; P(g, [[260, top], [400, top], [400, 260], [300, 200]]); g.fill();
  g.fillStyle = h.light; P(g, [[180, 150], [206, 136], [214, 150], [240, 132], [250, 146], [280, 128], [290, 142], [318, 130], [312, 146], [286, 150], [276, 160], [248, 156], [238, 168], [210, 160], [196, 172]]); g.fill(); g.restore(); }
function head(g, d) { const s = ramp90(d.skin);
  P(g, [[180, 190], [182, 262], [222, 322], [256, 352], [290, 322], [330, 262], [332, 190], [316, 140, 196, 140, 180, 190]]); ink(g, d, s.base);
  g.save(); g.clip(); g.fillStyle = s.dark; P(g, [[300, 150], [342, 150], [342, 360], [256, 360], [292, 318], [318, 262], [306, 200]]); g.fill(); P(g, [[160, 150], [352, 150], [352, 198], [300, 186], [256, 200], [212, 186], [160, 198]]); g.fill(); g.restore();
  for (const [x, s2] of [[180, -1], [332, 1]]) { P(g, [[x, 232], [x + s2 * 14, 226], [x + s2 * 16, 258], [x + s2 * 2, 270]]); ink(g, d, s.base, 4); }
  g.lineWidth = 3.5; g.strokeStyle = d.line; P(g, [[262, 262], [268, 292], [256, 296]], false); g.stroke(); g.fillStyle = s.dark; P(g, [[262, 266], [268, 292], [258, 294], [264, 280]]); g.fill(); }
function neck(g, d) { const s = ramp90(d.skin), t = ramp90(d.top.color);
  P(g, [[232, 330], [228, 372], [284, 372], [280, 330]]); ink(g, d, s.dark, 4);
  P(g, [[96, 512], [106, 420], [168, 378], [230, 364], [256, 400], [282, 364], [344, 378], [406, 420], [416, 512]]); ink(g, d, t.base);
  g.save(); g.clip(); g.fillStyle = t.dark; P(g, [[300, 370], [420, 400], [420, 512], [330, 512]]); g.fill(); g.fillStyle = t.light; P(g, [[120, 440], [170, 396], [196, 400], [140, 470]]); g.fill(); g.restore();
  if (d.top.style === "jacket") { g.lineWidth = 5; g.strokeStyle = d.line; P(g, [[230, 364], [206, 512]], false); g.stroke(); P(g, [[282, 364], [306, 512]], false); g.stroke(); P(g, [[230, 364], [256, 420], [282, 364]], false); g.stroke(); }
  else { P(g, [[200, 372], [226, 410], [286, 410], [312, 372], [290, 398], [222, 398]]); ink(g, d, t.light, 4); } }
/** Eyes: open, half, closed. Tall, angular, with a heavy upper lid that flicks out at the corner. */
function eyes(g, d, state, expr) { const e = ramp90(d.eyes);
  for (const s of [-1, 1]) { const cx = 256 + s * 44, cy = 246; g.save();
    const lift = expr === "surprised" ? -14 : expr === "determined" ? 8 : expr === "sad" ? -4 : 0, tilt = expr === "determined" ? 14 : expr === "sad" ? -12 : 4;
    g.fillStyle = mix(d.hair.color, "#000000", 0.25); P(g, [[cx - s * 26, cy - 46 + lift - tilt], [cx + s * 2, cy - 58 + lift], [cx + s * 30, cy - 50 + lift + tilt], [cx + s * 2, cy - 52 + lift]]); g.fill();
    if (state === "closed") { g.lineWidth = 6; g.strokeStyle = d.line; P(g, [[cx - s * 26, cy + 2], [cx, expr === "smile" ? cy - 14 : cy + 10], [cx + s * 30, cy - 2]], false); g.stroke(); g.restore(); continue; }
    const top = state === "half" ? cy - 6 : expr === "surprised" ? cy - 46 : expr === "determined" ? cy - 26 : cy - 38, bot = cy + 26;
    const inner = cx - s * 24, outer = cx + s * 30;
    P(g, [[inner, cy + 4], [inner + s * 6, top + 8], [cx + s * 8, top], [outer, cy - 8], [cx + s * 14, bot], [cx - s * 8, bot]]); g.fillStyle = "#fffaf4"; g.fill(); g.save(); g.clip();
    const ix = cx + s * 4, ir = expr === "surprised" ? 13 : 17; g.fillStyle = e.dark; g.beginPath(); g.ellipse(ix, cy - 4, ir, 34, 0, 0, 7); g.fill(); g.fillStyle = e.base; g.beginPath(); g.ellipse(ix, cy + 8, ir - 2, 22, 0, 0, 7); g.fill();
    g.fillStyle = e.light; P(g, [[ix - ir + 4, cy + 20], [ix, cy + 30], [ix + ir - 4, cy + 20], [ix, cy + 24]]); g.fill();
    g.fillStyle = d.line; g.beginPath(); g.ellipse(ix, cy + 2, 6, 14, 0, 0, 7); g.fill();
    g.fillStyle = "#ffffff"; P(g, [[ix - 12, cy - 22], [ix - 2, cy - 24], [ix - 4, cy - 6], [ix - 13, cy - 8]]); g.fill(); g.beginPath(); g.arc(ix + 8, cy + 16, 3.5, 0, 7); g.fill(); g.restore();
    g.fillStyle = d.line; P(g, [[inner - s * 2, cy + 6], [inner + s * 4, top + 2], [cx + s * 8, top - 8], [outer + s * 10, cy - 18], [outer + s * 2, cy - 4], [cx + s * 8, top + 6], [inner + s * 8, top + 12], [inner + s * 2, cy + 6]]); g.fill();
    g.lineWidth = 3; g.strokeStyle = d.line; P(g, [[cx - s * 6, bot], [cx + s * 16, bot - 2]], false); g.stroke(); g.restore(); } }
function mouth(g, d, shape) { g.lineWidth = 4; g.lineCap = "round"; g.strokeStyle = d.line; const y = 318;
  if (shape === "closed") { P(g, [[244, y], [268, y]], false); g.stroke(); return; }
  if (shape === "smile") { P(g, [[238, y - 4], [256, y + 8], [274, y - 4]], false); g.stroke(); return; }
  const h = shape === "wide" ? 20 : 10, w = shape === "wide" ? 14 : 10; P(g, [[256 - w, y - 2], [256, y + h], [256 + w, y - 2]]); ink(g, d, "#4a1420", 4);
  g.save(); g.clip(); g.fillStyle = "#c85060"; g.beginPath(); g.ellipse(256, y + h, w, h * 0.45, 0, 0, 7); g.fill(); g.restore(); }

const sheet = (n, draw) => { const c = createCanvas(W * n, W), g = c.getContext("2d"); for (let i = 0; i < n; i++) { g.save(); g.translate(i * W, 0); draw(g, i); g.restore(); } return c; };
export function bust90(d, expr = "neutral") {
  return { body: sheet(1, (g) => { hairBack(g, d); neck(g, d); head(g, d); hairFront(g, d); }), eyes: sheet(3, (g, i) => eyes(g, d, ["open", "half", "closed"][i], expr)), mouth: sheet(4, (g, i) => mouth(g, d, ["closed", "small", "wide", "smile"][i])) };
}
