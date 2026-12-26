import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, die } from '../packages/game-domain/field.ts'
import { keys, seal } from '../packages/game-domain/operations.ts'
import { issue, receive, receiveScan } from '../packages/game-domain/exchange.ts'
import { openProgress } from '../apps/pda/infrastructure/progress.ts'
import { empty } from '../packages/game-domain/pilot.ts'
import { printCard } from '../packages/game-domain/cards.ts'

const admin = await keys()
const game = { id: 'TRADE', field: { authority: admin.publicKey, armyKits: [] } }
const profile = { avatar: 'free', photo: '', spec: '', origin: '', names: [] }
const actor = async (id) => {
  const key = await keys()
  const s = initialField(id, profile, Date.now())
  s.faction = 3
  s.publicKey = key.publicKey
  return { s, send: (o) => issue(s, game, o, key), scan: (code) => receiveScan(s, game, code) }
}
test('organizer shop settles a bill and approves a repair without a persistent role', async () => {
  const host = await actor('O'),
    buyer = await actor('P')
  buyer.s.balance = 500
  const request = { kind: 'BILL', shop: 'T', item: 'Service', amount: 500 }
  await assert.rejects(host.send(request))
  const bill = await issue(host.s, game, request, admin)
  await host.scan(await buyer.send({ kind: 'PAY', to: 'O', amount: 500, bill }))
  assert.equal(host.s.till.total, 500)
  assert.equal(host.s.sales.length, 1)
  buyer.s.suit = { kind: 'JACK', dur: 50 }
  const repair = { kind: 'RPR', item: 'JACK', dur: 50, to: 'P', amount: 0, discount: 0 }
  await assert.rejects(host.send(repair))
  await buyer.scan(await issue(host.s, game, repair, admin))
  assert.equal(buyer.s.suit.dur, 100)
  assert.equal(host.s.trader, '')
  await assert.rejects(host.send(repair))
})
async function grant(p, item, team) {
  const code = await seal(
    {
      kind: 'ROLE',
      item,
      team,
      stamp: p.s.rolesAt + 1,
      to: p.s.id,
      key: p.s.publicKey,
      event: game.id,
      issuer: admin.publicKey,
      from: 'org',
      op: crypto.randomUUID()
    },
    admin.secret
  )
  await p.scan(code)
  return code
}
test('MSOP leadership enables merchant proof, but deputies and other factions need their own grant', async () => {
  const leader = await actor('L'),
    buyer = await actor('B'),
    deputy = await actor('D')
  const proof = await grant(leader, 'lead', 7)
  assert.equal(leader.s.trader, proof)
  const sale = { kind: 'SALE', shop: 'T', amount: 300, item: 'MED50', to: 'B' }
  buyer.s.hp = 35
  buyer.s.balance = 300
  await buyer.scan(await leader.send(sale))
  assert.equal(buyer.s.hp, 65)
  assert.equal(buyer.s.balance, 0)
  const target = { to: 'D', key: deputy.s.publicKey, team: 7 }
  await deputy.scan(await leader.send({ ...target, kind: 'JOIN' }))
  await deputy.scan(await leader.send({ ...target, kind: 'DEP', item: 'on' }))
  assert.ok(deputy.s.deputy)
  assert.equal(deputy.s.trader, '')
  await assert.rejects(deputy.send(sale))
  const shop = { kind: 'BILL', shop: 'T', item: 'Service', amount: 300 }
  const deputyTrade = await grant(deputy, 'trader')
  assert.equal(deputy.s.trader, '')
  await assert.rejects(deputy.send(shop))
  const appoint = async (item) => {
    const code = await leader.send({ ...target, kind: 'DEP', item })
    await deputy.scan(code)
  }
  await appoint('off')
  assert.equal(deputy.s.trader, deputyTrade)
  await deputy.send(shop)
  await appoint('on')
  assert.equal(deputy.s.trader, '')
  await assert.rejects(deputy.send(shop))
  await grant(deputy, 'plain')
  assert.equal(deputy.s.suspendedTrader, '')
  await assert.rejects(deputy.send(shop))
  const legacy = { ...empty, team: 7, call: 'L', session: 'S', field: { ...leader.s, trader: '' } }
  const restored = openProgress('TRADE', () => ({ getItem: () => JSON.stringify(legacy) }))
  assert.equal(restored.initial.field.trader, proof)
  await grant(leader, 'lead', 6)
  assert.equal(leader.s.trader, '')
  await assert.rejects(leader.send(sale))
  const explicit = await grant(leader, 'trader')
  await grant(leader, 'lead', 7)
  await grant(leader, 'lead', 6)
  assert.equal(leader.s.trader, explicit)
  await grant(leader, 'plain')
  assert.equal(leader.s.trader, '')
})
test('six distinct recent payees survive incoming payments, dead scans cannot credit PAY', async () => {
  const a = await actor('A'),
    b = await actor('B')
  a.s.balance = b.s.balance = 500
  for (const to of ['1', '2', '3', '4', '5', '6', '7', '4']) await a.send({ kind: 'PAY', to, amount: 1 })
  await a.scan(await b.send({ kind: 'PAY', to: 'A', amount: 2 }))
  assert.deepEqual(a.s.contacts, ['4', '7', '6', '5', '3', '2'])
  const pay = await b.send({ kind: 'PAY', to: 'A', amount: 3 })
  die(a.s, 'hit')
  await a.scan(pay)
  assert.equal(a.s.balance, 494)
  await receive(a.s, game, pay)
  assert.equal(a.s.balance, 497)
  a.s.rad = 40
  await a.scan(await printCard(game, admin, 'SCI', 'R-1'))
  assert.deepEqual([a.s.hp, a.s.rad, a.s.dead], [15, 0, ''])
})

test('a complete large cart settles offline and personal requests stay out of the shop till', async () => {
  const host = await actor('merchant'),
    buyer = await actor('buyer')
  buyer.s.balance = 5000
  const personal = await host.send({ kind: 'BILL', amount: 230, item: 'Оплата' })
  await grant(host, 'trader')
  await host.scan(await buyer.send({ kind: 'PAY', to: host.s.id, amount: 230, bill: personal }))
  assert.deepEqual([host.s.balance, host.s.till.total, host.s.sales.length], [230, 0, 0])
  const item = ['Звичайна аптечка', 'Армійська аптечка', 'Наукова аптечка', 'Антирад', 'Горілка', 'Доставка']
    .map((name) => name + ' × 1')
    .join(', ')
  assert.ok(item.length > 80)
  const request = { kind: 'BILL', shop: 'T', item, amount: 3300 }
  const bill = await host.send(request)
  await host.scan(await buyer.send({ kind: 'PAY', to: host.s.id, amount: 3300, bill }))
  assert.deepEqual([host.s.till.total, host.s.sales[0].item], [3300, item])
  assert.ok(buyer.s.ledger[0].label.includes(item))
  await assert.rejects(host.send({ ...request, item: item.repeat(20) }), /Розділіть/)
  assert.equal(host.s.bills.length, 2)
})
