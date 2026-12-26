#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Skits: stage several characters from a voiced dialogue with a small timeline file, instead of hand-writing clips.
//
//   node skit.mjs build <timeline.json>       writes timing.json, track.asft, specs/skit-N.json and project.json next to it
//   then: node render.mjs project.json skit.mp4
//
// timeline.json (paths relative to it):
//   { "dialogue": "dialogue.json", "audio": "final.wav", "fps": 30, "size": [1920, 1080],
//     "ground": 0.65,                 the floor line, a fraction of the frame height (feet stand on it)
//     "drawn": 0.42,                  each character's DRAWN height (head to feet), so differently padded packs match
//     "sets":  { "night": "art/kitchen-night.png", "lit": "art/kitchen-lit.png" },
//     "props": { "spill": { "image": "art/spill.png", "x": 0.76, "y": 0.66, "scale": 0.3 } },
//     "cast":  { "toast": { "pack": "packs/toaster", "x": 0.24, "faces": "right", "attach": [{ "part": "glove", "dx": 0.02 }] } },
//     "beats": [ { "at": 0, "set": "lit" }, { "at": "l001", "act": { "toast": "pop" }, "for": 0.4 }, ... ] }
//
// A beat happens `at` a time: seconds, a dialogue line id ("l003"), "line 3" (1-based), "l003 end", plus an offset ("l003+0.5").
// What a beat can do (combine freely):
//   set: "night"                        swap the background
//   act: { "toast": "dance" } | { "all": "dance" }, for: 2.4     play a move (until `for` ends or the next act; "idle" stops)
//   enter: { "pinch": "left" }  exit: { "toast": "right" }  move: { "whistle": 0.6 }, over: 0.8, with: "walk"
//                                       travel, stepped 10 times a second like a cartoon "on threes"; a character whose first
//                                       travel is an enter is off stage until then
//   flip: { "pinch": "y" }               "x" (turn round), "y" (upside down, head on the floor), "xy", "none"
//   face: { "toast": "pinch" }           turn to face someone (needs the cast's "faces": "left" | "right")
//   show: ["spill"]  hide: ["spill"]     props
//   title: "THE END", for: 3            a typed title; captions: false/true switches dialogue captions
// Speaking is automatic: while a cast member's line plays, it plays its talk move (or keeps its act) and, when the pack has a
// "<move>-s" part, a mouth layer bound to the voice's amplitude. Others hold their idle frame. A sheet continues from clip to
// clip, so splitting never restarts a dance. Clips are split into specs of at most 60 (animspec's limit is 64 per spec).
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { encodeSignalTrack } from "animspec";
import { readPack } from "./pack.mjs";
import { boundsOf, groundLayer } from "./sprite-lib.mjs";
import { checkTiming, decodePcm, sha256, writeJson } from "./lib.mjs";
import { buildFrames } from "./track.mjs";
import { captionChunks } from "./dialogue.mjs";

const PER_SPEC = 60, STEP = 3;   // clips per spec; frames per travel step

/** A beat time: seconds, "l003", "line 3", "l003 end", with an optional "+0.5" / "-0.2" offset. */
export function atTime(at, segments) {
  if (typeof at === "number") return at;
  const m = /^\s*(?:line\s+(\d+)|(\S+?))(\s+end)?\s*([+-]\s*\d*\.?\d+)?\s*$/i.exec(String(at)); if (!m) throw new Error(`beat time "${at}": use seconds, "l003", "line 3", "l003 end" or "l003+0.5"`);
  const seg = m[1] ? segments[Number(m[1]) - 1] : segments.find((s) => s.id === m[2]); if (!seg) throw new Error(`beat time "${at}": no such dialogue line`);
  return (m[3] ? seg.t1 : seg.t0) + (m[4] ? Number(m[4].replace(/\s/g, "")) : 0);
}

