# Voice

Speech is the one layer with no library substitute. Pick the provider by what the line must do.

| Need | Provider |
|---|---|
| Narration, explainer, presenter | Kokoro (local, free, many voices), or another TTS the caller uses |
| Dialogue, interview, a cast | Kokoro with several `speakers` in the plan, one voice each |
| A temp track to time a cut | Kokoro: draft it now, replace it later with the same cue ids |
| Singing, rap, a sung hook | Suno (music.md): TTS cannot sing |
| A real person's performance | a recording the user supplies (`provider: "recording"`) |
| Anything in a final | **not** a system voice (macOS `say`, espeak, SAPI): they sound robotic; a timing draft only |

Kokoro is the default. Use another TTS only when it sounds at least as natural as Kokoro, and say which and why.

## Review the reading

Use [pronunciation rules](pronunciation.md) before voicing a plan. Preview a single cue with `node scripts/audio.mjs speech audio-plan.json intro`. Use the plan route for maps. Direct `--text` input is literal.

## Kokoro (Kokoro-82M, local)

The caller provides the Python. A setup that works (macOS shown; Linux uses `apt install espeak-ng`):

```bash
uv venv -p 3.11 ~/kokoro-env && uv pip install -p ~/kokoro-env/bin/python kokoro soundfile   # Python 3.10 to 3.12
brew install espeak-ng          # the espeak-ng wheel kokoro pulls in has a broken data path on macOS; the script prefers this one
~/kokoro-env/bin/python providers/kokoro_say.py --voice af_heart --text "Hello." --out hello.wav
```

The first run downloads the model (about 330 MB) and a small English language model; later runs work offline
(`HF_HUB_OFFLINE=1`). Then fill every Kokoro cue in a plan:

```bash
~/kokoro-env/bin/python providers/kokoro_say.py --plan audio-plan.json [--only intro,outro]
```

Each line is written to its cue's `file` (24 kHz mono) with `<file>.words.json`: every word's start and end, which
`audio.mjs words` shifts to the cue's start for captions and visemes.

- **Voices**: names like `af_heart`, `af_bella`, `af_nicole`, `af_sarah`, `am_michael`, `am_onyx`, `am_liam`, `am_adam`,
  `am_echo` (a = American English, b = British, f/m). Voices are labelled by language and gender only; describe a
  character by role and manner, and let the user pick by ear.
- **Speed** 0.85 to 1.15 per speaker or per cue. Commas and full stops are the pacing tools; a line per cue keeps
  pauses where you place them, not where the model breathes.
- **Multi-voice**: one speaker per character in `speakers`; each voice cue names its speaker. Nothing else changes.
- Kokoro speaks; it does not sing, whisper on cue or perform a beat.

## Other TTS and recordings

Any engine works: write the WAV to the cue's `file` and set the speaker's provider to `tts` (say which engine in
`detail`). Without a words sidecar, `audio.mjs words` estimates timings from syllables over the audible span and
marks them estimated. A recording (`provider: "recording"`) needs the performer's consent for this use, noted in
`rights`.

## Placing lines

- Speech over music: set `duck: true` on the bed; the mix lowers it under every voice cue.
- Leave 0.2 to 0.4 s before a line that answers a picture event, so the eye lands first.
- Captions: `audio.mjs words` gives `{t0, t1, text}` for each word, the same shape the video skills' `timing.json` uses.
