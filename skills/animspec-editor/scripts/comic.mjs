#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// comic.mjs: a comic script becomes comic pages (PNG, or one PDF) and a motion comic (MP4): panels, speech balloons,
// captions and sound-effect lettering, the characters from the production's bible.
//
//   comic.mjs check  <comic.md> [--bible bible.md]
//   comic.mjs pages  <comic.md> <out-dir> [--pdf comic.pdf]          one PNG per page (and a PDF)
//   comic.mjs voices <comic.md> <dialogue.txt>                        the balloons as a dialogue script for animspec-audio
//   comic.mjs motion <comic.md> <out.mp4> [--audio final.wav --dialogue dialogue.json] [--draft] [--vertical]
//      each panel in turn, a slow push-in, dissolving to the next; each balloon pops in when its line is spoken (or on a reading-time schedule);
//      kept under its name only if it passes the flash check. A final (not --draft) needs the approved bible,
//      storyboard and direction (preprod.mjs).
//
// comic.md: header lines (title:, bible:, storyboard:, direction:, accent: #e8452c, paper: #fbf7ee), then "# Page" and
// "## Panel" blocks. In a panel:
//   art: stickman <action> [x] [style]  |  art: pack <dir> <part> [cell] [x] [height]  |  art: image <file> [contain]
//   art: spec <spec.json> [frame]  |  art: blank          (x, height: fractions of the panel)
//   bg: #hex   tone: halftone | flat
//   say Pip: Morning, Moss!      think Pip: ...      shout Moss @0.7,0.6: TOO EARLY!   (@x,y: where the tail points)
//   caption: Three a.m. at the bakery.      sfx: POOF [x,y]      seconds: 3 (a silent panel's hold in motion)
// A page may set "layout: 2,1,2" (panels per row); the default fits its panel count.
import { spawn } from "node:child_process";
import fs from "node:fs"; import path from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { drawSpec, resolveFontFamily, validateAnimSpec } from "animspec";
import { checkFlash } from "./check-flash.mjs";
import { die, pdfFromJpegs } from "./lib.mjs";
import { KNOWN } from "./story.mjs";
import { parseBible, checkPreproduction } from "./preprod.mjs";
import { checkDirection } from "./render.mjs";
import { measure } from "./audio.mjs";
import { FACE_PARTS, FACE_STYLES, drawPortrait, faceGeometry, parseFace } from "./face.mjs";

export const PAGE = { width: 1200, height: 1800 };
const KIND = /^(say|think|shout)\s+([^:@]+?)\s*(?:@\s*([\d.]+)\s*,\s*([\d.]+))?\s*:\s*(.+)$/i;
const DEFAULT_ROWS = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };

