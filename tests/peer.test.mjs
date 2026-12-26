import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from 'vite'

test('two isolated browser contexts exchange a multi-buffer synthetic payload', async (t) => {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry: 'apps/pda/infrastructure/peer.ts', formats: ['iife'], name: 'Peer' }
    }
  })
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const size = 600003
  async function start(sender) {
    const page = await browser.newPage()
    await page.addScriptTag({ content: result[0].output[0].code })
    await page.evaluate(
      ({ sender, size }) => {
        window.connection = Peer.connectTransfer({
          send: sender ? Uint8Array.from({ length: size }, (_, i) => i % 251).buffer : undefined,
          code: (value) => (window.link = value),
          status: (value) => (window.phase = value),
          receive: async (file) => {
            const bytes = new Uint8Array(await file.arrayBuffer())
            window.valid = bytes.length === size && bytes.every((v, i) => v === i % 251)
          }
        })
      },
      { sender, size }
    )
    return page
  }
  const sender = await start(true),
    receiver = await start(false)
  async function relay(from, to) {
    await from.waitForFunction(() => window.link)
    await to.evaluate((value) => window.connection.read(value), await from.evaluate(() => window.link))
  }
  await relay(sender, receiver)
  await relay(receiver, sender)
  await receiver.waitForFunction(() => window.valid !== undefined)
  assert.equal(await receiver.evaluate(() => window.valid), true)
  await sender.waitForFunction(() => window.phase === 'sent')
})
