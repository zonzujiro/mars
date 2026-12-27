import test from 'node:test'
import assert from 'node:assert/strict'
import { publisher } from './publisher.js'
import { decode } from '../packages/contracts/package.ts'
import { empty } from '../packages/game-domain/pilot.ts'
import { initialField } from '../packages/game-domain/field.ts'
import { openProgress } from '../apps/pda/infrastructure/progress.ts'

export const field = { version: 1, training: true, armyKits: ['KIT-01'] }
const fresh = () => initialField('player', { avatar: '01', photo: '', spec: '', origin: '', names: [] }, 0)
test('edition 2 requires typed configuration and preserves legacy packs', (t) => {
  const { pack } = publisher(t)
  for (const edition of [1, 2]) {
    const buf = pack(edition === 1 ? {} : { edition, field }).buffer
    assert.equal(decode(Uint8Array.from(buf).buffer).info.edition, edition)
  }
  for (const bad of [
    undefined,
    {},
    { ...field, version: 2 },
    { ...field, training: 'yes' },
    { ...field, armyKits: ['X', 'X'] }
  ]) {
    assert.throws(() => pack({ edition: 2, field: bad }))
  }
  assert.throws(() => pack({ field }))
})
test('two writers cannot consume the same item or overwrite an unknown format', () => {
  let raw = null
  const open = () => openProgress('T1', () => ({ getItem: () => raw, setItem: (_, s) => (raw = s) }))
  const a = open(),
    b = open(),
    run = { ...empty, call: 'Test', session: 's', team: 7, field: fresh() }
  run.field.used.push('X')
  assert.ok(a.persist(run))
  assert.equal(b.persist({ ...run, field: fresh() }), false)
  assert.deepEqual(open().initial.field, run.field)
  run.field.version = 9
  raw = JSON.stringify(run)
  assert.equal(open().unavailable, true)
})

import { advance, die, rescue, remaining, eligible, elapsed } from '../packages/game-domain/field.ts'
test('KPK 1.73 exposure and one-use rescue', () => {
  const s = fresh()
  s.zone = 'rad3'
  advance(s, 3, 60)
  assert.equal(Math.round(s.rad), 80)
  s.zone = 'contact'
  advance(s, 3, 1)
  assert.equal(s.hp, 0)
  assert.equal(remaining(s), 90)
  assert.ok(rescue(s, 'MARS:OTHER:MED75:X', 'T1', ['X']))
  assert.equal(rescue(s, 'MARS:T1:MED75:X', 'T1', ['X']), '')
  assert.deepEqual([s.hp, Math.round(s.rad), s.deaths, s.rescues], [15, 80, 1, 1])
  advance(s, 3, 1)
  assert.match(rescue(s, 'MARS:T1:MED75:X', 'T1', ['X']), /використано/)
})
test('all seven home policies, strict rescue boundary, revival survives leaving', () => {
  const bases = [3, 4, 5, 6, 7]
  for (const [i, allowed] of [[5], [6], [3, 5, 6], [4], [5], [6], [7]].entries()) {
    assert.deepEqual(
      bases.filter((n) => eligible(i + 1, 'base' + n)),
      allowed
    )
  }
  const s = fresh()
  die(s, 'Убито в бою')
  s.zone = 'base4'
  advance(s, 3, 89)
  assert.equal(remaining(s), 1)
  advance(s, 3, 1)
  assert.equal(remaining(s), 0)
  assert.equal(s.revival, 0)
  s.zone = 'base6'
  advance(s, 3, 1)
  s.zone = 'clear'
  advance(s, 3, 899)
  assert.ok(s.dead)
  advance(s, 3, 1)
  assert.deepEqual([s.dead, s.hp, s.rad, s.revivals], ['', 100, 0, 1])
})
test('dose and emission exclude rescue including passive radiation damage', () => {
  const s = fresh()
  s.rad = 50
  advance(s, 3, 60)
  assert.equal(Math.round(s.hp), 92)
  s.hp = 0.05
  advance(s, 3, 1)
  assert.equal(remaining(s), 0)
  assert.equal(s.dead, 'Смертельна доза радіації')
  for (const storm of [0, 600]) {
    const x = fresh()
    x.storm = storm
    x.zone = 'core'
    x.rad = 99.9
    advance(x, 3, 1)
    assert.equal(x.rad, 100)
    assert.equal(remaining(x), 0)
    assert.equal(x.dead, storm ? 'Викид' : 'Смертельна доза радіації')
  }
})
test('base healing and hazards, no entry hit, short gap includes damage', () => {
  for (const [zone, hp, rad] of [
    ['weak', 70, 0],
    ['mid', 30, 0],
    ['rad1', 99.28, 30],
    ['rad2', 97.88, 50],
    ['rad3', 93.82, 80],
    ['core', 93.82, 80]
  ]) {
    const s = fresh()
    s.zone = zone
    advance(s, 3, 60)
    assert.ok(Math.abs(s.hp - hp) < 0.01 && Math.abs(s.rad - rad) < 0.001)
  }
  const s = fresh()
  s.hp = 50
  s.zone = 'base5'
  advance(s, 3, 180)
  assert.equal(Math.round(s.hp), 80)
  s.zone = 'contact'
  // Epoch midnight in UTC is the legacy unset-day sentinel.
  s.schedule = []
  s.day = new Date(2026, 0, 15).getTime()
  s.time = 180
  const start = s.day + s.time * 1000
  elapsed(s, 3, start + 6000)
  assert.ok(s.dead)
  elapsed(s, 3, start + 7000)
  assert.ok(s.dead)
})
test('lethal dose with simultaneous HP loss persists a readable record', () => {
  const s = fresh()
  s.hp = 0.04
  s.rad = 99.99
  s.zone = 'rad3'
  advance(s, 3, 1)
  assert.equal(s.hp, 0)
  assert.equal(s.dead, 'Смертельна доза радіації')
  const saved = JSON.stringify({ ...empty, call: 'Test', session: 's', team: 3, field: s })
  const read = (value) => openProgress('T1', () => ({ getItem: () => value })).unavailable
  assert.equal(read(saved), false)
  assert.equal(read(JSON.stringify({ ...JSON.parse(saved), session: 42 })), true)
})
