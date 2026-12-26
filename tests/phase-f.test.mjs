import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, die, elapsed, initialField, remaining, validField } from '../packages/game-domain/field.ts'
import { configure, defaultThresholds, nextEmission, trigger } from '../packages/game-domain/emissions.ts'
import { inject, medicine } from '../packages/game-domain/items.ts'
import { sensorConfig } from '../packages/game-domain/sensor.ts'
import { checkpoint, markHeard } from '../packages/game-domain/missions.ts'
import { unlock, stats, score } from '../packages/game-domain/results.ts'

const now = +new Date(2026, 1, 10, 12)
const fresh = () => initialField('P', { spec: 's', origin: 'o', avatar: '', photo: 'p', names: [] }, now)
const reload = (s) => JSON.parse(JSON.stringify(s))

test('F02 ordinary sessions always use the real clock, including legacy speeds', () => {
  for (const schedule of [null, [], [{ minute: 900, seconds: 600 }]]) {
    const s = fresh()
    Object.assign(s, { schedule, time: 500, speed: 60, alive: 100, vodkaUntil: 700 })
    elapsed(s, 1, now)
    assert.deepEqual([s.speed, s.alive, s.vodkaUntil - s.time], [1, 100, 200])
    for (let i = 1; i <= 60; i++) elapsed(s, 1, now + i * 1000)
    assert.equal(s.alive, 160)
    const restored = reload(s)
    restored.speed = 10
    elapsed(restored, 1, now + 61000)
    assert.equal(restored.alive, 161)
    assert.ok(validField(restored))
  }
  const s = fresh()
  elapsed(s, 1, now)
  for (let i = 1; i <= 3600; i++) elapsed(s, 1, now + i * 1000)
  assert.equal(score(stats(s)), 50)
})
test('F02 rescue ends at second 90 or 120 including suspension', () => {
  for (const limit of [90, 120]) {
    const s = fresh()
    elapsed(s, 1, now)
    if (limit === 120) s.perks = ['breath']
    die(s, 'hit')
    elapsed(s, 1, now + (limit - 1) * 1000)
    assert.equal(remaining(s), 1)
    elapsed(s, 1, now + limit * 1000)
    assert.equal(remaining(s), 0)
  }
})
test('F03 KPK gameTick gaps and detector packet in input order', () => {
  const s = fresh()
  for (const n of [0, 1, 6, 12, 10]) elapsed(s, 1, now + n * 1000)
  assert.equal(s.alive, 12)
  assert.equal(s.time, 43210)
  configure(
    s,
    [728, 719, 727, 726, 725, 724, 723, 722, 721].map((minute) => ({ minute, seconds: 60 })),
    defaultThresholds
  )
  assert.equal(sensorConfig(s, new Date(now))[1], 'E|480,60;-60,60;420,60;360,60;300,60;240,60;180,60;120,60')
})
test('F04 drinks extend remaining time, including a newly earned perk and expiry', () => {
  for (const [first, second, expected] of [
    [false, false, 900],
    [false, true, 960],
    [true, true, 1020]
  ]) {
    const s = fresh()
    if (first) s.perks = ['bar']
    medicine(s, 'VODKA')
    advance(s, 1, 300)
    if (second) s.perks = ['bar']
    const restored = reload(s)
    medicine(restored, 'VODKA', true)
    assert.equal(restored.vodkaUntil - restored.time, expected)
    for (let n = 0; n < 8; n++) medicine(restored, 'VODKA')
    assert.equal(restored.vodkaUntil - restored.time, 3600)
    restored.time = restored.vodkaUntil + 1
    medicine(restored, 'VODKA')
    assert.equal(restored.vodkaUntil - restored.time, second ? 660 : 600)
  }
})
test('F05 a reserve works only once per announced cycle', () => {
  for (const veteran of [false, true]) {
    const s = fresh()
    if (veteran) s.perks = ['vet']
    medicine(s, 'ANABIO', true)
    assert.equal(inject(s), false)
    trigger(s, 600, veteran ? 331 : 301)
    assert.equal(inject(s), false)
    advance(s, 1, 1)
    assert.ok(inject(s))
    medicine(s, 'ANABIO', true)
    assert.equal(inject(s), false)
    assert.equal(s.reserve, 1)
    advance(s, 1, s.storm)
    assert.equal(s.drugSurvivals, 1)
    trigger(s, 600, 0)
    assert.ok(inject(s))
    assert.equal(s.reserve, 0)
    trigger(s, 600, 0)
    assert.equal(inject(s), false)
    medicine(s, 'ANABIO', true)
    die(s, 'hit')
    assert.equal(inject(s), false)
  }
})
test('F06 two originals sharing fallback audio count independently, copies earn nothing', () => {
  const s = fresh()
  const entries = Array.from({ length: 6 }, (_, i) => ({
    id: 'N' + (i + 1),
    type: [1, 3].includes(i) ? 'audio' : 'document'
  }))
  const game = { id: 'G', field: { entries } }
  s.copies = ['N2']
  markHeard(s, game, 'N2')
  assert.deepEqual(s.heard, [])
  for (const { id } of entries) {
    const code = 'MARS:G:NOTE:' + id
    checkpoint(s, game, code)
    checkpoint(s, game, code)
  }
  assert.equal(stats(s).notes, 6)
  assert.equal(score(stats(s)), 120)
  markHeard(s, game, 'N1')
  markHeard(s, game, 'N2')
  const restored = reload(s)
  markHeard(restored, game, 'N2')
  markHeard(restored, game, 'N4')
  unlock(restored)
  assert.deepEqual(restored.heard, ['N2', 'N4'])
  assert.ok(['arch', 'listen'].every((id) => restored.perks.includes(id)))
})
test('F07 death in contact and rescue in existing shelter use actual zone history', () => {
  const s = fresh()
  s.zone = 'contact'
  die(s, 'hit')
  unlock(s)
  assert.ok(s.perks.includes('darwin'))
  s.zone = 'shelter'
  trigger(s, 600, 6)
  advance(s, 1, 1)
  assert.ok(medicine(s, 'MED75'))
  advance(s, 1, 1)
  assert.ok(!s.perks.includes('made') && !s.perks.includes('hSmoke'))
  const late = fresh()
  trigger(late, 600, 5)
  late.zone = 'shelter'
  advance(late, 1, 1)
  assert.ok(late.perks.includes('made') && late.perks.includes('hSmoke'))
})

