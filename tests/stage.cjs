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
    const shot = async (name) => {
      await page.waitForTimeout(350)
      if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + name + '.png' })
    }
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
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [1280, 768],
      [1366, 768],
      [1920, 1080],
      [1440, 960]
    ]) {
      await page.setViewportSize({ width, height })
      assert.ok(
        await sim.evaluate(
          (el) =>
            el.scrollHeight <= el.clientHeight &&
            el.scrollWidth <= el.clientWidth &&
            el.getBoundingClientRect().right <= innerWidth
        ),
        `Simulator overflow at ${width}×${height}`
      )
    }
    await shot('desktop')
    assert.equal(await page.locator('#phone').evaluate((el) => el.offsetWidth), 390)
    const initial = await state()
    await click('Старт')
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.time > 44430)
    await click('Пауза')
    await phone.locator('nav [data-do="go:Мапа"]').click()
    await phone.locator('.land').getByText('Посилка на посту').waitFor({ state: 'attached' })
    await shot('map')
    await phone.locator('nav [data-do="go:Сканер"]').click()
    await phone.getByLabel('Код', { exact: true }).fill('MARS:V5-SIM:QST:Q2')
    await button('Ввести', phone).click()
    await phone.getByText('Отримано завдання іншої фракції', { exact: false }).first().waitFor()
    assert.equal(await phone.getByText('Заміри · 0/4').count(), 0)
    assert.equal((await state()).steps.Q2, 0)
    await phone.locator('nav [data-do="go:Стан"]').click()
    await button('Альбомний режим', lab).click()
    await shot('landscape')
    const dock = await phone.locator('nav').boundingBox()
    assert.equal(Math.round(dock.width), 56)
    assert.ok(dock.height > 300)
    await button('Альбомний режим', lab).click()
    await click('+500 ₴')
    await button('Гаманець', lab).click()
    await shot('wallet')
    assert.equal((await state()).balance, initial.balance + 500)
    await click('Радіація')
    await click('+1 хв')
    assert.ok((await state()).rad > 0)
    await click('Чисто')
    await open('Коди і завдання')
    await click('Посилка на посту')
    await button('Завдання', lab).click()
    await phone.getByText('Посилка · Етап 2').waitFor()
    assert.equal((await state()).steps.Q1, 1)
    await shot('quest')
    await click('Перейдіть міст')
    await click('Передати Q1')
    await click('Видати нагороду')
    await phone.getByText('Посилка · Етап 3').waitFor()
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.steps.Q1 === 3)
    await click('Контрольні точки')
    await phone.getByText('Польовий архів').waitFor()
    await open('Торгівля та перекази')
    await click('Рахунок · 600 ₴')
    await shot('bill')
    const cash = (await state()).balance
    await button('Списати й показати QR', phone).click()
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.balance === 4400)
    assert.equal((await state()).balance, cash - 600)
    await open('Фракції та ролі')
    await click('Торговець')
    await button('Торгівля', lab).click()
    await shot('merchant')
    await button('Привид', lab).click()
    await click('Лідер')
    await button('Керування фракцією', lab).click()
    await shot('leader')
    await click('Науковий костюм')
    await button('Спорядження', lab).click()
    await shot('gear')
    assert.equal((await state()).suit.kind, 'SCI')
    await open('Стан гравця')
    await click('Міцність 49')
    await click('Ремонт · готівка')
    await button('Підтвердити оплату', phone).waitFor()
    assert.equal((await state()).suit.dur, 49)
    await button('Підтвердити оплату', phone).click()
    await wait(() => JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.suit.dur === 100)
    await click('Звичайна аптечка · 300 ₴')
    await button('Скасувати', phone).click()
    assert.equal((await state()).balance, cash - 600)
    await click('Зняти лідера')
    await click('Вступ · Бандити')
    await phone.getByText(/Вступити до фракції/).waitFor()
    await button('Скасувати', phone).click()
    assert.equal((await state()).faction, 1)
    await button('Тактичний режим', lab).click()
    await shot('tactical')
    await click('Загибель')
    await wait(() => !!JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.dead)
    await shot('dead')
    assert.ok(await button('Скан QR', sim).isDisabled())
    assert.ok(await button('Торгівля', lab).isDisabled())
    await click('Примусове відродження')
    await wait(() => !JSON.parse(sessionStorage['mars.pilot.v5-sim']).field.dead)
    await click('Радіація')
    await open('Перевірки гри')
    await sim.getByRole('button', { name: /Запустити всі/ }).click()
    await sim
      .locator('summary')
      .filter({ hasText: /27\/27/ })
      .waitFor({ timeout: 20000 })
    await page.evaluate(() => navigator.serviceWorker.ready)
    assert.deepEqual(
      await page.evaluate(() =>
        Object.keys(localStorage).filter(
          (k) => k.startsWith('mars.sign.') || k === 'mars.v5.tactical' || k.startsWith('mars.simulation.')
        )
      ),
      []
    )
    await page.context().setOffline(true)
    await page.reload()
    await phone.locator('article:visible').waitFor()
    assert.equal((await state()).balance, cash - 600)
    assert.equal((await state()).zone, 'clear')
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('mobile')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [844, 390],
      [1366, 844],
      [390, 844]
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(200)
      const screen = await page.locator('#phone iframe').boundingBox()
      const nav = await phone.locator('nav').boundingBox()
      assert.ok(
        screen.x >= -1 &&
          screen.y >= -1 &&
          screen.x + screen.width <= width + 1 &&
          screen.y + screen.height <= height + 1
      )
      assert.ok(nav.y + nav.height <= screen.y + screen.height + 1)
      if (width === 844) assert.equal(Math.round(nav.width), 56)
      await shot('tactical-' + width)
    }
    const toggle = page.locator('header button').last()
    await toggle.click()
    await shot('overlay')
    await click('Залишати відкритим · Ні')
    await click('Викид')
    await click('Укриття')
    await open('Час і викид')
    await click('До кінця відліку')
    assert.equal((await state()).storm, (await state()).duration)
    await click('До кінця відліку')
    assert.equal((await state()).storm, 0)
    assert.equal((await state()).dead, '')
    await click('+1 хв')
    assert.ok(await sim.isVisible())
    await toggle.click()
    await page.getByText('Вхід у гру').click()
    await page.getByText('Тренування без пакета').click()
    await page.getByLabel('Позивний').fill('Вітер')
    await page.getByText('Увійти в Зону').click()
    await page.frameLocator('iframe').locator('article:visible').waitFor()
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['mars.pilot.v5-demo']).field.balance), 0)
    await page.goto(new URL('/', page.url()).href)
    await phone.locator('article:visible').waitFor()
    assert.equal((await state()).balance, cash - 600)
    await toggle.click()
    await click('Скинути')
    await click('Скинути гравця')
    await page.waitForLoadState('load')
    await phone.locator('article:visible').waitFor()
    assert.equal((await state()).balance, 3000)
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['mars.pilot.v5-demo']).call), 'Вітер')
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await page.reload()
    await page.waitForURL('**/play/')
    await page.getByText('Тренування без пакета').waitFor()
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    await server?.close()
  }
})()
