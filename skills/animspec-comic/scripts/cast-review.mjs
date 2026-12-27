#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Check the evidence for a cast decision. Artistic judgments come from the viewer.
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { loadImage } from '@napi-rs/canvas';
import { auditTimeline } from './staging.mjs';
import { readJson, sha256 } from './lib.mjs';

export const criteria = ['silhouette', 'proportions', 'anatomy', 'style', 'staging', 'acting'];
const filled = value => typeof value === 'string' && value.trim().length > 0;

export async function reviewCast(file, notes) {
  const plan = readJson(file);
  for (const key of ['character', 'reference', 'source', 'action', 'sheet']) {
    if (!filled(plan[key])) throw Error('Missing cast review field: ' + key);
  }
  if (!['original', 'adapt', 'reuse'].includes(plan.mode)) throw Error('Unknown design mode');
  const local = path => resolve(dirname(file), path);
  const pixels = readFileSync(local(plan.sheet));
  const image = await loadImage(pixels);
  if (!image.width || !image.height) throw Error('Empty comparison sheet');
  const digest = createHash('sha256').update(JSON.stringify(plan)).update(pixels);
  if (plan.motion !== undefined) digest.update(sha256(local(plan.motion)));
  const evidence = digest.digest('hex');
  const geometry = plan.staging === undefined ? null : auditTimeline(plan.staging, plan.frames);
  const issues = [];
  for (const row of geometry?.checks ?? []) {
    if (row.failed) issues.push(row.id + ' failed at frame ' + row.firstFailure);
  }

  const current = notes?.evidence === evidence;
  const pending = [];
  if (notes && !current) pending.push('Evidence changed. Review the current sheet.');
  for (const key of criteria) {
    const row = current && notes[key];
    if (row?.verdict === 'revise') issues.push(key + ': ' + (row.observation || 'revision required'));
    else if (row?.verdict !== 'pass' || !filled(row.observation)) pending.push(key);
  }
  const status = issues.length ? 'revise' : pending.length ? 'pending' : 'ready-for-cast-review';
  return { character: plan.character, reference: plan.reference, status, evidence, issues,
    pending, geometry, notes: current ? notes : null };
}

export function blankNotes(evidence) {
  return { evidence, ...Object.fromEntries(criteria.map(key => [key, {verdict:'', observation:''}])) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, input, ...extra] = process.argv.slice(2);
  try {
    if (!file || extra.length) throw Error('Usage: cast-review.mjs plan.json [--template | notes.json]');
    const template = input === '--template';
    const result = await reviewCast(file, input && !template ? readJson(input) : undefined);
    console.log(JSON.stringify(template ? blankNotes(result.evidence) : result, null, 2));
    if (!template && result.status !== 'ready-for-cast-review') process.exitCode = 3;
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
