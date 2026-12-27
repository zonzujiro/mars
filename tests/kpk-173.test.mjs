import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance, elapsed, die, remaining, validField } from '../packages/game-domain/field.ts'
import { repairPrice } from '../packages/game-domain/equipment.ts'
import { printCard } from '../packages/game-domain/cards.ts'
import { keys } from '../packages/game-domain/operations.ts'
import { receiveScan } from '../packages/game-domain/exchange.ts'
import { medicine } from '../packages/game-domain/items.ts'

const noon = +new Date(2026, 2, 1, 12)
function start(zone, now = noon) {
  const s = initialField('TRAIN', { names: [], origin: '', avatar: '', spec: '', photo: '' }, now)
  elapsed(s, 3, now)
  s.zone = zone
  return s
}

test('1.73 interrupted exposure follows the 90s, changed-zone and six-hour boundaries', () => {
  for (const [seconds, signal, hp] of [
    [6, 'weak', 97],
    [60, 'weak', 70],
    [90, 'clear', 55],
    [91, 'clear', 70],
    [91, undefined, 70],
    [91, 'weak', 54.5],
    [21600, 'weak', 0],
    [21601, 'weak', 100]
  ]) {
    const s = start('weak')
    elapsed(s, 3, noon + seconds * 1000, false, signal)
    assert.equal(s.hp, hp)
    assert.ok(validField(s))
  }
})
test('1.73 midnight preserves accumulated dose, timers and suit wear', () => {
  const t = +new Date(2026, 2, 1, 23, 59, 30)
  const s = start('rad1', t)
  s.suit = { kind: 'STALK', dur: 100 }
  medicine(s, 'VODKA')
  elapsed(s, 3, t + 60000, false, 'rad1')
  assert.deepEqual([s.time, Math.round(s.rad), s.vodkaUntil, Math.round(s.suit.dur)], [30, 19, 570, 97])
  assert.ok(validField(s))
})
test('1.73 missed emission respects an immediate base signal, prior shelter and medication', () => {
  for (const kind of ['base5', 'shelter', 'immune', 'safe', 'none']) {
    const s = start('clear')
    s.schedule = [{ minute: 721, seconds: 60 }]
    s.suit = { kind: 'SCI', dur: 100 }
    advance(s, 3, 1)
    s.immune = kind === 'immune'
    s.safe = kind === 'safe'
    elapsed(s, 3, noon + 180000, false, kind === 'base5' || kind === 'shelter' ? kind : 'clear')
    assert.equal(s.dead, kind === 'none' ? 'Викид' : '')
    assert.equal(s.survived, kind === 'none' ? 0 : 1)
  }
})
test('1.73 short sleeps cross midnight and a missed emission cannot grant survival at 90s', () => {
  const late = +new Date(2026, 2, 1, 23, 59, 59)
  for (const seconds of [1, 5, 6]) {
    const s = start('weak', late)
    elapsed(s, 3, late + seconds * 1000)
    assert.deepEqual([s.alive, s.hp], [seconds, 100 - seconds / 2])
  }
  for (const seconds of [89, 90, 91]) {
    const s = start('clear')
    s.storm = s.duration = 60
    s.suit = { kind: 'SCI', dur: 100 }
    elapsed(s, 3, noon + seconds * 1000, false, 'clear')
    assert.equal(s.dead, 'Викид')
  }
})
test('1.73 lethal dose at the exact second, no rescue', () => {
  for (const [zone, sec] of [
    ['rad1', 200],
    ['rad2', 120],
    ['rad3', 75]
  ]) {
    const s = start(zone)
    advance(s, 3, sec - 1)
    assert.equal(s.dead, '')
    advance(s, 3, 1)
    assert.equal(s.rad, 100)
    assert.ok(s.dead)
    assert.equal(remaining(s), 0)
  }
})
test('1.73 signed scientific rescue removes dose once and rejects expired rescue', async () => {
  const key = await keys()
  const g = { id: 'TRAIN', field: { authority: key.publicKey, armyKits: [] } }
  const card = await printCard(g, key, 'SCI', 'SCI-01')
  for (const sec of [89, 90]) {
    const s = start('clear')
    s.rad = 50
    die(s, 'hit')
    advance(s, 3, sec)
    await receiveScan(s, g, card)
    if (sec === 90) assert.ok(s.dead)
    else {
      assert.deepEqual([s.dead, s.hp, s.rad, s.rescues], ['', 15, 0, 1])
      die(s, 'hit')
      await receiveScan(s, g, card)
      assert.ok(s.dead)
    }
  }
})
test('1.73 per-point repair tariff applies before discounts', () => {
  for (const [kind, rate] of Object.entries({ JACK: 26, STALK: 48, MIL: 96, SCI: 98, EXO: 130 })) {
    assert.equal(repairPrice(kind, 99, 0), rate)
    assert.equal(repairPrice(kind, 0, 15), rate * 85)
  }
})
