import decodeQR from 'jsqr'
import { PNG } from 'pngjs'
import { verify } from '../packages/game-domain/operations.ts'
import { readFileSync } from 'node:fs'
import { keys } from '../packages/game-domain/operations.ts'
import { SimulationSignal } from '../packages/game-domain/simulationSignal.ts'
import { initialField } from '../packages/game-domain/field.ts'
import { checks, inspect } from '../packages/game-domain/diagnostics.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { publisher } from './publisher.js'
import { organizerSlot } from '../apps/pda/infrastructure/organizerKey.ts'

test('Organizer simulation · private save, diagnostics and return', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())

  const { key, pack } = publisher(t, readFileSync('apps/pda/public/field/radio0.mp3'))

  const root = await keys()
  const file = pack({
    edition: 2,
    field: { version: 1, training: false, authority: root.publicKey, armyKits: ['KIT-01'] }
  })
  const name = 'Сигнал',
    team = 4
  const url = server.resolvedUrls.local[0]
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => console.log(e.message))
  await p.route('**/pack-key.json*', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await p.goto(url)
  await p.locator('input[type=file]').setInputFiles(file)
  await p.getByLabel('Позивний').fill(name)
  await p.locator('[name=team]').selectOption(String(team))
  await p.getByRole('button', { name: 'Увійти в Зону' }).click()
  const f = p.frameLocator('iframe')
  const state = () => p.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']).field)
  const hit = (n) => f.getByRole('button', { name: n, exact: true }).click()

  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const expand = (name) => p.locator('summary').filter({ hasText: name }).click()
  async function open() {
    await hit('Модулі')
    await f.locator('[data-do="go:Налаштування"]').first().click()
    await f.locator('[data-do="pilot:organizer"]').click()
    const upload = (pair) =>
      f.locator('#pilotPanel input[type=file]').setInputFiles({
        name: 'key.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(pair))
      })
    await upload({ ...root, secret: (await keys()).secret })
    await f.getByText('Неправильний ключ').waitFor()
    const settings = f.getByText('Майстер гри · локальні налаштування', { exact: true })
    assert.equal(await settings.count(), 0)
    await upload(root)
    if (!(await state()).schedule?.length) {
      const recipient = f.getByLabel('ID гравця або повний код')
      await recipient.fill('FIRST')
      assert.equal(await f.getByRole('button', { name: 'Лікування', exact: true }).count(), 0)
      await recipient.fill('MARS:ID:1:FIRST:' + (await keys()).publicKey)
      await f.getByRole('button', { name: 'Лікування', exact: true }).waitFor()
      await recipient.fill('')
      await recipient.fill('FIRST')
      await f.getByRole('button', { name: 'Лікування', exact: true }).waitFor()
      await recipient.fill('')
      await hit('Режим торговця')
      const beforeTill = (await state()).balance
      await f.getByLabel('Сума, ₴').fill('50')
      await hit('Нарахувати · 50 ₴')
      await f.getByText('Баланс · ' + (beforeTill + 50) + ' ₴', { exact: true }).waitFor()
      await hit('Зняти з каси · 50 ₴')
      await f.getByText('Баланс · ' + beforeTill + ' ₴', { exact: true }).waitFor()
      await f.getByText('Послуга й ціни', { exact: true }).click()
      await f.locator('#pilotPanel').getByLabel('Назва', { exact: true }).fill('Послуга майстра')
      await f.getByLabel('Ціна, ₴').fill('250')
      await hit('Додати до прайсу')
      await f.getByRole('button', { name: 'Послуга майстра · 250 ₴', exact: true }).waitFor()
      await f.getByText('Послуга й ціни', { exact: true }).click()
      await hit('Звичайна аптечка · 300 ₴')
      await hit('Виставити рахунок · 300 ₴')
      await f.getByText('Сканувати оплату').waitFor()
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'organizer-shop.png' })
      await hit('Закрити QR')
      await hit('До майстра гри')
      assert.equal((await state()).trader, '')
      await f.getByText('Налаштувати вхід за паролем').click()
      const password = crypto.randomUUID()
      await f.getByLabel('Новий пароль майстра').fill(password)
      await f.getByLabel('Повторіть пароль').fill(password)
      await hit('Зберегти зашифрований ключ')
      await f.getByText('Вхід за паролем налаштовано на цьому КПК').waitFor()
      const storage = await p.evaluate(() => JSON.stringify(localStorage))
      assert.ok(!storage.includes(root.secret) && !storage.includes(password))
      await hit('Вийти з режиму майстра')
      assert.equal(await settings.count(), 0)
      await f.getByLabel('Пароль майстра').fill('invalid')
      await hit('Показати пароль')
      assert.equal(await f.getByLabel('Пароль майстра').getAttribute('type'), 'text')
      await hit('Приховати пароль')
      await hit('Увійти за паролем')
      await f.getByText(/Перевірте пароль/).waitFor()
      assert.equal(await settings.count(), 0)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'organizer-password.png' })
      await f.getByLabel('Пароль майстра').fill(password)
      await hit('Увійти за паролем')
      await settings.waitFor()
      await hit('Вийти й видалити ключ')
      assert.equal(await f.getByLabel('Пароль майстра').count(), 0)
      assert.equal(
        await p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('mars.organizer.'))),
        false
      )
      await upload(root)
    }
    await settings.click()
    if (!(await state()).schedule?.length) {
      await hit('Додати викид')
      const time = f.getByLabel('Викид о')
      const start = (Math.floor((await state()).time / 60) + 60) % 1440
      await time.fill([Math.floor(start / 60), start % 60].map((n) => String(n).padStart(2, '0')).join(':'))
      await hit('Зберегти на КПК')
      await f.getByText(/не опубліковано/).waitFor()
      assert.equal((await state()).schedule[0].minute, start)
      if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'organizer-local.png' })
    }
    assert.equal(await f.getByText(/Повернути симуляцію/).count(), 0)
    await settings.click()
    await f.locator('summary').filter({ hasText: 'Друковані картки' }).click()
    await f.getByLabel('Номер картки').fill('TEST-01')
    await hit('Створити підписану картку')
    await f.locator('.printedCard img').waitFor()
    const download = p.waitForEvent('download')
    await hit('Зберегти QR · PNG')
    const downloaded = await download
    assert.equal(downloaded.suggestedFilename(), 'MARS-MED50-TEST-01.png')
    const png = PNG.sync.read(readFileSync(await downloaded.path()))
    const payload = decodeQR(new Uint8ClampedArray(png.data), png.width, png.height).data
    const signed = await verify(payload, 'T1')
    assert.deepEqual(
      [signed.issuer, signed.kind, signed.item, signed.op],
      [root.publicKey, 'CARD', 'MED50', 'TEST-01']
    )
    if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'print.png' })
    await hit('Відкрити симулятор')
    await click('Пауза')
  }
  await verifyIsolatedLab({ f, p, open, state, expand, click, root, hit })
})
test('Checks distinguish mismatch and missing renderer', async () => {
  const all = checks()
  for (const c of all.slice(0, -1)) assert.equal((await inspect(c)).status, 'Пройдено', c.name)
  assert.equal((await inspect({ ...all[0], expected: [-1] })).status, 'Помилка')
  assert.equal((await inspect(all.at(-1))).status, 'Недоступно')
})
test('Calibrated frames, stale disconnect and reconnect', () => {
  const s = initialField('test', {}, 0),
    r = new SimulationSignal()
  for (const z of [
    'base3',
    'base4',
    'base5',
    'base6',
    'base7',
    'shelter',
    'clear',
    'contact',
    'weak',
    'mid',
    'rad1',
    'rad2',
    'rad3'
  ]) {
    r.preset(s, z, 0)
    assert.equal(s.zone, z)
  }
  r.connected = false
  r.tick(s, 6000)
  assert.equal(s.zone, 'rad3')
  r.tick(s, 6001)
  assert.equal(s.zone, 'clear')
  r.connected = true
  r.tick(s, 7000)
  assert.equal(s.zone, 'rad3')
})

