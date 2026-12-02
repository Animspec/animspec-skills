# Sound effects

| Source | Terms in short | Use |
|---|---|---|
| Freesound.org | per-sound Creative Commons: filter **CC0** for no obligations; CC-BY needs a credit | ambience, whooshes, UI sounds, room tone |
| Pixabay Sound Effects | Content License, no attribution | effects without per-item licence checks |
| YouTube Audio Library (effects) | same terms as its music | YouTube pieces |
| Epidemic Sound effects | with the subscription | one-subscription shops |
| `chip.mjs sfx` (built in) | made locally, no licence | 8/16-bit pieces: blips, turns, coins, hits |

Save each downloaded effect's page or licence as its proof, the same as music (licensing.md). Record the sound's id
(`source.id`) so it can be found again.

## The chip presets

```bash
node $S/scripts/chip.mjs list
node $S/scripts/chip.mjs sfx match sfx/match.wav [--pitch 4]
```

`blip select turn wrong match sparkle step hit land coin door whoosh`. `--pitch` shifts in semitones: vary repeated
events (four turns at 0, -3, 0, +4) so they don't sound copy-pasted.

## Placing effects

- **On the event's frame**, not near it: use `beat` for beat-timed pictures. A hit drawn on beat 11 sounds on beat 11.
- One effect per visible event; skip what the eye doesn't see. Three things at once is mud.
- Effects sit -2 to -8 dB; the most important moment (the solve, the hit) is the loudest effect in the piece.
- Small and dry beats big and boomy under speech; save the big one for the ending.
