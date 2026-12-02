// Copies packages/kit/src into every skill's scripts/ folder, so each skill installs on its own.
// node scripts/sync-skills.mjs         write the copies
// node scripts/sync-skills.mjs --check fail if any copy differs (the tests run this)
import fs from "node:fs"; import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), src = path.join(root, "packages/kit/src"), check = process.argv.includes("--check");
const NOTE = "// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.\n", stale = [];
for (const skill of fs.readdirSync(path.join(root, "skills"))) {
  const dir = path.join(root, "skills", skill, "scripts"); if (!check) fs.mkdirSync(dir, { recursive: true });
  const want = new Set();
  for (const f of fs.readdirSync(src).filter((f) => f.endsWith(".mjs"))) {
    const text = fs.readFileSync(path.join(src, f), "utf8"), body = text.startsWith("#!") ? text.replace(/^(#!.*\n)/, `$1${NOTE}`) : NOTE + text, dest = path.join(dir, f); want.add(f);
    if (check) { if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== body) stale.push(path.relative(root, dest)); } else fs.writeFileSync(dest, body, { mode: text.startsWith("#!") ? 0o755 : 0o644 });
  }
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (!want.has(f)) { if (check) stale.push(`${path.relative(root, path.join(dir, f))} (not in the kit)`); else fs.rmSync(path.join(dir, f)); }
}
if (stale.length) { console.error(`skill scripts out of date; run node scripts/sync-skills.mjs:\n  ${stale.join("\n  ")}`); process.exit(1); }
console.log(check ? "skill scripts match the kit" : "skill scripts written");
