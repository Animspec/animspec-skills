---
name: animspec-background
description: "Build or revise reusable layered cartoon backgrounds, scenery and sets for AnimSpec. Use for parallax, camera pans, foreground overlap, masked windows, weather, lighting and changing a location while preserving the approved action. For anatomy or contact problems use animspec-staging."
license: Apache-2.0
compatibility: "Node.js 22.12+ and npm. The examples need ffmpeg and ffprobe on macOS or Linux."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# Layered backgrounds

Deliver a reusable set, its named drawing functions, the camera path, editable variations and evidence of what changed.
Use the production's existing treatment, cast, storyboard and approvals. A rehearsal grants no approval.
For a new production agree on the visual direction with stills before rendering. Check rights for supplied assets.
Use Character for the cast and Staging for reaches, supports, grips and motion checks. Director owns cross-format planning.

## 1. Establish the set

Read the brief and existing set first. Record the aspect ratio, horizon, crop, camera extremes, action plane,
caption space, light source and silhouette that must remain legible. Identify the requested change and the
parts that must stay fixed. For one static view use as few layers as the edits require. A flattened image
may need new artwork behind an occluder before the camera can move.

## 2. Separate by motion and overlap

Draw in back-to-front order. Start with distant scenery, architecture, the action plane and foreground.
Name each independently editable piece once. Put the sky and weather behind the window frame and clip
them to the opening. Give distant planes smaller pan factors than nearby ones. Provide extra artwork
beyond the crop. Inspect both extremes for exposed seams.

Group pieces that must travel together. Lock approved action. Split a prop or actor across the paint
order where depth changes, such as fingers over a lid and the sleeve behind it. Keep contact shadows
with their supports. Use an isolated group for a translucent stack. See the [layer API](references/api.md).

## 3. Make a targeted edit

Keep the base set and named painters. Apply the smallest ID-keyed variant patch. Do not redraw approved
performances to change the scenery. Keep procedural details deterministic with independent seeds.
When a lighting change should affect the subject, specify the affected grade and shadows as part of
the edit. For an exterior-only edit, leave the interior unchanged.

## 4. Rehearse and verify

Compare the unchanged view against the approved reference at the same size. Inspect the first, last,
contact and release poses with and without camera movement. Test the affected region and check for
new gaps outside it. Use the rendered order and projected points for staging checks. Do not pin a
moving camera's coordinates to a fixed screen point. Compare against a separate projected support.

For the [office rehearsal](references/office.md), set S to the installed skill directory. In a new project run

```bash
npm init -y
npm install --save-exact @napi-rs/canvas@1.0.11 animspec@1.1.0
cp -R "$S/scripts" "$S/examples" .
node examples/office/study.mjs out night
node examples/office/study.mjs out dawn
node examples/office/viewer.mjs Office-background.html
```

The example uses a Canvas renderer with the kit's staging and review modules. Keep these layer documents
in the project alongside the artwork. They have their own schema and cannot be passed directly to the
AnimSpec spec renderer. Screen every export for flashes, including drafts.

For an exterior, follow the [café study](references/cafe.md). Check the train behind the bridge,
the clipped interior, and the wet street reflections through a complete camera move.

To reuse a location with a returning character, try [Autumn at Porchlight](references/autumn.md).
Switch between seasons at the same frame and check the planted feet against the moving sidewalk.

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
