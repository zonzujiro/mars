import test from 'node:test'
import assert from 'node:assert/strict'
import { initialField, advance } from '../domain/field.ts'
const fresh = () => initialField('test', { names: [] }, 0)
test('KPK 1.41 · unprotected dose, damage bands, glow and lethal center', () => {
  for (const [rad, hp] of [
    [19, 100],
    [20, 98],
    [35, 97],
    [45, 95],
    [55, 92],
    [65, 88],
    [75, 82],
    [85, 73],
    [95, 60]
  ]) {
    const s = Object.assign(fresh(), { rad })
    advance(s, 3, 60)
    assert.equal(Math.round(s.hp), hp)
  }
  const s = Object.assign(fresh(), { rad: 24, perks: ['glow'] })
  advance(s, 3, 60)
  assert.equal(s.hp, 100)
  s.rad = 25
  advance(s, 3, 60)
  assert.equal(Math.round(s.hp), 98)
  for (const zone of ['rad3', 'core']) {
    const player = Object.assign(fresh(), { zone })
    advance(player, 3, 60)
    assert.equal(+player.hp.toFixed(2), 96.8)
    advance(player, 3, 40)
    assert.ok(player.dead)
  }
})
