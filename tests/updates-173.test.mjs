import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { compatibleUpdate } from '../apps/pda/packages/updates.ts'
import { publisher } from './publisher.js'

test('content updates pin gameplay, event, disclosure keys and release', () => {
  const field = {
    release: 1,
    authority: 'a',
    service: 'service',
    stock: ['A'],
    bounds: [30, 50, 31, 51],
    mapImage: 'data:image/png;base64,AA==',
    entries: [{ id: 'A', text: 'old', type: 'message' }],
    missions: [{ id: 'X', reward: 5 }]
  }
  const current = { id: 'T1', edition: 2, contentRevision: 1, field, mapCode: 'M' }
  const next = { ...current, contentRevision: 2 }
  assert.ok(
    compatibleUpdate(current, {
      ...next,
      field: {
        ...field,
        mapImage: 'data:image/png;base64,AQ==',
        audioImage: 'data:image/png;base64,Ag==',
        entries: [{ id: 'A', text: 'new', type: 'message', image: 'data:image/png;base64,Ag==' }]
      }
    })
  )
  for (const patch of [
    { id: 'T2' },
    { edition: 1 },
    { mapCode: 'N' },
    { contentRevision: 1 },
    { contentRevision: 0 },
    { contentRevision: undefined },
    { unrecognizedRule: true }
  ])
    assert.equal(compatibleUpdate(current, { ...next, ...patch }), false)
  for (const patch of [
    { authority: 'b' },
    { service: 'other' },
    { release: 2 },
    { stock: [] },
    { entries: [] },
    { missions: [{ id: 'X', reward: 6 }] },
    { mapImage: undefined }
  ])
    assert.equal(compatibleUpdate(current, { ...next, field: { ...field, ...patch } }), false)
})

test('connected URL refresh preserves registration, fails closed and cannot restore a discarded installation', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const { key, pack } = publisher(t)
  const base = { edition: 2, field: { version: 1, training: true, armyKits: [] } }
  const make = (n, edits) => pack({ ...base, title: 'Revision ' + n, contentRevision: n, ...edits })
  const initial = make(1),
    second = make(2),
    third = make(3)
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(8000)
  const url = 'https://organizer.example/demo.mars'
  let answer = initial,
    delayed
  const respond = (route, file) =>
    route.fulfill({ body: file.buffer, headers: { 'Access-Control-Allow-Origin': '*' } })
  await page.route(url, (route) => {
    assert.equal(route.request().headers().cookie, undefined)
    assert.equal(route.request().headers().referer, undefined)
    if (answer) return respond(route, answer)
    delayed = route
  })
  await page.route('**/pack-key.json*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await page.goto(server.resolvedUrls.local[0])
  const unsafeLinks = await page.evaluate(async () => {
    const { updateSource } = await import('/packages/download.ts')
    return [
      'https://organizer.example/demo.mars?token=private',
      'https://name:password@organizer.example/demo.mars',
      'https://organizer.example/demo.mars#key',
      'http://organizer.example/demo.mars'
    ].map((value) => !!updateSource(value))
  })
  assert.deepEqual(unsafeLinks, [false, false, false, false])
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await click('Сканувати QR організатора')
  await page.getByLabel('Код', { exact: true }).fill(url)
  await click('Ввести')
  const read = () =>
    page.evaluate(async () => {
      const { load } = await import('/packages/files.ts')
      const pkg = await load('T1')
      return [pkg.installation, pkg.info.contentRevision]
    })
  await page.getByText('Revision 1', { exact: true }).first().waitFor()
  const [installation] = await read()
  await page.getByLabel('Позивний').fill('Orbit')
  answer = second
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.getByText('Revision 2', { exact: true }).first().waitFor()
  assert.equal(await page.getByLabel('Позивний').inputValue(), 'Orbit')
  assert.deepEqual(await read(), [installation, 2])
  const check = () =>
    page.evaluate(async (id) => {
      const { refreshContent } = await import('/packages/lifecycle.ts')
      return (await refreshContent('T1', id, 2))?.info.contentRevision ?? null
    }, installation)
  for (answer of [second, initial, make(3, { mapCode: 'MOVED' }), make(3, { id: 'T2' })]) {
    assert.equal(await check(), null)
    assert.deepEqual(await read(), [installation, 2])
  }
  answer = { buffer: Buffer.from(third.buffer) }
  answer.buffer[0] ^= 1
  await assert.rejects(check())
  assert.deepEqual(await read(), [installation, 2])
  answer = null
  const pending = check()
  for (let i = 0; !delayed && i < 100; i++) await page.waitForTimeout(30)
  assert.ok(delayed)
  await click('Пакети ігор')
  await click('Видалити пакет')
  await click('Підтвердити видалення')
  await page.locator('input[type=file]').setInputFiles(initial)
  await page.getByText('Revision 1', { exact: true }).first().waitFor()
  await respond(delayed, third)
  assert.equal(await pending, null)
  const [fresh, rev] = await read()
  assert.notEqual(fresh, installation)
  assert.equal(rev, 1)
  assert.equal(
    await page.evaluate(async () => {
      const { library } = await import('/packages/files.ts')
      return library((s) => s.get(['updates']))
    }),
    undefined
  )

  await click('Пакети ігор')
  await click('Видалити пакет')
  await click('Підтвердити видалення')
  answer = initial
  await click('Сканувати QR організатора')
  await page.getByLabel('Код', { exact: true }).fill(url)
  await click('Ввести')
  await page.getByLabel('Позивний').fill('Orbit')
  await page.locator('[name=team]').selectOption('1')
  await click('Увійти в Зону')
  await page.frameLocator('iframe').locator('article:visible').waitFor()
  const player = () =>
    page.evaluate(() => {
      const r = JSON.parse(localStorage['mars.pilot.t1'])
      return [r.session, r.team, r.call, r.field.id]
    })
  const identity = await player()
  const [registered] = await read()
  answer = third
  await page.reload()
  await page.frameLocator('iframe').locator('article:visible').waitFor()
  await page.waitForFunction(async () => {
    const { library } = await import('/packages/files.ts')
    return (await library((s) => s.get(['updates']))).revision === 3
  })
  assert.deepEqual(await read(), [registered, 3])
  assert.deepEqual(await player(), identity)
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'refreshed.png' })
})
