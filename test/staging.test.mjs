import {test} from 'node:test';
import assert from 'node:assert/strict';
import {turnDegrees,wristPose,camera,surface,hinge,reach,inspect,audit,dist,paint} from '../packages/kit/src/staging.mjs';
import {FRAMES,shot} from '../skills/animspec-staging/examples/office/shot.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
test('projection preserves horizon and shrinks distant silhouettes',()=>{
 const project=camera({cx:400,horizon:120,planeY:420,focal:600});
 assert.equal(project({x:10,z:600}).scale,.5);
 near(project({x:10,z:600}).y,270);
 near(project({x:10,y:300,z:800}).y,120);
 assert.throws(()=>project({x:0,z:-600}));
});
test('hinge has one stationary edge and one rigid radius in world space',()=>{
 const plane=surface({x:-65,z:8,yaw:.7}),axis=plane(4,0,9);
 for(const angle of [0,.5,1.55,2]){
   const at=hinge(plane,{angle,length:60,height:9}),p=at(4);
   assert.deepEqual(at(4,0),axis);
   near(Math.hypot(p.x-axis.x,p.y-axis.y,p.z-axis.z),60);
   if(!angle)assert.deepEqual(p,plane(4,60,9));
 }
});
test('reach respects bone lengths including folded and unreachable targets',()=>{
 const root={x:2,y:1};
 for(const [x,a,b] of [[0,2,2],[0,2,3],[1,4,1],[4,3,3],[20,4,5]]){
  const goal={x:x+2,y:1};
  for(const sign of [-1,1]){
   const r=reach(root,goal,a,b,sign);
   near(dist(root,r.joint),a);near(dist(r.end,r.joint),b);near(dist(r.end,goal),r.error);
  }
 }
});
test('layer errors fail loudly and restore painter context',()=>{
 let count=0;const ctx={save(){count++},restore(){count--}};
 assert.throws(()=>paint(ctx,['room','room'],{}),/Repeated/);
 assert.throws(()=>paint(ctx,['actor'],{actor(){throw Error('bad drawing')}}),/bad drawing/);
 assert.equal(count,0);
});
test('incorrect inputs cannot silently pass',()=>{
 const s=shot(65);delete s.anchors.finger;
 assert.throws(()=>inspect(s),/Missing/);
 assert.throws(()=>audit(shot,0));
});
test('scene constraints pass across the entire seven-second performance',()=>{
 const report=audit(shot,FRAMES);
 assert.ok(report.pass);assert.equal(report.checks.length,11);
 assert.equal(report.checks.find(r=>r.id==='Grip meets lid').samples,56);
 assert.equal(report.checks.find(r=>r.id==='Lid stays shut').samples,66);
});
test('negative control catches each staged error',()=>{
 const report=audit(i=>shot(i,false),FRAMES);
 assert.deepEqual(report.checks.filter(r=>r.failed).map(r=>r.id),['Desk hides waist','Robot on desk','Grip meets lid']);
});
test('the planted hand, hinge, mug and base remain registered. Elbow stays down and moves smoothly',()=>{
 const first=shot(0);
 for(let f=1;f<FRAMES;f++){
   const {anchors:a}=shot(f);
   for(const k of ['axle','cup','rest','bot']) near(dist(a[k],first.anchors[k]),0);
   assert.ok(a.elbow.y>a.shoulder.y+60);
   assert.ok(dist(a.elbow,shot(f-1).anchors.elbow)<8);
 }
});
test('lid waits for contact, rotates monotonically and remains closed after release',()=>{
 for(let f=1;f<FRAMES;f++){
   const s=shot(f);assert.ok(s.angle<=shot(f-1).angle);
   if(f<=58)near(s.angle,shot(0).angle);
   if(f>=102)near(s.angle,0);
   if(f>=54&&f<=109)near(dist(s.anchors.finger,s.anchors.contact),0);
 }
 assert.ok(dist(shot(141).anchors.finger,shot(141).anchors.contact)>32);
});
test('offset and wrong-layer mutations fail at their source',()=>{
 const s=shot(66);s.anchors.finger.x+=3;s.order.reverse();
 assert.deepEqual(inspect(s).filter(r=>!r.ok).map(r=>r.id),['Desk hides waist','Fingers over lid','Hand length','Grip meets lid']);
});
test('a reversed wrist fails even when the finger still hits the lid',()=>{
 const s=shot(54),a=s.anchors;
 a.elbow={x:a.wrist.x+65,y:a.wrist.y+12};
 const checks=inspect(s);
 assert.equal(checks.find(c=>c.id==='Grip meets lid').ok,true);
 assert.equal(checks.find(c=>c.id==='Reaching wrist turn').ok,false);
 near(turnDegrees({x:1,y:0},{x:2,y:0},{x:1,y:0}),180);
 assert.throws(()=>wristPose({x:1,y:1},{x:2,y:2},72));
});
test('office pose keeps both forearms within range and the reaching cuff aligned',()=>{
 for(let f=0;f<FRAMES;f++){
   const {anchors:a,handPose:h}=shot(f);
   const arm=dist(a.shoulder,a.elbow),forearm=dist(a.elbow,a.wrist);
   assert.ok(arm>120&&arm<180&&forearm>58&&forearm<150);
   assert.ok(dist(a.farWrist,a.farElbow)>75&&dist(a.farWrist,a.farElbow)<100);
   assert.ok(a.farElbow.x>a.farWrist.x&&a.farWrist.x>a.rest.x);
   assert.ok(a.elbow.x<a.wrist.x&&a.wrist.x<a.finger.x);
   near(h.cuff,Math.atan2(a.elbow.y-a.wrist.y,a.elbow.x-a.wrist.x));
   if(f){
    const prev=shot(f-1).anchors;
    assert.ok(dist(prev.wrist,a.wrist)<15);
    assert.ok(dist(prev.farElbow,a.farElbow)<2);
   }
 }
});
test('screen-left arm leads right, clears the corner and curls on arrival',()=>{
 const at=f=>shot(f).anchors;
 for(let f=0;f<FRAMES;f++) {
   const {elbow,wrist,finger}=at(f);
   assert.ok(wrist.x-elbow.x>30 && finger.x-wrist.x>45);
 }
 const approach=Array.from({length:33},(_,i)=>shot(22+i));
 const crossing=approach.find(s=>s.anchors.finger.x>=s.lidCorners[3].x);
 assert.ok(crossing,'hand must travel over the left edge');
 assert.ok(crossing.anchors.wrist.y<crossing.anchors.elbow.y);
 assert.ok(crossing.anchors.finger.y<crossing.lidCorners[3].y-20);
 assert.equal(crossing.curl,0);
 assert.ok(shot(54).curl>.9);
 assert.equal(shot(118).curl,0);
 assert.ok(at(118).finger.y<at(118).contact.y);
});

