// Porchlight Coffee. All scenery and motion are drawn in design pixels.
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {createLayers} from '../../scripts/layers.mjs';
import layers from './set.json' with {type:'json'};

export const W=1280,H=720,FPS=24,FRAMES=360;
const {sin,cos,PI}=Math, ink='#101735', butter='#ffe6ac';
function seed(v){return ()=>((v=Math.imul(v,1664525)+1013904223>>>0)/4294967296)}
export function art(c){
  function path(d,fill,line,w=2){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke(p)}
  }
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(x,y,w,h,color,stroke,size=2){
    c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke()}
  }
  function line(x,y,X,Y,color,width=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function at(x,y,angle,fn){c.save();c.translate(x,y);c.rotate(angle);fn();c.restore()}
  function grad(a,b,...colors){
    const g=c.createLinearGradient(0,a,0,b);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g
  }
  function halo(x,y,r,rgb,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,rgb+'bb');g.addColorStop(.38,rgb+'46');g.addColorStop(1,rgb+'00');
    c.save();c.globalAlpha=alpha;rect(x-r,y-r,2*r,2*r,g);c.restore()
  }
  function text(s,x,y,size,color,font='serif'){
    c.fillStyle=color;c.font='bold '+size+'px '+font;c.textAlign='center';c.fillText(s,x,y)
  }
  function plant(x,y,k,wind){
    at(x,y,0,()=>{
      c.scale(k,k);
      for(let i=0;i<13;i++){
        at(0,-28,i*.24-1.44+wind*.08,()=>{
          c.scale(1,.75+.28*sin(i*32));
          path('M0 3Q-25 -33 2 -70Q19 -44 0 3Z',['#174546','#277163','#418268','#102f38'][i%4],ink,1.5);
          line(0,-6,1,-53,'#e6c37850',1.2)
        })
      }
      path('M-23 -32H23L17 0H-16Z',grad(-32,0,'#a44939','#673340'),ink);
      rect(-25,-35,50,7,'#d4744b');line(-21,-27,21,-27,'#622c38')
    })
  }
  function sky(){
    rect(-90,-100,1500,900,grad(0,515,'#202457','#68578d','#e6959a','#f7bf91'));
    halo(254,141,91,'#ffe5af',.48);oval(254,141,30,30,'#fff0c5');
    const r=seed(6);
    for(let i=0;i<66;i++)oval(r()*408,r()*226,r()+.35,1,'#ffe4df96');
    for(let i=0;i<9;i++){
      const x=r()*380-110,y=140+r()*128;
      at(x,y,0,()=>path('M0 0Q40 -3 65 -15Q93 -24 124 -8Q158 -9 201 0Z','#ffbbb436'))
    }
  }
  function city(){
    const r=seed(52);
    for(let j=0;j<2;j++)for(let x=-60;x<510;){
      const w=35+r()*52,y=205+90*j+r()*90;
      rect(x,y,w,500,j?'#35365c':'#565078');
      rect(x+5,y-8,w/3,9,'#373857');line(x+11,y-32,x+11,y,'#363654');
      for(let a=x+7;a<x+w-5;a+=11)for(let b=y+9;b<435;b+=14)
        if(r()>.31)rect(a,b,5,7,r()>.65?'#ffcc89ba':'#9695c677');
      x+=w+3
    }
    rect(-88,260,600,300,grad(260,520,'#e7949b00','#bc819ba1'))
  }
  function train(t){
    const x=570-t*98;
    for(let i=0;i<4;i++)at(x+i*163,355,0,()=>{
      path('M0 37V15Q2 0 13 0H151L159 7V37Z','#555776',ink);
      rect(1,25,156,5,'#f99165');
      for(let j=0;j<9;j++)rect(7+j*17,7,13,14,j%4?'#ffd990':'#f4a477');
      if(!i){halo(3,24,33,'#ffba6a');oval(3,23,3,3,butter)}
    })
  }
  function bridge(){
    rect(-75,391,720,28,'#212542');rect(-75,391,720,3,'#9a627a');
    for(let x=-72;x<500;x+=132)path('M'+x+' 418h132v53q-66 -101 -132 0Z','#232746');
    for(let x=-72;x<500;x+=132)rect(x-8,417,16,105,'#242744');
    for(let i=0;i<3;i++)path('M-70 '+(89+i*24)+'Q169 '+(222+i*18)+' 480 '+(57+i*20),null,'#191c38',i===0?3:1.5)
  }
  function street(){
    const r=seed(7);
    rect(-100,503,1500,315,grad(505,730,'#3a3b56','#262840','#151a31'));
    for(let x=-85;x<480;x+=58){
      const y=445+r()*35;
      rect(x,y,56,511-y,'#26263e');
      rect(x,y,55,4,'#c27066');rect(x+5,y+9,43,15,'#dc946e');
      for(let i=0;i<3;i++)rect(x+10+i*13,y+9,4,18,'#5b4258');
      halo(x+24,y+12,38,'#ff9e54',.36)
    }
    path('M-100 534L343 509H1450V595H-100Z',grad(508,590,'#423e56','#80535a','#444257'));
    for(let i=0;i<85;i++)rect(r()*1420-80,521+r()*71,2+r()*100,1,'#fec98338');
    rect(-90,589,1500,5,'#b57a70');rect(-90,594,1500,15,'#191d33');
    for(let i=-40;i<1450;i+=93){
      line(i,589,i,607,'#0b1730',3);line(i,588,i+50,537,'#251f365e',2)
    }
    for(let x of [55,202,292,354]){
      line(x,507,x,471,'#22223e',3);halo(x,465,37,'#ff9c64',.88);oval(x,465,5,6,'#fff0bb')
    }
  }
  function facade(){
    rect(363,-80,1060,622,grad(0,541,'#18223d','#153b42','#244644','#112036'));
    rect(367,-35,22,570,'#0e1b31');rect(381,-30,4,559,'#4a5a5a');
    for(let x=412;x<1350;x+=136){
      rect(x,-75,96,155,'#101a30');rect(x+6,-70,84,141,'#554052');
      for(let j=0;j<2;j++)rect(x+10+j*39,-25,36,89,x%3?'#263752':'#c37b58');
      rect(x-7,71,110,9,'#566264')
    }
    for(let y=264;y<524;y+=14)rect(382,y,1030,2,'#071a2960');
    rect(365,520,1100,25,'#131528');
    rect(409,246,504,232,ink);rect(927,251,212,285,ink);
    rect(1160,246,300,227,ink);
    for(let x of [392,909,1148]){
      rect(x-8,246,22,288,'#335553');rect(x-5,260,4,252,'#697462');rect(x+11,262,6,263,'#132b37')
    }
    rect(930,263,201,270,'#723f34');rect(934,272,6,252,'#bc774c');
    rect(946,451,164,69,'#402738');rect(954,457,149,57,'#874737');
    rect(917,530,225,13,'#9b6854');rect(907,543,246,10,'#272033')
  }
  function counter(){
    rect(335,195,1070,346,grad(238,468,'#943f39','#f29553','#ffca77','#723435'));
    for(let x=340;x<1410;x+=30)rect(x,237,2,220,'#75303325');
    const r=seed(112);
    for(let j=0;j<2;j++){
      const y=359+j*38;
      rect(368,y,1020,9,'#743232');
      for(let x=367;x<1400;x+=18){
        const h=10+20*r();
        rect(x,y-h,14,h,['#844339','#cc5c37','#4c5550','#fbe4a4'][Math.floor(r()*4)]);
        rect(x+1,y-h,12,3,'#4c3236');rect(x+3,y-h*.6,8,5,'#fcbe80')
      }
    }
    rect(371,400,1020,79,'#713740');rect(371,400,1020,5,'#ffcf87');
    for(let x of [472,742,1004,1193]){
      rect(x,375,66,31,'#444148');rect(x-3,368,72,11,'#be6247');rect(x+9,384,44,12,'#241a2b');
      for(let i=0;i<3;i++)rect(x+9+16*i,357,11,11,butter)
    }
    for(let x of [463,834,1225])plant(x,439,.74,0);
    for(let x of [525,694,1043,1193]){
      rect(x,435,71,8,'#402338');rect(x+34,443,7,38,'#331f31')
    }
    rect(588,392,134,38,'#ffe69e44');rect(588,389,134,5,'#422639');
    for(let i=0;i<6;i++)oval(602+20*i,414,10,7,'#e68740','#853927');
    rect(588,420,134,7,'#694338')
  }
  function pendants(t){
    for(let x of [502,681,846,1187]){
      line(x,212,x,305,ink,3);
      halo(x,319,96,'#ffb336',.72+.03*sin(t*2));
      oval(x,315,10,13,'#fff9bf');path('M'+(x-35)+' 315q6 -27 35 -27q29 0 35 27Z','#352535',ink);
      line(x-34,315,x+34,315,'#f9cc6e',4);halo(x,323,39,'#ffe16b',.6)
    }
  }
  function glints(){
    for(let x=478;x<1390;x+=229){
      path('M'+x+' 228h32l-128 240h-32Z M'+(x+43)+' 228h9l-128 240h-9Z','#fff0b51c')
    }
    rect(403,231,951,89,grad(231,320,'#412439a6','#54263900'))
  }
  function trim(){
    for(let x of [416,574,736,893,945,1103,1160]){
      rect(x,253,11,204,'#321c2e');rect(x+2,257,3,188,'#95503a')
    }
    for(let y of [279,438]){
      rect(411,y,493,8,'#4f282d');rect(944,y,170,8,'#442535');rect(1157,y,210,8,'#442535')
    }
    rect(407,449,503,13,'#e39a55');rect(408,462,496,10,'#392531');
    rect(1160,449,290,13,'#c17d53');
    rect(956,399,6,37,'#e7ba75');
    line(973,363,1026,304,ink);line(1079,363,1026,304,ink);
    rect(974,355,105,42,'#2d1c31');
    halo(1026,377,61,'#ff683e',.62);
    text('OPEN',1026,386,26,'#ffb395','sans-serif');
    line(982,392,1069,392,'#e8664e',2)
  }
  function sign(t){
    rect(357,91,1100,106,'#0e152a');rect(365,98,1050,88,'#26504f');
    rect(373,105,980,72,'#16303a');rect(379,108,956,2,'#b69058');
    rect(370,180,990,3,'#cf995e');rect(356,85,1060,7,'#506765');
    text('P O R C H L I G H T',717,157,43,'#ffe1a0');
    line(967,121,967,163,'#d09b66');
    text('COFFEE',1053,141,26,'#ffcf8f');text('R O A S T E R S',1052,161,12,'#ead19a','sans-serif');
    for(let x of [544,865,1081]){
      line(x,89,x-16,109,ink,5);oval(x-16,110,16,6,ink);
      halo(x-16,132,90,'#ffb751',.42);oval(x-16,112,10,2,butter)
    }
    for(let i=0;i<30;i++){
      const x=351+35*i,shift=i-14,shade=i%2;
      at(x,191,0,()=>{
        path('M0 0h35l'+(shift+1)+' 50h-36Z',shade?'#e9ad75':'#983941');
        at(shift,50,0,()=>{
          path('M0 0h36v13q-18 23 -36 0Z',shade?'#e5a064':'#76273b','#482039',1);
          line(1,3,35,3,shade?'#ffe397':'#ca5144',2)
        })
      })
    }
    line(352,190,1350,190,'#30182f',6);
    // Projecting sign and its two chain links move together around the bracket.
    line(389,159,295,159,ink,9);line(385,127,344,159,ink,6);
    at(316,159,.045*sin(t*1.7),()=>{
      for(let x of [-20,20])line(x,0,x,44,ink,4);
      oval(0,86,53,53,'#5d2630',ink,6);oval(0,86,46,46,'#e48c48','#fec171',3);
      halo(0,86,94,'#ff9e40',.5);
      oval(23,89,10,8,null,'#66302b',5);
      path('M-24 81H21Q20 107 0 107Q-21 107 -24 81Z','#602833');
      line(-22,111,25,111,'#602833',4);
      for(let x of [-10,3,15])path('M'+x+' 75q-8 -7 0 -15q5 -5 0 -10',null,'#fff2bc',3)
    })
  }
  function porch(t){
    oval(702,558,311,14,'#170f29a1');
    for(let i=0;i<3;i++)rect(487,463+i*14,262,11,'#4c2932');
    for(let x of [499,727])line(x,499,x-7,554,ink,9);
    rect(472,500,295,13,'#3f2434');rect(473,497,293,6,'#ca7447');
    // Curled-up ginger cat, breathing lightly. The tail drapes over the bench.
    at(624,494,0,()=>{
      oval(0,2,67,6,'#391c2e');
      oval(6,-15,52,22+1.3*sin(t*2.4),'#c76a39',ink);
      for(let x of [0,13,26])path('M'+x+' -34q-3 10 7 15l3 -13Z','#8e4234');
      path('M-51 -22L-53 -45L-37 -35Q-28 -37 -21 -34L-10 -45L-12 -21Q-8 -1 -34 -1Q-55 -1 -51 -22Z','#ec9452',ink);
      oval(-34,-10,13,8,'#ffe1a0');
      for(let x of [-46,-28])path('M'+x+' -17q4 4 9 0',null,ink,2);
      oval(-34,-13,3,2,ink);
      path('M-40 -34l4 9l4 -9M-31 -34l2 8l4 -8','#a4432f');
      const swing=14*sin(t*1.9);
      path('M43 -21Q71 -8 46 5Q32 29 '+(61+swing)+' 39',null,ink,16);
      path('M43 -21Q71 -8 46 5Q32 29 '+(61+swing)+' 39',null,'#d7783e',12);
      oval(61+swing,39,7,6,'#ffe0a6')
    });
    for(let i=0;i<4;i++)plant(404+21*i,549+7*(i%2),.76+.32*cos(i*2),sin(t*2+i));
    plant(1184,555,1.65,sin(t*2));plant(1135,569,.85,sin(t*2.2));
    at(845,555,-.06,()=>{
      line(23,-96,65,2,ink,7);rect(-51,-106,104,101,'#a75b39');rect(-45,-99,91,88,'#19343b');
      line(-46,-10,-50,7,'#a65f41',6);line(48,-9,46,7,'#a65f41',6);
      text('TODAY',0,-73,16,butter);line(-31,-64,31,-64,'#efb05c');
      text('latte',0,-41,22,'#ffe8bf');text('+  pie',0,-22,15,'#eb9478')
    });
    // Paper cup and steam.
    path('M503 467h24l-3 30h-17Z','#f0c98d','#241c2c');
    rect(504,476,22,12,'#855644');rect(501,464,28,5,'#322032');
    for(let i=0;i<3;i++){
      const d=sin(t*2+i)*8;
      path('M'+(508+i*7)+' 461q'+d+' -8 0 -17t'+d+' -18',null,'#fff3ce93',1.8)
    }
    // Soft spill from the sill and entry.
    halo(996,512,122,'#ec843e',.22);
    halo(657,496,177,'#ffa453',.14);
    // String lights under the awning.
    for(let i=0;i<16;i++){
      const x=393+i*51,y=266+11*sin(i*PI/5);
      if(i)line(x-51,266+11*sin((i-1)*PI/5),x,y,ink,2);
      line(x,y,x,y+5,ink);halo(x,y+10,28,'#ffc352',.68+.18*sin(i+t));oval(x,y+9,4,6,'#fff4bf')
    }
  }
  function lamp(){
    oval(127,578,40,8,'#131329aa');
    rect(116,304,19,263,ink);rect(120,306,3,224,'#645061');
    path('M95 578V558L105 550L114 507H137L146 550L155 559V578Z',ink);
    for(let y of [352,362,516,556])rect(106,y,39,6,'#1e2442');
    path('M85 233H165L150 330H100Z',grad(228,345,'#ffbc5b','#fff6b8','#ed894e'),ink,6);
    for(let x of [107,144])line(x,233,125+(x-125)*.6,329,'#643540',4);
    path('M75 236Q113 214 126 181Q137 214 176 236Z M98 329H152L139 350H111Z',ink,ink,4);
    oval(126,186,7,10,ink);
    halo(127,270,130,'#ffae4d',.8);halo(126,270,58,'#ffe7a5',.65)
  }
  function water(t,source){
    // Broad broken vertical reflections turn into horizontal rings on impact.
    const r=seed(191);
    for(const [x,w,color] of (source==='lamp'?[[125,47,'#ff944e']]:[[306,50,'#ed7657'],[513,98,'#e68362'],[675,78,'#ffae52'],[846,67,'#ffa756'],[1016,63,'#fd4760'],[1184,39,'#f7b567']])){
      for(let i=0;i<74;i++){
        const v=r(),y=604+v*167,a=x+(r()-.5)*(w+v*80)+sin(32*v+t*3)*7;
        rect(a,y,5+r()*36,1+r()*4,color+(i%4?'37':'70'))
      }
    }
  }
  function ripples(t){
    const r=seed(90);
    for(let i=0;i<140;i++)rect(r()*1350-30,607+r()*178,5+r()*112,1+r()*3,'#10163073');
    for(let i=0;i<122;i++){
      const x=r()*1340-30,y=552+r()*200,p=(r()+t*(.7+r()*.8))%1;
      c.globalAlpha=(1-p)*.55;oval(x,y,p*18,p*3.7,null,i%2?'#98bcda':'#ffcf95',1)
    }
    c.globalAlpha=1
  }
  function showers(t){
    const r=seed(62);
    for(let i=0;i<540;i++){
      const v=(r()*935+t*(280+r()*309))%935-145;
      const x=r()*1700-110-v*.16;
      line(x,v,x-2,v+10+r()*14,i%5?'#c4dfff35':'#fcedcd5e',.6+r()*.8)
    }
  }
  function leaves(t){
    const r=seed(3);
    for(let side of [0,1]){
      at(side?1275:-5,-35,0,()=>{
        if(side)c.scale(-1,1);
        path('M-165 755Q102 420 -24 150L-89 0H10Q10 96 165 161Q36 137 18 109Q94 291 9 760Z','#091727');
        for(let i=0;i<99;i++){
          const x=r()*319-80,y=r()*164-40-x*.25;
          at(x,y,1.2*sin(i)+.12*sin(t*2+i),()=>{
            c.scale(1,1+r());path('M0 -1Q-24 17 0 48Q28 15 0 -1Z',i%3?'#0d2230':'#172f38')
          })
        }
      })
    }
    rect(-90,-99,1480,912,grad(0,720,'#060b2b46','#7c225305','#4617410a','#080d2955'))
  }
  return {sky,city,train,bridge,street,facade,counter,pendants,glints,trim,sign,porch,lamp,water,lampGlow:t=>water(t,'lamp'),ripples,showers,leaves}
}

export const cafeMasks={glass:()=>{const p=new Path2D();p.rect(419,254,477,195);p.rect(950,259,156,179);p.rect(1168,256,222,193);return p}};

export function createCafe(){
  const painters=Object.fromEntries(['sky','city','train','bridge','street','facade','counter','pendants',
    'glints','trim','sign','porch','lamp','water','lampGlow','ripples','showers','leaves'].map(name=>[name,(ctx,s)=>{
      ctx.lineCap='round';ctx.lineJoin='round';art(ctx)[name](s.t)
    }]));
  return createLayers(layers,{painters,masks:cafeMasks,createCanvas})
}
export function viewAt(f){
  return {panX:32*cos(PI*f/(FRAMES-1)),zoom:1.09}
}
