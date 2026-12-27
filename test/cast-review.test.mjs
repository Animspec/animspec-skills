import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { reviewCast, blankNotes, criteria } from '../packages/kit/src/cast-review.mjs';
import { makePlan, key } from '../examples/character-quality/plan.mjs';
import { writeJson } from '../packages/kit/src/lib.mjs';

function fixture(plan = makePlan()) {
  const folder = mkdtempSync(join(tmpdir(),'cast-review-'));
  const file = join(folder,'plan.json');
  const sheet = join(folder,plan.sheet);
  writeJson(file,plan);
  writeFileSync(sheet, createCanvas(32,32).toBuffer('image/png'));
  return { file, sheet };
}

// Synthetic notes exercise the decision logic only.
function observations(report) {
  const notes = blankNotes(report.evidence);
  for (const key of criteria) notes[key] = {verdict:'pass', observation:'fixture for ' + key};
  return notes;
}

test('a legible reference and actual review are separate from arm and foot constraints', async () => {
  const {file} = fixture();
  const r = await reviewCast(file);
  assert.equal(r.status,'pending');
  assert.deepEqual(r.pending,criteria);
  assert.equal(r.geometry.frames,96);
  assert(r.geometry.checks.every(c=>c.samples > 0 && c.failed === 0));
  assert.equal((await reviewCast(file,blankNotes(r.evidence))).status,'pending');
  const notes = observations(r);
  assert.equal((await reviewCast(file,notes)).status,'ready-for-cast-review');
  notes.acting.observation='  ';
  assert.deepEqual((await reviewCast(file,notes)).pending,['acting']);
  notes.staging={verdict:'revise', observation:'At the offer the mailbox hides the gesture'};
  assert.equal((await reviewCast(file,notes)).status,'revise');
});

test('a detached hand blocks the cast even with passing visual notes', async () => {
  const {file}=fixture(makePlan(true));
  const r = await reviewCast(file,observations(await reviewCast(file)));
  assert.equal(r.status,'revise');
  const failed=r.geometry.checks.filter(c=>c.failed);
  assert.deepEqual(failed.map(c=>c.id),['Cuff to palm','Wrist bend']);
  assert(failed.every(c=>c.firstFailure===key && c.failed===1));
});

test('replacing any evidence invalidates the old observations', async () => {
  const plan={...makePlan(),mode:'adapt',motion:'draft.mp4'};
  const {file,sheet}=fixture(plan);
  const video=join(file,'..',plan.motion);
  writeFileSync(video,'fixture 1');
  const notes=observations(await reviewCast(file));
  writeFileSync(video,'fixture 2');
  assert.equal((await reviewCast(file,notes)).status,'pending');
  writeFileSync(video,'fixture 1');
  writeFileSync(sheet,createCanvas(64,64).toBuffer('image/png'));
  assert.equal((await reviewCast(file,notes)).status,'pending');
  const revised=observations(await reviewCast(file));
  writeJson(file,{...plan,reference:'New reference'});
  assert.equal((await reviewCast(file,revised)).status,'pending');
});

test('a still can use a local reference, and invalid plans never pass', async () => {
  const {staging,frames,...plan}=makePlan();
  const {file}=fixture({...plan,mode:'reuse',source:'approved bible.md'});
  const report=await reviewCast(file);
  assert.equal(report.geometry,null);
  assert.equal(report.status,'pending');
  writeJson(file,{...plan,source:''});
  await assert.rejects(reviewCast(file),/source/);
  writeJson(file,{...plan,staging,frames:frames-1});
  await assert.rejects(reviewCast(file),/one staging sample/);
  writeJson(file,{...plan,sheet:'missing.png'});
  await assert.rejects(reviewCast(file),/ENOENT/);
});
