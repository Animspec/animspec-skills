import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { speechPreview, speechReader } from "../packages/kit/src/pronunciation.mjs";
import { checkPlan, readPlan, words } from "../packages/kit/src/audio.mjs";
import { layout, captions } from "../packages/kit/src/dialogue.mjs";
import { wav, RATE } from "../packages/kit/src/chip.mjs";

const example = "skills/animspec-audio/examples/pronunciation.json";
test("the installed preview and synthesis plan agree without altering captions", () => {
  const plan = readPlan(example);
  const snapshot = structuredClone(plan);
  assert.deepEqual(speechPreview(plan).map(r => r.spoken), [
    "The lead engineer found a led pipe.", "Yesterday I red the A-P-I log.", "The timeout was two hundred fifty milliseconds."
  ]);
  const result = execFileSync(process.execPath, ["skills/animspec-audio/scripts/audio.mjs", "speech", example, "log"]);
  assert.deepEqual(JSON.parse(result), speechPreview(plan, "log"));
  assert.throws(() => speechPreview(plan, "unknown"), /No voice cue/);
  assert.deepEqual(plan, snapshot);
  assert.match(checkPlan(plan, { final: false }).todo[1].need, /red the A-P-I/);
});

test("plan, speaker, cue, full take and recording precedence", () => {
  const read = speechReader({ pronunciation: { SQL: "sequel", lead: "leed", "lead pipe": "led pipe", led: "bad", "C++": "C plus plus" },
    speakers: { guest: { provider: "tts", pronunciation: { SQL: "S Q L" } } } });
  const cue = { id: "x", speaker: "guest", text: "SQL sql éSQL SQLs C++ lead pipe" };
  assert.equal(read(cue), "S Q L sql éSQL SQLs C plus plus led pipe");
  assert.equal(read({ ...cue, pronunciation: { SQL: "sequel" } }), "sequel sql éSQL SQLs C plus plus led pipe");
  assert.equal(read({ ...cue, spoken: "Read SQL" }), "Read SQL");
  assert.equal(read({ ...cue, source: { provider: "recording" } }), cue.text);
  assert.throws(() => read({ ...cue, spoken: "take", pronunciation: {} }), /cue x/);
  assert.throws(() => speechReader({ pronunciation: { name: " " } }), /phrase/);
  const plan = readPlan(example);
  plan.cues[1].pronunciation = [];
  assert.match(checkPlan(plan, { final: false }).errors.join(), /cue log/);
});

test("captions retain written words, report estimates for expansions and detect stale takes", (t) => {
  const plan = readPlan(example);
  plan.dir = fs.mkdtempSync(path.join(os.tmpdir(), "animspec-speech-"));
  t.after(() => fs.rmSync(plan.dir, { recursive: true, force: true }));
  const takes = speechPreview(plan);
  fs.mkdirSync(path.join(plan.dir, "takes"));
  for (const [i, cue] of plan.cues.entries()) {
    const file = path.join(plan.dir, cue.file);
    fs.writeFileSync(file, wav(Float32Array.from({ length: RATE }, (_, n) => 0.2 * Math.sin(n / 20))));
    const spoken = takes[i].spoken;
    fs.writeFileSync(file + ".words.json", JSON.stringify({ spoken, words: spoken.split(/[ -]/).map((text, j) => ({ text, t0: j / 10, t1: (j+1) / 10 })) }));
  }
  assert.deepEqual(checkPlan(plan).errors, []);
  const result = words(plan);
  assert.equal(result.words.map(w => w.text).join(" "), plan.cues.map(c => c.text).join(" "));
  assert.equal(result.words[5].t0, 0.5);
  assert.equal(result.notes.length, 2);
  const { segments } = layout(plan);
  assert.equal(segments[0].words[5].text, "lead");
  assert.match(captions(segments), /Yesterday I read the API log/);
  plan.pronunciation.API = "application programming interface";
  assert.match(checkPlan(plan).errors.join(), /cue log: pronunciation changed/);
});

import { prepare, reviewed, localReview } from '../packages/kit/src/review-speech.mjs';

function reviewScript(){
  const lines = [
    {speaker:'A', text:'I read the API log.'},
    {speaker:'B', text:'Yesterday I read the API log.'},
    {speaker:'A', text:'Use SQL.', spoken:'Use sequel.'},
    {speaker:'B', text:'Read with Ari. Read again.'}
  ];
  const pronunciation = { API:'A P I' };
  return {pronunciation, speakers:{A:{provider:'kokoro'},B:{provider:'tts'}},
    cues: lines.map((line,i)=>({...line, id:'v'+i, layer:'voice'}))};
}

