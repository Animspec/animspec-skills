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
import { writePack } from "./pack.mjs";
import { BOARD_METHODS } from "./preprod.mjs";
import { KNOWN } from "./story.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), FPS = 30;
export const QUICK_SKILLS = ["music-video", "documentary", "slides", "podcast"];
export const DEFAULT_VOICE = "af_heart";
export const OFFER = "Here's a quick draft; want to direct it properly?";

// Pip, quick mode's original mascot: a rig file (animspec 1.1.0) that animspec draws itself. Kept in the script so every
// skill's synced scripts/ folder carries it.
export const MOSS = {"format":1,"box":[200,280],"ink":"ink","line":4,"colours":{"ink":{"hex":"#1b2230","role":"fg"},"shell":{"hex":"#3f8f8a","role":"fg2"},"belly":{"hex":"#cfe6df","role":"bg"},"eyewhite":{"hex":"#f4f1e8","role":"bg"},"accent":{"hex":"#e2704a","role":"accent"},"foot":{"hex":"#2b4c6f","role":"fg"}},"bones":[{"name":"root","pivot":[100,278]},{"name":"body","parent":"root","pivot":[100,215],"control":"lean","stretch":true},{"name":"head","parent":"body","pivot":[100,125],"control":"head"},{"name":"antenna","parent":"head","pivot":[100,48],"sway":{"deg":12,"period":1.9,"phase":0}},{"name":"armR","parent":"body","pivot":[152,165],"control":"armR"},{"name":"foreR","parent":"armR","pivot":[168,192],"control":"foreR"},{"name":"handR","parent":"foreR","pivot":[176,214],"control":"handR"},{"name":"armL","parent":"body","pivot":[48,165],"control":"armL"},{"name":"foreL","parent":"armL","pivot":[32,192],"control":"foreL"},{"name":"handL","parent":"foreL","pivot":[24,214],"control":"handL"},{"name":"legR","parent":"root","pivot":[122,244],"control":"legR"},{"name":"legL","parent":"root","pivot":[78,244],"control":"legL"}],"parts":[{"bone":"legR","d":"M112 240 L132 240 L134 264 L110 264 Z","fill":"foot","z":0},{"bone":"legR","d":"M104 276 Q122 260 142 276 Z","fill":"foot","z":0},{"bone":"legL","d":"M68 240 L88 240 L90 264 L66 264 Z","fill":"foot","z":0},{"bone":"legL","d":"M58 276 Q78 260 96 276 Z","fill":"foot","z":0},{"bone":"body","d":"M48 160 L152 160 Q160 160 160 170 L160 232 Q160 246 146 246 L54 246 Q40 246 40 232 L40 170 Q40 160 48 160 Z","fill":"shell","group":"body","z":1},{"bone":"body","d":"M70 182 L130 182 L130 228 L70 228 Z","fill":"belly","line":2,"z":2},{"bone":"body","d":"M80 194 L94 205 L80 216 M120 194 L106 205 L120 216","line":3,"z":3},{"bone":"head","d":"M40 62 L160 62 Q170 62 170 74 L170 116 Q170 130 156 130 L44 130 Q30 130 30 116 L30 74 Q30 62 40 62 Z","fill":"shell","group":"body","z":4},{"bone":"antenna","d":"M98 50 L98 26","line":4,"z":3},{"bone":"antenna","d":"M88 20 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z","fill":"accent","z":3},{"bone":"head","d":"M50 84 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0 Z M120 84 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0 Z","fill":"eyewhite","slot":"eyes","state":"open","z":5},{"bone":"head","d":"M60 86 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z M130 86 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z","fill":"ink","line":0,"slot":"eyes","state":"open","z":6},{"bone":"head","d":"M50 86 L80 86 M120 86 L150 86","slot":"eyes","state":"closed","z":6},{"bone":"head","d":"M86 108 Q100 118 114 108","slot":"mouth","state":"closed","z":7},{"bone":"head","d":"M90 106 a10 8 0 1 0 20 0 a10 8 0 1 0 -20 0 Z","fill":"ink","line":0,"slot":"mouth","state":"open","z":7},{"bone":"head","d":"M86 104 a14 13 0 1 0 28 0 a14 13 0 1 0 -28 0 Z","fill":"ink","line":0,"slot":"mouth","state":"wide","z":7},{"bone":"armR","d":"M150 162 L166 166 L172 192 L158 196 Z","fill":"shell","group":"armR","z":8},{"bone":"foreR","d":"M158 192 L172 190 L180 212 L166 216 Z","fill":"shell","group":"armR","z":8},{"bone":"handR","d":"M164 212 L188 212 L188 230 L164 230 Z","fill":"accent","group":"armR","z":9},{"bone":"armL","d":"M50 162 L34 166 L28 192 L42 196 Z","fill":"shell","group":"armL","z":8},{"bone":"foreL","d":"M42 192 L28 190 L20 212 L34 216 Z","fill":"shell","group":"armL","z":8},{"bone":"handL","d":"M12 212 L36 212 L36 230 L12 230 Z","fill":"accent","group":"armL","z":9}]};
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

