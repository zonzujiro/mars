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
      await lab('role:3')
      await p.waitForLoadState('networkidle')
      await capture('empty')
      await click('stats')
      const rows = p.locator('.sessionStats .line')
      const events = (await state()).log
      const labels = {
        hp: 'Персонаж',
        cash: 'Гаманець',
        doc: 'Знахідка',
        scan: 'Сканування',
        team: 'Фракція',
        award: 'Досягнення',
        goal: 'Завдання',
        kit: 'Спорядження'
      }
      assert.equal(await rows.count(), Object.keys(labels).length)
      for (const [kind, label] of Object.entries(labels)) {
        const row = rows.filter({ hasText: label })
        assert.equal(
          await row.locator('strong').textContent(),
          String(events.filter((e) => e.k === kind).length)
        )
      }
      await capture('statistics')
      await click('close')
      await click('register')
      await p.fill('#member', 'Ворон')
      await p.fill('#identity', 'voron-1')
      await p.check('[name=group][value=ghost]')
      await capture('manualEntry')
      await click('addMember')
      assert.equal((await state()).office.members[0].team, 'ghost')
      await click('member:voron-1', 'bind:voron-1')
      await p.fill('#serial', 'S-07')
      await capture('assign')
      await click('attach:voron-1')
      await p.locator('article').evaluate((el) => (el.scrollTop = 0))
      await capture('members')
      await p.locator('article').evaluate((el) => (el.scrollTop = el.scrollHeight))
      await capture('roster')
      await click('announce')
      assert.ok(await p.locator('dialog[data-flow="confirm"]').isVisible())
      await capture('announce')
      await click('close')
      assert.ok(!(await state()).storm)
      await click('stats', 'close', 'bonus')
      assert.ok(await p.locator('.moneyValue #bonus').isVisible())
      await p.fill('#bonus', '')
      await click('bonusSave')
      assert.ok(await p.locator('dialog #msg').isVisible())
      await click('close', 'devices', 'close', 'begin', 'close')
      assert.equal((await state()).closed, undefined)
      await click('go:Стан')
      await click('go:Персонаж')
      assert.doesNotMatch(await p.locator('.effects').innerText(), /S-07|Прив’язка датчика/)
      await click('go:Стан')
      await capture('home')
      assert.match(await p.locator('[data-tile=master]').innerText(), /Учасники · 1/)
      await click('register')
      await p.locator('#member').waitFor()
      await p.locator('dialog').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      await capture('register')
      await click('close', 'edit', 'toggle:master', 'saveLayout')
      assert.equal(await p.locator('[data-tile=master]').count(), 0)
      await click('edit', 'toggle:master', 'saveLayout')
      await lab('tactical')
      await click('go:Майстер гри')
      await capture('tactical')
      await lab('role:0')
      assert.equal(await p.locator('[data-tile=master]').count(), 0)
      assert.deepEqual(errors, [])
      console.log(width, 'master passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