export function parseComic(text, { bibleText } = {}) {
  const head = { accent: "#e8452c", paper: "#fbf7ee", ink: "#141414" }, pages = [], problems = [];
  let page = null, panel = null;
  for (const raw of text.split("\n")) {
    const t = raw.trim();
    if (!t || t.startsWith("<!--")) continue;
    if (/^# /.test(t)) { page = { title: t.slice(2).trim(), panels: [] }; pages.push(page); panel = null; continue; }
    if (/^## /.test(t)) { if (!page) { page = { title: "Page 1", panels: [] }; pages.push(page); } panel = { art: { kind: "blank" }, tone: "halftone", balloons: [], sfx: [], captions: [] }; page.panels.push(panel); continue; }
    const kv = /^([a-z]+)\s*:\s*(.*)$/i.exec(t), b = KIND.exec(t);
    if (panel && b) { panel.balloons.push({ kind: b[1].toLowerCase(), who: b[2].trim(), at: b[3] ? [Number(b[3]), Number(b[4])] : null, text: b[5].trim() }); continue; }
    if (!kv) { problems.push(`unreadable line: "${t.slice(0, 60)}"`); continue; }
    const [, k0, v] = kv, k = k0.toLowerCase();
    if (!panel && !page) { head[k] = v.trim(); continue; }
    if (!panel) { if (k === "layout") page.layout = v.split(",").map((n) => Number(n.trim())); else problems.push(`${page.title}: "${k}" belongs in a panel`); continue; }
    if (k === "art") { const [kind, ...a] = v.trim().split(/\s+/); panel.art = { kind: kind.toLowerCase(), args: a }; }
    else if (k === "bg") panel.bg = v.trim();
    else if (k === "tone") panel.tone = v.trim();
    else if (k === "caption") panel.captions.push(v.trim());
    else if (k === "sfx") { const m = /^(.+?)(?:\s+([\d.]+)\s*,\s*([\d.]+))?$/.exec(v.trim()); panel.sfx.push({ text: m[1].toUpperCase(), at: m[2] ? [Number(m[2]), Number(m[3])] : [0.7, 0.3] }); }
    else if (k === "seconds") panel.seconds = Number(v);
    else problems.push(`panel: unknown "${k}"`);
  }
  if (!pages.length || !pages.some((p) => p.panels.length)) problems.push('no panels: add "# Page" and "## Panel" blocks');
  const bible = bibleText ? parseBible(bibleText).cast : null, cast = bible ? new Set(bible.map((c) => c.name.toLowerCase())) : null;
  const faces = Object.fromEntries((bible ?? []).filter((c) => c.face).map((c) => [c.name.toLowerCase(), c.face]));
  if (head.style && !FACE_STYLES.includes(head.style)) problems.push(`style "${head.style}": ${FACE_STYLES.join(" or ")}`);
  pages.forEach((p, pi) => {
    if (p.panels.length > 9) problems.push(`${p.title}: at most 9 panels a page`);
    if (p.layout && p.layout.reduce((a, n) => a + n, 0) !== p.panels.length) problems.push(`${p.title}: layout ${p.layout.join(",")} holds ${p.layout.reduce((a, n) => a + n, 0)} panels, the page has ${p.panels.length}`);
    p.panels.forEach((x, i) => {
      const tag = `page ${pi + 1} panel ${i + 1}`;
      if (!["stickman", "pack", "image", "spec", "face", "blank"].includes(x.art.kind)) problems.push(`${tag}: art "${x.art.kind}": stickman, pack, image, spec, face or blank`);
      if (x.art.kind === "face") {
        x.art.faces = faceList(x.art.args.join(" "));
        if (!x.art.faces.length) problems.push(`${tag}: art face needs a name from the bible, e.g. "art: face Kiri@happy"`);
        if (x.art.faces.length > 3) problems.push(`${tag}: at most 3 faces a panel`);
        for (const fc of x.art.faces) {
          if (fc.expression && !FACE_PARTS.expression.includes(fc.expression)) problems.push(`${tag}: ${fc.name}@${fc.expression}: expression is ${FACE_PARTS.expression.join(", ")}`);
          if (bible && !faces[fc.name.toLowerCase()]) problems.push(`${tag}: ${fc.name} has no face in the bible (add "- Face: <words>" to their block)`);
          else if (bible) fc.face = faces[fc.name.toLowerCase()];
        }
        if (!bible) problems.push(`${tag}: art face needs the bible (bible: bible.md in the header)`);
      }
      if (x.balloons.length > 4) problems.push(`${tag}: at most 4 balloons a panel`);
      for (const b of x.balloons) { if (b.text.length > 140) problems.push(`${tag}: a balloon over 140 characters; split it`); if (cast && !cast.has(b.who.toLowerCase())) problems.push(`${tag}: ${b.who} speaks but is not in the bible`); }
      for (const s of x.sfx) if (s.text.length > 12) problems.push(`${tag}: sfx "${s.text}" over 12 letters`);
    });
  });
  const hit = text.match(KNOWN); if (hit) problems.push(`"${hit[0]}" names an existing character or studio: comics here are original`);
  return { head, pages, problems };
}

/** "Kiri@happy 0.3, Moss@angry 0.7" -> [{ name, expression, x }]; x defaults to evenly spaced. */
function faceList(text) {
  const items = text.split(",").map((t) => t.trim()).filter(Boolean).map((t) => { const [who, x] = t.split(/\s+/), [name, expression] = who.split("@"); return { name, expression: expression?.toLowerCase(), x: x == null ? null : Number(x) }; });
  return items.map((f, i) => ({ ...f, x: f.x ?? (i + 1) / (items.length + 1) }));
}

/** Panel rectangles for a page, in page pixels: rows of equal height, panels of equal width in a row. */
export function layoutPage(page, W = PAGE.width, H = PAGE.height, { top = 0 } = {}) {
  const rows = page.layout ?? DEFAULT_ROWS[page.panels.length] ?? [page.panels.length], m = Math.round(W * 0.04), g = Math.round(W * 0.02);
  const rh = (H - top - 2 * m - g * (rows.length - 1)) / rows.length, rects = [];
  rows.forEach((n, r) => { const w = (W - 2 * m - g * (n - 1)) / n; for (let c = 0; c < n; c++) rects.push({ x: Math.round(m + c * (w + g)), y: Math.round(top + m + r * (rh + g)), w: Math.round(w), h: Math.round(rh) }); });
  return rects;
}

const mix = (hex, to, k) => { const a = hex.match(/\w\w/g).map((h) => parseInt(h, 16)), b = to.match(/\w\w/g).map((h) => parseInt(h, 16)); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`; };

function wrap(g, text, maxW) {
  const words = text.split(/\s+/), lines = []; let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (cur && g.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

async function drawArt(g, panel, r, dir, head) {
  const a = panel.art, args = a.args ?? [];
  if (a.kind === "image") { const im = await loadImage(fs.readFileSync(path.resolve(dir, args[0]))), k = args[1] === "contain" ? Math.min(r.w / im.width, r.h / im.height) : Math.max(r.w / im.width, r.h / im.height); g.drawImage(im, r.x + (r.w - im.width * k) / 2, r.y + (r.h - im.height * k) / 2, im.width * k, im.height * k); return { anchor: [0.5, 0.35] }; }
  if (a.kind === "pack") {
    const pdir = path.resolve(dir, args[0]), pack = JSON.parse(fs.readFileSync(path.join(pdir, "pack.json"), "utf8")), part = pack.parts?.[args[1]];
    if (!part) throw new Error(`pack ${args[0]} has no part ${args[1]}`);
    const im = await loadImage(fs.readFileSync(path.join(pdir, part.file))), cw = part.cellWidth ?? im.width, ch = part.cellHeight ?? im.height, cols = part.cols ?? 1;
    const cell = Number(args[2] ?? 0), x = Number(args[3] ?? 0.5), hh = Number(args[4] ?? 0.85), k = (hh * r.h) / ch, [ax, ay] = part.anchor ?? [0.5, 1];
    const dx = r.x + x * r.w - ax * cw * k, dy = r.y + r.h * 0.97 - ay * ch * k;
    g.drawImage(im, (cell % cols) * cw, Math.floor(cell / cols) * ch, cw, ch, dx, dy, cw * k, ch * k);
    return { anchor: [x, Math.max(0.05, (dy - r.y) / r.h + 0.12)] };
  }
  if (a.kind === "face") {   // each face head-and-shoulders, standing on the panel's bottom edge; a tail anchor at each mouth
    const anchors = {}, heads = {}, n = a.faces.length, side = Math.min(r.h * 0.68, (r.w / n) * 1.0);
    for (const fc of a.faces) {
      const { face } = parseFace(fc.face), size = Math.max(32, Math.round(side));
      const f = { ...face, expression: fc.expression ?? face.expression }, geo = faceGeometry(f);
      const im = drawPortrait(f, { style: head.style ?? "manga", size, background: "none" }).canvas;
      const dx = r.x + fc.x * r.w - size / 2, dy = r.y + r.h - size;
      g.drawImage(im, dx, dy);
      const my = (dy - r.y + (geo.mouthY / 1000) * size) / r.h, hw = ((geo.R - geo.L) / 2000) * (f.hair === "bob" || f.hair === "long" ? 1.22 : f.hair === "spiky" ? 1.12 : 1.04) * size / r.w;   // half the head, hair included
      const top = (dy - r.y + 0.15 * size) / r.h, chin = (dy - r.y + (geo.cy / 1000) * size) / r.h;   // hair top and chin, as panel fractions
      anchors[fc.name.toLowerCase()] = [fc.x, my]; heads[fc.name.toLowerCase()] = { x: fc.x, y: my, hw, top, chin };
    }
    return { anchor: Object.values(anchors)[0], anchors, heads };
  }
  if (a.kind === "stickman" || a.kind === "spec") {
    const spec = a.kind === "spec" ? JSON.parse(fs.readFileSync(path.resolve(dir, args[0]), "utf8")) : { background: "white", accent: head.accent, layers: [{ type: "stickman", action: args[0] ?? "idle", x: Number(args[1] ?? 0.5), y: 0.92, scale: 0.75, style: args[2] ?? "bold", colour: args[3] ?? "fg", drive: "none" }] };
    const v = validateAnimSpec(spec); if (!v.valid || !v.spec) throw new Error(`panel art spec: ${v.errors.join("; ")}`);
    const c = createCanvas(Math.max(2, r.w), Math.max(2, r.h)), frame = Number(a.kind === "spec" ? args[1] ?? 12 : 12);
    drawSpec(c.getContext("2d"), { width: c.width, height: c.height }, { index: frame, t: frame / 30, amplitude: 0.4, labels: [] }, v.spec, { creative: true, seed: 7 });
    g.save(); g.globalCompositeOperation = "multiply"; g.drawImage(c, r.x, r.y); g.restore();   // drawn on white: the white drops out, the ink stays
    return { anchor: [Number(args[1] ?? 0.5), 0.32] };
  }
  return { anchor: [0.5, 0.6] };
}

function balloonShape(g, kind, cx, cy, rx, ry) {
  g.beginPath();
  if (kind === "shout") { const n = 18; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 1.18 : 0.92; const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
  else if (kind === "think") {   // puffs round the rim: stroked first, then the body filled over their inner edges
    const n = 12, pr = Math.min(rx, ry) * 0.3, puffs = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.84]; });
    for (const [x, y] of puffs) { g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.beginPath(); for (const [x, y] of puffs) { g.moveTo(x + pr * 0.9, y); g.arc(x, y, pr * 0.9, 0, Math.PI * 2); } g.moveTo(cx + rx * 0.9, cy); g.ellipse(cx, cy, rx * 0.9, ry * 0.86, 0, 0, Math.PI * 2);
    g.save(); g.fill(); g.restore(); g.beginPath(); return "filled"; }
  else g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

/** Draws one page. `show`: how many balloons and sfx to draw per panel (motion reveals them one by one). */
export async function drawPage(comic, pi, { dir = ".", W = PAGE.width, H = PAGE.height, show } = {}) {
  const { head } = comic, page = comic.pages[pi], font = resolveFontFamily("plex"), c = createCanvas(W, H), g = c.getContext("2d"), u = W / 1200;
  g.fillStyle = head.paper; g.fillRect(0, 0, W, H);
  const top = pi === 0 && head.title ? Math.round(110 * u) : 0;
  if (top) { g.fillStyle = head.ink; g.font = `${Math.round(64 * u)}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(head.title.toUpperCase(), W / 2, top * 0.62); }
  const rects = layoutPage(page, W, H, { top }), meta = [];
  for (const [i, p] of page.panels.entries()) {
    const r = rects[i], lim = show?.[i] ?? { balloons: p.balloons.length, sfx: p.sfx.length }, bg = p.bg ?? mix(head.paper, head.accent, 0.12);
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    g.fillStyle = bg; g.fillRect(r.x, r.y, r.w, r.h);
    if (p.tone === "halftone") { const s = Math.round(16 * u); g.fillStyle = mix(bg.startsWith("#") ? bg : head.paper, head.ink, 0.25); for (let y = r.y + s / 2; y < r.y + r.h; y += s) { const k = (y - r.y) / r.h; for (let x = r.x + ((Math.round((y - r.y) / s) % 2) * s) / 2; x < r.x + r.w; x += s) { g.beginPath(); g.arc(x, y, s * 0.12 + s * 0.22 * k, 0, Math.PI * 2); g.fill(); } } }
    const art = await drawArt(g, p, r, dir, head);
    // sfx behind the balloons, with speed lines from its centre
    const sfxBoxes = [];
    for (const s of p.sfx.slice(0, lim.sfx)) {
      const fs = Math.round(Math.min(r.h * 0.16, (r.w * 0.72) / (Math.max(3, s.text.length) * 0.62))), half = (s.text.length * fs * 0.62) / 2 + fs * 0.2;
      const sx = Math.min(r.x + r.w - half, Math.max(r.x + half, r.x + s.at[0] * r.w)), sy = Math.min(r.y + r.h - fs * 0.7, Math.max(r.y + fs * 0.7, r.y + s.at[1] * r.h));
      g.strokeStyle = head.ink; g.lineWidth = Math.max(1, 2 * u); for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; g.beginPath(); g.moveTo(sx + Math.cos(a) * fs * 0.9, sy + Math.sin(a) * fs * 0.6); g.lineTo(sx + Math.cos(a) * r.w, sy + Math.sin(a) * r.w); g.stroke(); }
      g.save(); g.translate(sx, sy); g.rotate(-0.14); g.font = `${fs}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      g.lineWidth = Math.round(fs * 0.16); g.strokeStyle = head.ink; g.strokeText(s.text, 0, 0); g.fillStyle = head.accent; g.fillText(s.text, 0, 0); g.restore();
      sfxBoxes.push({ x: sx, y: sy, size: fs });
    }
    // captions: boxes along the top-left
    let cy = r.y + 10 * u; const cfs = Math.round(24 * u); g.font = `${cfs}px ${font}`; g.textBaseline = "top"; g.textAlign = "left";
    for (const cap of p.captions) { const lines = wrap(g, cap.toUpperCase(), r.w * 0.62), bw = Math.max(...lines.map((l) => g.measureText(l).width)) + 24 * u, bh = lines.length * cfs * 1.25 + 18 * u;
      g.fillStyle = "#fff1a8"; g.fillRect(r.x + 10 * u, cy, bw, bh); g.strokeStyle = head.ink; g.lineWidth = 3 * u; g.strokeRect(r.x + 10 * u, cy, bw, bh); g.fillStyle = head.ink; lines.forEach((l, k) => g.fillText(l, r.x + 22 * u, cy + 10 * u + k * cfs * 1.25)); cy += bh + 10 * u; }
    // balloons: stacked down from the captions, alternating sides, tails to their speaker
    const bfs = Math.round(26 * u), balloons = []; g.font = `${bfs}px ${font}`;
    p.balloons.slice(0, lim.balloons).forEach((b, k) => {
      // ex: how far a shout's spikes or a thought's puffs reach past the ellipse; room: how much of the ellipse the text may fill
      const ex = b.kind === "say" ? 1 : 1.2, room = b.kind === "think" ? 0.6 : b.kind === "shout" ? 0.66 : 0.72, capX = (r.w * 0.47) / ex;
      const text = b.text.toUpperCase(), lines = wrap(g, text, Math.min(r.w * 0.5, 2 * room * capX - 16 * u)), tw = Math.max(...lines.map((l) => g.measureText(l).width)), th = lines.length * bfs * 1.2;
      const spk = !b.at && art.heads?.[b.who.toLowerCase()], rx = Math.min(capX, tw / 2 / room + 8 * u), ry = Math.min((r.h * 0.3) / ex, th / 2 / room + 6 * u), side = spk ? spk.x + (spk.x <= 0.5 ? -0.6 : 0.6) * spk.hw : k % 2 ? 0.66 : 0.34;   // a face's balloon sits over its speaker, a little to the side
      const bx = Math.min(r.x + r.w - rx * ex - 6 * u, Math.max(r.x + rx * ex + 6 * u, r.x + side * r.w)), by = Math.min(r.y + r.h - ry * ex - 6 * u, cy + ry * ex + 4 * u);
      // a face: the tail ends beside the speaker's cheek at mouth height, on the balloon's side, so it points at the
      // mouth without crossing the face
      const hd = !b.at && art.heads?.[b.who.toLowerCase()], at = b.at ?? art.anchors?.[b.who.toLowerCase()] ?? art.anchor;
      const tx = r.x + at[0] * r.w, ty = r.y + at[1] * r.h;
      let reach = 0.7;
      if (hd) {   // aim at the mouth, stop where the tail would enter the head (an ellipse from hair top to chin)
        const ecx = r.x + hd.x * r.w, ecy = r.y + ((hd.top + hd.chin) / 2) * r.h, erx = hd.hw * r.w, ery = ((hd.chin - hd.top) / 2) * r.h, sy = by + ry * 0.7;
        const inside = (q) => ((bx + (tx - bx) * q - ecx) / erx) ** 2 + ((sy + (ty - sy) * q - ecy) / ery) ** 2 < 1;
        reach = 0; for (let q = 0.02; q <= 1 && !inside(q); q += 0.02) reach = q;
        reach = inside(0) ? 0 : Math.max(0, reach - 0.02);
      }
      g.fillStyle = "#ffffff"; g.strokeStyle = head.ink; g.lineWidth = 3 * u;
      if (b.kind === "think") { const far = hd ? reach : 1; for (let q = 1; q <= 2; q++) { const f = q / 3; g.beginPath(); g.arc(bx + (tx - bx) * (0.55 + f * 0.3) * far, by + ry + (ty - by - ry) * (0.3 + f * 0.4) * far, (10 - q * 3) * u, 0, Math.PI * 2); g.fill(); g.stroke(); } }
      else if (ty > by + ry * 0.6 && reach > 0) { const ex = bx + (tx - bx) * reach, ey = by + (ty - by) * reach; g.beginPath(); g.moveTo(bx - rx * 0.18, by + ry * 0.7); g.lineTo(ex, ey); g.lineTo(bx + rx * 0.12, by + ry * 0.75); g.closePath(); g.fill(); g.stroke(); }
      if (balloonShape(g, b.kind, bx, by, rx, ry) !== "filled") { g.fill(); g.stroke(); }
      if (b.kind !== "think" && ty > by + ry * 0.6 && reach > 0) { g.beginPath(); g.moveTo(bx - rx * 0.16, by + ry * 0.68); g.lineTo(bx + rx * 0.1, by + ry * 0.72); g.strokeStyle = "#ffffff"; g.lineWidth = 5 * u; g.stroke(); }
      g.fillStyle = head.ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${b.kind === "shout" ? Math.round(bfs * 1.08) : bfs}px ${font}`;
      lines.forEach((l, q) => g.fillText(l, bx, by - th / 2 + bfs * 0.6 + q * bfs * 1.2));
      g.font = `${bfs}px ${font}`;
      balloons.push({ kind: b.kind, x: bx - rx * ex, y: by - ry * ex, w: rx * ex * 2, h: ry * ex * 2, text: { x: bx - tw / 2, y: by - th / 2, w: tw, h: th } });
      cy = by + ry * ex + 6 * u;
    });
    g.restore();
    g.strokeStyle = head.ink; g.lineWidth = Math.round(6 * u); g.strokeRect(r.x, r.y, r.w, r.h);
    meta.push({ rect: r, balloons, sfx: sfxBoxes });
  }
  return { canvas: c, panels: meta, rects };
}

