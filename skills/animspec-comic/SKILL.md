---
name: animspec-comic
description: "Make comic books: a comic script becomes comic pages (PNG, or one PDF) and a motion comic (MP4). Panels on a page grid, speech, thought and shout balloons with tails to the speaker, caption boxes, sound-effect lettering with speed lines, halftone shading. Art is a stick figure, a character pack pose, a traced or own image, or any animspec spec. The motion comic shows each panel with a slow push-in and pops each balloon in as Kokoro speaks the line. A final needs an approved character bible, storyboard and direction. Use for comic strips, comic books, webcomics, motion comics and story panels with dialogue."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec comic

A comic script (`comic.md`) becomes **comic pages**, one PNG per page (1200 × 1800) and optionally one PDF, and a
**motion comic**, an MP4 in 16:9 or 9:16. Pages have panels on a grid, balloons (say, think, shout) whose tails point
at the speaker, yellow caption boxes, outlined sound-effect lettering with speed lines, and a halftone dot screen. In
the motion comic each panel holds with a slow push-in, dissolves to the next, and each balloon pops in when its line
is spoken. Characters are original and come from the production's character bible. References (`references/…`,
`examples/…`) are in this skill's folder.

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Voice: Kokoro.** Narration and dialogue are voiced with Kokoro (animspec-audio: `providers/kokoro_say.py`), unless
  the user records it, or you have a voice provider that sounds at least as natural as Kokoro (name it and say why).
  A system voice (macOS `say`, espeak, Windows SAPI, a browser's speech synthesis) **never goes into a final**: it
  is for a timing draft only, and the draft is labelled as one. If Kokoro isn't installed, offer to set it up
  (animspec-audio `references/voice.md`, about five minutes, free and local) before anything else, and ask.

## Before you render: bible, then storyboard (required)

A final motion comic refuses to start without them; drafts and pages are free. **1. Character bible** (`bible.md`:
the whole cast, one or many characters, each with who, silhouette, colour, style, voice and never), approved by the
user. Every balloon's speaker must be in it. **2. Storyboard**, one row per panel, written from the comic:
`node scripts/preprod.mjs board from-comic comic.md storyboard.md`. Show it to the user with the pages (or a sheet
from a draft: `node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`) and quote their approval.
**3. Direction** (`direction.md`, the user's answer quoted). **4. Final**. Set `bible:`, `storyboard:` and
`direction:` in the comic's header. Formats and a worked example: [references/preproduction.md](references/preproduction.md).

**Part of a director's production?** If an animspec-director `production.json` casts a section to this skill,
set `production:` and `section:` in the comic header and skip this skill's own direction, bible and storyboard: the production's one check replaces them for the final.

## Workflow

### 0. Set up

```bash
mkdir ~/videos/my-comic && cd ~/videos/my-comic && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
cp -R "$S/scripts" ./scripts           # S = this skill's folder; the scripts must sit beside node_modules
cp -R "$S/examples" ./examples
node scripts/doctor.mjs                # all "ok", or it prints the fix
```

### 1. The cast and the script

Agree the cast with the user and write `bible.md` (`node scripts/preprod.mjs bible new bible.md --name Pip --name Moss`,
then fill it in). Write `comic.md`: [references/script.md](references/script.md) has the format, and
[examples/comic.md](examples/comic.md) is a four-panel page. Lettering rules (how much text fits, where balloons go,
sound effects): [references/lettering.md](references/lettering.md).

```bash
node scripts/comic.mjs check comic.md          # names every problem: unknown art, too many balloons, a speaker not in the bible
node scripts/comic.mjs pages comic.md pages --pdf comic.pdf
```

Look at every page before showing the user. Check that balloons don't cover faces, that tails point at the right
person, and that the reading order (left to right, top to bottom) matches the conversation.

### 2. Voices (for the motion comic)

```bash
node scripts/comic.mjs voices comic.md dialogue.txt   # one line per balloon, voices from the bible; a pause per silent panel
node scripts/dialogue.mjs plan dialogue.txt audio-plan.json   # voice the cues with animspec-audio (Kokoro), then:
node scripts/dialogue.mjs layout audio-plan.json && node scripts/audio.mjs mix audio-plan.json mix.wav
node scripts/audio.mjs finish mix.wav final.wav --tp -1.5
```

Without voices, a motion comic is timed by reading time: about 1.8 s a balloon, or `seconds:` on a silent panel. Ask
about music (the house rules); a bed goes into the mix as its own layer.

### 3. Draft, storyboard, final

```bash
node scripts/comic.mjs motion comic.md draft.mp4 --draft [--audio final.wav --dialogue dialogue.json] [--vertical]
node scripts/preprod.mjs board from-comic comic.md storyboard.md
node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png
node scripts/comic.mjs motion comic.md comic.mp4 --audio final.wav --dialogue dialogue.json
```

The final is named `comic.mp4` only if it passes the flash check; otherwise it stays `comic.unchecked.mp4` and the
command says where. If the voices and balloons disagree in count, it says so: voice the comic again.

## Rules

- Original characters only. A known character or studio name in the script fails the check.
- Every speaker is in the bible, and their voice is the bible's voice.
- Drawn text uses the shipped font (IBM Plex Mono) in capitals; never a system font.
- The camera never pans fast across a page: halftone and speed lines strobe. Panels change by a dissolve.

## Limits, said plainly

- Balloon tails point at a head anchor: the stick figure's head, a pack part's top, or the `@x,y` you give. Faces in
  an image or spec are not detected, so give `@x,y` for those.
- Up to 9 panels a page and 4 balloons a panel; a balloon holds about 140 characters.
- The page grid is rows of equal height. No diagonal, overlapping or borderless panels.
- Art is not animated inside a panel; the motion is the push-in, the dissolve and the balloons arriving.

## Reference

- [references/script.md](references/script.md): the `comic.md` format, line by line.
- [references/lettering.md](references/lettering.md): balloons, captions and sound effects.
- [references/preproduction.md](references/preproduction.md): the bible and the storyboard.
- [references/faces.md](references/faces.md): the face builder (`scripts/face.mjs`): faces from named parts, in manga or
  pop style.
- [examples/comic.md](examples/comic.md) and [examples/bible.md](examples/bible.md): a four-panel page with two characters.
- [examples/kiri/](examples/kiri/): one original face drawn with the pen and finished two ways, manga (screentone, focus
  lines) and pop art (Ben-Day skin, flat inks, a starburst): `node examples/kiri/portrait.mjs <out-dir>`. Needs animspec
  0.18.0 or later. Front view only: run the head-model turnaround before drawing Kiri turned.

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
