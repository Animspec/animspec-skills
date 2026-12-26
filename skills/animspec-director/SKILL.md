---
name: animspec-director
description: "Direct a production that may cross several animspec skills: start from a treatment (ask what the song or story means, how it should feel, references and what to avoid before proposing anything), read a generated map of everything the kit can do, propose three different directions, cast each section to the skill that fits with one recurring motif and colour, and hand off one production.json that every building skill's project points at, so the whole piece has one plan and one preproduction check. Use for music videos, short films and any piece that should feel like one work across pixel art, characters, comics and visualisers, or when the user's direction is still unclear."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec director

Sits above the other animspec skills. It starts from a **treatment**, knows the **whole kit**, casts each section of
the piece to the skill that fits, and hands one plan, `production.json`, to the skills that build it. The production
has one set of approvals and one preproduction check, however many skills build it. It never renders a section
itself, and it never proposes a direction before the user has answered its questions.

References (`references/…`) are in this skill's folder. Commands run from your project.

For scenes with physical interaction, use **animspec-staging** before locking the storyboard. Rehearse the hardest action in the full set and carry its anchors, contacts, layer order and state changes into final review.

## Quick drafts come first, the treatment still decides

For a first look, music-video, documentary, slides and podcast can make a quick draft from a one-line brief
(`node scripts/quick.mjs <skill> "<brief>" quick --quick`; see those skills). A quick draft is labelled QUICK DRAFT, is
flash-checked, and approves nothing: it doesn't replace the treatment, and a final of a quick project is refused until the
user's direction and storyboard (or the production's one check) pass. After showing it, offer: "Here's a quick draft; want
to direct it properly?" and start the treatment with the four questions. Quick mode goes through this skill's plan: the agent writes a quick
director plan (`quick.mjs plan new`, then `plan check`, then `--plan plan.json`) with topic-specific beats, narration and
on-screen text, and the draft is built from it. The plan is kept as `plan.json`, `treatment.draft.md` and
`storyboard.draft.md`, which are the starting point for the full treatment when the user wants it directed properly.

## Workflow

### 0. Inventory

Make a project folder of its own, outside this skill and outside any git repository:

```bash
mkdir ~/videos/my-film && cd ~/videos/my-film && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
S=/path/to/animspec-director              # this skill's folder
cp -R "$S/scripts" ./scripts               # the scripts beside node_modules
node scripts/doctor.mjs                    # all "ok", or it prints the fix
```

### 1. Treatment first: ask, then quote

```bash
node scripts/director.mjs treatment new treatment.md --title "Ember Road" --runtime 180
```

Before proposing anything, ask the user the four questions at the top of the skeleton: **what the song or story
means to them, how it should feel, references they love, and what it should never be.** Stop until they answer.
Quote their words under `## The user's answer`. Propose nothing before then: three proposals each built from the
tool you happened to have in mind are the failure this skill exists to prevent.

### 2. Read the capability map

```bash
node scripts/director.mjs map            # --json for the data; --skills <folder> if skills live elsewhere
```

It lists every animspec primitive, the kit's makers, the installed `animspec-*` skills, the packs in `./packs`
(characters and rig files) and the local tools, grouped by what a director needs: **performers, places, abstract
space, the song made visible, words, comic language, atmosphere, camera.** Add the connectors you have yourself
(Suno, an image generator): the map can't see them. Read it before writing directions, every time.

### 3. Three directions from different parts of the kit

Write three directions under `## Directions`, each with a `groups:` line (the groups it draws on) and a `skills:`
line (the installed skills that would build it). Between them they must draw on at least three groups, and no two
may draw on the same set. Draw stills of each with `node scripts/look.mjs looks.json looks.png`, show them,
recommend one, and stop. Quote the user's choice under `## The user's pick`.

### 4. Concept, statement, visual direction, casting

Fill `## Concept`, `## Director's statement` and `## Visual direction` with a `motif:` (the one recurring image that
holds the sections together) and a `colour:`. Then cast the piece in `## Sections`: one row per section of the song
or story, end to end, each naming the skill that builds it and its method:

| section | from | to | moment | skill | method |
|---|---|---|---|---|---|
| intro | 0 | 0:20 | piano intro, the village at dusk | animspec-pixel-sprite | pixel |
| chorus | 0:20 | 0:45 | "we carry the light" | animspec-music-video | shot |

```bash
node scripts/director.mjs treatment check treatment.md     # every missing piece, named; exit 3 until ready
```

A worked treatment and every rule: [references/treatment.md](references/treatment.md).

### 5. Bible and storyboard, once for the whole piece

If anyone appears, write one character bible for the whole cast with the user
(`node scripts/preprod.mjs bible new bible.md --name Wren`; characters from animspec-character packs). Then one
storyboard with a **section** column:

```bash
node scripts/director.mjs board treatment.md storyboard.md  # one row per section to split into shots
```

Each section's shots add up to its length. Show the user a sheet when a draft exists and quote their approval.

For a shared prop, record its owner and the release and catch times in the shot descriptions. Keep the action clock running across camera cuts. The animspec-character ensemble example shows how to check contact on held drawings.

### 6. Hand off

```bash
node scripts/director.mjs handoff treatment.md production.json --storyboard storyboard.md [--bible bible.md]
node scripts/director.mjs check production.json             # the one preproduction check
```

`handoff` writes `production.json` (`animspec-production/1`): the treatment, bible and storyboard, the motif and
colour, and every section with its time, skill, method and project folder. Each section is then built by its skill
in its own folder, and its project points back at the production:

```bash
node scripts/director.mjs link chorus/project.json production.json chorus
```

That adds `"production": "../production.json"` and `"section": "chorus"`; a comic sets `production:` and `section:`
in its header, a trailer or collage in its config, and a pixel-sprite scene passes
`--production production.json --section intro` to `scene.mjs`. A section's final render then runs the production's check in
place of its own direction, bible and storyboard, and its manifest records the same production, treatment,
storyboard and bible digests as every other section. If the treatment changes after the handoff, every final is
refused until the user has seen the change and the handoff is run again.

### 7. Assemble and deliver

Render each section's final with its skill, then join them in section order (`ffmpeg -f concat`) over the full
song. Deliver the film, every section's `.manifest.json`, the flash results in their exact words, and what you did
not check.

## Rules

1. Ask the four questions and quote the answers before proposing anything.
2. Read the map before writing directions; three directions, at least three groups between them.
3. One treatment, one bible, one storyboard for the whole production; never a second set in a section's folder.
4. Never edit the treatment after the handoff without showing the user and running the handoff again.
5. Characters and worlds are original: never an existing character, studio or game.
6. Never weaken or skip a skill's own gates (flash check, sourced claims, palette).

## Reference

- [references/treatment.md](references/treatment.md): the treatment format, a worked example, the production file and the check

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
