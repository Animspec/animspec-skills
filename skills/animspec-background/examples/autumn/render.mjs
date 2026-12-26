// A silent performance test. No external artwork, audio or network required.
import {createCanvas} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {reviewVideo} from '../../scripts/review.mjs';
import {W,H,FPS,FRAMES} from '../cafe/cafe.mjs';
import {autumnScene,renderFrame} from './autumn.mjs';
import {dist} from '../../scripts/staging.mjs';

const out=process.argv[2]||'out';
mkdirSync(out,{recursive:true});
const file=join(out,'Autumn-at-Porchlight'),tmp=file+'.unchecked.mp4',final=file+'.mp4';
const scene=autumnScene(),canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
const rules=[
  {id:'Glass behind trim',kind:'inFront',a:'trim',b:'glints'},
  {id:'Train behind bridge',kind:'inFront',a:'bridge',b:'train'},
  {id:'Alba passes the bench',kind:'inFront',a:'alba',b:'porch'},
  {id:'Alba behind the lamp',kind:'inFront',a:'lamp',b:'alba'},
  {id:'Camera and gait',kind:'step',a:'hip',tolerance:6.5},
  {id:'Dry street',kind:'state',a:'weather',value:'dry'}
];
for(const key of ['near','back']){
  const off=key==='near'?0:14;
  for(let start=-off;start<FRAMES;start+=28){
    rules.push({id:key+' plant '+start,kind:'touch',a:key,b:key+'Ref',from:Math.max(start,0),to:Math.min(start+15,FRAMES),tolerance:.01})
  }
  rules.push({id:key+' thigh',kind:'length',a:key+'Hip',b:key+'Knee',value:73*1.09,tolerance:.01},
    {id:key+' calf',kind:'length',a:key+'Knee',b:key+'Ankle',value:73*1.09,tolerance:.01})
}
const samples=[];
const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,
  '-r',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-threads','4','-preset','fast',
  '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
const done=once(ff,'close');
let maxSlip=0,stanceSamples=0;
try{
  for(let f=0;f<FRAMES;f++){
    const {project,order,alba}=renderFrame(scene,ctx,f);
    const anchors={hip:project('alba',{x:alba.x,y:alba.floorY+alba.bob})};
    for(const key of ['near','back']){
      const foot=alba[key],off=key==='near'?0:14;
      const start=Math.floor((f+off)/28)*28-off;
      anchors[key]=project('alba',foot.sole);
      anchors[key+'Ref']=project('street',{x:-124+4.25*(start+7),y:582-(off?3:0)});
      for(const joint of ['hip','knee','ankle']){
        anchors[key+joint[0].toUpperCase()+joint.slice(1)]=project('alba',{x:alba.x+foot[joint].x,y:alba.floorY+foot[joint].y});
      }
      if(foot.stance){stanceSamples++;maxSlip=Math.max(maxSlip,dist(anchors[key],anchors[key+'Ref']))}
    }
    const weather=order.some(k=>['water','lampGlow','ripples','showers'].includes(k))?'wet':'dry';
    samples.push({anchors,order,states:{weather}});
    if(f===145)writeFileSync(file+'.png',canvas.toBuffer('image/png'));
    const pixels=Buffer.from(ctx.getImageData(0,0,W,H).data);
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw Error('Unpainted pixel at '+f);
    if(!ff.stdin.write(pixels))await once(ff.stdin,'drain');
  }
} finally {ff.stdin.end()}
if((await done)[0])throw Error('Encoding failed');
const plan={width:W,height:H,fps:FPS,frames:FRAMES,audio:false,events:[59,145,170,246,330],staging:{rules,samples}};
writeFileSync(file+'.plan.json',JSON.stringify(plan));
const report=await reviewVideo(tmp,plan,{prefix:final});
if(!report.automatedPass)throw Error(report.issues.join(', '));
renameSync(tmp,final);
console.log({maxSlip,stanceSamples,checks:rules.length,file:final,pages:report.pages});