test('F03 moving back across midnight rebases the same deadlines', () => {
  const s = fresh()
  const after = +new Date(2026, 1, 11, 0, 0, 10)
  elapsed(s, 1, after)
  medicine(s, 'VODKA')
  die(s, 'hit')
  elapsed(s, 1, after - 20000)
  assert.equal(remaining(s), 110)
  assert.equal(s.vodkaUntil - s.time, 620)
  assert.equal(s.sciUntil, 0)
  elapsed(s, 1, after)
  assert.equal(s.vodkaUntil - s.time, 600)
  assert.equal(remaining(s), 90)
})

test('F03 short suspension retains the shelter reading', () => {
  const s = fresh()
  elapsed(s, 1, now)
  configure(s, [{ minute: 720, seconds: 600 }], defaultThresholds)
  s.zone = 'shelter'
  elapsed(s, 1, now + 6000)
  assert.equal(s.safe, true)
  s.zone = 'clear'
  elapsed(s, 1, now + 7000)
  assert.equal(s.storm, 593)
  assert.equal(s.rad, 0)
})

import { mappedZone, distanceMetres } from '../apps/pda/prototypes/v5/position.js'
test('F12 one mapped base is usable, generic shelter and uncalibrated distance are not', () => {
  const base = { zone: 'base5', x: 0, y: 100 }
  const markers = [base, { zone: 'shelter' }, { zone: 'shelter' }]
  assert.equal(mappedZone({ zone: 'base5', markers }), base)
  assert.equal(mappedZone({ zone: 'shelter', markers }), null)
  assert.equal(distanceMetres(undefined, [0, 0], base), null)
  assert.equal(distanceMetres([30, 50, 31, 51], null, base), null)
  assert.equal(distanceMetres([30, 50, 31, 51], [0, 0], base), 111195)
})

import { issue, receive, post, readBill } from '../packages/game-domain/exchange.ts'
import { keys } from '../packages/game-domain/operations.ts'
import { catalog } from '../packages/game-domain/trade.ts'

