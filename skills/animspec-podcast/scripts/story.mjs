#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// A short film, scene by scene, from one idea: the skill writes each scene's image prompt (one character bible keeps the
// character the same), the user makes the picture with any image generator, the skill checks it (analyze: trace limits),
// refines the prompt when a picture is refused, animates accepted scenes (trace: draw-on, then alive), says what's next,
// and stitches the finished scenes into one film. story.json remembers where you are.
//
//   story.mjs new    <story.json> --idea "..." --character "..." --scene "..." [--scene "..."]... [--style flat|lineart] [--seconds 8]
//   story.mjs prompt <story.json> [scene]     the image prompt for a scene (default: the next one that needs a picture)
//   story.mjs add    <story.json> <scene> <image>   check the picture; refused -> a refined prompt; accepted -> animate the scene
//   story.mjs status <story.json>             every scene's state and the one next step
//   story.mjs film   <story.json> <out.mp4>   the finished scenes, joined with short dissolves (when every scene is done)
// The agent writes the idea, the character bible and the scenes WITH the user; the script keeps them consistent.
// Rights: the idea must be original: no existing characters, franchises, logos, or "in the style of" a named artist.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";

export const STYLES = {
  flat: "A flat-colour cartoon illustration: bold, clean, dark outlines around every shape and solid colour fills (no gradients, no soft shading, no texture, no glow).",
  lineart: "Clean black ink line art on white paper: confident outlines and a few solid black areas, no grey shading, no colour, no texture.",
};
const AVOID = "No text, no logos, no watermark, no lightning, sparks or glow effects, no photorealism, no busy or detailed background, not in the style of any named artist, studio or existing franchise.";
// a light first check; the agent's look at the idea is the real gate
const KNOWN = /\b(goku|vegeta|naruto|pikachu|pok[eé]mon|mario|luigi|sonic|mickey|minnie|donald duck|batman|superman|spider-?man|iron man|elsa|shrek|simpson|spongebob|zelda|link|kirby|disney|pixar|marvel|dc comics|ghibli|toriyama|miyazaki)\b/i;

const load = (f) => JSON.parse(fs.readFileSync(f, "utf8")), save = (f, s) => fs.writeFileSync(f, JSON.stringify(s, null, 1) + "\n");
export function newStory({ idea, character, scenes, style = "flat", seconds = 8 }) {
  for (const [k, v] of Object.entries({ idea, character })) if (!v) throw new Error(`--${k} is required`);
  if (!scenes?.length) throw new Error("add at least one --scene");
  const hit = [idea, character, ...scenes].join(" ").match(KNOWN); if (hit) throw new Error(`"${hit[0]}" names an existing character, franchise or artist: describe an original character instead`);
  if (!STYLES[style]) throw new Error(`style: ${Object.keys(STYLES).join(" or ")}`);
  return { format: "animspec-story/1", idea, character, style, seconds, scenes: scenes.map((text, i) => ({ id: i + 1, text, status: "needs picture", tries: [] })) };
}
/** The image prompt for one scene: style, the character bible, the scene, framing that suits tracing and rigging, what to
 *  avoid, continuity with earlier scenes, and fixes learned from refused pictures. */
export function promptFor(story, n) {
  const sc = story.scenes.find((s) => s.id === n); if (!sc) throw new Error(`no scene ${n}`);
  const fixes = [...new Set(sc.tries.flatMap((t) => t.fixes ?? []))];
  return [STYLES[story.style],
    `The character: ${story.character}.`,
    `The scene: ${sc.text}.`,
    "Show the whole body in frame with space around it, in an open pose with the arms and legs clearly apart from the body; long loose parts (a scarf, hair, a tail, a cape) flowing free make the best animation.",
    "Background: plain and light, or a very simple flat setting with few shapes, clearly lighter than the character.",
    n > 1 ? `Keep the character exactly the same as in the earlier pictures: the same face, outfit, colours and proportions (${story.character}).` : null,
    fixes.length ? `Important, from the last attempt: ${fixes.join("; ")}.` : null,
    AVOID].filter(Boolean).join("\n");
}
/** What to change in the prompt after a refusal, from the analysis. */
export function fixesFrom(a) {
  const out = [];
  if (a.fidelity?.retention < 0.55) out.push("use only flat colours with bold dark outlines; absolutely no soft shading or painterly texture");
  if (!a.figure) out.push("put the character alone on a plain, empty, light background with nothing behind them");
  if (a.figure && a.figure.limbs.length < 2) out.push("an open pose: arms out from the body, legs apart");
  if (a.figure && a.figure.cover > 0.6) out.push("zoom out so the whole character fits with space around them");
  if (a.flashRisk) out.push("no glow, sparks or lightning");
  return out.length ? out : ["simplify: fewer colours, bolder outlines, a plainer background"];
}
const next = (story) => { const s = story.scenes.find((x) => x.status !== "done"); if (!s) return "every scene is done: story.mjs film <story.json> <out.mp4>";
  return s.status === "refused" || s.status === "needs picture" ? `scene ${s.id}: make the picture from \`story.mjs prompt <story.json> ${s.id}\` (with any image generator), then \`story.mjs add <story.json> ${s.id} <image>\`` : `scene ${s.id}: ${s.status}`; };

