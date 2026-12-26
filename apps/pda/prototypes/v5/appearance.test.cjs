const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const dir = process.argv[2]
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390]
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        serviceWorkers: 'block',
        reducedMotion: width === 320 ? 'reduce' : 'no-preference'
      })
      p.setDefaultTimeout(4000)
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      await p.route('https://mars.test/**', (r) => {
        const path = new URL(r.request().url()).pathname
        return r.fulfill({ path: dir + (path === '/' ? '/index.html' : path) })
      })
      const button = (a) => p.locator('[data-do="' + a + '"]:visible').first()
      const click = async (...actions) => {
        for (const a of actions) await button(a).click()
      }
      const shot = async (label) => {
        await p.evaluate(() => document.fonts.ready)
        assert.ok(
          await p.evaluate(() =>
            [...document.querySelectorAll('article,.sheetBody')].every(
              (el) => el.scrollWidth <= el.clientWidth + 1
            )
          ),
          label
        )
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + label + '.png' })
      }
      await p.goto('https://mars.test/')
      await p.waitForSelector('.status')
      const faction = await p.locator('body').getAttribute('data-skin')
      await p.keyboard.press('q')
      await click('go:Налаштування')
      if (width === 390 && (await button('fullscreen').count())) {
        await click('fullscreen')
        await p.waitForFunction(() => !!document.fullscreenElement)
        await click('fullscreen')
        await p.waitForFunction(() => !document.fullscreenElement)
      }
      await click('appearance')
      await shot('theme')
      await p.keyboard.press('e')
      assert.equal(await p.locator('dialog[open]').count(), 1)
      assert.equal(
        await p.locator('.themeChoices button').count(),
        ['ghost', 'chem', 'will', 'duty'].includes(faction) ? 8 : 7
      )
      await click('theme:artifact')
      await p.reload()
      await p.waitForSelector('#phone[data-theme=artifact] .status')
      assert.equal(await p.locator('body').getAttribute('data-skin'), faction)
      await p.keyboard.press('e')
      await p.waitForSelector('nav .active[data-do="go:Мапа"]')
      await p.keyboard.press('q')
      await click('go:Гаманець')
      await shot('wallet')
      const animation = () =>
        p.locator('.passCard').evaluate((el) => getComputedStyle(el, '::after').animationName)
      assert.equal(await animation(), width === 320 ? 'none' : 'artifactPulse')
      await click('go:Модулі', 'go:Налаштування', 'appearance', 'theme:duga', 'simpleDisplay')
      await shot('plain')
      await click('go:Модулі', 'go:Гаманець')
      assert.equal(await animation(), 'none')
      assert.equal(await p.locator('.passCard .art').isVisible(), false)
      await click('go:Модулі', 'go:Налаштування', 'simpleDisplay', 'tactical')
      await p.keyboard.press('q')
      await click('go:Гаманець')
      await shot('duga')
      assert.equal(await animation(), width === 320 ? 'none' : 'dugaSweep')
      await click('go:Модулі', 'go:Налаштування', 'appearance')
      await p.evaluate(() => {
        Storage.prototype.setItem = () => {
          throw Error('read only')
        }
      })
      await click('theme:classic')
      await p.getByText('Оформлення діє лише до перезавантаження').waitFor()
      await shot('denied')
      assert.deepEqual(errors, [])
      await p.close()
      console.log('Appearance checks passed', width)
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
