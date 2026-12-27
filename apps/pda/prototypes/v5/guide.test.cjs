const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    const p = await browser.newPage({ serviceWorkers: 'block' })
    if (!live)
      await p.route('https://mars.test/**', (r) =>
        r.fulfill({ path: dir + new URL(r.request().url()).pathname.replace(/\/$/, '/index.html') })
      )
    for (const width of [320, 1280]) {
      await p.setViewportSize({ width, height: 844 })
      await p.goto(live ? dir : 'https://mars.test/')
      await p
        .locator(width === 320 ? 'header a[href="/guide/"]' : '#lab a[href="/guide/"]')
        .click({ timeout: 6000 })
      await p.waitForSelector('article img')
      assert.equal(await p.locator('article img').count(), 75)
      await p.evaluate(() =>
        Promise.all(
          [...document.images].map((i) => {
            i.loading = 'eager'
            return i.decode()
          })
        )
      )
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth && document.documentElement.lang === 'uk'
        )
      )
      await p.locator('nav a[href="#find"]').click()
      assert(await p.locator('#find').evaluate((e) => e.getBoundingClientRect().top < 20))
      console.log(width, 'guide passed')
    }
  } finally {
    await browser.close()
  }
})()
