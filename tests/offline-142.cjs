// Loaded only by the pinned 1.42 harness. Compare actual outputs of both engines.
const assert = require('node:assert/strict')
module.exports = async function compare(page) {
  const { initialField, advance, eligible, suits, teams, defaultThresholds } =
    await import('../packages/game-domain/field.ts')
  const fresh = () => initialField('synthetic', { names: [] }, 0)
  const { catalog, quote } = await import('../packages/game-domain/trade.ts')
  const { score } = await import('../packages/game-domain/results.ts')
  const { SUITS, GOODS, PTS, TH_DEF } = await page.evaluate(() => window.ref.tables())
  assert.deepEqual(Object.values(TH_DEF), defaultThresholds)
  for (const [id, { n, ...rules }] of Object.entries(SUITS))
    assert.deepEqual(suits[id], { name: n, ...rules })
  for (const shop of ['T1', 'T2']) {
    assert.deepEqual(
      catalog(shop),
      GOODS[shop].map(({ k, n, p }) => ({ item: k.replace(':', '-'), name: n, amount: p }))
    )
  }
  const stats = { alive: 7199, quests: 3, survived: 2, ach: 7, notes: 4, deaths: 5, stormDeaths: 2 }
  assert.equal(
    score(stats),
    PTS.hour +
      3 * PTS.quest +
      2 * PTS.emission +
      7 * PTS.ach +
      4 * PTS.note +
      5 * PTS.death +
      2 * PTS.emiDeath
  )
  const bases = await page.evaluate((teams) => {
    const { state, canBase } = window.ref
    const saved = state().faction
    const result = teams.slice(1).map((team) => {
      state().faction = team
      return teams.slice(3).map((base) => canBase(base))
    })
    state().faction = saved
    return result
  }, teams)
  for (let team = 1; team <= 7; team++)
    for (let base = 3; base <= 7; base++)
      assert.equal(eligible(team, 'base' + base), bases[team - 1][base - 3])
  const { Detector } = await import('../packages/game-domain/sensor.ts')
  const packets = [
    'R|1|west|-65',
    'S|1|7|-82.0',
    'A|1|north|-59.5',
    'A|1|north|-59',
    'A|1|north|-59',
    'B|5|base-5|-82',
    'B|6|base-6|-82',
    'R|1|7|-77\r\n'
  ]
  const places = await page.evaluate((packets) => {
    const { state, sensApply } = window.ref
    const s = state(),
      saved = JSON.stringify(s)
    Object.assign(s, { cfg: null, sensOff: -17 })
    const rows = packets.map((packet) => {
      sensApply(packet.split('|'))
      return s.place
    })
    sensApply(['X', '1', '0', '-90'])
    Object.assign(s, JSON.parse(saved))
    return rows
  }, packets)
  const detector = new Detector()
  const names = {
    weak: 'anomWeak',
    mid: 'anomMid',
    contact: 'anomNear',
    rad1: 'radWeak',
    rad2: 'radMid',
    rad3: 'radStrong',
    base7: 'base:МСОП'
  }
  packets.forEach((packet, i) => {
    const zone = detector.receive(packet, i, fresh())
    assert.equal(names[zone] ?? zone, places[i], packet)
  })
  const repairs = await page.evaluate(() => {
    const { tables, repairCost } = window.ref
    return Object.keys(tables().SUITS).flatMap((kind) =>
      Array.from({ length: 100 }, (_, dur) =>
        [0, 5, 10, 15].map((discount) => [kind, dur, discount, repairCost(kind, dur, discount)])
      ).flat()
    )
  })
  const { zones } = await compareTradesAndScans({ repairs, quote, page, fresh })
  await compareSurvival({ suits, zones, page, fresh, advance })
}

