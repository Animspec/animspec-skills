# Geometry API

Import named exports from `scripts/staging.mjs`. The module uses no drawing dependency. World x goes right, y up and z away. Screen x goes right and y down. Use radians and design pixels. Choose a tolerance in the same units and scale all layers together for delivery.

| Function | Result |
|---|---|
| `camera({cx,horizon,planeY,focal})` | Perspective projector. Call with a world point to obtain x, y and scale. The reference plane crosses planeY at z=0. |
| `surface({x,y,z,yaw})` | Rotated horizontal support. Call with local width, depth and optional height. |
| `hinge(plane,{length,angle,height})` | Sample a flap from its width coordinate and fraction along the flap. Zero angle is closed. |
| `wristPose(elbow,target,palm,bend)` | Choose a wrist between a posed elbow and the target with a small optional bend in radians. Returns wrist, hand roll and cuff angle. |
| `turnDegrees(a,b,c)` | Projected direction change through joint b in degrees. Straight through measures zero. |
| `reach(root,goal,a,b,side)` | Two-link planar IK. Returns joint, end and unreachable distance. Side is +1 or −1. |
| `paint(context,order,layers)` | Invoke named painters back to front under save/restore. |
| `inspect({anchors,order,checks})` | One record per active rule with id, kind, error, tolerance and ok. |
| `audit(sample,frames)` | Call sample with every integer frame from zero. Return pass and per-rule counts and peaks. |

Use unique stable rule IDs. For turn, supply three anchor names a, b, c and a tolerance in degrees. For touch and length specify anchor names a and b. Length also needs a target value. Pin compares a to an independent point at. For inFront, name layers a and b, with a drawn later. Leave layer tolerance at zero. Geometry validity depends on the constraints declared by the author. Write a test for each required interval.

```js
import {audit,camera,surface,hinge} from './scripts/staging.mjs'
const project=camera({cx:600,horizon:178,planeY:640,focal:1820})
const plane=surface({x:-304,z:88,yaw:0.66})
const axis=project(plane(0,0,12))
const report=audit(frame=>{
  const lid=hinge(plane,{length:193,height:12,angle:1.7*(1-frame/23)})
  return {
    anchors:{pivot:project(lid(0,0))},
    order:['torso','desk'],
    checks:[
      {id:'fixed pivot',kind:'pin',a:'pivot',at:axis,tolerance:0.1},
      {id:'waist hidden',kind:'inFront',a:'desk',b:'torso'}
    ]
  }
},24)
console.log(report)
```

## Final review plan

Use `"review": "plan.json"` in a project for `render.mjs`. The path is relative to the project.
For a standalone encode run `node scripts/review.mjs final.mp4 plan.json`. Without a plan this CLI
screens for flashes, reports stream properties and samples the cut. It cannot infer intent.

Example plan for a six-second silent shot at 24 fps with a cut at frame 86.

    {"width":1280,"height":720,"fps":24,"frames":144,"audio":false,"events":[23,49,86]}

Use constant frame rate. Frame 0 is the first frame of this output, even for a mid-song excerpt.
Each provided expectation must match. Add every important cut and contact to events. The reviewer samples
the first and last frames, distributed frames and the neighbors of events and failed checks. Exit 3 means
a failed check. Invalid data also exits nonzero. Read the current report and the pages it lists.
After remuxing or cropping, update expectations and run again. Regenerate samples after retiming or redrawing.

For physical action, add `staging: {samples, rules}` from the renderer. See the [working plan](../examples/office/study.mjs).
One sample per frame contains named `anchors`, back-to-front `order` and any string-valued `states`.
Write rules against the intended action independently of the measured values. Each has a unique id.
Use inclusive `from` and exclusive `to`, defaulting to the entire output. Example rules for different shots follow.

    {"id":"steady pan","kind":"step","a":"sign","tolerance":12,"from":0,"to":86}
    {"id":"plant","kind":"pin","a":"sole","at":{"x":90,"y":200},"tolerance":1,"from":12,"to":19}
    {"id":"hold","kind":"touch","a":"handle","b":"palm","tolerance":2,"from":23,"to":49}
    {"id":"point left","kind":"direction","a":"root","b":"tip","axis":"x","sign":-1,"min":6,"from":32,"to":40}
    {"id":"case stays latched","kind":"state","a":"case","value":"shut","from":80}

Step limits displacement per frame for adjacent pairs inside its interval. Give each shot its own interval
so a camera cut does not count as a jump. Direction checks the signed separation of b from a. Use +1 for right or down and −1 for left or up.
Pin in a fixed camera. With a moving camera compare to a separately projected support via touch.
Use state for continuity across cuts where raw screen positions change. Check intentional smear frames,
occlusion and foreshortening in their own intervals. A state is the one used to draw the prop.
Keep the plan with the exact render that produced it. A matching frame count alone cannot prove provenance.
