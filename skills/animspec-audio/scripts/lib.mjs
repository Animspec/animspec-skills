// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Shared helpers: ffmpeg decode, FFT, timing validation. No dependencies.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";

export const SR = 22050;
export const sha256 = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + "\n");
export const die = (msg, code = 1) => { console.error(`error: ${msg}`); process.exit(code); };

export function decodePcm(file) {
  if (!fs.existsSync(file)) throw new Error(`no such audio file: ${file}`);
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 2 ** 31 - 1 });
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.byteLength & ~3)));
}

/** In-place radix-2 FFT. */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, tr = re[j] * c - im[j] * s, ti = re[j] * s + im[j] * c;
        re[j] = re[i] - tr; im[j] = im[i] - ti; re[i] += tr; im[i] += ti;
      }
    }
  }
}

/** Mean power in log-spaced bands, for a Hann window centred on sample `centre`. */
export function bandAnalyser(win, bands, lo = 40, hi = 10000) {
  const hann = Float64Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
  const edge = Array.from({ length: bands + 1 }, (_, b) => lo * (hi / lo) ** (b / bands));
  const ranges = edge.slice(0, -1).map((f, b) => {
    const a = Math.max(1, Math.round((f * win) / SR));
    return [a, Math.max(a + 1, Math.round((edge[b + 1] * win) / SR))];
  });
  return (pcm, centre) => {
    const re = new Float64Array(win), im = new Float64Array(win), s = centre - (win >> 1);
    for (let i = 0; i < win; i++) re[i] = (pcm[s + i] ?? 0) * hann[i];
    fft(re, im);
    return Float64Array.from(ranges, ([a, b]) => {
      let sum = 0;
      for (let k = a; k < b; k++) sum += re[k] * re[k] + im[k] * im[k];
      return sum / (b - a) / ((win * win) / 16);
    });
  };
}

/** Throws on a timing file later steps could misread. Returns it unchanged. */
export function checkTiming(t) {
  const bad = (m) => { throw new Error(`timing: ${m}`); };
  if (!(t.duration > 0)) bad("duration must be positive");
  if (!/^[0-9a-f]{64}$/.test(t.audioSha256 ?? "")) bad("audioSha256 missing");
  if (!Array.isArray(t.beats) || !Array.isArray(t.sections) || !Array.isArray(t.warnings)) bad("beats, sections and warnings must be arrays");
  let last = -1;
  for (const b of t.beats) { if (!(b.t > last && b.t <= t.duration)) bad(`beat at ${b.t} out of order or range`); last = b.t; }
  let end = 0;
  for (const s of t.sections) {
    if (Math.abs(s.start - end) > 0.01 || !(s.end > s.start)) bad(`section "${s.label}" leaves a gap or overlaps at ${s.start}`);
    end = s.end;
  }
  if (t.sections.length && Math.abs(end - t.duration) > 0.05) bad("sections must cover the whole song");
  for (const w of t.words ?? []) if (!(w.t1 >= w.t0 && w.t0 >= 0)) bad(`word "${w.text}" has a bad span`);
  return t;
}

/** A minimal PDF: one JPEG per page, each page half the image's pixel size in points. Returns [width, height] in points. */
export function pdfFromJpegs(jpegs, width, height, outPdf) {
  const W = width * 0.5, H = height * 0.5, objs = [], add = (body) => { objs.push(body); return objs.length; };
  const catalog = add(null), pagesObj = add(null), kids = [];
  jpegs.forEach((jpg) => { const img = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`), jpg, Buffer.from("\nendstream")]));
    const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`, content = add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`)); });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`; objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const parts = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")], offs = []; let pos = parts[0].length;
  objs.forEach((o, i) => { const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(o) ? o : Buffer.from(o), Buffer.from("\nendobj\n")]); offs.push(pos); parts.push(b); pos += b.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  fs.writeFileSync(outPdf, Buffer.concat([...parts, Buffer.from(xref)])); return [W, H];
}
