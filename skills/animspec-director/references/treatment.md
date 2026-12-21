# The treatment, the production file and the one check

Music video work starts from a director's treatment: what the piece means, how it should feel, the visual direction
and references, tied to sections of the song. Animation pre-production runs concept, then design, then storyboard
and animatic, before any production. `treatment.md` puts those steps in one file the user approves, and
`production.json` hands them to the skills that build it.

## treatment.md

```markdown
# Treatment: Ember Road

runtime: 60

## Questions

- What does the song or story mean to you?
- How should it feel?
- What references do you love?
- What should it never be?

## The user's answer

> It's about leaving home and finding your people. Warm, a bit wistful, like an old RPG. I love 16-bit maps.
> Never grim.

## Directions

### A. Lantern quest
groups: performers, places, the song made visible
skills: animspec-pixel-sprite, animspec-music-video
A pixel traveller crosses a map while the chorus lights the sky.

### B. Paper road
groups: comic language, words, performers
skills: animspec-comic
A motion comic, one page per verse.

### C. Star chart
groups: abstract space, the song made visible, atmosphere
skills: animspec-music-video
The song as constellations that join up on the beat.

## The user's pick

> A, with the constellations from C in the chorus.

## Concept

A traveller leaves a village at dusk and follows a lantern.

## Director's statement

Every section passes the lantern on.

## Visual direction

motif: a paper lantern
colour: #e8a33d

## Sections

| section | from | to | moment | skill | method |
|---|---|---|---|---|---|
| intro | 0 | 20 | piano intro, the village at dusk | animspec-pixel-sprite | pixel |
| chorus | 20 | 0:45 | "we carry the light" | animspec-music-video | shot |
| outro | 45 | 60 | the lantern goes out | animspec-pixel-sprite | pixel |
```

## What `treatment check` requires

- **The user's answer**: their own words as `>` quotes, answering the four questions. Ask before proposing.
- **Three directions** under `## Directions` (`### A. …`), each with `groups:` naming the groups it draws on:
  performers, places, abstract space, the song made visible, words, comic language, atmosphere, camera. Between
  them, at least three different groups; no two directions with the same set. `skills:` is optional but checked
  against the installed skills.
- **The user's pick**: their own words choosing a direction and approving the plan.
- **Concept**, **Director's statement** and **Visual direction**, the last with `motif:` and `colour:` lines.
- **Sections**: a table of `section | from | to | moment | skill | method`. Ids are lowercase with hyphens; times
  are seconds or m:ss; sections run end to end; each names an `animspec-*` skill (installed, when `check` can see
  the skills) and a storyboard method (character, pixel, stickman, diagram, trace, comic, slide, chart, card, shot,
  title). With `runtime:`, the last section ends within 10% of it.
- Nothing names an existing character, studio or game.

## The storyboard's section column

The production has one storyboard. It is the usual table with a seventh column naming each shot's section:

```markdown
| # | length | what we see | who | sound / line | method | section |
|---|---|---|---|---|---|---|
| 1 | 12s | the village at dusk | - | piano | pixel | intro |
| 2 | 8s | the traveller lifts the lantern | Wren | piano | pixel | intro |
```

Every shot names a section in the treatment, and each section's shots add up to its length (within 10%, or 2 s).
A storyboard that names anyone needs the bible in the production.

## production.json

```json
{
 "format": "animspec-production/1",
 "treatment": "treatment.md",
 "treatmentSha256": "…",
 "storyboard": "storyboard.md",
 "bible": "bible.md",
 "motif": "a paper lantern",
 "colour": "#e8a33d",
 "runtime": 60,
 "sections": [
  { "id": "intro", "from": 0, "to": 20, "moment": "piano intro, the village at dusk", "skill": "animspec-pixel-sprite", "method": "pixel", "project": "intro/project.json" }
 ]
}
```

`handoff` writes it; don't edit it by hand. Paths are relative to the file.

## The one check

`director.mjs check production.json`, and every section's final render, run the same check:

1. the treatment passes `treatment check`, and is byte-identical to the one handed off (its sha256), with the same
   sections;
2. the bible, if the production has one, passes `bible check`;
3. the storyboard passes `board check` against the bible, every shot names a section, and each section's shots
   fill it;
4. the project's `section` is in the production.

A section's manifest records `productionSha256`, `treatmentSha256` (also as `directionSha256`), `storyboardSha256`,
`bibleSha256` and `section`. Every section of one production carries the same digests. Drafts skip the check.

## Which skills take a section

Any skill whose final render goes through the kit's gate: music-video projects (`render.mjs`), game-trailer configs
(`trailer.mjs`), comics (`comic.mjs`, header lines `production:` and `section:`), collage documentaries and story
films. A pixel-sprite scene passes `--production production.json --section intro` to `scene.mjs`, which runs the
check before drawing and prints the digests with its result. animspec-character makes the cast's packs, which the building skills place.
