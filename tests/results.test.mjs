import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance, die, validField, log } from '../packages/game-domain/field.ts'
import { progress, unlock, score, perkTotals } from '../packages/game-domain/results.ts'
import { awards } from '../packages/game-domain/roles.ts'
import { protection } from '../packages/game-domain/equipment.ts'
const fresh = () => initialField('P', { spec: 's', origin: 'o', avatar: '', photo: 'p', names: [] }, 0)

test('1.73 non-contact HP damage combines general bonuses with channel-specific armor', () => {
  for (const [zone, loss] of [
    ['weak', 28.5],
    ['mid', 66.5],
    ['clear', 38]
  ]) {
    const s = Object.assign(fresh(), { perks: ['wolf', 'unkill'], zone, rad: zone === 'clear' ? 90 : 0 })
    advance(s, 3, 60)
    assert.ok(Math.abs(s.hp - (100 - loss)) < 1e-6)
  }
  const s = Object.assign(fresh(), { perks: ['wolf', 'unkill', 'dance', 'walker'], zone: 'contact' })
  s.suit = { kind: 'EXO', dur: 100 }
  assert.equal(protection(s).anomaly, 55)
  assert.equal(protection(s).radiation, 30)
  advance(s, 3, 1)
  assert.ok(s.dead)
})
test('14 thresholds, timestamps, hidden awards and reload', () => {
  const checks = {
    first: ['streak', 7200],
    wolf: ['streak', 18000],
    hair: ['hp', 50],
    unkill: ['meds', 8],
    dance: ['mid', 120],
    walker: ['entries', 20],
    liq: ['exposure', 3600],
    chem: ['drugSurvivals', 1],
    vet: ['survived', 3],
    medic: ['meds', 15],
    sci: ['scientific', 3],
    cure: ['removed', 50],
    bar: ['drinks', 20],
    breath: ['rescues', 3],
    coin: ['earned', 2000],
    rich: ['balance', 20000],
    rich50: ['balance', 50000],
    gen: ['given', 3000],
    arch: ['notes', 6],
    listen: ['heard', 2],
    fash: ['worn', 3],
    skin: ['absorbed', 150],
    fix: ['repairs', 3],
    phoenix: ['revivals', 8],
    loyal: ['home', 5],
    legend: ['bio', 100],
    hCat: ['deaths', 25],
    hBroke: ['earned', 5000],
    hVodka: ['drinks', 50],
    hWard: ['worn', 5],
    made: ['arrival', 15],
    hSmoke: ['arrival', 5],
    glow: ['rad', 30],
    darwin: ['contactDeath', 1],
    tan: ['doseDeath', 1]
  }
  assert.deepEqual(Object.keys(checks).sort(), [...awards].sort())
  for (const [key, [field, n]] of Object.entries(checks))
    for (const v of [n - 1, n, n + 1]) {
      const s = fresh()
      s.high = s.low = true
      s[field] = Array.isArray(s[field])
        ? Array.from({ length: v }, (_, i) => String(i))
        : typeof s[field] === 'boolean'
          ? !!v
          : v
      if (field === 'home') s.revivals = v
      const bio = 'x'.repeat(field === 'bio' ? v : 0)
      unlock(s, bio, 123)
      const ok = ['arrival', 'rad'].includes(field) ? v < n : v >= n
      assert.equal(s.perks.includes(key), ok, key + v)
      const restored = JSON.parse(JSON.stringify(s))
      unlock(restored, bio, 999)
      assert.equal(restored.granted[key], ok ? 123 : undefined)
      assert.equal(restored.unseen.filter((k) => k === key).length, +ok)
    }
})
test('14 death resets streak and exposure flags, keeps total time', () => {
  const s = fresh()
  s.streak = 7199
  s.alive = 7199
  advance(s, 3, 1)
  die(s, 'Убито в бою')
  assert.equal(s.streak, 0)
  assert.equal(s.alive, 7200)
  assert.ok(s.perks.includes('first'))
  assert.ok(validField(s))
  assert.equal(progress(s).length, 35)
  assert.equal(
    score({ alive: 7200, quests: 1, survived: 1, ach: 2, notes: 3, deaths: 2, stormDeaths: 1 }),
    460
  )
})
test('14 warning clock and contact-only death', () => {
  for (const lead of [15, 5, 1]) {
    const s = fresh()
    s.zone = 'shelter'
    s.storm = s.duration + lead
    advance(s, 3, 1)
    assert.equal(s.perks.includes('made'), lead !== 1)
    assert.equal(s.perks.includes('hSmoke'), lead === 5)
  }
  for (const zone of ['weak', 'mid', 'contact']) {
    const s = fresh()
    s.zone = zone
    s.hp = 0.01
    advance(s, 3, 1)
    assert.equal(s.perks.includes('darwin'), zone === 'contact')
  }
})

