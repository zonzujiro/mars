import { checkpoint } from '../../../packages/game-domain/missions'
import type { FieldState } from '../../../packages/game-domain/field'
import type { Mission, Marker } from '../../../packages/contracts/content'
import { fixture } from '../../../packages/game-domain/lab'
import type { Game } from './files'

// Signed event IDs cannot contain a hyphen.
export const practiceId = 'V5-DEMO'

const missions: Mission[] = [
  {
    id: 'Q1',
    title: 'Посилка',
    shop: 'T2',
    reward: 1500,
    teams: [3, 7],
    issuer: 'Торговець',
    narrative: 'Після евакуації на посту залишився вантаж. Обійдіть заражену ділянку через міст.',
    steps: ['Посилка на посту', 'Перейдіть міст', 'Передайте посилку торговцю'],
    points: [
      [25, 55],
      [65, 45],
      [59, 17]
    ]
  },
  {
    id: 'Q2',
    title: 'Заміри',
    shop: 'T2',
    reward: 800,
    teams: [2, 6],
    prop: 'Наукова аптечка ×1',
    issuer: 'Польова лабораторія',
    narrative: 'Перевірте три точки вздовж краю аномалії. Знімайте показники по черзі.',
    steps: ['Замір у точці А', 'Замір у точці Б', 'Замір у точці В', 'Здайте звіт торговцю'],
    points: [
      [44, 22],
      [59, 30],
      [75, 43],
      [59, 17]
    ]
  },
  {
    id: 'Q3',
    title: 'Борг',
    shop: 'T1',
    reward: 600,
    teams: [1, 4, 5],
    issuer: 'Торговець',
    narrative: 'Зв’язок з кур’єром обірвався. Заберіть розписку зі сховку та поверніть її торговцю.',
    steps: ['Знайдіть розписку', 'Передайте розписку торговцю'],
    points: [
      [61, 64],
      [20, 65]
    ]
  }
]

const markers: Marker[] = [
  { name: 'Маяк', type: 'Бази', zone: 'base3', x: 20, y: 19 },
  { name: 'T1', type: 'Торгівля', x: 20, y: 80 },
  { name: 'T2', type: 'Торгівля', x: 75, y: 18 },
  { name: 'Бункер', type: 'Укриття', zone: 'shelter', x: 42, y: 70 },
  { name: 'Тунель', type: 'Укриття', zone: 'shelter', x: 18, y: 36 },
  { name: 'Аномалія', type: 'Загрози', zone: 'mid', x: 81, y: 59 },
  { name: 'Радіація', type: 'Загрози', zone: 'rad2', x: 79, y: 79 }
]

const prefix = 'MARS:' + practiceId + ':'
const guide = (prefix: string) =>
  missions
    .map(
      (m) =>
        m.title +
        ' — ' +
        m.steps
          .slice(0, -1)
          .map((_, i) => prefix + 'QSTEP:' + m.id + ':' + i)
          .join(' → ')
    )
    .join('. ')

export function practiceGame(id = practiceId): Game {
  const base = fixture()
  return {
    ...base,
    id,
    edition: 2,
    title: 'Тренування без пакета',
    brief:
      'Навчальний сектор. Виберіть завдання на екрані стану, перевірте ціль на мапі й введіть код етапу у сканері. Коди є в журналі, у записі «Контрольні точки».',
    map: '/post.png',
    audio: '/field/radio0.mp3',
    mapTitle: 'Фото старого поста',
    mapText: 'Тренувальний маршрут. На мапі відмічено поточну ціль. Змініть її в завданнях.',
    audioText: 'Навчальний радіозапис.',
    audioTitle: 'Радіосигнал',
    field: {
      ...base.field!,
      missions,
      markers,
      entries: [
        {
          id: 'N1',
          type: 'document',
          title: 'Контрольні точки',
          text:
            'У сканері введіть коди по черзі. ' +
            guide('MARS:' + id + ':') +
            '. Останній етап — здача торговцю через QR.'
        },
        {
          id: 'N2',
          type: 'message',
          title: 'Інструктаж',
          text: 'Відкрийте картку завдання на екрані стану. Виберіть маршрут і натисніть «Відстежувати». Коди етапів — у записі «Контрольні точки».'
        }
      ],
      armyKits: ['KIT-01'],
      stock: ['SUIT:SCI-A', 'MED50:A', 'ANTI:01']
    }
  }
}

// Also upgrade characters created before the practice package shipped.
export function seedPractice(game: Game, state: FieldState) {
  if (game.id !== practiceId || state.dead || state.notes.includes(prefix + 'NOTE:N2')) return
  const tracked = state.tracked
  for (const m of [...missions].reverse()) checkpoint(state, game, prefix + 'QST:' + m.id)
  if (tracked) state.tracked = tracked
  state.notes = [...new Set([...state.notes, game.mapCode, game.audioCode])]
  for (const entry of game.field!.entries!) checkpoint(state, game, prefix + 'NOTE:' + entry.id)
}
