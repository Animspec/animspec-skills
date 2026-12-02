---
name: animspec-character
description: "Design and build reusable characters for animspec videos as asset packs: anime-style busts with expressions, blinks and mouth shapes for lip-sync, and 16-bit fighting-game sprites with idle, walk, punch, hit and win cycles. Use when a music video, documentary or other animspec production needs a character that stays on model across scenes, or when someone asks for an anime character, a mascot, a presenter or a pixel fighter."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "0.13.0"
---

# animspec character

Design a character with the user, then build it as an **asset pack**: a folder of PNGs plus `pack.json`, which the
music-video, documentary and other skills place, pose and animate. Paths are relative to this folder.

## Workflow

### 0. Inventory

Make a project folder of its own, **outside this skill and outside any git repository**, and install there.
`npm install` in a folder with no `package.json` climbs to the nearest one above it and can rewrite another
project's dependencies, so create one first:

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@0.13.0 @napi-rs/canvas@1.0.11
node --version; ffmpeg -version | head -1; ffprobe -version | head -1
S=/path/to/animspec-character          # this skill's folder; run its scripts as node $S/scripts/<name>.mjs
```

The kit is ESM: `import { … } from "animspec"`, never `require`. Every command below runs from the project
folder, with `scripts/…` meaning `$S/scripts/…`.

### 1. Brief

Who the character is, what they do in the production, the style, and what to avoid. Two styles today:

| Style | Looks like | Moves by |
|---|---|---|
| `anime` | modern cel shading, large round eyes, line art; a bust (head and shoulders) | expressions, blinks (eyes frames), talking (mouth frames), camera moves |
| `anime90` | early-90s cel anime: long faces, pointed chins, tall angular eyes with heavy lids, big clumped hair with a hard highlight, thick lines | the same as `anime` |
| `pixel16` | a 16-bit fighting-game sprite, 15 colours, 64 x 96 | real cycles: idle, walk, punch, hit, win |
| `versus` | a late-90s arcade versus fighter: heroic build, a fighting style, costume that changes the silhouette and trails the motion | idle, walk, punch, kick, hit, win and a **super** with a comic-book effect; coil, one-frame snap and hit-stop are baked into each sheet |

Era styles are fair game; particular games and shows are not. Never draw an existing character, a real person's likeness, or a design that copies a particular show or game.

### 2. Design, with the user, before building

Write a design file. Every look is a field, so the character stays on model in every pose:

```json
{ "name": "Ana", "style": "anime", "skin": "#8a5a3c", "hair": { "style": "puff", "color": "#1d1426" },
  "eyes": "#e0a040", "top": { "style": "hoodie", "color": "#2d3480" }, "line": "#140c14" }
```

```json
{ "name": "Sol", "style": "versus", "fightStyle": "duelist", "skin": "#e8c0a0", "hair": "#d8d8e8", "gi": "#1a1a28",
  "coat": "#7a1020", "belt": "#c0c0d0", "costume": { "coat": true, "blade": true } }
```

Options: anime and anime90 `hair.style` is `puff`, `bob`, `long` or `spiky`; `top.style` is `hoodie` or `jacket`.
Fighters (`pixel16`, `versus`) take `skin`, `hair`, `gi` (outfit) and `belt` (belt, headband, boots and accents).
`versus` adds `fightStyle` (`brawler`, `agile`, `duelist`, `heavy`), `coat` (a colour) and `costume`
(`coat`, `scarf`, `blade`: true; `hair`: `"long"`). See [references/fighters.md](references/fighters.md). Colours are
`#rrggbb`. Make two or three variants (different hair, palette, outfit), build each, and show their model sheets
(step 3). Recommend one and **stop until the user picks.** Quote their answer in `design.md` in the pack folder.

### 3. Build and check

```bash
node scripts/character.mjs build design.json packs/ana
node scripts/character.mjs sheet packs/ana packs/ana/sheet.png
```

**Look at the sheet.** Check: the face is the same in every expression, eyes blink cleanly, mouths line up, the
fighter's feet stay on the ground line and every cycle reads. If something is off, change the design, not the pack's
files: a pack is rebuilt from its design.

### 4. Deliver

The pack folder (`pack.json`, PNGs, `design.md`, `sheet.png`) and how to use it; see
[references/using-packs.md](references/using-packs.md).

## Rules

1. Original characters only. No real person's likeness without their consent.
2. Never edit a pack's PNGs by hand: the digests in `pack.json` would no longer match, and renders refuse it.
3. No pack before the user has picked a design.

## Limits, said plainly

- Anime characters are busts in still layers. They blink and talk, but full-body anime animation (walking, waving)
  needs vector drawing in animspec, which doesn't exist yet. Show full figures from behind or far away, or use
  `pixel16`.
- Fighters face right; flip them to face left. One body type per style; more moves and builds come later.

## Reference

- [references/using-packs.md](references/using-packs.md): the pack format and how a video skill uses a pack
- [references/fighters.md](references/fighters.md): designing a versus fighter: silhouette, stance, follow-through, timing
