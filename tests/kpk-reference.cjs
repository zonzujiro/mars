// Run explicitly against the public snapshot, never the deployed backend.
const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const html = fs.readFileSync(process.argv[2], 'utf8')
const blob = require('crypto')
  .createHash('sha1')
  .update('blob ' + Buffer.byteLength(html) + '\0')
  .update(html)
  .digest('hex')
// Phase E plan, index.html at dfa9e584a978151524573ca643fe6a9bd22e230e.
const phaseB = blob === '9470f9d191ce213ac55934fd8d09f94da941ad0e' || blob === '9f9b8211edfbd48ae978cbb32b41fc88419ae016'
assert.ok(phaseB || blob === '391bd1d2f50571c92efa95d07dd7298868884e6c')
;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    page.setDefaultTimeout(3000)
    await page.addInitScript(() => {
      window.setInterval = () => 0
    })
    await page.route('**/*', (r) => {
      const path = new URL(r.request().url()).pathname
      if (path === '/')
        return r.fulfill({
          contentType: 'text/html',
          body: html.replace(
            'draw();\n\n// офлайн',
            'draw();window.ref={state:()=>S,step,useCode,mk,traderScan,draw,showRes,sensApply,repairCost,emiPhase};\n// офлайн'
          )
        })
      if (path === '/pack/manifest.json')
        return r.fulfill({ json: { items: [{ id: 'A01', type: 'doc', title: 'Synthetic', text: 'test' }] } })
      return r.abort()
    })
    await page.goto('https://localhost/')
    await page.click('#regPackBtn')
    await page.fill('#regCs', 'Test')
    await page.click('#regGo')
    const result = await page.evaluate(() => {
      const { state, step, useCode, mk, traderScan } = window.ref,
        s = state()
      const row = () => [s.hp, Math.round(s.rad), s.dead, s.bal]
      const rows = [row()]
      s.place = 'radStrong'
      for (let i = 0; i < 60; i++) step()
      rows.push(row())
      if (s.t !== 60) throw Error('clock')
      s.place = 'anomNear'
      step()
      rows.push(row())
      window.ref.draw()
      if (s.t !== 61 || document.querySelector('#dTitle').textContent !== 'ТИ ЗАГИНУВ')
        throw Error('death screen')
      s.place = 'clear'
      useCode(mk('MED75', 'sample'))
      rows.push(row())
      useCode(mk('PAY', 'OTHER.1.300'))
      const sale = mk('SALE', 'T1.0.4.300')
      useCode(sale)
      if (!useCode(sale).e.includes('вже проведено')) throw Error('duplicate')
      rows.push(row())
      useCode(mk('QST', 'Q1'))
      for (const i of [0, 1]) useCode(mk('QSTEP', 'Q1.' + i))
      document.querySelector('#trId').value = 'T2'
      document.querySelector('[data-q="Q1"]').click()
      document.querySelector('#handBtn').click()
      traderScan(document.querySelector('#handQr').textContent)
      document.querySelector('#rwBtn').click()
      window.ref.showRes(useCode(document.querySelector('#rwQr').textContent))
      if (!document.querySelector('#res').textContent.includes('1500')) throw Error('reward')
      rows.push(row())
      return [rows, s.quests.Q1.step, s.prof.cs]
    })
    if (phaseB) {
      const trace = await page.evaluate(() => {
        const { state, step, useCode, mk, sensApply, repairCost, emiPhase } = window.ref
        const s = state()
        s.cfg = null
        s.rad = 0
        s.hp = 100
        s.ach = {}
        s.place = 'clear'
        const consume = (k) => useCode(mk(k, 'X'))
        const refused = !!consume('ANABIO').e
        consume('MED50')
        const replay = !!consume('MED50').e
        useCode(mk('SUIT', 'SCI-X'))
        s.emiStart = s.t
        for (let n = 0; n < 29; n++) step()
        const hidden = emiPhase() === null
        step()
        const warning = emiPhase().w
        for (let n = 0; n < 300; n++) step()
        const dose = s.rad,
          dur = s.suit.dur
        consume('ANABIO')
        step()
        s.sensOff = -17
        sensApply(['A', '1', '1', '-59'])
        const first = s.place
        sensApply(['A', '1', '1', '-59'])
        return [refused, replay, hidden, warning, dose, dur, s.rad, repairCost('STALK', 50), first, s.place]
      })
      console.log('Phase B', trace)
      assert.deepEqual(trace, [
        true,
        true,
        true,
        300,
        (100 / 60) * 0.7,
        99.875,
        (100 / 60) * 0.7,
        1050,
        'anomMid',
        'anomNear'
      ])
    }
    console.log(result)
    assert.deepEqual(result, [
      [
        [100, 0, false, 0],
        [100, 10, false, 0],
        [0, 10, true, 0],
        [30, 10, false, 0],
        [80, 10, false, 0],
        [80, 10, false, 1500]
      ],
      3,
      'Test'
    ])
  } finally {
    await browser.close()
  }
})()
