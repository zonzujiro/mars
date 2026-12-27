import test from 'node:test'
import assert from 'node:assert/strict'
import { asyncAction } from '../apps/pda/ui/asyncAction.ts'

test('a gesture starts immediately and reports a rejected action once', async () => {
  const events = []
  const invoke = asyncAction(
    async (value) => {
      events.push(value)
      throw Error('denied')
    },
    (err) => events.push(err.message)
  )
  assert.equal(invoke('start'), undefined)
  assert.deepEqual(events, ['start'])
  await Promise.resolve()
  assert.deepEqual(events, ['start', 'denied'])
})
