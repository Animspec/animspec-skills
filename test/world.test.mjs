import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { capabilityMap } from "../packages/kit/src/director.mjs";
import {
  inspectWorld,
  forgeAvailable,
  worldRoute,
} from "../packages/kit/src/world.mjs";

test("World is discoverable without changing the core vocabulary", () => {
  const map = capabilityMap({ skills: [path.resolve("skills")] });
  for (const g of ["places", "performers", "camera"])
    assert(map.groups[g].skills.includes("animspec-world"));
  assert.equal(map.tools["@animspec/forge"], forgeAvailable());
  assert(!map.groups.performers.primitives.includes("ext:forge/sprite"));
});
test("route keeps ordinary native art and unrelated briefs independent of installed adapters", () => {
  for (const available of [true, false]) {
    for (const brief of [
      "Draw a pixel courier",
      "one RPG screen",
      "Make a 16-bit tile map",
      "a simple sprite loop",
    ]) {
      const r = worldRoute(brief, { available });
      assert.equal(r.skill, "animspec-pixel-sprite");
      assert.equal(r.forge, "off");
    }
    for (const brief of [
      "pan across the painted harbor",
      "a documentary with a world map",
      "a retro album cover",
      "a chart of multiple income levels",
    ]) {
      assert.equal(worldRoute(brief, { available }).skill, null);
    }
  }
});
test("Director respects explicit opt-out, availability and per-section overrides", () => {
  for (const brief of [
    "A reusable RPG world with connected villages",
    "Export to Tiled",
    "a sprite with per-frame holds",
    "Use Agent Sprite Forge",
    "an explorable valley with portals",
    "a reusable map for both a film and a game",
  ]) {
    const yes = worldRoute(brief, { available: true });
    assert.equal(yes.skill, "animspec-world");
    assert.equal(yes.forge, "use");
    const no = worldRoute(brief, { available: false });
    assert.equal(no.forge, "missing");
    assert.ok(no.fallback);
    assert.equal(
      worldRoute(brief, { available: true, policy: "never" }).forge,
      "off",
    );
  }
  assert.equal(
    worldRoute("A game world without Forge", { available: true }).forge,
    "off",
  );
  assert.equal(
    worldRoute("A pixel loop", { available: true, policy: "always" }).forge,
    "use",
  );
  assert.throws(() => worldRoute("x", { policy: "maybe" }));
});
test("only supplied, recognized packages count. Discovery never executes a module", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "world-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const json = (name, v) =>
    fs.writeFileSync(path.join(dir, name), JSON.stringify(v));
  json("animation.json", { schemaVersion: "3.0" });
  assert.deepEqual(inspectWorld(dir), []);
  json("animation.json", {
    schemaVersion: "3.0",
    fallback: { type: "png-atlas" },
  });
  json("map-bundle.json", { schema: "generate2dmap.map_bundle.v2" });
  json("parallax-plan.json", { schema: "generate2dmap.parallax_plan.v1" });
  assert.deepEqual(
    inspectWorld(dir).map((m) => m.kind),
    ["sprite", "map", "parallax"],
  );
  assert.equal(forgeAvailable(dir), false);
  const plugin = path.join(dir, "node_modules/@animspec/forge");
  fs.mkdirSync(plugin, { recursive: true });
  for (const name of ["index.js", "node.js"])
    fs.writeFileSync(path.join(plugin, name), "throw Error('do not execute')");
  const cmd = path.resolve("skills/animspec-director/scripts/director.mjs");
  const route = (...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [cmd, "route", "Use these files", "--input", dir, ...args],
        { cwd: dir },
      ),
    );
  assert.equal(route().forge, "use");
  assert.equal(route().skillInstalled, true);
  assert.equal(route("--forge", "never").forge, "off");
  assert.doesNotMatch(route("--forge", "never").fallback, /install/);
  assert.equal(
    worldRoute("Use the files", { inputs: [dir], available: false }).forge,
    "missing",
  );
});

test("Director infers performance needs before checking renderer availability", () => {
  for (const [brief, level] of [
    [
      "Create a new detailed fighting video like the enhanced Arcade Final Round with original fighters and a carefully timed high block",
      "enhanced",
    ],
    ["detailed 16-bit characters", "enhanced"],
    ["arcade-quality fighting", "enhanced"],
    ["cinematic pixel art", "cinematic"],
    ["animated RPG adventure", "cinematic"],
    [
      "Make a 24-second cinematic pixel adventure. A harbor keeper releases a tiny firebird to guide a flock home and relight a lighthouse.",
      "cinematic",
    ],
  ]) {
    const choice = worldRoute(brief, { available: true });
    assert.equal(choice.level, level, brief);
    assert.equal(choice.skill, "animspec-world");
    assert.equal(choice.forge, "use");
    assert.equal(worldRoute(brief, { available: false }).forge, "missing");
    for (const suffix of [
      " without @animspec/forge",
      " native only",
      " no plugins",
    ]) {
      const native = worldRoute(brief + suffix, {
        available: true,
        policy: "always",
      });
      assert.equal(native.forge, "off");
      assert.equal(native.level, level);
    }
  }
  assert.equal(worldRoute("one RPG screen").level, "classic");
  assert.equal(
    worldRoute("cinematic documentary about wild birds").level,
    null,
  );
  assert.equal(
    worldRoute("a pixel short film", { level: "classic", available: true })
      .forge,
    "off",
  );
  assert.throws(() => worldRoute("x", { level: "ultra" }));
  const cmd = path.resolve("skills/animspec-director/scripts/director.mjs");
  const parsed = JSON.parse(
    execFileSync(process.execPath, [
      cmd,
      "route",
      "A keeper opens a hand",
      "--level",
      "enhanced",
      "--forge",
      "never",
    ]),
  );
  assert.equal(parsed.skill, "animspec-world");
  assert.equal(parsed.forge, "off");
});
