import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {W,H,FPS,FRAMES,viewAt,createCafe} from '../skills/animspec-background/examples/cafe/cafe.mjs';

const cafe=createCafe();
function sample(scene,f) {
  const canvas=createCanvas(W,H);
  const view=scene.render(canvas.getContext('2d'),{t:f/FPS},viewAt(f));
  return {view,pixels:Buffer.from(canvas.data())};
}

test('café motion is seekable, with a masked interior and moving train',()=>{
  const {pixels,view:{order}}=sample(cafe,96);
  assert.ok(order.indexOf('train')>=0 && order.indexOf('train')<order.indexOf('bridge'));
  assert.ok(order.indexOf('glints')>=0 && order.indexOf('glints')<order.indexOf('trim'));
  assert.ok(!pixels.equals(sample(cafe,192).pixels));
  assert.ok(pixels.equals(sample(cafe,96).pixels));
  assert.throws(()=>cafe.edit({counter:{x:3}}),/Locked/);
});

test('shop and lamp reflections follow their separate sources across the pan',()=>{
  const broken=cafe.edit({water:{parallax:0}});
  for(const f of [0,96,FRAMES-1]){
    const {view:{project}}=sample(cafe,f);
    const point={x:125,y:604};
    assert.deepEqual(project('lamp',point),project('lampGlow',point));
    assert.deepEqual(project('sign',point),project('water',point));
    assert.notEqual(project('lamp',point).x,project('sign',point).x);
    assert.notEqual(project('sign',point).x,sample(broken,f).view.project('water',point).x);
  }
});
