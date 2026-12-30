#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Project-local Forge discovery and a small world rehearsal. No dependency
// installation, registration, or module execution during inventory or routing.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const resolver = (cwd) => createRequire(path.resolve(cwd, "package.json"));
export function forgeAvailable(cwd = process.cwd()) {
  try {
    const require = resolver(cwd);
    for (const name of ["@animspec/forge", "@animspec/forge/node"])
      require.resolve(name);
    return true;
  } catch {
    return false;
  }
}

export function inspectWorld(dir) {
  const matches = [];
  for (const [file, kind, identify] of [
    [
      "animation.json",
      "sprite",
      (m) => m.schemaVersion === "3.0" && m.fallback?.type === "png-atlas",
    ],
    [
      "map-bundle.json",
      "map",
      (m) => m.schema === "generate2dmap.map_bundle.v2",
    ],
    [
      "parallax-plan.json",
      "parallax",
      (m) => m.schema === "generate2dmap.parallax_plan.v1",
    ],
  ]) {
    const full = path.join(dir, file);
    const stat = fs.lstatSync(full, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile() || stat.size > 8 * 1024 * 1024)
      throw Error("Expected a bounded regular file: " + full);
    const m = JSON.parse(fs.readFileSync(full, "utf8"));
    if (m && identify(m))
      matches.push({
        kind,
        file: full,
        review: m.reviewStatus ?? m.qa?.status ?? "unknown",
      });
  }
  return matches;
}

// Advisory for world/asset decisions only. The production's primary
// specialist (e.g. Game Trailer) can still own the rest of the deliverable.
export function worldRoute(
  brief,
  {
    inputs = [],
    available = forgeAvailable(),
    policy = "auto",
    level = "auto",
  } = {},
) {
  if (!["auto", "never", "always"].includes(policy))
    throw Error("Use --forge auto, never or always");
  if (!["auto", "classic", "enhanced", "cinematic"].includes(level))
    throw Error("Use --level auto, classic, enhanced or cinematic");
  const s = brief.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  const deny =
    policy === "never" ||
    /\b(?:no|avoid|skip|without|don't use|do not use)\s+(?:(?:the|any|agent sprite|external|optional) )*(?:@?animspec[/]forge|forge|plug-?ins?)\b|\bnative(?: tools)?[- ]only\b/.test(
      s,
    );
  const requested =
    policy === "always" ||
    /\b(?:agent sprite forge|animspec[/-]forge|(?:use|with|import|load|from) forge|forge (?:sprites?|atlases?|maps?|assets?|packages?|manifests?))\b/.test(
      s,
    );
  const manifests = inputs.flatMap(inspectWorld);
  const data =
    manifests.length > 0 ||
    /\b(?:map-bundle\.json|parallax-plan\.json)\b/.test(s);
  const pixel =
    /\b(?:pixel|sprites?|16[- ]bit|8[- ]bit|rpg|tile ?maps?|retro game)\b/.test(
      s,
    );
  const world =
    /\b(?:game world|playable map|collision map|collision geometry|navigable|walkable|explorable|reachability|tiled export|export to tiled)\b/.test(
      s,
    ) ||
    /\b(?:reusable|shared|persistent|multi[- ]scene|connected) (?:game )?(?:worlds?|tile ?maps?|maps?|levels?|villages?|towns?)\b/.test(
      s,
    ) ||
    (/\b(?:fantasy|game|quest|adventure|rpg|pixel|sprite)\b/.test(s) &&
      /\b(?:world map|game and (?:a )?film|film and (?:a )?game|(?:multi[- ]scene|multiple|several|connected|reusable|across)\b.{0,45}\b(?:towns?|villages?|locations?))\b/.test(
        s,
      )) ||
    (pixel &&
      /\b(?:portals|spawns|collision|pathfinding|waypoints|named events|per[- ]frame (?:holds|durations)|variable (?:timing|holds|durations))\b/.test(
        s,
      ));
  // Describe the performance independently of the installed renderer.
  const actor =
    /\b(?:characters?|fighters?|heroes|hero|creatures?|sprites?|performers?)\b/.test(
      s,
    );
  const arcade =
    /\b(?:enhanced arcade|arcade[- ]quality (?:fight(?:ing)?|animation|action)|(?:like|match|style of) (?:the )?(?:enhanced )?(?:final round|skybound courier|metro justice|rune bloom))\b/.test(
      s,
    );
  const cinema =
    /\b(?:cinematic|short film|animated (?:short|adventure|rpg adventure)|multi[- ]shot|cut between|tracking shot)\b/.test(
      s,
    );
  const detail =
    /\b(?:detailed|illustrated|hand[- ]drawn|expressive|enhanced|high[- ]detail|pose sheets?|choreograph\w*|windup|timed (?:hit|block|impact)|attack and recovery)\b/.test(
      s,
    );
  const cinematic =
    cinema &&
    (pixel ||
      arcade ||
      world ||
      data ||
      requested ||
      /\bfantasy adventure\b/.test(s));
  const enhanced =
    arcade ||
    /\b(?:animated|turn[- ]based) rpg (?:adventure|battle)\b/.test(s) ||
    (pixel &&
      detail &&
      (actor || /\b(?:pose sheets?|combat|duel|battle)\b/.test(s)));
  const production =
    level !== "auto"
      ? level
      : cinematic
        ? "cinematic"
        : enhanced || data || world || (requested && !deny)
          ? "enhanced"
          : pixel
            ? "classic"
            : null;
  const performance = production === "enhanced" || production === "cinematic";
  const need = data || world || (requested && !deny) || performance;
  const skill = need
    ? "animspec-world"
    : production === "classic"
      ? "animspec-pixel-sprite"
      : null;
  const forge = !need || deny ? "off" : available ? "use" : "missing";
  const reason = deny
    ? "Native-only request takes priority."
    : data
      ? "The supplied package describes a Forge world or sprite."
      : requested
        ? "The brief explicitly requests Forge."
        : world
          ? "The shot needs reusable world data or timed sprite cues."
          : performance
            ? production === "cinematic"
              ? "Plan shot continuity and rehearse the hardest action across cuts."
              : "Register original poses and rehearse contact and recovery."
            : production === "classic"
              ? "Standalone pixel work stays with Pixel Sprite."
              : "No world work identified. Keep the current specialist.";
  const fallback =
    need && (deny || !available)
      ? data || requested
        ? deny
          ? "Preserve the source files. Request a native export and explain any unsupported timing or map data."
          : "Preserve the source files. Explain the import gap and request a compatible export or a local adapter install before claiming a match."
        : performance && !world
          ? "Use native sprite layers and explicit pose durations. Rehearse the same anchors and events. Do not claim a Forge import."
          : "Plan a native Pixel Sprite map or Background set. Mark navigation and game export unverified."
      : null;
  return { skill, level: production, forge, reason, fallback, manifests };
}

