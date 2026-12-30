# The audio plan (`audio-plan.json`)

One file describes every sound in the piece. Providers fill it; `audio.mjs` checks, mixes and credits it.

```json
{
 "format": "animspec-audio/1",
 "title": "Shadow Match score",
 "duration": 9.6,                 "bpm": 100, "offset": 0, "fps": 30,
 "target": { "lufs": -14, "truePeak": -1 },
 "rights": "who holds the rights to use every source here, in one sentence",
 "speakers": {
  "narrator": { "provider": "kokoro", "voice": "af_heart" },
  "guest":    { "provider": "kokoro", "voice": "am_michael", "speed": 0.95 }
 },
 "cues": [
  { "id": "bed",   "layer": "music", "beat": 0, "file": "music/bed.wav", "gain": -9, "fadeOut": 1, "duck": true, "loop": false,
    "source": { "provider": "library", "detail": "track title", "licence": { "name": "Pixabay Content License", "url": "https://...", "proof": "licences/bed.pdf" } } },
  { "id": "intro", "layer": "voice", "at": 0.3, "speaker": "narrator", "text": "Turn it, to fit the shadow.", "file": "voice/intro.wav" },
  { "id": "turn1", "layer": "sfx",   "beat": 4, "file": "sfx/turn.wav", "gain": -4, "source": { "provider": "synth", "detail": "chip.mjs sfx turn" } }
 ]
}
```

| Field | Meaning |
|---|---|
| `duration` | seconds of the picture; the mix is cut to exactly this |
| `bpm`, `offset` | lets cues use `beat`; `offset` is the second beat 0 falls on (a song's first downbeat) |
| `rights` | required: one sentence on who may use every source. `check` fails without it |
| `pronunciation` | Optional [written-to-spoken phrase map](pronunciation.md) on the plan, speaker or voice cue |
| `cue.spoken` | Optional complete synthetic reading. Keep `cue.text` for captions. Omit the cue’s own map when using this field |
| `speakers.<name>` | `provider`, plus `voice` and `speed` for a TTS. Voice cues name a `speaker`; switch voices per line |
| `cue.layer` | `voice`, `music` or `sfx` |
| `cue.at` / `cue.beat` | start in seconds, or in beats |
| `cue.file` | relative to the plan; missing files are listed by `todo` and fail `check` |
| `cue.gain` | dB applied before mixing (voices near 0, beds around -8 to -12, effects -2 to -8) |
| `cue.fadeIn`, `fadeOut`, `trim`, `loop` | seconds; `loop` repeats a music file to the end of the picture |
| `cue.duck` | music only: side-chain compressed by the voice bus, so speech stays clear |
| `cue.text` | voice: the words (captions and word timings) |
| `cue.brief` | what a cue should sound like, for whoever makes it ("a soft rising chime, under half a second") |
| `cue.source.provider` | `suno`, `kokoro`, `tts`, `recording`, `library`, `synth` or `other` (voice cues may take it from their speaker) |
| `cue.source.id` | the provider's id for the item (a Suno clip id, a Freesound sound id) |
| `cue.source.licence` | `{ name, url, proof, credit }`: required for `library`; `proof` is a saved file in the project; `credit` for CC-BY |

Write cues in time order. Keep ids short: they appear in `todo`, `check`, the manifest and the credits.
