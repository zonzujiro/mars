const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https:')
    for (const [width, height, low] of [
      [390, 844, 347],
      [320, 680, 300],
      [430, 860, 370]
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(5000)
      if (!live)
        await p.route('https://mars.test/**', (r) =>
          r.fulfill({
            path: path.join(
              dir,
              new URL(r.request().url()).pathname === '/' ? 'index.html' : new URL(r.request().url()).pathname
            )
          })
        )
      await p.goto(live ? dir : 'https://mars.test/', { timeout: 60000 })
      const tap = (a) =>
        p
          .locator('[data-do="' + a + '"]:visible')
          .first()
          .tap()
      await tap('go:Сканер')
      await p.evaluate(() => document.fonts.ready)
      await tap('manual')
      const input = p.locator('#manualCode')
      assert.ok(await input.evaluate((el) => el === document.activeElement))
      await input.pressSequentially('ME')
      await p.evaluate(() => {
        window.original = document.activeElement
        window.blurs = 0
        original.onblur = () => blurs++
      })
      const positions = []
      for (const h of [height, 630, 562, 555, 498, 415, low, low + 4, low, 450, 562, height]) {
        await p.setViewportSize({ width, height: h })
        await p.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
        )
        assert.ok(
          await p.evaluate(
            () => original === document.activeElement && !blurs && original.value === 'ME' && scrollY === 0
          )
        )
        const box = await input.boundingBox()
        const submit = await p.locator('[data-do=submitCode]').boundingBox()
        assert.ok(submit.y + submit.height <= h)
        positions.push(Math.round(box.y))
        assert.ok(box.y >= 0 && box.y + box.height <= h)
        if (h === low && process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-keyboard.png' })
      }
      console.log(width, positions.join(','))
      assert.ok(Math.max(...positions) - Math.min(...positions) <= 2, 'input shifted while typing')
      await input.pressSequentially('D')
      await input.press('Enter')
      await p.locator('[data-do=take]').waitFor()
      await tap('close')
      await tap('manual')
      const before = await input.boundingBox()
      await input.press('Enter')
      await p.getByText('Введіть код', { exact: true }).waitFor()
      assert.deepEqual(await input.boundingBox(), before)
      await tap('close')
      await p.locator('.finder').waitFor()
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
