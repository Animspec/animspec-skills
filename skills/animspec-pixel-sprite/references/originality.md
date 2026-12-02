# Starting from blank

The examples in this skill (Mote the hooded lantern-bearer, the jelly, the field) are there to show **how** to draw:
ramps, selective outlines, `drawHi` quantizing, beat-timed loops, a camera. They are not a house style. If every new
character comes out as a small hooded figure with glowing eyes on a teal palette, the skill has failed: that is
copying the example, not designing. The same lesson came from the cartoon character skill: without a written
rulebook of its own, every drawing drifts back to whatever the tool showed first.

## The brief: fill it in before drawing

Write these lines in `direction.md` for every new character or scene. Each must be **different from the examples**
unless the user asks for Mote.

| Line | Question | Push yourself away from |
|---|---|---|
| Role | What does it do in this piece? (hosts a puzzle, races, guards a door, sings) | "a wanderer with a staff" |
| Body plan | Biped, quadruped, blob, vehicle, object with a face, swarm, machine, plant, tall and thin, short and wide | small hooded biped |
| Silhouette | What do you recognise in solid black? Name one shape that sticks out (a hat brim, a tail, a wheel, a claw, an antenna) | a round hood |
| Signature colour | One hue that is theirs, chosen for the piece's mood | teal and amber |
| Prop or feature | One thing that makes the motion: it swings, spins, opens, glows, unfolds | a staff with a lantern |
| Attitude | One word for how it moves: proud, nervous, bouncy, sly, sleepy, precise | calm |
| Size | 16 (icon, crowd), 32 (default), 48 tall, 64 (hero) | always 32 x 48 |
| Draw method | `draw(px)` pixel by pixel for 16 to 24 px; `drawHi(g)` shapes for 32 and up | |

Then make **three candidates that differ in kind**: change the body plan, the palette and the prop, not just the
colour. Draw each in one pose, show them together as one sheet, recommend one, name its weakness, and **stop for the
user's answer** (SKILL.md step 1).

## Variety generators

When you're stuck, combine one from each column. Discard anything that names an existing character.

| Body | Material | Prop or feature | Movement |
|---|---|---|---|
| robot on one wheel | stone and moss | a floating object in a glass dome | hops |
| long-coated scholar | paper and ink | a drafting compass, a map that unrolls | strides |
| crab, snail, beetle | coral, shell, chitin | a shell that is a puzzle piece | scuttles |
| living object (lamp, kettle, book) | brass, porcelain | its own lid, pages, flame | wobbles |
| ghost, wisp, cloud | light, smoke | trails, a lantern inside | floats |
| knight, pilot, chef | armour, leather, cloth | a lance, goggles, a ladle | marches |
| quadruped (fox, ox, dog-like) | fur, felt | a scarf, a cart, a bell | trots |

## Scenes from blank

Pick a genre in [genres.md](genres.md), sketch the screen as rectangles first (where is the play area, the HUD, the
character), then fill it. A scene module is `export const scene = { bpm, beats, frame(f, b) }`, rendered by
`node scripts/scene.mjs <scene.mjs> <out>`. Start from an empty `Stage`, not from `mote-rpg-level.mjs`.

## Check before you show it

- `sprite.mjs candidates a.mjs b.mjs c.mjs out.png` shows your candidates' silhouettes beside the bundled example's. If one
  reads as the example in black, change its body plan.
- Say what is original and what was borrowed as technique ("the outline and quantizing recipe from the skill; the
  character, palette and puzzle are new").
- Never use an existing game's character, logo, level, font or sound, even "as a reference".
