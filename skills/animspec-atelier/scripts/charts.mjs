// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Data shots for collage episodes (the data-story skill): bar, horizontal bar, line and pie charts, and a big counting
// stat, drawn exactly from a CSV or inline data. Every chart and stat must name a source: a footnote id from the script,
// shown on screen under the chart. Bars always start at zero; a line chart may zoom, and says so with labelled ticks.
//
//   { "chart": "bar" | "hbar" | "line" | "pie", "title": "...", "note": "...", "data": "data/x.csv", "x": "year", "y": "tonnes",
//     "unit": "t", "prefix": "$", "highlight": "2022", "source": "un", "annotate": { "at": "2022", "text": "a record" } }
//   { "stat": 8000000000, "label": "people on Earth, 2022", "unit": "", "source": "un" }
// data: a CSV path (columns x and y; default the first two) or inline [["2019", 4.2], ...] or [{ "label": "...", "value": 4.2 }].
import fs from "node:fs"; import path from "node:path";

/** A small CSV reader: a header row, commas, double-quoted fields (with "" for a quote). */
export function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; continue; }
    if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; } else f += c; }
  if (f !== "" || row.length) { row.push(f); if (row.some((x) => x !== "")) rows.push(row); }
  const [head, ...body] = rows; return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}
/** The shot's data as [{ label, value }]. */
export function dataOf(s, dir = ".") {
  let rows = s.data;
  if (typeof rows === "string") { const recs = parseCSV(fs.readFileSync(path.resolve(dir, rows), "utf8")); if (!recs.length) throw new Error(`${rows}: no rows`); const cols = Object.keys(recs[0]), x = s.x ?? cols[0], y = s.y ?? cols[1];
    if (!(x in recs[0]) || !(y in recs[0])) throw new Error(`${rows}: no column "${!(x in recs[0]) ? x : y}" (has ${cols.join(", ")})`); rows = recs.map((r) => ({ label: r[x], value: Number(String(r[y]).replace(/[,\s]/g, "")) })); }
  else if (Array.isArray(rows)) rows = rows.map((r) => (Array.isArray(r) ? { label: String(r[0]), value: Number(r[1]) } : { label: String(r.label), value: Number(r.value) }));
  else throw new Error(`chart "${s.title ?? s.chart}": "data" must be a CSV path or a list`);
  rows.forEach((r) => { if (!Number.isFinite(r.value)) throw new Error(`chart "${s.title ?? s.chart}": "${r.label}" has no number`); });
  return rows;
}
const decimalsOf = (vals) => Math.min(2, Math.max(0, ...vals.map((v) => (String(v).split(".")[1] ?? "").length)));
/** A number as the data has it: thousands separators, the data's own decimals, the unit and prefix. */
export function fmt(v, { decimals = 0, unit = "", prefix = "" } = {}) {
  const n = Math.abs(v).toFixed(decimals).split("."), whole = n[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${v < 0 ? "−" : ""}${prefix}${whole}${n[1] ? "." + n[1] : ""}${unit ? (/^[%°]/.test(unit) ? unit : " " + unit) : ""}`;
}
const sourceLine = (script, id) => { const t = script.sources?.[id]?.text ?? ""; return t.replace(/https?:\/\/\S+/g, "").replace(/[\s.,;]+$/, "").trim(); };

/** Before any frame: every chart and stat names a source that the script defines, and its data loads. */
export function validate(shots, { script, dir }) {
  shots.forEach((s, i) => { if (s.chart === undefined && s.stat === undefined) return;
    const what = s.chart !== undefined ? `chart "${s.title ?? s.chart}"` : `stat "${s.label ?? s.stat}"`;
    if (!s.source) throw new Error(`shot ${i + 1}, ${what}: every number on screen needs a source: add "source": "<footnote id from the script>"`);
    if (!script.sources?.[s.source]) throw new Error(`shot ${i + 1}, ${what}: source "${s.source}" is not a footnote in the script (has ${Object.keys(script.sources ?? {}).join(", ") || "none"})`);
    if (s.chart !== undefined) { if (!["bar", "hbar", "line", "pie"].includes(s.chart)) throw new Error(`shot ${i + 1}: chart must be bar, hbar, line or pie`);
      const rows = dataOf(s, dir); if (s.chart === "pie" && rows.some((r) => r.value < 0)) throw new Error(`shot ${i + 1}: a pie can't show negative values`);
      if ((s.chart === "bar" || s.chart === "hbar") && s.min !== undefined) throw new Error(`shot ${i + 1}: bars start at zero (a cut axis exaggerates differences); use a line chart to zoom`);
      if (rows.length > 24 && s.chart !== "line") throw new Error(`shot ${i + 1}: ${rows.length} bars or slices won't read; at most 24 (or use a line chart)`); }
    else if (!Number.isFinite(Number(s.stat))) throw new Error(`shot ${i + 1}: stat must be a number`); });
}

