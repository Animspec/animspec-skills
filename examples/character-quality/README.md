# The morning post

Can a first-time viewer tell why the courier raises the letter? Compare Marlowe Post, an original fox,
with Alba Spool in the [Porchlight study](../../skills/animspec-background/references/autumn.md).
Both performers share the camera, street, foot clock and four seconds of animation. The
[quality evaluation](../../skills/animspec-character/references/cast-review.md) asks which choices
make the action readable. It gives no points for resembling Alba.

![Alba and Marlowe approaching the bench, noticing a sleeping cat and continuing down the street](comparison.webp)

## What the comparison showed

| Check | Observed in this draft |
| --- | --- |
| Silhouette | Alba’s bob and circular reel contrast with Marlowe’s pointed ears, rectangular bag and broad tail. The pale envelope remains clear against the uniform. |
| Proportions | In frames 8, 42 and 78 the muzzle length, ear placement, cap badge and cream tail marking stay consistent. The fox has a deliberately larger head. |
| Anatomy | The near glove stays attached through the offer in frames 41–43. The far arm passes behind the torso. See the broken control below. |
| Style | Flat shapes and warm ink tie both characters to the autumn scene. The teal coat stands out against amber windows. This compares the color adaptation of Alba. |
| Staging | In the first layout, the coat partly hid the cat at the gesture. Moving both performers 64 design pixels left let the cat’s face read at frame 42. Geometry alone missed that overlap. |
| Acting | Alba glances down. Marlowe looks down and raises the sealed letter, then looks ahead with the letter still in hand. The cat stays asleep. |

## Check a known failure

![Deliberately detached glove on the left and the connected wrist on the right](wrist.webp)

At local frame 42 we deliberately lifted the glove and letter by 32 design pixels without moving
the cuff. Two rules failed on that frame. Peak wrist deflection changed from about 18° to 79° and
the palm no longer met its expected distance from the cuff. The 45° limit is for this gesture only.
The repaired version passed both arm-length checks, both wrist checks and eight planted-foot intervals.
The hand positions come from the drawing model. The checker does not infer joints from pixels.

## Reproduce from the repository root

Use Node 22.12+, FFmpeg and ffprobe. The example imports both the shared kit and the Background skill.
For just the two sheets and measured pose checks, append `--stills` to the study command.

```sh
npm ci
node examples/character-quality/study.mjs out/cast
node skills/animspec-character/scripts/cast-review.mjs out/cast/broken.json
```

Expect exit 3 and two frame-42 issues for the broken control. Inspect `out/cast/comparison.png`,
`wrist.png`, the silent `walk.mp4` and its sampled frames. The healthy plan starts pending.
To record an independent inspection, generate a fresh template and fill in the six observations.

```sh
node skills/animspec-character/scripts/cast-review.mjs out/cast/plan.json --template > out/cast/notes.json
# Edit notes.json after viewing the actual evidence.
node skills/animspec-character/scripts/cast-review.mjs out/cast/plan.json out/cast/notes.json > out/cast/report.json
```

No command approves the cast. This rehearsal tests one walking view and gesture. It gives no evidence
about dialogue, a full head turn or another camera angle.

## Credits

Alba Spool is adapted from [Casting Call 02 by AnimSpec](https://animspec.github.io/character-guide/casting-call/)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The projectionist from the silent cinema
brief appears in a color café setting with new blocking, walk timing and gesture. The reference uses the
[existing Alba drawing](../../skills/animspec-background/examples/autumn/alba.mjs).
Marlowe’s face, uniform, tail, letter and gesture are original for this comparison.
