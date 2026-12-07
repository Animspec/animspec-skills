// Modern full-body example. Play greeting once for the walk, wave, and hop.
// Feet are keyed on the page; the torso root travels between them.
export const meta = { name: "Kelo", era: "modern", rate: 12 };
export const controls = {
  travel: -0.144, leftX: 0.306, rightX: 0.406, leftY: 837, rightY: 837,
  leftToe: 0, rightToe: 0, leftKnee: 0, rightKnee: 0,
  leftArm: 0, rightArm: 0, leftElbow: 0, rightElbow: 0,
  lean: 0, tilt: 0, blink: 0, mouth: 0, crouch: 0, lift: 0, turn: 0,
};

export const moves = {
  greeting: {
    beats: 8,
    linear: ["travel"],
    overlap: { tilt: 0.06 },
    keys: [
      { at: 0, c: controls },
      { at: 0.30, c: { travel: -0.144, turn: 1, leftX: 0.306, leftY: 837, leftToe: 0, leftKnee: 0, lean: 2 } },
      { at: 0.49, c: { travel: -0.133, leftY: 808, leftToe: 12, rightArm: -15, leftArm: -15, crouch: -3, tilt: -2 } },
      { at: 0.68, c: { leftToe: -12 } },
      { at: 0.82, c: { leftX: 0.461, leftY: 837, leftToe: 0, rightX: 0.406, rightY: 837, rightToe: 0, crouch: 5, lean: 4 } },
      { at: 1.08, c: { rightY: 805, rightToe: 10, leftArm: 17, rightArm: 17, crouch: -6, tilt: 1, blink: 0 } },
      { at: 1.21, c: { blink: 1 } },
      { at: 1.29, c: { rightToe: -12 } },
      { at: 1.33, c: { blink: 0 } },
      { at: 1.43, c: { rightX: 0.52, rightY: 837, rightToe: 0, leftX: 0.461, leftY: 837, leftToe: 0, crouch: 5, lean: 4 } },
      { at: 1.69, c: { leftY: 804, leftToe: 10, rightArm: -18, leftArm: -18, crouch: -6, tilt: -2 } },
      { at: 1.90, c: { leftToe: -12 } },
      { at: 2.04, c: { leftX: 0.594, leftY: 837, leftToe: 0, rightX: 0.52, rightY: 837, rightToe: 0, crouch: 5 } },
      { at: 2.31, c: { rightY: 808, rightToe: 10, leftArm: 15, rightArm: 15, crouch: -5, tilt: 1 } },
      { at: 2.53, c: { rightToe: -10 } },
      { at: 2.58, c: { travel: 0.133 } },
      { at: 2.68, c: { rightX: 0.694, rightY: 837, rightToe: 0, lean: 1, crouch: 6, turn: 1 } },
      { at: 2.81, c: { travel: 0.144, leftArm: 0, rightArm: 0, crouch: 0, lean: 0, tilt: 0 } },
      { at: 2.97, c: { turn: 0 } },
      { at: 3.03, c: { rightArm: 0, rightElbow: 0, tilt: 0, mouth: 0 } },
      { at: 3.45, c: { rightArm: -57, rightElbow: -79, tilt: -5, mouth: 0.6 } },
      { at: 3.76, c: { rightArm: -57, rightElbow: -49, tilt: -4, mouth: 0.15 } },
      { at: 4.04, c: { rightArm: -59, rightElbow: -91, tilt: -5, mouth: 0.9, blink: 0 } },
      { at: 4.16, c: { blink: 1 } },
      { at: 4.29, c: { blink: 0 } },
      { at: 4.35, c: { rightArm: -59, rightElbow: -48, tilt: -4, mouth: 0 } },
      { at: 4.61, c: { rightArm: -57, rightElbow: -76, tilt: -3 } },
      { at: 4.99, c: { rightArm: 0, rightElbow: 0, tilt: 0 } },
      { at: 5.30, c: { crouch: 0, leftKnee: 0, rightKnee: 0, lift: 0, leftArm: 0, rightArm: 0 } },
      { at: 5.57, c: { crouch: 34, leftKnee: -23, rightKnee: 23, lean: -3, leftArm: 14, rightArm: 14, tilt: 4 } },
      { at: 5.76, c: { crouch: -9, leftKnee: 0, rightKnee: 0, leftY: 837, rightY: 837, leftToe: 0, rightToe: 0, lift: 0, lean: 0, leftArm: -26, rightArm: -29, tilt: -2 } },
      { at: 6.04, c: { lift: 86, crouch: 2, leftY: 816, rightY: 814, leftToe: -8, rightToe: 8, leftArm: -45, rightArm: -49, leftElbow: -20, rightElbow: -22, tilt: -6, mouth: 0.8 } },
      { at: 6.34, c: { lift: 0, leftY: 837, rightY: 837, leftToe: 0, rightToe: 0, crouch: 26, leftKnee: -19, rightKnee: 19, leftArm: -20, rightArm: -23, leftElbow: 0, rightElbow: 0, tilt: 3, mouth: 0 } },
      { at: 6.54, c: { crouch: -5, leftKnee: 0, rightKnee: 0, leftArm: -5, rightArm: -5, tilt: -1 } },
      { at: 6.81, c: { crouch: 0, lean: 0, tilt: 0, leftArm: 0, rightArm: 0, blink: 0 } },
      { at: 7.02, c: { blink: 1 } },
      { at: 7.17, c: { blink: 0 } },
      { at: 8, c: { travel: 0.144, leftX: 0.594, rightX: 0.694, leftY: 837, rightY: 837 } },
    ],
  },
};

