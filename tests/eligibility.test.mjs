import { test } from 'node:test'
import assert from 'node:assert/strict'
import { submissionBlock, actionBlock } from '../apps/pda/prototypes/v5/simulation/eligibility.js'

test('registration remains available before play and archived stories allow re-entry', () => {
  const waiting = { started: false },
    ended = { ended: true, started: true }
  assert.equal(submissionBlock(waiting, 'register'), undefined)
  assert.equal(submissionBlock(waiting, 'begin'), undefined)
  assert.equal(submissionBlock(waiting, 'buy'), 'waiting')
  assert.equal(submissionBlock(ended, 'save'), undefined)
  assert.equal(submissionBlock(ended, 'new'), undefined)
  assert.equal(submissionBlock(ended, 'join'), 'ended')
})
test('closed rounds allow history and resume, inactive characters can still travel to base', () => {
  const closed = { closed: true },
    dead = { dead: true }
  assert.equal(actionBlock(closed, 'resume'), undefined)
  assert.equal(actionBlock(closed, 'event'), undefined)
  assert.equal(actionBlock(closed, 'heal'), 'closed')
  assert.equal(actionBlock(dead, 'base'), undefined)
  assert.equal(actionBlock(dead, 'tick'), undefined)
  assert.equal(actionBlock(dead, 'buy'), 'inactive')
  assert.equal(actionBlock({ closed: true, dead: true }, 'buy'), 'closed')
})
