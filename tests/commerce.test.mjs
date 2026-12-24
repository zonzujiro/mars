import { content } from './content.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { publisher } from './publisher.js'

test('two offline PDAs, signed role, transfer, quest, pins', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())

  const { key, pack } = publisher(t)
  const file = pack({
    edition: 2,
    field: { ...content, version: 1, training: true, armyKits: ['KIT-01'], stock: ['SUIT:SCI-A', 'MED50:A'] }
  })

  const url = server.resolvedUrls.local[0]
  async function player(name) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => console.log(e.message))
    await p.route('**/pack-key.json*', (r) =>
      r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
    )
    await p.goto(url)
    await p.locator('input[type=file]').setInputFiles(file)
    await p.getByLabel('Позивний').fill(name)
    await p.locator('[name=team]').selectOption('1')
    await p.getByRole('button', { name: 'Увійти в Зону' }).click()
    const f = p.frameLocator('iframe')
    const state = () => p.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']).field)
    const hit = (n) => f.getByRole('button', { name: n, exact: true }).click()
    const wallet = async () => {
      await hit('Модулі')
      await f.locator('article [data-do="go:Гаманець"]').click()
      await f.locator('[data-view=wallet]').waitFor()
    }
    const enter = async (code) => {
      await f.getByLabel('Код', { exact: true }).fill(code)
      await hit('Ввести')
    }
    const scan = async (code) => {
      await f.locator('nav [data-do="go:Сканер"]').click()
      await enter(code)
    }
    const shot = async (n) => {
      if (process.env.PREVIEW)
        await p.screenshot({ animations: 'disabled', path: process.env.PREVIEW + n + '.png' })
    }
    await f.locator('article:visible').waitFor()
    return { p, f, state, hit, wallet, enter, scan, shot }
  }
  const a = await player('Альфа'),
    b = await player('Бета')
  await a.wallet()
  await a.f.locator('#pilotPanel').getByText('Мій ID', { exact: true }).click()
  await a.hit('Показати ID')
  await a.f.locator('[data-view=wallet] img:visible').first().waitFor()
  const id = await a.state()
  await b.hit('Модулі')
  await b.shot('normalModules')
  await b.p.setViewportSize({ width: 320, height: 568 })
  await b.shot('compactModules')
  const equipment = b.f.locator('.fieldApps [data-do="go:Спорядження"]')
  assert.ok(await equipment.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await b.p.setViewportSize({ width: 390, height: 844 })
  assert.equal(await b.f.locator('#pilotStrip').count(), 0)
  assert.equal(await b.f.locator('.fieldApps button').count(), 8)
  await b.f.locator('[data-do="pilot:ranking"]').click()
  await b.f.getByText(/Особистий результат/).waitFor()
  await b.shot('ranking')
  await b.hit('Модулі')
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('article [data-do="tactical"]').click()
  await b.hit('Модулі')
  await b.shot('tacticalModules')
  assert.equal(await b.f.locator('.fieldApps button').count(), 9)
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('article [data-do="tactical"]').click()
  await b.hit('Модулі')
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('[data-do="pilot:organizer"]').click()
  await b.hit('Сканувати ID')
  await b.enter('MARS:ID:1:' + id.id + ':' + id.publicKey)
  await b.hit('Торговець')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  await a.scan((await b.state()).lastCode)
  await a.f.locator('#pilotPanel').getByText('Роль оновлено').waitFor()
  await a.hit('Модулі')
  await a.f.locator('[data-do="pilot:merchant"]').click()
  await a.f.getByLabel('Сума, ₴').fill('500')
  await a.hit('Нарахувати · 500 ₴')
  await a.wallet()
  await a.f.locator('#pilotPanel h2').filter({ hasText: '500 ₴' }).first().waitFor()
  await a.f.getByLabel('Сума, ₴').fill('300')
  await a.hit('Переказати')
  await a.shot('payment')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844]
  ]) {
    await a.p.setViewportSize({ width, height })
    const button = a.f.getByRole('button', { name: 'Скасувати', exact: true })
    await button.scrollIntoViewIfNeeded()
    await a.shot('payment-' + width)
    assert.ok((await button.boundingBox()).height >= 44)
  }
  await a.hit('Скасувати')
  assert.equal((await a.state()).balance, 500)
  await a.hit('Переказати')
  await a.hit('Списати й показати QR')
  await a.f.locator('#pilotPanel img:visible').first().waitFor()
  const pay = (await a.state()).lastCode
  await b.scan(pay)
  await b.f.locator('#pilotPanel').getByText('Зараховано 300 ₴').waitFor()
  await b.p.reload()
  await b.scan(pay)
  await b.f
    .locator('#pilotPanel')
    .getByText(/вже використаний/)
    .waitFor()
  assert.equal((await b.state()).balance, 300)
  await b.enter('MARS:T1:QST:Q1')
  await b.f
    .locator('#pilotPanel')
    .getByText(/Нове завдання/)
    .waitFor()
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Завдання фракції"]').click()
  await b.f
    .locator('#pilotPanel')
    .getByText(/Посилка/)
    .first()
    .waitFor()
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Досягнення"]').click()
  await b.hit('Підсумки QR')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  await b.shot('summary')
  await b.hit('Закрити QR')
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Журнал"]').click()
  await b.f.getByText('Польовий архів').waitFor()
  assert.equal(
    await b.f
      .locator('#pilotPanel')
      .getByText(/Посилка|Сервер гри|Досягнення/)
      .count(),
    0
  )
  await b.hit('Мапа')
  await b.f.locator('article [data-do=layers]').click()
  await b.f.locator('dialog [data-do=newPin]').click()
  await b.hit('Сховок')
  await b.f.locator('.land').getByText('Сховок').waitFor()
  await b.shot('pins')
  assert.equal((await b.state()).steps.Q1, 0)
})