// ---------- the quick director plan (written by the agent running the skill; the kit has no LLM) ----------
export const PLAN_FORMAT = "animspec-quick-plan/1";
const POSES = ["idle", "talk", "point", "shrug", "cheer", "wave", "present", "reach"];
const KINDS = ["title", "point", "end"];

/** A plan skeleton for the agent to fill: the brief, the defaults read from it, and empty beats. */
export function planSkeleton(brief, skill) {
  const b = parseBrief(brief);
  skill = skill ? String(skill).replace(/^animspec-/, "") : /\b(podcast|conversation|interview|two hosts)\b/i.test(b.brief) ? "podcast" : /\b(slides|deck|presentation)\b/i.test(b.brief) ? "slides" : /\b(music video|song)\b/i.test(b.brief) ? "music-video" : "documentary";
  const speakers = skill === "podcast" ? [{ id: "pip", name: "Pip", voice: "af_heart", rig: "pip" }, { id: "moss", name: "Moss", voice: "am_michael", rig: "moss" }] : skill === "music-video" ? [] : [{ id: "narrator", name: "Narrator", voice: DEFAULT_VOICE }];
  return { format: PLAN_FORMAT, brief: b.brief, skill, aspect: b.format ?? (skill === "music-video" ? "9:16" : "16:9"), seconds: b.seconds ?? 20,
    title: titleOf(b.topic), topic: b.topic, mascot: skill === "podcast" ? false : b.mascot || skill === "music-video", music: skill === "music-video" ? "chip" : "none",
    speakers, sources: [{ claim: "", url: "" }],
    beats: [
      { id: "open", kind: "title", screen: "", say: "", speaker: speakers[0]?.id, pose: "wave" },
      { id: "idea-1", kind: "point", screen: "", say: "", speaker: speakers[0]?.id, pose: "present" },
      { id: "idea-2", kind: "point", screen: "", say: "", speaker: speakers.at(-1)?.id, pose: "point" },
      { id: "close", kind: "end", screen: "", sub: "", say: "", speaker: speakers[0]?.id, pose: "wave" },
    ],
    directions: [
      { label: "A.", idea: "", groups: [] }, { label: "B.", idea: "", groups: [] }, { label: "C.", idea: "", groups: [] },
    ] };
}

