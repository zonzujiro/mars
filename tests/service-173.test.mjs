import test from 'node:test'
import assert from 'node:assert/strict'
import { events } from '../services/event-server/events.mjs'
import { keys, seal } from '../packages/game-domain/operations.ts'
import { initialField } from '../packages/game-domain/fieldState.ts'
import { publishMap, signMap } from '../packages/game-domain/mapRevision.ts'
import { applyReply, packet } from '../apps/pda/infrastructure/eventSync.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'

const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (id) => storage.get(id) } })
async function setup(t) {
  const admin = await keys()
  const g = { id: 'TEST', field: { authority: admin.publicKey, release: 3, service: 'http://localhost' } }
  const db = events(':memory:')
  t.after(() => db.close())
  db.manage(g.id, 'create', { authority: admin.publicKey, release: 3 })
  async function join(player) {
    const key = await keys()
    const session = 's-' + player
    db.manage(g.id, 'enroll', { player, session, issuer: key.publicKey })
    storage.set('mars.sign.' + player, JSON.stringify(key))
    const field = initialField(player, {}, 0)
    field.publicKey = key.publicKey
    return { field, session, team: 3, call: 'private-' + player, key }
  }
  const sender = await join('sender')
  const player = await join('player')
  const sync = async (r) => {
    r.field.revision++
    const p = await packet(g, r)
    return { p, reply: await db.sync(g.id, p.raw) }
  }
  return { g, admin, db, sender, player, sync }
}

test('1.73 signed map sync handles large layers, version isolation, retries and drafts', async (t) => {
  const { g, admin, db, sender, player, sync } = await setup(t)
  const s = sender.field
  s.mapDraft = Array.from({ length: 100 }, (_, x) => ({
    x,
    y: 1,
    w: 2,
    h: 3,
    angle: 45,
    name: 'Будівля ' + x
  }))
  await assert.rejects(publishMap(s, g, admin), /QR/)
  const { code, stamp } = await signMap(s, g, admin, true)
  const ack = await db.publish(g.id, code)
  assert.equal(ack.stamp, stamp)
  assert.deepEqual(await db.publish(g.id, code), ack)
  const map = {
    kind: 'MAP',
    event: g.id,
    release: 3,
    from: 'organizer',
    stamp: stamp + 1,
    op: 'a',
    item: '[]'
  }
  for (const [key, change] of [
    [admin, { release: 4 }],
    [sender.key, {}],
    [admin, { stamp }],
    [admin, { item: '[[110,1,1,1,1,"X"]]' }]
  ]) {
    const raw = await seal({ ...map, issuer: key.publicKey, ...change }, key.secret)
    await assert.rejects(db.publish(g.id, raw))
  }
  const { p, reply } = await sync(player)
  assert.equal(reply.map, code)
  player.field.mapDraft = []
  await applyReply(player.field, g, p, { ...reply, map: code + 'x' })
  assert.equal(player.field.mapVersion, 0)
  await applyReply(player.field, g, p, reply)
  assert.deepEqual(player.field.mapObjects, s.mapDraft)
  assert.deepEqual(player.field.mapDraft, [])
  assert.equal((await sync(player)).reply.map, undefined)
})

test('1.73 ten pending organizer commands per player for twelve hours, independent of PAY', async (t) => {
  const { g, db, sender, player, admin, sync } = await setup(t)
  const now = Date.now()
  t.mock.timers.enable({ apis: ['Date'], now })
  const commands = []
  for (let i = 0; i < 11; i++)
    commands.push(
      await issue(sender.field, g, { kind: 'HEAL', to: 'player', key: player.key.publicKey }, admin)
    )
  sender.field.balance = 20
  const pay = await issue(sender.field, g, { kind: 'PAY', amount: 5, to: 'player' }, sender.key)
  await sync(sender)
  assert.deepEqual((await sync(player)).reply.inbox, [...commands.slice(1), pay])
  t.mock.timers.tick(12 * 3600000)
  assert.deepEqual((await sync(player)).reply.inbox, [pay])
  assert.equal(db.manage(g.id, 'results').ops.filter((op) => op.status === 'expired').length, 10)
})

test('1.73 organizer commerce uses the event key for QR claims, never for personal PAY', async (t) => {
  const { g, admin, db, sender, player, sync } = await setup(t)
  g.field.missions = [{ id: 'test', shop: 'T1', steps: ['a'], reward: 50, title: 'Example' }]
  Object.assign(player.field, { balance: 500, suit: { kind: 'SCI', dur: 99 }, steps: { test: 0 } })
  for (const operation of [
    { kind: 'SALE', item: 'MED50', amount: 300 },
    { kind: 'RPR', item: 'SCI', dur: 99, discount: 0, amount: 98 },
    { kind: 'QRWD', item: 'test' }
  ]) {
    const code = await issue(sender.field, g, { ...operation, shop: 'T', to: player.field.id }, admin)
    await receive(player.field, g, code)
    assert.ok(player.field.claims.includes(code))
  }
  const { p, reply } = await sync(player)
  assert.deepEqual(reply.retry, [])
  await applyReply(player.field, g, p, reply)
  assert.equal(player.field.claims.length, 0)
  assert.deepEqual(
    db.manage(g.id, 'results').ops.map((o) => o.status),
    ['applied', 'applied', 'applied']
  )
  player.field.claims.push(
    await seal(
      {
        kind: 'PAY',
        event: g.id,
        issuer: admin.publicKey,
        from: sender.field.id,
        op: 'bad',
        amount: 1,
        to: player.field.id
      },
      admin.secret
    )
  )
  assert.deepEqual((await sync(player)).reply.issues, ['identity'])
})

test('1.73 event database retains synchronized player results', async (t) => {
  const { g, db, player, sync } = await setup(t)
  Object.assign(player.field, { suit: { kind: 'SCI', dur: 90 }, alive: 3600, balance: 345 })
  await sync(player)
  const record = db.manage(g.id, 'results')
  const { alive, deaths, balance, ach, quests, suit } = record.players.find((p) => p.player === 'player').data
  assert.deepEqual([alive, deaths, balance, ach, quests, suit], [3600, 0, 345, 0, 0, 'SCI'])
  player.field.balance = 275
  await sync(player)
  assert.deepEqual(
    db
      .manage(g.id, 'results')
      .players.filter((p) => p.player === 'player')
      .map((p) => p.data.balance),
    [275]
  )
})

test('organizer lookup is signed, fresh, event-bound and restricted to one active enrollee', async (t) => {
  const { g, db, admin, player, sync } = await setup(t)
  await sync(player)
  const request = {
    kind: 'LOOKUP',
    event: g.id,
    op: crypto.randomUUID(),
    from: 'host',
    issuer: admin.publicKey,
    to: 'player',
    release: 3,
    stamp: Date.now()
  }
  const lookup = async (changes, signer = admin) =>
    db.lookup(g.id, await seal({ ...request, issuer: signer.publicKey, ...changes }, signer.secret))
  assert.deepEqual(await lookup({}), {
    id: 'player',
    key: player.key.publicKey,
    call: player.call,
    op: request.op
  })
  await assert.rejects(lookup({}, player.key))
  for (const changes of [
    { event: 'OTHER' },
    { stamp: Date.now() - 121000 },
    { release: 2 },
    { to: 'missing' }
  ])
    await assert.rejects(lookup(changes))
  db.manage(g.id, 'disable', { player: 'player' })
  await assert.rejects(lookup({}))
})
