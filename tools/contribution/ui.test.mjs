import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSync } from 'vite'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { activeTheme, choices } from '../../apps/pda/prototypes/v5/appearance.js'
function check(file, source) {
  const owners = {
    themes: 'apps/pda/prototypes/v5/appearance.js',
    skins: 'apps/pda/ui/identity.tsx',
    emblems: 'apps/pda/ui/identity.tsx',
    WalletSheet: 'apps/pda/ui/Commerce.tsx'
  }
  const { program, errors } = parseSync(file, source)
  assert.deepEqual(errors, [], file)
  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (
      ['VariableDeclarator', 'FunctionDeclaration'].includes(node.type) &&
      Object.hasOwn(owners, node.id?.name)
    )
      assert.equal(file, owners[node.id.name], 'Reuse ' + node.id.name + ' in ' + file)
    if (node.type === 'JSXOpeningElement' && node.name.name === 'dialog')
      assert.ok(
        node.attributes.some(
          (a) => ['aria-label', 'aria-labelledby'].includes(a.name?.name) && a.value && a.value.value !== ''
        ),
        'Unnamed dialog ' + file
      )
    for (const child of Object.values(node)) walk(child)
  }
  walk(program)
}
test('shared identity and wallet components retain one owner', () => {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter((f) => /^apps\/pda\/(?:ui\/.*|[^/]+)\.tsx$|^apps\/pda\/prototypes\/v5\/.*\.js$/.test(f))
  assert.ok(files.includes('apps/pda/ui/Commerce.tsx'))
  for (const file of files) check(file, readFileSync(file, 'utf8'))
  assert.throws(() => check('apps/pda/ui/new.tsx', 'const skins=[]'), /Reuse skins/)
  assert.throws(() => check('apps/pda/ui/new.tsx', 'function WalletSheet(){}'), /Reuse WalletSheet/)
  assert.throws(() => check('apps/pda/ui/new.tsx', 'const wrong=<dialog/>'), /Unnamed dialog/)
})
test('restricted appearance resets after faction changes', () => {
  for (const theme of ['ghost', 'chem', 'duty', 'will']) {
    assert.equal(activeTheme(theme, theme)[0], theme)
    for (const team of ['free', 'ghost', 'chem', 'duty', 'will'].filter((t) => t !== theme)) {
      assert.equal(activeTheme(team, theme)[0], 'classic')
      assert.ok(!choices(team).some(([key]) => key === theme))
    }
  }
})
