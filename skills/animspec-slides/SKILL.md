---
name: animspec-slides
description: "Make a presentation (PowerPoint or Google Slides style) as a video: an outline becomes an MP4 that looks like a presented slide deck, plus an optional PDF of still pages. A title slide, bullets that build one by one, bar, line and pie charts, code with highlighted lines, big stats, tables, timelines, diagrams, pictures and quotes, with fades, wipes or irises between slides and slide numbers, in 16:9 or 9:16, optionally narrated from speaker notes with burned-in captions. Use when someone wants a presentation, a slide deck, a PowerPoint or Google Slides look, a presentation video, slides to video, a deck recording, a pitch or a quarterly review as an MP4, or a talk turned into a video."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec slides

An outline becomes an MP4 that looks like a presented deck: a title slide, then slides whose bullets build one by
one, bar, line and pie charts, code with highlighted lines, a big stat, a table revealed row by row, a timeline with a
moving playhead, diagrams that build, pictures and quotes, burned-in captions on narrated decks, with fades, wipes or irises between slides and the slide number in the corner, in 16:9
or 9:16. Give it speaker notes and a voice, and it narrates them, each
slide lasting as long as its notes. Every slide is an animspec clip, so it is deterministic and passes the same flash
check as any render. References (`references/…`, `examples/…`) are in this skill's folder.

## Before you render: the storyboard (required)

A final render refuses to start without an approved `storyboard.md` (one row per shot); drafts are free. Write it from the outline: `node scripts/preprod.mjs board from-outline outline.md storyboard.md`, and add `storyboard: storyboard.md` to the outline's settings. Show the
user the table and a sheet from a draft (`node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`),
quote their approval, and set `"storyboard"` in the project. If a shot names a character, a character bible is needed
too. Formats and checks: [references/preproduction.md](references/preproduction.md).

## Quick mode: a first look in minutes (drafts only)

When the user wants to see something quickly, turn their one-line brief into a **quick draft** without asking anything:

```bash
node scripts/quick.mjs slides "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick
```

It reads the length, format and any mascot from the brief, writes `direction.default.md` (a default the kit picked, which
quotes nobody), voices short speaker notes with the default Kokoro voice (af_heart), with no music, builds the project with this skill's own builders and renders `draft.mp4` as a draft through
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
node scripts/quick.mjs plan new "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" plan.json --skill slides
# fill plan.json: title, concept, statement, beats (kind title/point/end, screen, say, speaker, pose), directions A/B/C, sources
node scripts/quick.mjs plan check plan.json
node scripts/quick.mjs slides "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick --plan plan.json
```

With `--plan`, quick mode builds the draft from your beats instead of the canned template; without it, the template is the
fallback and only frames the brief. 
Beside the draft it writes `plan.json`, `treatment.draft.md` (the plan as a director treatment: four questions left
unanswered for the user, the three directions, and a sections table from the real beat spans) and `storyboard.draft.md`
(one row per beat with its time span). If the user says "direct it properly", start the director treatment from
`treatment.draft.md` and `plan.json` instead of from scratch, ask the four questions, and follow the normal path.

## Workflow

### 0. Set up

```bash
mkdir ~/videos/my-deck && cd ~/videos/my-deck && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11   # bullets need 0.15.0; code, pie and captions 0.16.0
cp -R "$S/scripts" ./scripts           # S = this skill's folder; the scripts must sit beside node_modules
cp -R "$S/examples" ./examples
node scripts/doctor.mjs                # all "ok", or it prints the fix
```

Commands run from the project folder.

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

### 1. The outline, with the user

Write `outline.md` together: who the deck is for, the one thing they should leave with, then one idea per slide.
The format and every slide kind: [references/outline.md](references/outline.md); `examples/review.md` is a complete
deck. Check it as you go:

```bash
node scripts/slides.mjs check outline.md      # the slides, their kinds, and anything it can't read
```

Numbers on a chart need a `source:` line. Keep bullets short (a line each, at most 8, about 600 characters a slide).

### 2. Narration (optional)

Add `voice: kokoro af_heart 0.95` (or any animspec-audio provider) and `notes:` under each slide you want spoken.

```bash
node scripts/slides.mjs voices outline.md dialogue.txt   # one line per slide with notes; a pause for each without
node scripts/dialogue.mjs plan dialogue.txt audio-plan.json   # voice the cues with animspec-audio, then:
node scripts/dialogue.mjs layout audio-plan.json && node scripts/audio.mjs mix audio-plan.json mix.wav
node scripts/audio.mjs finish mix.wav final.wav --tp -1.5
```

Without a voice, each slide lasts `seconds:` (6 by default, 4 for a title), and `--music bed.mp3` lays a looped,
faded bed under it (its rights are the user's to have).

### 3. Build, draft, direction, final

```bash
node scripts/slides.mjs build outline.md build [--audio final.wav --dialogue dialogue.json] [--music bed.mp3]
node scripts/render.mjs build/project.json draft.mp4 --draft
node scripts/contact-sheet.mjs draft.mp4 sheet.png
```

Show the user the sheet and **stop until they answer**. Quote them in `direction.md` (a `## The user's answer`
heading and their words as a `>` quote), add `direction: direction.md` to the outline's settings, build again, and
render the final: `render.mjs` refuses a final without it.

```bash
node scripts/render.mjs build/project.json deck.mp4        # the animated deck
node scripts/slides.mjs pdf build deck.pdf                  # and/or the same slides as a PDF, without animation
node scripts/slides.mjs stills build deck.mp4 handout       # a PNG of each finished slide
```

Either output, or both: the PDF renders each slide's final frame straight from the specs (no video needed), one
page per slide.

### 4. Deliver

The MP4 (kept only if it passes the flash check), the outline, the narration's credits and loudness when there is
one, and what nobody checked (spelling on the slides, the numbers against their sources).

## Rules

1. Every chart's numbers name their source; bars start at zero.
2. One idea per slide; at most 8 short bullets.
3. No final render before the user has answered on the direction.

## Reference

- [references/outline.md](references/outline.md): the outline format, every slide kind, timing and themes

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
