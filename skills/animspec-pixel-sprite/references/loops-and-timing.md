# Loops and beat timing

A pixel loop is a **short flip-book that lasts whole beats**. Pick the beats from the song, then pick how many
drawings you want per beat; the frame rate follows.

```
frames = beats x fpb            fpb = drawings per beat, a whole number
fps    = fpb x BPM / 60         makes the loop exactly `beats` long (no rounding drift)
seconds = beats x 60 / BPM
```

At 100 BPM one beat is 0.6 s:

| fpb | fps at 100 BPM | feel |
|---|---|---|
| 2 | 3.33 | slow breathing, a held pose |
| 3 | 5.00 | gentle idle, a sway |
| 4 | 6.67 | the default walk and attack: crisp, readable "on fours" |
| 6 | 10.00 | fast moves, a spin, a smear |
| 8+ | 13.3+ | rarely worth it; each drawing is 1 px of change |

A drawing count is not a quality dial. Pixel animation reads from **strong poses held a moment**, so 8 drawings with
2 holds beat 16 smooth ones. If `check` warns that more than half the drawings repeat, lower `fpb`.

### Drawings against video frames

The renderer shows a video frame every 1/30 s (the kit's tracks are 30 fps). Video frames per drawing =
`1800 / (BPM x fpb)`. At 100 BPM: fpb 2 gives 9, fpb 3 gives 6, **fpb 4 gives 4.5**, fpb 6 gives 3. A fractional number
means holds alternate 4, 5, 4, 5 frames: the loop still lasts its beats and the hit still lands on its beat, but the
steps are slightly uneven, and `sprite.mjs build` says so. If it bothers you, use an fpb that divides evenly (3 or 6 at
100 BPM), or render at 60 fps. Pixel art at 4.5 is usually fine to the eye; the check is there so you know.

## The named loops

Counts are a start; change them when the song asks. `hit` is a beat inside the loop (a multiple of `1 / fpb`).

| Loop | beats | fpb | drawings | shape of the move |
|---|---|---|---|---|
| `idle` | 2 (or 4) | 2 to 3 | 4 to 6 | a 1 px breath: body down on 1, up on 2; hair, cape or tail one drawing late |
| `walk` | 2 | 4 | 8 | one step per beat, **contact** on the beat: contact, down, passing, up, repeat on the other foot. Body bobs 1 px; arms swing opposite the legs |
| `run` | 1 | 4 | 4 | two steps per beat: lean forward, feet leave the ground, arms bent |
| `attack` | 2 | 4 | 8 | 3 drawings of anticipation (pull back, crouch), the **hit on beat 1** (`hit: 1`, drawing 4), 2 follow-through, 1 recover into the idle pose |
| `jump` | 2 | 4 | 8 | crouch, launch, rise, apex hold, fall, land with a squash on the beat. Feet may leave the baseline |
| `hurt` | 1 | 4 | 4 | recoil on drawing 0, hold the worst pose, ease back. At most one flat-colour drawing |
| `dance` | 4 | 2 to 4 | 8 to 16 | alternate two or three poses on the beats; add a head bob on the off-beat |
| `cast` | 4 | 3 | 12 | gather (2 beats), release on beat 3 (`hit: 2`), recover; the effect is small and not white |

Make the loop's **first and last drawing neighbours**: the last drawing should lead into the first. Using `t` (0 to
just under 1) in formulas does that for free. `check` warns when the seam jumps more than the biggest step inside
the loop.

## Where the beat falls

- Foot contacts, the hit, a land: on a **drawing that starts on a beat**. `hit` must satisfy `hit x fpb` being a whole
  number; `build` refuses otherwise and `sprite-preview.mjs --click` lets you hear it.
- A walk on beat 1 and 3 only (one step per two beats) feels heavy; one per beat feels bouncy. Choose by song.
- At 100 BPM a bar of four beats is 2.4 s: an 8 drawing attack or walk fits two to a bar. Change the move at the
  **bar line**; between bars the sprite finishes its loop.
