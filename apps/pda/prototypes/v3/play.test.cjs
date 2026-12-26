const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height] of [
      [390, 844],
      [1366, 870],
      [320, 568],
      [844, 390]
    ]) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: true })
      const errors = []
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
      p.setDefaultTimeout(3600)
      await p.goto(require('url').pathToFileURL(process.argv[2]).href)
      const c = await p.context().newCDPSession(p)
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      const input = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
      async function swipe(sel, dx, dy = 0) {
        const l = p.locator(sel).first()
        await l.scrollIntoViewIfNeeded()
        const r = await l.boundingBox(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        if (width === 1366) {
          await p.mouse.move(x, y)
          await p.mouse.down()
          await p.mouse.move(x + dx, y + dy, { steps: 8 })
          await p.mouse.up()
        } else {
          await input('touchStart', [{ x, y }])
          for (let i = 1; i <= 6; i++)
            await input('touchMove', [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }])
          await input('touchEnd', [])
        }
        await p.waitForTimeout(240)
      }
      const sim = async (a) => {
        if (await p.locator('#toolbar').isVisible()) await click('toggle')
        await click('live:' + a)
      }
      const check = async (expr, n) => assert.equal(await p.evaluate(expr), n, expr)
      await check('quests.length', 8)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + width + '-play.png' })
      await swipe('.target', -92)
      await check('s.track', 1)
      await click('follow:-1')
      await check('s.track', 0)
      await swipe('nav', -80)
      await check('page', 'Мапа')
      if (width === 390) {
        const box = await p.locator('.plane').boundingBox()
        const pair = (r) =>
          [-1, 1].map((dir, id) => ({ id, x: box.x + box.width / 2 + dir * r, y: box.y + box.height / 2 }))
        await input('touchStart', pair(28))
        for (let r = 35; r < 85; r += 8) await input('touchMove', pair(r))
        await input('touchEnd', [])
        await check('zoom>1.5', true)
      }
      await click('go:Журнал')
      await swipe('article', -95)
      await check('section', 'Знахідки')
      await swipe('article', 92)
      await check('section', 'Завдання')
      await click('order:0')
      await p.waitForTimeout(250)
      await swipe('#drawer .pageBody', -90)
      await check('orderIndex', 1)
      await check('s.track', 0)
      await swipe('.pull', 0, 80)
      await check('sheet', '')
      await swipe('#top', 0, 80)
      await check('surface', 3)
      await p.locator('#system [data-a="surface:1"]').click()
      await swipe('.ostime', 0, -70)
      await check('surface', 2)
      await swipe('.ostime', 0, 70)
      await check('surface', 3)
      await p.locator('#system [data-a="surface:0"]').click()
      await sim('wallet')
      await swipe('.passCard', -85)
      await check('account', 'cash')
      await sim('gear')
      await check('page', 'Спорядження')
      await sim('next')
      await check('s.progress[0]', 2)
      await sim('alarm')
      await check('s.storm>0', true)
      await check('localStorage.getItem(key)', null)
      assert.deepEqual(errors, [])
      console.log(width, 'passed')
      await p.close()
    }
  } finally {
    await b.close()
  }
})()
