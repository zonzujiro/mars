import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

// Keep reference expectations outside the changed modules. A broken dependency
// or syntax error must not count as detecting a gameplay regression.
mkdirSync('.local', { recursive: true })
const dir = mkdtempSync(resolve('.local/mars-regression-'))
const cases = [
  ['equipment', '100 - dur', '101 - dur', 'survival', '06 suit channels', '2448 !== 2400'],
  ['balance', 'army: 60', 'army: 55', 'survival', '05 signed inventory', '60 !== 65'],
  ['balance', 'rescue: 15', 'rescue: 20', 'phase-g', 'Organizer card', '20 !== 15'],
  [
    'apps/pda/infrastructure/progress',
    'current !== observed',
    'false',
    'invariants',
    'interrupted write',
    'true !== false'
  ],
  ['identity', 's.used.includes(op)', 'false', 'exchange', '09 PAY', '900 !== 300']
]
function suite(name, scenario) {
  const filter = scenario ? ['--test-name-pattern=^' + scenario] : []
  const r = spawnSync(
    process.execPath,
    ['--test', '--test-reporter=spec', ...filter, 'tests/' + name + '.test.mjs'],
    {
      cwd: dir,
      encoding: 'utf8',
      timeout: 30000,
      env: { ...process.env, FORCE_COLOR: '0' }
    }
  )
  if (r.error) throw r.error
  return { status: r.status, log: r.stdout + r.stderr }
}
try {
  for (const d of [
    'packages/game-domain',
    'packages/contracts',
    'apps/pda/infrastructure/progress.ts',
    'apps/pda/ui/eventTime.ts',
    'apps/pda/prototypes/v5/position.js',
    'tests',
    'package.json'
  ])
    cpSync(d, dir + '/' + d, { recursive: true })
  for (const name of new Set(cases.map((c) => c[3]))) {
    const before = suite(name)
    assert.equal(before.status, 0, before.log)
  }
  for (const [file, original, mutation, name, scenario, expected] of cases) {
    const path = dir + (file.includes('/') ? '/' : '/packages/game-domain/') + file + '.ts'
    const source = readFileSync(path, 'utf8')
    assert.equal(source.split(original).length, 2, 'Refresh mutation for ' + file)
    writeFileSync(path, source.replace(original, mutation))
    const result = suite(name, scenario)
    writeFileSync(path, source)
    assert.ok(
      result.status === 1 && result.log.includes('ERR_ASSERTION') && result.log.includes(expected),
      result.log
    )
    console.log('Detected', file, mutation)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
