const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const dir = process.argv[2],
  live = dir.startsWith('https:')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: 'block',
      reducedMotion: 'reduce'
    })
    p.setDefaultTimeout(6000)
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
    await p.goto(live ? dir : 'https://mars.test/', { timeout: 45000 })
    const rotate = p.locator('#lab #rotatePreview')
    const shot = async (n) => {
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + n + '.png' })
    }
    const click = async (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .click()
    await p.locator('nav button').first().waitFor()
    assert.deepEqual(await p.locator('header a:visible').allTextContents(), [
      'КПК v4',
      'Сценарії користувача'
    ])
    assert.equal(await p.locator('header button:visible').count(), 0)
    const sizes = p.locator('#previewSizes button')
    await p.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [1280, 768],
      [1366, 768],
      [1440, 900],
      [1920, 1080]
    ]) {
      await p.setViewportSize({ width, height })
      for (const index of [1, 0]) {
        await sizes.nth(index).click()
        const fits = await p
          .locator('#sim')
          .evaluate(
            (el) =>
              el.scrollHeight <= el.clientHeight &&
              el.scrollWidth <= el.clientWidth &&
              el.getBoundingClientRect().right <= window.innerWidth
          )
        assert.ok(fits, `Simulator overflow at ${width}×${height}, preset ${index}`)
      }
    }
    await p.setViewportSize({ width: 2534, height: 1258 })
    const panels = () =>
      p.locator('main>aside').evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().left))
    const auto = await panels()
    assert.equal(auto.length, 2)
    for (let i = 1; i <= 4; i++) {
      await sizes.nth(i).click()
      const fixed = await panels()
      assert.ok(fixed.every((x, j) => Math.abs(x - auto[j]) <= 2))
    }
    await sizes.nth(1).click()
    await shot('ultrawide')
    await rotate.click()
    assert.ok((await panels()).every((x) => x > 400 && x < 2000))
    await rotate.click()
    await sizes.first().click()
    await p.setViewportSize({ width: 1440, height: 900 })
    const widths = () =>
      p
        .locator('.workbench [data-tile]')
        .evaluateAll((nodes) => nodes.map((n) => [n.dataset.tile, n.offsetWidth]))
    const portrait = []
    for (let i = 1; i <= 4; i++) {
      await sizes.nth(i).click()
      portrait.push(await widths())
    }
    await rotate.click()
    for (let i = 1; i <= 4; i++) {
      await sizes.nth(i).click()
      await shot('normal-' + (await sizes.nth(i).innerText()))
      assert.deepEqual(await widths(), portrait[i - 1])
      assert.equal(await p.locator('nav').evaluate((n) => getComputedStyle(n).flexDirection), 'column')
      assert.ok(await p.locator('article').evaluate((el) => el.scrollWidth <= el.clientWidth))
      await click('flip:money')
      assert.deepEqual(await widths(), portrait[i - 1])
      await click('flip:money')
    }
    for (const team of ['ghost', 'bandit', 'chem', 'free']) {
      await click('team:' + team)
      await p
        .locator('#phone')
        .screenshot(process.env.PREVIEW ? { path: process.env.PREVIEW + 'normal-' + team + '.png' } : {})
      const color = await p.locator('nav .active').evaluate((n) => getComputedStyle(n).color)
      assert.equal(color, ['chem', 'free'].includes(team) ? 'rgb(82, 222, 237)' : 'rgb(255, 189, 80)')
    }
    await sizes.first().click()
    assert.equal((await p.locator('#phone').boundingBox()).height, 390)
    await shot('normal')
    await rotate.click()
    for (const [i, [width, height]] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932]
    ].entries()) {
      await p.setViewportSize({ width, height })
      await p.waitForFunction((w) => document.querySelector('#phone').offsetWidth === w, width)
      assert.deepEqual(await widths(), portrait[i])
      await p.setViewportSize({ width: height, height: width })
      await p.waitForFunction((h) => document.querySelector('#phone').offsetHeight === h - 44, width)
      assert.deepEqual(await widths(), portrait[i])
      assert.equal(await p.locator('nav').evaluate((n) => getComputedStyle(n).flexDirection), 'column')
      await shot('phone-' + height)
    }
    await p.setViewportSize({ width: 1440, height: 900 })
    await click('tactical')
    await shot('portrait')
    const original = await p.locator('.embedded').elementHandle()
    for (const horizontal of [false, true]) {
      if (horizontal) await rotate.click()
      for (const [i, [w, h]] of [
        [320, 568],
        [375, 667],
        [390, 844],
        [430, 932]
      ].entries()) {
        const [width, height] = horizontal ? [h, w] : [w, h]
        await sizes.nth(i + 1).click()
        assert.equal(await sizes.nth(i + 1).innerText(), String(width))
        assert.deepEqual(await p.locator('#phone').evaluate((el) => [el.offsetWidth, el.offsetHeight]), [
          width,
          height
        ])
        assert.ok(await original.evaluate((el) => el.isConnected))
        const rect = await p.locator('#phone').boundingBox()
        assert.ok(rect.y >= 44 && rect.y + rect.height <= 901)
        assert.equal(
          await p.locator('nav').evaluate((el) => getComputedStyle(el).flexDirection),
          horizontal ? 'column' : 'row'
        )
        await shot('size-' + width)
      }
    }
    await p.setViewportSize({ width: 1024, height: 720 })
    await p.waitForFunction(() => document.querySelector('#phone').getBoundingClientRect().width <= 610)
    await shot('scaled')
    await sizes.first().click()
    for (const width of [1440, 1024, 768, 560]) {
      await p.setViewportSize({ width, height: 900 })
      await p.waitForFunction(
        () => getComputedStyle(document.querySelector('nav')).flexDirection === 'column'
      )
      assert.ok(await original.evaluate((el) => el.isConnected))
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await shot('split-' + width)
    }
    await click('layers')
    await shot('layers')
    await click('close')
    await click('go:Мапа')
    await click('lab')
    await rotate.click()
    assert.equal(await p.locator('article').getAttribute('data-page'), 'Мапа')
    assert.equal(await p.locator('nav').evaluate((el) => getComputedStyle(el).flexDirection), 'row')
    await p.setViewportSize({ width: 1440, height: 900 })
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    for (const pressed of ['true', 'false']) {
      await rotate.click()
      await p.waitForSelector('body.rotating', { state: 'attached' })
      await p.waitForSelector('body.rotating', { state: 'detached' })
      assert.equal(await rotate.getAttribute('aria-pressed'), pressed)
      assert.equal(await p.locator('article').getAttribute('data-page'), 'Мапа')
    }
    await p.setViewportSize({ width: 390, height: 844 })
    assert.equal(await rotate.isVisible(), false)
    await click('lab')
    await click('sim')
    assert.ok(await p.locator('#sim').isVisible())
    console.log('Rotation passed')
  } finally {
    await browser.close()
  }
})()
