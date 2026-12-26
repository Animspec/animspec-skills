---
name: animspec-documentary
description: "Plan and render documentaries, explainers and video essays with animspec, timed to narration: a script with chapters and sourced claims, a recorded or synthesised voice, chapter cards, quotes, captions, charts and archive images, as a 16:9 film and a 9:16 cut. Use when someone wants a documentary, explainer, history or science video, a profile of a person or company, a data story, or a time-travel documentary drawn in a period camera style. Every factual claim needs a source before the final render."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux. The synthetic voice is Kokoro (animspec-audio, the caller's Python); otherwise record the narration."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec documentary

Turn a script into a narrated film: a 16:9 documentary and a 9:16 cut, drawn with animspec and timed to the
voice. The rule that sets this skill apart: **every factual claim carries a source, or there is no final
render.** References (`references/…`, `examples/…`) are in this skill's folder; commands run from your project.

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Voice: Kokoro.** Narration and dialogue are voiced with Kokoro (animspec-audio: `providers/kokoro_say.py`), unless
  the user records it, or you have a voice provider that sounds at least as natural as Kokoro (name it and say why).
  A system voice (macOS `say`, espeak, Windows SAPI, a browser's speech synthesis) **never goes into a final**: it
  is for a timing draft only, and the draft is labelled as one. If Kokoro isn't installed, offer to set it up
  (animspec-audio `references/voice.md`, about five minutes, free and local) before anything else, and ask.
- **Music: ask, every time.** Before you build, ask the user about music and wait for the answer: their own track, a
  generated one (Suno, only with their yes to spend credits), a licensed library track, the chip-synth bed (retro
  pieces), or none. Never add music, or leave it out, without asking. Quote the answer in `direction.md`.

## Before you render: the storyboard (required)

A final render refuses to start without an approved `storyboard.md` (one row per shot); drafts are free. For a collage episode write it from the shots: `node scripts/preprod.mjs board from-shots script.md shots.json storyboard.md`. Show the
user the table and a sheet from a draft (`node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`),
quote their approval, and set `"storyboard"` in the project. If a shot names a character, a character bible is needed
too. Formats and checks: [references/preproduction.md](references/preproduction.md).

## Quick mode: a first look in minutes (drafts only)

When the user wants to see something quickly, turn their one-line brief into a **quick draft** without asking anything:

```bash
node scripts/quick.mjs documentary "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick
```

It reads the length, format and any mascot from the brief, writes `direction.default.md` (a default the kit picked, which
quotes nobody), voices a short narration with the default Kokoro voice (af_heart), with no music, builds the project with this skill's own builders and renders `draft.mp4` as a draft through
`render.mjs`, so the flash check always runs. Every frame carries a **QUICK DRAFT** label, `contact-sheet.png` is written
beside it, and the manifest says `"quick": true` and `"draft": true`. Then offer the normal path: **"Here's a quick
draft; want to direct it properly?"**

A quick draft is never a final. The project gets no `direction`, `storyboard` or `bible`, so a final render is refused
until `direction.md` quotes the user's own words and the storyboard (and bible, when someone appears) is approved, exactly
as below. Options: `--format 16:9|9:16`, `--seconds N`, `--music chip|none`, `--mascot auto|yes|no`, `--voice af_heart`,
`--kokoro <python>` (or `KOKORO_PYTHON`). Speech is Kokoro only; if Kokoro isn't installed, quick mode stops rather than
use a system voice. The draft's narration only frames the brief: it states no facts, so a documentary final still needs a
sourced script. Other music (a user track, Suno, a library) waits for the normal path and its rights check.


**Write the director plan first (better output).** The kit has no language model, so you, the agent running this skill,
write a quick director plan from the one-line brief before rendering. It is the director's one plan in short form: pick the
skill, length and format, then write a topic-specific beat list with on-screen text and a narration script that says real,
correct, simple things about the topic (check facts against a source you trust and list the sources in the plan).

```bash
node scripts/quick.mjs plan new "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" plan.json --skill documentary
# fill plan.json: title, concept, statement, beats (kind title/point/end, screen, say, speaker, pose), directions A/B/C, sources
node scripts/quick.mjs plan check plan.json
node scripts/quick.mjs documentary "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick --plan plan.json
```

With `--plan`, quick mode builds the draft from your beats instead of the canned template; without it, the template is the
fallback and only frames the brief. 
Beside the draft it writes `plan.json`, `treatment.draft.md` (the plan as a director treatment: four questions left
unanswered for the user, the three directions, and a sections table from the real beat spans) and `storyboard.draft.md`
(one row per beat with its time span). If the user says "direct it properly", start the director treatment from
`treatment.draft.md` and `plan.json` instead of from scratch, ask the four questions, and follow the normal path.

## Workflow

### 0. Inventory

Make a project folder of its own, **outside this skill and outside any git repository**, and install there.
`npm install` in a folder with no `package.json` climbs to the nearest one above it and can rewrite another
project's dependencies, so create one first:

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
node --version; ffmpeg -version | head -1; ffprobe -version | head -1
S=/path/to/animspec-documentary          # this skill's folder
cp -R "$S/scripts" ./scripts           # the scripts beside node_modules (copy again after updating the skill)
node scripts/doctor.mjs               # all "ok", or it prints the fix
```

The kit is ESM: `import { … } from "animspec"`, never `require`. Node finds a script's packages from the script's own folder, so the scripts must sit in the project beside
`node_modules`; run from the skill folder they fail with `Cannot find package '@napi-rs/canvas'`. Every command
below runs from the project folder, and `scripts/…` is your copy.

Check for Kokoro (animspec-audio `references/voice.md`). If it isn't installed, offer to set it up.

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
- **Kokoro** (the synthetic default): give the script a `speaker` line (`speaker narrator: kokoro af_heart 0.95`), then
  `node scripts/script.mjs voices script.md dialogue.txt` (it takes `--lead`, `--chapter-gap` and `--tail`, as below),
  `node scripts/dialogue.mjs plan dialogue.txt audio-plan.json`, voice the cues with animspec-audio's
  `providers/kokoro_say.py`, then `dialogue.mjs layout`, `audio.mjs mix` and `audio.mjs finish` to `voice.wav`, and
  `node scripts/script.mjs timing script.md audio-plan.json voice.wav timing.json`. Timing is exact. Say in the
  credits that the voice is synthetic. A cloned voice of a real person needs their consent.
- **Timing draft only**: `node scripts/narrate.mjs script.md voice.wav timing.json` uses the macOS `say` voice. It
  sounds robotic: use it to block out a cut, never in a final, and replace it with Kokoro or a recording.

Both leave room for cards: `--lead 2.5` (opening title), `--chapter-gap 2.5` (a chapter card in the pause; a
chapter's section starts as that pause begins) and `--tail 5` (the sources card). A quote is spoken without its
attribution, which goes on the quote card instead.

- **Two or more voices** (a host and a guest, two hosts, a narrator and the people quoted): declare them in `script.md`
  and mark paragraphs with the speaker, then voice it with **animspec-audio** (any provider per voice). See
  [references/two-voices.md](references/two-voices.md). The sources rules don't change.

Then `node scripts/track.mjs voice.wav timing.json track.asft`. Each sentence becomes the frame's label, so a
`caption` layer shows it; `amplitude` follows the voice.

### 3. Creative direction: a conversation, before anything is rendered

Read [references/styles.md](references/styles.md): explainer, profile, data story, and the period looks for a
time-travel documentary. Propose three directions that differ in kind, draw stills
(`node scripts/look.mjs looks.json looks.png`; the format is in [references/project.md](references/project.md)), look at them, recommend one with its weakness, and **stop until
the user answers.** If they approved in advance, quote those words; never write an answer they didn't give. Write `direction.md` quoting the answer; a final render is refused without it.

### 4. The shot list

One row per sentence or pair of sentences: what is said, what we see, its source. Pacing rules are in
[references/pacing.md](references/pacing.md). Cut on sentence ends, one idea per shot, a chapter card at each
chapter. Build each chapter as a spec whose `sequence` clips tile its frames exactly; how specs, segments and the
project fit together is in [references/project.md](references/project.md). Choose layers with
`node scripts/primitives.mjs data-viz chapter-card quote-card` (a kit first, then extra types); the line
`Selection: …` above each example names the selection it needs. From animspec 0.14.0, documentaries also get
`lower-third` (a name and title as someone speaks: the active label `Name | Title`), `timeline` (dated events with a
playhead), `stat-callout` (one sourced number), `data-bars` (labelled bars) and `table-reveal`; their data comes
through the track's coords and labels, and every number on screen still needs its source in the script. Drawn art and images:
[references/drawn-art.md](references/drawn-art.md). Colour limits: [references/styles.md](references/styles.md).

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

The closing sources card: `node scripts/sources.mjs card script.md <from> <to> --voice "Kokoro af_heart (synthetic)"` prints
clips for the tail; paste them as the last clips of the last spec.

The 9:16 cut is a window of the film (one or two chapters, starting on a sentence), with its own specs and project
(1080 × 1920) over the same timing and track: see [references/project.md](references/project.md).

### Collage episodes (history, unsolved mysteries)

For an episode built from real photographs, maps and documents, skip the specs: trace the licensed pictures into 2-3
moody tones and describe one shot per sentence in `shots.json`, then `node scripts/collage.mjs render`. Rights, the
real-events rules and every shot kind: [references/collage.md](references/collage.md).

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
- [references/project.md](references/project.md): specs, segments, projects, looks and the 9:16 cut
- [references/drawn-art.md](references/drawn-art.md): drawn pixel art and your own images
- [references/presenter.md](references/presenter.md): a cartoon presenter who talks and points, with diagrams that draw on
- [references/collage.md](references/collage.md): history and mystery episodes from traced, licensed pictures

## Required before delivering a final video

Review the **last encode**, including any mux, crop or join. Use its current `.review.json` and sheets from
`render.mjs`, or run `node scripts/review.mjs final.mp4 plan.json`. Give the plan expected width, height, fps,
frame count (`frames`), audio presence (boolean) and zero-based `events` for cuts and key actions. For staged
motion include the actual sampled anchors and rules from `staging.mjs`. Never invent missing observations.

- Stop on failed checks. Inspect the sheet, scrub either side of events and watch the cut at speed. Check the
  brief, continuity, silhouette, motion, depth, lighting, contact and legibility at full and phone size.
  Listen for sync, clipped words, levels and unintended silence. Check captions and framing after any crop.
- Fix and rerun on changed bytes. Report the video hash, what you inspected, frame-specific findings and
  unresolved limits. An automated pass leaves visual review pending. If you cannot check the result, label
  it unreviewed and hand it off as a draft. This step adds no new user approval.
