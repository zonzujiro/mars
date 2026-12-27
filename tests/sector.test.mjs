import { syntheticDetector } from './syntheticDetector.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { publisher } from './publisher.js'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'

test('field installation, competing registration, profile, reload and finish', async (t) => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null },
    optimizeDeps: { entries: ['index.html'] }
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const { key, pack } = publisher(t, readFileSync('apps/pda/public/field/radio0.mp3'))
  const card = new PNG({ width: 144, height: 80 })
  for (let i = 0; i < card.data.length; i += 4) {
    const x = (i / 4) % card.width
    const y = Math.floor(i / 4 / card.width)
    card.data.set([x, 120, y * 3, 255], i)
  }
  const image = 'data:image/png;base64,' + PNG.sync.write(card).toString('base64')
  const file = pack({
    edition: 2,
    field: {
      version: 1,
      training: true,
      armyKits: ['KIT-01'],
      stock: ['SUIT:SCI-A', 'MED50:A', 'ANTI:01'],
      entries: [{ id: 'PHOTO', title: 'Clip', text: 'Test', type: 'audio', image }]
    }
  })
  await context.route('**/pack-key.json*', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.cues = []
    window.detectorStreams = 0
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      window.cues.push(this.frequency.value)
      return start.apply(this, args)
    }
    const play = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer?.getChannelData(0).every((x) => x === 0)) {
        this.tracked = true
        window.detectorStreams++
      }
      return play.apply(this, args)
    }
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.tracked) window.detectorStreams--
      return stop.apply(this, args)
    }
  })
  context.setDefaultTimeout(4500)
  const { f, state, shot, hit, home, button } = await registerAndConnect({ server, page, file, context })
  const { zone, enter, portrait } = await checkCharacterRecovery({ f, state, page, shot, hit, home })
  await checkStormAndTreatment({ shot, zone, hit, home, f, state, enter, page, portrait })
  await checkHistoryAndGear({ zone, page, hit, f, home, state, shot, enter, button, context })
})

