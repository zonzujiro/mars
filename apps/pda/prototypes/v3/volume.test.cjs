const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1366, 870]
    ]) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: true })
      const errors = []
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
      p.setDefaultTimeout(3200)
      await p.goto(require('url').pathToFileURL(process.argv[2]).href)
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      const shot = async (name) => {
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-many-' + name + '.png' })
        assert(await p.locator('article').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), name)
      }
      assert.equal(await p.locator('[data-a^="order:"]').count(), 8)
      assert(await p.evaluate(() => report().includes('2/8')))
      await shot('quests')
      await click('order:7')
      await click('dismiss')
      await click('order:2')
      await click('track:2')
      await shot('home')
      await click('route:2')
      await shot('map')
      await click('point:Антена')
      await click('dismiss')
      await click('go:Журнал')
      await click('order:4')
      await click('step:4')
      assert.equal(await p.evaluate(() => s.track), 4)
      await click('section:Нотатки')
      await shot('notes')
      await click('section:Події')
      assert.equal(await p.locator('.timeline li').count(), 33)
      await p.locator('.timeline li').last().scrollIntoViewIfNeeded()
      await click('go:Ще')
      await click('go:Гроші')
      await click('receipt:15')
      await click('dismiss')
      await shot('wallet')
      await p.evaluate(() => {
        for (const i of [3, 4, 4]) dispatch('step', String(i))
        render()
      })
      assert.deepEqual(
        await p.evaluate(() => [s.track, s.money, s.ledger.length, localStorage.getItem(key)]),
        [0, 2300, 18, null]
      )
      assert(await p.evaluate(() => report().includes('4/8')))
      await Promise.all([
        p.waitForEvent('load'),
        p.evaluate(() => {
          dispatch('sample')
        })
      ])
      assert.equal(await p.evaluate(() => s.progress.length), 8)
      assert.deepEqual(errors, [])
      console.log(width, 'passed')
      await p.close()
    }
  } finally {
    await b.close()
  }
})()
