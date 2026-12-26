import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { verify } from './compiler.mjs'

test('compiler policy catches pin drift and uncovered sources', () => {
  const check = (pin, files = ['a.ts']) => verify(pin, ['7.0.2'], files, new Set([resolve('a.ts')]))
  check('7.0.2')
  assert.throws(() => check('^7.0.2'), /pin mismatch/)
  assert.throws(() => check('7.0.3'), /pin mismatch/)
  assert.throws(() => check('7.0.2', []), /No TypeScript/)
  assert.throws(() => check('7.0.2', ['a.ts', 'b.ts']), /Unchecked TypeScript files: b.ts/)
})