async function animateScene(story, dir, sc, image) {
  const here = path.dirname(fileURLToPath(import.meta.url)), { analyze } = await import("./autorig.mjs"), a = await analyze(image);
  if (a.mode.use === "refuse") { const fixes = fixesFrom(a); sc.tries.push({ image: path.basename(image), result: "refused", why: a.mode.why, fixes }); sc.status = "refused"; return { refused: true, why: a.mode.why, fixes }; }
  const base = path.join(dir, `scene-${sc.id}`), line = a.recommend.lineart;
  execFileSync("node", [path.join(here, "trace.mjs"), "trace", image, `${base}.mjs`, "--detail", String(Math.min(4, a.recommend.detail)), "--colours", "12", "--width", "1080", ...(line ? ["--lineart"] : [])], { stdio: "ignore" });
  const draw = Math.round(story.seconds * 0.4), alive = story.seconds - draw;
  if (a.figure) { execFileSync("node", [path.join(here, "autorig.mjs"), "rig", image, `${base}.mjs`, `${base}-rig.json`, "--level", String(a.recommend.level)], { stdio: "ignore" });
    execFileSync("node", [path.join(here, "autorig.mjs"), "animate", `${base}.mjs`, `${base}-rig.json`, `${base}.mp4`, "--draw", String(draw), "--alive", String(alive)], { stdio: "ignore" }); }
  else execFileSync("node", [path.join(here, "trace.mjs"), "animate", `${base}.mjs`, `${base}.mp4`, "--seconds", String(draw + 2), "--hold", String(alive - 2)], { stdio: "ignore" });
  sc.tries.push({ image: path.basename(image), result: "accepted", retention: a.fidelity.retention }); sc.status = "done"; sc.video = path.basename(`${base}.mp4`); sc.image = path.basename(image);
  return { video: `${base}.mp4`, retention: a.fidelity.retention, rig: !!a.figure };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, file, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !rest[i - 1]?.startsWith("--")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, all = (n) => rest.flatMap((a, i) => (a === `--${n}` ? [rest[i + 1]] : [])), die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "new" && file) { if (fs.existsSync(file)) die(`${file} exists; not overwriting`); const s = newStory({ idea: flag("idea"), character: flag("character"), scenes: all("scene"), style: flag("style", "flat"), seconds: Number(flag("seconds", 8)) }); save(file, s); console.log(`${file}: ${s.scenes.length} scenes\nnext: ${next(s)}`); }
    else if (cmd === "prompt" && file) { const s = load(file), n = Number(pos[0] ?? s.scenes.find((x) => x.status !== "done")?.id); console.log(promptFor(s, n)); }
    else if (cmd === "add" && file && pos.length === 2) { const s = load(file), sc = s.scenes.find((x) => x.id === Number(pos[0])); if (!sc) die(`no scene ${pos[0]}`); const dir = path.dirname(path.resolve(file)), dest = path.join(dir, `scene-${sc.id}-picture${path.extname(pos[1])}`);
      fs.copyFileSync(pos[1], dest); const r = await animateScene(s, dir, sc, dest); save(file, s);
      console.log(r.refused ? `scene ${sc.id} refused: ${r.why}\nask again with: story.mjs prompt ${file} ${sc.id}   (it now includes: ${r.fixes.join("; ")})` : `scene ${sc.id} animated: ${r.video} (detail kept ${Math.round(r.retention * 100)}%${r.rig ? ", rigged" : ", whole picture"})`); console.log(`next: ${next(s)}`); }
    else if (cmd === "status" && file) { const s = load(file); console.log(`${s.idea}\n${s.character}\n`); for (const sc of s.scenes) console.log(`  ${sc.id}. [${sc.status}] ${sc.text}${sc.tries.length ? `  (${sc.tries.length} tr${sc.tries.length > 1 ? "ies" : "y"})` : ""}`); console.log(`\nnext: ${next(s)}`); }
    else if (cmd === "film" && file && pos[0]) { const s = load(file), dir = path.dirname(path.resolve(file)), left = s.scenes.filter((x) => x.status !== "done"); if (left.length) die(`not finished: scene ${left.map((x) => x.id).join(", ")}`);
      const vids = s.scenes.map((x) => path.join(dir, x.video)), d = (v) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v], { encoding: "utf8" })), X = 0.6;
      const [FW, FH] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", vids[0]], { encoding: "utf8" }).trim().split(",").map(Number);   // the first scene sets the frame
      const inputs = vids.flatMap((v) => ["-i", v]), norm = vids.map((_, i) => `[${i}:v]scale=${FW}:${FH}:force_original_aspect_ratio=decrease,pad=${FW}:${FH}:(ow-iw)/2:(oh-ih)/2:color=#f4ecdc,setsar=1,fps=30,format=yuv420p[v${i}]`);
      let chain = "[v0]", off = 0, g = [...norm]; for (let i = 1; i < vids.length; i++) { off += d(vids[i - 1]) - X; g.push(`${chain}[v${i}]xfade=transition=fade:duration=${X}:offset=${off.toFixed(3)}[x${i}]`); chain = `[x${i}]`; }
      execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...inputs, "-filter_complex", g.join(";"), "-map", vids.length > 1 ? chain : "[v0]", "-c:v", "libx264", "-crf", "16", pos[0]]);
      const { checkFlash } = await import("./check-flash.mjs"), r = await checkFlash(pos[0]); console.log(JSON.stringify({ film: pos[0], scenes: vids.length, flash: r.pass })); if (!r.pass) die("flash check failed", 3); }
    else die(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   story.mjs")).map((l) => l.slice(3)).join("\n"), 2);
  } catch (e) { die(e.message); }
}
