// Pip, a marshmallow kid. Era: 2010s modern flat (references/eras.md). An example drawing module.
export const meta = { name: "Pip", era: "modern", frames: 1, fps: 1 };
export function set(p) {
  for (const [x, y, r] of [[180, 200, 16], [820, 160, 12], [860, 420, 18], [140, 520, 10], [760, 700, 14]]) { const s = `M ${x} ${y - r} L ${x + r * 0.3} ${y - r * 0.3} L ${x + r} ${y} L ${x + r * 0.3} ${y + r * 0.3} L ${x} ${y + r} L ${x - r * 0.3} ${y + r * 0.3} L ${x - r} ${y} L ${x - r * 0.3} ${y - r * 0.3} Z`; p.fill(s, "#ffd27a"); }
}
export function draw(p, { oval }) {
  const T = (d, w = 5) => p.stroke(d, w, { taper: [0.02, 0.02], wobble: 0 }), N = (d) => p.stroke(d, 6, { taper: [0, 0], wobble: 0 });
  p.fill(oval(500, 880, 200, 22), "#f2c6bd");
  N("M 450 840 C 446 860 440 870 430 876"); N("M 550 840 C 556 860 566 868 580 872");
  p.fill(oval(420, 878, 24, 12), "#3a2a3a").fill(oval(588, 874, 24, 12), "#3a2a3a");
  N("M 350 620 C 290 610 260 560 250 500"); N("M 650 620 C 720 640 760 700 770 760");
  p.fill(oval(248, 490, 16, 16), "#fff6f0").fill(oval(772, 772, 16, 16), "#fff6f0"); T(oval(248, 490, 16, 16), 4); T(oval(772, 772, 16, 16), 4);
  const blob = "M 500 300 C 660 300 690 420 690 560 C 690 760 620 850 500 850 C 380 850 310 760 310 560 C 310 420 340 300 500 300 Z";
  p.fill(blob, "#fff6f0").fill("M 316 660 C 420 690 580 690 684 660 L 688 720 C 580 752 420 752 312 720 Z", "#9fd8cf", blob).fill("M 330 760 C 420 790 580 790 670 760 L 660 800 C 580 830 420 830 340 800 Z", "#9fd8cf", blob); T(blob);
  const leaf = "M 500 302 C 470 250 480 200 520 170 C 560 210 550 270 500 302 Z"; p.fill(leaf, "#7cc47a"); T(leaf, 4); T("M 500 300 L 514 210", 3);
  p.fill(oval(410, 500, 9, 11), "#3a2a3a").fill(oval(590, 500, 9, 11), "#3a2a3a");
  T("M 486 530 C 492 540 508 540 514 530", 4);
  p.fill(oval(380, 545, 26, 12), "#ffb3b3").fill(oval(620, 545, 26, 12), "#ffb3b3");
}
