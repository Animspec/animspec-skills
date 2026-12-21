#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-podcast: a conversation as a video (an audiogram): the speakers on screen with the one talking lit and pulsing to
// the voice, spectrum bars, speaker-labelled captions, chapters, and vertical clips of the best moments.
//
//   podcast.mjs import  <transcript.vtt|srt> <dialogue.json> --audio <episode.wav>   a recorded episode's transcript (VTT <v Name>
//                       voice tags, or "Name: text" cues) -> dialogue.json, so any podcast works, not only voiced scripts
//   podcast.mjs moments <dialogue.json> [--min 20] [--max 45]                    candidate short clips: whole exchanges, ranked
//   podcast.mjs build   <dialogue.json> <episode.wav> <out-dir> [--title "Episode"] [--show "Show"] [--format 16:9|9:16]
//                       [--from s --to s] [--portrait id=image.png ...] [--rig id=pack-dir[:move] ...] [--page bg.png] [--names] [--fps 30]
//       --rig: the speaker is a character rig (animspec-character). A pack with a rig-file part (animspec 1.1.0) is drawn by
//              animspec, in the talk pose with its mouth on the voice in that speaker's clips. Otherwise their talk move plays and their mouth layer opens with the
//       voice while they speak; they hold still, mouth closed, while they listen. --page: your own backdrop instead of the drawn one.
//       writes art/ (backdrop, speaker badges), timing.json, track.asft, specs/, project.json, captions.srt/.vtt and
//       chapters.txt; then render with:  node render.mjs <out-dir>/project.json episode.mp4 [--draft]
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { ffmpegSync, ffprobeSync } from "./ff.mjs"; import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { encodeSignalTrack } from "animspec";
import { checkTiming, decodePcm, sha256, writeJson } from "./lib.mjs";
import { buildFrames } from "./track.mjs";
import { speakerSpans, captionChunks, captions } from "./dialogue.mjs";
import { readPack, useParts, partLayer } from "./pack.mjs";
import { feetFraction } from "./sprite-lib.mjs";

