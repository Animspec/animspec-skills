# Faces: the face builder

`scripts/face.mjs` draws a face from named parts, front view, in a `manga` or `pop` style. The same words always draw
the same face, so a character keeps one face across panels while their expression changes.

```sh
node scripts/face.mjs parts
node scripts/face.mjs draw "round, spiky hair, large eyes, angry, glasses" kiri.png --style pop
node scripts/face.mjs sheet faces.png --style manga     # twelve sample faces
```

| Part | Values |
|---|---|
| shape | oval, round, square |
| hair | bob, long, spiky, buzz (`<value> hair`) |
| eyes | almond, large, narrow (`<value> eyes`) |
| expression | neutral, happy, angry, surprised |
| extras | glasses, blush, freckles (any number) |
| colours | `skin #rrggbb`, `hair #rrggbb`, `eyes #rrggbb` (pop uses all three; manga only the eyes) |

Missing parts take the defaults (oval, bob hair, almond eyes, neutral). An unknown word is named and the command exits 2.

## In a bible

Give the character a `face:` line in the same words, so every panel draws the same person (a `face:` inside a `look:`
line works too). `preprod.mjs bible check` names any unknown face word:

```md
## Kiri
face: oval, bob hair, large eyes, blush
```

In the comic script, `art: face Kiri@happy` draws that face with the panel's expression, and
`art: face Kiri@neutral 0.28, Rook@neutral 0.72` puts two side by side. Each balloon sits over its speaker and its
tail points at their mouth, stopping short of the head. The header's `style: manga` or `style: pop` picks the
drawing. When two faces share a panel, keep each line short: a long second balloon can come down onto a head, and
then it has no room for a tail. Example: `examples/faces/` (one bible, a manga and a pop script).

## Styles

- **manga**: thin tapered ink, screentone dots on the hair and the forehead shadow, line tone on the neck and shirt,
  focus lines behind.
- **pop**: heavy outline, Ben-Day dots on the skin, a dot tone on the hair, red lips, a starburst over Ben-Day dots.

The screens need animspec 0.18.0 or later. On older versions the shading is flat and the command prints a note.

## Talking, blinking, changing expression

```
node scripts/face.mjs talk "oval, bob hair, large eyes, blush" voice.wav.words.json kiri.mp4 \
  --audio voice.wav --expressions "0:happy, 1.6:neutral, 4.2:surprised, 5.6:happy" [--style pop] [--size 720]
```

- **The voice comes first.** Make it with Kokoro (animspec-audio: `kokoro_say.py --voice af_heart --text "..." --out
  voice.wav`), which also writes `voice.wav.words.json` with each word's start and end. The video is as long as the audio.
- **Mouth:** each word shows one mouth shape from its first vowel (`a`, `e`, `i`, `o`, `u`; `small` for a word with
  none), closing between words. It's cartoon lip sync, not phoneme-accurate.
- **Blinks** come every 2 to 5 seconds, the same each render for the same face and seed.
- **Expressions** change at the times given (seconds:expression), with brows, eyes and resting mouth all switching.
  Time them to the words in the words file.
- The output is checked for flashes and only kept under its name if it passes. Frames are drawn once per distinct state,
  so a minute of talk renders in seconds.

In code: `drawPortrait(face, { state: { mouth, blink, expression } })` draws one frame (`MOUTHS` lists the shapes,
`blink` runs 0 open to 1 shut), and `faceTimeline({ words, expressions, duration })` gives every frame's state.

## Limits

- **Heads turn.** `yaw` (-90 to 90 degrees; positive turns to the viewer's right) draws the same face in three-quarter
  or side view: `drawPortrait(face, { yaw: 40 })`, `face.mjs draw "<face>" out.png --yaw 90`. It is one head model
  (animspec-character `references/head-model.md`): every part keeps its height and its place around the head, the far
  eye narrows and hides, the near ear appears, the nose and chin become the profile, and the hair keeps its volume.
  Check `face.mjs turnaround sheet.png` (each sample face at 0, 40, 90, -40, -90) before using a turned face.
- No nods yet: the head turns left and right but doesn't tilt up or down.
- The faces are original drawings built from simple parts. Don't use the builder to copy an existing character.
