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
      p.setDefaultTimeout(4000)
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
          await p.locator('#phone').screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }
      const dock = async (second) =>
        assert.deepEqual(await p.locator('nav button').allTextContents(), [
          'Стан',
          ...(second ? [second] : []),
          'Сканер',
          'Модулі'
        ])
      const view = p.locator('article .viewport')
      const position = () => view.evaluate((v) => [v.scrollLeft, v.scrollTop])
      await dock('Мапа')
      await tap('go:Модулі', 'go:Налаштування', 'tactical')
      await dock()
      await shot('home')
      const status = p.locator('article .locationState')
      assert.equal(await status.innerText(), 'Без GPS')
      await p.context().grantPermissions(['geolocation'])
      const fix = (latitude, longitude) => p.context().setGeolocation({ latitude, longitude, accuracy: 15 })
      await fix(50.45, 30.52) // Kyiv
      await tap('layers', 'checkUkraine')
      await p.getByText('GPS · Україна', { exact: true }).waitFor()
      await fix(47.01, 28.86) // Chisinau, inside the bounding box but outside Ukraine
      const spoof = status.getByRole('img', { name: /можливий спуфінг/ })
      await spoof.waitFor()
      assert.equal(await status.innerText(), '')
      assert.ok((await status.boundingBox()).width <= 36)
      await shot('outside')
      if (width === 390) {
        for (const [w, h] of [
          [844, 390],
          [667, 375],
          [568, 320]
        ]) {
          await p.setViewportSize({ width: w, height: h })
          await shot('split-' + w)
          const map = await view.boundingBox(),
            rail = await p.locator('nav').boundingBox()
          const panel = await p.locator('article').boundingBox()
          const insets = await p
            .locator(
              '.status .gauges,.assignment .instrumentLabel,.assignment .dial>strong,.fieldEvents,.journalShortcut .instrumentLabel,[data-tile=money] button.dial>.instrumentLabel'
            )
            .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().left))
          assert.equal(insets.length, 6)
          assert.ok(
            insets.every((x) => Math.abs(x - panel.x - 14) < 1),
            JSON.stringify(insets)
          )
          assert.equal((await p.locator('#phone').boundingBox()).width, w)
          assert.equal(rail.width, 56)
          assert.ok(Math.abs(map.width / (map.width + panel.width) - 0.6) < 0.01)
          const title = await p.locator('.assignment strong').evaluate((el) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            return {
              size: parseFloat(getComputedStyle(el).fontSize),
              lines: range.getClientRects().length,
              bottom: el.getBoundingClientRect().bottom
            }
          })
          assert.ok(title.size >= 16 && title.size <= 17)
          assert.ok(title.bottom <= panel.y + panel.height)
          assert.equal(title.lines, w === 844 ? 1 : 2)
          assert.ok(rail.height > rail.width && map.x + map.width <= panel.x + 1)
          assert.ok(panel.x + panel.width <= rail.x + 1)
          await p.locator('article').evaluate((el) => (el.scrollTop = el.scrollHeight))
          assert.deepEqual(await view.boundingBox(), map)
          await shot('scroll-' + w)
          await p.locator('article').evaluate((el) => (el.scrollTop = 0))
        }
        await p.setViewportSize({ width, height: 844 })
      }
      await tap('go:Мапа')
      await spoof.waitFor()
      if (width === 390) {
        await p.setViewportSize({ width: 844, height: 390 })
        await spoof.waitFor()
        await shot('outside-landscape')
        await p.setViewportSize({ width, height: 844 })
      }
      await fix(44.95, 34.1) // Simferopol
      await p.getByText('GPS · Україна', { exact: true }).waitFor()
      await tap('back', 'layers', 'checkUkraine')
      assert.equal(await status.innerText(), 'Без GPS')
      await tap('zoom', 'layers', 'layer:1')
      // Complete the pan before changing dimensions. Chromium dispatches scroll asynchronously.
      await view.evaluate(
        (v) =>
          new Promise((resolve, reject) => {
            const x = Math.min(92, v.scrollWidth - v.clientWidth),
              y = Math.min(130, v.scrollHeight - v.clientHeight)
            const timer = setTimeout(() => reject(Error('Map pan did not settle at ' + [x, y])), 3000)
            function settled() {
              if (v.scrollLeft !== x || v.scrollTop !== y) return
              clearTimeout(timer)
              v.removeEventListener('scroll', settled)
              resolve()
            }
            if (v.scrollLeft === x && v.scrollTop === y) return settled()
            v.addEventListener('scroll', settled)
            v.scrollTo(x, y)
          })
      )
      const before = await position()
      assert.ok(before.every((n) => n > 0))
      if (width === 390) {
        await p.setViewportSize({ width: 844, height: 390 })
        await shot('zoomed')
        assert.match(await p.locator('.legend').innerText(), /Бази/)
        assert.equal(await p.locator('.land').evaluate((e) => e.style.width), '150%')
        await tap('layers')
        await shot('landscape-layers')
        await tap('close')
        await p.setViewportSize({ width, height: 844 })
        await shot('restored')
        assert.deepEqual(await position(), before)
      }
      await tap('go:Мапа')
      assert.equal(await p.locator('.embedded').count(), 0)
      assert.match(await p.locator('.legend').innerText(), /Бази/)
      assert.equal(await p.locator('.land').evaluate((e) => e.style.width), '150%')
      await shot('full')
      await tap('back')
      assert.deepEqual(await position(), before)
      await tap('layers')
      await shot('layers')
      await tap('layer:0', 'edit', 'toggle:map', 'saveLayout')
      await p.reload()
      await dock()
      assert.equal(await view.count(), 0)
      await tap('go:Модулі', 'go:Журнал')
      await shot('journal')
      await tap('go:Модулі')
      await shot('modules')
      await tap('go:Мапа')
      await p.goBack()
      await p.locator('.apps').waitFor()
      await tap('go:Налаштування')
      await shot('settings')
      await tap('tactical')
      await dock('Мапа')
      await tap('go:Модулі')
      assert.equal(await p.locator('.apps [data-do="go:Мапа"]').count(), 0)
      await p.close()
      console.log(width, 'field map passed')
    }
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    await p.route('https://mars.test/**', (r) =>
      r.fulfill({
        path:
          dir +
          (new URL(r.request().url()).pathname === '/' ? '/index.html' : new URL(r.request().url()).pathname)
      })
    )
    await p.addInitScript(() => {
      localStorage.setItem('mars.v5.tactical', 'on')
      localStorage.setItem('mars.v5.checkUkraine', 'on')
      navigator.geolocation.watchPosition = (ok, fail) => {
        window.report = ok
        fail({ code: 1 })
        return 42
      }
      navigator.geolocation.clearWatch = (id) => {
        window.stopped = id
      }
    })
    await p.goto('https://mars.test/')
    await p.getByText('GPS · доступ заборонено').waitFor({ timeout: 4000 })
    await p.evaluate(() =>
      window.report({ coords: { latitude: 47, longitude: 28 }, timestamp: Date.now() - 90000 })
    )
    assert.equal(await p.locator('.locationState').innerText(), 'Без даних GPS')
    await p.locator('nav [data-do="go:Модулі"]').click()
    assert.equal(await p.evaluate(() => window.stopped), 42)
  } finally {
    await browser.close()
  }
})()
