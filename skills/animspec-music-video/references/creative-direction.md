# Creative direction

Changing an idea costs a sentence; changing a finished video costs the whole job. No sections are
built and no video is rendered, drafts included, until the user has answered.

## 1. Listen to what the song is

From the lyrics, sections and energy, write: who is speaking, what they want, **where the song turns**, the
images the words already supply, and what the last line leaves behind. Quote timings. Say which lyrics the
aligner flagged. Ask at most four questions: what it means to them, references they love, **what to avoid**,
and anything sensitive (real names, deaths, religion, violence).

## 2. Three directions that differ in kind

Not one idea in three colours. Take each from a different family:

| Family | Carries the meaning by | animspec can draw it with |
|---|---|---|
| Object or place | one thing that changes | `image` with your art, `led`, `dither`, `gridhorizon` |
| Words | type, scale, rhythm, silence | `type-reveal`, `quote-card`, `chapter-card`, `text` |
| Abstract space | shape, light, depth | `tunnel`, `plasma`, `mesh3d`, `rings`, `emitter` |
| Data or machine | a system watching or failing | `barcode`, `scan`, `crosshair`, `noise`, `graph` |
| Drawn pixels | anything you can draw at 64 × 36, animated | `grid` patterns ([pixel-art.md](pixel-art.md)) |
| Characters | someone who acts | `stickman`, `sprite`, `rig`, or your own in pixels |

**Anime and other character styles.** animspec draws characters in two ways: 16-bit pixel art from formulas
(`scripts/art.mjs`, `scripts/stage.mjs`, [pixel-art.md](pixel-art.md)), or your own still drawings shown with
`image` ([images.md](images.md)). Either way, motion is cuts, poses, camera moves and beat pulses, so it reads as a
motion comic or a 16-bit game, not as hand-drawn animation: say so in the direction's weakness. Anime's shared
conventions are fair game (large eyes, cel bands, speed lines, glowing circles); a particular show's signatures are
not (Fullmetal Alchemist's ground-drawn transmutation circles, Evangelion's hexagon barriers, any named character).

Use at most one character direction, and none if the user doesn't want figures. Don't reach for the stick
figure because it is easy. For each: a title, one sentence, the motif, the palette, the turn, the last image,
the opening of the short, and **its honest weakness**. Never copy a living artist's style or a real person's
likeness; a style prompt naming an artist is not permission.

## 3. Stills

Write `looks.json` with three stills each:

```json
{ "width": 1280, "height": 720, "seed": 7, "assetsDir": "art",
  "directions": [ { "name": "A. Title: one line", "stills": [
    { "label": "0:00 opening", "frame": 40, "level": 0.6, "text": "optional caption", "spec": { "layers": [] } } ] } ] }
```

Pick the short's window now (rules in [short-form.md](short-form.md)): each direction names its opening. Draw them: the opening, the
turn, the last image. They use a stand-in signal and show the look only. Look at the sheet yourself: if a direction
is ugly or unreadable, fix or replace it before showing it. Give the user the full path.

## 4. Ask, then record

Recommend one and say why. Then stop. If the user approved in advance ("whichever you recommend"), quote those
words; never write an answer they didn't give. If the user changes it, redraw the stills. Write `direction.md`:

```
# Title
Idea, motif, palette, turn, last image, short opening, what to avoid.
## The attention map
## The user's answer
> their words, exactly
```

Quote only what the user actually said about this direction. Silence, a general "go ahead" from earlier, or another
agent's approval is not an answer. If the direction changes later, ask again and replace the quote.
