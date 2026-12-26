import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync, existsSync } from 'node:fs'
import { posix as path } from 'node:path'
import { parseSync } from 'vite'
import { execFileSync } from 'node:child_process'
import { inventory } from '../tools/contribution/lint.mjs'

const field = 'apps/pda/prototypes/v5/'
const graph = new Map()
const generated = 'apps/website/dist/server/index.js'
function resolveImport(file, specifier) {
  if (!specifier.startsWith('.')) return specifier
  const target = path.join(path.dirname(file), specifier.split('?')[0])
  if (target === generated && file.startsWith('apps/website/')) return generated
  const match = ['', '.ts', '.tsx', '.js', '.cjs', '.mjs', '/index.ts', '/index.tsx', '/index.js']
    .map((ext) => target + ext)
    .find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
  assert.ok(match, 'Missing ' + specifier + ' in ' + file)
  return match
}
function inspect(file, stack = [], read = readFileSync, targetGraph = graph) {
  assert.ok(!stack.includes(file), 'Import cycle: ' + [...stack, file].join(' -> '))
  if (targetGraph.has(file)) return
  const source = read(file, 'utf8')
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const imports = new Set(),
    names = new Set()
  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'Identifier') names.add(node.name)
    if (node.type === 'MemberExpression' && node.computed && typeof node.property.value === 'string')
      names.add(node.property.value)
    if (node.type === 'CallExpression' && node.callee.name === 'require')
      node = { type: 'ImportExpression', source: node.arguments[0] }
    if (node.type === 'ImportExpression' && typeof node.source?.value !== 'string' && !isTest(file))
      throw Error('Unresolved dynamic import ' + file)
    if (
      ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(
        node.type
      ) &&
      typeof node.source?.value === 'string'
    ) {
      const spec = node.source.value
      const target = resolveImport(file, spec)
      imports.add(target)
      if (spec.startsWith('.') && target !== generated && /\.[cm]?[jt]sx?$/.test(target))
        inspect(target, [...stack, file], read, targetGraph)
    }
    for (const child of Object.values(node)) walk(child)
  }
  walk(program)
  targetGraph.set(file, { imports, names })
}
function isTest(file) {
  return file === 'apps/website/test.mjs' || file.startsWith('tests/') || /\.test\.|\/test\.cjs$/.test(file)
}
inspect('apps/pda/src.tsx')
inspect(field + 'app.js')
// build.mjs embeds this entry into sw.js.
inspect(field + 'offline.js')
const reachable = new Set(graph.keys())
const all = existsSync('.git')
  ? inventory(
      execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
        .split('\0')
        .filter((file) => existsSync(file))
    )
  : [...reachable]
for (const file of all) inspect(file)
console.log('Architecture inventory', all.length, 'files. Entry reachability', reachable.size, 'files')

