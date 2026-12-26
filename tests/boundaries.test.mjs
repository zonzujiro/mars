import assert from 'node:assert/strict'
import { test } from 'node:test'
import { syncReply } from '../infrastructure/eventSync.ts'
import { simulation } from '../contracts/input.ts'
import { openProgress } from '../infrastructure/progress.ts'
import { encodeLink, parseLink } from '../contracts/link.ts'
import { keys, seal, verify } from '../domain/operations.ts'
const reply = {
  ranking: { total: 0, own: null, top: [] },
  status: [],
  issues: [],
  retry: [0],
  inbox: [],
  revision: 1,
  final: false
}
test('untrusted service responses fail before acknowledgement', () => {
  assert.deepEqual(syncReply(JSON.parse(JSON.stringify(reply)), 1), reply)
  for (const delta of [
    { retry: [-1] },
    { retry: [1] },
    { retry: [0.5] },
    { issues: [1] },
    { inbox: [null] },
    { status: [{}] },
    { ranking: {} },
    { final: 'false' },
    { roster: { team: 1, rows: [{}] } }
  ])
    assert.throws(() => syncReply({ ...reply, ...delta }, 1), /Invalid event reply/)
})
test('legacy saves remain readable, incompatible versions remain untouched', () => {
  const legacy = { team: 1, call: 'test', phase: 0, finished: false }
  const open = (value) => openProgress('T', () => ({ getItem: () => JSON.stringify(value) }))
  assert.equal(open(legacy).initial.call, 'test')
  for (const value of [
    null,
    [],
    { ...legacy, version: 2 },
    { ...legacy, field: {} },
    { ...legacy, team: '1' }
  ]) {
    const state = open(value)
    assert.equal(state.unavailable, true)
    assert.equal(state.persist(legacy), false)
  }
  assert.throws(() => simulation('{"p":5}'))
  assert.throws(() => simulation('{"archive":{}}'))
})
test('malformed link and operation fields cannot pass as valid messages', async () => {
  const nonce = 'A'.repeat(32),
    sdp = 'm=application test'
  assert.deepEqual(parseLink(encodeLink('offer', sdp, nonce), 'offer'), { type: 'offer', sdp, nonce })
  assert.throws(() => parseLink(encodeLink('offer', sdp, [nonce]), 'offer'))
  const signer = await keys()
  const body = { kind: 'PAY', op: 'test', from: 'a', event: 'T', issuer: signer.publicKey }
  for (const field of [{ amount: '5' }, { marks: [[]] }, { pos: [null] }, { call: 2 }]) {
    assert.equal(await verify(await seal({ ...body, ...field }, signer.secret), 'T'), null)
  }
})
