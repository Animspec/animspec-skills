---
name: animspec-director
description: "Plan one AnimSpec production across multiple skills. Select classic, enhanced or cinematic direction for original arcade characters, pixel films and RPG adventures. Use for a shared treatment, visual direction, section timing and production.json when a film combines formats or the user wants help choosing a direction. Route existing edits and professional timeline handoffs to animspec-editor. For a defined single-format deliverable, start with its specialist skill."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.3.0"
  animspec: "1.1.0"
---

# animspec director

Sits above the other animspec skills. It starts from a **treatment**, knows the **whole kit**, casts each section of
the piece to the skill that fits, and hands one plan, `production.json`, to the skills that build it. The production
has one set of approvals and one preproduction check, however many skills build it. It never renders a section
itself, and it never proposes a direction before the user has answered its questions.

Relative paths start in this skill’s folder. Commands run from your project.

## Choose the first step

- For an existing cut, exchange with a human editor, a cutdown or an OTIO timeline, hand the current edit, timebase, locked cues and original media references to **animspec-editor**. Keep a new production with Director through the storyboard. Run `node scripts/director.mjs route "Recut my episode to a 30 second short"` for a routing check.
- For a client revision or recurring episode, distinguish a new brief from a change to a delivered cut. For “update this chart and keep the narration”, route to [animspec-editor](https://github.com/Animspec/animspec-skills/tree/main/skills/animspec-editor). Give it the shot ID, source data, owner, frame range, locked tracks and destination editor. The owner rebuilds the asset. Editor checks the replacement in a new draft. If the data contradicts the voice or changes the running time, surface that conflict before changing locked cues. See [The Last-Minute Revision](https://animspec.github.io/otio/#revision).
- For a first timing exercise, use [Beyond the Clouds](https://animspec.github.io/otio/). For a production handoff, confirm the [target editor and version](https://animspec.github.io/otio/#editors) and send Editor the linked media, original project, captions and reference export. Video Director’s browser importer handles a single offline storyboard track. A Kdenlive project with picture and sound stays in the desktop editor.
- Export a Director handoff with `animspec-otio export production.json --fps 24 --out plan.otio` using the actual project rate. The [optional OTIO package](https://github.com/Animspec/otio) turns sections into offline clips. For individual shots use the storyboard editor project JSON. A returned timeline is a revision proposal. Review the diff and update treatment, storyboard and cue timing before checking any revised production. Never replace an approved handoff with an imported timeline.

- For an existing production, read its treatment and section assignments first. Reuse the shared approvals that still apply. If the treatment changes, follow the handoff step again.
- For an explicit quick preview in a supported format, use the draft path below. A preview grants no approvals.
- For a new directed production, start at Inventory and Treatment. Quote answers already given in the conversation and ask only for missing answers before proposing directions.

**Before the first still with a new character**, consult the [AnimSpec Character Guide](https://github.com/Animspec/character-guide)
and use **animspec-character**. Start with the scene action, a recognizable silhouette and one signature gesture.
Show the pose against the planned background at shot size. If the guide is unavailable, use those same checks locally.
Reuse approved designs from the shared bible. Skip this step for scenes without characters.

**Before cast approval or storyboard lock**, have **animspec-character** run its
[character quality evaluation](https://github.com/Animspec/animspec-skills/blob/main/skills/animspec-character/references/cast-review.md)
on each new or changed performer. Compare the design at shot size against a permitted reference for silhouette,
proportions, anatomy, style, staging and acting. Inspect the drawings. Run `node scripts/cast-review.mjs plan.json notes.json`.
Keep pending or failed designs in rehearsal. Show the comparison and findings for the user’s decision.
Reuse applicable cast approvals and skip this evaluation for scenes without characters.

For scenes with physical interaction, use **animspec-staging** before locking the storyboard. Rehearse the hardest action in the full set and carry its anchors, contacts, layer order and state changes into final review.

## Quick drafts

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

Before proposing anything, confirm all four treatment answers: **what the song or story
means to them, how it should feel, references they love, and what it should never be.** Wait for any missing answers.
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

#### World and sprite routing

Select a production level per section. Run the router on what the user wants to see, including briefs that never name a plugin. The level describes the work. Explicitly select `--level classic`, `--level enhanced` or `--level cinematic` if the automatic suggestion misses the intended performance. `--forge never` and native-only instructions take priority over plugin use. A level does not install anything. Supplied data and explicit import requests still require World inspection.

| Level | Choose it for | Rehearse before scaling up |
| --- | --- | --- |
| Classic | One sprite loop, simple RPG screen or procedural tile art | Pixel Sprite tests a silhouette at playback scale. |
| Enhanced | Detailed 16-bit characters, a timed block, spell or illustrated pose set | World and Character stage a windup, contact and recovery. Compare [the four Arcade studies](https://animspec.github.io/arcade/) and inspect one pose strip. |
| Cinematic | A pixel adventure with cuts, recurring locations or a moving camera | World adds a shot list, foreground and depth planes, entrance and exit directions, and a consequence. Compare [The Lantern Migration](https://animspec.github.io/video-director/#watch-lantern), [Sunwake](https://animspec.github.io/arcade/#sunwake) and [The Tide Machine](https://animspec.github.io/arcade/#the-tide-machine). |

For enhanced and cinematic sections hand World the original design, target size, support foot, prop or hand attachment, clip start and action cue. Ask for the registered pose strip, one in-scene rehearsal and the frames before, on and after the cue. Use the [World performance guide](https://github.com/Animspec/animspec-skills/blob/main/skills/animspec-world/references/performance.md) and `scripts/poses.mjs`. Give Staging the actual sampled anchors. Keep the existing specialist in charge of the complete film. Reuse the approved art direction across cuts. When the user values a simple mascot, preserve its shape and invest detail in the set, motion and lighting.

Example check from a project with the kit copied beside its dependencies

```sh
node scripts/director.mjs route "Create a new detailed fighting video like the enhanced Arcade Final Round with original fighters and a carefully timed high block"
node scripts/director.mjs route "A cinematic pixel adventure across a harbor" --forge never
```

The first should select enhanced World. The second should keep cinematic direction and use native layers.


For a game environment, sprite import, or reusable route, run the advisory check on that section's brief. Pass only directories supplied for this scene. Use the installed skills directory if you copied the scripts.

```sh
node scripts/director.mjs route "A courier crosses several villages in a fantasy RPG" --skills "$S/.."
node scripts/director.mjs route "Use this animated atlas" --input ./courier --skills "$S/.."
```

- For a song-led film with experimental imagery, cast **animspec-music-video** and consult **animspec-atelier** on the visual gesture. Carry the selected study into the same treatment and attention map.
- Cast **animspec-atelier** for artist-led visual experiments, gallery loops, still studies or installations. Preserve the artist’s decisions and compare versions before settling an open gesture. For a narrated statistical claim use **animspec-data-story**.
- Cast **animspec-world** for Forge manifests, portable game worlds, connected locations, collision or route data, or sprite clips with named events and variable durations. Use **animspec-pixel-sprite** for new drawings, loops and simple RPG screens. Keep **animspec-background** for ordinary layered sets. The word "retro" alone does not justify an import.
- Read the result alongside the user's intent. It suggests a section specialist, never replaces the production plan. `skillInstalled` checks local discovery. A null skill leaves the existing choice in place. For a missing World skill, locate its installation or explain the gap.
- `forge: use` means the optional adapter resolves in the project. Check the package with World before use. For `missing`, explain the fallback and preserve original timing and collision data. For `off`, keep the native path. Use `--forge never` for native-only work or `--forge always` for an explicit request. Do not automatically install or execute an asset package.
- Carry map IDs, coordinate systems, cue names, actor anchors and the chosen fallback into the treatment. Use Staging for contact and occlusion. Existing specialist approval and review steps still apply.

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

For a story or a storyboard naming characters, write one character bible for the whole cast with the user
(`node scripts/preprod.mjs bible new bible.md --name Wren`; characters from animspec-character packs). Then one
storyboard with a **section** column:

```bash
node scripts/director.mjs board treatment.md storyboard.md  # one row per section to split into shots
```

Each section's shots add up to its length. Use a draft to make a review sheet. Show the user the sheet and storyboard, then quote their actual approval before the final check.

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

1. Collect and quote all four answers before proposing anything.
2. Read the map before writing directions; three directions, at least three groups between them.
3. Keep one treatment, one storyboard and any required bible for the whole production. Share them across sections.
4. Never edit the treatment after the handoff without showing the user and running the handoff again.
5. Characters and worlds are original: never an existing character, studio or game.
6. Never weaken or skip a skill's own gates (flash check, sourced claims, palette).

## Reference

- [references/treatment.md](references/treatment.md): the treatment format, a worked example, the production file and the check

## Reusable scenery

Use **animspec-world** for reusable game maps and Forge package imports. Use **animspec-background** for layered environments, parallax or changing a location while retaining the action. Keep supports, grips and held props on a shared plane. Use the layer renderer’s projected anchors and paint order for staging checks.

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
