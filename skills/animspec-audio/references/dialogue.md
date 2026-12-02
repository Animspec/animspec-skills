# Dialogue: two or more voices in conversation

For podcasts, interviews, debates, a Q&A explainer, an audio drama, a language lesson (a speaker and a learner),
a tutorial with a student's questions, a news desk, a trailer with two characters, or any video where characters
talk to each other. The flow:

```bash
node $S/scripts/dialogue.mjs plan script.txt audio-plan.json         # one voice cue per line, in order
python providers/kokoro_say.py --plan audio-plan.json                 # or any provider: fill each cue's file
node $S/scripts/dialogue.mjs layout audio-plan.json                   # time the turns from the real audio; match levels
node $S/scripts/dialogue.mjs captions audio-plan.json captions.vtt     # speaker-labelled captions (or .srt)
node $S/scripts/audio.mjs check audio-plan.json && node $S/scripts/audio.mjs mix audio-plan.json mix.wav
node $S/scripts/audio.mjs finish mix.wav final.wav --lufs -16 --tp -1.5   # -16 for a podcast feed, -14 for video
```

## The script

```text
title: Shadows of the fourth axis
speaker ocula: kokoro af_bella 1.0 pan -0.3 name "Ocula"
speaker pell:  kokoro am_echo 0.92 pan 0.3 name "Pell"
music bed: music/bed.wav gain -16 fade 2 synth
---
OCULA: Pell. Have you ever looked at a shadow and thought, that is not the whole thing?
PELL: Every morning. Usually it's my shell.
PELL (over): Mm-hm.
OCULA (quick): So what casts a cube?
(pause 0.8)
PELL (slow): ...Is this a trick question?
```

- `speaker <id>: <provider> <voice> [speed] [pan -1..1] [name "Shown name"]`. Any provider: a speaker can be a recording
  (`recording -`) whose files you supply, so a human host can talk with a synthetic guest.
- `music intro|bed|outro: <file> [gain dB] [fade s] [provider]`: `bed` loops under everything and ducks under speech;
  `intro` plays before the first line; `outro` after the last.
- Directions: `(over)` starts 0.4 s before the previous line's speech ends (a back-channel or an interruption); `(quick)`
  a 0.1 s gap; `(slow)` 0.8 s; `(pause N)` on its own line adds N seconds of silence. Otherwise a change of speaker
  waits about 0.3 s (people answer each other in roughly a fifth to a third of a second) and the same speaker
  going on waits 0.12 s; a small seeded variation keeps it from sounding like a metronome.

## What `layout` does

- Reads where speech starts and ends in each file (TTS adds silence at both ends) and places the speech, not the file.
- Matches every line to the same loudness (-20 LUFS before the final finish), so one voice isn't louder than the other.
- Pans each speaker a little (`pan` 0.2 to 0.35 reads as two people across a table; more is tiring on headphones).
- Sets the plan's duration from the last line, plus a tail, and loops the bed.
- Writes `dialogue.json`: every line's speaker, start, end, text and word timings. Use it to animate whoever is
  talking (a bob on each word, a mouth from visemes, a name tab that lights), for captions, and for show notes.

## Writing for two voices

- Give each voice a job: one asks and one knows, one is excited and one is dry. Contrast carries a dialogue.
- Short lines, and interrupt sometimes. Real conversation has back-channels ("right", "mm-hm") and finished thoughts.
- One idea per exchange; let the listener catch up with a pause after a big one.
- Name each other early, so listeners learn who is who by ear.
- Original voices only. A dialogue "with" a real, named person is not something to synthesise.
