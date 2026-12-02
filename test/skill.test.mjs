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
