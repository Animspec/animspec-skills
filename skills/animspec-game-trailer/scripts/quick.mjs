#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// quick.mjs: quick mode (issue #109). A one-line brief becomes a DRAFT MP4 in minutes, with no approval stops.
//
//   quick.mjs <music-video|documentary|slides|podcast> "<one-line brief>" <out-dir> [--quick]
//             [--format 16:9|9:16] [--seconds N] [--music chip|none] [--mascot auto|yes|no] [--voice af_heart]
//             [--kokoro <python>]
//
// Quick mode is for drafts only. It writes a default direction (direction.default.md, which quotes nobody), uses the
// default Kokoro voice for speech and no music or the built-in chip synth, builds the project with the skill's own
// builders, renders it as a draft through render.mjs (so the flash check always runs), labels the picture DRAFT, writes
// a contact sheet, and marks the manifest "quick": true, "draft": true. The project gets no "direction", "storyboard"
// or "bible", so a final render of it is refused by render.mjs until direction.md and an approved storyboard exist.
// A quick draft is never a final: to direct it properly, follow the skill's normal path (or animspec-director).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { encodeSignalTrack } from "animspec";
import { bed, wav } from "./chip.mjs";
import { checkFlash } from "./check-flash.mjs";
import { parseScript as parseDialogue, scriptToPlan, layout } from "./dialogue.mjs";
import { mixPlan, finish, readPlan } from "./audio.mjs";
import { ffmpegSync, ffprobeSync } from "./ff.mjs";
import { checkTiming, decodePcm, die, readJson, sha256, writeJson } from "./lib.mjs";
import { build as buildPodcast } from "./podcast.mjs";
import { buildFrames } from "./track.mjs";
import { checkRig, useRig } from "./rigfile.mjs";
import { renderProject } from "./render.mjs";
import { buildDeck } from "./slides.mjs";
import { KNOWN } from "./story.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), FPS = 30;
export const QUICK_SKILLS = ["music-video", "documentary", "slides", "podcast"];
export const DEFAULT_VOICE = "af_heart";
export const OFFER = "Here's a quick draft; want to direct it properly?";

