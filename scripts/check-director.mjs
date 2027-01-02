// Narrow authoring regression, independent of any third-party skill grader.
import {readFileSync,existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
const root=fileURLToPath(new URL("../skills/animspec-director/",import.meta.url));
const text=readFileSync(join(root,"SKILL.md"),"utf8");
const version=/^  version: "([^"]+)"/m.exec(text)?.[1];
const failures=[];
if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) failures.push("Expected major.minor.patch, found "+version);
const local=new Set();
for(const [,p] of text.matchAll(/(?:`|\]\()((?:references|scripts)\/[^\s)`]+)/g))local.add(p);
for(const [,p] of text.matchAll(/\bnode (scripts\/[a-z-]+\.mjs)\b/g))local.add(p);
for(const p of local)if(!existsSync(join(root,p)))failures.push("Unresolved local path "+p);
console.log("Director", version, "·",local.size,"local paths");
for(const f of failures)console.log("FAIL",f);
if(failures.length)process.exitCode=1;
else console.log("PASS release version and local paths");
