import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const block=(path,names)=>'const {'+names+'}=(()=>{\n'+read(path).replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn {'+names+'}})();\n';
const src='const layers='+read('../cafe/set.json')+',recipe='+read('autumn.json')+';\n'+
  'function createCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}\n'+
  block('../../scripts/layers.mjs','createLayers')+block('../../scripts/staging.mjs','ease,reach')+
  block('../cafe/cafe.mjs','art,cafeMasks,createCafe,viewAt,W,H,FPS,FRAMES')+
  block('alba.mjs','pose,drawAlba')+block('autumn.mjs','autumnScene,renderFrame');
const out=process.argv[2]||'out';
mkdirSync(out,{recursive:true});
writeFileSync(out+'/Porchlight-study.html',read('viewer.template.html').replace('/*SOURCE*/',()=>src));
