import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  elapsed,
  initialField,
  die,
  sensorReading,
  needsWakeSignal
} from '../packages/game-domain/field.ts'
import { trigger, announced } from '../packages/game-domain/emissions.ts'
import { medicine } from '../packages/game-domain/items.ts'
import { Detector } from '../packages/game-domain/sensor.ts'

const noon = +new Date(2026, 2, 1, 12)
function field() {
  const s = initialField('TRAIN', { avatar: '', names: [], photo: '', origin: '', spec: '' }, noon)
  elapsed(s, 3, noon)
  return s
}
test('ordinary and veteran warnings begin at their own thresholds', () => {
  for (const veteran of [false, true]) {
    const s = field()
    if (veteran) s.perks.push('vet')
    trigger(s)
    s.zone = 'shelter'
    advance(s, 3, 1)
    assert.equal(announced(s), veteran)
    assert.equal(s.safe, veteran)
    s.zone = 'clear'
    advance(s, 3, 390)
    assert.equal(s.dead, veteran ? '' : 'Викид')
  }
})
test('nearby schedules execute both events in time order despite overlapping warnings', () => {
  const s = field()
  s.schedule = [
    { minute: 723, seconds: 60 },
    { minute: 721, seconds: 60 }
  ]
  s.zone = 'base5'
  advance(s, 3, 1)
  assert.deepEqual(s.done, [1])
  s.zone = 'clear'
  advance(s, 3, 119)
  assert.deepEqual([s.survived, s.storm, s.safe], [1, 120, false])
  advance(s, 3, 120)
  assert.deepEqual([s.dead, s.survived, s.storm], ['Викид', 1, 0])
})
test('immediate and scheduled one-minute emissions deliver exactly sixty exposure ticks', () => {
  for (const scheduled of [false, true]) {
    const s = field()
    if (scheduled) s.schedule = [{ minute: 720, seconds: 60 }]
    else trigger(s, 60, 0)
    advance(s, 3, 59)
    assert.equal(s.dead, '')
    advance(s, 3, 1)
    assert.deepEqual([s.rad, s.dead, s.survived, s.storm], [100, 'Викид', 0, 0])
  }
})
test('shorter sleeps spanning an emission also request a fresh shelter reading', () => {
  for (const reading of ['base3', 'shelter', 'clear']) {
    const s = field()
    s.schedule = [{ minute: 720, seconds: 60 }]
    s.suit = { kind: 'SCI', dur: 100 }
    assert.equal(needsWakeSignal(s, noon + 1000, true), false)
    assert.equal(needsWakeSignal(s, noon + 70000, false), true)
    elapsed(s, 3, noon + 70000, false, reading)
    assert.equal(s.dead, reading === 'clear' ? 'Викид' : '')
    assert.equal(s.zone, reading)
  }
})
test('a confirmed pair of contact readings is lethal between clock ticks', () => {
  const detector = new Detector(),
    s = field()
  for (const [ms, signal] of [
    [0, -5],
    [10, -5],
    [20, -120]
  ]) {
    sensorReading(s, detector.receive('A|3|1|' + signal, noon + ms, s))
    if (ms === 0) assert.equal(s.dead, '')
  }
  assert.deepEqual([s.hp, s.zone, s.deaths, s.contactDeath], [0, 'clear', 1, true])
})
test('exact midnight settles survival, starts a 00:00 event and preserves the last effect interval', () => {
  const before = +new Date(2026, 2, 1, 23, 59, 59)
  for (const zone of ['clear', 'shelter']) {
    const s = field()
    elapsed(s, 3, before - 60000)
    s.zone = zone
    s.schedule = [{ minute: 1439, seconds: 60 }]
    s.suit = { kind: 'SCI', dur: 100 }
    elapsed(s, 3, before + 1000, false, zone)
    assert.deepEqual(
      [s.time, s.survived, s.dead],
      [0, zone === 'clear' ? 0 : 1, zone === 'clear' ? 'Викид' : '']
    )
  }
  const s = field()
  elapsed(s, 3, before)
  s.schedule = [{ minute: 0, seconds: 60 }]
  s.zone = 'rad1'
  s.vodkaUntil = s.time + 1
  elapsed(s, 3, before + 1000)
  assert.deepEqual([s.time, s.storm, s.vodkaUntil], [0, 60, 0])
  assert.ok(Math.abs(s.rad - (0.5 + 100 / 60 - 5 / 60)) < 1e-8)
})
test('peak dose kills before clearance and a whole drink can remove 50 dose', () => {
  const s = field()
  s.rad = 99.51
  s.zone = 'rad1'
  medicine(s, 'VODKA')
  advance(s, 3, 1)
  assert.deepEqual([s.rad, s.dead], [100, 'Смертельна доза радіації'])
  const t = field()
  t.rad = 50
  medicine(t, 'VODKA')
  advance(t, 3, 600)
  assert.deepEqual([t.rad, t.removed, t.perks.includes('cure')], [0, 50, true])
})
test('scientific protection applies on the third kit and during scientific rescue for ten minutes', () => {
  for (const rescue of [false, true]) {
    const s = field()
    if (rescue) {
      s.perks.push('sci')
      die(s, 'hit')
    } else s.scientific = 2
    medicine(s, 'SCI')
    assert.deepEqual([s.hp, s.sciUntil], [rescue ? 15 : 100, s.time + 600])
    advance(s, 3, 599)
    s.zone = 'rad1'
    advance(s, 3, 1)
    assert.equal(s.rad, 0.475)
    advance(s, 3, 1)
    assert.equal(s.rad, 0.975)
  }
})
test('absorption records prevented dose independently of durability and passive damage destroys a broken suit', () => {
  const s = field()
  s.zone = 'rad3'
  s.suit = { kind: 'SCI', dur: 100 }
  advance(s, 3, 60)
  assert.deepEqual([Math.round(s.absorbed), Math.round(s.suit.dur)], [40, 80])
  s.suit.dur = 0
  s.zone = 'clear'
  advance(s, 3, 1)
  assert.equal(s.suit, null)
})
