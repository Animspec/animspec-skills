---
name: animspec-staging
description: "Stage cartoon characters, backgrounds and moving props together. Use for physical interaction, seated dialogue, walking, reaches, a door or lid, sliding feet, wrong overlap, mismatched lighting or continuity across cuts. Rehearse the hardest action and review the encoded result."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# Cartoon staging

Use alongside the skill that owns the production. Keep its direction, cast, storyboard and rights checks. For an existing approved project reuse those decisions. Use the [office rehearsal](references/office.md) as a worked example. The module supplies geometry and checks. The artist supplies drawings and motion choices.

For the [office example](references/office.md), set `S` to this installed skill folder and run in a fresh project.

```bash
npm init -y
npm install --save-exact @napi-rs/canvas@1.0.11 animspec@1.1.0
cp -R "$S/scripts" "$S/examples" .
node examples/office/study.mjs office-study
```

The study renders a silent test using Canvas. Its geometry helpers work in other renderers.
Keep project files outside the installed skill. Run the flash screen on every export, including drafts.

## 1. Describe the action in one sentence

Write what someone watching silently should understand, who acts, what object changes and what must stay fixed. Identify the hand, resting surface, support point and object state before and after the action. If you have only a still, say which hidden parts need redrawing and label any comparison as a reconstruction.

## 2. Lock the shot

- Choose the frame dimensions, fps, horizon, focal length and crop. Use one camera for the room, support planes and props. For a camera move, use one camera path with consistent depth per plane. Mark intentional cuts.
- Record the chair or foot contact, shoulder range, tabletop edge, focal prop, hand target, eyeline and caption space. Keep the background clear around the acting silhouette. Match light direction, contrast, edge treatment and shadow softness to the chosen cartoon era. A flat style may use overlap alone to convey weight.
- Write the back-to-front paint order. Split a seated torso from arms that reach across a desk. Split a grip if fingers straddle a prop. Use a local mask for a partial overlap. Compare the silhouette at both extremes of the move.

## 3. Build a short rehearsal

1. In a new scene file define a pure frame sampler. See [module API](references/api.md). Keep art, targets and checks in the same design units.
2. Animate the object about its actual pivot. Attach a grip target to the object during contact. Derive the hand pose from the wrist including the finger offset. If a reach fails, adjust the blocking, use a credible lean or draw an insert. Declare any foreshortening. Write the desired screen direction of the reaching arm. Place the object in its path. Check the elbow, wrist and fingertip order on adjacent frames. Separate wrist lift, finger curl and release in time. Follow the forearm through the cuff, palm and finger. Measure that turn on both arms. A grip can still be backwards with zero contact error. Test for a collapsed forearm and a reversed wrist independently.
3. Give supports and planted objects independent reference anchors. Hold the last state across the next cut. Keep camera timing and the animation clock aligned.
4. Return named anchors, actual paint order and active checks. Test the same order the artist renders. Include a deliberately broken case. Make sure each expected check runs for a nonzero number of frames and reports the intended failure. Check the full motion with audit(), then inspect the art itself.

## 4. Review at viewing size

Show rest, approach, contact, motion, landing and release in the full set. Inspect one frame on either side of each contact and the next shot. Scrub silently for wrist gaps, sliding supports, joint flips, tangencies, hidden fingers, mismatched lighting and an accidental state reset. Look at phone size and full size. Repair failed poses, render again and record outstanding issues.

Deliver the rehearsal, scene source, check results and limits. Distinguish rendered evidence from mathematical checks. Passing anchors cannot verify that the visible artwork hits those anchors. Do not claim universal scene support or record an approval on the viewer's behalf.

For new or changed performers, send the comparison sheet, motion and any measured `frames` and `staging`
back to **animspec-character** for its character quality evaluation before cast approval. If a grip or pose
fails there, restage it here and check the new evidence again.

## Reusable scenery

Use **animspec-background** for layered environments, parallax or changing a location while retaining the action. Keep supports, grips and held props on a shared plane. Use the layer renderer’s projected anchors and paint order for staging checks.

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
