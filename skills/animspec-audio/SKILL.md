---
name: animspec-audio
description: "Direct pronunciation and plan, source, mix and finish the sound for a video or a podcast: voice (narration, two-voice dialogue and podcasts, characters), music (songs, beds, scores) and sound effects, as one cue sheet timed to the picture. Provider-neutral: the caller chooses where each sound comes from (Suno through its connector, Kokoro or another TTS run locally, a human recording, a licensed library, or the built-in chip synth), and the skill checks rights, mixes with music ducked under voice, finishes loudness to a platform target, re-measures the delivered file, writes the credits and gives word timings for captions and lip sync. Use when a video needs narration, a voice cast, a music bed, sound effects, a soundtrack for an animspec render, loudness normalisation, or an attribution list."
license: Apache-2.0
compatibility: "Requires Node.js 22+, ffmpeg and ffprobe on macOS or Linux. Providers are the caller's: Kokoro needs the caller's own Python with kokoro installed; Suno needs its connector and the user's account."
metadata:
  author: tosin2013
  version: "0.1"
---

# animspec audio

Sound for a video, in three layers (**voice, music, sound effects**) on one cue sheet, timed to the picture. It has
**defaults it holds to**: speech is Kokoro unless the user records it or a provider at least as natural is available,
and music is always the user's decision, asked for and never assumed. It tells you what each cue needs, checks what
comes back, and finishes it. Set up a project like the other skills: `npm init -y`, `npm install animspec@1.1.0 @napi-rs/canvas@1.0.11`, then
`cp -R "$S/scripts" ./scripts` (Node finds packages from the script's own folder, so the scripts must sit beside
`node_modules`) and `node scripts/doctor.mjs`. Commands below run from the project folder.

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Automatic pronunciation review.** For every new or revised synthetic voice plan, run
  `node scripts/review-speech.mjs audio-plan.json` before generating any clips. [Check dictionary readings and grammar](references/pronunciation.md)
  against the full dialogue. Match each hint to the supplied sense. For missing entries consult a reliable public
  reference or confirmed creator notes, supply `--references readings.json` throughout and retain the evidence report.
  Keep private dialogue out of web lookups. Never guess a reading or citation. Save a revision-bound
  reply, inspect it and apply with `node scripts/review-speech.mjs audio-plan.json --apply reply.json --write`.
  Leave uncertain readings unchanged and report questions. Preview `node scripts/audio.mjs speech audio-plan.json`,
  audition affected voices and check captions. Preserve original recordings.
