const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const width of [390, 1366, 320]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 320 ? 568 : 844 },
        hasTouch: width < 1000
      })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(3500)
      await p.route('https://mars.test/**', (r) =>
        r.fulfill({
          path:
            process.argv[2] +
            (new URL(r.request().url()).pathname === '/'
              ? '/index.html'
              : new URL(r.request().url()).pathname)
        })
      )
      await p.goto('https://mars.test/')
      const sim = p.locator('#sim')
      const state = () => p.evaluate(() => JSON.parse(localStorage['mars.demo.v5.1']).p)
      async function open() {
        if (!(await sim.isVisible())) {
          await p.locator('header [data-do=lab]').click()
          await p.locator('#lab [data-do=sim]').click()
        }
      }
      const button = (cmd) => sim.locator('[data-do="' + cmd + '"]')
      async function press(cmd) {
        await open()
        const el = button(cmd)
        if (width < 1000) await el.tap()
        else await el.click()
        return state()
      }
      const stamp = () => sim.locator('.simReadings small').innerText()
      await open()
      if (width < 1000) {
        await press('half')
        assert.ok(!(await sim.isVisible()))
        await press('pinSimulator')
        assert.equal(await button('pinSimulator').getAttribute('aria-pressed'), 'true')
      }
      const initial = await stamp()
      await press('run')
      assert.equal(await button('run').innerText(), 'Пауза')
      await p.waitForFunction(
        (before) => document.querySelector('#sim .simReadings small').innerText !== before,
        initial
      )
      await press('run')
      assert.equal(await button('run').innerText(), 'Старт')
      const paused = await stamp()
      await p.waitForTimeout(1100)
      assert.equal(await stamp(), paused)
      const original = await state()
      assert.equal((await press('tick')).clock, original.clock + 60)
      assert.equal((await press('half')).clock, original.clock + 90)
      assert.equal((await press('rad')).rad, original.rad + 5)
      assert.ok((await press('hit')).hp < original.hp)
      assert.equal((await press('heal')).hp, 100)
      assert.equal((await press('reward')).cash, original.cash + 500)
      assert.equal((await press('safe')).zone, '')
      assert.equal((await press('storm')).storm, 120)
      assert.equal((await press('shelter')).zone, 'Укриття')
      assert.equal((await press('battery')).battery, 10)
      assert.ok((await press('connect')).offline)
      assert.ok(!(await press('connect')).offline)
      assert.equal((await press('monster')).zone, 'Монстр поруч')
      for (const team of ['free', 'ghost', 'chem', 'bandit'])
        assert.equal((await press('base:' + team)).base, team)
      assert.ok(await sim.isVisible())
      await sim.evaluate((el) => (el.scrollTop = 0))
      if (process.env.PREVIEW)
        await p.screenshot({ path: process.env.PREVIEW + 'simulator-' + width + '.png' })
      for (const cmd of ['bonus', 'samples']) {
        await press(cmd)
        await p.locator('dialog[open]').waitFor()
        await p.keyboard.press('Escape')
        await p.locator('dialog').waitFor({ state: 'hidden' })
      }
      assert.equal((await press('expelled')).team, 'free')
      assert.ok((await press('heavy')).hp < 100)
      assert.ok((await press('wound')).wound)
      assert.ok((await press('touch')).dead)
      assert.equal(await button('heal').count(), 0)
      assert.ok(await button('jump').isVisible())
      assert.equal(await sim.evaluate((el) => el.scrollTop), 0)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'down-' + width + '.png' })
      if (width < 1000) {
        await press('closeSimulator')
        assert.ok(!(await sim.isVisible()))
      }
      assert.deepEqual(errors, [])
      console.log(width, 'simulator passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()
