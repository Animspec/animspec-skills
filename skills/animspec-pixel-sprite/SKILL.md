---
name: animspec-pixel-sprite
description: "Draw an original pixel-art character as sprite sheets, build any 16-bit style screen around it (puzzle, platformer, shoot 'em up, Mode 7 racing, RPG, rhythm, title screen), animate it in beat-timed loops (idle, walk, attack, jump, hurt, dance) for a known BPM, and export a pack that animspec videos can use next to vector character packs. Use when the user wants pixel art, a sprite, a sprite sheet, 8-bit or 16-bit style characters, a chiptune or arcade look, an SNES-style era, a standalone tile-based RPG field map, or a video that mixes pixel sprites with other styles. Draws 16, 32 or 64, and non-square sizes such as 32x48, with 15-colour RGB555 palettes, a hi-res-to-quantize pipeline, tile maps, true-pixel sheets and pack.json with pixelArt set; previews an MP4 or GIF (square or 8:7 pixels) and runs the flash check. Not for smooth cartoon rigs (use animspec-character) or full-screen LED pixel scenes (see the pixel-art reference in animspec-music-video)."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# Pixel sprites for animspec

Make an **original** pixel character, a few loops timed to the song's beat, and a pack the video skills
can place. A sprite pack is an `animspec-pack/1` pack like any other, so it sits in the same `assets`
folder as a vector character from [animspec-character](../animspec-character/SKILL.md), and one spec can show both.

For a connected game world, portable map, Forge atlas or imported timing events, coordinate with **animspec-world**. Keep drawing original sprites and simple field maps here. An installed adapter does not change this workflow.

## Set up once

The scripts import `@napi-rs/canvas` and `animspec` by bare name, and Node looks for those next to the
script, not in your project. So copy the scripts into the project, beside its `node_modules`:

```bash
npm init -y                                                  # a new, empty project folder needs a package.json first
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11          # in the project
cp -R "<this skill>/scripts" ./scripts                        # copy again after updating the skill
node scripts/doctor.mjs                                       # all "ok", or it prints the fix
```

Every command below runs from the project folder. (If you'd rather run the skill's own copy, link the project's
`node_modules` into the skill folder instead: `ln -s "$PWD/node_modules" <this skill>/node_modules`.) Examples import
`../scripts/…`, so copy one into a folder beside `scripts/` (for example `art/`) before running it.

## What this skill does not do

- It does not copy existing characters, games or artists. Invent the character, and say so.
- Sprites are **hand-built from code**: shapes, ramps, a few pixels placed on purpose. It will not match a pixel
  artist's hand-pushed work; a 32 px character with 3 loops is the honest target. Say that in the delivery.
- No photo-to-pixel conversion and no audio. Tile maps and scenes are built from code you write, not generated.
- `check` and the flash screen catch rule breaks and risky flashing, not bad taste. Look at the sheet.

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
render with `scene.mjs … --production ../production.json --section <id>` and skip this skill's own direction, bible and storyboard: the production's one check replaces them for the final.

## Workflow

### 0. Inventory

Ask for, or look for: the BPM (a click track from the music-video skill's `analyze.mjs` gives it), the video size
and where the sprite will stand, the palette or brand colours if any, and which vector packs it will share
a scene with. No song yet: ask for a BPM and keep it as a variable, loops are cheap to rebuild.

### 1. Creative direction: look first, then the loops

**Start from blank.** The examples teach technique, not a look: a new character is not a recoloured Mote. Fill in the
brief in [references/originality.md](references/originality.md) (role, body plan, silhouette, colour, prop, attitude) and
pick the screen's genre from [references/genres.md](references/genres.md), which lists the 16-bit categories (puzzle,
platformer, shoot 'em up, top-down adventure, turn-based RPG, Mode 7 racing, tactics, rhythm, sports, adventure, title
screen) and what each screen is made of.

Before drawing loops, settle the character and the style with a still:

