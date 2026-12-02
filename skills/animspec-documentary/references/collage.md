# Collage: history and mystery episodes from real pictures

A narrated episode built from licensed photographs, maps and documents, traced into two or three moody tones that draw
themselves on, with typewriter cards for the facts. You write data, not code: the script, the pictures and their
licences, and `shots.json`. Example: "The Flannan Isles" (1900), about 110 s, one narrator: `examples/flannan/` (script, shots, licences; the
pictures come from the Commons pages listed in `licences.json`).

## Real events: the rules

- **Every fact is sourced** in the script (`script.mjs check` must pass; a final render refuses otherwise). Use a
  revision-pinned encyclopedia article or better, and cite the revision.
- **The record and the legend are kept apart.** When a story grew in the retelling, say what the record shows, then
  name the later additions as additions (the Flannan Isles "uneaten meal" came from a 1912 ballad).
- **No accusations, no speculation as fact.** Name people only as the record does; treat victims and families with
  respect (say who they left behind, don't dramatise their deaths).
- **The direction is the user's.** A final render needs `direction.md` with "## The user's answer" quoting them.

## Pictures: rights first

- Public domain or a licence that allows adaptation (CC BY, CC BY-SA). Check the licence through the source's own data
  (for Wikimedia Commons, the API's `extmetadata`: `LicenseShortName`, `Artist`), and save it to `img/licences.json`:
  `{ "lighthouse": { "title", "page", "licence": "CC BY-SA 2.0", "artist", "url" } }`, one key per picture file.
- The sources card is built from that file: each artist and licence, grouped. **CC BY-SA:** a traced shot is an
  adaptation, so it is shared under the same licence; the card says so.
- Never a picture whose licence you couldn't read; never one behind a block you would have to get round.

## The look

`trace.mjs --silhouette night|blood|fog` reduces a picture to 2-3 tones on a mood palette (night: navy, slate, bone;
blood: near-black, dark red, cream; fog: greys). It refuses a picture whose tones don't separate (under 75%): it would
read as mud. Pick pictures with a clear subject against sky or sea; busy close-ups (rock faces) become pattern.

```bash
node scripts/collage.mjs traces shots.json --img img        # every picture, in every mood the shots ask for
```

## shots.json: one shot per sentence

The script's sentences are timed by `script.mjs timing`. Each shot lasts from its sentence to the next.

| Shot | Use it for |
|---|---|
| `{ "trace": "lighthouse", "draw": 0.85, "zoom": [1, 1.05] }` | a picture drawing itself on over 85% of the shot, with a slow push |
| `{ "trace": "chart", "mood": "fog", "circle": { "at": [0.47, 0.44], "r": 0.18, "from": 0.55 }, "stamp": { "text": "26 DEC 1900", "from": 0.4 } }` | a map with a red ring drawn round a place and a date |
| `{ "trace": "lighthouse", "lamp": { "at": [0.5, 0.235] } }` | a light that glows slowly (never a flicker) |
| `{ "trace": "lighthouse", "darken": [0.15, 0.5] }` | the closing image, sinking into the dark |
| `{ "card": ["THE BEDS UNMADE.", "THE CLOCK STOPPED."], "gap": 1.4 }` | facts typed out line by line |
| `{ "card": [{ "text": "AN UNEATEN MEAL", "typed": false, "strike": 0.8 }], "note": { "text": "FROM A BALLAD, 1912", "at": 2.6 } }` | a legend struck through in red, with the correction |
| `{ "quote": "an extra large sea", "by": ["NORTHERN LIGHTHOUSE BOARD", "INQUIRY, DECEMBER 1900"] }` | a sourced quotation |

Top level: `kicker` (the title card's red line), `traces`, `licences`, `mood` (the default), `palette`, `credits`
(extra lines: the synthetic voice, the sound), `direction`, `crossfade` (0.4 s), `fog`.

## Render

```bash
node scripts/collage.mjs render script.md timing.json shots.json voice.wav draft.mp4 --draft    # 960 x 540, quick
node scripts/collage.mjs render script.md timing.json shots.json voice.wav episode.mp4
```

The title card plays before the first sentence, a chapter card in each chapter gap, the sources card at the end. Joins
are crossfades. Frames stream straight to ffmpeg. The file is kept only if it passes the flash check; the result
reports its loudness (finish the voice mix to -14 LUFS first with animspec-audio).

## Themes and more shot kinds

`"theme"`: `mystery` (the default night navy, with fog), `paper` (a light page), `chalk` (a green board) or
`blueprint` (deep blue); `"palette"` still overrides any colour. Beyond trace, card and quote, the same renderer
draws charts and stats (every number sourced: the data-story skill), quizzes, step diagrams and word cards (the
lesson skill), and n-cubes, plots, curves, a pendulum, sorts and equations (the math skill). Mix them freely; with
two or more voices the speaker's name leads each subtitle.