// Pip, quick mode's original mascot: a rig file (animspec 1.1.0) that animspec draws itself. Kept in the script so every
// skill's synced scripts/ folder carries it.
export const MASCOT = {"format":1,"box":[200,260],"ink":"ink","line":4,"colours":{"ink":{"hex":"#1d2433","role":"fg"},"shell":{"hex":"#f2b134","role":"accent"},"belly":{"hex":"#fbe7b2","role":"fg2"},"eyewhite":{"hex":"#ffffff","role":"bg"},"cheek":{"hex":"#e8705a","role":"accent"},"foot":{"hex":"#3f6fb5","role":"fg"}},"bones":[{"name":"root","pivot":[100,258]},{"name":"body","parent":"root","pivot":[100,200],"control":"lean","stretch":true},{"name":"head","parent":"body","pivot":[100,120],"control":"head"},{"name":"tuft","parent":"head","pivot":[100,40],"sway":{"deg":10,"period":2.2,"phase":0}},{"name":"armR","parent":"body","pivot":[150,150],"control":"armR"},{"name":"foreR","parent":"armR","pivot":[166,178],"control":"foreR"},{"name":"handR","parent":"foreR","pivot":[174,200],"control":"handR"},{"name":"armL","parent":"body","pivot":[50,150],"control":"armL"},{"name":"foreL","parent":"armL","pivot":[34,178],"control":"foreL"},{"name":"handL","parent":"foreL","pivot":[26,200],"control":"handL"},{"name":"legR","parent":"root","pivot":[122,226],"control":"legR"},{"name":"legL","parent":"root","pivot":[78,226],"control":"legL"}],"parts":[{"bone":"legR","d":"M112 222 L132 222 L134 246 L110 246 Z","fill":"foot","z":0},{"bone":"legR","d":"M104 256 Q122 240 142 256 Z","fill":"foot","z":0},{"bone":"legL","d":"M68 222 L88 222 L90 246 L66 246 Z","fill":"foot","z":0},{"bone":"legL","d":"M58 256 Q78 240 96 256 Z","fill":"foot","z":0},{"bone":"body","d":"M46 180 a54 58 0 1 0 108 0 a54 58 0 1 0 -108 0 Z","fill":"shell","group":"body","z":1},{"bone":"body","d":"M68 192 a32 36 0 1 0 64 0 a32 36 0 1 0 -64 0 Z","fill":"belly","line":0,"z":2},{"bone":"body","d":"M90 176 L110 176 L110 206 L90 206 Z M96 182 L104 182 L104 200 L96 200 Z","fill":"shell","line":2,"z":3},{"bone":"head","d":"M44 92 a56 50 0 1 0 112 0 a56 50 0 1 0 -112 0 Z","fill":"shell","group":"body","z":4},{"bone":"tuft","d":"M100 44 Q86 22 104 8 Q100 26 116 30 Q106 34 100 44 Z","fill":"shell","z":3},{"bone":"head","d":"M62 88 a14 16 0 1 0 28 0 a14 16 0 1 0 -28 0 Z M110 88 a14 16 0 1 0 28 0 a14 16 0 1 0 -28 0 Z","fill":"eyewhite","slot":"eyes","state":"open","z":5},{"bone":"head","d":"M72 90 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0 Z M120 90 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0 Z","fill":"ink","line":0,"slot":"eyes","state":"open","z":6},{"bone":"head","d":"M62 90 Q76 100 90 90 M110 90 Q124 100 138 90","slot":"eyes","state":"closed","z":6},{"bone":"head","d":"M56 108 a8 5 0 1 0 16 0 a8 5 0 1 0 -16 0 Z M128 108 a8 5 0 1 0 16 0 a8 5 0 1 0 -16 0 Z","fill":"cheek","line":0,"z":6},{"bone":"head","d":"M88 112 Q100 122 112 112","slot":"mouth","state":"closed","z":7},{"bone":"head","d":"M90 110 a10 9 0 1 0 20 0 a10 9 0 1 0 -20 0 Z","fill":"ink","line":0,"slot":"mouth","state":"open","z":7},{"bone":"head","d":"M86 108 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 Z","fill":"ink","line":0,"slot":"mouth","state":"wide","z":7},{"bone":"armR","d":"M146 146 Q166 150 170 176 L158 180 Q150 162 144 154 Z","fill":"shell","group":"armR","z":8},{"bone":"foreR","d":"M158 176 Q174 182 178 200 L166 204 Q160 190 156 182 Z","fill":"shell","group":"armR","z":8},{"bone":"handR","d":"M164 198 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z","fill":"belly","group":"armR","z":9},{"bone":"armL","d":"M54 146 Q34 150 30 176 L42 180 Q50 162 56 154 Z","fill":"shell","group":"armL","z":8},{"bone":"foreL","d":"M42 176 Q26 182 22 200 L34 204 Q40 190 44 182 Z","fill":"shell","group":"armL","z":8},{"bone":"handL","d":"M12 198 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z","fill":"belly","group":"armL","z":9}]};

