# Spec grammar and traps

## Bind: a number follows the signal

`"bind": { "<numeric param>": { "from": ..., "in": [0, 1], "out": [low, high], "curve": "linear" } }`

- `from`: `beat` (jumps to 1 on the beat, fades in about 0.3 s), `amplitude`, `energy` (slow),
  `band:0`–`band:63` (low to high), or `osc` with `"wave": "sine"` or `"pulse"` and `period` in seconds.
- `curve`: `linear` or `smooth`. `out` may run downwards. Results clamp to the param's range.
- A bind can't do one-shot motion: `osc` repeats, with a phase set by the seed.

## Clips, transitions, camera

- A clip: `from`, `to`, `layers` (1–12, back to front), optional `camera` and `transition`.
- `transition`: `{ "type": "cut" | "wipe" | "iris" | "fade", "frames": 1–600 }`; wipe takes
  `direction` `left`, `right`, `up` or `down`. The previous clip keeps playing underneath. Fading between two
  positions of the same figure shows a ghost: use `cut`, `wipe` or `iris` there.
- `camera`: `{ "move": "push", "from": { "frame": 0, "zoom": 1, "x": 0.5, "y": 0.5 }, "to": { "frame": 120, "zoom": 1.3, "x": 0.5, "y": 0.5 }, "ease": "smooth" }`.
  `move` is `static`, `pan`, `zoom`, `push` or `parallax`; frames count from the clip's start. With `parallax`
  each layer's `depth` (0 fixed, 1 full) sets how far it moves. Optional `shake`: `{ "amp": 0–0.05, "freq": up to 5 }`.

## Colour

- `background` is only `black`, `white` or `transparent`; any other value becomes `black` without a report.
- `fg` (the ink) is the background's opposite and can't be changed; `roles` can't redefine `bg`, `fg` or `accent`.
- So warmth or a tint comes from what you draw: a full-frame `dither` wash, palette art (`grid` with `colors`), or
  images. Text stays `fg` or `accent`.
- Layers with a colour choice: `stickman` and `emitter` (`colour`: `fg`, `accent`, `fg2`), `rings` (`tone2`),
  `grid` (pattern letters and `colors`), `dither` (`colors`), `image` (`colour`). The rest use the accent or `fg`.

- `background`: `black`, `white` or `transparent`, one per spec. `fg` is its opposite.
- `accent` and `roles` show only with the project's `"creative": true`; otherwise everything is monochrome.
- Layers with a `colour` param take `fg` or `accent`. Some use the accent without asking (`gridhorizon`); some
  never do. Look at a draft.

## Traps

- **Text sizes are pixels** (`type-reveal` `fontSize`, 12–160): retune for each output size.
- `type-reveal` in `line` mode doesn't wrap and clips silently. Use `word` mode; `framesPerUnit: 1`
  shows it almost at once. Check for a lone last word on a line.
- stickman `scale` is a fraction of frame **height**: at 9:16 the same scale looks about three times as
  wide against the frame. Use fewer, smaller figures.
- `bow`, `spin`, `jump`, `punch` **loop**. For a single action, end the clip after one cycle and cut to `idle`.
  `fall` happens once and stays.
- `travel` wraps at the frame edge. Crowd positions come from the seed and can land on a centred hero:
  use `arrangement: "split"` and look.
- Show a change, don't hide it in a cut: keep the subject in the same place on both sides.
- Keep `seed` the same in the long and short projects.
