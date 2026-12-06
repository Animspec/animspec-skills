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

Write the face in the character's `Look` line, in the same words, so every panel draws the same person:

```md
## Kiri
- Look: face: oval, bob hair, large eyes, blush; signature colour yellow
```

Change only the expression from panel to panel.

## Styles

- **manga**: thin tapered ink, screentone dots on the hair and the forehead shadow, line tone on the neck and shirt,
  focus lines behind.
- **pop**: heavy outline, Ben-Day dots on the skin, a dot tone on the hair, red lips, a starburst over Ben-Day dots.

The screens need animspec 0.18.0 or later. On older versions the shading is flat and the command prints a note.

## Limits

- Front view only. Run the head-model turnaround (animspec-character, `references/head-model.md`) before drawing a
  face turned.
- The faces are original drawings built from simple parts. Don't use the builder to copy an existing character.
