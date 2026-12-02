// Mr. Fenwick and his coffee. Era: 1950s mid-century modern (references/eras.md). An example drawing module.
export const meta = { name: "Fenwick", era: "midcentury", frames: 1, fps: 1 };
/** The set: drawn on the card only, never in the cutout. */
export function set(p, { oval, shift }) {
  const off = (d, c) => p.fill(shift(d, 14, 10), c), ln = (d, w = 3.2) => p.stroke(d, w, { taper: [0.04, 0.04], wobble: 1.2 });
  // Set: a sun disc, a tilted window, a lamp, a ground line.
  p.fill(oval(730, 250, 130, 130), "#e9846a").fill("M 120 180 L 300 150 L 320 390 L 140 410 Z", "#9cc3b8").fill("M 150 230 L 290 210 M 220 160 L 232 400", "#efe6d2");
  ln("M 120 180 L 300 150 L 320 390 L 140 410 Z", 2.4); ln("M 132 296 L 310 272", 2); ln("M 211 166 L 230 400", 2);
  off("M 800 520 L 860 520 L 880 600 L 780 600 Z", "#e0a63a"); ln("M 800 520 L 860 520 L 880 600 L 780 600 Z"); ln("M 830 600 L 830 860 M 790 860 L 870 860");
  ln("M 60 862 L 940 862", 2.6);
}
export function draw(p, { oval, shift }) {
  const off = (d, c) => p.fill(shift(d, 14, 10), c), ln = (d, w = 3.2) => p.stroke(d, w, { taper: [0.04, 0.04], wobble: 1.2 });
  // Mr. Fenwick: hat, long head, triangle nose, trapezoid coat, angular arms, stick legs.
  const hat = "M 432 150 L 566 156 L 576 252 L 424 250 Z", brim = "M 376 250 L 626 254 L 620 274 L 382 272 Z";
  const head = "M 444 272 L 560 274 L 568 396 Q 500 444 432 398 Z", nose = "M 530 318 L 616 362 L 528 372 Z";
  const coat = "M 446 424 L 556 424 L 610 650 L 392 650 Z", tie = "M 492 424 L 512 424 L 520 520 L 502 540 L 486 520 Z";
  off(hat, "#2e5d5b"); off(brim, "#2e5d5b"); off(head, "#f0c39a"); off(nose, "#f0c39a"); off(coat, "#e0a63a"); off(tie, "#d9533f");
  off("M 456 650 L 470 650 L 462 856 L 448 856 Z M 532 650 L 546 650 L 580 856 L 566 856 Z", "#2e5d5b");
  for (const d of [hat, brim, head, nose, coat, tie]) ln(d);
  ln("M 456 650 L 450 858 M 540 650 L 574 858"); ln("M 450 858 L 400 862 M 574 858 L 628 862", 5);
  ln("M 456 446 L 384 548 L 432 612"); ln("M 548 446 L 640 520 L 690 470");
  p.fill(oval(436, 616, 12, 12), "#f0c39a"); ln(oval(436, 616, 12, 12), 2.6);
  off("M 676 420 L 716 420 L 710 470 L 682 470 Z", "#f4f0e4"); ln("M 676 420 L 716 420 L 710 470 L 682 470 Z"); ln("M 716 432 C 732 432 732 456 712 456", 2.4); ln("M 688 410 C 682 396 694 386 688 372 M 704 410 C 698 396 710 386 704 372", 2);
  p.fill(oval(474, 322, 5, 5), "#2a2420").fill(oval(512, 318, 5, 5), "#2a2420"); ln("M 462 300 L 486 304 M 502 300 L 526 296", 2.6); ln("M 482 404 L 520 400", 2.6);
}
