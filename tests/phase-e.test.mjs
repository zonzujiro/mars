import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField } from '../packages/game-domain/field.ts'
import { issue, post, receive } from '../packages/game-domain/exchange.ts'
import { scan } from '../packages/game-domain/items.ts'
import { keys } from '../packages/game-domain/operations.ts'
import { content } from './content.js'
import { sensorConfig } from '../packages/game-domain/sensor.ts'
const g = {
    id: 'TRAIN',
    mapCode: 'MAP',
    audioCode: 'TAPE',
    mapTitle: 'Map',
    audioTitle: 'Radio',
    field: { ...content, training: true }
  },
  fresh = (id) => initialField(id, { avatar: '', photo: '', spec: '', origin: '', names: [] }, 0)
test('E04 receipt survives HAND and restart', async () => {
  const a = fresh('a'),
    b = fresh('b'),
    key = await keys()
  post(a, 500, 'start')
  const pay = await issue(a, g, { kind: 'PAY', amount: 300 }, key)
  a.steps.Q1 = 2
  await issue(a, g, { kind: 'HAND', item: 'Q1' }, key)
  const copy = JSON.parse(JSON.stringify(a))
  assert.equal(copy.ledger[0].code, pay)
  assert.equal(copy.balance, 200)
  await receive(b, g, pay)
  await receive(b, g, pay)
  assert.equal(b.balance, 300)
  for (let i = 0; i < 26; i++) post(a, 1, 'credit')
  assert.equal(a.ledger.length, 20)
  assert.equal(a.pendingPayments[0].code, pay)
})
test('E05 general scanner accepts keyed ID', async () => {
  const k = await keys()
  assert.match(scan(fresh('a'), 'MARS:ID:1:b:' + k.publicKey, g), /ID гравця · b/)
})
test('E06 rolling window at independent times', () => {
  const a = fresh('a')
  a.schedule = [{ minute: 840, seconds: 600 }]
  assert.equal(sensorConfig(a, new Date(2026, 0, 1, 10))[1], 'E|')
  assert.equal(sensorConfig(a, new Date(2026, 0, 1, 11))[1], 'E|10800,600')
})
import { stories, checkpoint } from '../packages/game-domain/missions.ts'
import { validContent } from '../packages/contracts/content.ts'
import { advance, elapsed, validField } from '../packages/game-domain/field.ts'
test('E09 independent story assignments and legacy packages', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((t) =>
      stories(g, t)
        .map((m) => m.id)
        .join()
    ),
    ['Q3', 'Q2', 'Q1', 'Q3', 'Q3', 'Q2', 'Q1']
  )
  assert.equal(validContent(content), true)
  for (const teams of [[8], [1, 1], []])
    assert.equal(validContent({ missions: [{ ...content.missions[0], teams }] }), false)
})
test('E12 copies carry no visit or quest credit', async () => {
  const a = fresh('a'),
    b = fresh('b'),
    key = await keys()
  const raw = 'MARS:TRAIN:NOTE:N1'
  checkpoint(a, g, raw)
  const code = await issue(a, g, { kind: 'COPY', item: 'N1' }, key)
  await receive(b, g, code)
  await receive(b, g, code)
  assert.deepEqual(b.copies, ['N1'])
  assert.deepEqual(b.notes, [])
  assert.deepEqual(b.steps, {})
  checkpoint(b, g, raw)
  checkpoint(b, g, raw)
  assert.deepEqual(b.notes, [raw])
  assert.deepEqual(b.copies, [])
  for (const [code, item] of [
    ['MAP', '@map'],
    ['TAPE', '@radio']
  ]) {
    await assert.rejects(issue(a, g, { kind: 'COPY', item }, key))
    scan(a, code, g)
    await receive(b, g, await issue(a, g, { kind: 'COPY', item }, key))
    assert.ok(b.copies.includes(item))
    assert.ok(!b.notes.includes(code))
    scan(b, code, g)
    assert.ok(!b.copies.includes(item))
  }
})
test('E13 actual health gained', () => {
  for (const hp of [32, 90, 100]) {
    const a = fresh('a')
    a.hp = hp
    const msg = scan(a, 'MARS:TRAIN:MED50:A', { ...g, field: { stock: ['MED50:A'] } })
    assert.equal(a.hp, Math.min(100, hp + 30))
    assert.ok(msg.includes(hp === 100 ? 'Без змін' : hp === 32 ? '+30%' : '+10%'))
    assert.ok(a.history[0].includes(msg))
  }
})
test('E17 countdown follows original start and midnight', () => {
  const a = fresh('a')
  Object.assign(a, {
    schedule: [],
    day: new Date(2026, 1, 10).getTime(),
    time: 86300,
    dead: 'x',
    died: 86000,
    zone: 'base3'
  })
  advance(a, 3, 1)
  a.perks = ['darwin', 'phoenix', 'legend']
  advance(a, 3, 1)
  assert.equal(a.revival, 86301 + 765)
  elapsed(a, 3, new Date(2026, 1, 11, 0, 1).getTime())
  assert.equal(a.revival, 666)
  assert.ok(validField(a))
  advance(a, 3, 606)
  assert.equal(a.dead, '')
})
import { events, http } from '../services/event-server/events.mjs'
import { seal } from '../packages/game-domain/operations.ts'
import { once } from 'node:events'
import { sendPacket } from '../apps/pda/infrastructure/eventSync.ts'
test('E21 signed publish, lost response, readback, conflict, release and permissions', async (t) => {
  const db = events(':memory:'),
    admin = await keys(),
    net = http(db, 'http://127.0.0.1')
  net.listen(0, '127.0.0.1')
  await once(net, 'listening')
  t.after(() => {
    net.close()
    db.close()
  })
  db.manage('TRAIN', 'create', { authority: admin.publicKey, release: 2 })
  const cfg = { version: 1, release: 2, schedule: [], thresholds: fresh('a').thresholds, clock: 'local' }
  async function publish(data, key = admin, event = 'TRAIN') {
    const raw = await seal(
      {
        kind: 'CONFIG',
        from: 'a',
        op: crypto.randomUUID(),
        issuer: key.publicKey,
        event,
        item: JSON.stringify(data)
      },
      key.secret
    )
    return sendPacket({ url: 'http://127.0.0.1:' + net.address().port + '/TRAIN/publish', raw })
  }
  await publish(cfg)
  assert.deepEqual(await publish(cfg), cfg)
  await assert.rejects(publish({ ...cfg, version: 2, release: 1 }))
  await assert.rejects(publish(cfg, await keys()))
  await assert.rejects(publish(cfg, admin, 'OTHER'))
  await publish({ ...cfg, version: 2 })
  await assert.rejects(publish(cfg))
})
import { rehearse } from '../packages/game-domain/rehearsal.ts'
test('E25 isolated rehearsal, rewards and reset', async () => {
  const a = fresh('a')
  a.publicKey = (await keys()).publicKey
  await assert.rejects(rehearse(a, { ...g, field: { ...g.field, service: 'http://127.0.0.1' } }, 'fund'))
  for (const action of ['fund', 'pay', 'find', 'trader', 'join', 'award', 'Q3', 'Q3', 'Q3'])
    await rehearse(a, g, action)
  assert.equal(a.balance, 1400)
  assert.ok(a.trader)
  assert.equal(a.perks.includes('vet'), true)
  assert.equal(a.faction, 1)
  assert.deepEqual(a.outbox, [])
  await rehearse(a, g, 'reset')
  assert.equal(a.balance, 0)
  assert.equal(a.trader, '')
  assert.deepEqual(a.notes, [])
})
test('E06 phone and wearable follow independent midnight rules', () => {
  for (const minute of [1439, 3]) {
    const a = fresh('clock')
    a.schedule = [{ minute, seconds: 600 }]
    const before = new Date(2026, 1, 10, 23, 59, 59)
    elapsed(a, 3, +before - 1000)
    elapsed(a, 3, +before)
    assert.equal(a.storm, minute === 3 ? 0 : 541)
    a.safe = !!a.storm
    elapsed(a, 3, +before + 1000)
    assert.equal(a.safe, minute === 1439)
    assert.equal(a.storm, minute === 3 ? 780 : 540)
    elapsed(a, 3, +before + 2000)
    assert.equal(a.storm, minute === 3 ? 779 : 539)
    assert.equal(sensorConfig(a, new Date(+before + 1000))[1], minute === 3 ? 'E|180,600' : 'E|')
  }
})
import { Wearable } from '../apps/pda/infrastructure/wearable.ts'
test('E06 failed wearable write reports failure, overlapping updates coalesce', async () => {
  const state = fresh('a'),
    messages = [],
    sent = []
  let failed = false
  const radio = new Wearable(
    {
      async write(id, svc, characteristic, value) {
        sent.push(new TextDecoder().decode(value))
        if (!failed) {
          failed = true
          throw Error('lost')
        }
      }
    },
    () => state,
    (msg) => messages.push(msg),
    () => {},
    {}
  )
  radio.active = true
  await radio.sync()
  assert.match(messages.at(-1), /не вдалося/)
  await Promise.all([radio.sync(), radio.sync(), radio.sync()])
  assert.equal(sent.length, 5)
  assert.match(messages.at(-1), /передано/)
})
test('E06 exact midnight closes a completed cycle with one survival credit', () => {
  const s = fresh('clock')
  s.schedule = [{ minute: 1439, seconds: 60 }]
  const before = new Date(2026, 1, 10, 23, 59, 59)
  elapsed(s, 3, +before - 1000)
  elapsed(s, 3, +before)
  assert.equal(s.storm, 1)
  s.immune = s.outside = true
  elapsed(s, 3, +before + 1000)
  elapsed(s, 3, +before + 2000)
  assert.deepEqual([s.survived, s.drugSurvivals, s.storm, s.immune, s.outside], [1, 1, 0, false, false])
})
