// Whistle, a teakettle. Era: 1930s rubber hose (references/eras.md). An example rig: one drawing driven by controls,
// and moves made of key poses on beats (references/animation.md).
export const meta = { name: "Whistle", era: "hose", rate: 12 };
/** Controls: hop 0..1 (off the ground), squash -1..1 (stretch..squash), lean (deg), armL and armR (deg; 0 is right,
 *  -90 up), kick 0..1 (right foot out), lid 0..1 (lid pops), steam 0..1, mouth 0..1, look -1..1 (pupils). */
export const controls = { hop: 0, squash: 0, lean: 0, armL: -120, armR: 40, kick: 0, lid: 0, steam: 0, mouth: 0.25, look: 0 };
export const moves = {
  hop: { beats: 2, overlap: { armL: 0.12, armR: 0.12, lid: 0.1 }, keys: [
    { at: 0, c: { hop: 0, squash: 0.6, lean: 0, armL: -150, armR: 20 } }, { at: 0.2, c: { hop: 0.55, squash: -0.4 } },
    { at: 0.5, c: { hop: 1, squash: -0.1, lean: 6 } }, { at: 0.82, c: { hop: 0.2, squash: -0.3 } },
    { at: 1, c: { hop: 0, squash: 0.6, lean: 0, armL: -95, armR: 70 } }, { at: 1.2, c: { hop: 0.55, squash: -0.4 } },
    { at: 1.5, c: { hop: 1, squash: -0.1, lean: -6 } }, { at: 1.82, c: { hop: 0.2, squash: -0.3 } }] },
  kick: { beats: 2, overlap: { armL: 0.1, armR: 0.1 }, keys: [
    { at: 0, c: { squash: 0, hop: 0, lean: 0, kick: 0, armL: -120, armR: 40 } },
    { at: 0.6, c: { squash: 0.5, lean: 8, kick: 0, armL: -160, armR: 15 } },
    { at: 1, c: { squash: -0.35, hop: 0.25, lean: -14, kick: 1, armL: -60, armR: -30, mouth: 0.6 } },
    { at: 1.4, c: { squash: -0.2, hop: 0.2, lean: -12, kick: 1 } },
    { at: 1.8, c: { squash: 0.4, hop: 0, lean: 0, kick: 0, armL: -120, armR: 40, mouth: 0.25 } }] },
  pop: { beats: 2, overlap: { armL: 0.1, armR: 0.1, lid: 0.06 }, keys: [
    { at: 0, c: { squash: 0, hop: 0, lid: 0, steam: 0, mouth: 0.25, armL: -120, armR: 40, look: 0 } },
    { at: 0.6, c: { squash: 0.6, lid: 0, steam: 0, mouth: 0, look: -1 } },
    { at: 1, c: { squash: -0.45, hop: 0.35, lid: 1, steam: 1, mouth: 1, armL: -70, armR: -40, look: 0 } },
    { at: 1.5, c: { squash: -0.2, hop: 0.2, lid: 0.8, steam: 1, mouth: 0.9 } },
    { at: 1.9, c: { squash: 0.1, hop: 0, lid: 0, steam: 0, mouth: 0.25, armL: -120, armR: 40 } }] },
};

const K = "#1a1410", W = "#f6efe0", G = "#a8987c", LINE = { taper: [0, 0], wobble: 0 }, R = (a) => (a * Math.PI) / 180;
function glove(p, oval, cx, cy, a, lw = 9) { const T = (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  const blobs = [[0, 0, 38], [-30, -36, 17], [-8, -46, 18], [16, -44, 17], [38, -22, 16]].map(([x, y, r]) => { const [X, Y] = T(x, y); return oval(X, Y, r, r); });
  const [c0, c1, c2, c3] = [T(-30, 30), T(30, 30), T(40, 62), T(-40, 62)], cuff = `M ${c0[0]} ${c0[1]} L ${c1[0]} ${c1[1]} L ${c2[0]} ${c2[1]} L ${c3[0]} ${c3[1]} Z`;
  for (const b of [...blobs, cuff]) p.fill(b, K, undefined, { detail: true }).stroke(b, lw * 2, LINE);
  for (const b of [...blobs, cuff]) p.fill(b, W);
  const [s0, s1] = [T(-26, 40), T(26, 40)]; p.stroke(`M ${s0[0]} ${s0[1]} L ${s1[0]} ${s1[1]}`, 5, LINE);
  for (const x of [-14, 8]) { const [a0, a1] = [T(x, -10), T(x + 2, -30)]; p.stroke(`M ${a0[0]} ${a0[1]} L ${a1[0]} ${a1[1]}`, 4, LINE); } }
/** A rubber hose from a to b, bowed sideways by `bow`. */
const hose = ([ax, ay], [bx, by], bow) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  return `M ${ax} ${ay} C ${ax + dx * 0.35 + nx * bow} ${ay + dy * 0.35 + ny * bow} ${ax + dx * 0.7 + nx * bow} ${ay + dy * 0.7 + ny * bow} ${bx} ${by}`; };

