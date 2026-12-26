# Layer documents

Import `createLayers` from `scripts/layers.mjs`. The module runs on Node and uses a Canvas 2D context.
The layer tree is plain data. Drawing and mask functions are trusted code provided by the project.

```js
import {createCanvas, Path2D} from '@napi-rs/canvas'
import {createLayers} from './scripts/layers.mjs'
const canvas = createCanvas(640, 360)
const scene = createLayers([
  {id:'wall',paint:'wall',parallax:0.6},
  {id:'opening',mask:'pane',parallax:0.6,children:[
    {id:'sky',paint:'blue',parallax:0.1}
  ]}
], {
  createCanvas,
  painters:{
    wall(ctx){ctx.fillStyle='#29394a';ctx.fillRect(-80,-40,800,440)},
    blue(ctx){ctx.fillStyle='#83cbea';ctx.fillRect(-80,-40,800,440)}
  },
  masks:{pane(){const p=new Path2D();p.rect(80,50,240,200);return p}}
})
const view=scene.render(canvas.getContext('2d'),{frame:12},{panX:24})
console.log(view.order,view.project('opening',{x:80,y:50}))
const muted=scene.edit({sky:{opacity:0.7}})
```

## Fields

| Field | Meaning |
|---|---|
| id | Unique across the tree. Start with a letter, then letters, digits, dash or underscore. |
| paint or children | One painter name or one nonempty array of nodes, back to front. |
| visible, locked | Default true and false respectively. Hidden nodes skip their subtree. Lock prevents patches to the node and its descendants. A parent transform still moves the whole group. |
| x, y, rotation, scale | Local translation in design pixels, clockwise radians, positive uniform scale. Rotation and scaling are about the local origin. Children inherit the parent transform. |
| parallax | Nonnegative absolute pan multiplier. Inherits from the parent, default 0 at root. Set the action plane to 1. Zoom applies to the whole scene. |
| mask | Registered function returning a Path2D in local space. A group clip stays with its parent while children pan within it. |
| opacity | 0 through 1. Default 1. Zero skips the subtree. Fractional opacity flattens the group first. |
| blend | source-over (default), screen, multiply, overlay, darken, lighten or soft-light. |

## Calls and limits

- `createLayers(tree,{painters,masks,createCanvas})` validates names and fields and copies the tree.
  Supply a canvas factory for isolated opacity or blending. A full-size scratch surface is reused per
  nesting depth. Ordinary groups draw directly. A group with blending or fractional opacity is isolated.
- `scene.render(ctx,state,{panX,panY,zoom,flat,hidden})` draws into a fresh or cleared, unscaled target.
  Positive pan moves content right or down in design pixels. Zoom is centered on the canvas. Use
  `flat:true` for a baseline or `hidden:['id']` to inspect behind a layer without modifying the document.
  Painters receive (ctx,state,id) synchronously. Masks receive (state,id). Balance save/restore inside painters.
- The result gives `order` of painted leaf IDs and `project(id,{x,y})` for any drawn node. Projection
  maps layer-local coordinates into output pixels. Supply visible artwork anchors in the same local units.
  Clipping does not change coordinates. An anchor inside a hidden part of a drawing still needs visual inspection.
- `scene.document()` returns a copy. `scene.edit({id:{...fields}})` returns a new scene. Invalid changes
  throw together. Edit display fields only. To reorder, replace a painter, change a lock or restructure a set,
  revise the source document deliberately and recompile. Locks aid editing and provide no file access control.
- This version supports path masks, uniform transforms and 2D depth. PSD import, bitmap alpha masks,
  automatic segmentation and a 3D camera are outside this version.
