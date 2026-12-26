import {W,H,deskY} from './shot.mjs';
import {ease,plus,mix} from '../../scripts/staging.mjs';
const ink='#221d2b',dark='#101826',wood='#a96041',sky='#6be1ec',skin='#edaa7d',rim='#80c7e3';
let c;
function style(p,fill,stroke,w) {
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
}
function path(d,f,s,w=3){style(new Path2D(d),f,s,w)}
function pen(d,s=ink,w=2){path(d,null,s,w)}
function poly(arr,f,s,w=3){path('M'+arr.map(p=>p.x+' '+p.y).join(' L')+'Z',f,s,w)}
function box(x,y,w,h,r,f,s,l=3){const p=new Path2D();p.roundRect(x,y,w,h,r);style(p,f,s,l)}
function oval(x,y,w,h,f,s,l=3){const p=new Path2D();p.ellipse(x,y,w,h,0,0,Math.PI*2);style(p,f,s,l)}
function at(x,y,r,fn){c.save();c.translate(x,y);c.rotate(r);fn();c.restore()}
function fade(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
const grad=(x,y,x2,y2,...colors)=>fade(c.createLinearGradient(x,y,x2,y2),colors);
function glow(x,y,r,color){oval(x,y,r,r,fade(c.createRadialGradient(x,y,0,x,y,r),[color,color.slice(0,7)+'00']))}
function random(seed){let n=seed;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function walls(){
  box(0,0,W,H,0,grad(340,60,1090,540,'#12263b','#315056','#142431'));
  for(let x=475;x<1200;x+=106){
    box(x,0,2,600,0,'#08162140');box(x+2,0,2,600,0,'#fff4c00a');
  }
  box(-20,-6,439,520,0,'#0c1725',dark,8);
}
function night(){
  const rand=random(2026);
  box(-64,-20,544,540,0,grad(0,0,0,430,'#0e1e42','#244b79','#729aba'));
  glow(128,107,115,'#9af1ff40');oval(128,107,38,38,'#caebf2');
  for(let i=0;i<75;i++)oval(rand()*385,rand()*242,rand()*1.4+.4,1.1,'#def0faaf');
  path('M0 166 Q31 155 77 156 Q100 133 132 144 Q150 123 181 143 Q212 142 223 159 L310 164Z M214 97 Q251 94 282 84 Q306 59 343 75 L399 70 L399 92Z','#accde847');
}
function city(j){
    // Independent initial seed per row preserves the original windows when a row is hidden.
    const rand=random([1971460641,1377593288,1246268641][j]);
    // Bleed outside the aperture for the moving shot.
    for(const edge of [-123,399]){
      const y=249+j*50;
      box(edge,y,96,475-y,0,['#365575','#1a3555','#102338'][j]);
      for(let a=edge+7;a<edge+92;a+=11)for(let b=y+10;b<454;b+=16)
        if((a+b)%5<2)box(a,b,5,8,0,'#a3eefe63');
    }
    for(let x=-35;x<398;){
      const w=28+rand()*53,y=202+rand()*96+j*50;
      const col=['#365575','#1a3555','#102338'][j];
      box(x,y,w,475-y,0,col);
      box(x+5,y-9,Math.min(w-10,23),12,0,col);
      if(rand()>.5)box(x+9,y-30,2,27,0,col);
      for(let a=x+7;a<x+w-8;a+=11)for(let b=y+10;b<454;b+=16)
        if(rand()>.53)box(a,b,5,8,0,rand()>.62?'#ffcd84af':'#a3eefe63');
      x+=w-2;
    }
}
function frame(){
  for(let x of [55,305,394]){box(x,0,18,485,0,dark);box(x+17,0,2,480,0,'#5891a4')}
  box(0,180,400,15,0,dark);box(0,179,398,2,0,'#6a96ae');box(0,474,433,20,2,'#101925',ink);box(0,475,430,4,1,'#618693');
}
function shelves(){
  const rand=random(1403112876);
  box(740,61,196,141,2,'#0d172494');
  box(734,51,196,141,2,'#57362e','#101826',6);box(744,62,176,119,1,'#bea374','#e8c184',2);
  box(754,71,156,100,0,'#c3b397','#765849',2);
  for(let i=0;i<5;i++){let w=[67,107,82,45,72][i];box(832-w/2,91+i*10,w,i===1?4:2,0,'#695049ad')}
  oval(884,145,12,12,'#98523c');oval(884,145,8,8,null,'#dfac6b',1);
  box(816,311,405,280,0,'#121820',dark,7);
  for(let j of [0,1]){
    for(let x=832;x<1200;){
      const w=rand()*18+13,h=55+rand()*44,y=428+j*119;
      let col=['#374963','#79483d','#9a6841','#265351','#4a4357'][Math.floor(rand()*5)];
      box(x,y-h,w,h,2,col,dark,2);
      box(x+2,y-h+9,w-4,3,0,'#eac58385');box(x+3,y-11,w-6,2,0,'#ffda8f60');
      x+=w+1;
    }
    box(819,426+j*119,395,13,1,'#4d3431',dark);
  }
  box(803,295,410,20,2,'#543b37',ink);box(804,295,400,3,0,'#bd8656');
  at(1062,234,0,()=>{
    for(let j=0;j<11;j++)at(0,0,-1.44+j*.29,()=>{
      const y=-88-rand()*70;
      pen('M0 17 Q-12 -40 0 '+y,'#2d5050',4);
      at(0,y*.4,0,()=>{c.scale(.8,-y/130);
        path('M0 32 Q-55 -25 4 -91 Q37 -39 0 32Z',grad(-28,0,20,0,'#427066','#133e40'),dark,2);
        pen('M0 30 Q-9 -25 4 -81','#70a286',1.6)});
    });
    path('M-48 -6 L-37 60 H37 L48 -6Z',grad(-40,0,42,0,'#d49468','#763f36','#382733'),ink);
    box(-53,-13,106,17,4,'#a46043',ink);pen('M-40 18 L40 18','#f0b875',2)
  });
}
function ambient(){
  box(0,0,W,H,0,'#06153238');
  glow(422,262,340,'#519ac829');glow(798,270,340,'#ffad5733');
}
function chair(){
  c.translate(-47,0);
  box(410,272,367,396,80,'#101827',dark,7);
  box(419,281,345,373,76,grad(480,280,740,496,'#3c5459','#273647','#192132'),ink);
  box(430,294,321,350,66,null,'#587179',2);
}
function desk(s){
  const d=deskY;
  box(0,d,1200,800-d,0,grad(0,d,0,735,'#422530','#1e2029'),ink);
  box(0,d,1200,701-d,0,grad(70,590,1150,668,'#442c34','#a35a3c','#724133'),ink);
  glow(713,600,345,'#f8933929');
  const r=random(765);
  for(let i=0;i<108;i++){
    let x=r()*1220,y=d+5+r()*(691-d),w=20+r()*193;
    pen('M'+x+' '+y+' q'+w*.3+' -2 '+w+' 0',i%3?'#ffba7521':'#21152346',r()*2+.45);
  }
  for(let y of [589,648]) pen('M0 '+y+'h1200','#371f2988',2);
  box(0,701,1200,19,0,grad(0,701,0,720,'#db8d58','#774034','#482b31'),ink);
  box(0,720,1200,8,0,'#171725');
  box(254,745,690,110,8,'#4d3030',dark,5);box(534,765,132,14,7,'#a36a44',ink,3);
}
function shadows(s){
  const {bot,cup}=s.anchors;
  if(s.staged){
    for(const [p,r] of [[bot,57],[cup,46]]){
      oval(p.x-17,p.y-3,r*1.42,r*.26,'#21172a61');
      oval(p.x,p.y-2,r*.96,r*.18,'#170f21b9');
    }
    oval(610,610,158,25,'#1a10224d');
    oval(653,584,45,8,'#150e2180');
    const intensity=Math.max(0,1-s.travel+s.leave);
    c.save();c.globalAlpha=intensity;oval(426,618,37,6,'#170e2166');c.restore();
  }
}
function computer(s) {
  const {keyboard:k,lidCorners:l,pad,lid}=s;
  poly([k[0],k[1],pad(143,0),pad(-143,0)],'#162737',ink);
  poly([k[1],k[2],pad(143,193),pad(143,0)],'#304155',ink);
  poly(k,'#748292',ink,4);
  for(let j=0;j<5;j++)for(let i=0;i<12;i++){
    const a=-140+23*i,b=12+j*18;
    poly([pad(a,b,13),pad(a+19,b,13),pad(a+19,b+14,13),pad(a,b+14,13)],'#223346');
  }
  poly([pad(-47,116,13),pad(47,116,13),pad(47,174,13),pad(-47,174,13)],'#566273',ink,1);
  const shifted=l.map(p=>plus(p,-3,-7));
  poly([l[1],l[2],shifted[2],shifted[1]],'#182839',ink);
  poly([l[2],l[3],shifted[3],shifted[2]],'#566b77',ink);
  poly(l,grad(l[3].x,l[3].y,l[1].x,l[1].y,'#60849c','#2b415b','#1b263a'),dark,5);
  poly([lid(-136,.04),lid(136,.04),lid(136,.96),lid(-136,.96)],null,'#829eb1',1.6);
  const m=lid(0,.5);
  at(m.x,m.y,-.034,()=>{
    c.scale(1,.2+Math.sin(s.angle)*.8);
    path('M-23 0 L0 -19 L23 0 L0 19Z','#aeccdc');
    path('M-10 0 L0 -9 L10 0 L0 9Z','#365269');
  });
  pen('M'+l[3].x+' '+l[3].y+'L'+l[2].x+' '+l[2].y,'#aacddd',3);
}
function mug(s){
  const {x,y}=s.anchors.cup;
  at(x,y,0,()=>{
    oval(42,-42,21,22,null,ink,17);oval(42,-42,21,22,null,'#96b7ad',10);
    path('M-40 -76 L-35 -9 Q-34 7 0 1 Q33 2 35 -10 L40 -76Z',grad(-40,0,40,0,'#62838a','#b6d2b5','#eed19e'),ink);
    oval(0,-76,40,10,'#5a332b','#ece3bc',5);
    pen('M-34 -24Q-8 -14 35 -23','#345968',6);
    for(let k=0;k<2;k++)at(-8+18*k,-87,-.1,()=>{
      c.globalAlpha=.20+.10*Math.sin(s.f*.07+2*k);
      pen('M0 0 q'+(12*Math.sin(s.f*.055+k))+' -12 0 -23 t2 -26','#fff2d9',3)
    });
  })
}
function robot(s){
  const {x,y}=s.anchors.bot;
  const white=s.staged?grad(-71,0,77,0,'#85aab2','#f9e4bd','#c9af91'):'#fffaf3';
  const react=ease(s.f,101,114)-ease(s.f,137,159);
  at(x,y,0,()=>{
    oval(0,-11,51,13,white,ink,4);
    oval(0,-19,49,12,white,'#713839',3);
    path('M-16 -60 L-24 -21 Q0 -10 24 -21 L16 -60Z',white,ink);
    box(-34,-59,68,15,7,'#db6551',ink,3);
    at(0,-58,-.038-.096*react,()=>{
      box(-64,-157,128,157,38,white,ink,5);
      box(-58,-150,116,142,33,null,'#c2674f',3);
      oval(0,-155,12,6,'#f27452',ink);
      box(-50,-132,100,106,23,grad(0,-132,0,-26,'#071e33','#134852'),ink,4);
      glow(-10,-76,62,'#3bffe320');
      const wide=1-Math.max(0,1-Math.abs(s.f-115)/3);
      for(const xx of [-25,15]){
        oval(xx,-88,6,Math.max(1.4,(8+react*5)*wide),'#95ffea');
        if(!wide)pen('M'+(xx-8)+' -88h16',sky,3);
      }
      if(react>.6)oval(-6,-56,6,8,null,'#9ff7df',4);
      else pen('M-19 -60 Q-9 -46 8 -61','#9ff7df',4);
      pen('M-32 -117 Q-25 -123 -9 -122','#c3eafd69',4);
      for(let i=-1;i<=1;i++)oval(i*7,-16,1.7,1.7,ink);
    })
  })
}
function face(s){
  const shift=1-1.42*s.turn,b=s.blink;
  const hair=grad(-105,-85,90,32,'#754139','#4b282a','#2c202b');
  const flesh=grad(-95,-15,98,26,'#b76456','#f2ab7b','#ffce93');
  // tucked bun and loose strands
  oval(77,-75,62,62,hair,ink,4);
  pen('M85 -133 C151 -164 145 -86 117 -86 M76 -119 C124 -119 126 -60 107 -52','#281b2a',3);
  path('M-97 42 Q-125 -22 -94 -78 C-68 -142 20 -136 69 -106 Q128 -79 105 20 Q119 48 80 80 L-50 95Z',hair,ink,5);
  for(let side of [-1,1])at(side*88,26,0,()=>{
    c.scale(side,1);oval(0,0,17,26,skin,ink);
    pen('M-2 12 Q12 -6 1 -9','#924539',3);
    oval(2,27,6,8,'#f2be5e',ink,2)
  });
  path('M-81 -54 C-94 -17 -83 45 -67 69 Q-53 94 -17 110 Q1 118 21 109 Q61 90 73 59 Q88 22 83 -57 Q56 -110 -3 -106 Q-60 -105 -81 -54Z',flesh,ink,4);
  path('M-82 -49 Q-91 3 -72 44 Q-63 76 -17 109 Q-60 93 -73 59 Q-87 21 -82 -49Z','#b85e51');
  at(shift*11,s.turn*6,0,()=>{
    for(const side of [-1,1])at(side*39,9,0,()=>{
      c.scale(side*(1-side*shift*.08),1);
      oval(12,30,19,8,'#c4594866');
      pen('M-22 22 Q1 34 21 19','#9a4e49',1.8);
      pen('M-15 24 Q-3 30 5 29','#f7c49a',2);
      path('M-27 -23 C-12 -27 1 -39 25 -29 L30 -25 Q9 -28 -6 -20 Q-24 -13 -27 -23Z','#4b2429');
      const blink=1-b;
      c.save();c.translate(0,6*b);c.scale(1,Math.max(.025,blink));
      const contour='M-24 6 Q-20 -6 -3 -7 Q16 -7 25 -1 Q23 12 8 15 Q-12 17 -24 6Z';
      path(contour,'#ffe9cc',ink,1.9);
      c.save();c.clip(new Path2D(contour));
      const ix=shift*side*8; c.translate(0,3+3*s.turn);
      oval(ix,5,11,13,'#456060',ink,2);oval(ix,4,5.5,9,'#171c2a');
      oval(ix-3,0,3,2.8,'#ffefd3');
      c.restore();c.restore();
      pen('M-24 '+(6+3*b)+' Q-7 '+(-14+27*b)+' 25 '+(-1+8*b)+'l6 -4',ink,4);
    });
    path('M-3 6 Q-2 27 -10 38 Q-7 46 6 43 L13 36 Q0 41 -3 6','#cb6f55');
    pen('M-3 19 Q-6 31 -11 36 Q-8 40 -2 40 M7 40 l4 -2','#88463d',2);
    for(let j of [-1,1])for(let i=0;i<3;i++)oval(j*(24+i*8),34+i%2*4,1.2,1.2,'#a35549');
    const smile=ease(s.f,122,157);
    path('M-20 63 Q-2 55 19 62 Q8 74 -6 70Z','#ba6052');
    pen('M-21 63 Q-2 '+(58+13*smile)+' 20 '+(61-5*smile),ink,2.6);
    pen('M-8 78 Q2 81 9 77','#b36c57',2);
  });
  path('M-83 16 C-113 -5 -108 -66 -71 -89 Q-28 -148 48 -115 C74 -113 123 -67 90 17 Q83 -51 17 -75 Q-26 -39 -67 -44 Q-85 -24 -83 16Z',hair,ink,4);
  path('M15 -85 C-25 -38 -95 -58 -68 6 Q-102 -28 -72 -62 Q-36 -98 15 -85','#653332');
  pen('M20 -80 C-6 -47 -90 -61 -64 4 M21 -80 Q86 -47 78 5 Q73 35 90 36 M5 -111 Q46 -112 77 -73 M-37 -106 Q-81 -99 -91 -54','#301e28',3);
  pen('M-85 -60 Q-58 -107 1 -106 M-72 -61 Q-60 -78 -39 -82 M41 -102 Q79 -83 88 -58 M98 -119 Q124 -107 123 -80','#ae6250',3);
  pen('M-96 -46 Q-90 -95 -36 -112 M-99 -27 L-97 -15',rim,4);
  // reading glasses resting in hair
  at(0,-104,.075,()=>{
    for(let i of [-1,1])at(i*39,0,-i*.08,()=>{
      box(-31,-16,62,32,13,'#462d35','#1d1722',5);
      box(-27,-12,54,24,10,'#6a5260','#b17655',2);
      pen('M-20 1l8 -8 M-13 4l10 -10','#dec3a6',3);
      pen('M'+(i*29)+' -4 l'+(i*18)+' 37',ink,4)
    });pen('M-8 0 Q0 -7 8 0',ink,5);
  });
}
function actor(s){
  const {body,turn,lean,breath}=s;
  at(body.x,body.y,0,()=>{
    path('M-153 200 L-133 2 Q-125 -31 -42 -48 L48 -48 Q134 -32 143 12 L163 238 L-140 246Z',grad(-127,4,115,90,'#a95430','#da8136','#ad572c'),ink,5);
    path('M-59 -40 L-82 240 L80 240 L59 -40Z',grad(-61,34,65,177,'#375673','#26334b'),ink);
    path('M-31 -98 L-36 -40 L-5 10 L39 -42 L31 -90Z',skin,ink,3);
    path('M-33 -78 L-28 -38 L3 -16 L34 -54 L29 -89Z','#a95646');
    path('M-38 -57 L-4 10 L-47 35 L-60 -35Z M35 -57 L-3 10 L41 35 L58 -39Z','#466381',ink,3);
    path('M-42 -50 L-84 -30 L-99 149 L-77 221 L-51 27Z M43 -50 L78 -31 L103 182 L84 216 L52 33Z','#d88431',ink);
    pen('M-73 -33 Q-88 71 -87 110 M72 -27 L88 121','#ffc776',3);
    pen('M-2 16 L-10 217','#18273b',3);
    for(let i=0;i<4;i++)oval(6,46+44*i,3,3,'#92a9b2',ink,1);
    pen('M-48 -11 L-2 137 L54 -13','#121d2e',10);
    pen('M-48 -11 L-2 137 L54 -13','#425469',3);
    at(-5+lean*9,139,-.09*lean,()=>{
      box(-21,0,42,50,4,'#bfcace',ink,3);box(-9,-7,18,12,2,'#497684',ink,2);
      box(-13,14,26,6,1,'#276372');box(-10,26,20,3,1,'#879793');box(-10,33,17,3,1,'#879793')
    });
    at(-5-lean*9,-159+turn*10+breath,turn*-.125+.04,()=>face(s))
  })
}
function upperSleeve(s,far){
  const {shoulder,elbow,farShoulder,farElbow}=s.anchors;
  const start=far?farShoulder:shoulder,end=far?farElbow:elbow,mirror=far?-1:1;
  // This coordinate frame runs from the shoulder seam to the bend of the elbow.
  at(start.x,start.y,Math.atan2(start.x-end.x,end.y-start.y),()=>{
    c.scale(mirror,Math.hypot(end.x-start.x,end.y-start.y)/155);
    const shell='M 19 -27 C -15 -47 -39 -19 -41 19 Q -44 50 -38 85 L -41 104 Q -43 109 -39 118 L -38 145 Q -39 190 -3 192 Q 32 189 33 163 L 30 122 Q 35 115 29 103 L 29 61 Q 34 15 23 -4';
    path(shell,grad(-47,16,36,125,far?'#cc7535':'#f7ad4e','#d57733','#91402c'),ink,4);
    path('M-32 22 Q-26 -16 3 -21 Q-19 -20 -21 20 L-28 87Z','#ffd18277');
    pen('M-34 108 Q-15 108 -4 120 L-18 103 M24 77 Q11 92 15 103','#86412b',2.5);
    pen('M-41 68 Q-47 23 -34 4',far?'#ed9948':rim,2.4)
  })
}
function foreSleeve(elbow,wrist){
  const L=Math.hypot(elbow.x-wrist.x,elbow.y-wrist.y);
  at(wrist.x,wrist.y,Math.atan2(elbow.y-wrist.y,elbow.x-wrist.x),()=>{
    if (elbow.x<wrist.x) c.scale(1,-1);
    const a=L*.36,b=L*.68;
    // The open upper seam blends into the outside of the elbow.
    const d='M9 -22 Q'+a+' -30 '+b+' -31 Q'+(L-2)+' -35 '+(L+15)+' -28 C'+(L+39)+' -18 '+(L+44)+' 24 '+(L+13)+' 33 Q'+L+' 39 '+b+' 33 L'+a+' 29 Q22 32 9 20Z';
    path(d,grad(0,-32,0,32,'#e6a146','#d97a30','#a74d2e'),ink,3.3);
    // A folded fabric crease softens the seam on the inside of the elbow.
    pen('M'+a+' -28 Q'+b+' -32 '+(L-5)+' -31','#8b432d',1.7);
    pen('M22 -18 Q'+b+' -31 '+(L-1)+' -26','#f6b561',3);
    pen('M24 5 L32 19 L33 9 M'+(L-11)+' 28 l-9 -11 2 9','#964127',2.3);
    path('M-3 -18 Q8 -24 21 -23 Q28 0 21 23 Q5 25 -3 19Z',grad(0,-22,0,22,'#e58d46','#b55d32','#853a2c'),ink,3.3);
    for(let j=-14;j<=15;j+=6)pen('M1 '+j+'l18 '+(j*.15),'#82432e',1.5)
  })
}
function hand(s){
  const {finger}=s.anchors;
  const curl=s.curl;
  at(finger.x,finger.y,s.handPose.roll+Math.PI,()=>{
    c.scale(-s.palm/70,1);
    // Open fingers settle on the desktop. The pads flex as they wrap the lid.
    const tint=grad(30,-26,30,12,'#ffcd98','#efa577','#c96b58');

    // The thumb sits behind the index finger and tucks under on contact.
    if (curl<1) {
      c.save();c.globalAlpha=1-curl;
      path('M51 -5 Q41 4 31 7 Q26 15 36 15 L52 10 L64 1Z','#d78764',ink,2);
      c.restore();
    }
    const v=(a,b)=>mix(a,b,curl);
    const outline=[
      ['M',71,-14],['Q',58,-13,46,-21],['Q',35,-27,23,-22],
      ['L',7,-16],['Q',2,-14,0,-10],['L',v(-5,-4),v(-5,11)],
      ['Q',v(-8,-4),v(3,19),3,v(1,16)],['Q',7,v(1,15),9,v(-1,8)],
      ['L',v(18,12),-5],['L',v(4,10),v(3,16)],
      ['Q',v(0,9),v(10,23),v(12,17),v(9,20)],
      ['Q',v(15,21),v(8,20),v(24,23),v(3,0)],
      ['L',v(14,23),v(10,19)],['Q',v(16,29),v(17,24),v(27,33),v(12,12)],
      ['L',v(35,34),v(8,-1)],['L',v(29,34),v(13,16)],
      ['Q',v(32,39),v(19,22),47,9],['Q',55,7,61,12],['L',71,13],['Z']
    ];
    path(outline.map(a=>a.join(' ')).join(' '),tint,ink,2.8);
    pen('M'+v(18,12)+' -5 Q19 -12 27 -14 M24 2 Q27 -5 34 -8 M35 '+v(8,1)+' Q40 -2 43 -2','#8c4842',1.7);
    pen('M8 -13 Q21 -21 33 -20','#ffe4ba',2.3)
  });
}
function restingHand(s){
  const {x,y}=s.anchors.farWrist;
  at(x,y,-.28,()=>{
    path('M1 -14 C-16 -15 -28 -24 -43 -18 L-68 -6 Q-80 1 -71 5 Q-75 13 -61 11 Q-61 17 -49 15 Q-46 20 -30 14 Q-18 10 -10 14 L1 14Z',grad(0,-17,0,15,'#ffcc97','#e49a70'),ink,3);
    pen('M-71 5 Q-57 -3 -45 -5 M-61 11 Q-47 3 -38 2 M-49 15 L-30 8','#995046',2);
    pen('M-58 -9 L-44 -15','#ffddab',2);
  })
}
function grade(s){
  if(s.staged){
    box(0,0,W,H,0,grad(0,350,1150,450,'#18568320','#00000000','#ff803517'));
    box(0,0,W,H,0,grad(270,220,920,565,'#052e603a','#090e2115','#f2994610'));
    glow(373,350,243,'#759fcd2a');
    glow(919,502,113,'#00e0dc0d');
  }
  const g=c.createRadialGradient(585,389,303,585,389,740);g.addColorStop(0,'#030c2100');g.addColorStop(1,'#020919a1');
  box(0,0,W,H,0,g)
}
function dawn(){
  box(-64,-20,544,540,0,grad(0,0,0,300,'#705b8f','#ed997b','#ffe8a1'));
  glow(223,156,140,'#ffe497b8');
  oval(223,156,32,32,'#fff3c4');
  path('M-35 101 Q40 98 72 80 Q100 69 120 84 Q160 68 183 96 L272 101Z','#ffe6c763');
  path('M161 180 Q200 172 240 170 Q266 150 290 167 Q324 144 358 170 L445 181Z','#ffc6ad81');
}
function rain(s){
  const rand=random(74);
  for(let i=0;i<150;i++){
    const x=rand()*490,y=rand()*540,speed=4+rand()*7;
    const v=(y+speed*s.f)%540-35, u=x-.14*v;
    pen('M'+u+' '+v+'l-2 13',i%3?'#92c4fa72':'#d7f3ff90',.65+rand()*.85);
  }
}
function aperture(h){const p=new Path2D();p.rect(0,0,399,h);return p}
export const masks={window:()=>aperture(478),buildings:()=>aperture(474)};
const drawings={
  walls,night,dawn,rain,frame,shelves,ambient,chair,actor,desk,shadows,computer,hand,mug,robot,grade,
  distant:()=>city(0),middle:()=>city(1),near:()=>city(2),
  arm:s=>{upperSleeve(s,true);upperSleeve(s,false)},
  forearm:s=>{
    const {farElbow,farWrist,elbow,wrist}=s.anchors;
    foreSleeve(farElbow,farWrist);restingHand(s);foreSleeve(elbow,wrist);
  }
};
export const painters=Object.fromEntries(Object.entries(drawings).map(([name,fn])=>
  [name,(ctx,s)=>{c=ctx;c.lineJoin='round';c.lineCap='round';fn(s)}]));
