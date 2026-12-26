import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {createCafe,FRAMES,H,W} from '../skills/animspec-background/examples/cafe/cafe.mjs';
import {autumnScene,renderFrame} from '../skills/animspec-background/examples/autumn/autumn.mjs';
import {pose} from '../skills/animspec-background/examples/autumn/alba.mjs';

test('autumn keeps the café and stages Alba between the porch and lamp',()=>{
  const scene=autumnScene(),base=createCafe().document(),nodes=scene.document();
  assert.deepEqual(nodes.find(n=>n.id==='shop'),base.find(n=>n.id==='shop'));
  for(const id of ['showers','lampGlow','water','ripples']){
    assert.ok(base.some(n=>n.id===id));
    assert.ok(!nodes.some(n=>n.id===id));
  }
  assert.throws(()=>scene.edit({alba:{x:4}}),/Locked/);
  const canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
  const {order,project}=renderFrame(scene,ctx,145);
  for(const id of ['porch','alba','lamp'])assert.ok(order.includes(id));
  assert.ok(order.indexOf('porch')<order.indexOf('alba') && order.indexOf('alba')<order.indexOf('lamp'));
  const foot=pose(145).near.sole;
  assert.deepEqual(project('alba',foot),project('street',foot));
  const sample=Buffer.from(canvas.data());
  renderFrame(scene,ctx,145,['alba']);
  assert.ok(!sample.equals(canvas.data()));
  renderFrame(scene,ctx,145);
  assert.ok(sample.equals(canvas.data()));
});

test('every support phase stays planted and both feet clear the set at the ends',()=>{
  let samples=0;
  for(let f=0;f<FRAMES;f++){
    const actor=pose(f);
    for(const [foot,offset] of [[actor.near,0],[actor.back,14]]){
      const phase=(f+offset)%28;
      assert.equal(foot.stance,phase<=14);
      if(!foot.stance)continue;
      samples++;
      assert.ok(Math.abs(foot.sole.x-(-124+4.25*(f-phase+7)))<1e-9);
      assert.equal(foot.sole.y,offset?579:582);
    }
  }
  assert.equal(samples,386);
  for(const key of ['near','back']){
    assert.ok(pose(0)[key].sole.x<0);
    assert.ok(pose(FRAMES-1)[key].sole.x>W);
  }
});
