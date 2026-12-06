// Kiri: an original character's face, front view, on the pen's 1000 x 1000 page.
// One drawing, two finishes: `manga` (thin ink, big eyes, one ink) and `pop` (heavy outline, flat inks).
// Front view only: run the head-model turnaround (animspec-character, references/head-model.md) before
// drawing Kiri at a three-quarter or profile yaw.
import { oval, mirror } from "../../scripts/pen.mjs";

export const meta = { name: "Kiri", page: 1000 };

/** The shapes, also used as masks for the print screens. */
export const SHAPES = {
  face: "M 272 430 C 272 640 390 800 500 832 C 610 800 728 640 728 430 C 728 250 272 250 272 430 Z",
  hairBack: "M 236 486 C 206 196 378 118 500 118 C 622 118 794 196 764 486 L 776 712 C 728 734 690 716 676 668 L 324 668 C 310 716 272 734 224 712 Z",
  bangs: "M 236 486 C 206 196 378 118 500 118 C 622 118 794 196 764 486 L 742 478 Q 716 420 690 470 Q 668 380 620 452 Q 590 360 548 446 Q 520 350 470 450 Q 432 360 400 456 Q 360 370 330 470 Q 300 410 258 478 L 236 486 Z",
  neck: "M 438 760 L 438 900 L 562 900 L 562 760 Z",
  body: "M 236 1000 C 256 918 376 884 440 874 L 560 874 C 624 884 744 918 764 1000 Z",
  foreheadShadow: "M 262 440 C 330 500 670 500 738 440 L 738 380 L 262 380 Z",
  neckShadow: "M 430 770 C 470 830 530 830 570 770 L 570 860 L 430 860 Z",
};
const FACE_LINE = "M 272 430 C 272 640 390 800 500 832 C 610 800 728 640 728 430";
const HAIR_LINE = "M 324 668 C 310 716 272 734 224 712 L 236 486 C 206 196 378 118 500 118 C 622 118 794 196 764 486 L 776 712 C 728 734 690 716 676 668";
const BANG_EDGE = "M 742 478 Q 716 420 690 470 Q 668 380 620 452 Q 590 360 548 446 Q 520 350 470 450 Q 432 360 400 456 Q 360 370 330 470 Q 300 410 258 478";
const STRANDS = ["M 500 196 C 470 240 452 300 448 420", "M 560 210 C 590 260 600 330 590 400", "M 420 220 C 392 270 380 330 386 410", "M 300 520 C 290 590 296 640 312 666", "M 700 520 C 710 590 704 640 688 666"];
const both = (d) => [d, mirror(d, 500)];

/** Where the eyes are, for catchlights drawn on top of everything. */
export const EYES = { y: 548, x: [398, 602] };

/** The eyes and mouth, cut out of any screen laid over the skin. */
export function features(style) {
  const manga = style === "manga";
  const lips = "M 438 728 C 468 712 488 718 500 726 C 512 718 532 712 562 728 C 534 774 466 774 438 728 Z";
  return [...EYES.x.map((x) => oval(x, EYES.y, manga ? 66 : 58, manga ? 54 : 34)), ...(manga ? [] : [lips])];
}

/** Flat colour shapes, back to front. */
export function drawFills(p, style) {
  const manga = style === "manga";
  const c = manga
    ? { skin: "#ffffff", hair: "#ffffff", iris: "#1c1424", body: "#ffffff" }
    : { skin: "#fff8e7", hair: "#ffd400", iris: "#1f5fd1", body: "#1f5fd1", lips: "#e4202a" };
  const ew = manga ? 66 : 58, eh = manga ? 54 : 34;
  p.fill(SHAPES.hairBack, c.hair);
  p.fill(SHAPES.neck, c.skin); p.fill(SHAPES.body, c.body); p.fill(SHAPES.face, c.skin);
  for (const x of EYES.x) {
    const ix = x + (x < 500 ? 6 : -6);
    p.fill(oval(x, EYES.y, ew, eh), "#ffffff");
    p.fill(oval(ix, EYES.y + 4, manga ? 38 : 26, manga ? 48 : 30), c.iris);
    p.fill(oval(ix, EYES.y + 6, manga ? 18 : 12, manga ? 24 : 14), "#111111");
  }
  if (!manga) {
    p.fill("M 438 728 C 468 712 488 718 500 726 C 512 718 532 712 562 728 C 532 740 468 740 438 728 Z", c.lips);
    p.fill("M 438 728 C 466 772 534 772 562 728 C 532 740 468 740 438 728 Z", c.lips);
  }
  p.fill(SHAPES.bangs, c.hair);
}

