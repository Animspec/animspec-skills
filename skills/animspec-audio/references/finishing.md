# Finishing: loudness and peaks

| Destination | Integrated loudness | True peak |
|---|---|---|
| YouTube and most video platforms | -14 LUFS | -1 dBTP |
| Podcasts | -16 LUFS (stereo) | -1 dBTP |
| Broadcast (EBU R128) | -23 LUFS | -1 dBTP |

```bash
node $S/scripts/audio.mjs finish mix.wav final.wav --lufs -14 --tp -1.5
node $S/scripts/audio.mjs mux picture.mp4 final.wav out.mp4 --lufs -14 --tp -1
```

`finish` measures, then normalises with ffmpeg's two-pass `loudnorm` (linear), then measures what it wrote. `mux` copies
the picture, encodes AAC 192k and **measures the delivered file**: lossy encoding lifts true peak by a few tenths of a
dB. That is why the WAV is finished at -1.5 dBTP when the target is -1. If `mux` exits 1, finish lower and mux again.

`audio.mjs measure <file>` reads any file's loudness: use it on the final upload too.

Loudnorm needs about 3 seconds of audio to measure; shorter clips report unreliably.
