// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Anime characters drawn with canvas paths: flat cel bands, a dark line, eye highlights. One design (a plain
// object) draws every view the same way, so a character stays on model. Layers share a canvas and an anchor:
// body (no eyes or mouth), eyes (a sheet: open, half, closed), mouth (a sheet: closed, small, wide, smile).
import { createCanvas } from "@napi-rs/canvas";

export const DESIGN = { name: "Ana", skin: "#8a5a3c", hair: { style: "puff", color: "#1d1426" }, eyes: "#e0a040", top: { style: "hoodie", color: "#2d3480" }, line: "#140c14", accent: "#ffd36b" };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, "0")).join("");
/** A cel ramp: shadow (cooler, darker), base, light. */
export const ramp = (c) => ({ dark: mix(mix(c, "#2a1a4a", 0.35), "#000000", 0.18), base: c, light: mix(c, "#fff4e0", 0.28) });
const P = (g, pts, close = true) => { g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.length === 6 ? g.bezierCurveTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.lineTo(...p); } if (close) g.closePath(); };
const fillLine = (g, d, fill, w = 4) => { g.fillStyle = fill; g.fill(); g.lineJoin = g.lineCap = "round"; g.lineWidth = w; g.strokeStyle = d.line; g.stroke(); };

// ---- the bust: 512 x 512, face centred at (256, 236), chin at about 330 ----
function hairBack(g, d) { const h = ramp(d.hair.color); g.fillStyle = h.base;
  if (d.hair.style === "puff") { const puffs = [[170, 160, 64], [212, 104, 64], [256, 88, 70], [300, 104, 64], [342, 160, 64], [180, 220, 58], [332, 220, 58], [256, 160, 96]]; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = h.dark; for (const [x, y, r] of puffs.slice(0, 7)) { g.beginPath(); g.arc(x + 10, y + 12, r * 0.7, 0, 7); g.fill(); } g.fillStyle = h.base; for (const [x, y, r] of puffs.slice(0, 7)) { g.beginPath(); g.arc(x - 6, y - 6, r * 0.66, 0, 7); g.fill(); } g.lineWidth = 4; g.strokeStyle = d.line; for (const [x, y, r] of puffs.slice(0, 5)) { g.beginPath(); g.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); } g.fillStyle = h.light; for (const [x, y] of [[206, 76], [250, 62], [298, 78]]) { P(g, [[x - 14, y + 8], [x, y - 4, x + 16, y + 4], [x, y + 2, x - 14, y + 8]]); g.fill(); } }
  else if (d.hair.style === "long") { P(g, [[150, 180], [130, 300, 140, 420], [200, 440], [312, 440], [372, 420, 382, 300], [362, 180], [340, 80, 172, 80, 150, 180]]); fillLine(g, d, h.base); }
  else { P(g, [[158, 200], [150, 110, 362, 110, 354, 200], [356, 260], [156, 260]]); fillLine(g, d, h.base); } }
function hairFront(g, d) { const h = ramp(d.hair.color);
  if (d.hair.style === "spiky") { P(g, [[160, 200], [176, 120], [200, 168], [222, 100], [248, 160], [276, 96], [296, 160], [326, 108], [336, 172], [356, 140], [352, 210], [300, 170], [256, 186], [210, 170]]); fillLine(g, d, h.base); }
  else if (d.hair.style === "bob" || d.hair.style === "long") { P(g, [[166, 214], [172, 140, 250, 124, 256, 128], [262, 124, 340, 140, 346, 214], [320, 172, 286, 166, 256, 180], [226, 166, 192, 172, 166, 214]]); fillLine(g, d, h.base); }
  else { P(g, [[170, 196], [194, 150, 238, 150, 256, 160], [276, 148, 322, 150, 342, 196], [312, 176, 284, 178, 256, 188], [228, 178, 198, 176, 170, 196]]); fillLine(g, d, h.base); }
  g.fillStyle = h.light; P(g, [[214, 150], [236, 140, 262, 140, 274, 146], [250, 148, 230, 152, 214, 158]]); g.fill(); }
