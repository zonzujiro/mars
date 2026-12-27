import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, interact, submitReport, finishOrReset } from '../packages/game-domain/pilot.ts'
import { openProgress, simulationKey } from '../apps/pda/infrastructure/progress.ts'

test('a received post is distinct from visiting it, including after repeats', () => {
  const joined = interact(empty, null, 'mars-p1-pass-4', ' Test ').run
  assert.equal(joined.team, 4)
  assert.equal(joined.call, 'Test')
  assert.ok(interact(joined, null, 'MARS:DOC:1:P1:B').error)
  const first = interact(joined, null, 'MARS-P1-R07').run
  const received = interact(first, null, 'MARS:DOC:1:P1:B').run
  assert.equal(received.phase, 1)
  assert.equal(received.receivedSecond, true)
  assert.ok(interact(received, null, 'MARS:DOC:1:T1:A').error)
  const complete = interact(received, null, 'MARS-P1-POST').run
  assert.equal(complete.phase, 2)
  assert.deepEqual(interact(complete, null, 'MARS-P1-R07').run, complete)
  assert.ok(interact(finishOrReset(first), null, 'MARS-P1-POST').error)
})

test('reports require both original scans and cannot be submitted twice', () => {
  const game = { answer: '123', correct: 1 }
  const run = { ...empty, team: 2, phase: 1, receivedSecond: true }
  const report = (r) => submitReport(r, game, '123', 1)
  assert.ok(report(run).error)
  const second = { ...run, phase: 2 }
  assert.ok(report(finishOrReset(second)).error)
  assert.ok(submitReport(second, game, '124', 1).error)
  const result = report(second)
  assert.equal(result.run.reported, true)
  assert.ok(report(result.run).error)
})

test('legacy progress upgrades on save and remains isolated per game', () => {
  const values = new Map([
    ['mars.pilot.p1', JSON.stringify({ team: 3, call: 'Test', phase: 1, finished: false })]
  ])
  const open = () => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  })
  const handle = openProgress('P1', open)
  assert.deepEqual(handle.initial, { ...empty, team: 3, call: 'Test', phase: 1 })
  assert.equal(handle.persist(handle.initial), true)
  assert.equal(JSON.parse(values.get('mars.pilot.p1')).version, 1)
  assert.deepEqual(openProgress('P1', open).initial, handle.initial)
  assert.deepEqual(openProgress('T1', open).initial, empty)
  for (const mode of [true, false]) values.set(simulationKey('P1', undefined, mode), 'data')
  assert.equal(handle.clearSimulation(), true)
  assert.deepEqual([...values.keys()], ['mars.pilot.p1'])
})

test('stale, unreadable and newer saves survive a fallback registration', () => {
  let value = null
  const storage = {
    getItem: () => value,
    setItem: (_, next) => {
      value = next
    }
  }
  const first = openProgress('P1', () => storage),
    other = openProgress('P1', () => storage)
  assert.equal(first.persist({ ...empty, call: 'Test', team: 1 }), true)
  assert.equal(other.persist(empty), false)
  let blocked = true
  const fallback = openProgress('P1', () => {
    if (blocked) throw Error()
    return storage
  })
  blocked = false
  assert.equal(fallback.persist(empty), false)
  assert.equal(JSON.parse(value).call, 'Test')
  for (const raw of ['{', JSON.stringify({ ...empty, version: 2 })]) {
    value = raw
    assert.equal(openProgress('P1', () => storage).persist(empty), false)
    assert.equal(value, raw)
  }
})
