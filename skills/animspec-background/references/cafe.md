# Porchlight Coffee

![A café at dusk with a train, steaming cup and sleeping cat](../examples/cafe/preview.webp)

This silent 15-second study tests a camera pan across a storefront at dusk. Run from the repository
root after `npm ci` with Node.js 22.12 or later, FFmpeg and ffprobe installed.

```sh
node skills/animspec-background/examples/cafe/study.mjs out/cafe
```

With the standalone skill copied into a new project, run `node examples/cafe/study.mjs out/cafe`.
The [renderer](../examples/cafe/study.mjs) writes a still, a 1280 × 720 MP4 at 24 fps, sampled anchors,
numbered frame sheets and a JSON report. The video has no audio dependency.

## What to inspect

- The [set](../examples/cafe/set.json) places the train behind the bridge. Look at frames 48, 96 and
  192 to see the train pass the lamp and disappear behind the trees.
- The windows clip the counter, hanging lamps and glass highlights. Pan the camera and watch the
  window bars pass in front of the interior. Inspect both ends of the shot for exposed edges.
- The [painters](../examples/cafe/cafe.mjs) use deterministic seeds for a stable skyline, rain and
  reflections. The streetlight and shop have different pan multipliers. Each reflection follows the
  plane of its source. Checks compare their projected horizontal positions at a shared reference line.
  They cannot judge the appearance of the ripples.
- To test the checks, change the water layer's parallax in a copy of the set to zero and rerun. The
  shop reflection should fail. Restore the original value before making a new preview.

For a variation, try hiding the showers and ripples in a view. Retain the wet street and moving train.
Any later soundtrack mix needs a fresh review of the final encode with audio expected.
