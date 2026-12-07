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

## Limits

- Front view only. Run the head-model turnaround (animspec-character, `references/head-model.md`) before drawing a
  face turned.
- The faces are original drawings built from simple parts. Don't use the builder to copy an existing character.
