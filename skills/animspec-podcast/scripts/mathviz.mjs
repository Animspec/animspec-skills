// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Math and science shots for collage episodes (the math skill): an n-dimensional cube, function plots, parametric
// curves, a pendulum simulated exactly, sorting algorithms step by step, and equations. Everything is computed, not
// keyframed, so a figure is right by construction. Expressions are read by a small parser (never eval'd).
//
//   { "ncube": 4, "plane": "xw", "speed": 0.15, "size": 0.5 }                     the tesseract (3-6 dimensions)
//   { "plot": ["sin(x)", "cos(x)"], "domain": [-6.28, 6.28], "range": [-1.5, 1.5], "draw": 0.8, "label": "y = sin x" }
//   { "parametric": { "x": "sin(3*t)", "y": "sin(2*t)" }, "t": [0, 6.2832], "draw": 0.9 }
//   { "pendulum": { "length": 1, "angle": 30, "damping": 0.05 }, "period": true }  angle in degrees, length in metres
//   { "sort": "insertion", "values": [5, 2, 9, 1, 6, 3] }                          bubble, insertion, selection, merge
//   { "equation": "E = mc^2", "note": "mass-energy equivalence" }

// ---------- a small, safe expression language: + - * / ^, unary minus, ( ), numbers, pi, e, x, t, and functions
const FUNCS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, log: Math.log10, ln: Math.log, floor: Math.floor, ceil: Math.ceil, sign: Math.sign };
/** Compile an expression in the given variables to a function of an object ({ x } or { t }). Throws on anything else. */
export function compile(src, vars = ["x"]) {
  const toks = String(src).match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z]+|[-+*/^(),]|\S/gi) ?? []; let i = 0;
  const peek = () => toks[i], eat = (t) => { if (toks[i] !== t) throw new Error(`"${src}": expected "${t}" at "${toks[i] ?? "the end"}"`); i++; };
  const atom = () => { const t = toks[i++]; if (t === undefined) throw new Error(`"${src}": ends too soon`);
    if (/^(\d|\.)/.test(t)) { const v = Number(t); return () => v; }
    if (t === "(") { const e = add(); eat(")"); return e; } if (t === "-") { const e = pow(); return (s) => -e(s); } if (t === "+") return pow();
    const k = t.toLowerCase(); if (k === "pi") return () => Math.PI; if (k === "e") return () => Math.E; if (vars.includes(k)) return (s) => s[k];
    if (FUNCS[k]) { eat("("); const a = add(); eat(")"); const f = FUNCS[k]; return (s) => f(a(s)); }
    throw new Error(`"${src}": unknown name "${t}" (variables: ${vars.join(", ")}; functions: ${Object.keys(FUNCS).join(", ")}; pi, e)`); };
  const pow = () => { const b = atom(); if (peek() === "^") { i++; const ex = pow(); return (s) => b(s) ** ex(s); } return b; };   // right-associative
  const mul = () => { let a = pow(); while (peek() === "*" || peek() === "/" || (peek() && /^[a-z(\d.]/i.test(peek()))) { const op = peek() === "*" || peek() === "/" ? toks[i++] : "*", b = pow(), l = a; a = op === "*" ? (s) => l(s) * b(s) : (s) => l(s) / b(s); } return a; };   // 2x and 2sin(x) multiply
  const add = () => { let a = mul(); while (peek() === "+" || peek() === "-") { const op = toks[i++], b = mul(), l = a; a = op === "+" ? (s) => l(s) + b(s) : (s) => l(s) - b(s); } return a; };
  const f = add(); if (i < toks.length) throw new Error(`"${src}": unexpected "${toks[i]}"`); return f;
}

// ---------- the n-cube
const PLANES = { xy: [0, 1], xz: [0, 2], yz: [1, 2], xw: [0, 3], yw: [1, 3], zw: [2, 3], wv: [3, 4] };
/** Vertices (as ±1 coordinates) and edges (pairs differing in one coordinate) of the n-cube. */
export function ncube(n) { const V = [], E = []; for (let k = 0; k < 1 << n; k++) V.push(Array.from({ length: n }, (_, d) => ((k >> d) & 1 ? 1 : -1)));
  for (let a = 0; a < V.length; a++) for (let d = 0; d < n; d++) { const b = a ^ (1 << d); if (a < b) E.push([a, b, d]); } return { V, E }; }
