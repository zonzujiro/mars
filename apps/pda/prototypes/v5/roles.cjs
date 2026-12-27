const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390]) {
      const p = await browser.newPage({ viewport: { width, height: 844 } })
      p.setDefaultTimeout(5000)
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
      for (let i = 0; i < 4; i++) {
        if (i) {
          await p.evaluate(() => localStorage.clear())
          await p.reload()
          await p.waitForSelector('.tiles')
        }
        await click('role:3', 'new')
        await p.fill('#name', 'Тест' + i)
        await p.check('#team input[value="' + ['free', 'ghost', 'bandit', 'chem'][i] + '"]')
        await click('save', 'role:' + i)
        if (i === 1) await click('invite', 'close', 'go:Сканер')
        if (i === 2) {
          await click('stock:SECRET')
          await p.fill('#reason', 'Код доступу')
          await p.fill('#secret', 'Східні двері')
          await click('offer', 'mock')
        }
        if (i === 3) await click('bonus', 'bonusSave')
        await click(
          'go:Сканер',
          'samples',
          'scan:MED',
          'take',
          'go:Сканер',
          'samples',
          'scan:MED',
          'close',
          'samples',
          'scan:SHARE',
          'close',
          'samples',
          'scan:LAB',
          'close',
          'samples',
          'scan:HQ',
          ...(i === 2 ? [] : ['close']),
          'go:Стан'
        )
        const a = await state()
        assert.equal(a.items.length, 1)
        if (i === 2) {
          assert.equal(a.steps[a.team] ?? 0, 0)
          assert(!a.log.some((e) => e.k === 'goal'))
          assert(a.log.some((e) => e.k === 'doc' && e.code === 'LAB'))
          assert.equal(await p.locator('[data-tile=goal]').count(), 0)
        } else assert.equal(a.steps[a.team], 3)
        console.log(
          i,
          a.team,
          a.steps[a.team],
          a.cash,
          a.items.length,
          await p.evaluate(() => [
            document.querySelector('.tiles').getBoundingClientRect().top,
            document.querySelector('nav').getBoundingClientRect().top
          ])
        )
        assert(
          await p
            .locator('.status')
            .evaluate(
              (t) =>
                t.getBoundingClientRect().bottom < document.querySelector('nav').getBoundingClientRect().top
            )
        )
        await click('notices', 'read', 'rad', 'storm', 'tick', 'tick', 'tick')
        assert((await state()).dead)
        await click('jump', 'base:' + a.team, 'jump', 'go:Модулі', 'go:Профіль')
        if (i !== 0) await click('leave', 'join:free')
        await click('go:Модулі', 'go:Профіль', 'end', 'close')
      }
      console.log('all roles', errors)
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
