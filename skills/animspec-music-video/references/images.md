# Your own images

`image` shows a PNG: a painted set, a character pose, a photo you have the rights to.

1. Make or collect the PNGs. Ids: lowercase letters, digits and `-`, starting with a letter, at most 16 characters.
2. Declare each in the spec with its digest and integer size:

```bash
shasum -a 256 art/hero.png        # sha256
node -e 'import("@napi-rs/canvas").then(async ({ loadImage }) => { const i = await loadImage("art/hero.png"); console.log(i.width, i.height) })'
```

```json
{ "assets": { "hero": { "sha256": "<64 hex>", "width": 640, "height": 360 } },
  "layers": [ { "type": "image", "asset": "hero", "fit": "contain", "drive": "none" } ] }
```

3. Tell the renderer where they are: `"assets": "art"` in the project file (`look.mjs` uses `"assetsDir"`). A file whose
   digest doesn't match is refused.

- The art keeps its own colours only with `creative`. `colour: "palette"` maps it to the palette.
- For pixel art, `smoothing: "nearest"` (the default); for painted art, `"smooth"`.
- Large or many images cost render time; reuse one sheet with `sheetCols`, `sheetRows` and `frameStart`.
