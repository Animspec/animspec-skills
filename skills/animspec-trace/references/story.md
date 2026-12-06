# The story loop

An idea becomes a short film, scene by scene. You agree the idea, the character bible (`bible.md`) and the
storyboard (`storyboard.md`) **with the user** first, as in [preproduction.md](preproduction.md); `story.mjs` keeps
the scenes consistent with them and remembers where you are (`story.json`). `film` refuses to join the scenes until
both are approved.

```bash
node scripts/preprod.mjs bible new bible.md --name Fox      # fill it in with the user; they approve the cast
node scripts/story.mjs new story.json --idea "A fox knight keeps a lighthouse lit through a storm" \
     --bible bible.md --storyboard storyboard.md \
     --scene "the lighthouse on its rock at dusk" --scene "the route over the bay" --scene "the fox waves the lantern"
node scripts/story.mjs status story.json      # every scene's state, the feedback, and the one next step
```

## How each scene gets made

`new` suggests a method per scene, with the reason and alternatives. Show them; the user decides
(`story.mjs use story.json 2 diagram`).

| Method | For | Made with |
|---|---|---|
| `character` | a character doing a simple action (wave, dance, talk, point, hop) | animspec-character rigs |
| `pixel` | anything 16-bit: a game screen, sprites, a tile scene | animspec-pixel-sprite |
| `stickman` | quick figures, crowds, a presenter | animspec's stickman |
| `diagram` | maps, routes, shapes, a diagram drawing itself | pen drawings and primitives |
| `trace` | a specific or detailed picture the pens can't draw | an image from a generator or the user, then this skill |

`--no-pictures`: no image generator, so every scene routes to the skills that draw in code. The routing is a
keyword suggestion; your judgement and the user's answer decide.

## Scenes that need a picture

```bash
node scripts/story.mjs prompt story.json 1           # the image prompt: the character bible, the scene, the style, what to avoid
node scripts/story.mjs add story.json 1 picture.png  # checks it (the trace limits); accepted: traced and animated
```

A refused picture gets a refined prompt from the analysis (what failed and how to fix it); ask the user to generate
again. `--style flat|lineart` on `new` sets the look every prompt asks for.

`add` refuses a picture analyze refuses (under 55% of the edge detail). It does not look at the face. Trace copies
a wrong face: a far eye on the cheek is still a far eye on the cheek. Reject that picture and fix it, or draw the
character with animspec-character. When the trace is `--lineart`, each stroke keeps one width and is drawn with
`taper: [0.06, 0.1]`.

## Scenes built with another skill

`node scripts/story.mjs done story.json 3 scene-3.mp4` attaches a finished scene (a character rig, a pixel scene). With
`--fixes 1,2` it's a new version that closes those feedback notes; earlier versions are kept (`scene-3-v1.mp4`, …).

## Feedback, sized

`node scripts/story.mjs feedback story.json 2 "the lantern should glow warmer" --size small`

| Size | Means | Then |
|---|---|---|
| `small` | a setting: timing, colour, position, wording | edit and re-render that scene |
| `medium` | an asset: redraw a character, swap a prop or a set | rebuild it, re-render every scene that uses it |
| `large` | something the tools can't do yet | record a capability gap (an issue); offer the closest thing that works now |

## The film

```bash
node scripts/story.mjs film story.json film.mp4 --transition fade --cuts 3:wipeleft --audio final.wav
```

The first scene sets the frame size. Transitions: `fade`, `fadeblack`, `dissolve`, wipes, slides, `circleopen`,
`circleclose`, `radial`, `hblur` (never to white: a full-frame jump to white is a flash). `--audio` lays a finished
sound file under the picture (narration and a bed from animspec-audio, made to the film's length: `film` prints
`seconds`); the picture decides the length and the loudness is measured. The film is kept only if it passes the flash
check.

## Rights

Original ideas only: no existing characters, franchises, logos, or "in the style of" a named artist. `new` runs a
light name check; your own look at the idea and at every picture is the real gate.
