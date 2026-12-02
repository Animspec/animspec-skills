// Mote in the `snes` era: the same original hooded wanderer, redrawn under the era's rules (see references/eras.md).
//   node ../scripts/sprite.mjs build mote-snes.mjs packs/motesnes --bpm 100 && node ../scripts/sprite.mjs check packs/motesnes
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp, ball, poly, line, fill, selout, track } from "../scripts/sprite-lib.mjs";

export const meta = {
  name: "Mote (snes)", id: "motesnes", size: 32, bpm: 100, era: "snes",
  notes: "snes era: 15 colours, RGB555, hue-shifted 4-tone ramps, coloured selective outline, light from the upper left. Faces right.",
  palette: palette({
    ink: "#1a1024",                                  // slot 1: a dark violet, never pure black
    cloak: ramp("#3f9c93", 4, { shift: 34, spread: 0.12 }),
    face: "#2a1c3a",
    glow: ramp("#f0a830", 2, { shift: 22, spread: 0.14 }),
    wood: ramp("#8a5a3a", 2, { shift: 14, spread: 0.12 }),
    boot: ramp("#5a4a78", 2, { shift: 20, spread: 0.1 }),
    hand: "#e0aa80", spec: "#f4f0dc", shade: "#2c2848",
  }, { era: "snes" }),
};
export const loops = {
  idle:   { beats: 2, fpb: 3 },            // 6 drawings; 6 video frames each at 30 fps and 100 BPM
  walk:   { beats: 2, fpb: 3 },            // 6 drawings: contact, up, up, contact, up, up (one step per beat)
  attack: { beats: 2, fpb: 3, hit: 1 },    // 6 drawings; the hit is drawing 3, on beat 1
};

const CX = 10;
const IDLE = { bob: [0, 0, 1, 1, 1, 0], sway: [0, 1, 1, 0, 0, 0], pulse: [0, 0, 0, 1, 1, 0] };   // pulse: the lantern body brightens for two drawings
const ATTACK = { angle: [-10, -70, 45, 100, 106, 35], lean: [-1, -1, 1, 1, 1, 0], dip: [1, 1, 0, 1, 1, 0] };

export function draw(px, { loop, frame, t, c, meta }) {
  let bob = 0, lean = 0, angle = 0, sway = 0, footA = [0, 0], footB = [0, 0], armBack = 0, sparks = false, pulse = 0;
  if (loop === "idle") { bob = IDLE.bob[frame]; sway = IDLE.sway[frame]; pulse = IDLE.pulse[frame]; }
  if (loop === "walk") {
    const a = t * Math.PI * 2 + Math.PI / 2, s = Math.sin(a), k = Math.cos(a);
    footA = [Math.round(3.4 * s), Math.round(Math.max(0, -k) * 2)]; footB = [Math.round(-3.4 * s), Math.round(Math.max(0, k) * 2)];
    bob = Math.abs(k) > 0.5 ? -1 : 0; armBack = Math.round(-2.4 * s); angle = Math.round(6 * s); sway = -bob;
  }
  if (loop === "attack") { angle = ATTACK.angle[frame]; lean = ATTACK.lean[frame]; bob = ATTACK.dip[frame]; sparks = frame === 3 || frame === 4; footA = [lean > 0 ? 1 : 0, 0]; footB = [lean < 0 ? -1 : 0, 0]; pulse = sparks ? 1 : 0; }

  const x = CX + lean, top = bob, glow = c.glow[pulse], eye = c.glow[1];
  const boot = (fx, fy, shade) => { px.rect(x - 2 + fx, 27 - fy, 5, 3, c.boot[shade]); px.rect(x - 2 + fx, 27 - fy, 5, 1, c.boot[1]); };
  boot(-3 + footA[0], footA[1], 0); boot(3 + footB[0], footB[1], 1);
  // cloak: a cel-shaded trapezoid, four tones, light from the left and top; the hem is the darkest
  poly(px, [[x - 4, 15 + top], [x + 4, 15 + top], [x + 7 + sway, 28], [x - 7 + sway, 28]], (qx, qy) => {
    const u = (qx - (x - 5)) / 12, v = (qy - 15) / 13, tone = u < 0.3 ? 3 : u < 0.62 ? 2 : u < 0.88 ? 1 : 0;
    return c.cloak[Math.max(0, Math.min(3, tone - (qy > 25.5 ? 1 : 0) - (v > 0.6 && u > 0.5 ? 0 : 0)))];
  });
  // two fold lines, one tone darker than the cloth they sit on (detail a 16-bit sprite would carry)
  for (let y = 19; y <= 26; y++) for (const fx of [x - 2 + Math.round((y - 19) * 0.3), x + 2 + Math.round((y - 19) * 0.5 + sway * (y - 19) / 9)]) { const cur = px.cells[y]?.[fx], g = c.cloak.indexOf(cur); if (g > 0) px.set(fx, y, c.cloak[g - 1]); }
  // hood: a four-tone ball, a back-leaning peak, a dark opening with two amber eyes
  ball(px, x + 1, 10 + top, 7, 7, c.cloak, { light: [-0.6, -0.75] });
  poly(px, [[x - 7, 3 + top], [x - 6, 7 + top], [x - 1, 4 + top]], c.cloak[2]);
  fill(px, (fx, fy) => ((fx - (x + 4)) / 4) ** 2 + ((fy - (10 + top)) / 4.2) ** 2 <= 1, c.face);
  px.rect(x + 3, 9 + top, 1, 2, eye); px.rect(x + 6, 9 + top, 1, 2, eye);
  px.set(x - 2, 6 + top, c.spec); px.set(x - 1, 5 + top, c.spec);                            // the specular spark on the hood
  px.rect(x - 6 + armBack, 17 + top, 3, 5, c.cloak[1]);
  // staff on a pivot at the front hand, lantern on top
  const hx = x + 6, hy = 20 + top, rad = (angle * Math.PI) / 180, ux = Math.sin(rad), uy = -Math.cos(rad);
  const tip = [hx + ux * 9, hy + uy * 9], tail = [hx - ux * 8, hy - uy * 8];
  line(px, tail[0], tail[1], tip[0], tip[1], c.wood[0]); line(px, tail[0] - 1, tail[1], tip[0] - 1, tip[1], c.wood[1]);
  px.rect(tip[0] - 1, tip[1] - 1, 3, 3, glow); px.set(tip[0], tip[1], c.glow[1]);
  px.rect(hx - 1, hy - 1, 3, 3, c.cloak[1]); px.set(hx + 1, hy + 1, c.hand);
  if (sparks) { const [sx, sy] = tip; for (const [dx, dy] of [[0, 2], [0, -2], [-2, 0], [2, 2], [2, -2]]) px.set(sx + dx, sy + dy, c.glow[1]); }
  selout(px, meta.palette, c.ink);
  px.paint((sx, sy) => (sy === 30 && sx >= x - 7 && sx <= x + 8 && px.cells[sy][sx] === "." ? c.shade : undefined));
}