export async function writePages(file, outDir, { pdf } = {}) {
  const dir = path.dirname(path.resolve(file)), comic = loadComic(file), files = [], jpgs = [];
  fs.mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < comic.pages.length; i++) { const { canvas } = await drawPage(comic, i, { dir }); const f = path.join(outDir, `page-${String(i + 1).padStart(2, "0")}.png`); fs.writeFileSync(f, canvas.toBuffer("image/png")); files.push(f); if (pdf) jpgs.push(canvas.toBuffer("image/jpeg", 92)); }
  if (pdf) pdfFromJpegs(jpgs, PAGE.width, PAGE.height, pdf);
  return { pages: files.length, files, ...(pdf ? { pdf } : {}) };
}

export function loadComic(file) {
  const dir = path.dirname(path.resolve(file)), text = fs.readFileSync(file, "utf8"), first = parseComic(text);
  const bibleText = first.head.bible && fs.existsSync(path.resolve(dir, first.head.bible)) ? fs.readFileSync(path.resolve(dir, first.head.bible), "utf8") : undefined;
  const c = parseComic(text, { bibleText });
  if (c.problems.length) throw new Error(`fix the comic first:\n- ${c.problems.join("\n- ")}`);
  return { ...c, dir, bibleText };
}

/** The balloons as a dialogue script (animspec-audio), voices from the bible; a silent panel becomes a pause. */
export function toDialogue(comic) {
  if (!comic.bibleText) throw new Error("voices come from the bible: set bible: bible.md in the comic");
  const cast = parseBible(comic.bibleText).cast, id = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 16) || "x";
  const used = new Set(comic.pages.flatMap((p) => p.panels.flatMap((x) => x.balloons.map((b) => b.who.toLowerCase()))));
  const head = [`title: ${comic.head.title ?? "Comic"}`, ...cast.filter((c) => used.has(c.name.toLowerCase())).map((c) => `speaker ${id(c.name)}: ${c.voice} name "${c.name}"`), "gaps: turn 0.4 same 0.6 head 1.2 tail 1.5", "---"];
  const lines = comic.pages.flatMap((p) => p.panels.flatMap((x) => (x.balloons.length ? x.balloons.map((b) => `${id(b.who).toUpperCase()}: ${b.text.replace(/["“”]/g, "")}`) : [`(pause ${x.seconds ?? 2.5})`])));
  return `${head.concat(lines).join("\n")}\n`;
}