const SKIN = "#ad6048";
const HAIR = "#61a99e";
const SHIRT = "#7297b5";
const PANTS = "#344764";
const SHOES = "#e0cec1";
const INK = "#40302c";
const HEAD_FRONT = "M 331 275 C 325 190 394 158 500 158 C 606 158 675 190 669 275 C 683 375 657 434 601 473 Q 555 508 500 508 Q 445 508 399 473 C 343 434 317 375 331 275 Z";
const HEAD_TURNED = "M 343 267 C 343 190 405 158 515 158 C 612 158 678 202 671 279 C 680 346 705 389 671 433 Q 628 490 552 505 Q 474 510 417 484 C 349 449 331 356 343 267 Z";
const SHOE = "M -27 -4 Q 0 -5 24 -4 Q 28 12 45 18 Q 54 22 51 31 Q 43 37 -23 35 Q -31 35 -31 24 Q -29 10 -27 -4 Z";
const SHOE_LEFT = "M -24 -4 Q 0 -5 27 -4 Q 29 10 31 24 Q 31 35 23 35 Q -43 37 -51 31 Q -54 22 -45 18 Q -28 12 -24 -4 Z";
const SOLE = "M -25 27 Q 5 31 44 28";
const SOLE_LEFT = "M -44 28 Q -5 31 25 27";

function mix(from, to, t) {
  return from + (to - from) * t;
}

function tweenPath(front, turned, t) {
  if (!t) return front;
  if (t === 1) return turned;
  const numbers = /-?\d+(?:\.\d+)?/g;
  const target = turned.match(numbers).map(Number);
  let i = 0;
  return front.replace(numbers, (value) => mix(Number(value), target[i++], t).toFixed(2));
}

function line(p, path, color = INK) {
  p.stroke(path, 5, { taper: [0, 0], wobble: 0, color });
}

function drawHead(p, c, oval) {
  p.group({ origin: [500, 493], rotate: c.tilt }, () => {
    const t = c.turn;
    p.fill(oval(mix(342, 362, t), 366, 37, 38), SKIN);
    p.fill(oval(658, 366, mix(37, 2, t), 38), SKIN);
    p.fill(tweenPath(HEAD_FRONT, HEAD_TURNED, t), SKIN);
    p.fill("M 325 317 Q 284 308 297 262 Q 272 224 304 197 Q 309 159 351 148 Q 383 106 429 126 Q 468 89 515 111 Q 561 87 601 128 Q 653 115 676 157 Q 725 174 707 220 Q 729 258 699 287 L 676 308 Q 657 282 644 265 Q 627 293 608 303 Q 580 289 560 254 Q 537 284 518 298 Q 491 280 473 253 Q 454 283 432 302 Q 404 290 385 265 Q 369 291 344 305 Z", HAIR);
    p.fill(oval(mix(389, 448, t), 403, 19, 9), "#e18e83");
    p.fill(oval(mix(611, 650, t), 403, mix(19, 12, t), 9), "#e18e83");
    const nearX = mix(418, 478, t);
    const farX = mix(582, 624, t);
    const farRim = mix(55, 36, t);
    const frameFront = "M 333 346 L 365 351 M 635 351 L 667 346 M 470 353 Q 500 335 530 353";
    const frameTurned = "M 350 346 L 426 351 M 657 351 L 670 347 M 530 353 Q 563 335 590 353";
    line(p, tweenPath(frameFront, frameTurned, t));
    for (const [x, radius] of [[nearX, 55], [farX, farRim]]) {
      line(p, oval(x, 357, radius, 43));
      const pupil = x + 8 * t;
      if (c.blink >= 0.7) line(p, `M ${pupil - 8} 358 Q ${pupil} 365 ${pupil + 8} 358`);
      else p.fill(oval(pupil, 357, 8, 10 * (1 - c.blink)), INK);
    }
    const mouthX = mix(500, 570, t);
    if (c.mouth > 0.04) p.fill(oval(mouthX, 443, 18, 4 + c.mouth * 9), INK);
    else line(p, `M ${mouthX - 22} 436 Q ${mouthX} 458 ${mouthX + 22} 436`);
  });
}

