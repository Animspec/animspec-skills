# trailer.json and the shots

```json
{ "title": "SKYWAY COURIER", "console": "snes", "bpm": 120, "direction": "direction.md",
  "music": { "mood": "bright", "key": "C" },
  "shots": [
    { "logo": "SKYWAY COURIER", "sub": "DELIVER BEFORE DARK", "beats": 8 },
    { "scene": "runner.mjs", "from": 0, "caption": "RUN THE ROOFTOP ROUTES", "hud": true, "beats": 8 },
    { "card": ["40 ROUTES", "3 CITIES", "1 BAG THAT NEVER CLOSES"], "beats": 6 },
    { "versus": ["KESTREL", "THE STORM"], "beats": 4, "sfx": "hit" },
    { "scene": "runner.mjs", "from": 8, "hud": true, "beats": 6 },
    { "press": "PRESS START", "beats": 8 } ] }
```

Every shot lasts `beats`; cuts land on beats. The trailer is the sum of its shots.

| Shot | Does |
|---|---|
| `logo` | the title drops in from the top over a scrolling starfield in the first beat, the `sub` line types out from beat 2, glints twinkle on the beat |
| `scene` | a scene module at beat `from` onward (so two shots can show different moments of one scene). `caption` types into a panel at the bottom; `hud: true` adds 1UP and a climbing score; `view: [x, y]` crops a larger scene |
| `card` | lines type out, one per beat; the last in the accent colour |
| `versus` | the two names slide in, VS pops on beat 1, power bars fill from beat 2 |
| `press` | the title, and the line (default PRESS START) blinking: one beat on, one beat off |

Text uses the kit's 5 x 7 font: capitals, digits and `' ’ - ? / +` (small text also has `. , ! :`; the big title
font doesn't, so keep punctuation out of titles and versus names). Keep a line under about 40 characters on SNES
(256 px), 26 on Game Boy.

## Sound

- `"music": { "mood": "calm" | "bright" | "tense", "key": "C" }`: a chip bed cut to the trailer, with a 1.5 s fade.
- `"music": { "file": "music.wav" }`: your own track (its rights are yours to have; animspec-audio for the paperwork).
- Each cut gets a sting: `select` by default, `coin` into PRESS START, none on the first shot. Set a shot's `"sfx"` to
  any chip preset (`blip`, `select`, `turn`, `wrong`, `match`, `sparkle`, `step`, `hit`, `land`, `coin`, `door`,
  `whoosh`) or `"none"`.
- The mix is finished to -14 LUFS with -1.5 dBTP of room, and the delivered file's loudness is reported.

## Pacing a trailer

- **Open on the name**: 4-8 beats of logo, so the viewer knows what they're watching.
- **Show, then tell**: a gameplay shot, then a card that names what they just saw.
- **One idea per shot**; cut on the downbeat (multiples of 4 beats at the start, shorter shots toward the end).
- **Rise to the versus or the reveal**, then end on PRESS START long enough to read the title twice.
- 120 BPM is a good default: a beat is half a second; 40 beats is 20 seconds.
