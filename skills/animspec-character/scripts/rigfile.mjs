// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Rig files (animspec 1.1.0, spec 040): a vector character as data — bones, SVG path parts, eye and mouth slots,
// colours with palette roles — that animspec draws and moves at render time. This module checks a rig file,
// renders its direction sheet, prints the schema a model writes against, and declares one in a production.
//
//   node rigfile.mjs check <rig.json>              problems (exit 3 if any), bones, parts, colours
//   node rigfile.mjs sheet <rig.json> <out.png>    poses, mouth shapes, eyes, palette mode and flip, labelled
//   node rigfile.mjs schema                        the rig-file JSON Schema (format 1)
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { drawSpec, rigFileSchema, RIG_MAX_BYTES, RIG_POSE_PRESETS, sanitizeRig, validateAnimSpec } from "animspec";
import { sha256 } from "./lib.mjs";

export const ID = /^[a-z][a-z0-9-]{0,15}$/;
const load = (rig) => (typeof rig === "string" ? JSON.parse(fs.readFileSync(rig, "utf8")) : rig);

/** Check a rig file (a path or a parsed object): what animspec will draw, and every problem it skips over. */
export function checkRig(rig) {
  if (typeof rig === "string" && fs.statSync(rig).size > RIG_MAX_BYTES) return { ok: false, problems: [`rig file over ${RIG_MAX_BYTES} bytes`], bones: 0, parts: 0, colours: 0 };
  let raw; try { raw = load(rig); } catch (e) { return { ok: false, problems: [`not JSON: ${e.message}`], bones: 0, parts: 0, colours: 0 }; }
  const { rig: r, problems } = sanitizeRig(raw);
  return { ok: !!r && problems.length === 0, problems, bones: r?.bones.length ?? 0, parts: r?.parts.length ?? 0, colours: r ? Object.keys(r.colours).length : 0 };
}

/** The rig-file JSON Schema, to give a model with the brief. */
export const rigSchema = () => rigFileSchema();

/** The direction sheet: every pose preset, the three mouth shapes, eyes closed, palette mode and flipped. */
export function rigSheet(rig, out, { cell = 220, creative = true, background = "white" } = {}) {
  const raw = load(rig), poses = Object.keys(RIG_POSE_PRESETS);
  const extras = [
    { label: "mouth closed", p: { mouthOpen: 0 } }, { label: "mouth open", p: { mouthOpen: 0.3 } }, { label: "mouth wide", p: { mouthOpen: 0.8 } },
    { label: "eyes closed", p: { eyeOpen: 0 } }, { label: "palette", p: {}, creative: false }, { label: "flip, point", p: { flip: true, pose: "point" } },
  ];
  const cells = [...poses.map((pose) => ({ label: pose, p: { pose } })), ...extras];
  const cols = 8, rows = Math.ceil(cells.length / cols), W = cols * cell, H = rows * (cell + 24);
  const c = createCanvas(W, H), g = c.getContext("2d");
  g.fillStyle = background === "white" ? "#ffffff" : "#000000"; g.fillRect(0, 0, W, H);
  const frame = { index: 10, t: 0, values: new Float64Array(8), spectrum: new Float64Array(8), amplitude: 0, energy: 0 };
  const assets = { sheet: raw };
  cells.forEach(({ label, p, creative: cr }, k) => {
    const x0 = (k % cols) * cell, y0 = Math.floor(k / cols) * (cell + 24);
    const v = validateAnimSpec({ background, assets: { sheet: { kind: "rig", sha256: "0".repeat(64) } }, layers: [{ type: "rig", rigAsset: "sheet", x: 0.5, y: 0.96, scale: 0.9, drive: "none", sway: 0, ...p }] });
    g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, cell, cell); g.clip();
    drawSpec(g, { width: cell, height: cell }, frame, v.spec, { reducedFlicker: true, creative: cr ?? creative, seed: 0, assets });
    g.restore();
    g.fillStyle = background === "white" ? "#1c1a20" : "#ffffff"; g.font = "13px sans-serif"; g.fillText(label, x0 + 8, y0 + cell + 16);
  });
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, c.toBuffer("image/png"));
  return { out, cells: cells.length };
}

/** Use one rig file in a production: copy it into the assets folder as `<id>.json` (the name animspec's CLI loads)
 *  and return the spec's assets entry. */
export function useRig(file, id, assetsDir) {
  if (!ID.test(id)) throw new Error(`rig id "${id}": lowercase letters, digits and -, starting with a letter, at most 16`);
  const check = checkRig(file); if (!check.ok) throw new Error(`rig ${file}:\n- ${check.problems.join("\n- ")}`);
  if (assetsDir) { fs.mkdirSync(assetsDir, { recursive: true }); fs.copyFileSync(file, path.join(assetsDir, `${id}.json`)); }
  return { [id]: { kind: "rig", sha256: sha256(file) } };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "check" && a) { const r = checkRig(a); console.log(JSON.stringify(r, null, 1)); if (!r.ok) process.exitCode = 3; }
  else if (cmd === "sheet" && a && b) console.log(JSON.stringify(rigSheet(a, b, { creative: !process.argv.includes("--palette") })));
  else if (cmd === "schema") console.log(JSON.stringify(rigSchema(), null, 1));
  else { console.error("usage: rigfile.mjs check <rig.json> | sheet <rig.json> <out.png> [--palette] | schema"); process.exitCode = 2; }
}