const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
/** The skit's clips: [{ from, to, layers }] in frames, plus the asset ids used. Pure: packs and bounds are passed in. */
export function skitClips(tl, { segments, duration, packs, bounds, sets = {}, props = {} }) {
  const fps = tl.fps ?? 30, [W, H] = tl.size ?? [1920, 1080], dims = { width: W, height: H }, total = Math.round(duration * fps), ground = tl.ground ?? 0.85, cast = tl.cast ?? {};
  const beats = (tl.beats ?? []).map((b, i) => ({ ...b, i, t: atTime(b.at ?? 0, segments) })).sort((a, b) => a.t - b.t || a.i - b.i), ids = Object.keys(cast), used = new Set();
  const partOf = (id, move) => { const pk = packs[id], k = pk.parts[move] ? move : Object.keys(pk.parts).find((p) => p.endsWith(`-${move}`)); if (!k) throw new Error(`${id} has no move "${move}" (has: ${Object.keys(pk.parts).map((p) => p.replace(/^.*?-/, "")).join(", ")})`); return k; };
  const hasPart = (id, move) => { const pk = packs[id]; return !!(pk.parts[move] || Object.keys(pk.parts).some((p) => p.endsWith(`-${move}`))); };
  for (const id of ids) { if (!packs[id]) throw new Error(`cast ${id}: pack not loaded`); }
  for (const b of beats) for (const k of ["act", "enter", "exit", "move", "flip", "face"]) for (const id of Object.keys(b[k] ?? {})) if (id !== "all" && !cast[id]) throw new Error(`beat at ${b.at}: "${id}" is not in the cast`);
  // talking: around a cast member's own lines (a little before and after; short gaps between its own lines bridged). Not
  // speakerSpans: that says who holds the floor, which covers the silences too
  const spans = []; for (const g of segments.filter((x) => cast[x.speaker]).sort((a, b) => a.t0 - b.t0)) { const prev = spans.filter((x) => x.speaker === g.speaker).at(-1), t0 = Math.max(0, g.t0 - 0.1), t1 = g.t1 + 0.25;
    if (prev && t0 - prev.t1 < 0.6 && !segments.some((o) => o.speaker !== g.speaker && o.t0 > prev.t1 && o.t1 < t0)) prev.t1 = t1; else spans.push({ speaker: g.speaker, t0, t1 }); }
  const speech = segments.map((s) => [s.t0, s.t1]);
  const widthOf = (id, part, hCell) => { const p = packs[id].parts[part]; return (p.cellWidth * hCell * H) / (p.cellHeight * W); };
  const off = (id, side) => { const part = partOf(id, cast[id].idle ?? (hasPart(id, "talk") ? "talk" : "still")), b = bounds[part], h = (cast[id].drawn ?? tl.drawn ?? 0.4) / Math.max(0.05, b.feet - b.top), w = widthOf(id, part, h); return side === "left" ? -w / 2 - 0.01 : 1 + w / 2 + 0.01; };

  // per character: travels [{t0, t1, from, to, with}], acts [{t0, t1, move}], flips [{t, v}], and when it is on stage
  const who = (o) => (o.all !== undefined ? Object.fromEntries(ids.map((id) => [id, o.all])) : o);
  const C = Object.fromEntries(ids.map((id) => [id, { travels: [], acts: [], flips: [{ t: -1, v: cast[id].flip ?? "none" }], x: cast[id].x ?? 0.5 }]));
  for (const id of ids) { const first = beats.find((b) => b.enter?.[id] || b.exit?.[id] || b.move?.[id] !== undefined); C[id].hiddenUntil = first?.enter?.[id] ? first.t : -1; if (first?.enter?.[id]) C[id].x = off(id, first.enter[id]); }
  for (const b of beats) {
    for (const [id, mv] of Object.entries(who(b.act ?? {}))) { const prev = C[id].acts.at(-1); if (prev && prev.t1 > b.t) prev.t1 = b.t; if (mv && mv !== "idle") C[id].acts.push({ t0: b.t, t1: b.for ? b.t + b.for : Infinity, move: mv }); }
    for (const [id, v] of Object.entries(who(b.flip ?? {}))) C[id].flips.push({ t: b.t, v });
    const over = b.over ?? 0.8;
    for (const [k, list] of [["enter", b.enter], ["exit", b.exit], ["move", b.move]]) for (const [id, v] of Object.entries(list ?? {})) {
      const from = k === "enter" ? off(id, v) : C[id].x, to = k === "enter" ? cast[id].x ?? 0.5 : k === "exit" ? off(id, v) : Number(v); C[id].travels.push({ t0: b.t, t1: b.t + over, from, to, with: b.with, exit: k === "exit" }); C[id].x = to;
    }
    for (const [id, other] of Object.entries(b.face ?? {})) { const f = cast[id].faces; if (f !== "left" && f !== "right") continue; const me = C[id].x, them = C[other]?.x ?? 0.5, wantRight = them > me, cur = C[id].flips.at(-1).v, y = cur === "y" || cur === "xy";
      const flipX = (f === "right") !== wantRight; C[id].flips.push({ t: b.t, v: flipX ? (y ? "xy" : "x") : y ? "y" : "none" }); }
  }
  const xAt = (id, t) => { const c = C[id];
    let pos = c.hiddenUntil >= 0 ? off(id, beats.find((b) => b.enter?.[id]).enter[id]) : cast[id].x ?? 0.5;
    for (const tr of c.travels) { if (t < tr.t0) break; const k = Math.min(1, (t - tr.t0) / Math.max(1e-6, tr.t1 - tr.t0)); pos = tr.from + (tr.to - tr.from) * easeIO(k); }
    return pos; };
  const travelling = (id, t) => C[id].travels.find((tr) => t >= tr.t0 && t < tr.t1);
  const gone = (id, t) => (C[id].hiddenUntil >= 0 && t < C[id].hiddenUntil) || C[id].travels.some((tr) => tr.exit && t >= tr.t1 && !C[id].travels.some((u) => u.t0 > tr.t0 && u.t0 <= t));
  const flipAt = (id, t) => C[id].flips.filter((f) => f.t <= t).at(-1).v;
  const last = (key, t, init) => { let v = init; for (const b of beats) { if (b.t > t) break; if (b[key] !== undefined) v = b[key]; } return v; };
  const shown = (t) => { const s = new Set(); for (const b of beats) { if (b.t > t) break; for (const p of b.show ?? []) s.add(p); for (const p of b.hide ?? []) s.delete(p); } return s; };

  const sheet = (id, move, t0, t) => { const part = partOf(id, move), p = packs[id].parts[part], n = p.count ?? p.cols * (p.rows ?? 1); return { part, frame: n > 1 ? Math.floor(Math.max(0, t - t0) * (p.fps ?? 8) + 1e-6) % n : 0, play: n > 1 }; };
  function layersAt(t) {
    const L = [], set = last("set", t, tl.set ?? Object.keys(sets)[0]); if (set) { if (!sets[set]) throw new Error(`set "${set}" is not in "sets"`); used.add(sets[set].id); L.push({ type: "image", asset: sets[set].id, fit: "cover", drive: "none", smoothing: "smooth" }); }
    for (const p of shown(t)) { const d = props[p]; if (!d) throw new Error(`prop "${p}" is not in "props"`); used.add(d.id); L.push({ type: "image", asset: d.id, x: d.x ?? 0.5, y: d.y ?? ground, scale: d.scale ?? 0.3, fit: "contain", anchor: d.anchor ?? "bottom", drive: "none", smoothing: "smooth" }); }
    for (const id of ids) {
      if (gone(id, t)) continue;
      const c = cast[id], tr = travelling(id, t), act = C[id].acts.find((a) => t >= a.t0 && t < a.t1), talk = spans.find((s) => s.speaker === id && t >= s.t0 && t < s.t1), idle = c.idle ?? (hasPart(id, "talk") ? "talk" : "still");
      let s; if (act) s = sheet(id, act.move, act.t0, t); else if (tr) s = sheet(id, tr.with ?? c.walk ?? (hasPart(id, "walk") ? "walk" : idle), tr.t0, t); else if (talk) s = sheet(id, c.talk ?? "talk", talk.t0, t); else s = { part: partOf(id, idle), frame: 0, play: false };
      const flip = flipAt(id, t), opts = { x: xAt(id, t), ground, drawn: c.drawn ?? tl.drawn ?? 0.4, flip, dims, frame: s.frame, play: s.play };
      const place = (part) => { const lay = groundLayer(packs[id], part, bounds[part], opts), w = widthOf(id, part, opts.drawn / Math.max(0.05, bounds[part].feet - bounds[part].top));
        if (lay.x < 0) { lay.anchor = "right"; lay.x = +(lay.x + w / 2).toFixed(6); } else if (lay.x > 1) { lay.anchor = "left"; lay.x = +(lay.x - w / 2).toFixed(6); }
        if (lay.x <= 0 || lay.x >= 1) return null; used.add(part); return lay; };
      const body = place(s.part); if (!body) continue; L.push(body);
      const mouthMove = `${s.part.replace(/^.*?-/, "")}-s`;
      if (talk && hasPart(id, mouthMove)) { const m = place(partOf(id, mouthMove)); if (m) L.push({ ...m, opacity: 0, bind: { opacity: { from: "amplitude", in: [0.12, 0.15], out: [0, 1] } } }); }   // a narrow band: the mouth snaps open and shut
      for (const a of c.attach ?? []) { const pk = a.pack ? packs[`${id}:${a.pack}`] : packs[id]; const part = pk.parts[a.part] ? a.part : Object.keys(pk.parts).find((p) => p.endsWith(`-${a.part}`)); if (!part) throw new Error(`${id} attach: no part "${a.part}"`);
        const lay = groundLayer(pk, part, bounds[part], { ...opts, x: opts.x + (a.dx ?? 0), ground: ground + (a.dy ?? 0), frame: a.sync === false ? 0 : opts.frame, play: a.sync === false ? false : opts.play && (pk.parts[part].cols ?? 1) > 1 }); used.add(part); L.push(lay); }
    }
    const caps = last("captions", t, tl.captions ?? true); if (caps && speech.some(([a, b]) => t >= a && t < b)) L.push({ type: "caption", position: "bottom", case: "asis", margin: 1.5 });
    for (const b of beats) if (b.title && t >= b.t && t < b.t + (b.for ?? 3)) L.push({ type: "type-reveal", text: b.title, fontSize: b.fontSize ?? 64, framesPerUnit: 4, y: b.y ?? 0.15 });
    return L;
  }

  // breakpoints: beats and their ends, speech and talk spans, travel steps; then one clip per interval, merged when nothing changes
  const F = (t) => Math.max(0, Math.min(total, Math.round(t * fps))), cuts = new Set([0, total]);
  for (const b of beats) { cuts.add(F(b.t)); if (b.for) cuts.add(F(b.t + b.for)); }
  for (const s of spans) { cuts.add(F(s.t0)); cuts.add(F(s.t1)); } for (const [a, b] of speech) { cuts.add(F(a)); cuts.add(F(b)); }
  for (const id of ids) { for (const tr of C[id].travels) for (let f = F(tr.t0); f <= F(tr.t1); f += STEP) cuts.add(Math.min(f, F(tr.t1))); for (const a of C[id].acts) if (Number.isFinite(a.t1)) cuts.add(F(a.t1)); }
  const fr = [...cuts].filter((f) => f >= 0 && f <= total).sort((a, b) => a - b), clips = [];
  const keyOf = (L) => JSON.stringify(L.map((l) => (l.fps > 0 ? { ...l, frameStart: undefined } : l)));
  for (let i = 0; i + 1 < fr.length; i++) { const from = fr[i], to = fr[i + 1]; if (to <= from) continue; const L = layersAt((from + 0.5) / fps), key = keyOf(L), prev = clips.at(-1);
    if (prev && prev.key === key) prev.to = to; else clips.push({ from, to, layers: L, key }); }
  return { clips: clips.map(({ key, ...c }) => c), used, total, fps };
}

