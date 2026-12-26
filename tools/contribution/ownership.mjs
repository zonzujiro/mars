import { parseSync } from 'vite'
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { inventory } from './lint.mjs'
import assert from 'node:assert/strict'
const name = (node) => node?.name ?? (node?.computed ? node.property?.value : node?.property?.name)
const fn = (node) =>
  ['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression'].includes(node.type)
function checkTransaction(node) {
  const [begin, attempt] = node.body.body
  const exec = (s, sql) =>
    name(s?.expression?.callee) === 'exec' &&
    s.expression.callee.object?.name === 'db' &&
    s.expression.arguments[0]?.value === sql
  function commitsWork() {
    const [result, commit, done] = attempt?.block?.body ?? []
    const binding = result?.declarations?.[0]
    return (
      binding?.init?.type === 'CallExpression' &&
      binding.init.callee.name === node.params[0]?.name &&
      exec(commit, 'COMMIT') &&
      done?.type === 'ReturnStatement' &&
      done.argument?.name === binding.id.name
    )
  }
  function rollsBack() {
    const [rollback, rethrow] = attempt?.handler?.body?.body ?? []
    return (
      exec(rollback, 'ROLLBACK') &&
      rethrow?.type === 'ThrowStatement' &&
      rethrow.argument?.name === attempt.handler.param?.name
    )
  }

  assert.ok(
    !node.async &&
      exec(begin, 'BEGIN IMMEDIATE') &&
      attempt?.type === 'TryStatement' &&
      commitsWork() &&
      rollsBack(),
    'Transaction lifecycle'
  )
}
export function inspectModule(file, source) {
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const client = /\.tsx?$/.test(file) && !file.startsWith('apps/website/')
  const server = file === 'services/event-server/events.mjs'
  const intervals = [],
    cleanup = [],
    sql = [],
    urls = [],
    released = []
  let maxFunction = 0,
    transactions = 0
  function checkPlatform(node) {
    if (
      client &&
      node.type === 'NewExpression' &&
      ['WebSocket', 'XMLHttpRequest', 'EventSource'].includes(name(node.callee))
    )
      throw Error('Network owner ' + file)
    if (server && node.type === 'FunctionDeclaration' && node.id?.name === 'transaction') {
      checkTransaction(node)
    }
    if (client && node.type === 'MemberExpression' && name(node) === 'onLine')
      assert.ok(
        ['apps/pda/games.tsx', 'apps/pda/ui/LabCapabilities.tsx'].includes(file),
        'Online dependency ' + file
      )
  }
  function checkServerCall(op, arg, parents) {
    const enclosing = parents.findLast(fn)
    const owner = enclosing?.id?.name
    const protectedWrite = parents.some(
      (p) => p.type === 'CallExpression' && name(p.callee) === 'transaction' && p.arguments[0] === enclosing
    )
    if (op === 'transaction') {
      assert.ok(fn(arg) && !arg.async, 'Synchronous transaction required')
      transactions++
    }
    if (op === 'exec' && /^(BEGIN|COMMIT|ROLLBACK)/i.test(arg?.value)) {
      assert.equal(owner, 'transaction', 'Transaction owner')
      sql.push(arg.value)
    }
    if (op === 'save')
      assert.ok(protectedWrite || (owner === 'manage' && !enclosing.async), 'Unprotected save')
    if (op === 'manage') assert.ok(protectedWrite, 'Unprotected manage')
    if (op === 'run') assert.equal(owner, 'save', 'Database write owner')
  }
  function checkClientCall(op, arg, parent, parents) {
    if (['fetch', 'sendBeacon'].includes(op))
      assert.ok(
        ['apps/pda/infrastructure/eventSync.ts', 'apps/pda/packages/download.ts'].includes(file) ||
          (file === 'apps/pda/ui/LabCapabilities.tsx' && name(arg) === 'audio'),
        'Network owner ' + file
      )
    if (op === 'createObjectURL') {
      assert.ok(
        ['apps/pda/packages/files.ts', 'apps/pda/ui/Archive.tsx'].includes(file),
        'Media owner ' + file
      )
      urls.push(parent.id?.name ?? parent.key?.name)
    }
    if (op === 'revokeObjectURL') released.push(name(arg))
    trackInterval(op, parent, parents)

    if (op === 'clearInterval') cleanup.push({ id: name(arg), parents })
  }
  function trackInterval(op, parent, parents) {
    if (op === 'setInterval') {
      const id = parent?.id?.name ?? parent?.left?.name
      const effect = parents.findLast(
        (p) => p.type === 'CallExpression' && ['useEffect', 'useLayoutEffect'].includes(name(p.callee))
      )
      assert.ok(id && effect, 'Unowned interval ' + file)
      assert.ok(!intervals.some((v) => v.id === id && v.effect === effect), 'Reused interval ' + file)
      intervals.push({ id, effect })
    }
  }
  function walk(node, parents = []) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const v of node) walk(v, parents)
      return
    }
    if (fn(node)) maxFunction = Math.max(maxFunction, source.slice(node.start, node.end).split('\n').length)
    const parent = parents.at(-1)
    checkPlatform(node)
    if (node.type === 'CallExpression') {
      const op = name(node.callee)
      const arg = node.arguments[0]
      if (client) {
        checkClientCall(op, arg, parent, parents)
      }
      if (server) {
        checkServerCall(op, arg, parents)
      }
    }
    for (const value of Object.values(node))
      if (value && typeof value === 'object') walk(value, [...parents, node])
  }
  walk(program)
  for (const { id, effect } of intervals)
    assert.ok(
      cleanup.some(
        (c) =>
          c.id === id &&
          c.parents.includes(effect) &&
          c.parents.some(
            (n, i) =>
              n.type === 'ReturnStatement' &&
              fn(n.argument) &&
              c.parents[i + 1] === n.argument &&
              c.parents.slice(0, i).findLast(fn) === effect.arguments[0] &&
              c.parents.findLast(fn) === n.argument
          )
      ),
      'Missing interval cleanup ' + file + ' ' + id
    )
  assert.deepEqual(urls.sort(), released.sort(), 'Object URL cleanup ' + file)
  if (server) {
    assert.deepEqual(sql, ['BEGIN IMMEDIATE', 'COMMIT', 'ROLLBACK'], 'Transaction lifecycle')
    assert.ok(transactions >= 4, 'Missing transaction wrapper')
  }
  return {
    file,
    lines: source.split('\n').length,
    maxFunction,
    intervals: intervals.length,
    urls: urls.length,
    transactions
  }
}
export function audit() {
  const files = inventory(
    execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => existsSync(f))
  )
  assert.ok(files.includes('services/event-server/events.mjs'))
  const stats = files.map((file) => inspectModule(file, readFileSync(file, 'utf8')))
  return {
    files: files.length,
    intervals: stats.reduce((s, v) => s + v.intervals, 0),
    urls: stats.reduce((s, v) => s + v.urls, 0),
    transactions: stats.reduce((s, v) => s + v.transactions, 0),
    advisory: stats
      .filter((v) => v.lines > 500 || v.maxFunction > 150)
      .sort((a, b) => b.maxFunction - a.maxFunction)
      .map(({ file, lines, maxFunction }) => ({ file, lines, maxFunction }))
  }
}
