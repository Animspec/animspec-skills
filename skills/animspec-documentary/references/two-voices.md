# Two or more voices

A documentary can have a host and a guest, two hosts, or a narrator with a second voice for the people quoted. The
script, the sources and the shots work as before; only the voice step changes, and it uses **animspec-audio**
(`$A` below is that skill's folder).

## The script

Declare the voices before the first chapter, the same way as an animspec-audio dialogue script, and start a
paragraph with its speaker. Unmarked paragraphs belong to the first voice; quotes (`> "..." — Who`) go to a voice
called `quotes` if you declare one.

```markdown
title: The Cable
speaker fenwick: kokoro am_michael 1.0 pan -0.2 name "Fenwick"
speaker mabel: kokoro af_heart 1.0 pan 0.2 name "Mabel"

# Weeks at sea

FENWICK: Before the cable, news between Europe and America crossed the ocean by ship.[^w]

MABEL: Winter storms could hold it up for weeks.[^w]
```

`script.mjs check` reports how many sentences each voice has, and checks sources exactly as before. Any provider works
per voice: `recording` for a person who reads their own part (supply each line's file), `kokoro` or another TTS.

## The voice step

```bash
node scripts/script.mjs voices script.md dialogue.txt          # one line per sentence, chapter pauses, room for the title and sources card
node $A/scripts/dialogue.mjs plan dialogue.txt audio-plan.json # then set "rights" in the plan
python $A/providers/kokoro_say.py --plan audio-plan.json        # or record / any TTS: fill each cue's file
node $A/scripts/dialogue.mjs layout audio-plan.json            # times the turns from the real audio, matches levels
node $A/scripts/audio.mjs check audio-plan.json && node $A/scripts/audio.mjs mix audio-plan.json mix.wav
node $A/scripts/audio.mjs finish mix.wav voice.wav --tp -1.5
node scripts/script.mjs timing script.md audio-plan.json voice.wav timing.json
node scripts/track.mjs voice.wav timing.json track.asft
```

`timing.json` is the same shape as narrate's, with a `speaker` on every sentence, so captions, chapter cards and the
sources card work unchanged.

## Two presenters on screen

animspec has **one** `amplitude` (and one `viseme`) channel, so two mouths bound to it would both move. Instead, each
sentence's clip gives the **speaking** presenter their move and the `-s` mouth layer bound to `amplitude`, and the
other presenter a still frame of `talk` with a closed mouth (no `-s` layer). Clips already change at every sentence,
so this costs nothing. For dialogue with interruptions, `speakerSpans()` in the kit's `dialogue.mjs` gives the spans
to cut at (short back-channels don't take the floor).

Layout: one presenter at about `x: 0.13`, the other at `x: 0.87` with `flip: true` so they face the middle, and the
diagrams centred (`x: 0.5`, height about 0.7). A second presenter is a second rig: build it with animspec-character
from the same era as the first so they belong together.
