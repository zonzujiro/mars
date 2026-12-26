const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [team, width] of [
      ['ghost', 1280],
      ['chem', 390],
      ['free', 320],
      ['bandit', 420]
    ]) {
      const p = await browser.newPage({ viewport: { width, height: 800 } })
      p.setDefaultTimeout(2500)
      p.on('pageerror', (e) => console.log(e.message))
      await p.goto(require('url').pathToFileURL(process.argv[2] || __dirname + '/index.html').href)
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      const state = () => p.evaluate(() => s)
      const sim = async (...actions) => {
        if (width < 820) await click('toggle')
        for (const a of actions) await click(a)
        if (width < 820) await click('toggle')
      }
      const theme = async (t) => {
        if (width < 820) await click('toggle')
        await click('theme:' + t)
        assert(await p.locator('#phone.' + t).isVisible())
      }
      await p.fill('#call', 'Демо')
      await theme('chem')
      await click('pick:' + team)
      await click('start')
      assert.equal((await state()).team, team)
      assert(
        await p.evaluate(
          () => document.querySelector('article').scrollWidth <= document.querySelector('article').clientWidth
        )
      )
      await click('go:Журнал')
      await click('step:0')
      await click('step:1')
      await sim('panel:Події', 'step:0', 'step:0', 'step:0')
      assert.equal((await state()).money, 1500)
      const prior = await state()
      for (const t of ['free', 'ghost', 'bandit', 'chem', team]) {
        await theme(t)
        assert.deepEqual(await state(), prior)
        assert.equal(await p.evaluate(() => page), 'Журнал')
      }
      await click('go:Мапа')
      await click('filter:Завдання')
      await click('go:Ще')
      await click('go:Гроші')
      await click('buy:2')
      await click('confirmPay')
      await sim('panel:Зони', 'move:2', 'tick:60', 'move:0')
      assert(Math.abs((await state()).hp - 60) < 0.01)
      await click('go:Сканер')
      await click('scan:MED')
      await click('apply')
      assert.equal((await state()).hp, 100)
      await p.reload()
      assert.equal((await state()).money, 900)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + team + '.png' })
      await sim('move:3')
      assert((await state()).dead)
      await sim('move:' + (8 + ['ghost', 'chem', 'bandit', 'free'].indexOf(team)), 'tick:30')
      assert(!(await state()).dead)
      await click('go:Ще')
      p.once('dialog', (d) => d.accept())
      await click('finish')
      assert((await state()).ended)
      console.log(team, width, 'pass')
    }
  } finally {
    await browser.close()
  }
})()
