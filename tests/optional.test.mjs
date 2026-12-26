import test from 'node:test'
import assert from 'node:assert/strict'
import { outgoing } from '../packages/game-domain/command.ts'
import { initialField } from '../packages/game-domain/field.ts'
import { records } from '../packages/game-domain/missions.ts'

test('orders omit missing positions and retain zero coordinates through storage', () => {
  const s = initialField('a', {}, 0)
  const order = { kind: 'ORD', op: 'first', team: 1, item: 'training' }
  outgoing(s, order, 'test', '')
  assert.equal(Object.hasOwn(s.sentOrders[0], 'pos'), false)
  outgoing(s, { ...order, op: 'second', pos: [0, 0] }, 'test', '')
  const [located, plain] = JSON.parse(JSON.stringify(s.sentOrders))
  assert.deepEqual(located.pos, [0, 0])
  assert.equal(Object.hasOwn(plain, 'pos'), false)
  assert.equal(s.pins.length, 1)
})
test('audio record omits missing image but preserves an explicit value', () => {
  const radio = (field) => records({ field }).find((x) => x.id === '@radio')
  assert.equal(Object.hasOwn(radio({}), 'image'), false)
  assert.equal(radio({ audioImage: 'synthetic' }).image, 'synthetic')
})

test('only local installation metadata identifies a game', async () => {
  const { build } = await import('vite')
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, lib: { entry: 'apps/pda/packages/files.ts', formats: ['es'] } }
  })
  const code = (Array.isArray(result) ? result[0] : result).output[0].code
  const { media, releaseMedia } = await import(
    'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
  )
  const pack = { info: { installation: 'foreign' }, bytes: new ArrayBuffer(4), mapStart: 0, audioStart: 1 }
  const legacy = media(pack),
    current = media({ ...pack, installation: 'local' })
  try {
    assert.equal(Object.hasOwn(legacy, 'installation'), false)
    assert.equal(current.installation, 'local')
    assert.equal(pack.info.installation, 'foreign')
  } finally {
    releaseMedia(legacy)
    releaseMedia(current)
  }
})
