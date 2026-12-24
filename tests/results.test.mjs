import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance, die, validField } from '../domain/field.ts'
import { progress, unlock, score } from '../domain/results.ts'
import { awards } from '../domain/roles.ts'
const fresh = () => initialField('P', { spec: 's', origin: 'o', avatar: '', photo: 'p', names: [] }, 0)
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
    assert.equal(s.perks.filter(id => id === 'legend').length, 1)
  }
})