export const COLOURS = ["#e0407c", "#8cc040", "#40a8e0", "#f0b040", "#a070e0", "#40c0a0"];
const probe = (f) => Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim());
const hms = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60); return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`; };

/** A transcript with speakers -> dialogue.json. VTT voice tags (<v Name>) or "Name: text" at the start of a cue. */
export function importTranscript(text, duration) {
  const blocks = text.replace(/\r/g, "").split(/\n\n+/), segs = [], names = {}, sec = (s) => { const m = /(?:(\d+):)?(\d+):(\d+)[.,](\d+)/.exec(s); return (+(m[1] ?? 0)) * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000; };
  for (const b of blocks) {
    const lines = b.split("\n"), i = lines.findIndex((l) => l.includes("-->")); if (i < 0) continue;
    const [a, z] = lines[i].split("-->"), body = lines.slice(i + 1).join(" ").trim(); let name, txt;
    const v = /^<v(?:\.[\w.-]+)?\s+([^>]+)>(.*)$/.exec(body), c = /^([A-Z][\w .'-]{0,30}):\s+(.*)$/.exec(body);
    if (v) { name = v[1].trim(); txt = v[2].replace(/<\/v>/g, "").trim(); } else if (c) { name = c[1].trim(); txt = c[2]; } else if (segs.length) { name = segs.at(-1).name; txt = body; } else throw new Error(`the first cue has no speaker: use <v Name> or "Name: text"`);
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "speaker"; names[id] = name;
    const prev = segs.at(-1); if (prev && prev.speaker === id && sec(a) - prev.t1 < 0.6) { prev.t1 = sec(z); prev.text += ` ${txt}`; } else segs.push({ id: `l${String(segs.length + 1).padStart(3, "0")}`, speaker: id, name, t0: sec(a), t1: sec(z), text: txt });
  }
  if (!segs.length) throw new Error("no cues found in the transcript");
  const speakers = Object.fromEntries(Object.entries(names).map(([id, name]) => [id, { provider: "recording", name }]));
  return { title: "", duration: duration ?? segs.at(-1).t1 + 1, speakers, segments: segs };
}

/** Candidate clips: windows that start at a speaker's turn and end at the end of a line, with at least one change of
 *  speaker, between min and max seconds. Scored by turns, questions and how full of speech the window is. */
export function moments(d, { min = 20, max = 45, top = 5 } = {}) {
  const S = d.segments, out = [];
  for (let i = 0; i < S.length; i++) {
    const weak = (g) => g.over || g.t1 - g.t0 < 1.5 || (g.text.match(/[A-Za-z0-9']+/g) ?? []).length < 3;   // "mm-hm", "right": not an opening or a closing line
    if ((i && S[i - 1].speaker === S[i].speaker) || weak(S[i])) continue;
    for (let j = i + 1; j < S.length; j++) {
      const t0 = Math.max(0, S[i].t0 - 0.3), t1 = S[j].t1 + 0.4, len = t1 - t0; if (len > max) break; if (len < min || weak(S[j]) || S[j + 1]?.over) continue;
      const seg = S.slice(i, j + 1), turns = seg.filter((g, k) => k && g.speaker !== seg[k - 1].speaker).length; if (!turns) continue;
      const talk = seg.reduce((a, g) => a + (g.t1 - g.t0), 0) / len, q = seg.filter((g) => /\?\s*$/.test(g.text)).length, ends = /[.!?]\s*$/.test(S[j].text) ? 1 : 0;
      out.push({ from: +t0.toFixed(2), to: +t1.toFixed(2), seconds: +len.toFixed(1), score: +(turns * 1.0 + q * 0.8 + talk * 2 + ends).toFixed(2), first: seg[0].text.slice(0, 70), lines: seg.length });
    }
  }
  out.sort((a, b) => b.score - a.score); const picked = [];
  for (const m of out) if (!picked.some((p) => m.from < p.to && p.from < m.to)) { picked.push(m); if (picked.length >= top) break; }
  return picked;
}

function plate(file, { name, colour }) {
  const c = createCanvas(420, 96), g = c.getContext("2d"); g.fillStyle = "#14121e"; g.beginPath(); g.roundRect(4, 4, 412, 88, 30); g.fill(); g.lineWidth = 8; g.strokeStyle = colour; g.stroke();
  g.fillStyle = "#f2ecd6"; g.font = "bold 52px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name, 210, 52); fs.writeFileSync(file, c.toBuffer("image/png")); return { width: 420, height: 96 };
}
async function badge(file, { name, colour, portrait, size = 520 }) {
  const c = createCanvas(size, size + 90), g = c.getContext("2d"), r = size / 2 - 16;
  g.fillStyle = colour; g.beginPath(); g.arc(size / 2, size / 2, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#14121e"; g.beginPath(); g.arc(size / 2, size / 2, r - 14, 0, Math.PI * 2); g.fill();
  if (portrait) {
    const img = await loadImage(portrait), k = Math.min(((r - 30) * 2) / img.width, ((r - 30) * 2) / img.height); g.save(); g.beginPath(); g.arc(size / 2, size / 2, r - 14, 0, Math.PI * 2); g.clip();
    g.imageSmoothingEnabled = img.width > 160; g.drawImage(img, size / 2 - (img.width * k) / 2, size / 2 - (img.height * k) / 2, img.width * k, img.height * k); g.restore();
  } else { g.fillStyle = colour; g.font = `bold ${Math.round(r * 0.9)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), size / 2, size / 2 + 6); }
  g.fillStyle = "#f2ecd6"; g.font = "bold 54px sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(name, size / 2, size + 64);
  fs.writeFileSync(file, c.toBuffer("image/png")); return { width: c.width, height: c.height };
}
function backdrop(file, W, H, { title, show }) {
  const c = createCanvas(W, H), g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1e1a34"); gr.addColorStop(1, "#0e0c18"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.06; g.fillStyle = "#ffffff"; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); g.globalAlpha = 1;
  const k = H > W ? W / 1080 : W / 1920, top = Math.round(H * (H > W ? 0.07 : 0.05)); g.fillStyle = "#8a84aa"; g.font = `${Math.round(34 * k)}px sans-serif`; g.textAlign = "center"; if (show) g.fillText(show.toUpperCase(), W / 2, top + 34 * k);
  g.fillStyle = "#f2ecd6"; g.font = `bold ${Math.round(58 * k)}px sans-serif`; if (title) g.fillText(title, W / 2, top + 110 * k);
  fs.writeFileSync(file, c.toBuffer("image/png"));
}

