import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField } from '../packages/game-domain/field.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'
import { keys, seal } from '../packages/game-domain/operations.ts'
import { printCard } from '../packages/game-domain/cards.ts'
import { catalog } from '../packages/game-domain/trade.ts'
import { publishMap } from '../packages/game-domain/mapRevision.ts'
import { signal } from '../packages/game-domain/bearing.ts'
import QRCode from 'qrcode'

const admin = await keys()
const game = {
  id: 'TRAIN',
  field: {
    training: false,
    authority: admin.publicKey,
    armyKits: [],
    missions: [{ id: 'Q2', title: 'Survey', teams: [6], shop: 'T2', steps: ['A', 'B'], reward: 800 }]
  }
}
async function player(id) {
  const s = initialField(id, {}, 0),
    key = await keys()
  s.publicKey = key.publicKey
  s.faction = 3
  return { s, key, send: (o) => issue(s, game, o, key), take: (code) => receive(s, game, code) }
}
const root = initialField('root', {}, 0)
async function role(target, item) {
  const code = await issue(
    root,
    game,
    { kind: 'ROLE', item, team: 6, key: target.s.publicKey, to: target.s.id },
    admin
  )
  await target.take(code)
}
test('signed recruitment starts the story once, deputy orders and map reports preserve discovery counts', async () => {
  const leader = await player('L'),
    deputy = await player('D'),
    member = await player('P'),
    stranger = await player('Z')
  await role(leader, 'lead')
  const join = { kind: 'JOIN', team: 6, to: 'D', key: deputy.s.publicKey }
  await deputy.take(await leader.send(join))
  assert.equal(deputy.s.steps.Q2, 0)
  assert.equal(deputy.s.tracked, 'Q2')
  deputy.s.steps.Q2 = 1
  const dep = { ...join, kind: 'DEP', item: 'on' }
  await deputy.take(await leader.send(dep))
  assert.ok(deputy.s.deputy)
  await member.take(await deputy.send({ ...join, to: 'P', key: member.s.publicKey }))
  assert.equal(member.s.faction, 6)
  await assert.rejects(deputy.send({ ...dep, to: 'P', key: member.s.publicKey }))
  const text = 'Я'.repeat(160)
  const order = await deputy.send({ kind: 'ORD', team: 6, item: text, pos: [25, 30] })
  await QRCode.toDataURL(order, { errorCorrectionLevel: order.length > 2200 ? 'L' : 'M' })
  await stranger.take(order)
  assert.equal(stranger.s.orders.length, 0)
  await member.take(order)
  await member.take(order)
  assert.equal(member.s.orders.length, 1)
  assert.equal(member.s.notes.length, 0)
  assert.equal(member.s.pins[0].description, text)
  assert.equal(deputy.s.pins[0].description, text)
  for (const item of ['+', 'Б1']) {
    await member.take(await leader.send({ kind: 'ORD', team: 6, item }))
    assert.equal(member.s.orders[0].text, item)
  }
  for (const item of ['', '   ', text + '!'])
    await assert.rejects(leader.send({ kind: 'ORD', team: 6, item }))
  const report = { kind: 'MRK', team: 6, marks: [['Лут', 4, 8, 'Box']] }
  await leader.take(await member.send(report))
  await leader.take(await member.send(report))
  assert.equal(leader.s.pins.length, 1)
  assert.equal(leader.s.roster.length, 2)
  const map = await leader.send({ ...report, kind: 'FMP' })
  await member.take(map)
  assert.equal(member.s.pins.length, 2)
  await assert.rejects(member.send({ ...report, kind: 'FMP' }))
  await assert.rejects(member.send({ ...report, marks: [['Лут', 4, 108, '']] }))
  const kick = await leader.send({ ...dep, kind: 'KICK' })
  await deputy.take(kick)
  assert.equal(deputy.s.deputy, '')
  assert.equal(deputy.s.faction, 3)
  await deputy.take(await leader.send(join))
  assert.equal(deputy.s.steps.Q2, 1)
})
test('common trader hands in former T2 quest, with combined prices', async () => {
  const seller = await player('S'),
    buyer = await player('B')
  await role(seller, 'trader')
  assert.deepEqual(
    catalog('T').map((g) => g.amount),
    [300, 600, 1500, 800, 100, 1500, 3000, 5000, 10000, 10000, 15000]
  )
  buyer.s.steps.Q2 = 1
  const payout = await seller.send({ kind: 'QRWD', shop: 'T', item: 'Q2', to: 'B' })
  await buyer.take(payout)
  assert.equal(buyer.s.balance, 800)
})
test('only signed reusable cards repeat after ten seconds', async () => {
  const p = await player('P')
  const code = await printCard(game, admin, 'MED50', 'K1', true)
  p.s.hp = 5
  await p.take(code)
  assert.equal(Object.keys(p.s.cardTimes).length, 1)
  assert.match(await p.take(code), /10 с/)
  p.s.cardTimes['MED50:K1'] -= 10000
  assert.doesNotMatch(await p.take(code), /повторіть/)
  const ordinary = await printCard(game, admin, 'MED50', 'K2')
  await p.take(ordinary)
  assert.match(await p.take(ordinary), /вже використано|уже використано/)
})
test('organizer map revisions reject replay, foreign signers and invalid coordinates', async () => {
  const p = await player('P'),
    organizer = await player('O')
  organizer.s.mapDraft = [{ x: 11, y: 22, w: 7, h: 2, angle: 60, name: 'Gate' }]
  const qr = await publishMap(organizer.s, game, admin)
  await p.take(qr)
  assert.deepEqual(p.s.mapObjects, organizer.s.mapObjects)
  assert.match(await p.take(qr), /застаріла/)
  for (const key of [p.key, admin]) {
    const raw = await seal(
      {
        kind: 'MAP',
        item: key === admin ? '[[111,0,3,3,0,"bad"]]' : '[]',
        issuer: key.publicKey,
        op: 'op',
        from: 'test',
        event: game.id,
        stamp: Date.now() + 2000
      },
      key.secret
    )
    await p.take(raw)
    assert.equal(p.s.mapObjects[0].name, 'Gate')
  }
})
test('beacon direction requires coverage and a credible signal with sufficient amplitude', () => {
  const samples = Array.from({ length: 12 }, (_, k) => ({
    at: 1,
    heading: k * 30,
    r: -70 + 6 * Math.sin((k * Math.PI) / 6)
  }))
  assert.equal(Math.round(signal(samples, 2).bearing), 90)
  assert.equal(signal(samples.slice(0, 9), 2).bearing, undefined)
  assert.equal(
    signal(
      samples.map((s, i) => ({ ...s, r: i === 0 ? -50 : -70 })),
      2
    ).bearing,
    undefined
  )
  assert.equal(signal(samples, 46000).coverage, 0)
})
