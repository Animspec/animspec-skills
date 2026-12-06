# The outline

## Deck settings (before the first slide)

| Line | Means |
|---|---|
| `title: Q3 review` | the deck's name (the narration script's title) |
| `background: black` | `black` or `white` |
| `accent: #f59e0b` | the colour for highlights, kickers and the newest bullet |
| `font: plex` | `plex`, `jetbrains` or `dejavu` (the fonts animspec ships) |
| `seconds: 6` | each unnarrated slide's length (a title slide gets 4) |
| `voice: kokoro af_heart 0.95` | narrate the notes: provider, voice, optional speed |
| `direction: direction.md` | the user's quoted answer; needed for a final render |
| `transition: fade` | between slides: `fade`, `wipe`, `iris` or `cut` (a slide's own `transition:` overrides it) |
| `format: 16:9` | `16:9` (1920 x 1080) or `9:16` (1080 x 1920, for phones and social) |
| `storyboard: storyboard.md` | the approved storyboard (`preprod.mjs board from-outline`); a final render needs it |
| `captions: true` | on a narrated deck, the spoken line is burned in under each slide (beside any chart) |

## Slides

`# Title` starts a title slide; `## Title` starts a content slide. Under either, `notes:` starts speaker notes (they
can run on over the next lines) and `seconds: 8` sets that slide's length when unnarrated.

| Kind | Write | Shows |
|---|---|---|
| title | `# Name`, then `kicker: SMALL LINE` and `> subtitle` | a centred title card |
| bullets (default) | `- point` lines | the heading, then each bullet in turn, the newest in the accent colour |
| chart | `chart: bar` (or `hbar`), `- Label: value` rows (`*` at the end highlights one), `unit:`, `source:` | labelled bars growing from zero, the source under them |
| stat | `stat: 94% \| on time` | one big number counting up, with its caption; a caption wraps to two lines (about 60 characters in all); longer ends in … |
| table | `table:` then `\| a \| b \|` rows; the first row is the header | rows revealed one by one under the heading, the newest marked. Cells fit about 30 characters with 3 columns (about 45 with 2, 20 with 4 or more); longer ones end in … |
| timeline | `timeline:` then `- 2023: Founded` rows | events on an axis (years spaced as years) with a moving playhead |
| quote | `quote: "Words" \| Who said them` | the quote typed out, with its attribution |
| line chart | `chart: line`, then `- Label: value` rows, `unit:`, `source:` | a trend line; a line may zoom, so the slide states where its axis runs |
| pie | `chart: pie`, then `- Label: value` rows (`*` highlights one), `source:` | shares of a whole sweeping in, with percentages; the highlighted slice pulled out |
| code | a fenced block (three backticks before and after), then `highlight: 2` or `highlight: 2-4` | the code line by line with line numbers; highlighted lines get the accent bar. At most 24 lines, 1200 characters; long lines are clipped, never wrapped |
| diagram | `diagram: chain` (or `ring`, `star`, `mesh`), then 2-8 `- step` lines | boxes and arrows built step by step; `star` puts the first step at the centre |
| picture | `image: logo.png` (png, jpg or webp, next to the outline) | the picture under the heading; with bullets, bullets on the left and the picture on the right |

Every content slide shows its heading at the top left and the slide number at the bottom right; slides fade into
each other.

## Timing

- **Narrated:** each slide with notes lasts as long as its line (cut halfway through the gap to the next one);
  a slide without notes gets a pause of its `seconds`.
- **Unnarrated:** each slide lasts its `seconds`; bullets spread across the first 70% of the slide.

## How it renders

Each slide is an animspec clip. Its heading and bullets are in the spec (`type-reveal`, `bullet-list`); its chart,
stat, table or timeline data rides in the signal track's labels and coords for that slide's frames only, which is how
those primitives read data. That's also why slides don't burn in captions: the labels carry the data. Captions for
the narration come from animspec-audio (`dialogue.mjs captions`) as a sidecar file.

## Handout stills

`node scripts/slides.mjs stills build deck.mp4 handout/` writes `slide-01.png`, `slide-02.png`, … : each slide as
it finally stands, half a second before it ends. Use them for a PDF handout, a review, or the deck's thumbnail.

## Captions

With `captions: true` and narration, each spoken line rides in the signal track after the slide's own data labels,
and the slide's `caption` layer reads it by position (`labelIndex`, animspec 0.16.0 and later), so a chart and its
caption share the slide. Code and pie slides, and captions, need animspec 0.16.0 or later; `slides.mjs build` says
so if the installed version is older.

One known limit: inside code, the two characters `\n` start a new line (animspec's validator turns real line breaks
into spaces), so code that contains a literal `\n`, such as `printf("x\n")`, is split there.

