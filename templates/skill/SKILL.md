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

What this skill makes, for whom, and what it never does. References are in this folder; commands run from your project.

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
