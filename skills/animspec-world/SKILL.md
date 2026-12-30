---
name: animspec-world
description: "Plan and rehearse enhanced arcade characters, original illustrated pose sheets, choreographed pixel action, cinematic RPG shorts and reusable game worlds in AnimSpec. Use for connected RPG locations, map routes, navigation or collision data, a shared game and film environment, Agent Sprite Forge animation.json sprites, map-bundle.json, parallax-plan.json, imported pose holds, anchors or named events. Keep a standalone character loop or simple 16-bit screen with animspec-pixel-sprite and ordinary layered backgrounds with animspec-background. Forge is optional."
license: Apache-2.0
compatibility: "Node.js 22+, npm, FFmpeg and ffprobe on macOS or Linux. Importing Forge packages uses optional @animspec/forge. Upstream asset generation may require Python."
metadata:
  author: Animspec
  version: "0.2"
  animspec: "1.1.0"
---

# A world for a game and a film

Deliver the source map or set, a camera path, the cast and their named cues, and a rehearsal of the hardest shot. A world is reusable when a second shot can use the same geometry without repainting it. Work in a separate project. Preserve the user's art, credits and review status.

## Choose a workflow

1. Identify what must be reused between shots or applications. Confirm the required coordinate system, exits, actor footprint and camera bounds from supplied material. Distinguish an editable map, a playable game and a film. A scripted menu in a film does not implement game input.
2. For original pixel drawings, idle or run loops and one-screen tile maps, use **animspec-pixel-sprite**. For painted scenery use **animspec-background**. Use **animspec-staging** for contact and occlusion. Let **animspec-director** coordinate productions across formats.
3. Bring in the optional [Forge adapter](https://github.com/Animspec/Forge) when the user requests it, supplies a supported package or needs portable illustrated clips with per-pose holds and contact events. Check local availability first. For worlds needing portable data, use Forge's map authoring tools when available. A native-only request takes precedence. Never register an external plugin in a native-only project.
4. Preserve applicable approvals. Before a new character still, follow **animspec-character** and the [character guide](https://github.com/Animspec/character-guide). For films reuse Director's treatment, bible and storyboard checks or the owning specialist's preproduction workflow. Follow **animspec-audio** for the user's soundtrack choice. A rehearsal is a draft.

## Direct a performance

Use the [illustrated performance workflow](references/performance.md) for enhanced and cinematic shots, even with no map or existing sprite package. Request the action, design a silhouette and test one difficult beat at final shot size. Run `node scripts/poses.mjs plan.json rehearsal` to prepare original cells, hold times, named cues, pivot and attachment points for review. The command works without Forge. Record the clip start, action cue, camera plane and any unresolved art issues in the handoff.

## Inventory

Use the project's existing kit or copy this skill's scripts beside the project's node_modules. From a new project run

```sh
npm init -y
npm install animspec@1.1.0 @napi-rs/canvas@1.0.11
S=/path/to/animspec-world
cp -R "$S/scripts" ./scripts
node scripts/doctor.mjs
node scripts/director.mjs route "A reusable game world with two villages" --skills "$S/.."
```

Inspect only the directories intended for this shot. Inspection checks filenames and schemas without loading code. It does not validate artwork, collisions or license rights.

```sh
node scripts/world.mjs inspect ./valley ./courier
```

If the project lacks the adapter and needs a Forge import, explain the dependency. Prefer the user's existing setup. A reproducible source install for a project that wants it is

```sh
git clone https://github.com/Animspec/Forge.git forge-source
git -C forge-source checkout --detach b683c3757face8a487e25acd3b86f0c9f78ffb41
(cd forge-source && npm pack)
npm install ./forge-source/animspec-forge-0.1.0.tgz
```

Importing existing bundles needs no upstream art generator. The adapter is distributed as source. Keep its version in the project lockfile. Installing it does not register it with AnimSpec.

## Author or reuse a location

- For an existing map, preserve map ID, width, height, tile size, spawn, named roads, exits, blocked regions and the original QA report. Keep a clean copy outside generated outputs.
- For new portable assets, use [Agent Sprite Forge's map workflow](https://github.com/open-fighter-labs/agent-sprite-forge/tree/main/skills/generate2dmap) to build and validate the map. When code-drawn generation is specifically requested, its codeart2d tools can compile material and layout specs with autotile_build.py and layout_build.py. Request a preview and strict QA. Use export_tiled.py export and verify for an editable Tiled handoff. Check the actual paths, joins and camera edges. Preserve seeds and source specs.
- Without Forge, keep a named location table, world-space actor coordinates, camera keyframes and connections. Use the kit's tilemap and scene tools or layered backgrounds. Do not claim navigation, collisions or editor interchange were tested. For an unsupported source ask for a supported export before promising an exact import. Never average the holds or drop metadata silently.

## Pick a reference by the problem

Study the action and invent a new cast and setting. Open **Inspect character poses** beneath an enhanced film to study timing.

- [Final Round](https://animspec.github.io/arcade/enhanced/#round) aligns two independently drawn gloves. Compare the poses on both sides of 1.50 s.
- [Skybound Courier](https://animspec.github.io/arcade/enhanced/#sky) keeps Pip simple. Choose the falling pose at the apex and land on the same foot anchor used by the game.
- [Metro Justice](https://animspec.github.io/arcade/enhanced/#metro) telegraphs a hit for 15 ticks at 30 Hz. Keep the warning readable against the city.
- [Rune Bloom](https://animspec.github.io/arcade/enhanced/#bloom) separates staff release at +330 ms from impact 550 ms later. Delay damage until impact.
- [The Lantern Migration](https://animspec.github.io/video-director/#watch-lantern) attaches a bird to a moving palm, launches it at 4.25 s and follows its flight across a cut. See the [runnable plans and source](https://github.com/Animspec/video-director/tree/main/examples/lantern).

- **Travel between places.** In [Sunwake](https://animspec.github.io/arcade/#sunwake), compare the curved road at 00:10 with the side view at 00:17. Mark Pip’s exit direction, then the next entry and the relative speeds of the planes. Rehearse the join before rendering the journey. The film used Agent Sprite Forge’s runtime directly. The plugin fixtures below reuse its assets. [Director exercise](https://animspec.github.io/video-director/#watch-sunwake)
- **A prop changes the rules.** In [The Tide Machine](https://animspec.github.io/arcade/#the-tide-machine), start at 00:13. Clack’s repair clip starts at 13.5 s. The plugin exposes strike at +850 ms and release at +1500 ms. Anchor sparks and sound to the strike, then move the ball on release. Test just before and after each event. At 00:37 watch how the scripted choice changes the meaning of the earlier pinball run. Ask what action a player would normally take and why the character might do the opposite. [Director exercise](https://animspec.github.io/video-director/#watch-the-tide-machine)

## Rehearse the crossing

The [Pip and Sunwake fixtures](https://github.com/Animspec/Forge/tree/main/examples/assets) include an animated run and a map with a road named pass. After the optional install run

```sh
A=forge-source/examples/assets
node scripts/world.mjs inspect "$A/valley" "$A/run"
node scripts/world.mjs preview "$A/valley" "$A/run" pass crossing.png
```

The three frames sample distance at 20%, 50% and 80% and the same fractions of a single actor cycle. The command writes a new PNG, reports world coordinates and camera origins, and lists cues on the first pass. Inspect the feet, facing, path clearance and crop. This is a placement rehearsal. For a movie set gait and travel speed independently and check every contact. Keep a separate foreground plane for occluders. A baked map preview cannot provide live depth sorting.

## Direct the scene

Use the [complete example](https://github.com/Animspec/Forge/blob/main/examples/demo.mjs) for asset decoding and rendering.

- Load the actor with loadSprite. Register the plugin explicitly and include the returned plugins, assets and layer. Feed decoded images to drawSpec. The current adapter accepts animation.json 3.0 with one unpadded PNG atlas, a cell anchor and cycle or oneshot playback.
- Sample loadMap's road by distance. Subtract the clamped camera origin from each world anchor, then divide by viewport dimensions. Keep motion inside the intended action plane. At each cut record where the actor entered and exited.
- Keep cues in milliseconds relative to the clip start. Use eventsCrossed on half-open intervals. Derive prop states from absolute time so a seek and continuous playback agree. Check the frame on either side of each change.
- For horizontal scrolling, loadParallax supplies core image layers for a supported plan. Use the plan's viewport. Count layers first and split dense skies into a separate pass if needed. Validate every spec and stop on errors or dropped layers.
- Keep Forge's QA flags. Report which assets were authored, imported and rendered. Deliver metadata, editable assets, credits and the rehearsal with the finished work. Distinguish source QA, manual review and actual in-engine tests.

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
