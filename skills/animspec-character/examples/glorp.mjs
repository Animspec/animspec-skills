// Glorp, a squat, worried three-eyed alien. Era: 1990s Saturday morning (animspec-character references/eras.md). Original.
// A rig: build with --bpm 60 (one beat = one second).
export const meta = { name: "Glorp", era: "saturday", rate: 12 };
/** tilt (body, deg), bob (px), armL / armR (deg raise), mouth 0..1, ant -1..1 (eyestalk wiggle), blink 0..1. */
export const controls = { tilt: 0, bob: 0, armL: 0, armR: 0, mouth: 0, ant: 0, blink: 0 };
export const moves = {
  talk: { beats: 2, overlap: { ant: 0.2, armL: 0.12 }, keys: [
    { at: 0, c: { tilt: 0, bob: 0, armL: 0, armR: 0, ant: 0, blink: 0 } },
    { at: 0.5, c: { tilt: -5, bob: 10, armL: 60, ant: -1 } },
    { at: 1.0, c: { tilt: 3, bob: 0, armL: 20, armR: 50, ant: 0.8 } },
    { at: 1.22, c: { blink: 0 } }, { at: 1.3, c: { blink: 1 } }, { at: 1.4, c: { blink: 0 } },
    { at: 1.6, c: { tilt: -2, bob: 6, armR: 10, ant: -0.4 } }] },
};
export function draw(p, c, { oval }) {
  const O = (d, w = 11) => p.stroke(d, w, { taper: [0.03, 0.03], outline: true, swell: 0.25 }), L = (d, w = 6) => p.stroke(d, w, { taper: [0.2, 0.2] });
  for (const x of [420, 580]) { p.fill(oval(x, 880, 70, 34), "#ff9a1a"); O(oval(x, 880, 70, 34), 9); }
  p.group({ origin: [500, 860], rotate: c.tilt, translate: [0, c.bob] }, () => {
    for (const [sx, s, raise] of [[262, -1, c.armL], [738, 1, c.armR]]) { const hy = 690 - raise * 1.6, hx = sx + s * (70 - raise * 0.3); L(`M ${sx} 680 Q ${sx + s * 40} ${(680 + hy) / 2 + 20} ${hx} ${hy}`, 12); p.fill(oval(hx, hy, 30, 28), "#ff5aa8"); O(oval(hx, hy, 30, 28), 8); }
    const blob = "M 500 400 C 700 400 770 520 760 650 C 750 790 650 860 500 860 C 350 860 250 790 240 650 C 230 520 300 400 500 400 Z";
    p.fill(blob, "#ff5aa8").fill("M 760 650 C 750 790 650 860 500 860 C 620 820 720 740 728 640 C 734 560 712 490 670 450 C 740 500 766 570 760 650 Z", "#d02a7a", blob, { shade: true }); O(blob);
    // three eyes on stalks, wiggling out of step
    for (const [bx, k] of [[390, -1], [500, 0], [610, 1]]) { const sway = c.ant * 30 * (k === 0 ? -0.6 : 1), tx = bx + k * 40 + sway, ty = 230 + Math.abs(k) * 40, r = 52 - Math.abs(k) * 8, eh = r * (1 - 0.85 * c.blink);
      L(`M ${bx} 420 C ${bx} 340 ${tx} 320 ${tx} ${ty + r}`, 12); p.fill(oval(tx, ty, r, eh), "#ffffff"); O(oval(tx, ty, r, eh), 8);
      if (c.blink < 0.6) p.fill(oval(tx + 6, ty + 6, r * 0.42, Math.min(r * 0.42, eh * 0.6)), "#141018").fill(oval(tx - 8, ty - 10, 8, 7), "#ffffff"); }
    L("M 408 556 L 470 534 M 592 556 L 530 534", 11);   // worried brows: the inner ends lifted
    if (c.mouth < 0.08) L("M 430 640 C 470 620 530 620 570 640", 9);
    else { const h = 34 + c.mouth * 80, mouth = `M 400 610 C 440 596 560 596 600 610 C 604 ${612 + h} 560 ${630 + h} 500 ${630 + h} C 440 ${630 + h} 396 ${612 + h} 400 610 Z`;
      p.fill(mouth, "#5a0a30").fill("M 400 610 C 440 596 560 596 600 610 L 598 632 C 560 620 440 620 402 632 Z", "#ffffff", mouth).fill(`M 445 ${612 + h} C 470 ${585 + h} 530 ${585 + h} 555 ${612 + h} C 530 ${626 + h} 470 ${626 + h} 445 ${612 + h} Z`, "#ff8aa8", mouth); O(mouth, 9); }
    const bow = "M 500 790 L 430 760 L 430 820 Z M 500 790 L 570 760 L 570 820 Z"; p.fill(bow, "#ffe23a"); O(bow, 8); p.fill(oval(500, 790, 18, 18), "#ffe23a"); O(oval(500, 790, 18, 18), 7);
  });
}
