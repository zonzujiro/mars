import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectModule } from './ownership.mjs'
test('offline and lifecycle mutations require owners and cleanup', () => {
  const check = (source) => inspectModule('ui/Probe.tsx', source)
  check('useEffect(()=>{const timer=setInterval(work,100);return ()=>clearInterval(timer)},[])')
  for (const [src, reason] of [
    ["globalThis['fetch']('/remote')", /Network owner/],
    ['if(navigator.onLine)start()', /Online dependency/],
    ['URL.createObjectURL(blob)', /Media owner/],
    [
      'useEffect(()=>{const timer=setInterval(work,100);return ()=>clearInterval(other)},[])',
      /Missing interval/
    ],
    ['useEffect(()=>{const timer=setInterval(work,100);clearInterval(timer)},[])', /Missing interval/]
  ])
    assert.throws(() => check(src), reason)
  const file = 'packages/files.ts'
  const good = readFileSync(file, 'utf8')
  inspectModule(file, good)
  assert.throws(
    () => inspectModule(file, good.replace('revokeObjectURL(game.map)', 'revokeObjectURL(game.audio)')),
    /Object URL cleanup/
  )
})
test('SQLite sync, publication and management cannot lose transaction boundaries', () => {
  const file = 'server/events.mjs'
  const good = readFileSync(file, 'utf8')
  inspectModule(file, good)
  for (const [from, to, reason] of [
    ['ROLLBACK', 'COMMIT', /Transaction lifecycle/],
    ['transaction(() =>', 'transaction(async () =>', /Synchronous transaction/],
    ['transaction(() => manage', 'outside(() => manage', /Unprotected manage/],
    ['return transaction(() =>', 'return outside(() =>', /Unprotected save|Missing transaction/]
  ]) {
    assert.ok(good.includes(from))
    assert.throws(() => inspectModule(file, good.replace(from, to)), reason)
  }
})