export async function build(d, audio, out, { title = d.title || "", show = "", format = "16:9", from, to, portraits = {}, rigs: rigDirs = {}, page, names = false, fps = 30 } = {}) {
  fs.mkdirSync(path.join(out, "art"), { recursive: true }); fs.mkdirSync(path.join(out, "specs"), { recursive: true });
  // a clip: cut the audio, shift the lines
  let song = path.resolve(audio), segs = d.segments.map((g) => ({ ...g, name: g.name ?? d.speakers?.[g.speaker]?.name ?? g.speaker })), off = 0, dur = probe(song);
  if (from !== undefined || to !== undefined) {
    off = from ?? 0; const end = Math.min(to ?? dur, dur); song = path.resolve(out, "clip.wav");
    ffmpegSync(["-nostdin", "-v", "error", "-y", "-ss", String(off), "-to", String(end), "-i", path.resolve(audio), "-af", "afade=t=in:d=0.15,afade=t=out:st=" + Math.max(0, end - off - 0.4) + ":d=0.4", "-c:a", "pcm_s16le", song]);
    dur = probe(song); segs = segs.filter((g) => g.t1 > off && g.t0 < end).map((g) => ({ ...g, t0: Math.max(0, +(g.t0 - off).toFixed(3)), t1: +(Math.min(end, g.t1) - off).toFixed(3), ...(g.words ? { words: g.words.filter((w) => w.t0 >= off && w.t1 <= end).map((w) => ({ ...w, t0: +(w.t0 - off).toFixed(3), t1: +(w.t1 - off).toFixed(3) })) } : {}) }));
  }
  const vertical = format === "9:16", W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080, ids = Object.keys(d.speakers).filter((id) => segs.some((g) => g.speaker === id));
  // timing: caption-sized lines (with names if asked), chapters as sections
  const chunks = captionChunks(segs, vertical ? 60 : 84), words = chunks.map((c) => ({ t0: c.t0, t1: c.t1, text: names ? `${c.name}: ${c.text}` : c.text, line: true }));
  const chap = segs.filter((g) => g.chapter).map((g) => ({ start: g.t0, label: g.chapter })); if (chap.length && chap[0].start > 0) chap[0].start = 0;
  const sections = chap.map((c, i) => ({ start: +c.start.toFixed(3), end: +(chap[i + 1]?.start ?? dur).toFixed(3), label: c.label, energy: 1 }));
  const timing = checkTiming({ source: "dialogue", audioSha256: sha256(song), duration: +dur.toFixed(3), beats: [], sections, words, warnings: [] });
  writeJson(path.join(out, "timing.json"), timing);
  const { data, sidecar } = encodeSignalTrack({ fps, frames: buildFrames(decodePcm(song), timing, fps) }); fs.writeFileSync(path.join(out, "track.asft"), data); if (sidecar) fs.writeFileSync(path.join(out, "track.asft.ndjson"), sidecar);
  // art
  const assets = {}, add = (id, f, w, h) => (assets[id] = { sha256: crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"), width: w, height: h }), bgf = path.join(out, "art", "bg.png");
  if (page) { const img = await loadImage(page); fs.copyFileSync(page, bgf); add("bg", bgf, img.width, img.height); } else { backdrop(bgf, W, H, { title, show }); add("bg", bgf, W, H); }
  const rig = {};
  for (const [i, id] of ids.entries()) {
    const name = d.speakers[id].name ?? id, colour = COLOURS[i % COLOURS.length];
    if (rigDirs[id]) {
      const [dir, move = "talk"] = rigDirs[id].split(":"), pk = readPack(dir), rigPart = Object.keys(pk.parts).find((k) => pk.parts[k].kind === "rig");
      if (rigPart) {   // a rig file (animspec 1.1.0): animspec draws it; it talks from the voice in its own clips
        Object.assign(assets, useParts(pk, [rigPart], path.join(out, "art"))); const f = path.join(out, "art", `${id.slice(0, 10)}-name.png`), sz = plate(f, { name, colour }); add(`${id.slice(0, 10)}-name`, f, sz.width, sz.height);
        rig[id] = { pk, rigPart }; continue;
      }
      const base = Object.keys(pk.parts).find((k) => k.endsWith(`-${move}`)), talk = Object.keys(pk.parts).find((k) => k.endsWith(`-${move}-s`));
      if (!base) throw new Error(`${dir}: no "${move}" move; build the rig with character.mjs draw ... --bpm 60`);
      Object.assign(assets, useParts(pk, [base, talk].filter(Boolean), path.join(out, "art"))); const f = path.join(out, "art", `${id.slice(0, 10)}-name.png`), sz = plate(f, { name, colour }); add(`${id.slice(0, 10)}-name`, f, sz.width, sz.height);
      rig[id] = { pk, base, talk, feet: await feetFraction({ ...pk, dir: pk.dir ?? dir }, base) };   // where the drawn feet are in the cell
    } else { const f = path.join(out, "art", `${id.slice(0, 12)}.png`), sz = await badge(f, { name, colour, portrait: portraits[id] }); add(id.slice(0, 12), f, sz.width, sz.height); }
  }
  // where each speaker sits: a row across the middle (16:9) or the upper half (9:16)
  const n = ids.length, pos = Object.fromEntries(ids.map((id, i) => [id, { x: +((i + 1) / (n + 1)).toFixed(4), y: vertical ? 0.3 : 0.45 }])), hgt = vertical ? Math.min(0.3, 0.75 / n) : Math.min(0.5, 1.4 / n);
  const F = (t) => Math.round(t * fps), total = F(dur), spans = speakerSpans(segs, dur);
  const clips = []; for (const s of spans) { const a = F(s.t0), b = Math.min(total, F(s.t1)); if (b <= a) continue; if (clips.length && b - a < 6) { clips.at(-1).to = b; continue; } clips.push({ from: a, to: b, speaker: s.speaker }); }
  if (!clips.length || clips[0].from > 0) clips.unshift({ from: 0, to: clips[0]?.from ?? total, speaker: null }); if (clips.at(-1).to < total) clips.at(-1).to = total;
  const anyRig = Object.keys(rig).length, dims = { width: W, height: H }, feet = vertical ? 0.52 : 0.76, rigH = vertical ? Math.min(0.3, 0.8 / n) : Math.min(0.56, 1.3 / n);
  const speaker = (id, active) => {
    if (!rig[id]) return [{ type: "image", asset: id.slice(0, 12), fit: "contain", x: pos[id].x, y: pos[id].y, scale: +(hgt * (id === active ? 1.08 : 0.94)).toFixed(4), opacity: id === active || !active ? 1 : 0.38, drive: id === active ? "level" : "none", smoothing: "smooth" }];
    const plateLayer = (on) => ({ type: "image", asset: `${id.slice(0, 10)}-name`, fit: "contain", x: pos[id].x, y: +(feet + (vertical ? 0.025 : 0.035)).toFixed(4), scale: vertical ? 0.07 : 0.15, opacity: on || !active ? 1 : 0.45, drive: "none", smoothing: "smooth" });
    if (rig[id].rigPart) { const on = id === active; return [partLayer(rig[id].pk, rig[id].rigPart, { x: pos[id].x, y: feet, height: rigH, dims, pose: on ? "talk" : "idle", drive: on ? "amplitude" : "none" }), plateLayer(on)]; }
    const r = rig[id], at = { x: pos[id].x, y: +(feet - (r.feet - r.pk.parts[r.base].anchor[1]) * rigH).toFixed(4), height: rigH, dims }, on = id === active;   // feet on the floor line   // one amplitude channel: only the speaker's mouth layer is in the clip
    return [partLayer(r.pk, r.base, { ...at, play: on, frame: 0 }), ...(on && r.talk ? [{ ...partLayer(r.pk, r.talk, { ...at, play: true }), opacity: 0, bind: { opacity: { from: "amplitude", in: [0.12, 0.15], out: [0, 1] } } }] : []),   // a narrow band: the mouth snaps open and shut instead of ghosting
      { type: "image", asset: `${id.slice(0, 10)}-name`, fit: "contain", x: pos[id].x, y: +(feet + (vertical ? 0.025 : 0.035)).toFixed(4), scale: vertical ? 0.07 : 0.15, opacity: on || !active ? 1 : 0.45, drive: "none", smoothing: "smooth" }];
  };
  const layersFor = (active) => [
    { type: "image", asset: "bg", fit: "cover", drive: "none", smoothing: "smooth" },
    ...ids.flatMap((id) => speaker(id, active)),
    { type: "bars", heightFrac: anyRig ? 0.07 : vertical ? 0.1 : 0.14, tone2: "alternate" },
    { type: "caption", case: "asis", box: anyRig ? "solid" : "none", position: "bottom", maxLines: vertical ? 3 : 2, margin: anyRig ? (vertical ? 6 : 1.2) : vertical ? 5 : 3.2 },
  ];
  const segments = []; for (let i = 0; i < clips.length; i += 60) { const part = clips.slice(i, i + 60), spec = { background: "black", accent: "#f0c040", assets, sequence: part.map((c) => ({ from: c.from, to: c.to, layers: layersFor(c.speaker) })) }, f = `specs/part-${String(segments.length + 1).padStart(2, "0")}.json`; writeJson(path.join(out, f), spec); segments.push({ spec: f, from: part[0].from, to: part.at(-1).to }); }
  writeJson(path.join(out, "project.json"), { song: path.relative(out, song), timing: "timing.json", track: "track.asft", assets: "art", direction: "direction.md", width: W, height: H, seed: 7, creative: true, segments });
  fs.writeFileSync(path.join(out, "captions.srt"), captions(segs)); fs.writeFileSync(path.join(out, "captions.vtt"), captions(segs, true));
  fs.writeFileSync(path.join(out, "chapters.txt"), sections.length ? sections.map((s) => `${hms(s.start)} ${s.label}`).join("\n") + "\n" : "(no chapters: add # Title lines to the dialogue script)\n");
  return { seconds: +dur.toFixed(2), clips: clips.length, segments: segments.length, speakers: ids, format, chapters: sections.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), bool = ["--names"], pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && !bool.includes(rest[i - 1]))), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : bool.includes(`--${n}`) ? true : rest[i + 1]; };
  const all = (n) => rest.flatMap((a, i) => (a === `--${n}` ? [rest[i + 1]] : [])), die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "import" && pos.length === 2) { const a = flag("audio"); if (!a) die("--audio <episode.wav> is required (the duration and the clip cuts come from it)", 2); const d = importTranscript(fs.readFileSync(pos[0], "utf8"), probe(a)); writeJson(pos[1], d); console.log(`${pos[1]}: ${d.segments.length} lines, speakers ${Object.values(d.speakers).map((s) => s.name).join(", ")}`); }
    else if (cmd === "moments" && pos.length === 1) { const d = JSON.parse(fs.readFileSync(pos[0], "utf8")); for (const m of moments(d, { min: Number(flag("min", 20)), max: Number(flag("max", 45)) })) console.log(`--from ${m.from} --to ${m.to}   ${m.seconds}s  score ${m.score}  ${m.lines} lines  "${m.first}..."`); }
    else if (cmd === "build" && pos.length === 3) { const d = JSON.parse(fs.readFileSync(pos[0], "utf8")), portraits = Object.fromEntries(all("portrait").map((p) => { const [k, ...v] = p.split("="); return [k, path.resolve(v.join("="))]; }));
      const rigs = Object.fromEntries(all("rig").map((p) => { const [k, ...v] = p.split("="); return [k, path.resolve(v.join("="))]; }));
      const r = await build(d, pos[1], pos[2], { title: flag("title"), show: flag("show", ""), format: flag("format", "16:9"), from: flag("from") !== undefined ? Number(flag("from")) : undefined, to: flag("to") !== undefined ? Number(flag("to")) : undefined, portraits, rigs, page: flag("page") ? path.resolve(flag("page")) : undefined, names: flag("names", false), fps: Number(flag("fps", 30)) });
      console.log(JSON.stringify(r)); console.log(`next: write ${pos[2]}/direction.md (the user's answer), then render.mjs ${pos[2]}/project.json out.mp4 (--draft to preview)`); }
    else die("usage:\n  podcast.mjs import <transcript.vtt|srt> <dialogue.json> --audio <episode.wav>\n  podcast.mjs moments <dialogue.json> [--min 20] [--max 45]\n  podcast.mjs build <dialogue.json> <episode.wav> <out-dir> [--title T] [--show S] [--format 16:9|9:16] [--from s --to s] [--portrait id=img.png ...] [--names]", 2);
  } catch (e) { die(e.message); }
}
