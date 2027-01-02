import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {audit,cut} from '../packages/kit/src/editor.mjs'
const edit = {format:'animspec-edit/1',fps:24,markers:[{at:4},{at:8},{at:14,duration:4}],tracks:[
  {name:'V',kind:'Video',items:[{id:'a',start:10,frames:24,markers:[{at:14},{at:20}]}]},
  {name:'A',kind:'Audio',items:[{id:'b',frames:12,url:'dialogue.wav'}]}
]}
test('Synchronized selects split sources, move markers and pad short audio',()=>{
  const source=structuredClone(edit)
  const revised=cut(edit,[[4,8],[14,17]])
  assert.deepEqual(source,edit)
  assert.deepEqual(revised.markers,[{at:0,duration:0},{at:4,duration:3}])
  const [v,a]=revised.tracks
  assert.deepEqual(v.items.map(c=>c.start),[14,24])
  assert.equal(v.items[0].markers[0].at,14)
  assert.equal(v.items[1].metadata.animspec.sourceId,'a')
  assert.equal(a.items[1].gap,true)
  assert.deepEqual(audit(revised).tracks.map(t=>t.frames),[7,7])
  assert.equal(revised.metadata.animspec.review,'draft')
})
test('Reject overlapping, empty, fractional, negative and out-of-bounds selects',()=>{
  for(const w of [[],[[2,5],[4,6]],[[2,2]],[[1.1,4]],[[-1,10]],[[0,25]]])assert.throws(()=>cut(edit,w))
})
test('Director routes editorial work and preserves original world routing',()=>{
  const route=(...args)=>JSON.parse(execFileSync(process.execPath,['packages/kit/src/director.mjs','route',...args]))
  assert.equal(route('Recut this episode').skill,'animspec-editor')
  assert.equal(route('Review a timeline','--input','film.otio').skill,'animspec-editor')
  for (const request of ['Update this chart with the latest numbers', 'Replace this scene without changing the narration', 'Refresh the lower third in our weekly episode']) {
    const suggestion=route(request)
    assert.equal(suggestion.skill,'animspec-editor')
    assert.equal(suggestion.guide,'https://animspec.github.io/otio/#revision')
  }
  for (const request of ['Prepare this production for my video editor','Hand off the cut to Kdenlive','Export for DaVinci Resolve','Create a revised version while preserving the original','Send this cut to an editor'])
    assert.equal(route(request).skill,'animspec-editor')
  assert.equal(route('Check the edit','--input','Original.kdenlive').skill,'animspec-editor')
  assert.notEqual(route('Plan a new weekly documentary with a solar chart').skill,'animspec-editor')
  assert.notEqual(route('Open the storyboard editor').skill,'animspec-editor')
  assert.notEqual(route('An original pixel adventure in a forest').skill,'animspec-editor')
  execFileSync(process.execPath,['scripts/check-director.mjs'])
})
test('From Red to Green keeps the five named beats',()=>{
  const full={format:'animspec-edit/1',fps:24,tracks:[{kind:'Video',name:'Picture',
    items:Array.from({length:20},(_,i)=>({id:'shot-'+(i+1),frames:144}))}]}
  const short=cut(full,[[0,144],[864,1008],[1152,1296],[2016,2160],[2736,2880]])
  assert.equal(audit(full).seconds,120)
  assert.equal(audit(short).seconds,30)
  assert.deepEqual(short.tracks[0].items.map(c=>c.id),['shot-1','shot-7','shot-9','shot-15','shot-20'])
})
