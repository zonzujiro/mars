const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(4000)
    await p.goto(require('url').pathToFileURL(process.argv[2] || __dirname + '/index.html').href)
    const click = (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click()
    const team = await p.evaluate(() => s.team)
    for (const t of ['ghost', 'chem', 'free', 'bandit']) {
      await click('toggle')
      await click('theme:' + t)
      await p.locator('#phone.' + t + ' .target .print').waitFor()
      await p.waitForTimeout(300)
      assert.equal(await p.evaluate(() => s.team), team)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'skin-' + t + '.png' })
      console.log(t)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
