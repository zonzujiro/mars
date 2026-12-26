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
      for (const mode of ['normal', 'tactical']) {
        if (mode === 'tactical') await lab('tactical')
        const take = async (name) => {
          const issues = await p.evaluate(() =>
            [...document.querySelectorAll('dialog[open] button, article:not([inert]) button')]
              .filter((b) => b.offsetWidth)
              .flatMap((b) => {
                const s = getComputedStyle(b)
                return (s.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
                  !parseFloat(s.borderRadius) &&
                  !b.matches(
                    '.primary,.noticeDeck .noticeLine,.live,.fieldOrder,.marketLink,.shutter,.profileLaunch,.identityCard,.openFace,.readout,.missionAction'
                  )) ||
                  b.scrollWidth > b.clientWidth + 3
                  ? [b.dataset.do + ':' + s.backgroundColor + ':' + (b.scrollWidth - b.clientWidth)]
                  : []
              })
          )
          assert.deepEqual(issues, [], width + ' ' + mode + ' ' + name + ' controls')
          assert.equal(await p.locator('#phone select').count(), 0)
          assert.ok(
            await p.evaluate(() =>
              [...document.querySelectorAll('article,dialog[open] .sheetBody')].every(
                (el) => el.scrollWidth <= el.clientWidth + 1
              )
            ),
            name + ' overflow'
          )
          if (name === 'rules' || name === 'layers')
            assert.equal(await p.locator('.sheetOption[aria-pressed=true]').count(), 1)
          if (name === 'new') assert.equal(await p.locator('#team input').count(), 4)
          if (process.env.PREVIEW)
            await p.screenshot({ path: process.env.PREVIEW + width + '-' + mode + '-' + name + '.png' })
        }
        async function open(name) {
          await click('go:Модулі', 'go:' + name)
        }
        async function inspect(action, name) {
          await click(action)
          await take(name)
          await click('close')
        }
        await click('go:Стан', 'edit')
        await take('editor')
        for (const k of ['map', 'gear', 'dose', 'time', 'award', 'profile']) {
          const add = button('toggle:' + k)
          if ((await add.count()) && !(await p.locator('[data-order="' + k + '"]').count())) await add.click()
        }
        await click('saveLayout')
        for (const k of ['money', 'docs', 'gear', 'dose', 'map', 'award', 'profile', 'time', 'hp']) {
          const card = p.locator('[data-tile="' + k + '"]')
          if (mode === 'tactical' && ['award', 'profile'].includes(k)) continue
          assert.equal(await card.count(), 1, k)
          await card.scrollIntoViewIfNeeded()
          await take(k)
          const bar = await p.locator('#bar').innerText()
          if (['map', 'gear', 'time'].includes(k)) assert.equal(await button('flip:' + k).count(), 0)
          const destination = () =>
            card.locator('button[data-do^="go:"]:visible').first().getAttribute('data-do')
          const front = await destination()
          const target = {
            hp: 'Персонаж',
            money: 'Гаманець',
            docs: 'Журнал',
            map: 'Мапа',
            gear: 'Спорядження',
            time: 'Хронологія',
            dose: 'Персонаж',
            profile: 'Профіль',
            award: 'Досягнення'
          }[k]
          assert.equal(front, 'go:' + target)
          if (await button('flip:' + k).count()) {
            const height = async () => (await card.boundingBox()).height
            const before = await height()
            await click('flip:' + k)
            await take(k + 'Back')
            assert.equal(await p.locator('#bar').innerText(), bar)
            assert.equal(await destination(), front)
            const after = await height()
            assert(Math.abs(before - after) < 1, [width, mode, k, before, after].join(' '))
            await click('flip:' + k)
            assert(Math.abs(before - (await height())) < 1, k)
          }
          await card.locator('button[data-do^="go:"]:visible').first().click()
          assert.equal(await p.locator('article').getAttribute('data-page'), target)
          await click('go:Стан')
        }
        await click('go:Модулі')
        await take('launcher')
        for (const [i, name] of [
          'Персонаж',
          'Гаманець',
          'Спорядження',
          'Досягнення',
          'Завдання фракції',
          'Хронологія',
          'Профіль',
          'Налаштування',
          'Журнал'
        ].entries()) {
          await open(name)
          await take('module' + i)
          assert.equal(await p.locator('article .localTabs,article [role=tab]').count(), 0)
          if (i === 7)
            assert.equal(
              await p.locator('article [data-do="go:Профіль"],article [data-do="edit"]').count(),
              0
            )
          if (i === 5) assert.equal(await p.locator('article button.moment:has-text("Аномалія")').count(), 0)
          if (i === 1) {
            let size
            for (const action of ['request', 'exchange']) {
              await click(action)
              const field = p.locator('dialog:not(.fullpage) .moneyForm .moneyValue input')
              assert.equal(await field.getAttribute('inputmode'), 'numeric')
              const dims = await field.evaluate((el) => [
                el.offsetWidth,
                el.offsetHeight,
                getComputedStyle(el).fontSize
              ])
              if (size) assert.deepEqual(dims, size)
              size = dims
              await take(action)
              await click('close')
            }
          }
          if (i === 2) {
            assert.equal(await p.locator('.episode summary').count(), mode === 'normal' ? 1 : 0)
            if (mode === 'normal') await p.locator('.episode summary').click()
            assert.equal(await p.locator('.episode button').count(), 0)
            await inspect('physical', 'physical')
          }
          if (i === 6) await inspect('profile', 'editProfile')
        }
        if (mode === 'tactical') await click('go:Модулі')
        await click('go:Мапа')
        await inspect('layers', 'layers')
        await inspect('point:0', 'point')
        await inspect('point:6', 'shelter')
        await click('go:Сканер')
        await inspect('samples', 'samples')
        await inspect('manual', 'manual')
        await click('go:Стан')
        await inspect('die', 'death')
        await lab('role:3')
        for (const key of ['new', 'stats', 'devices', 'rules', 'begin', 'bonus', 'register'])
          await inspect(key, key)
        await click('begin', 'complete')
        await take('summary')
        await click('archive')
        await take('archive')
        await click('old:0')
        await take('old')
        await click('close', 'resume', 'begin')
        await lab('role:2')
        await take('trader')
        await inspect('stock:SECRET', 'secret')
        await lab('role:0')
      }
      // A recording must only play on the front, without moving adjacent cards.
      for (const tactical of [true, false]) {
        await p.evaluate((tactical) => {
          const key = 'mars.demo.v5.1',
            data = JSON.parse(localStorage.getItem(key))
          const actor = data.p
          actor.started = true
          actor.log = actor.log.filter((e) => e.k !== 'doc')
          actor.log.unshift({
            id: 'prior',
            k: 'doc',
            team: actor.team,
            time: actor.clock - 60,
            t: 'Записка',
            detail: 'Раніше'
          })
          actor.log.unshift({
            id: 'audio',
            k: 'doc',
            team: actor.team,
            time: actor.clock,
            t: 'Запис',
            detail: 'Ефір',
            clip: true
          })
          localStorage.setItem(key, JSON.stringify(data))
          localStorage.setItem('mars.v5.tactical', tactical ? 'on' : 'off')
        }, tactical)
        await p.reload()
        await p.locator('.tiles').waitFor()
        const audio = p.locator('[data-tile=docs]')
        if (tactical) {
          assert.deepEqual(await audio.locator('button').allTextContents(), ['Журнал'])
          await audio.locator('button').tap()
          assert.equal(await p.locator('.feed .playback button:visible').count(), 1)
          continue
        }
        const height = async () => (await audio.boundingBox()).height
        const before = await height()
        assert.equal(await audio.locator('.playback button:visible').count(), 1)
        await click('flip:docs')
        assert.equal(await audio.locator('.playback button:visible').count(), 0)
        assert(Math.abs(before - (await height())) < 1, 'audio flip')
      }
      assert.deepEqual(errors, [])
      console.log(width, 'surface pass')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
