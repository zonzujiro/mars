const { chromium } = require('playwright')
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path')
const dir = process.argv[2] || process.env.MARS_V5
if (!dir) throw Error('Provide the built v5-demo directory or demo URL')
const tactical = process.argv[3] === 'tactical'
const live = dir.startsWith('https://')
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    for (const [width, height, team] of [
      [1366, 844, 'free'],
      [390, 844, 'ghost'],
      [320, 680, 'chem'],
      [430, 860, 'bandit'],
      [844, 390, 'free']
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
      })
      p.setDefaultTimeout(4000)
      const errors = []
      p.on('pageerror', (err) => errors.push(err.message))
      if (!live)
        await p.route('https://mars.test/**', (r) =>
          r.fulfill({
            path: path.join(
              dir,
              new URL(r.request().url()).pathname === '/' ? 'index.html' : new URL(r.request().url()).pathname
            )
          })
        )
      if (tactical) await p.addInitScript(() => localStorage.setItem('mars.v5.tactical', 'on'))
      await p.goto(live ? dir : 'https://mars.test/', { timeout: 60000 })
      const button = (x) => p.locator('[data-do="' + x + '"]:visible').first()
      const click = async (...xs) => {
        for (const x of xs) await button(x).click()
      }
      await p.waitForSelector(tactical ? 'body.tactical .status' : '.status')
      await p.evaluate(() => document.fonts.ready)
      const frame = () =>
        p.evaluate(() =>
          ['#phone', '#case', '#phone section'].map((sel) => {
            const { width, height } = document.querySelector(sel).getBoundingClientRect()
            return [width, height]
          })
        )
      const baseline = await frame()

      await checkRoles({ width, click, p, frame, baseline })

      const { receipt } = await openReceipt({ width, click, team, p })
      const check = async (name) => {
        await p.waitForSelector('dialog[open]')
        const result = await p.evaluate((name) => {
          const glass = document.querySelector('#phone section'),
            d = document.querySelector('dialog[open]')
          const r = glass.getBoundingClientRect(),
            a = d.getBoundingClientRect()
          const issues = []
          function checkSheetKind() {
            if (name === 'receipt' && (a.height > r.height * 0.8 || !d.querySelector('.handle')))
              issues.push('lost wallet context')
            if (
              name === 'payment' &&
              (d.classList.contains('fullpage') ||
                !d.querySelector('.handle') ||
                !d.querySelector('.moneyValue input'))
            )
              issues.push('expected amount sheet')
            if (['profile', 'document', 'camera'].includes(name) && Math.abs(a.top - r.top) > 1)
              issues.push('expected full screen')
          }
          checkSheetKind()
          if (d.querySelector('.sheetBody').scrollWidth > d.clientWidth + 1) issues.push('content overflow')
          if (!glass.contains(d) || d.matches(':modal')) issues.push('outside PDA or browser-modal')
          if (
            a.left < r.left - 1 ||
            a.right > r.right + 1 ||
            a.top < r.top - 1 ||
            Math.abs(a.bottom - r.bottom) > 1
          )
            issues.push('overlay detached from device bottom')
          if (d.scrollWidth > d.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth)
            issues.push('horizontal overflow')
          if (!d.contains(document.activeElement)) issues.push('focus missing')
          if (!document.querySelector('article').inert) issues.push('underlying content active')
          for (const el of d.querySelectorAll('button,input,select,textarea')) {
            const box = el.getBoundingClientRect()
            if (box.width && (box.width < 43.9 || box.height < 43.9))
              issues.push('small target ' + el.outerHTML.slice(0, 65))
          }
          return issues
        }, name)
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
        assert.deepEqual(result, [], width + ' ' + name + ' ' + result.join(', '))
      }

      await checkPayment({ check, click, p, receipt, width })
      const capture = async (name) => {
        if (tactical) {
          const boxes = await p
            .locator(
              '#phone :is(.playback button,.scannerActions .shutter svg,.apps button>span,.mission small,.entry,.momentBody,.quickBar button,.arrangeItem):visible'
            )
            .evaluateAll((els) =>
              els
                .filter((e) => {
                  const s = getComputedStyle(e)
                  return (
                    s.backgroundImage !== 'none' ||
                    s.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
                    s.boxShadow !== 'none'
                  )
                })
                .map((e) => e.outerHTML.slice(0, 80))
            )
          assert.deepEqual(boxes, [], name)
        }
        if (process.env.PREVIEW)
          await p.screenshot({ path: process.env.PREVIEW + width + '-' + name + '.png' })
      }

      await checkAtlas({ capture, click, p, team, receipt, check, width })

      const { seeded } = await checkMissions({ click, team, p, capture })

      await checkJournalPlayback({ click, p, check, capture })

      await checkProfileAndCamera({ click, check, capture, p })

      await checkNavigationHistory({ click, button, p, seeded, capture })

      await checkPortraitAndManualEntry({ click, p, capture })
      assert.deepEqual(errors, [])
      console.log(width, team, 'passed')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()

