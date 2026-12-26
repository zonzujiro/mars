import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const demo = process.argv[2]
const root = process.argv[3] || 'dist'
const out = '.local/visual'
mkdirSync(out, { recursive: true })
const actual = {}
function grid(bytes) {
  const { data, width, height } = PNG.sync.read(bytes)
  const cells = Array(12 * 16).fill(0),
    counts = cells.slice()
  for (let i = 0; i < width * height; i++) {
    const cell =
      Math.floor(((i % width) * 12) / width) + 12 * Math.floor((Math.floor(i / width) * 16) / height)
    cells[cell] += (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10
    counts[cell]++
  }
  return Buffer.from(cells.map((v, i) => Math.round(v / counts[i]))).toString('base64')
}
async function performActions(p, actions) {
  for (const a of actions)
    if (a === 'long') await p.fill('#manualCode', 'Довгий-код-'.repeat(10))
    else
      await p
        .locator('[data-do="' + a + '"]:visible:not([inert] *)')
        .first()
        .click()
}
const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  for (const [name, actions] of Object.entries({
    entry: [],
    character: ['go:Персонаж'],
    pda: [],
    inventory: ['go:Модулі', 'go:Спорядження'],
    map: ['go:Мапа'],
    detector: ['lab', 'sim', 'rad'],
    trade: ['lab', 'role:2'],
    scanner: ['go:Сканер'],
    death: ['die', 'dead'],
    organizer: ['lab', 'role:3'],
    failure: ['go:Сканер', 'manual', 'long', 'submitCode'],
    dialog: ['go:Сканер', 'manual', 'long']
  })) {
    for (const tactical of name === 'entry' ? [false] : [false, true]) {
      const landscape = ['map', 'dialog'].includes(name)
      const viewport = landscape ? { width: 844, height: 390 } : { width: 320, height: 680 }
      const p = await browser.newPage({
        viewport,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
        timezoneId: 'Europe/Kyiv',
        locale: 'uk-UA'
      })
      p.setDefaultTimeout(8000)
      const key = (tactical ? 'tactical-' : 'normal-') + name
      console.log(key)
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      await p.clock.setFixedTime(new Date('2026-01-10T10:00:00Z'))
      await p.route('**/*', (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== 'https://mars.test') return route.abort()
        const dir = resolve(name === 'entry' ? root : demo)
        return route.fulfill({ path: dir + (url.pathname === '/' ? '/index.html' : url.pathname) })
      })
      if (tactical) await p.addInitScript(() => localStorage.setItem('mars.v5.tactical', 'on'))
      await p.goto('https://mars.test/')
      if (name === 'entry') await p.getByRole('button', { name: 'Тренування без пакета' }).waitFor()
      else
        await p
          .locator(tactical ? 'body.tactical .status' : '.status')
          .first()
          .waitFor()
      await performActions(p, actions)
      if (name === 'failure') await p.getByText('Невідома знахідка', { exact: true }).waitFor()
      if (name === 'dialog') await p.locator('#manualCode').waitFor()
      if (name === 'death') await p.locator('.revClock').waitFor()
      await p.evaluate(() => document.fonts.ready)
      await p.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => null))))
      await p.addStyleTag({ content: '*{animation:none!important;transition:none!important}' })
      assert.deepEqual(errors, [], key)
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        key + ' overflow'
      )
      actual[key] = grid(
        await p.screenshot({ path: out + '/' + key + '.png', animations: 'disabled', caret: 'hide' })
      )
      await p.close()
    }
  }
} finally {
  await browser.close()
}
writeFileSync(out + '/candidate.json', JSON.stringify(actual, null, 2) + '\n')
const expected = JSON.parse(readFileSync('tools/contribution/visual.json', 'utf8'))
assert.deepEqual(Object.keys(actual), Object.keys(expected))
for (const key of Object.keys(actual)) {
  const a = Buffer.from(actual[key], 'base64'),
    b = Buffer.from(expected[key], 'base64')
  assert.equal(a.length, b.length)
  const diff = Array.from(a, (x, i) => Math.abs(x - b[i]))
  const drift = diff.reduce((a, b) => a + b) / diff.length
  console.log(key, drift)
  assert.ok(drift < 5 && diff.filter((x) => x > 35).length < 6, 'Visual drift ' + key)
}
