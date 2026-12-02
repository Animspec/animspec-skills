# Kinds of documentary, and how they look

| Kind | Carries it | animspec |
|---|---|---|
| **Explainer** (how something works, history, science) | diagrams, steps, maps, a recurring object | `diagram-build`, `graph`, drawn art (`art.mjs`), `chapter-card`, `type-reveal` |
| **Profile** (a person, company, place) | quotes, dates, places, a portrait | `quote-card`, `chapter-card`, `image` (with rights), drawn portraits |
| **Data story** | one chart per idea, the number that matters | `line-chart`, `bars`, `hbars`, `versus-bars`, `hud-score`, `type-reveal` |
| **Time-travel documentary** | the camera of the traveller's own era | the looks below |
| **Cartoon explainer** (1950s educational short) | a drawn presenter who talks and points, diagrams that draw on | a presenter rig and pen diagrams: [presenter.md](presenter.md) |

## Period looks: the traveller's camera

| Era | Look | How |
|---|---|---|
| 1920s film | black and white, flicker, grain, slight jitter | monochrome, `noise` low density, camera `shake` amp 0.004, `background: "black"`, no colour |
| 1970s 16 mm | warm colour, grain, soft | a full-frame `dither` wash in warm `roles`, an orange `accent`, `noise` (see below) |
| 1990s camcorder | oversaturated, scan lines, a REC counter | `scan`, `hud-score` or `led` for the counter, bright `roles` |
| 16-bit | arcade sprites, palettes | `art.mjs` and `stage.mjs` at 384 x 216 |
| Today | clean, flat, bold type | `chapter-card`, `type-reveal`, a single accent |

Keep flicker and grain gentle: the flash check screens the result, but texture over large areas is judged by eye.
A drawn reconstruction of a real scene is a reconstruction: label it on screen or in narration.

## Colour limits

`background` is only `black`, `white` or `transparent` (anything else becomes `black`), and `fg` can't be changed;
`roles` can't redefine `bg`, `fg` or `accent`. So a period colour comes from what you draw over the background: a
full-frame `dither` wash in your own `roles`, palette art, or images. Text stays `fg` or `accent`: keep it on a
plain area or a dark band so it stays legible, and check small text at the delivery size.
