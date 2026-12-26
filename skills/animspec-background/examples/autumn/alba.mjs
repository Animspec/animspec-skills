// Alba Spool • Casting Call 02. Adapted from the earlier Alba & Flit study.
// Retain the head drawing and expressions, build a new full-body sidewalk performance.
import {Path2D} from '@napi-rs/canvas';
import {ease,reach} from '../../scripts/staging.mjs';
const {PI,sin,cos}=Math, TAU=2*PI;
const K='#251a25', B='#5b302a', C='#ffce93', W='#ffebbb', H='#fff5d8', S='#d89159', R='#ac4f32';
const vest='#312632', far='#603949';
const floorY=582, stepFrames=14, pace=4.25;
function mod(f,n){return ((f%n)+n)%n}
export function pose(f){
  const x=-124+pace*f,u=mod(f,28)/28,phase=u*TAU;
  const bob=-151+3.9*cos(phase*2-.50);
  const cat=ease(f,130,154)-ease(f,168,187);
  const blink=Math.max(...[63,136,179,246,293].map(i=>Math.max(0,1-Math.abs(f-i)/2.7)));
  function leg(side){
    const a=mod(f+side*stepFrames,28)/28,v=Math.max(0,2*a-1);
    const run=pace*stepFrames;
    const footX=run*(.5-2*a+2*(v*v*(3-2*v)));
    const lift=sin(v*PI)**2*(24+7*cos(v*PI));
    const y=-lift-(side?3:0);
    const ankle={x:footX,y:y-12},hip={x:side?5:-5,y:bob};
    const ik=reach(hip,ankle,73,73,-1);
    if(ik.error>.0001)throw Error('Stride too long at '+f);
    const heel=Math.min(1,lift/10)*(.50*sin(2*PI*v)+.15);
    return {ankle,hip,knee:ik.joint,heel,stance:a<=.5,sole:{x:x+footX,y:floorY+y},side};
  }
  const near=leg(0),back=leg(1);
  function arm(side){
    const swing=cos(phase-.14)*(side?1:-1);
    const a=.46*swing-.09,b=.38*swing+.34+.09*sin(phase)*(side?1:-1);
    const shoulder={x:side?17:-15,y:bob-87};
    const elbow={x:shoulder.x+49*sin(a),y:shoulder.y+49*cos(a)};
    const wrist={x:elbow.x+42*sin(b),y:elbow.y+42*cos(b)};
    return {shoulder,elbow,wrist,a,b,side};
  }
  return {f,x,phase,bob,cat,blink,near,back,arms:[arm(0),arm(1)],floorY};
}
export function drawAlba(g,m){
  const {x,bob,phase,cat,near,back,f}=m;
  const fill=(d,c=K,clip)=>{g.save();if(clip)g.clip(new Path2D(clip));g.fillStyle=c;g.fill(new Path2D(d));g.restore()};
  const ink=(d,w=3,c=K)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke(new Path2D(d))};
  const draw=(d,c=C,w=2)=>{fill(d,c);ink(d,w)};
  const oval=(x,y,a,b)=>{const p=new Path2D();p.ellipse(x,y,a,b,0,0,TAU);return p};
  const o=(x,y,a,b,c=K,w=0)=>{g.fillStyle=c;const p=oval(x,y,a,b);g.fill(p);if(w){g.lineWidth=w;g.strokeStyle=K;g.stroke(p)}};
  function at(x,y,r,fn){g.save();g.translate(x,y);g.rotate(r);fn();g.restore()}
  function hair() {
    // dark waved bob with a pin curl on the forehead
    fill(
      "M-93 31 C-149 23 -133 -45 -100 -43 Q-123 -71 -90 -92 Q-103 -65 -81 -77 C-53 -144 71 -127 83 -64 Q111 -54 109 -15 Q124 -8 122 -37 Q149 -7 129 10 Q170 35 139 64 Q157 95 101 103 Q90 133 38 120 L-67 76 Q-119 93 -124 49 Q-139 26 -93 31Z",
    );
    o(-95, 36, 35, 37);
    o(-61, 70, 31, 23);
    o(85, 81, 42, 33);
    ink(
      "M-105 -65 Q-113 -76 -98 -87 M-101 -30 Q-129 -25 -116 8 M113 10 Q131 8 131 -13 M136 33 Q144 57 120 61 M116 77 Q112 93 90 91",
      3.5,
      "#99613a",
    );
  }
  function face(m) {
    const lean = m.nod,
      blink = m.blink;
    at(0, 0, lean, () =>
      at(0, -119, 0, () => {
        hair();
        draw(
          "M-90 -18 C-85 -94 -20 -105 35 -77 Q89 -49 66 23 Q96 10 94 42 Q91 68 57 58 C40 77 3 114 -34 110 Q-104 89 -90 -18Z",
          C,
          4.3,
        );
        fill("M-88 -11 Q-85 -83 -14 -86 C-65 -81 -82 -40 -88 -11", H);
        fill("M-26 107 Q-1 107 49 64 Q4 114 -26 107", B);
        ink("M65 45 C79 17 95 43 74 48", 3);
        fill(
          "M-92 -37 Q-90 -90 -37 -98 Q-92 -72 -27 -56 C-47 -78 -36 -111 2 -108 C46 -109 19 -72 83 -55 Q73 -112 4 -117 Q-71 -120 -92 -37",
        );
        fill(
          "M-13 -99 C-52 -72 1 -39 17 -69 C26 -90 -2 -101 -10 -85 Q-15 -73 -3 -72 Q-14 -84 1 -85 Q15 -82 7 -70 Q-5 -58 -23 -76 Q-32 -95 -13 -99",
          K,
        );
        fill(
          "M34 -78 C99 -48 39 -2 60 17 C47 22 43 2 51 -8 Q30 0 41 24 C51 44 70 41 88 26 Q92 -66 34 -78",
        );
        for (let i = 0; i < 4; i++)
          ink(
            "M" +
              (52 + i * 7) +
              " -62 Q" +
              (85 + i * 6) +
              " -32 " +
              (75 + i * 7) +
              " -7",
            2,
            "#99613a",
          );
        ink("M49 27 Q61 37 74 30 M-74 -75 Q-65 -90 -50 -90", 2, S);
        // gaze follows the cat while upper lids close independently of the jaw
        const gaze = m.gaze;
        const eye = (x, y, side) => {
          at(x, y, side * 0.07, () => {
            let r = side < 0 ? 22 : 29,
              level = -6 - m.surprise * 13 + blink * (23 + m.surprise * 13),
              tilt = (1 - blink) * side * 7;
            const lid =
              "M" +
              -r +
              " " +
              (level - tilt) +
              " Q-4 " +
              (level - 8 + blink * 17) +
              " " +
              r +
              " " +
              (level + tilt);
            if (blink < 0.95) {
              const opening =
                lid +
                " C" +
                r +
                " 30 " +
                (-r + 3) +
                " 35 " +
                -r +
                " " +
                (level - tilt) +
                "Z";
              draw(opening, W, 2.1);
              fill(oval(-r * 0.54, 1 + 8 * gaze, 10, 15), K, opening);
              fill(oval(-r * 0.54 + 4, -4 + 8 * gaze, 2.4, 3), H, opening);
            }
            ink(lid, 5.5, K, [0, 0]);
            const u = side * r,
              v = level + side * tilt;
            fill(
              "M" +
                u +
                " " +
                (v - 2) +
                " Q" +
                (u + side * 6) +
                " " +
                v +
                " " +
                (u + side * 14) +
                " " +
                (v - 6) +
                " Q" +
                (u + side * 11) +
                " " +
                (v + 5) +
                " " +
                u +
                " " +
                (v + 2),
            );
            if (blink < 0.6)
              ink("M" + (-r + 5) + " -11 Q-3 -47 " + (r - 2) + " -7", 1.8);
            at(0, -35 - 10 * m.brow, side * 0.13, () =>
              fill("M-21 1 Q-3 -26 20 0 Q0 -11 -21 1"),
            );
          });
        };
        eye(-64, 7, -1);
        eye(1, 0, 1);
        ink("M-39 -11 Q-27 17 -48 29 Q-43 36 -33 38", 3.4);
        for (let j = 0; j < 3; j++)
          ink("M" + (10 + j * 6) + " 31 L" + (7 + j * 6) + " 39", 1.9, R);
        at(-26, 56, -0.13, () => {
          const sm = m.smile,
            h = 11 + sm * 9;
          if (m.surprise > 0.63) o(0, 3, 7, 10, K);
          else {
            const lip =
              "M-22 -4 Q-16 0 -11 -1 Q-5 -5 0 -1 C6 -4 10 4 23 -6 Q2 " +
              h * 2 +
              " -15 4Z";
            fill(lip, K);
            fill(oval(3, h - 4, 11, 4), R, lip);
            ink("M19 -9 Q23 -5 28 -6 M-23 -2 L-19 -8", 2.4);
          }
        });
      }),
    );
  }
  // Draw tapered, connected limbs in their individual local frames.
  function shins({hip,knee,ankle,heel,side}){
    const a=side?'#774645':'#b66a46';
    const leg='M'+hip.x+' '+hip.y+' L'+knee.x+' '+knee.y+' L'+ankle.x+' '+ankle.y;
    ink(leg,17,K);ink(leg,13,a);
    at(knee.x,knee.y,-Math.atan2(ankle.x-knee.x,ankle.y-knee.y),()=>{
      fill('M-6 1Q-12 23 -5 46L-4 63H5L7 22L6 1Z',a);
      if(!side)ink('M-5 6Q-8 22 -4 43',1.5,'#e49857')
    });
    at(ankle.x,ankle.y,heel,()=>{
      draw('M-8 -5Q-14 -1 -12 10L-5 11L-3 7Q4 11 14 11H23Q27 0 13 -1L7 -4Q4 5 -8 -5Z',side?K:'#382433',1.9);
      ink('M-11 10L-6 10M2 8Q9 11 22 10',1.3,'#e49e56');
      ink('M-7 -4L5 2L9 -2',2.3,K);o(3,1,1.5,1.5,'#ffd67e');
      if(!side)ink('M12 3Q17 1 21 5',1.5,'#ffe0a5')
    })
  }
  function arm({shoulder,elbow,wrist,a,b,side}){
    const sleeve=side?'#d6a36a':W,skin=side?'#d78d58':C;
    at(elbow.x,elbow.y,-b,()=>{
      draw('M-8 -5Q-10 4 -8 13L-5 42Q-6 48 -3 54Q-1 60 2 58Q7 61 8 55Q14 51 5 42Q4 30 8 11Q11 0 8 -4Z',skin,2);
      ink('M4 56L4 51M8 54L7 49M-4 46Q-1 48 -1 51',1.25);
      if(!side)ink('M-6 9L-3 37',2,H)
    });
    at(shoulder.x,shoulder.y,-a,()=>{
      draw('M-10 39Q-20 4 -11 -4Q-3 -15 8 -9Q19 -3 13 24L10 40Z',sleeve,2.3);
      ink('M-8 31Q-5 24 -8 13M7 35L10 23',1.3,S);
      draw('M-14 33Q0 29 14 35Q18 40 12 45L12 48Q0 44 -12 48Q-17 44 -14 33Z',sleeve,2);
      ink('M-13 40Q-3 36 8 41',1.4,B)
    });
  }
  g.save();g.lineCap='round';g.lineJoin='round';
  g.translate(x,m.floorY);
  o(44,0,94,7,'#50293230');o(0,0,41,4,'#3c233339');
  for(const leg of [near,back])o(leg.ankle.x+4,leg.side?-2:0,leg.stance?22:13,3,leg.stance?'#5d302e82':'#422b3b30');
  shins(back);shins(near);arm(m.arms[1]);
  at(0,bob,0,()=>{
    const flutter=4*sin(2*phase+.7);
    // Drape over the advancing knee instead of allowing it through the front seam.
    const edge=Math.max(43,near.knee.x+13,back.knee.x+13);
    const skirt='M-26 -11Q-42 4 -39 36L'+(-51+flutter)+' 72Q-17 86 '+edge+' 74Q'+(edge+2)+' 37 24 -10Z';
    draw(skirt,'#392b3b',2.6);
    fill('M-26 3 Q-24 39 -44 73L-13 77L-6 3Z','#2b2231',skirt);
    ink('M-26 9L-38 65M15 5L24 65',1.7,'#90594c');
    ink('M-44 68Q-15 80 '+(edge-5)+' 70',2.1,'#d69758');
    draw('M-13 -120L-13 -94L-29 -85L0 -42L28 -94L11 -101L13 -122Z',C);
    fill('M-12 -112L13 -116L11 -101L-12 -96',S);
    draw('M-31 -83Q-25 -99 -10 -97L11 -83L17 -96Q34 -91 34 -71Q48 -48 27 -32L30 9L13 4L6 15L-33 -2Q-19 -13 -28 -44Z',vest,2.5);
    draw('M-18 -96L-8 -101L14 -71L17 -99L28 -88L30 -72L22 -76L13 -53L-3 -79L-7 -71Z',W,1.8);
    ink('M13 -56Q24 -29 6 13L-32 -3M12 2L28 8',1.6,'#f3b96c');
    for(let i=0;i<4;i++)o(19-i*i*.9,-44+i*12,2.3,2.3,'#ffda82');
    // A projectionist's small round film tin on a leather shoulder strap.
    ink('M-9 -96Q-26 -45 -39 14',8,K);ink('M-9 -96Q-26 -45 -39 14',4,'#a45332');
    at(-39+3*sin(phase-.3),15+1.8*cos(phase*2),-.22+.11*cos(phase),()=>{
      o(-3,0,21,22,'#743f2d',2);o(1,0,20,22,'#237171',2.3);o(1,0,16,18,'#24535a',1.6);
      for(let i=0;i<5;i++)o(1+10*cos(TAU*i/5),11*sin(TAU*i/5),4,4,'#e8b66d',1);
      o(1,0,3,3,'#ffdda0',1.5)
    });
    at(0,-99,.235*cat+.022*sin(phase*2),()=>{
      g.scale(-.292,.292);
      face({nod:0,blink:m.blink,brow:.15+cat*.65,surprise:0,smile:.15+cat*.8,gaze:.05+1.18*cat})
    })
  });
  arm(m.arms[0]);
  g.restore()
}
