# Flash safety for sprites

Sprites are small and flat, so they rarely flash by themselves. The risks are the **effects around them** and the
**scale** you display them at. This step follows the music-video skill's rule: the check is screening, not a
certificate. Say "passed a WCAG 2.2 screening".

## Run it every time

`sprite-preview.mjs` runs `check-flash.mjs` on the MP4 it makes and keeps the MP4 only on a pass (until then it is
`<name>.unchecked.mp4`, and the script exits 3). For a finished video, run it on the final render too:

```bash
node scripts/check-flash.mjs final.mp4        # {"pass": true|false, "frames", "hits", "method"}
```

The check reads the **encoded video**, so a sprite that is safe in a sheet can fail once it is scaled up to fill a
third of the frame. Check the render, not the PNG.

## What fails, and the fix

| Cause | Fix |
|---|---|
| A white or near-white **hit flash** drawing, repeated every beat or two | At most one flat-colour drawing per hit, **not white**: use a pale tint of the sprite's own accent, or flash only the weapon, and keep the area small |
| A bright **aura or burst** behind a dark sprite (the sprite is the dark side of a big luminance swing) | Make the effect a ring or a few sparks, not a filled shape; keep it under a third of the frame |
| **Saturated red** impact fills | Use red only in outlines and small accents |
| A sprite scaled so large it fills the frame, loops at 4 to 6 drawings a beat | Scale down to 192 to 320 px tall; the mixed scenes in this skill stand at about a fifth to a third of the frame |
| A **Mode 7 floor** or scrolling layer with a high-contrast checker or stripes: at speed the cells sweep past several times a second over a large area, which is flashing, and far rows alias and shimmer | A flat-toned floor with sparse flecks, curbs only at the road edge, and `mode7(..., { far: { depth, colour } })` to haze the distance. `examples/mode7-race.mjs` failed the check with a checkered field and passed with flat grass |
| Hard cuts between a dark scene and a bright scene every beat | Cut on the bar, not on the beat, or fade |
| A loop whose body contrasts hard with the background and alternates every drawing (e.g. a strobe-like "glitch") | Hold each pose for two drawings, or reduce the contrast |

The limit is more than three flashes in any one second over a quarter of the frame, with the dark side under 0.80
luminance. At 100 BPM a beat is 0.6 s, so **a flash on every beat is 1.7 per second**: fine alone, not when two
effects or a camera cut also land on the beat. Budget them.

## The effect helpers

`scripts/fx.mjs` makes the safe choice the easy one: `hitSwap` refuses a near-white flash, `ring` draws an aura as an outline,
`sparks` and `dust` stay within 24 px, and `flashBudget([hit times in seconds])` tells you how many flashes a second your timeline
makes before you render (at most 3). They make passing likely, not certain: run `check-flash` on the render.

## Patterns are not checked

The tool does not check patterns. Pixel art is made of regular blocks, so do not fill the frame with a close
black-and-white checker, stripes or a scrolling dither, and don't use a moving fine pattern as a backdrop. Keep
backdrops flat or low-contrast and say that patterns were judged by eye.

## Children and photosensitive viewers

Slow the loops (fpb 2 or 3), keep hits soft, and give the video a definite ending. When in doubt, use no flash drawings at all.
