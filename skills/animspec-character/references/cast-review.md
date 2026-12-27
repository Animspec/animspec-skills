# Compare a performer before cast approval

Run this evaluation on a new or changed design **before asking for cast approval or locking the storyboard**.
An approved actor in a new setup needs a staging check. Repeat the design review if a new pose, outfit,
prop or angle changes how the actor reads. Skip scenes without characters. Use one review per performer.

## Choose the comparison

Name the action in a sentence. Choose one performer with a similar acting problem from
[Casting Call](https://animspec.github.io/character-guide/casting-call/) or a permitted local example.
If offline, an approved model sheet or a prior rehearsal can serve as the reference. If none exists,
identify the missing comparison and keep the review pending. Never claim to have seen unavailable art.

- **Original** — compare clarity and construction. Keep the new silhouette, motive and acting choices distinct.
- **Adapt** — record which elements changed, permissions and credits.
- **Reuse** — compare against the approved source and preserve defining details, rights and credits.

When using Casting Call material, [check the license](https://animspec.github.io/character-guide/licensing.html).
Credit reused or adapted material and describe changes. Juno is preview only.

## Look at the drawings

Place reference and candidate in a comparison sheet. Label each pose. Match camera, ground and viewing size
where possible. Include rest or approach, the hardest gesture and recovery. Also inspect the full set and
a phone-size view. For motion, scrub the transition and the frames on either side of contact. A still can
support a still design only. Record any differences in scale, medium or available evidence.

| Check | What to look for |
| --- | --- |
| silhouette | At thumbnail size, what identifies each performer? Can the outline and prop carry the action? |
| proportions | Follow head, hands, limb lengths and signature traits across poses. Explain any intentional squash or perspective. |
| anatomy | Trace shoulder through elbow, cuff, wrist and grip. Check both hands, support and joint direction. For objects, trace the corresponding hinges and attachments. |
| style | Compare line, shapes, color and shading with the chosen period or art direction. Preserve purposeful differences from the reference. |
| staging | Check set scale, light direction, contact shadows, planted feet, layer order and occlusions. |
| acting | Read the beat silently. What changes in the gaze, expression or gesture? Can you tell what the character wants? |

Use a concrete observation for every row, naming the pose or frame. Mark a defect **revise** and describe
the repair. Leave uninspected rows blank. A strong silhouette cannot cancel a broken wrist. If you cannot
see the art, ask for a visual review and leave it pending. Do not fill the form from the brief alone.

## Record the result

Use local files in your project. Save this as `plan.json` with your own values.

```json
{
  "mode": "original",
  "character": "Marlowe Post",
  "reference": "Alba Spool, Casting Call 02, Porchlight adaptation",
  "source": "https://animspec.github.io/character-guide/casting-call/",
  "action": "A courier shows a letter to a sleeping cat.",
  "sheet": "comparison.png"
}
```

For a rehearsal, add `motion` with the local video path. For measured action include `frames` and
`staging` with the actual per-frame samples and rules from animspec-staging. Inspect the visible result
even if the measurements pass. Omitted geometry is reported as null. An offline source label is fine.
The checker reads local evidence relative to the plan and does not fetch the source.

```sh
node scripts/cast-review.mjs plan.json --template > notes.json
# Inspect the work and fill in the six rows in notes.json. Keep its evidence ID.
node scripts/cast-review.mjs plan.json notes.json > cast-report.json
```

Each row takes a verdict of `pass` or `revise` and a specific `observation`. For example, write
`"anatomy": {"verdict":"revise","observation":"Frame 42 shows a gap between glove and cuff. Reattach at the wrist."}`.
The tool checks the record and declared geometry. It cannot judge the art or verify a viewer's claims.

- **revise** or **pending** (exit 3) — fix the failure or inspect missing evidence. After changing the plan,
  sheet or clip, create fresh notes and review the affected work. Bad inputs exit 1.
- **ready-for-cast-review** (exit 0) — show the comparison, findings and limitations to the user.
  Only the user's actual decision belongs in the cast approval. Keep the turnaround and final video checks.

[Worked example with an injected wrist defect](https://github.com/Animspec/animspec-skills/tree/main/examples/character-quality)
