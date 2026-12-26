const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  })
  try {
    for (const width of [390, 320]) {
      const p = await b.newPage({
        viewport: { width, height: width === 320 ? 568 : 844 },
        permissions: width === 390 ? ['microphone'] : [],
        hasTouch: true
      })
      const errors = []
      p.on('console', (m) => console.log(m.text().slice(0, 190)))
      p.on('pageerror', (e) => {
        console.log(e.message)
        errors.push(e.message)
      })
      p.setDefaultTimeout(6000)
      const click = (a) =>
        p
          .locator('[data-a="' + a + '"]:visible')
          .first()
          .click()
      const wait = (expr) => p.waitForFunction(expr)
      const shot = (t) => p.screenshot({ path: process.env.PREVIEW + width + '-' + t + '.png' })
      await p.goto(require('url').pathToFileURL(process.argv[2]).href)
      await wait('journalReady')

      if (width === 320)
        await p.evaluate(() => {
          navigator.mediaDevices.getUserMedia = () =>
            Promise.reject(new DOMException('Denied', 'NotAllowedError'))
        })
      await click('record')
      if (width === 320) {
        await wait('!micState')
        console.log(await p.locator('output').innerText())
        assert.equal(await p.evaluate(() => entries.length), 0)
        await p.locator('.recorder .openFace').click()
      } else {
        await p.waitForTimeout(520)
        console.log(
          await p.evaluate(async () => [
            micState,
            document.querySelector('output').textContent,
            location.protocol,
            typeof MediaRecorder,
            (await navigator.permissions.query({ name: 'microphone' })).state
          ])
        )
        await wait('micState==="live"')
        await shot('recording')
        await p.evaluate(() => {
          surface = 1
          render()
        })
        assert(
          await p.locator('#micBar button').evaluate((el) => {
            const r = el.getBoundingClientRect()
            return document.elementFromPoint(r.x + 8, r.y + 8) === el
          })
        )
        await p.evaluate(() => {
          surface = 0
          render()
        })
        await click('go:Журнал')
        await click('section:Нотатки')
        await p.waitForTimeout(1750)
        await click('record')
        await wait('!micState&&!writing&&entries.length===1')
      }
      await p.selectOption('[data-link=compose]', '-1')
      await p.fill('#note', 'Розвідка біля мосту <ніч>')
      await click('note')
      await wait('!writing&&entries.some(e=>e.text)')
      await p.waitForTimeout(2450)
      await shot('notes')
      await p.reload()
      await wait('journalReady')
      assert.equal(await p.evaluate(() => entries.find((e) => e.text).questId), -1)
      assert.equal(await p.evaluate(() => entries.filter((e) => e.text).length), 1)
      if (width === 390) {
        const result = await p.evaluate(async () => {
          const blob = entries.find((e) => e.blob).blob
          const ac = new AudioContext(),
            buf = await ac.decodeAudioData(await blob.arrayBuffer())
          await ac.close()
          return [blob.type, buf.duration, buf.getChannelData(0).some((x) => Math.abs(x) > 0.001)]
        })
        console.log(result)
        assert(result[1] > 1 && result[2])
        await click('turn:recorder')
        await p.waitForTimeout(330)
        await shot('clips')
        await p.locator('.recorder .openFace').click()
        await p.locator('.tapePlay').first().click()
        await wait('document.querySelector("audio").currentTime>0')
      }
      if (width === 390) {
        await p.locator('.tapePlay').first().click()
        await p.locator('.memo select').first().selectOption('1')
        await wait('!writing&&entries.find(e=>e.text).questId===1')
        await click('go:Журнал')
        await click('order:1')
        await click('questJournal:1')
        assert.equal(await p.locator('.memo').count(), 1)
        await click('go:Стан')
        await click('turn:recorder')
        await p.waitForTimeout(400)
        const r = await p.locator('.micButton').boundingBox()
        await p.mouse.move(r.x + 20, r.y + 20)
        await p.mouse.down()
        await wait('micState==="live"')
        await p.waitForTimeout(1050)
        await p.mouse.up()
        await wait('!writing&&!micState&&entries.length===3')
        await p.locator('.recorder .openFace').click()
        p.once('dialog', (d) => d.accept())
        await p.locator('[data-a^="removeMemo:"]').first().click()
        await wait('entries.length===2')
      }
      await click('toggle')
      await click('panel:Сервіс')
      p.on('dialog', (d) => d.accept())
      await click('finish')
      await wait('s.ended')
      await p.waitForTimeout(350)
      await p.reload()
      await wait('journalReady&&s.ended')
      await p.locator('.memo').first().scrollIntoViewIfNeeded()
      await shot('timeline')
      assert((await p.locator('.chronicle').innerText()).endsWith('Гру завершено'))
      assert.equal(await p.locator('.memo').count(), width === 390 ? 2 : 1)
      await Promise.all([p.waitForEvent('load'), click('reset')])
      await wait('journalReady&&!s.ended')
      assert.equal(await p.evaluate(() => myNotes().length), 0)
      await p.locator('.recorder .openFace').click()
      await p.locator('[data-a^="past:"]').last().click()
      await p.locator('.memo').first().waitFor()
      await p.locator('.memo:has(p) [data-a^="removeMemo:"]').first().click()
      await wait('entries.every(e=>!e.text)')
      if (width === 390) {
        await p.evaluate(async () => {
          const clip = {
            ...contextEntry(),
            blob: entries.find((n) => n.blob).blob,
            seconds: 178,
            title: 'Quota fixture'
          }
          await commitEntry(clip)
          go('Стан')
          render()
        })
        assert.equal(await p.evaluate(() => clipLimit()), 2)
        await click('record')
        await wait('micState==="live"')
        await wait('!micState&&!writing&&remaining()===0')
        await click('record')
        assert.equal(await p.evaluate(() => micState), '')
        assert.equal(
          await p.evaluate(async () => {
            try {
              await insertClip({ ...myNotes()[0], id: newId() })
              return false
            } catch (e) {
              return e.message === 'audio-budget'
            }
          }),
          true
        )
      }
      assert.deepEqual(errors, [])
      console.log(width, 'passed')
      await p.close()
    }
  } finally {
    await b.close()
  }
})()
