---
name: __NAME__
description: "__DESCRIPTION__"
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "0.14.0"
---

# __TITLE__

What this skill makes, for whom, and what it never does. References are in this folder; commands run from your project.

## Workflow

### 0. Inventory

```bash
mkdir ~/videos/my-project && cd ~/videos/my-project && npm init -y
npm install animspec@0.14.0 @napi-rs/canvas@1.0.11
cp -R "/path/to/__NAME__/scripts" ./scripts   # the scripts beside node_modules: Node finds packages from the script's folder
node scripts/doctor.mjs                         # all "ok", or it prints the fix
```

### 1. Creative direction, before anything is rendered

Propose directions, draw stills with `node scripts/look.mjs looks.json looks.png`, look at them, recommend one,
and stop until the user answers. Quote the answer in `direction.md`: a final render is refused without it.

### 2. Build and render

Write section specs (each a `sequence`), then:

```bash
node scripts/render.mjs project.json draft.mp4 --draft
node scripts/contact-sheet.mjs draft.mp4 sheet.png
node scripts/render.mjs project.json final.mp4
```

### 3. Deliver

The files, their `.manifest.json`, the flash result in its exact words, and what you did not check.

## Rules

1. Never weaken or skip the flash check.
2. No video before the user has answered on the direction.

## Reference

- [references/notes.md](references/notes.md)
