# From Red to Green

Use the [OTIO package](https://github.com/Animspec/otio) checkout and its examples/from-red-to-green folder. Run npm ci there at the package root. Set OTIO to the absolute checkout directory and SKILL to this skill folder. Run these commands in a new work directory.

```sh
cli="$OTIO/dist/cli.js"
example="$OTIO/examples/from-red-to-green"
node "$cli" export "$example/shots.json" --fps 24 --out full.otio
node "$cli" import full.otio --out edit.json
node "$SKILL/scripts/editor.mjs" audit edit.json
node "$SKILL/scripts/editor.mjs" cut edit.json "$example/keep.json" short.json
node "$cli" export short.json --out short.otio
node "$cli" diff full.otio short.otio > changes.json
```

The full two minutes contain twenty six-second cards. Five cards survive in the 30-second cut. Confirm 2,880 and 720 frames at 24 fps. A missing reference is expected on this paper edit. Keep the source revision and omitted troubleshooting details in the accompanying notes. The change report lists the source and destination for each moved, added or removed ID.

For a returned OTIO file use validate then import. Check source starts against the original media, verify linked files manually and review every offline ID. Director production.json contains section boundaries in seconds. Import produces an editorial draft. Rebuild production.json from reviewed treatment and board changes with Director. For a locked edit, send a timing note directly to the owning skill instead.