async function registerAndConnect({ server, page, file, context }) {
  const url = server.resolvedUrls.local[0]
  const button = (name, p = page) => p.getByRole('button', { name, exact: true }).click()
  const install = async () => {
    await page.locator('input[type=file]').setInputFiles(file)
    await page.locator('[data-view=registration]').waitFor()
  }
  const shot = async (name) => {
    if (process.env.PREVIEW) await page.waitForTimeout(400)
    if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + name + '.png' })
  }
  const state = () => page.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']))
  await page.goto(url)
  await install()
  const stale = await context.newPage()
  await stale.goto(url)
  await stale.getByLabel('Позивний').fill('Old')
  await button('Пакети ігор')
  await button('Видалити пакет')
  await button('Підтвердити видалення')
  await install()
  await button('Увійти в Зону', stale)
  await stale.getByRole('alert').waitFor()
  await stale.close()
  await page.getByLabel('Позивний').fill('X.')
  await button('Увійти в Зону')
  await page.getByRole('alert').waitFor()
  await page.getByLabel('Позивний').fill('Вітер')
  const portraits = page.locator('.portraits img')
  assert.equal(await portraits.count(), 10)
  await portraits.evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
  await button('Аватар 10')
  assert.equal(await page.locator('select[name=spec] option').count(), 16)
  await shot('registration')
  const teams = page.locator('select[name=team]')
  assert.equal(await teams.locator('option').count(), 7)
  await teams.selectOption('7')
  await button('Увійти в Зону')
  const f = page.frameLocator('iframe')
  const hit = (name) => button(name, f)
  const home = () => f.locator('article:visible').waitFor()
  page.on('pageerror', (e) => console.log(e.stack))
  await home()
  await shot('field390')
  await f.locator('nav [data-do="go:Сканер"]').click()
  await f.getByLabel('Код', { exact: true }).fill('MARS:T1:SUIT:SCI-A')
  await hit('Ввести')
  await f.getByText(/Вдягнуто · Науковий костюм/).waitFor()
  await f.getByLabel('Код', { exact: true }).fill('MAP')
  await hit('Ввести')
  await f.locator('[data-view=journal] details[data-record][open] img').waitFor()
  assert.ok((await state()).receivedFirst)
  await hit('Модулі')
  await f.locator('article [data-do="pilot:detector"]').click()
  await hit('Підключити датчик')
  await f.getByText(/перевірте Bluetooth/).waitFor()
  await f.getByText('Прошивка датчика й маяків').click()
  assert.equal(
    await f.getByRole('link', { name: /Прошивальник/ }).getAttribute('href'),
    'https://vitojacksonold.github.io/kpk/flash/'
  )
  await shot('detector')
  // Exercise the real Capacitor Web Bluetooth transport against a synthetic GATT service.
  await page.evaluate(syntheticDetector)
  await hit('Підключити датчик')
  await f.getByText(/налаштування передано/).waitFor()
  await f.getByText(/Радіація · центр/).waitFor()
  await page.waitForFunction(() => window.detectorStreams === 1)
  await f.getByText('Маяк · 2', { exact: true }).waitFor()
  await f.getByLabel('Загроза · так', { exact: true }).waitFor()
  assert.deepEqual(await page.evaluate(() => window.commands.slice(0, 2)), [
    'C|-89|-72|-59|-89|-77|-65|-82',
    'E|'
  ])
  await page.evaluate(() => window.transmit('B|5|1|-82'))
  await f.getByText(/МСОП · -82/).waitFor()
  await f.getByLabel('Загроза · ні', { exact: true }).waitFor()
  const sensitivity = f.getByRole('slider', { name: /Чутливість/ })
  await sensitivity.press('Home')
  await page.waitForFunction(() => window.commands.includes('C|-107|-90|-77|-107|-95|-83|-100'))
  await sensitivity.press('End')
  await page.waitForFunction(
    () => window.commands.filter((x) => x === 'C|-89|-72|-59|-89|-77|-65|-82').length >= 2
  )
  await shot('connected')
  await hit('Відключити')
  await page.waitForFunction(() => window.detectorStreams === 0)
  await f.getByText('Не підключено', { exact: true }).waitFor()
  await hit('Модулі')
  await hit('Спорядження')
  await f.getByText('Викид · 30%').waitFor()
  await f.getByText('Костюми в торговців').click()
  await f.getByText('Екзоскелет · 15000 ₴').waitFor()
  assert.equal(await f.getByLabel('Зброя', { exact: true }).count(), 0)
  await shot('gear')
  await hit('Модулі')
  await f.locator('[data-do="go:Профіль"]:visible').first().click()
  return { f, state, shot, hit, home, button }
}
async function checkCharacterRecovery({ f, state, page, shot, hit, home }) {
  await f.locator('.dossierCard').waitFor()
  const firstId = (await state()).field.id
  assert.match(firstId, /^[A-Z2-9]{5}$/)
  assert.equal(
    await page.locator('iframe[data-sector]').evaluate((el) => JSON.parse(el.dataset.sector).id),
    firstId
  )
  await f.getByText('ID · ' + firstId, { exact: true }).waitFor()
  assert.equal(await f.locator('.dossierStats button').count(), 4)
  assert.equal(await f.locator('.dossierCard img').getAttribute('src'), '/field/bundle/farewell-chem.webp')
  await shot('dossier')
  await hit('Редагувати профіль')
  assert.equal(await f.getByLabel('Зброя', { exact: true }).count(), 0)
  assert.equal(await f.getByRole('button', { name: 'Аватар 10' }).getAttribute('aria-pressed'), 'true')
  await shot('dossier-edit')
  const photo = f.locator('input[type=file]')
  await photo.setInputFiles('apps/pda/public/512.png')
  await hit('Прибрати фото')
  await photo.setInputFiles('apps/pda/public/512.png')
  await f.getByRole('button', { name: 'Прибрати фото' }).waitFor()
  await f.getByLabel('Позивний').fill('Сокіл')
  await hit('Зберегти')
  await home()
  await page.reload()
  await home()
  assert.equal((await state()).field.id, firstId)
  assert.equal((await state()).call, 'Сокіл')
  assert.match((await state()).field.profile.photo, /^data:image\/jpeg/)
  for (const call of ['Один', 'Два', 'Три', 'Чотири', 'П’ять', 'Сокіл']) {
    await hit('Модулі')
    await f.locator('[data-do="go:Профіль"]:visible').first().click()
    if (call === 'Один') await f.getByText('«Вітер»', { exact: true }).waitFor()
    await hit('Редагувати профіль')
    await f.getByLabel('Позивний').fill(call + '.|')
    await hit('Зберегти')
    await home()
  }
  assert.deepEqual((await state()).field.profile.names, ['Один', 'Два', 'Три', 'Чотири', 'П’ять'])
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Тактичний режим')
  await f.locator('nav [data-do="go:Стан"]').click()
  await f.locator('body.tactical').waitFor()
  await shot('tactical')
  await hit('Мене вбили')
  await shot('confirm')
  const portrait = page.viewportSize()
  await page.setViewportSize({ width: 740, height: 360 })
  await shot('landscape')
  await page.setViewportSize(portrait)
  await f.locator('dialog').getByText('Скасувати').click()
  await hit('Мене вбили')
  await f.locator('[data-do=dead]').click()
  await f.locator('[data-view=recovery]').waitFor()
  await page.waitForFunction(() => window.cues.slice(-2).join() === '480,240')
  await shot('dead')
  await page.reload()
  await f.getByRole('button', { name: /^Сканувати аптечку/ }).click()
  const enter = async (code) => {
    await f.getByLabel('Код', { exact: true }).fill(code)
    await hit('Ввести')
  }
  await enter('invalid')
  await f.getByText(/Потрібна армійська/).waitFor()
  await shot('rescue')
  await hit('Сканувати ще')
  await f.getByRole('button', { name: 'Повторити доступ' }).waitFor()
  assert.equal(await f.getByText(/Потрібна армійська/).count(), 0)
  await enter('invalid')
  await f.getByText(/Потрібна армійська/).waitFor()
  await hit('Скасувати')
  await f.getByRole('button', { name: /^Сканувати аптечку/ }).click()
  assert.equal(await f.getByText(/Потрібна армійська/).count(), 0)
  await enter('MARS:T1:MED75:KIT-01')
  await home()
  await page.waitForFunction(() => window.cues.slice(-2).join() === '240,480')
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Симуляція')
  assert.equal((await state()).field.hp, 15)
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await f.getByLabel('Швидкість', { exact: true }).selectOption('1')
  const zone = f.getByLabel('Зона', { exact: true })
  await zone.selectOption('contact')
  await hit('+0:01')
  await f.locator('[data-view=recovery]').waitFor()
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await zone.selectOption('base7')
  await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.zone === 'base7')
  await f.getByRole('button', { name: /^Сканувати аптечку/ }).click()
  await f.locator('.recovery .cameraFeed').waitFor()
  await hit('+1:30')
  await f.getByText('Відродження', { exact: true }).waitFor()
  assert.equal(await f.locator('.recovery .cameraFeed').count(), 0)
  await f.getByText('Сканувати команду організатора', { exact: true }).click()
  await f.locator('.recovery .cameraFeed').waitFor()
  await f.getByText('Сканувати команду організатора', { exact: true }).click()
  await f.locator('.recovery .cameraFeed').waitFor({ state: 'detached' })
  return { zone, enter, portrait }
}
async function checkStormAndTreatment({ shot, zone, hit, home, f, state, enter, page, portrait }) {
  await shot('revival')
  await zone.selectOption('clear')
  await hit('+15:00')
  await home()
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Симуляція')
  assert.equal((await state()).field.hp, 100)
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await zone.selectOption('rad3')
  await hit('+1:00')
  await zone.selectOption('clear')
  await f.locator('nav [data-do="go:Стан"]').click()
  await f
    .getByText(/здоров’я \/ хв/)
    .first()
    .waitFor()
  await shot('high-dose')
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Симуляція')
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await hit('Тест покупки · анабіотик (0)')
  await hit('Оголосити викид')
  await hit('+1:00')
  await f.locator('body.tactical').waitFor()
  const scheduleDetails = f.getByText('Майстер гри · локальні налаштування')
  await scheduleDetails.click()
  const countdown = f.getByText(/^Викид через [0-9]+ с/)
  await countdown.waitFor()
  await countdown.scrollIntoViewIfNeeded()
  await shot('scheduled-warning')
  await scheduleDetails.click()
  await f.locator('nav [data-do="go:Сканер"]').click()
  await f.getByRole('button', { name: 'Повторити доступ' }).waitFor()
  await f.getByLabel('Код', { exact: true }).waitFor()
  assert.ok((await state()).field.storm > 0)
  await shot('emergency-denied')
  await f.locator('nav [data-do="go:Стан"]').click()
  const injection = f.locator('[data-do="pilot:inject"]')
  await injection.waitFor()
  await shot('injection')
  for (const mode of ['normal', 'tactical']) {
    await hit('Модулі')
    await f.locator('[data-do="go:Налаштування"]').click()
    await hit('Тактичний режим')
    await f.locator('nav [data-do="go:Стан"]').click()
    await injection.waitFor()
    assert.equal(await injection.count(), 1)
    await shot('injection-' + mode)
  }
  await injection.click()
  await f.getByText('Анабіотик діє', { exact: false }).first().waitFor()
  assert.equal((await state()).field.reserve, 0)
  assert.equal(await injection.count(), 0)
  await shot('protected')
  await f.locator('nav [data-do="go:Сканер"]').click()
  await enter('MARS:T1:ANTI:01')
  await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.rad === 0)
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Симуляція')
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await hit('+15:00')
  await hit('Оголосити викид')
  await hit('+1:00')
  await page.setViewportSize({ width: 740, height: 360 })
  const panel = f.locator('#pilotPanel')
  await page.waitForTimeout(400)
  const scroll = await panel.evaluate((el) => {
    el.scrollTop = 65
    return el.scrollTop
  })
  assert.ok(scroll > 0)
  await page.waitForTimeout(1500)
  assert.equal(await panel.evaluate((el) => el.scrollTop), scroll)
  await page.setViewportSize(portrait)
  for (let j = 1; j < 7; j++) await hit('+1:00')
  await f.getByText('Ви зомбовані').waitFor()
  await shot('zombie')
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
}
async function checkHistoryAndGear({ zone, page, hit, f, home, state, shot, enter, button, context }) {
  await zone.selectOption('base7')
  await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.zone === 'base7')
  await hit('+0:01')
  await f.getByText('Відродження', { exact: true }).waitFor()
  await hit('+15:00')
  await home()
  await hit('Модулі')
  await f.locator('[data-do="go:Налаштування"]').click()
  await hit('Симуляція')
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  const before = (await state()).field.balance
  await hit('+500 ₴')
  await f.locator('.practice [role=status]').filter({ hasText: '+500 ₴' }).waitFor()
  assert.equal((await state()).field.balance, before + 500)
  await hit('Навчальний рейтинг')
  await f.getByText(/суперники/).waitFor()
  await shot('trainingActions')
  await hit('Скинути тренування')
  await hit('Скасувати')
  assert.equal((await state()).field.balance, before + 500)
  await f
    .locator('.practice summary')
    .filter({ hasText: /^Тренування/ })
    .click()
  await f.getByText('Майстер гри · локальні налаштування').click()
  await hit('Додати викид')
  await shot('schedule')
  await hit('Видалити')
  await hit('Зберегти на КПК')
  await f.getByText(/не опубліковано/).waitFor()
  assert.deepEqual((await state()).field.schedule, [])
  await hit('Модулі')
  await f.locator('article [data-do="go:Хронологія"]').click()
  await f.locator('#pilotPanel').getByText('Хронологія').waitFor()
  assert.ok(
    (await f.locator('#pilotPanel').innerText()).includes(
      (await state()).field.history
        .at(-1)
        .replace(
          /^(\d+) с · /,
          (_, seconds) => new Date(Number(seconds) * 1000).toISOString().slice(11, 19) + ' · '
        )
    )
  )
  const filter = f.getByLabel('Тип події')
  await filter.selectOption('dose')
  await f
    .locator('[data-view=timeline]')
    .getByText(/Доза [−+]/)
    .first()
    .waitFor()
  await shot('dose-history')
  await filter.selectOption('hp')
  await shot('hp-history')
  await filter.selectOption('gear')
  assert.deepEqual(
    await f.locator('[data-view=timeline] p').allTextContents(),
    (await state()).field.gearHistory.map((x) =>
      x.replace(
        /^(\d+) с · /,
        (_, seconds) => new Date(Number(seconds) * 1000).toISOString().slice(11, 19) + ' · '
      )
    )
  )
  await shot('gear-history')
  await f.locator('nav [data-do="go:Сканер"]').click()
  await enter('MARS:T1:NOTE:PHOTO')
  const recording = f.locator('[data-view=journal] details[data-record][open]')
  await recording.locator('img[alt=Clip]').evaluate((img) => img.decode())
  await recording.locator('.playback').waitFor()
  await shot('journal-photo')
  await hit('Модулі')
  await f.locator('article [data-do="go:Журнал"]').click()
  await shot('journal')
  await hit('Завершити гру')
  await shot('finish')
  await f.getByRole('button', { name: 'Підтвердити завершення' }).waitFor()
  await f.locator('body').evaluate((el) => el.ownerDocument.defaultView.history.back())
  await hit('Завершити гру')
  await hit('Підтвердити завершення')
  await page.locator('[data-view=gate]').waitFor()
  await button('Особистий архів')
  await context.setOffline(true)
  await page.getByText('Clip', { exact: true }).click()
  await page.locator('.caseReader img[alt=Clip]').evaluate((img) => img.decode())
  await page.locator('.caseReader audio').evaluate((audio) => audio.play())
  await shot('archive-photo')
}
