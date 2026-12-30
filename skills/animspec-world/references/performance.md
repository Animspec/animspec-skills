# Directing an illustrated sprite performance

## Start with one visible change

Write the verb, the surface supporting the actor and the cue that changes the scene. For example, a keeper opens a hand, a firebird leaves it, and a lamp answers. Lock the direction of travel, the camera plane, the prop size and the last readable frame of each shot. Sketch the hardest contact before multiplying shots.

- **Classic.** Use Pixel Sprite's native drawing tools for a small silhouette or a loop. An expressive face or one clear scarf may carry a scene. Keep the artist's proportions.
- **Enhanced.** Use original, licensed or supplied drawings. Design an anticipation, a decisive pose and a recovery. Give the character a distinct outer shape, limited costume accents and one repeated gesture. Spend extra drawings on changes of weight and direction. Hold a readable contact longer than the fastest reach. Pick the stage and lights to separate the silhouette at playback scale.
- **Cinematic.** Add a shot list with start frame, camera path, plane speeds and named events. Test the cut before dressing the set. Let the same gesture resolve a story problem. Reuse the same environment geometry on the return shot and visibly change one detail, such as a dark lamp becoming a beacon.

For each design follow Character's review process. Check the model at actual game size and on a phone. Reject costume drift, missing limbs, inconsistent handedness and accidental motion of the support foot. A pinned foot does not repair a badly drawn leg. Redraw a failed cell or change the staging. Treat each approval separately from automated checks.

## Make and register the sheet

For original illustrated art, a useful starting prompt is “One original performer, transparent PNG, equal cells with generous empty gutters. Keep the boots, head size, lighting and costume consistent. One full silhouette per cell. Draw the windup, reach, contact and recoil from the same side. Keep sparks and shadows on separate layers.” Review the actual grid. Never assume the generator delivered the requested cell count. Keep the unmodified art, tool credit, rights and generation notes.

The standalone kit includes `poses.mjs`. Copy scripts as described in SKILL.md. The example assumes four 200 by 200 cells in a single row. Coordinates start at each cell's upper left and increase right and down. Measure them on your own sheet. Each anchor is a source contact point, e.g. a planted heel. The pivot is its fixed destination. Named pins such as a palm are additional attachment points. Use one scale throughout a clip.

```json
{
  "sheet":"keeper.png","columns":4,"rows":1,
  "width":240,"height":240,"pivot":[120,212],"scale":1,
  "frames":[
    {"cell":0,"anchor":[96,190],"pins":{"palm":[116,121]},"hold":180},
    {"cell":1,"anchor":[98,192],"pins":{"palm":[145,85]},"hold":80},
    {"cell":2,"anchor":[97,191],"pins":{"palm":[171,70]},"hold":140},
    {"cell":3,"anchor":[96,190],"hold":350}
  ],
  "loop":false,"events":[{"name":"custom:release","atMs":260}]
}
```

```sh
node scripts/poses.mjs plan.json take-01
```

The sheet path is relative to the plan. The output directory must be new. Cells are zero-based in reading order. Use positive whole milliseconds. Adjust the optional alpha cutoff (1–255, default 96) for opaque-edged pixel artwork. Fine translucent effects need a separate layer. The tool preserves disconnected details inside each cell, rejects transparent or cropped poses and marks occupied source edges in magenta for manual checks. Cyan marks the pivot line and pins. Check adjacent poses for relative size, gaze and joint drift. Sheet extraction assumes a regular grid. Repack irregular sheets or overlapping art before use.

`clean/` contains aligned PNGs. `selection.json` carries the hashes, holds, loop policy and cues. `report.json` records the transformed pin coordinates and source bounds in the output canvas. `review.png` is a rehearsal sheet. The CLI never launches an external generator. For an existing trusted Agent Sprite Forge checkout with its dependencies installed, use the source anchor printed by the CLI.

```sh
V="$FORGE/skills/video2dsprite/scripts"
python3 "$V/engine_export.py" package --name keeper --clean-dir take-01/clean --selection take-01/selection.json --source-anchor 120,212 --art-source host_image --key none --formats png --pixel-art --output-dir keeper-clip
python3 "$V/validate_animation.py" keeper-clip
```

Use the actual art source (the example assumes host-generated art). Keep review status and pin reports alongside the export. For native-only projects place the aligned drawings on image layers and use the same millisecond holds. `poseAt(report, elapsedMs)` selects the held pose and clamps to the last pose. For a cycle use elapsedMs modulo report.duration. An image alone carries no timing.

## Rehearse and deliver

1. For a pin at (u,v), place a prop at actor position plus scale times (pin minus pivot). Reverse the horizontal offset for a flipped actor. Apply the camera once to both. Attach until release, then start the free trajectory at the last point of contact. Track flight and pose clocks independently.
2. Keep authored cues in milliseconds. A clip starting at 2 seconds with release at +2250 ms takes off on frame 102 at 24 fps. Use absolute timestamps and the first frame on or after each cue. Inspect 101, 102 and 103. Move sound, sparks, reaction and any gameplay state to their intended cues.
3. Render one rehearsal with the actual engine, environment, prop and occlusion. Record projected anchors every frame. Use Staging rules for contact and drift, test repeat draws after seeking, then review the encoded file using the skill's final review procedure. Look at the bright and dark frames, silhouettes, misplaced limbs and sound timing. Fix the source and recheck changed outputs.
4. Deliver plans, art, clips, credits, cue times, a still sheet and review results. Explain any missing tools, substituted paths and remaining visual issues. For a complete working example see [the keeper, perch and wing plans](https://github.com/Animspec/video-director/tree/main/examples/lantern/plans) and [watch the release](https://animspec.github.io/video-director/#watch-lantern).