test('map suggestions are local to the line and revision, preserving the captions and existing rules',()=>{
  const doc=reviewScript(), request=prepare(doc);
  const change={index:1,phrase:'Yesterday I read',say:'Yesterday I red',confidence:'high',reason:'Past tense.'};
  const reply={revision:request.revision, changes:[change], questions:[]};
  const {result,accepted}=reviewed(doc,reply);
  const after=prepare(result).dialogue;
  assert.equal(accepted.length,1);
  assert.equal(after[0].current,'I read the A P I log.');
  assert.equal(after[1].current,'Yesterday I red the A P I log.');
  assert.deepEqual(after.map(x=>x.text),request.dialogue.map(x=>x.text));
  assert.deepEqual(doc,reviewScript());
  assert.throws(()=>reviewed(result, reply),/changed/);
  assert.throws(()=>reviewed(doc, {...reply,changes:[change,{...change,index:99}]}),/index/);
  assert.deepEqual(doc,reviewScript());
});

test('uncertain names, duplicate phrases, existing pronunciations and explicit takes stay unchanged',()=>{
  const doc=reviewScript(), {revision}=prepare(doc);
  const changes=[[3,'Ari','uncertain'],[3,'Read'],[1,'API log'],[2,'SQL'],[0,'missing'],[1,'read','low']]
    .map(([index,phrase,confidence='high'])=>({index,phrase,confidence,reason:'Check context',say:'test'}));
  const review=reviewed(doc,{revision,changes,questions:[]});
  assert.equal(review.questions.length,changes.length);
  assert.deepEqual(review.result,doc);
});

test('optional model adapter sends only the dialogue packet to loopback and validates the reply',async()=>{
  const doc=reviewScript(), packet=prepare(doc);
  const reply=await localReview('test',packet,async (url,opts)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    assert.equal(opts.redirect,'error');
    const body=JSON.parse(opts.body);
    assert.equal(JSON.parse(body.messages[1].content).dialogue.length,4);
    return {ok:true,json:async()=>({message:{content:JSON.stringify({questions:[],changes:[]})}})};
  });
  assert.deepEqual(reviewed(doc,reply).result,doc);
  await assert.rejects(localReview('model:cloud',packet),/local Ollama/);
});

test('a recording remains locked even when an assistant proposes an edit',()=>{
  const doc=reviewScript();
  doc.cues[0].source={provider:'recording'};
  const packet=prepare(doc);
  assert.equal(packet.dialogue[0].locked,true);
  const reply={revision:packet.revision,questions:[],changes:[
    {index:0,phrase:'read',say:'red',confidence:'high',reason:'Past tense.'}
  ]};
  assert.deepEqual(reviewed(doc,reply).result,doc);
});

test('the reference is bound to the precise substitution and is reported separately from the script',()=>{
  const doc=reviewScript(), request=prepare(doc);
  assert.deepEqual(request.references.filter(r=>r.term==='read').map(r=>r.say).sort(),['red','reed']);
  assert.ok(!request.references.some(r=>r.term==='wind'));
  const entry={index:1,phrase:'Yesterday I read',say:'Yesterday I red',confidence:'high',reason:'Past participle or simple past.'};
  const review=change=>reviewed(doc,{revision:request.revision,changes:[change],questions:[]});
  const ok=review(entry);
  assert.match(ok.accepted[0].reference.source,/merriam-webster.com\/dictionary\/read$/);
  assert.ok(!JSON.stringify(ok.result).includes('merriam-webster'));
  for(const say of ['Yesterday I redd','Today I red']){
    const rejected=review({...entry,say,source:'https://example.org/fictional'});
    assert.equal(rejected.accepted.length,0);
    assert.match(rejected.questions[0].question,/No matching reading/);
  }
});

test('a name needs a supplied source and changing that source invalidates the review',()=>{
  const doc=reviewScript();
  const change={index:3,phrase:'Ari',say:'Ah ree',confidence:'high',reason:'Cast notes'};
  const reply={revision:prepare(doc).revision,changes:[change],questions:[]};
  assert.equal(reviewed(doc,reply).accepted.length,0);
  const extra=[{term:'Ari',sense:'Character name',say:'Ah ree',source:'Creator: cast notes'}];
  const withGlossary={...reply,revision:prepare(doc,undefined,extra).revision};
  const r=reviewed(doc,withGlossary,undefined,extra);
  assert.equal(r.accepted[0].reference.source,'Creator: cast notes');
  assert.equal(prepare(r.result).dialogue[3].current,'Read with Ah ree. Read again.');
  assert.throws(()=>reviewed(doc,withGlossary),/changed/);
  assert.throws(()=>prepare(doc,undefined,[{...extra[0],source:'I think so'}]),/HTTPS/);
});
