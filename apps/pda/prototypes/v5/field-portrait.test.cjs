const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const dir = process.argv[2]
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const width of [390, 320, 430]) {
      const p = await browser.newPage({
        viewport: { width, height: width * 2 + 95 },
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(5000)
      await p.route('https://mars.test/**', (r) =>
        r.fulfill({
          path:
            dir +
            (new URL(r.request().url()).pathname === '/'
              ? '/index.html'
              : new URL(r.request().url()).pathname)
        })
      )
      await p.addInitScript(() => localStorage.setItem('mars.v5.tactical', 'on'))
      await p.goto('https://mars.test/')
      const tap = async (...actions) => {
        for (const a of actions)
          await p
            .locator('[data-do="' + a + '"]:visible')
            .first()
            .tap()
      }
      const shot = async (name) => {
        await p.evaluate(() => document.fonts.ready)
        if (process.env.PREVIEW)
          await p
            .locator('#phone section')
            .screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }
      await tap('lab', 'team:chem', 'lab', 'sim', 'rad')
      await p.locator('output').waitFor({ state: 'hidden' })
      await shot('dashboard')
      const dimensions = await p.evaluate(() => {
        const el = (q) => document.querySelector(q)
        const box = (q) => el(q).getBoundingClientRect()
        const size = (q) => parseFloat(getComputedStyle(el(q)).fontSize)
        return {
          height: box('section').height,
          map: box('.embedded').height,
          title: size('.assignment strong'),
          label: size('.gauges small'),
          value: size('.gauges strong'),
          meta: size('.fieldSensor'),
          nav: size('nav button'),
          labelHeight: box('.gauges small').height,
          spare: box('nav').top - box('[data-tile=money]').bottom
        }
      })
      console.log(width, dimensions)
      assert.equal(dimensions.title, 16)
      assert.equal(dimensions.label, 13)
      assert.equal(dimensions.value, 15)
      assert.equal(dimensions.nav, 12)
      assert.equal(dimensions.meta, 12)
      assert.ok(dimensions.labelHeight < 19)
      assert.ok(dimensions.spare >= 0)
      assert.ok(dimensions.map >= width * (width === 320 ? 0.49 : 0.6))
      assert.equal(await p.locator('.fieldRadiation').count(), 1)
      assert.equal(await p.locator('.fieldEvents b').first().innerText(), '+5%')
      assert.deepEqual(await p.locator('[data-tile=docs] button').allTextContents(), ['Журнал'])
      await tap('flip:money')
      await shot('backs')
      await tap('flip:money')
      await tap('situation')
      await shot('warning')
      assert.equal(await p.locator('dialog[open]').count(), 1)
      await tap('close', 'go:Мапа')
      await shot('map')
      assert.equal(await p.locator('article .atlas:not(.embedded)').count(), 1)
      await tap('back')
      assert.equal(await p.locator('.fieldHome').count(), 1)
      assert.deepEqual(await p.locator('nav button').allTextContents(), ['Стан', 'Сканер', 'Модулі'])
      const shortcut = await p.locator('[data-tile=docs] button[data-do="go:Журнал"]').boundingBox()
      await p.touchscreen.tap(shortcut.x + shortcut.width - 15, shortcut.y + shortcut.height / 2)
      await shot('journal')
      assert.ok((await p.locator('.feed .finding').count()) > 0)
      assert.equal(await p.locator('.feed .journalTransfer').count(), 0)
      await p.locator('.finding .entry').first().click()
      await p.locator('dialog .journalTransfer').waitFor()
      await shot('journal-detail')
      await tap('close')
      await tap('back')
      assert.equal(await p.locator('.fieldHome').count(), 1)
      await tap('edit')
      assert.equal(await p.locator('[data-do="side:docs"]').count(), 0)
      await tap('size:docs')
      assert.equal(await p.locator('[data-do="side:docs"]').count(), 1)
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
