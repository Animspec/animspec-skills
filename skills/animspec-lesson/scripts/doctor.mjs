#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// animspec-pixel-sprite: checks that the skill's scripts can load their two packages and the video tools exist.
// usage: node doctor.mjs
import { execFileSync } from "node:child_process"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, ".."), bad = [];
for (const m of ["@napi-rs/canvas", "animspec"]) { try { await import(m); console.log(`ok   ${m}`); } catch (e) { bad.push(m); console.log(`FAIL ${m}: ${e.code ?? e.message}`); } }
for (const t of ["ffmpeg", "ffprobe"]) { try { execFileSync(t, ["-version"], { stdio: "ignore" }); console.log(`ok   ${t}`); } catch { bad.push(t); console.log(`FAIL ${t} is not on PATH`); } }
console.log(`ok   node ${process.version}${Number(process.versions.node.split(".")[0]) < 22 ? "  (needs 22+)" : ""}`);
if (bad.some((m) => m.startsWith("@") || m === "animspec")) {
  console.log(`\nThe scripts import "@napi-rs/canvas" and "animspec" by bare name, and Node looks for them next to the script, not in your project.\nFix, from the project that has them installed (npm install animspec@0.13.0 @napi-rs/canvas@1.0.11):\n  ln -s "$PWD/node_modules" ${path.join(root, "node_modules")}\nor copy this skill folder into the project. Then run this again.`);
}
process.exit(bad.length ? 1 : 0);
