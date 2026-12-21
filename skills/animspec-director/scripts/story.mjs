#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// A short film, scene by scene, from one idea: the skill writes each scene's image prompt (one character bible keeps the
// character the same), the user makes the picture with any image generator, the skill checks it (analyze: trace limits),
// refines the prompt when a picture is refused, animates accepted scenes (trace: draw-on, then alive), says what's next,
// and stitches the finished scenes into one film. story.json remembers where you are.
//
//   story.mjs new    <story.json> --idea "..." --bible bible.md --storyboard storyboard.md --scene "..." [--scene "..."]... [--style flat|lineart] [--seconds 8]
//                    (--character "..." still works for prompts; the film needs the approved bible and storyboard: preprod.mjs)
//   story.mjs prompt <story.json> [scene]     the image prompt for a scene (default: the next one that needs a picture)
//   story.mjs add    <story.json> <scene> <image>   check the picture; refused -> a refined prompt; accepted -> animate the scene
//   story.mjs use    <story.json> <scene> <character|pixel|stickman|diagram|trace>   change how a scene is made (the user decides)
//   story.mjs done   <story.json> <scene> <video.mp4>   a scene built with another skill is finished
//   story.mjs feedback <story.json> <scene|all> "<note>" --size small|medium|large   remember a note; small/medium reopen the scene, large is a capability gap
//   story.mjs done   ... [--fixes 1,2]          a new version of the scene (earlier versions kept), closing those notes
//   story.mjs status <story.json>             every scene's state, the feedback, and the one next step
// Most scenes need NO picture: new suggests, for each scene, whether our own skills can draw it (character rigs, pixel
// sprites, stickmen, pen diagrams) or it needs a picture to trace, with the reason. --no-pictures: no image generator.
//   story.mjs film   <story.json> <out.mp4> [--transition fade] [--cuts 3:wipeleft,4:circleopen] [--audio final.wav] [--overlap 0.6]
//                    the finished scenes joined (when every scene is done), sound under them, flash-checked
// The agent writes the idea, the character bible and the scenes WITH the user; the script keeps them consistent.
// Rights: the idea must be original: no existing characters, franchises, logos, or "in the style of" a named artist.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { ffmpegSync, ffprobeSync } from "./ff.mjs"; import { fileURLToPath, pathToFileURL } from "node:url";
import { checkPreproduction } from "./preprod.mjs";

export const STYLES = {
  flat: "A flat-colour cartoon illustration: bold, clean, dark outlines around every shape and solid colour fills (no gradients, no soft shading, no texture, no glow).",
  lineart: "Clean black ink line art on white paper: confident outlines and a few solid black areas, no grey shading, no colour, no texture.",
};
const AVOID = "No text, no logos, no watermark, no lightning, sparks or glow effects, no photorealism, no busy or detailed background, not in the style of any named artist, studio or existing franchise.";
// a light first check; the agent's look at the idea is the real gate
export const KNOWN = /\b(goku|vegeta|naruto|pikachu|pok[eé]mon|mario|luigi|sonic|mickey|minnie|donald duck|batman|superman|spider-?man|iron man|elsa|shrek|simpson|spongebob|zelda|link|kirby|disney|pixar|marvel|dc comics|ghibli|toriyama|miyazaki)\b/i;

