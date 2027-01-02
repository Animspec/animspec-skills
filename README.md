# animspec skills

**Make a video you can revise, one cue at a time.**

These [Agent Skills](https://agentskills.io/specification) help a creator and an AI agent turn a song,
story or explanation into an editable [AnimSpec](https://github.com/Animspec/animspec) project.
Keep the timing, assets and approvals alongside the render so the next editor can see how it was made.

## Install the plugin

`animspec-skills` provides all 19 skills from one [skills/](skills/) directory.
Try asking “Use AnimSpec Director to plan a 15-second scene outside a coffee shop.”
See the [Video Director guide](https://animspec.github.io/video-director/) for worked examples.

### Cursor

[Install locally](https://cursor.com/docs/plugins#test-plugins-locally) by cloning the repository
under Cursor’s local plugins folder. Local imports must be enabled by your workspace.

```sh
git clone https://github.com/Animspec/animspec-skills.git ~/.cursor/plugins/local/animspec-skills
```

Reload the window and check **Customize → Skills** for `animspec-director`.

### Grok Bot

Open [Connect apps](https://docs.grok.com/grok-bot/skills-routines-and-automations) and search for
`animspec-skills`. If the package is listed, install it and ask the Bot for a skill by name.
While the listing is unavailable, give the Bot access to a checkout on its computer and ask it to
read `skills/animspec-director/SKILL.md` and follow the referenced files. This requires file access.

### Claude Code

Run these commands in [Claude Code](https://code.claude.com/docs/en/plugins/install).

```text
/plugin marketplace add Animspec/animspec-skills
/plugin install animspec-skills@animspec
/reload-plugins
```

Try `/animspec-skills:animspec-director` with your brief.

### Codex

Use a recent [Codex CLI](https://developers.openai.com/plugins/build/plugins) with plugin support.

```sh
codex plugin marketplace add Animspec/animspec-skills
codex plugin add animspec-skills@animspec
```

Start a new session and ask Codex to use `animspec-director`. These commands use the repository
marketplace directly. Public directory publication is a separate review.

### Google Antigravity

Install from the repository with the [Antigravity CLI](https://antigravity.google/docs/plugins/).

```sh
agy plugin install https://github.com/Animspec/animspec-skills
agy plugin list --json
```

Check that `animspec-skills` is enabled with all 19 skills. To test a checkout before publishing,
run `agy plugin validate --strict .` and `agy plugin install .` from the repository root.
Antigravity discovers `skills/` automatically. Marketplace listing is separate.

### Other agents and local rendering

Any agent that reads `SKILL.md` folders can use [skills/](skills/) directly. Point it at that
directory or copy a complete skill folder, including its scripts and references.

Plugin discovery supplies the instructions. To run the renderers locally, use Node.js 22.12+
and put FFmpeg and ffprobe on your PATH. Run `npm ci` at the root of a writable checkout,
then `node skills/animspec-director/scripts/doctor.mjs` to check the setup. For a standalone
skill, follow the dependency instructions in its `SKILL.md`.

## Start with the brief

- **A track or conversation.** Start with Music Video for beat-synced visuals or Podcast for a speaker-led cut.
- **A question or dataset.** Use Data Story when a chart carries the claim, Documentary for a sourced
  narrative, and Lesson, Math or Slides for a teaching sequence, simulation or deck.
- **A moving artwork or print.** Use [Atelier](skills/animspec-atelier/) to explore an artist’s question through comparative studies, critique and exhibition planning.
- **An original world.** Use Comic for panels, Pixel Sprite for sprites and sets, or Game Trailer for a
  retro preview. Use [World](skills/animspec-world/) for illustrated characters, cinematic pixel shorts, named routes and Forge package imports.
  [@animspec/forge](https://github.com/Animspec/Forge) is optional. Pixel Sprite keeps its native drawing and playback workflow.
  Add Character for acting or Trace for a draw-on. Build layered sets with Background. Use Staging to check how characters
  interact with props and sets. Audio can support any of these.
- **A production across formats.** Use Director to coordinate sections around one treatment and storyboard.
  A single specialist can handle a focused request on its own.

For example, ask for a sequence of three signals, then move only the last signal half a second later.
Our [cue edit test](test/cue-edit.test.mjs) renders six seconds at 24 fps and compares the raw pixels.
A repeat render matches all 144 frames. Moving one six-frame cue changes only its old and new positions,
leaving 132 frames identical in this example. Run it after installation with
`node --test test/cue-edit.test.mjs`. Effects that span shots may have wider consequences.

## Skills and shared tools

| Path | What |
|---|---|
| `packages/kit/src` | the shared kit: timing, signal tracks, rendering, flash screening, look stills, 16-bit art (shading, palettes, lettering, tiling, stages), pixel sprites and tile maps, scenes, audio plans and mixing, a chip synth |
| `skills/*/scripts/quick.mjs` | quick mode (#109): a one-line brief becomes a labelled, flash-checked QUICK DRAFT MP4 in minutes for music-video, documentary, slides and podcast; finals keep every gate |
| `skills/animspec-editor` | Shot replacements, pacing review and synchronized cutdowns. Try the [OTIO guide](https://animspec.github.io/otio/) or [The Last-Minute Revision](https://animspec.github.io/otio/#revision) in Kdenlive. |
| `skills/animspec-director` | a production across skills: a treatment that asks before proposing, a generated map of the whole kit, three directions, sections cast to skills with one motif and colour, and one `production.json` handoff with one preproduction check |
| `skills/animspec-music-video` | long and short music videos |
| `skills/animspec-documentary` | documentaries with sourced claims, narrated by one voice or several (a host and a guest, two presenters) |
| `skills/animspec-background` | [Layered sets](skills/animspec-background/SKILL.md) with camera parallax, vector masks, group opacity, blending, locks and editable weather. Compare [Porchlight Coffee](skills/animspec-background/references/cafe.md) with [Alba’s autumn walk](skills/animspec-background/references/autumn.md) |
| `skills/animspec-staging` | [Stage characters with sets and props](skills/animspec-staging/SKILL.md), test contact and continuity, and rehearse a seven-second office scene |
| `skills/animspec-character` | reusable characters: a **rig file** by default for talking and acting characters (a vector character animspec draws and moves itself: poses, talking from the voice, blinking, sway); a **custom Pen rig** for an era's drawn look or a draw-on (a drawing in a cartoon era with named controls, keyed moves on the beat, talking or singing mouths, and walks that travel with planted feet); **characters from named parts** (`body.mjs`: a manga or pop face on a body that walks, waves, points, turns to profile and talks to Kokoro word timings, alone or as a cast); and **manga or anime close-ups** drawn with the Pen from one head model (turnaround checked, blinks, glances, tilts, mouth shapes) |
| `skills/animspec-pixel-sprite` | original pixel-art characters and any 16-bit screen (puzzle, platformer, shmup, Mode 7 racing, RPG...): SNES-era palettes, a hi-res-to-quantize pipeline, beat-timed loops, tile maps, a scene renderer; mixes with vector character packs |
| `skills/animspec-world` | reusable game locations, portable maps, Forge manifests and a three-frame route rehearsal. Ask Director with `node packages/kit/src/director.mjs route "A fantasy courier crosses several villages"` |
| `skills/animspec-podcast` | a conversation as video: speakers lit and pulsing as they talk, spectrum bars, speaker-labelled captions, chapters, and vertical clips of the best moments; from a voiced script or a recorded episode with a transcript |
| `skills/animspec-trace` | a picture (yours, AI-made for you, or openly licensed) traced into a pen drawing that draws itself on and comes alive on bones from its own shape, with hard limits (it copies the picture, flaws included); and the story loop: an idea built into a film scene by scene |
| `skills/animspec-game-trailer` | trailers and attract modes for original retro games in a Game Boy, Genesis, SNES or DOS look: logo, gameplay, cards, versus, PRESS START, cut on the beat to a chip track |
| `skills/animspec-atelier` | artist-led motion and still studies, data portraits, critique, installation notes and exhibition review |
| `skills/animspec-data-story` | a dataset and a claim as a narrated chart video: bar, line and pie charts and big numbers, every number sourced on screen, honest axes enforced |
| `skills/animspec-lesson` | lessons as a teacher-and-learner conversation: two voices, step-by-step diagrams, quizzes with a thinking pause and a reveal, vocabulary cards |
| `skills/animspec-math` | math and science drawn exactly: n-dimensional cubes, plots, parametric curves, a simulated pendulum, sorting algorithms, equations |
| `skills/animspec-slides` | **presentations** (PowerPoint or Google Slides style): an outline becomes an MP4 that looks like a presented deck, plus an optional PDF of still pages. Title slides, bullets that build, bar, line and pie charts, code, stats, tables, timelines, diagrams, pictures and quotes; fades, wipes or irises; 16:9 or 9:16; narrated from speaker notes with burned-in captions |
| `skills/animspec-comic` | **comic books**: a comic script becomes comic pages (PNG, or one PDF) and a motion comic (MP4). Panels, speech, thought and shout balloons with tails to the speaker, captions, sound-effect lettering and halftone; the cast comes from an approved character bible, faces from named parts in manga or pop (front, three-quarter or profile), and balloons pop in as Kokoro speaks them |
| `skills/animspec-audio` | voice, music and sound effects as one cue sheet, with opinions: Kokoro for speech (never a robotic system voice in a final), and music always asked for (your track, Suno, a library, a built-in chip synth, or none): rights checks, mixing with ducking, loudness finishing re-measured on the delivered file, credits, word timings |

Working from a single painted PNG? The [Character field guide](https://animspec.github.io/character-guide/)
walks through bone placement and motion with the separate `@animspec/puppet` plugin.
[Compare five performances](https://animspec.github.io/character-guide/#gallery) before choosing a gesture for your storyboard.

To add a skill, follow the [contributor guide](docs/adding-a-skill.md).
Use the [evaluation prompts](evals/README.md) to check whether a fresh agent can find and follow it.

## Review a character before storyboarding

[Evaluate a new or changed performer](skills/animspec-character/references/cast-review.md) against a permitted
example. [The morning post](examples/character-quality) compares an original fox courier with Casting Call’s
Alba Spool on the same sidewalk. It includes a deliberately detached glove to test wrist contact.

## Review a final video

Every video workflow requires inspection of the final encode. The shared `render.mjs` runs automated checks
on final renders and writes a JSON report and frame sheets alongside the MP4. For other renderers and edits,
run `node scripts/review.mjs final.mp4 plan.json` from the project. A [review plan](skills/animspec-staging/references/api.md)
adds delivery expectations and optional physical constraints. Use it for staged actions. The checker sees
declared geometry and stream properties. Review the visible drawings, motion and sound yourself.

## Ideas, and building them

Skills we'd like but haven't built are open issues labelled
[`skill idea`](https://github.com/Animspec/animspec-skills/labels/skill%20idea) (a news desk, stickman stories,
ambient visualisers, stream overlays, localisation and more), and kit work every
skill would share is labelled [`shared kit`](https://github.com/Animspec/animspec-skills/labels/shared%20kit).

- **Want to build one?** Comment on its issue first so two people don't build the same thing, then follow
  [docs/adding-a-skill.md](docs/adding-a-skill.md). A first version that does one thing well beats a plan for ten.
- **Have an idea that isn't there?** Open a new issue with the "Skill idea" template. Ideas nobody has thought of
  are exactly what the list is for.
- Whatever you build: original characters, voices and music only; flash screening on every video; and a
  `direction.md` with the user's own words before a final render.

Each skill folder installs on its own, so its `scripts/` are copies of the kit made by `npm run sync`. Edit
the kit, then sync; `npm test` fails if a copy is stale.

Setup: `npm install`, Node 22+ and ffmpeg. Tests: `npm test`. Test song: `node examples/make-song.mjs song.wav`.
What changed in each release: [CHANGELOG.md](CHANGELOG.md).

Apache-2.0.
