import { events, http } from '../services/event-server/events.mjs'
import { keys } from '../packages/game-domain/operations.ts'
import { issue } from '../packages/game-domain/exchange.ts'
import { initialField } from '../packages/game-domain/fieldState.ts'
import { once } from 'node:events'
import { content } from './content.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { publisher } from './publisher.js'

test('15 enrolled browser, network PAY, QR replay, offline finish and delayed archive', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())

  const { key, pack } = publisher(t)
  const admin = await keys(),
    db = events(':memory:')
  const net = http(db, new URL(server.resolvedUrls.local[0]).origin)
  net.listen(0, '127.0.0.1')
  await once(net, 'listening')
  t.after(() => {
    net.close()
    db.close()
  })
  db.manage('T1', 'create', { authority: admin.publicKey })
  const file = pack({
    edition: 2,
    field: {
      service: 'http://127.0.0.1:' + net.address().port,
      release: 1,
      authority: admin.publicKey,
      ...content,
      version: 1,
      training: false,
      armyKits: ['KIT-01'],
      stock: ['SUIT:SCI-A', 'MED50:A']
    }
  })

  const url = server.resolvedUrls.local[0]
  async function player(name) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => console.log(e.message))
    await p.route('**/pack-key.json*', (r) =>
      r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
    )
    await p.goto(url)
    await p.locator('input[type=file]').setInputFiles(file)
    await p.getByLabel('Позивний').fill(name)
    await p.locator('[name=team]').selectOption('1')
    await p.getByRole('button', { name: 'Увійти в Зону' }).click()
    const f = p.frameLocator('iframe')
    const state = () => p.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']).field)
    const hit = (n) => f.getByRole('button', { name: n, exact: true }).click()
    const wallet = async () => {
      await hit('Модулі')
      await f.locator('article [data-do="go:Гаманець"]').click()
      await f.locator('[data-view=wallet]').waitFor()
    }
    const enter = async (code) => {
      await f.getByLabel('Код', { exact: true }).fill(code)
      await hit('Ввести')
    }
    const scan = async (code) => {
      await f.locator('nav [data-do="go:Сканер"]').click()
      await enter(code)
    }
    const shot = async (n) => {
      if (process.env.PREVIEW)
        await p.screenshot({ animations: 'disabled', path: process.env.PREVIEW + n + '.png' })
    }
    await f.locator('article:visible').waitFor()
    return { p, f, state, hit, wallet, enter, scan, shot }
  }

  const a = await player('Борей'),
    b = await player('Вітер')
  const { refresh, panel } = await checkSyncAndRetry({ a, b, db, admin, player })
  await checkServiceSettlement({ a, admin, refresh, b, panel, net, db })
})

