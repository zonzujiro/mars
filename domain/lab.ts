import { initialField, type FieldState } from './field.ts'
import type { Info } from '../contracts/package.ts'

export function freshLab(s: FieldState) {
  const { profile, faction, time, day, done, schedule, thresholds, offset } = s
  return Object.assign(
    initialField(crypto.randomUUID(), structuredClone(profile), Date.now()),
    structuredClone({ faction, time, day, done, schedule, thresholds, offset, balance: 3000 })
  )
}

export function fixture(): Info {
  return {
    id: 'SIM-' + crypto.randomUUID().toUpperCase(),
    edition: 1,
    title: 'Тест',
    mapCode: 'MAP',
    audioCode: 'RADIO',
    decoys: [],
    wrong: '',
    brief: '',
    steps: [],
    mapTitle: '',
    audioTitle: '',
    mapText: '',
    audioText: '',
    hint: '',
    question: '',
    answer: '',
    choices: [],
    correct: 0,
    result: '',
    mapBytes: 0,
    field: {
      version: 1,
      training: true,
      armyKits: [],
      stock: [],
      entries: [{ id: 'N1', type: 'document', title: 'Тестовий запис', text: 'Сигнал отримано' }],
      missions: [
        { length: 3, title: 'Посилка', teams: [3, 7], reward: 1500 },
        { length: 4, title: 'Заміри', teams: [2, 6], reward: 800 },
        { length: 2, title: 'Борг', teams: [1, 4, 5], reward: 600 }
      ].map(({ length, title, teams, reward }, i) => ({
        id: 'Q' + (i + 1),
        title,
        teams,
        reward,
        prop: i === 1 ? 'Наукова аптечка ×1' : '',
        shop: i === 2 ? 'T1' : 'T2',
        steps: Array.from({ length }, (_, j) => (j === length - 1 ? 'Передайте торговцю' : 'Етап ' + (j + 1)))
      }))
    }
  }
}
