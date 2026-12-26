// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// A layer document contains data only. Supply trusted, synchronous Canvas painters separately.
const editable = new Set(["visible","opacity","blend","mask","x","y","scale","rotation","parallax"]);
const blends = new Set(["source-over","multiply","screen","overlay","darken","lighten","soft-light"]);
const validName = key => typeof key === "string" && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key);
const lookup = (table,key) => validName(key) && Object.hasOwn(table,key) && typeof table[key] === "function";
const check = (ok,message) => { if (!ok) throw new TypeError(message); };
const record = v => v && typeof v === "object" && !Array.isArray(v);

/** Compile a back-to-front tree of groups and painted leaves. No renderer dependency. */
export function createLayers(document, {painters, masks = {}, createCanvas} = {}) {
  check(record(painters) && record(masks), "Provide painter and mask registries");
  const tree = structuredClone(document), names = new Map(), buffers = [];
  function validate(list, parentLocked = false) {
    check(Array.isArray(list) && list.length, "Expected a nonempty layer list");
    for (const n of list) {
      check(record(n) && validName(n.id) && !names.has(n.id), "Invalid or duplicate layer " + n?.id);
      const id = n.id;
      names.set(id, parentLocked || !!n.locked);
      for (const k of Object.keys(n))
        check(editable.has(k) || ["id","paint","children","locked"].includes(k), id + ": unknown field " + k);
      for (const k of ["visible","locked"]) if (k in n) check(typeof n[k] === "boolean",id + ": invalid " + k);
      for (const k of ["opacity","x","y","scale","rotation","parallax"])
        if (k in n) check(Number.isFinite(n[k]),id + ": invalid " + k);
      check(!(n.opacity < 0 || n.opacity > 1 || n.scale <= 0 || n.parallax < 0),id + ": out of range");
      if ("blend" in n) check(blends.has(n.blend), id + ": unsupported blend");
      if ("mask" in n) check(lookup(masks,n.mask), id + ": unknown mask " + n.mask);
      check(("children" in n) !== ("paint" in n),id + ": specify paint or children");
      if ("children" in n) validate(n.children,names.get(id));
      else check(lookup(painters,n.paint),id + ": unknown painter " + n.paint);
      if (isolated(n)) check(typeof createCanvas === "function",id + ": opacity and blending require createCanvas");
    }
  }
  function isolated(n) {
    return (n.opacity !== undefined && n.opacity !== 1 && n.opacity !== 0) ||
      (n.blend !== undefined && n.blend !== "source-over");
  }
  validate(tree);
  function edit(changes) {
    check(record(changes),"Expected patches keyed by layer ID");
    for (const [id,delta] of Object.entries(changes)) {
      check(names.has(id),"Unknown layer " + id);
      check(!names.get(id),"Locked layer " + id);
      check(record(delta) && Object.keys(delta).every(k => editable.has(k)), "Invalid patch for " + id);
    }
    const copy = structuredClone(tree);
    function visit(nodes) {
      for (const n of nodes) {
        if (Object.hasOwn(changes,n.id)) Object.assign(n,changes[n.id]);
        if (n.children) visit(n.children);
      }
    }
    visit(copy);
    return createLayers(copy,{painters,masks,createCanvas});
  }

  // Matrices are absolute in output pixels. Parallax is an absolute pan multiplier,
  // even for children inside a rotated group. Parent clips stay with the parent.
  function render(ctx, state, {panX=0,panY=0,zoom=1,flat=false,hidden=[]} = {}) {
    check([panX,panY,zoom].every(Number.isFinite) && zoom>0,"Invalid camera");
    check(typeof flat === "boolean" && Array.isArray(hidden) && hidden.every(id=>names.has(id)), "Invalid view");
    const w=ctx.canvas.width, h=ctx.canvas.height, order=[], transforms=new Map(), skip=new Set(hidden);
    const root=[zoom,0,0,zoom,w*(1-zoom)/2,h*(1-zoom)/2];
    function paintNode(dst,n,parent,depth,level) {
      if (skip.has(n.id) || n.visible === false || n.opacity === 0) return;
      const [a,b,c,d,e,f]=parent, {x=0,y=0,scale=1,rotation=0}=n;
      const k=flat ? 1 : n.parallax ?? depth, dx=zoom*(k-depth)*panX, dy=zoom*(k-depth)*panY;
      const u=scale*Math.cos(rotation), v=scale*Math.sin(rotation);
      const matrix=[a*u+c*v,b*u+d*v,c*u-a*v,d*u-b*v,e+a*x+c*y+dx,f+b*x+d*y+dy];
      transforms.set(n.id,matrix);
      let target=dst, surface;
      if (isolated(n)) {
        surface=buffers[level];
        if (!surface || surface.width!==w || surface.height!==h)
          surface=buffers[level]=createCanvas(w,h);
        target=surface.getContext("2d");
        target.resetTransform();
        target.clearRect(0,0,w,h);
      }
      target.save();
      try {
        target.setTransform(...matrix);
        target.beginPath();
        if (n.mask) target.clip(masks[n.mask](state,n.id));
        if (n.children) for (const child of n.children) paintNode(target,child,matrix,k,level+1);
        else {
          painters[n.paint](target,state,n.id);
          order.push(n.id);
        }
      } finally { target.restore(); target.beginPath(); }
      if (surface) {
        dst.save();
        try {
          dst.resetTransform();
          dst.globalAlpha=n.opacity ?? 1;
          dst.globalCompositeOperation=n.blend ?? "source-over";
          dst.drawImage(surface,0,0);
        } finally { dst.restore(); }
      }
    }
    for (const n of tree) paintNode(ctx,n,root,0,0);
    function project(id,point) {
      check(transforms.has(id),"Layer not drawn: " + id);
      check(Number.isFinite(point?.x) && Number.isFinite(point?.y),"Invalid point");
      const [a,b,c,d,e,f]=transforms.get(id);
      return {x:a*point.x+c*point.y+e,y:b*point.x+d*point.y+f};
    }
    return {order,project};
  }
  return Object.freeze({render,edit,document:()=>structuredClone(tree)});
}
