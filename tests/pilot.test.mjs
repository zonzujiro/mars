import { publisher } from './publisher.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

test('Pilot progression, sharing, package isolation and concurrent installs', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const pending = new Set(),
    failures = []
  page.on('request', (r) => pending.add(r))
  page.on('requestfinished', (r) => pending.delete(r))
  page.on('requestfailed', (r) => {
    pending.delete(r)
    failures.push([r.url(), r.failure()?.errorText])
  })
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push([r.url(), r.status()])
  })
  const field = page.frameLocator('iframe')
  const surface = { current: page }
  async function home() {
    surface.current = field
    await field.locator('article[data-page="Стан"]').waitFor()
  }
  const button = (name) => surface.current.getByRole('button', { name, exact: true }).click()
  const view = (name) => surface.current.locator('[data-view="' + name + '"]').waitFor()
  async function enter(code) {
    await surface.current.getByLabel('Код', { exact: true }).fill(code)
    await button('Ввести')
  }
  async function scan(code) {
    await button('Сканер')
    await enter(code)
  }
  const { key, pack } = publisher(t)
  await page.route('**/pack-key.json*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  const preview = async (name) => {
    if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + name + '.png' })
  }
  const { upload } = await checkTrainingProgress({
    page,
    server,
    view,
    t,
    errors,
    failures,
    pending,
    home,
    preview,
    button,
    field,
    scan,
    surface,
    enter
  })
  const { player } = await checkPackageProgress({
    upload,
    pack,
    view,
    button,
    page,
    enter,
    preview,
    home,
    scan,
    field,
    surface,
    browser,
    server,
    key
  })
  await checkRetirementAndConcurrentInstall({
    page,
    key,
    server,
    field,
    preview,
    player,
    view,
    surface,
    button,
    pack,
    errors
  })
})

test('publisher rejects incompatible manifests before signing', (t) => {
  const { pack } = publisher(t)
  pack()
  for (const patch of [
    { id: 'P1' },
    { steps: ['One'] },
    { title: 'x'.repeat(65536) },
    { audioCode: 'MAP' }
  ]) {
    assert.throws(() => pack(patch), /Пакет пошкоджено/)
  }
})

// Feed each real QR image into the other browser's scanner as a camera frame.
// The WebRTC connection and signed package installation use production code.
async function transferThroughCamera(browser, sender, url, key) {
  const receiver = await browser.newPage()
  receiver.setDefaultTimeout(15000)
  try {
    await receiver.route('**/pack-key.json*', (route) =>
      route.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
    )
    await receiver.goto(url, { waitUntil: 'commit' })

    async function pointCamera(page, image) {
      await page.evaluate(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = img.width
        const ctx = canvas.getContext('2d')
        navigator.mediaDevices.getUserMedia = async () => {
          const stream = canvas.captureStream(10)
          ctx.drawImage(img, 0, 0)
          return stream
        }
      }, image)
    }
    await sender.getByRole('button', { name: 'Передати', exact: true }).click()
    await pointCamera(receiver, await sender.locator('.transferCode').getAttribute('src'))
    await receiver.getByText('Отримати від гравця', { exact: true }).click()
    await pointCamera(sender, await receiver.locator('.transferCode').getAttribute('src'))
    await sender.getByRole('button', { name: 'Зчитати QR-відповідь' }).click()
    await sender.getByText(/Файл передано/).waitFor()
    await receiver.locator('[data-view=register]').waitFor()
    await receiver.getByRole('heading', { name: 'Demo', exact: true }).waitFor()
    await receiver.locator('.sectorTag', { hasText: 'T2' }).waitFor()
    assert.equal(await receiver.getByLabel('Позивний').inputValue(), '')
    await sender.getByText('До пакетів', { exact: true }).click()
  } finally {
    await sender.evaluate(() => {
      delete navigator.mediaDevices.getUserMedia
    })
    await receiver.close()
  }
}

