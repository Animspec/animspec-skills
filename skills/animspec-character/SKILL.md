---
name: animspec-character
description: "Design reusable original characters, presenters and mascots for AnimSpec. Use for a cast sheet, character bible, acting rig, named-part performer, cartoon move pack or anime portrait. For a picture that only needs a draw-on or idle loop, use animspec-trace."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.4"
  animspec: "1.1.0"
---

# animspec character

Design the character around what it needs to do on screen. References (`references/…`, `examples/…`) are in this
skill's folder. Commands run from your project.

**Before designing a new performer**, consult the [AnimSpec Character Guide](https://github.com/Animspec/character-guide).
Use [Casting Call](https://animspec.github.io/character-guide/casting-call/) for ideas and the
[character template](https://github.com/Animspec/character-guide/blob/main/kit/CHARACTER.md) for the handoff.
Even offline, define the action, silhouette and signature gesture, then check the pose at shot size against the set.
Reuse approved designs and keep their credits. Check reuse rights before adapting examples. Juno is preview only.

**Before asking for cast approval**, run the [character quality evaluation](references/cast-review.md)
on each new or changed design. Compare it with a permitted example, record what you actually see and
run `node scripts/cast-review.mjs plan.json notes.json`. Resolve missing evidence and defects first.
A ready report is an invitation to review, never an approval.

**Who draws what.** A rig file is drawn and moved by animspec itself at render time: the character is vector data
in the spec's assets. A Pen character and a `body.mjs` character are drawn by this skill's kit and handed to animspec
as finished images (sprite sheets in a pack); animspec places and plays them. Both are made with animspec; only the
rig file is drawn by it.

For scenes with physical interaction, use **animspec-staging** before locking the storyboard. Rehearse the hardest action in the full set and carry its anchors, contacts, layer order and state changes into final review.

## Choose a character workflow

- **Rig file by default for talking and acting characters** (presenters, mascots, hosts, dialogue). Write the
  character as a rig file: bones, SVG path parts, eye and mouth shapes and palette colours. animspec draws it at
  render time and supplies the poses, arm and head angles, talking from the voice, blinking, sway and breathing, so
  it stays sharp at any size and any pose is an angle you set per shot. See [rig files](references/rig-files.md).
- **Custom Pen rig for an era's drawn look or a draw-on.** Use a custom drawing module in a
  supported cartoon era when the brief wants tapered or pencil line, the outline swell, or a draw-on. Draw features and limbs in separate groups and use named controls for the expressions
  and moves the brief calls for. The kit samples the keyed controls and exports an asset pack for the video
  skills. See [rigs and moves](references/animation.md).
- **Build from parts for quick casting.** Use `body.mjs` when the user chooses named Manga or Pop parts or wants
  a quick character with ready-made walks, gestures, blinks, and word-timed mouth shapes. The head turns with the
  body through three-quarter and profile while walking. See [named parts and actions](references/bodies.md).
- **Start from existing artwork.** Use animspec-trace for a draw-on or an idle loop from a flat illustration.
  For an acting character based on that artwork, use the traced paths as a starting point and author the separate
  parts and controls in a Pen drawing module.

For a wave, tilt or sway from a single painted PNG, the [Character field guide](https://animspec.github.io/character-guide/)
covers the separate `@animspec/puppet` plugin. Its [bone sketchbook](https://animspec.github.io/character-guide/#rig)
exports a mesh spec. Use the rig file workflow above for independent mouth shapes and blinking.

For manga and anime-style portraits, use the [head model and close-up workflow](references/head-model.md).

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Voice: Kokoro.** Narration and dialogue are voiced with Kokoro (animspec-audio: `providers/kokoro_say.py`), unless
  the user records it, or you have a voice provider that sounds at least as natural as Kokoro (name it and say why).
  A system voice (macOS `say`, espeak, Windows SAPI, a browser's speech synthesis) **never goes into a final**: it
  is for a timing draft only, and the draft is labelled as one. If Kokoro isn't installed, offer to set it up
  (animspec-audio `references/voice.md`, about five minutes, free and local) before anything else, and ask.

For a group passing a prop, rehearse the release and catch on one drawing clock. The [ensemble example](references/ensemble.md) includes a three-character rubber-hose scene, a timed arc and a silhouette change.

## Pen, or a hand-rolled canvas

Use the kit pen for any character that is drawn, packed or drawn on: `p.fill`, `p.stroke`, `p.pencil`
([references/drawing.md](references/drawing.md)). Lines are seeded, an open stroke tapers, and `outline: true` swells
the shadow side. `render({ progress })` is the draw-on. A cartoon-era module also gets `character.mjs check`, `sheet`
and `draw` (the pack).

Use a raw canvas only for backgrounds, UI plates and effects. If you hand-roll a character, say why in `design.md`,
and in the production's `direction.md` when a video skill asks for one.

### Anime line weight

On the 1000 × 1000 page. Scale the widths if the head is drawn much smaller.

| Line | Weight |
|---|---|
| Outer contour | 10–14 px, `outline: true`, `swell` 0.35–0.5 |
| Inner lines | 4–5 px |
| Upper lash | 14–18 px, an open path, tapering to the inner corner, with a flick at the outer corner |
| Hair strand | 6–8 px, an open path, `taper: [0.15, 0.85]` |
| Lower lid | 4–5 px, an open path, `taper: [0.35, 0.35]` |

A clean line keeps the stroke's `wobble` at 0–0.6 and recipe `wobble` at 0. The render default for recipe `wobble` is
1, which still dips the width on a sine, so a clean line sets it. A rough pass uses stroke `wobble` 2–3. Above 3 each
sample jitters on its own and the line goes jagged. A stroke of 5.5 px or wider is scaled by recipe `outer`; a thinner
one by `inner`. A closed path ignores `taper`.

### Pen limits

Absolute `M L C Q Z` only. Relative `m l c q` are read as absolute, and `H`, `V`, `S`, `T` and `A` are dropped, both
with no error. There is no pressure input: the pen header mentions pressure, and `stroke` does not take it. Width is
`w`, taper on an open path, and outline swell. Any other width along a stroke is a fill polygon. `character.mjs check`
does not read path strings. The rest is in [references/drawing.md](references/drawing.md).

## Turnaround check

Required before any render with a head in three-quarter view or profile, and before the full render of any character
with a face.

Draw front (yaw 0), three-quarter (yaw 35–45) and profile (yaw 90) of every character from **one head model**
([references/head-model.md](references/head-model.md)): features placed by height and by angle on an elliptical-section
head. Render the three side by side and look.

- The far eye is narrower and sits near the face edge; the near eye is full. Eye width scales with the cosine of that
  eye's angle from the viewer, so at a three-quarter yaw the far eye is 40–60% of the near eye, and it is hidden past
  about 80 degrees.
- Both eyes sit on the same eye line. Never on the cheek, never beside the ear.
- The ear is only on the near side. The nose is a bump in profile. The mouth shortens on the far side.
- Never mirror the front-view eyes onto a turned head, and never reuse that pair.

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

**Part of a director's production?** If an animspec-director `production.json` exists, its one bible covers the
whole cast: build the packs from it here, and let the building skills place them. Don't write a second bible.

## Workflow

### 0. Inventory

Make a project folder of its own, **outside this skill and outside any git repository**, and install there.
`npm install` in a folder with no `package.json` climbs to the nearest one above it and can rewrite another
project's dependencies, so create one first:

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
node --version; ffmpeg -version | head -1; ffprobe -version | head -1
S=/path/to/animspec-character          # this skill's folder
cp -R "$S/scripts" ./scripts           # the scripts beside node_modules (copy again after updating the skill)
node scripts/doctor.mjs               # all "ok", or it prints the fix
```

The kit is ESM: `import { … } from "animspec"`, never `require`. Node finds a script's packages from the script's own folder, so the scripts must sit in the project beside
`node_modules`; run from the skill folder they fail with `Cannot find package '@napi-rs/canvas'`. Every command
below runs from the project folder, and `scripts/…` is your copy. Examples are in `$S/examples/`: copy the one you start from into `drawings/`.

### 1. Brief

Who the character is, what they do in the production (dance, sing, present, narrate), the era, and what to avoid:

| | Eras | Moves by |
|---|---|---|
| **Cartoon** (drawn) | `hose` 1930s rubber hose, `midcentury` 1950s mid-century modern, `saturday` 1990s Saturday morning, `modern` 2010s modern flat | a **rig**: controls and moves keyed on beats (hop, kick, wave), timed to the song's tempo, with a singing mouth; a draw-on; camera moves |

Each cartoon era has a **rulebook** in [references/eras.md](references/eras.md): line, shapes, eyes, limbs, colour,
shading, page and motion. Follow it closely. A style named but not followed drifts into a generic "house style", and
every character then looks like it lives in the same world. Era styles are fair game; particular characters, shows
and studios' signature designs are not.

Use the Pen and one head model for anime-style stills and shallow moves such as a blink, a mouth change, or hair
drift. A turned head uses a new yaw of that model.

### 2. Design, with the user, before building

Write two or three short concepts (who, shape idea, palette, the one prop or trait people remember) in
the era the user picked. After they choose, draw it as a **drawing module**: one `.mjs` file that draws the character
with the pen, on a 1000 x 1000 page, following the era's rulebook. [references/drawing.md](references/drawing.md) is
the format and the pen; `examples/` has one finished character per era (`whistle.mjs`, `fenwick.mjs`, `dot.mjs`,
`pip.mjs`). Start from the example for your era. If the character moves, make it a rig (controls and moves on beats):
[references/animation.md](references/animation.md), with `whistle.mjs` as the example. For an anime or manga
close-up, draw with the Pen from the head model and check the turnaround for any turned view. Render the movement
as Pen frames using “Animate a close-up” in the [head model guide](references/head-model.md).

Talking rigs (a talk move and a `mouth` control) are `fenwick.mjs` (1950s presenter) and `zib.mjs` / `glorp.mjs`
(1990s Saturday-morning aliens, made for a two-host podcast).

Check the design in a short draft at its intended screen size. Show the rest pose and a move the brief calls for.
For a speaking role, check a blink and an open and closed mouth. For a turn, check the head silhouette and the far
eye in the front, three-quarter, and profile views the shot uses. For walking across the frame, use the
[Kelo walk example and prompt](references/animation.md).

Show the user what you made (step 3) and **stop until they pick.** Quote their answer in `design.md` in the pack
folder. If the user has already told you to invent the character and build it without being asked (an unattended
brief), write the concepts in `design.md`, pick one, say why, and write plainly that the user asked you to choose:
never write an answer they didn't give.

### 3. Build and check

For a cartoon era, run the commands below. For anime, the turnaround PNGs are the check: `character.mjs` accepts only
`hose`, `midcentury`, `saturday` and `modern`.

```bash
node scripts/character.mjs check drawings/whistle.mjs --bpm 71                 # the era rules a machine can check
node scripts/character.mjs draw drawings/whistle.mjs packs/whistle --bpm 71   # cartoon; a rig needs the tempo
node scripts/character.mjs sheet packs/whistle packs/whistle/sheet.png
node scripts/character.mjs preview drawings/whistle.mjs packs/whistle preview.mp4 --move hop --gif
```

`check` reports what it can test (the era's line, shading and colour rules, recipe fields, angle keys that swing the
long way, and with `--bpm` the frame of every whole beat in each move) and lists the rulebook rows it can't (`look`).
`draw` prints each move's beats, frame count and beat frames. `preview` plays the draw-on and then a move over the
drawing's own set, with the character at `--size` of the frame height (0.6 by default), and keeps the MP4 only if it
passes the flash check; if it fails, shrink the move, the character or its largest dark area (a character filling
the whole frame height can fail where the same move at 0.6 passes).

**Still review, before `draw`, `preview`, or any scene that uses the character.** Render front, three-quarter and
profile of each character with a face, from the one head model, at the largest size that character appears. View each
still at 100% and the eye region at about 3×. List defects of the eyes, ears, nose, neck join and outline in
`design.md` (and in `direction.md` when a video skill asks for one). A still that fails is fixed in the drawing
module, never waved through as "it is code art", and it does not go into the scene.

**Look at the sheet and the preview.** Check, for cartoons: the `look` rows of the rulebook, no stray line crosses
the face (a closed path's closing line is a common culprit), the cutout's edges are clean against the checkerboard,
a loop's last frame flows into its first, and each move's hit lands on a beat frame. If something is off, change
the drawing, never the pack's files: a pack is rebuilt from its drawing.

### Rig-file characters

Steps 1 and 2 are the same (concepts, the user picks), then plan and write the rig file as in
[references/rig-files.md](references/rig-files.md), starting from `$S/examples/rigs/owl.json`:

```bash
node scripts/rigfile.mjs schema > rig-schema.json                  # give the model this with the brief
node scripts/rigfile.mjs check drawings/owl.json                   # exit 3 and the list if anything is skipped
node scripts/rigfile.mjs sheet drawings/owl.json packs/owl/sheet.png   # the direction still: poses, mouth, eyes
```

Fix everything `check` lists, show the user the sheet and stop until they pick, then pack it
(`writePack(dir, { …, parts: { owl: { rig: "drawings/owl.json", role } } })`). In a scene, `partLayer` turns the
rig part into a `rig` layer. Here the owl talks for two seconds, then listens:

Selection: `selectDetailed("characters", 0.3, 0, ["rig"])`
```json
{
  "background": "white",
  "assets": { "owl": { "kind": "rig", "sha256": "0000000000000000000000000000000000000000000000000000000000000000" } },
  "sequence": [
    { "from": 0, "to": 60, "layers": [{ "type": "rig", "rigAsset": "owl", "x": 0.5, "y": 0.95, "scale": 0.8, "pose": "talk", "drive": "amplitude" }] },
    { "from": 60, "to": 120, "layers": [{ "type": "rig", "rigAsset": "owl", "x": 0.5, "y": 0.95, "scale": 0.8, "pose": "idle", "drive": "none" }] }
  ]
}
```

The sha256 is the rig file's real digest, which `useParts` fills in.

### 4. Deliver

The pack folder (`pack.json`, PNGs, `design.md`, `sheet.png`, and the drawing module it came from) and
how to use it; see [references/using-packs.md](references/using-packs.md).

## Rules

1. Original characters only. No existing character, studio mascot, or real person's likeness.
2. Never edit a pack's PNGs by hand: the digests in `pack.json` would no longer match, and renders refuse it.
3. No pack before the user has picked a design, or has told you to pick (say so in `design.md`).

## Limits, said plainly

- A cartoon rig moves only as its controls allow: a new kind of motion (turning around, walking off) means new
  controls in the drawing. Each move is built at one tempo; rebuild the pack for another song.
- Talking and singing: a move's `-s` part is its mouth layer. Bound to the voice (its loudness, or visemes from word
  timings), it opens on the words and closes between them; it isn't per-phoneme lip-sync. The voice comes from
  animspec-audio: Kokoro by default (Linux and macOS). `narrate.mjs` (the macOS `say` voice) is for timing drafts only.
  For a few exact words, key `mouth` in the move by hand instead.
- `body.mjs` supports front through profile views. Sitting and spins that show the back of the head require a custom rig.
- The pen renders inside the kit and hands animspec finished images, so a Pen stroke can't grow inside a scene; the
  draw-on part is a sequence of images. Rig files are the vector alternative animspec draws itself, with limits of
  their own: flat fills and even ink outlines (no taper, pencil or gradients), the shared biped controls, and 32
  bones and 256 parts ([references/rig-files.md](references/rig-files.md)).
- Render manga and anime-style close-ups with the Pen and one head model
  ([references/head-model.md](references/head-model.md)). The `character.mjs` pack commands
  serve the four cartoon eras `hose`, `midcentury`, `saturday`, and `modern`.

## Reference

- [references/eras.md](references/eras.md): the rulebook for each cartoon era
- [references/drawing.md](references/drawing.md): the drawing module format, the pen, and what the pen will not do
- [references/head-model.md](references/head-model.md): one head, three turns, the far-eye rule
- [references/animation.md](references/animation.md): rigs: controls, moves on beats, overlap, singing
- [references/rig-files.md](references/rig-files.md): vector characters as rig files: plan, write, check, sheet, pack and place
- [references/using-packs.md](references/using-packs.md): the pack format, talking mouths, previews, and how a video skill uses a pack
- [references/bodies.md](references/bodies.md): characters from named parts (face and body), acting out a timeline while they talk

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
