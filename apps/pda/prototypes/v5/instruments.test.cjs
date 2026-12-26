const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const mode = 'tactical'
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390, 320, 430]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 320 ? 680 : 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(4000)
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
      const click = async (...args) => {
        for (const a of args)
          await p
            .locator('[data-do="' + a + '"]:visible')
            .first()
            .tap()
      }
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready)
        await p.screenshot({ path: process.env.PREVIEW + width + '-panel-' + n + '.png' })
      }
      await click('lab', mode)
      await p.locator('.gauges').waitFor()
      await shot('initial')
      await click('go:Гаманець')
      await p.locator('article .entry').first().tap()
      await shot('receipt')
      await click('close', 'go:Стан')
      const pair = ['money', 'docs']
      for (const team of ['free', 'ghost', 'chem', 'bandit']) {
        await click('lab', 'team:' + team)
        await shot(team)
        const ghost = team === 'ghost' || team === 'bandit'
        assert.equal(
          await p.locator('nav button.active').evaluate((el) => getComputedStyle(el).color),
          ghost ? 'rgb(255, 189, 80)' : 'rgb(85, 143, 255)'
        )
        assert.equal(
          await p.locator('article').evaluate((el) => getComputedStyle(el).backgroundColor),
          ghost ? 'rgb(21, 20, 19)' : 'rgb(18, 22, 26)'
        )
        if (ghost) {
          assert.equal(
            await p.locator('#bar .fieldName').evaluate((el) => getComputedStyle(el).color),
            'rgb(255, 182, 56)'
          )
          await click('go:Журнал')
          await shot(team + '-journal')
          await click('back')
          await p.setViewportSize({ width: 844, height: 390 })
          await shot(team + '-landscape')
          assert.equal(
            await p.locator('nav button.active').evaluate((el) => getComputedStyle(el).color),
            'rgb(255, 189, 80)'
          )
          await p.setViewportSize({ width, height: width === 320 ? 680 : 844 })
          await click('edit')
          await shot(team + '-editor')
          await click('close')
        }
        if (mode === 'tactical')
          assert.ok(
            await p
              .locator('article .readout')
              .evaluateAll((items) =>
                items.every(
                  (e) =>
                    getComputedStyle(e).borderRadius === '0px' && getComputedStyle(e).boxShadow === 'none'
                )
              )
          )
        assert.deepEqual(
          await p.locator('article [data-tile]').evaluateAll((els) => els.map((e) => e.dataset.tile)),
          ['map', 'hp', 'goal', 'time', ...pair]
        )
        assert.equal(await p.locator('article .art,article .readout img').count(), 0)
        assert.equal(await p.locator('article .gauges:visible strong').count(), 3)
        assert.equal(await p.locator('article .readout .turn').count(), 2)
        assert.equal(await p.locator('article').evaluate((a) => a.scrollWidth > a.clientWidth), false)
        if (team === 'chem') await click('edit', 'toggle:dose', 'saveLayout')
        if (team === 'chem')
          assert.equal(
            await p.locator('[data-tile=dose]').evaluate((e) => getComputedStyle(e, '::before').content),
            'none'
          )
        if (team === 'bandit') await click('edit', 'toggle:gear', 'saveLayout')
        if (team === 'bandit') assert.equal(await p.locator('.stock b').count(), 2)
        for (const k of ['hp', ...pair]) {
          const flip = p.locator('[data-do="flip:' + k + '"]')
          if (['gear', 'map', 'docs'].includes(k)) {
            assert.equal(await flip.count(), 0)
            continue
          }
          const el = p.locator('[data-tile="' + k + '"]')
          const before = await el.innerText()
          const height = (await el.boundingBox()).height
          const header = await p.locator('#bar').innerText()
          await flip.tap()
          assert.notEqual(await el.innerText(), before)
          assert.equal(await p.locator('#bar').innerText(), header)
          assert(Math.abs((await el.boundingBox()).height - height) < 1, k)
        }
        await shot(team + '-back')
        assert.equal(await p.locator('article .gauges:visible').count(), 0)
      }
      await click('edit', 'toggle:time', 'toggle:time', 'previewLayout')
      await shot('editor')
      await click('saveLayout')
      await p.reload()
      assert.equal(await p.locator('body.tactical').count(), Number(mode === 'tactical'))
      await p.locator('[data-tile=time]').waitFor()
      await click('lab', mode)
      assert.equal(await p.locator('article [data-tile=time]').count(), 0)
      await click('lab', mode, 'lab', 'sim', 'connect')
      await shot('offline')
      assert.match(await p.locator('.status').innerText(), /Останні дані/)
      await click('lab', 'sim', 'connect', 'lab', 'team:chem', 'lab', 'sim', 'rad')
      await shot('hazard')
      const objective = await p.locator('.assignment strong').boundingBox()
      assert.ok(objective.y + objective.height <= (await p.locator('nav').boundingBox()).y)
      assert.match(await p.locator('[data-tile=dose]').innerText(), /5%/)
      await click('edit', 'size:dose', 'size:dose', 'saveLayout')
      assert.equal(await p.locator('[data-do="flip:dose"]').count(), 0)
      assert.equal(await p.locator('[data-tile=dose] .instrumentLabel').count(), 2)
      assert.deepEqual(errors, [])
      console.log(width, mode + ' passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
