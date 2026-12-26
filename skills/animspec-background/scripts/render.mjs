#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// render.mjs <project.json> <out.mp4> [--draft]: section specs + track + song -> checked video.
// The output name appears only if the flash check passes.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readSignalTrackHeader, validateAnimSpec } from "animspec";
import { checkFlash } from "./check-flash.mjs";
import { checkTiming, die, readJson, sha256, writeJson } from "./lib.mjs";
import { checkPreproduction, checkProduction } from "./preprod.mjs";

export function cliPath() {
  const main = createRequire(import.meta.url).resolve.paths("animspec").map((d) => path.join(d, "animspec")).find((d) => fs.existsSync(path.join(d, "package.json")));
  if (!main) throw new Error("animspec is not installed: npm install");
  return path.join(main, readJson(path.join(main, "package.json")).bin.animspec);
}

/** The creative direction must exist, and quote the user's answer, before a final render. */
/** A documentary's script must have every claim sourced before a final render. */
export async function checkScript(p, at) {
  if (!p.script) return undefined;
  const { parseScript } = await import("./script.mjs"), f = at(p.script);
  if (!fs.existsSync(f)) throw new Error(`project.script ${p.script} not found`);
  const s = parseScript(fs.readFileSync(f, "utf8"));
  if (s.problems.length) throw new Error(`the script has unsourced or broken claims (node scripts/script.mjs check ${p.script}):\n- ${s.problems.join("\n- ")}`);
  return sha256(f);
}

export function checkDirection(p, at) {
  if (p.production) return checkProduction(p, at).treatmentSha256;   // the director's treatment is the direction
  const f = p.direction && at(p.direction);
  if (!f || !fs.existsSync(f)) throw new Error((p.quick ? "this is a quick-mode draft: a final render needs direction.md with the user's own words and an approved storyboard. " : "") + 'no creative direction: agree one with the user, write direction.md, and set "direction" in the project (drafts don\'t need it)');
  const said = /^## The user's answer\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(fs.readFileSync(f, "utf8"))?.[1] ?? "";
  if (!/^>\s*\S/m.test(said)) throw new Error("direction.md needs \"## The user's answer\" with the user's own words as a > quote: ask them, don't write it for them");
  return sha256(f);
}

/** Loads and checks everything before a frame is drawn; collects every problem. */
export function loadProject(file) {
  const dir = path.dirname(path.resolve(file)), p = readJson(file), at = (f) => path.resolve(dir, f), problems = [];
  for (const k of ["song", "timing", "track"]) if (typeof p[k] !== "string" || !fs.existsSync(at(p[k]))) throw new Error(`project.${k} is missing or not a file`);
  const timing = checkTiming(readJson(at(p.timing))), h = readSignalTrackHeader(fs.readFileSync(at(p.track)));
  if (sha256(at(p.song)) !== timing.audioSha256) problems.push("the song is not the file timing.json was made from");
  if (h.frameCount !== Math.round(timing.duration * h.fps)) problems.push("the track length does not match timing.json: rerun track.mjs");
  for (const k of ["width", "height"]) if (!(Number.isInteger(p[k]) && p[k] >= 96 && p[k] % 2 === 0)) problems.push(`project.${k} must be an even integer of at least 96`);
  if (!Number.isInteger(p.seed) || p.seed < 0) problems.push("project.seed must be a non-negative integer");
  if (p.audioFadeOut !== undefined && !(p.audioFadeOut >= 0 && p.audioFadeOut <= 10)) problems.push("project.audioFadeOut must be 0 to 10 seconds");
  if (!Array.isArray(p.segments) || !p.segments.length) throw new Error("project.segments is empty");
  let next = p.segments[0].from;
  p.segments.forEach((s, i) => {
    const tag = `segment ${i} (${s.spec})`;
    if (!Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from !== next || s.to <= s.from || s.to > h.frameCount) problems.push(`${tag}: frames [${s.from}, ${s.to}) must start at ${next} and end by ${h.frameCount}`);
    next = s.to;
    if (!fs.existsSync(at(s.spec))) return problems.push(`${tag}: file not found`);
    const raw = readJson(at(s.spec)), v = validateAnimSpec(raw);
    if (!v.valid || v.errors.length || v.dropped.length) problems.push(`${tag}: ${[...v.errors, ...v.dropped.map((d) => `dropped ${typeof d === "string" ? d : JSON.stringify(d)}`)].join("; ") || "invalid"}`);
    if (!Array.isArray(raw.sequence)) return problems.push(`${tag}: must be a sequence, or its animation clock runs from the start of the song`);
    let f = s.from; // clips must tile the segment: a gap would render as a blank frame
    for (const c of raw.sequence) { if (c.from !== f) problems.push(`${tag}: clip at ${c.from} should start at ${f}`); f = c.to; }
    if (f !== s.to) problems.push(`${tag}: clips end at ${f}, the segment at ${s.to}`);
  });
  if (problems.length) throw new Error(`project not renderable:\n- ${problems.slice(0, 12).map((m) => (m.length > 400 ? `${m.slice(0, 400)}…` : m)).join("\n- ")}${problems.length > 12 ? `\n- and ${problems.length - 12} more` : ""}`);
  return { p, at, timing, fps: h.fps, from: p.segments[0].from, to: next };
}

