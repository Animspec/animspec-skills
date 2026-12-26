---
name: animspec-math
description: "Make math and science videos drawn exactly: n-dimensional cubes, function plots, parametric curves, a simulated pendulum, sorting algorithms step by step and typed equations, timed to narration. Use when someone wants a math explainer, a geometry or higher-dimension video, a physics demo, an algorithm visualisation or a science explainer."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec math

Math and science drawn exactly, timed to narration: the n-dimensional cube turning through its own space, function
plots that draw themselves, parametric curves, a pendulum simulated rather than keyframed, sorting algorithms step by
step, and typed equations. Everything on screen is computed, so it is right by construction. References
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

### 1. The idea

One idea the viewer should see (why a tesseract has sixteen corners, why insertion sort slows down), the figures that
show it, and a source for every fact stated in words (a definition, a count, a constant).

### 2. The script, sourced

A documentary script: one sentence per figure or step. A sentence with numbers or claims needs a footnote; a sentence
that only points ("here is the six-dimensional cube") doesn't. `examples/script.md` is "Into the Fourth Dimension".

```bash
node scripts/script.mjs check script.md                      # every factual sentence footnoted, every footnote used
node scripts/script.mjs voices script.md dialogue.txt         # a dialogue script for animspec-audio
node scripts/dialogue.mjs plan dialogue.txt audio-plan.json   # then voice the cues (animspec-audio), and:
node scripts/dialogue.mjs layout audio-plan.json && node scripts/audio.mjs mix audio-plan.json mix.wav
node scripts/audio.mjs finish mix.wav voice.wav --tp -1.5
node scripts/script.mjs timing script.md audio-plan.json voice.wav timing.json
```

### 3. The shots

`shots.json`, `"theme": "blueprint"`, one shot per sentence. Every kind and the expression language:
[references/math.md](references/math.md).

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

The MP4, the script with its sources, the loudness, and what nobody checked: the narration's explanation (the figures
are computed; the words are yours).

## Rules

1. Figures are computed from the shot's numbers and expressions; never draw a "close enough" figure by hand.
2. Every fact stated in words is sourced.
3. No final render before the user has answered on the direction.

## Reference

- [references/math.md](references/math.md): ncube, plot, parametric, pendulum, sort and equation shots; expressions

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
