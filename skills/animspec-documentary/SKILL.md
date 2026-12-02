---
name: animspec-documentary
description: "Plan and render documentaries, explainers and video essays with animspec, timed to narration: a script with chapters and sourced claims, a recorded or synthesised voice, chapter cards, quotes, captions, charts and archive images, as a 16:9 film and a 9:16 cut. Use when someone wants a documentary, explainer, history or science video, a profile of a person or company, a data story, or a time-travel documentary drawn in a period camera style. Every factual claim needs a source before the final render."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux. A synthetic voice needs macOS say; otherwise record the narration."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "0.13.0"
---

# animspec documentary

Turn a script into a narrated film: a 16:9 documentary and a 9:16 cut, drawn with animspec and timed to the
voice. The rule that sets this skill apart: **every factual claim carries a source, or there is no final
render.** Paths are relative to this folder.

## Workflow

### 0. Inventory

```bash
node --version; ffmpeg -version | head -1; command -v say
npm install animspec@0.13.0 @napi-rs/canvas@1.0.11   # once, in the folder that holds this skill
```

Ask what the film is about, who it is for, how long, and whose voice. Agree what is in and out of scope.

### 1. The script, with sources

Write `script.md` with the user. The format, and how to find and cite sources, are in
[references/script.md](references/script.md):

```markdown
title: The Compact Cassette

# A tape in your pocket

Philips showed the Compact Cassette in Berlin in 1963.[^philips]

[^philips]: "Compact Cassette", Wikipedia. https://en.wikipedia.org/wiki/Compact_Cassette
```

```bash
node scripts/script.mjs check script.md
```

It reports every sentence with a number, a year, a quotation or a superlative that has no source, every
footnote that is broken or unused, and sources with no link or year. **Fix the script, never the checker.** A
judgement goes under `<!-- opinion -->` and must read as one. Never invent a source, a quote or a number: if
you can't verify it, cut it or say plainly that it is unverified. Show the user the sources list.

### 2. The voice

- **Recorded** (best): the user reads `script.md` as written, with a clear pause between sentences.
  `node scripts/align.mjs script.md voice.wav timing.json` matches sentences to the pauses. Show every warning,
  and check the edges by ear.
- **Synthetic**: `node scripts/narrate.mjs script.md voice.wav timing.json --voice Samantha` (macOS). Timing is
  exact. Say in the credits that the voice is synthetic. A cloned voice of a real person needs their consent.

Then `node scripts/track.mjs voice.wav timing.json track.asft`. Each sentence becomes the frame's label, so a
`caption` layer shows it; `amplitude` follows the voice.

### 3. Creative direction: a conversation, before anything is rendered

Read [references/styles.md](references/styles.md): explainer, profile, data story, and the period looks for a
time-travel documentary. Propose three directions that differ in kind, draw stills
(`node scripts/look.mjs looks.json looks.png`), look at them, recommend one with its weakness, and **stop until
the user answers.** Write `direction.md` quoting the answer; a final render is refused without it.

### 4. The shot list

One row per sentence or pair of sentences: what is said, what we see, its source. Pacing rules are in
[references/pacing.md](references/pacing.md). Cut on sentence ends, one idea per shot, a chapter card at each
chapter. Build each chapter as a spec whose `sequence` clips tile its frames
(`Math.round(seconds * 30)`), as in the music-video skill. Drawn art: `scripts/art.mjs` and `scripts/stage.mjs`.

Selection: `selectDetailed("data-viz", 0.3, 0, ["chapter-card", "quote-card", "line-chart"])`

```json
{ "background": "black", "accent": "#e0a030", "sequence": [
  { "from": 0, "to": 90, "layers": [ { "type": "chapter-card", "kicker": "CHAPTER ONE", "title": "A tape in your pocket" } ] },
  { "from": 90, "to": 240, "transition": { "type": "fade", "frames": 12 }, "layers": [
    { "type": "line-chart", "points": 12 },
    { "type": "caption", "position": "bottom" } ] },
  { "from": 240, "to": 330, "layers": [
    { "type": "quote-card", "quote": "It changed how we listened.", "attribution": "A. Person, 2001" } ] }
] }
```

### 5. Render

The project names the script, so the final render re-checks every source:

```json
{ "song": "voice.wav", "timing": "timing.json", "track": "track.asft", "script": "script.md",
  "direction": "direction.md", "width": 1920, "height": 1080, "seed": 7, "creative": true, "segments": [] }
```

```bash
node scripts/render.mjs film.json film-draft.mp4 --draft
node scripts/contact-sheet.mjs film-draft.mp4 sheet.png
node scripts/render.mjs film.json film.mp4
```

The 9:16 cut is a window of the film (one or two chapters, starting on a sentence), redrawn for the tall frame.

### 6. Deliver

The film, the cut, their manifests, the sources list as text for the description, whether the voice is
synthetic, the flash result in its exact words, and what you did not check.

## Rules

1. No unsourced fact, no invented quote, no fabricated archive. Reconstructions are labelled as such.
2. Images and footage the user supplies need their rights; ask.
3. Never weaken the source check or the flash check to get a render through.
4. No video before the user has answered on the direction.

## Reference

- [references/script.md](references/script.md): the script format and sourcing
- [references/styles.md](references/styles.md): kinds of documentary and period looks
- [references/pacing.md](references/pacing.md): narration-led editing
