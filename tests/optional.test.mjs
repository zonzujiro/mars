import test from 'node:test'
import assert from 'node:assert/strict'
import { outgoing } from '../domain/command.ts'
import { initialField } from '../domain/field.ts'
import { records } from '../domain/missions.ts'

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