const rot = (p, [i, j], a) => { const q = [...p], c = Math.cos(a), s = Math.sin(a); q[i] = p[i] * c - p[j] * s; q[j] = p[i] * s + p[j] * c; return q; };
/** Project n-D to 2-D: perspective from the highest dimension down to 3, then a view tilt and a 3-D perspective. */
export function project(p, { distance = 3, tilt = 0.35 } = {}) { let q = [...p]; while (q.length > 3) { const w = q.pop(), k = 1 / (distance - w); q = q.map((v) => v * k * (distance - 1)); }
  q = rot(q, [1, 2], tilt); q = rot(q, [0, 2], tilt * 0.6); const k = 1 / (distance - q[2] * 0.5); return [q[0] * k * (distance - 0.5), q[1] * k * (distance - 0.5)]; }

// ---------- sorting, recorded step by step
/** Every state of a sort: { a: the array, hi: indices being compared, swap: whether they swapped, done: sorted prefix/suffix }. */
export function sortSteps(kind, values) {
  const a = [...values], out = [{ a: [...a], hi: [] }], push = (hi, swap = false) => out.push({ a: [...a], hi, swap });
  if (kind === "bubble") { for (let n = a.length; n > 1; n--) for (let i = 0; i + 1 < n; i++) { const sw = a[i] > a[i + 1]; if (sw) [a[i], a[i + 1]] = [a[i + 1], a[i]]; push([i, i + 1], sw); } }
  else if (kind === "insertion") { for (let i = 1; i < a.length; i++) for (let j = i; j > 0; j--) { const sw = a[j - 1] > a[j]; if (sw) [a[j - 1], a[j]] = [a[j], a[j - 1]]; push([j - 1, j], sw); if (!sw) break; } }
  else if (kind === "selection") { for (let i = 0; i < a.length - 1; i++) { let m = i; for (let j = i + 1; j < a.length; j++) { push([m, j]); if (a[j] < a[m]) m = j; } if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; push([i, m], true); } } }
  else if (kind === "merge") { const ms = (lo, hi) => { if (hi - lo < 2) return; const mid = (lo + hi) >> 1; ms(lo, mid); ms(mid, hi); const L = a.slice(lo, mid), R = a.slice(mid, hi); let i = 0, j = 0, k = lo; while (i < L.length || j < R.length) { const takeL = j >= R.length || (i < L.length && L[i] <= R[j]); a[k] = takeL ? L[i++] : R[j++]; push([k], true); k++; } }; ms(0, a.length); }
  else throw new Error(`sort: bubble, insertion, selection or merge, not "${kind}"`);
  out.push({ a: [...a], hi: [], done: true }); return out;
}

// ---------- a pendulum, integrated (RK4) at a fixed step from rest at the given angle
export function pendulumAt(time, { length = 1, angle = 30, g = 9.81, damping = 0 } = {}) {
  let th = (angle * Math.PI) / 180, w = 0; const h = 1 / 240, f = (a, v) => [v, -(g / length) * Math.sin(a) - damping * v];
  for (let s = 0; s < Math.round(time / h); s++) { const k1 = f(th, w), k2 = f(th + (h / 2) * k1[0], w + (h / 2) * k1[1]), k3 = f(th + (h / 2) * k2[0], w + (h / 2) * k2[1]), k4 = f(th + h * k3[0], w + h * k3[1]);
    th += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); w += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); }
  return th;
}

