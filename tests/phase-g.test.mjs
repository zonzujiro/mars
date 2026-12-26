import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance } from '../packages/game-domain/field.ts'
const fresh = () => initialField('test', { names: [] }, 0)
test('KPK 1.73 · unprotected dose, damage bands, glow and lethal center', () => {
  for (const [rad, hp] of [
    [19, 100],
    [20, 98],
    [35, 97],
    [45, 95],
    [55, 92],
    [65, 88],
    [75, 82],
    [85, 73],
    [95, 60]
  ]) {
    const s = Object.assign(fresh(), { rad })
    advance(s, 3, 60)
    assert.equal(Math.round(s.hp), hp)
  }
  const s = Object.assign(fresh(), { rad: 24, perks: ['glow'] })
  advance(s, 3, 60)
  assert.equal(s.hp, 100)
  s.rad = 25
  advance(s, 3, 60)
  assert.equal(Math.round(s.hp), 98)
  for (const zone of ['rad3', 'core']) {
    const player = Object.assign(fresh(), { zone })
    advance(player, 3, 60)
    assert.equal(+player.hp.toFixed(2), 93.82)
    advance(player, 3, 40)
    assert.ok(player.dead)
  }
})

import { printCard, cardItems } from '../packages/game-domain/cards.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'
import { keys } from '../packages/game-domain/operations.ts'
import { scan, playerId } from '../packages/game-domain/items.ts'
import { die } from '../packages/game-domain/field.ts'
import { eventTime, timedLine } from '../apps/pda/ui/eventTime.ts'

test('Organizer card · event binding, test scan, legacy identity, recovery and suit', async () => {
  const key = await keys(),
    other = await keys()
  const g = {
    id: 'T1',
    field: { authority: key.publicKey, training: false, stock: ['MED50:001'], armyKits: [] }
  }
  const s = fresh()
  s.hp = 25
  const before = structuredClone(s)
  const card = await printCard(g, key, 'MED50', '001')
  await assert.rejects(printCard(g, other, 'MED50', '001'))
  for (const raw of [
    await printCard(g, key, 'MED50', 'TEST-03'),
    await printCard({ ...g, id: 'T2' }, key, 'MED50', '001'),
    await printCard({ ...g, field: { authority: other.publicKey } }, other, 'MED50', '001'),
    card + '!'
  ]) {
    await receive(s, g, raw)
    assert.deepEqual(s, before)
  }
  assert.match(scan(s, 'MARS:T1:MED50:001', g), /підписана картка/)
  assert.deepEqual(s, before)
  await receive(s, g, card)
  assert.equal(s.hp, 55)
  assert.match(scan(s, 'MARS:T1:MED50:001', g), /уже використано/)
  await receive(s, g, card)
  assert.equal(s.hp, 55)
  await receive(s, g, await printCard(g, key, 'SUIT:SCI', '001'))
  assert.equal(s.suit.kind, 'SCI')
  die(s, 'Убито в бою')
  const kit = await printCard(g, key, 'MED75', 'KIT')
  await receive(s, g, kit)
  assert.equal(s.hp, 15)
  assert.equal(s.dead, '')
  die(s, 'Убито в бою')
  await receive(s, g, kit)
  assert.ok(s.dead)
  assert.equal(cardItems.length, 11)
})
test('Invitation rejects malformed and own IDs, payments retain display callsigns', async () => {
  const g = { id: 'T1', field: { training: true } },
    sender = fresh(),
    k = await keys()
  for (const to of ['bad id', sender.id])
    await assert.rejects(issue(sender, g, { kind: 'JOIN', to, team: 1 }, k), /ID/)
  assert.equal(playerId('MARS:ID:1:A').id, 'A')
  assert.equal(playerId('MARS:ID:1:A:' + k.publicKey + ':' + encodeURIComponent('Лис')).call, 'Лис')
  const receiver = fresh()
  receiver.id = 'other'
  sender.balance = 200
  const code = await issue(sender, g, { kind: 'PAY', amount: 100, to: 'other', call: 'Лис' }, k, 'Кіт')
  await receive(receiver, g, code)
  assert.equal(receiver.contactNames.test, 'Лис')
  assert.equal(sender.contactNames.other, 'Кіт')
  assert.equal(receiver.balance, 100)
  assert.equal(eventTime(50841), '14:07:21')
  assert.equal(timedLine('50841 с · Test'), '14:07:21 · Test')
})
