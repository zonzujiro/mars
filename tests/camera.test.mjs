import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindCamera } from '../apps/pda/prototypes/v5/camera.js'

function setup() {
  const pending = [],
    stopped = []
  const video = { play: async () => {} }
  const capture = {}
  const controls = bindCamera({
    $: (q) => (q === 'video' ? video : capture),
    hidden: () => false,
    acquire: () =>
      new Promise((resolve) =>
        pending.push((id) => resolve({ id, getTracks: () => [{ stop: () => stopped.push(id) }] }))
      )
  })
  return { ...controls, pending, video, stopped }
}
test('closing a sheet while permission is pending releases the eventual stream', async () => {
  const { camera, stopCamera, pending, video, stopped } = setup()
  const opening = camera(true)
  stopCamera()
  pending[0]('late')
  await opening
  assert.deepEqual(stopped, ['late'])
  assert.equal(video.srcObject, undefined)
})
test('a late request cannot replace the newest stream and closing releases it once', async () => {
  const { camera, stopCamera, pending, video, stopped } = setup()
  const first = camera(true),
    second = camera(true)
  pending[1]('current')
  await second
  pending[0]('old')
  await first
  assert.equal(video.srcObject.id, 'current')
  assert.deepEqual(stopped, ['old'])
  stopCamera()
  stopCamera()
  assert.deepEqual(stopped, ['old', 'current'])
})

test('denied scanner access keeps manual input available', async () => {
  let sheet
  const capture = {}
  const { camera } = bindCamera({
    $: () => capture,
    presentSheet: (kind, html) => {
      sheet = html
    },
    acquire: async () => {
      throw Error('denied')
    }
  })
  await camera(false)
  assert.match(sheet, /data-do="manual"/)
  assert.match(capture.innerHTML, /Камера недоступна/)
})
