const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390, 320, 430]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 320 ? 680 : 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(4200)
      const errors = []
      p.on('pageerror', (e) => {
        console.log(e.message)
        errors.push(e.message)
      })
      if (!live)
        await p.route('https://mars.test/**', (r) =>
          r.fulfill({
            path:
              dir +
              (new URL(r.request().url()).pathname === '/'
                ? '/index.html'
                : new URL(r.request().url()).pathname)
          })
        )
      await p.addInitScript(() => localStorage.setItem('mars.v5.instruments', 'on'))
      await p.addInitScript(() => localStorage.setItem('mars.v5.exchangeDock', 'on'))
      await p.goto(live ? dir : 'https://mars.test/', { timeout: 60000 })
      const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('mars.demo.v5.1')).p)
      const button = (a) => p.locator('[data-do="' + a + '"]:visible').first()
      async function click(...xs) {
        for (const a of xs) await button(a).click()
      }
      const lab = async (a) => click('lab', a)
      const capture = async (name) => {
        await p.evaluate(() => document.fonts.ready)
        assert.ok(
          await p.evaluate(
            () =>
              document.querySelector('article').scrollWidth <=
              document.querySelector('article').clientWidth + 1
          ),
          name + ' overflow'
        )
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }
      const order = () =>
        p.locator('article .tiles [data-tile]').evaluateAll((xs) => xs.map((x) => x.dataset.tile))
      const swipe = async (sel, dx, dy) => {
        const el = p.locator(sel).first()
        await el.scrollIntoViewIfNeeded()
        const r = await el.boundingBox(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        const client = await p.context().newCDPSession(p)
        const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
        await send('touchStart', [{ x, y }])
        for (let i = 1; i <= 7; i++) await send('touchMove', [{ x: x + (dx * i) / 7, y: y + (dy * i) / 7 }])
        await send('touchEnd', [])
        await client.detach()
      }
      await p.waitForSelector('.status')
      await p.locator('output').waitFor({ state: 'hidden' })
      const dock = () => p.locator('nav button').allTextContents()
      const normal = ['Стан', 'Мапа', 'Сканер', 'Модулі']
      assert.deepEqual(await dock(), normal)
      assert.equal(await p.locator('.workbench .status .reading').count(), 2)
      assert.equal(await p.locator('[data-do=instruments]').count(), 0)
      assert.equal(await p.locator('.workbench .faceTurn').count(), 3)
      await capture('dashboard')
      const preview = p.locator('article [data-tile=docs]')
      assert.match(await preview.innerText(), /Нове/)
      await click('go:Журнал', 'back')
      assert.doesNotMatch(await preview.innerText(), /Нове/)
      await p.reload()
      await p.waitForSelector('.status')
      assert.doesNotMatch(await preview.innerText(), /Нове/)
      assert.equal(await p.locator('[data-do="exchangeDock"],[data-do="stalker"]').count(), 0)
      assert.deepEqual(await dock(), normal)
      await click('go:Модулі')
      assert.equal(await p.locator('[data-do="present"]').count(), 0)
      await click('go:Журнал')
      assert.equal(await p.locator('.feed .finding').count(), 14)
      assert.equal(await p.locator('.feed .journalTransfer').count(), 0)
      await capture('transfers')
      await p.locator('.finding .entry').first().click()
      assert.equal(await p.locator('dialog .journalTransfer').count(), 1)
      await capture('transfer-detail')
      await p.locator('dialog .journalTransfer').click()
      await p.waitForSelector('dialog .code')
      await capture('transfer-qr')
      await click('close')
      await click('go:Стан')
      await swipe('nav', 110, 0)
      await p.waitForSelector('.apps')
      await swipe('nav', -110, 0)
      await p.waitForSelector('.status')
      await click('flip:money')
      assert.match(await p.locator('[data-tile=money]').innerText(), /\+500/)
      await capture('reverse')
      await click('flip:money', 'edit', 'toggle:docs', 'size:money', 'side:money', 'previewLayout')
      assert.ok(await p.locator('dialog .wide.reverse').count())
      await click('close')
      assert.deepEqual(await order(), ['goal', 'money', 'docs'])
      await click('edit')
      const grip = p.locator('[data-order=money] .grip')
      const pos = await grip.boundingBox(),
        end = await p.locator('[data-order=goal]').boundingBox()
      await p.mouse.move(pos.x + 15, pos.y + 20)
      await p.mouse.down()
      await p.mouse.move(pos.x + 15, end.y + 18, { steps: 7 })
      await p.mouse.up()
      assert.equal(await p.locator('[data-order]').first().getAttribute('data-order'), 'money')
      await click('size:money', 'side:money', 'toggle:docs', 'saveLayout')
      await p.reload({ timeout: 60000 })
      await p.waitForSelector('.status')
      assert.deepEqual(await order(), ['money', 'goal'])
      assert.ok(await p.locator('.wide.reverse[data-tile=money]').count())
      for (const team of ['chem', 'bandit', 'ghost', 'free']) {
        await lab('team:' + team)
        await capture(team + '-layout')
      }
      assert.deepEqual(await order(), ['money', 'goal'])
      await click('go:Модулі', 'go:Журнал')
      await p.waitForSelector('.feed')
      await click('back', 'go:Стан')
      await click('edit', 'defaultLayout', 'saveLayout')
      await click('go:Модулі', 'go:Гаманець')
      await capture('wallet')
      await swipe('.passCard', -115, 0)
      assert.equal(await p.locator('.passCard.paper,button.passCard').count(), 0)
      await click('exchange', 'quote', 'convert')
      assert.match(await p.locator('article .entry').first().innerText(), /\+90/)
      await p.locator('article .entry').first().click()
      assert.match(await p.locator('dialog h1').innerText(), /\+90/)
      await click('close')
      assert.match(await p.locator('article .entry').first().innerText(), /\+90/)
      await click('go:Модулі', 'go:Спорядження')
      await capture('equipment')
      await click('physical')
      await p.fill('#physical', 'Ліхтар')
      await click('addPhysical')
      assert.deepEqual((await state()).physical, ['Ліхтар'])
      await click('go:Модулі', 'go:Досягнення')
      await capture('medal')
      await click('go:Модулі', 'go:Профіль')
      await capture('passport')
      await click('go:Стан')
      await swipe('#bar', 0, 100)
      await p.waitForSelector('dialog[open]')
      await click('close')
      for (const role of [1, 2, 3]) {
        await lab('role:' + role)
        await capture('desk' + role)
      }
      assert.deepEqual(errors, [])
      console.log(width, 'interaction baseline passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
