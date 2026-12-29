// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Lesson shots for collage episodes (the lesson skill): a quiz with a thinking pause and an answer reveal, a step-by-step
// diagram, and a vocabulary card. Pair them with a two-voice script (a teacher and a learner) and `<!-- pause N -->`.
//
//   { "quiz": "Which gas do plants take in?", "options": ["Oxygen", "Carbon dioxide", "Nitrogen"], "answer": 1 }
//        the question types out, the options appear, a ring counts down through the shot (put <!-- pause 4 --> after
//        the question in the script to give it thinking time). The next shot repeats the quiz with "reveal": true.
//   { "steps": ["Light", "Water", "Sugar"], "title": "Photosynthesis", "upTo": 2 }   steps 1..upTo shown, step upTo drawing on
//   { "word": "la manzana", "say": "lah mahn-SAH-nah", "meaning": "the apple", "example": "Me gusta la manzana." }

/** Before any frame: quizzes have 2-4 options and a valid answer; steps have 1-8 items and upTo in range. */
export function validate(shots) {
  shots.forEach((s, i) => {
    if (s.quiz !== undefined) { if (!Array.isArray(s.options) || s.options.length < 2 || s.options.length > 4) throw new Error(`shot ${i + 1}: a quiz needs 2 to 4 options`);
      if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer >= s.options.length) throw new Error(`shot ${i + 1}: quiz "answer" is the index of the right option (0 to ${s.options.length - 1})`); }
    if (s.steps !== undefined) { if (!Array.isArray(s.steps) || !s.steps.length || s.steps.length > 8) throw new Error(`shot ${i + 1}: steps needs 1 to 8 items`);
      if (s.upTo !== undefined && !(Number.isInteger(s.upTo) && s.upTo >= 1 && s.upTo <= s.steps.length)) throw new Error(`shot ${i + 1}: upTo must be 1 to ${s.steps.length}`); }
    if (s.word !== undefined && !s.meaning) throw new Error(`shot ${i + 1}: a word card needs its "meaning"`);
  });
}
const text = (c, str, x, y, size, color, align = "center", font = "Georgia", bold = false) => { const { g, u } = c; g.font = `${bold ? "bold " : ""}${Math.round(size * u)}px "${font}"`; g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y); };
function box(c, x, y, w, h, { fill, stroke, lw = 3 }) { const { g, u } = c, r = 18 * u; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw * u; g.stroke(); } }

