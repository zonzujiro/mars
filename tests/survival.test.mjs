import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance, die, elapsed } from '../packages/game-domain/field.ts'
import { scan, medicine, inject } from '../packages/game-domain/items.ts'
const fresh = () => initialField('P', { avatar: '01', photo: '', spec: '', origin: '', names: [] }, 0)
const game = {
  id: 'B',
  field: {
    armyKits: ['A'],
    stock: ['SCI:A', 'ANTI:A', 'MED50:A', 'MED75:X:Q', 'VODKA:A', 'VODKA:B', 'ANABIO:A']
  },
  mapCode: 'MAP',
  mapTitle: 'Map'
}
test('05 signed inventory, target, repeat, treatment and discovery', () => {
  const s = fresh(),
    use = (k) => scan(s, 'MARS:B:' + k, game)
  for (const code of ['MED50', 'MED50:A:', 'MED75:X:Q', 'SCI:B', 'ANABIO:A']) use(code)
  assert.equal(s.used.length, 0)
  use('MED50:A')
  s.hp = 5
  use('MED50:A')
  assert.equal(s.hp, 5)
  use('MED75:A')
  assert.equal(s.hp, 65)
  s.rad = 30
  use('ANTI:A')
  assert.equal(s.rad, 0)
  s.rad = 15
  use('SCI:A')
  assert.deepEqual([s.hp, s.rad], [100, 0])
  s.rad = 10
  use('VODKA:A')
  advance(s, 1, 60)
  assert.ok(Math.abs(s.rad - 5) < 1e-6)
  use('VODKA:B')
  assert.equal(s.vodkaUntil, 1200)
  die(s, 'hit')
  scan(s, 'MAP', game)
  assert.deepEqual(s.notes, [])
  assert.ok(!medicine(s, 'MED50'))
  assert.ok(!medicine(s, 'ANABIO', true))
  assert.ok(medicine(s, 'SCI'))
  assert.deepEqual([s.hp, s.rad], [15, 0])
  scan(s, 'MAP', game)
  scan(s, 'MAP', game)
  assert.deepEqual(s.notes, ['MAP'])
})
test('05 only purchase stores reserve, immunity lasts a single cycle', () => {
  const s = fresh()
  medicine(s, 'ANABIO', true)
  assert.ok(!inject(s))
  s.storm = 930
  assert.ok(!inject(s))
  advance(s, 1, 30)
  assert.ok(inject(s))
  advance(s, 1, 900)
  assert.equal(s.rad, 0)
  assert.equal(s.immune, false)
  s.storm = 30
  scan(s, 'MARS:B:ANABIO:A', game)
  assert.ok(s.immune)
  assert.equal(s.reserve, 0)
})
import { equip, protection, wear, repair } from '../packages/game-domain/equipment.ts'
test('06 suit channels, replacement, wear, repair window and cap', () => {
  const s = fresh()
  for (const [kind, a, r, e] of [
    ['JACK', 10, 10, 0],
    ['STALK', 20, 20, 0],
    ['MIL', 30, 10, 0],
    ['SCI', 15, 50, 30],
    ['EXO', 40, 30, 0]
  ]) {
    equip(s, kind)
    wear(s, 50, 'hit')
    const p = protection(s)
    assert.deepEqual([p.a, p.r, p.e], [a, r, e])
    if (kind === 'STALK') assert.equal(repair(s).cost, 2400)
    wear(s, 1, 'hit')
    assert.equal(protection(s).a, a * 0.98)
    wear(s, 49, 'hit')
    assert.equal(protection(s).r, 0)
    assert.ok(repair(s))
    wear(s, 0, 'hit')
    assert.equal(s.suit, null)
  }
  equip(s, 'SCI')
  s.perks = ['liq', 'fash', 'skin']
  s.sciUntil = 100
  s.storm = 600
  assert.equal(protection(s).radiation, 60)
  advance(s, 1, 1)
  assert.ok(Math.abs(s.rad - 70 / 60) < 1e-6)
  assert.equal(s.suit.dur, 100 - 0.125 * 0.87)
  die(s, 'hit')
  assert.equal(s.suit.dur, 85 - 0.125 * 0.87)
})
import { midnight, configure, trigger, defaultThresholds } from '../packages/game-domain/emissions.ts'
import { announced } from '../packages/game-domain/items.ts'
test('07 configured midnight clock, empty list, gap and late join', () => {
  const now = new Date(2026, 5, 8, 12, 0, 0).getTime(),
    s = fresh()
  s.speed = 10
  elapsed(s, 3, 1000, true)
  assert.equal(s.time, 10)
  s.speed = 60
  elapsed(s, 3, 2000, true)
  assert.equal(s.time, 70)
  configure(s, [], defaultThresholds)
  elapsed(s, 3, now)
  assert.equal(s.time, 43200)
  s.zone = 'mid'
  elapsed(s, 3, now + 6000)
  assert.equal(Math.round(s.hp), 93)
  elapsed(s, 3, now + 11000)
  assert.ok(s.hp < 96)
  configure(s, [{ minute: 720, seconds: 120 }], defaultThresholds)
  elapsed(s, 3, now + 12000)
  assert.equal(s.storm, 108)
  assert.ok(s.rad > 1)
  elapsed(s, 3, midnight(now) + 86400000)
  assert.equal(s.storm, 0)
  assert.equal(s.time, 0)
})
test('07 veteran lead, crossing, shelter latch and new cycle', () => {
  const s = fresh()
  trigger(s)
  assert.ok(!announced(s))
  s.perks = ['vet']
  assert.ok(announced(s))
  advance(s, 3, 329)
  assert.equal(s.rad, 0)
  advance(s, 3, 1)
  assert.equal(s.rad, 100 / 60)
  s.zone = 'base4'
  advance(s, 3, 1)
  s.zone = 'rad3'
  advance(s, 3, 60)
  assert.ok(Math.abs(s.rad - 80 - 100 / 60) < 0.001)
  medicine(s, 'ANTI')
  s.zone = 'clear'
  advance(s, 3, s.storm)
  assert.equal(s.survived, 1)
  trigger(s)
  assert.ok(!s.safe)
})
import { validField } from '../packages/game-domain/field.ts'
test('07 short gap replays exposure and finishes once and malformed saves are rejected', () => {
  const s = fresh(),
    now = new Date(2026, 5, 8, 12).getTime()
  configure(s, [], defaultThresholds)
  elapsed(s, 1, now)
  trigger(s, 600, -598)
  elapsed(s, 1, now + 8000)
  elapsed(s, 1, now + 9000)
  elapsed(s, 1, now + 10000)
  assert.equal(s.rad, 100 / 60)
  assert.equal(s.survived, 1)
  assert.ok(validField(s))
  for (const bad of [
    { suit: { kind: 'bad', dur: 50 } },
    { notes: null },
    { thresholds: [] },
    { schedule: [{}] },
    { speed: 0 }
  ])
    assert.ok(!validField({ ...s, ...bad }))
})
import { traderSuits, suits } from '../packages/game-domain/equipment.ts'
test('06 shared merchant stock and prices', () => {
  assert.deepEqual(
    Object.values(traderSuits).map((keys) => keys.map((k) => [k, suits[k].price])),
    [
      [
        ['JACK', 3000],
        ['STALK', 5000]
      ],
      [
        ['SCI', 10000],
        ['MIL', 10000],
        ['EXO', 15000]
      ]
    ]
  )
})
