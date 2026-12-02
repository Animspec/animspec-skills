# Skits: characters acting a scene

A podcast puts speakers side by side. A **skit** stages them: they enter, dance, turn round, fall over, and the lights
change, all timed to a voiced dialogue. You describe the staging in `timeline.json`; `skit.mjs` turns it into clips.

## The pieces

1. **The script and voices**: a speaker-tagged script (animspec-audio `references/dialogue.md`), voiced and laid out into
   `dialogue.json` and a mixed `final.wav` (animspec-audio: `dialogue.mjs plan`, voice it, `dialogue.mjs layout`, `audio.mjs
   mix` and `finish`). `examples/kitchen-skit.txt` is a four-voice example.
2. **The cast**: one pack per character from animspec-character, each with a `talk` move (and its `talk-s` mouth part),
   plus any moves the skit uses (`dance`, `pop`, `shiver`, `walk`...). Build them at the skit's BPM.
3. **The set and props**: PNG backgrounds (one per lighting state) and prop images.
4. **The timeline**: `examples/kitchen-timeline.json` stages "The Kitchen After Dark".

```bash
node $S/scripts/skit.mjs build timeline.json        # timing, track, specs/skit-N.json, project.json
node $S/scripts/render.mjs project.json skit.mp4 --draft    # look, then without --draft
```

## Beats

Each beat happens `at` a time: seconds, a line id (`"l003"`), a line number (`"line 3"`), the end of a line (`"l003 end"`),
or any of those plus an offset (`"l003+0.5"`). A beat can do several things at once:

| Field | Does |
|---|---|
| `set: "night"` | swaps the background (`sets` names the PNGs) |
| `act: {"toast": "pop"}`, `for: 0.4` | plays a move until `for` ends or the next act; `{"all": "dance"}` for everyone; `"idle"` stops |
| `enter: {"pinch": "left"}`, `exit`, `move: {"whistle": 0.6}`, `over: 0.8`, `with: "walk"` | travel, in steps 10 times a second (cartoon "on threes"); someone whose first travel is an `enter` is off stage until then |
| `flip: {"pinch": "y"}` | `"x"` turns round, `"y"` stands it on its head (its head on the floor), `"xy"`, `"none"` |
| `face: {"toast": "pinch"}` | turns to face someone; needs `"faces": "left"` or `"right"` on the cast entry |
| `show: ["spill"]`, `hide` | props |
| `title: "THE END"`, `for: 3` | a typed title; `captions: false` hides captions until a beat turns them back on |

**Talking is automatic.** Around each of a character's own lines it plays its `talk` move (or keeps the move it is
acting), and if the pack has a `<move>-s` part, a mouth layer opens with the voice. Everyone else holds the first frame
of their idle move. A line by someone not in the cast (the human off screen) still gets captions.

## Sizing and the floor

Every character stands with its **drawn** feet on `ground` and is sized by its **drawn** height (`drawn`, head to feet,
as a fraction of the frame), measured from the pixels. Packs padded differently still come out the same size; give a
cast entry its own `drawn` for a deliberately bigger or smaller character. Upside down (`flip: "y"`), the head rests
on the floor instead.

## Cast extras

- `idle`, `talk`, `walk`: which moves to use for standing, talking and travelling (defaults: `talk`, `talk`, `walk` if
  the pack has one, otherwise the idle).
- `attach: [{"part": "glove", "dx": 0.02, "dy": 0, "pack": "packs/gloves", "sync": true}]`: extra parts drawn with the
  character (same place, size, flip and frame), offset by `dx`/`dy` (fractions of the frame).

## What it does and doesn't do

- Clips are cut at every beat, line and travel step, merged when nothing changes, and split into specs of 60 (animspec
  allows 64 per spec). A move split across clips continues its sheet; it never restarts.
- Travel is stepped, not smooth: animspec image layers don't animate position inside a clip.
- It does not choose the staging for you. Write the beats from the script, render a draft, look, adjust.
