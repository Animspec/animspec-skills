// A silent, reproducible background rehearsal. No external media or network required.
import {createCanvas} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {reviewVideo} from '../../scripts/review.mjs';
import {createCafe,viewAt,W,H,FPS,FRAMES} from './cafe.mjs';

const out=process.argv[2] || 'cafe-study';
mkdirSync(out,{recursive:true});
const final=join(out,'porchlight.mp4'),tmp=join(out,'porchlight.unchecked.mp4');
const scene=createCafe(),canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
const controls=[
  {id:'Glass behind trim',kind:'inFront',a:'trim',b:'glints'},
  {id:'Train behind bridge',kind:'inFront',a:'bridge',b:'train'},
  {id:'Porch in front of glass',kind:'inFront',a:'porch',b:'trim'},
  {id:'Streetlight reflection',kind:'touch',a:'lamp',b:'lampGlow',tolerance:.01},
  {id:'Shop reflection',kind:'touch',a:'sign',b:'water',tolerance:.01},
  {id:'Camera travel',kind:'step',a:'sign',tolerance:.5}
];
const samples=[];
const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,
  '-r',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-threads','3','-preset','fast',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
const done=once(ff,'close');
try{
  for(let f=0;f<FRAMES;f++){
    ctx.clearRect(0,0,W,H);
    const {project,order}=scene.render(ctx,{t:f/FPS},viewAt(f));
    const anchors={};
    for(const [id,x] of [['lamp',125],['lampGlow',125],['sign',1016],['water',1016]])
      anchors[id]=project(id,{x,y:604});
    samples.push({anchors,order});
    if(f===96)writeFileSync(join(out,'porchlight.png'),canvas.toBuffer('image/png'));
    const pixels=Buffer.from(ctx.getImageData(0,0,W,H).data);
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw Error('Unpainted pixel at '+f);
    if(!ff.stdin.write(pixels))await once(ff.stdin,'drain');
  }
} finally {ff.stdin.end()}
if((await done)[0])throw Error('Cafe encode failed');
const plan={width:W,height:H,fps:FPS,frames:FRAMES,audio:false,events:[48,96,192,288],staging:{rules:controls,samples}};
writeFileSync(join(out,'porchlight.plan.json'),JSON.stringify(plan));
const report=await reviewVideo(tmp,plan,{prefix:final});
if(!report.automatedPass)throw Error(report.issues.join(', '));
renameSync(tmp,final);
console.log('Inspect this silent rehearsal and its numbered sheets',final,report.pages);
