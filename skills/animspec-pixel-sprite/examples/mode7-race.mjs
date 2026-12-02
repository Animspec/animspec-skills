// A Mode 7 racing scene at 120 BPM, as a scene module: a kart laps an oval track on a perspective floor, the sky band
// slides as it turns, the kart leans into the curve, a boost lands on the bar line. Everything is an original drawing.
//   node ../scripts/scene.mjs mode7-race.mjs <out-prefix> [--par 8:7] [--gif] [--stills 2,6]
// Original art, written for this skill. Public domain: use it as you like.
import { palette, ramp, DIGITS } from "../scripts/sprite-lib.mjs";
import { Stage, mode7 } from "../scripts/tiles-lib.mjs";

const P = palette({ ink: "#140e20", grass: ramp("#4a9a48", 3, { shift: 24, spread: 0.12 }), road: ramp("#6a6478", 2, { shift: 14, spread: 0.12 }), curb: "#d0483c", cream: "#f2ecd6",
  sky: ramp("#4a78c8", 3, { shift: 20, spread: 0.12 }), hill: ramp("#5a4a8a", 2, { shift: 18, spread: 0.12 }), gold: "#f0c040" }, { era: "snes" });
const K = Object.fromEntries(Object.entries(P.c).map(([n, d]) => [n, Array.isArray(d) ? d.map((x) => P.colors[DIGITS.indexOf(x)]) : P.colors[DIGITS.indexOf(d)]]));

// the track: a 512 x 512 map, an oval road with striped curbs, a checkered start line; drawn once
const T = 512, CX = 256, CY = 256, RX = 180, RY = 120, ROAD = 26, track = new Stage(T, T);
for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
  const e = Math.hypot((x - CX) / RX, (y - CY) / RY), d = (e - 1) * Math.min(RX, RY), a = Math.atan2((y - CY) / RY, (x - CX) / RX);
  let c = (x * 5 + y * 11) % 37 === 0 ? K.grass[2] : K.grass[1];   // flat grass with sparse flecks: a checker sweeping past at speed IS a flash
  if (Math.abs(d) < ROAD) c = (x * 7 + y * 13) % 29 === 0 ? K.road[1] : K.road[0];
  if (Math.abs(d) >= ROAD && Math.abs(d) < ROAD + 5) c = Math.floor((a * 180) / Math.PI / 4) % 2 ? K.curb : K.cream;
  if (Math.abs(d) < ROAD && Math.abs(a) < 0.05) c = ((x >> 2) + (y >> 2)) % 2 ? K.ink : K.cream;   // start line at the right of the oval
  track.set(x, y, c);
}
// the sky band: a hill line that wraps, drawn once at 512 wide and slid by the heading
const sky = new Stage(512, 40); for (let x = 0; x < 512; x++) { const h = 10 + Math.round(6 * Math.sin(x / 23) + 4 * Math.sin(x / 9.3)); for (let y = 40 - h; y < 40; y++) sky.set(x, y, y < 40 - h + 2 ? K.hill[1] : K.hill[0]); }

// the kart, seen from behind, 32 x 24, drawn straight onto the stage (lean -1..1 shifts the body over the wheels)
function kart(st, x, y, lean, boost, f) {
  const L = Math.round(lean * 2), R = (xx, yy, w, h, c) => st.rect(x + xx, y + yy, w, h, c);
  R(2, 15, 7, 8, K.ink); R(23, 15, 7, 8, K.ink); R(3, 16, 5, 6, K.road[1]); R(24, 16, 5, 6, K.road[1]);          // rear wheels
  R(6 + L, 8, 20, 10, K.ink); R(7 + L, 9, 18, 8, K.curb); R(7 + L, 9, 18, 2, K.cream);                            // body with a lit top
  R(10 + L, 2, 12, 8, K.ink); R(11 + L, 3, 10, 6, K.gold); R(11 + L, 3, 10, 2, K.cream); R(13 + L, 5, 6, 3, K.ink); // driver's helmet and visor
  R(8 + L, 18, 16, 3, K.ink); R(10 + L, 18, 4, 2, K.road[1]); R(18 + L, 18, 4, 2, K.road[1]);                    // bumper, exhausts
  if (boost) for (let i = 0; i < 2; i++) { const fl = (f + i) % 2 ? K.gold : K.cream; R(10 + L + i * 8, 21, 4, 2 + ((f + i) % 3), fl); }
}

const BPM = 120, BEATS = 16, LAP = 16;   // one lap in 16 beats
export const scene = {
  bpm: BPM, beats: BEATS, fps: 30,
  caption: (b) => `Mode 7 racing   ${BPM} BPM   beat ${b.toFixed(1)}`,
  frame(f, b) {
    const boost = b >= 8 && b < 10, u = (b / LAP) * Math.PI * 2 + (boost ? (b - 8) * 0.05 : b >= 10 ? 0.1 : 0);   // position on the oval
    const px = CX + RX * Math.cos(u), py = CY - RY * Math.sin(u), heading = Math.atan2(-RX * Math.sin(u), RY * Math.cos(u));   // the travel direction; mode7 angle 0 is up the map
    const st = new Stage(256, 224);
    st.rect(0, 0, 256, 72, K.sky[2]).rect(0, 30, 256, 26, K.sky[1]).rect(0, 48, 256, 24, K.sky[0]);
    st.draw(sky, -Math.round((heading / (2 * Math.PI)) * 512), 32, { wrap: "x" });
    mode7(st, track, { x: px - Math.sin(heading) * 40, y: py + Math.cos(heading) * 40, angle: heading, height: 28, horizon: 72, far: { depth: 150, colour: K.grass[0] } });   // haze the distance: aliased far rows flicker
    const lean = Math.max(-1, Math.min(1, Math.sin(u * 2) * 1.2)), bob = Math.floor(b * 4) % 2;
    kart(st, 112, 170 + bob, lean, boost, f);
    // HUD: lap and time windows, the boost label on the bar line
    st.panel(6, 6, 64, 17, { ink: K.ink, frame: K.road[1], lit: K.cream, fill: K.road[0] }).text("LAP 1/3", 12, 11, K.cream, { shadow: K.ink });
    const t = (b * 60) / BPM; st.panel(186, 6, 64, 17, { ink: K.ink, frame: K.road[1], lit: K.cream, fill: K.road[0] }).text(`0:${t.toFixed(1).padStart(4, "0")}`, 194, 11, K.gold, { shadow: K.ink });
    if (boost && Math.floor(b * 2) % 2 === 0) st.text("BOOST!", 110, 150, K.gold, { shadow: K.ink });
    return st;
  },
};
