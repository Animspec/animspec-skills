# Creative direction

Changing an idea costs a sentence; changing a finished video costs the whole job. No sections are
built and no video is rendered, drafts included, until the user has answered.

## 1. Listen to what the song is

From the lyrics, sections and energy, write: who is speaking, what they want, **where the song turns**, the
images the words already supply, and what the last line leaves behind. Quote timings. Say which lyrics the
aligner flagged. Ask at most four questions: what it means to them, references they love, **what to avoid**,
and anything sensitive (real names, deaths, religion, violence).

For an instrumental, identify the change in sound that carries the turn. Avoid inventing a lyric or speaker.
If the artist wants to explore how the work feels, read [Atelier collaboration](atelier.md) here. Fold its
question into the existing conversation. Preserve decisions already made.

## 2. Three directions that differ in kind

Not one idea in three colours. Take each from a different family:

| Family | Carries the meaning by | animspec can draw it with |
|---|---|---|
| Object or place | one thing that changes | `image` with your art, `led`, `dither`, `gridhorizon` |
| Words | type, scale, rhythm, silence | `type-reveal`, `quote-card`, `chapter-card`, `text` |
| Artist-led study | an artist’s material or a visual rule changing at the song’s turn | [animspec-atelier](atelier.md), original drawings or verified computed geometry |
| Abstract space | shape, light, depth | `tunnel`, `plasma`, `mesh3d` ([3d.md](3d.md)), `rings`, `emitter` |
| Data or machine | a system watching or failing | `barcode`, `scan`, `crosshair`, `noise`, `graph` |
| Drawn pixels | anything you can draw at 64 × 36, animated | `grid` patterns ([pixel-art.md](pixel-art.md)) |
| Characters | someone who acts | `stickman`, `sprite`, `rig`, or your own in pixels |

**Character styles.** Characters come from the animspec-character skill as packs: **cartoon eras** (1930s rubber
hose, 1950s mid-century, 1990s Saturday morning, 2010s modern flat), rigged to move on the beat and sing, with a
draw-on and a card. You can also draw 16-bit art here (`scripts/art.mjs`,
`scripts/stage.mjs`, [pixel-art.md](pixel-art.md)) or show your own stills with `image` ([images.md](images.md)).
A cartoon moves by its loop plus cuts, poses and camera moves, not full animation: say so in the direction's
weakness. Anime-style stills and shallow moves are drawn with the pen and one head model in the animspec-character
skill (front, three-quarter and profile before any turned head). They are not a cartoon era: no rulebook, no rig.
Era conventions are fair game; particular characters and shows are not.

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
