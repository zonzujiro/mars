import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'

test('field startup failure leaves the investigation playable and retry preserves progress', async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  t.after(() => server.close())
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    if (window !== window.top || localStorage.getItem('mars.pilot.p1')) return
    localStorage.setItem(
      'mars.pilot.p1',
      JSON.stringify({ version: 1, team: 1, session: 'probe', call: 'Test', phase: 1, finished: false })
    )
    localStorage.setItem('mars.simulation.P1.probe', '{}')
  })
  const bundle = '**/field/bundle/app.js'
  await page.route(bundle, (r) => r.abort())
  await page.goto(server.resolvedUrls.local[0])
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('Повторити запуск КПК').waitFor()
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'fallback.png' })
  await button('Модулі').click()
  await button('Пакети ігор').waitFor()
  await button('Журнал').click()
  await page.locator('[data-view=journal]').waitFor()
  await button('Сканер').click()
  await page.getByLabel('Код', { exact: true }).fill('MARS-P1-POST')
  await button('Ввести').click()
  await page.locator('[data-view=post]').waitFor()
  await page.unroute(bundle)
  await button('Повторити запуск КПК').click()
  const field = page.frameLocator('iframe')
  await field.locator('#pilotPanel [data-view=post]').waitFor()
  await field.locator('#storageWarning').waitFor()
  assert.equal(await page.evaluate(() => localStorage.getItem('mars.simulation.P1.probe')), '{}')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mars.pilot.p1')).phase), 2)
  await field.getByRole('button',{name:'Журнал',exact:true}).click()
  await field.getByText('Завершити гру',{exact:true}).click()
  await field.getByText('Підтвердити завершення',{exact:true}).click()
  await page.locator('[data-view=gate]').waitFor({timeout:6000})
  assert.deepEqual(errors, [])
})
