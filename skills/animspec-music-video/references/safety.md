# Safety and honesty

## Flashes

`check-flash.mjs` screens the encoded video against WCAG 2.2 success criterion
2.3.1: more than three general flashes (opposing luminance changes of 10% or more,
darker side below 0.80) or saturated-red flashes in any one second, over a quarter of
a 10-degree field, here taken as any third-by-third window of the frame. It is
stricter than needed in places and samples a reduced picture. It is a screening check:
it does not replace a broadcast analyser (PEAT, Harding) and can't prove a video safe.
Say "passed a WCAG 2.2 screening". A hit's `region` is its window's top-left corner and size, as fractions of
the frame; `from` and `to` are seconds into the video.

To fix a failure: lengthen the clips, use `fade` instead of `cut`, narrow a bind's
`out` range, use fewer, smaller and less overlapping figures at `speed` 0.4–0.6 (a crowd of fast,
bold dancers can fail on its own), drop full-frame layers (`flash`, large `checker`), avoid saturated red
over large areas, or keep the beat motion small on screen.

**Patterns are not checked.** Regular high-contrast stripes or grids over much of the frame (`barcode`, `checker`,
`scan`, dense `grid`, close `rings`) can trigger seizures without flashing, more so when they move or reverse.
Keep them small, low-contrast or broken up, and tell the user this was judged by eye.

## Never

- Frames or words too brief to notice, meant to influence.
- An opening that promises something the video doesn't contain.
- Hidden replay loops: an ending built to disguise that the video restarted.
- Fake urgency, fake notifications, fake play buttons or interface elements.
- Strobing, even where the song invites it.
- A real person's likeness or an existing character without permission.

A clear ending, a true hook and an honest title are fine.

## When the audience includes children

Slow the pacing (a cut every bar or two at most, long holds), keep contrast changes
gentle, give the video a definite ending, and no calls to subscribe, buy or rewatch.
