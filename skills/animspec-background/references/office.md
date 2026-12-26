# Office rehearsal

The approved action lasts 168 frames at 24 fps. A seated operator closes a laptop.
The [layer document](../examples/office/set.json) splits the room into walls, a masked opening,
three rows of buildings, window trim, shelves and ambient light. The [edit](../examples/office/dawn.json)
switches three visibility flags. The deliberate limit is the exterior. The interior grade stays unchanged.

The [shot](../examples/office/shot.mjs) retains the approved motion. [Painters](../examples/office/art.mjs)
own the artwork. [Scene setup](../examples/office/office.mjs) projects the actual contact points and
separate targets into camera space. The [study](../examples/office/study.mjs) encodes and reviews both looks.

Inspect frames 0 and 167 for exposed edges, 39 for clearance, 54 for grip, 58 for movement onset,
102 for closure, and 110 for release. The camera moves from +68 to −68 design pixels at 1.16× zoom.
Try toggling the skyline or hiding the desk using the hidden view option. A patch to the hand should fail
because the performance is locked. To test a new location, replace the wall and exterior painters, update
the aperture, and rerun the projected checks with the same performance.

The [viewer builder](../examples/office/viewer.mjs) embeds this example in an offline HTML file. Open
the generated Office-background.html to scrub, play, switch lighting or compare flat and layered pan.
Temporary visibility overrides let you inspect the action even when its authoring controls are locked.
