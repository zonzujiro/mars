import test from 'node:test'
import assert from 'node:assert/strict'
import { bindStorage } from '../apps/pda/prototypes/v5/storage.js'
import { choices, activeTheme } from '../apps/pda/prototypes/v5/appearance.js'

test('device themes are local, restricted to the current faction and separate from player saves', () => {
  const publicNames = ['classic', 'pine', 'pripyat', 'duga', 'artifact', 'depot', 'free']
  for (const team of ['free', 'bandit', 'msop', 'chem', 'will', 'duty', 'ghost']) {
    const exclusive = ['chem', 'will', 'duty', 'ghost'].includes(team) ? [team] : []
    assert.deepEqual(
      choices(team).map(([name]) => name),
      [...publicNames, ...exclusive]
    )
    assert.equal(activeTheme(team, 'chem')[0], team === 'chem' ? 'chem' : 'classic')
  }
  const data = new Map()
  const open = () => ({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) })
  const original = bindStorage({ key: 'one' }, open)
  const other = bindStorage({ key: 'two' }, open)
  assert.deepEqual(original.appearance(), { theme: 'classic', simple: false })
  original.saveAppearance({ theme: 'pine', simple: true })
  assert.deepEqual(other.appearance(), { theme: 'pine', simple: true })
  assert.equal(other.load(), null)
  assert.equal(data.size, 1)
  data.set([...data.keys()][0], '{"theme":"invalid","simple":true}')
  assert.deepEqual(other.appearance(), { theme: 'classic', simple: false })
  assert.equal(other.saveAppearance({ theme: 'free', simple: true }), false)
})
