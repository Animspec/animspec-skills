---
name: __NAME__
description: "__DESCRIPTION__"
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# __TITLE__

Describe the default deliverable and when to hand off to a neighboring skill.
Link to each reference at the step that needs it. Commands run from the project folder.

## Workflow

### 0. Inventory

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
cp -R "/path/to/__NAME__/scripts" ./scripts   # the scripts beside node_modules: Node finds packages from the script's folder
node scripts/doctor.mjs                         # all "ok", or it prints the fix
```

### 1. Creative direction, before anything is rendered

Propose directions, draw stills with `node scripts/look.mjs looks.json looks.png`, look at them, recommend one,
and stop until the user answers. Quote the answer in `direction.md`: a final render is refused without it.

### 2. Build and render

Write section specs (each a `sequence`). For a story or a board naming characters, get approval
for the cast in `bible.md` and run `node scripts/preprod.mjs bible check bible.md`. Write one row
per shot in `storyboard.md`. Set `"storyboard"` and any required `"bible"` in the project.

Render the draft and create a review sheet.

```bash
node scripts/render.mjs project.json draft.mp4 --draft
node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png
```

Show the sheet, record the user's actual storyboard approval and run
`node scripts/preprod.mjs board check storyboard.md` with `--bible bible.md` for a cast.
Fix reported errors and repeat the check. Show changed shots for review before the final render.

```bash
node scripts/render.mjs project.json final.mp4
```

### 3. Deliver

The files, their `.manifest.json`, the flash result in its exact words, and what you did not check.

## Rules

1. Never weaken or skip the flash check.
2. No video before the user has answered on the direction.

## Reference

- [references/notes.md](references/notes.md)
