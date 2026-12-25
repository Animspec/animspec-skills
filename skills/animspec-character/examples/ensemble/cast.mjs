// A shared stage-space rig for three monochrome performers. Local origin: floor between the feet.
import { sample } from "../../scripts/animate.mjs";
import { springAt } from "../../scripts/motion-math.mjs";
import { inbetween } from "./blocking.mjs";

export const ink = "#181715", paper = "#fff4d9";
const tau = 2 * Math.PI;
export function oval(g, x, y, rx, ry, fill = ink, edge = 0, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, tau);
  g.fillStyle = fill;
  g.fill();
  if (edge) {
    g.strokeStyle = ink;
    g.lineWidth = edge;
    g.stroke();
  }
}
export function line(g, colour, width, ...xy) {
  g.beginPath();
  g.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1]);
  g.lineWidth = width;
  g.strokeStyle = colour;
  g.stroke();
}
function hose(g, x, y, cx, cy, ex, ey, w) {
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(cx, cy, ex, ey);
  g.strokeStyle = ink;
  g.lineWidth = w;
  g.stroke();
}
function glove(g, x, y, side) {
  g.save();
  g.translate(x, y);
  g.scale(side, 1);
  g.rotate(-0.45);
  oval(g, -12, 0, 5, 13, paper, 3);
  for (const outline of [3, 0]) {
    oval(g, 1, 0, 14, 13, paper, outline);
    for (let j = -1; j <= 1; j++) oval(g, 11 - j * j * 3, j * 8, 10, 6, paper, outline);
    oval(g, -1, -10, 6, 10, paper, outline, -0.55);
  }
  for (const k of [-4, 4]) line(g, ink, 2, 9, k, 16, k);
  g.restore();
}
const jig = {
  beats: 2, overlap: { lean: 0.12 },
  keys: [
    { at: 0, c: { squash: 0.12, lean: -0.12 } },
    { at: 0.45, c: { squash: -0.08 } },
    { at: 1, c: { squash: 0.12, lean: 0.12 } },
    { at: 1.45, c: { squash: -0.08 } },
  ],
};

// Keep world-space glove targets independent of body deformation.
export function hand(actor, side, t) {
  const { x, y, size, phase = 0 } = actor;
  const wave = Math.sin(t * tau + phase);
  return { x: x + side * size * (104 + 12 * wave), y: y - size * (121 + 49 * side * wave) };
}

function shell(g, kind, t, pressure, morph) {
  if (kind === 0) {
    g.beginPath();
    g.moveTo(-65, -12);
    g.bezierCurveTo(-65, -57, -13, -64, -30 + 12 * Math.sin(t * 11), -111);
    g.bezierCurveTo(0, -99, 26, -80, 17, -54);
    g.quadraticCurveTo(44, -58, 39, -80);
    g.bezierCurveTo(94, -13, 70, 47, 0, 53);
    g.quadraticCurveTo(-68, 49, -65, -12);
    g.fillStyle = paper; g.fill(); g.strokeStyle = ink; g.lineWidth = 5; g.stroke();
    oval(g, 0, 4, 59, 54);
  } else if (kind === 1) {
    const corners = inbetween(
      [-70,-65, 70,-65, 76,-50, 76,45, 65,58, -65,58, -76,45, -76,-50],
      [-119,-30, 119,-30, 126,-20, 126,22, 118,32, -118,32, -126,22, -126,-20], morph);
    g.beginPath();
    for (let j = 0; j < corners.length; j += 2) g.lineTo(corners[j], corners[j + 1]);
    g.closePath(); g.fillStyle = "#59554e"; g.fill(); g.strokeStyle = ink; g.lineWidth = 6; g.stroke();
    for (const side of [-1, 1]) {
      for (const y of [-46, 0, 40]) oval(g, side * (64 + morph * 45), y * (1 - morph * 0.6), 4, 4, paper, 2);
      for (let j = 0; j < 5; j++) {
        const x = side * (53 + j * 10) * morph;
        if (morph > 0.5) line(g, ink, 5, x, -26, x, 26);
      }
    }
    const y = -78 + 32 * morph;
    oval(g, 0, y, 25, 25, paper, 5);
    for (let i = -3; i <= 3; i++) oval(g, 18 * Math.sin(i * 0.6), y - 18 * Math.cos(i * 0.6), 1.8, 1.8);
    const angle = (pressure - 0.5) * 3.9;
    line(g, ink, 3, 0, y, Math.sin(angle) * 16, y - Math.cos(angle) * 16);
    oval(g, 0, y, 4, 4);
  } else {
    g.fillStyle = "#928c81"; g.strokeStyle = ink; g.lineWidth = 5;
    g.fillRect(-49, -94, 98, 151); g.strokeRect(-49, -94, 98, 151);
    for (let j = 0; j < 3; j++) line(g, ink, 4, -49, -60 - 9*j, 49, -60 - 9*j);
    oval(g, 0, -95, 65, 17, paper, 5);
    oval(g, 0, -96, 53, 10);
    oval(g, 0, 1, 55, 58);
  }
}