test('legacy library keeps one current game and archives only opened items from completed games', async (t) => {
  const { key, pack } = publisher(t)
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: null } })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  await page.route('**/pack-key.json*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('[data-view=gate]').waitFor()
  await page.evaluate(
    async (files) => {
      const db = await new Promise((resolve) => {
        const r = indexedDB.open('mars.packages')
        r.onsuccess = () => resolve(r.result)
      })
      const tx = db.transaction('files', 'readwrite')
      const store = tx.objectStore('files')
      store.delete(['migrated'])
      for (const [id, bytes] of files) store.put(Uint8Array.from(bytes).buffer, id)
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onabort = reject
      })
      db.close()
      const run = { call: 'Old', team: 1, phase: 0, finished: false }
      localStorage.setItem('mars.active-game', 'NOW')
      localStorage.setItem('mars.pilot.p1', JSON.stringify({ ...run, brief: true, finished: true }))
      localStorage.setItem('mars.pilot.done', JSON.stringify({ ...run, receivedFirst: true, finished: true }))
      localStorage.setItem('mars.pilot.later', JSON.stringify(run))
    },
    ['NOW', 'DONE', 'LATER'].map((id) => [id, [...pack({ id, title: id }).buffer]])
  )
  await page.reload()
  await page.getByRole('heading', { name: 'NOW', exact: true }).waitFor()
  await page.getByText('Пакети ігор', { exact: true }).click()
  await page.getByText('Особистий архів', { exact: true }).click()
  await page.locator('.archiveItem').nth(1).waitFor()
  assert.deepEqual((await page.locator('.archiveItem').allTextContents()).sort(), ['Map', 'Вступ до гри'])
  assert.ok(await page.evaluate(() => localStorage.getItem('mars.pilot.later')))
  assert.equal(await page.evaluate(() => localStorage.getItem('mars.pilot.done')), null)
  assert.equal(await page.evaluate(() => localStorage.getItem('mars.pilot.p1')), null)
})

