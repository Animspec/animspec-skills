---
name: animspec-music-video
description: "Create beat-synced music videos, lyric videos, visualizers and vertical song clips from a track. Use for timing visuals to music, lyrics or sections, including a full 16:9 video or a 9:16 excerpt. Consult animspec-atelier for artist-led, generative or gallery visuals. For a shared plan across several formats, use animspec-director."
license: Apache-2.0
compatibility: Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux. The Suno connector is optional.
metadata:
  author: tosin2013
  version: "0.2"
  animspec: "1.1.0"
---

# animspec music video

Turn a song into a full 16:9 video and a recomposed 9:16 short. The aim is a
video people choose to keep watching and remember, not one that tricks them
into staying. References (`references/…`) are in this skill's folder; commands run from your project.

## When to bring in Atelier

For a song-led film, keep **animspec-music-video** in charge of the track, timing, lyric legibility, edits and delivery.
If the artist asks for visual experimentation, an installation, generative art, a mathematical or data portrait,
or a comparison of visual ideas, consult **animspec-atelier** during creative direction. Follow the
[artist collaboration guide](references/atelier.md) even when only this skill is installed.
For a gallery work that starts from an artistic question and uses a score for accompaniment, let Atelier lead.
A routine lyric edit, resize or request to sync an existing cut needs no extra studio session.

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
link this project (`node scripts/director.mjs link project.json ../production.json <section>`) and skip this skill's own direction, bible and storyboard: the production's one check replaces them for the final.

## Quick mode: a first look in minutes (drafts only)

When the user wants to see something quickly, turn their one-line brief into a **quick draft** without asking anything:

```bash
node scripts/quick.mjs music-video "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick
```

It reads the length, format and any mascot from the brief, writes `direction.default.md` (a default the kit picked, which
quotes nobody), uses the built-in chip-synth bed (or `--music none`), builds the project with this skill's own builders and renders `draft.mp4` as a draft through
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
node scripts/quick.mjs plan new "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" plan.json --skill music-video
# fill plan.json: title, concept, statement, beats (kind title/point/end, screen, say, speaker, pose), directions A/B/C, sources
node scripts/quick.mjs plan check plan.json
node scripts/quick.mjs music-video "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick --plan plan.json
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
S=/path/to/animspec-music-video          # this skill's folder
cp -R "$S/scripts" ./scripts           # the scripts beside node_modules (copy again after updating the skill)
node scripts/doctor.mjs               # all "ok", or it prints the fix
```

The kit is ESM: `import { … } from "animspec"`, never `require`. Node finds a script's packages from the script's own folder, so the scripts must sit in the project beside
`node_modules`; run from the skill folder they fail with `Cannot find package '@napi-rs/canvas'`. Every command
below runs from the project folder, and `scripts/…` is your copy.

Record whether you can view images. Ask whether the user has the right to use the song, if they haven't said.

### 1. Timing

```bash
node scripts/analyze.mjs song.wav timing.json            # any audio file
node scripts/analyze.mjs song.wav timing.json --bpm 174  # tempo known
```

For a song in the user's Suno library, use
[references/suno.md](references/suno.md) instead: it adds bars, section names and
word timings. **Show the user the tempo, the sections and every warning**, and
correct `timing.json` by hand where they disagree
([references/timing-file.md](references/timing-file.md)). Then:

```bash
node scripts/track.mjs song.wav timing.json track.asft   # 30 fps
```

Frame of a time: `Math.round(seconds * 30)`. Take every edge and cut from that, never
from a counted grid: 60-frame bars drift a frame from the real beats. Edit the timing first; rerun
`track.mjs` after any change. If bars are unknown and the user can't say, count 4 beats
from each section start and **report that as an assumption**.

For choreography on twos, place prop contacts on the nearest held drawing and sample both performers and the prop at that time. Keep the original audio and section boundaries. The animspec-character ensemble example rehearses three throws.

### 2. Creative direction for the standard production path

Follow [references/creative-direction.md](references/creative-direction.md). In short:

1. Read the lyrics and find the song's turn. Ask what the user wants, and what they **don't**.
2. Propose **three directions that differ in kind**, at most one built on figures, and draw stills:
   `node scripts/look.mjs looks.json looks.png`. Look at the sheet before showing it.
3. Recommend one, name its weaknesses, and **stop until the user answers**.
4. Write `direction.md`, quoting the answer. A final render is refused without it.

### 3. Attention map, before any spec

Read [references/attention.md](references/attention.md). Fill one row per section:

| Section (frames) | Viewer expects | Payoff or change | Scene and motif | Cuts | The one thing that moves |
|---|---|---|---|---|---|

Show it to the user and get a yes. This is the cheapest point to change the video.

### 4. Specs

One spec file per section. Every spec is a `sequence`, and its clips tile the
section's frames exactly: no gaps, no overlaps, at most 64 clips. `from` and `to`
are **absolute song frames**; animation inside a clip, `startFrame` and camera frames
start from the clip's first frame. The renderer refuses anything else. Binds, camera,
transitions, colour and the known traps are in
[references/spec-grammar.md](references/spec-grammar.md): read it before the first spec.
For 3D sections (`mesh3d`: a terrain curtain or a spinning globe), use the tested recipes in
[references/3d.md](references/3d.md); it also says what mesh3d can't do.

Select primitives and read their params first. `contrib` types such as
`type-reveal` and `line-chart` appear only when named:

```bash
node scripts/primitives.mjs                                # every primitive and kit
node scripts/primitives.mjs retro stickman type-reveal     # a kit, then extra types, with all their params
node scripts/primitives.mjs check 01-intro.json -- retro stickman type-reveal   # before rendering
```

The first word is always a kit (`auto`, `data-viz`, `particle-lab`, `minimal`, `glitch`, `text`, `arcade`,
`dimensional`, `retro`); every other word names a type to add. `extended` types come only with their kit. `check` reports anything outside the
selection and every value the validator would silently change. An example, using
`retro` (which supplies `gridhorizon`) plus three named types:

Selection: `selectDetailed("retro", 0.3, 0, ["dots", "stickman", "chapter-card"])`

```json
{ "background": "black", "accent": "#ff2d2d", "sequence": [
  { "from": 0, "to": 120, "layers": [
    { "type": "dots", "count": 60 },
    { "type": "chapter-card", "title": "NIGHT DRIVE" } ] },
  { "from": 120, "to": 240, "transition": { "type": "fade", "frames": 15 }, "layers": [
    { "type": "gridhorizon" },
    { "type": "stickman", "action": "walk", "drive": "none", "colour": "accent",
      "bind": { "scale": { "from": "beat", "out": [0.42, 0.5] } } } ] }
] }
```

- **Beat sync is `bind` with `from: "beat"`.** stickman's `drive: "beat"` follows
  loudness, and its walk and dance cycles are not beat-locked. Give every busy scene one
  bound motion big enough to see.
- The track also gives `amplitude`, `energy` and `band:0` (low) to `band:63` (high).
- Lyrics are in the frame's label: add a `caption` layer to show them.
- **You can draw your own pixels**, frame by frame, when no primitive is the thing you want: a creature, an
  object, lettering, anything. Read [references/pixel-art.md](references/pixel-art.md).
- Keep one `background`, `profile` and accent across all specs.
- The first clip of a spec can't transition in, so section joins are hard cuts.

### 5. Project file and draft

```json project
{ "song": "song.wav", "timing": "timing.json", "track": "track.asft",
  "width": 1920, "height": 1080, "seed": 7, "creative": true, "direction": "direction.md",
  "segments": [ { "spec": "01-intro.json", "from": 0, "to": 240 },
                { "spec": "02-verse.json", "from": 240, "to": 720 } ] }