export const KINDS = {
  quiz(c, s) {
    const { g, u, P, t, d, W, type, rgba, clamp } = c, L = "ABCD";
    type(g, s.quiz, W / 2, 210 * u, 54, s.reveal ? 99 : t, { font: "Georgia", typed: !s.reveal });
    const appear = s.reveal ? 0 : Math.min(1.2, s.quiz.length / 28 + 0.2), cols = s.options.length > 2 ? 2 : 1, bw = cols === 2 ? 700 * u : 900 * u, bh = 110 * u;
    s.options.forEach((o, i) => { if (t < appear + i * 0.25 && !s.reveal) return; const col = i % cols, row = Math.floor(i / cols), x = cols === 2 ? (col ? 1000 * u : 220 * u) : (W - bw) / 2, y = 330 * u + row * 150 * u, right = s.reveal && i === s.answer, faded = s.reveal && i !== s.answer;
      box(c, x, y, bw, bh, { fill: right ? rgba(P.accent, 0.25) : rgba(P.ink, 0.5), stroke: right ? P.accent : faded ? rgba(P.dim, 0.4) : P.dim, lw: right ? 5 : 3 });
      text(c, L[i], x + 50 * u, y + 70 * u, 44, right ? P.accent : faded ? rgba(P.dim, 0.6) : P.accent, "center", "Georgia", true); text(c, o, x + 100 * u, y + 70 * u, 40, faded ? rgba(P.text, 0.45) : P.text, "left");
      if (right) { const tx = x + bw - 70 * u, ty = y + bh / 2; g.strokeStyle = P.accent; g.lineWidth = 8 * u; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(tx - 18 * u, ty); g.lineTo(tx - 4 * u, ty + 16 * u); g.lineTo(tx + 22 * u, ty - 18 * u); g.stroke(); } });   // a drawn tick: fonts may lack ✓
    if (!s.reveal && s.countdown !== false) { const start = appear + s.options.length * 0.25 + 0.3, k = clamp((t - start) / Math.max(0.5, d - start - 0.2)); if (t > start) { const cx = 1760 * u, cy = 180 * u, r = 56 * u;
      g.strokeStyle = rgba(P.dim, 0.4); g.lineWidth = 10 * u; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = P.accent; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); g.stroke();
      text(c, String(Math.max(0, Math.ceil((1 - k) * Math.max(0.5, d - start - 0.2)))), cx, cy + 16 * u, 44, P.text, "center", "Georgia", true); } }   // empties smoothly: no blinking
  },
  steps(c, s) {
    const { g, u, P, t, d, W, rgba, ease, clamp } = c, n = s.steps.length, upTo = s.upTo ?? n, per = s.upTo ? 0 : Math.min(1.2, (d * 0.8) / n), bw = Math.min(300 * u, (1600 * u - (n - 1) * 70 * u) / n), bh = 140 * u, x0 = (W - (n * bw + (n - 1) * 70 * u)) / 2, y = 420 * u;
    if (s.title) text(c, s.title, W / 2, 230 * u, 56, P.text, "center", "Georgia", true);
    s.steps.forEach((st, i) => { if (i >= upTo) return; const p = s.upTo ? (i === upTo - 1 ? ease(clamp(t / 0.8)) : 1) : ease(clamp((t - 0.2 - i * per) / 0.6)); if (p <= 0) return; const x = x0 + i * (bw + 70 * u), now = s.upTo ? i === upTo - 1 : p < 1;
      g.globalAlpha = p; box(c, x, y, bw, bh, { fill: rgba(P.ink, 0.55), stroke: now ? P.accent : P.dim, lw: now ? 5 : 3 }); text(c, `${i + 1}`, x + 30 * u, y + 40 * u, 26, P.accent, "center", "Georgia", true);
      const words = st.split(" "), lines = []; let line = ""; g.font = `${Math.round(34 * u)}px "Georgia"`; for (const w of words) { if (g.measureText(line + " " + w).width > bw - 40 * u && line) { lines.push(line); line = w; } else line = line ? line + " " + w : w; } lines.push(line);
      lines.slice(0, 2).forEach((l, k) => text(c, l, x + bw / 2, y + bh / 2 + 12 * u + (k - (Math.min(2, lines.length) - 1) / 2) * 40 * u, 34, P.text));
      if (i > 0) { const ax = x - 62 * u, ay = y + bh / 2; g.strokeStyle = P.dim; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 50 * u, ay); g.stroke(); g.fillStyle = P.dim; g.beginPath(); g.moveTo(ax + 54 * u, ay); g.lineTo(ax + 40 * u, ay - 10 * u); g.lineTo(ax + 40 * u, ay + 10 * u); g.closePath(); g.fill(); }
      g.globalAlpha = 1; });
  },
  word(c, s) {
    const { u, P, t, W, H, type } = c;
    type(c.g, s.word, W / 2, H * 0.36, 110, t, { font: "Georgia", cps: 18 }); if (s.say && t > 0.6) text(c, `/ ${s.say} /`, W / 2, H * 0.36 + 80 * u, 36, P.dim);
    if (t > 1.0) text(c, s.meaning, W / 2, H * 0.36 + 170 * u, 54, P.accent, "center", "Georgia", true); if (s.example && t > 1.6) text(c, s.example, W / 2, H * 0.36 + 260 * u, 36, P.text);
  },
};
