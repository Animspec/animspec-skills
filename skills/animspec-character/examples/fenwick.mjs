// Mr. Fenwick, a presenter. Era: 1950s mid-century modern (references/eras.md). An example rig for documentaries and
// explainers: he talks (mouth), tilts his head, raises his brows and points at what he's explaining. Build it at
// --bpm 60 so one beat is one second; mid-century holds poses, so it draws 8 a second.
export const meta = { name: "Fenwick", era: "midcentury", rate: 8 };
/** Controls: tilt (head, deg), bob (head, px), brow 0..1 (raised), armR (upper arm, deg: 0 right, -90 up), bend
 *  (elbow, deg), point 0..1 (finger out), mouth 0..1. */
export const controls = { tilt: 0, bob: 0, brow: 0, armR: 50, bend: -60, point: 0, mouth: 0 };
export const moves = {
  talk: { beats: 2, overlap: { armR: 0.15, bend: 0.15 }, keys: [
    { at: 0, c: { tilt: 0, bob: 0, brow: 0, armR: 50, bend: -60, point: 0 } },
    { at: 0.5, c: { tilt: 4, bob: -3, brow: 1, armR: 28, bend: -40 } },
    { at: 1.2, c: { tilt: -2, bob: 0, brow: 0.3, armR: 46, bend: -58 } }] },
  point: { beats: 2, keys: [
    { at: 0, c: { tilt: -6, brow: 1, armR: -8, bend: 0, point: 1 } },
    { at: 1, c: { tilt: -4, brow: 0.6, armR: -13, bend: -4, point: 1 } }] },
};
/** The set: drawn on the card only, never in the cutout. */
export function set(p, { oval, shift }) {
  const off = (d, c) => p.fill(shift(d, 14, 10), c), ln = (d, w = 3.2) => p.stroke(d, w, { taper: [0.04, 0.04], wobble: 1.2 });
  p.fill(oval(730, 250, 130, 130), "#e9846a").fill("M 120 180 L 300 150 L 320 390 L 140 410 Z", "#9cc3b8");
  ln("M 120 180 L 300 150 L 320 390 L 140 410 Z", 2.4); ln("M 132 296 L 310 272", 2); ln("M 211 166 L 230 400", 2);
  off("M 800 520 L 860 520 L 880 600 L 780 600 Z", "#e0a63a"); ln("M 800 520 L 860 520 L 880 600 L 780 600 Z"); ln("M 830 600 L 830 860 M 790 860 L 870 860");
  ln("M 60 862 L 940 862", 2.6);
}
const R = (a) => (a * Math.PI) / 180;
export function draw(p, c, { oval, shift }) {
  const off = (d, col) => p.fill(shift(d, 14, 10), col), ln = (d, w = 3.2) => p.stroke(d, w, { taper: [0.04, 0.04], wobble: 1.2 });
  const coat = "M 446 424 L 556 424 L 610 650 L 392 650 Z", tie = "M 492 424 L 512 424 L 520 520 L 502 540 L 486 520 Z";
  off(coat, "#e0a63a"); off(tie, "#d9533f"); off("M 456 650 L 470 650 L 462 856 L 448 856 Z M 532 650 L 546 650 L 580 856 L 566 856 Z", "#2e5d5b");
  ln(coat); ln(tie); ln("M 456 650 L 450 858 M 540 650 L 574 858"); ln("M 450 858 L 400 862 M 574 858 L 628 862", 5);
  // Left arm on the hip, holding his coffee.
  ln("M 456 446 L 384 548 L 432 612"); off("M 404 600 L 444 600 L 438 650 L 410 650 Z", "#f4f0e4"); ln("M 404 600 L 444 600 L 438 650 L 410 650 Z"); ln("M 404 612 C 388 612 388 636 408 636", 2.4);
  // Right arm: upper arm and forearm at angles; a pointing finger.
  const sh = [548, 446], el = [sh[0] + 110 * Math.cos(R(c.armR)), sh[1] + 110 * Math.sin(R(c.armR))], fa = c.armR + c.bend, hd = [el[0] + 100 * Math.cos(R(fa)), el[1] + 100 * Math.sin(R(fa))];
  ln(`M ${sh[0]} ${sh[1]} L ${el[0]} ${el[1]} L ${hd[0]} ${hd[1]}`);
  p.fill(oval(hd[0], hd[1], 13, 13), "#f0c39a"); ln(oval(hd[0], hd[1], 13, 13), 2.6);
  if (c.point > 0.05) { const tip = [hd[0] + 34 * c.point * Math.cos(R(fa)), hd[1] + 34 * c.point * Math.sin(R(fa))]; ln(`M ${hd[0]} ${hd[1]} L ${tip[0]} ${tip[1]}`, 4); }
  // Head: hat, long head, triangle nose; tilts and bobs about the neck.
  p.group({ origin: [500, 420], rotate: c.tilt, translate: [0, c.bob] }, () => {
    const hat = "M 432 150 L 566 156 L 576 252 L 424 250 Z", brim = "M 376 250 L 626 254 L 620 274 L 382 272 Z", head = "M 444 272 L 560 274 L 568 396 Q 500 444 432 398 Z", nose = "M 530 318 L 616 362 L 528 372 Z";
    off(hat, "#2e5d5b"); off(brim, "#2e5d5b"); off(head, "#f0c39a"); off(nose, "#f0c39a"); for (const d of [hat, brim, head, nose]) ln(d);
    p.fill(oval(474, 322, 5, 5), "#2a2420").fill(oval(512, 318, 5, 5), "#2a2420");
    const b = c.brow * 9; ln(`M 462 ${300 - b} L 486 ${304 - b * 1.3} M 502 ${300 - b * 1.3} L 526 ${296 - b}`, 2.6);
    if (c.mouth < 0.08) ln("M 482 404 L 520 400", 2.6);
    else { const m = `M 482 401 L 520 397 L ${516} ${400 + c.mouth * 24} L ${488} ${402 + c.mouth * 22} Z`; p.fill(m, "#2a2420"); }
  });
}
