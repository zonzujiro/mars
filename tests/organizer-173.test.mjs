import test from 'node:test'
import assert from 'node:assert/strict'
import { keys } from '../packages/game-domain/operations.ts'
import {
  checkOrganizer,
  protectOrganizer,
  unlockOrganizer,
  organizerSlot
} from '../apps/pda/infrastructure/organizerKey.ts'

test('Organizer access is bound to both event and signing authority', async () => {
  const [a, b] = await Promise.all([keys(), keys()])
  const password = crypto.randomUUID()
  const record = await protectOrganizer('A', a, password)
  assert.ok(!record.includes(a.secret) && !record.includes(password))
  assert.notEqual(record, await protectOrganizer('A', a, password))
  assert.notEqual(organizerSlot('A', a.publicKey), organizerSlot('A', b.publicKey))
  assert.deepEqual(await unlockOrganizer('A', a.publicKey, record, password), a)
  await assert.rejects(checkOrganizer('A', a.publicKey, b))
  await assert.rejects(checkOrganizer('A', a.publicKey, { ...b, publicKey: a.publicKey }))
  await assert.rejects(unlockOrganizer('B', a.publicKey, record, password))
  await assert.rejects(unlockOrganizer('A', b.publicKey, record, password))
  await assert.rejects(unlockOrganizer('A', a.publicKey, record, 'wrong'))
  await assert.rejects(unlockOrganizer('A', a.publicKey, 'invalid', password))
})