/** Before any frame: every expression compiles, every parameter is in range. */
export function validate(shots) {
  shots.forEach((s, i) => {
    if (s.ncube !== undefined) { if (!(Number.isInteger(s.ncube) && s.ncube >= 3 && s.ncube <= 6)) throw new Error(`shot ${i + 1}: ncube is the dimension, 3 to 6`); if (s.plane && !PLANES[s.plane]) throw new Error(`shot ${i + 1}: plane: ${Object.keys(PLANES).join(", ")}`); if (s.plane === "wv" && s.ncube < 5) throw new Error(`shot ${i + 1}: plane wv needs 5 dimensions`); if (/w/.test(s.plane ?? (s.ncube >= 4 ? "xw" : "xz")) && s.ncube < 4) throw new Error(`shot ${i + 1}: a w plane needs 4 dimensions`); }
    if (s.plot !== undefined) [].concat(s.plot).forEach((e) => compile(e, ["x"]));
    if (s.parametric !== undefined) { compile(s.parametric.x, ["t"]); compile(s.parametric.y, ["t"]); }
    if (s.sort !== undefined) { if (!Array.isArray(s.values) || s.values.length < 2 || s.values.length > 40 || !s.values.every(Number.isFinite)) throw new Error(`shot ${i + 1}: sort needs 2 to 40 numbers in "values"`); sortSteps(s.sort, s.values); }
    if (s.pendulum !== undefined && !(s.pendulum.length > 0 && Math.abs(s.pendulum.angle ?? 30) < 180)) throw new Error(`shot ${i + 1}: pendulum needs length > 0 and |angle| < 180`);
  });
}

const text = (c, str, x, y, size, color, align = "center", font = "Georgia", bold = false) => { const { g, u } = c; g.font = `${bold ? "bold " : ""}${Math.round(size * u)}px "${font}"`; g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y); };
/** A round tick step for a span: 1, 2 or 5 times a power of ten, about 4-8 ticks. */
export const niceStep = (span) => { const p = 10 ** Math.floor(Math.log10(span / 5)); return [1, 2, 5, 10].map((m) => m * p).find((st) => span / st <= 8) ?? 10 * p; };
function axes(c, L, R, T, B, X, Y, dom, rng) { const { g, u, P, rgba } = c, sx = niceStep(dom[1] - dom[0]), sy = niceStep(rng[1] - rng[0]), lab = (v, st) => +v.toFixed(Math.max(0, -Math.floor(Math.log10(st))));
  g.strokeStyle = rgba(P.dim, 0.3); g.lineWidth = 1 * u; g.font = `${Math.round(20 * u)}px "Georgia"`; g.fillStyle = P.dim;
  for (let v = Math.ceil(dom[0] / sx) * sx; v <= dom[1] + 1e-9; v += sx) { g.beginPath(); g.moveTo(X(v), T); g.lineTo(X(v), B); g.stroke(); g.textAlign = "center"; g.fillText(String(lab(v, sx)), X(v), B + 28 * u); }
  for (let v = Math.ceil(rng[0] / sy) * sy; v <= rng[1] + 1e-9; v += sy) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(R, Y(v)); g.stroke(); g.textAlign = "right"; g.fillText(String(lab(v, sy)), L - 10 * u, Y(v) + 7 * u); }
  g.strokeStyle = P.dim; g.lineWidth = 2.5 * u; if (dom[0] <= 0 && dom[1] >= 0) { g.beginPath(); g.moveTo(X(0), T); g.lineTo(X(0), B); g.stroke(); } if (rng[0] <= 0 && rng[1] >= 0) { g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(R, Y(0)); g.stroke(); } }
function curve(c, pts, k, colour, width = 5) { const { g, u } = c, n = Math.max(1, Math.floor(pts.length * k)); g.strokeStyle = colour; g.lineWidth = width * u; g.lineJoin = "round"; g.beginPath(); let pen = false;
  for (let i = 0; i < n; i++) { const p = pts[i]; if (!p) { pen = false; continue; } pen ? g.lineTo(...p) : g.moveTo(...p); pen = true; } g.stroke(); }

