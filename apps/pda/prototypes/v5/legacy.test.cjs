const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    const pages = await Promise.all(
      [1, 2].map(async () => {
        const p = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
        p.setDefaultTimeout(5000)
        p.on('pageerror', (e) => console.log(e.message))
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
        await p.waitForSelector('.tiles')
        return p
      })
    )
    const [seller, buyer] = pages
    const click = async (p, ...args) => {
      for (const x of args)
        await p
          .locator('[data-do="' + x + '"]:visible')
          .first()
          .click()
    }
    const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('mars.demo.v5.1')).p)
    const picture = (p) => p.locator('.code').evaluate((svg) => new XMLSerializer().serializeToString(svg))
    async function scan(p, svg) {
      await p.evaluate(async (text) => {
        const img = new Image()
        img.src = 'data:image/svg+xml;charset=utf8,' + encodeURIComponent(text)
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 680
        const g = c.getContext('2d')
        function draw() {
          g.fillStyle = 'white'
          g.fillRect(0, 0, 680, 680)
          g.drawImage(img, 0, 0, 680, 680)
        }
        draw()
        setInterval(draw, 100)
        navigator.mediaDevices.getUserMedia = async () => c.captureStream(12)
      }, svg)
      if (!(await state(p)).ended) await click(p, 'go:Сканер')
      await click(p, 'camera')
      await p.waitForFunction(() => !document.querySelector('video') && !document.querySelector('#capture'))
    }
    const lab = (p, ...xs) => click(p, 'lab', ...xs)
    const sim = (p, ...xs) => click(p, 'lab', 'sim', ...xs)
    const shot = async (name, p = buyer) => {
      await p.waitForTimeout(370)
      if (process.env.PREVIEW)
        await p.screenshot({ path: process.env.PREVIEW + name + '.png', animations: 'disabled' })
    }
    await lab(seller, 'role:3')
    await lab(buyer, 'role:3', 'devices', 'bind:self')
    await buyer.fill('#serial', 'DEMO-24')
    await click(buyer, 'attach:self')
    await lab(buyer, 'role:0')
    await click(buyer, 'go:Сканер', 'samples', 'scan:MED', 'take')
    await lab(buyer, 'team:ghost')
    const before = await state(buyer)
    await click(buyer, 'go:Модулі', 'go:Профіль')
    await buyer.locator('[data-do=end]').scrollIntoViewIfNeeded()
    await shot('profile')
    await click(buyer, 'end')
    await shot('warning')
    const hold = buyer.locator('.holdEnd')
    await hold.press('Space', { delay: 250 })
    await buyer.waitForTimeout(3100)
    assert.ok(!(await state(buyer)).ended)
    await hold.scrollIntoViewIfNeeded()
    const rect = await hold.boundingBox()
    await buyer.mouse.move(rect.x + 20, rect.y + 20)
    await buyer.mouse.down()
    await buyer.waitForTimeout(3200)
    await buyer.mouse.up()
    assert.ok((await state(buyer)).ended)
    await shot('farewell')
    await buyer.reload()
    await buyer.waitForSelector('.legacy')
    await buyer.locator('.legacy details').first().locator('summary').click()
    await buyer.locator('.legacyStats').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    const titles = await buyer.locator('.legacy summary').allTextContents()
    assert.ok(titles.includes('Польова записка') && titles.includes('Сигнал із табору'))
    await shot('history')
    await buyer.setViewportSize({ width: 320, height: 680 })
    await lab(buyer, 'tactical')
    assert.equal(await buyer.locator('.finalPortrait img').count(), 0)
    await shot('tactical')
    await lab(buyer, 'tactical')
    await buyer.setViewportSize({ width: 390, height: 844 })
    await click(buyer, 'new')
    await buyer.fill('#name', 'Верес')
    await buyer.fill('#bio', 'Провідник із північної застави.')
    await shot('create')
    await click(buyer, 'save')
    await shot('pending')
    await click(buyer, 'requestActivation')
    await scan(seller, await picture(buyer))
    await shot('approve', seller)
    await click(seller, 'authorize')
    await click(buyer, 'close')

    await click(buyer, 'camera', 'manual')
    await buyer.fill(
      '#manualCode',
      'M5:' + JSON.stringify({ kind: 'activation', to: 'wrong', game: 'sector07-demo-1' })
    )
    await click(buyer, 'submitCode')
    assert.ok((await state(buyer)).ended)
    await buyer.waitForTimeout(2800)
    await scan(buyer, await picture(seller))
    const after = await state(buyer)
    assert.equal(after.name, 'Верес')
    assert.equal(after.team, 'free')
    assert.equal(after.round, before.round)
    assert.equal(after.sensor, before.sensor)
    assert.equal(after.clock, before.clock)
    assert.notEqual(after.id, before.id)
    assert.ok(before.seen.length > 0)
    assert.deepEqual(after.seen, before.seen)
    assert.deepEqual(after.items, [])
    assert.equal(after.cash, 0)
    assert.equal(after.log.length, 1)
    assert.deepEqual(after.steps, {})
    assert.equal(after.sensor, 'DEMO-24')
    assert.equal(after.office.devices[0].owner, after.id)
    await buyer.locator('.ceremony').waitFor({ state: 'hidden' })
    await shot('return')
    await click(buyer, 'go:Модулі', 'go:Хронологія', 'archive', 'old:0')
    assert.match(await buyer.locator('dialog').innerText(), /Сокіл/)
    assert.equal(await buyer.locator('dialog [data-do=new]').count(), 0)
    assert.match(
      await buyer
        .locator('dialog .finalPortrait')
        .evaluate((el) => getComputedStyle(el, '::before').backgroundImage),
      /farewell-ghost/
    )
    await click(buyer, 'close')
    await click(seller, 'close')
    await lab(seller, 'team:chem')
    await lab(seller, 'role:1', 'invite')
    await scan(buyer, await picture(seller))
    await click(buyer, 'accept')
    assert.equal((await state(buyer)).team, 'chem')
    assert.equal(
      await buyer.evaluate(() => JSON.parse(localStorage.getItem('mars.demo.v5.1')).archive[0].team),
      'ghost'
    )
    console.log('Hold, reload, two-PDA activation and archive passed')
  } finally {
    await browser.close()
  }
})()
