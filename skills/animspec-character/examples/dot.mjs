// Dot, mid-yell. Era: 1990s Saturday morning (references/eras.md). An example drawing module.
export const meta = { name: "Dot", era: "saturday", frames: 1, fps: 1 };
export function set(p) {
  const O = (d, w = 11) => p.stroke(d, w, { taper: [0.03, 0.03], outline: true, swell: 0.25 }), L = (d, w = 6) => p.stroke(d, w, { taper: [0.2, 0.2] });
  let burst = ""; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 300 : 430; burst += `${i ? " L" : "M"} ${(500 + Math.cos(a) * r).toFixed(0)} ${(420 + Math.sin(a) * r * 0.9).toFixed(0)}`; }
  p.fill(burst + " Z", "#ffe23a"); O(burst + " Z", 8);
}
export function draw(p, { oval }) {
  const O = (d, w = 11) => p.stroke(d, w, { taper: [0.03, 0.03], outline: true, swell: 0.25 }), L = (d, w = 6) => p.stroke(d, w, { taper: [0.2, 0.2] });
  // Dot: huge head, two pigtail puffs, a tiny triangle dress, stick legs, giant sneakers, arms up.
  p.stroke("M 470 640 L 340 600 L 200 500 M 530 640 L 660 600 L 800 500", 12, { taper: [0, 0] });
  for (const [x, y] of [[190, 488], [810, 488]]) { p.fill(oval(x, y, 34, 30), "#ffc49a"); O(oval(x, y, 34, 30), 8); }
  p.stroke("M 470 790 L 462 880 M 530 790 L 548 880", 12, { taper: [0, 0] });
  for (const [x, y, s] of [[440, 900, -1], [580, 900, 1]]) { const shoe = `M ${x - 20 * s} ${y - 26} L ${x + 60 * s} ${y - 20} C ${x + 100 * s} ${y - 16} ${x + 100 * s} ${y + 26} ${x + 50 * s} ${y + 26} L ${x - 30 * s} ${y + 26} Z`; p.fill(shoe, "#ff3d8a").fill(`M ${x - 30 * s} ${y + 10} L ${x + 90 * s} ${y + 10} L ${x + 80 * s} ${y + 26} L ${x - 30 * s} ${y + 26} Z`, "#ffffff", shoe); O(shoe, 9); }
  const dress = "M 500 600 L 600 800 L 400 800 Z"; p.fill(dress, "#8a3cff").fill("M 500 600 L 600 800 L 540 800 Z", "#5a1cc0", dress, { shade: true }); O(dress, 10);
  for (const [x, y] of [[300, 180], [700, 180]]) { p.fill(oval(x, y, 78, 70), "#ff7a1a").fill(oval(x + 22, y + 18, 52, 44), "#d85000", oval(x, y, 78, 70), { shade: true }); O(oval(x, y, 78, 70)); }
  const head = "M 500 150 C 650 150 720 250 720 380 C 720 520 630 610 500 610 C 370 610 280 520 280 380 C 280 250 350 150 500 150 Z";
  p.fill(head, "#ffc49a").fill("M 720 380 C 720 520 630 610 500 610 C 600 580 680 500 690 380 C 694 300 680 240 640 190 C 700 230 720 300 720 380 Z", "#f09a70", head, { shade: true });
  p.fill("M 290 330 C 290 200 380 150 500 150 C 620 150 710 200 710 330 C 660 260 600 250 560 300 C 540 250 470 240 440 300 C 400 250 330 260 290 330 Z", "#ff7a1a"); O(head);
  p.stroke("M 290 330 C 330 260 400 250 440 300 C 470 240 540 250 560 300 C 600 250 660 260 710 330", 9, { taper: [0.05, 0.05] });
  // Face: eyes squeezed shut in a yell, angry brows, a giant open mouth.
  L("M 380 360 L 450 390 L 380 410", 10); L("M 620 360 L 550 390 L 620 410", 10); L("M 370 320 L 460 350 M 630 320 L 540 350", 12);
  const mouth = "M 400 440 C 420 420 580 420 600 440 C 620 520 560 580 500 580 C 440 580 380 520 400 440 Z";
  p.fill(mouth, "#6a0a24").fill("M 400 440 C 420 420 580 420 600 440 L 596 462 C 560 450 440 450 404 462 Z", "#ffffff", mouth).fill("M 450 560 C 470 520 530 520 550 560 C 530 578 470 578 450 560 Z", "#ff5a7a", mouth); O(mouth, 9);
}
