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
    await click(seller, 'go:Модулі', 'go:Гаманець', 'request', 'offer')
    const code = await picture(seller)
    await click(seller, 'close', 'request', 'offer', 'close')
    await scan(buyer, code)
    await buyer.locator('[data-do=buy]').waitFor()
    if (process.env.PREVIEW) await buyer.screenshot({ path: process.env.PREVIEW + '390-approval.png' })
    await click(buyer, 'close')
    assert.equal((await state(buyer)).cash, 1250)
    await scan(buyer, code)
    await click(buyer, 'buy')
    const receipt = await picture(buyer)
    await click(buyer, 'close')
    await buyer.locator('[data-do=camera]:visible').first().waitFor()
    await scan(seller, receipt)
    assert.equal((await state(seller)).cash, 1400)
    assert.equal((await state(seller)).bills.length, 1)
    await scan(buyer, code)
    assert.equal((await state(buyer)).cash, 1100)
    await click(buyer, 'go:Модулі', 'go:Гаманець')
    const payment = buyer.locator('article .entry').first()
    assert.match(await payment.innerText(), /150/)
    if (process.env.PREVIEW) await buyer.screenshot({ path: process.env.PREVIEW + '390-qr-payment.png' })
    await payment.click()
    await buyer.locator('dialog .voucher.debit').waitFor()
    await click(buyer, 'close')
    await click(seller, 'samples', 'scan:POST', 'close', 'go:Модулі', 'go:Журнал')
    await seller.locator('.finding .entry').filter({ hasText: 'Журнал чергового' }).first().click()
    await click(seller, 'share:POST')
    await scan(buyer, await picture(seller))
    assert.equal((await state(buyer)).steps.free, 2)
    await click(seller, 'close')
    await click(buyer, 'close')
    const audio = seller.locator('.finding:has(.playback) .entry').first()
    await audio.click()
    await seller.locator('dialog .journalTransfer').click()
    await scan(buyer, await picture(seller))
    const received = await state(buyer)
    assert.equal(received.log[0].clip, true)
    assert.equal(received.log[0].original, false)
    assert.equal(received.steps.free, 2)
    assert.equal(received.cash, 1100)
    console.log('QR transfer, second outstanding invoice, replay and shared quest passed')
    if (live) {
      await buyer.evaluate(() => navigator.serviceWorker.ready)
      await buyer.context().setOffline(true)
      await buyer.reload()
      await buyer.waitForSelector('.tiles')
      assert.equal((await state(buyer)).cash, 1100)
      await click(buyer, 'go:Модулі', 'go:Журнал')
      await buyer.locator('.playback button').first().click()
      await buyer.waitForFunction(() => document.querySelector('audio').currentTime > 0)
      await buyer.locator('.soundBars.played i').first().waitFor()
      assert.equal(await buyer.locator('article .localTabs').count(), 0)
      console.log('offline reload passed')
    }
  } finally {
    await browser.close()
  }
})()
