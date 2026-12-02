# timing.json

| Field | Meaning |
|---|---|
| `source` | `local`, `suno` or `manual` |
| `audioSha256` | the exact song file; the scripts refuse a different one |
| `duration` | seconds |
| `bpm` | absent when unknown |
| `beats[]` | `t` seconds, in order; `bar` = position in the bar (1 = bar start) when known; `confidence` 0–1 (local analysis only) |
| `sections[]` | `start`, `end`, `label`, `energy` 0–1; they tile the whole song |
| `words[]` | `t0`, `t1`, `text`; absent when unknown |
| `warnings[]` | show every one to the user |

Local analysis finds beats, tempo and approximate section edges. It can be an octave
off (87 for 174), struggles with rubato, swing, tempo changes and sparse music, never
finds bars, and labels sections A, B, C by similarity. On one real 121 BPM mix, 99.8% of its beats
were within 50 ms of Suno's, but several of its section edges were 10–20 s off. **Trust its beats after a listen;
get the sections from the user.**

Stretches with no audible beat have none listed: don't fill them in. Treat `confidence` (local only) below 0.3 as doubtful and
check it by ear. If nobody can listen, leave the labels as A, B, C: calling one "chorus" would be a guess.

Correcting by hand: rename a section's `label`, move an edge (keep `end` equal to the
next `start`), or delete false beats. To mark bars, ask the user which beat is "one",
then set `bar` to 1, 2, 3, 4 in turn. No timed lyrics? The user can supply `words`, one
entry per word or per line. Rerun `track.mjs` afterwards.

What `track.mjs` makes from it: 64 spectrum bands, `amplitude`, `energy`, `beat` (a pulse that decays after each
beat), the current lyric line in `labels`, and, when there are `words`, a `viseme` per frame (0 between words, a
vowel shape while a word is sung). Bind to `viseme` to open a character's mouth on the words.
