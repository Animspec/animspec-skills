#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// primitives.mjs: list the vocabulary. primitives.mjs <kit> [type...]: a selection with every param.
import { KIT_NAMES, PRIMITIVES, selectDetailed, validateAnimSpec } from "animspec";
import { die, readJson } from "./lib.mjs";
const [a, ...named] = process.argv.slice(2);
if (!a) {
  console.log(`kits: ${KIT_NAMES.join(", ")}`);
  for (const p of PRIMITIVES) console.log(`${p.tier.padEnd(9)} ${p.type.padEnd(14)} ${p.description.slice(0, 150)}`);
} else if (a === "check") { // primitives.mjs check <spec.json...> -- <kit> [type...]
  const i = named.indexOf("--"), files = named.slice(0, i), r = i < 0 ? die("usage: primitives.mjs check <spec.json...> -- <kit> [type...]", 2) : selectDetailed(named[i + 1], 0.3, 0, named.slice(i + 2));
  const ok = new Set(r.primitives.map((p) => p.type)); let bad = r.refused.length;
  r.refused.forEach((x) => console.log("refused", JSON.stringify(x)));
  for (const f of files) {
    const raw = readJson(f), v = validateAnimSpec(raw), say = (m) => { bad++; console.log(`${f}: ${m}`); };
    [...v.errors, ...v.dropped.map((d) => `dropped ${JSON.stringify(d)}`)].forEach(say);
    (raw.sequence ?? []).forEach((c, n) => (c.layers ?? []).forEach((l, k) => {
      if (!ok.has(l.type)) say(`clip ${n}: ${l.type} is outside the selection`);
      const out = v.spec?.sequence?.[n]?.layers?.[k];
      if (out?.type === l.type) for (const [key, val] of Object.entries(l)) if (key !== "bind" && JSON.stringify(out[key]) !== JSON.stringify(val)) say(`clip ${n} ${l.type}.${key}: ${JSON.stringify(val)} becomes ${JSON.stringify(out[key])}`);
    }));
  }
  console.log(bad ? `${bad} problems` : "ok"); process.exitCode = bad ? 1 : 0;
} else {
  if (!KIT_NAMES.includes(a)) die(`unknown kit ${a}: ${KIT_NAMES.join(", ")}`, 2);
  const { primitives, refused } = selectDetailed(a, 0.3, 0, named);
  for (const p of primitives) { console.log(`\n${p.type}: ${p.description}`); for (const [k, v] of Object.entries(p.params)) console.log(`  ${k}: ${v.type} ${v.values?.join("|") ?? (v.min !== undefined ? `${v.min}..${v.max}` : "")} = ${JSON.stringify(v.default)}${v.desc ? `  ${v.desc}` : ""}`); }
  if (refused.length) { console.error("refused:", JSON.stringify(refused)); process.exitCode = 1; }
}
