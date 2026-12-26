import {camera,surface,hinge,wristPose,plus,lerp,ease} from '../../scripts/staging.mjs';
export const W=1200,H=800,FPS=24,FRAMES=168;
export const beats=[[6,'Rest'],[39,'Reach'],[54,'Contact'],[79,'Close'],[105,'Shut'],[141,'Release']];
const project=camera({cx:600,horizon:178,planeY:640,focal:1820});
const table=surface(), base=surface({y:0,x:14,z:54,yaw:-.07});
const pad=(u,v,h=0)=>project(base(u,v,h));
const lampBase=project(table(384,161)),cupBase=project(table(211,14));
export const deskY=project(table(0,365)).y;
const display=angle=>{
  const flap=hinge(base,{length:193,height:12,angle});
  return (u,f=1)=>project(flap(u,f));
};
const keyboard=[pad(-143,0,12),pad(143,0,12),pad(143,193,12),pad(-143,193,12)];
export function shot(frame,staged=true) {
  const f=frame;
  const travel=ease(f,22,54), fold=ease(f,58,102), leave=ease(f,109,143);
  const turn=ease(f,12,32)-ease(f,116,137);
  const breath=Math.sin(f*.06),lean=travel-leave;
  const body={x:543-26*lean,y:359+breath*2+9*lean};
  const shoulder=plus(body,-118,2);
  const angle=1.77*(1-fold),lid=display(angle);
  const contact=lid(-83);
  const lidCorners=[lid(-143,0),lid(143,0),lid(143),lid(-143)];
  const home={x:446,y:616},miss=staged?{x:0,y:0}:{x:26,y:-34};
  let target=lerp(home,plus(contact,miss.x,miss.y),travel);
  target=lerp(target,home,leave);
  // Keep the elbow out to screen left. First raise the wrist beside the
  // screen, then reach inward over the rim. Reverse the clearance on release.
  const arc=Math.sin(Math.PI*travel), lift=Math.sin(Math.PI*leave);
  target.x-=21*arc+10*lift;
  target.y-=111*arc+42*lift;
  const grip=lean*(1-fold);
  const elbow={x:343+30*grip-22*arc+7*lift-12*Math.sin(Math.PI*ease(f,22,40)),
               y:508+17*grip+3*arc+breath};
  const palm=62+7*grip;
  // The fingers trail the rising wrist and wrap only when the pads arrive.
  const curl=ease(f,47,55)-ease(f,109,117);
  const bend=-.207+.52*grip+.19*arc+.215*lift;
  const handPose=wristPose(elbow,target,palm,bend);
  const {wrist,roll}=handPose;
  const finger=plus(wrist,-palm*Math.cos(roll),-palm*Math.sin(roll));
  const farShoulder=plus(body,106,1);
  const farElbow={x:753-12*lean,y:506+breath};
  const farWrist={x:690,y:563},farTip={x:620,y:583};
  const bot=plus(lampBase,0,staged?0:-28);
  const order=['room','chair','actor','arm','desk','shadows','forearm','computer','hand','mug','robot','grade'];
  if(!staged){order.splice(order.indexOf('desk'),1);order.splice(2,0,'desk');}
  const rest=farTip;
  const anchors={rest,farShoulder,farElbow,farWrist,shoulder,elbow,wrist,finger,contact,bot,support:lampBase,cup:cupBase,
    axle:lidCorners[0],corner:lidCorners[2],deck:keyboard[2]};
  const pin=(id,a,at)=>({id,kind:'pin',a,at,tolerance:.01});
  const checks=[
    {id:'Desk hides waist',kind:'inFront',a:'desk',b:'actor'},
    {id:'Fingers over lid',kind:'inFront',a:'hand',b:'computer'},
    {id:'Robot on desk',kind:'touch',a:'bot',b:'support',tolerance:.5},
    pin('Hinge fixed','axle',keyboard[0]),pin('Cup fixed','cup',cupBase),pin('Resting hand fixed','rest',{x:620,y:583}),
    {id:'Reaching wrist turn',kind:'turn',a:'elbow',b:'wrist',c:'finger',tolerance:32},
    {id:'Resting wrist turn',kind:'turn',a:'farElbow',b:'farWrist',c:'rest',tolerance:36},
    {id:'Hand length',kind:'length',a:'wrist',b:'finger',value:palm,tolerance:.01}
  ];
  if(f>=54&&f<=109)checks.push({id:'Grip meets lid',kind:'touch',a:'finger',b:'contact',tolerance:1});
  if(f>=102)checks.push({id:'Lid stays shut',kind:'touch',a:'corner',b:'deck',tolerance:.5});
  return {f,curl,grip,handPose,palm,staged,anchors,checks,order,body,turn,lean,fold,breath,angle,travel,leave,
    lidCorners,keyboard,pad,lid,project,table,blink:[17,99,145].reduce((b,n)=>Math.max(b,1-Math.abs(f-n)/3),0)};
}