/** Reads the one line: length ("15-second", "30 s"), format ("9:16", "vertical"), a mascot, and the topic. */
export function parseBrief(brief) {
  const text = String(brief ?? "").trim().replace(/\s+/g, " ");
  if (!text) throw new Error("quick mode needs a one-line brief");
  const secs = /\b(\d{1,3})\s*-?\s*(?:seconds?|secs?|s)\b/i.exec(text), mins = /\b(\d{1,2})\s*-?\s*(?:minutes?|mins?)\b/i.exec(text);
  const seconds = secs ? Number(secs[1]) : mins ? Number(mins[1]) * 60 : undefined;
  const format = /\b9\s*[:x]\s*16\b|\bvertical\b|\bportrait\b|\bshorts?\b/i.test(text) ? "9:16" : /\b16\s*[:x]\s*9\b|\bhorizontal\b|\blandscape\b/i.test(text) ? "16:9" : undefined;
  const mascot = /\b(mascot|character|presenter|host)\b/i.test(text);
  let topic = text
    .replace(/^(please\s+)?(make|create|build|do)\s+(me\s+)?/i, "")
    .replace(/^(a|an|the)\s+/i, "")
    .replace(/\b\d{1,3}\s*-?\s*(seconds?|secs?|s|minutes?|mins?)\b/ig, "")
    .replace(/\b(9\s*[:x]\s*16|16\s*[:x]\s*9|vertical|horizontal|portrait|landscape)\b/ig, "")
    .replace(/\b(clip|video|short|film|explainer)\b/ig, "")
    .replace(/^\s*(explaining|about|on|of|showing|that explains|which explains)\s+/i, "")
    .replace(/,?\s*with\s+(an?|the)\s+[^,]*\b(mascot|character|presenter|host)\b.*$/i, "")
    .replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "");
  if (!topic) topic = text;
  const known = KNOWN.exec(text);
  if (known) throw new Error(`the brief names an existing character or studio (${known[0]}): quick mode makes original characters only`);
  return { brief: text, seconds: seconds && seconds >= 5 && seconds <= 180 ? seconds : undefined, format, mascot, topic };
}

const SMALL = new Set(["a", "an", "the", "is", "of", "to", "in", "on", "and", "or", "for", "it"]);
const titleCase = (s) => s.replace(/\b\w[\w]*/g, (w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)));
/** A short title from the topic: "what a JSON spec is" -> "What a JSON Spec Is". */
export const titleOf = (topic) => titleCase(topic.trim()).slice(0, 60) || "Quick Draft";
/** Split into lines of at most max characters, at most n lines. */
export function wrap(text, max, n = 3) {
  const lines = []; let cur = "";
  for (const w of text.split(" ")) { if (cur && (cur + " " + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; }
  if (cur) lines.push(cur);
  return lines.slice(0, n);
}

/** The default direction: a draft's starting point, not an agreement. It quotes nobody, so it can never pass the final gate. */
export function defaultDirection({ skill, brief, topic, format, seconds, voice, music, mascot }) {
  return `# Default direction (quick mode draft)

This is a default the kit picked for a QUICK DRAFT, not a direction agreed with the user. It is not direction.md and it
approves nothing. A final render needs direction.md with the user's own words and an approved storyboard.

## The brief

${brief}

## Defaults used

- skill: animspec-${skill}
- topic: ${topic}
- format: ${format}
- target length: ${seconds ? `${seconds} s` : "as long as the narration"}
- voice: ${skill === "music-video" ? "none (a music video draft is cut to its music)" : `Kokoro ${voice} (synthetic), the default`}
- music: ${music === "chip" ? "the built-in chip-synth bed (licence-free)" : "none"}
- mascot: ${mascot ? "Pip, an original rig-file mascot drawn by animspec" : "none"}
- look: a default from the kit (dark ground, one warm accent); no style was chosen with the user

## Next step

${OFFER} The normal path starts with direction.md in the user's own words, then the storyboard for approval.
`;
}

function findKokoro(explicit) {
  const cands = [explicit, process.env.KOKORO_PYTHON, path.resolve("kokoro-env/bin/python"), path.resolve("../kokoro-env/bin/python")].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c) && spawnSync(c, ["-c", "import kokoro, soundfile"]).status === 0) return c;
  if (spawnSync("python3", ["-c", "import kokoro, soundfile"]).status === 0) return "python3";
  return undefined;
}
function kokoroScript() {
  const up = []; for (let d = HERE, i = 0; i < 6; i++, d = path.dirname(d)) up.push(path.join(d, "skills", "animspec-audio", "providers", "kokoro_say.py"), path.join(d, "repo", "skills", "animspec-audio", "providers", "kokoro_say.py"), path.join(d, "animspec-audio", "providers", "kokoro_say.py"));
  const c = [process.env.KOKORO_SAY,path.join(HERE, "..", "providers", "kokoro_say.py"), path.resolve("providers/kokoro_say.py"), path.join(HERE, "..", "..", "animspec-audio", "providers", "kokoro_say.py"), ...up].find((f) => fs.existsSync(f));
  if (!c) throw new Error("kokoro_say.py not found (animspec-audio providers)");
  return c;
}

