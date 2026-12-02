// Whistle, a dancing teakettle. Era: 1930s rubber hose (references/eras.md). An example drawing module.
export const meta = { name: "Whistle", era: "hose", frames: 8, fps: 12 };
const K = "#1a1410", W = "#f6efe0", G = "#a8987c", LINE = { taper: [0, 0], wobble: 0 };
/** A puffy cartoon glove: palm and four bumps, outlined as one shape (black underlay, white on top), with a flared cuff. */
function glove(p, oval, cx, cy, a, lw = 9) { const R = (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  const blobs = [[0, 0, 38], [-30, -36, 17], [-8, -46, 18], [16, -44, 17], [38, -22, 16]].map(([x, y, r]) => { const [X, Y] = R(x, y); return oval(X, Y, r, r); });
  const [c0, c1, c2, c3] = [R(-30, 30), R(30, 30), R(40, 62), R(-40, 62)], cuff = `M ${c0[0]} ${c0[1]} L ${c1[0]} ${c1[1]} L ${c2[0]} ${c2[1]} L ${c3[0]} ${c3[1]} Z`;
  for (const b of [...blobs, cuff]) p.fill(b, K, undefined, { detail: true }).stroke(b, lw * 2, LINE);
  for (const b of [...blobs, cuff]) p.fill(b, W);
  const [s0, s1] = [R(-26, 40), R(26, 40)]; p.stroke(`M ${s0[0]} ${s0[1]} L ${s1[0]} ${s1[1]}`, 5, LINE);
  for (const x of [-14, 8]) { const [a0, a1] = [R(x, -10), R(x + 2, -30)]; p.stroke(`M ${a0[0]} ${a0[1]} L ${a1[0]} ${a1[1]}`, 4, LINE); } }

export function draw(p, { frame, frames, oval }) {
  const sw = Math.sin((frame / frames) * Math.PI * 2);
  p.pencil(oval(500, 565, 200, 175)).pencil("M 500 300 L 500 960").pencil("M 300 920 L 720 920");
  p.fill(oval(510, 935, 230, 26), G);
  // Legs (hoses) and shoes.
  p.stroke(`M 450 720 C 440 790 ${414 + sw * 10} 840 ${396 + sw * 10} 884`, 16, LINE).stroke(`M 556 722 C 580 790 ${612 - sw * 10} 826 ${650 - sw * 10} 866`, 16, LINE);
  for (const [cx, cy] of [[378 + sw * 10, 902], [668 - sw * 10, 886]]) p.fill(oval(cx, cy, 72, 34), K).fill(oval(cx - 26, cy - 14, 18, 8), W);
  // Arms (hoses): one waving, one on the hip.
  p.stroke(`M 360 462 C 320 440 ${280 + sw * 8} 400 ${262 + sw * 8} 338`, 16, LINE).stroke("M 676 606 C 744 606 772 650 768 704", 16, LINE);
  // Handle, spout, body, lid.
  p.stroke("M 676 470 C 800 450 808 660 684 652", 30, LINE);
  p.fill("M 318 574 C 252 556 220 504 196 438 C 192 426 222 414 230 428 C 252 480 284 512 326 520 Z", K);
  p.fill(oval(500, 565, 200, 175), K);
  p.fill("M 500 418 C 604 418 650 492 648 566 C 646 646 590 702 500 702 C 410 702 354 646 352 566 C 350 492 396 418 500 418 Z", W);
  p.fill(`M 372 404 C 396 ${346 - sw * 6} 604 ${346 + sw * 6} 628 404 Z`, K).fill(oval(500 + sw * 4, 330, 30, 24), K).fill(oval(490 + sw * 4, 322, 10, 7), W).fill("M 356 398 L 644 398 L 644 420 L 356 420 Z", K);
  // Pie-cut eyes, nose, grin.
  for (const [cx, dir] of [[456, 1], [544, -1]]) { p.fill(oval(cx, 506, 34, 54), W).stroke(oval(cx, 506, 34, 54), 7, LINE);
    p.fill(oval(cx + dir * 6, 524, 22, 34), K).fill(`M ${cx + dir * 6} 522 L ${cx + dir * 14} 484 L ${cx + dir * 34} 500 Z`, W, oval(cx + dir * 6, 524, 22, 34)); }
  p.fill(oval(500, 586, 22, 14), K).fill(oval(494, 582, 6, 4), W);
  const grin = "M 408 606 C 436 690 564 690 592 606 C 548 630 452 630 408 606 Z";
  p.fill(grin, K).fill("M 456 662 C 474 640 526 640 544 662 C 528 676 472 676 456 662 Z", G, grin).stroke("M 400 596 C 404 606 410 614 418 618 M 600 596 C 596 606 590 614 582 618", 6, LINE);
  // Gloves last, so they sit on top.
  glove(p, oval, 258 + sw * 8, 296, -0.35 + sw * 0.1); glove(p, oval, 772, 712, 2.6);
  // Motion lines by the waving hand.
  p.stroke("M 176 250 C 166 280 166 310 176 340 M 146 260 C 136 290 136 320 146 350", 6, LINE);
}
