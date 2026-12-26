import test from 'node:test'
import assert from 'node:assert/strict'
import { Detector } from '../packages/game-domain/sensor.ts'
import { repairRequest } from '../packages/game-domain/trade.ts'
import { signal } from '../packages/game-domain/bearing.ts'
import { validThresholds } from '../packages/game-domain/emissions.ts'
import { tracked } from '../packages/game-domain/missions.ts'

test('a partial quotation never issues a repair operation', () => {
  const fields = ['MARS', 'TRAIN', 'REPR', 'b', 'STALK', '50', '0']
  for (let n = 0; n < fields.length; n++)
    assert.equal(repairRequest(fields.slice(0, n).join(':'), 'TRAIN'), undefined)
  assert.equal(repairRequest(fields.join(':'), 'TRAIN').kind, 'RPR')
})
test('invalid calibration cannot yield a fresh signal', () => {
  for (const thresholds of [[], new Array(7), [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, NaN]]) {
    assert.equal(validThresholds(thresholds), false)
    const d = new Detector()
    assert.equal(d.receive('A|1|1|-25', 0, { offset: 0, thresholds }), 'clear')
    assert.equal(d.fresh, false)
  }
})
test('empty scans and missing mission progress have no target', () => {
  assert.equal(signal([], 0).coverage, 0)
  assert.equal(tracked({ faction: 1, tracked: 'gone', steps: {} }, { field: { missions: [] } }), undefined)
})

import { position, outgoing } from '../packages/game-domain/command.ts'
test('coordinates require two actual values and allow both map edges', () => {
  for (const pos of [
    new Array(2),
    Object.assign(Array(2), { 1: 0 }),
    [0],
    [0, undefined],
    [101, 0],
    [-1, 0]
  ]) {
    assert.equal(position(pos), false)
    const s = { id: 'test', pins: [], sentOrders: [] }
    assert.throws(() => outgoing(s, { kind: 'ORD', item: 'test', pos }, '', ''), /coordinates/)
    assert.deepEqual(s.pins, [])
  }
  assert.equal(position([0, 100]), true)
})
