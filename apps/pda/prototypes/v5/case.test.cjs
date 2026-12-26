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
      await p.locator('output').waitFor({ state: 'hidden' })
      await p.waitForSelector('body[data-look=stalker] .status')
      const bezel = p.locator('#case')
      const box = await bezel.boundingBox()
      const captures = new Set()
      const label = bezel.locator('.callsignTape span')
      await click('go:Профіль', 'profile')
      await p.fill('#name', '')
      await click('save')
      assert.equal(await label.textContent(), 'Сокіл')
      await p.fill('#name', 'Північно-західний дозорний')
      await click('save')
      await p.evaluate(() => document.fonts.ready)
      await bezel.screenshot({ path: process.env.PREVIEW + width + '-long-tape.png' })
      assert.ok((await label.boundingBox()).width < box.width * 0.55)
      await click('profile')
      await p.fill('#name', 'Вовк')
      await p.screenshot({ path: process.env.PREVIEW + width + '-tape-edit.png' })
      await click('save')
      await p.reload()
      await label.waitFor()
      assert.equal(await label.textContent(), 'Вовк')
      for (const team of ['free', 'ghost', 'chem', 'bandit']) {
        await lab('team:' + team)
        assert.equal(await label.isVisible(), team === 'free')
        if (team === 'free') assert.equal(await label.textContent(), 'Вовк')
        const url = await bezel.evaluate(async (el) => {
          const img = new Image()
          img.src = getComputedStyle(el).backgroundImage.match(/url\("([^"]+)"\)/)[1]
          await img.decode()
          return img.src
        })
        assert.ok(url.endsWith('/' + team + '-bezel.webp'))
        assert.deepEqual(await bezel.boundingBox(), box)
        assert.equal((await p.locator('#phone section').boundingBox()).width, width)
        for (const side of ['::before', '::after']) {
          const rail = await p.locator('#phone').evaluate((el, side) => {
            const style = getComputedStyle(el, side)
            return [style.width, style.pointerEvents, style.content]
          }, side)
          assert.deepEqual(rail, ['4px', 'none', '""'])
        }
        await p.screenshot({ path: process.env.PREVIEW + width + '-rails-' + team + '.png' })
        captures.add(
          (
            await bezel.screenshot({ path: process.env.PREVIEW + width + '-bezel-' + team + '.png' })
          ).toString('base64')
        )
      }
      assert.equal(captures.size, 4)
      assert.deepEqual(errors, [])
      await p.evaluate(() => {
        const key = 'mars.demo.v5.1',
          data = JSON.parse(localStorage.getItem(key))
        data.p.hp = 100
        data.p.rad = 0
        localStorage.setItem(key, JSON.stringify(data))
      })
      await p.reload()
      await p.waitForSelector('.status')
      await p.evaluate(() => document.fonts.ready)
      if (process.argv[3] !== 'reference') {
        const readout = p.locator('.status .reading b').first()
        await readout.waitFor({ state: 'visible' })
        assert.equal(await readout.innerText(), '100%')
        assert.ok(await readout.evaluate((el) => el.scrollWidth <= el.parentElement.clientWidth + 1))
        await p.screenshot({ path: process.env.PREVIEW + width + '-readout.png' })
      }
      console.log(width, 'bezel and readouts', process.argv[3] || 'passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
