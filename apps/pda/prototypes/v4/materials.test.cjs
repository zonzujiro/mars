const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e.message)
    })
    p.on('dialog', (d) => d.accept())
    const click = (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click()
    const shot = (t) => p.screenshot({ path: process.env.PREVIEW + '390-' + t + '.png' })
    const wait = (s) => p.waitForFunction(s)
    p.setDefaultTimeout(12000)
    await p.goto(
      process.argv[2].startsWith('https')
        ? process.argv[2]
        : require('url').pathToFileURL(process.argv[2]).href,
      { timeout: 90000 }
    )
    await wait('journalReady')
    assert.equal(await p.locator('input[type=file]:visible').count(), 0)
    const media = await p.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 160
      c.height = 100
      const g = c.getContext('2d')
      g.fillStyle = 'orange'
      g.fillRect(0, 0, 160, 100)
      const photo = c.toDataURL().split(',')[1]
      const rec = new MediaRecorder(c.captureStream(12))
      const video = await new Promise((resolve) => {
        rec.ondataavailable = async (e) => resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))
        rec.start()
        setTimeout(() => {
          g.fillStyle = 'red'
          g.fillRect(5, 5, 20, 20)
        }, 100)
        setTimeout(() => rec.stop(), 500)
      })
      const voice = Array.from(new Uint8Array(await (await fetch(audio.src)).arrayBuffer()))
      return { photo, video, voice }
    })
    await click('order:0')
    await p.waitForTimeout(300)
    await shot('quest-media')
    const upload = async (a, name, mimeType, buffer, count) => {
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click(a)])
      await chooser.setFiles({ name, mimeType, buffer })
      await wait('!writing&&entries.length===' + count)
    }
    await upload('importQuest:0', 'test.png', 'image/png', Buffer.from(media.photo, 'base64'), 1)
    await upload('importMemo', 'test.webm', 'video/webm', Buffer.from(media.video), 2)
    await upload('importMemo', 'test.wav', 'audio/wav', Buffer.from(media.voice), 3)
    assert(await p.evaluate(() => entries.every((n) => n.questId === 0) && remaining() === 156))
    await p.reload({ timeout: 90000 })
    await wait('journalReady')
    await click('order:0')
    await click('questJournal:0')
    assert.equal(await p.locator('.memo').count(), 3)
    await wait(
      'document.querySelector(".diaryPhoto[src]").tagName==="VIDEO"&&document.querySelector("img.diaryPhoto").naturalWidth>0'
    )
    await click('toggle')
    await click('panel:Сервіс')
    await click('finish')
    await wait('s.ended')
    await p.evaluate(() => {
      const boxes = document.querySelectorAll('[data-testimony]')
      boxes[0].click()
      boxes[1].click()
    })
    await wait('!writing&&entries.filter(e=>e.selected).length===2')
    await p.locator('[data-a^="story:"]').click()
    assert.equal(await p.locator('.chronicle .memo').count(), 2)
    await shot('story')
    await click('storyBack')
    assert.equal(await p.locator('.chronicle .memo').count(), 3)
    assert.deepEqual(errors, [])
    console.log('photo, video, audio, quest, history and private story passed')
  } finally {
    await b.close()
  }
})()
