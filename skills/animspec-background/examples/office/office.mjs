import {createLayers} from '../../scripts/layers.mjs';
import {painters,masks} from './art.mjs';
import layers from './set.json' with {type:'json'};
import sunrise from './dawn.json' with {type:'json'};

export function office(createCanvas) {
  const night=createLayers(layers,{painters,masks,createCanvas});
  return {night,dawn:night.edit(sunrise)};
}
export const cameraAt=f=>({zoom:1.16,panX:68*Math.cos(Math.PI*f/167)});

// Use the actual painter transforms, with the reference points on the supporting plane.
export function observe(s,{order,project}){
  const anchors={};
  const owners={finger:'hand',elbow:'arm',wrist:'forearm',farElbow:'arm',farWrist:'forearm',
    rest:'forearm',contact:'computer',corner:'computer',axle:'computer',deck:'computer',
    bot:'robot',support:'desk',cup:'mug'};
  for(const [key,id] of Object.entries(owners))anchors[key]=project(id,s.anchors[key]);
  for(const rule of s.checks.filter(r=>r.kind==='pin'))anchors[rule.a+'Target']=project('desk',rule.at);
  return {order,anchors};
}
