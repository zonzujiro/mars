import { fixture } from '../domain/lab'
import type { Game } from './files'

// Signed event IDs cannot contain a hyphen.
export const practiceId = 'V5-DEMO'

export function practiceGame(): Game {
  const base = fixture()
  return {
    ...base,
    id: practiceId,
    edition: 2,
    title: 'Тренування без пакета',
    map: '/post.png',
    audio: '/field/radio0.mp3',
    mapTitle: 'Тренувальний сектор',
    audioTitle: 'Радіосигнал',
    field: {
      ...base.field!,
      armyKits: ['KIT-01'],
      stock: ['SUIT:SCI-A', 'MED50:A', 'ANTI:01']
    }
  }
}
