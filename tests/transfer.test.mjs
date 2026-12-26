import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeLink, parseLink } from '../packages/contracts/link.ts'
import { createAssembly } from '../apps/pda/infrastructure/assembly.ts'
import { connectTransfer } from '../apps/pda/infrastructure/peer.ts'

const nonce = 'a'.repeat(32)
const sdp = 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=candidate:test'
test('link direction, signaling data and transfer identity are checked before pairing', () => {
  const offer = encodeLink('offer', sdp, nonce)
  assert.equal(parseLink(offer, 'offer').sdp, sdp)
  assert.throws(() => parseLink(offer, 'answer'))
  assert.throws(() => parseLink(encodeLink('answer', sdp, nonce), 'answer', 'b'.repeat(32)))
  for (const kind of ['audio', 'video'])
    assert.throws(() => parseLink(encodeLink('offer', sdp + '\r\nm=' + kind + ' 9', nonce), 'offer'))
})
test('assembly enforces frame bounds and completes on the exact final byte', () => {
  for (const bad of [80, '79', '67108865', '-80', '1.5']) assert.throws(() => createAssembly()(bad))
  const append = createAssembly()
  assert.equal(append('80'), undefined)
  assert.throws(() => append('80'))
  assert.throws(() => append(new ArrayBuffer(0)))
  assert.throws(() => append(new ArrayBuffer(81)))
  assert.deepEqual(append(new ArrayBuffer(40)), { percent: 50, complete: undefined })
  const last = append(new ArrayBuffer(40))
  assert.equal(last.percent, 100)
  assert.equal(last.complete.length, 2)
  assert.throws(() => append(new ArrayBuffer(1)))
  const many = createAssembly()
  many('67108864')
  for (let i = 0; i < 4096; i++) many(new ArrayBuffer(1))
  assert.throws(() => many(new ArrayBuffer(1)))
})
test('a cancelled receiver ignores delayed answers and channel callbacks', async () => {
  let finish
  const messages = []
  const pc = {
    close() {
      messages.push('closed')
    },
    setRemoteDescription() {
      return new Promise((resolve) => {
        finish = resolve
      })
    }
  }
  const connection = connectTransfer(
    { code: (x) => messages.push(x), status: (x) => messages.push(x), receive: assert.fail },
    () => pc
  )
  const reading = connection.read(encodeLink('offer', sdp, nonce))
  const channel = {}
  pc.ondatachannel({ channel })
  connection.stop()
  connection.stop()
  finish()
  await reading
  channel.onmessage({ data: '80' })
  channel.onmessage({ data: new ArrayBuffer(80) })
  assert.deepEqual(messages, ['connecting', 'closed'])
})

test('stopping during ICE gathering detaches the callback and never publishes an offer', async () => {
  const pc = {
    createDataChannel: () => ({}),
    createOffer: async () => ({}),
    setLocalDescription: async () => {},
    close() {},
    iceGatheringState: 'gathering'
  }
  const updates = []
  const session = connectTransfer(
    {
      send: new ArrayBuffer(80),
      code: (value) => updates.push(value),
      status: (value) => updates.push(value)
    },
    () => pc
  )
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(typeof pc.onicegatheringstatechange, 'function')
  session.stop()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(pc.onicegatheringstatechange, null)
  assert.deepEqual(updates, [])
})