test('pilot and standalone dependency graphs are acyclic and remain separate', () => {
  for (const file of [
    'packages/game-domain/pilot.ts',
    'apps/pda/infrastructure/peer.ts',
    field + 'commands.js',
    field + 'views/pages.js'
  ])
    assert.ok(reachable.has(file), file)
  for (const [file, { imports }] of graph)
    for (const dep of imports) {
      if (reachable.has(file) && graph.has(dep))
        assert.equal(file.startsWith(field), dep.startsWith(field), file + ' -> ' + dep)
    }
})
test('rules and protocol code cannot import UI or access browser state', () => {
  for (const [file, { imports, names }] of graph) {
    const simulation = file.startsWith(field + 'simulation/') || file === field + 'session.js'
    if (!simulation && !/^packages\/(game-domain|contracts)\//.test(file)) continue
    for (const dep of imports) {
      const allowed = simulation
        ? dep.startsWith(field + 'simulation/') || dep === field + 'session.js'
        : /^packages\/(game-domain|contracts)\//.test(dep) || dep === 'fflate'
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
    if (file.startsWith('apps/pda/infrastructure/'))
      for (const dep of imports) assert.ok(!/^(react|apps\/pda\/ui\/)|\.tsx$/.test(dep), file + ' -> ' + dep)
  }
})

test('package offsets and media resources stay outside React', () => {
  for (const [file, { names }] of graph) {
    if (file !== 'apps/pda/games.tsx') continue
    for (const name of ['DataView', 'createObjectURL', 'revokeObjectURL'])
      assert.ok(!names.has(name), file + ' uses ' + name)
  }
})

const adapterOwners = {
  localStorage: [
    'apps/pda/ui/usePilot.ts',
    'apps/pda/ui/useDetector.tsx',
    'apps/pda/ui/OrganizerAccess.tsx',
    'apps/pda/ui/LabCapabilities.tsx'
  ],
  sessionStorage: ['apps/pda/ui/Playground.tsx'],
  indexedDB: [],
  fetch: ['apps/pda/ui/LabCapabilities.tsx']
}
function checkImports(file, imports, rootUI) {
  for (const dep of imports) {
    if (file.startsWith('apps/website/') || file.startsWith('services/event-server/'))
      assert.ok(!rootUI(dep), file + ' imports client ' + dep)
    assert.ok(!isTest(dep) && !dep.startsWith('tests/'), file + ' imports test ' + dep)
    assert.ok(!dep.startsWith('../') && !dep.startsWith('/'), file + ' escapes repository ' + dep)
    if (file.startsWith('apps/website/'))
      assert.ok(
        !/^(apps\/pda|packages|services\/event-server)\//.test(dep),
        file + ' crosses into PDA ' + dep
      )
    else assert.ok(!dep.startsWith('apps/website/'), file + ' crosses into website ' + dep)
    if (file.startsWith('services/event-server/'))
      assert.ok(!/^apps\/pda\//.test(dep), file + ' imports client ' + dep)
    if (rootUI(file) || /^(apps\/pda\/(ui|packages|infrastructure)|packages)\//.test(file))
      assert.ok(
        !/^(tools|services|apps\/pda\/prototypes)\//.test(dep),
        file + ' imports private implementation ' + dep
      )
    if (file.startsWith('apps/pda/packages/'))
      assert.ok(!/^(react|apps\/pda\/ui\/)|\.tsx$/.test(dep), file + ' imports UI ' + dep)
  }
}
function boundaries(file, { names, imports }) {
  if (isTest(file) || file.startsWith('tools/')) return
  const rootUI = (name) => /^(?:apps\/pda\/)?[^/]+\.tsx$/.test(name)
  if (file.startsWith('services/event-server/'))
    for (const name of ['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'indexedDB'])
      assert.ok(!names.has(name), file + ' uses ' + name)
  checkImports(file, imports, rootUI)
  if (/^packages\/(game-domain|contracts)\//.test(file))
    for (const name of [
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'window',
      'localStorage',
      'navigator',
      'indexedDB',
      'sessionStorage',
      'document'
    ])
      assert.ok(!names.has(name), file + ' uses ' + name)
  if (rootUI(file) || file.startsWith('apps/pda/ui/'))
    for (const [name, owners] of Object.entries(adapterOwners))
      assert.ok(!names.has(name) || owners.includes(file), file + ' bypasses adapter ' + name)
}
test('all source files respect application and runtime boundaries', () => {
  for (const [file, node] of graph) boundaries(file, node)
  const orphans = all.filter(
    (file) =>
      !isTest(file) &&
      !reachable.has(file) &&
      (/^(apps\/pda\/(ui|packages|infrastructure)|packages)\//.test(file) ||
        /^(?:apps\/pda\/)?[^/]+\.tsx?$/.test(file) ||
        /^apps\/pda\/prototypes\/v5\/.*\.js$/.test(file))
  )
  assert.deepEqual(orphans, [], 'orphan production modules ' + orphans.join(', '))
})
test('unreachable cycles, runtime imports and missing adapters are rejected', () => {
  const probe = (file, source) => {
    const candidate = new Map()
    inspect(file, [], () => source, candidate)
    boundaries(file, candidate.get(file))
  }
  assert.throws(() => probe('apps/pda/games.tsx', 'indexedDB.open()'), /bypasses adapter/)
  assert.throws(() => probe('services/event-server/events.mjs', 'window.document'), /uses window/)
  assert.throws(() => probe('packages/game-domain/example.ts', "import './items.ts'"), /Import cycle/)
  assert.throws(() => probe('packages/game-domain/example.ts', "globalThis['fetch']('/')"), /uses fetch/)
  assert.throws(() => probe('apps/pda/ui/new.tsx', "indexedDB.open('demo')"), /bypasses adapter/)
  assert.throws(() => probe('apps/pda/ui/new.tsx', 'import(target)'), /Unresolved dynamic import/)
  assert.throws(
    () => boundaries('apps/pda/ui/new.tsx', { imports: new Set(['tests/content.js']), names: new Set() }),
    /imports test/
  )
  assert.throws(
    () =>
      boundaries('services/event-server/new.mjs', {
        imports: new Set(['apps/pda/ui/private.ts']),
        names: new Set()
      }),
    /imports client/
  )
})
