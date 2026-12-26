const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height, team] of [
      [320, 568, 'ghost'],
      [844, 390, 'bandit'],
      [390, 844, 'chem'],
      [1280, 800, 'free']
    ]) {
      const p = await browser.newPage({ viewport: { width, height } })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(3500)
      await p.goto(pathToFileURL(process.argv[2] || __dirname + '/index.html').href)
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      const mobile = await p.locator('.mobile').isVisible()
      async function sim(...actions) {
        if (mobile) await click('toggle')
        for (const a of actions) await click(a)
        if (mobile) await click('toggle')
      }
      const state = () => p.evaluate(() => s)
      const inside = async (selector) =>
        assert(
          await p
            .locator(selector)
            .first()
            .evaluate((el) => {
              const r = el.getBoundingClientRect(),
                host = el.closest('article')?.getBoundingClientRect()
              return (
                r.width > 0 &&
                r.top >= (host?.top ?? 0) - 1 &&
                r.bottom <= (host?.bottom ?? innerHeight) + 1 &&
                r.left >= 0 &&
                r.right <= innerWidth + 1
              )
            }),
          selector + ' clipped at ' + width
        )
      const shot = async (tag) => {
        if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + tag + width + '.png' })
      }
      await p.fill('#call', 'Тест')
      await click('pick:' + team)
      await click('start')
      await shot('start')
      await inside('[data-a=die]')
      await inside('nav')
      await click('go:Сканер')
      await inside('#top.compact [data-a=die]')
      assert.equal(await p.locator('#hud').isVisible(), false)
      assert(await p.locator('#top').evaluate((el) => el.scrollWidth <= el.clientWidth))
      await click('scan:MED')
      assert.equal(await p.locator('[data-a=apply]').count(), 0)
      assert.deepEqual((await state()).used, [])
      await click('cancelScan')
      await p.fill('#code', 'FIELD1')
      await click('check')
      assert.deepEqual((await state()).progress, [-1, -1])
      assert.equal(await p.locator('.post').count(), 1)
      await click('go:Ще')
      await click('go:Гроші')
      await click('exchange:cash')
      await click('cancelPay')
      assert.equal((await state()).cash, 2000)
      await click('exchange:cash')
      await click('confirmPay')
      assert.equal((await state()).money, 450)
      await click('buy:1')
      await click('cancelPay')
      assert.equal((await state()).suit, 0)
      await click('go:Мапа')
      await click('filter:Бази')
      await click('go:Журнал')
      await click('step:0')
      await click('route:0')
      assert.deepEqual(await p.locator('.map b').allInnerTexts(), ['Пост'])
      await click('filter:Укриття')
      await sim('move:6', ...Array(5).fill('tick:60'), 'move:0', 'tick:60')
      assert(Math.abs((await state()).hp - 95) < 0.001)
      assert.match(await p.innerText('#alarm'), /Опромінення/)
      await click('go:Журнал')
      await click('section:Нотатки')
      await p.fill('#note', 'чернетка')
      await sim('panel:Події', 'storm')
      await shot('storm')
      await inside('#alarm')
      await inside('[data-a=die]')
      assert.equal(await p.inputValue('#note'), 'чернетка')
      await click('go:Стан')
      await click('shelter')
      assert.equal(await p.locator('.map b').count(), 5)
      await shot('shelter')
      await inside('.map')
      await sim('panel:Зони', ...Array(4).fill('tick:60'), 'move:6', 'tick:60')
      assert.match(await p.innerText('#alarm'), /Пляма \+10%.*Викид \+50%/)
      await click('go:Сканер')
      await click('scan:RAD')
      await click('apply')
      await sim('tick:1')
      await click('go:Стан')
      assert.equal(await p.locator('[data-a="treat:RAD"]').count(), 0)
      await sim('move:3')
      await shot('dead')
      await inside('article h1')
      const bases = await p.locator('.map b').allInnerTexts()
      assert.equal(bases.length, team === 'free' ? 4 : 1)
      const id = ['ghost', 'chem', 'bandit', 'free'].indexOf(team)
      if (team !== 'free') {
        await sim('move:' + (8 + ((id + 1) % 4)), 'tick:30')
        assert.match(await p.innerText('.recovery'), /Чужа/)
      }
      await sim('move:' + (8 + id), 'tick:30')
      assert(!(await state()).dead)
      await sim('run')
      await click('go:Мапа')
      await p.focus('[data-a="filter:Бази"]')
      await p.waitForTimeout(1200)
      assert.equal(await p.evaluate(() => document.activeElement.dataset.a), 'filter:Бази')
      await sim('run')
      await click('go:Ще')
      await click('go:Налаштування')
      await click('night')
      await click('go:Стан')
      await shot('night')
      assert(await p.locator('#hud').isVisible())
      await click('go:Журнал')
      await shot('bar')
      await click('go:Стан')
      await sim('panel:Сервіс', 'battery:12')
      assert.match(await p.innerText('#alarm'), /заряд/)
      await sim('link')
      assert.equal(await p.locator('#hud button').count(), 0)
      await sim('link')
      await inside('[data-a=die]')
      if (mobile) await click('toggle')
      await click('panel:Сцени')
      p.once('dialog', (dialog) => dialog.accept())
      await click('scene:failure')
      assert.equal((await state()).online, false)
      await click('link')
      assert.match(await p.innerText('#alarm'), /Аномалія/)
      assert.deepEqual(errors, [])
      console.log(width, 'field pass')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
