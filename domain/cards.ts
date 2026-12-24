import type { Info } from '../contracts/package.ts'
import type { FieldState } from './fieldState.ts'
import { suits } from './fieldState.ts'
import { medicines, scan } from './items.ts'
import { seal, type Envelope, type Signer } from './operations.ts'

export const cardItems = [
  ...Object.entries(medicines).map(([item, name]) => ({ item, name })),
  ...Object.entries(suits).map(([key, s]) => ({ item: 'SUIT:' + key, name: s.name }))
]
const serialPattern = /^[A-Z0-9][A-Z0-9-]{0,39}$/
export async function printCard(g: Info, signer: Signer, item: string, serial: string) {
  const id = serial.trim().toUpperCase()
  if (!g.field?.authority || signer.publicKey !== g.field.authority) throw Error('Потрібен ключ цієї гри')
  if (!serialPattern.test(id) || !cardItems.some((c) => c.item === item))
    throw Error('Перевірте тип і номер картки')
  return seal(
    { kind: 'CARD', event: g.id, op: id, from: 'organizer', issuer: signer.publicKey, item },
    signer.secret
  )
}

// Called only after envelope verification. Use the existing stock identity for
// replay protection, including older packs that already contain this serial.
export function redeemCard(s: FieldState, g: Info, b: Envelope) {
  const card = cardItems.find((c) => c.item === b.item)
  if (
    !card ||
    !g.field?.authority ||
    b.issuer !== g.field.authority ||
    !serialPattern.test(b.op) ||
    b.to !== undefined
  )
    return 'Картку не підтверджено організатором цієї гри'
  if (/(^|-)TEST/.test(b.op)) return 'Пробна картка · ' + card.name + ' · підпис дійсний, без змін'
  const code = card.item + (card.item.startsWith('SUIT:') ? '-' : ':') + b.op
  return scan(s, 'MARS:' + g.id + ':' + code, { ...g, field: { ...g.field, stock: [code] } })
}
