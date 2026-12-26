---
name: animspec-game-trailer
description: "Make trailers and attract modes for original retro games in a Game Boy, Genesis, SNES or DOS look: a title that drops in, gameplay scenes, cards, a versus screen and PRESS START, cut on the beat to a chip-synth track. Use when someone wants a game trailer, an attract mode, a fake or concept game teaser, or a retro reveal for their own game."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec game trailer

A trailer for an **original** game, the way consoles did them: the title drops in over a starfield, gameplay
scenes with a score HUD and captions, cards that type out on the beat, a versus screen, and PRESS START, all cut
on the beat to a chip-synth track with stings on the cuts. Pick a console and every frame takes its look: its
resolution, its pixel shape and its palette. You write `trailer.json` and the gameplay scenes; the script does the
rest. References (`references/…`, `examples/…`) are in this skill's folder; commands run from your project.

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Music: ask, every time.** Before you build, ask the user about music and wait for the answer: their own track, a
  generated one (Suno, only with their yes to spend credits), a licensed library track, the chip-synth bed (retro
  pieces), or none. Never add music, or leave it out, without asking. Quote the answer in `direction.md`.

## Before a standalone final

Drafts can be used to review timing and artwork before final approval. For a section linked to a Director
production, use its shared preproduction check and keep this skill's other final checks.

1. For a story or a board naming characters, record the whole cast in `bible.md` (who, silhouette, colour,
   style, voice and never). Get the user's approval and run `node scripts/preprod.mjs bible check bible.md`.
2. Write one row per shot in `storyboard.md`. Use the approved cast names where applicable.
3. Render a draft, then run `node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`.
4. Show the sheet and storyboard. Record the user's actual approval. If shots change, show the revised work.
5. Run `node scripts/preprod.mjs board check storyboard.md`, adding `--bible bible.md` for a cast.
   Fix reported errors and repeat the check. Set `"storyboard"` and any required `"bible"` in the project.
   Continue to the skill's final checks only after approval and validation.

For file formats or a failed check, read [the preproduction example](references/preproduction.md).

**Part of a director's production?** If an animspec-director `production.json` casts a section to this skill,
set `"production"` and `"section"` in the trailer config and skip this skill's own direction, bible and storyboard: the production's one check replaces them for the final.

## Workflow

### 0. Set up

```bash
mkdir ~/videos/my-trailer && cd ~/videos/my-trailer && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
S=/path/to/animspec-game-trailer       # this skill's folder
cp -R "$S/scripts" ./scripts           # the scripts beside node_modules (copy again after updating the skill)
cp -R "$S/examples" ./examples         # the example trailer and its scene
node scripts/doctor.mjs                # all "ok", or it prints the fix
```

Node finds a script's packages from the script's own folder, so the scripts must sit in the project beside
`node_modules`. Every command below runs from the project folder.

### 1. Brief

The game (an original one: its name, its hero, its hook in one line), the console look, the length (20-45 s is a
trailer; an attract mode loops longer), the tempo, and the beats: what the viewer should want by the end.
**Never** a real game, its characters, a console maker's logo or boot screen: `trailer.mjs` refuses known names, and
your own judgement is the real check.

### 2. Gameplay scenes

Each gameplay shot is a pixel-sprite **scene module** (`export const scene = { w, h, frame(f, beat) }` returning a
`Stage`). Write it at the console's size ([references/consoles.md](references/consoles.md)); `examples/runner.mjs`
is a finished one (a side-scroller at 256 x 224). For characters, tiles and genres, use animspec-pixel-sprite; its
scenes plug straight in.

### 3. Direction: stills first

Write `trailer.json` ([references/shots.md](references/shots.md); `examples/trailer.json` is complete), then draft
with stills at the moments that matter and show them:

```bash
node scripts/trailer.mjs render trailer.json draft.mp4 --draft --stills 3,12,22.5,36
```

Recommend a console and pacing, and **stop until the user answers**. Quote them in `direction.md` (a
`## The user's answer` heading and their words as a `>` quote) and set `"direction": "direction.md"`: a final render
refuses without it. Never write an answer they didn't give.

### 4. Render

```bash
node scripts/trailer.mjs render trailer.json trailer.mp4
```

The picture is scaled by whole numbers where the console allows (Game Boy 7x, Genesis 4x in 1080p; SNES and DOS
pixels aren't square, so their width scales by a fraction with sharp edges). The chip bed and stings are finished to
-14 LUFS. The file is kept only if it passes the flash check: PRESS START blinks one beat on, one off, and nothing
flashes full-frame.

### 5. Deliver

The MP4, its stills, the measured loudness, `trailer.json` and the scenes it came from, and what wasn't checked
(nobody has listened on a phone speaker; the palette rule is a look, not an emulator).

## Rules

1. Original games only: no real titles, characters, logos, mascots or console boot screens.
2. Never weaken the flash check; a blink stays under 2 Hz and small.
3. No final render before the user has answered on the direction.

## Reference

- [references/consoles.md](references/consoles.md): each console's size, pixel shape, palette rule and UI colours
- [references/shots.md](references/shots.md): trailer.json, every shot kind, sound, and pacing a trailer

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
