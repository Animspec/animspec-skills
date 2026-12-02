// Mix demo: a pixel sprite and a vector character stand on one floor, cut on the bar line, over a 100 BPM click track.
//   node examples/mix-demo.mjs <sprite-pack> <vector-pack> <out-dir> --sprite mote-idle,mote-walk,mote-attack --vector veld-charge,veld-punch [--bpm 100]
// The vector parts are any parts of an animspec-character pack (a loop that lasts whole beats). Renders a draft MP4 with the flash check.
// Original code, written for this skill. Run from the project folder; paths to the skill's scripts come from this file's location.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { readPack, useParts } from "../scripts/pack.mjs";
import { placeSprite, placeOnGround, crispScale } from "../scripts/sprite-lib.mjs";

const rest = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), arg = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
const [spritePath, vectorPath, out] = pos; if (!out) { console.error("usage: mix-demo.mjs <sprite-pack> <vector-pack> <out-dir> --sprite a,b,c --vector x,y [--bpm 100]"); process.exit(2); }
const bpm = Number(arg("bpm", 100)), fps = 30, beat = (fps * 60) / bpm, bar = 4 * beat, bars = 4, total = bar * bars, scripts = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../scripts");
if (!Number.isInteger(beat)) throw new Error(`a beat is ${beat} frames at ${fps} fps: pick a BPM that divides 1800 so clips start on whole frames`);
const sp = readPack(spritePath), vp = readPack(vectorPath), [idle, walk, attack] = arg("sprite").split(","), [vecA, vecB] = arg("vector").split(",");
fs.mkdirSync(out, { recursive: true }); const at = (f) => path.join(out, f), dims = { width: 1920, height: 1080 };

// 1. a click track at the BPM (a stand-in for the real song), its timing and signal track
const secs = (total / fps).toFixed(3);
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `aevalsrc=0.6*sin(2*PI*(110+110*lt(mod(t\\,${(60 / bpm) * 4})\\,0.08))*t)*exp(-9*mod(t\\,${60 / bpm}))+0.3*sin(2*PI*1200*t)*exp(-80*mod(t\\,${60 / bpm})):s=22050:d=${secs}`, at("song.wav")]);
execFileSync("node", [path.join(scripts, "analyze.mjs"), at("song.wav"), at("timing.json"), "--bpm", String(bpm)], { stdio: "inherit" });
execFileSync("node", [path.join(scripts, "track.mjs"), at("song.wav"), at("timing.json"), at("track.asft")], { stdio: "inherit" });

// 2. both packs' parts go into one assets folder; the spec lists them
const assets = { ...useParts(sp, [idle, walk, attack], at("art")), ...useParts(vp, [vecA, vecB], at("art")) };
const ground = 0.86, k = crispScale(sp.design.size, 0.26, dims.height);       // sprite: whole screen pixels per sprite pixel
const px = (id, x, extra = {}) => placeSprite(sp, id, { x, ground, pixelsPerPixel: k, dims, ...extra });
const vec = async (id, x, extra = {}) => placeOnGround(vp, id, { x, ground, height: 0.36, dims, ...extra });
const floor = { type: "dither", colors: "fa,fb", y0: ground, y1: 1, drive: "none", chunk: 6 };
const clip = (n, layers) => ({ from: n * bar, to: (n + 1) * bar, layers });
const sequence = [
  clip(0, [floor, px(idle, 0.5)]),                                                            // bar 1: the sprite alone
  clip(1, [floor, px(walk, 0.3), await vec(vecA, 0.7, { flip: true })]),                       // bar 2: both, facing each other
  clip(2, [floor, px(attack, 0.34), await vec(vecB, 0.68)]),                                  // bar 3: the sprite attacks, the vector character punches
  clip(3, [floor, px(idle, 0.34), await vec(vecA, 0.68)]),                                    // bar 4: both settle
];
fs.writeFileSync(at("mix.json"), JSON.stringify({ background: "black", creative: true, roles: { fa: "#26233a", fb: "#322e4a" }, assets, sequence }, null, 1));
fs.writeFileSync(at("project.json"), JSON.stringify({ song: "song.wav", timing: "timing.json", track: "track.asft", width: dims.width, height: dims.height, seed: 7, creative: true, assets: "art", segments: [{ spec: "mix.json", from: 0, to: total }] }, null, 1));

// 3. draft render (it runs check-flash and keeps the MP4 only if it passes)
execFileSync("node", [path.join(scripts, "render.mjs"), at("project.json"), at("mix-draft.mp4"), "--draft"], { stdio: "inherit" });
