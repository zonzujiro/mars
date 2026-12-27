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
      for (const team of ['ghost', 'chem', 'bandit', 'free']) {
        await lab('team:' + team)
        await click('die', 'dead')
        await capture(team + '-search')
        assert.equal(await p.locator('.revClock').innerText(), '01:00')
        await click('search', 'lab', 'sim', 'jump')
        assert.equal(await p.locator('.revClock').innerText(), '00:00')
        await click('search')
        await capture(team + '-travel')
        await click('lab', 'sim', 'base:' + team)
        assert.equal(await p.locator('.revClock').innerText(), '00:30')
        await click('lab', 'sim', 'run')
        await p.waitForFunction(() => document.querySelector('.revClock')?.innerText === '00:29')
        await capture(team + '-return')
        await click('lab', 'sim', 'run')
        assert.equal(await p.locator('article [data-do=jump],#bar:visible,nav:visible').count(), 0)
        await click('lab', 'sim', 'jump')
        assert.equal((await state()).dead, false)
        await click('lab', 'sim', 'safe')
      }
      assert.deepEqual(errors, [])
      console.log(width, 'four factions passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
