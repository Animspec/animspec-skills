# Characters from named parts: face and body

`body.mjs` builds a whole character from plain words, a face on a body, and moves it with animspec's own stickman
motion. It walks, waves, points, jumps and bows exactly as the stick figure does, and it talks and blinks with the face
builder's timing. It needs animspec 1.0.0 or later (the exported `stickPose` and `stickBones`).

It's the quick road: no drawing module, no era rulebook, no pack. Use it when a production needs a presenter, a
narrator or a small cast that talks and gestures, in the manga or pop style the face builder already draws. For a
cartoon in one of the eras, with its own look and moves on beats, build a drawing module and a rig instead
([drawing.md](drawing.md), [animation.md](animation.md)).

## A character

```text
face: round, bob hair, large eyes, happy, blush; body: chibi, jacket, skirt, boots, top #c0392b, inner #ffffff
```

- **The face**: the face builder's words ([the comic skill's faces.md](../../animspec-comic/references/faces.md)): a
  shape, hair, eyes, an expression, extras, and colours for skin, hair and eyes.
- **The body**:

  | Part | Choices |
  |---|---|
  | build | `standard` (4 heads tall), `chibi` (2.5 heads tall) |
  | top | `tshirt`, `longsleeve`, `jacket`, `dress` |
  | bottom | `trousers`, `shorts`, `skirt` (a dress covers it) |
  | shoes | `sneakers`, `boots` |
  | walk | `steady` (default), `bouncy`, `heavy`, `brisk`: how far the body rises and dips, the forward lean, the arm swing and the stride |
  | colours | `top`, `bottom`, `shoes`, `skin`, `inner` (the shirt under a jacket), each `#rrggbb` |

  Synonyms are understood: `t-shirt`, `jeans`, `pants`, `trainers`. In pop the colours are drawn as given. Manga is
  black and white, so each colour becomes a grey of the same lightness, which keeps two characters apart.
  Keep the top and bottom apart in colour, or the upper and lower body blend into one shape: if you choose only a
  top and the default bottom is close to it, the bottom becomes navy (or cream under a dark blue top); if you choose
  both and they're close, a note says so.

```bash
node scripts/body.mjs parts                                              # parts and actions
node scripts/body.mjs draw "<character>" kiri.png --action wave --style pop
node scripts/body.mjs sheet sheet.png --style manga                     # four samples in six poses
```

## Acting: a timeline, a voice, expressions

```bash
node scripts/body.mjs act "<character>" "0:walk>0.45, 2.3:idle, 3.7:wave, 4.5:point@0.9,0.35, 5.8:idle" kiri.mp4 \
  --words voice.wav.words.json --audio voice.wav --expressions "0:happy, 4.5:surprised" --style pop --from 0.08
```

- **The timeline** is `seconds:action` entries. The actions are the stickman's, except `spin`:
  `idle, walk, run, jump, punch, kick, hit, fall, ko, wave, dance, point, present, reach, look, bow`.
  - `walk>0.45` (or `run>…`) goes to that fraction of the frame width by the next entry, facing the way it goes.
    **The feet don't skate**: the foot on the ground stays put and the body moves over it; the step rate (0.5–2 times
    normal) is chosen so it arrives by the next entry, stopping with its feet together. Arriving early, it stands.
  - While travelling the character turns to the side it goes, head and all (three-quarter, then profile): the hips
    and shoulders close up and the legs show their full stride. It turns back to face the viewer when it stops.
  - `point@0.9,0.35` aims at that spot in the frame. So do `present`, `reach` and `look`.
  - `--from` is where the character starts, as a fraction of the width (0.3 by default).
- **Changes keep their momentum.** The new action starts at once and the difference from the old pose fades over
  0.3–0.7 s (longer for bigger moves), starting at the old motion's speed (inertialization), so there is no dead
  stop at the start of a change.
- **Actions make faces.** While `wave`, `dance` or `present` plays the face is happy; `punch` and `kick` are angry;
  `jump`, `fall`, `hit` and `look` are surprised. An expression change written during the action wins, so you can
  always say otherwise.
