#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Review the final encode. Pixels, authored geometry and viewing notes are distinct evidence.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { ffmpegSync, ffprobeSync } from "./ff.mjs";
import { checkFlash } from "./check-flash.mjs";
import { auditTimeline } from "./staging.mjs";
import { die, readJson, sha256, writeJson } from "./lib.mjs";

export function sampleFrames(frames, events = []) {
  if (!Number.isInteger(frames) || frames < 1 || !Array.isArray(events)) throw Error("Invalid frame count or events");
  const ids = new Set(Array.from({ length: 8 }, (_, i) => Math.round(i * (frames - 1) / 7)));
  for (const f of events) {
    if (!Number.isInteger(f) || f < 0 || f >= frames) throw Error("Invalid event frame " + f);
    for (const i of [f - 1, f, f + 1]) if (i >= 0 && i < frames) ids.add(i);
  }
  return [...ids].sort((a, b) => a - b);
}

// Decode exact frame indices, including neighbors that time-based seeks can miss.
function sheets(file, prefix, ids, events) {
  const w = 360, h = 240, bytes = w * h * 4, pages = [];
  for (let start = 0; start < ids.length; start += 24) {
    const page = ids.slice(start, start + 24);
    const filter = "select=" + page.map(i => "eq(n\\," + i + ")").join("+") +
      ",scale=360:240:force_original_aspect_ratio=decrease,pad=360:240:(ow-iw)/2:(oh-ih)/2";
    const pixels = ffmpegSync(["-v", "error", "-i", file, "-map", "0:v:0", "-vf", filter,
      "-frames:v", String(page.length), "-fps_mode", "passthrough", "-pix_fmt", "rgba", "-f", "rawvideo", "-"], { maxBuffer: bytes * 25 });
    if (pixels.length !== bytes * page.length) throw Error("Review could not decode every requested frame");
    const cols = Math.min(4, page.length);
    const canvas = createCanvas(cols * 376, Math.ceil(page.length / cols) * 282);
    const ctx = canvas.getContext("2d"), tile = ctx.createImageData(w, h);
    ctx.fillStyle = "#101a26";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = "bold 16px sans-serif";
    page.forEach((n, i) => {
      const x = (i % cols) * 376 + 8, y = Math.floor(i / cols) * 282 + 8;
      tile.data.set(pixels.subarray(i * bytes, (i + 1) * bytes));
      ctx.putImageData(tile, x, y);
      const event = events.includes(n);
      ctx.fillStyle = event ? "#ffc274" : "#c6d8e4";
      ctx.fillText("Frame " + n + (event ? "    /    EVENT" : ""), x, y + 263);
    });
    const name = prefix + ".review-" + (pages.length + 1) + ".png";
    fs.writeFileSync(name, canvas.toBuffer("image/png"));
    pages.push(name);
  }
  return pages;
}

export async function reviewVideo(file, plan = {}, { prefix = file, flash } = {}) {
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) throw Error("Expected a review plan object");
  const { streams } = JSON.parse(ffprobeSync(["-v", "error", "-show_entries",
    "stream=codec_type,width,height,avg_frame_rate,nb_frames", "-of", "json", file]));
  const video = streams.find(s => s.codec_type === "video");
  if (!video) throw Error("No video to review");
  flash ??= await checkFlash(file);
  const [num, den] = video.avg_frame_rate.split("/").map(Number);
  const actual = { width: video.width, height: video.height, fps: num / den, frames: flash.frames,
    audio: streams.some(s => s.codec_type === "audio") };
  const issues = [];
  if (!flash.pass) issues.push("flash screening failed");
  if (!(actual.fps > 0 && Number.isFinite(actual.fps))) throw Error("Invalid frame rate");
  if (video.nb_frames && Number(video.nb_frames) !== actual.frames) issues.push("frame count differs from flash screen");
  for (const key of Object.keys(plan)) {
    if (key === "events" || key === "staging") continue;
    if (!Object.hasOwn(actual, key)) throw Error("Unknown review field " + key);
    const expected = plan[key];
    if (key === "fps" && Number.isFinite(expected) && Math.abs(expected - actual.fps) < 0.001) continue;
    if (expected !== actual[key]) issues.push(key + " expected " + expected + ", found " + actual[key]);
  }
  const staging = plan.staging === undefined ? undefined : auditTimeline(plan.staging, actual.frames);
  if (plan.events !== undefined && !Array.isArray(plan.events)) throw Error("Expected event frame array");
  const events = new Set(plan.events);
  for (const check of staging?.checks ?? []) {
    if (!check.failed) continue;
    issues.push(check.id + " first failed at frame " + check.firstFailure);
    events.add(check.firstFailure);
    events.add(check.worstFrame);
  }
  const samples = sampleFrames(actual.frames, [...events]);
  const pages = sheets(file, prefix, samples, [...events]);
  const report = { videoSha256: sha256(file), actual, flash, staging, samples, pages, issues,
    automatedPass: !issues.length, visualReview: "pending" };
  writeJson(prefix + ".review.json", report);
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [file, plan] = process.argv.slice(2);
  if (!file || process.argv.length > 4) die("usage: review.mjs <video> [plan.json]", 2);
  try {
    const r = await reviewVideo(file, plan ? readJson(plan) : {});
    console.log(JSON.stringify({ report: file + ".review.json", pages: r.pages, issues: r.issues, visualReview: r.visualReview }));
    if (!r.automatedPass) process.exitCode = 3;
  } catch (e) { die(e.message); }
}
