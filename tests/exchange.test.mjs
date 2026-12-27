import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialField } from '../packages/game-domain/field.ts'
import { issue, receive, post } from '../packages/game-domain/exchange.ts'
import { keys } from '../packages/game-domain/operations.ts'
const fresh = (id) => initialField(id, {}, 0),
  game = { id: 'TRAIN', field: { training: true } }
test('09 PAY persists debit and targeted receipt once', async () => {
  const a = fresh('a'),
    b = fresh('b'),
    c = fresh('c'),
    key = await keys()
  post(a, 600, 'test')
  const code = await issue(a, game, { kind: 'PAY', amount: 300, to: 'b' }, key)
  for (const s of [a, c, b]) {
    if (s === b) s.dead = 'x'
    await receive(s, game, code)
    // Live KPK accepts incoming money during recovery but forbids spending.
    assert.equal(s.balance, s === c ? 0 : 300)
    if (s.dead) await assert.rejects(issue(s, game, { kind: 'PAY', amount: 1 }, key))
  }
  b.dead = ''
  await receive(b, game, code)
  const copy = structuredClone(b)
  await receive(copy, game, code)
  assert.equal(copy.balance, 300)
  const open = await issue(a, game, { kind: 'PAY', amount: 300 }, key)
  await receive(a, game, open)
  await receive(c, game, open)
  assert.equal(c.balance, 300)
  assert.equal(a.balance, 0)
  await assert.rejects(issue(a, game, { kind: 'PAY', amount: 1 }, key))
  for (let n = 0; n < 24; n++) post(a, 1, 'test')
  assert.deepEqual([a.ledger.length, a.given, a.earned], [20, 600, 624])
})
import { seal } from '../packages/game-domain/operations.ts'
import { catalog, repairRequest } from '../packages/game-domain/trade.ts'
test('10 catalog and repair with synthetic grant', async () => {
  const a = fresh('a'),
    b = fresh('b'),
    key = await keys(),
    admin = await keys()
  a.trader = await seal(
    {
      kind: 'ROLE',
      event: game.id,
      op: 'r',
      from: 'admin',
      to: 'a',
      key: key.publicKey,
      issuer: admin.publicKey,
      item: 'trader'
    },
    admin.secret
  )
  post(b, 100000, 'test')
  for (const shop of ['T1', 'T2'])
    for (const g of catalog(shop)) {
      const o = { kind: 'SALE', shop, item: g.item, amount: g.amount },
        code = await issue(a, game, o, key),
        before = b.balance
      assert.notEqual(await issue(a, game, o, key), code)
      await receive(b, game, code)
      await receive(b, game, code)
      assert.equal(b.balance, before - g.amount)
    }
  assert.equal(b.reserve, 2)
  for (const amount of [2400, 0]) {
    b.suit = { kind: 'STALK', dur: 50 }
    const req = repairRequest('MARS:TRAIN:REPR:b:STALK:50:0', game.id)
    const code = await issue(a, game, { ...req, amount }, key),
      before = b.balance
    b.suit = { kind: 'MIL', dur: 40 }
    await receive(b, game, code)
    assert.equal(b.balance, before)
    b.suit = { kind: 'STALK', dur: 100 }
    await receive(b, game, code)
    assert.equal(b.balance, before)
    b.suit = { kind: 'STALK', dur: 35 }
    await receive(b, game, code)
    await receive(b, game, code)
    assert.equal(b.suit.dur, 100)
    assert.equal(b.balance, before - amount)
  }
})
test('11 signed grants, restricted leadership, commands and removal', async () => {
  const root = await keys(),
    org = fresh('org'),
    leader = fresh('player'),
    receiver = fresh('user'),
    pair = await keys()
  const g = { id: 'E', field: { authority: root.publicKey } }
  leader.publicKey = pair.publicKey
  const grant = async (kind, item, team) => {
    const code = await issue(org, g, { kind, item, team, key: pair.publicKey, to: leader.id }, root)
    await receive(leader, g, code)
    return code
  }
  for (const team of [1, 2, 4, 5, 6, 7]) {
    await new Promise((r) => setTimeout(r, 3))
    const code = await grant('ROLE', 'lead', team)
    assert.equal(leader.faction, team)
    const join = await issue(leader, g, { kind: 'JOIN', to: receiver.id, team }, pair)
    await receive(receiver, g, join)
    assert.equal(receiver.faction, team)
    await receive(leader, g, code)
    assert.equal(leader.used.filter((x) => x === code).length, 0)
  }
  await grant('ROLE', 'plain')
  assert.ok(!leader.leader)
  leader.dead = 'hit'
  await grant('HEAL')
  assert.ok(leader.dead)
  await grant('REV')
  assert.ok(!leader.dead)
  assert.deepEqual(leader.activity[0].vitals, ['hp', 'dose'])
  leader.hp = 20
  leader.rad = 50
  await grant('HEAL')
  assert.equal(leader.hp, 100)
  assert.deepEqual(leader.activity[0].vitals, ['hp', 'dose'])
  await grant('ACH', 'vet')
  assert.ok(leader.perks.includes('vet'))
})
import { content } from './content.js'
import { checkpoint } from '../packages/game-domain/missions.ts'
test('12 ordered handoffs with wrong trader and replay', async () => {
  const a = fresh('a'),
    b = fresh('b'),
    key = await keys(),
    admin = await keys(),
    g = { ...game, field: { ...game.field, ...content } }
  a.trader = await seal(
    {
      kind: 'ROLE',
      event: game.id,
      op: 'r',
      from: 'admin',
      to: 'a',
      key: key.publicKey,
      issuer: admin.publicKey,
      item: 'trader'
    },
    admin.secret
  )
  for (const m of content.missions) {
    const item = m.id
    checkpoint(b, g, 'MARS:TRAIN:QST:' + item)
    const step = (n) => checkpoint(b, g, 'MARS:TRAIN:QSTEP:' + item + ':' + n)
    step(1)
    assert.equal(b.steps[item], 0)
    await assert.rejects(issue(b, g, { kind: 'HAND', item }, admin))
    m.steps.forEach((_, i) => step(i))
    assert.equal(b.steps[item], m.steps.length - 1)
    await issue(b, g, { kind: 'HAND', item }, admin)
    const before = b.balance
    for (const shop of ['T3', m.shop, m.shop]) {
      const code = await issue(a, g, { kind: 'QRWD', shop, item, to: b.id }, key)
      await receive(b, g, code)
      if (shop === 'T3') assert.equal(b.balance, before)
    }
    assert.equal(b.balance, before + m.reward)
  }
  assert.equal(b.balance, 2900)
})
import { project } from '../apps/pda/prototypes/v5/position.js'
test('13 GPS calibration, boundary age and accuracy', () => {
  const fix = (age, accuracy = 60, bounds = [1, 2, 3, 4]) =>
    project({ longitude: 2, latitude: 3, accuracy }, 0, age, bounds)
  assert.deepEqual(fix(19999), [0.5, 0.5])
  assert.match(fix(20000), /застаріли/)
  assert.match(fix(1, 61), /точність/)
  assert.match(fix(1, 60, null), /відкалібровано/)
  assert.match(fix(1, 60, [3, 4, 5, 6]), /межами/)
})
import { tracked } from '../packages/game-domain/missions.ts'
test('12 unfinished cross-faction fallback follows acquisition order', () => {
  const g = { field: { missions: ['A', 'B', 'C'].map((id) => ({ id, steps: ['turn in'] })) } }
  assert.equal(tracked({ tracked: 'A', steps: { A: 1, C: 0, B: 0 } }, g).id, 'C')
})

test('repair parser explicitly declines malformed and unsupported quotations', () => {
  assert.equal(repairRequest('MARS:TRAIN:REPR:b', 'TRAIN'), undefined)
  assert.equal(repairRequest('MARS:TRAIN:REPR:b:UNKNOWN:50:0', 'TRAIN'), undefined)
  assert.equal(repairRequest('MARS:TRAIN:REPR:b:STALK:50:0', 'TRAIN')?.kind, 'RPR')
})
