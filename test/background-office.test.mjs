import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {draw} from '../skills/animspec-staging/examples/office/art.mjs';
import {shot as original} from '../skills/animspec-staging/examples/office/shot.mjs';
import {office,observe,cameraAt} from '../skills/animspec-background/examples/office/office.mjs';
import {shot,W,H,FRAMES} from '../skills/animspec-background/examples/office/shot.mjs';
globalThis.Path2D=Path2D;
const {night,dawn}=office(createCanvas);
test('fixed camera preserves all approved office frames pixel for pixel',()=>{
  const a=createCanvas(W,H),b=createCanvas(W,H);
  for(let f=0;f<FRAMES;f++){
    a.getContext("2d").clearRect(0,0,W,H); b.getContext("2d").clearRect(0,0,W,H);
    draw(a.getContext('2d'),original(f));
    night.render(b.getContext('2d'),shot(f));
    assert.ok(a.data().equals(b.data()),'different frame '+f);
  }
});
test('weather edit is confined to window aperture, grip follows lid under camera travel',()=>{
  const a=createCanvas(W,H),b=createCanvas(W,H);
  for(let f=0;f<FRAMES;f++){
    a.getContext("2d").clearRect(0,0,W,H); b.getContext("2d").clearRect(0,0,W,H);
    const s=shot(f),camera=cameraAt(f);
    const view=night.render(a.getContext('2d'),s,camera);
    const other=dawn.render(b.getContext('2d'),s,camera);
    const corner=view.project('outside',{x:399,y:478});
    const src=a.data(),dst=b.data();
    let changed=0;
    for(let i=0;i<src.length;i+=4){
      if(src.readUInt32LE(i)===dst.readUInt32LE(i))continue;
      changed++;
      if(i/4%W>=Math.ceil(corner.x)||Math.floor(i/4/W)>=Math.ceil(corner.y))
        assert.fail('weather escaped window at '+f);
    }
    assert.ok(changed>1000);
    const aa=observe(s,view).anchors;
    assert.deepEqual(aa,observe(s,other).anchors);
    if(f>=54&&f<110)assert.ok(Math.hypot(aa.finger.x-aa.contact.x,aa.finger.y-aa.contact.y)<.01);
  }
});
