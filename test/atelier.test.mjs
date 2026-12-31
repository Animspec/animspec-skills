import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {installedSkills} from '../packages/kit/src/director.mjs'
test('Director can cast Atelier for art studies', () => {
  const skill = installedSkills([resolve('skills')]).find(s => s.name === 'animspec-atelier')
  assert.deepEqual(skill.groups, ['abstract space','atmosphere'])
  assert.match(skill.description, /artist/)
})
