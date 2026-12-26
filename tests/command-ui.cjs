const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const server = process.env.STAGE_URL
    ? null
    : await (
        await import('vite')
      ).preview({ build: { outDir: '.local/stage-dist' }, preview: { host: '127.0.0.1', port: 0 } })
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await page.goto(process.env.STAGE_URL || server.resolvedUrls.local[0])
    const phone = page.frameLocator('#phone iframe')
    const button = (label, scope = page) => scope.getByRole('button', { name: label, exact: true })
    const sim = page.locator('#sim'),
      lab = page.locator('#lab')
    const state = () => page.evaluate(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field)
    const open = async (name) => {
      const el = sim.locator('summary').filter({ hasText: name }).first()
      if (!(await el.evaluate((e) => e.parentElement.open))) await el.click()
    }
    const click = async (name) => button(name, sim).first().click()
    const wait = async (fn) => page.waitForFunction(fn, null, { timeout: 4500 })
    await phone.locator('article:visible').waitFor()
    const tap = async (name) => button(name, phone).click()
    const snap = async (name) => {
      await page.waitForTimeout(250)
      if (process.env.PREVIEW)
        await page.locator('#phone').screenshot({ path: process.env.PREVIEW + name + '.png' })
    }
    await page.evaluate(() => {
      const run = JSON.parse(sessionStorage['mars.pilot.v5-sim'])
      for (const k of [
        'orders',
        'sentOrders',
        'deputy',
        'roster',
        'sales',
        'cardTimes',
        'mapObjects',
        'mapDraft',
        'mapVersion'
      ])
        delete run.field[k]
      sessionStorage['mars.pilot.v5-sim'] = JSON.stringify(run)
    })
    await page.reload()
    await phone.locator('article:visible').waitFor()
    await button('320', lab).click()
    await button('Привид', lab).click()
    await open('Фракції та ролі')
    await click('Лідер')
    await button('Керування фракцією', lab).click()
    await phone.getByText('Накази фракції', { exact: true }).click()
    await phone.getByLabel('Текст наказу').fill(' ')
    assert.ok(await button('Створити QR наказу', phone).isDisabled())
    await phone.getByLabel('Текст наказу').fill('Б1')
    assert.ok(await button('Створити QR наказу', phone).isEnabled())
    await phone.getByLabel('Текст наказу').fill('Перевірити укриття')
    await tap('Обрати місце на мапі')
    await tap('Обрати місце')
    await button('Створити QR наказу', phone).scrollIntoViewIfNeeded()
    await snap('order')
    await tap('Створити QR наказу')
    await phone.locator('img.transferCode').waitFor()
    await snap('orderQR')
    assert.equal((await state()).pins[0].description, 'Перевірити укриття')
    await tap('Закрити QR')
    await phone.getByText('Накази фракції', { exact: true }).click()
    await tap('Показати на мапі')
    const flag = phone.locator('.personalPin[data-pin=""] button').filter({ hasText: 'Наказ ·' }).first()
    await flag.waitFor()
    assert.match(await flag.locator('svg path').getAttribute('d'), /^M5 22V3/)
    await snap('order-flag')
    await button('Керування фракцією', lab).click()
    const { keys, seal } = await import('../packages/game-domain/operations.ts')
    const key = await keys()
    const report = await seal(
      {
        kind: 'MRK',
        event: 'V5-SIM',
        op: 'field-report',
        from: 'Member',
        issuer: key.publicKey,
        call: 'Test',
        team: 1,
        marks: [['Лут', 24, 62, 'Пост']]
      },
      key.secret
    )
    await tap('Сканувати ID')
    await phone.getByLabel('Код', { exact: true }).fill('invalid')
    await tap('Ввести')
    await phone.getByText('Потрібен ID гравця або QR з мітками').waitFor()
    assert.equal((await state()).roster.length, 0)
    await snap('invalid-report')
    await phone.getByLabel('Код', { exact: true }).fill(report)
    await tap('Ввести')
    await phone.getByText(/Додано міток: 1/).waitFor()
    assert.equal((await state()).pins.find((p) => p.source === 'Member').label, 'Пост')
    await snap('leader-report')
    await tap('Сканувати ID')
    await phone.getByLabel('Код', { exact: true }).fill(report)
    await tap('Ввести')
    await phone.getByText(/Код недійсний, чужий або вже використаний/).waitFor()
    assert.equal((await state()).pins.filter((p) => p.source === 'Member').length, 1)
    await tap('Сканувати ID')
    await phone.getByLabel('Код', { exact: true }).fill('MARS:ID:1:Member:' + key.publicKey + ':Test:1')
    await tap('Ввести')
    await phone.getByText('Склад фракції · 1', { exact: true }).click()
    await phone.getByText('Test · Member', { exact: true }).click()
    await tap('Призначити заступником')
    await phone.locator('img.transferCode').waitFor()
    assert((await state()).roster[0].deputy)
    await tap('Закрити QR')
    await button('Майстер гри', lab).click()
    await phone.getByText(/Редактор мапи/).click()
    await tap('Додати будівлю')
    await phone.getByLabel('Назва', { exact: true }).fill('Пост')
    await phone.getByLabel('Назва', { exact: true }).blur()
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.mapDraft[0].name === 'Пост')
    await phone.locator('svg[aria-label="Чернетка мапи"]').scrollIntoViewIfNeeded()
    await snap('editor')
    await tap('Застосувати й показати QR мапи')
    await phone.locator('img.transferCode').first().waitFor()
    assert.equal((await state()).mapObjects[0].name, 'Пост')
    await click('Торговець')
    await button('Торгівля', lab).click()
    await tap('Звичайна аптечка · 300 ₴')
    await tap('Звичайна аптечка · 300 ₴')
    await tap('Відняти · Звичайна аптечка')
    await phone.getByText('Чек · 300 ₴', { exact: true }).waitFor()
    await snap('till')
    await phone.getByText('Послуга й ціни', { exact: true }).click()
    await phone.getByLabel('Назва', { exact: true }).fill('Сервіс')
    await tap('+500')
    await tap('Додати до прайсу')
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.priceLists.T?.length === 12)
    await page.reload()
    await button('Торгівля', lab).click()
    await button('Сервіс · 500 ₴', phone).waitFor()
    await snap('prices')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    await server?.close()
  }
})()
