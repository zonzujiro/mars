const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height, theme] of [
      [390, 844, 'ghost'],
      [320, 568, 'chem'],
      [844, 390, 'bandit'],
      [1366, 870, 'free']
    ]) {
      const p = await browser.newPage({ viewport: { width, height }, hasTouch: true })
      const errors = []
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
      p.setDefaultTimeout(3500)
      await p.goto(pathToFileURL(process.argv[2] || __dirname + '/index.html').href)
      const mobile = await p.locator('#toolbar').isVisible()
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      async function sim(...args) {
        if (mobile) await click('toggle')
        for (const a of args) await p.locator('aside [data-a="' + a + '"]').click()
        if (mobile && (await p.locator('#closeSim').isVisible())) await click('toggle')
      }
      const state = () => p.evaluate(() => s)
      async function swipe(selector, dx) {
        const cdp = await p.context().newCDPSession(p)
        const r = await p.locator(selector).boundingBox()
        const x = r.x + r.width / 2 - dx * 0.45,
          y = r.y + r.height / 2
        const input = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
        await input('touchStart', [{ x, y }])
        for (let j = 1; j <= 6; j++) await input('touchMove', [{ x: x + (j * dx) / 6, y }])
        await input('touchEnd', [])
        await p.waitForTimeout(260)
        await cdp.detach()
      }
      async function shot(t) {
        if (await p.locator('#drawer').isVisible()) await p.waitForTimeout(210)
        if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + width + t + '.png' })
        const overflow = await p.evaluate(() =>
          [document.querySelector('article'), document.querySelector('#drawer')].some(
            (el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1
          )
        )
        assert(!overflow, 'overflow ' + width + ' ' + t)
      }
      await sim('theme:' + theme)
      await click('go:Ще')
      await shot('more')
      await click('go:Гроші')
      await shot('wallet')
      if (width === 390) {
        await swipe('.passCard', -122)
        assert.equal(await p.evaluate(() => account), 'cash')
        await swipe('.passCard', 122)
        assert.equal(await p.evaluate(() => account), 'money')
      }
      await click('detail:exchange')
      await click('exchange:cash')
      await click('cancelPay')
      assert.equal((await state()).money, 1250)
      await click('detail:exchange')
      await click('exchange:cash')
      await click('confirmPay')
      assert.deepEqual([(await state()).money, (await state()).cash], [1700, 1500])
      await click('go:Ще')
      await click('go:Спорядження')
      await shot('gear')
      await click('detail:vest')
      await p.locator('#drawer [data-a=shop]').click()
      await shot('store')
      if (width === 390) {
        await swipe('.carousel', -120)
        assert.equal(await p.evaluate(() => shopIndex), 4)
        await swipe('.carousel', 120)
        assert.equal(await p.evaluate(() => shopIndex), 3)
      }
      await click('buy:3')
      await shot('payment')
      await click('confirmPay')
      assert.equal((await state()).money, 800)
      assert.equal((await state()).suit, 3)
      await click('receipt:0')
      await sim('panel:Події', 'gift')
      assert.match(await p.innerText('#drawer'), /900/)
      await click('dismiss')
      await shot('ledger')
      await click('account')
      await click('receipt:2')
      assert.match(await p.innerText('#drawer'), /450/)
      await click('dismiss')
      await click('go:Ще')
      await click('go:Спорядження')
      await click('detail:helmet')
      await click('helmet')
      await click('confirmPay')
      assert((await state()).helmet)
      assert.equal((await state()).money, 900)
      await sim('leader')
      await click('go:Ще')
      await click('go:Фракція')
      await shot('pass')
      await click('detail:invite')
      await click('recruit')
      assert.equal(await p.locator('[data-a=recruit]').count(), 0)
      await click('dismiss')
      for (const [name, label] of [
        ['Досягнення', 'badges'],
        ['Події', 'history'],
        ['Підсумок', 'report'],
        ['Налаштування', 'prefs'],
        ['Радіо', 'radio']
      ]) {
        await click('go:Ще')
        await click('go:' + name)
        await shot(label)
        if (label === 'badges') {
          await click('award:0')
          await click('dismiss')
        }
        if (label === 'prefs') await click('night')
      }
      await click('seek:5')
      assert(await p.evaluate(() => audio.currentTime >= 5))
      await click('go:Журнал')
      await click('section:Знахідки')
      await click('find:0')
      await click('share:0')
      await shot('share')
      await click('dismiss')
      await sim('panel:Сервіс', 'link')
      await shot('lost')
      await click('link')
      await sim('panel:Зони', 'move:3')
      await shot('death')
      await sim('move:8', 'tick:30')
      await p.reload()
      assert.equal((await state()).money, 900)
      await click('go:Ще')
      await click('summaryEnd')
      p.once('dialog', (d) => d.accept())
      await p.locator('#drawer [data-a=finish]').click()
      await shot('ended')
      assert((await state()).ended)
      p.once('dialog', (d) => d.accept())
      await p.locator('article [data-a=reset]').click()
      await shot('start')
      if (width === 390) {
        await swipe('.passPreview', -120)
        assert.equal(await p.evaluate(() => selected), 'chem')
      }
      await p.fill('#call', 'Тест')
      await click('pick:free')
      await click('start')
      assert.equal((await state()).team, 'free')
      assert.deepEqual(errors, [])
      console.log(width, theme, 'passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
