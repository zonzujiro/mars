import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { resolve } from 'node:path'

test('closing a deep-linked record survives unread-first reordering', async (t) => {
  const entry = resolve('tests/journal-fixture.jsx')
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry, formats: ['iife'], name: 'JournalProbe' }
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'journal-fixture',
        resolveId(id) {
          if (id === entry) return id
        },
        load(id) {
          if (id === entry)
            return `
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {Journal} from '../apps/pda/ui/Journal'
      import {initialField} from '../packages/game-domain/field'
      import {content} from './content.js'
      const game={id:'TRAIN',field:content}
      const state=initialField('reader',{avatar:'free',photo:'',spec:'',origin:'',names:[]},0)
      state.copies=['N2','N3']
      state.acquired={N2:60,N3:120}
      function Fixture(){
        const [s,set]=React.useState(state)
        function update(change){const d={...s};change(d);set(d)}
        return <Journal s={s} team={1} game={game} selected="N3" update={update} />
      }
      createRoot(document.getElementById('root')).render(<Fixture/>)
    `
        }
      }
    ]
  })
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.setContent('<div id="root"></div>')
  await page.addScriptTag({ content: (Array.isArray(result) ? result[0] : result).output[0].code })
  const records = page.locator('details[data-record]')
  const first = records.first()
  await first.locator('summary').waitFor()
  await page.waitForSelector('details[data-record][open] summary:not(:has(strong))')
  const title = await first.locator('summary').textContent()
  if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW + 'journal-selected.png' })
  await first.locator('summary').click()
  await page.waitForFunction(() => document.querySelector('details[data-record] summary strong'))
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  )
  assert.equal(await records.nth(1).locator('summary').textContent(), title)
  assert.equal(await page.locator('details[data-record][open]').count(), 0)
})