- Half-time songs: use a loop of 4 beats rather than slowing `fpb`.

## Moving in whole pixels

- Every offset is rounded to a whole pixel by `Pixels.set`; that is why 1 px bobs repeat drawings. Plan keys
  as whole pixels: `Math.round(track(t, [[0, 0], [0.5, -2], [1, 0]]))`.
- **Arcs**, not lines: an arm swing passes through a curve, and a jump through a parabola.
- **Smear**: on the fastest drawing of a swing (the one before the hit), stretch the prop or limb along its path
  and let it be one or two pixels longer than normal. That drawing is on screen for a hundredth of a second, and the eye
  reads speed from it.
- **Squash and stretch** in 1 or 2 pixels. At 32 px, 2 px is a lot.
- Hold the **anticipation** longer than the strike. The hit is one drawing; the wind-up is three.
- A **secondary** part (a scarf, an ear, a tail) lagging the body by one drawing is the cheapest life you can add.
- Don't change the palette between drawings. A "flash" drawing is a palette-slot swap, and counts toward the flash
  check: see [safety.md](safety.md).

## Reading the sheet

`sprite.mjs sheet` outlines the `hit` drawing in yellow. Check: does the strongest pose of the move sit there? Do the
feet stay on one row? Does the silhouette strip show a different shape in every move? `check` reports the lowest
row per loop (feet), the seam, strays and duplicates: read its output, then the sheet.

## Reading `check`'s numbers

- **seam N px**: how many pixels differ between the last drawing and the first. It warns only when the seam is much bigger than the
  biggest step inside the loop (a loop that jumps back); a one-shot move (cue, cheer) can have a big seam on purpose.
- **feet rows a..b**: the lowest drawn row in each drawing. A ground shadow drawn in `post` is drawn, so it counts: with a shadow the
  number is the shadow row and the feet test says nothing. Check feet on the sheet, or draw the shadow in the scene instead.
- **light score**: the summed brightness difference left-minus-right (and top-minus-bottom on idle). Only its sign matters: above 0
  is lit from the upper left; it has no scale to aim for.
- **edge**: names the drawing and the side (`drawing 2: top`) that touches the canvas, so you know what to move.

## Long loops: a scene that plays for minutes

For a lofi or ambient piece, render one short loop and repeat it; never render three minutes of frames.

1. **Pick a loop length** in whole bars (100 BPM, 12 bars = 48 beats = 28.8 s = 864 frames at 30 fps).
2. **Every motion repeats a whole number of times in it.** Use `cyc(f, times, N)` and `wave(f, times, N, phase)` from
   `loop.mjs`; `loopSafe(period, N)` turns "about every 100 frames" into a whole count (9 in 864). A blink, a window that
   lights, rain speed, a steam puff: each needs its own whole count. Random values must come from a seeded hash of the
   element, not of the frame, or the last frame can't match the first.
3. **Render the loop** with `scene.mjs`, then `node loop.mjs seam video loop.mp4`. It compares the jump from the last frame
   to the first with the loop's usual frame-to-frame change and fails over 2.5x; fix the motion it points to (usually a
   count that isn't whole).
4. **Cut the music to the same bars**: `node loop.mjs cut song.mp3 loop.wav --bpm 100 --bars 12 --timing timing.json`
   picks the whole-bar section whose end flows best back into its start and crossfades the seam (20 ms). Then
   `audio.mjs finish loop.wav loop-final.wav --tp -1.5` and `loop.mjs seam audio loop-final.wav --bpm 100`. The sound check
   catches clicks, level jumps and cuts off the bar grid; whether the phrase *feels* finished is for your ears.
5. **Extend**: `node loop.mjs extend loop.mp4 long.mp4 --to 3m --audio loop-final.wav` repeats the picture without
   re-encoding it, lays the sound loop under it, fades only the file's own start and end, runs the flash check and
   measures loudness (`loudness.ok`).