export const KINDS = {
  ncube(c, s) {
    const { g, u, P, t, W, H } = c, n = s.ncube, { V, E } = ncube(n), plane = PLANES[s.plane ?? (n >= 4 ? "xw" : "xz")], a = t * (s.speed ?? 0.15) * Math.PI * 2, sz = (s.size ?? 0.5) * H * 0.5, cx = (s.x ?? 0.5) * W, cy = (s.y ?? 0.47) * H;
    const P2 = V.map((v) => { let q = rot(v, plane, a); if (n >= 4 && plane[1] !== 1) q = rot(q, [0, 1], a * 0.25); const [x, y] = project(q, { distance: s.distance ?? 3, tilt: s.tilt ?? 0.35 }); return [cx + x * sz * 0.55, cy + y * sz * 0.55]; });
    for (const [i, j, d] of E) { g.strokeStyle = s.accentNew !== false && d === n - 1 ? P.accent : P.text; g.lineWidth = (d === n - 1 ? 3 : 2.5) * u; g.globalAlpha = d === n - 1 ? 0.95 : 0.8; g.beginPath(); g.moveTo(...P2[i]); g.lineTo(...P2[j]); g.stroke(); }
    g.globalAlpha = 1; if (s.vertices !== false) { g.fillStyle = P.text; for (const p of P2) { g.beginPath(); g.arc(p[0], p[1], 5 * u, 0, 7); g.fill(); } }
    if (s.label !== false) text(c, `${n}-cube: ${V.length} vertices, ${E.length} edges`, W / 2, H - 150 * u, 30, P.dim);
  },
  plot(c, s) {
    const { u, P, t, d, W, H, ease, clamp } = c, fs = [].concat(s.plot).map((e) => compile(e, ["x"])), dom = s.domain ?? [-2 * Math.PI, 2 * Math.PI], L = 200 * u, R = W - 200 * u, T = 170 * u, B = H - 200 * u;
    const N = 400, xs = Array.from({ length: N + 1 }, (_, i) => dom[0] + ((dom[1] - dom[0]) * i) / N), ys = fs.map((f) => xs.map((x) => f({ x })));
    const fin = ys.flat().filter(Number.isFinite), rng = s.range ?? [Math.min(...fin) - 0.2, Math.max(...fin) + 0.2], X = (x) => L + ((R - L) * (x - dom[0])) / (dom[1] - dom[0]), Y = (y) => B - ((B - T) * (y - rng[0])) / (rng[1] - rng[0]);
    axes(c, L, R, T, B, X, Y, dom, rng); const k = s.draw ? ease(clamp(t / (d * s.draw))) : 1, cols = [P.accent, P.text, P.dim];
    ys.forEach((col, j) => curve(c, col.map((y, i) => (Number.isFinite(y) && y >= rng[0] - 1 && y <= rng[1] + 1 ? [X(xs[i]), Y(y)] : null)), k, cols[j % 3]));
    if (s.label) text(c, s.label, L, T - 30 * u, 40, P.text, "left", "Georgia", true);
  },
  parametric(c, s) {
    const { u, P, t, d, W, H, ease, clamp } = c, fx = compile(s.parametric.x, ["t"]), fy = compile(s.parametric.y, ["t"]), [t0, t1] = s.t ?? [0, 2 * Math.PI], N = 1200;
    const pts = Array.from({ length: N + 1 }, (_, i) => { const tt = t0 + ((t1 - t0) * i) / N; return [fx({ t: tt }), fy({ t: tt })]; }), m = Math.max(...pts.flat().map(Math.abs)) || 1, sc = (H * 0.36) / m;
    const k = s.draw ? ease(clamp(t / (d * s.draw))) : 1; curve(c, pts.map(([x, y]) => [W / 2 + x * sc, H * 0.47 - y * sc]), k, P.accent, 4);
    const last = pts[Math.max(0, Math.floor(N * k) - 1)]; c.g.fillStyle = P.text; c.g.beginPath(); c.g.arc(W / 2 + last[0] * sc, H * 0.47 - last[1] * sc, 9 * u, 0, 7); c.g.fill();
    text(c, s.label ?? `x = ${s.parametric.x},  y = ${s.parametric.y}`, W / 2, H - 150 * u, 32, P.dim);
  },
  pendulum(c, s) {
    const { g, u, P, t, W, H, rgba } = c, o = s.pendulum, Lpx = Math.min(H * 0.55, (o.length ?? 1) * H * 0.4), px = W / 2, py = 170 * u, trail = [];
    for (let k = 12; k >= 0; k--) { const th = pendulumAt(Math.max(0, t - k * 0.04), o); trail.push([px + Math.sin(th) * Lpx, py + Math.cos(th) * Lpx]); }
    const [bx, by] = trail.at(-1); trail.slice(0, -1).forEach(([x, y], i) => { g.fillStyle = rgba(P.accent, (i + 1) / trail.length * 0.35); g.beginPath(); g.arc(x, y, 18 * u, 0, 7); g.fill(); });
    g.strokeStyle = P.dim; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(px - 120 * u, py); g.lineTo(px + 120 * u, py); g.stroke(); g.strokeStyle = P.text; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(px, py); g.lineTo(bx, by); g.stroke();
    g.fillStyle = P.accent; g.beginPath(); g.arc(bx, by, 30 * u, 0, 7); g.fill();
    if (s.period) text(c, `T ≈ 2π√(L/g) = ${(2 * Math.PI * Math.sqrt((o.length ?? 1) / (o.g ?? 9.81))).toFixed(2)} s   (L = ${o.length ?? 1} m)`, W / 2, H - 150 * u, 32, P.dim);
  },
  sort(c, s) {
    const { g, u, P, t, d, W, H } = c, steps = sortSteps(s.sort, s.values), k = Math.min(steps.length - 1, Math.floor((t / Math.max(0.5, d * 0.85)) * (steps.length - 1))), st = steps[k], n = st.a.length, max = Math.max(...s.values.map(Math.abs)) || 1;
    const L = 220 * u, R = W - 220 * u, B = H - 220 * u, slot = (R - L) / n, bw = slot * 0.7;
    st.a.forEach((v, i) => { const h = (Math.abs(v) / max) * (H * 0.5); g.fillStyle = st.done ? P.accent : st.hi.includes(i) ? (st.swap ? P.accent : P.text) : P.dim; g.fillRect(L + i * slot + (slot - bw) / 2, B - h, bw, h); if (n <= 20) text(c, String(v), L + i * slot + slot / 2, B + 36 * u, 26, P.dim); });
    text(c, `${s.sort} sort`, L, 170 * u, 44, P.text, "left", "Georgia", true); text(c, st.done ? "sorted" : `step ${k} of ${steps.length - 2}`, R, 170 * u, 30, st.done ? P.accent : P.dim, "right");
  },
  equation(c, s) {
    const { g, u, P, t, W, H } = c, shown = Math.floor(t * 14), parts = []; let i = 0;   // a^b and a^{...} as raised, smaller text
    while (i < s.equation.length) { if (s.equation[i] === "^") { i++; let sup = ""; if (s.equation[i] === "{") { i++; while (i < s.equation.length && s.equation[i] !== "}") sup += s.equation[i++]; i++; } else { while (i < s.equation.length && /[\w.]/.test(s.equation[i])) sup += s.equation[i++]; } parts.push({ text: sup, sup: true }); } else parts.push({ text: s.equation[i++], sup: false }); }
    const size = 110 * u, sizeOf = (p) => (p.sup ? size * 0.6 : size), width = parts.reduce((a, p) => { g.font = `italic ${Math.round(sizeOf(p))}px "Georgia"`; return a + g.measureText(p.text).width; }, 0); let x = W / 2 - width / 2, n = 0;
    for (const p of parts) { g.font = `italic ${Math.round(sizeOf(p))}px "Georgia"`; const vis = p.text.slice(0, Math.max(0, shown - n)); n += p.text.length; g.fillStyle = P.text; g.textAlign = "left"; g.fillText(vis, x, H * 0.47 - (p.sup ? size * 0.42 : 0)); x += g.measureText(p.text).width; }
    if (s.note && t > s.equation.length / 14 + 0.3) text(c, s.note, W / 2, H * 0.47 + 110 * u, 40, P.accent);
  },
};