/** Voice a dialogue script with Kokoro, lay it out and mix it: { dialogue, wav, segments }. */
function voiceDialogue(dir, script, { kokoro }) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "dialogue.txt"), script);
  const planFile = path.join(dir, "audio-plan.json");
  fs.writeFileSync(planFile, JSON.stringify(scriptToPlan(parseDialogue(script)), null, 1));
  const py = findKokoro(kokoro);
  if (!py) throw new Error("Kokoro isn't installed: quick mode voices speech with Kokoro only and never falls back to a system voice. Pass --kokoro <python> or set KOKORO_PYTHON to a Python that has kokoro (animspec-audio references/voice.md)");
  const r = spawnSync(py, [kokoroScript(), "--plan", planFile], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`Kokoro failed: ${(r.stderr || r.stdout || "").trim().split("\n").slice(-3).join(" ")}`);
  const p = readPlan(planFile), laid = layout(p); delete p.dir;
  fs.writeFileSync(planFile, JSON.stringify(p, null, 1));
  const dialogue = { title: p.title, duration: laid.duration, speakers: p.speakers, segments: laid.segments };
  writeJson(path.join(dir, "dialogue.json"), dialogue);
  const mix = path.join(dir, "mix.wav"), out = path.join(dir, "voice.wav");
  mixPlan(readPlan(planFile), mix); finish(mix, out, { tp: -1.5 });
  return { dialogue, wav: out, segments: laid.segments };
}

const probeDur = (f) => Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).trim());
/** Pad audio with silence to at least `seconds`. */
function padTo(file, seconds) {
  if (!seconds || probeDur(file) >= seconds) return;
  const tmp = file.replace(/\.wav$/, ".pad.wav");
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", file, "-af", `apad=whole_dur=${seconds}`, "-t", String(seconds), tmp]);
  fs.renameSync(tmp, file);
}

/** Beats [{ text, line, pose }] -> clips over [0, frames), cut just before each beat's narration line. */
function beatsToClips(beats, lines, frames, layersFor) {
  const F = (t) => Math.max(0, Math.min(frames, Math.round(t * FPS))), edges = [0];
  beats.forEach((b, i) => { if (!i) return; const l = lines[b.line ?? i]; edges.push(l ? F(Math.max(0, l.t0 - 0.15)) : F((frames / FPS) * i / beats.length)); });
  edges.push(frames);
  for (let i = 1; i < edges.length; i++) if (edges[i] <= edges[i - 1]) edges[i] = Math.min(frames, edges[i - 1] + 1);
  const clips = [];
  beats.forEach((b, i) => { if (edges[i + 1] > edges[i]) clips.push({ from: edges[i], to: edges[i + 1], ...(clips.length ? { transition: { type: "fade", frames: 8 } } : {}), layers: layersFor(b, clips.length, edges[i + 1] - edges[i]) }); });
  return clips;
}

const ROLES = { accent: "#f2b134", roles: { fg2: "#fbe7b2" } };