/** Clips split into runs of at most `n` (animspec allows 64 per spec), each run a spec covering whole clips. */
export const chunkClips = (clips, n = PER_SPEC) => Array.from({ length: Math.ceil(clips.length / n) }, (_, i) => clips.slice(i * n, i * n + n));

/** Build everything next to the timeline: timing, track, specs (split at 60 clips), project.json. */
export async function buildSkit(file) {
  const dir = path.dirname(path.resolve(file)), at = (f) => path.resolve(dir, f), tl = JSON.parse(fs.readFileSync(file, "utf8"));
  const dlg = JSON.parse(fs.readFileSync(at(tl.dialogue ?? "dialogue.json"), "utf8")), audio = at(tl.audio ?? "final.wav"), fps = tl.fps ?? 30, [W, H] = tl.size ?? [1920, 1080];
  const duration = tl.duration ?? dlg.duration, segments = dlg.segments, packs = {}, bounds = {}, assetsDir = at(tl.assets ?? "skit-assets"), assets = {};
  for (const [id, c] of Object.entries(tl.cast ?? {})) { packs[id] = readPack(at(c.pack)); for (const a of c.attach ?? []) if (a.pack) packs[`${id}:${a.pack}`] = readPack(at(a.pack)); }
  for (const pk of Object.values(packs)) for (const part of Object.keys(pk.parts)) bounds[part] = await boundsOf(pk, part);
  const img = (f) => { const b = fs.readFileSync(at(f)), w = b.readUInt32BE(16), h = b.readUInt32BE(20); if (b.toString("ascii", 1, 4) !== "PNG") throw new Error(`${f}: sets and props must be PNG`); return { sha256: sha256(at(f)), width: w, height: h }; };
  const sid = (k) => `set-${k}`.slice(0, 16), pid = (k) => `prop-${k}`.slice(0, 16), sets = {}, props = {};
  for (const [k, f] of Object.entries(tl.sets ?? {})) sets[k] = { id: sid(k), file: f }; for (const [k, d] of Object.entries(tl.props ?? {})) props[k] = { ...d, id: pid(k), file: d.image };
  const { clips, used, total } = skitClips(tl, { segments, duration, packs, bounds, sets, props });
  // assets: <id>.png in the assets folder (the animspec CLI looks them up by id)
  fs.mkdirSync(assetsDir, { recursive: true });
  for (const id of used) { const pk = Object.values(packs).find((p) => p.parts[id]); if (pk) { const p = pk.parts[id]; assets[id] = { sha256: p.sha256, width: p.width, height: p.height }; fs.copyFileSync(path.join(pk.dir, p.file), path.join(assetsDir, `${id}.png`)); continue; }
    const s = [...Object.values(sets), ...Object.values(props)].find((x) => x.id === id); assets[id] = img(s.file); fs.copyFileSync(at(s.file), path.join(assetsDir, `${id}.png`)); }
  // timing + track: captions are the dialogue lines; amplitude drives the mouths
  const words = captionChunks(segments).map((c) => ({ t0: c.t0, t1: c.t1, text: c.text, line: true }));
  const timing = checkTiming({ source: "dialogue", audioSha256: sha256(audio), duration, beats: [], sections: [], words, warnings: [] }); writeJson(at("timing.json"), timing);
  const { data, sidecar } = encodeSignalTrack({ fps, frames: buildFrames(decodePcm(audio), timing, fps) }); fs.writeFileSync(at("track.asft"), data); if (sidecar) fs.writeFileSync(at("track.asft.ndjson"), sidecar);
  fs.mkdirSync(at("specs"), { recursive: true }); const segs = [];
  for (const part of chunkClips(clips)) { const f = `specs/skit-${segs.length + 1}.json`;
    writeJson(at(f), { background: tl.background ?? "white", accent: tl.accent ?? "#1a1410", assets, sequence: part }); segs.push({ spec: f, from: part[0].from, to: part.at(-1).to }); }
  writeJson(at("project.json"), { song: path.relative(dir, audio), timing: "timing.json", track: "track.asft", assets: path.relative(dir, assetsDir), ...(tl.direction ? { direction: tl.direction } : {}), ...(tl.bible ? { bible: tl.bible } : {}), ...(tl.storyboard ? { storyboard: tl.storyboard } : {}), story: true, width: W, height: H, seed: tl.seed ?? 7, creative: true, segments: segs });
  return { clips: clips.length, specs: segs.length, frames: total, seconds: +(total / fps).toFixed(3), maxLayers: Math.max(...clips.map((c) => c.layers.length)), assets: Object.keys(assets).length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd !== "build" || !file) { console.error("usage: skit.mjs build <timeline.json>   (then: render.mjs project.json skit.mp4)"); process.exit(2); }
  try { console.log(JSON.stringify(await buildSkit(file), null, 1)); } catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
}
