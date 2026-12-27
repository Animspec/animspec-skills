import {createCanvas,Path2D} from '@napi-rs/canvas';
import {createLayers} from '../../scripts/layers.mjs';
import {art,cafeMasks,viewAt,createCafe,W,H,FPS} from '../cafe/cafe.mjs';
import {drawAlba,pose} from './alba.mjs';
import recipe from './autumn.json' with {type:'json'};
const {sin,cos,PI}=Math;
const leafColors=['#963438','#cd4327','#fa8226','#f8b02a','#ae3922','#df5d21','#ffcf52'];
const leafShape=new Path2D('M0 1L-12 5L-10 1L-26 -6L-20 -8L-23 -17L-13 -14L-11 -21L-6 -14L-8 -29L-4 -26L0 -37L5 -26L8 -29L6 -14L12 -21L14 -12L24 -16L21 -7L26 -5L10 2L13 5Z');
function rand(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function environment(g){
  function at(x,y,r,fn){g.save();g.translate(x,y);g.rotate(r);fn();g.restore()}
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function oval(x,y,w,h,c){g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fillStyle=c;g.fill()}
  function grad(a,b,...stops){
    const gg=g.createLinearGradient(0,a,0,b);
    stops.forEach((c,i)=>gg.addColorStop(i/(stops.length-1),c));return gg
  }
  function glow(x,y,r,c){
    const gg=g.createRadialGradient(x,y,0,x,y,r);
    gg.addColorStop(0,c+'bd');gg.addColorStop(.38,c+'63');gg.addColorStop(1,c+'00');
    rect(x-r,y-r,r*2,r*2,gg)
  }
  function shape(d,color,stroke,size=2){
    const p=new Path2D(d);
    if(color){g.fillStyle=color;g.fill(p)}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=size;g.stroke(p)}
  }
  function maple(x,y,r,sz,tilt,c){
    at(x,y,r,()=>{
      g.scale(sz*tilt,sz);g.fillStyle=c;g.fill(leafShape);
      if(sz>.34){
        shape('M0 11L0 -29M-14 -10L0 -4L13 -9',null,'#6c262a78',1.75);
        shape('M-17 -12L-14 -11M0 -31L0 -24',null,'#ffda7375',2)
      }
    })
  }
  function sky(t){
    rect(-120,-110,1530,990,grad(-30,400,'#72b9ce','#addbd6','#ffe39f','#ffbc68'));
    const r=rand(23);
    for(let i=0;i<9;i++)at(-130+r()*470+t*1.3,64+r()*194,0,()=>{
      shape('M0 0Q18 -3 36 -4Q64 -24 93 -12Q110 -15 129 -6L183 0Z','#fff3d6a1')
    });
    glow(220,224,193,'#ffe073');oval(220,224,42,42,'#fffbdc');glow(220,224,75,'#fffbd1')
  }
  function city(){
    const r=rand(52);
    for(let j=0;j<2;j++)for(let x=-60;x<510;){
      const w=35+r()*52,y=246+56*j+r()*72;
      const front=j?'#a96654':'#d79265';
      rect(x,y,w,350,front);rect(x,y,w*.21,350,j?'#795965':'#ae7161');
      rect(x+5,y-8,w/3,9,front);rect(x+11,y-32,2,32,'#935969');
      for(let a=x+7;a<x+w-5;a+=11)for(let b=y+9;b<435;b+=14)
        if(r()>.31)rect(a,b,5,7,r()>.5?'#ffdf95':'#92575b94');
      x+=w+3
    }
    rect(-88,249,600,294,grad(249,465,'#ffe7b400','#ffe59b7a','#ffbb7ccf'))
  }
  function grove(t){
    const r=rand(712);
    for(let i=0;i<12;i++){
      const x=i*40-34,y=448+r()*63;
      rect(x-3,y-28,6,94,'#56343a');
      for(let j=0;j<35;j++){
        const u=r()*6.28,k=46*r();
        oval(x+k*cos(u)+sin(t+i)*2,y+k*sin(u)*1.42,9+r()*11,14,
          ['#9c3624','#cc5225','#e87429','#ffbc41','#ffb037'][Math.floor((r()*.6+.39*(1-sin(u))*.5)*5)])
      }
    }
    const gen=rand(49);
    for(let i=0;i<7;i++){
      const x=i*62,y=462+16*cos(i);
      at(x,y,0,()=>{
        shape('M-3 57L-1 9L-19 -13L-1 3L0 -33L4 -11L17 -26L4 -6L4 6L27 -14L4 10L3 57Z','#833d36');
        for(let j=0;j<100;j++){
          const a=gen()*PI*2,k=gen()*42;
          const v=k*sin(a)*1.2-30;
          maple(k*cos(a)+sin(t*1.2+i),v,a,.12+gen()*.24,1,
           v<-44?['#feba44','#ffaf36','#ffcc4b'][j%3]:['#d56027','#f38323','#d95322','#b24324'][j%4])
        }
      })
    }
    rect(-80,375,460,144,grad(375,519,'#ffb56500','#ffbf582a','#73284164'))
  }
  function street(){
    const r=rand(65);
    rect(-120,506,1570,330,grad(510,730,'#c79465','#846365','#85645c','#5b4551'));
    pathRoad();
    function pathRoad(){
      shape('M-100 534L343 509H1450V595H-100Z',grad(510,599,'#ac6c4c','#ecb571','#ffd790'));
      for(let i=-115;i<1490;i+=114)shape('M'+i+' 594l64 -68',null,'#78433940',1.8);
      rect(-90,553,1500,1,'#7942383f');
      rect(-90,589,1500,5,'#ffd897');rect(-90,594,1500,15,'#7d4541');
      for(let i=-40;i<1450;i+=93)rect(i,591,2,17,'#552d36');
      rect(-120,609,1540,6,'#4630448f');
      for(let i=0;i<1200;i++)rect(r()*1460-86,612+r()*125,1+r()*4,1.3,i%2?'#6630395c':'#ffd88852');
      shape('M-90 532L233 537L521 747H246Z M599 582L708 591L1038 750H919Z M920 583L1075 588L1431 737L1320 761Z','#311c3a42');
      for(let i=0;i<92;i++)oval(r()*1460-86,630+r()*110,10+r()*49,1+r()*7,'#47203817')
    }
  }
  function lamp(){
    // Daylight panes replace the glowing night glass.
    oval(168,580,88,6,'#4e253553');
    rect(116,304,19,263,'#302337');rect(119,306,3,223,'#bc8360');
    shape('M95 578V558L105 550L114 507H137L146 550L155 559V578Z','#342339');
    for(let y of [352,362,516,556])rect(106,y,39,6,'#563335');
    shape('M85 233H165L150 330H100Z',grad(229,335,'#fcdda3','#fff2d6','#a97554'),'#2f2031',6);
    for(let x of [107,144])shape('M'+x+' 233L'+(125+(x-125)*.6)+' 329',null,'#653a31',4);
    shape('M75 236Q113 214 126 181Q137 214 176 236Z M98 329H152L139 350H111Z','#312131','#312131',4);
    oval(126,186,7,10,'#37243b');
    shape('M79 234Q115 216 125 188',null,'#ffbf6e',3)
  }
  function sunlight(){
    glow(231,221,265,'#ffcc73');
    shape('M270 170L376 190L930 588L651 588Z M432 188H477L1122 585H1030Z','#ffdc7316');
    shape('M354 544L381 537L1110 533L1190 558L494 562Z','#5d24393c');
    rect(359,92,965,91,'#ffc87717');
    rect(356,84,993,3,'#ffe397b9');
    rect(393,268,916,175,grad(262,453,'#fdc05409','#ffdeb33a','#fac3690d'))
  }
  function fallen(){
    const r=rand(226);
    for(let i=0;i<235;i++){
      const y=i<75?581+r()*10:611+r()**3*102,x=r()*1440-85;
      const k=.11+r()*.45;
      oval(x+3,y+2,k*25,k*6,'#58203652');
      at(x,y,0,()=>{g.scale(1,.42);maple(0,0,r()*PI*2,k,1,leafColors[i%7])})
    }
  }
  function breeze(t){
    const r=rand(43);
    for(let i=0;i<36;i++){
      const v=30+r()*45,k=.18+r()*.4,q=r()*6.28;
      const y=(r()*961+t*v)%961-216;
      const x=r()*1790-395+y*.33+29*sin(t*2.1+q);
      if(y>580)continue;
      const a=sin(q+t*3);
      g.globalAlpha=Math.min(1,(580-y)/60);
      maple(x,y,2*sin(q+t*1.5)+t*.45,k,.18+Math.abs(a)*.86,leafColors[i%7]);
    }
    g.globalAlpha=1
  }
  function maples(t){
    const r=rand(77);
    for(let side of [0,1]){
      at(side?1287:-5,-35,0,()=>{
        if(side)g.scale(-1,1);
        shape('M-165 755Q102 420 -24 150L-89 0H10Q10 96 165 161Q36 137 18 109Q94 291 9 760Z','#532332');
        shape('M-26 580Q42 347 -9 156M32 138Q81 172 155 162M-4 219Q63 153 111 57',null,'#8a422a',6);
        for(let j=0;j<5;j++){
          const x0=42+j*64,y0=132-j*25-side*30;
          for(let i=0;i<65;i++){
            const u=r()*6.28,h=r()*83;
            const x=x0+h*cos(u),y=y0+h*sin(u)*.81;
            const color=i<17?'#9e3525':leafColors[Math.floor(r()*7)];
            maple(x+sin(t*1.4+u),y,2.45+r()*1.72+.11*sin(t*1.8+j),.44+.6*r(),1,color)
          }
        }
        shape('M0 177Q109 125 224 68M72 140L111 85M145 108L261 97',null,'#502331',4);
        for(let i=0;i<31;i++){
          const u=r()*250;
          maple(18+u,171-u*.44,3+.8*sin(i)+.2*sin(t*1.6+i),.48+.46*r(),1,leafColors[i%7])
        }
      })
    }
  }
  function finish(){
    rect(-120,-120,1530,950,grad(0,719,'#ffa34c13','#ffda690b','#e9632113','#30112c39'));
    glow(218,225,96,'#ffe294');
    oval(220,224,40,40,'#fff8d082');
  }
  return {sky,city,grove,street,lamp,sunlight,fallen,breeze,maples,finish}
}
export function autumnScene(paintActor=drawAlba){
  const nodes=createCafe().document().filter(n=>!recipe.remove.includes(n.id));
  for(const {before,...node} of recipe.add){
    const i=before?nodes.findIndex(n=>n.id===before):nodes.length;
    if(i<0)throw Error('Missing parent '+before);
    nodes.splice(i,0,{...node,paint:node.id});
  }
  const overrides=new Set([...recipe.replace,...recipe.add.map(n=>n.id)]);
  const painters={};
  function register(nodes){
    for(const n of nodes){
      if(n.children){register(n.children);continue}
      painters[n.paint]=(ctx,s)=>{
        ctx.lineJoin='round';ctx.lineCap='round';
        if(n.id==='alba')return paintActor(ctx,s.alba);
        (overrides.has(n.id)?environment(ctx):art(ctx))[n.paint](s.t)
      }
    }
  }
  register(nodes);
  return createLayers(nodes,{painters,masks:cafeMasks,createCanvas})
}
export function renderFrame(scene,ctx,f,hidden=[]){
  const alba=pose(f);
  ctx.clearRect(0,0,W,H);
  const view=scene.render(ctx,{t:f/FPS,alba},{...viewAt(f),hidden});
  return {...view,alba}
}
