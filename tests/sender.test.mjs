import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publisher } from './publisher.js'

test('standalone sender bundles the PDA and the supplied signed game', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'mars-sender-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const { buffer } = publisher(t).pack()
  const input = join(dir, 'demo.mars')
  const output = join(dir, 'sender.html')
  writeFileSync(input, buffer)
  execFileSync(process.execPath, ['sender.mjs', input, output])
  const html = readFileSync(output, 'utf8')
  assert.ok(html.includes(buffer.toString('base64')))
  assert.ok(html.includes(readFileSync('apps/pda/ui/panels.css', 'utf8')))
  assert.doesNotMatch(html, /<script[^>]* src=/)
})
