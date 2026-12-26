const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('fs')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    for (const width of [390]) {
      const p = await browser.newPage({ viewport: { width, height: 844 } })
      p.setDefaultTimeout(6000)
      const errors = []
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
      async function click(...args) {
        for (const x of args) {
          const sel = x === 'mock' ? '[data-do^="mock:"]' : '[data-do="' + x + '"]'
          if (
            width <= 1000 &&
            (await p.locator('aside ' + sel).count()) &&
            !(await p.locator(sel + ':visible').count())
          ) {
            await p.locator('header [data-do="lab"]').click()
            if (await p.locator('#sim ' + sel).count()) await p.locator('#lab [data-do="sim"]').click()
          }
          await p
            .locator(sel + ':visible')
            .first()
            .click()
        }
      }
      await p.waitForSelector('.tiles')

      const sim = async (...actions) => {
        for (const a of actions) {
          await p.locator('header [data-do="lab"]').click()
          await p.locator('[data-do="sim"]').click()
          await p.locator('#sim [data-do="' + a + '"]').click()
        }
      }
      await click('team:ghost')
      await sim('base:ghost', 'tick', 'tick', 'tick')
      assert.equal((await state()).hp, 89)
      assert.equal((await state()).rad, 16)
      await sim('wound', 'half')
      await click('situation', 'bandage')
      assert.equal((await state()).wound, 0)
      await sim('touch', 'tick', 'base:chem', 'tick')
      assert((await state()).dead)
      await sim('base:ghost', 'half')
      assert(!(await state()).dead)
      await sim('safe', 'rules')
      await click('mode:sensor')
      await sim('storm', 'tick', 'tick', 'tick', 'tick', 'tick', 'half', 'monster', 'half')
      assert.equal((await state()).rad, 50)
      await sim('shelter', 'tick')
      assert.equal((await state()).rad, 50)
      await sim('connect', 'rad', 'connect')
      assert.equal((await state()).rad, 55)
      assert.equal((await state()).offline, 0)
      await click('role:3')
      await p.screenshot({ path: process.env.PREVIEW + 'master.png' })
      await click('register')
      await p.fill('#member', 'Зоря')
      await p.fill('#identity', 'star-10')
      await click('addMember', 'member:star-10', 'bind:star-10')
      await p.fill('#serial', 'XX-2')
      await click('attach:star-10')
      assert.equal((await state()).office.members[0].device, 'XX-2')
      assert.deepEqual(errors, [])
      console.log('healing, wounds, contact death, revival, zoning, reconnect and roster passed')
    }
  } finally {
    await browser.close()
  }
})()
