import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSync } from 'vite'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
function inventory(file, source) {
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  const tests = new Set(),
    namespaces = new Set()
  for (const node of program.body)
    if (node.type === 'ImportDeclaration' && node.source.value === 'node:test') {
      for (const spec of node.specifiers) {
        if (spec.type === 'ImportNamespaceSpecifier') namespaces.add(spec.local.name)
        else if (spec.type === 'ImportDefaultSpecifier' || ['test', 'it'].includes(spec.imported.name))
          tests.add(spec.local.name)
      }
    }
  const key = (n) => (n?.computed ? n.property?.value : n?.property?.name)
  const isTest = (n) =>
    tests.has(n?.name) || (namespaces.has(n?.object?.name) && ['test', 'it'].includes(key(n)))
  let total = 0
  function walk(n) {
    if (!n || typeof n !== 'object') return
    if (n.type === 'CallExpression') {
      const fn = n.callee
      if (['skip', 'only', 'todo', 'runOnly'].includes(key(fn))) throw Error('Disabled test ' + file)
      if (isTest(fn)) {
        const callback = n.arguments.at(-1)
        if (
          ![
            'FunctionExpression',
            'ArrowFunctionExpression',
            'Identifier',
            'MemberExpression',
            'CallExpression'
          ].includes(callback?.type)
        )
          throw Error('Empty suite ' + file)
        const options = n.arguments.find((a) => a.type === 'ObjectExpression')
        for (const prop of options?.properties ?? []) {
          const name = prop.key?.name ?? prop.key?.value
          if (['only', 'skip', 'todo'].includes(name) && prop.value?.value !== false)
            throw Error('Disabled test ' + file)
        }
        total++
      }
    }
    for (const child of Object.values(n)) walk(child)
  }
  walk(program)
  assert.ok(total, 'Empty suite ' + file)
  return total
}
test('owned Node test suites are populated and unfocused', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(
      (f) =>
        /^(?:tests\/.*\.mjs|tools\/contribution\/.*\.test\.mjs)$/.test(f) && f !== 'tests/phase-training.mjs'
    )
  assert.ok(files.includes('tests/invariants.test.mjs') && files.includes('tests/exchange.test.mjs'))
  console.log(
    'Node test inventory',
    files.length,
    'files',
    files.reduce((n, file) => n + inventory(file, readFileSync(file, 'utf8')), 0),
    'call sites'
  )
})
test('empty, focused and skipped controls fail for the intended reason', () => {
  const check = (s) => inventory('probe.mjs', "import {test as run} from 'node:test';" + s)
  assert.equal(check("run('ok',()=>{})"), 1)
  assert.throws(() => check("run('empty')"), /Empty suite/)
  assert.throws(() => check(''), /Empty suite/)
  for (const s of [
    "run.only('one',()=>{})",
    "run('x',{skip:true},()=>{})",
    "run['todo']('later')",
    "run('x',t=>t.skip())"
  ])
    assert.throws(() => check(s), /Disabled test/)
})
