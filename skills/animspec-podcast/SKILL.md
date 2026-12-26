---
name: animspec-podcast
description: "Turn a conversation into video: a podcast episode, interview, panel or any two-plus-voice discussion becomes an audiogram (the speakers on screen as portraits, badges or talking cartoon rigs, with whoever is talking lit, pulsing or moving their mouth, spectrum bars, speaker-labelled captions, chapters) and vertical clips of its best moments. Works from a scripted dialogue voiced with animspec-audio (Kokoro, recordings, any TTS) or from a recorded episode plus a transcript with speaker names (VTT voice tags or 'Name:' lines). Use when someone wants a podcast video, audiogram, video podcast, clips or shorts from an episode, or captions and chapters for a conversation."
license: Apache-2.0
compatibility: "Requires Node.js 22+, npm, ffmpeg and ffprobe on macOS or Linux. Voicing a script needs animspec-audio and the caller's provider (e.g. Kokoro)."
metadata:
  author: tosin2013
  version: "0.1"
  animspec: "1.1.0"
---

# animspec podcast

A conversation, on screen. Set up a project like the other skills: `npm init -y`, `npm install animspec@1.1.0 @napi-rs/canvas@1.0.11`, then
`cp -R "$S/scripts" ./scripts` (Node finds packages from the script's own folder, so the scripts must sit beside
`node_modules`) and `node scripts/doctor.mjs`. Commands below run from the project folder.


## What this skill does not do

- It does not transcribe or tell voices apart. A recorded episode needs a transcript with speaker names, made with
  whatever tool the user trusts; the skill reads it.
- It does not generate voices: that is animspec-audio, Kokoro by default. Original voices only; never a
  synthetic copy of a real person, and never words put in a real person's mouth.
- It does not decide what is worth clipping: `moments` suggests, the user picks.

## Sound: the house rules

These are opinions, not options. Follow them unless the user says otherwise.