1. Write down the character in one line: silhouette (what you'd recognise in black), the one colour that is
   theirs, one prop, one attitude. A prop that swings gives the attack a shape for free.
2. Pick the canvas: **16** (icon, crowd), **32** (the default: a face plus a body language), **64** (a hero
   with a hand and a prop). Read [references/canvas-and-palette.md](references/canvas-and-palette.md).
3. Pick the palette: ink plus 3 to 5 ramps, at most 15 colours. If the video has brand colours, start from them.
4. Draw **one pose** for each of three candidates: a module whose `loops` is `{ pose: { beats: 1, fpb: 1 } }`. Then
   `node scripts/sprite.mjs candidates a.mjs b.mjs c.mjs candidates.png` puts their first drawings side by side, big and at 1x, with
   silhouettes and the bundled example's silhouette for contrast. Offer the user two or three alternatives that
   differ in kind (proportion, palette, prop), recommend one and name its weakness. **Stop for their answer.**
   Write `direction.md` with the answer under `## The user's answer`, as a `>` quote. A final video render needs it.

### 2. Draw the loops

Copy [examples/starter.mjs](examples/starter.mjs) (or the finished character beside it) and edit. A sprite
module exports three things:

```js
export const meta  = { name, id, size: 32, bpm: 100, palette: palette({ ink: "#..", skin: ramp("#.."), ... }) };
export const loops = { idle: { beats: 2, fpb: 2 }, walk: { beats: 2, fpb: 4 }, attack: { beats: 2, fpb: 4, hit: 1 } };
export function draw(px, { loop, frame, frames, t, beat, hit, c }) { /* draw one frame onto px */ }
```

`draw` runs once per drawing with a blank canvas; `t` goes 0 to just under 1 over the loop, `c` holds the palette
digits. Draw from a formula of `t`, so loops close by construction and no frame depends on a random call.
Helpers in `scripts/sprite-lib.mjs`: `palette`, `ramp`, `ball`, `slab`, `poly`, `line`, `fill`, `outline`, `selout`, `shadow`,
`mirror`, `track` (keyframes over `t`), plus the kit's `Pixels` (`set`, `rect`, `stamp`, `paint`). Loops, frame counts
and the move recipes are in [references/loops-and-timing.md](references/loops-and-timing.md).

```bash
node scripts/sprite.mjs build character.mjs packs/hero --bpm 100    # sheets + pack.json, prints each loop's timing
node scripts/sprite.mjs sheet packs/hero hero-sheet.png             # LOOK at it before anything else
node scripts/sprite.mjs check packs/hero                            # rules: palette, seams, feet, strays, timing
```

Look at `hero-sheet.png` at true size too (the light strip): a sprite that reads at 1x reads everywhere.
Fix what you see, rebuild, look again. **Three rounds is a reasonable budget**; say how many you used.

**Eras.** For a period look, set `era: "snes"` in `meta` and build the palette with `palette({...}, { era: "snes" })`. The
rulebook, a drawing recipe and what `check` enforces (15 colours, RGB555, coloured outline, hue-shifted ramps, upper-left
light, little dithering, size) are in [references/eras.md](references/eras.md); `examples/mote-snes.mjs` (pixel-placed, 32 x 32) and `examples/mote-snes2.mjs` (drawn at high resolution with `drawHi`, quantized and cleaned, 32 x 48) are finished ones. Prefer the second recipe for characters; preview with `--par 8:7` as well as square pixels.
Without `era`, only the general rules apply.

**Maps.** For a field screen or level, [references/tiles-and-maps.md](references/tiles-and-maps.md): `tiles-lib.mjs` draws 16 x 16 tiles at high resolution
and quantizes them to background palettes, `tilemap.mjs` checks a map module, and `examples/mote-rpg-level.mjs` puts sprites, a text box and a
beat timeline on `examples/rpg-level.mjs`; `examples/mote-rpg-scroll.mjs` scrolls a camera (`stage.view`) over a map two screens wide.
**Any other screen** is a scene module. Import the screen buffer from `tiles-lib.mjs`, **not** `stage.mjs` (that one builds
animspec spec layers, a different thing with the same name):

```js
import { Stage, mode7 } from "./scripts/tiles-lib.mjs";   // st.rect(x, y, w, h, hex), st.line(x0, y0, x1, y1, hex), st.text(str, x, y, hex, { shadow }) -> width,
import { sparks, ring, twinkle, dust, hitSwap } from "./scripts/fx.mjs";   // st.panel(x, y, w, h, { ink, frame, lit, fill }), st.blit(pixels, palette, x, y), st.draw(layer, x, y, { wrap })
```

It is rendered by `scripts/scene.mjs`: `export const scene = { bpm, beats, frame(f, b) }`
returns a 256 x 224 `Stage` per frame; `scene.mjs` keeps the beat clock, scales in whole pixels (or 8:7), encodes, runs
the flash check and writes stills and a GIF. The `Stage` has `rect`, `ellipse`, `line`, `panel`, `text` (capitals and
digits), `blit` (sprites), `draw` (layers, parallax with `wrap: "x"`), `view` (camera) and `mode7()` (a perspective floor).
`scene.mjs` does not read `direction.md`: the stop for the user's answer is yours to keep. If the user is not there, render a
draft, say in `direction.md` that the pick is your recommendation awaiting their answer, and never write an answer for them.
A sprite at overworld size (16 x 24) is **its own pixel drawing**, not the big one shrunk (`examples/mote-rpg.mjs`). Hits and effects come
from `scripts/fx.mjs` (palette colours, small, flash-aware).

### 3. Preview and flash check

```bash
node scripts/sprite-preview.mjs packs/hero hero.mp4 --loops idle,walk,attack --click --gif hero.gif
```

Plays each loop for a bar (4 beats), with a beat counter; `--click` adds a metronome so you can hear the timing
(the hit of the attack should land on a click). The MP4 is kept **only if `check-flash` passes**, which the script runs.
Never skip or weaken it. A hit flash or aura is where sprites fail: [references/safety.md](references/safety.md).

### 4. Put it in a video

Pixel sprites mix with other styles: use the pack's `useParts` and `placeSprite`, keep `smoothing: nearest`, scale in
whole pixels, stand on the same ground line as the vector characters, cut between styles on the bar line.
Read [references/mixing-styles.md](references/mixing-styles.md) before the first spec, and
[references/export-and-packs.md](references/export-and-packs.md) for what the pack holds. The music-video skill's
`render.mjs` and `contact-sheet.mjs` come along in `scripts/` for the render and for checking stills.

### 5. Deliver, honestly

Report: the files (sheet, `pack.json`, preview), each loop's beats, drawings and fps, the flash result in the words
**"passed a WCAG 2.2 screening"** (it is not a certification), how many rounds you used, and what is still rough.
Keep the sheets and `pack.json` together: the digests in `pack.json` fail if a PNG changes.

## Rules

- Original characters only. No real artists, games or characters by name, and no tracing existing sprites.
- One palette per character, at most 15 colours, no half-transparent pixels; in-palette anti-aliasing is fine. An `era` adds its own rules (and warns on pillow shading and 1 px limbs).
- Loops last whole beats. Pick `fpb` so a hit or footfall lands exactly on a drawing.
- Sheets stay at **true pixels** (32 px cells for a 32 px sprite). The video scales them, with `nearest`.
- Never skip the flash check. Never ship a preview that failed it.
- No video before the user has answered on the direction.

## Scripts

All scripts are copies of the kit (see [references/vendored-scripts.md](references/vendored-scripts.md)). This skill adds
`sprite-lib.mjs`, `sprite.mjs`, `sprite-preview.mjs`, `doctor.mjs`, `tiles-lib.mjs`, `tilemap.mjs`, `fx.mjs` and `scene.mjs`, and uses
`pixels.mjs`, `art.mjs`, `stage.mjs`, `font.mjs`, `pack.mjs`, `check-flash.mjs` and the rest of the kit.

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
