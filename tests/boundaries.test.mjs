import assert from 'node:assert/strict'
import { test } from 'node:test'
import { syncReply } from '../apps/pda/infrastructure/eventSync.ts'
import { simulation } from '../packages/contracts/input.ts'
import { openProgress } from '../apps/pda/infrastructure/progress.ts'
import { encodeLink, parseLink } from '../packages/contracts/link.ts'
import { keys, seal, verify } from '../packages/game-domain/operations.ts'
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

import { confirmFinal } from '../apps/pda/infrastructure/eventSync.ts'
import { validContent } from '../packages/contracts/content.ts'
import { initialField, validField } from '../packages/game-domain/field.ts'
test('pending final survives malformed, mismatched and retry replies until acknowledged', async () => {
  const signer = await keys()
  const raw = await seal(
    {
      event: 'T',
      from: 'player',
      issuer: signer.publicKey,
      kind: 'SYNC',
      op: 'result',
      data: { final: true, revision: 7 },
      sent: ['pending'],
      claims: [],
      reject: []
    },
    signer.secret
  )
  const ack = { ...reply, revision: 7, final: true, retry: [] }
  await assert.rejects(
    confirmFinal(raw, 'T', async () => ({ final: true, retry: [] })),
    /Invalid event reply/
  )
  for (const delta of [{ revision: 6 }, { retry: [0] }, { final: false }])
    assert.equal(await confirmFinal(raw, 'T', async () => ({ ...ack, ...delta })), false)
  assert.equal(await confirmFinal(raw, 'T', async () => ack), true)
})
test('invalid optional fields do not propagate to maps, archives or profiles', () => {
  for (const content of [
    { markers: false },
    { bounds: false },
    { release: 'wrong' },
    { entries: [{ type: 'audio', audio: ['data:audio/mpeg;base64,YQ=='], id: 'A', title: 'a', text: 'a' }] }
  ])
    assert.equal(validContent(content), false)
  const profile = { avatar: 'free', spec: '', photo: '', origin: '', names: [] }
  assert.equal(validField(initialField('a', profile, 0)), true)
  assert.equal(validField(initialField('a', { ...profile, weapon: 5 }, 0)), false)
})

test('save validation protects order, contact and payment consumers', () => {
  const state = initialField('test', { avatar: 'free', spec: '', origin: '', photo: '', names: [] }, 0)
  const order = { id: 'order', team: 1, text: 'test', by: 'me', at: 5 }
  for (const delta of [
    { sentOrders: [{ ...order, code: 123 }] },
    { orders: [{ ...order, pos: false }] },
    { orders: [{ ...order, team: 0 }] },
    { contactNames: null },
    { bills: [{ op: '1', amount: 5, code: 'code', item: 'a', payerCall: 4 }] }
  ])
    assert.equal(validField({ ...state, ...delta }), false)
})

test('audio accepted for an archive can be decoded', () => {
  const valid = (body) =>
    validContent({
      entries: [{ type: 'audio', audio: 'data:audio/mpeg;base64,' + body, id: 'A', title: 'a', text: 'a' }]
    })
  assert.equal(valid('YQ=='), true)
  assert.equal(valid('Y'), false)
  assert.equal(valid('YQ======'), false)
})
