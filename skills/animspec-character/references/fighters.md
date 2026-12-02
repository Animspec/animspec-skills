# Designing a versus fighter

The brief, in one line: **late-90s arcade fighter proportions with early-2000s action-cartoon costume design.** One
unmistakable silhouette, a stance that tells you how they fight, clothes that follow through on every move, hard
shadows and one strong costume colour. Ordinary strikes feel physical; the super goes full comic book.

## Silhouette first

Ask: could you name this fighter from a black shape across the screen? The costume does most of it:

| Piece | Silhouette | Moves with |
|---|---|---|
| `coat` | long tails behind the legs, an open front | sways a beat behind every move |
| `scarf` | a ribbon trailing from the neck | streams back on strikes |
| `hair: "long"` | a mass down the back | swings with the body |
| `blade` | a long line from the front hand | follows the forearm |

Give each fighter one or two pieces, not all four. Two fighters should never share a silhouette.

## Stance tells the fight

| `fightStyle` | Stands | Reads as |
|---|---|---|
| `brawler` | compact guard, planted feet | straightforward, powerful |
| `agile` | low crouch, knees and elbows jutting | quick, unpredictable |
| `duelist` | upright, one arm back, the other extended | precise, economical |
| `heavy` | wide, low hands, leaning back | slow, unstoppable |

Pair the stance with the person: an `agile` fighter in a heavy coat contradicts itself unless that's the point.

## Timing is already in the sheets

Each move's sheet repeats frames so it plays at a steady 20 fps with arcade timing: the coil holds, the strike is a
single frame, the impact freezes for three frames (hit-stop), then recovery. Play a move once (`play: true` for its
length, then cut) and put the `spark` on the impact frame, where the fist or foot lands. The `super` plays with
`superfx` anchored at the hands, flipped with the fighter; give it the frame, a camera shake and a flash of the
accent behind.

## Colour

One strong costume colour (`gi` or `coat`), one accent (`belt`) for scarf, headband, belt and boots, skin and hair.
Fifteen colours in all, from ramps of those five. Hard shadows: the shading never blends.

## Stay original

Era and genre are free to use. Specific designs are not: no white-haired swordsman in a red robe, no coffin on the
back, no character's signature costume or special move. If a description sounds like one fighter from one game, change
two of its pieces.
