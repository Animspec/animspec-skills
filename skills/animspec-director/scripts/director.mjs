#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// director.mjs: animspec-director. A treatment first, a capability map of the whole kit, casting per section, and one
// handoff file (production.json) that every building skill's project points at, so a production that crosses skills
// has one plan and one preproduction check.
//
//   director.mjs route "<brief>" [--input dir]... [--forge auto|never|always] [--level auto|classic|enhanced|cinematic]   optional world advice
//   director.mjs map [--json] [--skills dir]... [--packs packs]       what the kit can do, grouped by what a director needs
//   director.mjs treatment new   <treatment.md> [--title T] [--runtime 180]   a skeleton: the four questions come first
//   director.mjs treatment check <treatment.md> [--skills dir]...     every missing piece, named (exit 3)
//   director.mjs board   <production.json|treatment.md> <storyboard.md>  a storyboard skeleton with a section column
//   director.mjs handoff <treatment.md> <production.json> [--storyboard storyboard.md] [--bible bible.md] [--story]
//   director.mjs check   <production.json>                            the one preproduction check (exit 3)
//   director.mjs link    <project.json> <production.json> <section>   point a skill's project at the production
//
// A section's project sets "production" (a path from the project to production.json) and "section"; its final render
// then runs checkProduction instead of its own direction, bible and storyboard checks. Drafts need none of it.
import { forgeAvailable, worldRoute } from "./world.mjs";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PRIMITIVES, KIT_NAMES, VOCABULARY_VERSION } from "animspec";
import { GROUPS, BOARD_METHODS, parseTreatment, productionFrom, checkProduction } from "./preprod.mjs";
import { die, readJson, writeJson } from "./lib.mjs";

export { GROUPS };

/** Where each animspec primitive sits in a director's terms: its category first, then a few by name. */
const BY_CATEGORY = { sprite: "performers", "signal-bars": "the song made visible", "signal-line": "the song made visible", geometry: "abstract space", motion: "camera", text: "words", structure: "abstract space" };
const BY_TYPE = {
  spectrum: "the song made visible", gridhorizon: "places", tunnel: "places", image: "places", tetris: "places",
  particles: "atmosphere", emitter: "atmosphere", plasma: "atmosphere", noise: "atmosphere", flash: "atmosphere", burst: "atmosphere", rain: "atmosphere",
  halftone: "comic language", dither: "comic language", "speed-lines": "comic language",
  "line-chart": "words", graph: "words", pie: "words", "data-bars": "words", figure: "words", timeline: "words", "diagram-build": "words", grid: "abstract space",
};
/** The kit's makers (scripts/), by group. */
const KIT = {
  performers: ["rigfile.mjs (rig-file characters animspec draws)", "pen.mjs / character.mjs (Pen characters in a cartoon era)", "body.mjs / face.mjs (named parts)", "sprite.mjs (pixel sprites)", "trace.mjs / autorig.mjs (a picture comes alive)"],
  places: ["layers.mjs (reusable sets, masks and parallax)", "staging.mjs (camera, contact, layer order and motion checks)", "tilemap.mjs / scene.mjs (any 16-bit screen: a field, a side-scroller, a title screen)", "collage.mjs (licensed pictures traced into moody tones)"],
  "abstract space": ["mathviz.mjs (exact math and science drawings)", "look.mjs (direction stills)"],
  "the song made visible": ["track.mjs (the signal track: bands, beats, visemes)", "analyze.mjs (a song's sections and beats)"],
  words: ["slides.mjs", "charts.mjs", "script.mjs (sourced claims)", "lessons.mjs"],
  "comic language": ["comic.mjs (pages, balloons, the motion comic)"],
  atmosphere: ["fx.mjs (flash-safe pixel effects)"],
  camera: ["the spec's camera (static, pan, zoom, push, parallax with layer depth) and sequence clips with transitions: every skill"],
};
/** The animspec skills a production can cast, by the groups they cover. Unknown installed skills go under "other". */
const SKILLS = {
  "animspec-atelier": ["abstract space", "atmosphere"],
  "animspec-world": ["places", "performers", "camera"],
  "animspec-background": ["places", "camera"],
  "animspec-staging": ["performers", "places"],
  "animspec-character": ["performers"], "animspec-pixel-sprite": ["performers", "places"], "animspec-game-trailer": ["places", "performers", "words"],
  "animspec-comic": ["comic language", "words"], "animspec-music-video": ["the song made visible", "abstract space", "camera", "atmosphere"],
  "animspec-trace": ["performers", "places"], "animspec-math": ["abstract space"], "animspec-data-story": ["words"], "animspec-slides": ["words"],
  "animspec-documentary": ["words", "places"], "animspec-lesson": ["performers", "words"], "animspec-podcast": ["performers", "the song made visible"],
  "animspec-editor": [], "animspec-audio": [], "animspec-director": [],
};

