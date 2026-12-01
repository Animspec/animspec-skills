# Long form: the whole song, 16:9

Pacing here is craft, built on [attention.md](attention.md).

| Part | Job | Picture |
|---|---|---|
| Intro | say what this is | subject readable in the first second; title early; few cuts |
| Verse | build the world | one scene per phrase; 4–8 bars between cuts |
| Build or breakdown | raise expectation | remove layers, slow down, hold back the accent |
| Chorus or drop | pay it off | the biggest change; the accent at full; cuts every 1–2 bars |
| Return | recognition | the chorus look with one thing changed |
| Outro | land it | fewer layers, the motif resolved, a held last image |

- `energy` in `timing.json` finds the peaks and valleys. Put the largest visual change at
  the largest rise, and nothing close to it just before.
- A bar is 4 beats in most songs: at 120 BPM that is 2 s, so about 60 frames.
- A 4-minute song needs a change of setting at least at every section, or it becomes a
  screensaver. Change setting, distance or action, keep the motif.
- Keep the section join on the beat: use the beat nearest the section's `start`.
- 1920 × 1080 for a full song takes a while. Get the draft right first.
- Visible beat motion that stays inside the flash limits: one `rings` or `stickman` with a bound size, such as
  `"bind": { "scale": { "from": "beat", "out": [0.4, 0.52] } }`. Moving the subject beats brightening the frame.
- A bare black frame reads as unfinished after a few seconds. Give each scene a place (a horizon, a field, a
  ground) and bring people in or change the distance before the viewer has finished looking.
