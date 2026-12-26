import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openProgress } from '../apps/pda/infrastructure/progress.ts'
import { initialField } from '../packages/game-domain/field.ts'
import { issue, receive, post } from '../packages/game-domain/exchange.ts'
import { keys } from '../packages/game-domain/operations.ts'
import { delivery, startOffset, seconds, scheduleMinute } from '../packages/game-domain/identity.ts'
const seed = Number(process.env.MARS_SEED ?? 173)
assert.ok(Number.isSafeInteger(seed))
test('seed ' + seed + ' conserves value through signed replay, reload and rejected delivery', async () => {
  let value = seed
  const next = (n) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value % n
  }
  const key = await keys(),
    game = { id: 'TRAIN', field: { training: true } }
  const a = initialField('a', {}, 0)
  let b = initialField('b', {}, 0)
  post(a, 5000, 'test')
  for (let i = 0; i < 32; i++) {
    const amount = 1 + next(99),
      before = b.balance
    const code = await issue(a, game, { kind: 'PAY', amount, to: 'b' }, key)
    for (let j = 0, n = 2 + next(4); j < n; j++) {
      b = JSON.parse(JSON.stringify(b))
      await receive(b, game, code)
      assert.equal(b.balance, before + amount, 'replay ' + i)
      assert.equal(a.balance + b.balance, 5000)
    }
    const minute = next(1440),
      duration = 60 * (1 + next(10)),
      now = next(86400)
    const start = startOffset(scheduleMinute(minute), seconds(duration), seconds(now))
    assert.ok(start >= -duration && start < 86400)
    assert.equal((now + start) % 86400, minute * 60)
  }
  assert.equal(delivery({ id: 'b', used: [], rejected: ['x'] }, 'a', 'x'), 'rejected')
  assert.equal(delivery({ id: 'b', used: [], rejected: [] }, 'a', 'y', 'c'), 'foreign')
})
test('interrupted write keeps old progress and retry cannot clobber another tab', () => {
  let stored = null,
    interrupt = false
  const open = () => ({
    getItem: () => stored,
    setItem: (_, raw) => {
      if (interrupt) throw Error('quota')
      stored = raw
    }
  })
  const first = openProgress('demo', open)
  assert.ok(first.persist({ ...first.initial, call: 'One' }))
  interrupt = true
  assert.throws(() => first.persist({ ...first.initial, call: 'Two' }), /quota/)
  const second = openProgress('demo', open)
  assert.equal(second.initial.call, 'One')
  interrupt = false
  assert.ok(first.persist({ ...first.initial, call: 'Two' }))
  assert.equal(second.persist(second.initial), false)
  assert.equal(openProgress('demo', open).initial.call, 'Two')
})