import { fixture, freshLab } from '../packages/game-domain/lab.ts'
import { Peers } from '../packages/game-domain/labExchange.ts'
import { catalog } from '../packages/game-domain/trade.ts'
test('F17 retained settings and reset do not share player, roles, queue or claims', () => {
  const live = initialField('live', { names: ['A'] }, 0)
  Object.assign(live, {
    time: 21,
    faction: 5,
    schedule: [{ minute: 500, seconds: 600 }],
    done: [0],
    balance: 23,
    dead: 'dead',
    outbox: ['test'],
    claims: ['test'],
    publicKey: 'test',
    trader: 'test',
    steps: { Q1: 1 }
  })
  const d = freshLab(live)
  assert.deepEqual(
    [
      d.time,
      d.faction,
      d.done,
      d.hp,
      d.rad,
      d.balance,
      d.dead,
      d.outbox,
      d.claims,
      d.publicKey,
      d.trader,
      d.steps
    ],
    [21, 5, [0], 100, 0, 3000, '', [], [], '', '', {}]
  )
  d.profile.names.push('B')
  d.schedule[0].minute++
  d.thresholds[0]++
  assert.equal(live.profile.names.length, 1)
  assert.equal(live.schedule[0].minute, 500)
  assert.notEqual(live.thresholds[0], d.thresholds[0])
})
test('F20 merchant, cash repair, insufficient funds, invoice replay and all quests', async () => {
  const s = initialField('tester', {}, 0),
    g = fixture(),
    peers = new Peers()
  const act = (x) => peers.act(s, g, x)
  await assert.rejects(act('wrongRole'))
  await act('BILL')
  await assert.rejects(act('settle'))
  s.balance = 600
  await act('settle')
  assert.equal(s.balance, 0)
  await assert.rejects(act('settle'))
  await act('ROLE:trader')
  await act('myBill')
  await act('repeat')
  assert.equal(s.till.total, 600)
  for (const shop of ['T1', 'T2'])
    for (const row of catalog(shop)) {
      s.balance = row.amount
      await act('SALE:' + row.item + ':' + shop)
      assert.equal(s.balance, 0)
    }
  s.suit.dur = 40
  await act('REPR:cash')
  assert.equal(s.suit.dur, 100)
  for (const m of g.field.missions) {
    await act('QST:' + m.id)
    for (let i = 0; i < m.steps.length - 1; i++) await act('QSTEP:' + m.id + ':' + i)
    await act('HAND:' + m.id)
    await act('QRWD:' + m.shop)
    await act('repeat')
  }
  assert.equal(s.balance, 2900)
})

