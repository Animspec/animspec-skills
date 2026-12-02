# Specs, segments and the project

**Frames.** 30 per second: `Math.round(seconds * 30)`. Take times from `timing.json` (`sections` are chapters,
`words` are sentences with `t0`, `t1` and `refs`).

**A spec** is one chapter (or part of one): `{ "background": …, "sequence": [clips] }`. Clip `from`/`to` are
**absolute** frames of the film, and the clips must tile the spec's range with no gap or overlap. Animation, camera
frames and `startFrame` inside a clip count from the clip's own start. At most 64 clips and 12 layers per clip.

**The project** lists the specs as segments, in order, tiling the film:

```json
{ "song": "voice.wav", "timing": "timing.json", "track": "track.asft", "script": "script.md",
  "direction": "direction.md", "width": 1920, "height": 1080, "seed": 7, "creative": true,
  "segments": [ { "spec": "ch1.json", "from": 0, "to": 405 }, { "spec": "ch2.json", "from": 405, "to": 1334 } ] }
```

`song` is the narration (or narration mixed with music). Optional: `"assets": "art"` for images, `"audioFadeOut": 1`.

**The 9:16 cut** is a second project: the same `timing.json`, `track.asft` and voice, its own specs redrawn for the
tall frame, `"width": 1080, "height": 1920`, and segments covering just its window (for example one chapter,
`from` its first sentence's frame). The renderer cuts the audio to the window.

**Text size in the tall frame.** Sizes are pixels, so the same caption is far larger against a 1080-wide frame.
`caption` shows at most three lines and has no size: in the tall cut, show each sentence with a `type-reveal` per
clip (`text` = the sentence, `fontSize` 40–56, `maxWidth: 0.88`, `framesPerUnit: 1`), or split long sentences.

**looks.json** (for `scripts/look.mjs`):

```json
{ "width": 1280, "height": 720, "seed": 7, "assetsDir": "art",
  "directions": [ { "name": "A. Title: one line", "stills": [
    { "label": "0:05 opening", "frame": 150, "level": 0.6, "text": "a caption", "spec": { "layers": [] } } ] } ] }
```