- **Voice: Kokoro.** Narration and dialogue are voiced with Kokoro (animspec-audio: `providers/kokoro_say.py`), unless
  the user records it, or you have a voice provider that sounds at least as natural as Kokoro (name it and say why).
  A system voice (macOS `say`, espeak, Windows SAPI, a browser's speech synthesis) **never goes into a final**: it
  is for a timing draft only, and the draft is labelled as one. If Kokoro isn't installed, offer to set it up
  (animspec-audio `references/voice.md`, about five minutes, free and local) before anything else, and ask.
- **Music: ask, every time.** Before you build, ask the user about music and wait for the answer: their own track, a
  generated one (Suno, only with their yes to spend credits), a licensed library track, the chip-synth bed (retro
  pieces), or none. Never add music, or leave it out, without asking. Quote the answer in `direction.md`.

## What this skill does not do

- It does not install a provider behind the user's back. It recommends Kokoro for speech and offers to set it up; Suno, a
  TTS service or a library account are the caller's.
- It never spends credits or money on its own: **any generation that costs the user (Suno song creation, stems, paid
  TTS, a library purchase) needs the user's explicit yes in this conversation**, every time.
- No cloned or imitated real voices, and no songs "in the style of" a named living artist's voice. Original voices only.
- No mastering beyond loudness and peak: no EQ, no stem separation, no restoration.
- Listening is the user's: the checks catch levels, rights and timing, not taste. Say what you could not hear.

## Workflow

### 0. Inventory

Ask for, or find: the picture (an MP4, or a render's duration, fps and BPM), where it will be published (sets the
loudness target, [references/finishing.md](references/finishing.md)), **which providers the caller has** (the Suno
connector? Kokoro in a Python env? a library account? recordings?), and who holds the rights to each. Then pick the
route with the fallback order:

| Available | Voice | Music | Effects |
|---|---|---|---|
| Suno + Kokoro (normal) | Kokoro for speech; Suno when it must sing | Suno for songs, sung hooks, custom beds | library or chip synth |
| No Suno | Kokoro for all speech, multi-voice if needed | a licensed library bed, or the chip synth for 8/16-bit pieces | library or chip synth |
| Nothing generative | set up Kokoro first (free, local); else a human recording, or no narration | library | library or chip synth |

Only the voice has no library substitute. A system voice (macOS `say`, espeak) is not on this table: it
times a draft, never a final. Whatever the row, **ask the user about music** before you plan it. The chip synth (`chip.mjs`) is always there for retro pieces.

### 1. Plan: write `audio-plan.json`

One cue per sound, placed in seconds (`at`) or beats (`beat`, with the plan's `bpm`). Speakers are declared once
with their provider and voice, so a scene can switch voices per line. The format is in
[references/plan.md](references/plan.md). For story pieces, **plan the audio first** and cut the picture to it:
voice, placed pauses and the music as one designed track. Silence is a cue too: leave it on purpose.

```bash
node scripts/audio.mjs todo audio-plan.json     # what each cue still needs, grouped by provider
```

Show the user the cue list and the provider per layer, and **stop for their answer** before generating anything
that costs them. Quote it in `direction.md` under `## The user's answer`.

### 2. Fill the cues: one provider at a time

- **Voice**: [references/voice.md](references/voice.md). Kokoro: `python providers/kokoro_say.py --plan audio-plan.json`
  with the caller's Python fills every Kokoro cue and saves each line's word timings.
- **Music**: [references/music.md](references/music.md). Suno through the connector, a library track (save the
  licence proof), or `chip.mjs bed`. For a **looping bed** (lofi, ambient, idle screens): `loop.mjs cut` picks the
  whole-bar section that loops best and crossfades the seam; `audio.mjs finish` it; `loop.mjs seam audio --bpm B` checks
  it; `loop.mjs extend` repeats picture and sound to any length (see the pixel-sprite loops reference).
- **Dialogue** (podcasts, interviews, two characters talking): [references/dialogue.md](references/dialogue.md). Write a
  speaker-tagged script; `dialogue.mjs plan` turns it into cues, and after voicing, `dialogue.mjs layout` times the turns
  from the real audio (natural gaps, pauses, interruptions), matches levels, pans the speakers and writes `dialogue.json`
  (who speaks when, word by word) for captions and for animating the speakers.
- **Effects**: [references/sfx.md](references/sfx.md). Freesound (CC0 first), Pixabay, or `chip.mjs sfx <preset>`.

### 3. Check, mix, finish, deliver

```bash
node scripts/audio.mjs check  audio-plan.json                 # every cue has a file and its rights paperwork
node scripts/audio.mjs mix    audio-plan.json mix.wav         # placed, music ducked under voice, cut to the picture's length
node scripts/audio.mjs finish mix.wav final.wav --tp -1.5     # two-pass loudness to -14 LUFS; -1.5 dBTP leaves room for AAC
node scripts/audio.mjs mux    picture.mp4 final.wav out.mp4   # the delivered file is re-measured; exit 1 if off target
node scripts/audio.mjs credits audio-plan.json credits.md     # attribution lines for the description, every source listed
node scripts/audio.mjs words  audio-plan.json timing.json     # word timings for captions and visemes (lip sync)
```

The animspec render scripts take the result directly: `scene.mjs --audio final.wav` (pixel scenes), and the
music-video and documentary skills' `timing.json` + `track.mjs` read `words` for captions and mouth shapes.

### 4. Deliver, honestly

Hand over `out.mp4`, `final.wav`, `credits.md`, the licence folder, `mix.mix.json` (every input's digest) and the
measured loudness of the delivered file. Say which provider made each layer, what was estimated (word timings without
a TTS sidecar are estimated), and that nobody has listened to it but the user.

## Rules

- **The caller picks providers; the user approves spending.** Reading a Suno library or analysis is free; creating,
  extending or separating is not.
- **Rights travel with the file.** A library track's licence proof sits in the project next to it
  ([references/licensing.md](references/licensing.md)); CC-BY needs its credit line; `check` fails without them.
- **Measure the delivered file**, not the WAV: encoding moves true peak.
- **Original voices only.** Kokoro's stock voices are fine; cloning a real person's voice is not.
- Never put the user's songs, voices or client material into a repository.

## Scripts

`audio.mjs` (plan, check, mix, finish, measure, mux, credits, words), `dialogue.mjs` (script, layout, captions) `chip.mjs` (a deterministic chip synth for
retro effects and beds) and `loop.mjs` (seamless loops: cut, seam check, extend) come from the kit, synced into `scripts/`. `providers/kokoro_say.py` runs under the
caller's Python. `examples/shadow-match-plan.json` is a finished plan: two Kokoro voices, a chip bed and chip effects
scored to a 16-beat puzzle animation; `examples/two-voices.txt` is a two-character dialogue script.

## Required before delivering a final video

Review the **last encode**, including any mux, crop or join. Use its current `.review.json` and sheets from
`render.mjs`, or run `node scripts/review.mjs final.mp4 plan.json`. Give the plan expected width, height, fps,
frame count (`frames`), audio presence (boolean) and zero-based `events` for cuts and key actions. For staged
motion include the actual sampled anchors and rules from `staging.mjs`. Never invent missing observations.

- Stop on failed checks. Inspect the sheet, scrub either side of events and watch the cut at speed. Check the
  brief, continuity, silhouette, motion, depth, lighting, contact and legibility at full and phone size.
  Listen for sync, clipped words, levels and unintended silence. Check captions and framing after any crop.
- Fix and rerun on changed bytes. Report the video hash, what you inspected, frame-specific findings and
  unresolved limits. An automated pass leaves visual review pending. If you cannot check the result, label
  it unreviewed and hand it off as a draft. This step adds no new user approval.
