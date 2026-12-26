import decodeQR from 'jsqr'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import { keys } from '../packages/game-domain/operations.ts'
import { issue, receive } from '../packages/game-domain/exchange.ts'
import { initialField } from '../packages/game-domain/field.ts'
import { content } from './content.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { publisher } from './publisher.js'

test('two offline PDAs, signed role, transfer, quest, pins', async (t) => {
  // Isolated production build with a synthetic publisher, including the real offline worker.
  const { key, pack } = publisher(t, readFileSync('apps/pda/public/field/radio0.mp3'))
  const dir = mkdtempSync(join(tmpdir(), 'mars-offline-'))
  const outDir = join(dir, 'dist')
  const publicKey = join(dir, 'public-key.json')
  writeFileSync(publicKey, key)
  await build({
    logLevel: 'error',
    resolve: { alias: { '../../../pack-key.json': publicKey } },
    build: { outDir }
  })
  execFileSync(process.execPath, [resolve('prepare.mjs'), '--offline'], { cwd: dir })
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  t.after(async () => {
    await server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())

  const file = pack({
    edition: 2,
    field: { ...content, version: 1, training: true, armyKits: ['KIT-01'], stock: ['SUIT:SCI-A', 'MED50:A'] }
  })

  const url = server.resolvedUrls.local[0]
  async function player(name, team = 1) {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => console.log(e.message))
    await p.goto(url)
    await p.getByText(/Готово офлайн/).waitFor({ timeout: 15000 })
    await p.locator('input[type=file]').setInputFiles(file)
    await p.getByLabel('Позивний').fill(name)
    await p.locator('[name=team]').selectOption(String(team))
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
  const a = await player('Альфа'),
    b = await player('Бета')
  await a.wallet()
  await a.f.locator('#pilotPanel').getByText('Мій ID', { exact: true }).click()
  const { traderGrant, id } = await verifyRoleGrant({ a, b })
  const { reopened } = await verifyOfflineDebit({ a, url, b })
  await verifyMerchantAndAwards({ b, reopened, a })
  await verifyJournalPlayback({ a, b })
  const { game, prior, signer } = await verifyFactionOrders({ b })
  await verifyQuestSettlement({ game, prior, signer, b, a, traderGrant, id, player })
})

async function verifyRoleGrant({ a, b }) {
  await a.hit('Показати ID')
  await a.f.locator('[data-view=wallet] img:visible').first().waitFor()
  const id = await a.state()
  await b.hit('Модулі')
  await b.shot('normalModules')
  await b.p.setViewportSize({ width: 320, height: 568 })
  await b.shot('compactModules')
  const equipment = b.f.locator('.fieldApps [data-do="go:Спорядження"]')
  assert.ok(await equipment.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await b.p.setViewportSize({ width: 390, height: 844 })
  assert.equal(await b.f.locator('#pilotStrip').count(), 0)
  assert.equal(await b.f.locator('.fieldApps button').count(), 8)
  await b.f.locator('[data-do="pilot:ranking"]').click()
  await b.f.getByText(/Особистий результат/).waitFor()
  await b.shot('ranking')
  await b.hit('Модулі')
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('article [data-do="tactical"]').click()
  await b.hit('Модулі')
  await b.shot('tacticalModules')
  assert.equal(await b.f.locator('.fieldApps button').count(), 9)
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('article [data-do="tactical"]').click()
  await b.hit('Модулі')
  await b.f.locator('[data-do="go:Налаштування"]').click()
  await b.f.locator('[data-do="pilot:organizer"]').click()
  await b.hit('Сканувати ID')
  await b.enter('MARS:ID:1:' + id.id + ':' + id.publicKey)
  await b.hit('Торговець')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  const traderGrant = (await b.state()).lastCode
  await b.shot('role-grant')
  const opener = b.f.getByRole('button', { name: 'Розгорнути QR', exact: true })
  await opener.focus()
  await opener.press('Enter')
  const dialog = b.f.getByRole('dialog', { name: 'QR-код повноважень' })
  await dialog.waitFor()
  assert.ok(await dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement)))
  for (const key of ['Tab', 'Shift+Tab']) {
    await b.p.keyboard.press(key)
    assert.ok(await dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement)), key)
  }
  await b.p.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(await opener.evaluate((el) => el === el.ownerDocument.activeElement))
  await b.hit('Розгорнути QR')
  await b.f.locator('dialog.fullRole img').waitFor()
  await b.shot('role-expanded')
  for (const [width, height] of [
    [320, 568],
    [844, 390]
  ]) {
    await b.p.setViewportSize({ width, height })
    const qr = b.f.locator('dialog.fullRole img')
    await qr.waitFor()
    await b.shot('role-expanded-' + width)
    const close = await dialog.getByRole('button', { name: 'Закрити' }).boundingBox()
    assert.ok(
      close &&
        close.x >= 0 &&
        close.y >= 0 &&
        close.x + close.width <= width + 1 &&
        close.y + close.height <= height + 1
    )
    const bounds = await qr.boundingBox()
    assert.ok(bounds.width > Math.min(width, height) * 0.8)
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height)
  }
  await b.p.setViewportSize({ width: 390, height: 844 })
  await b.f.locator('dialog.fullRole').getByRole('button', { name: 'Закрити' }).click()
  const copyButton = b.f.getByRole('button', { name: 'Копіювати код' })
  await b.p.evaluate(() => {
    const win = window
    Object.defineProperty(win.navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('denied')
        }
      }
    })
  })
  await copyButton.click()
  await b.f.getByText(/Не вдалося скопіювати/).waitFor()
  await b.p.evaluate(() => {
    const win = window
    win.navigator.clipboard.writeText = async (value) => {
      win.copiedRole = value
    }
  })
  await copyButton.click()
  await b.f.getByText('Код скопійовано').waitFor()
  assert.equal(await b.p.evaluate(() => window.copiedRole), traderGrant)
  await b.p.evaluate(() => delete navigator.clipboard)
  await a.scan(traderGrant)
  await a.f.locator('[data-view=merchant]').waitFor()
  await a.f.getByText(/Модулі → Торгівля/).waitFor()
  await a.shot('merchant-open')
  await a.f.getByLabel('Сума, ₴').fill('500')
  return { traderGrant, id }
}
async function verifyOfflineDebit({ a, url, b }) {
  await a.hit('Нарахувати · 500 ₴')
  await a.f.locator('#pilotPanel').getByText('Баланс · 500 ₴', { exact: true }).waitFor()
  await a.shot('trader-till')
  await a.f.getByText('Послуга й ціни', { exact: true }).click()
  await a.f.locator('#pilotPanel').getByLabel('Назва', { exact: true }).fill('Доставка')
  await a.f.getByLabel('Ціна, ₴').fill('75')
  await a.hit('Додати до прайсу')
  await a.f.getByRole('button', { name: 'Доставка · 75 ₴', exact: true }).waitFor()
  await a.f.getByText('Послуга й ціни', { exact: true }).click()
  await a.wallet()
  await a.f.locator('#pilotPanel h2').filter({ hasText: '500 ₴' }).first().waitFor()
  const transfer = a.f.getByRole('button', { name: 'Переказати', exact: true })
  const beforeTransfer = (await a.state()).balance
  await transfer.focus()
  await transfer.press('Enter')
  const sheet = a.f.getByRole('dialog', { name: 'Операція гаманця' })
  const first = sheet.getByRole('button', { name: 'Закрити', exact: true })
  const last = sheet.getByRole('button', { name: 'Скасувати', exact: true })
  await first.focus()
  await a.p.keyboard.press('Shift+Tab')
  assert.ok(await last.evaluate((el) => el === el.ownerDocument.activeElement))
  await a.p.keyboard.press('Tab')
  assert.ok(await first.evaluate((el) => el === el.ownerDocument.activeElement))
  await a.p.keyboard.press('Escape')
  await sheet.waitFor({ state: 'hidden' })
  assert.ok(await transfer.evaluate((el) => el === el.ownerDocument.activeElement))
  assert.equal((await a.state()).balance, beforeTransfer)
  await a.hit('Переказати')
  await a.f.getByLabel('Сума, ₴').fill('300')
  await a.shot('payment')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844]
  ]) {
    await a.p.setViewportSize({ width, height })
    const button = a.f.getByRole('button', { name: 'Скасувати', exact: true })
    await button.scrollIntoViewIfNeeded()
    const amounts = a.f.locator('#pilotPanel .transferAmounts button')
    assert.equal(await amounts.count(), 4)
    assert.ok(
      await amounts.evaluateAll((buttons) =>
        buttons.every((button) => {
          const text = document.createRange()
          text.selectNodeContents(button)
          return (
            text.getBoundingClientRect().height <= parseFloat(getComputedStyle(button).lineHeight) + 1 &&
            button.scrollWidth <= button.clientWidth
          )
        })
      ),
      'Each amount must fit on a single line at ' + width
    )
    await a.shot('payment-' + width)
    assert.ok((await button.boundingBox()).height >= 44)
  }
  await a.hit('Скасувати')
  assert.equal((await a.state()).balance, 500)
  await a.hit('Переказати')
  await a.hit('Списати й показати QR')
  await a.f.locator('#pilotPanel img:visible').first().waitFor()
  const pay = (await a.state()).lastCode
  await a.hit('Модулі')
  await a.f.locator('[data-do="go:Налаштування"]').click()
  await a.hit('Симуляція')
  await a.f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await a.hit('Оголосити викид')
  await a.hit('+1:00')
  assert.ok((await a.state()).storm > 0)
  await a.p.context().setOffline(true)
  await a.p.goto('about:blank')
  const response = await a.p.goto(url)
  assert.ok(response.fromServiceWorker())
  await a.wallet()
  await a.f.locator('#pilotPanel summary').filter({ hasText: 'Історія' }).click()
  await a.f.getByRole('button', { name: /Переказ · QR/ }).click()
  await a.shot('receipt')
  await a.hit('Показати QR переказу')
  await a.f.locator('#pilotPanel img:visible').first().waitFor()
  await a.f.getByText('Списано · 300 ₴').waitFor()
  assert.equal((await a.state()).balance, 200)
  const image = await a.f.locator('#pilotPanel img.transferCode:visible').getAttribute('src')
  const png = PNG.sync.read(Buffer.from(image.split(',')[1], 'base64'))
  const reopened = decodeQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data
  assert.equal(reopened, pay)
  await a.p.context().setOffline(false)
  await b.p.context().setOffline(true)
  await b.scan(reopened)
  return { reopened }
}
async function verifyMerchantAndAwards({ b, reopened, a }) {
  await b.f.locator('#pilotPanel').getByText('Зараховано 300 ₴').waitFor()
  await b.p.reload()
  await b.f.locator('article:visible').waitFor()
  await b.scan(reopened)
  await b.f
    .locator('#pilotPanel')
    .getByText(/вже використаний/)
    .waitFor()
  await b.p.context().setOffline(false)
  assert.equal((await b.state()).balance, 300)
  await a.hit('Модулі')
  await a.f.locator('[data-do="pilot:merchant"]').click()
  await a.f.getByRole('button', { name: 'Доставка · 75 ₴', exact: true }).waitFor()
  await a.hit('Звичайна аптечка · 300 ₴')
  await a.f.getByText('Чек · 300 ₴', { exact: true }).waitFor()
  await a.shot('cart')
  await a.hit('Виставити рахунок · 300 ₴')
  await a.f.getByText('Сканувати оплату').waitFor()
  const bill = (await a.state()).lastCode
  await b.enter(bill)
  await b.f.getByText('Рахунок · 300 ₴', { exact: true }).waitFor()
  await b.f
    .getByText(/Альфа · /)
    .first()
    .waitFor()
  await b.shot('buyer')
  await b.hit('Списати й показати QR')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  const payment = (await b.state()).lastCode
  await a.hit('Сканувати оплату')
  await a.enter(payment)
  await a.f.getByText(/Сплачено · .*Баланс 500/).waitFor()
  assert.equal(await a.f.locator('#pilotPanel img:visible').count(), 0)
  await a.shot('settled')
  assert.equal((await b.state()).balance, 0)
  assert.equal((await b.state()).meds, 0)
  await b.scan(bill)
  await b.f.getByText(/вже сплачений/).waitFor()
  await b.enter('MARS:T1:QST:Q2')
  await b.f
    .locator('#pilotPanel')
    .getByText(/Отримано завдання іншої фракції/)
    .waitFor()
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Завдання фракції"]').click()
  await b.f.getByText('Завдання фракції · Борг').waitFor()
  assert.equal(
    await b.f
      .locator('#pilotPanel')
      .getByText(/Заміри/)
      .count(),
    0
  )
  await b.shot('tasks')
  await b.scan('MARS:T1:QSTEP:Q2:1')
  await b.f.getByText(/Перевірте черговість/).waitFor()
  await b.enter('MARS:T1:QSTEP:Q2:0')
  await b.f.getByText(/Зараховано етап іншої фракції/).waitFor()
  assert.equal((await b.state()).steps.Q2, 1)
  assert.notEqual((await b.state()).tracked, 'Q2')
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Досягнення"]').click()
  await b.hit('Підсумок')
  await b.hit('Підсумки QR')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  await b.shot('summary')
  await b.hit('Закрити QR')
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Журнал"]').click()
  await b.f.getByText('Польовий архів').waitFor()
  assert.equal(
    await b.f
      .locator('#pilotPanel')
      .getByText(/Посилка|Сервер гри|Досягнення/)
      .count(),
    0
  )
  await b.hit('Мапа')
  await b.hit('Залишити мітку')
  await b.hit('Лут')
  await b.f.locator('.land').getByText('Лут').waitFor()
  await b.shot('pins')
  await b.f.locator('.personalPin button').click()
  await b.hit('Змінити тип')
  await b.hit('Мутант')
  await b.f.locator('.land').getByText('Мутант').waitFor()
  assert.equal((await b.state()).pins.length, 1)
  await b.f.locator('.personalPin button').click()
  await b.hit('Видалити позначку')
  await b.f.locator('.land').getByText('Мутант').waitFor({ state: 'detached' })
  assert.equal((await b.state()).steps.Q2, 1)
  await b.scan('MARS:T1:NOTE:N1')
  await b.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 1' }).waitFor()
  await b.hit('Передати через QR')
  await b.f.locator('#pilotPanel img:visible').first().waitFor()
  await b.shot('share')
  await a.scan((await b.state()).lastCode)
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 1' }).waitFor()
  await a.f.locator('details[data-record][open] small').filter({ hasText: 'Від гравця' }).waitFor()
  assert.equal((await a.state()).notes.length, 0)
  await a.p.reload()
}
async function verifyJournalPlayback({ a, b }) {
  await a.hit('Модулі')
  await a.f.locator('article [data-do="go:Журнал"]').click()
  await a.f.locator('summary').filter({ hasText: 'Тест 1' }).click()
  await a.f.locator('#pilotPanel small').filter({ hasText: 'Від гравця' }).waitFor()
  await a.shot('copy')
  await a.f.locator('body').evaluate((el) => el.ownerDocument.defaultView.history.back())
  await a.f.locator('[data-view=journal] details[data-record]:not([open])').first().waitFor()
  await a.scan('MARS:T1:NOTE:N2')
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 2' }).waitFor()
  await a.scan('MARS:T1:NOTE:N2')
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 2' }).waitFor()
  await a.f.locator('#pilotPanel .playback').waitFor()
  await a.f.locator('#pilotPanel .soundBars i').first().waitFor()
  await a.hit('Відтворити')
  await a.f.getByText('Прослухано', { exact: true }).waitFor()
  await a.f.locator('#pilotPanel .soundTrack input').press('ArrowRight')
  await a.shot('audio')
  const playingRecord = a.f.locator('#pilotPanel details[data-record]').filter({ hasText: 'Тест 2' })
  const audio = await playingRecord.locator('audio').elementHandle()
  assert.equal(await audio.evaluate((el) => el.paused), false)
  // The browser queues toggle after the click. Wait for the original player,
  // so replacing it with a different, initially paused element cannot pass.
  const frame = await audio.ownerFrame()
  await playingRecord.locator('summary').click()
  await frame.waitForFunction(
    (el) => el.isConnected && el.closest('details')?.open === false && el.paused && !el.ended,
    audio,
    { timeout: 2000 }
  )
  await a.scan('MARS:T1:NOTE:N4')
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 4' }).waitFor()
  assert.deepEqual((await a.state()).heard, ['N2'])
  await a.hit('Відтворити')
  await a.f.locator('details[open]').getByText('Прослухано', { exact: true }).first().waitFor()
  assert.deepEqual((await a.state()).heard, ['N2', 'N4'])
  await a.f.locator('output:visible').filter({ hasText: 'Радіослухач · Ремонт −5%' }).waitFor()
  await a.shot('award-toast')
  const types = a.f.getByLabel('Тип запису')
  assert.deepEqual(await types.locator('option').allTextContents(), ['Усі · 3', 'Документи · 1', 'Аудіо · 2'])
  const journal = a.f.locator('details[data-record][open]')
  await journal.evaluate((el) =>
    el.ownerDocument.addEventListener(
      'click',
      () => {
        el.ownerDocument.body.dataset.openCount = String(
          el.ownerDocument.querySelectorAll('details[data-record][open]').length
        )
      },
      { once: true }
    )
  )
  await a.hit('Наступний запис')
  assert.equal(await a.f.locator('body').getAttribute('data-open-count'), '1')
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 2' }).waitFor()
  await a.hit('Попередній запис')
  await a.f.locator('details[data-record][open] summary').filter({ hasText: 'Тест 4' }).waitFor()
  await types.selectOption('document')
  assert.equal(await a.f.locator('details[data-record]').count(), 1)
  assert.equal(await a.f.getByRole('button', { name: 'Наступний запис' }).count(), 0)
  assert.ok((await a.state()).perks.includes('listen'))
  await a.hit('Модулі')
  await a.f.locator('article [data-do="go:Досягнення"]').click()
  await a.f.getByText('Радіослухач').first().waitFor()
  await a.shot('award')
  await a.hit('Переглянуто')
  const awardView = a.f.locator('[data-view=awards] h1')
  await awardView.dispatchEvent('pointerdown', { isPrimary: true, clientX: 280, clientY: 70 })
  await awardView.dispatchEvent('pointerup', { isPrimary: true, clientX: 50, clientY: 70 })
  await a.f.getByText('Сумарні бонуси').waitFor()
  await a.hit('Цілі')
  await a.hit('Мої бонуси')
  await a.f
    .getByText(/Ремонт −5%/)
    .first()
    .waitFor()
  await a.f.getByText(/Поріг шкоди 20%/).scrollIntoViewIfNeeded()
  await a.shot('bonuses')
  await a.scan('MARS:ID:1:' + (await b.state()).id)
  await a.f.locator('[data-view=wallet]').waitFor()
  assert.equal(await a.f.getByLabel(/ID отримувача/).inputValue(), (await b.state()).id)
}
async function verifyFactionOrders({ b }) {
  const game = { id: 'T1', field: { training: true } }
  const leader = initialField('leader', {}, 0)
  const signer = await keys()
  leader.publicKey = signer.publicKey
  const grant = await issue(
    initialField('org', {}, 0),
    game,
    { kind: 'ROLE', item: 'lead', to: leader.id, key: leader.publicKey, team: 6 },
    await keys()
  )
  await receive(leader, game, grant)
  const prior = await b.state()
  const invitation = await issue(leader, game, { kind: 'JOIN', to: prior.id, team: 6 }, signer)
  await b.scan(invitation)
  await b.hit('Підтвердити вступ')
  await b.f.locator('body[data-skin=will]').waitFor()
  await b.p.reload()
  await b.f.locator('body[data-skin=will]').waitFor()
  assert.deepEqual((await b.state()).profile, prior.profile)
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Завдання фракції"]').click()
  await b.f
    .locator('[data-view=quest]')
    .getByText(/Виміряйте фон у точці Б/)
    .waitFor()
  assert.equal((await b.state()).steps.Q2, 1)
  const order = await issue(
    leader,
    game,
    { kind: 'ORD', team: 6, item: 'Тестовий наказ', pos: [25, 30] },
    signer
  )
  const found = (await b.state()).notes.length
  await b.scan(order)
  await b.f.locator('[data-view=quest] details[open]').getByText('Місце наказу на мапі').waitFor()
  await b.hit('Модулі')
  await b.f.locator('article [data-do="go:Журнал"]').click()
  const orderRow = b.f.locator('details[data-record]').filter({ hasText: 'Тестовий наказ' })
  await orderRow.locator('summary').click()
  await orderRow.getByText('Місце наказу на мапі').waitFor()
  assert.equal(await orderRow.getByText('Передати через QR').count(), 0)
  assert.equal((await b.state()).notes.length, found)
  await b.shot('journal-order')
  await b.wallet()
  await b.f.locator('#pilotPanel').getByText('Мій ID', { exact: true }).click()
  await b.hit('Покинути фракцію')
  await b.hit('Підтвердити вихід')
  await b.f.locator('body[data-skin=free]').waitFor()
  assert.equal((await b.state()).faction, 3)
  await b.f.locator('nav [data-do="go:Стан"]').click()
  await b.shot('free-home')
  await b.hit('Мапа')
  await b.shot('free-map')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844]
  ]) {
    await b.p.setViewportSize({ width, height })
    const shelter = b.f.locator('.land button').filter({ hasText: 'Укриття 3' })
    await shelter.click({ position: { x: 22, y: 24 } })
    await b.f.locator('dialog[open]').getByText('Укриття 3', { exact: true }).waitFor()
    await b.shot('shelter-' + width)
    await b.f.locator('[data-do="close"]:visible').first().click()
  }
  for (const part of ['QST:Q1', 'QSTEP:Q1:0', 'QSTEP:Q1:1']) {
    await b.scan('MARS:T1:' + part)
    await b.f.locator('[data-view=quest]').waitFor()
  }
  return { game, prior, signer }
}
async function verifyQuestSettlement({ game, prior, signer, b, a, traderGrant, id, player }) {
  const reward = (shop) => issue(merchant, game, { kind: 'QRWD', item: 'Q1', shop, to: prior.id }, signer)
  const merchant = initialField('seller', {}, 0)
  merchant.publicKey = signer.publicKey
  await receive(
    merchant,
    game,
    await issue(
      initialField('org', {}, 0),
      game,
      { kind: 'ROLE', item: 'trader', to: merchant.id, key: signer.publicKey },
      await keys()
    )
  )
  const before = (await b.state()).balance
  await b.scan(await reward('T1'))
  await b.f
    .getByText(/Здайте завдання у T2/)
    .first()
    .waitFor()
  assert.equal((await b.state()).balance, before)
  const payout = await reward('T2')
  await b.enter(payout)
  await b.f
    .getByText(/1500 ₴/)
    .first()
    .waitFor()
  await b.scan(payout)
  await b.f
    .getByText(/вже використаний/)
    .first()
    .waitFor()
  assert.equal((await b.state()).balance, before + 1500)
  await a.hit('Скасувати')
  await a.scan(traderGrant)
  await a.f
    .getByText(/вже використаний/)
    .first()
    .waitFor()
  const grantFor = async (item) =>
    issue(merchant, game, { kind: 'ROLE', item, to: id.id, key: id.publicKey, team: 6 }, signer)
  await a.hit('Модулі')
  await a.f.locator('[data-do="go:Налаштування"]').click()
  await a.f.locator('article [data-do="tactical"]').click()
  await a.scan(await grantFor('lead'))
  await a.f.getByText(/Скануйте ID кандидата/).waitFor()
  await a.shot('leader-open')
  assert.equal((await a.state()).faction, 6)
  assert.equal((await a.state()).trader, traderGrant)
  await a.scan(await grantFor('plain'))
  await a.f
    .getByText(/Повноваження знято/)
    .first()
    .waitFor()
  assert.equal((await a.state()).leader, '')
  assert.equal((await a.state()).trader, '')
  for (const [i, team] of ['Привид', 'Х.І.М.І.К.', 'Вільні', 'Бандити', 'Долг', 'Воля', 'МСОП'].entries()) {
    const c = await player('Гравець', i + 1)
    for (const mode of ['normal', 'tactical']) {
      await c.hit('Модулі')
      await c.f.locator('article').getByText(team, { exact: true }).first().waitFor()
      await c.f
        .locator('article img.face')
        .first()
        .evaluate((img) => img.decode())
      await c.shot('team' + (i + 1) + mode)
      await c.f.locator('[data-do="go:Налаштування"]').click()
      await c.f.locator('article [data-do="tactical"]').click()
    }
    await c.p.close()
  }
}
