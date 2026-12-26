---
name: animspec-trace
description: "Turn a picture into a pen drawing that draws itself on and comes alive (trace, analyze, auto-rig), and grow an idea into a short film scene by scene with image prompts written for the trace (the story loop). Trace copies the picture, including a wrong face. A character you design, turn, or give exact line weight is animspec-character. Use when someone has a picture, drawing or AI image to animate, wants a picture traced or drawn on, or has a story idea to build into a film one scene at a time."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.2"
  animspec: "1.1.0"
---

# animspec trace

A picture becomes a **pen drawing**: regions as fills, outlines as ink. It draws itself on (pencil, ink stroke by
stroke, colour), and a figure in it comes alive on bones calculated from its own shape. The **story loop** builds a
short film from an idea, one scene at a time: it writes each scene's image prompt, checks the picture the user makes,
animates it, and joins the scenes.

It does what it does well and refuses the rest. **Hard limits:** a picture is traced only if the trace keeps at least
55% of its edge detail (line art and flat colour pass; shaded paintings and photos don't), at most 3,000 shapes, 1920
px wide, detail 1-4, rig levels 1-3. Motion is idle: sway, breathing, the flutter of loose parts. No walking, turning,
lunging or new poses: for a character that acts, use animspec-character. References (`references/…`) are in this
skill's folder; commands run from your project.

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

## Workflow

### 0. Set up

```bash
mkdir ~/videos/my-trace && cd ~/videos/my-trace && npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
S=/path/to/animspec-trace              # this skill's folder
cp -R "$S/scripts" ./scripts           # the scripts beside node_modules (copy again after updating the skill)
node scripts/doctor.mjs                # all "ok", or it prints the fix
```

Node finds a script's packages from the script's own folder, so the scripts must sit in the project beside
`node_modules`. Every command below runs from the project folder.

### 1. Rights, before anything else

Look at the picture yourself. Trace only the user's own picture, one generated for them from their prompt, or one in
the public domain or openly licensed (record the source and licence; CC BY needs its credit, CC BY-SA shares alike).
**Decline a recognisable existing character** (a franchise, a mascot, fan art of either, AI-made or not) and any real
person's likeness without permission, and say why. Never get round a site's block to download a picture.

Trace copies what it is given, including anatomy mistakes. Before tracing a face, do the still review: view the
source at 100% and the eyes at about 3×, and check the eyes, ears, nose, neck join and outline. Do not trace a
picture whose face is wrong (a far eye on the cheek, an eye beside the ear, the ear on the far side). Fix the
picture, or redraw the character with the pen (animspec-character, including its turnaround check). Write the
defects in `direction.md` when the picture is for a film.

### 2. Analyze: what the picture can become

```bash
node scripts/autorig.mjs analyze picture.png
```

It traces a small copy and measures how much edge detail survives (`fidelity.retention`), then says `mode.use`:
`trace` (a figure that can come alive), `trace (whole picture)` (no separate figure: it draws on, it doesn't move) or
`refuse`, with `betterPrompt` (a line-art or flat-colour version to generate instead) and `ideas` for motion. Show the
user the result in plain words. A refusal is an answer, not a failure: offer the better prompt, or another skill.
Details: [references/trace.md](references/trace.md).

### 3. Trace and draw it on

```bash
node scripts/trace.mjs trace picture.png drawing.mjs --detail 3          # flat colour (default), or --lineart, or --silhouette night
node scripts/trace.mjs animate drawing.mjs drawon.mp4 --seconds 6 --still still.png
```

Compare `still.png` with the original, then inspect a frame from the idle if the figure moves. Check the features
that identify the character, including glasses, hand and shoe shapes, and small colour accents. A passing retention
score measures overall edge detail, so a pale shoe can still merge into the background. Try a stronger contrast
between the missing part and its neighbours, then recheck the trace. The module's paths are editable.
`--silhouette night|blood|fog` gives a deliberate 2-3 tone look and checks tone separation.

`--lineart` is for sketches and inked drawings: centre-line strokes. It stores one width per stroke (the stroke's
average thickness, drawn at least 1.2 px) and always strokes with `taper: [0.06, 0.1]`, `wobble: 0.3` and a single
ink colour, so taper, swell and colour along the source line are flattened. For hero art, redraw the key lines with
`p.stroke` (animspec-character). Pass `--width` near the source width. The default is 1920 and the height follows
the picture, so a small crop is scaled up: a crop of about 700 px traced at that default became a 1920-wide drawing,
and the 6 s draw-on took about 100–125 s at detail 3–4. Details: [references/trace.md](references/trace.md).

### 4. Bring a figure alive

```bash
node scripts/autorig.mjs rig picture.png drawing.mjs rig.json --level 2     # 1: a bone per limb; 3: bendy
node scripts/autorig.mjs show drawing.mjs rig.json bones.png                 # look: one bone per real limb?
node scripts/autorig.mjs rigid rig.json 790,746                              # point at the hand holding a blade or staff
node scripts/autorig.mjs animate drawing.mjs rig.json alive.mp4 --bpm 100
node scripts/autorig.mjs pack drawing.mjs rig.json packs/fox --bpm 100       # still, draw-on and alive loop for video specs
```

Check `bones.png`: limbs where the figure has limbs, none on hair or a fringe, props straight. Rig detail, rigid props
and the pack: [references/rig.md](references/rig.md).

### 5. A story, scene by scene (optional)

When the user has an idea rather than one picture, agree the idea, one character bible and the scenes with them, then
let `story.mjs` keep them consistent: it suggests how to make each scene (most need no picture: character rigs, pixel
sprites, stickmen, diagrams), writes the image prompt for scenes that need one, checks each picture, animates it, takes
sized feedback, and joins the film with sound. [references/story.md](references/story.md).

### 6. Direction and delivery

Before a finished film, show the user the stills and the plan and stop until they answer; quote them in
`direction.md`. Never write an answer they didn't give. Deliver the videos (each passed the flash check, or it isn't
kept), the drawing modules and rigs they came from, the picture sources and licences, the measured loudness when
there is sound, and what nobody checked.

## When to use which

- **trace**: you already have a picture (yours, generated for you, or openly licensed) and want a draw-on or idle
  motion.
- **pen drawing module** (animspec-character): you are designing a character, or you need turns, expressions or
  exact line weight. Use a trace as a starting point for the shapes, then draw the face and limbs as separate parts
  and add the controls for the poses.
- **hand-rolled canvas**: backgrounds and effects only.

## Rules

1. Rights first: original, the user's own, or openly licensed pictures; no existing characters, no likeness without
   permission.
2. Never loosen a hard limit or the flash check to get a picture through. A refusal comes with a better prompt.
3. Motion stays idle (sway, breathing, flutter). A character that acts belongs to animspec-character.
4. To turn a trace into an acting character, build a drawing module with a supported era, named controls, and
   keyed moves. The drawing must use those controls to change the pose.

## Reference

- [references/trace.md](references/trace.md): analyze, the trace styles and options, the limits and why
- [references/rig.md](references/rig.md): auto-rig levels, cleaning, rigid props, motion, packs
- [references/story.md](references/story.md): the story loop: scenes, routing, prompts, feedback, the film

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