async function checkTrainingProgress({
  page,
  server,
  view,
  t,
  errors,
  failures,
  pending,
  home,
  preview,
  button,
  field,
  scan,
  surface,
  enter
}) {
  // Wait for the mounted controls below, independent of background asset loading.
  try {
    await page.goto(server.resolvedUrls.local[0], { waitUntil: 'commit' })
    await view('gate')
    assert.equal(await page.getByLabel('Позивний').count(), 0)
    await page.evaluate(() =>
      localStorage.setItem(
        'mars.pilot.p1',
        JSON.stringify({ call: 'Тест', phase: 0, team: 1, finished: false })
      )
    )
    await page.reload()
  } catch (error) {
    const body = await page
      .locator('body')
      .innerText({ timeout: 500 })
      .catch(() => '<unavailable>')
    t.diagnostic(
      JSON.stringify({
        errors,
        failures,
        pending: [...pending].map((r) => r.url()),
        body: body.slice(0, 400)
      })
    )
    throw error
  }

  await home()
  await preview('home')
  await button('Симуляція')
  await field.getByText('Роль у симуляції').waitFor()
  assert.equal(await field.locator('[data-do=flows]').count(), 0)
  await preview('sim')
  const clockControl = field.locator('article [data-do="run"]')
  const visibleClock = field.locator('article .simReadings small')
  const beforeStart = await visibleClock.textContent()
  await clockControl.click()
  assert.equal(await clockControl.textContent(), 'Пауза')
  await visibleClock.filter({ hasNotText: beforeStart }).waitFor()
  await clockControl.click()
  assert.equal(await clockControl.textContent(), 'Старт')
  await button('Радіація +5')
  await field
    .locator('article .simReadings')
    .getByText(/Радіація/)
    .waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mars.pilot.p1')).phase), 0)
  await button('До гри · P1')
  await home()
  await field.getByText('Привид · Тест').waitFor()
  await scan('MARS-P1-POST')
  await surface.current.getByRole('alert').waitFor()
  await preview('rejected')
  await button('Журнал')
  await surface.current.getByText('Поки немає знахідок.').waitFor()
  await preview('empty')
  await scan('MARS:DOC:1:P1:A')
  await view('radio')
  await surface.current.getByText(/Для завдання зчитайте/).waitFor()
  await preview('record')
  await scan('MARS-P1-POST')
  await surface.current.getByRole('alert').waitFor()
  await enter('MARS-P1-R07')
  await view('radio')
  await page.reload()
  await home()
  await scan('MARS-P1-POST')
  await view('post')
  await scan('MARS-P1-R07')
  await view('radio')
  await button('Журнал')
  await view('journal')
  assert.equal(await surface.current.locator('.scanLibrary .item').count(), 2)
  await preview('pilot-journal')
  await button('Завершити гру')
  await preview('finish')
  await button('Підтвердити завершення')
  surface.current = page
  await view('gate')
  await page.reload()
  await view('gate')
  await button('Особистий архів')
  await page.locator('.archiveItem').nth(1).waitFor()
  assert.equal(await page.locator('.archiveItem').count(), 2)
  await preview('pilot-archive')
  await button('Назад')
  const upload = (file) => page.locator('input[type=file]').setInputFiles(file)
  return { upload }
}
async function checkPackageProgress({
  upload,
  pack,
  view,
  button,
  page,
  enter,
  preview,
  home,
  scan,
  field,
  surface,
  browser,
  server,
  key
}) {
  await upload(pack({ id: 'WRONG' }))
  await view('register')
  await button('Пакети ігор')
  await button('Видалити пакет')
  await button('Підтвердити видалення')
  await view('gate')
  const file = pack({ answer: ' 123 ' })
  const url = 'https://organizer.example/demo.mars'
  await page.route(url, (route) =>
    route.fulfill({ body: file.buffer, headers: { 'Access-Control-Allow-Origin': '*' } })
  )
  await button('Сканувати QR організатора')
  await enter(url)
  await view('register')
  assert.equal(await page.getByLabel('Позивний').inputValue(), 'Тест')
  await page.getByLabel('Легенда').fill('Дослідник')
  await preview('registration')
  await button('Сканувати QR')
  await enter('MARS-T1-PASS-2')
  await home()
  const player = () =>
    page.evaluate(() => {
      const key = document.querySelector('iframe').dataset.storageKey
      return JSON.parse(localStorage.getItem(key)).p
    })
  const first = await player()
  assert.equal(first.bio, 'Дослідник')
  await scan('MARS-T1-MAP')
  await view('radio')
  await field.locator('.pilotChart img').evaluate((img) => img.decode())
  await preview('import-map')
  await scan('MARS-T1-REC')
  await button('Скласти донесення')
  await surface.current.getByPlaceholder('Ваша відповідь').fill('123')
  await preview('report')
  await button('No')
  await surface.current.getByRole('alert').waitFor()
  await button('Yes')
  await field.locator('#pilotPanel').getByText('Done').waitFor()
  await button('Журнал')
  await button('Завершити гру')
  await button('Підтвердити завершення')
  surface.current = page
  await view('gate')
  assert.equal(await page.evaluate(() => localStorage.getItem('mars.pilot.t1')), null)
  await button('Особистий архів')
  await page.context().setOffline(true)
  await page.getByText('Map', { exact: true }).click()
  await page.locator('.pilotChart img').evaluate((img) => img.decode())
  await preview('archive')
  await page.context().setOffline(false)
  await button('Назад')
  await button('Назад')
  const removed = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('mars.packages')
      r.onsuccess = () => resolve(r.result)
    })
    const result = await new Promise((resolve) => {
      const req = db.transaction('files').objectStore('files').get('T1')
      req.onsuccess = () => resolve(req.result === undefined)
    })
    db.close()
    return result
  })
  assert.ok(removed)
  await upload(pack({ id: 'T2' }))
  await view('register')
  assert.equal(await page.getByLabel('Легенда').inputValue(), 'Дослідник')
  await button('Сканувати QR')
  await enter('MARS-T2-PASS-3')
  await home()
  assert.equal((await player()).id, first.id)
  assert.equal((await player()).bio, 'Дослідник')
  await scan('MARS-T2-MAP')
  await view('radio')
  await scan('MARS-T2-REC')
  await button('Скласти донесення')
  assert.equal(await surface.current.getByPlaceholder('Ваша відповідь').inputValue(), '')
  await button('Модулі')
  await button('Пакети ігор')
  surface.current = page
  await transferThroughCamera(browser, page, server.resolvedUrls.local[0], key)
  assert.equal(await page.locator('input[type=file]').count(), 0)
  await button('Назад')
  await home()
  return { player }
}
async function checkRetirementAndConcurrentInstall({
  page,
  key,
  server,
  field,
  preview,
  player,
  view,
  surface,
  button,
  pack,
  errors
}) {
  const stale = await page.context().newPage()
  await stale.route('**/pack-key.json*', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await stale.goto(server.resolvedUrls.local[0])
  const staleField = stale.frameLocator('iframe')
  await staleField.locator('article[data-page="Стан"]').waitFor()
  await staleField.getByRole('button', { name: 'Сканер', exact: true }).click()
  await staleField.locator('.manualCode').waitFor()
  await page.bringToFront()
  const action = (cmd) =>
    field
      .locator('[data-do="' + cmd + '"]:visible')
      .first()
      .click()
  await action('go:Модулі')
  await action('go:Профіль')
  await action('end')
  await field.locator('.holdEnd').press('Space', { delay: 3250 })
  await field.locator('.legacy').waitFor()
  await field.locator('body.retiredPilot').waitFor()
  await preview('retired')
  await staleField.locator('body.retiredPilot').waitFor({ timeout: 6000 })
  assert.equal(await staleField.locator('.manualCode').count(), 0)
  assert.equal((await player()).ended, true)
  await stale.close()
  assert.equal(await field.getByRole('button', { name: 'Сканер', exact: true }).count(), 0)
  await page
    .locator('iframe')
    .evaluate((el) => el.dispatchEvent(new CustomEvent('pilot-route', { detail: 'scan' })))
  await view('journal')
  assert.equal(await surface.current.locator('.manualCode').count(), 0)
  assert.equal(await surface.current.locator('.startLibrary').count(), 0)
  await button('Завершити гру')
  await button('Підтвердити завершення')
  surface.current = page
  await view('gate')
  const other = await page.context().newPage()
  await other.route('**/pack-key.json*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await other.goto(server.resolvedUrls.local[0], { waitUntil: 'commit' })
  const tabs = [page, other]
  const files = tabs.map((_, i) => pack({ id: 'RACE', title: 'Race ' + i }))
  await other.locator('[data-view=gate]').waitFor()
  await Promise.all(tabs.map((tab, i) => tab.locator('input[type=file]').setInputFiles(files[i])))
  const outcomes = await Promise.all(
    tabs.map(async (tab) => {
      const result = tab.locator('[data-view=register], [role=alert]')
      await result.waitFor({ timeout: 5000 })
      return result.textContent()
    })
  )
  assert.deepEqual(errors, [])

  assert.equal(outcomes.filter((s) => s.includes('Активна гра')).length, 1)
  assert.equal(outcomes.filter((s) => s.includes('RACE') && s.includes('Race')).length, 1)
  const next = tabs[outcomes.findIndex((s) => s.includes('Race'))]
  assert.equal(await next.getByLabel('Позивний').inputValue(), '')
  assert.equal(await next.getByLabel('Легенда').inputValue(), '')
}