function head(g, d) { const s = ramp(d.skin);
  P(g, [[178, 200], [176, 268, 206, 316, 256, 334], [306, 316, 336, 268, 334, 200], [334, 160, 178, 160, 178, 200]]); fillLine(g, d, s.base);
  g.save(); g.clip(); g.fillStyle = s.dark; P(g, [[170, 150], [342, 150], [342, 196], [300, 186, 214, 186, 170, 196]]); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; P(g, [[318, 214], [330, 262, 312, 304, 270, 330], [350, 330], [350, 214]]); g.fill(); g.restore();
  for (const x of [176, 336]) { P(g, [[x, 230], [x + (x < 256 ? -14 : 14), 236, x + (x < 256 ? -14 : 14), 262, x + (x < 256 ? 2 : -2), 268]], false); g.fillStyle = s.base; g.fill(); g.lineWidth = 4; g.strokeStyle = d.line; g.stroke(); }
  g.strokeStyle = s.dark; g.lineWidth = 3; P(g, [[252, 266], [248, 280], [258, 282]], false); g.stroke();
  g.fillStyle = mix(s.base, "#e05050", 0.25); for (const x of [208, 304]) { g.globalAlpha = 0.45; g.beginPath(); g.ellipse(x, 284, 16, 7, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
function neck(g, d) { const s = ramp(d.skin), t = ramp(d.top.color);
  P(g, [[234, 316], [232, 360], [280, 360], [278, 316]]); fillLine(g, d, s.dark);
  P(g, [[112, 512], [120, 410, 170, 372, 232, 356], [256, 380], [280, 356], [342, 372, 392, 410, 400, 512]]); fillLine(g, d, t.base);
  g.fillStyle = t.dark; P(g, [[330, 380], [380, 410, 396, 470, 400, 512], [340, 512]]); g.fill();
  if (d.top.style === "hoodie") { P(g, [[196, 366], [220, 400, 292, 400, 316, 366], [300, 392, 212, 392, 196, 366]]); fillLine(g, d, t.light, 3); g.strokeStyle = d.line; g.lineWidth = 3; for (const x of [238, 274]) { P(g, [[x, 392], [x, 440]], false); g.stroke(); } }
  else { P(g, [[232, 356], [210, 430], [256, 380], [302, 430], [280, 356]], false); g.lineWidth = 4; g.strokeStyle = d.line; g.stroke(); } }
/** The eyes in a state: open, half, closed. Brows and lids from the expression. Anime proportions: tall eyes,
 *  a heavy upper lash line, a large iris with a gradient band and two highlights. */
function eyes(g, d, state, expr) { const e = ramp(d.eyes);
  for (const s of [-1, 1]) { const cx = 256 + s * 46, cy = 244; g.save(); g.translate(cx, cy); g.scale(1.22, 1.22); g.translate(-cx, -cy);
    const lift = expr === "surprised" ? -16 : expr === "determined" ? 6 : expr === "sad" ? -6 : 0, tilt = expr === "determined" ? 12 : expr === "sad" ? -10 : 0;
    g.lineWidth = 7; g.lineCap = "round"; g.strokeStyle = mix(d.hair.color, "#000000", 0.2); P(g, [[cx - s * 26, cy - 50 + lift - tilt], [cx, cy - 58 + lift, cx + s * 26, cy - 50 + lift + tilt]], false); g.stroke();
    if (state === "closed") { g.lineWidth = 6; g.strokeStyle = d.line; P(g, [[cx - 26, cy + 2], [cx, expr === "smile" ? cy - 12 : cy + 12, cx + 26, cy + 2]], false); g.stroke(); P(g, [[cx + s * 26, cy + 2], [cx + s * 32, cy - 4]], false); g.stroke(); g.restore(); continue; }
    const top = state === "half" ? cy - 6 : expr === "surprised" ? cy - 40 : expr === "determined" ? cy - 24 : cy - 34, bot = cy + 24 + (expr === "smile" ? -4 : 0);
    P(g, [[cx - 26, cy], [cx - 24, top, cx + 24, top, cx + 26, cy], [cx + 20, bot, cx - 20, bot, cx - 26, cy]]); g.fillStyle = "#fbf6f0"; g.fill(); g.save(); g.clip();
    const ir = expr === "surprised" ? 15 : 19, ix = cx + s * 2; g.fillStyle = e.dark; g.beginPath(); g.ellipse(ix, cy - 2, ir, ir + 9, 0, 0, 7); g.fill();
    g.fillStyle = e.base; g.beginPath(); g.ellipse(ix, cy + 6, ir - 3, ir + 1, 0, 0, 7); g.fill(); g.fillStyle = e.light; g.beginPath(); g.ellipse(ix, cy + 14, ir - 8, ir - 9, 0, 0, 7); g.fill();
    g.fillStyle = d.line; g.beginPath(); g.ellipse(ix, cy, 8, 11, 0, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(ix - 8, cy - 12, 7, 9, -0.3, 0, 7); g.fill(); g.beginPath(); g.arc(ix + 9, cy + 13, 3.5, 0, 7); g.fill();
    g.fillStyle = "rgba(20,12,20,0.22)"; g.fillRect(cx - 30, top - 6, 60, 12); g.restore();
    g.fillStyle = d.line; P(g, [[cx - 30, cy + 4], [cx - 26, top - 6, cx + 24, top - 6, cx + 30, cy - 4], [cx + s * 38, top + 2], [cx + 22, top + 4, cx - 22, top + 4, cx - 26, cy + 6]]); g.fill();
    g.lineWidth = 3; g.strokeStyle = d.line; P(g, [[cx - 16, bot - 2], [cx, bot + 2, cx + 16, bot - 2]], false); g.stroke(); g.restore(); } }
/** The mouth: closed, small, wide, smile. */
function mouth(g, d, shape) { const s = ramp(d.skin); g.lineWidth = 4; g.lineCap = "round"; g.strokeStyle = d.line; const y = 304;
  if (shape === "closed") { P(g, [[242, y], [256, y + 3, 270, y]], false); g.stroke(); return; }
  if (shape === "smile") { P(g, [[236, y - 4], [256, y + 12, 276, y - 4]], false); g.stroke(); return; }
  const h = shape === "wide" ? 18 : 9, w = shape === "wide" ? 15 : 11; P(g, [[256 - w, y], [256 - w, y + h, 256 + w, y + h, 256 + w, y], [256, y - 4, 256 - w, y]]); fillLine(g, d, "#5a1a24", 4);
  g.save(); g.clip(); g.fillStyle = "#d86070"; g.beginPath(); g.ellipse(256, y + h, w * 0.8, h * 0.5, 0, 0, 7); g.fill(); g.restore(); }

const sheet = (n, draw, W = 512, H = 512) => { const c = createCanvas(W * n, H), g = c.getContext("2d"); for (let i = 0; i < n; i++) { g.save(); g.translate(i * W, 0); draw(g, i); g.restore(); } return c; };
/** Bust layers for one expression: body, eyes sheet (open, half, closed), mouth sheet (closed, small, wide, smile). */
export function bust(d = DESIGN, expr = "neutral") {
  return { body: sheet(1, (g) => { hairBack(g, d); neck(g, d); head(g, d); hairFront(g, d); }), eyes: sheet(3, (g, i) => eyes(g, d, ["open", "half", "closed"][i], expr)), mouth: sheet(4, (g, i) => mouth(g, d, ["closed", "small", "wide", "smile"][i])) };
}
/** A composed still of a bust layer set, for model sheets. */
export function composite(l, eye = 0, m = 0) { const c = createCanvas(512, 512), g = c.getContext("2d"); g.drawImage(l.body, 0, 0); g.drawImage(l.eyes, eye * 512, 0, 512, 512, 0, 0, 512, 512); g.drawImage(l.mouth, m * 512, 0, 512, 512, 0, 0, 512, 512); return c; }
