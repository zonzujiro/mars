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
      await click('go:Модулі', 'go:Гаманець')
      assert.equal(await p.locator('article [data-do="go:Сканер"]').count(), 0)
      await click('request')
      await p.fill('#price', '1e2')
      await click('offer')
      assert.ok(await p.locator('dialog #msg').isVisible())
      await p.fill('#price', '150')
      await p.press('#price', 'Enter')
      assert.equal(await p.evaluate(() => document.activeElement.id), 'reason')
      await p.fill('#reason', 'Ремонт рації')
      await p.locator('#reason').blur()
      await capture('request')
      await click('offer')
      assert.ok(await p.locator('dialog.fullpage .code').isVisible())
      await capture('requestQR')
      await click('close')
      assert.equal((await state()).cash, 1250)
      await click('exchange')
      const out = p.locator('input[name=direction][value=out]')
      await out.tap()
      assert.ok(await out.isChecked())
      await capture('exchange')
      await p.fill('#amount', '999999')
      await click('quote')
      assert.ok(await out.isChecked())
      await p.fill('#amount', '100')
      await click('quote')
      await capture('quote')
      assert.match(await p.locator('dialog').innerText(), /90.*готівкою/)
      await click('close')
      assert.equal((await state()).cash, 1250)
      await p.locator('article .entry').first().click()
      assert.match(await p.locator('.voucher.credit').innerText(), /\+500/)
      await capture('credit')
      await click('close', 'exchange')
      await p.fill('#amount', '1000')
      await click('quote', 'convert')
      assert.equal((await state()).cash, 2150)
      assert.equal('paper' in (await state()), false)
      await click('exchange')
      await out.tap()
      await click('quote', 'convert')
      assert.equal((await state()).cash, 2050)
      await p.locator('article .entry').first().click()
      assert.match(await p.locator('.voucher.debit').innerText(), /−100|-100/)
      await capture('debit')
      await click('close')
      await p.evaluate(() => {
        const key = 'mars.demo.v5.1',
          v = JSON.parse(localStorage.getItem(key))
        v.p.paper = 345
        const e = v.p.log.find((e) => e.k === 'cash')
        Object.assign(e, { paperBalance: 345, paperDelta: 90, detail: e.detail + ' · готівка 345 ₴' })
        localStorage.setItem(key, JSON.stringify(v))
      })
      await p.reload()
      await click('go:Модулі', 'go:Гаманець')
      assert.equal((await state()).cash, 2050)
      assert.doesNotMatch(await p.locator('article').innerText(), /345|Готівка/)
      await p.locator('article .entry').first().click()
      assert.doesNotMatch(await p.locator('.voucher').innerText(), /345/)
      await click('close')
      await click('go:Стан', 'lab', 'sim', 'hit')
      const linked = p.locator('.workbench .live')
      await linked.waitFor()
      assert.equal((await linked.innerText()).match(/Аномалія/g)?.length, 1)
      await capture('combined')
      await click('situation')
      await p.locator('dialog #now').waitFor()
      await click('close', 'notices')
      await p.locator('dialog .inbox').first().waitFor()
      await click('close', 'lab', 'sim', 'rad')
      assert.match(await linked.innerText(), /Радіація/)
      await capture('radiation')
      await click('lab', 'sim', 'reward')
      assert.match(await linked.innerText(), /Радіація/)
      assert.match(await p.locator('.noticeDeck').innerText(), /500/)
      await click('lab', 'sim', 'hit')
      await linked.waitFor()
      await click('go:Сканер')
      await capture('scanner-hazard')
      const scan = async (code, n) => {
        await click('samples', 'scan:' + code, 'close')
        const data = await state()
        assert.equal(data.steps[data.team] || 0, n, code)
      }
      const quest = async (n) => {
        await click('go:Стан', 'go:Завдання фракції')
        assert.equal(await p.locator('.questNode.complete').count(), n)
        assert.equal(await p.locator('.questNode:not(.complete)').count(), Number(n < 3))
        await capture('path' + n)
      }
      await click('lab', 'team:ghost', 'go:Сканер')
      await scan('KEY', 0)
      await scan('SHIFT', 0)
      await scan('SHIFT', 0)
      await scan('FREQ', 0)
      await quest(0)
      assert.equal(await p.locator('.questNode .entry').count(), 2)
      assert.doesNotMatch(await p.locator('.questNode').innerText(), /Бірка від ключа/)
      await click('go:Сканер')
      await scan('POST', 1)
      await scan('POST', 1)
      await quest(1)
      assert.equal(await p.locator('.recent .entry').filter({ hasText: 'Журнал чергового' }).count(), 1)
      assert.match(await p.locator('.activeStep').innerText(), /Бірка від ключа/)
      await click('go:Сканер')
      await scan('LAB', 2)
      await scan('DESK', 2)
      await quest(2)
      assert(
        await button('report').evaluate(
          (el) =>
            el.getBoundingClientRect().bottom < document.querySelector('nav').getBoundingClientRect().top
        )
      )
      await p.locator('.questNode summary').first().click()
      assert.equal(await p.locator('.questNode details[open] .entry:visible').count(), 2)
      await click('go:Сканер')
      await scan('HQ', 3)
      await quest(3)
      await click('go:Сканер')
      await scan('KEY', 3)
      await click('go:Модулі', 'go:Досягнення')
      const credit = await p.locator('article .entry strong').allTextContents()
      assert.deepEqual(credit.slice(0, 3), ['Записка змінника', 'Бірка від ключа', 'Знімок табору'])
      await capture('credited')
      for (const step of [0, 1, 2, 3]) {
        await p.evaluate((step) => {
          const key = 'mars.demo.v5.1',
            v = JSON.parse(localStorage.getItem(key))
          v.p.steps[v.p.team] = step
          if (step === 2)
            v.p.log.unshift({
              k: 'doc',
              t: 'Протокол',
              detail: 'Демо',
              original: true,
              advanced: true,
              code: 'LAB',
              team: v.p.team,
              time: v.p.clock,
              id: 'test-lab'
            })
          v.p.alerts = []
          v.p.zone = ''
          localStorage.setItem(key, JSON.stringify(v))
        }, step)
        await p.reload()
        await p.locator('.status').waitFor()
        for (const sel of ['.assignment', '.mission']) {
          if (sel === '.mission') await click('go:Завдання фракції')
          assert.equal(await p.locator(sel + ' .steps i:not(.current)').count(), step)
          assert.equal(await p.locator(sel + ' .steps .current').count(), step === 3 ? 0 : 1)
        }
        await capture('step' + step)
        assert.equal(await p.locator('[data-do="go:Сканер"]:visible').count(), 1)
        assert.equal(await p.locator('nav [data-do="go:Сканер"]').count(), 1)
        assert.equal(await p.locator('article [data-do=report]').count(), step === 2 ? 1 : 0)
        if (step === 2) {
          assert(
            await button('report').evaluate(
              (el) =>
                getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                el.offsetHeight >= 44 &&
                el.offsetWidth < el.parentElement.clientWidth * 0.65
            )
          )
          await click('report')
          await p.locator('dialog .code').waitFor()
          await capture('quest-report')
          await click('close')
        }
      }
      assert.deepEqual(errors, [])
      console.log(width, 'alert targets, receipts and four mission states passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
