const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      serviceWorkers: 'block'
    })
    p.setDefaultTimeout(4000)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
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
    const start = async (name) => {
      await p.goto((live ? dir : 'https://mars.test/') + '?flow=' + name, { timeout: 30000 })
      await p.waitForSelector('.rehearsal')
    }
    const click = async (...actions) => {
      for (const a of actions)
        await p
          .locator('[data-do="' + a + '"]:visible:not([inert] *)')
          .first()
          .click()
    }
    const shot = async (name) => {
      await p.waitForTimeout(400)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + name + '.png' })
    }
    const text = (sel) => p.locator(sel).innerText()

    const { before } = await checkScenePicker({ p, live, dir, click, shot, text })

    await checkMigration({ before, p })

    await checkGuidedScenes({ p, before, start, shot, click, text })

    await checkSettlements({ p, start, shot, click, text })
    assert.equal(await p.evaluate(() => localStorage.getItem('mars.demo.v5.1')), before)
    assert.deepEqual(errors, [])
    console.log('Main quest and four scenarios passed including both settlement paths')
  } finally {
    await browser.close()
  }
})()

async function checkScenePicker({ p, live, dir, click, shot, text }) {
  await p.goto(live ? dir : 'https://mars.test/', { timeout: 30000 })
  await p.waitForSelector('.tiles')
  const before = await p.evaluate(() => localStorage.getItem('mars.demo.v5.1'))
  assert.ok(before)
  await click('lab', 'flows')
  assert.equal(await p.locator('body > .scenarioPicker[open] .flowLink').count(), 4)
  assert.equal(await p.locator('#phone dialog[open]').count(), 0)
  await shot('scenario-picker')
  await p.locator('.scenarioPicker button').click()
  await p.locator('.scenarioPicker').waitFor({ state: 'detached' })
  await click('flows')
  await p.locator('.scenarioPicker a[href="?flow=find"]').click()
  await p.locator('[data-do="scanScene"]').waitFor()
  await p.locator('header a[href="./"]').click()
  await p.reload()
  await click('go:Завдання фракції')
  await p.waitForSelector('.questNode')
  assert.equal(await p.locator('.questNode.complete').count(), 2)
  assert.equal(await p.locator('.questNode:not(.complete)').count(), 1)
  assert.match(await text('.mission'), /Передати протокол керівнику/)
  assert.match(await text('.questNode:not(.complete)'), /Наказ по штабу/)
  await shot('steps')
  await p.locator('.questPath').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await shot('completed')
  for (const [i, count] of [2, 1].entries()) {
    const node = p.locator('.questNode.complete').nth(i)
    await node.locator('summary').click()
    assert.equal(await node.locator('details .entry:visible').count(), count)
  }
  await p
    .locator('.questNode.complete')
    .first()
    .evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await shot('clues')
  await p.locator('.questNode details .entry').first().click()
  await p.waitForSelector('dialog[open]')
  await shot('hint')
  await click('close')
  assert.equal(await p.evaluate(() => localStorage.getItem('mars.demo.v5.1')), before)
  return { before }
}
async function checkMigration({ before, p }) {
  for (const mode of ['switched', 'started', 'untouched']) {
    const data = JSON.parse(before),
      actor = data.p
    delete actor.exampleQuest
    actor.steps = {}
    actor.log = actor.log.filter((e) => !(e.sample && (e.code || e.k === 'goal')))
    if (mode === 'switched') {
      actor.team = 'ghost'
      actor.log.unshift({
        id: 'joined',
        team: 'ghost',
        k: 'team',
        time: actor.clock,
        t: 'Привид',
        detail: 'Вільні → Привид · QR'
      })
    }
    if (mode === 'started') actor.steps.free = 1
    await p.evaluate((data) => localStorage.setItem('mars.demo.v5.1', JSON.stringify(data)), data)
    await p.reload()
    await p.waitForSelector('.tiles')
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('mars.demo.v5.1')).p)
    assert.equal(saved.steps[saved.team] || 0, { switched: 0, started: 1, untouched: 2 }[mode])
    assert.equal(saved.cash, actor.cash)
    assert.equal(saved.log.filter((e) => e.sample && e.code).length, mode === 'untouched' ? 6 : 0)
  }
}
async function checkGuidedScenes({ p, before, start, shot, click, text }) {
  await p.evaluate((data) => localStorage.setItem('mars.demo.v5.1', data), before)
  await start('find')
  await shot('scanner')
  await click('scanScene')
  await p.waitForSelector('.sceneStep')
  await shot('found')
  await click('go:Журнал')
  assert.match(await text('article'), /Журнал чергового/)
  await shot('journal')
  await click('go:Стан')
  assert.match(await text('article'), /Знайти протокол/)
  await start('join')
  await click('scanScene')
  await p.waitForSelector('[data-do=accept]')
  await shot('invite')
  await click('accept')
  await shot('join')
  assert.match(await text('article'), /Привид/)
  await start('zone')
  await click('rad')
  await shot('warning')
  await click('expose')
  await shot('damage')
  await click('go:Персонаж')
  await shot('history')
  assert.match(await text('article'), /Опромінення/)
}
async function checkSettlements({ p, start, shot, click, text }) {
  for (const offline of [false, true]) {
    await p.setViewportSize({ width: offline ? 320 : 390, height: offline ? 680 : 844 })
    await start('trade')
    assert.equal(await p.locator('[data-tile=trade]').count(), 1)
    assert.equal(await p.locator('[data-tile=goal]').count(), 0)
    await shot('widget')
    await click('go:Торгівля')
    if (offline) await click('relay')
    await shot('stock' + (offline ? '320' : '390'))
    await click(offline ? 'stock:SECRET' : 'stock:MED')
    assert.equal(await p.inputValue('#price'), '150')
    assert.ok(await p.locator('dialog:not(.fullpage) .moneyForm').isVisible())
    assert.ok(
      await p
        .locator('.moneyForm .primary')
        .evaluate(
          (b) =>
            b.getBoundingClientRect().bottom <= b.closest('.sheetBody').getBoundingClientRect().bottom + 1
        )
    )
    await shot(offline ? 'formOff' : 'form')
    await p.fill('#price', '175')
    if (offline) await p.fill('#secret', 'Код 44')
    await click('offer')
    await shot(offline ? 'offerOff' : 'offer')
    await click('buyerScan', 'scanScene')
    await p.waitForSelector('[data-do=buy]')
    await shot(offline ? 'approveOff' : 'approve')
    assert.doesNotMatch(await text('dialog'), /Код 44/)
    await click('buy')
    await shot(offline ? 'receipt' : 'auto')
    if (offline) await click('sellerScan', 'scanScene', 'switchActor')
    else await click('switchActor', 'switchActor')
    assert.match(await text('article'), /1\s?075/)
    await click('go:Модулі', offline ? 'go:Журнал' : 'go:Спорядження')
    assert.match(await text('article'), offline ? /Код 44/ : /Аптечка/)
    await click('switchActor')
    assert.match(await text('article'), /175/)
    await click('go:Стан')
    assert.match(await text('[data-tile=trade]'), /175/)
    await click('edit')
    assert.equal(await p.locator('[data-do="toggle:goal"]').count(), 0)
    await click('toggle:trade', 'saveLayout')
    assert.equal(await p.locator('[data-tile=trade]').count(), 0)
    await click('go:Модулі')
    assert.doesNotMatch(await text('article'), /Завдання фракції/)
    await click('go:Торгівля')
    assert.match(await text('article'), /175/)
  }
}
