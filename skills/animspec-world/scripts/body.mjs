#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// body.mjs: a body builder. A character is a face (face.mjs) on a body picked from named parts, posed and moved by
// animspec's own stickman motion (stickPose / stickBones), so a dressed character walks, waves and points exactly as
// the stick figure does. Front view, in manga or pop style, in a standard (4 heads) or chibi (2.5 heads) build.
//   body.mjs parts                                                   list the parts and the actions
//   body.mjs draw "<character>" <out.png> [--action wave] [--t 0.3] [--style manga|pop] [--size 900]
//   body.mjs sheet <out.png> [--style manga|pop]                     sample characters in several poses
//   body.mjs act "<character>" "<timeline>" <out.mp4> [--words words.json --audio voice.wav]
//                [--expressions "0:neutral,2:happy"] [--style manga|pop] [--size 1280x720] [--fps 24] [--from 0.3]
//   --from is where the character starts, as a fraction of the frame width.
//   body.mjs scene <scene.json> <out.mp4>                            several characters in one shot (see readScene)
// "<character>" is "face: <face words>; body: <body words>", e.g.
//   "face: round, bob hair, large eyes, blush; body: chibi, jacket, skirt, boots, top #c0392b"
// "<timeline>" is "seconds:action" entries, e.g. "0:walk>0.7, 2.5:wave, 4:point@0.9,0.3":
//   walk>0.7 walks (or runs) to x = 0.7 of the frame by the next entry; point@0.9,0.3 aims at that spot.
// Pose changes keep their momentum (inertialization) over 0.3-0.7 s; gestures wind up and overshoot; hems and heads follow
// through; walks have weight. All closed form (motion-math.mjs), so any frame renders on its own. See planMotion.
// Needs animspec 1.0.0 or later (the pose export). Turned views (side, three-quarter heads) come with #74.
import { spawn } from "node:child_process"; import { ffprobeSync } from "./ff.mjs";
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import * as animspec from "animspec";
import path from "node:path";
import { FACE_STYLES, drawHead, faceTimeline, parseExpressions, parseFace, describeFace } from "./face.mjs";
import { checkFlash } from "./check-flash.mjs";
import { springAt, inertialize, steadyLag, noise1 } from "./motion-math.mjs";

const { stickPose, stickBones, STICK_ACTIONS, STICK_TARGET_ACTIONS, STICK_CYCLES } = animspec;
/** The pose export arrived in animspec 1.0.0 (spec 034). */
export const HAS_POSES = typeof stickPose === "function";
const needPoses = () => { if (!HAS_POSES) throw new Error("bodies need animspec 1.0.0 or later (stickPose / stickBones are not in this version)"); };

export const BODY_PARTS = {
  build: ["standard", "chibi"],
  top: ["tshirt", "longsleeve", "jacket", "dress"],
  bottom: ["trousers", "shorts", "skirt"],
  shoes: ["sneakers", "boots"],
  walk: ["steady", "bouncy", "heavy", "brisk"],
  colours: ["top", "bottom", "shoes", "skin", "inner"],
};
export const DEFAULT_BODY = { build: "standard", top: "tshirt", bottom: "trousers", shoes: "sneakers", walk: "steady", colours: {} };
/** How each walk style moves: bounce (how far the body rises and dips per step), lean (degrees forward while
 *  travelling), arms (swing size), stride (step length). Personality from a few numbers, after Perlin's Improv. */
export const WALK_STYLES = {
  steady: { bounce: 1, lean: 3, arms: 1, stride: 1 },
  bouncy: { bounce: 1.8, lean: 1, arms: 1.3, stride: 0.9 },
  heavy: { bounce: 0.5, lean: 7, arms: 0.7, stride: 0.85 },
  brisk: { bounce: 0.8, lean: 6, arms: 1.35, stride: 1.15 },
};
/** Every stickman action except spin, which shows the back of the head (needs turned views, #74). */
export const BODY_ACTIONS = (STICK_ACTIONS ?? []).filter((a) => a !== "spin");
const HEX = /^#[0-9a-f]{6}$/i;
const INK = "#111111";
const WORDS = { "t-shirt": "tshirt", tee: "tshirt", "long sleeves": "longsleeve", "long sleeve": "longsleeve", "long-sleeve": "longsleeve", pants: "trousers", jeans: "trousers", shoes: "sneakers", trainers: "sneakers" };

