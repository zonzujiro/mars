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
        reducedMotion: width === 390 ? 'no-preference' : 'reduce',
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
        await p.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll('dialog,article')].flatMap((el) =>
              el.getAnimations().map((a) => a.finished)
            )
          )
        )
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
      await lab('team:ghost')
      await lab('role:1')
      await p.waitForLoadState('networkidle')
      await capture('empty')
      await click('register')
      await p.fill('#member', 'Ворон')
      await p.fill('#identity', 'voron-1')
      await click('addMember')
      await capture('members')
      await click('member:voron-1')
      await capture('person')
      await click('expel:voron-1')
      await capture('remove')
      await click('close')
      assert.ok(!(await state()).office.members[0].pendingRemoval)
      await click('go:Стан')
      await capture('home')
      assert.match(await p.locator('[data-tile=leader]').innerText(), /Ворон/)
      await click('invite')
      await p.locator('.code').waitFor()
      await p.locator('dialog').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await capture('invite')
      await click('close', 'edit', 'toggle:leader', 'saveLayout')
      assert.equal(await p.locator('[data-tile=leader]').count(), 0)
      await click('edit', 'toggle:leader', 'saveLayout')
      await lab('tactical')
      await click('go:Керування фракцією')
      await capture('tactical')
      await lab('role:0')
      assert.equal(await p.locator('[data-tile=leader]').count(), 0)
      assert.deepEqual(errors, [])
      console.log(width, 'leader passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
