import assert from "node:assert/strict";
import test from "node:test";
import {createCanvas,Path2D} from "@napi-rs/canvas";
import {createLayers} from "../packages/kit/src/layers.mjs";

const ctx=()=>createCanvas(32,16).getContext("2d");
const pixel=(g,x,y=1)=>[...g.getImageData(x,y,1,1).data];
const fill=color=>g=>{g.fillStyle=color;g.fillRect(0,0,16,16)};
const rect=()=>{const p=new Path2D();p.rect(0,0,5,16);return p};
const reg={createCanvas,painters:{red:fill("#ff0000"),blue:fill("#0000ff")},masks:{rect}};
const red={id:"back",paint:"red"},blue={id:"front",paint:"blue"};

test("group alpha applies once to the composite including overlapping children",()=>{
  const g=ctx(),scene=createLayers([{id:"g",opacity:.5,children:[red,blue]}],reg);
  const {order}=scene.render(g);
  assert.deepEqual(order,["back","front"]);
  const [r,,b,a]=pixel(g,1);
  assert.ok(r===0&&b===255&&Math.abs(a-128)<=1);
  const next=ctx();scene.render(next,{}, {hidden:["front"]});
  assert.equal(pixel(next,1)[2],0);
});
test("screen and multiply affect the intended layer only",()=>{
  for(const [blend,expected] of [["screen",[255,0,255,255]],["multiply",[0,0,0,255]]]){
    const g=ctx();
    createLayers([red,{...blue,blend}],reg).render(g);
    assert.deepEqual(pixel(g,2),expected);
    assert.equal(g.globalCompositeOperation,"source-over");
  }
});
test("parent clip stays at the window as the scenery moves inside it",()=>{
  const g=ctx(),scene=createLayers([{id:"window",parallax:1,mask:"rect",children:[
    {...blue,parallax:0,opacity:.5}
  ]}],reg);
  const {project}=scene.render(g,{}, {panX:6});
  assert.deepEqual(project("window",{x:0,y:0}),{x:6,y:0});
  assert.deepEqual(project("front",{x:0,y:0}),{x:0,y:0});
  assert.equal(pixel(g,5)[3],0);assert.ok(pixel(g,8)[3]>0);assert.equal(pixel(g,12)[3],0);
});
test("projection combines parent, local, zoom and absolute depth transforms",()=>{
  const scene=createLayers([{id:"rig",parallax:.5,rotation:Math.PI/2,x:8,y:4,scale:2,
    children:[{...blue,parallax:.25,x:1}]}],reg);
  const view=scene.render(ctx(),{}, {panX:8,zoom:2});
  const p=view.project("front",{x:1,y:0});
  assert.ok(Math.abs(p.x-4)<1e-7&&Math.abs(p.y-8)<1e-7);
  assert.equal(scene.render(ctx(),{},{panX:8,flat:true}).project("front",{x:0,y:0}).x,16);
});
test("named edits are immutable, atomic and honor inherited locks",()=>{
  const input=[{id:"cast",locked:true,children:[red]},blue];
  const scene=createLayers(input,reg);
  input[1].visible=false;
  scene.document()[1].visible=false;
  assert.throws(()=>scene.edit({front:{visible:false},back:{x:1}}),/Locked/);
  assert.throws(()=>scene.edit({cast:{locked:false}}),/Locked/);
  assert.deepEqual(scene.edit({front:{visible:false}}).render(ctx()).order,["back"]);
  assert.deepEqual(scene.render(ctx()).order,["back","front"]);
  assert.throws(()=>scene.edit({missing:{x:4}}),/Unknown/);
  assert.throws(()=>scene.edit({front:{id:"a"}}),/patch/);
});
test("malformed scenes, unknown painters, duplicate names and bad cameras stop early",()=>{
  for(const change of [{paint:"toString"},{visible:"false"},{parallax:-1},{x:NaN},{opacity:2},{mask:"hole"},
    {scale:0},{blend:"unsupported"},{children:[]},{opactiy:1}])
    assert.throws(()=>createLayers([{...red,...change}],reg));
  assert.throws(()=>createLayers([red,red],reg),/duplicate/);
  assert.throws(()=>createLayers([{...red,opacity:.4}],{painters:reg.painters}),/createCanvas/);
  const scene=createLayers([red],reg);
  assert.throws(()=>scene.render(ctx(),{},{zoom:0}),/camera/);
  assert.throws(()=>scene.render(ctx(),{},{hidden:["ghost"]}),/view/);
  assert.throws(()=>scene.render(ctx(),{},{hidden:["back"]}).project("back",{x:0,y:0}),/not drawn/);
});
test("a throwing painter restores the caller's transform and style",()=>{
  const g=ctx();g.translate(2,4);
  const scene=createLayers([red],{painters:{red:g=>{g.globalAlpha=.4;g.translate(3,1);throw Error("drawing")}}});
  assert.throws(()=>scene.render(g),/drawing/);
  assert.equal(g.globalAlpha,1);assert.equal(g.getTransform().e,2);assert.equal(g.getTransform().f,4);
});
