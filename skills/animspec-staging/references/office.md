# Night office

**Silent read** — The operator ends the session by closing her laptop. The robot reacts. Her free hand, mug and the laptop base stay planted.

The seven-second rehearsal has a negative control. Call `shot(frame,false)` to reproduce the errors. Both versions reuse the same actor, camera, room and laptop motion. The control deliberately puts the actor in front of the desktop, raises the robot by 28 design pixels and offsets the grip by (+26, −34). The staged version adds contact shadows, changes the robot's case shading and applies shared room colour. The offset values describe this experiment only.

The registration points in [shot.mjs](../examples/office/shot.mjs) are used by [art.mjs](../examples/office/art.mjs). Design space is 1200 × 800. A cool window on the left and warm desk bounce unify the scene. The desk hides the waist. The forearm is drawn behind the lid and fingers wrap over it. The free hand stays at (620,583), partially hidden behind the laptop. The chair back is a visual guide. The seat and lower body are outside the frame.

| Frames, zero based | What to inspect |
|---|---|
| 0–21 | Rest and early gaze shift. The operator looks towards the laptop. |
| 22–53 | The elbow stays to screen left. The forearm points right, the wrist lifts and the fingers curl only as the hand settles on the rim. |
| 54–57 | Index pad locates the top edge before the lid moves. |
| 58–102 | Lid rotates about its long edge. Inspect the moving grip and elbow. |
| 103–109 | The hand holds contact on the closed lid. |
| 110–167 | Hand withdraws. The robot reacts. The closed lid persists. |

The reaching elbow follows an authored screen path and the hand rotates from the elbow-to-contact direction. The cuff follows the forearm. Both arms have a projected turn check. The thresholds (32° reaching, 36° planted) apply only to this shot. The office tests also bound projected arm lengths and motion between frames. This is a 2D drawing with authored foreshortening. The tests cannot see skin contours, fabric or finger collisions.

**Handoff exercise** — Change the laptop yaw in a copy of the scene. Keep the hinge, keyboard and lid tied to the same local plane. Run the tests and inspect the contact poses. A second scene should use a different pivot and surface, such as an upright cupboard door. The current hinge helper assumes a horizontal axis.

Run [the study](../examples/office/study.mjs) to make the corrected video, plan and review artifacts.
Inspect the same export again with `node scripts/review.mjs office-study/office.mp4 office-study/plan.json`.
For the negative control, run `audit(i=>shot(i,false),168)`. Expect desk depth, robot support and grip failures.
