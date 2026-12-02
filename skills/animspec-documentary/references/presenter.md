# A cartoon presenter with drawn diagrams

The look of a 1950s educational short: a mid-century presenter explains, and simple diagrams draw on beside him as he
mentions them. It suits explainers and history. It needs the **animspec-character** skill for the presenter and the
pen. Everything here is drawn in code, so check every still before rendering.

## The parts

- **The presenter**: a rig from animspec-character (its `examples/fenwick.mjs` is one: talk and point moves, a mouth
  control). Build it at `--bpm 60` so one beat is one second:
  `node $C/scripts/character.mjs draw fenwick.mjs packs/fenwick --size 512 --bpm 60`.
- **Diagrams**: one small drawing module each (`meta = { name, era: "midcentury" }` and `draw(p, { oval, shift })`),
  built the same way without `--bpm`. Each gives a transparent `-drawon` (pencil, ink, colour) and `-still`. Overlays
  (a route over a map, a spark over the route) are separate diagrams placed at the same spot, so they draw on top.
  Their drawing rules are the era's rulebook (animspec-character `references/eras.md`, `midcentury`).
- **The page**: draw a 1920 x 1080 paper with the pen (`ERAS.midcentury`) and use it as the first layer of every clip,
  `fit: "cover"`. Use `"background": "white"` so animspec's text is dark ink.

## Each sentence's clip

| Layer | What |
|---|---|
| page | the paper |
| diagrams already shown | their `-still` parts, at the diagram's place |
| the diagram this sentence introduces | its `-drawon` with `play: true` and `fps: 8 / seconds` for about 2 s, then a second clip with its `-still` (a draw-on played longer loops) |
| words on screen | `type-reveal` for the one number or name that matters, placed on the diagram |
| the presenter | the move (`talk`, or `point` when the sentence is about the diagram), `play: true` |
| the presenter talking | the same move's `-s` part on top, `"opacity": 0`, `"bind": { "opacity": { "from": "amplitude", "in": [0.1, 0.35], "out": [0, 1] } }`: the mouth opens with the voice |
| caption | `{ "type": "caption", "position": "bottom" }` shows the sentence |

The presenter stands at about `x: 0.2` and the diagrams sit at about `x: 0.64`, so a point lands on them. For speech,
bind the mouth to `amplitude`, not `viseme`: narration's timing is per sentence, and loudness opens and closes the
mouth with each syllable.

Open on the presenter's `-drawon` under the title, put chapter cards on the page in the chapter gaps, and close with
the sources card (its clips go on the page too).
