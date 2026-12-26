import { content } from './content.js'
// Local-only synthetic training package for the installed pilot key.
import { mkdtempSync, copyFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
const dir = mkdtempSync(join(tmpdir(), 'mars-training-'))
try {
  copyFileSync('apps/pda/public/512.png', join(dir, 'map.png'))
  copyFileSync('apps/pda/public/field/radio0.mp3', join(dir, 'archive.mp3'))
  writeFileSync(
    join(dir, 'game.json'),
    JSON.stringify({
      id: 'TRAIN',
      edition: 2,
      title: 'Навчальний сектор',
      field: {
        version: 1,
        training: true,
        ...content,
        stock: ['SUIT:STALK-A1', ...['MED50', 'SCI', 'ANTI', 'ANABIO', 'VODKA'].map((k) => k + ':A1')],
        armyKits: ['A1', 'A2']
      },
      brief: 'Тренування',
      mapCode: 'MAP',
      audioCode: 'RADIO',
      mapTitle: 'Схема',
      audioTitle: 'Запис',
      mapText: 'Тест',
      audioText: 'Тест',
      decoys: [],
      wrong: 'Ні',
      steps: ['А', 'Б', 'В'],
      hint: 'Тест',
      question: 'Тест',
      answer: '1',
      choices: ['1', '2'],
      correct: 0,
      result: 'Так'
    })
  )
  if (process.env.NODE_TEST_CONTEXT) {
    const pack = resolve('pack.mjs')
    execFileSync(process.execPath, [pack, '--init'], { cwd: dir })
    execFileSync(process.execPath, [pack, dir, 'training.mars'], { cwd: dir })
  } else {
    execFileSync(process.execPath, ['pack.mjs', dir, process.argv[2] ?? '.local/Phase-C.mars'])
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
