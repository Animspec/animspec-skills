---
name: animspec-character
description: "Design and build reusable characters for animspec videos as asset packs: original cartoon characters drawn as clean vector-style art in American cartoon eras (1930s rubber hose, 1950s mid-century modern, 1990s Saturday morning, 2010s modern flat), with a transparent cutout, an animated loop, a transparent draw-on sequence and a card. Use when a music video, documentary or other animspec production needs a character that stays on model across scenes, or when someone asks for a cartoon character, a mascot, a presenter."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.2"
  animspec: "0.13.0"
---

# animspec character

Design a character with the user, then build it as an **asset pack**: a folder of PNGs plus `pack.json`, which the
music-video, documentary and other skills place, pose and animate. References (`references/…`, `examples/…`) are in this skill's folder; commands run from your project.

## Workflow

### 0. Inventory

Make a project folder of its own, **outside this skill and outside any git repository**, and install there.
`npm install` in a folder with no `package.json` climbs to the nearest one above it and can rewrite another
project's dependencies, so create one first:

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@0.13.0 @napi-rs/canvas@1.0.11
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

### 2. Design, with the user, before building

write two or three short concepts (who, shape idea, palette, the one prop or trait people remember) in
the era the user picked. After they choose, draw it as a **drawing module**: one `.mjs` file that draws the character
with the pen, on a 1000 x 1000 page, following the era's rulebook. [references/drawing.md](references/drawing.md) is
the format and the pen; `examples/` has one finished character per era (`whistle.mjs`, `fenwick.mjs`, `dot.mjs`,
`pip.mjs`). Start from the example for your era. If the character moves, make it a rig (controls and moves on beats):
[references/animation.md](references/animation.md), with `whistle.mjs` as the example. Talking rigs (a talk move and a
`mouth` control) are `fenwick.mjs` (1950s presenter) and `zib.mjs` / `glorp.mjs` (1990s Saturday-morning aliens, made
for a two-host podcast).

Show the user what you made (step 3) and **stop until they pick.** Quote their answer in `design.md` in the pack
folder.

### 3. Build and check

```bash
node scripts/character.mjs draw drawings/whistle.mjs packs/whistle --bpm 71   # cartoon; a rig needs the tempo
node scripts/character.mjs sheet packs/whistle packs/whistle/sheet.png
```

**Look at the sheet.** Check, for cartoons: nothing in the drawing breaks its era's rules, no stray line crosses the
face (a closed path's closing line is a common culprit), the cutout's edges are clean, the loop's last frame flows
into its first, and each move's hit lands on a beat. If something is off, change the
drawing, never the pack's files: a pack is rebuilt from its drawing.

### 4. Deliver

The pack folder (`pack.json`, PNGs, `design.md`, `sheet.png`, and the drawing module it came from) and
how to use it; see [references/using-packs.md](references/using-packs.md).

## Rules

1. Original characters only. No existing character, studio mascot, or real person's likeness.
2. Never edit a pack's PNGs by hand: the digests in `pack.json` would no longer match, and renders refuse it.
3. No pack before the user has picked a design.

## Limits, said plainly

- A cartoon rig moves only as its controls allow: a new kind of motion (turning around, walking off) means new
  controls in the drawing. Each move is built at one tempo; rebuild the pack for another song.
- The singing mouth opens on sung words and closes between them (the track's viseme channel). It isn't per-phoneme
  lip-sync.
- The pen renders inside the kit and hands animspec finished images. animspec doesn't draw vector strokes itself yet,
  so a stroke can't grow inside a scene; the draw-on part is a sequence of images.
- Anime isn't offered: tests showed it needs finer detail than drawn-by-code shapes give. Cartoon eras suit the pen.

## Reference

- [references/eras.md](references/eras.md): the rulebook for each cartoon era
- [references/drawing.md](references/drawing.md): the drawing module format and the pen
- [references/animation.md](references/animation.md): rigs: controls, moves on beats, overlap, singing
- [references/using-packs.md](references/using-packs.md): the pack format and how a video skill uses a pack