/** Every problem with a plan, named. A plan is a draft plan: it never carries approvals. */
export function checkPlan(plan) {
  const problems = [], warn = [];
  if (plan?.format !== PLAN_FORMAT) problems.push(`format must be "${PLAN_FORMAT}"`);
  if (!plan?.brief) problems.push("brief: the one-line brief");
  const skill = String(plan?.skill ?? "").replace(/^animspec-/, "");
  if (!QUICK_SKILLS.includes(skill)) problems.push(`skill must be one of ${QUICK_SKILLS.join(", ")}`);
  if (plan?.aspect !== undefined && !["16:9", "9:16"].includes(plan.aspect)) problems.push("aspect must be 16:9 or 9:16");
  if (plan?.seconds !== undefined && !(plan.seconds >= 5 && plan.seconds <= 180)) problems.push("seconds must be 5 to 180");
  if (plan?.music !== undefined && !["chip", "none"].includes(plan.music)) problems.push("music must be chip or none in quick mode");
  if (!plan?.title) problems.push("title: the title card's words");
  const speakers = plan?.speakers ?? [];
  const ids = speakers.map((x) => x.id);
  if (skill !== "music-video" && !speakers.length) problems.push("speakers: at least one (podcast: two)");
  if (skill === "podcast" && speakers.length !== 2) problems.push("a podcast plan has exactly two speakers");
  speakers.forEach((x) => { if (!/^[a-z][a-z0-9]*$/.test(x.id ?? "")) problems.push(`speaker id "${x.id}" must be lowercase letters`); if (x.rig && !["pip", "moss"].includes(x.rig) && !/\.json$/.test(x.rig)) problems.push(`speaker ${x.id}: rig must be "pip", "moss" or a path to a rig file`); });
  const beats = Array.isArray(plan?.beats) ? plan.beats : [];
  if (beats.length < 2) problems.push("beats: at least a title and one point");
  beats.forEach((b, i) => {
    const tag = `beat ${i + 1}${b.id ? ` (${b.id})` : ""}`;
    if (b.kind !== undefined && !KINDS.includes(b.kind)) problems.push(`${tag}: kind must be ${KINDS.join(", ")}`);
    if (!b.screen && b.kind !== "title") problems.push(`${tag}: screen (the on-screen text) is empty`);
    if (skill !== "music-video" && !String(b.say ?? "").trim()) problems.push(`${tag}: say (the spoken line) is empty`);
    if (b.speaker !== undefined && !ids.includes(b.speaker)) problems.push(`${tag}: speaker "${b.speaker}" is not one of ${ids.join(", ")}`);
    if (b.pose !== undefined && !POSES.includes(b.pose)) problems.push(`${tag}: pose must be ${POSES.join(", ")}`);
  });
  if (beats.length && beats[0].kind !== "title") warn.push("the first beat isn't a title card");
  const text = JSON.stringify(plan ?? {});
  const known = KNOWN.exec(text); if (known) problems.push(`the plan names an existing character or studio (${known[0]}): keep it original`);
  if (skill === "documentary" && !(plan?.sources ?? []).some((x) => x?.url)) warn.push("no sources: fine for a draft, but a documentary final needs every claim sourced");
  return { problems, warnings: warn, skill };
}

const METHOD = { documentary: "shot", "music-video": "shot", slides: "slide", podcast: "character" };
/** The plan as a director treatment DRAFT: the brief is recorded, the four questions stay unanswered, nothing is approved. */
export function treatmentFromPlan(plan, spans) {
  const skill = `animspec-${String(plan.skill).replace(/^animspec-/, "")}`;
  const dirs = (plan.directions ?? []).map((d, i) => `### ${d.label ?? String.fromCharCode(65 + i) + "."}\n\n${d.idea ?? ""}\n\ngroups: ${(d.groups ?? []).join(", ")}\nskills: ${skill}`).join("\n\n");
  const rows = spans.map((x) => `| ${x.id} | ${x.from.toFixed(1)} | ${x.to.toFixed(1)} | ${String(x.moment ?? "").split("\n").join(" / ").split("\\n").join(" / ").replace(/\|/g, "/")} | ${skill} | ${METHOD[String(plan.skill).replace(/^animspec-/, "")] ?? "shot"} |`);
  return `# Treatment draft (quick mode): ${plan.title}

runtime: ${spans.at(-1).to.toFixed(1)}

> QUICK DRAFT PLAN. Written by the agent from the one-line brief, not agreed with the user. It approves nothing.
> To direct it properly: ask the four questions, quote the answers under "## The user's answer", revise the three
> directions with the user, and quote their pick. Only then can director.mjs handoff make a production.

## The brief

${plan.brief}

## Questions

- What does the song or story mean to you?
- How should it feel?
- What references do you love?
- What should it never be?

## The user's answer

## Directions

${dirs || "### A.\n\ngroups:\n\n### B.\n\ngroups:\n\n### C.\n\ngroups:"}

## The user's pick

## Concept

${plan.concept ?? `A quick draft of: ${plan.topic ?? plan.title}`}

## Director's statement

${plan.statement ?? "Quick draft: a first look built from the brief alone."}

## Visual direction

motif: ${plan.motif ?? "the mascot presenting each idea"}
colour: ${plan.colour ?? "#f2b134"}

## Sections

| section | from | to | moment | skill | method |
|---|---|---|---|---|---|
${rows.join("\n")}

Methods: ${BOARD_METHODS.join(", ")}.
`;
}

