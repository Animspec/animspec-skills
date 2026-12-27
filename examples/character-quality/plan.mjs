import {courier} from './marlowe.mjs';
export const start=112, frames=96, key=42;
// Keep the cat visible for the offer. Both performers move back the same distance.
export const shift=-64;
export const gapAt=(i,broken)=>broken && i===key ? 32 : 0;
export function makePlan(broken=false){
  const rules=[
    {id:'Cuff to palm',kind:'length',a:'wrist',b:'palm',value:10,tolerance:.01},
    {id:'Upper arm',kind:'length',a:'shoulder',b:'elbow',value:43,tolerance:.01},
    {id:'Forearm',kind:'length',a:'elbow',b:'wrist',value:42,tolerance:.01},
    {id:'Wrist bend',kind:'turn',a:'elbow',b:'wrist',c:'palm',tolerance:45}
  ];
  for(const [name,offset] of [['near',0],['back',14]]){
    for(let i=-offset;i<frames;i+=28){
      rules.push({id:name+' plant '+i,kind:'pin',a:name,from:Math.max(0,i),to:Math.min(i+15,frames),
        at:{x:shift-124+4.25*(start+i+7),y:582-(offset?3:0)},tolerance:.01});
    }
  }
  const samples=Array.from({length:frames},(_,i)=>{
    const m=courier(start+i,gapAt(i,broken));
    const {shoulder,elbow,wrist,palm}=m.arm;
    const foot=leg=>({x:leg.sole.x+shift,y:leg.sole.y});
    return {anchors:{shoulder,elbow,wrist,palm,near:foot(m.near),back:foot(m.back)}};
  });
  return {mode:'original',character:'Marlowe Post',reference:'Alba Spool • Casting Call 02, Porchlight adaptation',
    source:'https://animspec.github.io/character-guide/casting-call/',
    action:'A fox courier notices the cat, presents a sealed letter and resumes the delivery route.',
    sheet:'comparison.png',frames,staging:{samples,rules}};
}
