# Consoles

`"console"` in `trailer.json` picks the look. The palette rule is applied to **every frame**, so a scene drawn in any
colours takes the machine's look; draw with the console in mind and it looks right, not just recoloured.

| Console | Picture | One pixel (W:H) | Palette rule | In 1080p |
|---|---|---|---|---|
| `gameboy` | 160 x 144 | 1:1 | brightness mapped to 4 greens (`#0f380f` `#306230` `#8bac0f` `#9bbc0f`) | 7x: 1120 x 1008 |
| `genesis` | 320 x 224 | 1:1 | 3 bits a channel (512 colours) | 4x: 1280 x 896 |
| `snes` | 256 x 224 | 8:7 | 5 bits a channel (32,768 colours) | 4x high, 4.57x wide: 1170 x 896 |
| `dos` | 320 x 200 | 5:6 (a 4:3 screen) | the nearest of the 16 EGA colours | 5x high, 4.17x wide: 1333 x 1000 |

The picture sits centred on black. Where a pixel isn't square, its width scales by a fraction with sharp bilinear
edges (nearest up to the ceiling, then a light blend), so columns don't jitter.

## Drawing for each

- **Game Boy**: plan in four values, not colours: what's lightest, light, dark, darkest. Similar colours of the same
  brightness merge into one green, so separate the hero from the ground by brightness. 160 x 144 is small: write the
  scene at that size, or crop a larger one with a shot's `view`.
- **Genesis**: wide and punchy; strong saturated colours survive the 3-bit steps; gradients band (that's the look).
- **SNES**: the richest palette; soft gradients survive. Remember the 8:7 pixel: circles drawn round come out slightly
  wide.
- **DOS (EGA)**: 16 fixed colours. Pale blues become grey or cyan; pick colours near the EGA set (the bright and dark
  versions of red, green, blue, cyan, magenta, yellow, plus black, two greys and white) and it keeps its look.

## UI colours

Each console has trailer colours for the starfield, text and accents (`bg`, `ink`, `accent`, `dim`). Override any of
them with `"colours": { "accent": "#ff6040" }`; the palette rule still applies after.