- **Voice: Kokoro.** Narration and dialogue are voiced with Kokoro (animspec-audio: `providers/kokoro_say.py`), unless
  the user records it, or you have a voice provider that sounds at least as natural as Kokoro (name it and say why).
  A system voice (macOS `say`, espeak, Windows SAPI, a browser's speech synthesis) **never goes into a final**: it
  is for a timing draft only, and the draft is labelled as one. If Kokoro isn't installed, offer to set it up
  (animspec-audio `references/voice.md`, about five minutes, free and local) before anything else, and ask.
- **Music: ask, every time.** Before you build, ask the user about music and wait for the answer: their own track, a
  generated one (Suno, only with their yes to spend credits), a licensed library track, the chip-synth bed (retro
  pieces), or none. Never add music, or leave it out, without asking. Quote the answer in `direction.md`.

## Before a standalone final

Drafts can be used to review timing and artwork before final approval. For a section linked to a Director
production, use its shared preproduction check and keep this skill's other final checks.

1. For a story or a board naming characters, record the whole cast in `bible.md` (who, silhouette, colour,
   style, voice and never). Get the user's approval and run `node scripts/preprod.mjs bible check bible.md`.
2. Write one row per shot in `storyboard.md`. Use the approved cast names where applicable.
3. Render a draft, then run `node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png`.
4. Show the sheet and storyboard. Record the user's actual approval. If shots change, show the revised work.
5. Run `node scripts/preprod.mjs board check storyboard.md`, adding `--bible bible.md` for a cast.
   Fix reported errors and repeat the check. Set `"storyboard"` and any required `"bible"` in the project.
   Continue to the skill's final checks only after approval and validation.

For file formats or a failed check, read [the preproduction example](references/preproduction.md).

## Quick mode: a first look in minutes (drafts only)

When the user wants to see something quickly, turn their one-line brief into a **quick draft** without asking anything:

```bash
node scripts/quick.mjs podcast "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick
```

It reads the length, format and any mascot from the brief, writes `direction.default.md` (a default the kit picked, which
quotes nobody), voices a short two-speaker exchange with Kokoro (af_heart and am_michael), with no music, builds the project with this skill's own builders and renders `draft.mp4` as a draft through
`render.mjs`, so the flash check always runs. Every frame carries a **QUICK DRAFT** label, `contact-sheet.png` is written
beside it, and the manifest says `"quick": true` and `"draft": true`. Then offer the normal path: **"Here's a quick
draft; want to direct it properly?"**

A quick draft is never a final. The project gets no `direction`, `storyboard` or `bible`, so a final render is refused
until `direction.md` quotes the user's own words and the storyboard (and bible, when someone appears) is approved, exactly
as below. Options: `--format 16:9|9:16`, `--seconds N`, `--music chip|none`, `--mascot auto|yes|no`, `--voice af_heart`,
`--kokoro <python>` (or `KOKORO_PYTHON`). Speech is Kokoro only; if Kokoro isn't installed, quick mode stops rather than
use a system voice. The draft's narration only frames the brief: it states no facts, so a documentary final still needs a
sourced script. Other music (a user track, Suno, a library) waits for the normal path and its rights check.


**Write the director plan first (better output).** The kit has no language model, so you, the agent running this skill,
write a quick director plan from the one-line brief before rendering. It is the director's one plan in short form: pick the
skill, length and format, then write a topic-specific beat list with on-screen text and a narration script that says real,
correct, simple things about the topic (check facts against a source you trust and list the sources in the plan).

```bash
node scripts/quick.mjs plan new "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" plan.json --skill podcast
# fill plan.json: title, concept, statement, beats (kind title/point/end, screen, say, speaker, pose), directions A/B/C, sources
node scripts/quick.mjs plan check plan.json
node scripts/quick.mjs podcast "A 15-second 9:16 clip explaining what a JSON spec is, with an original mascot" quick --quick --plan plan.json
```

With `--plan`, quick mode builds the draft from your beats instead of the canned template; without it, the template is the
fallback and only frames the brief. Podcast plans have exactly two speakers; each may name a rig ("pip", "moss" or a path to a rig file), and the speakers are drawn as rig-file characters unless you pass `--badges`.
Beside the draft it writes `plan.json`, `treatment.draft.md` (the plan as a director treatment: four questions left
unanswered for the user, the three directions, and a sections table from the real beat spans) and `storyboard.draft.md`
(one row per beat with its time span). If the user says "direct it properly", start the director treatment from
`treatment.draft.md` and `plan.json` instead of from scratch, ask the four questions, and follow the normal path.

## Workflow

### 0. Inventory

Which kind of episode? **Scripted** (a dialogue to be voiced) or **recorded** (audio plus a transcript)? Who speaks,
and does each have a portrait (a character pack still, a pixel sprite, a logo) or should the skill draw a badge
with their initials? Where will it be published (16:9 episode, 9:16 clips, both)? Who holds the rights to the audio?

### 1. The conversation: `dialogue.json`

- **Scripted**: write the script (animspec-audio `references/dialogue.md`: speakers, `(over)`, `(pause)`, and
  `# Chapter` lines for chapters), voice it, lay it out:
  ```bash
  node $A/scripts/dialogue.mjs plan episode.txt audio-plan.json
  python $A/providers/kokoro_say.py --plan audio-plan.json     # or recordings / any TTS
  node $A/scripts/dialogue.mjs layout audio-plan.json          # -> dialogue.json
  node $A/scripts/audio.mjs mix audio-plan.json mix.wav && node $A/scripts/audio.mjs finish mix.wav episode.wav --tp -1.5
  ```
- **Recorded**: `node scripts/podcast.mjs import transcript.vtt dialogue.json --audio episode.wav`. VTT voice tags
  (`<v Dana>`) or `Dana: ...` cues name the speakers; consecutive cues by one speaker merge into one line. Finish the
  audio's loudness with animspec-audio `finish` if it isn't already.

### 2. Direction: stop for the user

Show the speakers, their portraits or badges, the title and show name, and the formats. Quote the answer in
`direction.md` under `## The user's answer`; the render refuses without it.

### 3. Build and render

```bash
node scripts/podcast.mjs build dialogue.json episode.wav ep --title "Episode title" --show "Show name" \
     --portrait dana=dana.png --rig lee=packs/lee            # optional: a portrait, a rig, or (neither) a badge with initials
node scripts/render.mjs ep/project.json ep/episode.mp4 --draft   # look, then render without --draft
```

**Speakers don't have to be pictures.** `--rig zib=packs/zib` makes a speaker a cartoon rig from animspec-character
(any era: the 1950s presenter, 1990s Saturday-morning aliens, a rubber-hose kettle). While they talk, their talk move
plays and their mouth layer snaps open with the voice; while they listen, they hold still with the mouth shut. A pack
holding a rig file (animspec-character's default for talking characters) works the same way: animspec draws it in
the talk pose with its mouth on the voice while it speaks, and idle with the mouth shut while it listens. Rigs
stand on a floor line by their drawn feet, with a name plate that lights for the speaker. Build the rig at `--bpm 60`.
Mix freely: one host as a rig, the guest as a photo or a badge. `--page bg.png` replaces the drawn backdrop with your
own set (a studio, a spaceship, the era's page).

The episode is cut into clips at every change of speaker (`speakerSpans`): the speaking portrait is full strength,
slightly larger, and pulses with the voice (`drive: "level"`); the others dim. Spectrum bars run along the bottom and
captions follow the words (`--names` prefixes the speaker's name). Long episodes are split into specs of 60 clips.
`ep/` also gets `captions.srt`, `captions.vtt` and `chapters.txt` (timestamps for the description).

### Skits: characters acting the scene

For a sketch rather than a conversation (objects coming alive, a cartoon scene), stage the cast with a timeline:
`node scripts/skit.mjs build timeline.json` then `render.mjs project.json skit.mp4`. Beats enter, exit, act, flip,
swap sets and show props; talking is automatic. See [references/skits.md](references/skits.md) and
`examples/kitchen-timeline.json`.

### 4. Clips

```bash
node scripts/podcast.mjs moments dialogue.json --min 20 --max 45     # whole exchanges, ranked; never starts on an "mm-hm"
node scripts/podcast.mjs build dialogue.json episode.wav clip1 --format 9:16 --from 312.4 --to 351.0 --title "..."
```

A clip cuts the audio, shifts the lines and lays the screen out vertically: speakers on top, big captions in the lower
third. Recompose, don't crop: that is what `--format 9:16` does. Hand the user the list and let them choose.

### 5. Deliver

The MP4s (each passed the flash screening, or it isn't kept), captions, chapters, credits from animspec-audio, the
measured loudness of the delivered file (`audio.mjs measure`), and what nobody has checked by ear.

## Scripts

`podcast.mjs` (import, moments, build) and `skit.mjs` (staged skits) with the kit's `dialogue.mjs`, `track.mjs`, `render.mjs` and `check-flash.mjs`,
synced into `scripts/`. `examples/episode.txt` is a short two-voice script with chapters; `examples/kitchen-skit.txt`
and `examples/kitchen-timeline.json` are a four-voice skit and its staging.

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