/** Read a body from plain words: "chibi, jacket, skirt, boots, top #c0392b". Unknown words are reported. */
export function parseBody(text = "") {
  const body = { ...DEFAULT_BODY, colours: {} }, problems = [], notes = [];
  let bottomSaid = false;
  for (const raw of String(text).split(",")) {
    let t = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!t) continue;
    t = WORDS[t] ?? t;
    let m;
    if ((m = t.match(/^(top|bottom|shoes|skin|inner) (#[0-9a-f]{6})$/))) body.colours[m[1]] = m[2];
    else if ((m = t.match(/^(top|bottom|shoes|skin|inner) (.+)$/)) && !HEX.test(m[2])) problems.push(`${m[1]} colour must be #rrggbb, not "${m[2]}"`);
    else if (BODY_PARTS.build.includes(t)) body.build = t;
    else if (BODY_PARTS.top.includes(t)) body.top = t;
    else if (BODY_PARTS.bottom.includes(t)) { body.bottom = t; bottomSaid = true; }
    else if (BODY_PARTS.shoes.includes(t)) body.shoes = t;
    else if (BODY_PARTS.walk.includes(t)) body.walk = t;
    else problems.push(`unknown body part "${raw.trim()}" (known: ${[...BODY_PARTS.build, ...BODY_PARTS.top, ...BODY_PARTS.bottom, ...BODY_PARTS.shoes, ...BODY_PARTS.walk].join(", ")}, or "<top|bottom|shoes|skin|inner> #rrggbb")`);
  }
  if (body.top === "dress" && bottomSaid) notes.push(`a dress covers the ${body.bottom}; it is not drawn`);
  return { body, problems, notes };
}

/** The body as plain words; parseBody(describeBody(b)) gives b back. */
export function describeBody(b) {
  return [b.build, b.top, ...(b.top === "dress" ? [] : [b.bottom]), b.shoes, ...(b.walk && b.walk !== "steady" ? [b.walk] : []), ...Object.entries(b.colours).map(([k, v]) => `${k} ${v}`)].join(", ");
}

/** Read a whole character: "face: ...; body: ..." (either part may be left out). */
export function parseCharacter(text = "") {
  const parts = {}, problems = [];
  for (const seg of String(text).split(";")) {
    const m = seg.match(/^\s*(face|body)\s*:\s*(.*)$/i);
    if (m) parts[m[1].toLowerCase()] = m[2];
    else if (seg.trim()) problems.push(`"${seg.trim()}" should start with face: or body:`);
  }
  const f = parseFace(parts.face ?? ""), b = parseBody(parts.body ?? "");
  const notes = [...(b.notes ?? [])], bc = b.body.colours;
  if (b.body.top !== "dress" && tooClose(bc.top, bc.bottom)) notes.push(`top ${bc.top} and bottom ${bc.bottom} are close in colour, so the upper and lower body blend; a contrasting bottom (navy, dark grey, cream) reads better`);
  return { face: f.face, body: b.body, problems: [...problems, ...f.problems.map((p) => `face: ${p}`), ...b.problems.map((p) => `body: ${p}`)], notes };
}

export function describeCharacter(c) { return `face: ${describeFace(c.face)}; body: ${describeBody(c.body)}`; }

// ---- proportions, in head heights (hh: skull top to chin) ----------------------------------------------------
// Heights add up to the build's head count: legs + torso + neck + head.
const BUILD = {
  standard: { heads: 4, thigh: 0.8, shin: 0.8, torso: 1.2, neck: 0.2, upper: 0.66, fore: 0.6, shoulder: 0.44, hip: 0.34, arm: 0.2, leg: 0.27, hand: 0.13, foot: 0.17 },
  chibi: { heads: 2.5, thigh: 0.36, shin: 0.34, torso: 0.68, neck: 0.12, upper: 0.36, fore: 0.32, shoulder: 0.38, hip: 0.33, arm: 0.2, leg: 0.24, hand: 0.12, foot: 0.15 },
};
/**
 * How much of the stickman's forward swing shows from the front. Arms held level or raised gesture fully in the
 * picture plane (pointing reads sideways); hanging arms show about a tenth of it, rising steeply towards level, so a
 * walking arm swing doesn't cross the body.
 * Legs show 55%.
 */
const TURN = { arm: (d, up) => 0.1 + 0.9 * Math.min(1, Math.max(0, 1 + dot(d, up))) ** 2, leg: () => 0.55 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
/** Rotate v by r radians (screen coordinates, y down: positive r turns clockwise). */
const rotate = (v, r) => [v[0] * Math.cos(r) - v[1] * Math.sin(r), v[0] * Math.sin(r) + v[1] * Math.cos(r)];

/**
 * The dressed skeleton for a pose: the stickman's bones (animspec), scaled to this build, with each limb seen from
 * the front. size is the figure's height in pixels from the ground to the skull top; face +1 right, -1 left.
 * turn (0..1) turns the body towards where it faces, as it does while walking or running: the hips and shoulders
 * close up, the torso narrows, and the legs and arms show their full side-on swing. The head stays front-facing.
 */
const JUMP_HEIGHT = 0.3;
export function bodyBones(pose, { x, ground, size, face = 1, build = "standard", turn = 0, gait = null, fx = {} }) {
  needPoses();
  if (pose.scaleX !== undefined && pose.scaleX !== 1) throw new Error("a turning pose (spin) needs turned views (#74)");
  // The stickman jumps 58% of its height; a dressed body that high leaves the frame, so bodies rise less than half that.
  if (pose.dy < 0) pose = { ...pose, dy: pose.dy * JUMP_HEIGHT };
  const B = BUILD[build], hh = size / B.heads, sb = stickBones(pose, x, ground, size, face, 1), L = size / 6;
  // The stick figure stands on legs 2 L long; ours are (thigh + shin) hh. Scaling the hip about the foot point keeps
  // the feet where the stickman's are, so planted feet stay planted and a jump rises in proportion.
  const legLen = (B.thigh + B.shin) * hh, k = legLen / (2 * L);
  let hip = [x + (sb.joints[0][0] - x) * k, ground + (sb.joints[0][1] - ground) * k];
  // A walk or run in step: the feet follow the step cycle, and the hip sits as high as the planted leg reaches.
  let steps = null;
  const gw = gait ? Math.min(1, Math.max(0, gait.weight ?? 1)) : 0;
  if (gw > 0) {
    const st0 = gait.style ?? WALK_STYLES.steady, r = 0.98 * legLen, feet = stepFeet(gait.action, gait.u, legLen, st0.stride), st = feet.filter((q) => q.stance);
    const S = GAIT[gait.action].stride * st0.stride * legLen, reach = (q) => Math.sqrt(Math.max(0, r * r - q.x * q.x));
    let lift = st.length ? Math.min(...st.map(reach)) : reach({ x: S / 2 }) + 0.05 * legLen;
    // bounce scales the rise and fall about the lowest point (feet apart); a big bounce bends the knees deeper there
    const low = reach({ x: S / 2 }), most = r - low, base = Math.min(low, r - most * st0.bounce);
    lift = base + (lift - low) * st0.bounce;
    steps = feet;
    hip = [hip[0] + (x - hip[0]) * gw, hip[1] + (ground - lift - hip[1]) * gw];
  }
  // A lean (a bow, a punch's lean-in) is side-on in the stickman. Seen from the front most of it bends towards the
  // viewer: only part of it tips the body on screen (more when turned to travel), the rest shortens the torso.
  // Lying down (rot: fall, ko) stays a full sideways turn.
  const tw = Math.min(1, Math.max(0, turn));
  const up0 = norm(sub(...[...stickBones({ ...pose, lean: 0 }, x, ground, size, face, 1).segs[0]].reverse()));
  const upS = norm(sub(sb.segs[0][1], sb.segs[0][0])), leanA = Math.atan2(up0[0] * upS[1] - up0[1] * upS[0], dot(up0, upS));
  const hidden = leanA * (1 - (0.3 + 0.7 * tw)), fore = Math.max(0.5, Math.cos(hidden));
  const UPPER = new Set([0, 1, 2, 5, 6]);   // the torso and arms lean; the legs (3, 4, 7, 8) don't
  const dir = (i) => { const d = norm(sub(sb.segs[i][1], sb.segs[i][0])); return UPPER.has(i) ? rotate(d, -hidden) : d; };
  const up = dir(0), side = [-up[1], up[0]];
  const view = (d, k) => add(mul(side, dot(d, side) * (k(d, up) + (1 - k(d, up)) * tw)), mul(up, dot(d, up)));   // foreshorten the forward swing
  // squash and stretch keep the torso's area: taller is narrower. Breathing lifts the chest a little.
  const sy = (fx.squash ?? 1) * (fx.breath ?? 1) * fore, neck = add(hip, mul(up, B.torso * hh * sy));
  const limbs = [];
  for (const i of [0, 1]) {
    const sgn = i === 1 ? face : -face;   // the front limb (1) on the side the figure faces
    const shoulder = add(add(neck, mul(up, -(0.04 + Math.tan((14 * Math.PI) / 180) * (B.shoulder - B.arm / 2 - 0.13) + B.arm * 0.72) * hh)), mul(side, sgn * (B.shoulder - B.arm / 2) * (1 - 0.92 * tw) * hh));   // side-on both shoulders meet near the middle
    let ua = view(dir(1 + 4 * i), TURN.arm), fa = view(dir(2 + 4 * i), TURN.arm);
    // A raised arm that folds back over the head (right in profile) would cover the face from the front: swing that
    // part out to the figure's own side instead, so a wave or a cheer happens beside the head.
    const inward = (v) => dot(v, side) * sgn < 0, raised = (v) => dot(v, up) > 0.2;
    // Turned side-on the face is out of the way, so the arm keeps its own path.
    if (tw < 0.5 && raised(ua) && inward(ua)) ua = sub(ua, mul(side, 2 * dot(ua, side)));
    if (tw < 0.5 && raised(norm(add(mul(ua, B.upper), mul(fa, B.fore)))) && inward(fa) && dot(ua, up) > 0) fa = sub(fa, mul(side, 2 * dot(fa, side)));
    // Raised arms open outward a little more (most for big chibi heads), so the hand clears the hair.
    // side is up turned a quarter clockwise, so turning by +r leans toward +side; sgn picks this limb's own side.
    const open = (v) => rotate(v, (1 - tw) * sgn * (build === "chibi" ? 0.45 : 0.25) * Math.max(0, dot(v, up)));
    ua = open(ua); fa = open(fa);
    // A relaxed arm is never quite straight: bend the elbow a little (more when hanging), the hand towards the front
    // when turned and towards the body from the front.
    // A relaxed hanging arm angles out from the shoulder (about 7°, clearing the hips) and the forearm bends back in,
    // so the arm is a gentle S, not a rod. sgn·side points away from the body.
    const hanging = dot(ua, up) < -0.7, outK = Math.tan((7 * Math.PI) / 180) * (1 - tw);
    if (hanging) ua = norm(add(ua, mul(side, sgn * outK)));
    const bendNow = Math.acos(Math.max(-1, Math.min(1, dot(ua, fa)))), want = ((hanging ? 15 : 6) * Math.PI) / 180;
    if (bendNow < want) {   // the hand towards the front when turned, back towards the hip from the front
      const toward = tw > 0.5 ? mul(side, face) : mul(side, -sgn);
      fa = norm(add(fa, mul(toward, Math.tan(want - bendNow))));
    }
    const elbow = add(shoulder, mul(ua, B.upper * hh));
    let hand = add(elbow, mul(fa, B.fore * hh));
    // Turned, the near arm swinging up must not cross the face: lower the forearm until the hand clears the head.
    if (tw > 0.5 && i === 1) {
      const headC = add(neck, mul(up, (B.neck + 0.45) * hh)), clear = 0.6 * hh;
      const hits = () => [0.35, 0.7, 1].some((k) => Math.hypot(...sub(add(elbow, mul(fa, k * B.fore * hh)), headC)) < clear + (k === 1 ? B.hand * hh : 0));
      for (let k = 0; k < 9 && hits(); k++) { fa = rotate(fa, face * 0.17 * (dot(side, [1, 0]) >= 0 ? 1 : -1)); hand = add(elbow, mul(fa, B.fore * hh)); }
    }
    const root = add(hip, mul(side, sgn * (B.hip - B.leg / 2) * (1 - 0.85 * tw) * hh));
    let knee = add(root, mul(view(dir(3 + 4 * i), TURN.leg), B.thigh * hh));
    let foot = add(knee, mul(view(dir(4 + 4 * i), TURN.leg), B.shin * hh));
    if (steps) {   // solve the stepping leg side-on, then show its forward reach as much as the view allows
      const q = steps[i], fy = ground + q.y - root[1], kn = kneeFor(q.x, fy, B.thigh * hh, B.shin * hh), lt = 0.55 + 0.45 * tw;
      const kS = [root[0] + face * kn[0] * lt, root[1] + kn[1]], fS = [root[0] + face * q.x * lt, ground + q.y];
      knee = add(knee, mul(sub(kS, knee), gw)); foot = add(foot, mul(sub(fS, foot), gw));
    }
    limbs.push({ arm: [shoulder, elbow, hand], leg: [root, knee, foot], front: (pose.A[i] ?? 0) > 0, side: sgn });
  }
  const headDir = norm(sub(sb.head, sb.neck)), chin = add(neck, mul(up, B.neck * hh));
  let out = { hh, up, side, hip, neck, chin, headAngle: Math.atan2(headDir[0], -headDir[1]) - hidden, limbs, face, build, turn: tw, width: (1 - 0.42 * tw) / Math.sqrt(fx.squash ?? 1), hem: (fx.hem ?? 0) * hh };
  if (pose.rot) {   // lying down: rest the lowest point on the ground, as the stickman does
    let low = -Infinity;
    for (const l of limbs) for (const p of [...l.arm, ...l.leg]) low = Math.max(low, p[1]);
    const headBottom = chin[1] - Math.cos(out.headAngle) * 0.5 * hh + 0.5 * hh;   // the head as a circle of 0.5 hh
    low = Math.max(low, hip[1] + 0.15 * hh, headBottom);
    out = shift(out, [0, ground - low]);
  }
  return out;
}
function shift(b, d) {
  const s = (p) => add(p, d);
  return { ...b, hip: s(b.hip), neck: s(b.neck), chin: s(b.chin), limbs: b.limbs.map((l) => ({ ...l, arm: l.arm.map(s), leg: l.leg.map(s) })) };
}

// ---- drawing --------------------------------------------------------------------------------------------------
const PALETTE = {
  manga: { skin: "#ffffff", top: "#ffffff", bottom: "#c4c4c4", shoes: "#2a2a2a", inner: "#e8e8e8", paper: "#ffffff", shadow: "rgba(0,0,0,0.12)" },
  pop: { skin: "#fff8e7", top: "#1f5fd1", bottom: "#e4202a", shoes: "#111111", inner: "#ffd400", paper: "#fff8e7", shadow: "rgba(17,17,17,0.15)" },
};
/** Manga is black and white: a chosen colour becomes a grey of the same lightness, in four steps. */
function grey(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return ["#3a3a3a", "#8a8a8a", "#c4c4c4", "#ffffff"][Math.min(3, Math.floor(l / 64))];
}
function colours(c, style) {
  const p = { ...PALETTE[style] };
  if (style === "pop") {
    const out = { ...p, ...(c.face.colours.skin ? { skin: c.face.colours.skin } : {}), ...c.body.colours };
    // a chosen top over the default bottom that would blend with it: use a bottom that stands apart (navy or cream)
    if (!c.body.colours.bottom && tooClose(out.top, out.bottom)) out.bottom = tooClose(out.top, "#2b3a67") ? "#f2e8cf" : "#2b3a67";
    return out;
  }
  for (const [k, v] of Object.entries(c.body.colours)) if (k !== "skin") p[k] = grey(v);
  return p;
}
function tube(g, pts, w, colour, ink) {
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = INK; g.lineWidth = w + 2 * ink; poly(g, pts); g.stroke();
  g.strokeStyle = colour; g.lineWidth = w; poly(g, pts); g.stroke();
}
/** A limb that tapers: round at each joint, widths[i] across at pts[i]. Ink first (wider), then the colour. */
function taper(g, pts, widths, colour, ink) {
  const pass = (grow, fill) => {   // each joint and each segment filled on its own, so overlaps never cancel
    g.fillStyle = fill;
    for (let i = 0; i < pts.length; i++) { g.beginPath(); g.arc(pts[i][0], pts[i][1], widths[i] / 2 + grow, 0, Math.PI * 2); g.fill(); }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = norm(sub(b, a)), q = [-n[1], n[0]], ra = widths[i - 1] / 2 + grow, rb = widths[i] / 2 + grow;
      g.beginPath(); g.moveTo(a[0] + q[0] * ra, a[1] + q[1] * ra); g.lineTo(b[0] + q[0] * rb, b[1] + q[1] * rb); g.lineTo(b[0] - q[0] * rb, b[1] - q[1] * rb); g.lineTo(a[0] - q[0] * ra, a[1] - q[1] * ra); g.closePath(); g.fill();
    }
  };
  if (ink) pass(ink, INK);
  pass(0, colour);
}
/** A colour darkened towards ink by k (0..1): the shadow side of a shape, or a limb further away. */
function shade(hex, k) {
  if (!HEX.test(hex)) return hex;
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), d = [27, 22, 40];   // a cool dark, not grey
  return `#${v.map((x, i) => Math.round(x + (d[i] - x) * k).toString(16).padStart(2, "0")).join("")}`;
}
/** A short crease across a limb at a joint, in the fine inner line. */
function crease(g, at, dir, w, ink) {
  const n = norm(dir), q = [-n[1], n[0]];
  g.strokeStyle = INK; g.lineWidth = ink * 0.5; g.lineCap = "round";
  g.beginPath(); g.moveTo(at[0] + q[0] * w * 0.3, at[1] + q[1] * w * 0.3); g.lineTo(at[0] - q[0] * w * 0.05, at[1] - q[1] * w * 0.05); g.stroke();
}
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b); };
/** True when two colours would blend together: close in lightness and in hue. */
export function tooClose(a, b) {
  if (!HEX.test(a ?? "") || !HEX.test(b ?? "")) return false;
  const dh = Math.abs(hue(a) - hue(b)), dhue = Math.min(dh, 2 * Math.PI - dh);
  return Math.abs(lum(a) - lum(b)) < 0.18 && dhue < 0.6;
}
function poly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); }
function shape(g, pts, colour, ink, close = true) {
  poly(g, pts); if (close) g.closePath();
  g.fillStyle = colour; g.fill();
  g.strokeStyle = INK; g.lineWidth = ink; g.lineJoin = "round"; g.stroke();
}
/** A point in the torso's frame: s across (screen right when upright), u up from the hip, in head heights. */
const at = (b, s, u) => add(add(b.hip, mul(b.side, s * b.hh)), mul(b.up, u * b.hh));