export function draw(p, c, { oval }) {
  const lift = c.hop * 70, body = { origin: [500, 900], translate: [0, -lift], scale: [1 + 0.16 * c.squash, 1 - 0.16 * c.squash], rotate: c.lean };
  p.pencil(oval(500, 565, 200, 175)).pencil("M 500 300 L 500 960").pencil("M 300 920 L 720 920");
  p.fill(oval(510, 935, 230 * (1 - c.hop * 0.35), 26 * (1 - c.hop * 0.3)), G);
  let hipL, hipR, shL, shR; p.group(body, () => { hipL = p.point(450, 720); hipR = p.point(556, 722); shL = p.point(360, 462); shR = p.point(676, 606); });
  // Legs and shoes: the feet tuck when he hops; the right one kicks out.
  const footL = [378, 902 - c.hop * 45], kickTo = [850, 640], footR = [668 + (kickTo[0] - 668) * c.kick, 886 - c.hop * 45 + (kickTo[1] - 886) * c.kick];
  p.stroke(hose(hipL, [footL[0] + 18, footL[1] - 18], -14), 16, LINE).stroke(hose(hipR, [footR[0] - 18, footR[1] - 20], 14 - 30 * c.kick), 16, LINE);
  p.fill(oval(footL[0], footL[1], 72, 34), K).fill(oval(footL[0] - 26, footL[1] - 14, 18, 8), W);
  p.group({ origin: footR, rotate: -32 * c.kick }, () => p.fill(oval(footR[0], footR[1], 72, 34), K).fill(oval(footR[0] - 26, footR[1] - 14, 18, 8), W));
  // Arms: hoses from the shoulders to gloves set by angle.
  const gL = [shL[0] + 170 * Math.cos(R(c.armL)), shL[1] + 170 * Math.sin(R(c.armL))], gR = [shR[0] + 150 * Math.cos(R(c.armR)), shR[1] + 150 * Math.sin(R(c.armR))];
  p.stroke(hose(shL, gL, 26), 16, LINE).stroke(hose(shR, gR, -22), 16, LINE);
  // The body, squashed, stretched and leaning about the feet.
  p.group(body, () => {
    if (c.steam > 0.02) for (let i = 0; i < 3; i++) { const s = c.steam * (1 - i * 0.18), cx = 176 - i * 46, cy = 392 - i * 58; p.fill(oval(cx, cy, 24 * s + i * 8 * s, 20 * s + i * 7 * s), W).stroke(oval(cx, cy, 24 * s + i * 8 * s, 20 * s + i * 7 * s), 6, LINE); }
    p.stroke("M 676 470 C 800 450 808 660 684 652", 30, LINE);
    p.fill("M 318 574 C 252 556 220 504 196 438 C 192 426 222 414 230 428 C 252 480 284 512 326 520 Z", K);
    p.fill(oval(500, 565, 200, 175), K);
    p.fill("M 500 418 C 604 418 650 492 648 566 C 646 646 590 702 500 702 C 410 702 354 646 352 566 C 350 492 396 418 500 418 Z", W);
    p.group({ origin: [560, 404], translate: [0, -70 * c.lid], rotate: -22 * c.lid }, () => {
      p.fill("M 372 404 C 396 346 604 346 628 404 Z", K).fill(oval(500, 330, 30, 24), K).fill(oval(490, 322, 10, 7), W).fill("M 356 398 L 644 398 L 644 420 L 356 420 Z", K); });
    // pie-cut pupils, both looking the same way (the hose rule): one offset and one wedge side for both eyes
    for (const cx of [456, 544]) { const dir = 1, px = cx + 4 + c.look * 9; p.fill(oval(cx, 506, 34, 54), W).stroke(oval(cx, 506, 34, 54), 7, LINE);
      p.fill(oval(px, 524, 22, 34), K, oval(cx, 506, 34, 54)).fill(`M ${px} 522 L ${px + dir * 8} 484 L ${px + dir * 28} 500 Z`, W, [oval(cx, 506, 34, 54), oval(px, 524, 22, 34)]); }
    p.fill(oval(500, 586, 22, 14), K).fill(oval(494, 582, 6, 4), W);
    const d = 26 + c.mouth * 84, grin = `M 408 606 C 436 ${606 + d} 564 ${606 + d} 592 606 C 548 626 452 626 408 606 Z`;
    if (c.mouth < 0.12) p.stroke("M 410 604 C 450 640 550 640 590 604", 8, LINE);
    else { p.fill(grin, K); if (c.mouth > 0.3) p.fill(oval(500, 606 + d * 0.8, 50, d * 0.24), G, grin); }
    p.stroke("M 400 596 C 404 606 410 614 418 618 M 600 596 C 596 606 590 614 582 618", 6, LINE);
  });
  glove(p, oval, gL[0], gL[1], R(c.armL) + 1.75); glove(p, oval, gR[0], gR[1], R(c.armR) + 1.9);
}
