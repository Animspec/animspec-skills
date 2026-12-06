# Lettering

Comic lettering is read before the picture, so it has to be easy.

## Balloons

- **Short.** One thought a balloon, about 140 characters at most (the check refuses more). Two short balloons beat one
  long one. A panel holds 4 at most, and 2 reads best.
- **Order.** Readers go left to right and top to bottom. Write balloons in the order spoken; the first sits highest.
  If the first speaker stands on the right, put them on the right in the picture (`art: stickman ... 0.7`) or the
  conversation reads backwards.
- **Tails.** A tail points at the speaker's head. With a stick figure or a pack part the kit finds it; for an image
  or spec, give `@x,y`. A tail that points at the wrong person is the most common lettering mistake: look.
- **Kinds.** `say` for talk; `think` for thoughts (bubble tail, never voiced differently); `shout` for shouting, at
  most one a page or it stops meaning anything.
- **Don't cover faces.** Move the figure (x) rather than the balloon.

## Captions

Yellow boxes, top left, in capitals: time and place ("THREE A.M."), or a narrator. Keep them to a line or two; the
picture should carry the scene.

## Sound effects

Outlined, tilted, the accent colour, with speed lines behind: `sfx: POOF 0.7,0.82`. One word, 12 letters at most.
Place it near what made the sound and away from balloons and faces. Speed lines are drawn across the panel, so one
sound effect a panel is plenty.

## Text and fonts

All lettering is IBM Plex Mono in capitals, shipped with animspec, so a page renders the same on every machine. Never
a system font.

## The motion comic

Each panel holds with a slow push-in (3%), and panels change by a dissolve: a fast pan across a halftone screen or
speed lines strobes, and the flash check fails. Balloons pop in as their line starts; a sound effect stamps in just
after the panel arrives.
