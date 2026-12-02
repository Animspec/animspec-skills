# Suno timing

With the Suno connector and a song in the user's own library:

1. Find the clip with the user, and download its audio. Confirm the title before going on.
   Call the download tool **without** `confirm` first: it may cost a download credit, which needs the
   user's explicit yes. If it is refused, ask the user for the file; don't fetch it another way.
2. Call the audio analysis tool until `status` is `complete`; save the JSON as `analysis.json`.
3. For lyrics, call the lyrics alignment tool; save it as `alignment.json`.
4. Convert:

```bash
node scripts/suno-timing.mjs song.mp3 analysis.json timing.json alignment.json
```

Analysis and alignment reads are not charged. **Anything that spends credits (downloads, stems, new audio,
covers, extensions, images, video) needs the user's explicit yes, with the price, each time.**

The converter has been checked against real responses for two songs. Suno sends word pieces, line breaks
and hyphen chains, which it reassembles. It snaps section edges to the nearest beat, and warns about headings,
rushed words, uneven bars and possible half-speed counts: **show the user every warning**. Edges move to the bar start when it is within
two thirds of a beat, and a warning names any edge that splits a word. Suno labels sections by letter too; a lyric sheet with the user is the way to find the chorus. If it stops with `none of ... in ...`, the field names differ: report it, and don't
fill in the values by hand. `unavailable` or missing parts become warnings; fall back to
`analyze.mjs`. Words the aligner could not place are left out rather than guessed.
