# The Last-Minute Revision

[Watch the Kdenlive edit](https://animspec.github.io/otio/#revision) · [Download the project](https://animspec.github.io/otio/revision/Catching-Daylight.zip) · [Check editor support](https://animspec.github.io/otio/#editors)

> Add 2025 to the solar chart in Catching Daylight. Keep the approved narration, music, captions and one-minute running time. Return a new editable cut and tell me what changed.

## Rehearse on the example

1. Unzip the project and work in a copy. In Kdenlive 25.12.3, choose **File → OpenTimelineIO Import** and select `Original.otio`, or open `Original.kdenlive`. Reconnect the extracted `media` folder if prompted. Save under a fresh name.
2. Check the chart at 00:36. It ends in 2024. The producer supplied the next annual value in `revised.csv`. Use the included `media/04-updated.mp4` or follow the ZIP's README to run `npm ci` and `npm run chart` in the copied project. The new row is already present.
3. In the Project Bin, right-click `04-trend.mp4`, choose **Replace Clip…** and select `media/04-updated.mp4`. This replaces every instance of the bin item. Here there is only one. If a shot repeats and only one occurrence should change, import a separate asset and replace that occurrence on the timeline.
4. Compare with the supplied `Revised.kdenlive`. At 00:36 the last bar should read 2025. At 00:40 both cuts return to the same picture. Listen across both boundaries and check the chart against the source, narration and captions.

With the optional AnimSpec OTIO CLI installed, run these commands from the extracted folder. Set `SKILL` to the absolute path of the installed animspec-editor folder. Use unused output filenames.

```sh
animspec-otio diff Original.otio Revised.otio > changes.json
animspec-otio import Revised.otio --out revised-edit.json
node "$SKILL/scripts/editor.mjs" audit revised-edit.json
```

Expect one changed clip, `shot-4`, spanning frames 720 through 959 at 24 fps. Both picture and sound run 1,440 frames. The two supplied timelines describe the intended change. To verify your own work, check your saved project and export separately. The audit checks structure and cannot establish that a file exists or that the mix sounds right.

## Apply this to another production

- Record the baseline revision, target shot ID, all uses of the asset, source in and out, handles, dimensions, rate, channel layout and locked cues. Confirm the supplied data, units and source date. If the update invalidates a spoken claim or caption, flag it and seek a decision on that conflict.
- Have the owning skill regenerate the affected media under a new filename with matching duration, frame rate and framing. Check the entire range including handles. Preserve unrelated edits and the existing mix. Never stretch footage or move a locked cue to cover a mismatch.
- Compare the new timeline against the baseline. Check every intended replacement and any unexpected change to order, duration, audio, captions or markers. Check the final encode using the skill's delivery review. For repeated episodes, retain the source table, rendering settings and shot IDs for the next refresh.
- Deliver the new editable project, relative media paths, captions, credits, reference video and a short report of changed ranges, preserved tracks and outstanding checks. Reopen the package from a different folder. If only an offline plan is available, label the handoff as timing only. Use [Beyond the Clouds](https://animspec.github.io/otio/) for that exercise.
