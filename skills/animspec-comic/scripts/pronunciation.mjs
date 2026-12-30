// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Apply literal phrases to synthetic speech. Keep captions and the input plan intact.
function phrase(value, where) {
  if (typeof value !== "string" || !value || value.trim() !== value || /[\r\n\t]/u.test(value))
    throw new Error(where + " must be one nonempty phrase without surrounding whitespace");
  return value;
}

function entries(rules, where) {
  if (rules === undefined) return [];
  if (!rules || typeof rules !== "object" || Array.isArray(rules))
    throw new Error(where + " must map written phrases to spoken phrases");
  return Object.entries(rules).map(([key, value]) =>
    [phrase(key, where + " key"), phrase(value, where + " " + key)]);
}

export function speechReader(plan) {
  const shared = entries(plan.pronunciation, "plan.pronunciation");
  const speakers = new Map(Object.entries(plan.speakers ?? {}).map(([id, sp]) =>
    [id, entries(sp.pronunciation, "speaker " + id + " pronunciation")]));
  const cache = new Map();
  return (cue) => {
    const where = "cue " + cue.id;
    const local = entries(cue.pronunciation, where + " pronunciation");
    if (cue.spoken !== undefined && cue.pronunciation !== undefined)
      throw new Error(where + " must choose spoken or pronunciation");
    if (cue.spoken !== undefined) phrase(cue.spoken, where + " spoken");
    const provider = cue.source?.provider ?? plan.speakers?.[cue.speaker]?.provider;
    if (!["kokoro", "tts"].includes(provider)) return cue.text;
    if (cue.spoken !== undefined) return cue.spoken;
    if (!cue.text) return cue.text;
    let apply = cache.get(cue.speaker);
    if (!apply || local.length) {
      const table = new Map([...shared, ...(speakers.get(cue.speaker) ?? []), ...local]);
      const keys = Array.from(table.keys()).sort((a, b) => b.length - a.length);
      if (!keys.length) return cue.text;
      const choices = keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
      const word = "[\\p{L}\\p{M}\\p{N}_]";
      const pattern = new RegExp("(?<!" + word + ")(?:" + choices + ")(?!" + word + ")", "gu");
      apply = (s) => s.replace(pattern, (match) => table.get(match));
      if (!local.length) cache.set(cue.speaker, apply);
    }
    return apply(cue.text);
  };
}

export function speechPreview(plan, id) {
  const read = speechReader(plan);
  const rows = (plan.cues ?? []).filter((c) => c.layer === "voice" && (id === undefined || c.id === id))
    .map((c) => ({ id: c.id, speaker: c.speaker, text: c.text, spoken: read(c) }));
  if (id !== undefined && !rows.length) throw new Error("No voice cue " + id);
  return rows;
}

// Keep measured word positions for a simple respelling. If tokens expand or
// contract, let the caller use its existing estimated or whole-line timing.
export function captionTokens(cue, spoken, side) {
  if (!side || !cue.text || !spoken || !side.words?.length) return null;
  if (spoken === cue.text && (!side.spoken || side.spoken === cue.text)) return side.words;
  const written = cue.text.trim().split(/\s+/);
  if (written.length !== side.words.length || written.length !== spoken.trim().split(/\s+/).length) return null;
  return side.words.map((w, i) => ({ ...w, text: written[i] }));
}
