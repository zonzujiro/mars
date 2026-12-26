import QRCode from 'qrcode'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'

test('production web pilot opens v5 offline and retains authentic progress after simulation', async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
  t.after(() => server.close())
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 320, height: 568 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.getByText(/Готово офлайн/).waitFor()
  await context.setOffline(true)
  const practice = page.getByRole('button', { name: 'Тренування без пакета' })
  await practice.click()
  await page.getByLabel('Позивний').fill('Вітер')
  await page.getByRole('button', { name: 'Увійти в Зону' }).click()
  const home = page.frameLocator('iframe').locator('article:visible')
  await home.waitFor({ timeout: 6000 })
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'practice.png' })
  await page.reload()
  await practice.click()
  await home.waitFor({ timeout: 6000 })
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['mars.pilot.v5-demo']).call), 'Вітер')
  const training = page.frameLocator('iframe')
  await training.locator('[data-do="pilot:quest"]').first().click()
  await training.getByText('Посилка · Етап 1').waitFor({ timeout: 4000 })
  assert.equal(await training.getByText(/Заміри|Борг/).count(), 0)
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'quests.png' })
  await training.getByRole('button', { name: 'Назад', exact: true }).click()
  await training.locator('nav [data-do="go:Мапа"]').click()
  await training.locator('.land').getByText('Посилка на посту').waitFor({ state: 'attached', timeout: 4000 })
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'map.png' })
  await training.locator('nav [data-do="go:Сканер"]').click()
  await training.getByLabel('Код', { exact: true }).fill('MARS:V5-DEMO:QSTEP:Q1:0')
  await training.getByRole('button', { name: 'Ввести', exact: true }).click()
  await page.waitForFunction(
    () => JSON.parse(localStorage['mars.pilot.v5-demo']).field.steps.Q1 === 1,
    null,
    { timeout: 4000 }
  )
  await training.getByText('Посилка · Етап 2').waitFor({ timeout: 4000 })
  await training.getByRole('button', { name: 'Назад', exact: true }).click()
  await training.getByRole('button', { name: 'Модулі', exact: true }).click()
  await training.locator('article [data-do="go:Журнал"]').click()
  await training.locator('summary').filter({ hasText: 'QSTEP:Q1:0' }).click()
  await training
    .locator('details[open] p')
    .filter({ hasText: 'MARS:V5-DEMO:QSTEP:Q1:1' })
    .waitFor({ timeout: 4000 })
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'guide.png' })
  await training.getByRole('button', { name: 'Назад', exact: true }).click()
  await training.getByRole('button', { name: 'Модулі', exact: true }).click()
  await training.locator('[data-do="go:Налаштування"]').click()
  await training.locator('article [data-do="pilot:library"]').click()
  await practice.waitFor({ timeout: 5000 })
  // Simulate a pre-package save with a partial route and no guide.
  await page.evaluate(() => {
    const key = 'mars.pilot.v5-demo',
      run = JSON.parse(localStorage[key])
    run.field.notes = []
    run.field.steps = { Q1: 1 }
    localStorage[key] = JSON.stringify(run)
  })
  await practice.click()
  await home.waitFor({ timeout: 6000 })
  await training.locator('[data-do="pilot:quest"]').first().click()
  await training.getByText('Посилка · Етап 2').waitFor({ timeout: 4000 })
  assert.equal(await training.getByText(/Заміри|Борг/).count(), 0)
  await context.setOffline(false)
  await page.reload()
  await practice.waitFor()
  // A cached redirect from /field/index.html breaks embedded navigation on Pages.
  assert.equal(await page.evaluate(async () => (await caches.match('/field/'))?.redirected), false)
  await page.evaluate(() =>
    localStorage.setItem(
      'mars.pilot.p1',
      JSON.stringify({ call: 'Хорт', team: 4, phase: 0, finished: false })
    )
  )
  await page.reload()
  const field = page.frameLocator('iframe')
  const btn = (name) => field.getByRole('button', { name, exact: true })
  const snap = async (name) => {
    if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + name + '.png' })
  }
  await checkOfflineRecovery({ btn, context, page, field, snap, errors })
})