test('F14 default shop prices and independent billed payment after reload', async () => {
  assert.deepEqual(
    catalog('T1').map((x) => x.amount),
    [300, 600, 800, 100, 1500, 3000, 5000]
  )
  assert.deepEqual(
    catalog('T2').map((x) => x.amount),
    [350, 650, 1500, 350, 120, 900, 10000, 10000, 15000]
  )
  const seller = { ...fresh(), id: 'seller', trader: 'test', balance: 400 }
  const buyer = { ...fresh(), id: 'buyer', balance: 600, hp: 32 }
  const game = { id: 'train', field: { training: true } }
  const sellerKey = await keys(),
    buyerKey = await keys()
  const bill = await issue(
    seller,
    game,
    { kind: 'BILL', shop: 'T1', item: 'MED50 ×2', amount: 600 },
    sellerKey
  )
  assert.equal(await readBill(seller, game.id, bill), null)
  assert.equal(await readBill(buyer, 'other', bill), null)
  const pay = { kind: 'PAY', to: seller.id, amount: 600, bill }
  await assert.rejects(issue(buyer, game, { ...pay, amount: 599 }, buyerKey))
  await assert.rejects(issue(buyer, game, { ...pay, to: 'other' }, buyerKey))
  const code = await issue(buyer, game, pay, buyerKey)
  assert.deepEqual([buyer.balance, buyer.given, buyer.hp, buyer.meds], [0, 0, 32, 0])
  assert.equal(await readBill(reload(buyer), game.id, bill), null)
  const loaded = reload(seller)
  await receive(loaded, game, code)
  await receive(loaded, game, code)
  assert.deepEqual([loaded.balance, loaded.till.total, loaded.till.count], [1000, 600, 1])
  const another = { ...fresh(), id: 'second', balance: 600 }
  const second = await issue(another, game, pay, await keys())
  assert.match(await receive(loaded, game, second), /Додаткова оплата/)
  await receive(loaded, game, second)
  assert.equal(loaded.balance, 1600)
  assert.equal(loaded.bills[0].paidBy, buyer.id)
  assert.ok(validField(loaded))
})
test('F15 exact receipt survives unrelated codes and twenty newer ledger entries', async () => {
  for (const to of ['recipient', undefined]) {
    const game = { id: 'train', field: { training: true } }
    const s = { ...fresh(), balance: 500 }
    const key = await keys()
    const code = await issue(s, game, { kind: 'PAY', to, amount: 300 }, key)
    await issue(s, game, { kind: 'BILL', item: 'Test', amount: 200 }, key)
    for (let i = 0; i < 20; i++) post(s, 0, 'test')
    const saved = reload(s)
    assert.equal(saved.balance, 200)
    assert.equal(saved.pendingPayments[0].code, code)
    const recipient = { ...fresh(), id: 'recipient' }
    await receive(recipient, game, code)
    await receive(recipient, game, code)
    assert.equal(recipient.balance, 300)
  }
})

test('F13 field feedback keeps actual changes and separates consecutive sources', () => {
  const s = fresh()
  s.hp = 90
  medicine(s, 'MED50')
  assert.match(s.activity[0].line, /\+10%/)
  assert.equal(s.activity[0].line, s.history[0])
  const dose = s.activity[0].id
  s.zone = 'mid'
  advance(s, 1, 2)
  advance(s, 1, 2)
  assert.equal(s.activity[0].source, 'hp')
  assert.equal(s.activity[1].id, dose)
  assert.equal(s.activity.length, 2)
  assert.ok(validField(reload(s)))
})

test('F28 event close · reconnect packet, midnight, score and clean next event', () => {
  const start = +new Date(2026, 1, 10, 23, 58, 59)
  const s = fresh()
  elapsed(s, 3, start)
  s.zone = 'shelter'
  assert.ok(configure(s, [{ minute: 1439, seconds: 60 }], defaultThresholds))
  assert.equal(sensorConfig(s, new Date(start))[1], 'E|1,60')
  for (let sec = 1; sec <= 60; sec++) elapsed(s, 3, start + sec * 1000)
  const restored = reload(s)
  assert.equal(sensorConfig(restored, new Date(start + 60000))[1], 'E|-59,60')
  assert.ok(restored.safe)
  elapsed(restored, 3, start + 61000)
  assert.deepEqual(
    [restored.storm, restored.safe, restored.survived, score(stats(restored))],
    [0, false, 1, 75]
  )
  const next = initialField('next', restored.profile, start + 62000)
  assert.deepEqual([next.schedule, next.done, next.alive, next.used, next.survived], [null, [], 0, [], 0])
})

test('KPK 1.73 shelter on the first simulated tick after a gap, at both reward thresholds', () => {
  for (const lead of [15, 14, 5, 4, 1, 0, -1]) {
    const s = fresh()
    elapsed(s, 3, now)
    configure(s, [{ minute: 721, seconds: 600 }], defaultThresholds)
    s.zone = 'clear'
    elapsed(s, 3, now + (59 - lead) * 1000)
    assert.equal(s.safe, false)
    s.zone = 'shelter'
    elapsed(s, 3, now + (60 - lead) * 1000)
    assert.equal(s.safe, true)
    assert.equal(s.perks.includes('made'), lead > 0 && lead < 15)
    assert.equal(s.perks.includes('hSmoke'), lead > 0 && lead < 5)
  }
})
test('A warning opening on the last tick of another cycle still starts the next event', () => {
  const s = fresh()
  trigger(s, 60, 0)
  s.time = 509
  s.storm = 1
  s.schedule = [{ minute: 14, seconds: 60 }]
  advance(s, 3, 2)
  assert.equal(s.storm, 389)
  assert.equal(s.survived, 1)
  assert.deepEqual(s.done, [0])
  assert.equal(nextEmission(s), undefined)
  s.schedule.push({ minute: 25, seconds: 60 }, { minute: 19, seconds: 120 })
  assert.equal(nextEmission(s).minute, 19)
})
