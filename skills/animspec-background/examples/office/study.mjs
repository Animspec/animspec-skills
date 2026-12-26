// node examples/office/study.mjs out [night|dawn]
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {mkdirSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {W,H,FRAMES,FPS,shot} from './shot.mjs';
import {office,observe,cameraAt} from './office.mjs';
import {reviewVideo} from '../../scripts/review.mjs';
import {audit} from '../../scripts/staging.mjs';

globalThis.Path2D=Path2D;
const [out='office-study',variant='night']=process.argv.slice(2);
if(!['night','dawn'].includes(variant))throw Error('Choose night or dawn');
mkdirSync(out,{recursive:true});
const scene=office(createCanvas)[variant];
const file=join(out,variant),video=file+'.mp4',tmp=file+'.unchecked.mp4';
const canvas=createCanvas(W,H),ctx=canvas.getContext('2d'),samples=[];
const rehearsal=audit(shot,FRAMES);
if(!rehearsal.pass)throw Error('Check the source poses');
const rules=shot(0).checks.filter(r=>r.kind!=='length').map(r=>r.kind==='pin'?
  {id:r.id,kind:'touch',a:r.a,b:r.a+'Target',tolerance:r.tolerance}:r);
rules.push(
  {id:'Forearm inward',kind:'direction',axis:'x',sign:1,min:30,a:'elbow',b:'wrist'},
  {id:'Hand follows',kind:'direction',axis:'x',sign:1,min:45,a:'wrist',b:'finger'},
  {id:'Wrist travel',kind:'step',a:'wrist',tolerance:20},
  {id:'Grip',kind:'touch',a:'finger',b:'contact',tolerance:1,from:54,to:110},
  {id:'Closed',kind:'touch',a:'corner',b:'deck',tolerance:.5,from:102},
  {id:'Window masks city',kind:'inFront',a:'frame',b:'near'},
  {id:'Lid covers sleeve',kind:'inFront',a:'computer',b:'forearm'}
);
const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,
  '-r',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','fast',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
const done=once(ff,'close');
try{
  for(let f=0;f<FRAMES;f++){
    ctx.clearRect(0,0,W,H);
    const s=shot(f),view=scene.render(ctx,s,cameraAt(f));
    samples.push(observe(s,view));
    const bytes=Buffer.from(ctx.getImageData(0,0,W,H).data);
    for(let i=3;i<bytes.length;i+=4)if(bytes[i]!==255)throw Error('Unpainted pixel at frame '+f);
    if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');
  }
} finally {ff.stdin.end()}
if((await done)[0])throw Error('Office encode failed');
const plan={width:W,height:H,fps:FPS,frames:FRAMES,audio:false,events:[39,54,58,102,110],staging:{rules,samples}};
writeFileSync(file+'.plan.json',JSON.stringify(plan));
const result=await reviewVideo(tmp,plan,{prefix:video});
if(!result.automatedPass)throw Error(result.issues.join(', '));
renameSync(tmp,video);
console.log('Inspect the motion and sheets before delivery',video,result.pages);