const here = path.dirname(fileURLToPath(import.meta.url));
/** Folders that may hold installed skills: given ones, the project's, the user's, and beside this skill. */
export function skillDirs(extra = []) {
  return [...extra, path.resolve(".claude/skills"), path.join(os.homedir(), ".claude/skills"), path.resolve(".agents/skills"), path.join(os.homedir(), ".agents/skills"), path.resolve(here, "../.."), path.resolve(here, "../../../skills")]
    .filter((d, i, a) => a.indexOf(d) === i && fs.existsSync(d));
}

/** The installed animspec-* skills: name, description, groups. */
export function installedSkills(dirs) {
  const found = new Map();
  for (const d of dirs) for (const name of fs.readdirSync(d)) {
    const md = path.join(d, name, "SKILL.md");
    if (!/^animspec-/.test(name) || found.has(name) || !fs.existsSync(md)) continue;
    const text = fs.readFileSync(md, "utf8"), description = (/^description:\s*"?(.*?)"?\s*$/m.exec(text)?.[1] ?? "").trim();
    found.set(name, { name, description, groups: SKILLS[name] ?? ["other"], at: path.join(d, name) });
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const onPath = (cmd) => { try { execFileSync(cmd, ["--help"], { stdio: "ignore", timeout: 5000 }); return true; } catch (e) { return e.code !== "ENOENT" && e.status !== undefined; } };

/** The capability map: every primitive and kit, installed skills, packs and local tools, grouped for a director. */
export function capabilityMap({ skills: extra = [], packs = "packs" } = {}) {
  const groups = Object.fromEntries(GROUPS.map((g) => [g, { primitives: [], kit: KIT[g] ?? [], skills: [], packs: [] }]));
  for (const p of PRIMITIVES) groups[BY_TYPE[p.type] ?? BY_CATEGORY[p.category] ?? "abstract space"].primitives.push(p.type);
  const skills = installedSkills(skillDirs(extra));
  for (const s of skills) for (const g of s.groups) groups[g]?.skills.push(s.name);
  const packList = [];
  if (fs.existsSync(packs)) for (const d of fs.readdirSync(packs)) {
    const f = path.join(packs, d, "pack.json"); if (!fs.existsSync(f)) continue;
    try { const pk = readJson(f), rig = Object.values(pk.parts ?? {}).some((x) => x.kind === "rig"); const g = pk.kind === "character" || rig ? "performers" : "places"; packList.push({ dir: path.join(packs, d), name: pk.name ?? d, kind: pk.kind, style: pk.style ?? "", group: g }); groups[g].packs.push(pk.name ?? d); } catch { /* not a pack */ }
  }
  const tools = Object.fromEntries(["ffmpeg", "kokoro", "whisper", "whisper-cli"].map((t) => [t, onPath(t)]));
  tools["@animspec/forge"] = forgeAvailable();
  return { vocabulary: VOCABULARY_VERSION, groups, skills, packs: packList, kits: KIT_NAMES, tools,
    connectors: "Music, voice and image services connected to the agent (Suno, image generators) are the agent's own tools: list the ones you have in the treatment yourself." };
}

/** The map as markdown, for the agent to read and to show the user. */
export function mapMarkdown(m) {
  const lines = [`# What the kit can do (animspec vocabulary ${m.vocabulary})`, ""];
  for (const [g, v] of Object.entries(m.groups)) {
    lines.push(`## ${g}`, "");
    if (v.skills.length) lines.push(`- skills: ${v.skills.join(", ")}`);
    if (v.kit.length) lines.push(`- kit: ${v.kit.join("; ")}`);
    if (v.primitives.length) lines.push(`- primitives: ${v.primitives.join(", ")}`);
    if (v.packs.length) lines.push(`- packs here: ${v.packs.join(", ")}`);
    lines.push("");
  }
  lines.push("## Installed skills", "", ...(m.skills.length ? m.skills.map((s) => `- **${s.name}** (${s.groups.join(", ") || "sound"}): ${s.description.slice(0, 220)}`) : ["- none found: pass --skills <folder>"]), "");
  lines.push("## Tools here", "", `- ${Object.entries(m.tools).map(([k, v]) => `${k} ${v ? "yes" : "no"}`).join(", ")}`, `- ${m.connectors}`, "", `Methods a section can use: ${BOARD_METHODS.join(", ")}.`, "");
  return lines.join("\n");
}

export function treatmentSkeleton({ title = "Untitled", runtime } = {}) {
  return `# Treatment: ${title}

${runtime ? `runtime: ${runtime}\n\n` : ""}Ask these first, and quote the answers before proposing anything.

## Questions

- What does the song or story mean to you?
- How should it feel?
- What references do you love?
- What should it never be?

## The user's answer

## Directions

Three directions that draw on different parts of the kit (node scripts/director.mjs map). Groups: ${GROUPS.join(", ")}.

### A.

groups:
skills:

### B.

groups:
skills:

### C.

groups:
skills:

## The user's pick

## Concept

## Director's statement

## Visual direction

motif:
colour:

## Sections

| section | from | to | moment | skill | method |
|---|---|---|---|---|---|
| intro | 0 | 15 |  | animspec-music-video | title |

Methods: ${BOARD_METHODS.join(", ")}.
`;
}

/** Treatment problems, plus skills the treatment casts that aren't installed (when skills were found at all). */
export function checkTreatment(text, { skills } = {}) {
  const t = parseTreatment(text), installed = skills ? new Set(skills.map((s) => s.name)) : null;
  if (installed?.size) {
    for (const c of t.sections) if (/^animspec-/.test(c.skill) && !installed.has(c.skill)) t.problems.push(`section ${c.id}: ${c.skill} is not installed here (install it, or cast another skill)`);
    for (const d of t.directions) for (const s of d.skills) if (!installed.has(s.toLowerCase())) t.problems.push(`direction "${d.label}": ${s} is not installed here`);
  }
  return t;
}

/** A storyboard skeleton with one row per section, the section in the seventh column. */
export function boardForSections(sections) {
  const rows = sections.map((c, i) => `| ${i + 1} | ${+(c.to - c.from).toFixed(2)}s | ${c.moment.replace(/\|/g, "/")} | - |  | ${c.method} | ${c.id} |`);
  return `# Storyboard\n\nruntime: ${sections.at(-1).to}\n\nOne row per shot; split a section into as many shots as it needs. Each section's shots add up to its length.\n\n| # | length | what we see | who | sound / line | method | section |\n|---|---|---|---|---|---|---|\n${rows.join("\n")}\n\nMethods: ${BOARD_METHODS.join(", ")}. "who" names bible characters, or "-".\n\n## The user's answer\n\n`;
}

/** Points a skill's project (any JSON config with a final-render gate) at the production and its section. */
export function linkProject(projectFile, productionFile, section) {
  const prod = readJson(productionFile), c = prod.sections?.find((x) => x.id === section);
  if (!c) throw new Error(`section "${section}" is not in ${productionFile}: one of ${(prod.sections ?? []).map((x) => x.id).join(", ")}`);
  const p = fs.existsSync(projectFile) ? readJson(projectFile) : {};
  p.production = path.relative(path.dirname(path.resolve(projectFile)), path.resolve(productionFile)).split(path.sep).join("/"); p.section = section;
  fs.mkdirSync(path.dirname(path.resolve(projectFile)), { recursive: true }); writeJson(projectFile, p);
  return { project: projectFile, production: p.production, section, skill: c.skill, from: c.from, to: c.to, method: c.method };
}

async function main(argv) {
  const [cmd, ...rest] = argv, flags = {}, pos = [], bool = new Set(["json", "story"]);
  for (let i = 0; i < rest.length; i++) { if (rest[i].startsWith("--")) { const k = rest[i].slice(2); (flags[k] ??= []).push(bool.has(k) ? true : rest[++i]); } else pos.push(rest[i]); }
  const report = (problems, what) => { if (problems.length) { console.error(`${what} isn't ready:\n- ${problems.join("\n- ")}`); process.exit(3); } };
  if (cmd === "route") {
    if (flags.forge?.length && !flags.forge[0]) die("Missing --forge policy", 2);
    if (flags.level?.length && !flags.level[0]) die("Missing --level choice", 2);
    const brief = pos.join(" ").replace(/\s+/g, " ");
    const replacement = /\b(update|refresh|replace|revise|swap|correct)\b.{0,60}\b(charts?|graphics?|scenes?|shots?|clips?|lower thirds?|title cards?)\b/i.test(brief);
    const handoff = /\b(hand off|handoff|send|prepare|export|deliver|open|import)\b.{0,80}\b((human|video|picture) editor|(to|for) (my|our|the|an) editor|kdenlive|premiere( pro)?|davinci resolve|avid media composer|blender sequencer|nle)\b/i.test(brief);
    const editing = replacement || handoff || /\b(otio|opentimelineio|recut|re-cut|cutdown|rough cut|revised (version|cut)|edit decision list)\b|\b(trim|shorten|reorder|revise|recut|edit|tighten|compare|cut down|re-cut|swap)\b.{0,55}\b(timeline|cut|shots?|clips?|episode|footage|edit|sequence|film|documentary)\b/i.test(brief)
      || flags.input?.some(f => /\.(otio|kdenlive)$/i.test(f));
    const advice = editing ? {
      skill: "animspec-editor",
      reason: replacement ? "Revise a shot in an existing cut" : "Review an existing cut or exchange a timeline",
      next: replacement
        ? "Identify the source cut and locked cues. Regenerate only the affected asset, then compare picture, timing and sound in a new draft."
        : "Preserve the original. Check the project rate and whether the editor needs storyboard timing or linked media.",
      guide: "https://animspec.github.io/otio/" + (replacement ? "#revision" : ""),
    } : worldRoute(brief, { inputs: flags.input, policy: flags.forge?.[0], level: flags.level?.[0] });
    const installed = installedSkills(skillDirs(flags.skills));
    const skillInstalled = advice.skill ? installed.some(s => s.name === advice.skill) : null;
    return console.log(JSON.stringify({ ...advice, skillInstalled }, null, 2));
  }
  if (cmd === "map") { const m = capabilityMap({ skills: flags.skills, packs: flags.packs?.[0] }); return console.log(flags.json ? JSON.stringify(m, null, 1) : mapMarkdown(m)); }
  if (cmd === "treatment" && pos[0] === "new" && pos[1]) { if (fs.existsSync(pos[1])) die(`${pos[1]} exists; not overwriting`); fs.writeFileSync(pos[1], treatmentSkeleton({ title: flags.title?.[0], runtime: flags.runtime?.[0] })); return console.log(`wrote ${pos[1]}: ask the four questions first and quote the answers, then node scripts/director.mjs map`); }
  if (cmd === "treatment" && pos[0] === "check" && pos[1]) { const t = checkTreatment(fs.readFileSync(pos[1], "utf8"), { skills: installedSkills(skillDirs(flags.skills)) }); report(t.problems, "the treatment"); return console.log(JSON.stringify({ ok: true, directions: t.directions.map((d) => d.label), sections: t.sections.map((c) => `${c.id} ${c.from}-${c.to}s ${c.skill}`), motif: t.motif, colour: t.colour })); }
  if (cmd === "board" && pos.length === 2) {
    if (fs.existsSync(pos[1])) die(`${pos[1]} exists; not overwriting`);
    const sections = pos[0].endsWith(".json") ? readJson(pos[0]).sections : parseTreatment(fs.readFileSync(pos[0], "utf8")).sections;
    if (!sections?.length) die(`${pos[0]} has no sections`);
    fs.writeFileSync(pos[1], boardForSections(sections)); return console.log(`wrote ${pos[1]}: fill it in, show the user a sheet (preprod.mjs board sheet), quote their answer`);
  }
  if (cmd === "handoff" && pos.length === 2) {
    const prod = productionFrom(pos[0], pos[1], { storyboard: flags.storyboard?.[0], bible: flags.bible?.[0], story: !!flags.story }); writeJson(pos[1], prod);
    let check = "ok"; try { checkProduction({ production: path.basename(pos[1]) }, (f) => path.resolve(path.dirname(path.resolve(pos[1])), f)); } catch (e) { check = e.message; }
    console.log(`wrote ${pos[1]}: ${prod.sections.length} sections`);
    for (const c of prod.sections) console.log(`  ${c.id}: ${c.from}-${c.to}s ${c.skill} (${c.method}) -> node scripts/director.mjs link ${c.project} ${pos[1]} ${c.id}`);
    return console.log(check === "ok" ? "the production passes its check: build each section with its skill" : `not ready for finals yet:\n${check}`);
  }
  if (cmd === "check" && pos[0]) { const r = checkProduction({ production: path.basename(pos[0]) }, (f) => path.resolve(path.dirname(path.resolve(pos[0])), f)); return console.log(JSON.stringify({ ok: true, ...r })); }
  if (cmd === "link" && pos.length === 3) return console.log(JSON.stringify(linkProject(...pos)));
  die("usage: director.mjs map | route | treatment new|check | board | handoff | check | link (see the header)", 2);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(3); });
