# Scripts

Every file in this skill's `scripts/` folder is a copy of `packages/kit/src`, written by `npm run sync`.
Edit the kit, then sync; `npm test` fails if a copy is stale. Do not edit the copies here.

The sprite skill adds these to the kit (every skill receives them): `sprite-lib.mjs`, `sprite.mjs`,
`sprite-preview.mjs`, `doctor.mjs`, `tiles-lib.mjs`, `tilemap.mjs`, `fx.mjs`, `scene.mjs`. It also uses the existing
`pixels`, `art`, `stage`, `font`, `pack`, `check-flash`, `contact-sheet`, `render`, `analyze`, `track` and `lib`
scripts. The rest of the kit comes along because the repo syncs the whole kit into every skill.

The examples (`examples/*.mjs`) import `../scripts/sprite-lib.mjs`, which is how a project script imports the skill.
