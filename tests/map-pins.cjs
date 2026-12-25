const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const server = await (
    await import('vite')
  ).preview({ build: { outDir: '.local/stage-dist' }, preview: { host: '127.0.0.1', port: 0 } })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, hasTouch: true })
    page.setDefaultTimeout(3500)
    page.on('pageerror', (e) => console.error(e.message))
    const phone = page.frameLocator('#phone iframe')
    const shot = async (n) => {
      if (process.env.PREVIEW)
        await page.locator('#phone').screenshot({ path: process.env.PREVIEW + n + '.png' })
    }
    const center = async (el) => {
      const r = await el.boundingBox()
      return [r.x + r.width / 2, r.y + r.height / 2]
    }
    const near = (a, b) => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < 2, JSON.stringify({ a, b }))
    for (const mode of ['normal', 'tactical']) {
      await page.goto(server.resolvedUrls.local[0])
      await page.locator('#lab').getByText('320', { exact: true }).click()
      if (mode === 'normal') await phone.locator('nav [data-do="go:Мапа"]').click()
      else await page.locator('#lab').getByText('Тактичний режим', { exact: true }).click()
      const aim = phone.locator('.mapAim')
      await aim.waitFor()
      await page.waitForTimeout(350)
      const pos = await center(aim)
      const land = phone.locator('.land')
      const before = await center(land)
      if (mode === 'normal') {
        const cdp = await page.context().newCDPSession(page)
        const touch = (type, x = 0, y = 0) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
        await touch('touchStart', pos[0] + 12, pos[1])
        for (let step = 1; step <= 6; step++)
          await touch('touchMove', pos[0] + 12 + step * 9, pos[1] + step * 5)
        await page.waitForTimeout(160)
        await touch('touchEnd')
        await page.waitForTimeout(170)
      } else {
        const clear = await land.evaluate((el) => {
          const r = el.closest('.viewport').getBoundingClientRect()
          for (let x = r.width / 2 - 60; x <= r.width / 2 + 60; x += 10)
            for (let y = r.height / 2 - 25; y < r.height / 2 + 25; y += 8) {
              const hit = el.ownerDocument.elementFromPoint(r.left + x, r.top + y)
              if (el.contains(hit) && !hit.closest('button,.personalPin'))
                return [x - r.width / 2, y - r.height / 2]
            }
        })
        assert(clear)
        await page.mouse.move(pos[0] + clear[0], pos[1] + clear[1])
        await page.mouse.down()
        await page.mouse.move(pos[0] + clear[0] + 37, pos[1] + clear[1] + 37, { steps: 10 })
        await page.mouse.up()
      }
      near(pos, await center(aim))
      assert((await center(land))[0] > before[0] + 25, mode + ' pan')
      await shot(mode)
      await phone.locator('.leavePin').tap()
      const choices = phone.locator('.pinChoices button')
      assert.deepEqual(await choices.allTextContents(), ['Лут', 'Аномалія', 'Радіація', 'Мутант'])
      await page.waitForTimeout(280)
      await shot(mode + '-menu')
      await choices.nth(mode === 'normal' ? 0 : 3).tap()
      const pin = phone.locator('.personalPin svg').last()
      await pin.waitFor()
      await page.waitForTimeout(220)
      await shot(mode + '-placed')
      const label = phone.locator('.personalPin span').last()
      assert((await label.boundingBox()).width > 10)
      near(pos, await center(aim))
      near(pos, await center(pin))
      await phone.locator('.zoom [data-do=zoom]').tap()
      near(pos, await center(pin))
      await phone.locator('.leavePin').tap()
      await phone.locator('.pinChoices').waitFor()
      await page.keyboard.press('Escape')
      await phone.locator('.pinChoices').waitFor({ state: 'hidden' })
      near(pos, await center(pin))
      if (mode === 'normal') {
        const cdp = await page.context().newCDPSession(page)
        const spot = [pos[0] + 70, pos[1] - 43]
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: spot[0], y: spot[1] }]
        })
        await phone.locator('.pinChoices').waitFor()
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await choices.nth(2).tap()
        await phone.locator('.personalPin').nth(1).waitFor()
        near(spot, await center(pin))
        await page.mouse.move(...spot)
        await page.mouse.down()
        await page.mouse.move(spot[0] + 12, spot[1] + 24, { steps: 8 })
        await page.mouse.up()
        await page.waitForTimeout(200)
        near([spot[0] + 12, spot[1] + 24], await center(pin))
        await phone.locator('article [data-do=layers]').click()
        assert.equal(await phone.locator('dialog [data-do=turnMap]').count(), 0)
        await phone.locator('dialog [data-do=gridMap]').click()
        await phone.locator('.mapReadout').waitFor()
        near(pos, await center(phone.locator('.personalPin svg').first()))
        await shot('grid')
      }
    }
  } finally {
    await browser.close()
    await server.close()
  }
})()
