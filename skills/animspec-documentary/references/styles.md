# Kinds of documentary, and how they look

| Kind | Carries it | animspec |
|---|---|---|
| **Explainer** (how something works, history, science) | diagrams, steps, maps, a recurring object | `diagram-build`, `graph`, drawn art (`art.mjs`), `chapter-card`, `type-reveal` |
| **Profile** (a person, company, place) | quotes, dates, places, a portrait | `quote-card`, `chapter-card`, `image` (with rights), drawn portraits |
| **Data story** | one chart per idea, the number that matters | `line-chart`, `bars`, `hbars`, `versus-bars`, `hud-score`, `type-reveal` |
| **Time-travel documentary** | the camera of the traveller's own era | the looks below |

## Period looks: the traveller's camera

| Era | Look | How |
|---|---|---|
| 1920s film | black and white, flicker, grain, slight jitter | monochrome, `noise` low density, camera `shake` amp 0.004, `background: "black"`, no colour |
| 1970s 16 mm | warm colour, grain, soft | `roles` warm browns and oranges, `dither` washes, `noise` |
| 1990s camcorder | oversaturated, scan lines, a REC counter | `scan`, `hud-score` or `led` for the counter, bright `roles` |
| 16-bit | arcade sprites, palettes | `art.mjs` and `stage.mjs` at 384 x 216 |
| Today | clean, flat, bold type | `chapter-card`, `type-reveal`, a single accent |

Keep flicker and grain gentle: the flash check screens the result, but texture over large areas is judged by eye.
A drawn reconstruction of a real scene is a reconstruction: label it on screen or in narration.
