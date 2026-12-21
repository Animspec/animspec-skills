#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// check-flash.mjs <video>: screens for general and red flashes (WCAG 2.2 SC 2.3.1).
// Exit 0 = none found, 3 = over threshold. A screening check, not a certification.
import { spawn } from "node:child_process"; import { ffprobeSync } from "./ff.mjs";
import { pathToFileURL } from "node:url";
import { die } from "./lib.mjs";

const LIN = Float64Array.from({ length: 256 }, (_, i) => { const s = i / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
const U0 = 0.1978, V0 = 0.4683; // D65, used for near-black, whose chromaticity is undefined

/** A state machine over peaks and valleys. Returns +1/-1 when a transition completes, else 0. */
function step(s, i, L) {
  const d = s.dir[i];
  if (L > s.hi[i]) s.hi[i] = L;
  if (L < s.lo[i]) s.lo[i] = L;
  if (d >= 0 && s.hi[i] - L >= 0.1 && L < 0.8) { s.dir[i] = -1; s.lo[i] = s.hi[i] = L; return -1; }
  if (d <= 0 && L - s.lo[i] >= 0.1 && s.lo[i] < 0.8) { s.dir[i] = 1; s.lo[i] = s.hi[i] = L; return 1; }
  return 0;
}

export class FlashScreen {
  constructor(w, h, fps) {
    Object.assign(this, { w, h, fps, n: 0, hits: [], span: Math.max(1, Math.round(fps)) });
    const c = w * h;
    this.s = { dir: new Int8Array(c), hi: new Float64Array(c).fill(-1), lo: new Float64Array(c).fill(2) };
    this.red = new Uint8Array(c); this.u = new Float64Array(c); this.v = new Float64Array(c);
    this.ww = Math.max(1, Math.round(w / 3)); this.wh = Math.max(1, Math.round(h / 3)); // the 10-degree field
    this.win = [];
    const xs = new Set(), ys = new Set(), dx = Math.max(1, this.ww >> 2), dy = Math.max(1, this.wh >> 2);
    for (let x = 0; x < w - this.ww; x += dx) xs.add(x);
    for (let y = 0; y < h - this.wh; y += dy) ys.add(y);
    xs.add(w - this.ww); ys.add(h - this.wh);
    for (const y of ys) for (const x of xs) this.win.push({ x, y, lum: { dir: 0, at: [] }, red: { at: [] } });
    // Per-cell transition history, so flashes that are not frame-simultaneous still count.
    this.ringL = Array.from({ length: this.span }, () => new Int8Array(c)); this.ringR = Array.from({ length: this.span }, () => new Int8Array(c));
    this.cntL = new Int16Array(c); this.cntR = new Int16Array(c);
  }
  push(rgb) {
    const { w, h, n, span } = this, slot = n % span, L = this.ringL[slot], R = this.ringR[slot];
    for (let i = 0, p = 0; i < w * h; i++, p += 3) {
      this.cntL[i] -= L[i] ? 1 : 0; this.cntR[i] -= R[i];
      const r = LIN[rgb[p]], g = LIN[rgb[p + 1]], b = LIN[rgb[p + 2]], Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
      L[i] = step(this.s, i, 0.2126 * r + 0.7152 * g + 0.0722 * b);
      let u = U0, v = V0, red = 0;
      if (Math.max(r, g, b) > 0.02) {
        const X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b, Z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b, q = X + 15 * Y + 3 * Z;
        u = (4 * X) / q; v = (9 * Y) / q; red = r / (r + g + b) >= 0.8 ? 1 : 0;
      }
      const far = n > 0 && (red || this.red[i]) && Math.hypot(u - this.u[i], v - this.v[i]) > 0.2;
      R[i] = far ? 1 : 0;
      if (n === 0 || far || !this.red[i]) { this.red[i] = red; this.u[i] = u; this.v[i] = v; }
      this.cntL[i] += L[i] ? 1 : 0; this.cntR[i] += R[i];
    }
    for (const W of this.win) {
      let up = 0, down = 0, red = 0, cellL = 0, cellR = 0;
      for (let y = W.y; y < W.y + this.wh; y++) for (let x = W.x; x < W.x + this.ww; x++) {
        const i = y * w + x;
        if (L[i] > 0) up++; else if (L[i] < 0) down++;
        red += R[i]; if (this.cntL[i] > 6) cellL++; if (this.cntR[i] > 6) cellR++;
      }
      const area = (this.ww * this.wh) / 4, old = n - span;
      for (const dir of [1, -1]) if ((dir > 0 ? up : down) > area && W.lum.dir !== dir) { W.lum.dir = dir; W.lum.at.push(n); }
      if (red > area) W.red.at.push(n);
      while (W.lum.at[0] <= old) W.lum.at.shift();
      while (W.red.at[0] <= old) W.red.at.shift();
      // More than 3 flashes in a second: a 7th transition begins a 4th flash (conservative).
      if (W.lum.at.length > 6 || cellL > area) this.hit("general", W);
      if (W.red.at.length > 6 || cellR > area) this.hit("red", W);
    }
    this.n++;
  }
  hit(kind, W) {
    const t = this.n / this.fps, last = this.hits.findLast((x) => x.kind === kind);
    if (last && t - last.to <= 1) last.to = +t.toFixed(2);
    else this.hits.push({ kind, from: +Math.max(0, t - 1).toFixed(2), to: +t.toFixed(2), region: { x: +(W.x / this.w).toFixed(2), y: +(W.y / this.h).toFixed(2), w: +(this.ww / this.w).toFixed(2), h: +(this.wh / this.h).toFixed(2) } });
  }
}

export async function checkFlash(file) {
  const p = JSON.parse(ffprobeSync(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "json", file])).streams[0];
  const [a, b] = p.r_frame_rate.split("/").map(Number), fps = a / b, long = 96, k = long / Math.max(p.width, p.height);
  const w = Math.max(6, Math.round(p.width * k)), h = Math.max(6, Math.round(p.height * k)), s = new FlashScreen(w, h, fps), size = w * h * 3;
  const ff = spawn("ffmpeg", ["-v", "error", "-i", file, "-map", "0:v:0", "-vf", `scale=${w}:${h}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c ? no(new Error(`ffmpeg exited ${c}`)) : ok())); });
  let rest = Buffer.alloc(0);
  for await (const c of ff.stdout) { rest = Buffer.concat([rest, c]); while (rest.length >= size) { s.push(rest.subarray(0, size)); rest = rest.subarray(size); } }
  await done;
  if (!s.n) throw new Error("no video frames to check");
  return { pass: s.hits.length === 0, frames: s.n, hits: s.hits, method: "WCAG 2.2 SC 2.3.1 screening; 10-degree field taken as 1/3 x 1/3 of the frame; not a certification" };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (!process.argv[2]) die("usage: check-flash.mjs <video>", 2);
  try { const r = await checkFlash(process.argv[2]); console.log(JSON.stringify(r, null, 1)); process.exitCode = r.pass ? 0 : 3; } catch (e) { die(e.message); }
}