async function checkSyncAndRetry({ a, b, db, admin, player }) {
  async function panel(client) {
    await client.hit('Модулі')
    await client.f.locator('[data-do="go:Налаштування"]').click()
    assert.equal(await client.f.locator('[data-do="pilot:simulation"]').count(), 0)
    await client.f.locator('[data-do="pilot:connection"]').click()
    await client.f.locator('summary').filter({ hasText: 'Сервер гри' }).click()
  }
  async function refresh(client) {
    await client.hit('Перевірити зараз')
    await client.f.getByText('Оновлено', { exact: true }).waitFor()
  }
  for (const client of [a, b]) {
    await client.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.publicKey)
    const r = await client.p.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']))
    db.manage('T1', 'enroll', { player: r.field.id, session: r.session, issuer: r.field.publicKey })
    await panel(client)
    await refresh(client)
  }

  const lead = await a.state()
  const member = await b.state()
  const command = await issue(
    initialField('organizer', {}, 0),
    { id: 'T1', field: { authority: admin.publicKey } },
    { kind: 'ROLE', item: 'lead', team: 1, key: lead.publicKey, to: lead.id },
    admin
  )
  await a.scan(command)
  await a.f.getByText(/Скануйте ID кандидата/).waitFor()
  await a.p.context().setOffline(true)
  await a.hit('Сканувати ID')
  await a.enter('MARS:ID:1:' + member.id + ':' + member.publicKey + ':Wind:1')
  await a.f.getByText('Склад фракції · 1', { exact: true }).click()
  await a.hit('Синхронізувати')
  await a.f.getByText(/Немає підтвердження · перевірте мережу/).waitFor()
  await a.shot('roster-offline')
  await a.p.context().setOffline(false)
  await a.hit('Синхронізувати')
  await a.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.roster[0]?.synced)
  await a.shot('roster-synced')
  assert.equal(db.manage('T1', 'results').rosters[1][0].id, member.id)

  await a.hit('Модулі')
  await a.f.locator('[data-do="go:Налаштування"]').click()
  await a.f.locator('[data-do="pilot:organizer"]').click()
  await a.f.locator('#pilotPanel input[type=file]').setInputFiles({
    name: 'operator.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(admin))
  })
  await a.f.getByText('Розклад · публікація').click()
  const enrolled = await player('Олень')
  await enrolled.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.publicKey)
  const target = await enrolled.p.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']))
  db.manage('T1', 'enroll', {
    player: target.field.id,
    session: target.session,
    issuer: target.field.publicKey
  })
  const manual = a.f.getByLabel('ID гравця або повний код')
  await manual.fill(target.field.id)
  await a.p.context().setOffline(true)
  await a.hit('Знайти за ID')
  await a.f.getByText(/Гравця не підтверджено/).waitFor()
  await a.shot('lookup-offline')
  assert.equal(await a.f.getByRole('button', { name: 'Лікування' }).count(), 0)
  await a.hit('Додати викид')
  await a.hit('Зберегти на КПК')
  await a.f.getByText('Збережено на цьому КПК · не опубліковано').waitFor()
  assert.equal((await a.state()).localSchedule, true)
  assert.equal((await a.state()).schedule.length, 1)
  assert.ok(!db.manage('T1', 'results').config)
  await a.shot('schedule-local')
  await a.p.context().setOffline(false)
  await a.hit('Знайти за ID')
  await a.f.getByText('Гравця підтверджено · ' + target.field.id).waitFor()
  await a.f.getByRole('button', { name: 'Лікування' }).waitFor()
  await a.hit('Оновити за ID')
  await a.f.getByText('Гравця підтверджено · ' + target.field.id).waitFor()
  await a.shot('lookup')
  await manual.fill('')
  await a.hit('Видалити')
  await a.hit('Переглянути зміни')
  await a.hit('Додати викид')
  assert.equal(await a.f.getByRole('button', { name: 'Підтвердити публікацію' }).count(), 0)
  await a.hit('Видалити')
  await a.hit('Переглянути зміни')
  await a.shot('publish')
  await a.hit('Підтвердити публікацію')
  return { refresh, panel }
}
async function checkServiceSettlement({ a, admin, refresh, b, panel, net, db }) {
  await a.f.getByText(/Сервер підтвердив/).waitFor()
  await a.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.configVersion === 1)
  assert.equal((await a.state()).localSchedule, false)
  await a.hit('Вийти й видалити ключ')
  await a.f.locator('#pilotPanel input[type=file]').setInputFiles({
    name: 'operator.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(admin))
  })
  await a.f.getByText('Розклад · публікація').click()
  await a.f.getByText(/Опубліковано · Остання підтверджена редакція 1/).scrollIntoViewIfNeeded()
  await a.shot('schedule-restored')
  await a.f.locator('summary').filter({ hasText: 'Редактор мапи' }).click()
  await a.hit('Додати спільну мітку')
  await a.hit('Опублікувати мапу')
  const confirm = a.f.getByRole('button', { name: 'Підтвердити публікацію мапи' })
  await confirm.scrollIntoViewIfNeeded()
  await a.shot('map-review')
  await a.p.route('**/T1/publish', (r) => r.abort(), { times: 1 })
  await confirm.click()
  await a.f.getByText(/Немає підтвердження мапи/).waitFor()
  assert.equal((await a.state()).mapDraft.length, 1)
  await a.shot('map-retry')
  await confirm.click()
  await a.f.getByText(/Сервер підтвердив мапу/).waitFor()
  await a.hit('Вийти й видалити ключ')
  await refresh(b)
  await b.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.configVersion === 1)
  assert.equal((await b.state()).mapObjects[0].name, 'Мітка')
  await panel(a)
  const sender = await a.state(),
    recipient = await b.state()
  const code = await a.p.evaluate(
    async ({ sender, recipient }) => {
      const { seal } = await import('/domain/operations.ts')
      const key = JSON.parse(localStorage['mars.sign.' + sender.id])
      return seal(
        {
          kind: 'PAY',
          event: 'T1',
          issuer: key.publicKey,
          from: sender.id,
          to: recipient.id,
          op: crypto.randomUUID(),
          amount: 15
        },
        key.secret
      )
    },
    { sender, recipient }
  )

  await a.p.evaluate(
    async ({ code, url }) => {
      const { packet, sendPacket } = await import('/infrastructure/eventSync.ts')
      const r = JSON.parse(localStorage['mars.pilot.t1'])
      r.field.outbox = [code]
      await sendPacket(await packet({ id: 'T1', field: { service: url, release: 1 } }, r))
    },
    { code, url: 'http://127.0.0.1:' + net.address().port }
  )
  await refresh(b)
  await b.p.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.balance === 15)
  await b.hit('Модулі')
  await b.f.locator('[data-do="pilot:ranking"]').click()
  await b.f.getByText(/Моє місце/).waitFor()
  await b.shot('rank')
  const line = b.f.locator('.rankLine').first()
  const left = await line.locator('span').boundingBox(),
    right = await line.locator('strong').boundingBox()
  assert.ok(right.x - left.x - left.width >= 8)
  await b.scan(code)
  await b.f.getByText(/вже використаний/).waitFor()
  assert.equal((await b.state()).balance, 15)
  await b.p.context().setOffline(true)
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Журнал"]').click()
  await b.hit('Завершити гру')
  await b.hit('Підтвердити завершення')
  await b.p.locator('[data-view=gate]').waitFor()
  await b.p.context().setOffline(false)
  for (let i = 0; i < 50 && !db.manage('T1', 'results').players[1].data.final; i++)
    await b.p.waitForTimeout(100)
  assert.equal(db.manage('T1', 'results').players[1].data.final, true)
}