function face(g, t, yaw, look, mood) {
  const turn = yaw * Math.PI / 180;
  const front = Math.cos(turn), nose = 50 * Math.sin(turn);
  oval(g, 0, 4, 50, 47, paper, 3);
  const blink = t % 3.25 < 0.11 || mood === "sleep";
  for (const side of [-1, 1]) {
    const angle = turn + side * 0.39, width = Math.cos(angle);
    if (width < 0.12) continue;
    const x = Math.sin(angle) * 42;
    g.save(); g.translate(x, -11); g.scale(width, 1);
    if (blink) hose(g, -10, 0, 0, 8, 10, 0, 3.5);
    else {
      const dx = 4 * look - 9 * Math.sin(turn) ** 4;
      oval(g, dx, 0, 9, 17);
      g.beginPath(); g.moveTo(dx, -5); g.lineTo(dx - 11, -12); g.lineTo(dx - 11, -3);
      g.fillStyle = paper; g.fill();
    }
    if (mood === "panic") hose(g, -12, -24, -6, -34, 10, -28, 3);
    g.restore();
  }
  oval(g, nose, 7, 11, 7);
  oval(g, nose - 3, 4, 3, 1.5, paper);
  g.save(); g.translate(nose * 0.68, 23); g.scale(0.32 + 0.68 * front, 1);
  if (mood === "panic" || mood === "sleep") oval(g, 0, 5, 10, 9 + 4 * Math.sin(t * 12));
  else {
    g.beginPath(); g.moveTo(-31, -6); g.quadraticCurveTo(0, 4, 31, -6);
    g.bezierCurveTo(21, 25, -21, 25, -31, -6); g.fillStyle = ink; g.fill();
    oval(g, 0, 11, 11, 4, "#bcb5a7");
    for (const x of [-31, 31]) line(g, ink, 3, x - 2, -3, x + 2, -9);
  }
  g.restore();
}

export function drawActor(g, actor, t, opts = {}) {
  const { kind, x, y, size, phase = 0 } = actor;
  const { beat = t * 2 + phase, mood = "happy", reach = {}, hop = 0, morph = 0,
    yaw = 0, look = 0, pressure = 0.5, crush = 0, energy = 1 } = opts;
  const pose = sample(jig, { squash: 0, lean: 0 }, beat);
  const squash = pose.squash * energy + crush;
  const step = Math.sin(beat * Math.PI) * energy;
  const bodyY = -136 + 75 * squash - hop;
  g.save(); g.lineCap = g.lineJoin = "round"; g.translate(x, y); g.scale(size, size);
  oval(g, 0, -2, 76 - Math.min(hop / 4, 40), 10, "#19161565");
  for (const side of [-1, 1]) {
    const foot = side * (39 + 12 * step), sole = -15 - hop - Math.max(0, side * step) * 28;
    hose(g, side * 25, bodyY + 43, side * 22 - step * 36, sole - 37, foot, sole, 15);
    oval(g, foot, sole + 9, 37, 9, paper, 3);
    oval(g, foot, sole, 37, 17);
    oval(g, foot + side * 15, sole - 7, 10, 3, paper, 0, 0.25 * side);
    const target = reach[side] || hand(actor, side, t);
    const hx = (target.x - x) / size, hy = (target.y - y) / size - (reach[side] ? 0 : hop);
    hose(g, 0, bodyY, side * 96, bodyY + 94 + step * 16, hx, hy, 15);
    glove(g, hx, hy, side);
  }
  g.translate(0, bodyY); g.rotate(pose.lean * energy);
  g.scale(1 + squash, 1 / (1 + squash));
  const lag = springAt(0, 2, beat % 1, { freq: 3, damping: 0.4 });
  g.rotate(lag * energy);
  shell(g, kind, t, pressure, morph);
  g.scale(1 - 0.22 * morph, 1 - 0.45 * morph);
  face(g, t + kind, yaw, look, mood);
  g.restore();
}