async function compareTradesAndScans({ repairs, quote, page, fresh }) {
  for (const [k, dur, discount, amount] of repairs) assert.equal(quote(k, dur, discount), amount)
  const meds = ['MED50', 'MED75', 'SCI', 'ANTI', 'VODKA', 'ANABIO']
  const outcomes = await page.evaluate((meds) => {
    const { state, useCode, mk } = window.ref
    const s = state(),
      saved = JSON.stringify(s)
    const cases = []
    for (const perks of [[], ['hair', 'medic', 'sci', 'bar']])
      for (const med of meds) {
        Object.assign(s, JSON.parse(saved), {
          t: 1000,
          dead: false,
          hp: 10,
          rad: 38,
          ach: Object.fromEntries(perks.map((k) => [k, 1])),
          used: [],
          sciUntil: 0,
          vodkaUntil: 0,
          emiStart: 670,
          emiOn: 600,
          anabio: 0
        })
        const code = mk(med, 'PARITY')
        const result = useCode(code)
        cases.push([
          med,
          perks,
          !!result.ok,
          s.hp,
          s.rad,
          s.sciUntil,
          s.vodkaUntil,
          s.anabio === 670,
          !!useCode(code).e
        ])
      }
    Object.assign(s, JSON.parse(saved))
    return cases
  }, meds)
  const { scan } = await import('../packages/game-domain/items.ts')
  for (const [med, perks, ...expected] of outcomes) {
    const s = Object.assign(fresh(), { time: 1000, hp: 10, rad: 38, perks, storm: 600 })
    const code = 'MARS:T1:' + med + ':PARITY'
    const game = { id: 'T1', field: { stock: [med + ':PARITY'], armyKits: [] } }
    scan(s, code, game)
    const actual = [
      s.used.includes(code),
      s.hp,
      s.rad,
      s.sciUntil,
      s.vodkaUntil,
      s.immune,
      /[ув]же використано/.test(scan(s, code, game))
    ]
    assert.deepEqual(actual, expected, med)
  }
  console.log(
    'Catalog, scoring, thresholds, 35 faction/base pairs,',
    repairs.length,
    'repair quotes and',
    outcomes.length,
    'medicine cases matched'
  )
  const zones = {
    weak: 'anomWeak',
    mid: 'anomMid',
    rad1: 'radWeak',
    rad2: 'radMid',
    rad3: 'radStrong',
    clear: 'clear'
  }
  return { zones }
}
async function compareSurvival({ suits, zones, page, fresh, advance }) {
  const trials = []
  for (const kind of [null, ...Object.keys(suits)]) {
    for (const dur of kind ? [100, 50, 20, 0] : [0]) {
      for (const [zone, place] of Object.entries(zones)) {
        for (const storm of [false, true]) trials.push({ kind, dur, zone, place, storm })
      }
    }
  }
  const round = (n) => Math.round(n * 1e6) / 1e6
  const expected = await page.evaluate((trials) => {
    const { state, step, flush } = window.ref
    const s = state(),
      saved = JSON.stringify(s)
    const round = (n) => Math.round(n * 1e6) / 1e6
    const out = trials.map(({ kind, dur, place, storm }) => {
      Object.assign(s, JSON.parse(saved), {
        t: 1000,
        dead: false,
        hp: 100,
        rad: 15,
        place,
        suit: kind ? { k: kind, dur } : null,
        ach: {},
        sciUntil: 0,
        vodkaUntil: 0,
        cfg: null,
        emiStart: storm ? 670 : 0,
        emiOn: 600,
        emiSafe: 0,
        anabio: 0
      })
      for (let i = 0; i < 30; i++) step()
      flush()
      return [round(s.hp), round(s.rad), round(s.suit?.dur ?? -1), !!s.dead]
    })
    Object.assign(s, JSON.parse(saved))
    return out
  }, trials)
  trials.forEach(({ kind, dur, zone, storm }, i) => {
    const s = Object.assign(fresh(), {
      time: 1000,
      rad: 15,
      zone,
      suit: kind ? { kind, dur } : null,
      storm: storm ? 600 : 0
    })
    advance(s, 3, 30)
    assert.deepEqual(
      [round(s.hp), round(s.rad), round(s.suit?.dur ?? -1), !!s.dead],
      expected[i],
      JSON.stringify(trials[i])
    )
  })
  const arrivals = [15, 14, 5, 4, 1, 0, -1]
  const ref = await page.evaluate((leads) => {
    const { state, step } = window.ref
    const s = state(),
      saved = JSON.stringify(s)
    const result = leads.map((lead) => {
      Object.assign(s, JSON.parse(saved), {
        time: 0,
        t: 599 - lead,
        game: { a: 0 },
        cfg: { emis: [{ c: 10, on: 600 }] },
        emiDone: {},
        emiStart: 0,
        emiSafe: 0,
        place: 'shelter',
        dead: false,
        hp: 100,
        rad: 0
      })
      Object.assign(s.st, { wasSafe: 0, vstyg: 0, vstyg5: 0 })
      step()
      return [s.emiSafe === s.emiStart, !!s.st.vstyg, !!s.st.vstyg5]
    })
    Object.assign(s, JSON.parse(saved))
    return result
  }, arrivals)
  arrivals.forEach((lead, i) => {
    const s = Object.assign(fresh(), {
      time: 599 - lead,
      schedule: [{ minute: 10, seconds: 600 }],
      zone: 'shelter'
    })
    advance(s, 3, 1)
    assert.deepEqual(
      [s.safe, s.perks.includes('made'), s.perks.includes('hSmoke')],
      ref[i],
      'shelter lead ' + lead
    )
  })
  console.log(trials.length, 'exposure trials and', arrivals.length, 'shelter boundaries matched KPK 1.42')
}
