# Autumn at Porchlight

![Alba with her film-reel bag walking past a sleeping cat outside Porchlight Coffee](../examples/autumn/preview.webp)

This 15-second silent study combines [Casting Call](https://animspec.github.io/character-guide/casting-call/)
brief 02, Alba Spool, with the [rainy café](cafe.md). The projectionist keeps her spiral curl,
rolled sleeves and dark vest. A film-reel satchel swings with her stride.

## Compare the two versions

Run from the repository root after `npm ci`. The viewer only needs Node.js 22.12 or later.
The MP4 and checks also need FFmpeg and ffprobe.

```sh
node skills/animspec-background/examples/autumn/viewer.mjs out/autumn
node skills/animspec-background/examples/autumn/render.mjs out/autumn
node skills/animspec-background/examples/autumn/verify.mjs out/autumn
```

In a standalone project with the skill's scripts and examples copied in, use `examples/autumn/`
in place of `skills/animspec-background/examples/autumn/` in these commands.

Open `out/autumn/Porchlight-study.html` in a modern browser. Pause on any frame and switch between
rainy dusk and autumn morning to compare the same camera position. Hide Alba to see the set behind
her. Turn on foot contacts to mark each planted shoe. The video is `out/autumn/Autumn-at-Porchlight.mp4`.

| Frame | What to inspect |
|---|---|
| 0 | Dry street, warm sky and fallen leaves. The original shop and train remain. |
| 59 | The lamp passes in front of Alba. Her feet follow the sidewalk. |
| 145 | Alba glances down at the cat. Her hand clears the satchel as she steps. |
| 170 | Alba passes in front of the bench. Her skirt follows the advancing knee. |
| 272 | She crosses the doorway while the train and hanging sign continue independently. |
| 359 | Alba has left the frame. The set is still moving. |

## Reuse the pattern

- The [recipe](../examples/autumn/autumn.json) removes wet-weather layers and the old canopy,
  replaces four painters and places new layers around the unchanged storefront.
- The [scene](../examples/autumn/autumn.mjs) reuses the original camera and window masks. Alba and
  the sidewalk have the same pan multiplier. Keep supporting surfaces and performers together.
- The [walk](../examples/autumn/alba.mjs) adapts Alba's earlier face and hair drawing for a full-body
  performance. Replace the actor painter to try another character. Set the stride, stance intervals
  and ground references for that character before reviewing.
- The [renderer](../examples/autumn/render.mjs) records projected anchors from every frame.
  The [verifier](../examples/autumn/verify.mjs) checks the output hash and simulates a three-pixel
  slide in a copy of the measurements. The unchanged export must pass and the altered sample must fail.
  Inspect the numbered sheets and motion as well. Measured joint positions cannot verify every visible contour.
