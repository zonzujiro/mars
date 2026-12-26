import test from 'node:test'
import assert from 'node:assert/strict'
import { Detector, sensorConfig } from '../packages/game-domain/sensor.ts'
import { timing } from '../packages/game-domain/emissions.ts'
import { Wearable } from '../apps/pda/infrastructure/wearable.ts'
test('08 synthetic firmware frames, calibrated edges, continuity and stale timer', () => {
  const d = new Detector(),
    cfg = timing()
  const apply = (msg, t = 1) => d.receive(msg, t, cfg)
  for (const [kind, values] of Object.entries({
    A: [
      [-90, 'clear'],
      [-89, 'weak'],
      [-72, 'mid'],
      [-59, 'mid'],
      [-59, 'contact']
    ],
    R: [
      [-89, 'rad1'],
      [-77, 'rad2'],
      [-65, 'rad3'],
      [-57, 'rad3']
    ],
    S: [
      [-82, 'shelter'],
      [-83, 'clear']
    ]
  })) {
    for (const [r, zone] of values) assert.equal(apply(kind + '|1|4|' + r), zone)
  }
  for (let i = 1; i <= 5; i++) assert.equal(apply('B|' + i + '|4|-82'), 'base' + (i + 2))
  assert.equal(apply('-', 3000), 'base7')
  assert.equal(d.fresh, false)
  assert.equal(d.expire(6001), 'base7')
  assert.equal(d.expire(6002), 'clear')
  assert.equal(apply('A|1|8|-58', 7000), 'mid')
  assert.equal(d.fresh, true)
  apply('-', 7001)
  assert.equal(apply('A|1|8|-58', 7002), 'mid')
  assert.equal(d.expire(13003), 'clear')
  assert.equal(apply('A|1|8|-58', 13004), 'contact')
  d.clear()
  assert.equal(apply('A|1|8|-58', 13005), 'mid')
  assert.equal(apply('X|1|8|-58', 13006), 'clear')
  assert.equal(apply('A|1|8|-58', 13007), 'mid')
  cfg.offset = -35
  assert.equal(apply('R|1|3|-75', 14000), 'rad3')
})
test('08 relative config includes active and next-day events, 3h and eight-event limits', () => {
  const s = timing(),
    d = new Date(2025, 1, 1, 23, 50)
  s.schedule = [1429, 30, 170, 171].map((minute) => ({ minute, seconds: 600 }))
  assert.deepEqual(sensorConfig(s, d), ['C|-89|-72|-59|-89|-77|-65|-82', 'E|-60,600;2400,600;10800,600'])
  s.schedule = Array(10).fill(s.schedule[0])
  assert.equal(sensorConfig(s, d)[1].split(';').length, 8)
})
test('08 fake GATT select, write, forget, reconnect, drop and late notification', async () => {
  let receive,
    drop,
    remembered = null,
    select = 0
  const data = (s) => new DataView(new TextEncoder().encode(s).buffer)
  const sent = [],
    zones = [],
    mock = {
      initialize() {},
      getDevices: () => [{ deviceId: 'watch' }],
      requestDevice() {
        select++
        return { deviceId: 'watch' }
      },
      connect(id, cb) {
        drop = cb
      },
      startNotifications(id, svc, ch, cb) {
        receive = cb
      },
      read: () => data('A|1|2|-59'),
      async write(id, svc, ch, v) {
        sent.push(new TextDecoder().decode(v))
      },
      async disconnect() {},
      async stopNotifications() {}
    }
  const storage = {
    getItem: () => remembered,
    setItem: (k, v) => (remembered = v),
    removeItem: () => (remembered = null)
  }
  const radio = new Wearable(
    mock,
    timing,
    () => {},
    (z) => zones.push(z),
    storage
  )
  await radio.connect()
  assert.equal(radio.active, true)
  assert.equal(sent.length, 2)
  receive(data('A|1|2|-59'))
  assert.deepEqual(zones, ['mid', 'contact'])
  drop()
  receive(data('S|1|2|-59'))
  assert.equal(zones.at(-1), 'clear')
  await radio.connect(true)
  assert.equal(zones.at(-1), 'contact')
  assert.equal(select, 1)
  assert.ok(radio.active)
  await radio.close()
  assert.equal(remembered, null)
  assert.ok(!radio.active)
})

test('KPK 1.42 · beacon names and fractional RSSI preserve hazard and base routing', () => {
  const detector = new Detector()
  const apply = (frame) => detector.receive(frame, 1, timing())
  assert.equal(apply('R|1|west|-65'), 'rad3')
  assert.equal(apply('R|1|7|-77\r\n'), 'rad2')
  assert.equal(apply('A|1|north|-59.5'), 'mid')
  assert.equal(apply('A|1|north|-59'), 'mid')
  assert.equal(apply('A|1|north|-59'), 'contact')
  assert.equal(apply('B|5|base-5|-82'), 'base7')
  assert.equal(apply('B|2.5|base-5|-82'), 'clear')
  assert.equal(apply('S|1|7|-82.0'), 'shelter')
  for (const raw of ['', 'NaN', 'Infinity']) assert.equal(apply('R|1|west|' + raw), 'clear')
})
