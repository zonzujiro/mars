import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

export function publisher(t, audio = 'ID3test') {
  const cwd = mkdtempSync(join(tmpdir(), 'mars-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (...args) =>
    execFileSync(process.execPath, [resolve('pack.mjs'), ...args], { cwd, stdio: 'pipe' })
  run('--init')
  writeFileSync(join(cwd, 'map.png'), readFileSync('apps/pda/public/512.png'))
  writeFileSync(join(cwd, 'archive.mp3'), audio)
  const key = readFileSync(join(cwd, 'pack-key.json'), 'utf8')
  function pack(overrides = {}) {
    const info = {
      id: 'T1',
      edition: 1,
      title: 'Demo',
      mapCode: 'MAP',
      audioCode: 'REC',
      decoys: ['X'],
      wrong: 'Wrong',
      brief: 'Intro',
      steps: ['Find map', 'Listen', 'Report'],
      mapTitle: 'Map',
      audioTitle: 'Tape',
      mapText: 'A',
      audioText: 'B',
      hint: 'Hint',
      question: 'Question',
      answer: '123',
      choices: ['Yes', 'No'],
      correct: 0,
      result: 'Done',
      ...overrides
    }
    writeFileSync(join(cwd, 'game.json'), JSON.stringify(info))
    run('.', 'test.mars')
    return {
      name: 'test.mars',
      mimeType: 'application/octet-stream',
      buffer: readFileSync(join(cwd, 'test.mars'))
    }
  }
  return { pack, key }
}