/** A render project from timed audio and beats (documentary and music-video drafts). */
function buildBeats(dir, { audio, timing, beats, lines, width, height, mascot, skill }) {
  fs.mkdirSync(path.join(dir, "specs"), { recursive: true });
  const duration = probeDur(audio), frames = Math.round(duration * FPS), vertical = height > width;
  timing.audioSha256 = sha256(audio); timing.duration = duration;
  if (timing.sections?.length) timing.sections.at(-1).end = duration;
  checkTiming(timing); writeJson(path.join(dir, "timing.json"), timing);
  const enc = encodeSignalTrack({ fps: FPS, frames: buildFrames(decodePcm(audio), timing, FPS) }); fs.writeFileSync(path.join(dir, "track.asft"), enc.data); if (enc.sidecar) fs.writeFileSync(path.join(dir, "track.asft.ndjson"), enc.sidecar);
  let assets;
  if (mascot) {
    const rigFile = path.join(dir, "pip.json"); fs.writeFileSync(rigFile, JSON.stringify(MASCOT, null, 1));
    assets = useRig(rigFile, "pip", path.join(dir, "assets"));   // rig-file character (animspec 1.1.0), declared and copied by the kit
  }
  const char = (pose) => mascot ? [{ type: "rig", rigAsset: "pip", x: vertical ? 0.5 : 0.76, y: vertical ? 0.82 : 0.92, scale: vertical ? 0.34 : 0.55, pose, drive: "amplitude" }] : [];
  const tx = mascot && !vertical ? 0.37 : 0.5, mw = mascot && !vertical ? 0.64 : 0.84;
  const layersFor = (b, i) => {
    const L = [skill === "music-video" && i % 2 ? { type: "orbits", x: 0.5, y: 0.5 } : { type: "dots" }];
    if (b.kind === "title" || b.kind === "end") {
      L.push({ type: "chapter-card", kicker: "QUICK DRAFT", title: b.text, subtitle: b.sub ?? "", fadeFrames: 10, holdFrames: 0, titleSize: vertical ? 80 : 92, kickerSize: 30, subtitleSize: 38 });
      if (b.kind === "end") L.push(...char("wave").map((c) => ({ ...c, y: vertical ? 0.97 : 0.99, scale: vertical ? 0.26 : 0.36 })));
    } else {
      L.push({ type: "type-reveal", text: b.text, mode: b.lines ? "line" : "word", fit: b.lines ? "wrap" : "shrink", framesPerUnit: b.lines ? 10 : 4, fontSize: vertical ? 64 : 60, x: tx, y: mascot && vertical ? 0.3 : 0.45, align: "center", maxWidth: mw });
      L.push(...char(b.pose ?? "talk"));
      if (skill === "documentary") L.push({ type: "caption", case: "asis", box: "solid", position: "bottom", maxLines: vertical ? 3 : 2, margin: vertical && mascot ? 0.4 : 1 });
    }
    return L;
  };
  const clips = beatsToClips(beats, lines, frames, layersFor), segments = [];
  for (let i = 0; i < clips.length; i += 60) {
    const part = clips.slice(i, i + 60), f = `specs/part-${String(segments.length + 1).padStart(2, "0")}.json`;
    writeJson(path.join(dir, f), { background: "black", accent: ROLES.accent, creative: true, roles: ROLES.roles, ...(assets ? { assets } : {}), sequence: part });
    segments.push({ spec: f, from: part[0].from, to: part.at(-1).to });
  }
  writeJson(path.join(dir, "project.json"), { song: path.relative(dir, audio), timing: "timing.json", track: "track.asft", ...(assets ? { assets: "assets" } : {}), width, height, seed: 7, creative: true, quick: true, segments });
  return path.join(dir, "project.json");
}

/** Narration lines for a draft: plain framing of the brief, no invented facts or numbers. */
export function explainerLines(topic) {
  const t = topic.replace(/[?.!]+$/, ""), core = t.replace(/^(what|how|why)\s+/i, "");
  return [
    `Today's quick draft: ${t}.`,
    `Let's start with the basics.`,
    `Here is the main idea, in one line.`,
    `And here is why it matters.`,
    `That's the quick draft. Direct it properly to make it yours.`,
  ];
}

