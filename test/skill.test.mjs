import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { selectDetailed, validateAnimSpec } from "animspec";
const skills = fs.readdirSync(new URL("../skills/", import.meta.url).pathname);
for (const name of skills) {
const root = new URL(`../skills/${name}/`, import.meta.url).pathname, md = fs.readFileSync(root + "SKILL.md", "utf8");
test(`${name}: Agent Skills format`, () => {
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md)[1], get = (k) => (new RegExp(`^${k}: (.*)$`, "m").exec(fm)?.[1] ?? "").replace(/^"(.*)"$/, "$1");
  assert.equal(get("name"), path.basename(root)); assert.match(get("name"), /^[a-z0-9]+(-[a-z0-9]+)*$/);
  const raw = (k) => new RegExp(`^${k}: (.*)$`, "m").exec(fm)?.[1] ?? "";
  // Unquoted YAML may not contain ": " or " #"; quoted values may.
  for (const [k, n] of [["description", 1024], ["compatibility", 500]]) assert.ok(get(k).length > 0 && get(k).length <= n && (/^".*"$/.test(raw(k)) || !/: | #/.test(raw(k))), `${k} ${get(k).length}`);
  assert.ok(md.split("\n").length < 500);
});
test(`${name}: requires final video review`, () => {
  assert.match(md, /Required before delivering a final video/);
  assert.match(md, /scripts\/review\.mjs/);
});
test(`${name}: links and script names resolve`, () => {
  for (const f of ["SKILL.md", ...(fs.existsSync(root + "references") ? fs.readdirSync(root + "references") : []).map((x) => `references/${x}`)]) {
    const t = fs.readFileSync(root + f, "utf8");
    for (const [, l] of t.matchAll(/\]\(((?!https?:)[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(root, path.dirname(f), l)), `${f}: ${l}`);
    for (const [, s] of t.matchAll(/scripts\/([a-z-]+\.mjs)/g)) assert.ok(fs.existsSync(`${root}scripts/${s}`), s);
  }
});
test(`${name}: spec snippets validate unchanged and stay in their selection`, () => {
  let n = 0;
  const same = (a, b, p) => (a && typeof a === "object" ? Object.keys(a).forEach((k) => same(a[k], b?.[k], `${p}.${k}`)) : assert.equal(b, a, p));
  for (const [, sel, body] of (md + (fs.existsSync(root + "references/pixel-art.md") ? fs.readFileSync(root + "references/pixel-art.md", "utf8") : "")).matchAll(/Selection: `selectDetailed\(([^)]*)\)`\s+```json\n([\s\S]*?)```/g)) {
    n++; const spec = JSON.parse(body), v = validateAnimSpec(spec), s = selectDetailed(...JSON.parse(`[${sel}]`)), types = s.primitives.map((p) => p.type);
    assert.deepEqual([v.errors, v.dropped, s.refused], [[], [], []]); same(spec, v.spec, "spec");
    for (const c of spec.sequence) for (const l of c.layers) assert.ok(types.includes(l.type), l.type);
  }
  if (name === "animspec-music-video") assert.equal(n, 2);
});
}
test("character and trace skills match the pen and trace limits", () => {
  const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
  const character = read("../skills/animspec-character/SKILL.md");
  const drawing = read("../skills/animspec-character/references/drawing.md");
  const head = read("../skills/animspec-character/references/head-model.md");
  const trace = read("../skills/animspec-trace/SKILL.md");
  const traceRef = read("../skills/animspec-trace/references/trace.md");
  const music = read("../skills/animspec-music-video/references/creative-direction.md");
  assert.doesNotMatch(character, /Anime isn't offered/);
  assert.doesNotMatch(music, /Anime isn't offered/);
  assert.match(character, /Turnaround check/);
  assert.match(character, /40–60%/);
  assert.match(character, /p\.stroke/);
  assert.match(character, /no pressure input/);
  assert.match(character, /character\.mjs check`\ndoes not read path strings|does not read path strings/);
  assert.match(drawing, /5\.5/);
  assert.match(drawing, /closed path ignores taper|A closed path ignores/);
  assert.match(drawing, /H`, `V`, `S`, `T` and `A`/);
  assert.match(head, /elliptical/);
  assert.match(trace, /including anatomy mistakes/);
  assert.match(trace, /taper: \[0\.06, 0\.1\]/);
  assert.match(trace, /Motion is idle: sway, breathing, the flutter of loose parts\. No walking, turning,\s+lunging or new poses/);
  assert.match(trace, /build a drawing module with a supported era, named controls, and\s+keyed moves/);
  assert.match(traceRef, /taper: \[0\.06, 0\.1\]/);
  assert.match(traceRef, /1\.2 px/);
});
