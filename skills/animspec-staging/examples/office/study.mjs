// Run from a project directory. Build the plan from the same poses that are painted.
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {mkdirSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {draw} from './art.mjs';
import {W,H,FRAMES,FPS,shot} from './shot.mjs';
import {audit} from '../../scripts/staging.mjs';
import {reviewVideo} from '../../scripts/review.mjs';

globalThis.Path2D=Path2D;
const out=process.argv[2] || 'office-study';
mkdirSync(out,{recursive:true});
const video=join(out,'office.mp4'), tmp=join(out,'office.unchecked.mp4');
const poses=Array.from({length:FRAMES},(_,i)=>shot(i));
const rehearsal=audit(i=>poses[i],FRAMES);
if(!rehearsal.pass) throw Error(JSON.stringify(rehearsal.checks));
// The projected hand length varies with the drawing and is checked in rehearsal.
const rules=poses[0].checks.filter(r=>r.kind!=='length');
rules.push(
  {id:'Forearm travels inward',kind:'direction',axis:'x',sign:1,min:30,a:'elbow',b:'wrist'},
  {id:'Hand follows forearm',kind:'direction',axis:'x',sign:1,min:45,a:'wrist',b:'finger'},
  {id:'Wrist travel',kind:'step',a:'wrist',tolerance:15},
  {id:'Grip',kind:'touch',a:'finger',b:'contact',tolerance:1,from:54,to:110},
  {id:'Closed',kind:'touch',a:'corner',b:'deck',tolerance:.5,from:102}
);
const plan={width:W,height:H,fps:FPS,frames:FRAMES,audio:false,events:[39,54,58,102,110],
  staging:{rules,samples:poses.map(({anchors,order})=>({anchors,order}))}};
writeFileSync(join(out,'plan.json'),JSON.stringify(plan));
const canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,
  '-r',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','fast',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
const done=once(ff,'close');
try {
  for(const pose of poses){
    ctx.save();
    draw(ctx,pose);
    ctx.restore();
    if(!ff.stdin.write(Buffer.from(ctx.getImageData(0,0,W,H).data))) await once(ff.stdin,'drain');
  }
} finally { ff.stdin.end(); }
if((await done)[0]) throw Error('Office encode failed');
const result=await reviewVideo(tmp,plan,{prefix:video});
if(!result.automatedPass) throw Error(result.issues.join(', '));
renameSync(tmp,video);
console.log('Inspect the motion and review sheet before delivery',video,result.pages);
