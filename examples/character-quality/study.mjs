// Run from the repository root. The two halves share a camera and foot clock.
import {createCanvas} from '@napi-rs/canvas';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {autumnScene,renderFrame} from '../../skills/animspec-background/examples/autumn/autumn.mjs';
import {W,H,FPS} from '../../skills/animspec-background/examples/cafe/cafe.mjs';
import {reviewVideo} from '../../packages/kit/src/review.mjs';
import {writeJson} from '../../packages/kit/src/lib.mjs';
import {auditTimeline} from '../../packages/kit/src/staging.mjs';
import {reviewCast} from '../../packages/kit/src/cast-review.mjs';
import {courier,drawCourier} from './marlowe.mjs';
import {drawAlba} from '../../skills/animspec-background/examples/autumn/alba.mjs';
import {makePlan,start,frames,key,shift,gapAt} from './plan.mjs';

const out=process.argv[2] || 'out/cast';
mkdirSync(out,{recursive:true});
const path=name=>join(out,name);
const scenes=[0,1,2].map(which=>autumnScene((g,m)=>{
  g.translate(shift,0);
  if(which===0)drawAlba(g,m);
  else drawCourier(g,courier(m.f,gapAt(m.f-start,which===2)));
}));
const film=createCanvas(W,H);
function frame(which,index){
  const f=index+start;
  const view=renderFrame(scenes[which],film.getContext('2d'),f);
  return view.project('alba',{x:view.alba.x+shift,y:view.alba.floorY});
}
const paper='#fff0d6', ink='#231e27', copper='#ee9e5f', sea='#8fd3b8';
function page(w,h){
  const c=createCanvas(w,h),g=c.getContext('2d');
  g.fillStyle=ink;g.fillRect(0,0,w,h);
  function text(x,y,size,label,color=paper,title=false){
    g.fillStyle=color;
    g.font='bold '+size+'px '+(title?'DejaVu Serif':'DejaVu Sans');
    g.fillText(label,x,y);
  }
  function bar(x,y,w,color){g.fillStyle=color;g.fillRect(x,y,w,3)}
  return {c,g,text,bar};
}
const {c,g,text,bar}=page(1360,1180);
text(40,42,18,'ANIMSPEC    /    CHARACTER STUDY                                           PORCHLIGHT COFFEE     •     24 FPS',copper);
text(38,109,57,'The morning post',paper,true);
text(905,100,19,'One sidewalk. Two performances.',sea);
const beats=[8,key,78];
for(let row=0;row<2;row++){
  const y=139+row*480, color=row?sea:copper;
  bar(40,y,1280,color);
  text(40,y+36,25,row?'Marlowe Post':'Alba Spool',color);
  text(617,y+35,17,row?'ORIGINAL    /    Fox courier':'CASTING CALL   02    /    Projectionist',paper);
  for(let i=0;i<3;i++){
    const foot=frame(row,beats[i]),x=40+430*i;
    g.drawImage(film,foot.x-209,foot.y-400,450,433,x,y+54,420,404);
    g.fillStyle=ink;
    g.fillRect(x,y+54,64,29);
    text(x+9,y+75,16,'F '+String(beats[i]).padStart(2,'0'),color);
  }
}
text(40,1125,18,'Alba Spool adapted from Casting Call by AnimSpec   •   CC BY 4.0   •   New scene, pose and timing',paper);
text(40,1154,16,'animspec.github.io/character-guide/casting-call/      /      creativecommons.org/licenses/by/4.0/',copper);
writeFileSync(path('comparison.png'),c.toBuffer('image/png'));

// Draw the actual defect as well as perturbing the anchors.
const proof=page(1120,482);
proof.text(30,41,21,'FRAME 42    /    WRIST CONTACT',paper);
for(let i=0;i<2;i++){
  const x=30+538*i,foot=frame(i?1:2,key);
  proof.g.drawImage(film,foot.x-15,foot.y-267,174,114,x,62,522,342);
  const bend=auditTimeline(makePlan(!i).staging,frames).checks.find(r=>r.kind==='turn');
  proof.text(x,449,21,(i?'Repaired':'Injected gap')+'   /   '+Math.round(bend.peak)+'° peak bend',i?sea:copper);
}
writeFileSync(path('wrist.png'),proof.c.toBuffer('image/png'));
const bad={...makePlan(true),sheet:'wrist.png'};
writeJson(path('broken.json'),bad);
const failure=await reviewCast(path('broken.json'));
if(failure.status!=='revise')throw Error('Missed injected defect');
writeJson(path('broken-report.json'),failure);
const plan=makePlan();
if (!process.argv.includes('--stills')){
  const file=path('walk.mp4');
  const movie=page(1280,720);
  movie.text(30,54,34,'Alba Spool',copper,true);
  movie.text(654,54,34,'Marlowe Post',sea,true);
  movie.text(346,51,17,'CASTING CALL    /    02',paper);
  movie.text(1044,51,17,'ORIGINAL',paper);
  movie.text(30,656,16,'Alba Spool adapted from Casting Call by AnimSpec   •   CC BY 4.0   •   New scene, pose and timing',paper);
  movie.text(30,686,15,'animspec.github.io/character-guide/casting-call/     /     creativecommons.org/licenses/by/4.0/',copper);
  const encoder=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1280x720',
    '-r',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-threads','4','-crf','15','-pix_fmt','yuv420p',
    '-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']});
  const done=once(encoder,'close');
  try {
    for(let i=0;i<frames;i++){
      for(let row=0;row<2;row++){
        const foot=frame(row,i);
        movie.g.drawImage(film,Math.max(0,foot.x-300),98,620,540,16+row*628,78,620,540);
      }
      movie.bar(16,619,1248*(i+1)/frames,sea);
      if(!encoder.stdin.write(Buffer.from(movie.c.data())))await once(encoder.stdin,'drain');
    }
  } finally { encoder.stdin.end() }
  if((await done)[0])throw Error('Encoding failed');
  const review=await reviewVideo(file,{width:1280,height:720,fps:FPS,frames,audio:false,events:beats});
  if(!review.automatedPass)throw Error(review.issues.join(', '));
  plan.motion='walk.mp4';
}
writeJson(path('plan.json'),plan);
const report=await reviewCast(path('plan.json'));
writeJson(path('initial-report.json'),report);
if(!report.geometry.pass)throw Error(report.issues.join(', '));
console.log(report.status, '• inspect comparison.png and wrist.png before entering notes');