/** The ways a scene can be made. Most need no picture: the other skills draw in code. */
export const METHODS = {
  character: { skill: "animspec-character", good: "a cartoon character doing simple things (wave, dance, talk, point, hop) in one of the eras", picture: false },
  pixel: { skill: "animspec-pixel-sprite", good: "anything 16-bit: a game screen, sprites, a tile scene, a puzzle, Mode 7", picture: false },
  stickman: { skill: "animspec (stickman primitive)", good: "quick figures, crowds, a presenter pointing at something", picture: false },
  diagram: { skill: "animspec-character (pen drawings) / animspec primitives", good: "shapes, maps, routes, geometry, charts, a diagram drawing itself", picture: false },
  trace: { skill: "a picture (from an image generator or the user) + trace", good: "a specific look the user has in mind, detailed scenery or props the pens can't draw; flat-colour or line-art pictures only", picture: true },
};
const RULES = [
  [/\b(pixel|8-?bit|16-?bit|snes|retro game|arcade|sprite|tile|platformer|rpg|mode ?7)\b/i, "pixel", "it asks for a 16-bit or game look"],
  [/\b(chart|graph|diagram|map|route|geometry|shape|cube|tesseract|timeline|data)\b/i, "diagram", "it's a diagram or shapes, which the pen draws on exactly"],
  [/\b(crowd|stick ?(figure|man)|audience|presenter points?)\b/i, "stickman", "quick figures or a crowd"],
  [/\b(detailed|realistic|ornate|intricate|landscape|cityscape|castle|forest|lighthouse|scenery|specific look|my (drawing|picture|art))\b/i, "trace", "it needs a detailed or specific picture the pens can't draw"],
  [/\b(wav(e|es|ing)|danc|talk|speak|sing|point|hop|jump|nod|bow|walk|stand(s|ing)?|celebrat)/i, "character", "a character doing a simple action is what the rigs do"],
];
/** Suggest a method for a scene, with the reason. The agent shows these and the user decides. */
export function route(text, { pictures = true } = {}) {
  for (const [re, m, why] of RULES) if (re.test(text)) { if (m === "trace" && !pictures) return { method: "character", why: `${why}, but no image generator: draw a simpler version with a pen character and a drawn set`, alternatives: ["diagram"] }; return { method: m, why, alternatives: Object.keys(METHODS).filter((k) => k !== m && (pictures || !METHODS[k].picture)).slice(0, 2) }; }
  return { method: "character", why: "nothing calls for a picture: a pen character and a drawn set can carry it", alternatives: pictures ? ["trace", "stickman"] : ["stickman", "diagram"] };
}
/** Feedback, sized. small: a setting (timing, colour, position, wording) -> edit and re-render that scene. medium: an asset
 *  (redraw a character, swap a prop or set) -> rebuild it, re-render the scenes that use it. large: something the tools
 *  can't do yet -> record a capability gap (an issue) and offer the closest thing they can do now. The agent judges the
 *  size with the user; the story remembers every note, its size and whether it's done. */
