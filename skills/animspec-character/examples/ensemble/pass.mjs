// Render the baton and all three performers from the same clock. Stage size 960 × 720.
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import { celTime, toss } from "./blocking.mjs";
import { drawActor, hand, ink, line, oval, paper } from "./cast.mjs";

export const players = [
  { kind: 0, x: 160, y: 564, size: 1.05 },
  { kind: 1, x: 470, y: 564, size: 1.26, phase: 0.25 },
  { kind: 2, x: 802, y: 564, size: 1.15, phase: 0.5 },
];

const glove = (i, side) => t => hand(players[i], side, t);
const first = toss(glove(0, 1), glove(1, -1), 1, 2, 235);
const second = toss(glove(1, -1), glove(2, -1), 3, 4.5, 255);
const back = toss(glove(2, -1), glove(0, 1), 5, 7, 279);
export const batonAt = t => t < 2.5 ? first(t) : t < 4.75 ? second(t) : back(t);

export function baton(g, pos, angle) {
  g.save();
  g.translate(pos.x, pos.y);
  g.rotate(angle);
  g.lineCap = "round";
  line(g, ink, 13, 0, 10, 0, -91);
  line(g, paper, 6, 0, -8, 0, -89);
  oval(g, 0, -94, 9, 9, paper, 3);
  g.restore();
}

export function drawPass(g, t) {
  const pos = batonAt(t);
  for (const player of players) {
    const look = Math.sign(pos.x - player.x);
    drawActor(g, player, t, { look, yaw: 13 * look, pressure: 0.5 + 0.32 * Math.sin(6 * t) });
  }
  const spins = [[1, 2], [3, 4.5], [5, 7]].reduce((n, [a, b]) =>
    n + Math.min(1, Math.max(0, (t - a) / (b - a))), 0);
  baton(g, pos, 0.45 * Math.sin(6 * t) + spins * Math.PI * 4);
}

// Contact sheet for an isolated rehearsal. The scene itself draws on a transparent background.
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const canvas = createCanvas(1440, 1080), g = canvas.getContext("2d");
  g.fillStyle = "#afa89a"; g.fillRect(0, 0, canvas.width, canvas.height);
  const times = [1, 1.5, 2, 3, 3.75, 4.5, 5, 6, 7];
  times.forEach((time, i) => {
    g.save(); g.translate(i % 3 * 480, Math.floor(i / 3) * 360); g.scale(0.5, 0.5);
    line(g, ink, 2, 0, 565, 960, 565);
    drawPass(g, celTime(time * 24));
    g.restore();
  });
  fs.writeFileSync(process.argv[2] || "pass.png", canvas.toBuffer("image/png"));
}
