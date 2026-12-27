import test from 'node:test'
import assert from 'node:assert/strict'
import { widget } from '../apps/pda/prototypes/v5/views/instruments.js'
test('large profile widgets combine identity and revival information without a flip control', () => {
  for (const team of ['free', 'bandit', 'ghost', 'chem']) {
    const ctx = { p: { team, name: 'Fixture', id: 'test-42', log: [] }, tactical: false }
    const html = widget(ctx, 'profile', { sizes: { profile: 3 } })
    assert.match(html, /test-42/)
    assert.match(html, /Після загибелі/)
    assert.doesNotMatch(html, /flip:profile/)
  }
})
