---
name: animspec-data-story
description: "Turn a dataset and a claim into a narrated, animated chart video: bar, line and pie charts and big numbers, every number sourced on screen and in a sources card, honest axes enforced. Use when someone wants a data story, a chart video, an explainer built on statistics, or to show numbers from a report or a spreadsheet."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec data story

A dataset and a claim become a narrated chart video. Each sentence of a sourced script gets a shot: a bar, horizontal
bar, line or pie chart, or one big number, drawn exactly from your CSV or inline data. **Every number on screen names
its source**, a footnote from the script shown under the chart and again in the closing sources card. References
(`references/…`, `examples/…`) are in this skill's folder.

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

A final render refuses to start without an approved `storyboard.md` (one row per shot); drafts are free. Write it from the shots: `node scripts/preprod.mjs board from-shots script.md shots.json storyboard.md`, and add `"storyboard"` to `shots.json`. Show the
user the table and a sheet from a draft (`node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`),
quote their approval, and set `"storyboard"` in the project. If a shot names a character, a character bible is needed
too. Formats and checks: [references/preproduction.md](references/preproduction.md).

## Workflow

### 0. Set up

```bash
mkdir ~/videos/my-video && cd ~/videos/my-video && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
cp -R "$S/scripts" ./scripts           # S = this skill's folder; the scripts must sit beside node_modules
cp -R "$S/examples" ./examples         # a finished example to start from
node scripts/doctor.mjs                # all "ok", or it prints the fix
```

Node finds a script's packages from the script's own folder, so the scripts sit in the project. Commands run from the
project folder. Voices come from animspec-audio: Kokoro by default, or a recording (see the house rules below).

### 1. The claim and the data

One claim the video supports ("each billion came faster"), the dataset behind it, and where it comes from. Use a
primary or well-cited secondary source, pinned (a revision, a report edition, a table and year). Keep the data in a
CSV next to the script. Don't round or adjust numbers on the way in; say in the script what the numbers measure.

### 2. The script, sourced

A documentary script ([animspec-documentary references/script.md] format): `title:`, a `speaker` line, `#`
chapters, one sentence per idea, a footnote on every factual sentence, the footnote text naming the source. The
example is `examples/script.md` (world population milestones, UN figures via Wikipedia).

```bash
node scripts/script.mjs check script.md                      # every factual sentence footnoted, every footnote used
node scripts/script.mjs voices script.md dialogue.txt         # a dialogue script for animspec-audio
node scripts/dialogue.mjs plan dialogue.txt audio-plan.json   # then voice the cues (animspec-audio), and:
node scripts/dialogue.mjs layout audio-plan.json && node scripts/audio.mjs mix audio-plan.json mix.wav
node scripts/audio.mjs finish mix.wav voice.wav --tp -1.5
node scripts/script.mjs timing script.md audio-plan.json voice.wav timing.json
```

### 3. The shots

`shots.json` has one shot per sentence, `"theme": "paper"` for a clean light page. Chart kinds, data and the
honesty rules: [references/charts.md](references/charts.md). `examples/shots.json` is complete.

### 4. Direction, draft, final

```bash
node scripts/collage.mjs render script.md timing.json shots.json voice.wav draft.mp4 --draft
node scripts/contact-sheet.mjs draft.mp4 sheet.png
```

Show the user the sheet and the plan and **stop until they answer**. Quote them in `direction.md` (a
`## The user's answer` heading and their words as a `>` quote) and set `"direction": "direction.md"` in `shots.json`:
a final render refuses without it, and refuses a script with an unsourced claim. Never write an answer they didn't
give. Then the final:

```bash
node scripts/collage.mjs render script.md timing.json shots.json voice.wav final.mp4
```

The file is kept only if it passes the flash check; the result gives its loudness and the sources card's lines.

### 5. Deliver

The MP4, the data files and their sources, the measured loudness, and what nobody checked (a second reader of the
numbers is worth more than any tool).

## Rules

1. Every number on screen names a source; the render refuses a chart or stat without one.
2. Bars start at zero; only a line chart may zoom, with labelled ticks. Years are spaced as years.
3. Show the data as the source has it: no rounding that changes a claim, no cherry-picked ranges, and say what's left out.
4. No final render before the user has answered on the direction.

## Reference

- [references/charts.md](references/charts.md): chart and stat shots, data files, number formats, honesty rules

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