export async function renderProject(file, out, { draft = false } = {}) {
  const { p, at, fps, from, to } = loadProject(file), width = p.width, height = p.height, cli = cliPath();
  // A draft is drawn at full size (text is in absolute pixels) and only encoded small and fast.
  const small = draft ? ["-vf", width >= height ? "scale='min(640,iw)':-2" : "scale=-2:'min(640,ih)'", "-preset", "ultrafast"] : [];
  const fade = p.audioFadeOut ? ["-af", `afade=t=out:st=${Math.max(0, (to - from) / fps - p.audioFadeOut)}:d=${p.audioFadeOut}`] : [];
  const direction = draft ? undefined : checkDirection(p, at), script = draft ? undefined : await checkScript(p, at), preproduction = draft ? undefined : checkPreproduction(p, at);
  const plan = !draft && p.review !== undefined ? readJson(at(p.review)) : {};
  if (!plan || typeof plan !== "object" || Array.isArray(plan) || ("events" in plan && !Array.isArray(plan.events)))
    throw Error("Expected review plan object with optional events array");
  const tmp = out.replace(/(\.mp4)?$/, ".unchecked.mp4");
  fs.rmSync(out, { force: true }); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-r", String(fps), "-i", "-", "-ss", String(from / fps), "-t", String((to - from) / fps), "-i", at(p.song), "-map", "0:v", "-map", "1:a:0", ...small, ...fade, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", draft ? "26" : "18", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", tmp], { stdio: ["pipe", "inherit", "inherit"] });
  const encoded = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c ? no(new Error(`ffmpeg exited ${c}`)) : ok())); });
  ff.stdin.on("error", () => {}); encoded.catch(() => {});
  const segments = [];
  for (const s of p.segments) {
    const args = [cli, "render", at(s.spec), "--signal", at(p.track), "--seed", String(p.seed), "--start", String(s.from), "--end", String(s.to), "--width", String(width), "--height", String(height), "--strict", "--raw", ...(p.creative ? ["--creative"] : []), ...(p.assets ? ["--assets", at(p.assets)] : [])];
    const c = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] }), hash = crypto.createHash("sha256");
    let err = "", bytes = 0;
    c.stderr.setEncoding("utf8").on("data", (d) => (err += d));
    const closed = once(c, "close");
    for await (const chunk of c.stdout) {
      hash.update(chunk); bytes += chunk.length;
      if (!ff.stdin.write(chunk)) await Promise.race([once(ff.stdin, "drain"), encoded.then(() => { throw new Error("ffmpeg stopped early"); })]);
    }
    const [code] = await closed, log = err.trim().split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const bad = log.filter((l) => l.layerError);
    if (code || bad.length || bytes !== (s.to - s.from) * width * height * 4) { ff.kill(); throw new Error(`${s.spec}: render failed (exit ${code}) ${bad.length ? JSON.stringify(bad[0]) : err.slice(-600)}`); }
    segments.push({ ...s, rawSha256: hash.digest("hex"), animspec: log.find((l) => l.manifest)?.manifest });
  }
  ff.stdin.end();
  await encoded;
  const flash = await checkFlash(tmp);
  const manifest = { output: path.basename(out), delivered: flash.pass, draft, ...(p.quick ? { quick: true } : {}), width, height, fps, from, to, frames: to - from, seed: p.seed, creative: !!p.creative, directionSha256: direction, ...(script ? { scriptSha256: script } : {}), ...(preproduction ?? {}), songSha256: sha256(at(p.song)), timingSha256: sha256(at(p.timing)), segments, flash, videoSha256: sha256(tmp) };
  if (flash.frames !== to - from) throw new Error(`encoded ${flash.frames} frames, expected ${to - from}`);
  if (flash.pass && !draft) {
    const { reviewVideo } = await import("./review.mjs");
    const cuts = p.segments.slice(1).map(s => s.from - from);
    const review = await reviewVideo(tmp, { width, height, fps, frames: to - from, audio: true, ...plan,
      events: [...cuts, ...(plan.events ?? [])] }, { prefix: out, flash });
    manifest.review = { automatedPass: review.automatedPass, visualReview: review.visualReview };
    if (!review.automatedPass) throw Error("Post-production review failed: " + review.issues.join(", "));
  }
  if (flash.pass) fs.renameSync(tmp, out);
  writeJson(`${out}.manifest.json`, manifest);
  return { ...manifest, file: flash.pass ? out : tmp };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [file, out, flag] = process.argv.slice(2);
  if (!file || !out?.endsWith(".mp4") || (flag && flag !== "--draft")) die("usage: render.mjs <project.json> <out.mp4> [--draft]", 2);
  try {
    const m = await renderProject(file, out, { draft: flag === "--draft" });
    console.log(JSON.stringify({ file: m.file, delivered: m.delivered, frames: m.frames, flash: m.flash }, null, 1));
    if (!m.delivered) { console.error("flash check failed: not deliverable (view it with contact-sheet.mjs, but do not deliver it). Slow or soften the listed moments and render again."); process.exitCode = 3; }
  } catch (e) { die(e.message); }
}