async function checkRoles({ width, click, p, frame, baseline }) {
  for (const role of [1, 2, 3, 0]) {
    if (width <= 1000) await click('lab')
    await click('role:' + role)
    if (role === 3) {
      await p.locator('article [data-do="register"]').waitFor()
      if (process.env.PREVIEW)
        await p.locator('#phone').screenshot({ path: process.env.PREVIEW + width + '-organizer.png' })
    }
    assert.deepEqual(await frame(), baseline, 'PDA size changed at ' + width + ' for role ' + role)
  }
}
async function openReceipt({ width, click, team, p }) {
  if (width <= 1000) await click('lab')
  await click('team:' + team, 'go:Персонаж')
  if (width === 1366) await click('run')
  assert.equal(await p.locator('.effects button,.localTabs').count(), 0)
  await p
    .locator('.effects')
    .getByText(/Аномалія/)
    .first()
    .click()
  assert.equal(await p.locator('dialog[open]').count(), 0)
  await click('go:Модулі', 'go:Хронологія')
  assert.equal(
    await p
      .locator('button.moment')
      .filter({ hasText: /Аномалія/ })
      .count(),
    0
  )
  const receipt = p
    .locator('button.moment')
    .filter({ hasText: /Зараховано 500/ })
    .first()
  await receipt.click()
  return { receipt }
}
async function checkPayment({ check, click, p, receipt, width }) {
  await check('receipt')
  await click('expand')
  await p.keyboard.press('Escape')

  await receipt.click()
  const pos = await p.locator('.handle').boundingBox()
  await p.mouse.move(pos.x + 55, pos.y + 15)
  await p.mouse.down()
  await p.mouse.move(pos.x + 55, pos.y + 95, { steps: 6 })
  await p.mouse.up()
  await p.waitForSelector('dialog', { state: 'hidden' })
  await receipt.click()
  await p.goBack()
  await p.waitForSelector('dialog', { state: 'hidden' })
  assert.ok(await p.locator('article .moment:focus').count())
  if (width === 1366) await click('run')
  await click('go:Модулі', 'go:Гаманець')
  assert.equal(await p.locator('article .entry').count(), 8)
  assert.equal(await p.locator('article .entry .plus').count(), 4)
  if (!tactical) {
    assert(
      await p
        .locator('.walletActions svg')
        .evaluateAll(
          (nodes) =>
            nodes.length === 2 &&
            nodes.every(
              (n) =>
                getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                getComputedStyle(n).padding === '0px'
            )
        )
    )
    assert(
      await p
        .locator('article .entry')
        .evaluateAll((nodes) =>
          nodes.every(
            (n) =>
              getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)' &&
              getComputedStyle(n).boxShadow === 'none'
          )
        )
    )
  }
  await p.locator('article .entry').first().click()
  await check('receipt')
  await click('close', 'request')
  await check('payment')
  await click('close', ...(tactical ? ['go:Модулі'] : []), 'go:Мапа')
}
async function checkAtlas({ capture, click, p, team, receipt, check, width }) {
  await capture('atlas')
  await click('layers', 'layer:1')
  assert.equal(await p.locator('.land button').count(), 4)
  await click('layers', 'layer:0')
  const land = p.locator('.land'),
    before = await land.boundingBox()
  await click('zoom')
  const after = await land.boundingBox()
  for (const axis of ['width', 'height']) assert.ok(Math.abs(after[axis] / before[axis] - 1.5) < 0.01)
  await click('minus', 'go:Модулі')
  await capture('modules')
  await click('go:Хронологія')
  const timeline = p.locator('.timeline')
  await capture('timeline')
  assert.ok(await timeline.getByText(/Зараховано 500/).count())
  assert.ok(await timeline.getByText(/100% → 84%/).count())
  if (team !== 'free') assert.ok(await timeline.getByText(/Вільні →/).count())
  assert.ok(await timeline.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await receipt.click()
  await check('timeline-detail')
  await click('close')
  if (width === 1366) {
    await click('hit', 'tick')
    await timeline.locator('summary').first().waitFor()
    assert.match(await timeline.locator('summary').first().innerText(), /84% → 68%/)
    await timeline.locator('summary').first().click()
    assert.equal(await timeline.locator('details[open] .fact').count(), 2)
  }
}
async function checkMissions({ click, team, p, capture }) {
  await click('go:Модулі', 'go:Завдання фракції')
  const seeded = team === 'free'
  const previews = p.locator('.recent .entry')
  assert.equal(await previews.count(), seeded ? 6 : 0)
  assert.equal(await p.locator('.recent img').count(), seeded ? 2 : 0)

  await capture('objective')
  assert.equal(await p.locator('.progress i').count(), seeded ? 3 : 1)
  const box = await p.locator('.mission').boundingBox()
  await p.mouse.move(box.x + 220, box.y + 80)
  await p.mouse.down()
  await p.mouse.move(box.x + 30, box.y + 80, { steps: 6 })
  await p.mouse.up()
  assert.equal(await p.locator('article .localTabs').count(), 0)
  assert.equal(await p.locator('article .mission').count(), 1)
  assert.equal(await p.getByText('Без відомого зв’язку').count(), 0)
  assert.equal(await p.getByText('Матеріали завдання').count(), 0)
  return { seeded }
}
async function checkJournalPlayback({ click, p, check, capture }) {
  await click('findings')
  await p.locator('.feed .entry').first().click()
  await check('finding')
  await click('close')
  assert.equal(await p.locator('.feed .entry').count(), 14)
  await p.waitForFunction(() => document.querySelector('audio')?.duration > 0)
  await capture('journal')
  assert.equal(await p.locator('article .localTabs,article [data-do^="pane:"]').count(), 0)
  assert.doesNotMatch(await p.locator('article').innerText(), /Дії з QR|пломб|Доставка зразка/i)
  await p.locator('.soundBars.played i').first().waitFor()
  await p.waitForFunction(() => document.querySelector('audio')?.duration > 0)
  await p
    .locator('.soundTrack input')
    .first()
    .evaluate((el) => {
      el.value = el.max * 0.4
      el.dispatchEvent(new Event('input'))
    })
  await p.locator('.playback button').first().click()
  await p.waitForFunction(() => {
    const a = document.querySelector('audio')
    return !a.paused && a.currentTime > a.duration * 0.41
  })
  await capture('wave')
  await p.locator('.playback button').first().click()
  assert.ok(
    await p
      .locator('audio')
      .first()
      .evaluate((a) => a.paused)
  )
  await p.locator('.finding:has(audio) .entry').first().click()
  await p.locator('dialog .playback button').click()
  await p.waitForFunction(() => document.querySelector('dialog audio').currentTime > 0)
  await capture('audio-detail')
  await click('close')
  assert.ok(
    await p
      .locator('article audio')
      .first()
      .evaluate((a) => a.paused)
  )
  await p.locator('article .entry').first().click()
  await check('document')
}
async function checkProfileAndCamera({ click, check, capture, p }) {
  await click('close', 'go:Модулі', 'go:Профіль', 'profile')
  await check('profile')
  await click('close', 'go:Стан', 'edit')
  await check('widgets')
  await click('close', 'go:Сканер')
  await capture('finder')
  const frameBox = await p.locator('.finder').boundingBox()
  await p.mouse.move(frameBox.x + 180, frameBox.y + 85)
  await p.mouse.down()
  await p.mouse.move(frameBox.x + 25, frameBox.y + 85, { steps: 5 })
  await p.mouse.up()
  await p.getByText('Антирад', { exact: true }).first().waitFor()
  await click('prevCode', 'shutter')
  await check('shutter')
  await click('close', 'manual')
  await p.fill('#manualCode', 'MED')
  await click('submitCode')
  await check('manual')
  await click('close', 'samples')
  await check('scanner')
  await click('close')
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      new Promise(
        (resolve) =>
          (window.releaseCamera = () =>
            resolve({ getTracks: () => [{ stop: () => (window.trackStopped = true) }] }))
      )
  })
  await click('camera')
  await check('camera')
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
    window.releaseCamera()
  })
  await p.waitForFunction(() => window.trackStopped && !document.querySelector('dialog').open)
  await p.evaluate(() => (navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('denied'))))
  await click('camera')
  await p.getByText(/Камера недоступна/).waitFor()
  await click('close', 'die')
  await check('confirm')
}
async function checkNavigationHistory({ click, button, p, seeded, capture }) {
  await click('close', 'go:Модулі')
  const target = button('go:Налаштування')
  await target.focus()
  const y = await p.locator('article').evaluate((el) => el.scrollTop)
  await p.keyboard.press('Enter')
  await button('back').waitFor()
  await p.goBack()
  await target.waitFor()
  assert.ok(await target.evaluate((el) => document.activeElement === el))
  assert.equal(await p.locator('article').evaluate((el) => el.scrollTop), y)
  await click('go:Сканер', 'samples', 'scan:POST', 'close', 'go:Модулі', 'go:Завдання фракції')
  await p.locator('.questNode.complete').first().waitFor()
  assert.match(await p.locator('.questNode.complete .entry').first().innerText(), /Журнал чергового/)
  assert.equal(await p.locator('.progress i').count(), seeded ? 3 : 2)
  assert.equal(await p.locator('.progress .current').count(), 1)
  await capture('objective-linked')
  assert.equal(await p.locator('article .localTabs').count(), 0)
  await p.locator('.questNode').last().scrollIntoViewIfNeeded()
  await capture('objective-history')
}
async function checkPortraitAndManualEntry({ click, p, capture }) {
  await click('go:Персонаж')
  const portrait = p.locator('.identityCard img')
  await portrait.evaluate((img) => img.decode())
  await capture('character')
  await p.locator('.kitLink .armor').waitFor()
  assert.match(await p.locator('.charge').innerText(), /Демо · 92%/)
  await p.locator('.identityCard').click()
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas')
      c.width = 240
      c.height = 300
      const ctx = c.getContext('2d')
      ctx.fillStyle = 'teal'
      ctx.fillRect(0, 0, 240, 300)
      const stream = c.captureStream(10)
      stream.getVideoTracks()[0].requestFrame()
      return stream
    }
  })
  await click('portrait')
  await p.waitForFunction(() => document.querySelector('video')?.videoWidth > 0)
  await click('snap')
  const saved = await p.locator('#portrait').getAttribute('src')
  assert.match(saved, /^data:image\/jpeg/)
  await click('save')
  assert.equal(await portrait.getAttribute('src'), saved)
  await p.reload({ timeout: 60000 })
  await click('go:Персонаж')
  assert.equal(await portrait.getAttribute('src'), saved)
  await p.evaluate(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await click('go:Сканер')
  assert.equal(await p.locator('.scanner .paper,.scanner .sampleIndex').count(), 0)
  assert.equal(await p.locator('.shutter[data-do="camera"]').count(), 1)
  await click('manual')
  await p.fill('#manualCode', 'JOIN')
  await click('submitCode')
  await p.getByText('Демо-код недоступний у грі').waitFor()
  assert.equal(await p.locator('dialog[open]').count(), 0)
}
