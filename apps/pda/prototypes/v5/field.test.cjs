const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const dir = process.argv[2],
      live = dir.startsWith('https')
    const pages = await Promise.all(
      [1, 2].map(async () => {
        const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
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
      await click(p, 'go:Сканер', 'camera')
      await p.waitForFunction(() => !document.querySelector('video') && !document.querySelector('#capture'))
    }
    const lab = (p, ...xs) => click(p, 'lab', ...xs)
    const sim = (p, ...xs) => click(p, 'lab', 'sim', ...xs)
    await lab(seller, 'team:ghost')
    await lab(seller, 'role:1', 'invite')
    await scan(buyer, await picture(seller))
    await click(buyer, 'accept')
    assert.equal((await state(buyer)).team, 'ghost')
    await click(
      buyer,
      'go:Сканер',
      'samples',
      'scan:SHARE',
      'close',
      'samples',
      'scan:LAB',
      'close',
      'go:Стан',
      'go:Завдання фракції',
      'report'
    )
    await click(seller, 'close')
    await scan(seller, await picture(buyer))
    await click(seller, 'approve')
    await click(buyer, 'close')
    await scan(buyer, await picture(seller))
    assert.equal((await state(buyer)).steps.ghost, 3)
    const member = (await state(buyer)).id
    await click(buyer, 'close')
    await click(
      seller,
      'close',
      'go:Стан',
      'go:Керування фракцією',
      'member:' + member,
      'expel:' + member,
      'close'
    )
    assert.ok(!(await state(seller)).office.members.find((m) => m.id === member).pendingRemoval)
    await click(seller, 'member:' + member, 'expel:' + member, 'issueRemoval:' + member)
    await scan(buyer, await picture(seller))
    assert.equal((await state(buyer)).team, 'free')
    console.log('Recruitment, evidence, addressed approval and expulsion passed')
    await click(seller, 'close')
    await lab(seller, 'role:2')
    assert.doesNotMatch(await seller.locator('article').innerText(), /Пломби QR|Експорт JSON|Звіт/)
    await click(seller, 'stock:SECRET')
    await seller.fill('#secret', 'Двері на сході')
    await click(seller, 'offer')
    await scan(buyer, await picture(seller))
    assert(!(await buyer.locator('dialog').innerText()).includes('Двері на сході'))
    await click(buyer, 'buy')
    await click(seller, 'close')
    assert.match(await buyer.locator('dialog').innerText(), /Двері на сході/)
    const receiptCode = await picture(buyer)
    await scan(seller, receiptCode)
    assert.equal((await state(seller)).office.sales.length, 1)
    assert((await state(buyer)).log.some((e) => e.detail === 'Двері на сході'))
    await click(buyer, 'close', 'go:Модулі', 'go:Гаманець', 'exchange', 'quote', 'convert')
    assert.equal((await state(buyer)).cash, 1440)
    console.log('Trader controls, information sale, commission passed')
    await sim(buyer, 'rules', 'mode:sensor')
    await sim(buyer, 'storm')
    for (let i = 0; i < 6; i++) await sim(buyer, 'tick')
    assert.equal((await state(buyer)).rad, 66)
    await sim(buyer, 'tick')
    assert((await state(buyer)).dead)
    for (const command of ['jump', 'base:free', 'jump']) await sim(buyer, command)
    assert(!(await state(buyer)).dead)
    await lab(seller, 'role:3', 'devices', 'bind:self')
    await seller.fill('#serial', 'D-7')
    await click(seller, 'attach:self', 'begin', 'complete', 'resume')
    assert.equal((await state(seller)).sensor, 'D-7')
    assert.equal((await state(seller)).started, false)
    await click(seller, 'begin')
    await scan(seller, receiptCode)
    assert.equal((await state(seller)).cash, 0)
    assert.equal((await state(seller)).office.devices.length, 1)
    assert.match(await seller.locator('.scanError').innerText(), /Інша гра/)
    console.log('Sensor emission, revival, provisioning and game closure passed')
  } finally {
    await browser.close()
  }
})()
