# Preproduction: the bible, then the storyboard

A final render refuses to start until preproduction is approved. Drafts are free: make them to block out timing and
to build the storyboard sheet. The order is always **bible → storyboard → draft → final**.

| What | Required for | Checked by |
|---|---|---|
| `bible.md` | any storyboard that names a character, and every story (skits, story films, comics) | `node scripts/preprod.mjs bible check bible.md` |
| `storyboard.md` | every final render | `node scripts/preprod.mjs board check storyboard.md --bible bible.md` |

Set both in the project (`"bible": "bible.md", "storyboard": "storyboard.md"`; in `trailer.json`, `shots.json`,
`timeline.json` or a slides outline's settings the same two keys). The final's manifest records both files' digests.

## 1. The character bible: the whole cast

One bible per production, one `## Name` block per character: one character or many. Write it **with the user**:

```markdown
# Character bible

## Pip
who: a night-shift baker who hums while she works, patient, a little shy
silhouette: tall floppy chef hat, round apron
colour: orange
prop: a wooden spoon
style: 1990s Saturday-morning cartoon
voice: kokoro af_heart 0.95
never: no weapons, no brand logos on the apron

## Moss
who: the bakery's grumpy sourdough starter, secretly proud of Pip
silhouette: a round jar with a lid tilted like a beret
colour: green
style: 1990s Saturday-morning cartoon
voice: kokoro am_onyx 1.0
never: never truly mean

## The user's answer

> yes, that's them. Moss can be grumpier.
```

`bible check` names every missing line (`prop` is optional), refuses a system voice (the house rules: Kokoro by
default), refuses existing characters, and, with two or more characters, makes sure they can be told apart: different
signature colours, different silhouettes, and different voices unless the user's quote says they share one. A character who never speaks has `voice: none`
(or `silent`) and is left out of the voice comparison, so a silent cast passes. Start one
with `node scripts/preprod.mjs bible new bible.md --name Pip --name Moss`.

## 2. The storyboard

One row per shot. "who" uses the bible's names (or `-`); "method" is how the shot is made: `character`, `pixel`,
`stickman`, `diagram`, `trace`, `comic`, `slide`, `chart`, `card`, `shot` or `title`. Lengths are seconds (`4s`) or
beats (`8 beats`, at 120 BPM); with a `runtime:` line they must add up to it within 10%.

```markdown
# Storyboard

runtime: 16

| # | length | what we see | who | sound / line | method |
|---|---|---|---|---|---|
| 1 | 4s | the bakery at 3 a.m., one lit window | - | rain, a hum | diagram |
| 2 | 6s | Pip kneads dough, humming | Pip | "Almost ready, Moss." | character |
| 3 | 6s | Moss puffs up, lid popping | Moss | "Don't rush me." | character |

## The user's answer

> good, make shot 3 a bit longer if it needs it
```

Make a draft, then `node scripts/preprod.mjs board sheet storyboard.md draft.mp4 sheet.png` (one labelled still per
shot) and show the user the sheet with the table. Their approval goes under `## The user's answer`, in their words.
For slides and explainers the plan already exists: `board from-outline outline.md storyboard.md` or
`board from-shots script.md shots.json storyboard.md` writes the table, and the user still approves it.

## The rules

- Never write the user's answer for them; ask, and quote them.
- A change the user asks for after approval goes into the files, and they approve it again.
- Original characters only; no "in the style of" a named artist or studio.