function drawLimbSet(g, b, l, kind, c0, body, ink, far = 0) {
  const B = BUILD[b.build], hh = b.hh;
  // a limb further away is a little darker, so overlaps read as depth
  const c = far ? Object.fromEntries(Object.entries(c0).map(([k, v]) => [k, shade(v, 0.22 * far)])) : c0;
  if (kind === "leg") {
    const [root, knee, foot] = l.leg, w = B.leg * hh, ws = [w * 1.08, w * 0.88, w * 0.72];   // thigh to ankle
    const legTop = body.top === "dress" || body.bottom !== "trousers" ? c.skin : c.bottom;
    taper(g, [root, knee, foot], ws, legTop, ink);
    if (body.bottom === "shorts" && body.top !== "dress") taper(g, [root, add(root, mul(sub(knee, root), 0.75))], [ws[0] * 1.06, w * 1.02], c.bottom, 0);
    if (body.shoes === "boots") { const k = add(knee, mul(sub(foot, knee), 0.5)); taper(g, [k, foot], [w * 0.98, ws[2] * 1.1], c.shoes, 0); }
    if (body.top === "dress" || body.bottom !== "trousers") {   // the shadow a skirt, shorts or dress throws on the leg
      g.save(); g.globalAlpha = 0.22; taper(g, [root, add(root, mul(sub(knee, root), 0.32))], [ws[0], ws[0] * 0.98], INK, 0); g.restore();
    }
    crease(g, knee, sub(knee, root), w, ink);
    const toe = add(foot, [b.face * B.foot * 0.35 * hh, 0]);
    g.beginPath(); g.ellipse(toe[0], toe[1] + 0.02 * hh, B.foot * hh, B.foot * 0.5 * hh, 0, 0, Math.PI * 2);
    g.fillStyle = c.shoes; g.fill(); g.strokeStyle = INK; g.lineWidth = ink; g.stroke();
    return;
  }
  const [sh, el, hand] = l.arm, w = B.arm * hh, ws = [w * 1.1, w * 0.86, w * 0.7];   // shoulder to wrist
  const upper = body.top === "dress" ? c.skin : c.top, fore = body.top === "longsleeve" || body.top === "jacket" ? c.top : c.skin;
  taper(g, [sh, el, hand], ws, fore, ink);
  if (body.top === "tshirt") {   // a short sleeve: skin from the cuff down, the cuff inked across
    const e = add(sh, mul(sub(el, sh), 0.55)), n = norm(sub(el, sh)), p = [-n[1], n[0]], we = ws[0] + (ws[1] - ws[0]) * 0.55;
    // the sleeve, cut square at its hem (no round end spilling past it), then the hem inked as a slight curve
    g.save(); g.beginPath(); const far = 4 * w, back = mul(n, -far);
    poly(g, [add(add(e, mul(p, far)), [0, 0]), add(add(e, mul(p, -far)), [0, 0]), add(add(e, mul(p, -far)), back), add(add(e, mul(p, far)), back)]); g.closePath(); g.clip();
    taper(g, [sh, add(e, mul(n, w * 0.3))], [ws[0] * 1.08, we * 1.12], upper, 0); g.restore();
    const h0 = add(e, mul(p, we * 0.58)), h1 = add(e, mul(p, -we * 0.58)), hc = add(e, mul(n, w * 0.12));
    g.strokeStyle = INK; g.lineWidth = ink * 0.75; g.lineCap = "round"; g.beginPath(); g.moveTo(h0[0], h0[1]); g.quadraticCurveTo(hc[0], hc[1], h1[0], h1[1]); g.stroke();
  } else if (upper !== fore) taper(g, [sh, el], [ws[0], ws[1]], upper, 0);
  else { crease(g, el, sub(el, sh), w, ink); }
  if (body.top === "jacket" || body.top === "longsleeve") {   // a cuff at the wrist
    const n = norm(sub(hand, el)), p = [-n[1], n[0]], cf = add(hand, mul(n, -0.2 * B.fore * hh));
    g.strokeStyle = INK; g.lineWidth = ink * 0.5; poly(g, [add(cf, mul(p, ws[2] * 0.55)), add(cf, mul(p, -ws[2] * 0.55))]); g.stroke();
  }
  drawHand(g, b, l, c, ink);
}
/** The hand: a mitt along the forearm with a thumb on the side towards the body. */
function drawHand(g, b, l, c, ink) {
  const B = BUILD[b.build], hh = b.hh, [, el, hand] = l.arm;
  const n = norm(sub(hand, el)), q = [-n[1], n[0]], r = B.hand * hh, hc = add(hand, mul(n, r * 0.35));
  const inSide = l.side > 0 ? -1 : 1;
  g.fillStyle = c.skin; g.strokeStyle = INK; g.lineWidth = ink;
  g.beginPath(); g.ellipse(hc[0], hc[1], r * 1.08, r * 0.86, Math.atan2(n[1], n[0]), 0, Math.PI * 2); g.fill(); g.stroke();
  const thumb = add(hc, add(mul(q, inSide * r * 0.55), mul(n, -r * 0.2)));
  g.lineWidth = ink * 0.55; g.beginPath(); g.ellipse(thumb[0], thumb[1], r * 0.38, r * 0.24, Math.atan2(n[1], n[0]) - 0.5 * inSide, 0, Math.PI * 2); g.fill(); g.stroke();
}
/** The top's outline (shoulders to hem), in screen points. */
function torsoOutline(b, body = {}) {
  const B = BUILD[b.build], T = B.torso, sh = B.shoulder * b.width, hp = B.hip * b.width, hem = body.top === "dress" ? 0.4 * T : 0.06 * T;
  // from the hem up the side to the armpit, out over the shoulder, then sloping up (about 14°) to the base of the neck
  // the corner where the slope turns down the arm is a curve, not a kink
  const nk = 0.13, slope = (x) => T - 0.04 - Math.tan((14 * Math.PI) / 180) * (x - nk);
  const corner = (s) => {   // quadratic from the slope (0.72 sh) round to the side (0.99 sh, 0.12 below)
    const P0 = [0.72 * sh, slope(0.72 * sh)], C = [0.99 * sh, slope(0.99 * sh)], P1 = [0.99 * sh, slope(0.99 * sh) - 0.12];
    return [0, 0.25, 0.5, 0.75, 1].map((t) => { const a = (1 - t) ** 2, m = 2 * t * (1 - t), z = t * t; return at(b, s * (a * P0[0] + m * C[0] + z * P1[0]), a * P0[1] + m * C[1] + z * P1[1]); });
  };
  const side = (s) => [at(b, s * sh * 0.97, T - 0.34), ...corner(s).reverse(), at(b, s * nk, T - 0.04)];
  const L = side(-1), R = side(1).reverse(), out = [at(b, -hp * 1.02, hem), ...L, ...R, at(b, hp * 1.02, hem)];
  out.shoulders = { [-1]: L.slice(3), [1]: R.slice(0, 4) };   // the neck to halfway round the corner, each side
  return out;
}
function drawTorso(g, b, c, body, ink) {
  const B = BUILD[b.build], T = B.torso, sh = B.shoulder * b.width, hp = B.hip * b.width;
  const fwd = b.face * b.turn * 0.55 * sh;   // turned: the front of the clothes (opening, neckline) moves to the side it faces
  if (body.top !== "dress") {   // the seat of the trousers, shorts or skirt
    const flare = body.bottom === "skirt" ? 1.35 : 1, drop = body.bottom === "skirt" ? B.thigh * 0.62 : 0.16;
    const sway = body.bottom === "skirt" ? [b.hem, 0] : [0, 0];   // a skirt's hem trails and settles
    shape(g, [at(b, -hp, 0.3), at(b, hp, 0.3), add(at(b, hp * flare, -drop), sway), add(at(b, -hp * flare, -drop), sway)], c.bottom, ink);
  } else {
    const sway = [b.hem, 0];
    shape(g, [at(b, -hp * 0.95, 0.42 * T), at(b, hp * 0.95, 0.42 * T), add(at(b, hp * 1.6, -B.thigh * 0.95), sway), add(at(b, -hp * 1.6, -B.thigh * 0.95), sway)], c.top, ink);
  }
  const hem = body.top === "dress" ? 0.4 * T : 0.06 * T, pts = torsoOutline(b, body);
  shape(g, pts, c.top, ink);
  // shadow: the side away from the light (upper left), wider as the body turns, and under the collar
  g.save(); poly(g, pts); g.closePath(); g.clip();
  const away = b.turn > 0.3 ? -b.face : 1, k = 0.28 + 0.25 * b.turn;
  g.fillStyle = shade(c.top, 0.3);
  poly(g, [at(b, away * sh * (1 - 2 * k), T - 0.42), at(b, away * sh * 1.3, T - 0.42), at(b, away * hp * 1.3, hem - 0.1), at(b, away * hp * (1 - 2 * k), hem - 0.1)]); g.closePath(); g.fill();
  g.restore();
  if (body.top !== "dress") {   // the top's hem throws a shadow on the skirt or trousers
    g.save(); g.globalAlpha = 0.25; g.fillStyle = INK; poly(g, [at(b, -hp * 1.05, hem), at(b, hp * 1.05, hem), at(b, hp * 1.08, hem - 0.08), at(b, -hp * 1.08, hem - 0.08)]); g.closePath(); g.fill(); g.restore();
    g.strokeStyle = INK; g.lineWidth = ink; poly(g, [at(b, -hp * 1.02, hem), at(b, hp * 1.02, hem)]); g.stroke();
  }
  if (body.top === "jacket") {   // the shirt underneath, and lapels
    const n = 1 - 0.5 * b.turn;   // the opening narrows as it turns away
    shape(g, [at(b, fwd - 0.11 * n, T - 0.05), at(b, fwd + 0.11 * n, T - 0.05), at(b, fwd + 0.08 * n, hem + 0.02), at(b, fwd - 0.08 * n, hem + 0.02)], c.inner, ink);
    for (const s of [-1, 1]) { if (b.turn > 0.6 && s === -b.face) continue; g.strokeStyle = INK; g.lineWidth = ink * 0.55; poly(g, [at(b, fwd + s * 0.11 * n, T - 0.05), at(b, fwd + s * 0.2 * n, T - 0.3), at(b, fwd + s * 0.1 * n, T - 0.5)]); g.stroke(); }
  }
  if (body.top === "tshirt" || body.top === "longsleeve" || body.top === "dress") {   // a round neckline
    g.strokeStyle = INK; g.lineWidth = ink * 0.55; g.beginPath();
    const n = 1 - 0.5 * b.turn, a = at(b, fwd - 0.13 * n, T - 0.04), m = at(b, fwd, T - 0.16), e = at(b, fwd + 0.13 * n, T - 0.04);
    g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], e[0], e[1]); g.stroke();
  }
}

