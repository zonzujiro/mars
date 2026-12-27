import { test } from 'node:test'
import assert from 'node:assert/strict'
import { events, http, standings } from '../services/event-server/events.mjs'
import { keys } from '../packages/game-domain/operations.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'
import { initialField, defaultThresholds } from '../packages/game-domain/fieldState.ts'
import { applyReply, packet, sendPacket, syncReply } from '../apps/pda/infrastructure/eventSync.ts'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const memory = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) }
})
test('15 event isolation, config, signed sync, both delivery orders, outages, final and disputed claims', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'mars-'))
  const path = join(dir, 'local.sqlite')
  let service = events(path)
  const host = http(service, 'http://localhost')
  host.listen(0, '127.0.0.1')
  await once(host, 'listening')
  t.after(() => {
    host.close()
    service.close()
    rmSync(dir, { recursive: true })
  })
  const admin = await keys()
  const g = {
    id: 'A',
    field: { authority: admin.publicKey, service: 'http://127.0.0.1:' + host.address().port, release: 1 }
  }
  for (const event of ['A', 'B']) service.manage(event, 'create', { authority: admin.publicKey })
  const config = {
    version: 2,
    release: 1,
    clock: 'local',
    thresholds: defaultThresholds,
    schedule: [{ minute: 700, seconds: 120 }]
  }
  service.manage('A', 'publish', config)
  assert.deepEqual(service.manage('A', 'publish', config), config)
  assert.throws(() => service.manage('A', 'publish', { ...config, version: 1 }))
  async function player(id) {
    const pair = await keys(),
      session = 'run-' + id,
      field = initialField(id, {}, 0)
    field.publicKey = pair.publicKey
    memory.set('mars.sign.' + id, JSON.stringify(pair))
    const record = { player: id, session, issuer: pair.publicKey }
    service.manage('A', 'enroll', record)
    assert.throws(() => service.manage('A', 'enroll', record))
    return { pair, field, session, call: id, team: 3, record }
  }
  const a = await player('a'),
    b = await player('b'),
    c = await player('c')
  const send = async (r, final = false) => {
    r.field.revision++
    const p = await packet(g, r, final)
    const response = syncReply(await sendPacket(p), p.sent.length + p.claims.length + p.reject.length)
    assert.equal(response.issues.length, 0, JSON.stringify(response.issues))
    await applyReply(r.field, g, p, response)
    return response
  }
  const pay = async (to) => issue(a.field, g, { kind: 'PAY', amount: 10, to }, a.pair)
  a.field.balance = 100
  const first = await pay('b')
  const stale = await packet(g, a)
  await assert.rejects(service.sync('B', stale.raw))
  await sendPacket(stale)
  await send(a)
  await send(b)
  assert.equal(b.field.balance, 10)
  assert.equal(b.field.configVersion, 2)
  await receive(b.field, g, first)
  const lost = await packet(g, b)
  await sendPacket(lost)
  await sendPacket(lost)
  await send(b)
  assert.equal(b.field.balance, 10)
  const next = await pay('b')
  await receive(b.field, g, next)
  await send(a)
  await send(b)
  await send(b)
  assert.equal(b.field.balance, 20)
  const heal = await issue(a.field, g, { kind: 'HEAL', to: 'b', key: b.field.publicKey }, admin)
  b.field.hp = 10
  await send(a)
  await send(b)
  await receive(b.field, g, heal)
  assert.equal(b.field.hp, 100)
  b.field.dead = 'x'
  await pay('b')
  await send(a)
  await send(b)
  await send(b)
  assert.equal(b.field.balance, 30)
  assert.equal(service.manage('A', 'results').ops.at(-1).status, 'applied')
  await issue(a.field, g, { kind: 'HEAL', to: 'b', key: b.field.publicKey }, admin)
  await send(a)
  await send(b)
  await send(b)
  assert.equal(b.field.dead, 'x')
  assert.equal(service.manage('A', 'results').ops.at(-1).status, 'rejected')
  b.field.dead = ''
  const open = await pay()
  for (const r of [b, c]) await receive(r.field, g, open)
  await send(a)
  await send(b)
  c.field.balance = 300
  for (let i = 0; i < 26; i++) await issue(c.field, g, { kind: 'PAY', amount: 1, to: 'a' }, c.pair)
  const batch = await packet(g, c)
  const dispute = await sendPacket(batch)
  await applyReply(c.field, g, batch, dispute)
  assert.equal(c.field.claims.length, 0)
  assert.equal(c.field.outbox.length, 1)
  await send(c)
  assert.equal(c.field.outbox.length, 0)
  assert.ok(dispute.issues.includes('disputed'))
  // An old receipt must still receive a late status after the recent ledger rolls over.
  a.field.balance = 500
  const delayed = await pay()
  for (let i = 0; i < 26; i++) await pay()
  await send(a)
  await send(a)
  assert.equal(a.field.pendingPayments.find((row) => row.code === open).status, 'Спірна операція')
  await receive(b.field, g, delayed)
  await send(b)
  await send(a)
  assert.equal(a.field.pendingPayments.find((row) => row.code === delayed).status, 'Застосовано')
  a.field.alive = 7200
  const final = await send(a, true)
  assert.ok(final.final)
  await issue(b.field, g, { kind: 'PAY', amount: 1, to: 'a' }, b.pair)
  assert.equal((await send(b)).status.at(-1).status, 'closed')
  await sendPacket(stale)
  assert.equal(service.manage('A', 'results').players[0].data.alive, 7200)
  assert.equal(service.manage('B', 'results').players.length, 0)
  service.manage('A', 'disable', b.record)
  await assert.rejects(send(b))
  const replacement = { player: 'b', session: 'replacement', issuer: (await keys()).publicKey }
  service.manage('A', 'replace', replacement)
  await assert.rejects(send(b))
  const contested = service.manage('A', 'results').ops.find((o) => o.status === 'disputed')
  service.manage('A', 'review', { id: contested.id, note: 'Synthetic test' })
  assert.equal(
    service.manage('A', 'results').ops.find((o) => o.id === contested.id).review.note,
    'Synthetic test'
  )
  host.close()
  await once(host, 'close')
  await assert.rejects(sendPacket(stale))
  service.close()
  service = events(path)
  assert.ok(service.manage('A', 'results').ops.some((op) => op.status === 'disputed'))
})
test('15 top twenty and personal row outside it', () => {
  const rows = Array.from({ length: 24 }, (_, i) => ({
    player: String(i),
    data: { call: String(i), alive: 0, quests: i, survived: 0, ach: 0, notes: 0, deaths: 0, stormDeaths: 0 }
  }))
  const rank = standings(rows, '0')
  assert.equal(rank.top.length, 20)
  assert.equal(rank.total, 24)
  assert.equal(rank.own.rank, 24)
  assert.equal(standings(rows, 'nobody').own, null)
  rows[0].data.quests = 23
  assert.equal(standings(rows, '0').own.rank, 1)
})
