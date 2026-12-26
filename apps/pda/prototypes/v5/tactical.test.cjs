const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
      serviceWorkers: 'block'
    })
    p.setDefaultTimeout(4500)
    const dir = process.argv[2],
      live = dir.startsWith('https:')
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
    const tap = async (...actions) => {
      for (const a of actions)
        await p
          .locator('[data-do="' + a + '"]:visible')
          .first()
          .tap()
    }
    const shot = async (name) => {
      await p.evaluate(() => document.fonts.ready)
      const boxed = await p
        .locator(
          '#phone :is(.row,.entry,.apps button>span,.quickBar button,.arrangeItem,.arrangeItem button,.primary,.galleryChoice,.hero,.readout):visible'
        )
        .evaluateAll((els) =>
          els
            .filter((e) => {
              const s = getComputedStyle(e)
              return (
                s.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
                s.backgroundImage !== 'none' ||
                s.boxShadow !== 'none'
              )
            })
            .map((e) => e.className)
        )
      assert.deepEqual(boxed, [], name)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + name + '.png' })
      assert.deepEqual(
        await p
          .locator('#phone :is(dialog,button,.apps button>span):visible')
          .evaluateAll((els) =>
            els.filter((e) => getComputedStyle(e).borderRadius !== '0px').map((e) => e.className)
          ),
        [],
        name
      )
    }
    await tap('go:Модулі', 'go:Налаштування', 'tactical')
    await shot('status')
    await tap('edit')
    await shot('edit')
    await tap('close')
    await tap('die')
    await shot('death')
    assert.equal(
      await p.locator('dialog [data-do=dead]').evaluate((e) => getComputedStyle(e).color),
      'rgb(255, 171, 153)'
    )
    await tap('close')
    for (const [page, name] of [
      ['Спорядження', 'gear'],
      ['Досягнення', 'awards'],
      ['Профіль', 'passport'],
      ['Налаштування', 'settings'],
      ['Гаманець', 'wallet']
    ]) {
      await tap('go:Модулі', 'go:' + page)
      await shot(name)
    }
    await tap('request')
    await shot('request')
    assert.equal(
      await p
        .locator('dialog .primary')
        .first()
        .evaluate((e) => getComputedStyle(e).color),
      'rgb(131, 183, 255)'
    )
    await tap('close', 'exchange')
    await shot('exchange')
    await tap('close')
    for (const [role, name] of [
      [1, 'leader'],
      [2, 'trader'],
      [3, 'master']
    ]) {
      await tap('lab', 'role:' + role)
      await shot(name)
    }
    console.log('Tactical surfaces passed')
  } finally {
    await b.close()
  }
})()