import {auditTimeline} from '../packages/kit/src/staging.mjs';
import {sampleFrames} from '../packages/kit/src/review.mjs';

test('a platform landing and a prop carried across a cut have separate checks',()=>{
  const samples=Array.from({length:6},(_,i)=>({
    anchors:{toe:{x:2,y:i<2?8:11},case:{x:6,y:3},grip:{x:6,y:3}},
    order:['sky','platform','runner'],states:{case:i<2?'open':'shut'}
  }));
  const rules=[
    {id:'foot plant',kind:'pin',a:'toe',at:{x:2,y:11},from:2,to:4},
    {id:'carry',kind:'touch',a:'case',b:'grip'},
    {id:'depth',kind:'inFront',a:'runner',b:'platform'},
    {id:'latched through cut',kind:'state',a:'case',value:'shut',from:2}
  ];
  const run=()=>auditTimeline({samples,rules},6);
  assert.ok(run().pass);
  samples[3].anchors.toe.x++;
  samples[4].states.case='open';
  samples[5].anchors.case.y--;
  samples[1].order.reverse();
  const report=run();
  assert.equal(report.pass,false);
  assert.deepEqual(report.checks.map(c=>[c.id,c.firstFailure]).sort(),
    [['carry',5],['depth',1],['foot plant',3],['latched through cut',4]]);
});

test('screen direction is shot-specific and independent of joint angle',()=>{
  const anchors={root:{x:0,y:0},tip:{x:-5,y:0}};
  const rule={id:'point',kind:'direction',axis:'x',sign:-1,min:3,a:'root',b:'tip'};
  assert.ok(inspect({anchors,checks:[rule]})[0].ok);
  assert.equal(inspect({anchors,checks:[{...rule,sign:1}]})[0].ok,false);
  assert.throws(()=>inspect({anchors,checks:[{...rule,sign:0}]}),/direction/);
});

test('empty, out-of-range or missing observations cannot pass a timeline',()=>{
  const r={id:'state',kind:'state',a:'switch',value:'on'};
  const run=rules=>auditTimeline({samples:[{states:{switch:'on'}}],rules},1);
  for(const rules of [[],[r,r],[{...r,from:1}],[{...r,to:2}],[{...r,from:0.5}]]) assert.throws(()=>run(rules));
  assert.throws(()=>auditTimeline({samples:[],rules:[r]},1),/one staging sample/);
  assert.throws(()=>auditTimeline({samples:[{}],rules:[r]},1),/Invalid state/);
});

test('review samples both sides of cuts and clips at the first and last frame',()=>{
  assert.deepEqual(sampleFrames(1,[0]),[0]);
  const frames=sampleFrames(100,[0,60,60,99]);
  for(const f of [0,1,59,60,61,98,99]) assert.ok(frames.includes(f));
  assert.equal(new Set(frames).size,frames.length);
  assert.throws(()=>sampleFrames(100,[100]),/Invalid event/);
});

test('a discontinuity is allowed on a cut but a one-frame jump inside a shot fails',()=>{
  const samples=[1,2,3,100,101,102].map(x=>({anchors:{sign:{x,y:0}}}));
  const rule={kind:'step',a:'sign',tolerance:2};
  const rules=[{...rule,id:'wide',to:3},{...rule,id:'close',from:3}];
  assert.ok(auditTimeline({samples,rules},6).pass);
  samples[4].anchors.sign.x=140;
  const report=auditTimeline({samples,rules},6);
  assert.deepEqual(report.checks.map(r=>r.failed),[0,2]);
  assert.equal(report.checks[1].firstFailure,4);
  assert.throws(()=>auditTimeline({samples,rules:[{...rule,id:'empty',to:1}]},6),/interval/);
});
