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
// Phase F, 3ecfdb89e43529691c471ab9141ce8d5c95a5acb and deployed 1.39
const phaseH = blob === 'a2edd585391b2dd379f92edbd8c7bd8c7ede3ac5'
const phaseG = phaseH || blob === '47c9f4c832c20eb10364e71cf10a2fa2e4dbcdb9'
const phaseF = phaseG || ['726191b924c06adc6fdd81801960a91c0f8a7ae4','0c001aef1d014d40a8a6c64de565cf1825af2037'].includes(blob)
assert.ok(phaseF || phaseB || blob === '391bd1d2f50571c92efa95d07dd7298868884e6c')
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
          body: html.replace('setInterval(() => { if (sensSeen &&', 'setInterval(window.expireSignal = () => { if (sensSeen &&').replace(
            'draw();\n\n// офлайн',
            'draw();window.ref={role:()=>({useCmd,view:()=>cur,sensDrop,sensOff}),tables:()=>({SUITS,GOODS,PTS,TH_DEF}),canBase,perks:()=>P(),flush:()=>flushAcc(),state:()=>S,step,gameTick,useCode,mk,traderScan,draw,showRes,sensApply,repairCost,emiPhase,checkout:()=>({payMake,payRead,MY_ID})};\n// офлайн'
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
    if (phaseF) {
      const start = Date.UTC(2026, 1, 10, 12)
      await page.clock.setFixedTime(start)
      await page.evaluate(() => window.ref.gameTick())
      const trace = []
      for (const seconds of [1,6,12,10]) {
        await page.clock.setFixedTime(start + seconds * 1000)
        trace.push(await page.evaluate(() => {
          const { gameTick, state } = window.ref
          gameTick()
          return [state().speed, state().st.aliveTotal]
        }))
      }
      assert.deepEqual(trace, [[1,1],[1,6],[1,6],[1,6]])
      assert.equal(await page.evaluate(() => {
        const { useCode, mk, state, step } = window.ref
        useCode(mk('VODKA','one'))
        for (let i=0;i<300;i++) step()
        useCode(mk('VODKA','two'))
        return state().vodkaUntil - state().t
      }), 900)
      // Cold seek just before midnight. The next ordinary step starts the
      // already active event. Rollover clears it before end credit runs.
      const midnight = await page.evaluate(() => {
        const d = new Date()
        return d.setHours(24, 0, 0, 0)
      })
      await page.clock.setFixedTime(midnight - 2000)
      await page.evaluate(() => {
        window.ref.state().cfg = { emis: [{ c: 1439, on: 60 }] }
        window.ref.gameTick()
      })
      const rollover = []
      for (const offset of [-1000, 0, 1000]) {
        await page.clock.setFixedTime(midnight + offset)
        rollover.push(await page.evaluate(() => {
          const { gameTick, state, emiPhase } = window.ref
          gameTick()
          return [emiPhase()?.on ?? 0, state().st.emiSurv]
        }))
      }
      assert.deepEqual(rollover, [[1,0],[0,0],[0,0]])
      if (phaseG) {
        const trace = await page.evaluate(() => {
          const {state,step}=window.ref
          const s=state(), initial=JSON.stringify(s)
          function run(place,rad,t=60){
            Object.assign(s,JSON.parse(initial),{hp:100,place,rad,emiStart:0})
            for(let i=0;i<t;i++)step()
            return [Math.round(s.rad),+s.hp.toFixed(2),!!s.dead]
          }
          return [['radWeak','radMid','radStrong'].map(z=>run(z,0)),[19,20,35,45,55,65,75,85,95].map(n=>run('clear',n)[1]),run('radStrong',0,100)[2]]
        })
        assert.deepEqual(trace,[[[8,100,false],[20,100,false],[60,96.8,false]],[100,98,97,95,92,88,82,73,60],true])
      }
      if (phaseG || blob === '0c001aef1d014d40a8a6c64de565cf1825af2037') {
        const checkout = await page.evaluate(() => {
          const {state, mk, useCode, checkout} = window.ref
          const {MY_ID, payMake, payRead} = checkout()
          const s=state()
          s.bal=600
          const bill=mk('BILL','OTHER.600.42.Seller.MED50').split('|')
          const request=payRead(bill)
          const before=[s.hp,s.st.given]
          payMake(request,request.amt)
          const paid=[s.bal,s.hp===before[0],s.st.given===before[1],!!payRead(bill).e]
          s.bal=400
          s.trader=true
          const code=mk('PAY','OTHER.12.600.'+MY_ID+'.5.Buyer')
          useCode(code)
          useCode(code)
          return [...paid,s.bal,s.till.sum,s.till.n]
        })
        assert.deepEqual(checkout,[0,true,true,true,1000,600,1])
      }
      if (phaseH) {
        await require('./offline-142.cjs')(page)
        const changes = await page.evaluate(() => {
          const {state,step,flush} = window.ref
          const s = state(), saved = JSON.stringify(s)
          flush()
          Object.assign(s, { t:0, hp:100, rad:0, ach:{}, dead:false, place:'anomMid', suit:{k:'SCI',dur:100}, emiStart:0, ev:[] })
          for(let i=0;i<60;i++) step()
          const rows = s.ev.map(e=>[e.k,e.d]).sort()
          Object.assign(s, JSON.parse(saved))
          return rows
        })
        assert.deepEqual(changes,[['hp',-42.5],['suit',-7.5]])
        const perks = await page.evaluate(() => {
          const state = window.ref.state()
          const { ach, sciUntil } = state
          state.ach = Object.fromEntries('dance walker wolf unkill liq glow tan cure bar made chem hair medic darwin phoenix legend arch listen fix fash skin breath first loyal rich50 vet'.split(' ').map(id => [id, 1]))
          state.sciUntil = state.t + 1
          const totals = window.ref.perks()
          Object.assign(state, { ach, sciUntil })
          return totals
        })
        assert.deepEqual(perks, { anom:10, dmg:5, rad:10, thr:25, vodka:1+.05+.1, vodkaDur:660, emi:10, med:10, revive:765, repDisc:15, wear:13, reanim:120, heal:1+.05+.1+.05, warn:30 })
        const detector = await page.evaluate(() => {
          const { sensApply, state } = window.ref
          const sample = kind => { sensApply([kind,'1','8','-58']); return state().place }
          sample('X')
          const first = sample('A')
          const now = Date.now
          try {
            Date.now = () => now() + 7000
            window.expireSignal()
          } finally { Date.now = now }
          const after = [first, state().place, sample('A'), sample('X'), sample('A')]
          for (const disconnect of [window.ref.role().sensDrop, window.ref.role().sensOff]) {
            disconnect()
            after.push(state().place, sample('A'))
          }
          return after
        })
        assert.deepEqual(detector, ['anomMid','clear','anomNear','clear','anomMid','clear','anomNear','clear','anomNear'])
        const trace = await page.evaluate(() => {
          const { useCmd, view } = window.ref.role()
          const grant = (r) => useCmd({ t: 'R', r, n: 'test-' + r, f: 5 })
          grant('trader')
          const trader = view()
          grant('lead')
          const s = window.ref.state()
          const active = [trader, view(), s.leader, s.trader, !document.querySelector('#joinCard').hidden]
          const replay = !!grant('lead').e
          grant('plain')
          return [...active, replay, s.leader, s.trader]
        })
        assert.deepEqual(trace, ['trade', 'lead', 'Воля', true, true, true, '', false])
      }
      console.log('Offline reference checks passed', blob)
      return
    }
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