function drawArm(p, arm, elbow, oval) {
  p.group({ origin: [598, 530], rotate: arm }, () => {
    p.fill("M 581 516 Q 606 505 631 535 L 664 582 Q 669 600 654 610 Q 636 622 623 609 L 582 559 Z", SHIRT);
    p.group({ origin: [644, 595], rotate: elbow }, () => {
      p.fill("M 626 590 Q 640 578 653 590 L 697 644 L 670 665 L 623 610 Z", SKIN);
      p.fill(oval(684, 654, 21, 26), SKIN);
    });
  });
}

function taper(a, b, fromWidth, toWidth) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy) || 1;
  const edge = ([x, y], radius) => `${x + dy / length * radius} ${y - dx / length * radius}`;
  return `M ${edge(a, fromWidth)} L ${edge(b, toWidth)} L ${edge(b, -toWidth)} L ${edge(a, -fromWidth)} Z`;
}

function walkingKnee(hip, foot) {
  const [dx, dy] = [foot[0] - hip[0], foot[1] - hip[1]];
  const distance = Math.hypot(dx, dy);
  const reach = Math.min(distance, 156);
  const upper = 78;
  const lower = 80;
  const along = (reach * reach + upper * upper - lower * lower) / (2 * reach);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
  return [hip[0] + (dx * along + dy * bend) / distance, hip[1] + (dy * along - dx * bend) / distance];
}

function drawLeg(p, hip, foot, kneeOffset, angle, side, turn, clearance, oval) {
  const relaxed = [mix(hip[0], foot[0], 0.54) + kneeOffset, mix(hip[1], foot[1], 0.54)];
  const swing = Math.min(1, clearance / 29);
  const bend = turn * mix(0.18, 1, swing);
  const knee = bend ? walkingKnee(hip, foot).map((value, i) => mix(relaxed[i], value, bend)) : relaxed;
  const far = side === -1;
  const pants = far && turn ? `rgb(${52 + 21 * turn}, ${71 + 22 * turn}, ${100 + 18 * turn})` : PANTS;
  const shoe = far && turn ? `rgb(${224 - 26 * turn}, ${206 - 21 * turn}, ${193 - 20 * turn})` : SHOES;
  p.fill(taper(hip, knee, 34, 30), pants);
  p.fill(oval(knee[0], knee[1], 30, 30), pants);
  p.fill(taper(knee, foot, 30, 27), pants);
  p.group({ translate: foot, rotate: angle }, () => {
    p.fill(far ? tweenPath(SHOE_LEFT, SHOE, turn) : SHOE, shoe);
    line(p, far ? tweenPath(SOLE_LEFT, SOLE, turn) : SOLE, "#9f8c81");
  });
}

function torsoTransform(c) {
  return {
    origin: [500, 708],
    rotate: c.lean,
    translate: [0, c.crouch - c.lift],
    scale: [1 + c.crouch * 0.0014 - c.turn * 0.16, 1 - c.crouch * 0.0017],
  };
}

export function draw(p, c, { oval }) {
  // Horizontal motion and foot targets use fractions of the drawing page.
  const travel = c.travel * 1000;
  p.group({ translate: [travel, 0] }, () => {
    const torso = torsoTransform(c);
    let hipL;
    let hipR;
    p.group(torso, () => {
      hipL = p.point(mix(451, 474, c.turn), 700 - 11 * c.turn);
      hipR = p.point(mix(549, 529, c.turn), 700);
    });
    // p.point() returns page coordinates. Remove travel because this outer group applies it once.
    hipL[0] -= travel;
    hipR[0] -= travel;
    drawLeg(p, hipL, [c.leftX * 1000 - travel, c.leftY - c.lift - 11 * c.turn], c.leftKnee, c.leftToe, -1, c.turn, 837 - c.leftY, oval);
    drawLeg(p, hipR, [c.rightX * 1000 - travel, c.rightY - c.lift], c.rightKnee, c.rightToe, 1, c.turn, 837 - c.rightY, oval);

    p.group(torso, () => {
      p.group({ origin: [500, 500], scale: [-1, 1] }, () => drawArm(p, c.leftArm, c.leftElbow, oval));
      if (c.turn < 0.5) drawArm(p, c.rightArm, c.rightElbow, oval);
      p.fill("M 374 699 Q 375 618 395 542 Q 405 506 447 496 L 553 496 Q 595 506 605 542 Q 625 618 626 699 Q 602 729 500 729 Q 398 729 374 699 Z", SHIRT);
      if (c.turn >= 0.5) drawArm(p, c.rightArm, c.rightElbow, oval);
      p.fill("M 457 452 L 454 506 Q 500 547 546 506 L 543 452 Z", SKIN);
      line(p, "M 443 514 Q 500 555 557 514", "#445d7a");
      drawHead(p, c, oval);
    });
  });
}
