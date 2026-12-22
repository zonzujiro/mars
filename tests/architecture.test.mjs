import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { posix as path } from 'node:path'
import { parseSync } from 'vite'

const field = 'prototypes/v5/'
const graph = new Map()
function resolveImport(file, specifier) {
  if (!specifier.startsWith('.')) return specifier
  const target = path.join(path.dirname(file), specifier.split('?')[0])
  const match = ['', '.ts', '.tsx', '.js']
    .map((ext) => target + ext)
    .find((candidate) => existsSync(candidate))
  assert.ok(match, 'Missing ' + specifier + ' in ' + file)
  return match
}
function inspect(file, stack = []) {
  assert.ok(!stack.includes(file), 'Import cycle: ' + [...stack, file].join(' -> '))
  if (graph.has(file)) return
  const source = readFileSync(file, 'utf8')
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const imports = new Set(),
    names = new Set()
  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'Identifier') names.add(node.name)
    if (
      ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(
        node.type
      ) &&
      typeof node.source?.value === 'string'
    ) {
      const spec = node.source.value
      const target = resolveImport(file, spec)
      imports.add(target)
      if (spec.startsWith('.') && /\.[jt]sx?$/.test(target)) inspect(target, [...stack, file])
    }
    for (const child of Object.values(node)) walk(child)
  }
  walk(program)
  graph.set(file, { imports, names })
}
inspect('src.tsx')
inspect(field + 'app.js')

test('pilot and standalone dependency graphs are acyclic and remain separate', () => {
  for (const file of [
    'domain/pilot.ts',
    'infrastructure/peer.ts',
    field + 'commands.js',
    field + 'views/pages.js'
  ])
    assert.ok(graph.has(file), file)
  for (const [file, { imports }] of graph)
    for (const dep of imports) {
      if (graph.has(dep)) assert.equal(file.startsWith(field), dep.startsWith(field), file + ' -> ' + dep)
    }
})
test('rules and protocol code cannot import UI or access browser state', () => {
  for (const [file, { imports, names }] of graph) {
    const simulation = file.startsWith(field + 'simulation/') || file === field + 'session.js'
    if (!simulation && !/^(domain|contracts)\//.test(file)) continue
    for (const dep of imports) {
      const allowed = simulation
        ? dep.startsWith(field + 'simulation/') || dep === field + 'session.js'
        : /^(domain|contracts)\//.test(dep) || dep === 'fflate'
      assert.ok(allowed, file + ' -> ' + dep)
    }
    for (const name of ['window', 'document', 'localStorage', 'sessionStorage', 'indexedDB', 'navigator'])
      assert.ok(!names.has(name), file + ' uses ' + name)
  }
})
test('storage, commands, views and transport keep their dependency direction', () => {
  for (const [file, { imports, names }] of graph) {
    if (file.startsWith(field + 'commands/')) assert.ok(!names.has('localStorage'), file)
    if (file.startsWith(field + 'views/'))
      for (const dep of imports) assert.ok(!dep.startsWith(field + 'commands'), file + ' -> ' + dep)
    if (file.startsWith('infrastructure/'))
      for (const dep of imports) assert.ok(!/^(react|ui\/)|\.tsx$/.test(dep), file + ' -> ' + dep)
  }
})

test('package offsets and media resources stay outside React', () => {
  for (const [file, { names }] of graph) {
    if (file !== 'games.tsx') continue
    for (const name of ['DataView', 'createObjectURL', 'revokeObjectURL'])
      assert.ok(!names.has(name), file + ' uses ' + name)
  }
})