export const SIZES = { small: "edit the scene's settings and re-render that scene", medium: "rebuild the asset, then re-render every scene that uses it", large: "record a capability gap (an issue); offer the closest thing possible today" };
export function addFeedback(story, scene, note, size) {
  if (!SIZES[size]) throw new Error(`size: ${Object.keys(SIZES).join(", ")}`); if (scene !== "all" && !story.scenes.some((x) => x.id === scene)) throw new Error(`no scene ${scene}`);
  story.feedback ??= []; const fb = { n: story.feedback.length + 1, scene, note, size, status: size === "large" ? "gap" : "open", plan: SIZES[size] }; story.feedback.push(fb);
  if (size !== "large") for (const sc of story.scenes) if (scene === "all" || sc.id === scene) if (sc.status === "done") sc.status = "revising";
  return fb;
}
const load = (f) => JSON.parse(fs.readFileSync(f, "utf8")), save = (f, s) => fs.writeFileSync(f, JSON.stringify(s, null, 1) + "\n");
export function newStory({ idea, character, scenes, style = "flat", seconds = 8, pictures = true, bible, storyboard, bibleText }) {
  if (bibleText && !character) character = castLook(bibleText);   // the bible's Look lines become the prompt's character
  for (const [k, v] of Object.entries({ idea, character })) if (!v) throw new Error(`--${k} is required${k === "character" ? " (or --bible bible.md)" : ""}`);
  if (!scenes?.length) throw new Error("add at least one --scene");
  const hit = [idea, character, ...scenes].join(" ").match(KNOWN); if (hit) throw new Error(`"${hit[0]}" names an existing character, franchise or artist: describe an original character instead`);
  if (!STYLES[style]) throw new Error(`style: ${Object.keys(STYLES).join(" or ")}`);
  return { format: "animspec-story/1", idea, character, ...(bible ? { bible } : {}), ...(storyboard ? { storyboard } : {}), style, seconds, pictures, scenes: scenes.map((text, i) => { const r = route(text, { pictures }); return { id: i + 1, text, method: r.method, why: r.why, alternatives: r.alternatives, status: r.method === "trace" ? "needs picture" : "to build", tries: [] }; }) };
}
/** The cast as one line for image prompts: each character's name, silhouette, colour, prop and style from bible.md. */
export function castLook(text) {
  const cast = text.split(/^## /m).slice(1).map((b) => { const [name, ...rest] = b.split("\n"); const f = Object.fromEntries(rest.map((l) => /^\s*[-*]?\s*\**(silhouette|colour|prop|style)\**\s*:\s*(.+)$/i.exec(l)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2].trim()])); return { name: name.trim(), f }; }).filter((c) => !/^the user's answer$/i.test(c.name) && Object.keys(c.f).length);
  return cast.map((c) => `${c.name}: ${[c.f.silhouette, c.f.colour && `signature colour ${c.f.colour}`, c.f.prop, c.f.style].filter(Boolean).join(", ")}`).join("; ");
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
const next = (story) => { const fb = (story.feedback ?? []).find((x) => x.status === "open"); if (fb) return `feedback #${fb.n} (${fb.size}, scene ${fb.scene}): "${fb.note}": ${fb.plan}; then \`story.mjs done <story.json> ${fb.scene === "all" ? "<scene>" : fb.scene} <video.mp4> --fixes ${fb.n}\``;
  const s = story.scenes.find((x) => x.status !== "done"); if (!s) return "every scene is done: story.mjs film <story.json> <out.mp4>";
  if (s.method && s.method !== "trace") return `scene ${s.id}: build it with ${METHODS[s.method].skill} (${s.method}: ${s.why}); then \`story.mjs done <story.json> ${s.id} <video.mp4>\` (or \`story.mjs use <story.json> ${s.id} trace\` to make it from a picture instead)`;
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

/** Transitions between scenes (ffmpeg xfade). No fade to white: a full-frame jump to white is the classic flash. */
export const TRANSITIONS = ["fade", "fadeblack", "dissolve", "wipeleft", "wiperight", "wipeup", "wipedown", "slideleft", "slideright", "smoothleft", "smoothright", "circleopen", "circleclose", "radial", "hblur"];
/** Join the finished scenes into one film. transition: between every scene; cuts: { "3": "wipeleft" } for the cut INTO a
 *  scene (by id or number); audio: a finished sound file (animspec-audio) laid under it (the picture decides the length).
 *  Written as <out>.unchecked.mp4 and named only if it passes the flash check; with sound, its loudness is measured. */
export async function filmStory(file, out, { transition = "fade", cuts = {}, audio, overlap = 0.6 } = {}) {
  const s = load(file), dir = path.dirname(path.resolve(file)); checkPreproduction({ storyboard: s.storyboard, bible: s.bible, story: true, production: s.production, section: s.section }, (f) => path.resolve(dir, f));   // the film is a final: bible and storyboard approved
  const left = s.scenes.filter((x) => x.status !== "done"); if (left.length) throw new Error(`not finished: scene ${left.map((x) => x.id).join(", ")}`);
  for (const t of [transition, ...Object.values(cuts)]) if (!TRANSITIONS.includes(t)) throw new Error(`transition "${t}": ${TRANSITIONS.join(", ")}`);
  const vids = s.scenes.map((x) => path.join(dir, x.video)), d = (v) => Number(ffprobeSync(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v], { encoding: "utf8" })), X = overlap;
  const [FW, FH] = ffprobeSync(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", vids[0]], { encoding: "utf8" }).trim().split(",").map(Number);   // the first scene sets the frame
  const inputs = vids.flatMap((v) => ["-i", v]), norm = vids.map((_, i) => `[${i}:v]scale=${FW}:${FH}:force_original_aspect_ratio=decrease,pad=${FW}:${FH}:(ow-iw)/2:(oh-ih)/2:color=#f4ecdc,setsar=1,fps=30,format=yuv420p[v${i}]`);
  let chain = "[v0]", off = 0; const g = [...norm], used = [];
  for (let i = 1; i < vids.length; i++) { off += d(vids[i - 1]) - X; const t = cuts[s.scenes[i].id] ?? cuts[String(i + 1)] ?? transition; used.push(t); g.push(`${chain}[v${i}]xfade=transition=${t}:duration=${X}:offset=${off.toFixed(3)}[x${i}]`); chain = `[x${i}]`; }
  const length = vids.reduce((a, v) => a + d(v), 0) - X * (vids.length - 1), tmp = out.replace(/\.mp4$/i, "") + ".unchecked.mp4";
  const snd = audio ? ["-i", path.resolve(audio)] : [], amap = audio ? ["-map", `${vids.length}:a:0`, "-af", "apad", "-c:a", "aac", "-b:a", "192k", "-t", length.toFixed(3)] : [];
  ffmpegSync(["-nostdin", "-v", "error", "-y", ...inputs, ...snd, "-filter_complex", g.join(";"), "-map", vids.length > 1 ? chain : "[v0]", ...amap, "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", tmp]);
  const { checkFlash } = await import("./check-flash.mjs"), r = await checkFlash(tmp); if (!r.pass) return { film: tmp, pass: false, hits: r.hits.slice(0, 5) };
  fs.renameSync(tmp, out); let loudness = null; if (audio) { const { measure } = await import("./audio.mjs"); loudness = measure(out); }
  return { film: out, pass: true, scenes: vids.length, seconds: +length.toFixed(3), transitions: used, ...(loudness ? { loudness } : {}) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, file, ...rest] = process.argv.slice(2), pos = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1]?.startsWith("--") && rest[i - 1] !== "--no-pictures")), flag = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; }, all = (n) => rest.flatMap((a, i) => (a === `--${n}` ? [rest[i + 1]] : [])), die = (m, c = 1) => { console.error(m); process.exit(c); };
  try {
    if (cmd === "new" && file) { if (fs.existsSync(file)) die(`${file} exists; not overwriting`); const s = newStory({ idea: flag("idea"), character: flag("character"), bible: flag("bible"), storyboard: flag("storyboard"), bibleText: flag("bible") ? fs.readFileSync(path.resolve(path.dirname(path.resolve(file)), flag("bible")), "utf8") : undefined, scenes: all("scene"), style: flag("style", "flat"), seconds: Number(flag("seconds", 8)), pictures: !rest.includes("--no-pictures") }); save(file, s);
      console.log(`${file}: ${s.scenes.length} scenes${s.pictures ? "" : " (no image generator: our own skills only)"}\n`); for (const sc of s.scenes) console.log(`  ${sc.id}. ${sc.method.padEnd(9)} ${sc.text}\n     why: ${sc.why}; or: ${sc.alternatives.join(", ")}`); console.log(`\nShow these to the user and agree each scene's method (story.mjs use <story.json> <scene> <method>).\nnext: ${next(s)}`); }
    else if (cmd === "prompt" && file) { const s = load(file), n = Number(pos[0] ?? s.scenes.find((x) => x.status !== "done")?.id); console.log(promptFor(s, n)); }
    else if (cmd === "add" && file && pos.length === 2) { const s = load(file), sc = s.scenes.find((x) => x.id === Number(pos[0])); if (!sc) die(`no scene ${pos[0]}`); const dir = path.dirname(path.resolve(file)), dest = path.join(dir, `scene-${sc.id}-picture${path.extname(pos[1])}`);
      fs.copyFileSync(pos[1], dest); const r = await animateScene(s, dir, sc, dest); save(file, s);
      console.log(r.refused ? `scene ${sc.id} refused: ${r.why}\nask again with: story.mjs prompt ${file} ${sc.id}   (it now includes: ${r.fixes.join("; ")})` : `scene ${sc.id} animated: ${r.video} (detail kept ${Math.round(r.retention * 100)}%${r.rig ? ", rigged" : ", whole picture"})`); console.log(`next: ${next(s)}`); }
    else if (cmd === "use" && file && pos.length === 2) { const s = load(file), sc = s.scenes.find((x) => x.id === Number(pos[0])); if (!sc) die(`no scene ${pos[0]}`); if (!METHODS[pos[1]]) die(`method: ${Object.keys(METHODS).join(", ")}`); if (pos[1] === "trace" && s.pictures === false) die("this story has no image generator (--no-pictures)"); sc.method = pos[1]; sc.why = "chosen by the user"; sc.status = pos[1] === "trace" ? "needs picture" : "to build"; save(file, s); console.log(`scene ${sc.id}: ${pos[1]}\nnext: ${next(s)}`); }
    else if (cmd === "done" && file && pos.length === 2) { const s = load(file), sc = s.scenes.find((x) => x.id === Number(pos[0])); if (!sc) die(`no scene ${pos[0]}`); const dir = path.dirname(path.resolve(file));
      sc.version = (sc.version ?? 0) + 1; const dest = path.join(dir, `scene-${sc.id}-v${sc.version}.mp4`); fs.copyFileSync(pos[1], dest); (sc.versions ??= []).push(path.basename(dest)); sc.status = "done"; sc.video = path.basename(dest);   // every version kept, to compare
      for (const n of String(flag("fixes", "")).split(",").filter(Boolean).map(Number)) { const fb = (s.feedback ?? []).find((x) => x.n === n); if (fb) { fb.status = "applied"; fb.version = sc.version; } }
      save(file, s); console.log(`scene ${sc.id} v${sc.version} done${sc.versions.length > 1 ? ` (earlier: ${sc.versions.slice(0, -1).join(", ")})` : ""}\nnext: ${next(s)}`); }
    else if (cmd === "feedback" && file && pos.length >= 2) { const s = load(file), scene = pos[0] === "all" ? "all" : Number(pos[0]), fb = addFeedback(s, scene, pos.slice(1).join(" "), flag("size", "small")); save(file, s);
      console.log(`feedback #${fb.n} (${fb.size}) on scene ${fb.scene}: ${fb.plan}${fb.size === "large" ? "\nthis is a capability gap: file it (gh issue, label 'skill idea' or 'shared kit') and tell the user the closest thing possible today" : ""}\nnext: ${next(s)}`); }
    else if (cmd === "status" && file) { const s = load(file); console.log(`${s.idea}\n${s.character}\n`); for (const sc of s.scenes) console.log(`  ${sc.id}. [${sc.status}] (${sc.method ?? "trace"}) ${sc.text}${sc.tries.length ? `  (${sc.tries.length} tr${sc.tries.length > 1 ? "ies" : "y"})` : ""}`); if (s.feedback?.length) { console.log("\nfeedback:"); for (const fb of s.feedback) console.log(`  #${fb.n} [${fb.status}] (${fb.size}) scene ${fb.scene}: ${fb.note}${fb.version ? ` (fixed in v${fb.version})` : ""}`); }
      console.log(`\nnext: ${next(s)}`); }
    else if (cmd === "film" && file && pos[0]) { const cuts = Object.fromEntries((flag("cuts") ?? "").split(",").filter(Boolean).map((x) => x.split(":")));
      const r = await filmStory(file, pos[0], { transition: flag("transition") ?? "fade", cuts, audio: flag("audio"), overlap: Number(flag("overlap") ?? 0.6) }); console.log(JSON.stringify(r)); if (!r.pass) die("flash check failed: kept " + r.film, 3); }
    else die(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   story.mjs")).map((l) => l.slice(3)).join("\n"), 2);
  } catch (e) { die(e.message); }
}
