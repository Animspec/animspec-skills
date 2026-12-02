# Charts and stats

## A chart shot

```json
{ "chart": "bar", "title": "Years to add each billion", "note": "UN estimates", "data": "gaps.csv", "x": "billion", "y": "years",
  "unit": "years", "highlight": "2nd", "source": "w", "annotate": { "at": "2nd", "text": "the slowest" } }
```

| Field | Means |
|---|---|
| `chart` | `bar`, `hbar` (long labels), `line` (change over time), `pie` (shares of one whole) |
| `data` | a CSV path (columns `x` and `y`, default the first two) or inline `[["2019", 4.2], …]` |
| `title`, `note` | the heading and a smaller line under it: say what is measured and in what unit |
| `unit`, `prefix`, `decimals` | how numbers print (`"%"`, `"t"`, `"$"`); decimals default to what the data has |
| `highlight` | one label drawn in the accent colour; the rest go quiet |
| `source` | **required**: a footnote id from the script; shown under the chart as "Source: …" |
| `min`, `max` | a line chart's range (a bar chart takes only `max`) |
| `annotate` | a short note in the accent colour, late in the shot |

Bars grow in one after another and their values count up beside them; a line draws itself from left to right; a pie
sweeps round. When every label of a line chart is a number (years), points sit at their real x, so 1804 to 1927 is
far wider than 2011 to 2022.

## A stat shot

`{ "stat": 8000000000, "label": "people, November 2022", "source": "w" }`: one big number, typed in digit by digit
(big digits that counted up would flicker a large area: a flash risk), its label, and its source.

## Honesty, enforced and not

- Enforced: a source on every chart and stat; bars from zero (`min` on a bar chart is refused); pies with no
  negatives; at most 24 bars or slices.
- Yours to keep: the same units and base year across shots; no axis tricks in prose ("soared" over a 2% rise); say
  when a value is an estimate or a projection; one claim per chart.
