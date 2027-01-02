# Changelog

Each release names the animspec version every skill pins. Skills install one folder at a time, so each skill's
`scripts/` is a copy of the shared kit made by `npm run sync`.

## Unreleased: rig-file characters (animspec 1.1.0)

- **Audio** previews [pronunciation rules](skills/animspec-audio/references/pronunciation.md) by plan, speaker and cue. Kokoro reads the corrected phrases while captions keep the original wording. Recheck revised takes before mixing.

- **Director 0.3.0 and Editor 0.2.0** route shot replacements and desktop editor handoffs. [The Last-Minute Revision](skills/animspec-editor/references/revision.md) demonstrates a chart update with locked narration, score and timing.

### Added

- Music Video can consult Atelier for artist-led visuals and compare a gesture at the same musical cue. The guide also works in standalone installations.

- [Atelier](skills/animspec-atelier/) supports artist-led experiments, comparative studies and exhibition planning. Director includes it under abstract space and atmosphere.

- Director recommends classic, enhanced or cinematic production per section. World prepares illustrated sprite grids with named pins, pose holds, review sheets and Forge selection files. See the [performance guide](skills/animspec-world/references/performance.md).

- **World** plans reusable game locations and imports supported Agent Sprite Forge assets through the optional [Forge adapter](https://github.com/Animspec/Forge). Director can recommend a route per section, detect local availability and respect native-only requests. A three-frame preview follows a named road. Pixel Sprite keeps its native drawing workflow.

- **Layered backgrounds**. Build reusable sets with masks, parallax, locked groups and named variants. The office rehearsal compares night and rainy sunrise with the same action. The café studies check reflections, a passing train and Alba Spool’s walk through the same set on an autumn morning.

- A [skill evaluation set](evals/README.md) covers discovery, follow-up behavior and near misses.
  A [cue edit test](test/cue-edit.test.mjs) compares rendered pixels before and after a timing change.
- Clearer handoffs between Director and format specialists, plus a step-by-step draft review
  and validation sequence for six skills and the new skill template.
- **Cartoon staging and final review**. Rehearse contact, supports, joints, layer order and prop states
  with the office example. Final project renders check the encode and generate frame sheets. All video
  skills require viewing the result, including any later edits.

- **Quick mode follows the director plan**: the agent writes a quick director plan (`quick.mjs plan new`, `plan check`,
  then `--plan plan.json`) with topic-specific beats, narration and on-screen text; the draft is built from it, and the
  plan is kept as `plan.json`, `treatment.draft.md` and `storyboard.draft.md` for "direct it properly". Without a plan the
  template is the fallback. Bigger centred title and end cards, the mascot on screen from the first frame, and podcast
  speakers drawn as rig-file characters (Pip and Moss, or a rig file named in the plan; `--badges` for the old badges).
- **Quick mode** (#109): `quick.mjs <music-video|documentary|slides|podcast> "<one-line brief>" <out-dir> --quick` turns a
  one-line brief into a labelled QUICK DRAFT MP4 with no approval stops: a default direction (`direction.default.md`,
  which quotes nobody), the default Kokoro voice for speech, no music or the built-in chip-synth bed, and Pip, an original
  rig-file mascot (animspec 1.1.0, declared with `useRig`) when the brief asks for a mascot or character. It renders
  through `render.mjs` as a draft, so the flash check always runs, writes a contact sheet, and marks the manifest
  `"quick": true`. The project has no direction, storyboard or bible, so its final render is refused until `direction.md`
  quotes the user and the storyboard is approved. The text check (#108) isn't in the kit yet; the manifest says so.
- **Rig files** (animspec 1.1.0, spec 040): a vector character as data that animspec draws and moves itself. The
  kit's `rigfile.mjs` checks one (`check`), renders its direction sheet of poses, mouth shapes, eyes, palette mode
  and flip (`sheet`), prints the schema a model writes against (`schema`), and declares one in a production
  (`useRig`).
- **Packs hold rig files**: `writePack` takes `{ rig }` parts (stored as `<id>.json`, refused if animspec reports a
  problem), `readPack` checks them, `useParts` declares them as rig assets, `partLayer` returns a `rig` layer, and
  `modelSheet` draws their poses.
- **Podcast speakers can be rig files**: `--rig id=pack` with a rig-file pack talks from the voice in its own clips.
- **animspec-director** (new skill, #100): a treatment first (the user's answers to four questions are quoted before
  anything is proposed), a capability map generated from animspec's registry, the kit, the installed skills, the
  packs and the local tools (`director.mjs map`), three directions that draw on different parts of the kit, sections
  cast to skills with one motif and colour, and one handoff file, `production.json` (`animspec-production/1`).
  A section's project points at it (`director.mjs link`; `production:`/`section:` in a comic header or trailer
  config; `--production --section` for `scene.mjs`), and its final render runs the production's one check (treatment
  unchanged since the handoff, bible, storyboard with a section column) in place of its own direction, bible and
  storyboard. Every section's manifest records the same digests.
- Storyboards take an optional seventh column, `section`.
- animspec-character 0.4: a rig file is the default for talking and acting characters; Pen packs for an era's drawn
  look or a draw-on. New `references/rig-files.md` and the example `examples/rigs/owl.json` with its sheet.

### Changed

- Every skill pins animspec 1.1.0.
- animspec-character says near the top who draws what: animspec draws a rig file itself; the kit draws Pen and
  `body.mjs` characters and hands animspec finished images (#94).

### Fixed

- `bible check` accepts a silent cast: a character with `voice: none` (or `silent`) is left out of the
  tell-apart voice rule, so a trailer whose characters never speak can reach a final render (#93).

## 1.0.1 — 2026-12-07: kit fixes (animspec 1.0.0)

### Fixed

- Rig sheets clear a 2 px transparent ring inside every cell, so a drawing that reaches its page edge (a waist-up
  framing) no longer bleeds into its neighbour's frame when a scene scales it (#85).
- `character.mjs check` no longer reports position controls: a move whose last key sits at its final beat (a hold,
  played once) has no wrap back to its first key, and `export const positions` names controls that aren't angles
  (#86).
- Every blocking ffmpeg and ffprobe call in the kit goes through `ff.mjs`: `-nostdin`, a timeout (30 minutes for
  ffmpeg and 2 for ffprobe by default; `ANIMSPEC_FF_TIMEOUT_MS` overrides it), and SIGKILL at the timeout, because a
  stuck filter graph ignored SIGTERM and ran for five days after its test ended. The silence trim no longer goes
  through `sh -c`. A test fails on any direct call (#90).
- `oval()` converts numbers given as strings and throws on anything that isn't a number, instead of joining text
  and drawing shards (#87).

## 1.0.0 — 2026-12-07: the first release (animspec 1.0.0)

Everything so far, from #16 to #83. Every skill pins animspec 1.0.0, the release that exports the stickman's pose
(`stickPose`, `stickBones`) that the body builder moves with.

### Skills

- **animspec-character**: reusable characters, three ways.
  - A custom Pen rig is the default for animated characters (#83). It is a drawing in one of four cartoon eras
    (1930s rubber hose, 1950s mid-century, 1990s Saturday morning, 2010s modern flat), each with its own rulebook.
    Named controls drive moves keyed on the beat, with overlap, talking and singing mouths, a draw-on, packs and
    previews. A walk that travels keeps each planted foot on its contact point (example: `kelo.mjs`).
  - Characters from named parts (#82, `body.mjs`): a manga or pop face on a standard or chibi body, with tops,
    bottoms, shoes and colours, moved by animspec's own stickman motion.
    - Characters walk without skating feet, and turn their head and body to three-quarter and profile when they
      travel. They wave, point, jump and bow.
    - Mouths follow Kokoro word timings. Actions make faces, and a scene can have several characters.
    - The motion has wind-up, overshoot, follow-through, weight, breathing and squash, all worked out in closed
      form, so any frame renders on its own.
  - Manga and anime close-ups: drawn with the Pen from one head model, with the turnaround checked at front,
    three-quarter and profile, and animated from keyed controls (blink, glance, tilt, mouth shapes).
- **animspec-comic** (#69, #70, #81): comic pages (PNG or one PDF) and motion comics (MP4).
  - Pages have panels, speech, thought and shout balloons with tails, captions, sound-effect lettering and halftone.
  - The cast comes from the character bible.
  - Faces come from named parts in manga or pop (`art: face Kiri@happy`), including turned heads.
- **animspec-trace** (#57): a picture traced into a pen drawing that draws itself on and moves on bones from its own
  shape. Its hard limits are said plainly. It also has the story loop: an idea built into a film scene by scene.
- **animspec-music-video**: long and short music videos, including tested mesh3d recipes (#79).
- **animspec-documentary**: sourced claims, one voice or several; collage episodes from a script, licensed pictures
  and shots (#55).
- **animspec-podcast** (#41): a conversation as video, with lit speakers, captions, chapters and vertical clips.
- **animspec-audio** (#22, #64): voice, music and sound effects as one cue sheet. Kokoro is the voice for finals,
  and music is always asked for.
- **animspec-pixel-sprite** (#16, #21): original pixel characters and 16-bit screens, with tile maps.
- **animspec-game-trailer** (#58): trailers and attract modes for original retro games.
- **animspec-data-story**, **animspec-lesson**, **animspec-math** (#59): narrated charts with sourced numbers,
  teacher-and-learner lessons, and exact math and science drawings.
- **animspec-slides** (#61, #63, #65): an outline as a presented-deck video and a PDF.

### Shared kit

- Face builder (#71, #80): faces from named parts in manga or pop, with print screens, turned heads and talking,
  blinking faces.
- Body builder (#82): `body.mjs` and `motion-math.mjs`.
- Preproduction (#68): a character bible, then a storyboard, both approved before any final render.
- Loops (#52), auto-rig (#53), skit timelines (#54), flash screening on every video, and the direction gate.

### Known limits

- Rig packs lay out sprite-sheet cells with no gap between them, so a drawing that touches the page edge (a
  waist-up framing) can bleed into the next cell when scaled. Keep the drawing a few units inside the page. (Fixed
  in 1.0.1.)
- `body.mjs` has no `sit` and no `spin` (that needs a back view).