async function checkOfflineRecovery({ btn, context, page, field, snap, errors }) {
  await btn('Симуляція').waitFor()
  await context.setOffline(true)
  await page.reload()
  await field.locator('article[data-page="Стан"]').waitFor()
  await snap('offline')
  await btn('Симуляція').click()
  await field.getByText('Роль у симуляції').waitFor()
  assert.equal(await field.locator('[data-do=flows]').count(), 0)
  await snap('rehearsal')
  await btn('Виключення').click()
  await field.locator('body[data-skin="free"]').waitFor()
  await btn('До гри · P1').click()
  await field.locator('body[data-skin="bandit"]').waitFor()
  await btn('Сканер').click()
  await field.getByLabel('Код', { exact: true }).fill('MARS-P1-R07')
  await btn('Ввести').click()
  await btn('Поділитися за QR').click()
  await field.locator('#pilotPanel canvas, #pilotPanel img').first().waitFor()
  await snap('offline-share')
  await page.reload()
  await field.getByText('Зчитайте мітку на посту.').waitFor()
  await btn('Модулі').click()
  await btn('Пакети ігор').waitFor()
  await snap('modules')
  await btn('Симуляція').click()
  await btn('Тактичний режим').click()
  await btn('До гри · P1').click()
  // The outgoing rehearsal can still have a visible fieldHome during remount.
  const live = field.locator('body.integrated.tactical:not(.simulating)')
  await live.locator('.fieldHome').waitFor()
  assert.equal(await live.locator('nav').evaluate((nav) => nav.querySelectorAll('button').length), 3)
  await snap('tactical')
  await btn('Мене вбили').click()
  await field.locator('dialog[open]').waitFor()
  const dialog = field.locator('dialog[open]')
  await dialog.evaluate((el) =>
    Promise.allSettled(
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.effect.getTiming().iterations !== Infinity)
        .map((a) => a.finished)
    )
  )
  const confirm = await dialog.getByRole('button', { name: 'Мене вбили' }).boundingBox()
  assert.ok(confirm && confirm.y >= 0 && confirm.y + confirm.height <= 568)
  await snap('death-confirm')
  await field.locator('dialog').getByText('Скасувати').click()
  await btn('Сканер').click()
  await field.getByLabel('Код', { exact: true }).waitFor()
  await field.locator('nav').getByText('Стан').click()
  await field.locator('.fieldHome').waitFor()
  async function revive(reload) {
    await btn('Мене вбили').click()
    await field.locator('dialog').getByRole('button', { name: 'Мене вбили' }).click()
    const recovery = field.locator('#revivalControls')
    await recovery.waitFor()
    if (reload) await page.reload()
    await recovery.getByText('Пропустити очікування').click()
    await snap(reload ? 'travel' : 'sim-travel')
    await recovery.getByText('На базу').click()
    await recovery.getByText('+30 с').click()
    await field.locator('.fieldHome').waitFor()
    assert.equal(await recovery.isVisible(), false)
  }
  await revive(true)
  await btn('Симуляція').click()
  await field.getByText('Роль у симуляції').waitFor()
  await revive(false)
  const action = (cmd) =>
    field
      .locator('[data-do="' + cmd + '"]:visible')
      .first()
      .click()
  await action('go:Модулі')
  await action('go:Профіль')
  await action('end')
  await field.locator('.holdEnd').press('Space', { delay: 3250 })
  await field.locator('.legacy').waitFor()
  await action('new')
  await field.locator('#name').fill('Верес')
  await action('save')
  await snap('draft')
  await action('demoActivate')
  await field.locator('article[data-page="Стан"]').waitFor()
  await btn('До гри · P1').click()
  await field.getByText('Зчитайте мітку на посту.').waitFor()
  // Retiring the active player, unlike rehearsal, ends investigation credit.
  await action('go:Модулі')
  await action('go:Профіль')
  await action('end')
  await field.locator('.holdEnd').press('Space', { delay: 3250 })
  await field.locator('.legacy').waitFor()
  await action('new')
  await field.locator('#name').fill('Новий')
  await action('save')
  // Synthetic organizer response rendered through a camera stream.
  const request = await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem(document.querySelector('iframe').dataset.storageKey)).p
    return { kind: 'activation', game: 'sector07-demo-' + p.round, to: p.draft.id, from: 'test-master' }
  })
  await field.locator('body').evaluate(
    async (_, src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = img.width
      navigator.mediaDevices.getUserMedia = async () => {
        const stream = canvas.captureStream(10)
        canvas.getContext('2d').drawImage(img, 0, 0)
        return stream
      }
    },
    await QRCode.toDataURL('M5:' + JSON.stringify(request), { width: 650 })
  )
  await action('camera')
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('mars.pilot.p1')).call === 'Новий',
    undefined,
    { timeout: 5000 }
  )
  const successor = await page.evaluate(() => JSON.parse(localStorage.getItem('mars.pilot.p1')))
  assert.equal(successor.phase, 0)
  assert.deepEqual(successor.past, ['radio'])
  assert.deepEqual(errors, [])
}
