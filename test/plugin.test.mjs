import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { loadImage, createCanvas } from "@napi-rs/canvas";

const root = new URL("../", import.meta.url);
const json = path => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const pkg = json("package.json");
const homepage = "https://animspec.github.io/video-director/";

test("each plugin exposes the complete skills directory and package metadata", () => {
  for (const client of ["cursor", "claude", "codex", "antigravity"]) {
    const plugin = json(`.${client}-plugin/plugin.json`);
    for (const key of ["name", "version", "license"]) {
      assert.equal(plugin[key], pkg[key], `${client}: ${key}`);
    }
    assert.equal(plugin.homepage, homepage, client);
    // Antigravity discovers skills/ by default. Its skills field adds extra directories.
    const automatic = client === "antigravity";
    assert.equal(plugin.skills, automatic ? undefined : "./skills/", client);
    const dir = new URL(plugin.skills ?? "./skills/", root);
    const skills = readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory());
    assert.ok(skills.length >= 16, `${client}: missing skills`);
    for (const { name } of skills) {
      const file = new URL(name + "/SKILL.md", dir);
      assert.ok(statSync(file).isFile(), file.href);
    }
  }
});

test("marketplaces resolve animspec-skills to the repository root", () => {
  for (const [file, source] of [
    [".claude-plugin/marketplace.json", "./"],
    [".agents/plugins/marketplace.json", { source: "local", path: "./" }],
  ]) {
    const market = json(file);
    assert.equal(market.name, "animspec");
    const matches = market.plugins.filter(entry => entry.name === pkg.name);
    assert.equal(matches.length, 1, file);
    assert.deepEqual(matches[0].source, source, file);
  }
});

test("plugin artwork resolves to a square SVG and opaque high-resolution PNG", async () => {
  const cursor = json(".cursor-plugin/plugin.json");
  const claude = json(".claude-plugin/plugin.json");
  const codex = json(".codex-plugin/plugin.json").interface;
  assert.equal(codex.websiteURL, homepage);
  assert.equal(json(".antigravity-plugin/plugin.json").logo, "assets/logo.png");
  assert.equal(cursor.logo, "assets/logo.svg");
  assert.equal(claude.icon, "./assets/logo.png");
  assert.equal(codex.logo, claude.icon);
  assert.equal(codex.composerIcon, claude.icon);
  for (const path of [cursor.logo, claude.icon]) {
    const image = await loadImage(readFileSync(new URL(path, root)));
    const { width, height } = image;
    assert.equal(width, height);
    assert.ok(width >= 512);
    const ctx = createCanvas(width, height).getContext("2d");
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] !== 255) assert.fail(path + " must have an opaque background");
    }
  }
});
