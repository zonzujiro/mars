const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390, 320, 430])
      for (const tactical of [false, true]) {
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
            await p.screenshot({
              path: process.env.PREVIEW + width + '-' + (tactical ? 'tactical-' : '') + name + '.png'
            })
        }
        await p.locator('output').waitFor({ state: 'hidden' })
        if (tactical) await lab('tactical')
        const confirm = async (name) => {
          const dialog = p.locator('dialog[data-flow=confirm][open]')
          assert.equal(await dialog.locator('.primary').count(), 1)
          assert.equal(await dialog.locator('.close').innerText(), 'Скасувати')
          assert.ok(
            await dialog.evaluate((d) => {
              const close = d.querySelector('.close').getBoundingClientRect(),
                handle = d.querySelector('.handle').getBoundingClientRect()
              return (
                close.left >= handle.right &&
                close.height >= 44 &&
                handle.height >= 44 &&
                d.scrollWidth <= d.clientWidth
              )
            })
          )
          await capture(name)
        }
        await click('go:Сканер', 'samples', 'scan:MED', 'take')
        await click('use:0')
        await confirm('medicine')
        await click('close')
        assert.equal((await state()).hp, 84)
        assert.deepEqual((await state()).items, ['MED'])
        await click('use:0', 'applyItem:0')
        assert.equal((await state()).hp, 100)
        assert.deepEqual((await state()).items, [])
        await click('physical', 'addPhysical')
        assert.ok(await p.locator('dialog[data-flow=input] #msg').isVisible())
        await p.fill('#physical', 'Ліхтар')
        await click('addPhysical', 'remove:0')
        await confirm('remove')
        await p.keyboard.press('Escape')
        assert.deepEqual((await state()).physical, ['Ліхтар'])
        await click('remove:0', 'removeItem:0')
        assert.deepEqual((await state()).physical, [])
        await click('die')
        await confirm('death')
        await click('close')
        assert.ok(!(await state()).dead)
        await lab('team:ghost')
        await click('go:Модулі', 'go:Профіль', 'leave')
        await confirm('leave')
        await click('close')
        assert.equal((await state()).team, 'ghost')
        await click('end')
        assert.ok(await p.locator('dialog[data-flow=retire] .holdEnd').isVisible())
        await click('close')
        await lab('role:3')
        assert.equal(await p.locator('article [data-do=end]').count(), 0)
        await click('begin')
        await confirm('finish')
        await click('close', 'announce')
        await confirm('announce')
        await click('storm')
        assert.ok((await state()).storm > 0)
        assert.deepEqual(errors, [])
        console.log(width, tactical ? 'tactical' : 'normal', 'commit and cancel passed')
        await p.close()
      }
  } finally {
    await browser.close()
  }
})()
