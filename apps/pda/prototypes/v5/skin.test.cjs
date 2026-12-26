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
      const capture = async (name) => {
        await p.evaluate(() => document.fonts.ready)
        assert.ok(
          await p.evaluate(
            () =>
              document.querySelector('article').scrollWidth <=
              document.querySelector('article').clientWidth + 1
          ),
          name + ' overflow'
        )
        if (process.env.CHECK_GEOMETRY) {
          const fs = require('fs'),
            file = process.env.PREVIEW + width + '-' + name + '.geometry.json'
          const rects = await p.locator('#phone section,#phone button,.tile').evaluateAll((nodes) =>
            nodes.map((el) => {
              const r = el.getBoundingClientRect()
              return [el.dataset.do || '', r.x, r.y, r.width, r.height]
            })
          )
          if (process.env.CHECK_GEOMETRY === 'save') fs.writeFileSync(file, JSON.stringify(rects))
          else {
            const old = JSON.parse(fs.readFileSync(file))
            // Synthetic event IDs are generated per run. Compare action type and all four coordinates.
            const signature = (r) => JSON.stringify(r && [r[0].replace(/^event:.+$/, 'event'), ...r.slice(1)])
            const changes = rects.filter((r, i) => signature(old[i]) !== signature(r))
            if (changes.length || old.length !== rects.length) {
              console.log(width, name, changes.length, changes[0], old[rects.indexOf(changes[0])])
              process.exitCode = 1
            }
          }
        }
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }
      const order = () =>
        p.locator('article .tiles [data-tile]').evaluateAll((xs) => xs.map((x) => x.dataset.tile))
      const swipe = async (sel, dx, dy) => {
        const el = p.locator(sel).first()
        await el.scrollIntoViewIfNeeded()
        const r = await el.boundingBox(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        const client = await p.context().newCDPSession(p)
        const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
        await send('touchStart', [{ x, y }])
        for (let i = 1; i <= 7; i++) await send('touchMove', [{ x: x + (dx * i) / 7, y: y + (dy * i) / 7 }])
        await send('touchEnd', [])
        await client.detach()
      }
      await p.waitForSelector('.status')
      await p.locator('output').waitFor({ state: 'hidden' })
      assert.equal(await p.locator('[data-do="stalker"]').count(), 0)
      assert.equal(await p.locator('body').getAttribute('data-look'), 'stalker')
      await p.evaluate(() => localStorage.setItem('mars.v5.appearance', ''))
      await p.reload()
      await p.waitForSelector('.status')
      assert.equal(await p.locator('body').getAttribute('data-look'), 'stalker')
      const geometry = () =>
        p.locator('#phone section, #phone button, .tile').evaluateAll((nodes) =>
          nodes.map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return [el.dataset.do, x, y, width, height]
          })
        )
      for (const team of ['free', 'ghost', 'chem', 'bandit']) {
        await lab('team:' + team)
        await p.evaluate(() => document.fonts.ready)
        const first = await geometry(),
          player = await state()
        assert.equal(await p.locator('nav button svg:visible').count(), 4)
        assert.ok(
          await p.evaluate(() =>
            [...document.fonts].some((f) => f.family.includes('Oswald') && f.status === 'loaded')
          )
        )
        assert.deepEqual(await state(), player)
        assert.deepEqual(await geometry(), first)
        await p.waitForTimeout(230)
        await capture('stalker-' + team)
        if (team === 'free') {
          await p.reload()
          await p.waitForSelector('body[data-look=stalker] .status')
          await click('go:Журнал')
          await capture('stalker-journal')
          for (const [screen, name] of [
            ['Мапа', 'map'],
            ['Сканер', 'scanner'],
            ['Модулі', 'modules'],
            ['Персонаж', 'person'],
            ['Гаманець', 'wallet'],
            ['Спорядження', 'kit'],
            ['Хронологія', 'history'],
            ['Профіль', 'profile'],
            ['Досягнення', 'medal'],
            ['Завдання фракції', 'mission']
          ]) {
            if (!['Мапа', 'Сканер', 'Модулі'].includes(screen)) await click('go:Модулі')
            await click('go:' + screen)
            await p.waitForTimeout(150)
            await capture('stalker-' + name)
            if (name === 'map') {
              await click('point:9', 'mark:9')
              await p.waitForSelector('.land .marked')
              if (process.env.PREVIEW)
                await p.screenshot({ path: process.env.PREVIEW + width + '-tracked.png' })
              await click('point:9', 'mark:9')
              await p.waitForSelector('.land .marked', { state: 'detached' })
            }
          }
          await click('go:Стан')
          if (width === 390)
            for (const role of [1, 2, 3, 0]) {
              await lab('role:' + role)
              await p.waitForTimeout(200)
              await capture('stalker-desk' + role)
            }
        }
        assert.deepEqual(await geometry(), first)
      }
      assert.deepEqual(errors, [])
      console.log(width, process.exitCode ? 'review geometry' : 'Stalker passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
