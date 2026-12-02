# Music

## Suno (through the connector)

Suno makes songs with vocals, beats and instrumentals to a prompt. With the connector and the user's account:

- **Free (reads)**: search the library, retrieve a clip, download audio the user owns, audio analysis (tempo, sections),
  lyric alignment. The music-video skill's `suno-timing.mjs` turns analysis and alignment into `timing.json`.
- **Costs credits**: creating a song, extending, covers, stems, mashups. **Ask every time**, naming what it will make and
  that it spends credits; quote the yes in `direction.md`. If the user generates it themselves, take the file they hand you.
- Record the clip id in `source.id`. Rights: the user's account terms; say so in `rights`.
- A Suno bed for narration: ask for an instrumental, a steady tempo, and a known length; duck it under the voice.

## Licensed libraries (human-made)

Pull the track at production time, save the licence proof next to it (licensing.md), and re-read the terms that day:
they change. Summary as of 2026-12, from the user's own notes; the track page is the authority.

| Library | Terms in short | Best for |
|---|---|---|
| YouTube Audio Library | cleared for monetised YouTube; some tracks CC-BY (credit, marked) | any YouTube-bound piece |
| Pixabay Music | Content License: commercial use, no attribution; some tracks are Content ID-registered anyway, keep the page as proof | beds for any platform |
| Uppbeat (free tier) | limited downloads a month; paste the per-download credit code into the description | variety on no budget |
| Epidemic Sound | subscription; channels safelisted; published videos stay covered after cancelling | regular publishing, music and SFX in one |
| Artlist | subscription; published projects stay licensed | film-style work |
| Incompetech | CC-BY: credit required | atmospheric beds, documentary feel |
| Musopen | public-domain compositions; check each recording's licence | classical beds and stings |

## The chip synth (built in, local, no licence)

```bash
node $S/scripts/chip.mjs bed music/bed.wav --bpm 100 --bars 4 --mood calm --key D    # moods: calm, bright, tense
```

A triangle bass, a square arpeggio, a noise hat and a kick, exactly `bars x 4` beats long so it lines up with a beat-timed
picture and loops. It is a fallback and a retro texture, not a composed score: for anything that must move people, use
Suno or a library track.

## Mixing music

- Beds sit at -8 to -12 dB gain under speech, with `duck: true`; music-only pieces leave gain near 0 and let `finish` set loudness.
- End on a phrase: trim to a bar line, or fade over the last beat or two (`fadeOut`).
- A song carries its own structure: cut the picture to its sections (the music-video skill), not the song to the picture.
