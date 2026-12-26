import { createHash } from 'node:crypto'
import { mkdtempSync, statSync, symlinkSync, lstatSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { readFileSync, existsSync, mkdirSync, writeFileSync, cpSync, chmodSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pdaArt, git, changes, impact, inspect, history, commit, push } from './policy.mjs'

function fingerprint(files) {
  const hash = createHash('sha256')
  for (const f of [...files].sort()) {
    hash.update(JSON.stringify(f))
    if (existsSync(f) && lstatSync(f).isFile()) hash.update(readFileSync(f))
    else hash.update('<removed>')
  }
  return hash.digest('hex')
}
function isolate() {
  const root = process.cwd()
  mkdirSync('.local', { recursive: true })
  const dir = mkdtempSync(resolve('.local/training-'))
  console.log('Isolated training build', dir)
  for (const f of git('ls-files', '-co', '--exclude-standard', '-z').split('\0')) {
    if (!f || !existsSync(f)) continue
    // field.mjs bundles these public illustrations into the PDA.
    if (f.startsWith('apps/website/') && !pdaArt(f)) continue
    if (!lstatSync(f).isFile()) throw Error('Review unsupported path ' + f)
    cpSync(f, resolve(dir, f))
  }
  symlinkSync(resolve('node_modules'), dir + '/node_modules', 'junction')
  if (process.env.MARS_ART) process.env.MARS_ART = resolve(art)
  else if (existsSync(art + '/free-1.webp')) process.env.MARS_ART = resolve(art)
  report.training = dir
  process.chdir(dir)
  return () => process.chdir(root)
}
const mode = process.argv[2]
const base = process.env.MARS_BASE || 'origin/master'
const report = {
  checks: [],
  synthetic: false,
  versions: { node: process.version },
  evidence: {},
  skipped: []
}
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
function run(cmd, ...args) {
  const t = Date.now()
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' && cmd === 'npm' })
  report.checks.push({ command: [cmd, ...args].join(' '), ms: Date.now() - t, passed: r.status === 0 })
  if (report.destination) writeFileSync(report.destination, JSON.stringify(report, null, 2))
  if (r.status !== 0) throw r.error || Error('Failed ' + [cmd, ...args].join(' '))
}
const node = (...args) => run(process.execPath, ...args)
const npm = (...args) => run('npm', ...args)
const art = process.env.MARS_ART || '.local/v5-art'
async function media() {
  if (process.env.MARS_ART || existsSync(art + '/free-1.webp')) return
  console.warn('Synthetic media for verification only. Do not publish these builds.')
  report.synthetic = true
  const dir = (process.env.MARS_ART = '.local/check-art')
  mkdirSync(dir, { recursive: true })
  const { PNG } = await import('pngjs')
  const img = PNG.sync.write(new PNG({ width: 64, height: 64, fill: true }))
  for (const name of ['free', 'ghost', 'bandit', 'chem']) writeFileSync(dir + '/' + name + '.jpg', img)
  for (const name of ['free', 'ghost', 'bandit', 'chemist']) writeFileSync(dir + '/' + name + '-1.webp', img)
  for (const i of [4, 16, 12, 21, 10]) writeFileSync(dir + '/chronicle-' + i + '.jpeg', img)
  // MPEG-1 Layer III, 128 kbps at 48 kHz, empty mono granules.
  const frame = Buffer.alloc(384)
  frame.set([0xff, 0xfb, 0x94, 0xc0])
  writeFileSync(dir + '/radio0.mp3', Buffer.concat(Array(1250).fill(frame)))
}
async function mobile() {
  const demo = resolve('.local/v5-demo')
  const previous = '.local/v4-public-standalone'
  mkdirSync(previous, { recursive: true })
  for (const f of ['index.html', 'boards.js', 'illustrations.js']) writeFileSync(previous + '/' + f, '')
  cpSync('apps/pda/public/field', previous + '/media', { recursive: true })
  mkdirSync(demo, { recursive: true })
  for (const team of ['free', 'ghost', 'chem', 'bandit'])
    cpSync('apps/pda/public/field/' + team + '.jpg', demo + '/' + team + '.jpg')
  node('apps/pda/prototypes/v5/build.mjs', resolve('.local'))
  if (report.synthetic) node('tools/contribution/visual.mjs', demo)
  else console.log('Synthetic visual comparisons skipped for external art')
  mkdirSync('.local/screens', { recursive: true })
  for (const name of [
    'appearance.test',
    'mobile.test',
    'keyboard.test',
    'instruments.test',
    'chem-home.test',
    'field-map.test',
    'field-portrait.test',
    'rotation.test',
    'interaction.test',
    'tactical.test',
    'surfaces.test',
    'flows.test',
    'legacy.test',
    'revival.test',
    'simulator.test',
    'scenes.test',
    'test',
    'roles',
    'lifecycle',
    'field.test',
    'exchange'
  ]) {
    process.env.PREVIEW = resolve('.local/screens/' + name + '-')
    node('apps/pda/prototypes/v5/' + name + '.cjs', demo)
    if (['mobile.test', 'instruments.test'].includes(name)) {
      process.env.PREVIEW = resolve('.local/screens/' + name + '-tactical-')
      node('apps/pda/prototypes/v5/' + name + '.cjs', demo, 'tactical')
    }
  }
}
function setup() {
  if (existsSync('.git') && !existsSync('.git/config'))
    throw Error('Use a standalone clone for hook installation. Linked worktrees share configuration.')
  const current = git('config', '--get-regexp', '^(core\\.hookspath|core\\.repositoryformatversion)$')
  if (
    current.split('\n').some((l) => l.startsWith('core.hookspath ') && l !== 'core.hookspath .githooks') ||
    readdirSync('.git/hooks').some((f) => !f.endsWith('.sample'))
  )
    throw Error('Existing hooks detected. Preserve and reconcile them before setup.')
  for (const h of ['pre-push', 'pre-commit']) chmodSync('.githooks/' + h, 0o755)
  git('config', '--local', 'core.hooksPath', '.githooks')
  npm('ci')
  npm('--prefix', 'apps/website', 'ci')
  node('node_modules/playwright/cli.js', 'install', 'chromium')
}
async function doctor() {
  const version = readFileSync('.node-version', 'utf8').trim()
  const checks = {
    [`Node ${version}`]: process.versions.node === version,
    'Git identity': () => git('var', 'GIT_AUTHOR_IDENT'),
    'Hooks installed': () =>
      git('config', 'core.hooksPath') === '.githooks' &&
      ['pre-push', 'pre-commit'].every(
        (h) =>
          existsSync('.githooks/' + h) &&
          (process.platform === 'win32' || (statSync('.githooks/' + h).mode & 0o111) !== 0)
      ),
    'Root dependencies': existsSync('node_modules/vite'),
    'Worker dependencies': existsSync('apps/website/node_modules/wrangler'),
    Chromium: async () => {
      const b = await (await import('playwright')).chromium.launch()
      await b.close()
      return true
    }
  }
  for (const [label, test] of Object.entries(checks)) {
    let ok = false
    try {
      ok = typeof test === 'function' ? await test() : test
    } catch {}
    console.log(ok ? 'OK' : 'MISSING', label)
    if (!ok) process.exitCode = 1
  }
  console.log(
    existsSync(art + '/free-1.webp')
      ? 'Art export present'
      : 'Optional MARS_ART missing. QA uses synthetic media.'
  )
  if (process.exitCode) console.error('See CONTRIBUTING.md for setup and Git identity.')
}
async function main() {
  if (mode === 'commit') {
    commit()
    return node('tools/contribution/format.mjs', '--staged')
  }
  if (mode === 'push') return push(readFileSync(0, 'utf8'))
  if (mode === 'doctor' || mode === 'setup') {
    if (mode === 'setup') setup()
    return doctor()
  }
  if (mode === 'preview') {
    isolate()
    await media()
    npm('run', 'build:stage')
    return node(
      'node_modules/vite/bin/vite.js',
      'preview',
      '--outDir',
      '.local/stage-dist',
      '--host',
      '127.0.0.1'
    )
  }
  if (mode === 'report') {
    const last = JSON.parse(readFileSync('.local/verification.json', 'utf8'))
    if (
      last.head !== git('rev-parse', 'HEAD') ||
      last.base !== git('rev-parse', base) ||
      last.source !== fingerprint(changes(base))
    )
      throw Error('Stale verification. Rerun checks.')
    return console.log(JSON.stringify(last, null, 2))
  }
  const files = changes(base)
  const plan = impact(files)
  console.log(JSON.stringify(plan, null, 2))
  if (mode === 'impact') return
  if (!['check', 'all', 'affected', 'mobile', 'safety'].includes(mode))
    throw Error('Unknown verification mode')
  Object.assign(report, {
    plan,
    source: fingerprint(files),
    head: git('rev-parse', 'HEAD'),
    base: git('rev-parse', base),
    mode,
    passed: false
  })
  mkdirSync('.local', { recursive: true })
  report.destination = resolve('.local/verification.json')
  const save = () => writeFileSync('.local/verification.json', JSON.stringify(report, null, 2))
  save()
  try {
    history(base + '..HEAD')
    inspect(files)
    if (mode !== 'safety') {
      npm('run', 'check:quality-policy')
      if (mode !== 'commit') npm('run', 'qa:critical')
      npm('run', 'format:check')
      npm('run', 'lint', '--', '--record')
      report.lint = readJson('.local/lint-summary.json')
      const { audit } = await import('./ownership.mjs')
      const started = Date.now()
      report.ownership = audit()
      report.ownership.ms = Date.now() - started
      console.log('Ownership and maintenance', JSON.stringify(report.ownership))
      npm('run', 'check:types')
      node('--test', 'tests/architecture.test.mjs')
      const selected = (job) => mode === 'all' || (mode === 'affected' && plan.jobs.includes(job))
      for (const name of ['typescript', 'prettier', 'oxlint', 'oxlint-tsgolint', 'playwright', 'vite'])
        report.versions[name] = readJson('node_modules/' + name + '/package.json').version
      if (!selected('worker')) report.skipped.push('Worker tests and dry runs')
      if (!selected('pda') && mode !== 'mobile') report.skipped.push('PDA integration and mobile')
      if (!selected('android') || !plan.jobs.includes('android')) report.skipped.push('Android build')
      report.skipped.push('Physical BLE, compass and camera')
      if (selected('worker')) {
        report.versions.wrangler = readJson('apps/website/node_modules/wrangler/package.json').version
        npm('--prefix', 'apps/website', 'run', 'check:js')
        npm('--prefix', 'apps/website', 'run', 'check:worker')
        for (const config of ['www', 'candidate']) {
          node(
            'apps/website/node_modules/wrangler/bin/wrangler.js',
            'deploy',
            '--dry-run',
            '--cwd',
            'apps/website',
            '--config',
            'wrangler.' + config + '.jsonc'
          )
        }
      }
      if (selected('pda') || mode === 'mobile') {
        delete process.env.STAGE_URL
        const restore = isolate()
        try {
          mkdirSync('.local/screens', { recursive: true })
          process.env.PREVIEW = resolve('.local/screens/integrated-')
          await media()
          npm('test')
          report.budget = readJson('.local/budget.json')
          report.evidence.screens = '.local/screens'
          if (!report.synthetic) report.skipped.push('Synthetic visual baselines')
          node('prepare.mjs', '--stage', '--offline')
          for (const test of ['startup', 'stage', 'map-pins', 'command-ui']) node('tests/' + test + '.cjs')
          await mobile()
          if (report.synthetic)
            report.evidence.visual = {
              path: '.local/visual',
              scenes: Object.keys(readJson('.local/visual/candidate.json')).length
            }
          if (selected('android') && plan.jobs.includes('android')) npm('run', 'android')
        } finally {
          restore()
        }
      }
    }
    if (report.source !== fingerprint(changes(base)) || report.head !== git('rev-parse', 'HEAD'))
      throw Error('Source changed during checks')
    if (mode === 'safety') report.skipped.push('All non-safety checks')
    report.passed = true
  } finally {
    save()
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