function header(c, s) { const { g, u, P, type } = c; if (s.title) type(g, s.title, 160 * u, 150 * u, 50, 99, { align: "left", font: "Georgia", typed: false }); if (s.note) { g.font = `${Math.round(28 * u)}px "Georgia"`; g.fillStyle = P.dim; g.textAlign = "left"; g.fillText(s.note, 160 * u, 198 * u); } }
function footer(c, s) { const { g, u, P, H, script } = c; g.font = `${Math.round(22 * u)}px "Georgia"`; g.fillStyle = P.dim; g.textAlign = "left"; g.fillText(`Source: ${sourceLine(script, s.source)}`.slice(0, 140), 160 * u, H - 140 * u); }
const label = (c, text, x, y, size, color, align = "center") => { const { g, u } = c; g.font = `${Math.round(size * u)}px "Georgia"`; g.fillStyle = color; g.textAlign = align; g.fillText(text, x, y); };

export const KINDS = {
  chart(c, s) {
    const { g, u, P, t, d, dir, ease, clamp, rgba } = c, rows = dataOf(s, dir), vals = rows.map((r) => r.value), dec = s.decimals ?? decimalsOf(vals), F = (v) => fmt(v, { decimals: dec, unit: s.unit, prefix: s.prefix }), hi = (r) => s.highlight !== undefined && String(s.highlight) === r.label;
    header(c, s); const L = 160 * u, R = 1760 * u, T = 260 * u, B = 860 * u, grow = Math.min(1.2, d * 0.35), n = rows.length, stagger = Math.min(0.22, (d * 0.35) / n), colour = (r) => (hi(r) ? P.accent : s.highlight !== undefined ? P.dim : P.text);
    if (s.chart === "bar" || s.chart === "hbar") {
      const max = (s.max ?? Math.max(...vals, 0) * 1.08) || 1, slot = (s.chart === "bar" ? R - L : B - T) / n, th = slot * 0.62;
      g.strokeStyle = P.dim; g.lineWidth = 2 * u; g.beginPath(); if (s.chart === "bar") { g.moveTo(L, B); g.lineTo(R, B); } else { g.moveTo(L + 220 * u, T); g.lineTo(L + 220 * u, B); } g.stroke();
      rows.forEach((r, i) => { const p = ease(clamp((t - 0.2 - i * stagger) / grow)), v = r.value * p;
        if (s.chart === "bar") { const x = L + i * slot + (slot - th) / 2, h = ((B - T) * Math.max(0, r.value)) / max * p; g.fillStyle = colour(r); g.fillRect(x, B - h, th, h); label(c, r.label, x + th / 2, B + 34 * u, n > 12 ? 18 : 24, P.dim); if (p > 0) label(c, F(v), x + th / 2, B - h - 12 * u, n > 12 ? 18 : 24, hi(r) ? P.accent : P.text); }
        else { const y = T + i * slot + (slot - th) / 2, x0 = L + 220 * u, w = ((R - x0 - 160 * u) * Math.max(0, r.value)) / max * p; g.fillStyle = colour(r); g.fillRect(x0, y, w, th); label(c, r.label, x0 - 16 * u, y + th / 2 + 9 * u, 24, P.dim, "right"); if (p > 0) label(c, F(v), x0 + w + 12 * u, y + th / 2 + 9 * u, 24, hi(r) ? P.accent : P.text, "left"); } });
    } else if (s.chart === "line") {
      // when every label is a number (years), points sit at their real x, so uneven gaps look uneven; otherwise evenly
      const num = rows.every((r) => /^-?\d+(\.\d+)?$/.test(r.label)), xv = rows.map((r, i) => (num ? Number(r.label) : i)), x0 = Math.min(...xv), xs = Math.max(...xv) - x0 || 1;
      const lo = s.min ?? Math.min(...vals), top = s.max ?? Math.max(...vals), span = top - lo || 1, X = (i) => L + 80 * u + ((R - L - 160 * u) * (xv[i] - x0)) / xs, Y = (v) => B - ((B - T) * (v - lo)) / span;
      g.strokeStyle = rgba(P.dim, 0.5); g.lineWidth = 1 * u; for (let k = 0; k <= 4; k++) { const v = lo + (span * k) / 4, y = Y(v); g.beginPath(); g.moveTo(L + 60 * u, y); g.lineTo(R, y); g.stroke(); label(c, F(v), L + 50 * u, y + 7 * u, 20, P.dim, "right"); }
      const every = Math.ceil(n / 10); let lastX = -1e9; rows.forEach((r, i) => { if ((i % every === 0 || i === n - 1) && X(i) - lastX > 60 * u) { label(c, r.label, X(i), B + 34 * u, 20, P.dim); lastX = X(i); } });   // skip labels that would collide
      const p = ease(clamp((t - 0.2) / Math.max(0.6, d * 0.6))), upto = p * (n - 1); g.strokeStyle = P.accent; g.lineWidth = 5 * u; g.lineJoin = "round"; g.beginPath();
      for (let i = 0; i <= Math.floor(upto); i++) (i ? g.lineTo(X(i), Y(vals[i])) : g.moveTo(X(i), Y(vals[i]))); const f = upto - Math.floor(upto), j = Math.floor(upto);
      if (j < n - 1 && f > 0) g.lineTo(X(j) + (X(j + 1) - X(j)) * f, Y(vals[j]) + (Y(vals[j + 1]) - Y(vals[j])) * f); g.stroke();
      rows.forEach((r, i) => { if (i <= upto && hi(r)) { g.fillStyle = P.accent; g.beginPath(); g.arc(X(i), Y(r.value), 9 * u, 0, 7); g.fill(); label(c, F(r.value), X(i), Y(r.value) - 20 * u, 26, P.accent); } });
      if (p >= 1) { const last = rows[n - 1]; label(c, F(last.value), X(n - 1), Y(last.value) - 20 * u, 26, P.text); }
    } else {   // pie: slices sweep in, the highlighted one in accent, shares as percentages
      const total = vals.reduce((a, b) => a + b, 0) || 1, cx = 960 * u, cy = 560 * u, rad = 270 * u, sweep = ease(clamp((t - 0.2) / Math.max(0.8, d * 0.5))) * Math.PI * 2, shades = [P.text, P.dim, rgba(P.text, 0.6), rgba(P.dim, 0.6)];
      let a0 = -Math.PI / 2; rows.forEach((r, i) => { const a1 = a0 + (r.value / total) * Math.PI * 2, e = Math.min(a1, -Math.PI / 2 + sweep); if (e > a0) { g.fillStyle = hi(r) ? P.accent : shades[i % shades.length]; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rad, a0, e); g.closePath(); g.fill(); g.strokeStyle = P.bg; g.lineWidth = 3 * u; g.stroke(); }
        if (sweep >= a1 + Math.PI / 2) { const m = (a0 + a1) / 2, lx = cx + Math.cos(m) * (rad + 70 * u), ly = cy + Math.sin(m) * (rad + 50 * u); label(c, `${r.label} ${((r.value / total) * 100).toFixed(r.value / total < 0.1 ? 1 : 0)}%`, lx, ly, 24, hi(r) ? P.accent : P.text, Math.cos(m) > 0.2 ? "left" : Math.cos(m) < -0.2 ? "right" : "center"); }
        a0 = a1; });
    }
    if (s.annotate && t > d * 0.7) { const r = rows.find((x) => x.label === String(s.annotate.at)); if (r) label(c, `← ${s.annotate.text}`, R - 10 * u, T - 10 * u, 28, P.accent, "right"); }
    footer(c, s);
  },
  stat(c, s) {
    // the number types in, digit by digit, from a fixed left edge: big digits that counted up would flicker a large area
    // many times a second (a flash); typed characters only ever appear
    const { u, P, t, W, H, type } = c, v = Number(s.stat), dec = s.decimals ?? decimalsOf([v]), full = fmt(v, { decimals: dec, unit: s.unit, prefix: s.prefix });
    type(c.g, full, W / 2, H * 0.48, 150, t - 0.2, { color: P.accent, font: "Georgia", cps: 14 }); if (s.label && t > 0.4 + full.length / 14) label(c, s.label, W / 2, H * 0.48 + 80 * u, 40, P.text); footer(c, s);
  },
};
