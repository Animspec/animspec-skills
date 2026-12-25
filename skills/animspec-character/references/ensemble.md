# Passing a prop on twos

Give the action a single clock. If a glove is sampled at a held pose but the baton advances every output frame, the baton slides out of the hand. If the throw tracks the moving destination during flight, the baton swerves whenever the catcher dances.

## Rehearse the three catches

Use the character skill's normal project dependencies. Copy its `scripts/` and `examples/ensemble/` into the project, keeping their relative paths. Then run:

```sh
node examples/ensemble/pass.mjs rehearsal.png
```

Each row shows a release, mid-flight and catch. The baton goes from the flame to the boiler, then the smokestack and back. This is a staging study. It writes one PNG and needs no audio or approval files.

- [pass.mjs](../examples/ensemble/pass.mjs) exposes `drawPass(context, seconds)` for an eight-second 960 × 720 stage. Scale or translate the context before drawing the whole cast.
- [cast.mjs](../examples/ensemble/cast.mjs) samples the kit's pose keys and spring. Its Canvas rig makes the glove endpoint available in stage coordinates, even while the shoulder moves. Keep using the Pen workflow for reusable character packs.
- [blocking.mjs](../examples/ensemble/blocking.mjs) contains the drawing clock, prop path and a small landmark interpolator. All three support random access.

## Put it in a scene

1. Place the actors on one floor line. Define each glove as a function of stage time. Use exactly the same function for the wrist and the prop grip. A hop or a reach must move both targets together.
2. Pick the release and impact on the actual track. Round both to the nearest **drawing** before constructing a throw. At 24 fps with a two-frame hold, use `Math.round(seconds * 12) / 12`. Recheck that catch follows release.
3. Construct `toss(fromHand, toHand, release, catchAt, lift)` once. Positive lift is the height above the straight path at its midpoint, in stage units. The arc assumes constant acceleration. It does not simulate collisions. The two hand functions must return fresh points or immutable points.
4. Sample the scene with `drawPass(g, celTime(frame, 24, 2))`. For this example the clock starts at shot frame zero. For an insert cut from the same action, retain the original time offset. A different camera should show the same pose.
5. Check positions just before, on and just after every contact. Inspect the spinning tip as well as the grip. Keep the highest tip inside frame or deliberately stage the exit and return.

For a squash gag, draw matching silhouette landmarks in the same order and winding. In the boiler example try `drawActor(g, players[1], t, { morph: 0.8, pressure: 1 })`. Keep the gauge attached as the shoulders widen. The interpolation handles corresponding polygon points only. Draw a separate pose when parts split, disappear or cross.

Before a full production, follow the usual cast, storyboard and flash checks. Never include someone else's recording in a reusable example.
