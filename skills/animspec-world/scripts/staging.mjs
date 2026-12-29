// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// All screen distances are in design pixels. World axes: right, up, away.
const finite = (...v) => {
  if (!v.every(Number.isFinite)) throw new TypeError('Expected finite coordinates');
};
const point = p => finite(p.x,p.y);
export const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const plus = (p,x,y) => ({x:p.x+x,y:p.y+y});
export const mix = (a,b,t) => a+(b-a)*t;
export const lerp = (a,b,t) => ({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
export function ease(t,a,b) {
  if (!(b>a)) throw RangeError('Interval must increase');
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
export function camera({cx,horizon,planeY,focal}) {
  finite(cx,horizon,planeY,focal);
  if (focal<=0 || planeY<=horizon) throw RangeError('Invalid camera');
  return ({x,y=0,z=0})=>{
    finite(x,y,z);
    if (z<=-focal) throw RangeError('Behind camera');
    const scale=focal/(focal+z);
    return {x:cx+x*scale,y:horizon+(planeY-horizon-y)*scale,scale};
  };
}
// A horizontal work plane with a yaw rotation. Local v goes into the set.
export function surface({x=0,y=0,z=0,yaw=0}={}) {
  finite(x,y,z,yaw);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return (u,v,h=0)=>({x:x+u*c+v*s,y:y+h,z:z+v*c-u*s});
}
// A rigid flap can be sampled anywhere along its width and length.
export function hinge(plane,{length,angle,height=0}) {
  finite(length,angle,height);
  if(length<=0) throw RangeError('Invalid length');
  return (u,fraction=1) => plane(u,length*fraction*Math.cos(angle),
    height+length*fraction*Math.sin(angle));
}
// Solve a projected two-bone chain. Never silently stretch to hit a target.
export function reach(root,goal,a,b,side=1) {
  point(root);point(goal);finite(a,b);
  if(Math.min(a,b)<=0 || ![-1,1].includes(side)) throw RangeError('Invalid limb');
  const d=dist(root,goal);
  const ux=d?(goal.x-root.x)/d:1,uy=d?(goal.y-root.y)/d:0;
  const r=Math.max(Math.abs(a-b),Math.min(a+b,d));
  const x=r?(a*a-b*b+r*r)/(2*r):0;
  const y=side*Math.sqrt(Math.max(0,a*a-x*x));
  return {joint:plus(root,ux*x-uy*y,uy*x+ux*y),end:plus(root,ux*r,uy*r),
    error:Math.abs(d-r)};
}
// Block a planar wrist from the direction of the forearm and the intended pad.
// The elbow is a posed guide, not a second IK solution. Use a rig's chosen
// elbow projection, then calculate the cuff and hand in that local basis.
export function wristPose(elbow,target,palm,bend=0) {
  point(elbow);point(target);finite(palm,bend);
  const span=dist(elbow,target);
  if (palm<=0 || span<=palm || Math.abs(bend)>=Math.PI/2)
    throw RangeError('Invalid hand reach');
  const axis=Math.atan2(elbow.y-target.y,elbow.x-target.x);
  const roll=axis+bend;
  const wrist=plus(target,palm*Math.cos(roll),palm*Math.sin(roll));
  const cuff=Math.atan2(elbow.y-wrist.y,elbow.x-wrist.x);
  return {wrist,roll,cuff};
}
// Screen-space change in travel direction. Straight through the wrist is 0°.
export function turnDegrees(a,b,c) {
  point(a);point(b);point(c);
  const d=dist(a,b)*dist(b,c);
  if(!d)throw RangeError('Collapsed joint');
  const cos=((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))/d;
  return Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
}
// Draw order is deliberate. Each painter is isolated from the next.
export function paint(ctx,order,layers) {
  if (new Set(order).size!==order.length) throw Error('Repeated layer');
  for(const id of order){
    if(typeof layers[id]!=='function') throw Error('Missing layer '+id);
    ctx.save();
    try {layers[id](ctx)} finally {ctx.restore()}
  }
}
// A rehearsal is a stream of frame observations. Check rendered anchor positions
// against independent scene constraints, without relying on a particular renderer.
export function inspect({anchors={},order=[],checks,states={},previous={}}) {
  const read=k=>{const p=anchors[k];if(!Object.hasOwn(anchors,k)||!p)throw Error('Missing anchor '+k);point(p);return p};
  if (!Array.isArray(order) || new Set(order).size!==order.length) throw Error('Invalid layer order');
  const ids=new Set();
  return checks.map(rule=>{
    const {id,kind,a,b,tolerance=0}=rule;
    if(typeof id!=='string'||!id.trim()||ids.has(id)) throw Error('Missing or duplicate rule ID');
    ids.add(id);
    finite(tolerance);
    if(tolerance<0)throw RangeError('Negative tolerance');
    let error;
    if(kind==='step'){
      if(!Object.hasOwn(previous,a)) throw Error('Missing previous anchor '+a);
      point(previous[a]);
      error=dist(previous[a],read(a));
    }else if(kind==='direction'){
      const {axis,sign,min=0}=rule;
      finite(min);
      if(!['x','y'].includes(axis)||![1,-1].includes(sign)||min<0) throw Error('Invalid direction');
      error=Math.max(0,min-sign*(read(b)[axis]-read(a)[axis]));
    }else if(kind==='state'){
      if(!Object.hasOwn(states,a)||typeof rule.value!=='string'||tolerance!==0) throw Error('Invalid state '+a);
      error=Number(states[a]!==rule.value);
    }else if(kind==='inFront'){
      if(tolerance!==0) throw Error('Layer order has no tolerance');
      if(!order.includes(a)||!order.includes(b))throw Error('Unknown layer');
      error=Number(order.indexOf(a)<=order.indexOf(b));
    }else if(kind==='touch') error=dist(read(a),read(b));
    else if(kind==='pin'){point(rule.at);error=dist(read(a),rule.at)}
    else if(kind==='length'){finite(rule.value);error=Math.abs(dist(read(a),read(b))-rule.value)}
    else if(kind==='turn') error=turnDegrees(read(a),read(b),read(rule.c));
    else throw Error('Unknown constraint '+kind);
    return {id,kind,error,tolerance,ok:error<=tolerance};
  });
}
export function audit(sample,frames) {
  if (!Number.isInteger(frames)||frames<1) throw RangeError('Expected frame count');
  const stats=new Map();
  for(let i=0;i<frames;i++){
    const results=inspect(sample(i));
    for(const {id,ok,error,kind} of results){
      if(!stats.has(id))stats.set(id,{id,kind,samples:0,failed:0,peak:0});
      const row=stats.get(id);
      row.samples++;
      if(!ok){row.failed++;row.firstFailure??=i;row.lastFailure=i}
      if(error>row.peak){row.peak=error;row.worstFrame=i}
    }
  }
  const checks=Array.from(stats.values());
  return {frames,pass:checks.length>0 && checks.every(c=>!c.failed),checks};
}

// A plan is data only. Intervals are half-open and local to the encoded cut.
export function auditTimeline({samples,rules},frames) {
  if(!Array.isArray(samples)||samples.length!==frames) throw Error('Expected one staging sample per frame');
  if(!Array.isArray(rules)||!rules.length) throw Error('Expected staging rules');
  const ids=new Set();
  for(const {id,kind,from=0,to=frames} of rules){
    if(ids.has(id)) throw Error('Duplicate rule ID '+id);
    ids.add(id);
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||from>=to||to>frames||(kind==='step'&&to-from<2))
      throw Error('Invalid interval for '+id);
  }
  return audit(i=>{
    const sample=samples[i];
    if(!sample || typeof sample!=='object'||Array.isArray(sample)) throw Error('Missing sample '+i);
    const checks=rules.filter(({kind,from=0,to=frames})=>(kind==='step'?from<i:from<=i)&&i<to);
    return {...sample,previous:samples[i-1]?.anchors,checks};
  },frames);
}
