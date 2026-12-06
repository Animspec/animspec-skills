# Cartoon era rulebooks

A style is two things: **construction** (how shapes, eyes, limbs and faces are built) and a **render recipe** (page,
line wobble, shading). Changing only the colours or the shading leaves the construction habits in place, and the
character still looks like it belongs to every other character you have drawn. Follow every line of the era's
rulebook. Each era names an example in `examples/`.

Era conventions are fair game. Specific characters, their silhouettes, costumes and trademarks are not: if a concept
reads as an existing character, change two of its defining traits.

## `hose`: 1930s rubber hose (example: `whistle.mjs`)

| | Rule |
|---|---|
| Line | one even weight everywhere, no taper, no wobble (`taper: [0, 0], wobble: 0`) |
| Shapes | circles and ovals; bodies are round masses, often solid black with a pale face area |
| Eyes | tall ovals with **pie-cut** pupils: a black oval with a wedge cut out, all pupils looking the same way |
| Face | small black oval nose, a wide grin with a tongue, smile creases at the corners |
| Limbs | **hoses**: one smooth curve each, the same thickness end to end, no elbows or knees |
| Hands and feet | puffy four-fingered white gloves with flared cuffs; big round shoes with a shine |
| Colour | black, cream and one or two greys. No hue |
| Shading | none. A grey ground shadow at most |
| Page | sepia film: grain and a vignette (the recipe does it) |
| Motion | bounce on every beat, limbs swing like rope, squash on landing. A flipbook loop in 8 frames; a rig follows the song's tempo |
| Avoid | mice with round ears, black cats with big grins, cups and mugs with straws: each is someone's character |

## `midcentury`: 1950s mid-century modern (example: `fenwick.mjs`)

| | Rule |
|---|---|
| Line | thin, slightly shaky, hand-drawn (`w` about 3; the recipe's wobble 1.4 does the shake, so leave strokes' own `wobble` at its default or a little more, and use `taper: [0, 0]` or a slight taper) |
| Shapes | geometry: trapezoids, triangles, rectangles. A long head, a triangle nose, a tapered coat |
| Eyes | dots, with short straight brows |
| Limbs | straight thin lines with one sharp bend; tiny round hands |
| Colour | three or four muted flat colours (mustard, teal, coral, off-white) |
| Shading | none |
| Fills | **printed off the line**: fill each shape shifted about (14, 10) from its outline (`shift(d, 14, 10)`) |
| Page | warm off-white with grain; the set is abstract shapes (a disc sun, a tilted window, a lamp), not a real room |
| Motion | few frames, held poses, slides and pops rather than smooth motion |
| Avoid | any studio's named characters; keep the cast generic people and animals |

## `saturday`: 1990s Saturday morning (example: `dot.mjs`)

| | Rule |
|---|---|
| Line | thick bold outline (about 10–11) with a little swell; inner lines about 6 |
| Shapes | extreme proportions: a huge head on a tiny body, triangle torsos, stick limbs, giant shoes |
| Eyes | big and expressive, or squeezed shut (`>` `<`) in a yell |
| Face | a giant mouth showing teeth and tongue; angled brows |
| Colour | loud flat colours: orange, purple, hot pink, teal, yellow |
| Shading | one hard shadow on the side away from the light (`shade: true`) |
| Page | a flat loud colour; energy bursts and zigzags behind the character |
| Motion | snappy: extreme keys, few in-betweens, big squash and stretch |
| Avoid | lab-coat boy geniuses, three super-powered sisters, a chihuahua and a cat duo: all taken |

## `modern`: 2010s modern flat (example: `pip.mjs`)

| | Rule |
|---|---|
| Line | thin, perfectly even (`w` 4–6), no wobble |
| Shapes | one soft blob for head and body together; rounded everything |
| Eyes | tiny dot eyes set **far apart**, a tiny curved mouth, blush ovals |
| Limbs | noodle arms and legs (curves of one weight); hands as small circles or none |
| Colour | pastels, a stripe or a leaf as the one detail |
| Shading | none |
| Page | a pale pastel field with a few small sparkles |
| Motion | gentle bobs and sways, blinks, little hops |
| Avoid | a boy with a white hat and a dog that stretches, gem-powered heroes: taken |

## A new era

Write its rulebook here first (every row above), then an example, then use it. An era without a rulebook falls back
into the house style.

**When a brief names a look that isn't an era** (a 2000s look, say) and you can't add one: pick the closest rulebook,
say why in `design.md`, follow it, and change only what `meta.recipe` allows (page, ink, grain, wobble, shadows,
highlights). Tell the user it is that era with a different page, not a new era.

**Anime is not the closest cartoon era.** It has no rulebook here and it is not `saturday` or `modern` with a
different page. Draw it with the pen and [head-model.md](head-model.md), and say that it is not an era.
`character.mjs` accepts only the four eras above.
