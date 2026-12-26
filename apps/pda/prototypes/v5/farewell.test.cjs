const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    const pics = await Promise.all(
      ['ghost', 'chem', 'bandit', 'free'].map(async (team) => {
        const p = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
        p.setDefaultTimeout(12000)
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
        await p.goto(live ? dir : 'https://mars.test/')
        const click = async (...args) => {
          for (const a of args)
            await p
              .locator('[data-do="' + a + '"]:visible')
              .first()
              .click()
        }
        await click('lab', 'team:' + team, 'go:Модулі', 'go:Профіль', 'end')
        await p.locator('.holdEnd').press('Space', { delay: 3200 })
        const hero = p.locator('.finalPortrait')
        await hero.waitFor()
        const src = await hero.evaluate(
          (el) => getComputedStyle(el, '::before').backgroundImage.split('"')[1]
        )
        assert.ok(src.endsWith('farewell-' + team + '.webp'), src)
        await p.evaluate(async (src) => {
          const i = new Image()
          i.src = src
          await i.decode()
          await document.fonts.ready
        }, src)
        await p.locator('output').waitFor({ state: 'hidden' })
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + team + '.png', animations: 'disabled' })
        const image = await p.locator('#phone').screenshot({ animations: 'disabled' })
        await p.setViewportSize({ width: 320, height: 680 })
        assert.ok(await hero.evaluate((el) => el.scrollWidth <= el.clientWidth))
        await click('lab', 'tactical')
        assert.equal(await hero.evaluate((el) => getComputedStyle(el, '::before').display), 'none')
        return image.toString('base64')
      })
    )
    if (process.env.PREVIEW) {
      const c = await browser.newPage({ viewport: { width: 1900, height: 950 } })
      await c.setContent(
        '<body style="background:#19211f;display:flex;gap:16px;margin:0;padding:16px;width:max-content;align-items:start">' +
          pics.map((x) => '<img src="data:image/png;base64,' + x + '">').join('') +
          '</body>'
      )
      await c.locator('body').screenshot({ path: process.env.PREVIEW + 'all.png' })
    }
    console.log('Four faction scenes, compact layout, tactical mode passed')
  } finally {
    await browser.close()
  }
})()