async function verifyIsolatedLab({ f, p, open, state, expand, click, root, hit }) {
  await f.getByRole('button', { name: 'Модулі', exact: true }).waitFor()
  await p.evaluate(() => {
    const run = JSON.parse(localStorage['mars.pilot.t1'])
    Object.assign(run.field, {
      balance: 875,
      steps: { Q3: 1 },
      pendingPayments: [{ amount: -125, time: 1, label: 'Test', code: 'fixture-pay' }],
      outbox: ['fixture-pay']
    })
    localStorage['mars.pilot.t1'] = JSON.stringify(run)
  })
  await p.reload()
  await open()
  const live = await state()
  assert.equal(live.balance, 875)
  await p
    .getByText(/3000 ₴/)
    .first()
    .waitFor()
  if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'lab.png' })
  await expand('Можливості КПК')
  await p.context().setOffline(true)
  await click('Перевірити КПК')
  await p.getByText(/Мапу та аудіо прочитано/).waitFor()
  await p.getByText(/Без мережі/).waitFor()
  await p.context().setOffline(false)
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('blocked', 'NotAllowedError')
    }
  })
  await click('Відкрити й закрити камеру')
  await p.getByText('Доступ заборонено', { exact: true }).waitFor()
  await expand('Торгівля')
  await click('Переказ +300 ₴')
  await p
    .getByText(/3300 ₴/)
    .first()
    .waitFor()
  await expand('Перевірки гри')
  for (let i = 0; i < 2; i++) {
    await click('Запустити всі 27')
    await p.getByText('Можливості КПК · 6/6').waitFor()
    await p.getByText('Сховище · Запис і читання доступні').waitFor()
    if (process.env.PREVIEW && !i) {
      await p.getByText('Сховище · Запис і читання доступні').scrollIntoViewIfNeeded()
      await p.screenshot({ path: process.env.PREVIEW + 'phone.png' })
    }
    await p.getByText('Повторити · 27', { exact: true }).waitFor({ state: 'attached' })
    assert.deepEqual(
      await p
        .locator('section p')
        .filter({ hasText: /Помилка|Недоступно/ })
        .allTextContents(),
      []
    )
    await p.getByText(/27\/27/).waitFor()
  }
  await click('Скинути')
  await click('Скасувати')
  await p
    .getByText(/3300 ₴/)
    .first()
    .waitFor()
  await expand('Стан гравця')
  await click('Загибель')
  await p
    .getByText(/Убито в бою/)
    .first()
    .waitFor()
  assert.deepEqual(await state(), live)
  await p.setViewportSize({ width: 320, height: 568 })
  await click('Скинути')
  await p.getByText('Скинути гравця', { exact: true }).scrollIntoViewIfNeeded()
  if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'reset.png' })
  await click('Скинути гравця')
  await p
    .getByText(/3000 ₴/)
    .first()
    .waitFor()
  await click('Загибель')
  await p.setViewportSize({ width: 740, height: 360 })
  if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW + 'lab-dead.png' })
  await click('Вийти й повернутися до гри')
  await p.setViewportSize({ width: 390, height: 844 })
  await open()
  await p.evaluate(() => localStorage.removeItem('mars.pilot.t1'))
  await click('Вийти й повернутися до гри')
  await click('Відновити відсутнє збереження')
  await open()
  await p.reload()
  await f.getByRole('button', { name: 'Модулі', exact: true }).waitFor()
  assert.equal((await state()).id, live.id)
  const restored = await state()
  assert.equal(restored.balance, 875)
  for (const key of ['outbox', 'steps', 'pendingPayments']) assert.deepEqual(restored[key], live[key])
  assert.equal((await state()).deaths, 0)
  const slot = organizerSlot('T1', root.publicKey)
  await p.evaluate((k) => localStorage.setItem(k, 'synthetic'), slot)
  await hit('Модулі')
  await f.locator('article [data-do="go:Журнал"]').click()
  await hit('Завершити гру')
  await hit('Підтвердити завершення')
  await p.locator('[data-view=gate]').waitFor()
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), slot), null)
}