/** Draw a posed character onto a 2D context. heads: a Map cache of drawn heads, keyed by face state. */
export function drawBody(g, character, pose, { x, ground, size, face = 1, turn = 0, gait = null, fx = {}, style = "manga", state = {}, heads = new Map(), seed = 7, shadow = true } = {}) {
  if (!FACE_STYLES.includes(style)) throw new Error(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`);
  const b = bodyBones(pose, { x, ground, size, face, turn, gait, fx, build: character.body.build }), c = colours(character, style);
  // the head turns with the body, in 15° steps (front, three-quarter, profile), facing the way the body faces
  const yaw = face * Math.round((b.turn * 90) / 15) * 15;
  const key = `${style}|${state.expression ?? ""}|${state.mouth ?? "rest"}|${state.blink ?? 0}|${yaw}`;
  if (!heads.has(key)) heads.set(key, drawHead(character.face, { style, seed, state, yaw }));
  const head = heads.get(key), sc = b.hh / (head.chin - head.skull), ink = (style === "manga" ? 11 : 18) * sc;   // outlines; inner details use about half
  if (shadow) { g.beginPath(); g.ellipse(x, ground + 0.03 * b.hh, BUILD[b.build].shoulder * 1.6 * b.hh, 0.1 * b.hh, 0, 0, Math.PI * 2); g.fillStyle = c.shadow; g.fill(); }
  const [back, front] = b.limbs[0].side === -face ? [b.limbs[0], b.limbs[1]] : [b.limbs[1], b.limbs[0]];
  // Draw order follows the pose: an arm swung behind the body plane goes under the torso, otherwise over it. Turned
  // side-on (walking), the far arm is behind the body and the near arm in front of it.
  if (b.turn > 0.5) { back.front = false; front.front = true; }
  // From the front, arms hanging at the sides are both drawn over the clothes, alike; then the top's shoulder is
  // drawn again over the inner edge of each sleeve top, so the shoulder doesn't look bolted on.
  else for (const l of [back, front]) if (dot(norm(sub(l.arm[1], l.arm[0])), b.up) < -0.6) { l.front = true; l.seam = true; }
  const far = (l) => (l === back ? Math.min(1, b.turn * 1.4) : 0);
  for (const l of [back, front]) if (!l.front) drawLimbSet(g, b, l, "arm", c, character.body, ink, far(l));
  for (const l of [back, front]) drawLimbSet(g, b, l, "leg", c, character.body, ink, far(l));
  // the neck first, so the collar overlaps its base and the head sits in the torso
  tube(g, [add(b.neck, mul(b.up, -0.1 * b.hh)), b.chin], 0.17 * b.hh, c.skin, ink);
  g.save(); g.globalAlpha = 0.25; g.strokeStyle = INK; g.lineCap = "butt"; g.lineWidth = 0.17 * b.hh;   // the chin's shadow on the neck
  poly(g, [b.chin, add(b.chin, mul(sub(b.neck, b.chin), 0.45))]); g.stroke(); g.restore();
  drawTorso(g, b, c, character.body, ink);
  g.save(); g.translate(b.chin[0], b.chin[1]); g.rotate(b.headAngle); g.scale(sc, sc);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";   // the cached head is drawn large and scaled down
  g.drawImage(head.canvas, -500, -head.chin + 30); g.restore();
  for (const l of [back, front]) if (l.front) drawLimbSet(g, b, l, "arm", c, character.body, ink, far(l));
  if (character.body.top !== "dress") for (const l of [back, front]) if (l.seam) {
    // the sleeve's top repainted without its outline inside the torso, so the sleeve flows out of the shoulder
    const B = BUILD[b.build], [sh, el] = l.arm, w = B.arm * b.hh;
    g.save(); poly(g, torsoOutline(b)); g.closePath(); g.clip();
    const pit = add(sh, mul(sub(el, sh), character.body.top === "tshirt" ? 0.22 : 0.6));   // its round end stays short of a short sleeve's hem
    taper(g, [sh, pit], [w * 1.1 + ink * 1.6, w * 0.97 + ink * 1.6], c.top, 0); g.restore();
    const o = torsoOutline(b, character.body);   // the shoulder slope (outer corner to the neck) inked again over it
    g.strokeStyle = INK; g.lineWidth = ink; g.lineJoin = "round"; g.lineCap = "round"; poly(g, o.shoulders[l.side * Math.sign(b.side[0] || 1) < 0 ? -1 : 1]); g.stroke();
    const n = norm(sub(el, sh)), q = mul([-n[1], n[0]], -l.side * Math.sign(b.side[0] || 1)), top = add(sh, mul(q, 0.1 * w));   // a fine crease from the shoulder towards the armpit
    g.strokeStyle = INK; g.lineWidth = ink * 0.45; g.lineCap = "round"; poly(g, [add(top, mul(n, -0.1 * w)), add(add(pit, mul(q, w * 0.42)), mul(n, -0.25 * w))]); g.stroke();
  }
  return b;
}

// ---- motion: a timeline of actions, blended joint by joint -------------------------------------------------------
/** A pose change blends over 0.3-0.7 s, longer for bigger moves (about 0.25 s per 60° of the largest joint change). */
const blendTime = (p, q) => Math.min(0.7, Math.max(0.3, Math.max(...["A", "E", "T", "K"].flatMap((k) => [0, 1].map((i) => Math.abs(p[k][i] - q[k][i]))), Math.abs(p.lean - q.lean), Math.abs(p.rot - q.rot)) / 240));
const smooth = (u) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
const lerp = (a, b, k) => a + (b - a) * k;

/** Parse "0:walk>0.7, 2.5:wave, 4:point@0.9,0.3" into [{ t, action, to?, target? }], sorted by time. */
export function parseTimeline(text = "") {
  const ENTRY = /\s*([\d.]+)\s*:\s*([a-z]+)(?:\s*>\s*([\d.]+))?(?:\s*@\s*([\d.]+)\s*,\s*([\d.]+))?\s*(?:,|$)/giy;
  const src = String(text).trim(), out = [];
  let m;
  while (ENTRY.lastIndex < src.length && (m = ENTRY.exec(src))) {
    const action = m[2].toLowerCase();
    if (!BODY_ACTIONS.includes(action)) throw new Error(`unknown action "${action}" (known: ${BODY_ACTIONS.join(", ")})`);
    if (m[3] && !["walk", "run"].includes(action)) throw new Error(`only walk and run can go somewhere (>x), not ${action}`);
    if (m[4] && !STICK_TARGET_ACTIONS.includes(action)) throw new Error(`only ${STICK_TARGET_ACTIONS.join(", ")} aim (@x,y), not ${action}`);
    out.push({ t: Number(m[1]), action, ...(m[3] ? { to: Number(m[3]) } : {}), ...(m[4] ? { target: [Number(m[4]), Number(m[5])] } : {}) });
  }
  if (ENTRY.lastIndex < src.length || (src && !out.length)) throw new Error(`timeline "${src.slice(ENTRY.lastIndex)}" should be seconds:action entries, with >x to walk somewhere or @x,y to aim`);
  return out.sort((a, b) => a.t - b.t);
}

// ---- legs that plant: for walk and run, the feet follow a step cycle and the knees are solved from hip and foot --
/**
 * Step shapes, in leg lengths: stride (heel to toe of one step), lift (how high the swinging foot rises) and stance
 * (the part of the cycle a foot is on the ground: half for a walk, less for a run, which has a moment in the air).
 */
export const GAIT = { walk: { stride: 0.62, lift: 0.16, stance: 0.5 }, run: { stride: 1.0, lift: 0.34, stance: 0.36 } };
const smoothstep = (v) => v * v * (3 - 2 * v);
/** Ground speed at speed 1, in pixels per second, for a figure of this size: the planted foot moves back this fast. */
function gaitSpeed(action, build, size, style = WALK_STYLES.steady) {
  const B = BUILD[build], g = GAIT[action], leg = (B.thigh + B.shin) * (size / B.heads);
  return (g.stride * style.stride * leg) / (g.stance * STICK_CYCLES[action]);
}
/** Where each foot is in the step cycle u (0..1): [{ x forward of its hip, y up from the ground (negative), stance }]. */
function stepFeet(action, u, leg, strideK = 1) {
  const g = GAIT[action], S = g.stride * strideK * leg, h = g.lift * leg, f = g.stance;
  return [0, 1].map((i) => {
    const q = (((u + i * 0.5) % 1) + 1) % 1;
    if (q < f) return { x: S / 2 - S * (q / f), y: 0, stance: true };
    const v = (q - f) / (1 - f);
    return { x: -S / 2 + S * smoothstep(v), y: -h * Math.sin(Math.PI * v), stance: false };
  });
}
/** A knee for a hip at (0, 0) and a foot at (fx, fy) (y down), bending forward (+x): two-bone inverse kinematics. */
function kneeFor(fx, fy, a, b) {
  const d = Math.min(a + b - 1e-6, Math.max(1e-6, Math.hypot(fx, fy))), base = Math.atan2(fx, fy);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  return [a * Math.sin(base + alpha), a * Math.cos(base + alpha)];
}

// Pose values as one list, so transitions and follow-through treat every joint the same way.
const toVec = (p) => [p.dx, p.dy, p.lean, p.tilt, p.rot, p.A[0], p.A[1], p.E[0], p.E[1], p.T[0], p.T[1], p.K[0], p.K[1]];
const fromVec = (v) => ({ dx: v[0], dy: v[1], lean: v[2], tilt: v[3], rot: v[4], A: [v[5], v[6]], E: [v[7], v[8]], T: [v[9], v[10]], K: [v[11], v[12]] });
const ARMS_AND_LEAN = new Set([2, 3, 5, 6, 7, 8]), NOT_PLACE = new Set([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12]);
/** Actions that get a wind-up before and an overshoot after (the jump and kick already wind up in the stickman). */
/** The face an action makes while it plays, unless an expression change is written during it. */
export const ACTION_FACES = { wave: "happy", dance: "happy", present: "happy", jump: "surprised", fall: "surprised", hit: "surprised", look: "surprised", punch: "angry", kick: "angry" };
/** The action's own face at time t, or null: only while an action in ACTION_FACES plays and no expression change
 *  falls inside it (an expression the timeline or the user wrote always wins). */
export function actionFace(timeline, expressions, t) {
  let cur = null;
  for (const e of timeline) if (e.t <= t) cur = e;
  if (!cur || !ACTION_FACES[cur.action]) return null;
  return expressions.some((x) => x.t >= cur.t && x.t <= t) ? null : ACTION_FACES[cur.action];
}
const GESTURES = new Set(["point", "wave", "punch", "kick", "present", "reach", "bow"]);
const FOLLOW = { freq: 1.6, damping: 0.35 }, HEAD = { freq: 1.8, damping: 0.4 };

/**
 * Plan a timeline once: { at(t) → { pose, x, face, turn, gait, fx, action } }, x a 0..1 frame fraction. Everything
 * is worked out from the timeline alone, so at(t) gives any frame on its own, the same every time.
 * - A walk or run with a destination (walk>0.7) moves with its planted foot still. Its step rate is chosen so it
 *   arrives by the next entry (0.5x-2x normal), stopping with its feet together; arriving early, it stands.
 * - While travelling the body turns towards where it goes; it turns back when it stops. The walk style (steady,
 *   bouncy, heavy, brisk) sets the bounce, lean, arm swing and stride.
 * - Changes keep their momentum (inertialization): the new action starts at once and the difference from the old
 *   pose fades over 0.3-0.7 s along a curve that starts at the old motion's speed.
 * - Gestures wind up a little before and overshoot a little after; the head and a skirt's hem follow the body late
 *   and settle (springs, in closed form); standing characters breathe and shift their weight (seeded noise);
 *   the torso squashes in a crouch and stretches in the air.
 */
export function planMotion(timeline, { x0 = 0.5, face0 = 1, width = 1280, height = 720, ground = 600, size = 480, build = "standard", walk = "steady", seed = 7 } = {}) {
  needPoses();
  const style = WALK_STYLES[walk] ?? WALK_STYLES.steady;
  const tl = timeline.length ? timeline : [{ t: 0, action: "idle" }], segs = [];
  let x = x0 * width, face = face0;
  tl.forEach((e, i) => {
    const end = tl[i + 1]?.t ?? Infinity, seg = { ...e, end, x0: x, face, turn: 0, rate: 1 };
    if (e.to == null) {
      if (e.target) face = e.target[0] * width >= x ? 1 : -1;
      segs.push({ ...seg, face });
      return;
    }
    const S = e.to * width - x, dir = Math.sign(S) || face, speed = gaitSpeed(e.action, build, size, style), C = STICK_CYCLES[e.action];
    const span = end === Infinity ? Math.abs(S) / speed : Math.max(0.1, end - e.t);
    let rate = Math.min(2, Math.max(0.5, Math.abs(S) / (span * speed) || 1));
    // Stop with the feet passing under the body (every half cycle), not mid-stride, when that keeps the pace in range.
    // Rounding the half cycles down makes the steps a little quicker, so it still arrives by the next entry.
    const halves = Math.max(1, Math.floor((2 * Math.abs(S)) / (rate * speed * C) + 1e-9)), fit = (2 * Math.abs(S)) / (halves * speed * C);
    if (fit >= 0.5 && fit <= 2) rate = fit;
    const walkTime = Math.abs(S) / (rate * speed);
    face = dir;
    segs.push({ ...seg, face, dir, speed, C, rate, walkTime, turn: 1, end: Math.min(end, e.t + walkTime) });
    if (e.t + walkTime < end) { x = e.to * width; segs.push({ t: e.t + walkTime, action: "idle", end, x0: x, face, turn: 0, rate: 1, arrived: true }); }
    else x += dir * speed * rate * (end - e.t);
  });
  const xAt = (sg, t) => (sg.speed ? sg.x0 + sg.dir * sg.speed * sg.rate * Math.min(Math.max(0, t - sg.t), sg.walkTime) : sg.x0);
  // The step cycle: the stickman's walk has its legs passing at time 0, so a heel strikes a quarter cycle later.
  const phaseOf = (sg, t) => (Math.max(0, Math.min(t, sg.t + sg.walkTime) - sg.t) * sg.rate) / sg.C - 0.25;
  const gaitOf = (sg, t, weight) => ({ action: sg.action, u: phaseOf(sg, t), weight, style });

  // The action's own pose, with the walk style and the idle layer: no transitions yet.
  const raw = (sg, t) => {
    const local = Math.max(0, t - sg.t) * sg.rate;
    let aim = 90;
    if (sg.target) {
      const neck = stickBones(stickPose("idle", local, 90), sg.x0, ground, size, sg.face, 1).neck;
      aim = (Math.atan2((sg.target[0] * width - neck[0]) * sg.face, sg.target[1] * height - neck[1]) * 180) / Math.PI;
    }
    const v = toVec(stickPose(sg.action, local, aim));
    if (sg.speed) { v[2] += style.lean; for (const k of [5, 6, 7, 8]) v[k] *= style.arms; }
    if (sg.action === "idle") {   // weight shift, a slow sway and a drifting head, seeded per character
      v[0] += 1.6 * noise1(seed, t * 0.17); v[2] += 1.4 * noise1(seed + 1, t * 0.23); v[3] += 3 * noise1(seed + 2, t * 0.31);
    }
    return v;
  };
  // Each change k: the offset from the old motion to the new one at the switch (x0, with its speed v0), how long it
  // fades (T), and the change itself (delta) for the wind-up and overshoot. Worked out in order, once.
  const H = 1 / 240, plan = [{ T: 0.5 }];
  const base = (k, t) => { const v = raw(segs[k], t), c = plan[k]; if (k > 0) for (let j = 0; j < v.length; j++) v[j] += inertialize(c.x0[j], c.v0[j], t - segs[k].t, c.T); return v; };
  // A part of the change, capped: 15% (or 10%) of it, at most 12 degrees (or 12/120ths of the height).
  const part = (d, k) => Math.sign(d) * Math.min(Math.abs(d) * k, 12);
  const windUp = (k, t) => {   // before change k: a small move the other way, eased in and out, settled at the switch
    const c = plan[k];
    if (!c || !c.gesture || c.a < 0.12 || t >= segs[k].t || t <= segs[k].t - c.a) return null;
    const b = Math.sin((Math.PI * (t - (segs[k].t - c.a))) / c.a) ** 2;
    return c.delta.map((d, j) => (NOT_PLACE.has(j) ? -part(d, 0.15) * b : 0));
  };
  const overshoot = (k, t) => {   // as change k arrives: the arms and lean pass the new pose a little and come back
    const c = plan[k], s = (t - segs[k].t - 0.6 * (c?.T ?? 0)) / 0.45;
    if (!c || !c.gesture || s <= 0 || s >= 1) return null;
    const b = Math.sin(Math.PI * s) ** 2;
    return c.delta.map((d, j) => (ARMS_AND_LEAN.has(j) ? part(d, 0.1) * b : 0));
  };
  const full = (k, t) => {
    const v = base(k, t);
    for (const extra of [windUp(k + 1, t), overshoot(k, t)]) if (extra) for (let j = 0; j < v.length; j++) v[j] += extra[j];
    return v;
  };
  for (let k = 1; k < segs.length; k++) {
    const tk = segs[k].t, sg = segs[k], prevLen = tk - segs[k - 1].t;
    const before = base(k - 1, tk), delta = raw(sg, tk).map((v, j) => v - before[j]);
    plan[k] = { gesture: GESTURES.has(sg.action), delta, a: Math.min(0.25, 0.5 * prevLen) };
    const from = full(k - 1, tk), fromBack = full(k - 1, tk - H), to = raw(sg, tk), toNext = raw(sg, tk + H);
    plan[k].x0 = from.map((v, j) => v - to[j]);
    plan[k].v0 = from.map((v, j) => (v - fromBack[j] - (toNext[j] - to[j])) / H);
    plan[k].T = blendTime(fromVec(from), fromVec(to));
  }
  // Travel speed changes (px/s) and lean changes, for the hem and head follow-through.
  const kicks = [];
  let vPrev = 0, leanPrev = raw(segs[0], 0)[2];
  segs.forEach((sg, k) => {
    const v = sg.speed ? sg.dir * sg.speed * sg.rate : 0, lean = raw(sg, sg.t)[2];
    if (k > 0 && (v !== vPrev || lean !== leanPrev)) kicks.push({ t: sg.t, dv: v - vPrev, fwd: (v - vPrev) * sg.face, dlean: lean - leanPrev, T: plan[k].T });
    vPrev = v; leanPrev = lean;
  });
  // A follower hung on the body: when the body's speed changes by dv, the follower is left behind with speed -dv
  // relative to it, then springs back, passes and settles: springAt(0, -dv, time since).
  const follow = (t) => {
    let hem = 0, head = 0;
    for (const e of kicks) {
      const tau = t - e.t;
      if (tau <= 0 || tau > 4) continue;
      hem += springAt(0, (-4 * e.dv) / size, tau, FOLLOW);                                   // head heights
      head += springAt(0, -(e.dlean / e.T) * 0.5 - (25 * e.fwd) / size, tau, HEAD);         // degrees
    }
    return { hem, head };
  };
  const posAt = (k, t) => fromVec(full(k, t));
  const segAt = (t) => { let k = 0; while (k + 1 < segs.length && segs[k + 1].t <= t) k++; return k; };
  return {
    segs,
    at(t) {
      const k = segAt(t), cur = segs[k], prev = k > 0 ? segs[k - 1] : null;
      const pose = posAt(k, t);
      let turn = cur.turn, gait = cur.speed ? gaitOf(cur, t, 1) : null, sway = cur.speed ? 1 : 0;
      if (prev) {   // the turn and the legs' step cycle ease in and out over the change
        const w = smooth((t - cur.t) / plan[k].T);
        if (w < 1) {
          turn = lerp(prev.turn, cur.turn, w);
          if (prev.speed && !cur.speed) { gait = gaitOf(prev, t, 1 - w); sway = 1 - w; }
          else if (cur.speed && !prev.speed) { gait = gaitOf(cur, t, w); sway = w; }
        }
      }
      const fol = follow(t);
      let hem = fol.hem;
      pose.tilt += fol.head;
      if (gait && sway > 0) {   // in step: the hem and head bob along, a little late (a spring's steady response)
        const sg = cur.speed ? cur : prev, f = (2 * sg.rate) / sg.C, u = gait.u;
        const hl = steadyLag(f, FOLLOW), nl = steadyLag(f, HEAD), ph = 2 * Math.PI * 2 * u;
        hem += sway * 0.035 * hl.gain * Math.sin(ph - 2 * Math.PI * f * hl.lag) * (sg.dir ?? 1);
        pose.tilt += sway * 1.5 * nl.gain * Math.sin(ph - 2 * Math.PI * f * nl.lag);
      }
      // squash in a crouch, stretch while moving fast through the air (from the pose's own height and speed)
      const dyAt = (tt) => full(segAt(tt), tt)[1], vy = (dyAt(t + H) - dyAt(t - H)) / (2 * H);
      const squash = 1 - 0.07 * Math.min(1.5, Math.max(0, pose.dy / 16)) + (pose.dy < -2 ? 0.06 * Math.min(1, Math.abs(vy) / 300) : 0);
      const breath = 1 + 0.012 * Math.sin((2 * Math.PI * t) / 3.4 + seed);
      return { pose, x: xAt(cur, t) / width, face: cur.face, turn, gait, fx: { hem, squash, breath }, action: cur.action };
    },
  };
}

/** One moment of a timeline (plans it each call; use planMotion for many frames). */
export function motionAt(timeline, t, opts = {}) { return planMotion(timeline, opts).at(t); }

// ---- outputs ----------------------------------------------------------------------------------------------------
/** One posed character as a canvas. */
export function drawCharacter(text, { action = "idle", t = 0.3, aim = 90, style = "manga", size = 900, face = 1 } = {}) {
  const c = typeof text === "string" ? parseCharacter(text) : text;
  if (c.problems?.length) throw new Error(c.problems.join("; "));
  if (!BODY_ACTIONS.includes(action)) throw new Error(`unknown action "${action}" (known: ${BODY_ACTIONS.join(", ")})`);
  const canvas = createCanvas(size, size), g = canvas.getContext("2d");
  g.fillStyle = PALETTE[style].paper; g.fillRect(0, 0, size, size);
  const step = GAIT[action] ? { gait: { action, u: t / STICK_CYCLES[action] - 0.25 }, turn: 1 } : {};
  drawBody(g, c, stickPose(action, t, aim), { x: size / 2, ground: size * 0.93, size: size * 0.78, face, style, ...step });
  return canvas;
}

/** Characters that between them use every part. */
export const SAMPLE_CHARACTERS = [
  "face: oval, bob hair, large eyes, happy, blush; body: standard, jacket, skirt, boots, top #c0392b, inner #ffffff",
  "face: square, spiky hair, narrow eyes, neutral, glasses, hair #222222; body: standard, tshirt, trousers, sneakers, top #27ae60, bottom #2c3e50",
  "face: round, long hair, almond eyes, surprised, freckles; body: chibi, dress, sneakers, top #8e44ad",
  "face: round, buzz hair, large eyes, angry; body: chibi, longsleeve, shorts, boots, top #f39c12, bottom #34495e",
];
const SHEET_POSES = [["idle", 0.3], ["wave", 0.2], ["point", 0.5], ["walk", 0.18], ["run", 0.1], ["jump", 0.3]];

/** A sheet: every sample character (rows) in six poses (columns). */
export function bodySheet({ style = "manga", characters = SAMPLE_CHARACTERS, tile = 300 } = {}) {
  needPoses();
  const W = tile * SHEET_POSES.length, H = tile * characters.length, canvas = createCanvas(W, H), g = canvas.getContext("2d"), heads = new Map();
  g.fillStyle = PALETTE[style].paper; g.fillRect(0, 0, W, H);
  characters.forEach((text, r) => {
    const c = parseCharacter(text); heads.clear();
    if (c.problems.length) throw new Error(c.problems.join("; "));
    SHEET_POSES.forEach(([action, t], col) => {
      g.save(); g.beginPath(); g.rect(col * tile, r * tile, tile, tile); g.clip();
      const step = GAIT[action] ? { gait: { action, u: t / STICK_CYCLES[action] - 0.25 }, turn: 1 } : {};
      drawBody(g, c, stickPose(action, t, 90), { x: col * tile + tile / 2, ground: r * tile + tile * 0.93, size: tile * 0.74, style, heads, ...step });
      g.restore();
    });
  });
  return canvas;
}

/**
 * A scene: several characters, each acting out its own timeline, optionally talking (its own word timings, over one
 * shared audio track) and changing expression, as an MP4. cast: [{ character, timeline, from, words, expressions,
 * scale }], drawn in order (later ones in front). Heads are cached per character and face state. Kept under its name
 * only if it passes the flash check.
 */
export async function renderScene(cast, out, { audio, style = "manga", width = 1280, height = 720, fps = 24, seed = 7, duration } = {}) {
  needPoses();
  if (!cast.length) throw new Error("a scene needs at least one character");
  const ground = height * 0.9;
  const members = cast.map((m, i) => {
    const c = typeof m.character === "string" ? parseCharacter(m.character) : m.character;
    if (c.problems?.length) throw new Error(`character ${i + 1}: ${c.problems.join("; ")}`);
    const tl = typeof m.timeline === "string" ? parseTimeline(m.timeline) : m.timeline ?? [];
    const size = height * 0.72 * (m.scale ?? 1), from = m.from ?? (i + 1) / (cast.length + 1);
    const expressions = typeof m.expressions === "string" ? parseExpressions(m.expressions) : m.expressions ?? [];
    return { c, tl, size, words: m.words ?? [], expressions, plan: planMotion(tl, { x0: from, width, height, ground, size, build: c.body.build, walk: c.body.walk, seed: seed + 101 * i }), heads: new Map(), seed: seed + 101 * i };
  });
  const audioLen = audio ? Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio]).toString()) : undefined;
  const end = duration ?? audioLen ?? Math.max(3, ...members.flatMap((m) => [(m.tl[m.tl.length - 1]?.t ?? 0) + 2, ...m.words.map((w) => w.t1 + 0.8)]));
  for (const m of members) {
    m.faces = faceTimeline({ words: m.words, expressions: m.expressions, duration: end, fps, seed: m.seed });
    m.faces.forEach((f, i) => { const a = actionFace(m.tl, m.expressions, i / fps); if (a) f.expression = a; });
  }
  const frames = members[0].faces.length;
  const unchecked = out.replace(/\.mp4$/i, "") + ".unchecked.mp4", audioIn = audio ? ["-i", audio] : ["-f", "lavfi", "-t", String(frames / fps), "-i", "anullsrc=r=48000:cl=stereo"];
  const ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-r", String(fps), "-i", "-", ...audioIn, "-map", "0:v", "-map", "1:a", "-af", "apad", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", unchecked]);
  let err = "", closed = false; ff.stderr.on("data", (d) => (err += d));
  ff.stdin.on("error", () => { closed = true; });   // ffmpeg stopped reading: its exit code says why
  const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (code) => (code ? no(new Error(`ffmpeg exited ${code}: ${err.slice(-300)}`)) : ok())); });
  const canvas = createCanvas(width, height), g = canvas.getContext("2d");
  for (let i = 0; i < frames && !closed; i++) {
    const t = i / fps;
    g.fillStyle = PALETTE[style].paper; g.fillRect(0, 0, width, height);
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, ground + 2); g.lineTo(width, ground + 2); g.stroke();
    for (const m of members) {
      const mo = m.plan.at(t);
      drawBody(g, m.c, mo.pose, { x: mo.x * width, ground, size: m.size, face: mo.face, turn: mo.turn, gait: mo.gait, fx: mo.fx, style, state: m.faces[i] ?? {}, heads: m.heads, seed: m.seed });
    }
    if (!ff.stdin.write(Buffer.from(g.getImageData(0, 0, width, height).data.buffer))) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await done;
  const flash = await checkFlash(unchecked);
  if (!flash.pass) return { video: unchecked, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(unchecked, out);
  return { video: out, pass: true, frames, seconds: +(frames / fps).toFixed(3), heads: members.reduce((n, m) => n + m.heads.size, 0), characters: members.length };
}

/** One character acting out a timeline (a scene of one). */
export async function renderAct(text, timeline, out, { words = [], expressions = [], x0 = 0.3, ...opts } = {}) {
  return renderScene([{ character: text, timeline, from: x0, words, expressions }], out, opts);
}

/** Read a scene file (JSON): { style, size: "1280x720", fps, audio, duration, cast: [{ character, from, timeline, words, expressions, scale }] }.
 *  words may be a path to a .words.json file (relative to the scene file) or an array; audio a path. */
export function readScene(file) {
  const dir = path.dirname(path.resolve(file)), sc = JSON.parse(fs.readFileSync(file, "utf8")), rel = (p) => (p && !path.isAbsolute(p) ? path.join(dir, p) : p);
  if (!Array.isArray(sc.cast) || !sc.cast.length) throw new Error(`${file}: "cast" should be a list of characters`);
  const cast = sc.cast.map((m) => {
    let words = m.words ?? [];
    if (typeof words === "string") { const w = JSON.parse(fs.readFileSync(rel(words), "utf8")); words = Array.isArray(w) ? w : w.words ?? []; }
    return { ...m, words };
  });
  const [width, height] = String(sc.size ?? "1280x720").split("x").map(Number);
  return { cast, opts: { audio: rel(sc.audio), style: sc.style ?? "manga", width, height, fps: sc.fps ?? 24, ...(sc.duration ? { duration: sc.duration } : {}) } };
}

// ---- command line -----------------------------------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
  const style = flag("style", "manga"), fail = (m, code = 1) => { console.error(`error: ${m}`); process.exit(code); };
  if (!FACE_STYLES.includes(style)) fail(`unknown style "${style}" (known: ${FACE_STYLES.join(", ")})`, 2);
  if (!HAS_POSES && cmd !== "parts") fail("bodies need animspec 1.0.0 or later (the pose export)", 2);
  try {
    if (cmd === "parts") {
      for (const [k, v] of Object.entries(BODY_PARTS)) console.log(`${k.padEnd(9)} ${v.join(", ")}`);
      console.log(`${"actions".padEnd(9)} ${BODY_ACTIONS.join(", ") || "(needs animspec 1.0.0)"}`);
    } else if (cmd === "draw") {
      const [text, out] = rest;
      if (!text || !out) fail('usage: body.mjs draw "<character>" <out.png> [--action wave] [--t 0.3] [--style manga|pop] [--size 900]', 2);
      const c = parseCharacter(text);
      if (c.problems.length) fail(c.problems.join("\n       "), 2);
      for (const n of c.notes) console.error(`note: ${n}`);
      fs.writeFileSync(out, await drawCharacter(c, { action: flag("action", "idle"), t: Number(flag("t", 0.3)), style, size: Number(flag("size", 900)) }).encode("png"));
      console.log(`${out}: ${describeCharacter(c)} (${style})`);
    } else if (cmd === "sheet") {
      const [out] = rest;
      if (!out) fail("usage: body.mjs sheet <out.png> [--style manga|pop]", 2);
      fs.writeFileSync(out, await bodySheet({ style }).encode("png"));
      console.log(out);
    } else if (cmd === "act") {
      const [text, timeline, out] = rest;
      if (!text || !timeline || !out) fail('usage: body.mjs act "<character>" "<timeline>" <out.mp4> [--words words.json --audio voice.wav] [--expressions "0:neutral,2:happy"] [--style manga|pop] [--size 1280x720] [--fps 24] [--from 0.3]', 2);
      const c = parseCharacter(text);
      if (c.problems.length) fail(c.problems.join("\n       "), 2);
      const wf = flag("words"), w = wf ? JSON.parse(fs.readFileSync(wf, "utf8")) : [], words = Array.isArray(w) ? w : w.words ?? [];
      const [width, height] = flag("size", "1280x720").split("x").map(Number);
      const r = await renderAct(c, timeline, out, { words, expressions: parseExpressions(flag("expressions", "")), audio: flag("audio"), style, width, height, fps: Number(flag("fps", 24)), x0: Number(flag("from", 0.3)) });
      if (!r.pass) fail(`flash check failed; kept as ${r.video}: ${JSON.stringify(r.hits)}`, 3);
      console.log(`${r.video}: ${r.frames} frames, ${r.seconds} s, ${r.heads} head drawings (flash check passed)`);
    } else if (cmd === "scene") {
      const [file, out] = rest;
      if (!file || !out) fail("usage: body.mjs scene <scene.json> <out.mp4>", 2);
      const { cast, opts } = readScene(file);
      if (flag("style")) opts.style = style;
      const r = await renderScene(cast, out, opts);
      if (!r.pass) fail(`flash check failed; kept as ${r.video}: ${JSON.stringify(r.hits)}`, 3);
      console.log(`${r.video}: ${r.characters} characters, ${r.frames} frames, ${r.seconds} s, ${r.heads} head drawings (flash check passed)`);
    } else fail("usage: body.mjs parts | draw | sheet | act | scene (see the top of body.mjs)", 2);
  } catch (e) { fail(e.message, 2); }
}
