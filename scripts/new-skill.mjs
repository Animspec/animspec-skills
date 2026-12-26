// node scripts/new-skill.mjs <name> "<description>": a new skill from templates/skill, with the kit's scripts.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), [name, description] = process.argv.slice(2);
const fail = (m) => { console.error(`error: ${m}`); process.exit(2); };
if (!name || !description) fail('usage: node scripts/new-skill.mjs <name> "<what it does and when to use it>"');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) fail("the name must be 1-64 lowercase letters, digits and single hyphens");
if (description.length > 1024 || description.includes('"')) fail("the description must be at most 1024 characters, without double quotes");
const dest = path.join(root, "skills", name); if (fs.existsSync(dest)) fail(`skills/${name} already exists`);
fs.cpSync(path.join(root, "templates", "skill"), dest, { recursive: true });
const md = path.join(dest, "SKILL.md"), title = name.replace(/-/g, " ");
fs.writeFileSync(md, fs.readFileSync(md, "utf8").replaceAll("__NAME__", name).replaceAll("__DESCRIPTION__", description).replaceAll("__TITLE__", title));
execFileSync(process.execPath, [path.join(root, "scripts", "sync-skills.mjs")], { stdio: "inherit" });
console.log(`created skills/${name}. Next: write SKILL.md, add a case to evals/routing.json and run npm test.`);
