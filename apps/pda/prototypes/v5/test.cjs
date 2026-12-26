const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390, 1366, 320]) {
      const p = await browser.newPage({ viewport: { width, height: 844 } })
      p.setDefaultTimeout(2600)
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
      await p.goto(live ? dir : 'https://mars.test/', { timeout: 60000 })
      const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('mars.demo.v5.1')).p)
      async function click(...args) {
        for (const x of args) {
          const sel = x === 'mock' ? '[data-do^="mock:"]' : '[data-do="' + x + '"]'
          if (
            width <= 1000 &&
            (await p.locator('aside ' + sel).count()) &&
            !(await p.locator(sel + ':visible').count())
          ) {
            await p.locator('header [data-do="lab"]').click()
            if (await p.locator('#sim ' + sel).count()) await p.locator('#lab [data-do="sim"]').click()
          }
          await p
            .locator(sel + ':visible')
            .first()
            .click()
        }
      }
      await p.waitForSelector('.tiles')
      await p.evaluate(() => document.fonts.ready)
      assert.equal(await p.locator('.tile').count(), 3)
      assert.equal(await p.locator('.fieldOrder .progress .current').count(), 1)
      assert.ok(
        await p
          .locator('.fieldOrder')
          .evaluate(
            (el) =>
              getComputedStyle(el).backgroundImage.includes('url(') &&
              el.offsetWidth >= el.closest('.tiles').clientWidth - 2 &&
              el.offsetHeight >= 140
          )
      )
      assert(
        await p
          .locator('.fieldOrder')
          .evaluate(
            (t) =>
              t.getBoundingClientRect().bottom <= document.querySelector('nav').getBoundingClientRect().top
          )
      )
      await p.locator('output').waitFor({ state: 'hidden', timeout: 5000 })
      await p.screenshot({ path: process.env.PREVIEW + width + '.png' })
      const top = () => p.locator('.status').evaluate((el) => el.getBoundingClientRect().top)
      const y = await top()
      await click('reward')
      assert((await top()) > y)
      await click('notices', 'read')
      assert.equal(await top(), y)
      await click(
        'flip:hp',
        'edit',
        'toggle:docs',
        'toggle:time',
        'close',
        'flip:money',
        'go:Мапа',
        'zoom',
        'go:Сканер',
        'samples',
        'scan:POST',
        'close',
        'go:Стан'
      )
      assert.equal(await p.locator('.fieldOrder strong').textContent(), 'Передати протокол керівнику')
      await click('go:Сканер', 'samples', 'scan:LAB', 'close', 'go:Стан')
      assert.equal(await p.locator('.fieldOrder strong').textContent(), 'Передати протокол керівнику')
      await click('go:Сканер', 'samples', 'scan:HQ', 'close')
      assert.equal((await state()).steps.free, 3)
      await click('samples', 'scan:SALE', 'buy', 'close')
      assert.equal((await state()).cash, 1850)
      await click(
        'go:Модулі',
        'go:Спорядження',
        'use:0',
        'applyItem:0',
        'die',
        'dead',
        'jump',
        'base:free',
        'jump'
      )
      assert.equal((await state()).cash, 1850)
      await click(
        'team:bandit',
        'role:2',
        'stock:MED',
        'offer',
        'mock',
        'role:1',
        'invite',
        'close',
        'role:3',
        'go:Модулі',
        'go:Профіль',
        'end'
      )
      await p.locator('.holdEnd').press('Space', { delay: 3200, timeout: 6000 })
      await click('new')
      await p.fill('#name', 'Верес')
      await click('save', 'demoActivate')
      await p.locator('.ceremony').waitFor({ state: 'hidden', timeout: 5000 })
      assert.equal((await state()).cash, 0)
      assert.equal((await state()).team, 'free')
      await click('rad', 'hit', 'storm', 'base:free', 'tick', 'tick', 'tick')
      assert(!(await state()).dead)
      await click('go:Модулі', 'go:Хронологія', 'archive', 'old:0')
      assert.deepEqual(errors, [])
      console.log(width, 'passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
