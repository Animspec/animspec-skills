// Zib, a tall one-eyed alien podcaster. Era: 1990s Saturday morning (animspec-character references/eras.md). Original.
// A rig: controls drawn by draw(), a talk move on the beat. Build with --bpm 60 (one beat = one second).
export const meta = { name: "Zib", era: "saturday", rate: 12 };
/** tilt (head, deg), bob (head, px), armL / armR (deg raise), mouth 0..1, ant -1..1 (antenna sway), blink 0..1. */
export const controls = { tilt: 0, bob: 0, armL: 0, armR: 0, mouth: 0, ant: 0, blink: 0 };
export const moves = {
  talk: { beats: 2, overlap: { ant: 0.18, armR: 0.1 }, keys: [
    { at: 0, c: { tilt: 0, bob: 0, armR: 0, armL: 0, ant: 0, blink: 0 } },
    { at: 0.5, c: { tilt: 6, bob: -12, armR: 110, ant: 1 } },
    { at: 0.84, c: { blink: 0 } }, { at: 0.92, c: { blink: 1 } }, { at: 1.0, c: { tilt: -3, bob: 0, armR: 25, ant: -0.7, blink: 0 } },
    { at: 1.5, c: { tilt: 5, bob: -8, armR: 120, armL: 40, ant: 0.8 } }] },
};
const R = (a) => (a * Math.PI) / 180;
export function draw(p, c, { oval }) {
  const O = (d, w = 11) => p.stroke(d, w, { taper: [0.03, 0.03], outline: true, swell: 0.25 }), L = (d, w = 6) => p.stroke(d, w, { taper: [0.2, 0.2] });
  p.stroke("M 470 760 L 458 880 M 530 760 L 546 880", 12, { taper: [0, 0] });
  for (const [x, y, s] of [[438, 900, -1], [566, 900, 1]]) { const shoe = `M ${x - 20 * s} ${y - 26} L ${x + 64 * s} ${y - 20} C ${x + 104 * s} ${y - 16} ${x + 104 * s} ${y + 26} ${x + 54 * s} ${y + 26} L ${x - 30 * s} ${y + 26} Z`; p.fill(shoe, "#ff7a1a"); O(shoe, 9); }
  // arms hang down and out at rest (canvas angles: 90 is straight down); `raise` lifts them toward the sky
  const arm = (sx, side, raise) => { const a = R(side < 0 ? 125 + raise : 55 - raise), b = a + R(-25 * side), ex = sx + Math.cos(a) * 80, ey = 650 + Math.sin(a) * 80, hx = ex + Math.cos(b) * 72, hy = ey + Math.sin(b) * 72;
    p.stroke(`M ${sx} 650 L ${ex.toFixed(0)} ${ey.toFixed(0)} L ${hx.toFixed(0)} ${hy.toFixed(0)}`, 12, { taper: [0, 0] }); p.fill(oval(hx, hy, 26, 24), "#7ee07a"); O(oval(hx, hy, 26, 24), 8); };
  arm(460, -1, c.armL); arm(540, 1, c.armR);
  const body = "M 500 600 L 596 770 L 404 770 Z"; p.fill(body, "#8a3cff").fill("M 500 600 L 596 770 L 540 770 Z", "#5a1cc0", body, { shade: true }); O(body, 10);
  p.group({ origin: [500, 600], rotate: c.tilt, translate: [0, c.bob] }, () => {
    for (const [bx, s] of [[440, -1], [560, 1]]) { const tx = bx + s * 70 + c.ant * 34, ty = 70; L(`M ${bx} 180 C ${bx + s * 10} 120 ${tx - s * 20} 100 ${tx} ${ty}`, 9); p.fill(oval(tx, ty, 26, 26), "#ffe23a"); O(oval(tx, ty, 26, 26), 8); }
    const head = "M 500 150 C 680 150 730 280 720 400 C 710 520 620 600 500 600 C 380 600 290 520 280 400 C 270 280 320 150 500 150 Z";
    p.fill(head, "#2ec4b6").fill("M 720 400 C 710 520 620 600 500 600 C 610 570 680 490 690 400 C 698 300 680 230 640 190 C 700 240 726 320 720 400 Z", "#1a8f85", head, { shade: true }); O(head);
    const eh = 96 * (1 - 0.88 * c.blink); p.fill(oval(500, 330, 118, eh), "#ffffff"); O(oval(500, 330, 118, eh), 9);
    if (c.blink < 0.6) { p.fill(oval(512, 338, 54, Math.min(54, eh * 0.7)), "#3aa83a").fill(oval(518, 342, 26, Math.min(26, eh * 0.4)), "#141018").fill(oval(498, 318, 12, 10), "#ffffff"); }
    L("M 392 214 L 470 236 M 608 214 L 530 236", 12);   // one long angled brow, split by the eye's top
    if (c.mouth < 0.08) L("M 420 492 C 460 520 540 520 580 488", 9);
    else { const h = 30 + c.mouth * 70, mouth = `M 410 470 C 440 458 560 458 590 470 C 590 ${470 + h} 550 ${485 + h} 500 ${485 + h} C 450 ${485 + h} 410 ${470 + h} 410 470 Z`;
      p.fill(mouth, "#6a0a24").fill("M 410 470 C 440 458 560 458 590 470 L 588 490 C 550 480 450 480 412 490 Z", "#ffffff", mouth).fill(`M 450 ${470 + h} C 470 ${445 + h} 530 ${445 + h} 550 ${470 + h} C 530 ${482 + h} 470 ${482 + h} 450 ${470 + h} Z`, "#ff5a7a", mouth); O(mouth, 9); }
  });
}
