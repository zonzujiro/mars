import test from 'node:test'
import assert from 'node:assert/strict'
import { gridScale, square, lengthOfPath, rotate } from '../apps/pda/prototypes/v5/mapGeometry.js'
import { validContent } from '../packages/contracts/content.ts'
import { mapFeatures } from '../packages/game-domain/mapRevision.ts'

test('Shared marker descriptions round-trip alongside older points', () => {
  const marker = { x: 2, y: 3, type: 'Бази', name: 'A', description: 'Опис' }
  assert.equal(validContent({ markers: [marker] }), true)
  assert.equal(validContent({ markers: [{ ...marker, description: 123 }] }), false)
  const row = [2, 3, 0, 0, 0, 'A']
  const list = mapFeatures({ item: JSON.stringify([row, [...row, 'Опис']]) })
  assert.equal(list[1].description, 'Опис')
  assert.equal(list[0].description, undefined)
  assert.equal(mapFeatures({ item: JSON.stringify([[...row, 123]]) }), null)
})

test('Map grid remains schematic without a declared scale, including the edge cells', () => {
  const fallback = gridScale()
  assert.equal(validContent({ gridMetres: 50 }), true)
  assert.equal(validContent({ gridMetres: '50' }), false)
  assert.equal(square(fallback, [0, 0]), 'А01')
  assert.equal(square(fallback, [1, 1]), 'Ч44')
  assert.equal(square(fallback, [8.5 / 28, 11.5 / 44]), 'Ж12')
  const route = [
    [0, 0],
    [3 / 28, 4 / 44],
    [3 / 28, 6 / 44]
  ]
  assert.equal(lengthOfPath(fallback, route), '7.0 кл.')
  assert.equal(lengthOfPath(gridScale(undefined, 50), route), '350 м')
  assert.equal(
    lengthOfPath(gridScale([30, 50, 31, 51]), [
      [0, 0],
      [0, 1]
    ]),
    '111195 м'
  )
})

test('Map orientation changes preserve coordinates', () => {
  for (const angle of [-128, -90, 0, 27, 90, 180]) {
    const [x, y] = rotate(rotate([234, -512], angle), -angle)
    assert(Math.abs(x - 234) < 1e-9 && Math.abs(y + 512) < 1e-9)
  }
})
