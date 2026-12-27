import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import QRCode from 'qrcode'
import { keys } from '../packages/game-domain/operations.ts'
import { printCard } from '../packages/game-domain/cards.ts'
import { publisher } from './publisher.js'

test('a stationary reusable QR needs an explicit second scan even after cooldown', async (t) => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: null } })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
  page.setDefaultTimeout(10000)
  const signer = await keys()
  const field = { version: 1, training: true, authority: signer.publicKey, armyKits: [] }
  const card = await printCard({ id: 'T1', field }, signer, 'VODKA', 'BAR-01', true)
  const { key, pack } = publisher(t)
  await page.route('**/pack-key.json*', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: 'export default ' + key })
  )
  await page.addInitScript(
    (src) => {
      window.streams = []
      navigator.mediaDevices.getUserMedia = async () => {
        const img = new Image()
        img.src = src
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = img.width
        const context = canvas.getContext('2d')
        const stream = canvas.captureStream(10)
        window.streams.push(stream)
        const paint = () => {
          if (!stream.active) return
          context.drawImage(img, 0, 0)
          setTimeout(paint, 100)
        }
        paint()
        return stream
      }
    },
    await QRCode.toDataURL(card, { width: 720, margin: 10 })
  )
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('input[type=file]').setInputFiles(pack({ edition: 2, field }))
  await page.getByLabel('Позивний').fill('Тест')
  await page.getByRole('button', { name: 'Увійти в Зону' }).click()
  const f = page.frameLocator('iframe')
  await f.locator('nav [data-do="go:Сканер"]').click()
  const again = f.getByRole('button', { name: 'Сканувати ще' })
  await again.waitFor()
  await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.drinks === 1)
  assert.equal(await page.evaluate(() => window.streams.some((s) => s.active)), false)
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'scan-again.png' })
  await page.waitForTimeout(10500)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage['mars.pilot.t1']).field.drinks), 1)
  await again.click()
  await page.waitForFunction(() => JSON.parse(localStorage['mars.pilot.t1']).field.drinks === 2)
  await f.getByLabel('Код', { exact: true }).fill('invalid')
  await f.getByRole('button', { name: 'Ввести', exact: true }).click()
  await f.getByText(/Невідомий код цієї гри/).waitFor()
  assert.equal(await page.evaluate(() => window.streams.length), 2)
})