/** When each panel and balloon happens, from the voices (dialogue.json) or a reading-time schedule. */
export function schedule(comic, dialogue) {
  const panels = comic.pages.flatMap((p, pi) => p.panels.map((x, i) => ({ pi, i, x }))), segs = dialogue?.segments ?? [], MOVE = 0.7;
  const nBalloons = panels.reduce((a, p) => a + p.x.balloons.length, 0);
  if (dialogue && segs.length !== nBalloons) throw new Error(`the voices have ${segs.length} lines, the balloons ${nBalloons}: voice the comic again (comic.mjs voices)`);
  let t = 0.8, k = 0, said = 0; const out = [];
  for (const p of panels) {
    const times = p.x.balloons.map(() => { const s = segs[k++]; return s ? s.t0 : null; }), prev = out.at(-1);
    let start = t;
    // with voices the lines set the clock: arrive just before the first line, cutting a silent panel's hold short,
    // but never before the previous panel has settled or its last line has nearly finished
    if (dialogue && times.length) { start = Math.max(times[0] - MOVE - 0.3, prev ? prev.arrive + 0.3 : 0, said - 0.2); if (prev && start < prev.end) prev.end = start; }
    const arrive = start + MOVE, at = times.map((tt, q) => (tt ?? arrive + 0.3 + q * 1.8));
    if (dialogue && times.length) said = segs[k - 1].t1;
    const end = dialogue && times.length ? Math.max(arrive + 0.8, said + 0.5) : arrive + (p.x.seconds ?? (p.x.balloons.length ? 0.6 + 1.8 * p.x.balloons.length : 2)) + (p.x.sfx.length ? 0.5 : 0);
    out.push({ ...p, start, arrive, end, balloonAt: at, sfxAt: arrive + 0.1 }); t = end;
  }
  const duration = Math.max(t + 1, (dialogue?.duration ?? 0));
  return { panels: out, duration };
}

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export async function renderMotion(file, out, { audio, dialogue: dlgFile, draft = false, vertical = false } = {}) {
  const comic = loadComic(file), dir = comic.dir, dialogue = dlgFile ? JSON.parse(fs.readFileSync(dlgFile, "utf8")) : undefined;
  if (!draft) { const at = (f) => path.resolve(dir, f); const prod = { production: comic.head.production, section: comic.head.section }; checkDirection({ direction: comic.head.direction, ...prod }, at); checkPreproduction({ storyboard: comic.head.storyboard, bible: comic.head.bible, story: true, ...prod }, at); }
  const [OW, OH] = vertical ? (draft ? [540, 960] : [1080, 1920]) : draft ? [960, 540] : [1920, 1080], fps = 30, sc = schedule(comic, dialogue), frames = Math.round(sc.duration * fps);
  const cache = new Map();
  function fit(r) { const pad = 0.05, w0 = r.w * (1 + pad * 2), h0 = r.h * (1 + pad * 2), a = OW / OH; let w = w0, h = h0; if (w / h > a) h = w / a; else w = h * a; const cx = r.x + r.w / 2, cy = r.y + r.h / 2; return { x: cx - w / 2, y: cy - h / 2, w, h }; }
  async function state(pi, show) { const key = `${pi}:${JSON.stringify(show)}`; if (!cache.has(key)) { if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(key, (await drawPage(comic, pi, { dir, show })).canvas); } return cache.get(key); }
  const rectsOf = new Map(); for (let pi = 0; pi < comic.pages.length; pi++) rectsOf.set(pi, layoutPage(comic.pages[pi], PAGE.width, PAGE.height, { top: pi === 0 && comic.head.title ? 110 : 0 }));
  const unchecked = out.replace(/\.mp4$/i, "") + ".unchecked.mp4", audioIn = audio ? ["-i", audio] : ["-f", "lavfi", "-t", String(sc.duration), "-i", "anullsrc=r=48000:cl=stereo"];
  const ff = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${OW}x${OH}`, "-r", String(fps), "-i", "-", ...audioIn, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", draft ? "26" : "18", "-preset", draft ? "veryfast" : "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", String(frames / fps), unchecked], { stdio: ["pipe", "ignore", "pipe"] });
  let err = ""; ff.stderr.on("data", (d) => (err += d)); const done = new Promise((ok, no) => { ff.on("error", no); ff.on("close", (c) => (c ? no(new Error(`ffmpeg exited ${c}: ${err.slice(-300)}`)) : ok())); });
  const outC = createCanvas(OW, OH), og = outC.getContext("2d"), clamp = (x) => Math.min(1, Math.max(0, x));
  const showAt = (pi, t) => comic.pages[pi].panels.map((x, i) => { const s = sc.panels.find((y) => y.pi === pi && y.i === i); if (!s || s.start > t) return { balloons: 0, sfx: 0 }; return { balloons: s.balloonAt.filter((bt) => bt <= t).length, sfx: t >= s.sfxAt ? x.sfx.length : 0 }; });
  // a panel's framing, pushing in 3% across its time. Never a fast pan: a halftone screen or speed lines swept across
  // the frame strobe (and fail the flash check), so panels change by a dissolve.
  async function view(p, t, alpha) {
    const R = rectsOf.get(p.pi)[p.i], r = fit(R), k = 1 + 0.03 * (1 - clamp((t - p.start) / (p.end - p.start))), w = r.w * k, h = r.h * k, sx = r.x + (r.w - w) / 2, sy = r.y + (r.h - h) / 2, z = OW / w, e = 4;
    og.save(); og.beginPath(); og.rect((R.x - e - sx) * z, (R.y - e - sy) * z, (R.w + 2 * e) * z, (R.h + 2 * e) * z); og.clip();   // only this panel: neighbours would double-expose in the dissolve
    og.globalAlpha = alpha; og.drawImage(await state(p.pi, showAt(p.pi, t)), sx, sy, w, h, 0, 0, OW, OH); og.restore();
  }
  for (let f = 0; f < frames; f++) {
    const t = f / fps; let k = sc.panels.findIndex((p) => t < p.end); if (k < 0) k = sc.panels.length - 1;
    const p = sc.panels[k], prev = sc.panels[k - 1], q = ease(clamp((t - p.start) / (p.arrive - p.start)));
    og.fillStyle = comic.head.paper; og.fillRect(0, 0, OW, OH);
    if (prev && q < 1) { await view(prev, t, 1); await view(p, t, q); } else await view(p, t, k === 0 ? q : 1);
    const img = og.getImageData(0, 0, OW, OH); if (!ff.stdin.write(Buffer.from(img.data.buffer))) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await done;
  const flash = await checkFlash(unchecked); if (!flash.pass) return { video: unchecked, pass: false, hits: flash.hits.slice(0, 5) };
  fs.renameSync(unchecked, out); let loudness = null; if (audio) { try { loudness = measure(out); } catch { /* silent */ } }
  return { video: out, pass: true, frames, seconds: +(frames / fps).toFixed(3), panels: sc.panels.length, loudness };
}

/** One storyboard row per panel (preprod.mjs board from-comic). */
export function storyboardRows(comic) {
  const sc = schedule(comic);
  return sc.panels.map((p) => ({ length: `${+(p.end - p.start).toFixed(1)}s`, what: `${comic.pages[p.pi].title}, panel ${p.i + 1}: ${p.x.art.kind}${p.x.art.args?.length ? ` ${p.x.art.args.join(" ")}` : ""}${p.x.captions.length ? ` / ${p.x.captions[0]}` : ""}${p.x.sfx.length ? ` / ${p.x.sfx.map((s) => s.text).join(" ")}` : ""}`, who: [...new Set(p.x.balloons.map((b) => b.who))].join(", "), sound: p.x.balloons.map((b) => `${b.who}: ${b.text}`).join(" / "), method: "comic" }));
}

async function main(argv) {
  const [cmd, file, ...rest] = argv, flags = {}, pos = [];
  for (let i = 0; i < rest.length; i++) { if (rest[i].startsWith("--")) { const k = rest[i].slice(2); if (rest[i + 1] && !rest[i + 1].startsWith("--")) { flags[k] = rest[i + 1]; i++; } else flags[k] = true; } else pos.push(rest[i]); }
  if (cmd === "check" && file) { const c = loadComic(file); return console.log(JSON.stringify({ ok: true, pages: c.pages.length, panels: c.pages.reduce((a, p) => a + p.panels.length, 0), balloons: c.pages.reduce((a, p) => a + p.panels.reduce((b, x) => b + x.balloons.length, 0), 0) })); }
  if (cmd === "pages" && file && pos[0]) return console.log(JSON.stringify(await writePages(file, pos[0], { pdf: flags.pdf })));
  if (cmd === "voices" && file && pos[0]) { fs.writeFileSync(pos[0], toDialogue(loadComic(file))); return console.log(`wrote ${pos[0]}: node scripts/dialogue.mjs plan ${pos[0]} audio-plan.json, voice it (Kokoro), then layout and mix`); }
  if (cmd === "motion" && file && pos[0]) { const r = await renderMotion(file, pos[0], { audio: flags.audio, dialogue: flags.dialogue, draft: !!flags.draft, vertical: !!flags.vertical }); console.log(JSON.stringify(r)); if (!r.pass) die(`flash check failed: kept ${r.video}`, 3); return; }
  die("usage: comic.mjs check <comic.md> | pages <comic.md> <out-dir> [--pdf comic.pdf] | voices <comic.md> <dialogue.txt> | motion <comic.md> <out.mp4> [--audio final.wav --dialogue dialogue.json] [--draft] [--vertical]", 2);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2)).catch((e) => die(e.message));