/** Storyboard draft from the plan: one row per beat, with the section column. Not approved. */
export function boardFromPlan(plan, spans) {
  const rows = spans.map((x, i) => `| ${i + 1} | ${(x.to - x.from).toFixed(1)}s | ${(x.screen ?? "").replace(/\|/g, "/").replace(/\n/g, " / ")} | ${x.who ?? "-"} | ${(x.say ?? "").replace(/\|/g, "/")} | ${x.method} | ${x.id} |`);
  return `# Storyboard draft (quick mode)\n\nruntime: ${spans.at(-1).to.toFixed(1)}\n\n> QUICK DRAFT. Not shown to or approved by the user yet.\n\n| # | length | what we see | who | sound / line | method | section |\n|---|---|---|---|---|---|---|\n${rows.join("\n")}\n\n## The user's answer\n\n`;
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
  const char = (pose, card = false) => mascot ? [{ type: "rig", rigAsset: "pip", x: vertical ? 0.5 : card ? 0.5 : 0.76, y: vertical ? (card ? 0.9 : 0.8) : 0.92, scale: vertical ? (card ? 0.36 : 0.32) : card ? 0.42 : 0.55, pose, drive: "amplitude" }] : [];
  const tx = mascot && !vertical ? 0.37 : 0.5, mw = mascot && !vertical ? 0.64 : 0.84;
  // Cards are big type, centred in the free space: above the mascot in 9:16, beside it in 16:9.
  const cardText = (text, size, y, accent = false) => ({ type: "type-reveal", text, mode: "line", fit: "shrink", framesPerUnit: 1, fontSize: size, x: tx, y, align: "center", maxWidth: mw, ...(accent ? { emphasisStart: 0, emphasisEnd: 20 } : {}) });
  const layersFor = (b) => {
    const L = [{ type: "dots" }];
    if (b.kind === "title" || b.kind === "end") {
      const lines = String(b.text).split("\\n").flatMap((x) => wrap(x, vertical ? 14 : 20, 3)).slice(0, 4), size = vertical ? 124 : 120, step = (size * 1.2) / (vertical ? 1920 : 1080);
      const cy = vertical ? (mascot ? 0.36 : 0.44) : 0.42, top = cy - ((lines.length - 1) * step) / 2;
      if (b.kicker) L.push(cardText(b.kicker ?? (b.kind === "title" ? "" : "QUICK DRAFT"), vertical ? 44 : 40, top - step * 1.1, true));
      lines.forEach((ln, k) => L.push(cardText(ln, size, top + k * step)));
      if (b.sub) L.push(cardText(b.sub, vertical ? 52 : 46, top + lines.length * step + step * 0.3));
      L.push(...char(b.kind === "end" ? "wave" : b.pose ?? "present", true));
    } else {
      const text = b.lines ? b.text : b.text, lines = b.lines ? String(text).split("\\n") : [text];
      if (b.lines && lines.length > 1) { const size = vertical ? 72 : 64, step = (size * 1.25) / (vertical ? 1920 : 1080), cy = mascot && vertical ? 0.27 : 0.42; lines.forEach((ln, k) => L.push({ ...cardText(ln, size, cy + (k - (lines.length - 1) / 2) * step), startFrame: k * 8 })); }
      else L.push({ type: "type-reveal", text, mode: b.lines ? "line" : "word", fit: b.lines ? "wrap" : "shrink", framesPerUnit: b.lines ? 10 : 4, fontSize: vertical ? 72 : 64, x: tx, y: mascot && vertical ? 0.27 : 0.42, align: "center", maxWidth: mw });
      if (b.code) L.push({ ...cardText(b.code.replace(/\n/g, "\\n"), vertical ? 44 : 40, mascot && vertical ? 0.45 : 0.62), fontSize: vertical ? 44 : 40 });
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

const screenLines = (screen, vertical) => { const t = String(screen ?? "").split("\\n").join("\n"); const parts = t.split("\n").flatMap((x) => wrap(x, vertical ? 18 : 26, 3)); return parts.join("\\n"); };
const rigFileFor = (rig, base) => rig === "moss" ? MOSS : rig === "pip" || !rig ? MASCOT : JSON.parse(fs.readFileSync(path.resolve(base, rig), "utf8"));

async function documentary(dir, b, o) {
  const plan = o.plan, vertical = b.format === "9:16";
  const pb = plan?.beats;
  const lines = pb ? pb.map((x) => x.say) : explainerLines(b.topic), t = plan?.title ?? titleOf(b.topic);
  fs.writeFileSync(path.join(dir, "script.md"), `title: ${t}\n\n# ${t}\n\n${lines.join(" ")}\n\n<!-- quick draft: nothing here is sourced; a final needs every claim sourced (script.mjs check) -->\n`);
  const script = [`title: ${t}`, `speaker narrator: kokoro ${o.voice} 1.0 name "Narrator"`, "---", ...lines.map((l) => `NARRATOR: ${l}`)].join("\n") + "\n";
  const v = voiceDialogue(path.join(dir, "audio"), script, o);
  const audio = v.wav; padTo(audio, b.seconds);
  const dur = probeDur(audio), segs = v.segments;
  const timing = { source: "dialogue", audioSha256: "", duration: dur, beats: [], sections: [{ start: 0, end: dur, label: t, energy: 1 }], words: segs.map((g) => ({ t0: g.t0, t1: g.t1, text: g.text, line: true, speaker: g.speaker })), warnings: [`quick draft: Kokoro ${o.voice} (synthetic)`] };
  const short = b.topic.replace(/[?.!]+$/, "");
  const beats = pb ? pb.map((x, i) => ({ kind: x.kind ?? (i === 0 ? "title" : "point"), text: x.kind === "title" || (!x.kind && i === 0) ? (x.screen || t) : screenLines(x.screen, vertical), sub: x.sub, kicker: x.kicker, code: x.code, lines: true, pose: x.pose, line: i })) : [
    { kind: "title", text: t, sub: "a quick draft" },
    { text: wrap(titleCase(short), vertical ? 16 : 22, 3).join("\\n"), lines: true, pose: "present", line: 1 },
    { text: "The main idea", pose: "point", line: 2 },
    { text: "Why it matters", pose: "talk", line: 3 },
    { kind: "end", text: "Quick draft", sub: "Want to direct it properly?", line: 4 },
  ];
  o.spans = beatSpans(beats, segs, dur);
  return buildBeats(path.join(dir, "build"), { audio, timing, beats, lines: segs, width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080, mascot: o.mascot, skill: "documentary" });
}

/** Beat spans in seconds, the same cuts beatsToClips makes, for the treatment and storyboard drafts. */
function beatSpans(beats, lines, dur) {
  const edges = [0];
  beats.forEach((b, i) => { if (!i) return; const l = lines[b.line ?? i]; edges.push(l ? Math.max(0, l.t0 - 0.15) : dur * i / beats.length); });
  edges.push(dur);
  for (let i = 1; i < edges.length; i++) if (edges[i] <= edges[i - 1]) edges[i] = Math.min(dur, edges[i - 1] + 1 / FPS);
  return beats.map((b, i) => ({ b, from: edges[i], to: edges[i + 1] }));
}

async function musicVideo(dir, b, o) {
  const seconds = b.seconds ?? 20, audio = path.join(dir, "song.wav"), bpm = 110, vertical = b.format === "9:16", t = titleOf(b.topic);
  if (o.music === "chip") fs.writeFileSync(audio, wav(bed({ bpm, bars: Math.ceil((seconds * bpm) / 240), mood: "bright", seed: 7 })));
  else ffmpegSync(["-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", String(seconds), audio]);
  ffmpegSync(["-nostdin", "-v", "error", "-y", "-i", audio, "-t", String(seconds), "-af", `afade=t=out:st=${Math.max(0, seconds - 1.5)}:d=1.5`, audio + ".cut.wav"]); fs.renameSync(audio + ".cut.wav", audio);
  const beat = 60 / bpm;
  const timing = { source: "quick", audioSha256: "", duration: seconds, beats: o.music === "chip" ? Array.from({ length: Math.ceil(seconds / beat) }, (_, i) => ({ t: +(i * beat).toFixed(3) })).filter((x) => x.t <= seconds) : [], sections: [{ start: 0, end: seconds, label: t, energy: 1 }], words: [], warnings: ["quick draft"] };
  const parts = o.plan ? o.plan.beats.map((x, i) => ({ kind: x.kind ?? (i === 0 ? "title" : "point"), text: x.kind === "title" || (!x.kind && i === 0) ? (x.screen || t) : screenLines(x.screen, vertical), sub: x.sub, kicker: x.kicker, lines: true, pose: x.pose })) : [
    { kind: "title", text: t, sub: o.music === "chip" ? "chip-synth bed" : "" },
    { text: wrap(t, vertical ? 14 : 22, 3).join("\\n"), lines: true, pose: "cheer" },
    { text: "Feel the beat", pose: "wave" },
    { kind: "end", text: "Quick draft", sub: "Want to direct it properly?" },
  ];
  const lines = parts.map((_, i) => ({ t0: (seconds * i) / parts.length }));
  o.spans = beatSpans(parts, lines, seconds);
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
  if (o.plan) return slidesFromPlan(dir, b, o);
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

async function slidesFromPlan(dir, b, o) {
  const plan = o.plan, t = plan.title, beats = plan.beats;
  const out = [`title: ${t}`, `format: ${b.format}`, "background: black", `accent: ${plan.colour ?? "#f2b134"}`, `voice: kokoro ${o.voice} 1.0`, "captions: true", ""];
  beats.forEach((x, i) => {
    if (i === 0) out.push(`# ${x.screen || t}`, `> ${x.sub ?? "A quick draft"}`, `notes: ${x.say}`, "");
    else {
      out.push(`## ${x.heading ?? (x.kind === "end" ? "Quick draft" : `Part ${i}`)}`);
      const items = x.bullets ?? String(x.screen ?? "").split("\\n");
      for (const it of items.filter(Boolean)) out.push(`- ${it}`);
      if (x.code) out.push("```", ...String(x.code).split("\\n"), "```");
      out.push(`notes: ${x.say}`, "");
    }
  });
  fs.writeFileSync(path.join(dir, "outline.md"), out.join("\\n"));
  const v = voiceDialogue(path.join(dir, "audio"), [`speaker narrator: kokoro ${o.voice} 1.0 name "Narrator"`, "---", ...beats.map((x) => `NARRATOR: ${x.say}`)].join("\\n") + "\\n", o);
  if (v.segments.length !== beats.length) throw new Error(`slides: expected ${beats.length} narration lines, got ${v.segments.length}`);
  const build = path.join(dir, "build");
  await buildDeck(path.join(dir, "outline.md"), build, { audio: v.wav, dialogue: path.join(dir, "audio", "dialogue.json") });
  if (b.format === "9:16") fitVerticalSlides(build, t);
  o.spans = v.segments.map((g, i) => ({ from: i ? v.segments[i - 1].t1 : 0, to: v.segments[i + 1]?.t0 ?? v.dialogue.duration }));
  return path.join(build, "project.json");
}

/** Rig-file packs for podcast speakers: the plan's rigs, or Pip and Moss by default. */
function rigPacks(dir, speakers, base) {
  const rigs = {};
  speakers.forEach((sp, i) => {
    const rig = rigFileFor(sp.rig ?? (i === 0 ? "pip" : "moss"), base), id = `${sp.id}-rig`.slice(0, 16), packDir = path.join(dir, "packs", sp.id);
    writePack(packDir, { kind: "character", name: sp.name ?? sp.id, style: "rig file", design: `quick mode speaker ${sp.name ?? sp.id}`, parts: { [id]: { rig, role: "the speaker" } } });
    rigs[sp.id] = packDir;
  });
  return rigs;
}
async function podcast(dir, b, o) {
  const plan = o.plan, short = b.topic.replace(/[?.!]+$/, ""), t = plan?.title ?? titleOf(b.topic);
  const speakers = plan?.speakers ?? [{ id: "pip", name: "Pip", voice: o.voice }, { id: "moss", name: "Moss", voice: "am_michael" }];
  const tag = (sp) => (sp.name ?? sp.id).toUpperCase();
  const header = [`title: ${t}`, ...speakers.map((sp, i) => `speaker ${sp.id}: kokoro ${sp.voice ?? (i ? "am_michael" : o.voice)} ${i ? 0.95 : 1.0} pan ${i ? 0.25 : -0.25} name "${sp.name ?? sp.id}"`), "---"];
  const body = plan
    ? plan.beats.filter((x) => String(x.say ?? "").trim()).map((x) => { const sp = speakers.find((s) => s.id === x.speaker) ?? speakers[0]; return `${tag(sp)}: ${x.say}`; })
    : [`PIP: Welcome to a quick draft about ${short}.`, `MOSS: So, where do we start?`, `PIP: With the basics, and the main idea in one line.`, `MOSS: And why does it matter?`, `PIP: That's what the full version would dig into. Want to direct it properly?`];
  const script = [...header, ...body, ""].join("\n");
  const v = voiceDialogue(path.join(dir, "audio"), script, o);
  const out = path.join(dir, "build");
  const rigs = o.rigs === false ? {} : rigPacks(dir, speakers, o.planDir ?? dir);
  await buildPodcast(v.dialogue, v.wav, out, { title: t, show: "Quick draft", format: b.format, rigs });
  o.spans = v.segments.map((g, i) => ({ from: i ? v.segments[i - 1].t1 : 0, to: v.segments[i + 1]?.t0 ?? v.dialogue.duration }));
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
  let plan, planWarnings = [];
  if (opts.plan) {
    plan = readJson(opts.plan);
    const c = checkPlan(plan);
    if (c.problems.length) throw new Error(`the quick plan isn't ready (node scripts/quick.mjs plan check ${opts.plan}):\n- ${c.problems.join("\n- ")}`);
    planWarnings = c.warnings;
    skill = skill && skill !== "auto" ? skill : c.skill;
    if (String(skill).replace(/^animspec-/, "") !== c.skill) throw new Error(`the plan casts ${c.skill}, not ${skill}`);
    brief = brief || plan.brief;
  }
  skill = String(skill ?? "").replace(/^animspec-/, "");
  if (!QUICK_SKILLS.includes(skill)) throw new Error(`quick mode is for ${QUICK_SKILLS.join(", ")}; not "${skill}"`);
  const b = parseBrief(brief);
  b.format = opts.format ?? plan?.aspect ?? b.format ?? (skill === "music-video" ? "9:16" : "16:9");
  if (!["16:9", "9:16"].includes(b.format)) throw new Error("--format must be 16:9 or 9:16");
  if (opts.seconds) b.seconds = Number(opts.seconds); else if (plan?.seconds) b.seconds = plan.seconds;
  const music = opts.music ?? plan?.music ?? (skill === "music-video" ? "chip" : "none");
  if (!["chip", "none"].includes(music)) throw new Error("--music must be chip or none in quick mode (other music needs the user's choice and a rights check)");
  const mascot = opts.mascot === "yes" || (opts.mascot !== "no" && (plan?.mascot ?? (b.mascot || skill === "music-video")) && skill !== "podcast" && skill !== "slides");
  if (mascot) { const tmp = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "quick-rig-")), "pip.json"); fs.writeFileSync(tmp, JSON.stringify(MASCOT)); const c = checkRig(tmp); fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); if (!c.ok) throw new Error(`quick mascot rig: ${c.problems.join("; ")}`); }
  const o = { voice: opts.voice ?? plan?.speakers?.[0]?.voice ?? DEFAULT_VOICE, music, mascot, kokoro: opts.kokoro, plan, planDir: opts.plan ? path.dirname(path.resolve(opts.plan)) : undefined, rigs: opts.badges ? false : opts.rigs };
  const dir = path.resolve(outDir);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new Error(`${outDir} isn't empty: quick mode writes a new folder`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "brief.txt"), b.brief + "\n");
  fs.writeFileSync(path.join(dir, "direction.default.md"), plan ? planDirection(plan, skill, { ...b, voice: o.voice, music, mascot }) : defaultDirection({ skill, ...b, voice: o.voice, music, mascot }));
  if (plan) writeJson(path.join(dir, "plan.json"), plan);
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
  if (plan) {
    const raw = o.spans ?? [];
    const beats = plan.beats;
    const spans = raw.map((x, i) => ({ id: slug(beats[i]?.id ?? `beat-${i + 1}`), from: x.from, to: x.to, moment: beats[i]?.screen ?? beats[i]?.say ?? "", screen: beats[i]?.screen ?? "", say: beats[i]?.say ?? "", who: skill === "podcast" ? (plan.speakers.find((sp) => sp.id === (beats[i]?.speaker ?? ""))?.name ?? "-") : mascot ? "Pip" : "-", method: skill === "podcast" ? "character" : skill === "slides" ? "slide" : "shot" }));
    if (spans.length) {
      fs.writeFileSync(path.join(dir, "treatment.draft.md"), treatmentFromPlan(plan, spans));
      fs.writeFileSync(path.join(dir, "storyboard.draft.md"), boardFromPlan(plan, spans));
    }
  }
  mark("checked");
  const result = { ok: m.delivered, draft: m.delivered ? draft : draft.replace(/\.mp4$/, ".unchecked.mp4"), contactSheet: m.delivered ? path.join(dir, "contact-sheet.png") : undefined, flash: m.flash, seconds: +((Date.now() - t0) / 1000).toFixed(1), steps, project: path.relative(dir, project), plan: plan ? "plan.json" : "none (template fallback: no plan supplied)", ...(plan ? { treatmentDraft: "treatment.draft.md", storyboardDraft: "storyboard.draft.md" } : {}), ...(planWarnings.length ? { planWarnings } : {}), offer: OFFER };
  writeJson(path.join(dir, "quick.json"), { quick: true, skill: `animspec-${skill}`, brief: b.brief, format: b.format, ...result });
  return result;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "beat";

