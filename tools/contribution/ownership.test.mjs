import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectModule } from './ownership.mjs'
test('offline and lifecycle mutations require owners and cleanup', () => {
  const check = (source) => inspectModule('apps/pda/ui/Probe.tsx', source)
  check('useEffect(()=>{const timer=setInterval(work,100);return ()=>clearInterval(timer)},[])')
  for (const [src, reason] of [
    ["globalThis['fetch']('/remote')", /Network owner/],
    ["new WebSocket('wss://example.invalid')", /Network owner/],
    ['new XMLHttpRequest()', /Network owner/],
    [
      'useEffect(()=>{let t=setInterval(work,100);t=setInterval(work,500);return ()=>clearInterval(t)},[])',
      /Reused interval/
    ],
    [
      'useEffect(()=>{let t=setInterval(work,100);function unused(){return ()=>clearInterval(t)}},[])',
      /Missing interval/
    ],
    ['if(navigator.onLine)start()', /Online dependency/],
    ['URL.createObjectURL(blob)', /Media owner/],
    [
      'useEffect(()=>{const timer=setInterval(work,100);return ()=>clearInterval(other)},[])',
      /Missing interval/
    ],
    ['useEffect(()=>{const timer=setInterval(work,100);clearInterval(timer)},[])', /Missing interval/]
  ])
    assert.throws(() => check(src), reason)
  const file = 'apps/pda/packages/files.ts'
  const good = readFileSync(file, 'utf8')
  inspectModule(file, good)
  assert.throws(
    () => inspectModule(file, good.replace('revokeObjectURL(game.map)', 'revokeObjectURL(game.audio)')),
    /Object URL cleanup/
  )
})
test('SQLite sync, publication and management cannot lose transaction boundaries', () => {
  const file = 'services/event-server/events.mjs'
  const good = readFileSync(file, 'utf8')
  inspectModule(file, good)
  for (const [from, to, reason] of [
    ['const result = work()', 'const result = undefined', /Transaction lifecycle/],
    ['const result = work()', "db.exec('COMMIT');const result=work()", /Transaction lifecycle/],
    ['save(event, e)', 'queueMicrotask(()=>save(event,e))', /Unprotected save/],
    ['ROLLBACK', 'COMMIT', /Transaction lifecycle/],
    ['transaction(() =>', 'transaction(async () =>', /Synchronous transaction/],
    ['transaction(() => manage', 'outside(() => manage', /Unprotected manage/],
    ['return transaction(() =>', 'return outside(() =>', /Unprotected save|Missing transaction/]
  ]) {
    assert.ok(good.includes(from))
    assert.throws(() => inspectModule(file, good.replace(from, to)), reason)
  }
})
