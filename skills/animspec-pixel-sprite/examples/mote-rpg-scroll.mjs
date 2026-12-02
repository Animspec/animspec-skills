// A scrolling field screen at 100 BPM, as a scene module: Mote walks the path across a map two screens wide (rpg-wide.mjs) and
// the camera follows, then stops at the second chest, which glints. The map is built once; every frame is a 256 x 224
// Stage.view() of it, at whole pixels. scene.mjs does the rest (scaling, encoding, flash check):
//   node ../scripts/scene.mjs mote-rpg-scroll.mjs <out-prefix> [--par 8:7] [--gif] [--stills 6]
// Original art, written for this skill. Public domain: use it as you like.
import { drawLoops, DIGITS, track } from "../scripts/sprite-lib.mjs";
import { buildMap } from "../scripts/tiles-lib.mjs";
import { twinkle } from "../scripts/fx.mjs";
import * as wide from "./rpg-wide.mjs"; import * as mote from "./mote-rpg.mjs";

const BPM = 100, maps = [0, 1].map((phase) => buildMap(wide.spec, { phase })), M = drawLoops(mote, BPM), mp = mote.meta.palette, hex = (n, i) => mp.colors[DIGITS.indexOf(i === undefined ? mp.c[n] : mp.c[n][i])];
const FEET = 155, STOP = 420, CHEST = [28 * 16 + 8, 8 * 16 + 6], MAPW = maps[0].stage.w;
const pick = (loop, beats, b, fpb = 3) => Math.min(loop.frames.length - 1, Math.floor((((b % beats) + beats) % beats) * fpb + 1e-6));

export const scene = {
  bpm: BPM, beats: 14, fps: 30,
  caption: (b) => `scrolling field   ${BPM} BPM   beat ${b.toFixed(1)}`,
  frame(f, b) {
    // Mote walks beats 0-10, then idles; positions are map pixels
    const mx = track(b / 10, [[0, 20], [0.08, 34], [0.92, STOP - 14], [1, STOP]], "linear"), loop = b < 10 ? M.walk : M.idle, mf = pick(loop, 2, b);
    // the camera keeps Mote a little left of centre and stops at the map edges (view() clamps); whole pixels only
    const view = maps[Math.floor(b) % 2].stage.view(Math.round(mx) - 104, 0);
    view.blit(loop.frames[mf], mp, Math.round(mx) - view.x - 7, FEET - 22);
    if (b >= 10.5) twinkle(view, CHEST[0] - view.x, CHEST[1] - view.y, [0, 1, 2, 1][Math.floor(b * 6) % 4], hex("spec"), hex("glow", 1));
    return view;
  },
};
export const mapWidth = MAPW;
