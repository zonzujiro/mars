import test from 'node:test'
import assert from 'node:assert/strict'
import { events } from '../services/event-server/events.mjs'
import { keys } from '../packages/game-domain/operations.ts'
import { initialField } from '../packages/game-domain/fieldState.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'
import { enroll, removeMember } from '../packages/game-domain/command.ts'
import { packet, applyReply } from '../apps/pda/infrastructure/eventSync.ts'

const memory = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
})

test('shared roster, addressed command delivery, offline order fan-out and stale deputy rejection', async (t) => {
  const authority = await keys()
  const game = {
    id: 'SYNC',
    field: { authority: authority.publicKey, service: 'http://localhost', release: 1 }
  }
  const service = events(':memory:')
  t.after(() => service.close())
  service.manage(game.id, 'create', { authority: authority.publicKey })
  async function player(id) {
    const pair = await keys(),
      s = initialField(id, {}, 0)
    const session = 'run-' + id
    s.faction = 5
    s.publicKey = pair.publicKey
    memory.set('mars.sign.' + id, JSON.stringify(pair))
    service.manage(game.id, 'enroll', { player: id, session, issuer: pair.publicKey })
    async function prepare() {
      s.revision++
      return packet(game, { field: s, call: id, team: s.faction, session })
    }
    async function sync(p = null) {
      p ??= await prepare()
      const reply = await service.sync(game.id, p.raw)
      await applyReply(s, game, p, reply)
      return reply
    }
    return {
      s,
      sync,
      prepare,
      member: { id, key: pair.publicKey, call: id },
      send: (o) => issue(s, game, { team: 5, ...o }, pair)
    }
  }
  const [leader, deputy, member, extra, bystander] = await Promise.all(['L', 'D', 'M', 'X', 'Z'].map(player))
  const grant = await issue(
    initialField('GM', {}, 0),
    game,
    { kind: 'ROLE', item: 'lead', team: 5, to: 'L', key: leader.s.publicKey },
    authority
  )
  await receive(leader.s, game, grant)
  for (const row of [deputy, member]) enroll(leader.s, row.member)
  const addressed = { to: 'D', key: deputy.s.publicKey }
  await leader.send({ ...addressed, kind: 'DEP', item: 'on' })
  const p = await leader.prepare()
  await service.sync(game.id, p.raw) // lost response
  enroll(leader.s, extra.member) // update while a retry is pending
  await leader.sync(p)
  assert.ok(leader.s.roster.find((m) => m.id === 'X').changed)
  await leader.sync()
  await deputy.sync()
  assert.ok(deputy.s.deputy)
  await deputy.sync()
  assert.deepEqual(deputy.s.roster.map((m) => m.id).sort(), ['D', 'M', 'X'])
  assert.equal((await bystander.sync()).roster, undefined)
  const order = await deputy.send({ kind: 'ORD', item: 'Б1', pos: [32, 24] })
  await receive(member.s, game, order)
  await member.sync() // QR before sender returns online
  await deputy.sync()
  await member.sync()
  await leader.sync()
  assert.equal(member.s.orders.length, 1)
  assert.equal(member.s.notes.length, 0)
  assert.equal(leader.s.orders[0].text, 'Б1')
  assert.equal((await bystander.sync()).inbox.length, 0)
  extra.s.dead = 'Убито в бою'
  await extra.sync()
  assert.equal(extra.s.orders.length, 0)
  extra.s.dead = ''
  await extra.sync()
  assert.equal(extra.s.pins.length, 1)
  await extra.sync()
  assert.equal(extra.s.pins.length, 1)
  removeMember(deputy.s, 'X', true)
  await deputy.sync()
  await leader.sync()
  assert.equal(
    leader.s.roster.some((m) => m.id === 'X'),
    false
  )
  assert.equal(extra.s.faction, 5)
  // An accepted order remains claimable after its author loses authority.
  for (let i = 0; i < 20; i++) await deputy.send({ kind: 'ORD', item: 'Before revocation ' + i })
  await deputy.sync()
  await leader.send({ ...addressed, kind: 'KICK' })
  await leader.sync()
  await deputy.send({ kind: 'ORD', item: 'Revoked' })
  const response = await deputy.sync()
  assert.equal(response.roster, undefined)
  assert.ok(response.issues.includes('identity'))
  assert.equal(deputy.s.faction, 3)
  assert.equal(deputy.s.outbox.length, 0)
  member.s.dead = 'Убито в бою'
  await leader.send({ kind: 'ORD', item: 'Twenty first' })
  await issue(leader.s, game, { kind: 'REV', to: 'M', key: member.s.publicKey }, authority)
  await leader.sync()
  await member.sync()
  assert.equal(member.s.dead, '')
  assert.deepEqual((await member.sync()).issues, [])
  assert.deepEqual((await member.sync()).issues, [])
  assert.equal(member.s.orders.length, 22)
  assert.equal(member.s.claims.length, 0)
})