test('F07 saved profile needs all fields and a full legend to earn the award once', () => {
  for (const key of ['photo', 'spec', 'origin']) {
    const s = fresh()
    const original = s.profile[key]
    s.profile[key] = ''
    unlock(s, 'x'.repeat(100))
    assert.ok(!s.perks.includes('legend'))
    s.profile[key] = original
    unlock(s, 'x'.repeat(99))
    assert.ok(!s.perks.includes('legend'))
    unlock(s, 'x'.repeat(100))
    unlock(s, 'x'.repeat(101))
    assert.equal(s.perks.filter((id) => id === 'legend').length, 1)
  }
})

test('KPK 1.42 combined effects exclude gear and track the scientific kit expiry', () => {
  const s = fresh()
  s.perks = [...awards]
  s.suit = { kind: 'SCI', dur: 100 }
  s.sciUntil = s.time + 1
  assert.deepEqual(perkTotals(s), {
    anomaly: 10,
    radiation: 10,
    emission: 10,
    damage: 5,
    threshold: 25,
    warning: 30,
    medicine: 10,
    removal: 5 * (1 + 0.05 + 0.1),
    duration: 660,
    healing: 20,
    revival: 765,
    wear: 13,
    repair: 15,
    rescue: 120
  })
  advance(s, 3, 1)
  assert.equal(perkTotals(s).radiation, 5)
})

test('KPK 1.42 · concurrent wear and damage are grouped by source, including across reload', () => {
  const s = Object.assign(fresh(), { time: 0, zone: 'mid', suit: { kind: 'SCI', dur: 100 } })
  advance(s, 3, 1)
  assert.equal(s.gearHistory.length, 0)
  const restored = JSON.parse(JSON.stringify(s))
  advance(restored, 3, 59)
  assert.equal(restored.gearHistory.length, 1)
  assert.match(restored.gearHistory[0], /−10\.5%/)
  assert.deepEqual(
    restored.activity
      .filter((x) => x.delta)
      .map((x) => +x.delta.toFixed(1))
      .sort(),
    [-10.5, -59.5]
  )
  assert.ok(validField(restored))
})
test('Chronology separates removal from exposure and starts a new row after death', () => {
  const s = Object.assign(fresh(), { time: 0, zone: 'rad2', rad: 20, vodkaUntil: 100 })
  advance(s, 3, 15)
  const changes = s.activity.filter((e) => e.source === 'dose')
  assert.deepEqual(changes.map((e) => +e.delta.toFixed(2)).sort(), [-1.25, 12.5])
  die(s, 'hit')
  s.dead = ''
  s.hp = 30
  advance(s, 3, 15)
  assert.equal(s.activity.filter((e) => e.source === 'dose').length, 4)
})

test('Chronology retains 200 entries and separates the same minute on different days', () => {
  const s = Object.assign(fresh(), { time: 0, zone: 'mid' })
  advance(s, 3, 2)
  s.day += 86400000
  s.time = 0
  advance(s, 3, 2)
  assert.equal(s.activity.filter((e) => e.source === 'hp').length, 2)
  for (let i = 0; i < 201; i++) log(s, String(i))
  assert.equal(s.history.length, 200)
  assert.deepEqual(
    s.activity.map((e) => e.line),
    s.history
  )
  assert.equal(s.history.at(-1), '2 с · 1')
})
