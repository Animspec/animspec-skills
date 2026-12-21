# Using a pack

`pack.json` (format `animspec-pack/1`) lists parts. Each part is one PNG, often a sprite sheet of `cols` equal cells,
with its `sha256`, `width`, `height`, `cellWidth`, `cellHeight`, `anchor` (the point placed at x, y, as fractions of
the cell; cartoon parts use the centre, `[0.5, 0.5]`), `role` and, for sheets, named `frames`.

A part can instead be a **rig file** (`"kind": "rig"`, stored as `<id>.json`, with its `sha256`, `box`, `bones` and
`parts`): a vector character animspec draws and moves itself. `useParts` declares it as a rig asset and
`partLayer` returns a `rig` layer (bottom centre at x, y; `height` is its height; pose, arm angles, `drive` and
`bind` pass through). It has no frames and no `-s` mouth layer: it talks with `drive: "amplitude"` or a `viseme`
bind. See [rig-files.md](rig-files.md).

Parts are named `<name>-<thing>`, at most 16 characters, for example:
- cartoon rig: `whist-hop`, `whist-kick`, … (each move, a grid sheet that lasts its beats), `whist-hop-s`, … (its
  mouth layer, if the rig has a `mouth` control). A rig has these **instead of** a `-loop`
- cartoon: `whist-still` (a transparent cutout), `whist-loop` (an animated loop, only for a flipbook drawing with `frames`), `whist-drawon` (8 frames: pencil, ink, colour; transparent), `whist-card` (the character on its page with its set)

In a production, with the kit's `scripts/pack.mjs`:

```js
import { readPack, useParts, partLayer } from "../path/to/skill/scripts/pack.mjs";
const whistle = readPack("packs/whistle");                  // refuses a changed or missing file
const assets = useParts(whistle, ["whist-loop", "whist-card"], "art"); // copies files into art/
const dims = { width: 1920, height: 1080 };
const layers = [
  { type: "dither", colors: "bg,fg2", drive: "none" },        // your own background, or the card as a set
  partLayer(whistle, "whist-loop", { x: 0.5, y: 0.55, height: 0.8, play: true, dims }),
];
// spec: { "assets": assets, "layers": layers }; project: "assets": "art"
```

- **Moves on the beat**: start a clip on a bar (or beat) and put the move there with `play: true`; it lasts exactly its
  beats, so restarting it each bar keeps it on the beat for the whole song. Cut between moves at bar lines.
- **Talking and singing**: on top of the move, the same place and timing, add its `-s` part with `"opacity": 0` and a
  `bind` from the voice. Two ways, both on Linux and macOS:
  - **Loudness** (any voice, no word timings): `"bind": { "opacity": { "from": "amplitude", "in": [0.12, 0.15],
    "out": [0, 1] } }`. The narrow band snaps the mouth open and shut instead of ghosting. animspec-podcast and
    `skit.mjs` do this for you.
  - **Visemes** (sung or spoken words with timings): `"bind": { "opacity": { "from": "viseme", "in": [3.5, 4.5],
    "out": [0, 1] } }`, from a track made from timing with words (`track.mjs`; animspec-audio `audio.mjs words` gives
    the timings).
  Make the voice with animspec-audio (Kokoro, a recording, or another provider). It isn't per-phoneme lip-sync.
- **Cartoon loops**: `play: true` runs the loop at its fps; to lock it to the music, set the loop's frames to one
  beat (or one bar) when drawing, and its fps to frames ÷ beat length. `frame: n` holds one cell.
- **Draw-on**: place `-drawon` exactly where the loop or still will be, over your set, play it once (`play: true`,
  `fps` = 8 ÷ its length in seconds), then cut to the loop: the character is sketched in place and starts moving.

- `partLayer` sizes by `height` (a fraction of the frame height) at the `dims` you pass: pass the size you render at.

## Preview a pack

`node scripts/character.mjs preview <drawing.mjs> <pack-dir> preview.mp4 --move hop --gif` plays the draw-on, then
the move (or the loop, or the still) over the drawing's own set on its page, with the character at `--size` of the
frame height, and keeps the file only if it passes the flash check. A full production goes through `render.mjs` with a
`project.json` (animspec-documentary `references/project.md` documents the format).