async function documentary(dir, b, o) {
  const lines = explainerLines(b.topic), t = titleOf(b.topic);
  fs.writeFileSync(path.join(dir, "script.md"), `title: ${t}\n\n# ${t}\n\n${lines.join(" ")}\n\n<!-- quick draft: nothing here is sourced; a final needs every claim sourced (script.mjs check) -->\n`);
  const script = [`title: ${t}`, `speaker narrator: kokoro ${o.voice} 1.0 name "Narrator"`, "---", ...lines.map((l) => `NARRATOR: ${l}`)].join("\n") + "\n";
  const v = voiceDialogue(path.join(dir, "audio"), script, o);
  const audio = v.wav; padTo(audio, b.seconds);
  const dur = probeDur(audio), segs = v.segments, vertical = b.format === "9:16";
  const timing = { source: "dialogue", audioSha256: "", duration: dur, beats: [], sections: [{ start: 0, end: dur, label: t, energy: 1 }], words: segs.map((g) => ({ t0: g.t0, t1: g.t1, text: g.text, line: true, speaker: g.speaker })), warnings: [`quick draft: Kokoro ${o.voice} (synthetic)`] };
  const short = b.topic.replace(/[?.!]+$/, "");
  const beats = [
    { kind: "title", text: t, sub: "a quick draft" },
    { text: wrap(titleCase(short), vertical ? 16 : 22, 3).join("\\n"), lines: true, pose: "present", line: 1 },
    { text: "The main idea", pose: "point", line: 2 },
    { text: "Why it matters", pose: "talk", line: 3 },
    { kind: "end", text: "Quick draft", sub: "Want to direct it properly?", line: 4 },
  ];
  return buildBeats(path.join(dir, "build"), { audio, timing, beats, lines: segs, width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080, mascot: o.mascot, skill: "documentary" });
}

async function musicVideo(dir, b, o) {
  const seconds = b.seconds ?? 20, audio = path.join(dir, "song.wav"), bpm = 110, vertical = b.format === "9:16", t = titleOf(b.topic);
  if (o.music === "chip") fs.writeFileSync(audio, wav(bed({ bpm, bars: Math.ceil((seconds * bpm) / 240), mood: "bright", seed: 7 })));
  else ffmpegSync(["-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(seconds), audio]);
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", audio, "-t", String(seconds), "-af", `afade=t=out:st=${Math.max(0, seconds - 1.5)}:d=1.5`, audio + ".cut.wav"]); fs.renameSync(audio + ".cut.wav", audio);
  const beat = 60 / bpm;
  const timing = { source: "quick", audioSha256: "", duration: seconds, beats: o.music === "chip" ? Array.from({ length: Math.ceil(seconds / beat) }, (_, i) => ({ t: +(i * beat).toFixed(3) })).filter((x) => x.t <= seconds) : [], sections: [{ start: 0, end: seconds, label: t, energy: 1 }], words: [], warnings: ["quick draft"] };
  const parts = [
    { kind: "title", text: t, sub: o.music === "chip" ? "chip-synth bed" : "" },
    { text: wrap(t, vertical ? 14 : 22, 3).join("\\n"), lines: true, pose: "cheer" },
    { text: "Feel the beat", pose: "wave" },
    { kind: "end", text: "Quick draft", sub: "Want to direct it properly?" },
  ];
  const lines = parts.map((_, i) => ({ t0: (seconds * i) / parts.length }));
  return buildBeats(path.join(dir, "build"), { audio, timing, beats: parts, lines, width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080, mascot: o.mascot, skill: "music-video" });
}

/** A 9:16 deck draws its title card at the 16:9 size, so a long title runs off both edges: shrink it to fit, and keep
 *  captions inside the frame. Only the quick draft's own specs are touched. */
function fitVerticalSlides(build, title) {
  for (const f of fs.readdirSync(path.join(build, "specs"))) {
    const file = path.join(build, "specs", f), spec = readJson(file);
    for (const c of spec.sequence ?? []) for (const l of c.layers ?? []) {
      if (l.type === "chapter-card" && l.title) l.titleSize = Math.max(40, Math.min(l.titleSize ?? 72, Math.floor(960 / (0.56 * l.title.length))));
      if (l.type === "caption") { l.captionWidth = 0.84; l.maxLines = 3; }
    }
    writeJson(file, spec);
  }
  void title;
}

async function slides(dir, b, o) {
  const t = titleOf(b.topic), short = b.topic.replace(/[?.!]+$/, ""), core = short.replace(/^(what|how|why)\s+/i, ""), per = Math.max(3, Math.round(((b.seconds ?? 20) - 3) / 3));
  const spoken = [`Today's quick draft: ${short}.`, "Let's start with the basics, and the main idea in one line.", "Here is why it matters, and what to try next.", "That's the quick draft."];
  const outline = [`title: ${t}`, `format: ${b.format}`, "background: black", "accent: #f2b134", `voice: kokoro ${o.voice} 1.0`, "captions: true", "",
    `# ${t}`, "> A quick draft", `notes: ${spoken[0]}`, "",
    "## The basics", "- What it means", "- The main idea in one line", `seconds: ${per}`, `notes: ${spoken[1]}`, "",
    "## Why it matters", "- Where you would use it", "- What to try next", `seconds: ${per}`, `notes: ${spoken[2]}`, "",
    "## Quick draft", "- Want to direct it properly?", `seconds: ${Math.max(3, Math.round(per * 0.8))}`, `notes: ${spoken[3]}`, ""].join("\n");
  fs.writeFileSync(path.join(dir, "outline.md"), outline);
  const v = voiceDialogue(path.join(dir, "audio"), [`speaker narrator: kokoro ${o.voice} 1.0 name "Narrator"`, "---", ...spoken.map((l) => `NARRATOR: ${l}`)].join("\n") + "\n", o);
  if (v.segments.length !== 4) throw new Error(`slides: expected 4 narration lines, got ${v.segments.length}`);
  const build = path.join(dir, "build");
  await buildDeck(path.join(dir, "outline.md"), build, { audio: v.wav, dialogue: path.join(dir, "audio", "dialogue.json") });
  if (b.format === "9:16") fitVerticalSlides(build, t);
  return path.join(build, "project.json");
}

async function podcast(dir, b, o) {
  const short = b.topic.replace(/[?.!]+$/, ""), t = titleOf(b.topic);
  const script = [`title: ${t}`, `speaker pip: kokoro ${o.voice} 1.0 pan -0.25 name "Pip"`, `speaker moss: kokoro am_michael 0.95 pan 0.25 name "Moss"`, "---",
    `PIP: Welcome to a quick draft about ${short}.`, `MOSS: So, where do we start?`, `PIP: With the basics, and the main idea in one line.`, `MOSS: And why does it matter?`, `PIP: That's what the full version would dig into. Want to direct it properly?`, ""].join("\n");
  const v = voiceDialogue(path.join(dir, "audio"), script, o);
  const out = path.join(dir, "build");
  await buildPodcast(v.dialogue, v.wav, out, { title: t, show: "Quick draft", format: b.format });
  return path.join(out, "project.json");
}

/** Burn a QUICK DRAFT label into every frame (drafts are clearly labelled as drafts). */
function stampDraft(file) {
  const font = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/Library/Fonts/Arial Bold.ttf"].find((f) => fs.existsSync(f));
  const tmp = file.replace(/\.mp4$/, ".stamp.mp4");
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", file, "-vf", `drawtext=${font ? `fontfile=${font}:` : ""}text='QUICK DRAFT':fontcolor=white:fontsize=h/30:box=1:boxcolor=black@0.55:boxborderw=8:x=w-tw-w*0.03:y=h*0.025`, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-c:a", "copy", "-movflags", "+faststart", tmp]);
  fs.renameSync(tmp, file);
}