```

```bash
node scripts/render.mjs long.json long-draft.mp4 --draft
node scripts/contact-sheet.mjs long-draft.mp4 sheet.png 0.5,4,8.1,23.9,32.1,63
```

A draft is drawn at full size, so text is true, and encoded small. **Drafts are flash
checked too**: on failure only `long-draft.unchecked.mp4` exists, and you may look at that one.
Pick sheet times just after each section starts, at the payoff and at the end.
**Look at the sheet**: is the subject clear, is text inside the frame, does the
payoff look different from what came before? Fix and repeat. If you can't view
images, say the video is visually unverified and give the sheet to the user. A sheet can't
show motion or sync: ask the user to watch the draft.

### 6. Final long form

```bash
node scripts/render.mjs long.json long.mp4
```

The renderer screens every frame for flashes. On failure it exits 3, leaves only
`long.unchecked.mp4`, and lists the moments. Slow or soften them and rerender.
**Never deliver or rename an unchecked file, and never edit the checker to pass.**
Pacing for long form: [references/long-form.md](references/long-form.md).

### 7. Short form

Follow [references/short-form.md](references/short-form.md): choose a section,
then **recompose** it at 1080 × 1920 with new specs and a new opening. Reuse the
same `timing.json` and `track.asft`; the project's frames are the section's
absolute frames, and the renderer cuts the audio to match. Never crop or
letterbox the long version.

### 8. Deliver

Give the user both files, each `.manifest.json`, and: the direction, how the
attention map was followed, the timing warnings, the flash result in its exact
terms ("passed a WCAG 2.2 screening", not "safe"), assumptions and substitutions. Say whether
you viewed a sheet made **after the last render**, naming the manifest's `videoSha256`. Never edit a
manifest.

## Rules

1. Timing comes from the file. Never guess a beat, a section name or a lyric.
2. One idea, one motif, one accent, one thing moving. Get the user's direction before rendering video. Only the labelled quick draft may precede this step.
3. Validate, stay in your selection, render with the scripts.
4. The flash check is never skipped, weakened or worked around.
5. No deceptive or hidden technique ([references/safety.md](references/safety.md)).
6. Report evidence at its grade. Never promise views, retention or virality.
7. If animspec can't draw it, substitute and say so.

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
