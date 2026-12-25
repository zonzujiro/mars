import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { publisher } from './publisher.js'
import { syntheticDetector } from './syntheticDetector.js'

test('registration browser handoff, optional sensor and dossier navigation', async (t) => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: null } })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const { key, pack } = publisher(t)
  const file = pack({ edition: 2, field: { version: 1, training: true, armyKits: ['KIT'] } })
  const url = server.resolvedUrls.local[0]
  for (const supported of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
    page.setDefaultTimeout(10000)
    await page.route('**/pack-key.json*', r =>
      r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key }))
    if (supported) await page.addInitScript(syntheticDetector)
    else await page.addInitScript(() => {
      Object.defineProperty(navigator, 'bluetooth', { value: undefined })
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
    })
    if (supported) await page.addInitScript(() => {
      window.charge = Object.assign(new EventTarget(), { level: .52 })
      Object.defineProperty(navigator, 'getBattery', { value: async () => window.charge })
    })
    await page.goto(url + '?private=test#invite')
    await page.locator('input[type=file]').setInputFiles(file)
    await page.locator('.sensorHelp summary').click()
    const shot = async (name) => {
      if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + name + '.png' })
    }
    if (!supported) {
      await page.getByText('Скопіювати посилання на КПК').click()
      assert.equal(await page.getByLabel('Скопіюйте вручну').inputValue(), url)
      assert.equal(await page.locator('.sensorHelp a').count(), 2)
      await shot('profile-help')
      await page.close()
      continue
    }
    assert.equal(await page.evaluate(() => window.commands.length), 0)
    await page.getByRole('button', { name: 'Підключити датчик' }).click()
    await page.getByText(/налаштування передано/).waitFor()
    await shot('profile-ble')
    assert.equal(await page.evaluate(() => !!JSON.parse(localStorage['mars.pilot.t1'] || '{}').field), false)
    await page.getByLabel('Позивний').fill('Вітер')
    await page.getByRole('button', { name: 'Увійти в Зону' }).click()
    await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1'] || '{}').field?.zone === 'rad3')
    await page.evaluate(() => window.transmit('B|3|1|-60'))
    const f = page.frameLocator('iframe')
    const home = f.locator('article:visible')
    await home.waitFor()
    const summary = home.locator('.fieldSummary')
    await summary.getByText(/Телефон 52%/).waitFor()
    await summary.getByText(/Своя база · Долг/).waitFor()
    await page.evaluate(() => {
      window.charge.level = .51
      window.charge.dispatchEvent(new Event('levelchange'))
      window.transmit('B|2|1|-60')
    })
    await summary.getByText(/Телефон 51%/).waitFor()
    await summary.getByText(/Чужа база · Бандити/).waitFor()
    await shot('profile-dashboard')
    await summary.getByText('Мій QR').click()
    const qr = f.locator('[data-view=myQR]')
    await qr.locator('img.transferCode').waitFor()
    assert.equal(await qr.getByText('Покинути фракцію').count(), 0)
    await shot('profile-qr')
    await qr.getByText('Назад').click()
    await home.waitFor()
    await home.dispatchEvent('pointerdown', { clientX: 25, clientY: 120, isPrimary: true })
    await home.dispatchEvent('pointerup', { clientX: 175, clientY: 120, isPrimary: true })
    await f.locator('.dossierCard').waitFor()
    for (const [width, height] of [[320,568],[844,390]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await f.locator('#pilotPanel').evaluate(el => el.scrollWidth <= el.clientWidth))
      await shot('profile-' + width)
    }
    await f.getByRole('button', { name: /Рейтинг ·/ }).click()
    await f.locator('[data-view=ranking]').waitFor()
    const rules = f.getByText(/За кожну повну годину життя/)
    assert.deepEqual((await rules.innerText()).match(/[+−]\d+/g), ['+50', '+100', '+75', '+100', '+20', '−25', '−50'])
    await rules.scrollIntoViewIfNeeded()
    const rail = await f.locator('nav').boundingBox()
    const total = await f.locator('.rankLine strong').last().boundingBox()
    assert.ok(total.x + total.width <= rail.x, 'ranking totals must not be covered by the dock')
    await shot('profile-ranking')
    await page.evaluate(() => {
      // A new hit destroys equipment at zero durability. Inspect the repairable state in clean air.
      sessionStorage.setItem('fixture.initialSignal', 'R|1|2|-120')
      const player = JSON.parse(localStorage['mars.pilot.t1'])
      const s = player.field
      Object.assign(s, {
        zone: 'clear', rad: 0, hp: 24, vodkaUntil: s.time + 3600, sciUntil: s.time + 600,
        reserve: 1, suit: { kind: 'SCI', dur: 0 }
      })
      localStorage['mars.pilot.t1'] = JSON.stringify(player)
    })
    await page.reload()
    await summary.getByText('Мало здоров’я').waitFor()
    assert.match(await summary.innerText(), /Горілка.*Наукова аптечка.*Анабіотик/s)
    await home.getByText(/Науковий костюм · 0%/).first().waitFor()
    await summary.scrollIntoViewIfNeeded()
    await shot('dashboard-landscape')
    const warning = f.locator('button.warningRow')
    const verifyRow = async name => {
      await page.evaluate(() => window.transmit('R|1|2|-57'))
      await warning.waitFor()
      await home.evaluate(el => { el.scrollTop = 58 })
      const [alert, viewport, rail] = await Promise.all([warning, home, f.locator('nav')].map(el => el.boundingBox()))
      assert.ok(alert.y + alert.height <= viewport.y + 1, 'warning must have its own row above the scrollport')
      assert.ok(alert.x + alert.width <= rail.x + 1)
      assert.ok(await home.evaluate(el => el.scrollTop > 0))
      await shot(name)
    }
    await verifyRow('warning-landscape')
    await page.setViewportSize({ width: 320, height: 568 })
    await home.locator('.live').waitFor()
    assert.equal(await warning.count(), 0)
    await page.evaluate(() => window.transmit('R|1|2|-120'))
    await home.locator('.live').waitFor({state:'detached'})
    await f.locator('nav [data-do="go:Модулі"]').click()
    await f.locator('[data-do="go:Налаштування"]').click()
    await f.getByRole('button', { name: 'Тактичний режим', exact: true }).click()
    await f.locator('nav [data-do="go:Стан"]').click()
    await summary.getByText('Мало здоров’я').waitFor()
    await summary.scrollIntoViewIfNeeded()
    await shot('dashboard-tactical')
    await page.setViewportSize({ width: 844, height: 390 })
    await verifyRow('warning-tactical')
    const map = await home.locator('.atlas.embedded').boundingBox()
    assert.ok(map.x + map.width <= (await warning.boundingBox()).x + 1)
    await summary.locator('[data-do="pilot:detector"]').click()
    await f.locator('[data-view=detector]').waitFor()
    await warning.waitFor({state:'hidden'})
    await page.close()
  }
})
