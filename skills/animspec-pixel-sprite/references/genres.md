# 16-bit genres: what each screen is made of

The skill is not an RPG kit. Any SNES-style screen is a 256 x 224 `Stage` of flat palette colours, drawn by your own
`frame(f, beat)` and rendered by `scripts/scene.mjs`. Use this list to pick a genre, then build its screen from the
parts named here. The examples (Mote, the field, the jelly) show **technique**, not the look to copy
([originality.md](originality.md)).

All of these are categories, not games: invent the rules, the world and the characters. Never recreate a real game's
levels, characters, logo, music or exact layout.

| Genre | The screen | What moves on the beat | Kit parts |
|---|---|---|---|
| **Puzzle: falling blocks / match** | a well or grid in the middle, next piece and score panels at the side, a character or portrait in a corner | a drop or a rotation per beat; a clear (row flash in palette, small) on the downbeat | `panel`, `rect`, `text` (digits included), `fx.sparks`, a sprite for the reactor |
| **Puzzle: logic / object** (rotate, fold, slide, match a shape) | one large object in a framed view, a target or goal panel, a move counter | one move per beat (quarter-turns read best); the solve on a bar line | `line` for wireframes, `panel`, `fx.ring`/`twinkle` for the solve |
| **Platformer (side view)** | 2 to 4 parallax layers (sky, far, near, play field), a hero 16 to 32 px tall, a HUD strip | the walk cycle, jumps landing on beats, coins or rings ticking | layered `Stage`s with `draw(layer, -camX * speed, y, { wrap: "x" })`, `view`, sprite loops |
| **Run-and-gun / shoot 'em up** | a horizontal or vertical scroll, a ship or runner, enemy waves, bullets as 2 x 2 to 4 x 4 blocks | shots on 8ths, waves on bars; keep explosions small ([safety.md](safety.md)) | `draw` with wrap, `fx.sparks`, `ring` |
| **Top-down adventure / action RPG** | a tile map 16 x 16, a camera window, a hero 16 x 24, an inventory bar | the walk, a sword or staff swing with a hit on the beat | `buildMap`, `view`, sprite loops, `fx.hitSwap` |
| **Turn-based RPG** | a field screen, then a battle screen: enemies on a backdrop, a party menu window at the bottom | menu cursor moves, attacks and damage numbers on beats | `panel`, `text`, sprites, `fx` |
| **Racing / flying (Mode 7)** | a perspective floor below a horizon, a sky band, the vehicle sprite in the lower middle | turns and boosts; a lap counter | `mode7(dst, map, { x, y, angle, height, horizon, far })`; worked example `examples/mode7-race.mjs`. Keep the floor flat-toned (no big checkers) and haze the distance with `far`, or it fails the flash check |
| **Tactics / strategy** | a grid map (often isometric-looking), unit sprites, a terrain and unit info panel | one unit move per beat, a cursor that steps | `buildMap`, `panel`, sprites |
| **Rhythm / music** | lanes or a stage, notes arriving on the beat, a performer sprite, a combo counter | everything: notes land exactly on beats ([loops-and-timing.md](loops-and-timing.md)) | `rect`, `text`, sprite loops |
| **Sports / arcade** | a court or pitch (Mode 7 or flat), small players, a scoreboard window | passes and shots on beats | `mode7` or a flat map, `panel` |
| **Adventure / visual novel** | a painted scene (drawn tiles or `drawHi` art quantized), a portrait, a text window | text typed one letter a frame, the portrait's mouth or blink | `panel`, `text`, a 64 px portrait sprite |
| **Title screen / attract mode** | a logo (your own, drawn in pixels), a backdrop, "PRESS START" blinking at ~1 Hz | the logo arriving on a downbeat, a slow scroll | `text`, `draw` layers, `mode7` for a spinning floor |

Not covered here: head-to-head fighting games (out of scope for this skill).

**Puzzles on a symmetric shape.** A cube, a tesseract or any regular polytope looks the same after a quarter-turn in any
plane: its outline "matches" after every move. Mark a part (a lit cell, a coloured face, one gem vertex) and make the
goal about where that part lands.

## Choosing

1. **What does the music want?** Steady and busy: platformer, shmup, rhythm. Calm or thoughtful: puzzle, adventure, RPG
   field. Big build: Mode 7 racing or a title screen.
2. **What is the one thing that moves?** Pick the genre whose core action can land on the beat: a rotation, a jump, a
   shot, a step.
3. **What does the viewer need to read?** HUD numbers and short labels only: 5 x 7 capitals and digits, at most two lines
   in a text window, nothing smaller than the font.

## Screen rules that hold for every genre

- 256 x 224, eight background palettes of 15 colours plus eight for sprites. A scene's background usually needs one or two.
- HUD and windows use one UI palette: ink, a frame colour, a lit edge, a fill, text in cream with an ink shadow.
- Sprites: 16 to 64 px a side, their own palette (each up to 15 colours), drawn as their own modules.
- Motion in whole pixels. A camera, a layer offset and a sprite position are rounded before drawing.
- One idea on screen at a time; the HUD frames it, it doesn't compete.
- Flash safety applies to every genre: explosions, line clears and hit flashes are the usual failures.
