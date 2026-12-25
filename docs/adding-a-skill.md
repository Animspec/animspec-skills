# Adding a skill

Every skill here follows the [Agent Skills specification](https://agentskills.io/specification), uses
[animspec](https://github.com/Animspec/animspec) to draw, and shares one kit.
Use the [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices) when
writing or revising a workflow. Start from a real task, including the corrections it took to finish.

## 1. Create it

```bash
node scripts/new-skill.mjs animspec-documentary "Plan and render documentaries with animspec: narration-timed chapters, sourced claims, archive images and data. Use when someone wants a documentary, explainer or video essay."
```

This copies `templates/skill`, fills in the name and description, and copies the kit into `scripts/`.
The name: lowercase letters, digits and single hyphens, matching the folder; start it with `animspec-`.

## 2. Write SKILL.md

- **The description decides when an agent loads the skill.** Say what it makes and when to use it, with the
  words a user would type. Up to 1,024 characters, in double quotes.
- **The body is the workflow, step by step**, under 500 lines. Move detail into `references/*.md` files, one
  subject each, linked from SKILL.md with relative paths, one level deep.
- Give the agent one default path and explain when to switch. Tell it which reference to open at
  the step that needs it. Include a common mistake and a concrete recovery.
- For video, keep the applicable direction, storyboard and flash checks. Identify the draft path
  separately. Name the validator, the file it reads and how to fix failures before proceeding.
- Snippets: put `Selection: \`selectDetailed(...)\`` on the line above each JSON spec. The tests validate every
  snippet and check its layers are in that selection.

## 3. Code goes in the kit

Scripts live in `packages/kit/src`, never in a skill. After any change:

```bash
npm run sync   # copy the kit into every skill's scripts/
npm test       # fails if a copy is stale
```

- **Shared by more than one skill**, or likely to be: the kit.
- **One production's art** (a particular mask or set): that production's folder under `out/`, not the repo.
- **A rendering feature** (something every animspec user would want drawn the same way): an animspec issue, not
  the kit. Examples: a pixel font (#171), grids larger than 64 × 64.

What the kit has: timing (`analyze`, `suno-timing`, and for narration `align`, `narrate`, `script`), signal tracks (`track`), rendering and flash screening
(`render`, `check-flash`), stills (`look`, `contact-sheet`), the vocabulary (`primitives`), pixels (`pixels`), and
16-bit art (`art`: `shade`, `word`, `tiles`, `PAL`, `RAMPS`; `stage`: `Stage`), characters (`pen`: `Pen`, `ERAS`, `oval`, `shift`, `mirror`, `matrixOf`; `animate`: `sample`, `timing`, `gridSheet`;
`character`) asset packs (`pack`: `writePack`, `readPack`, `useParts`, `partLayer`, `modelSheet`), pixel sprites (`sprite-lib`, `sprite`, `sprite-preview`, `doctor`) and tile maps (`tiles-lib`, `tilemap`). Skills that make
assets write packs; skills that make videos read them.

Run ffmpeg and ffprobe through `ff` (`ffmpegSync`, `ffmpegRun`, `ffprobeSync`), never `execFileSync("ffmpeg", …)`:
each call gets `-nostdin`, a timeout and SIGKILL when the timeout passes, so a stuck filter graph can't keep running
after the job (or the test) is gone. A streaming encoder fed frames over a pipe may use `spawn` directly. `npm test`
fails on a blocking call made anywhere else.

## 4. Test it

`npm test` checks every skill: the frontmatter rules, links, script names, snippets, and that `scripts/` matches
the kit. Add tests in `test/` for new kit code. Then try the skill cold: give a fresh agent only the skill folder
and a small task, and fix every place it guesses.

Add a realistic prompt, expected primary skill and observable behavior to
[`evals/routing.json`](../evals/routing.json). Include a nearby request that should go elsewhere.
Follow the [evaluation protocol](../evals/README.md) to distinguish missing installations,
discovery errors and mistakes after loading the skill. Run the prompts against the distributed
skill folders as well as the checkout before reporting client compatibility.

## 5. Keep out of git

Songs, scripts with lyrics, voice recordings, rendered video and anything a user made: `out/` is ignored for this.
Tests use synthesised audio and invented words.