// Use the kit host for both registration and rendering. Resolve the optional
// adapter from the calling project, even if the kit has a global install.
export async function rehearse(mapDir, spriteDir, road, dest) {
  if (!forgeAvailable())
    throw Error(
      "Missing project dependency @animspec/forge. See animspec-world setup.",
    );
  const load = (name) =>
    import(pathToFileURL(resolver(process.cwd()).resolve(name)).href);
  const { createCanvas, loadImage } = await load("@napi-rs/canvas");
  const { registerPlugin, validateAnimSpec, drawSpec } =
    await import("animspec");
  const { default: forge, eventsCrossed } = await load("@animspec/forge");
  const { loadMap, loadSprite } = await load("@animspec/forge/node");
  const map = loadMap(mapDir),
    actor = loadSprite(spriteDir),
    sample = map.road(road);
  registerPlugin(forge);
  const assets = { ...map.assets, ...actor.assets },
    images = {};
  for (const [id, bytes] of Object.entries({ ...map.images, ...actor.images }))
    images[id] = await loadImage(bytes);
  const width = Math.min(map.bundle.world.width, 384),
    height = Math.min(map.bundle.world.height, 216);
  const sheet = createCanvas(width * 3, height),
    c = createCanvas(width, height),
    signal = new Float64Array(1);
  const poses = [];
  for (const [i, progress] of [0.2, 0.5, 0.8].entries()) {
    const [x, y] = sample(progress),
      cam = map.camera(x, y, width, height);
    const u = (x - cam.left) / width,
      v = (y - cam.top) / height;
    if (u < 0 || u > 1 || v < 0 || v > 1)
      throw Error("Road sample outside preview at " + progress);
    const t = (actor.clip.totalMs * progress) / 1000;
    const spec = {
      plugins: actor.plugins,
      assets,
      background: "black",
      pixelMode: true,
      layers: [cam.layer, { ...actor.layer, x: u, y: v, scale: 0.5 }],
    };
    const checked = validateAnimSpec(spec);
    if (!checked.valid || checked.errors.length || checked.dropped.length)
      throw Error(JSON.stringify([checked.errors, checked.dropped]));
    drawSpec(
      c.getContext("2d"),
      { width, height },
      {
        t,
        index: Math.round(t * 24),
        values: signal,
        spectrum: signal,
        energy: 0,
        amplitude: 0.5,
      },
      checked.spec,
      {
        assets: images,
        creative: true,
        seed: 37,
        onLayerError: (_, e) => {
          throw e;
        },
      },
    );
    sheet.getContext("2d").drawImage(c, i * width, 0);
    poses.push({ progress, t, x, y, camera: [cam.left, cam.top] });
  }
  fs.writeFileSync(dest, sheet.toBuffer("image/png"), { flag: "wx" });
  return {
    dest,
    road,
    poses,
    mapQA: map.bundle.qa?.status,
    review: actor.reviewStatus,
    events: eventsCrossed(actor.clip, 0, actor.clip.totalMs).map((e) => [
      e.timeMs,
      e.name,
    ]),
  };
}

async function main([cmd, ...args]) {
  if (cmd === "inspect" && args.length)
    return {
      available: forgeAvailable(),
      packages: args.flatMap(inspectWorld),
    };
  if (cmd === "preview" && args.length === 4) return rehearse(...args);
  throw Error(
    "Usage: world.mjs inspect <directories...> | preview <map-dir> <actor-dir> <road-id> <new.png>",
  );
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  main(process.argv.slice(2))
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 3;
    });