/** direction.default.md when a plan exists: the plan in words. Still quotes nobody. */
function planDirection(plan, skill, { brief, format, seconds, voice, music, mascot }) {
  const beats = plan.beats.map((x, i) => `${i + 1}. ${x.kind ?? "point"}: ${String(x.screen ?? "").split("\n").join(" / ")}${x.say ? ` — "${x.say}"` : ""}${x.speaker ? ` (${x.speaker})` : ""}`).join("\n");
  const sources = (plan.sources ?? []).filter((x) => x?.url).map((x) => `- ${x.claim ? `${x.claim}: ` : ""}${x.url}`).join("\n");
  return `# Default direction (quick mode draft, from the agent's plan)

This is a quick director plan the agent wrote from the one-line brief, for a QUICK DRAFT. It is not direction.md and it
approves nothing. A final render needs direction.md with the user's own words and an approved storyboard.

## The brief

${brief}

## Plan

- skill: animspec-${skill}
- title: ${plan.title}
- format: ${format}
- target length: ${seconds ? `${seconds} s` : "as long as the narration"}
- voice: ${skill === "music-video" ? "none" : `Kokoro ${voice} (synthetic)`}
- music: ${music === "chip" ? "the built-in chip-synth bed (licence-free)" : "none"}
- mascot: ${skill === "podcast" ? "rig-file speakers" : mascot ? "Pip, an original rig-file mascot drawn by animspec" : "none"}
${plan.concept ? `- concept: ${plan.concept}
` : ""}${plan.motif ? `- motif: ${plan.motif}
` : ""}${plan.colour ? `- colour: ${plan.colour}
` : ""}
## Beats

${beats}

## Sources

${sources || "(none listed)"}

## Next step

${OFFER} The plan is kept as plan.json, treatment.draft.md and storyboard.draft.md, the starting point for animspec-director.
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2), bool = new Set(["--quick"]), pos = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1]?.startsWith("--") && !bool.has(args[i - 1])));
  const flag = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; };
  const [skill, brief, out] = pos;
  if (skill === "plan" && brief === "new" && out && pos[3]) {
    if (fs.existsSync(pos[3])) die(`${pos[3]} exists; not overwriting`);
    writeJson(pos[3], planSkeleton(out, flag("skill")));
    console.log(`wrote ${pos[3]}: fill in the title, beats (screen + say), sources and three directions, then node scripts/quick.mjs plan check ${pos[3]}`); process.exit(0);
  }
  if (skill === "plan" && brief === "check" && out) {
    const c = checkPlan(readJson(out));
    for (const w of c.warnings) console.error(`warning: ${w}`);
    if (c.problems.length) { console.error(`the quick plan isn't ready:\n- ${c.problems.join("\n- ")}`); process.exit(3); }
    console.log(JSON.stringify({ ok: true, skill: c.skill })); process.exit(0);
  }
  if (!skill || !brief || !out) die('usage: quick.mjs plan new "<brief>" <plan.json> [--skill s] | plan check <plan.json>\n       quick.mjs <music-video|documentary|slides|podcast> "<one-line brief>" <out-dir> [--quick] [--format 16:9|9:16] [--seconds N] [--music chip|none] [--mascot auto|yes|no] [--voice af_heart] [--kokoro <python>] [--plan plan.json] [--badges]', 2);
  try {
    const r = await quick(skill, brief, out, { format: flag("format"), seconds: flag("seconds"), music: flag("music"), mascot: flag("mascot"), voice: flag("voice"), kokoro: flag("kokoro"), plan: flag("plan"), rigs: args.includes("--badges") ? false : undefined });
    console.log(JSON.stringify(r, null, 1));
    if (!r.ok) { console.error("flash check failed: the draft is not deliverable."); process.exitCode = 3; }
    else console.log(`\n${OFFER}`);
  } catch (e) { die(e.message); }
}
