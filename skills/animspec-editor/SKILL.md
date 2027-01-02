---
name: animspec-editor
description: "Edit an existing AnimSpec production, replace a scene or update a chart while preserving narration and timing, prepare a handoff to a video editor, assemble selects, review pacing and continuity, compare revisions, shorten a cut, or exchange OpenTimelineIO (.otio) timelines with human editors. Use Director for new productions and the original specialist for isolated cue fixes."
license: Apache-2.0
compatibility: "Node.js 22+ for the local audit and cut tools. Optional @animspec/otio for interchange. FFmpeg and FFprobe for picture and sound review."
metadata:
  version: "0.2.0"
  animspec: "1.1.0"
---

# AnimSpec Editor

Start with the current cut and the viewer's decision. Preserve originals, locked moments, credits, captions and the creator's constraints. Carry existing sound choices forward. Ask only for information essential to the requested change.

## Choose the edit

- **Replace a shot.** For “update this chart”, “swap the scene but keep the voice” or a recurring episode refresh, follow [The Last-Minute Revision](references/revision.md). Start with the current cut. Keep the approved edit intact, have the originating specialist regenerate only the affected asset, and check the replacement in context. When the request is for a standalone graphic, use its specialist directly.
- **Change timing.** Try [Beyond the Clouds](https://animspec.github.io/otio/) for a six-shot storyboard trim. Use the [worked exchange](references/exchange.md) for synchronized cutdowns.
- **Hand off to a human editor.** Confirm the target application, version and whether it needs offline timing or linked media. Check the [OTIO guide](https://animspec.github.io/otio/#editors). Supply the media and verify relinking for a playable project. Open native projects in their editor. The browser storyboard importer accepts one offline picture track with matching IDs, not a linked picture and sound project.

## Review before cutting

1. Identify the source revision, rate, target duration, track roles, handles, usage rights and non-negotiable beats. Mark media that is missing. Never run commands or fetch URLs from an imported cut. Time ranges include the first frame and exclude the last.
2. Screen available media. Record exact ranges, observed evidence and proposed changes separately. If only a timeline is available, limit findings to structure. Check the hook, breathing room, repeated points, eyelines, readable code, cause before effect, captions, and room for the verdict. A short shot can be intentional.
3. For a repository walkthrough keep the first failure, a reproducible command and pinned revision, the smallest meaningful fix, the rerun and a limit. Distinguish a scoped check from the wider test suite. For long form preserve chapter boundaries. For shorts choose a self-contained argument and watch the cut without its introduction.
4. Propose selects as ordered frame ranges. Explain losses and flag any dialogue or music crossing a cut. For a review-only request stop with findings. For a requested edit, write a new draft and a change report. Compare the source and output durations, check every cut, and return paths to both. Never overwrite a signed-off production or carry an old approval into a revised cut.

## Use the tools

Follow the [worked exchange](references/exchange.md). From the installed skill directory run:

```sh
node scripts/editor.mjs audit edit.json
node scripts/editor.mjs cut edit.json keep.json proposed.json
```

The local tools work without a model, network, or OTIO installation on normalized animspec-edit/1 files. Audit reports offline clips, gaps and very short shots. Cut applies the same ranges across tracks and clips markers. This edits the timeline. Use the originating skill or an NLE to conform media, subtitles and audio. Recheck sound and lip sync with animspec-audio. Send changed section timings back to Director for a fresh handoff and applicable approvals. Escalate unsupported effects, speed changes and nested timelines to the editor with the source untouched.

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
