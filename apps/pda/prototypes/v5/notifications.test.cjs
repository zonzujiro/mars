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
        reducedMotion: width === 390 ? 'no-preference' : 'reduce',
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(4200)
      const errors = []
      p.on('response', (r) => {
        if (r.status() >= 400 && r.request().resourceType() === 'image') errors.push(r.url())
      })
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
      await p.locator('output').waitFor({ state: 'hidden' })
      await click('lab', 'sim', 'base:ghost')
      assert.equal(await p.locator('.live').count(), 0)
      assert.doesNotMatch(await p.locator('article').innerText(), /Адмінка/)
      await capture('base')
      await click('lab', 'sim', 'shelter')
      assert.equal(await p.locator('.live').count(), 0)
      await click(
        'lab',
        'sim',
        'rad',
        'lab',
        'sim',
        'half',
        'lab',
        'sim',
        'reward',
        'lab',
        'sim',
        'half',
        'lab',
        'sim',
        'hit',
        'lab',
        'sim',
        'half',
        'lab',
        'sim',
        'storm',
        'lab',
        'sim',
        'rad'
      )

      const swipe = async (selector, direction) => {
        const r = await p.locator(selector).first().boundingBox()
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2
        await p.mouse.move(x, y)
        await p.mouse.down()
        await p.mouse.move(x + direction * 100, y, { steps: 8 })
        await p.mouse.up()
      }
      await capture('stack')
      assert.match(await p.locator('.noticeDeck').innerText(), /Аномалія/)
      const scroll = await p.locator('article').evaluate((el) => el.scrollTop)
      await click('notices')
      assert(
        await p.locator('#shade').evaluate((el) => {
          const r = el.getBoundingClientRect(),
            s = el.parentElement.getBoundingClientRect()
          return (
            getComputedStyle(el).backdropFilter.includes('blur') &&
            r.height >= s.height - 2 &&
            r.width >= s.width - 2
          )
        })
      )
      assert(
        await p
          .locator('dialog[open],dialog .sheetHead,dialog .sheetBody')
          .evaluateAll(
            (els) =>
              els.length === 3 &&
              els.every((el) => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)')
          )
      )
      assert.equal(await p.locator('.inbox').count(), 2)
      assert.equal(await p.locator('.inbox').filter({ hasText: 'Опромінення' }).count(), 0)
      assert(
        await p
          .locator('.inbox')
          .evaluateAll((cards) =>
            cards.every(
              (c, i) =>
                getComputedStyle(c).backgroundColor !== 'rgba(0, 0, 0, 0)' &&
                (!i || c.getBoundingClientRect().top > cards[i - 1].getBoundingClientRect().bottom)
            )
          )
      )
      await p.locator('dialog').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await capture('center')
      const session = await p.context().newCDPSession(p)
      const up = async (type, y) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: width / 2, y }] : [] })
      await p.locator('.sheetBody').evaluate((el) => (el.scrollTop = el.scrollHeight))
      const y = (await p.locator('.inbox').last().boundingBox()).y + 50
      await up('touchStart', y)
      await up('touchMove', y - 85)
      await up('touchEnd')
      await p.locator('dialog').waitFor({ state: 'hidden' })
      await click('notices')
      assert.equal(await p.locator('.inbox').count(), 2)
      await p.locator('dialog').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await swipe('.inbox', -1)
      assert.equal(await p.locator('.inbox').count(), 1)
      await p.locator('.inbox .link').first().click()
      await click('close')
      await p.locator('dialog').waitFor({ state: 'hidden' })
      assert.equal(await p.locator('article').evaluate((el) => el.scrollTop), scroll)
      await click('lab', 'sim', 'reward', 'lab', 'sim', 'hit')
      await swipe('.noticeDeck', 1)
      assert.equal(await p.locator('dialog[open]').count(), 0)
      assert.equal((await state()).alerts.length, 1)
      const log = (await state()).log
      await click('go:Модулі', 'notices', 'read', 'go:Стан')
      await p.reload()
      await p.waitForSelector('.live')
      assert.match(await p.locator('.live').innerText(), /викиду/)
      assert.equal(await p.locator('.noticeDeck').count(), 0)
      assert.deepEqual((await state()).log, log)
      await click('go:Модулі', 'notices')
      await p.locator('dialog').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await capture('empty')
      assert.equal(await p.locator('[data-do=read]:visible').count(), 0)
      await click('close', 'go:Стан', 'lab', 'sim', 'base:ghost')
      assert.match(await p.locator('.live').innerText(), /захищені/)
      await capture('protected')
      await click('lab', 'sim', 'tick', 'lab', 'sim', 'tick')
      assert.equal(await p.locator('.live').count(), 0)
      assert.equal((await state()).alerts.length, 1)
      assert.match(await p.locator('.noticeDeck').innerText(), /Викид минув/)
      await capture('allclear')
      await click('notices', 'read', 'lab', 'sim', 'battery')
      assert.match(await p.locator('.live').innerText(), /10%/)
      await click(
        'lab',
        'sim',
        'battery',
        'lab',
        'sim',
        'wound',
        'situation',
        'bandage',
        'lab',
        'sim',
        'tick'
      )
      assert.equal((await state()).alerts.length, 0)
      await click('lab', 'sim', 'connect', 'lab', 'sim', 'connect')
      assert.equal((await state()).alerts.length, 0)
      await click('lab', 'sim', 'connect', 'lab', 'sim', 'hit', 'lab', 'sim', 'rad', 'lab', 'sim', 'connect')
      assert.equal((await state()).alerts.length, 1)
      assert.match(await p.locator('.noticeDeck').innerText(), /За час без/)
      await click('notices', 'read', 'lab', 'sim', 'safe', 'lab', 'sim', 'samples', 'scan:POST', 'close')
      assert.equal((await state()).alerts.length, 0)
      await click('lab', 'sim', 'samples', 'scan:LAB', 'close')
      assert.equal((await state()).alerts.length, 1)
      assert.match(await p.locator('.noticeDeck').innerText(), /Дослідник/)
      await capture('achievement')
      await click('lab', 'sim', 'samples', 'scan:HQ', 'close')
      assert.equal((await state()).alerts.length, 2)
      assert.match(await p.locator('.noticeDeck').innerText(), /Завдання виконано/)
      await click('lab', 'sim', 'rad')
      const top = await p.locator('article').evaluate((el) => {
        el.scrollTop = 90
        return el.scrollTop
      })
      await click('lab', 'sim', 'reward')
      assert.equal(await p.locator('article').evaluate((el) => el.scrollTop), top)
      if (width === 390) {
        const old = await state()
        await p.evaluate(() => {
          const key = 'mars.demo.v5.1',
            data = JSON.parse(localStorage.getItem(key))
          delete data.p.noticeVersion
          data.p.alerts.push(data.p.log.find((e) => e.hazard === 'Радіація').id)
          localStorage.setItem(key, JSON.stringify(data))
        })
        await p.reload()
        assert.deepEqual((await state()).log, old.log)
        assert.deepEqual((await state()).alerts, old.alerts)
        await p.evaluate(() => {
          window.saveMethod = Storage.prototype.setItem
          Storage.prototype.setItem = () => {
            throw Error('Quota')
          }
        })
        await click('lab', 'sim', 'safe', 'lab', 'sim', 'tick')
        await p.locator('#storageWarning').waitFor()
        await p.evaluate(() => {
          Storage.prototype.setItem = window.saveMethod
        })
        await click('lab', 'sim', 'tick')
        assert.equal(await p.locator('#storageWarning').count(), 0)
        await click(
          'notices',
          'read',
          'lab',
          'sim',
          'rules',
          'mode:sensor',
          'lab',
          'sim',
          'storm',
          'lab',
          'sim',
          'shelter'
        )
        for (let i = 0; i < 5; i++) await click('lab', 'sim', 'tick')
        assert.match(await p.locator('.live').innerText(), /Залишайтеся/)
        assert.equal((await state()).alerts.length, 0)
        await click('lab', 'sim', 'safe', 'lab', 'sim', 'tick')
        assert.match(await p.locator('.live').innerText(), /Від викиду/)
        assert.equal((await state()).alerts.length, 0)
      }
      assert.deepEqual(errors, [])
      console.log(width, 'individual cards, swipe, clearance, history passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