/** Ink lines (anime line weights for manga; heavier, pop). */
export function drawInk(p, style) {
  const manga = style === "manga", o = { outline: true, swell: 0.45, wobble: 0.3, taper: [0, 0] };
  const ex = EYES.x[0], ey = EYES.y, ew = manga ? 66 : 58, eh = manga ? 54 : 34;
  p.stroke(HAIR_LINE, manga ? 10 : 16, o);
  p.stroke(SHAPES.body, manga ? 10 : 16, o);
  for (const x of [438, 562]) p.stroke(`M ${x} 790 L ${x} 880`, manga ? 6 : 10, { taper: [0, 0.3], wobble: 0 });
  p.stroke(FACE_LINE, manga ? 11 : 16, o);
  p.stroke(BANG_EDGE, manga ? 8 : 12, { taper: [0.05, 0.05], wobble: 0.3 });
  for (const d of STRANDS) p.stroke(d, manga ? 6 : 8, { taper: [0.15, 0.85], wobble: 0.3 });
  for (const d of both(manga ? "M 340 466 C 370 452 410 450 446 460" : "M 330 470 C 360 448 410 444 452 462")) p.stroke(d, manga ? 5 : 12, { taper: [0.3, 0.6], wobble: 0 });
  for (const d of both(`M ${ex - ew} ${ey - 4} C ${ex - ew + 24} ${ey - eh - 8} ${ex + ew - 22} ${ey - eh - 10} ${ex + ew} ${ey - 10}`)) p.stroke(d, manga ? 16 : 18, { taper: [0.05, 0.5], wobble: 0 });
  for (const d of both(`M ${ex - ew} ${ey - 4} L ${ex - ew - 18} ${ey - 20}`)) p.stroke(d, manga ? 8 : 12, { taper: [0, 0.9], wobble: 0 });
  if (!manga) for (const k of [0, 1, 2]) for (const d of both(`M ${ex - ew + 10 + k * 18} ${ey - eh - 2 - k * 3} L ${ex - ew + 2 + k * 18} ${ey - eh - 26 - k * 3}`)) p.stroke(d, 6, { taper: [0, 0.9], wobble: 0 });
  for (const d of both(`M ${ex - ew + 14} ${ey + eh - 6} C ${ex - 10} ${ey + eh + 6} ${ex + 20} ${ey + eh + 6} ${ex + ew - 10} ${ey + eh - 10}`)) p.stroke(d, 4.5, { taper: [0.35, 0.35], wobble: 0 });
  for (const x of EYES.x) p.stroke(oval(x + (x < 500 ? 6 : -6), ey + 4, manga ? 38 : 26, manga ? 48 : 30), 4, { wobble: 0 });
  if (manga) {
    p.stroke("M 506 640 L 494 664", 4.5, { taper: [0.2, 0.2], wobble: 0 });
    p.stroke("M 466 732 C 488 742 512 742 534 732", 5, { taper: [0.3, 0.3], wobble: 0 });
    for (const k of [0, 1, 2]) for (const d of both(`M ${352 + k * 16} 640 L ${340 + k * 16} 660`)) p.stroke(d, 4, { taper: [0.3, 0.3], wobble: 0 }); // blush
  } else {
    p.stroke("M 500 604 C 490 640 482 664 500 676 C 512 682 524 676 530 668", 8, { taper: [0.2, 0.3], wobble: 0 });
    p.stroke("M 438 728 C 468 712 488 718 500 726 C 512 718 532 712 562 728", 8, { taper: [0.1, 0.1], wobble: 0 });
    p.stroke("M 438 728 C 466 772 534 772 562 728", 8, { taper: [0.1, 0.1], wobble: 0 });
    p.stroke("M 440 730 C 470 740 530 740 560 730", 5, { taper: [0.2, 0.2], wobble: 0 });
  }
}
