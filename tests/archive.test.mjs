import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openedMaterials } from '../packages/game-domain/archive.ts'
import { empty } from '../packages/game-domain/pilot.ts'

test('only opened materials survive completion', () => {
  assert.deepEqual(openedMaterials({ ...empty, finished: true }), [])
  assert.deepEqual(openedMaterials({ ...empty, brief: true }), ['brief'])
  assert.deepEqual(openedMaterials({ ...empty, receivedFirst: true }), ['radio'])
  assert.deepEqual(openedMaterials({ ...empty, phase: 1, receivedSecond: true }), ['radio', 'post'])
  assert.deepEqual(openedMaterials({ ...empty, phase: 2, brief: true, receivedFirst: true }), [
    'brief',
    'radio',
    'post'
  ])
})
