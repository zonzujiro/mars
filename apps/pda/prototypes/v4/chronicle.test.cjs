const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const width of [390, 1366]) {
      const ctx = await b.newContext({ viewport: { width, height: 850 } })
      const p = await ctx.newPage(),
        errors = []
      ctx.on('page', (t) => t.on('pageerror', (e) => errors.push(e.message)))
      p.setDefaultTimeout(9000)
      await p.goto(
        process.argv[2].startsWith('http')
          ? process.argv[2]
          : require('url').pathToFileURL(process.argv[2]).href,
        { timeout: 90000 }
      )
      await p.waitForFunction('journalReady')
      await p.evaluate(async () => {
        await commitEntry({ ...contextEntry(), text: 'Sample private', selected: false })
        await commitEntry({ ...contextEntry(), text: 'Sample shared', selected: true })
        s.ended = true
        render()
      })
      const [t] = await Promise.all([ctx.waitForEvent('page'), p.locator('#demoNav a').click()])
      t.setDefaultTimeout(5000)
      await t.waitForTimeout(600)
      console.log(errors, await t.locator('.read-event').count())
      await t.locator('.modes button').last().click()
      assert.equal(await t.locator('.read-event').count(), 27)
      for (const id of [28, 33, 34]) {
        const item = t.locator('.read-event[data-event="' + id + '"]')
        await item.locator(':scope > summary').click()
        await item.locator('.accounts summary').click()
        assert.equal(await item.locator('.witness').count(), id === 34 ? 6 : 4)
        if (id === 28) {
          await item.evaluate((el) => el.scrollIntoView())
          await t.screenshot({ path: process.env.PREVIEW + width + '-site.png' })
        }
        for (const m of await item.locator('audio,video').all())
          await m.evaluate(async (el) => {
            el.muted = true
            await el.play()
          })
        await item.locator('.accounts summary').click()
        await t.waitForTimeout(100)
        assert(await item.evaluate((el) => [...el.querySelectorAll('video,audio')].every((m) => m.paused)))
      }
      await t.locator('#keys button').first().click()
      assert.equal(await t.locator('.read-event .witness').count(), 4)
      await t.locator('#keys button').first().click()
      await t.locator('.modes button').first().click()
      await t.locator('#e33 strong').click()
      await t.locator('#story33 .accounts summary').click()
      assert.equal(await t.locator('#story33 .witness:visible').count(), 4)
      await t.locator('#story33 .close').click()
      await t.locator('#mine').click()
      await t.getByText('Sample shared').waitFor()
      assert.equal(await t.getByText('Sample private').count(), 0)
      assert(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(errors, [])
      console.log(width, t.url(), 'ok')
      await ctx.close()
    }
  } finally {
    await b.close()
  }
})()
