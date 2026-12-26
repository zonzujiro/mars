const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const dir = process.argv[2]
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const width of [390, 320, 430]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 320 ? 680 : 844 },
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      })
      await p.route('https://mars.test/**', (r) =>
        r.fulfill({
          path:
            dir +
            (new URL(r.request().url()).pathname === '/'
              ? '/index.html'
              : new URL(r.request().url()).pathname)
        })
      )
      await p.goto('https://mars.test/')
      const tap = (id) =>
        p
          .locator('[data-do="' + id + '"]:visible')
          .first()
          .tap({ timeout: 4000 })
      const shot = async (name) => {
        await p.evaluate(() => document.fonts.ready)
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }
      for (const team of ['free', 'ghost', 'bandit', 'chem']) {
        await tap('lab')
        await tap('team:' + team)
        await shot(team)
        const color = (sel) =>
          p
            .locator(sel)
            .first()
            .evaluate((el) => getComputedStyle(el).color)
        const cool = team === 'chem' || team === 'free'
        const accent = cool ? 'rgb(82, 222, 237)' : 'rgb(255, 182, 56)'
        assert.equal(await color('.workbench [data-do=edit]'), accent)
        assert.equal(await color('#phone nav button.active'), cool ? accent : 'rgb(255, 189, 80)')
        const css = (sel, key, pseudo = null) =>
          p
            .locator(sel)
            .first()
            .evaluate((el, [key, pseudo]) => getComputedStyle(el, pseudo)[key], [key, pseudo])
        // Check the painted path, including Stalker replacements for outline symbols.
        const iconInk = (selector) =>
          p
            .locator(selector)
            .first()
            .evaluate((svg) => {
              const path = [...svg.querySelectorAll('path')].find(
                (el) => getComputedStyle(el).display !== 'none'
              )
              const style = getComputedStyle(path || svg)
              return style.fill === 'none' ? style.stroke : style.fill
            })
        assert.equal(await iconInk('#phone nav button.active svg'), await color('#phone nav button.active'))
        if (cool) {
          assert.equal(await iconInk('.workbench [data-do=edit] svg'), accent)
          assert.equal(await iconInk('.faceTurn svg'), accent)
          await tap('go:Завдання фракції')
          assert.equal(await color('.mission small'), accent)
          assert.equal(await css('.mission .progress i.current', 'backgroundColor', '::before'), accent)
          await tap('go:Сканер')
          assert.equal(await color('.scannerActions [data-do=manual] svg'), accent)
          await tap('manual')
          await shot(team + '-manual')
          assert.equal(await css('dialog[open]', 'backgroundColor'), 'rgb(12, 20, 25)')
          assert.equal(await css('dialog[open] input', 'outlineColor'), accent)
          await tap('close')
        }
        await tap('go:Модулі')
        await shot(team + '-modules')
        if (cool) {
          assert.equal(await color('#phone nav button.active'), accent)
          assert.equal(
            await p
              .locator('#phone article')
              .first()
              .evaluate((el) => getComputedStyle(el).backgroundColor),
            'rgb(12, 20, 25)'
          )
          await tap('go:Гаманець')
          assert.equal(await color('.walletActions button'), accent)
          assert.equal(await iconInk('.walletActions button svg'), accent)
          await tap('request')
          await shot(team + '-request')
          assert.equal(
            await p
              .locator('dialog[open] .moneyValue input')
              .evaluate((el) => getComputedStyle(el).backgroundColor),
            'rgb(25, 37, 43)'
          )
          assert.equal(
            await p
              .locator('dialog[open] .primary')
              .first()
              .evaluate((el) => getComputedStyle(el).backgroundColor),
            accent
          )
          await tap('close')
        }
        await tap('go:Стан')
      }
      const readings = p.locator('.status .reading')
      const [hp, dose] = await readings.evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().toJSON())
      )
      assert.ok(hp.bottom <= dose.top)
      await tap('go:Завдання фракції')
      await shot('objective')
      await p.locator('article .workbench .tiles').waitFor({ state: 'hidden', timeout: 3000 })
      await tap('go:Стан')
      await shot('returned')
      await tap('lab')
      await tap('sim')
      await tap('reward')
      await tap('notices')
      await shot('center')
      assert.equal(
        await p
          .locator('.noticeMeta svg')
          .first()
          .evaluate((el) => getComputedStyle(el).color),
        'rgb(82, 222, 237)'
      )
      assert.equal(
        await p
          .locator('.noticeCenter .inbox')
          .first()
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        'rgba(32, 50, 59, 0.937)'
      )
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
