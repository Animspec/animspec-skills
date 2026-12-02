# Math shots

| Shot | Draws |
|---|---|
| `{ "ncube": 4, "plane": "xw", "speed": 0.12, "size": 0.5 }` | the n-cube (3-6 dimensions) rotating in one plane (`xy`, `xz`, `yz`, `xw`, `yw`, `zw`, `wv`), projected down with perspective; edges along the newest dimension in the accent colour (`"accentNew": false` to stop); a line naming its vertices and edges (`"label": false` to hide) |
| `{ "plot": ["sin(x)", "cos(x)"], "domain": [-6.28, 6.28], "range": [-1.5, 1.5], "draw": 0.8, "label": "..." }` | up to three functions of `x` on a grid with round, labelled ticks; `draw`: the curves draw on over that fraction of the shot |
| `{ "parametric": { "x": "sin(3*t)", "y": "sin(2*t)" }, "t": [0, 6.2832], "draw": 0.9 }` | a curve traced by a moving point (Lissajous figures, spirals, roses) |
| `{ "pendulum": { "length": 1, "angle": 30, "damping": 0.05, "g": 9.81 }, "period": true }` | a pendulum integrated step by step (RK4, 240 steps a second), with a motion trail; `period` prints T = 2π√(L/g) |
| `{ "sort": "insertion", "values": [5, 2, 9, 1, 6, 3] }` | bubble, insertion, selection or merge sort: every comparison and move recorded, then played across the shot; the pair being compared lit |
| `{ "equation": "V = 2^n", "note": "..." }` | an equation typed in; `a^b` and `a^{b+1}` are raised |

## Expressions

`+ - * / ^`, brackets, unary minus, numbers, `pi`, `e`, the variable (`x` for plots, `t` for parametric), and
`sin cos tan asin acos atan sinh cosh tanh sqrt abs exp log` (base 10) `ln floor ceil sign`. `2x` and `2sin(x)`
multiply. Anything else is refused before rendering: expressions are parsed, never run as code.

## Accuracy

- The n-cube has exactly 2^n vertices and n·2^(n−1) edges; the label says so.
- The pendulum is the full equation, not the small-angle one, so large swings run slower than 2π√(L/g); say so if the
  narration quotes the formula with a big angle.
- A sort's step count is the algorithm's own; the counter shows it.
