// Marlowe Post, an original courier. Use the Porchlight foot clock so the
// comparison changes the performer while keeping the set and stride fixed.
import { Path2D } from '@napi-rs/canvas';
import { pose } from '../../skills/animspec-background/examples/autumn/alba.mjs';
import { ease, plus, reach } from '../../packages/kit/src/staging.mjs';

export function courier(frame, gap = 0) {
  const m = pose(frame);
  const offer = ease(frame, 128, 151) - ease(frame, 161, 182);
  const shoulder = {x:-17, y:m.bob-59};
  const tilt = .3 - .48*offer + .055*Math.cos(m.phase);
  const wrist = plus(shoulder, 48+25*offer, 53-20*offer);
  const arm = reach(shoulder, wrist, 43, 42, 1);
  if (arm.error > 1e-6) throw Error('Courier arm cannot reach');
  const palm = plus(wrist, 10*Math.cos(tilt), 10*Math.sin(tilt) - gap);
  return {...m, offer, arm:{shoulder, elbow:arm.joint, wrist, palm, tilt}};
}

export function drawCourier(g, m) {
  const ink='#2b1c2b', rust='#ce4b26', apricot='#ff9842', cream='#fff0c8';
  const teal='#15565c', light='#398584', gold='#ffbd4b', dark='#203141';
  const {bob,phase,cat,blink,near,back,arm,offer}=m;
  const place=(x,y,r,draw)=>{g.save();g.translate(x,y);g.rotate(r);draw();g.restore()};
  function shape(d,c,w=2.6,outline=ink) {
    const path=new Path2D(d);
    if(c){g.fillStyle=c;g.fill(path)}
    if(w){g.lineWidth=w;g.strokeStyle=outline;g.stroke(path)}
  }
  const line=(d,c,w)=>shape(d,null,w,c);
  function dot(x,y,r,h,c,w=0){
    g.beginPath();g.ellipse(x,y,r,h,0,0,2*Math.PI);g.fillStyle=c;g.fill();
    if(w){g.strokeStyle=ink;g.lineWidth=w;g.stroke()}
  }
  function tube(a,b,c,width) {
    const d='M'+a.x+' '+a.y+'L'+b.x+' '+b.y;
    line(d,ink,width+5);line(d,c,width);
  }
  function boot({hip,knee,ankle,heel,side}){
    const top=plus(hip,0,0);
    tube(top,knee,side?ink:dark,21);
    tube(knee,ankle,side?ink:'#643139',14);
    place(ankle.x,ankle.y,heel,()=>{
      shape('M-10 -22L9 -21L7 -6Q38 -3 27 10H-11Z',side?'#422734':'#8e422b');
      shape('M-12 -25H11L10 -17L-11 -18Z',side?'#703332':'#c05c2b',2);
      line('M-10 8H27',ink,4);
      line('M11 -3L7 1M16 -1L13 3',gold,1.7);
      if(!side)line('M21 0 Q26 1 26 4',cream,2)
    });
  }
  g.save();g.translate(m.x,m.floorY);g.lineJoin='round';g.lineCap='round';
  dot(38,0,91,7,'#50293236');dot(0,0,43,5,'#46233341');
  for(const l of [near,back])dot(l.ankle.x+5,l.sole.y-m.floorY,21,3,l.stance?'#4723389a':'#422b3b21');
  // Brush follows the hips with a lag. The tip stays on one side throughout.
  place(-19,bob+11,.11*Math.sin(phase-.7),()=>{
    shape('M12 0C-8 34 -51 60 -92 32Q-112 18 -126 -16L-135 -40Q-106 -26 -78 -26C-35 -25 -35 17 12 -12Z',rust,3);
    shape('M-79 40Q-119 24 -135 -40Q-115 -28 -77 -26L-91 -11L-73 -8L-86 5L-68 7Z',cream,2);
    line('M-73 -20Q-58 -17 -49 -6',apricot,5);
    line('M-108 13Q-94 31 -80 31','#e49b59',3);
  });
  boot(back);boot(near);
  const far=m.arms[1], hand=plus(far.wrist,4,27);
  tube(plus(far.shoulder,0,29),plus(far.elbow,0,29),dark,18);
  tube(plus(far.elbow,0,29),hand,teal,15);
  dot(hand.x,hand.y+6,10,13,ink);
  place(0,bob,0,()=>{
    shape('M-32 -53Q-35 -74 -8 -76L19 -74Q33 -69 37 -34L43 22Q-13 36 -47 17Z',teal,3);
    shape('M-45 9L-15 -10L32 -18L40 20Q-6 34 -45 16Z','#183b48',0);
    line('M-44 14Q-10 30 40 18M18 -56L26 22',light,2);
    shape('M-25 -69L3 -32L26 -70Z',cream);
    shape('M-23 -64L-4 -49L-9 -45L10 -29L-21 -40L-16 -48Z',light,2);
    for(let i=0;i<3;i++)dot(27+i*2,-38+18*i,3,3,gold,1.3);
    line('M18 -62L-33 4',ink,13);line('M18 -62L-33 4','#a6542e',8);
    place(-37,5,.14*Math.cos(phase-.55),()=>{
      shape('M-24 -19H23L26 20Q26 28 18 28H-19Q-26 27 -26 19Z','#8a3928');
      shape('M-25 -17Q0 -24 23 -18L24 2Q-1 15 -25 1Z','#cd6c32');
      line('M-20 -13L15 -14','#ffb359',2);
      shape('M-6 0H4V14H-6Z',gold,1.8);
    });
    // Two scarf tails trail behind the advancing head.
    place(-16,-72,.12*Math.sin(phase*2),()=>{
      shape('M5 5Q-17 -10 -51 2L-70 -1L-60 10L-69 16Q-48 24 -34 13L-1 16Z','#ae3033');
      line('M-59 5L-55 15M-53 6L-50 14',gold,2);
    });
    shape('M-30 -80Q-1 -66 30 -79L32 -66Q11 -49 -28 -61Z','#e44932');
    line('M-24 -70Q0 -58 23 -67','#ffac46',3);
    place(0,-80,.025*Math.sin(phase*2)+cat*.28,()=>{
      shape('M15 -65L43 -95Q50 -56 38 -37Z',rust,3);
      shape('M25 -65L39 -83L40 -55Z',ink,0);
      shape('M-34 -33C-41 -72 12 -89 37 -55Q45 -44 42 -28L67 -24Q62 -5 30 0Q0 13 -35 -12L-47 -22L-35 -20L-49 -36Z',apricot,3);
      shape('M-41 -25L-29 -19L-35 -29Q-5 -29 2 -14Q14 -32 38 -29L62 -23Q59 -4 23 0Q-7 10 -41 -25Z',cream,0);
      // The forward ear cuts through the cap silhouette.
      shape('M-32 -57Q-47 -71 -46 -102Q-21 -94 -5 -65L-11 -42Z',rust,3);
      shape('M-31 -63L-41 -92Q-22 -80 -17 -63L-26 -66L-25 -56Z',ink,0);
      shape('M-15 -65Q-14 -80 -28 -85C-15 -102 26 -104 41 -80L38 -65Z',teal,3);
      line('M-18 -86Q3 -99 29 -85',light,4);
      shape('M-16 -69Q13 -78 39 -75L41 -64L-13 -56Z',dark,2);
      line('M-12 -60L34 -68',gold,2.5);
      shape('M10 -61Q73 -80 59 -60Q54 -54 22 -55Z',dark,2.5);
      dot(17,-76,9,9,gold,2);
      line('M12 -77L17 -74L22 -78',ink,1.8);
      for(const [x,y,w] of [[34,-40,5.5],[11,-38,9]]){
        const h=(1-blink)*12;
        if(h<2)line('M'+(x-w)+' '+y+'q'+w+' 6 '+(2*w)+' 0',ink,3);
        else{
          dot(x,y,w,h,cream,1.8);
          dot(x+w*.39,y+cat*h*.34,w*.57,h*.78,ink);
          dot(x+w*.22,y-h*.3,1.55,1.55,'white');
        }
      }
      line('M1 -51Q6 -57 16 -53',ink,2.7);
      dot(62,-24,8,6.5,ink);dot(64,-26,2.6,1.3,cream);
      line('M28 -15Q37 '+(-5+offer*5)+' 57 -17M28 -17L25 -13',ink,2.3);
      for(let i=0;i<3;i++)dot(4+i*5,-17+i%2*3,1.6,1.6,'#b74a27');
    });
  });
  const {shoulder,elbow,wrist,palm,tilt}=arm;
  tube(shoulder,elbow,light,22);tube(elbow,wrist,light,18);
  place(wrist.x,wrist.y,Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x),()=>{
    shape('M-10 -12H0V12H-10Z',teal,2);line('M-6 -10V10',gold,2);
  });
  place(palm.x,palm.y,tilt,()=>{
    dot(-1,0,12,10,ink);
    shape('M1 -25H47V6H1Z',cream,2.5);
    line('M1 -25L24 -7L47 -25M3 5L17 -11M46 5L31 -11','#924231',1.7);
    dot(24,-8,4.5,4.5,'#bf342f',1.3);
    dot(4,-5,7,5,ink);dot(6,5,8,4,ink);
    line('M1 -7L7 -7','#a35743',1.6);
  });
  g.restore();
}