async function contactSheet(video, out, n = 12) {
  const dur = probeDur(video);
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", video, "-vf", `fps=${n}/${dur},scale=360:-2,tile=4x3`, "-frames:v", "1", out]);
}

export async function quick(skill, brief, outDir, opts = {}) {
  const t0 = Date.now(), steps = [];
  skill = String(skill ?? "").replace(/^animspec-/, "");
  if (!QUICK_SKILLS.includes(skill)) throw new Error(`quick mode is for ${QUICK_SKILLS.join(", ")}; not "${skill}"`);
  const b = parseBrief(brief);
  b.format = opts.format ?? b.format ?? (skill === "music-video" ? "9:16" : "16:9");
  if (!["16:9", "9:16"].includes(b.format)) throw new Error("--format must be 16:9 or 9:16");
  if (opts.seconds) b.seconds = Number(opts.seconds);
  const music = opts.music ?? (skill === "music-video" ? "chip" : "none");
  if (!["chip", "none"].includes(music)) throw new Error("--music must be chip or none in quick mode (other music needs the user's choice and a rights check)");
  const mascot = opts.mascot === "yes" || (opts.mascot !== "no" && (b.mascot || skill === "music-video") && skill !== "podcast" && skill !== "slides");
  if (mascot) { const tmp = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "quick-rig-")), "pip.json"); fs.writeFileSync(tmp, JSON.stringify(MASCOT)); const c = checkRig(tmp); fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); if (!c.ok) throw new Error(`quick mascot rig: ${c.problems.join("; ")}`); }
  const o = { voice: opts.voice ?? DEFAULT_VOICE, music, mascot, kokoro: opts.kokoro };
  const dir = path.resolve(outDir);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new Error(`${outDir} isn't empty: quick mode writes a new folder`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "brief.txt"), b.brief + "\n");
  fs.writeFileSync(path.join(dir, "direction.default.md"), defaultDirection({ skill, ...b, voice: o.voice, music, mascot }));
  const mark = (s) => steps.push({ step: s, at: +((Date.now() - t0) / 1000).toFixed(1) });
  const project = await ({ documentary, "music-video": musicVideo, slides, podcast })[skill](dir, b, o);
  mark("built");
  const pj = readJson(project); pj.quick = true; for (const k of ["direction", "storyboard", "bible"]) delete pj[k]; writeJson(project, pj);
  const draft = path.join(dir, "draft.mp4");
  let m = await renderProject(project, draft, { draft: true });   // a draft render: flash-checked like every render
  mark("rendered");
  if (m.delivered) {
    stampDraft(draft);
    const flash = await checkFlash(draft);   // the labelled file is screened again
    m = { ...m, flash, delivered: flash.pass, videoSha256: sha256(draft) };
    if (!flash.pass) fs.renameSync(draft, draft.replace(/\.mp4$/, ".unchecked.mp4"));
  }
  const manifestFile = `${draft}.manifest.json`;
  if (fs.existsSync(manifestFile)) {
    const man = readJson(manifestFile);
    Object.assign(man, { quick: true, draft: true, label: "QUICK DRAFT: not a final; a final needs direction.md in the user's words and an approved storyboard", skill: `animspec-${skill}`, brief: b.brief,
      voice: skill === "music-video" ? "none" : `Kokoro ${o.voice} (synthetic)${skill === "podcast" ? " and Kokoro am_michael (synthetic)" : ""}`, music: music === "chip" ? "built-in chip synth" : "none", flash: m.flash, delivered: m.delivered, videoSha256: m.videoSha256,
      textCheck: "not run: the kit has no text check yet (issue #108)" });
    writeJson(manifestFile, man);
  }
  if (m.delivered) await contactSheet(draft, path.join(dir, "contact-sheet.png"));
  mark("checked");
  const result = { ok: m.delivered, draft: m.delivered ? draft : draft.replace(/\.mp4$/, ".unchecked.mp4"), contactSheet: m.delivered ? path.join(dir, "contact-sheet.png") : undefined, flash: m.flash, seconds: +((Date.now() - t0) / 1000).toFixed(1), steps, project: path.relative(dir, project), offer: OFFER };
  writeJson(path.join(dir, "quick.json"), { quick: true, skill: `animspec-${skill}`, brief: b.brief, format: b.format, ...result });
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2), bool = new Set(["--quick"]), pos = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1]?.startsWith("--") && !bool.has(args[i - 1])));
  const flag = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; };
  const [skill, brief, out] = pos;
  if (!skill || !brief || !out) die('usage: quick.mjs <music-video|documentary|slides|podcast> "<one-line brief>" <out-dir> [--quick] [--format 16:9|9:16] [--seconds N] [--music chip|none] [--mascot auto|yes|no] [--voice af_heart] [--kokoro <python>]', 2);
  try {
    const r = await quick(skill, brief, out, { format: flag("format"), seconds: flag("seconds"), music: flag("music"), mascot: flag("mascot"), voice: flag("voice"), kokoro: flag("kokoro") });
    console.log(JSON.stringify(r, null, 1));
    if (!r.ok) { console.error("flash check failed: the draft is not deliverable."); process.exitCode = 3; }
    else console.log(`\n${OFFER}`);
  } catch (e) { die(e.message); }
}
