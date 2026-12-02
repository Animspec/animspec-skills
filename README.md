# animspec skills

[Agent Skills](https://agentskills.io/specification) for [animspec](https://github.com/tosin2013/animspec), and the
kit they share.

| Path | What |
|---|---|
| `packages/kit/src` | the shared kit: timing, signal tracks, rendering, flash screening, look stills, 16-bit art (shading, palettes, lettering, tiling, stages), pixel sprites and tile maps, scenes, audio plans and mixing, a chip synth |
| `skills/animspec-music-video` | long and short music videos |
| `skills/animspec-documentary` | narrated documentaries with sourced claims |
| `skills/animspec-character` | reusable characters as asset packs: cartoon-era characters drawn with the pen, rigged to move on the beat and talk or sing |
| `skills/animspec-pixel-sprite` | original pixel-art characters and any 16-bit screen (puzzle, platformer, shmup, Mode 7 racing, RPG...): SNES-era palettes, a hi-res-to-quantize pipeline, beat-timed loops, tile maps, a scene renderer; mixes with vector character packs |
| `skills/animspec-audio` | voice, music and sound effects as one cue sheet, provider-neutral (Suno, Kokoro, recordings, libraries, a built-in chip synth): rights checks, mixing with ducking, loudness finishing re-measured on the delivered file, credits, word timings |

To add one, see [docs/adding-a-skill.md](docs/adding-a-skill.md).

Each skill folder installs on its own, so its `scripts/` are copies of the kit made by `npm run sync`. Edit
the kit, then sync; `npm test` fails if a copy is stale.

Setup: `npm install`, Node 22+ and ffmpeg. Tests: `npm test`. Test song: `node examples/make-song.mjs song.wav`.

Apache-2.0.
