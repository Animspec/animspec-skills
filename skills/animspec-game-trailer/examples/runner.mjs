// An original side-scroller for the trailer example: a courier in a blue cap runs right over tiled ground, past
// parallax hills and spinning coins, and jumps on every fourth beat. 256 x 224 (the SNES picture); the trailer's console
// look recolours it for other machines. frame(f, beat) returns a Stage.
import { Stage } from "../scripts/tiles-lib.mjs";

const W = 256, H = 224, C = { sky: "#5890f8", sky2: "#78a8f8", far: "#4870b0", hill: "#38a048", hill2: "#58c060", ground: "#a86830", ground2: "#784818", grass: "#58d048", coin: "#f8d038", coin2: "#c89018",
  ink: "#181018", cap: "#2858d8", skin: "#f8b888", shirt: "#f8f8f8", bag: "#c84820", boot: "#583018" };
const R = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function hills(st, off, base, amp, col, step) { for (let x = 0; x < W; x++) { const wx = x + off, h = Math.round(base - amp * (0.5 + 0.5 * Math.sin(wx / step) * Math.cos(wx / (step * 2.3)))); st.rect(x, h, 1, H - h, col); } }
function courier(st, x, y, beat) {
  const run = Math.floor(beat * 4) % 2, o = (dx, dy, w, h, c) => st.rect(x + dx, y + dy, w, h, c);
  o(3, 0, 8, 3, C.ink); o(4, 1, 7, 2, C.cap); o(10, 2, 3, 1, C.cap);                 // cap with a peak
  o(3, 3, 8, 6, C.ink); o(4, 3, 6, 5, C.skin); o(8, 4, 1, 2, C.ink);                // face, eye
  o(2, 9, 10, 7, C.ink); o(3, 9, 8, 6, C.shirt); o(0, 10, 4, 5, C.bag);             // shirt, bag
  if (run) { o(3, 16, 3, 5, C.ink); o(8, 16, 3, 3, C.ink); o(2, 20, 4, 2, C.boot); o(9, 18, 4, 2, C.boot); }
  else { o(4, 16, 3, 4, C.ink); o(7, 16, 3, 5, C.ink); o(3, 19, 4, 2, C.boot); o(7, 20, 4, 2, C.boot); }
}
export const scene = { bpm: 120, beats: 16, fps: 30, w: W, h: H, frame(f, beat) {
  const st = new Stage(W, H), scroll = beat * 24;
  for (let y = 0; y < 150; y++) st.rect(0, y, W, 1, y < 70 ? C.sky : C.sky2);
  for (let i = 0; i < 4; i++) { const cx = ((i * 90 - scroll * 0.2) % 360 + 360) % 360 - 40; st.rect(Math.round(cx), 30 + i * 9, 28, 6, "#f8f8f8").rect(Math.round(cx) + 5, 26 + i * 9, 16, 4, "#f8f8f8"); }
  hills(st, scroll * 0.3, 140, 34, C.far, 40); hills(st, scroll * 0.6, 168, 26, C.hill, 26); hills(st, scroll * 0.6, 168, 26, C.hill, 26);
  for (let x = 0; x < W; x++) { const wx = Math.floor(x + scroll); st.rect(x, 184, 1, 4, C.grass); st.rect(x, 188, 1, H - 188, (Math.floor(wx / 16) + Math.floor(0)) % 2 ? C.ground : C.ground2); }
  for (let i = 0; i < 12; i++) { const wx = 120 + i * 48, x = Math.round(wx - (scroll % 576)), y = 150 - (i % 3) * 14, spin = Math.floor(beat * 4 + i) % 4, w = [6, 4, 2, 4][spin];
    if (x > -8 && x < W) st.rect(x + (6 - w) / 2, y, w, 8, C.coin).rect(x + (6 - w) / 2, y + 6, w, 2, C.coin2); }
  const ph = beat % 4, jump = ph < 1 ? Math.round(Math.sin(ph * Math.PI) * 34) : 0; courier(st, 70, 162 - jump, beat);
  return st;
} };
