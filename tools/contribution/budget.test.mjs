import test from 'node:test'
import assert from 'node:assert/strict'
import { verify } from './budget.mjs'
test('offline graph includes indirect JS, CSS fonts and complete cache', () => {
  const files = new Map(
    Object.entries({
      '/field/index.html': '<script src="/a.js"></script><link href="/b.css">',
      '/index.html': '<script src="/a.js"></script><link href="/b.css">',
      '/a.js': 'import "./child.js"',
      '/child.js': '',
      '/b.css': 'a{background:url(font.woff2)}',
      '/font.woff2': 'ok'
    }).map(([k, v]) => [k, Buffer.from(v)])
  )
  const paths = ['/field/', '/', '/a.js', '/b.css', '/child.js', '/font.woff2']
  assert.throws(() => verify(files, [...paths, '/field/'], true), /Duplicate offline URL/)
  for (const [file, source, reason] of [
    ['/a.js', 'import(`./lazy.js`)', /Missing offline asset/],
    ['/a.js', "import('./missing.js')", /Missing offline asset/],
    ['/b.css', "@import './missing.css'", /Missing offline asset/],
    ['/field/index.html', '<script src="/a.js"></script>', /Missing field startup stylesheet/]
  ]) {
    const copy = new Map(files)
    copy.set(file, Buffer.from(source))
    assert.throws(() => verify(copy, paths, true), reason)
  }
  assert.equal(verify(files, paths, true).dependencies.length, 5)
  assert.throws(() => verify(files, paths.slice(0, -1), true), /Not cached.*font/)
  for (const name of ['/child.js', '/font.woff2']) {
    const copy = new Map(files)
    copy.delete(name)
    assert.throws(
      () =>
        verify(
          copy,
          paths.filter((x) => x !== name),
          true
        ),
      /Missing offline asset/
    )
  }
  files.set('/font.woff2', Buffer.alloc(1200000))
  assert.throws(() => verify(files, paths, true), /Budget exceeded startup/)
  files.set('/font.woff2', Buffer.alloc(1))
  files.set('/unused', Buffer.alloc(15000000))
  assert.throws(() => verify(files, [...paths, '/unused'], true), /Budget exceeded offline/)
})