- **The voice** is Kokoro by default (animspec-audio's `kokoro_say.py` writes the `.words.json` beside the WAV). The
  mouth follows the words; the eyes blink on a seeded rhythm; `--expressions` changes the face at the times given.
- **The output** is an MP4 that is kept under its name only if it passes the flash check. Each face state is drawn
  once and reused, so a 6 s clip at 1280x720 renders in about 2 s.

Look at the clip as a strip of stills before showing it (`ffmpeg -i kiri.mp4 -vf "fps=2,scale=480:-1,tile=4x3"
-frames:v 1 strip.png`). Check:
- the feet stay on the ground line while standing;
- a waving hand is beside the head, not over the face;
- the character arrives where the timeline says before the next action starts.

## Several characters: a scene file

```json
{ "style": "pop", "size": "1280x720", "fps": 24, "audio": "scene.wav", "duration": 11.6,
  "cast": [
    { "character": "face: oval, bob hair, ...; body: standard, jacket, skirt, boots", "from": 0.05,
      "timeline": "0:walk>0.35, 2.4:idle, 3.7:wave", "words": "kiri.wav.words.json", "expressions": "0:happy" },
    { "character": "face: square, spiky hair, ...; body: standard, tshirt, trousers", "from": 1.08,
      "timeline": "0:idle, 4:walk>0.7, 6.4:wave", "words": "ren-shifted.words.json" } ] }
```

```bash
node scripts/body.mjs scene scene.json scene.mp4 [--style manga]
```

- Each character has its own timeline, voice timings and expressions; later ones are drawn in front. `from` above 1
  or below 0 starts a character off screen, to walk in.
- The voices share one audio track: mix the lines into one WAV at their start times (ffmpeg `adelay` + `amix`) and
  shift each line's `.words.json` times by the same amount. Give each character its own Kokoro voice.
- `duration` may run past the audio; the end is silent. Paths are relative to the scene file.

## What makes it feel alive

All of it is worked out from the timeline alone, so any frame renders on its own and the same every time (no
physics stepping; the springs are solved in closed form, `motion-math.mjs`).

- **Wind-up and overshoot.** Before `point`, `wave`, `punch`, `kick`, `present`, `reach` and `bow` the body moves a
  little the other way (15% of the change, at most 12°); as the move arrives the arms and lean pass the new pose a
  little (10%) and come back. The stickman's jump already crouches first.
- **Follow-through.** When a character sets off or stops, a skirt or dress hem and the head are left behind, then
  spring past and settle. While walking they bob along a little late.
- **Weight.** The walk dips as the legs spread and rises as they pass; the walk style scales it. Standing
  characters breathe and slowly shift their weight, seeded per character so two characters don't sway together.
- **Squash and stretch.** The torso squashes in a crouch and stretches while moving fast through the air, keeping
  its area. Bodies jump to 30% of the stickman's height, so a jump stays in the frame.

## How it's drawn

- **Front view, with a three-quarter cheat.** The stickman's poses are side-on, so the forward swing is shown in
  part. A level or raised arm shows all of it, so pointing reads sideways. A hanging arm shows about a tenth, so a
  walking arm stays at the side. Legs show 55%. A raised arm that would fold over the face swings out to the
  character's own side instead.
- **Draw order follows the pose.** An arm swung behind the body plane goes under the torso; otherwise it goes over.
  The head goes over the torso, and the arms in front go last.
  Turned side-on (walking), both arms hang from the middle of the shoulder: the far arm behind the body, the near arm
  over it.
- **Shape, line and shade.** Arms and legs taper from shoulder to wrist and hip to ankle, with a crease at the elbow and
  knee and a mitt hand with a thumb. Outlines are heavy and inner details (lapels, neckline, cuffs, creases) about half
  as heavy. The torso has a shadow side away from the light (wider as it turns), the chin shades the neck, a top's hem
  shades the skirt or trousers, and a skirt shades the top of the legs. Turned, the far arm and leg are a little darker,
  so the overlaps read as depth.
- **Relaxed arms.** An arm hanging at the side angles about 7° out from the shoulder and bends back in at the elbow, a
  gentle S that clears the hips. Every arm keeps a slight bend. The sleeve's top flows into the shoulder of the top,
  with no seam line across it.
- **Proportions come from the build.** The skeleton is the stickman's, scaled about the feet, so a jump rises in
  proportion. Each limb then gets the build's own lengths.
- **A lean bends towards the viewer.** The stickman bows side-on; from the front most of a lean shortens the torso
  and only part of it tips the body (more while turned to travel), so a bow doesn't read as falling over. Falls and
  `ko` keep their full sideways turn.
- **Walking and running legs are stepped, not swung.** The stickman's walk reads on a stick figure but makes clothed
  feet skate, so for travel the feet follow a step cycle (`GAIT`: stride, lift, time on the ground) and the knees
  are solved from hip and foot. Everything above the hips is still the stickman's.

## Limits, said plainly

- **Turning, not a side-on spin.** Walking and running turn the whole character to the side it goes: the body narrows,
  the clothes' opening moves to the front, and the head turns to profile (the face builder's yaw, in 15° steps through
  three-quarter). It turns back to face the viewer when it stops. `spin` is still refused: it needs a back view.
- **No `sit` yet.** The stickman has no sitting action. It would be an animspec change to the stickman, with its
  reference frames.
- **Big moves can be quick.** A blend can still move an arm quickly in a big change (walk straight to a raised wave).
  Put an `idle` between them for a calmer change.
- **Loops:** `fall` plays once, `ko` lies still, and `wave` repeats in full every 5 s (see animspec's user guide,
  "Pose your own figures").
- **Hands are simple mitts and feet simple shoes.** No fingers, no props in hand yet.
