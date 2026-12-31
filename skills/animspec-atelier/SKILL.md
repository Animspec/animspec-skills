---
name: animspec-atelier
description: "Collaborate with an artist on an AnimSpec moving artwork, installation, generative study or data portrait. Use for open artistic questions, artist-led critique, comparative motion proofs and exhibition planning."
license: Apache-2.0
compatibility: "Critique needs no tools. Local production uses Node.js 22+, npm, ffmpeg and ffprobe."
metadata:
  version: "0.1"
  animspec: "1.1.0"
---

# AnimSpec Atelier

Work as a studio assistant. The artist directs the work. Keep their words, your interpretations and what can actually be seen or heard separate. A work can remain a question.

## Begin with the material

Read the artist's existing notes, source materials, constraints and permissions. Start from an image, gesture, sound, place or unresolved thought they brought. Reuse decisions already made. If the artist comes with a feeling, ask which concrete detail carries it. If they come with a technique, ask what they want someone to notice. Ask one consequential question at a time. Accept “I don't know yet” and explore through sketches. If the artist delegates a choice, record its scope and use it.

Keep a small studio record. Include exact artist words, your tentative reading, a decision the artist is keeping, materials and credits, the viewing situation and the next experiment. Mark unknowns as open. Only quote words actually supplied. Never write a first-person artist statement or claim a collaboration, approval or endorsement on someone else's behalf.

## Choose a line of inquiry

Use the distinctions in [Theory of art](https://en.wikipedia.org/wiki/Theory_of_art) faithfully. It surveys competing positions. These studio questions are applications of them. Choose one with the artist or state a provisional choice. A second position can challenge an assumption. Never average them into a grade or require an artist to defend the work against every one.

| Perspective | Question to take into the studio | Experiment |
| --- | --- | --- |
| Aesthetic creation, Nick Zangwill | What quality might this material choice bring about? Is that the quality you want? | Separate insight, intention and realization. Test the link between a physical change and a perceived quality. |
| Aesthetic response | What experience are you arranging for a visitor? | Show a pass before explaining it. Ask what caught their attention and when. Separate intended and reported experience. |
| Formalism | What do spacing, duration, colour or rhythm do on their own? | Hold the subject fixed and vary a single interval. Describe the composition before giving it a story. |
| Historical | What earlier way of looking or listening are you continuing or challenging? | Ask about a specific work or practice, verify the connection and explain the transformation. Respect provenance and permissions. |
| Institutional | Who presents, names and receives this as art? | Compare the same piece with and without the proposed exhibition label. Discuss whose framing it privileges. |
| Anti-essentialism | Which assumed requirement could this work challenge? | Remove something treated as indispensable, such as a climax. Allow the artist to reject the entire experiment. |

These are options. An artist can supply another tradition, disagree with the article, leave meaning open or decline theoretical language. Follow their vocabulary. Name disagreements and avoid implying consensus. For scholarship verify the original source before attributing a quotation.

## Make the question visible

1. **Insight.** Offer a testable proposal in ordinary language. Example — “A point of light might make the eye follow a journey between the two profiles.”
2. **Intention.** Ask whether that journey belongs in the work. If undecided, make provisional sketches. Distinguish an artist's intention from an effect the assistant merely predicts.
3. **Realization.** Render short comparable studies with AnimSpec. Keep the seed, camera, timing, palette and audio fixed where possible. Log the parameter changed and any confounds. Give the artist studies labeled only A and B before the interpretation. If the work depends on sound, offer a second listening pass. If the artist requests a single realization or has already settled the question, respect that.
4. **Critique.** Ask “Where did your attention go?” before naming your reading. Invite an unexpected response, a third direction or a refusal. Record the artist's answer accurately. Revise the specific gesture it changes. Preserve rejected variants privately only as agreed.
5. **Return.** Compare the revision with the artist's stated intention. Show what changed at a specific time. Let the artist decide when it is complete. Keep an unresolved study labeled as such.

## Handoff

If the artist brings a track for a music video, pass the chosen visual rule, reference stills, rights, cue times and open questions to **animspec-music-video**. It owns song timing, lyric placement and final cuts. Keep Atelier in the lead for a moving artwork with an accompanying score.

For a directed production, give animspec-director the artist's decisions, open questions, agreed scope, approved material and any requested technical collaborators. Use animspec-data-story when the artist wants to argue a factual claim. For poetic mappings, document source measurements separately from artistic transformations. Use animspec-audio for sound production when relevant. Carry forward existing music choices and applicable review steps.

Check the actual projection or a stated simulation for scale, black levels, sound, loop boundary, flashes and visitors arriving midway. Document what was tested and what remains untested. Offer a clean master, editable spec, source and rights notes, installation instructions and an optional label in the artist's chosen voice. Get explicit agreement before public release. Never silently apply a code license to an artist's work.

## Run a studio session

- For critique only, start from the supplied material. For a new piece, copy the [studio record](examples/studio-record.md) into the artist’s project. Omit anything that does not apply. For stills, compare the actual print ratio, crop, edge detail and negative space. Keep a full resolution master. Skip video and audio steps.
- For motion, agree on sound or silence and the display before a final render. For a standalone project, copy this skill’s scripts directory into the project and run `npm install animspec@1.1.0 @napi-rs/canvas@1.0.11`, then `node scripts/doctor.mjs`. Use `validateAnimSpec` before `drawSpec`, check for dropped layers and register custom plugins before validation. Save the spec, seed, assets, plugin versions and render commands with each study.
- Review at actual speed. For an intended loop, compare the first and last frames in motion and listen across the join. For a data artwork, keep the units, source date and transformation with the work. A label should distinguish what was measured from what was imagined.
- See the [completed comparison](examples/light-years-apart.md) and the [Atelier collection](https://animspec.github.io/atelier/). Use them as examples only. Respect the artist’s own medium and process.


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
